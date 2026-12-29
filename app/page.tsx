import Link from "next/link";
import { ArrowRight, Compass, GraduationCap, Mail, Search, ShieldCheck, Sparkles } from "lucide-react";
import { getAuthenticatedUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getAuthenticatedUser();
  const dashboardHref = user?.isAdmin ? "/admin" : "/dashboard";

  return (
    <div style={{ minHeight: "100vh", background: "#f7f9fc", color: "#17223e", display: "flex", flexDirection: "column" }}>
      <header
        style={{
          background: "#fff",
          borderBottom: "1px solid #e8ecf3",
          padding: "16px 24px",
        }}
      >
        <div
          style={{
            maxWidth: 1120,
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <Link href="/" style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 800, fontSize: 18 }}>
            <span className="brand-mark" style={{ width: 34, height: 34, borderRadius: 10 }}>
              <GraduationCap size={19} strokeWidth={2.5} />
            </span>
            <span style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: "-0.5px" }}>
              Scholar<span style={{ color: "#365ee8" }}>Match</span>
            </span>
          </Link>

          <nav style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 13, fontWeight: 600, color: "#52607b" }}>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms</Link>
            {user ? (
              <Link href={dashboardHref} className="btn btn-primary btn-small">
                Open Dashboard <ArrowRight size={14} />
              </Link>
            ) : (
              <>
                <Link href="/sign-in" className="btn btn-light btn-small">
                  Sign in
                </Link>
                <Link href="/sign-up" className="btn btn-primary btn-small">
                  Get started
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main style={{ flex: 1, maxWidth: 1120, width: "100%", margin: "0 auto", padding: "56px 24px 64px" }}>
        <section style={{ maxWidth: 740, marginBottom: 48 }}>
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            GRADUATE RESEARCH &amp; SUPERVISOR MATCHING
          </div>
          <h1 style={{ fontSize: 40, lineHeight: 1.15, letterSpacing: "-1.4px", marginBottom: 16 }}>
            Find your research fit, match supervisors, and send thoughtful outreach.
          </h1>
          <p style={{ fontSize: 16, lineHeight: 1.65, color: "#5f6e86", marginBottom: 28 }}>
            ScholarMatch helps Master&apos;s and PhD applicants discover live funded research positions from EURAXESS,
            match faculty advisors via OpenAlex and Google Scholar interest profiles, organize applications in a
            five-stage tracker, and send user-approved outreach emails directly from their own Gmail account.
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link href={user ? dashboardHref : "/sign-up"} className="btn btn-primary">
              {user ? "Go to your workspace" : "Create free account"} <ArrowRight size={16} />
            </Link>
            <Link href="/sign-in" className="btn btn-light">
              Sign in with email or Google
            </Link>
          </div>
        </section>

        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 18,
            marginBottom: 40,
          }}
        >
          <div className="panel">
            <div className="metric-icon violet">
              <Compass size={19} />
            </div>
            <h2 style={{ fontSize: 16, marginBottom: 8 }}>Live Opportunity Scoring</h2>
            <p style={{ fontSize: 13, lineHeight: 1.6, color: "#68768f", margin: 0 }}>
              Evaluates live EURAXESS openings against your GPA, IELTS, skills, and research interests with transparent
              eligibility checks.
            </p>
          </div>

          <div className="panel">
            <div className="metric-icon teal">
              <Search size={19} />
            </div>
            <h2 style={{ fontSize: 16, marginBottom: 8 }}>Supervisor Discovery</h2>
            <p style={{ fontSize: 13, lineHeight: 1.6, color: "#68768f", margin: 0 }}>
              Filter researchers by target destination countries and field of interests, compare h-index and recent
              publications, and verify institutional domains.
            </p>
          </div>

          <div className="panel">
            <div className="metric-icon sky">
              <Sparkles size={19} />
            </div>
            <h2 style={{ fontSize: 16, marginBottom: 8 }}>AI-Assisted Drafting &amp; Review</h2>
            <p style={{ fontSize: 13, lineHeight: 1.6, color: "#68768f", margin: 0 }}>
              Draft concise outreach emails, single follow-ups, SOP feedback, and CV bullet improvements grounded only
              in the profile details you provide.
            </p>
          </div>

          <div className="panel">
            <div className="metric-icon orange">
              <Mail size={19} />
            </div>
            <h2 style={{ fontSize: 16, marginBottom: 8 }}>Consent-First Gmail Outreach</h2>
            <p style={{ fontSize: 13, lineHeight: 1.6, color: "#68768f", margin: 0 }}>
              Optionally connect Gmail with <code>gmail.send</code> and <code>gmail.readonly</code> to send only emails
              you review and approve and detect replies on those outreach threads—with daily caps and a Do-Not-Contact
              list.
            </p>
          </div>
        </section>

        <section className="notice" style={{ marginBottom: 0 }}>
          <ShieldCheck size={18} />
          <div>
            <strong>Privacy &amp; Google API Limited Use:</strong> ScholarMatch requests <code>gmail.send</code> to
            transmit outreach emails you explicitly approve and <code>gmail.readonly</code> only to check for replies on
            those specific outreach threads. It never modifies or deletes messages in your inbox. Read our full{" "}
            <Link href="/privacy" style={{ color: "#365ee8", fontWeight: 700, textDecoration: "underline" }}>
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/terms" style={{ color: "#365ee8", fontWeight: 700, textDecoration: "underline" }}>
              Terms of Service
            </Link>
            .
          </div>
        </section>
      </main>

      <footer style={{ borderTop: "1px solid #e8ecf3", background: "#fff", padding: "20px 24px" }}>
        <div
          style={{
            maxWidth: 1120,
            margin: "0 auto",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            flexWrap: "wrap",
            fontSize: 12,
            color: "#7b879d",
          }}
        >
          <span>© 2026 ScholarMatch. Contact: sumaiyafatihamim@gmail.com</span>
          <div style={{ display: "flex", gap: 18 }}>
            <Link href="/privacy" style={{ fontWeight: 600, color: "#52607b" }}>
              Privacy Policy
            </Link>
            <Link href="/terms" style={{ fontWeight: 600, color: "#52607b" }}>
              Terms of Service
            </Link>
            <Link href="/sign-in" style={{ fontWeight: 600, color: "#52607b" }}>
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
