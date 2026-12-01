# Humanizer

Humanizer rewrites AI-drafted text into clear, natural writing. Users choose a tone, audience, format and length, and optionally add notes on their brand voice. Claude rewrites the draft, then runs a second self-review pass that fixes any sentence still sounding generic.

**Stack:** Next.js 15 (App Router) with TypeScript and Tailwind CSS v4, Supabase (auth and Postgres), Stripe Checkout, the Anthropic API (Claude Opus 5.5), and Vercel for hosting.

## How it works

| Concern | Where | Notes |
|---|---|---|
| Rewrite prompts | `src/lib/humanizer.ts` | System prompt, user template, self-review pass. Server only. |
| Rewrite API | `src/app/api/rewrite/route.ts` | Auth, validation, reserve credits, call Claude, refund on failure. |
| Credits and rate limits | `supabase/migrations/*_init.sql` | `reserve_rewrite` locks the balance row, checks rate limits and balance, deducts, and logs usage in one transaction. |
| Payments | `src/app/api/checkout`, `src/app/api/webhooks/stripe` | Credits are added only from a signature-verified webhook, idempotent per Checkout Session. |
| Packs and prices | `src/lib/credit-packs.ts` | Credits per pack. Prices live in Stripe. |
| Limits | `src/lib/config.ts` | 5,000-word cap, 500 words per credit, 5 per minute and 60 per hour per user. |

**Credit flow:** cost is `ceil(words / 500)`. The server reserves (deducts) credits before calling Claude. If the call fails, `refund_rewrite` puts them back, and it is idempotent. If the server dies mid-request, the rewrite stays `pending`, and `refund_stale_rewrites()` refunds it later (see step 6).

**Privacy:** the `rewrites` table stores word counts, settings, token usage and timestamps. Full text is stored only when the user ticks "Save the full text of future rewrites" on the dashboard.

**Security:** the Anthropic, Stripe and Supabase service-role keys are only read in server modules marked `import "server-only"`. The build fails if a client component imports them. Browsers can read their own rows through row-level security but cannot write balances, transactions or rewrites. The only profile column they can change is `save_history`.

## Setup

You need Node.js 20 or later, plus accounts at Supabase, Stripe and Anthropic.

### 1. Install

```bash
npm install
```

```bash
cp .env.example .env.local
```

### 2. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the contents of `supabase/migrations/20261201000000_init.sql`, and run it. If you use the Supabase CLI instead, run `supabase link` and then `supabase db push`.
3. From **Project Settings > API**, copy the project URL, the `anon` key and the `service_role` key into `.env.local`.
4. Under **Authentication > URL Configuration**, set **Site URL** to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to **Redirect URLs**.
5. Email sign-up is on by default. Supabase's built-in mailer is heavily rate-limited, so configure custom SMTP under **Authentication > Emails** before launch. While testing, you can turn off "Confirm email" under **Authentication > Providers > Email** to skip the confirmation step.

### 3. Anthropic

Create a key at [console.anthropic.com](https://console.anthropic.com) and set `ANTHROPIC_API_KEY`.

### 4. Stripe

1. In test mode, create a product called "Humanizer credits" with three **one-time** prices, for example $9, $29 and $119. Put the three `price_...` IDs in `STRIPE_PRICE_STARTER`, `STRIPE_PRICE_PRO` and `STRIPE_PRICE_BUSINESS`.
2. If you change prices or credit amounts, update `displayPrice` and `credits` in `src/lib/credit-packs.ts` to match.
3. Set `STRIPE_SECRET_KEY` to your `sk_test_...` key.
4. To receive webhooks locally, install the [Stripe CLI](https://docs.stripe.com/stripe-cli) and run the command below. Copy the `whsec_...` it prints into `STRIPE_WEBHOOK_SECRET`.

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

### 5. Run

```bash
npm run dev
```

Open http://localhost:3000.

### 6. Refund rewrites stuck as pending (recommended)

In Supabase, enable the `pg_cron` extension under **Database > Extensions**, then run this in the SQL Editor:

```sql
select cron.schedule('refund-stale-rewrites', '*/10 * * * *', $$select public.refund_stale_rewrites()$$);
```

## Deploying to Vercel

1. Push the repo to GitHub and import it in Vercel.
2. Add every variable from `.env.example` under **Project Settings > Environment Variables**. Set `NEXT_PUBLIC_SITE_URL` to your production URL, for example `https://humanizer.example.com`.
3. Deploy.
4. In Supabase, change **Site URL** to the production URL and add `https://YOUR-DOMAIN/auth/callback` to **Redirect URLs**.
5. In Stripe (live mode, when you're ready), go to **Developers > Webhooks**, add an endpoint at `https://YOUR-DOMAIN/api/webhooks/stripe`, and select the events `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Copy its signing secret into Vercel as `STRIPE_WEBHOOK_SECRET`, then redeploy.
6. Swap the test Stripe key and price IDs for live ones.

**Function duration:** the rewrite route sets `maxDuration = 300` seconds, because two model passes over a 5,000-word draft can take a minute or more. Vercel allows this with Fluid Compute, which is on by default for new projects. If your plan caps functions lower, long rewrites will time out. They are then refunded by the stale-rewrite job.

## Testing checklist

- **Auth:** sign up, confirm the email, and log in. The header should show 5 credits. `/dashboard` should redirect to `/login` when you're logged out.
- **Rewrite:** paste a short draft and click Rewrite. You should see both versions side by side, the copy button should work, and the balance should drop by 1.
- **Pricing:** a 501-word draft should cost 2 credits. A 5,001-word draft should disable the button, and the API should reject it.
- **Refund:** set `ANTHROPIC_API_KEY` to an invalid value and rewrite. You should get an error that says the credits were refunded. The balance should be unchanged, and the `transactions` table should show a `rewrite` row and a matching `refund` row.
- **Rate limit:** send 6 rewrites within a minute. The 6th should return "too quickly".
- **Payments:** buy a pack with card `4242 4242 4242 4242`. The webhook adds credits within seconds. Then run `stripe events resend <event id>` and confirm the credits are not added twice.
- **Webhook security:** POST to `/api/webhooks/stripe` without a valid signature. You should get a 400.
- **History:** tick "Save the full text" and rewrite. "Show text" should appear in Recent rewrites. Untick it, rewrite again, and only counts should be stored.

## Costs

Each rewrite makes two Claude Opus 5.5 calls ($4 per million input tokens, $20 per million output tokens). A maximum-size 5,000-word draft costs very roughly $0.30 to $0.50, which is 10 credits. That works out to about $0.03 to $0.05 per credit, compared with $0.12 to $0.18 per credit at the example pack prices. To cut costs, set `ANTHROPIC_MODEL=claude-sonnet-5-5`. Check the quality on your own drafts before switching.

## Notes

- Refusals: requests use Anthropic's server-side fallback (`fallbacks: "default"`), so if a safety classifier declines a draft, another model retries it within the same call. If every model declines, the user gets an error and the credits are refunded.
- The Terms of Service and Privacy Policy pages are placeholders. Have them reviewed before launch.
- No tool can honestly guarantee its output will pass AI detectors. The landing page says so, and the copy is about writing quality.
