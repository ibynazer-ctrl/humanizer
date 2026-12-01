import { redirect } from "next/navigation";
import { Rewriter } from "@/components/Rewriter";
import { HistoryPanel, type RewriteRow } from "@/components/HistoryPanel";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Dashboard · Humanizer" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ purchase?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard");

  const [{ data: balanceRow }, { data: profile }, { data: rewrites }] = await Promise.all([
    supabase.from("credit_balances").select("balance").eq("user_id", user.id).maybeSingle(),
    supabase.from("users").select("save_history").eq("id", user.id).maybeSingle(),
    supabase
      .from("rewrites")
      .select("id, status, input_word_count, output_word_count, credits_charged, tone, format, created_at, input_text, output_text")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const { purchase } = await searchParams;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {purchase === "success" && (
        <div className="mb-6 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Payment received. Your credits are added as soon as Stripe confirms it, usually within a few seconds.
          Refresh if your balance hasn&apos;t changed yet.
        </div>
      )}
      <Rewriter initialBalance={balanceRow?.balance ?? 0} />
      <HistoryPanel rows={(rewrites ?? []) as RewriteRow[]} saveHistory={profile?.save_history ?? false} />
    </div>
  );
}
