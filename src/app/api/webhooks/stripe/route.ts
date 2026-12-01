import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { getPack } from "@/lib/credit-packs";
import { requireEnv } from "@/lib/env";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature." }, { status: 400 });

  // Signature verification needs the exact raw body.
  const rawBody = await request.text();
  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(rawBody, signature, requireEnv("STRIPE_WEBHOOK_SECRET"));
  } catch (err) {
    console.error("Stripe signature verification failed", err);
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  // checkout.session.completed fires for card payments that are already paid.
  // Delayed methods (bank debits) complete as "unpaid" and later send async_payment_succeeded.
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object;
    if (session.payment_status !== "paid") {
      return NextResponse.json({ received: true, skipped: "not paid yet" });
    }

    const userId = session.metadata?.user_id;
    const pack = getPack(session.metadata?.pack_id ?? "");
    if (!userId || !pack) {
      console.error("Checkout session missing metadata", { sessionId: session.id });
      // 200 so Stripe stops retrying an event we can never process.
      return NextResponse.json({ received: true, skipped: "missing metadata" });
    }

    const { data: added, error } = await createAdminClient().rpc("add_purchased_credits", {
      p_user_id: userId,
      p_credits: pack.credits,
      p_stripe_session_id: session.id,
      p_amount_paid_cents: session.amount_total ?? 0,
      p_currency: session.currency ?? "usd",
    });

    if (error) {
      console.error("add_purchased_credits failed", { sessionId: session.id, error: error.message });
      // 500 makes Stripe retry later. The function is idempotent on session id.
      return NextResponse.json({ error: "Could not add credits." }, { status: 500 });
    }

    console.log(JSON.stringify({ event: "credits_purchased", userId, pack: pack.id, credits: pack.credits, sessionId: session.id, added }));
  }

  return NextResponse.json({ received: true });
}
