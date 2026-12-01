import { NextResponse, type NextRequest } from "next/server";
import { getPack, getStripePriceId } from "@/lib/credit-packs";
import { siteUrl } from "@/lib/env";
import { getStripe } from "@/lib/stripe";
import { getUser } from "@/lib/supabase/server";

// Called by a plain <form method="post"> on the pricing page, then redirects to Stripe.
export async function POST(request: NextRequest) {
  const user = await getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login?next=/pricing", request.url), { status: 303 });
  }

  const form = await request.formData();
  const pack = getPack(String(form.get("pack") ?? ""));
  if (!pack) return NextResponse.json({ error: "Unknown credit pack." }, { status: 400 });

  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    line_items: [{ price: getStripePriceId(pack), quantity: 1 }],
    customer_email: user.email,
    client_reference_id: user.id,
    // The webhook trusts these because only this server can set them.
    metadata: { user_id: user.id, pack_id: pack.id },
    success_url: `${siteUrl()}/dashboard?purchase=success`,
    cancel_url: `${siteUrl()}/pricing?purchase=cancelled`,
  });

  if (!session.url) {
    return NextResponse.json({ error: "Couldn't start checkout." }, { status: 500 });
  }
  return NextResponse.redirect(session.url, { status: 303 });
}
