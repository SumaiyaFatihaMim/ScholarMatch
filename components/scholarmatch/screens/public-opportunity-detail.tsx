import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  ExternalLink,
  MapPin,
  Sparkles,
} from "lucide-react";
import type { Opportunity } from "@/lib/data";

function safeHref(url?: string): string {
  if (!url) return "";
  return url.startsWith("https://") || url.startsWith("http://") ? url : "";
}

function formatDeadline(deadline?: string | null): string {
  if (!deadline) return "";
  return (
    deadline
      .replace(/\s*[-–]\s*\d{1,2}:\d{2}.*$/, "")
      .replace(/\s*\([^)]*\)\s*$/, "")
      .trim() || deadline.trim()
  );
}

function formatOrgName(name: string): string {
  const clean = name.replace(/\s+/g, " ").trim();
  const letters = clean.replace(/[^A-Za-z]/g, "");
  if (letters.length > 8 && letters === letters.toUpperCase()) {
    return clean.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
  }
  return clean;
}

export default function PublicOpportunityDetail({ item }: { item: Opportunity | null }) {
  if (!item) {
    return (
      <div className="site-container site-section">
        <div className="panel" style={{ padding: 36, textAlign: "center" }}>
          <h1 style={{ fontSize: 24, marginBottom: 8 }}>Opportunity not found</h1>
          <p className="detail-meta" style={{ marginBottom: 20 }}>
            This listing may have expired or been replaced by a newer live sync.
          </p>
          <Link href="/opportunities" className="btn btn-primary">
            <ArrowLeft size={15} /> Browse live opportunities
          </Link>
        </div>
      </div>
    );
  }

  const officialUrl = safeHref(item.url);
  const deadlineLabel = formatDeadline(item.deadline);
  const orgLabel = formatOrgName(item.organization);

  return (
    <div className="site-container site-section">
      <Link href="/opportunities" className="detail-back">
        <ArrowLeft size={16} /> All opportunities
      </Link>

      <div className="page-heading">
        <div>
          <div className="eyebrow">
            {item.source === "euraxess" ? "EURAXESS LIVE LISTING" : "OPPORTUNITY DETAIL"}
          </div>
          <h1>{item.title}</h1>
          <div className="opp-v2-meta" style={{ marginTop: 10 }}>
            <div className="opp-meta-org">
              <Building2 size={14} /> <span>{orgLabel}</span>
            </div>
            <div className="opp-meta-sub">
              <span>
                <MapPin size={14} /> {item.country}
              </span>
              {deadlineLabel && (
                <span className="opp-meta-deadline">
                  <Calendar size={14} /> Due {deadlineLabel}
                </span>
              )}
            </div>
          </div>
        </div>
        <span className={`opp-status-pill ${item.funded ? "is-funded" : ""}`}>
          {item.funded ? "Funded position" : "Funding unspecified"}
        </span>
      </div>

      <div className="detail-layout">
        <section className="panel detail-hero">
          <div className="opp-v2-tags" style={{ marginBottom: 16 }}>
            <span className="opp-type-pill">{item.type}</span>
            <span className="opp-tag">{item.area}</span>
            {item.funded && <span className="opp-tag is-funded">Funded</span>}
          </div>
          <h2>About this opportunity</h2>
          <p className="detail-meta">{item.description}</p>
          <h3>Criteria summary</h3>
          <ul className="detail-list">
            <li>GPA minimum: {item.gpaMin ?? "Not specified"}</li>
            <li>IELTS minimum: {item.ieltsMin ?? "Not specified"}</li>
            <li>Skills: {item.skills.join(", ") || "Not specified"}</li>
            <li>Funding: {item.funded ? "Funded / paid research role" : "Not specified"}</li>
          </ul>
          <div className="detail-actions">
            {officialUrl && (
              <a
                className="btn btn-primary"
                href={officialUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open official posting <ExternalLink size={15} />
              </a>
            )}
            <Link className="btn btn-light" href="/opportunities">
              Back to listings
            </Link>
          </div>
        </section>

        <aside className="site-cta-card">
          <div className="site-cta-icon">
            <Sparkles size={20} />
          </div>
          <h3>Check your personal fit</h3>
          <p>
            Sign in to compare this position with your GPA, IELTS score, projects, and research skills—and save it to
            your 5-stage application tracker.
          </p>
          <div className="site-cta-actions">
            <Link href="/sign-up" className="btn btn-primary" style={{ width: "100%" }}>
              Create free account <ArrowRight size={15} />
            </Link>
            <Link href="/sign-in" className="btn btn-light" style={{ width: "100%" }}>
              Sign in to score
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
