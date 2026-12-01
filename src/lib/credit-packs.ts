// Credit packs sold through Stripe Checkout. Prices are set in Stripe; this file
// only maps a pack id to its Stripe Price ID and the number of credits it grants.
// The credits granted are always read from here on the server, never from the client.

export type PackId = "starter" | "pro" | "business";

export interface CreditPack {
  id: PackId;
  name: string;
  credits: number;
  displayPrice: string; // Shown on the pricing page. Keep in sync with Stripe.
  blurb: string;
  priceEnvVar: string;
}

export const CREDIT_PACKS: CreditPack[] = [
  {
    id: "starter",
    name: "Starter",
    credits: 50,
    displayPrice: "$9",
    blurb: "Up to 25,000 words. Good for occasional emails and posts.",
    priceEnvVar: "STRIPE_PRICE_STARTER",
  },
  {
    id: "pro",
    name: "Pro",
    credits: 200,
    displayPrice: "$29",
    blurb: "Up to 100,000 words. For writers publishing every week.",
    priceEnvVar: "STRIPE_PRICE_PRO",
  },
  {
    id: "business",
    name: "Business",
    credits: 1000,
    displayPrice: "$119",
    blurb: "Up to 500,000 words. For teams and agencies.",
    priceEnvVar: "STRIPE_PRICE_BUSINESS",
  },
];

export function getPack(id: string): CreditPack | undefined {
  return CREDIT_PACKS.find((p) => p.id === id);
}

/** Server only: resolves the Stripe Price ID from the environment. */
export function getStripePriceId(pack: CreditPack): string {
  const priceId = process.env[pack.priceEnvVar];
  if (!priceId) {
    throw new Error(`Missing environment variable ${pack.priceEnvVar}`);
  }
  return priceId;
}
