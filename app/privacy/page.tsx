import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/public/site-chrome";
import { getOptionalAuthenticatedUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Privacy Policy | ScholarMatch",
  description:
    "How ScholarMatch collects, protects, retains, and handles account data and Google API user data including gmail.send and gmail.readonly.",
};

export default async function PrivacyPolicyPage() {
  const user = await getOptionalAuthenticatedUser();

  return (
    <div className="site-shell">
      <PublicHeader user={user} active="privacy" />

      <main className="site-main site-container site-section-narrow">
        <article className="panel legal-card">
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            LEGAL &amp; DATA PROTECTION
          </div>
          <h1>Privacy Policy</h1>
          <p className="legal-date">
            Effective January 2, 2027 · ScholarMatch (https://scholarmatch2.vercel.app)
          </p>

          <div className="legal-summary">
            <ShieldCheck size={18} />
            <div>
              <strong>Quick summary:</strong> Public opportunities require no account. Profile data stays inside your
              private workspace for match scoring and is never sold or sent to universities. Optional Gmail access is
              used strictly to send emails you approve and detect replies on those outreach threads.
            </div>
          </div>

          <section className="legal-section">
            <h2>1. What We Collect</h2>
            <ul>
              <li>
                <strong>Account info:</strong> Name, email, and (for password logins) a salted <code>scrypt</code>{" "}
                hash—never plaintext passwords.
              </li>
              <li>
                <strong>Workspace &amp; CV data:</strong> Optional academic details (GPA, IELTS, skills, interests,
                projects, Scholar URL, tracked items, and drafts). CVs used for extraction are
                parsed in memory. A CV file is stored only if you click <strong>Save CV</strong>, in a private Supabase
                Storage bucket, until you replace it, delete it, or delete your account.
              </li>
              <li>
                <strong>Outreach logs &amp; safety settings:</strong> Do-Not-Contact entries, retention preferences,
                daily send caps, metadata of emails you send via ScholarMatch, and reply-classification snippets.
              </li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>2. Google User Data &amp; Gmail API Limited Use</h2>
            <p>When you sign in with Google or connect Gmail, ScholarMatch requests only these scopes:</p>
            <ul>
              <li>
                <code>openid</code>, <code>userinfo.email</code>, <code>userinfo.profile</code> — to authenticate you
                and show your name and email in your workspace.
              </li>
              <li>
                <code>gmail.send</code> — to send an outreach email or follow-up <strong>only after you review,
                approve, and click Send</strong>.
              </li>
              <li>
                <code>gmail.readonly</code> — strictly to check replies on Gmail threads stored in your own outreach
                logs (up to 25 recent unanswered threads per sync). We do not bulk-scan unrelated emails.
              </li>
            </ul>
            <p>
              ScholarMatch never requests <code>gmail.modify</code> or full mailbox access, never deletes or labels
              emails, never sells Google user data, never uses it for ads, and never trains AI models on your emails or
              OAuth tokens. Use and transfer of Google API data adheres to the{" "}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noopener noreferrer"
              >
                Google API Services User Data Policy
              </a>
              , including Limited Use requirements.
            </p>
          </section>

          <section className="legal-section">
            <h2>3. Security &amp; Third-Party Services</h2>
            <ul>
              <li>
                <strong>Security:</strong> Google OAuth tokens are encrypted at rest with AES-256-GCM. Sessions use
                HTTP-only, SameSite cookies with SHA-256 hashed tokens in PostgreSQL (Supabase) with Row-Level Security
                over TLS.
              </li>
              <li>
                <strong>Infrastructure &amp; APIs:</strong> Hosted on Vercel and Supabase. Public discovery queries
                OpenAlex, EURAXESS, arXiv, Semantic Scholar, and Google Scholar links.
              </li>
              <li>
                <strong>Optional AI actions:</strong> Gemini (with optional Anthropic/OpenAI/OpenRouter fallbacks)
                receives only the text or CV you submit for extraction, drafting, review, or reply classification—never your
                OAuth tokens or mailbox.
              </li>
            </ul>
          </section>

          <section className="legal-section">
            <h2>4. Retention, Disconnect &amp; Deletion</h2>
            <ul>
              <li>
                Adjust your retention preference (30–730 days) or click <strong>Disconnect Gmail</strong> anytime in{" "}
                <strong>Settings</strong> or <strong>Outreach</strong> to wipe encrypted tokens immediately.
              </li>
              <li>
                Revoke Google access anytime at{" "}
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  myaccount.google.com/permissions
                </a>
                .
              </li>
              <li>
                Use <strong>Delete Account</strong> in <strong>Settings</strong> to permanently erase your account,
                workspace, saved CV, sessions, tokens, logs, and Do-Not-Contact list.
              </li>
            </ul>
          </section>

          <section className="legal-section" style={{ marginBottom: 0 }}>
            <h2>5. Children &amp; Contact</h2>
            <p style={{ marginBottom: 0 }}>
              ScholarMatch is built for university students and graduate applicants (not children under 13). Material
              updates refresh the effective date above. Questions or deletion requests:{" "}
              <a href="mailto:sumaiyafatihamim@gmail.com">sumaiyafatihamim@gmail.com</a>. Read our{" "}
              <Link href="/terms">Terms of Service</Link>.
            </p>
          </section>
        </article>
      </main>

      <PublicFooter user={user} />
    </div>
  );
}
