import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy | ScholarMatch",
  description:
    "How ScholarMatch collects, uses, encrypts, retains, and protects account data and Google API user data including gmail.send and gmail.readonly.",
};

const sectionStyle = {
  marginBottom: 28,
} as const;

const headingStyle = {
  fontSize: 18,
  marginBottom: 10,
  color: "#17223e",
} as const;

const paragraphStyle = {
  fontSize: 14,
  lineHeight: 1.7,
  color: "#4b5870",
  marginBottom: 10,
} as const;

const listStyle = {
  fontSize: 14,
  lineHeight: 1.75,
  color: "#4b5870",
  paddingLeft: 20,
  margin: "8px 0 12px",
} as const;

export default function PrivacyPolicyPage() {
  return (
    <div style={{ minHeight: "100vh", background: "#f7f9fc", color: "#17223e" }}>
      <header style={{ background: "#fff", borderBottom: "1px solid #e8ecf3", padding: "16px 24px" }}>
        <div
          style={{
            maxWidth: 880,
            margin: "0 auto",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <Link href="/" style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 800, fontSize: 18 }}>
            <span className="brand-mark" style={{ width: 32, height: 32, borderRadius: 9 }}>
              <GraduationCap size={18} strokeWidth={2.5} />
            </span>
            <span style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: "-0.5px" }}>
              Scholar<span style={{ color: "#365ee8" }}>Match</span>
            </span>
          </Link>
          <div style={{ display: "flex", gap: 16, fontSize: 13, fontWeight: 600, color: "#52607b" }}>
            <Link href="/">Home</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/sign-in">Sign in</Link>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 880, margin: "0 auto", padding: "40px 24px 64px" }}>
        <article className="panel" style={{ padding: "36px 38px" }}>
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            LEGAL &amp; DATA PROTECTION
          </div>
          <h1 style={{ fontSize: 32, marginBottom: 8 }}>Privacy Policy</h1>
          <p style={{ fontSize: 13, color: "#7b879d", marginBottom: 28 }}>
            Effective date: December 29, 2026 · Application: ScholarMatch (https://scholarmatch2.vercel.app)
          </p>

          <section style={sectionStyle}>
            <h2 style={headingStyle}>1. Overview</h2>
            <p style={paragraphStyle}>
              ScholarMatch helps graduate applicants evaluate research opportunities, discover academic supervisors,
              track applications, and optionally send personalized outreach emails via their own Gmail account. This
              Privacy Policy explains what information we collect, how we use it, how Google user data is handled, and
              how you can manage or delete your data at any time.
            </p>
          </section>

          <section style={sectionStyle}>
            <h2 style={headingStyle}>2. Information We Collect</h2>
            <ul style={listStyle}>
              <li>
                <strong>Account information:</strong> Your name, email address, and—when you register with email and
                password—a salted, one-way <code>scrypt</code> password hash. We never store plaintext passwords.
              </li>
              <li>
                <strong>Academic &amp; research workspace data:</strong> Optional profile fields you enter or import
                (university, target degree, GPA, IELTS score, skills, research interests, projects, statement of purpose,
                Google Scholar URL, tracked applications, shortlisted professors, and outreach drafts).
              </li>
              <li>
                <strong>Uploaded CV files:</strong> When you use CV extraction, the uploaded PDF, DOCX, TXT, or MD file
                is processed in memory solely to extract structured profile fields and is <strong>not</strong> stored
                permanently on our servers.
              </li>
              <li>
                <strong>Outreach logs &amp; safety preferences:</strong> Recipients you add to your Do-Not-Contact list,
                your consent and retention preferences, daily send cap settings, metadata of emails you explicitly send
                through ScholarMatch (recipient email, subject, body, Gmail message/thread ID, and timestamp), and reply
                classification metadata (label, short summary, snippet, and notification status) when you check replies.
              </li>
              <li>
                <strong>Google account &amp; OAuth data:</strong> Described in detail in Section 3 below.
              </li>
            </ul>
          </section>

          <section style={sectionStyle}>
            <h2 style={headingStyle}>3. Google User Data &amp; Gmail API Usage</h2>
            <p style={paragraphStyle}>
              When you choose <strong>Continue with Google</strong> or <strong>Connect Gmail</strong>, ScholarMatch
              requests only the following Google OAuth scopes:
            </p>
            <ul style={listStyle}>
              <li>
                <code>openid</code>, <code>https://www.googleapis.com/auth/userinfo.email</code>, and{" "}
                <code>https://www.googleapis.com/auth/userinfo.profile</code> — used strictly to authenticate you,
                create or match your ScholarMatch account, and display your name and email address inside your
                workspace.
              </li>
              <li>
                <code>https://www.googleapis.com/auth/gmail.send</code> — used strictly to send an outreach email (or
                single follow-up) from your Gmail account <strong>only after you review, check the approval box, and
                explicitly click Send</strong>.
              </li>
              <li>
                <code>https://www.googleapis.com/auth/gmail.readonly</code> — used strictly to check Gmail threads for
                messages that you previously sent via ScholarMatch so we can detect professor replies, classify reply
                status (such as Interested, More Info, Not Accepting, Referral, or Auto-Reply), and show an in-app
                notification. We only inspect thread IDs stored in your own outreach logs (up to the 25 most recent
                unanswered threads per sync) and do not bulk-index unrelated messages in your inbox.
              </li>
            </ul>
            <p style={paragraphStyle}>
              <strong>What we never do with Gmail data:</strong> ScholarMatch does <strong>not</strong> request{" "}
              <code>gmail.modify</code> or full mailbox (<code>mail.google.com</code>) scopes. It cannot modify, label,
              or delete emails in your inbox. We never send automated emails without your explicit per-email approval,
              never sell or rent Google user data, never use it for advertising, and never use Google OAuth tokens or
              email contents to train machine-learning or AI models.
            </p>
            <div className="notice" style={{ marginBottom: 0, marginTop: 14 }}>
              <div>
                <strong>Google API Limited Use Disclosure:</strong> ScholarMatch&apos;s use and transfer to any other
                app of information received from Google APIs will adhere to the{" "}
                <a
                  href="https://developers.google.com/terms/api-services-user-data-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "#365ee8", fontWeight: 700, textDecoration: "underline" }}
                >
                  Google API Services User Data Policy
                </a>
                , including the Limited Use requirements.
              </div>
            </div>
          </section>

          <section style={sectionStyle}>
            <h2 style={headingStyle}>4. How We Use Information</h2>
            <ul style={listStyle}>
              <li>To sign you in securely and synchronize your personal workspace across sessions.</li>
              <li>To score live research opportunities and match researchers based on your interests and countries.</li>
              <li>To generate optional outreach drafts, SOP reviews, CV bullet suggestions, and reply classifications
                using only the text you explicitly submit.</li>
              <li>To transmit user-approved outreach emails via the Gmail API and enforce safety controls (daily send
                cap and Do-Not-Contact list).</li>
              <li>To prevent abuse using rate limiting and maintain reliable service operation.</li>
            </ul>
          </section>

          <section style={sectionStyle}>
            <h2 style={headingStyle}>5. Data Storage &amp; Security</h2>
            <ul style={listStyle}>
              <li>
                <strong>Encrypted OAuth tokens:</strong> Google access and refresh tokens stored for Gmail sending are
                encrypted at rest using AES-256-GCM before being written to PostgreSQL.
              </li>
              <li>
                <strong>Database &amp; transport protection:</strong> Application data is stored in hosted PostgreSQL
                (Supabase) with Row-Level Security (RLS) enabled on all tables, accessed over TLS using server-side
                credentials only.
              </li>
              <li>
                <strong>Session security:</strong> Active sessions use HTTP-only, SameSite cookies whose tokens are
                hashed with SHA-256 in the database. Passwords are hashed with <code>scrypt</code> and verified with
                constant-time comparison.
              </li>
            </ul>
          </section>

          <section style={sectionStyle}>
            <h2 style={headingStyle}>6. Third-Party Processors &amp; External Research Feeds</h2>
            <p style={paragraphStyle}>
              To provide ScholarMatch functionality, we rely on the following infrastructure and optional services:
            </p>
            <ul style={listStyle}>
              <li>
                <strong>Vercel:</strong> Web application and serverless API hosting.
              </li>
              <li>
                <strong>Supabase (PostgreSQL &amp; OAuth broker):</strong> Account authentication relay and encrypted
                database storage.
              </li>
              <li>
                <strong>Google APIs (OAuth 2.0 &amp; Gmail API):</strong> Sign-in and user-approved email sending.
              </li>
              <li>
                <strong>Public research APIs:</strong> OpenAlex, EURAXESS, arXiv, Semantic Scholar, and Google Scholar
                profile links queried for researcher discovery and live opportunity listings.
              </li>
              <li>
                <strong>AI providers (optional user-triggered actions):</strong> Google Gemini (and optional fallback
                providers Anthropic, OpenAI, or OpenRouter) receive only the specific profile text, CV upload, draft
                prompt, or reply snippet submitted when you trigger drafting, review, or reply classification. We do{" "}
                <strong>not</strong> share Google OAuth tokens or general mailbox access with any AI provider.
              </li>
            </ul>
            <p style={paragraphStyle}>
              We do not sell, trade, or share your personal data with data brokers or advertisers.
            </p>
          </section>

          <section style={sectionStyle}>
            <h2 style={headingStyle}>7. Data Retention, Disconnecting Gmail &amp; Account Deletion</h2>
            <ul style={listStyle}>
              <li>
                <strong>Retention preference:</strong> Inside <strong>Settings</strong>, you can configure your data
                retention preference (30 to 730 days) and review your consent status.
              </li>
              <li>
                <strong>Disconnect Gmail anytime:</strong> Click <strong>Disconnect Gmail</strong> in{" "}
                <strong>Settings</strong> or <strong>Outreach</strong> to immediately delete your stored encrypted
                Gmail tokens from our database.
              </li>
              <li>
                <strong>Revoke at Google:</strong> You may also revoke ScholarMatch&apos;s access at any time from your{" "}
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "#365ee8", fontWeight: 700, textDecoration: "underline" }}
                >
                  Google Account permissions page
                </a>
                .
              </li>
              <li>
                <strong>Delete your account:</strong> Use the self-service <strong>Delete Account</strong> section in{" "}
                <strong>Settings</strong> to permanently delete your user record, workspace, active sessions, stored
                Gmail tokens, outreach logs, preferences, and Do-Not-Contact entries (cascading deletion in PostgreSQL).
              </li>
            </ul>
          </section>

          <section style={sectionStyle}>
            <h2 style={headingStyle}>8. Children&apos;s Privacy</h2>
            <p style={paragraphStyle}>
              ScholarMatch is intended for university students and graduate research applicants and is not directed at
              children under 13 (or the applicable minimum age in your jurisdiction). We do not knowingly collect data
              from children.
            </p>
          </section>

          <section style={sectionStyle}>
            <h2 style={headingStyle}>9. Changes to This Policy</h2>
            <p style={paragraphStyle}>
              We may update this Privacy Policy as ScholarMatch evolves. When we make material changes, we will update
              the effective date at the top of this page.
            </p>
          </section>

          <section style={{ marginBottom: 0 }}>
            <h2 style={headingStyle}>10. Contact Us</h2>
            <p style={{ ...paragraphStyle, marginBottom: 0 }}>
              If you have questions about this Privacy Policy, your personal data, or a deletion request, contact us at{" "}
              <a
                href="mailto:sumaiyafatihamim@gmail.com"
                style={{ color: "#365ee8", fontWeight: 700, textDecoration: "underline" }}
              >
                sumaiyafatihamim@gmail.com
              </a>
              .
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
