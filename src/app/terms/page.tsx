import { LegalPage } from "@/components/LegalPage";

export const metadata = { title: "Terms of Service · Humanizer" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <p>These terms govern your use of Humanizer, operated by [COMPANY NAME] (&quot;we&quot;, &quot;us&quot;).</p>
      <h2>1. The service</h2>
      <p>Humanizer rewrites text you submit using third-party AI models. Output may contain errors. You are responsible for reviewing it before use.</p>
      <h2>2. Accounts</h2>
      <p>You must provide a valid email address and keep your password secure. You are responsible for activity on your account.</p>
      <h2>3. Credits and payment</h2>
      <p>Credits are purchased in packs through Stripe. [REFUND POLICY]. Credits for rewrites that fail are returned automatically.</p>
      <h2>4. Acceptable use</h2>
      <p>You may not use Humanizer for unlawful content, academic dishonesty where prohibited, spam, or to infringe others&apos; rights. [ADD DETAIL]</p>
      <h2>5. Your content</h2>
      <p>You keep all rights to text you submit and receive. You grant us a limited licence to process it to provide the service.</p>
      <h2>6. No guarantees about AI detection</h2>
      <p>We do not guarantee that output will pass any AI-detection tool.</p>
      <h2>7. Limitation of liability</h2>
      <p>[LIMITATION OF LIABILITY CLAUSE]</p>
      <h2>8. Contact</h2>
      <p>[CONTACT EMAIL]</p>
    </LegalPage>
  );
}
