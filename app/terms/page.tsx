import type { Metadata } from "next";
import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/public/site-chrome";
import { getOptionalAuthenticatedUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Terms of Service | ScholarMatch",
  description: "Concise terms and acceptable use guidelines for ScholarMatch.",
};

export default async function TermsOfServicePage() {
  const user = await getOptionalAuthenticatedUser();

  return (
    <div className="site-shell">
      <PublicHeader user={user} active="terms" />

      <main className="site-main site-container site-section-narrow">
        <article className="panel legal-card">
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            TERMS &amp; CONDITIONS
          </div>
          <h1>Terms of Service</h1>
          <p className="legal-date">
            Effective December 29, 2026 · ScholarMatch (https://scholarmatch2.vercel.app)
          </p>

          <section className="legal-section">
            <h2>1. Acceptance</h2>
            <p>
              By browsing or creating an account on ScholarMatch, you agree to these Terms and our{" "}
              <Link href="/privacy">Privacy Policy</Link>.
            </p>
          </section>

          <section className="legal-section">
            <h2>2. Responsible Outreach</h2>
            <p>
              Always review every recipient address, claim, and email draft before sending via your connected Gmail.
              Spam, unsolicited bulk mail, misleading credentials, or ignoring opt-outs is prohibited.
            </p>
          </section>

          <section className="legal-section">
            <h2>3. External Listings &amp; AI Assistance</h2>
            <p>
              EURAXESS opportunities, Scholars metadata, match scores, and AI-generated drafts are informational aids
              only. Verify deadlines, funding, eligibility, and email addresses directly on official university pages.
            </p>
          </section>

          <section className="legal-section">
            <h2>4. Accounts &amp; Removal</h2>
            <p>
              Keep your login credentials safe. You can disconnect Gmail or permanently delete your account anytime from{" "}
              <strong>Settings</strong>. Accounts that abuse rate or sending limits may be suspended.
            </p>
          </section>

          <section className="legal-section" style={{ marginBottom: 0 }}>
            <h2>5. Contact</h2>
            <p style={{ marginBottom: 0 }}>
              Questions about these terms:{" "}
              <a href="mailto:sumaiyafatihamim@gmail.com">sumaiyafatihamim@gmail.com</a>.
            </p>
          </section>
        </article>
      </main>

      <PublicFooter user={user} />
    </div>
  );
}
