import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  AUDIENCES,
  FORMATS,
  LENGTHS,
  MAX_INPUT_WORDS,
  RATE_LIMIT_PER_HOUR,
  RATE_LIMIT_PER_MINUTE,
  TONES,
  countWords,
  creditsForWords,
} from "@/lib/config";
import { humanize, RewriteError } from "@/lib/humanizer";
import { createAdminClient, getUser } from "@/lib/supabase/server";

// Two model passes on a 5,000-word draft can take a while.
export const maxDuration = 300;

const bodySchema = z.object({
  draft: z.string().max(60_000, "Draft is too long."),
  tone: z.enum(TONES),
  audience: z.enum(AUDIENCES),
  format: z.enum(FORMATS),
  length: z.enum(LENGTHS),
  brandVoice: z.string().max(1000, "Brand voice notes must be under 1,000 characters.").optional(),
});

function jsonError(error: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error, ...extra }, { status });
}

export async function POST(request: NextRequest) {
  // Requiring JSON forces a CORS preflight, so other sites can't post here with the user's cookies.
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return jsonError("Expected application/json.", 415);
  }

  const user = await getUser();
  if (!user) return jsonError("Please log in.", 401);

  let parsed;
  try {
    parsed = bodySchema.safeParse(await request.json());
  } catch {
    return jsonError("Invalid JSON.", 400);
  }
  if (!parsed.success) return jsonError(parsed.error.issues[0].message, 400);
  const input = parsed.data;

  const words = countWords(input.draft);
  if (words === 0) return jsonError("Paste a draft to rewrite.", 400);
  if (words > MAX_INPUT_WORDS) {
    return jsonError(`Drafts are limited to ${MAX_INPUT_WORDS.toLocaleString()} words. Yours has ${words.toLocaleString()}.`, 400);
  }
  const cost = creditsForWords(words);

  const admin = createAdminClient();

  // Step 1: rate-limit check, balance check and deduction in one database transaction.
  const { data: reserved, error: reserveError } = await admin
    .rpc("reserve_rewrite", {
      p_user_id: user.id,
      p_cost: cost,
      p_word_count: words,
      p_tone: input.tone,
      p_audience: input.audience,
      p_format: input.format,
      p_length: input.length,
      p_per_minute: RATE_LIMIT_PER_MINUTE,
      p_per_hour: RATE_LIMIT_PER_HOUR,
    })
    .single<{ rewrite_id: string; new_balance: number }>();

  if (reserveError || !reserved) {
    const msg = reserveError?.message ?? "";
    if (msg.includes("INSUFFICIENT_CREDITS")) {
      return jsonError(`This rewrite needs ${cost} credit${cost === 1 ? "" : "s"}. Buy more to continue.`, 402, { cost });
    }
    if (msg.includes("RATE_LIMITED")) {
      return jsonError("You're sending rewrites too quickly. Please wait a minute and try again.", 429);
    }
    console.error("reserve_rewrite failed", { userId: user.id, error: msg });
    return jsonError("Couldn't start the rewrite. Please try again.", 500);
  }

  const startedAt = Date.now();

  // Step 2: call Claude. Any failure refunds the credits.
  let result;
  try {
    result = await humanize(input);
  } catch (err) {
    const rewriteErr = err instanceof RewriteError ? err : null;
    const { data: refundedBalance, error: refundError } = await admin.rpc("refund_rewrite", {
      p_rewrite_id: reserved.rewrite_id,
      p_error: rewriteErr?.message ?? String(err),
    });
    if (refundError) {
      // The stale-rewrite sweeper will retry this refund (see README).
      console.error("refund_rewrite failed", { rewriteId: reserved.rewrite_id, error: refundError.message });
    }
    console.error(
      JSON.stringify({
        event: "rewrite_failed",
        userId: user.id,
        rewriteId: reserved.rewrite_id,
        words,
        cost,
        ms: Date.now() - startedAt,
        error: rewriteErr?.message ?? String(err),
      }),
    );
    return jsonError(
      `${rewriteErr?.userMessage ?? "The rewrite failed. Please try again."} Your credits were refunded.`,
      rewriteErr?.status ?? 502,
      { balance: typeof refundedBalance === "number" ? refundedBalance : reserved.new_balance + cost },
    );
  }

  // Step 3: record the result. Text is stored only if the user opted in to history.
  const outputWords = countWords(result.text);
  const { error: completeError } = await admin.rpc("complete_rewrite", {
    p_rewrite_id: reserved.rewrite_id,
    p_output_word_count: outputWords,
    p_model: result.model,
    p_input_tokens: result.inputTokens,
    p_output_tokens: result.outputTokens,
    p_input_text: input.draft,
    p_output_text: result.text,
  });
  if (completeError) {
    console.error("complete_rewrite failed", { rewriteId: reserved.rewrite_id, error: completeError.message });
  }

  console.log(
    JSON.stringify({
      event: "rewrite_succeeded",
      userId: user.id,
      rewriteId: reserved.rewrite_id,
      words,
      outputWords,
      cost,
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      ms: Date.now() - startedAt,
    }),
  );

  return NextResponse.json({
    text: result.text,
    balance: reserved.new_balance,
    creditsCharged: cost,
    inputWords: words,
    outputWords,
  });
}
