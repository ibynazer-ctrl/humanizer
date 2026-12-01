import Link from "next/link";
import { MAX_INPUT_WORDS, WORDS_PER_CREDIT } from "@/lib/config";
import { CREDIT_PACKS } from "@/lib/credit-packs";
import { getUser } from "@/lib/supabase/server";

export const metadata = { title: "Pricing · Humanizer" };

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ purchase?: string }>;
}) {
  const user = await getUser();
  const { purchase } = await searchParams;

  return (
    <div className="mx-auto max-w-5xl px-4 py-16">
      <div className="text-center">
        <h1 className="font-serif text-4xl font-semibold tracking-tight">Simple, pay-as-you-go pricing</h1>
        <p className="mx-auto mt-4 max-w-xl text-stone-600">
          One credit rewrites up to {WORDS_PER_CREDIT} words. A 1,200-word blog post costs 3 credits. Credits never
          expire, and failed rewrites are refunded automatically.
        </p>
      </div>

      {purchase === "cancelled" && (
        <p className="mt-8 text-center text-sm text-stone-600">Checkout was cancelled. You haven&apos;t been charged.</p>
      )}

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {CREDIT_PACKS.map((pack, i) => (
          <div
            key={pack.id}
            className={`flex flex-col rounded-lg border bg-white p-6 ${i === 1 ? "border-stone-900" : "border-stone-200"}`}
          >
            <h2 className="font-semibold">{pack.name}</h2>
            <div className="mt-4">
              <span className="text-4xl font-semibold">{pack.displayPrice}</span>
            </div>
            <p className="mt-1 text-sm text-stone-500">{pack.credits.toLocaleString()} credits</p>
            <p className="mt-4 flex-1 text-sm text-stone-600">{pack.blurb}</p>
            {user ? (
              <form action="/api/checkout" method="post" className="mt-6">
                <input type="hidden" name="pack" value={pack.id} />
                <button className="w-full rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-700">
                  Buy {pack.name}
                </button>
              </form>
            ) : (
              <Link
                href="/signup"
                className="mt-6 block rounded-md bg-stone-900 px-4 py-2 text-center text-sm font-medium text-white hover:bg-stone-700"
              >
                Sign up to buy
              </Link>
            )}
          </div>
        ))}
      </div>

      <p className="mt-10 text-center text-sm text-stone-500">
        New accounts get 5 free credits. Each rewrite is capped at {MAX_INPUT_WORDS.toLocaleString()} words. Payments
        are handled securely by Stripe.
      </p>
    </div>
  );
}
