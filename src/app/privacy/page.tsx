import { LegalPage } from "@/components/LegalPage";

export const metadata = { title: "Privacy Policy · Humanizer" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>This policy explains what [COMPANY NAME] collects when you use Humanizer and why.</p>
      <h2>What we collect</h2>
      <p>Your email address; your credit balance and purchase history; and for each rewrite, its word counts, settings and timestamps. We do not store the text you submit or receive unless you turn on &quot;Save the full text of future rewrites&quot; in your dashboard.</p>
      <h2>How text is processed</h2>
      <p>Text you submit is sent to Anthropic&apos;s API to produce the rewrite. [DESCRIBE PROVIDER DATA HANDLING AND RETENTION.]</p>
      <h2>Payments</h2>
      <p>Payments are processed by Stripe. We never see or store your full card details.</p>
      <h2>Service providers</h2>
      <p>Supabase (database and authentication), Stripe (payments), Anthropic (AI processing), Vercel (hosting).</p>
      <h2>Your rights</h2>
      <p>[ACCESS, DELETION AND OTHER RIGHTS UNDER APPLICABLE LAW, E.G. GDPR / CCPA]</p>
      <h2>Contact</h2>
      <p>[CONTACT EMAIL]</p>
    </LegalPage>
  );
}
