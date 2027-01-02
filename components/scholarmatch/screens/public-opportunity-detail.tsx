import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Banknote,
  Building2,
  Calendar,
  ExternalLink,
  MapPin,
  Sparkles,
} from "lucide-react";
import type { Opportunity } from "@/lib/data";
import {
  getOpportunityFields,
  isFundingCallKind,
  resolveOpportunityDegree,
  resolveOpportunityKind,
} from "@/lib/opportunity-filters";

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
  const degree = resolveOpportunityDegree(item);
  const kind = resolveOpportunityKind(item);
  const fundingCall = isFundingCallKind(item);
  const fields = getOpportunityFields(item);
  const euProgramme =
    item.euFundingProgramme || (item.funded ? "Institutional / National Funding" : "Not specified");
  const locationLabel =
    item.city && !item.country.toLowerCase().includes(item.city.toLowerCase())
      ? `${item.country} · ${item.city}`
      : item.country;

  return (
    <div className="site-container site-section">
      <Link href="/opportunities" className="detail-back">
        <ArrowLeft size={16} /> All opportunities
      </Link>

      <div className="page-heading">
        <div>
          <div className="eyebrow">
            {item.source === "euraxess" ? "EURAXESS UNIVERSITY OPPORTUNITY" : "OPPORTUNITY DETAIL"}
          </div>
          <h1>{item.title}</h1>
          <div className="opp-v2-meta" style={{ marginTop: 10 }}>
            <div className="opp-meta-org">
              <Building2 size={14} />
              <span>
                {orgLabel}
                {item.department && !orgLabel.toLowerCase().includes(item.department.toLowerCase())
                  ? ` · ${item.department}`
                  : ""}
              </span>
            </div>
            <div className="opp-meta-sub">
              <span>
                <MapPin size={14} /> {locationLabel}
              </span>
              {deadlineLabel && (
                <span className="opp-meta-deadline">
                  <Calendar size={14} /> Due {deadlineLabel}
                </span>
              )}
              <span className="opp-meta-programme">
                <Award size={14} /> {euProgramme}
              </span>
            </div>
          </div>
        </div>

        <div className="header-actions">
          <span className={`opp-kind-pill ${fundingCall ? "is-funding-call" : ""}`}>{kind}</span>
          {item.fundingAmount && (
            <span className="opp-amount-pill">
              <Banknote size={14} /> {item.fundingAmount}
            </span>
          )}
        </div>
      </div>

      <div className="detail-layout">
        <section className="panel detail-hero">
          <div className="opp-v2-tags" style={{ marginBottom: 16 }}>
            <span className="opp-type-pill">{degree}</span>
            <span className={`opp-kind-pill ${fundingCall ? "is-funding-call" : ""}`}>{kind}</span>
            {fields.map((field) => (
              <span className="opp-tag is-field" key={field}>
                {field}
              </span>
            ))}
          </div>

          <h2>About this opportunity</h2>
          <p className="detail-meta">{item.description}</p>

          <h3>Funding &amp; program summary</h3>
          <ul className="detail-list">
            <li>
              <strong>University:</strong> {orgLabel}
            </li>
            {item.department && (
              <li>
                <strong>Department:</strong> {item.department}
              </li>
            )}
            <li>
              <strong>Degree level:</strong> {degree}
            </li>
            <li>
              <strong>Category:</strong> {kind}
            </li>
            <li>
              <strong>EU Funding Programme:</strong> {euProgramme}
            </li>
            {item.fundingAmount && (
              <li>
                <strong>Mentioned funding:</strong> {item.fundingAmount}
              </li>
            )}
            <li>
              <strong>Research fields:</strong> {fields.join(", ")}
            </li>
            {item.careerStage && (
              <li>
                <strong>Career stage:</strong> {item.careerStage}
              </li>
            )}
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
          <h3>Track &amp; reach supervisors</h3>
          <p>
            Sign in to save this opportunity into your 5-stage application tracker, discover matching university
            professors in Scholars, and draft tailored outreach emails.
          </p>
          <div className="site-cta-actions">
            <Link href="/sign-up" className="btn btn-primary" style={{ width: "100%" }}>
              Create free account <ArrowRight size={15} />
            </Link>
            <Link href="/sign-in" className="btn btn-light" style={{ width: "100%" }}>
              Sign in
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
