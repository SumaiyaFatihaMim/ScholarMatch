import Link from "next/link";
import {
  ArrowRight,
  Compass,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  ClipboardCheck,
} from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/public/site-chrome";
import { OpportunityCard } from "@/components/scholarmatch/opportunity-card";
import { getOptionalAuthenticatedUser } from "@/lib/auth";
import { loadPublicOpportunities } from "@/lib/public-opportunities";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [user, allOpportunities] = await Promise.all([
    getOptionalAuthenticatedUser(),
    loadPublicOpportunities(),
  ]);
  const dashboardHref = user?.isAdmin ? "/admin" : "/dashboard";
  const featured = allOpportunities.slice(0, 4);
  const fundedCount = allOpportunities.filter((o) => o.funded).length;
  const countryCount = new Set(allOpportunities.map((o) => o.country).filter(Boolean)).size;

  return (
    <div className="site-shell">
      <PublicHeader user={user} active="home" />

      <main className="site-main">
        {/* Hero Section */}
        <section className="landing-hero">
          <div className="site-container">
            <div className="landing-hero-inner">
              <div className="eyebrow">
                <span className="eyebrow-dot" />
                GRADUATE RESEARCH &amp; SCHOLAR MATCHING
              </div>
              <h1 className="landing-title">
                Discover funded opportunities, match <span>Scholars</span>, and send thoughtful outreach.
              </h1>
              <p className="landing-subtitle">
                ScholarMatch helps Master&apos;s and PhD applicants browse live EURAXESS funding calls openly,
                discover faculty advisors via OpenAlex and Google Scholar, track applications in one pipeline, and send
                user-approved outreach emails directly from Gmail.
              </p>

              <div className="landing-cta-row">
                <Link href={user ? dashboardHref : "/sign-up"} className="btn btn-primary">
                  {user ? "Open your workspace" : "Create free account"} <ArrowRight size={16} />
                </Link>
                <Link href="/opportunities" className="btn btn-light">
                  <Compass size={16} /> Browse opportunities
                </Link>
              </div>

              <div className="landing-highlights">
                <span>
                  <CheckCircle2 size={14} /> Free university opportunity board
                </span>
                <span>
                  <CheckCircle2 size={14} /> Scholarships, fellowships &amp; funded degrees
                </span>
                <span>
                  <CheckCircle2 size={14} /> Consent-first Gmail sending
                </span>
              </div>
            </div>

            {allOpportunities.length > 0 && (
              <div className="landing-stats-bar">
                <div>
                  <strong>{allOpportunities.length}+</strong>
                  <span>Live research listings</span>
                </div>
                <div>
                  <strong>{fundedCount}</strong>
                  <span>Funded positions</span>
                </div>
                <div>
                  <strong>{countryCount}</strong>
                  <span>Countries represented</span>
                </div>
                <div>
                  <strong>5</strong>
                  <span>Tracker stages</span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Public Live Opportunities Preview */}
        <section className="site-container landing-section">
          <div className="landing-section-head">
            <div>
              <div className="eyebrow">LIVE FROM EURAXESS</div>
              <h2>Latest university funding &amp; degree opportunities</h2>
              <p>Open to browse without signing in. Filter by country, degree level, and research field.</p>
            </div>
            <Link href="/opportunities" className="btn btn-light">
              View all{allOpportunities.length > 0 ? ` (${allOpportunities.length})` : ""} <ArrowRight size={15} />
            </Link>
          </div>

          {featured.length > 0 ? (
            <div className="landing-opp-grid">
              {featured.map((item) => (
                <OpportunityCard key={item.id} opportunity={item} compact />
              ))}
            </div>
          ) : (
            <div className="panel landing-empty-opps">
              <Compass size={24} color="#365ee8" />
              <div>
                <h3>Browse live research openings</h3>
                <p>Open the live opportunities board to pull current funded PhD and postdoc listings from EURAXESS.</p>
              </div>
              <Link href="/opportunities" className="btn btn-primary btn-small">
                Open board <ArrowRight size={14} />
              </Link>
            </div>
          )}
        </section>

        {/* Core Features */}
        <section className="site-container landing-section">
          <div className="landing-section-head">
            <div>
              <div className="eyebrow">WHY SCHOLARMATCH</div>
              <h2>Everything you need from discovery to reply</h2>
            </div>
          </div>

          <div className="landing-features-grid">
            <div className="panel landing-feature-card">
              <div className="metric-icon violet">
                <Compass size={19} />
              </div>
              <h3>Live University Opportunities</h3>
              <p>
                Discover EURAXESS university scholarships, fellowships, and funded Master&apos;s, PhD &amp; Postdoc
                openings by country, degree, and research field.
              </p>
            </div>

            <div className="panel landing-feature-card">
              <div className="metric-icon teal">
                <GraduationCap size={19} />
              </div>
              <h3>Scholars Directory</h3>
              <p>
                Filter researchers by target countries and topics, compare h-index and recent papers, and verify
                institutional domains.
              </p>
            </div>

            <div className="panel landing-feature-card">
              <div className="metric-icon sky">
                <Sparkles size={19} />
              </div>
              <h3>AI Drafting &amp; Review</h3>
              <p>
                Draft concise outreach emails, SOP feedback, and CV bullet improvements grounded strictly in your own
                profile details.
              </p>
            </div>

            <div className="panel landing-feature-card">
              <div className="metric-icon orange">
                <ClipboardCheck size={19} />
              </div>
              <h3>Tracker &amp; Gmail Outreach</h3>
              <p>
                Track applications across five stages and optionally send approved emails via Gmail with daily caps and
                reply detection.
              </p>
            </div>
          </div>
        </section>

        {/* Compact Google Limited Use Note right above Footer */}
        <section className="site-container landing-privacy-wrap">
          <div className="landing-privacy-note">
            <ShieldCheck size={17} />
            <p>
              <strong>Privacy &amp; Google API Limited Use:</strong> Optional Gmail integration requests{" "}
              <code>gmail.send</code> only to send emails you approve and <code>gmail.readonly</code> only to check
              replies on those outreach threads. It never modifies or deletes your inbox. See our{" "}
              <Link href="/privacy">Privacy Policy</Link> and <Link href="/terms">Terms</Link>.
            </p>
          </div>
        </section>
      </main>

      <PublicFooter user={user} />
    </div>
  );
}
