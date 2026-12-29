import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms of Service | ScholarMatch",
  description: "Terms and acceptable use guidelines for ScholarMatch.",
};

const sectionStyle = { marginBottom: 24 } as const;
const headingStyle = { fontSize: 18, marginBottom: 10, color: "#17223e" } as const;
const paragraphStyle = { fontSize: 14, lineHeight: 1.7, color: "#4b5870", marginBottom: 10 } as const;

export default function TermsOfServicePage() {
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
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/sign-in">Sign in</Link>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 880, margin: "0 auto", padding: "40px 24px 64px" }}>
        <article className="panel" style={{ padding: "36px 38px" }}>
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            TERMS &amp; CONDITIONS
          </div>
          <h1 style={{ fontSize: 32, marginBottom: 8 }}>Terms of Service</h1>
          <p style={{ fontSize: 13, color: "#7b879d", marginBottom: 28 }}>
            Effective date: December 29, 2026 · Application: ScholarMatch (https://scholarmatch2.vercel.app)
          </p>

          <section style={sectionStyle}>
            <h2 style={headingStyle}>1. Acceptance of Terms</h2>
            <p style={paragraphStyle}>
              By creating an account or using ScholarMatch, you agree to these Terms of Service and our{" "}
              <Link href="/privacy" style={{ color: "#365ee8", fontWeight: 700, textDecoration: "underline" }}>
                Privacy Policy
              </Link>
              .
            </p>
          </section>

          <section style={sectionStyle}>
            <h2 style={headingStyle}>2. Responsible Outreach &amp; Accuracy</h2>
            <p style={paragraphStyle}>
              You are responsible for reviewing every email draft, recipient address, and academic claim before sending
              any message through your connected Gmail account. Do not use ScholarMatch to send spam, unsolicited bulk
              email, misleading credentials, or messages that violate recipient preferences or applicable law. Always
              respect opt-outs by adding contacts to your Do-Not-Contact list.
            </p>
          </section>

          <section style={sectionStyle}>
            <h2 style={headingStyle}>3. External Data &amp; AI Assistance</h2>
            <p style={paragraphStyle}>
              Opportunities, researcher metadata, match scores, email discovery results, and AI-generated drafts are
              provided as informational assistance only. Admission requirements, deadlines, and contact addresses should
              be verified directly with the relevant university or faculty member.
            </p>
          </section>

          <section style={sectionStyle}>
            <h2 style={headingStyle}>4. Account Security &amp; Termination</h2>
            <p style={paragraphStyle}>
              Keep your account credentials secure. You may disconnect Gmail or permanently delete your account at any
              time from <strong>Settings</strong>. We reserve the right to suspend accounts that abuse sending limits,
              rate limits, or external API integrations.
            </p>
          </section>

          <section style={{ marginBottom: 0 }}>
            <h2 style={headingStyle}>5. Contact</h2>
            <p style={{ ...paragraphStyle, marginBottom: 0 }}>
              Questions about these terms can be sent to{" "}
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
