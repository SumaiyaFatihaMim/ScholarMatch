"use client";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  Banknote,
  Bookmark,
  BookmarkCheck,
  Building2,
  Calendar,
  ExternalLink,
  GraduationCap,
  MapPin,
  Sparkles,
} from "lucide-react";
import {
  getOpportunityFields,
  isFundingCallKind,
  resolveOpportunityDegree,
  resolveOpportunityKind,
} from "@/lib/opportunity-filters";
import { safeURL } from "../ui";
import { useScholarMatch } from "../provider";

function formatDeadline(deadline?: string | null): string {
  if (!deadline) return "";
  return (
    deadline
      .replace(/\s*[-–]\s*\d{1,2}:\d{2}.*$/, "")
      .replace(/\s*\([^)]*\)\s*$/, "")
      .trim() || deadline.trim()
  );
}

export default function OpportunityDetail({ id }: { id: string }) {
  const { addTracked, store, opportunities } = useScholarMatch();
  const item = opportunities.find((o) => o.id === id);

  if (!item) {
    return (
      <div className="panel" style={{ padding: 32 }}>
        <h1 style={{ marginBottom: 8 }}>Opportunity not found</h1>
        <p className="detail-meta" style={{ marginBottom: 18 }}>
          This live listing may have expired or been replaced by a newer EURAXESS sync.
        </p>
        <Link href="/opportunities" className="btn btn-primary btn-small">
          <ArrowLeft size={15} /> Back to opportunities
        </Link>
      </div>
    );
  }

  const saved = store.tracked.some((t) => t.kind === "opportunity" && t.id === item.id);
  const officialUrl = item.url ? safeURL(item.url) : "";
  const degree = resolveOpportunityDegree(item);
  const kind = resolveOpportunityKind(item);
  const fundingCall = isFundingCallKind(item);
  const fields = getOpportunityFields(item);
  const deadlineLabel = formatDeadline(item.deadline);
  const euProgramme =
    item.euFundingProgramme || (item.funded ? "Institutional / National Funding" : "Not specified");
  const locationLabel =
    item.city && !item.country.toLowerCase().includes(item.city.toLowerCase())
      ? `${item.country} · ${item.city}`
      : item.country;

  return (
    <>
      <Link href="/opportunities" className="detail-back">
        <ArrowLeft size={17} /> All opportunities
      </Link>

      <div className="page-heading">
        <div>
          <div className="eyebrow">
            {item.source === "euraxess" ? "EURAXESS UNIVERSITY OPPORTUNITY" : "CURATED OPPORTUNITY"}
          </div>
          <h1>{item.title}</h1>
          <div className="opp-v2-meta" style={{ marginTop: 10 }}>
            <div className="opp-meta-org">
              <Building2 size={14} />
              <span>
                {item.organization}
                {item.department &&
                !item.organization.toLowerCase().includes(item.department.toLowerCase())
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

          <h3>Research fields &amp; subfields</h3>
          <div className="opp-v2-tags" style={{ marginBottom: 18 }}>
            {fields.map((field) => (
              <span className="opp-tag is-field" key={field}>
                {field}
              </span>
            ))}
          </div>

          <div className="detail-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={saved}
              onClick={() => addTracked("opportunity", item.id, item.title, item.organization)}
            >
              {saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
              {saved ? "Already tracked" : "Add to application tracker"}
            </button>
            {officialUrl && (
              <a className="btn btn-light" href={officialUrl} target="_blank" rel="noreferrer">
                Official posting <ExternalLink size={15} />
              </a>
            )}
            <Link className="btn btn-light" href="/professors">
              <Sparkles size={15} /> Find supervisors
            </Link>
          </div>
        </section>

        <aside className="panel detail-hero">
          <h2>Funding &amp; program details</h2>
          <ul className="detail-list">
            <li>
              <strong>Institution:</strong> {item.organization}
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
            {item.careerStage && (
              <li>
                <strong>Career stage:</strong> {item.careerStage}
              </li>
            )}
            <li>
              <strong>Location:</strong> {locationLabel}
            </li>
            {item.offersCount && item.offersCount > 0 && (
              <li>
                <strong>Available positions:</strong> {item.offersCount}
              </li>
            )}
            {deadlineLabel && (
              <li>
                <strong>Application deadline:</strong> {deadlineLabel}
              </li>
            )}
            {item.postedAt && (
              <li>
                <strong>Posted:</strong> {item.postedAt}
              </li>
            )}
          </ul>
          <p className="fineprint" style={{ marginTop: 12 }}>
            <GraduationCap size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />
            Always verify full eligibility, stipend, and required documents on the official university or EURAXESS
            posting.
          </p>
        </aside>
      </div>
    </>
  );
}
