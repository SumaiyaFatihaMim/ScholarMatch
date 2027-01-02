"use client";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Banknote,
  Bookmark,
  BookmarkCheck,
  Building2,
  Calendar,
  ExternalLink,
  MapPin,
} from "lucide-react";
import type { Opportunity } from "@/lib/data";
import {
  getOpportunityFields,
  isFundingCallKind,
  resolveOpportunityDegree,
  resolveOpportunityKind,
} from "@/lib/opportunity-filters";
import { first, safeURL } from "./ui";

function orgToneIndex(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 5;
}

function formatDeadline(deadline?: string | null): string {
  if (!deadline) return "";
  const dateOnly = deadline
    .replace(/\s*[-–]\s*\d{1,2}:\d{2}.*$/, "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim();
  const clean = dateOnly || deadline.trim();
  if (clean.length > 28 || !/\d/.test(clean)) return "Check official deadline";
  return `Due ${clean}`;
}

function cleanHtmlText(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&raquo;|&#187;/g, "›")
    .replace(/&laquo;|&#171;/g, "‹")
    .replace(/&ndash;|&#8211;/g, "–")
    .replace(/&mdash;|&#8212;/g, "—")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 ? String.fromCodePoint(n) : "";
    })
    .replace(/\s+/g, " ")
    .trim();
}

function formatOrgName(name: string): string {
  const clean = cleanHtmlText(name);
  if (!clean) return "University";
  const letters = clean.replace(/[^A-Za-z]/g, "");
  if (letters.length > 8 && letters === letters.toUpperCase()) {
    return clean.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
  }
  return clean;
}

export function OpportunityCard({
  opportunity: o,
  tracked = false,
  compact = false,
  onTrack,
}: {
  opportunity: Opportunity;
  tracked?: boolean;
  compact?: boolean;
  onTrack?: () => void;
}) {
  const detailHref = `/opportunities/${encodeURIComponent(o.id)}`;
  const tone = orgToneIndex(o.organization || o.title);
  const officialUrl = o.url ? safeURL(o.url) : "";
  const isLive = o.source === "euraxess";
  const degreeLabel = resolveOpportunityDegree(o);
  const kindLabel = resolveOpportunityKind(o);
  const fundingCall = isFundingCallKind(o);
  const deadlineLabel = formatDeadline(o.deadline);
  const orgLabel = formatOrgName(o.organization);
  const deptLabel = o.department ? cleanHtmlText(o.department) : "";
  const titleLabel = cleanHtmlText(o.title);
  const descLabel = cleanHtmlText(o.description);
  const fields = getOpportunityFields(o).map(cleanHtmlText);
  const euProgramme = o.euFundingProgramme
    ? cleanHtmlText(o.euFundingProgramme)
    : o.funded
      ? "Institutional / National Funding"
      : "";
  const isEuGrant =
    Boolean(euProgramme) && !/institutional \/ national/i.test(euProgramme);
  const locationLabel = o.city && !o.country.toLowerCase().includes(o.city.toLowerCase())
    ? `${o.country} · ${cleanHtmlText(o.city)}`
    : o.country;

  return (
    <article className={`opp-v2-card ${compact ? "is-compact" : ""}`}>
      {/* Row 1: Top strip with org monogram, source, degree, opportunity kind, and funding amount/status */}
      <div className="opp-v2-top">
        <div className="opp-v2-top-left">
          <div className={`opp-v2-org opp-tone-${tone}`} aria-hidden="true">
            {first(orgLabel)}
          </div>
          <div className="opp-v2-badges">
            <span className={`opp-source-pill ${isLive ? "is-live" : ""}`}>
              {isLive && <span className="opp-live-dot" aria-hidden="true" />}
              {isLive ? "EURAXESS" : "Curated"}
            </span>
            <span className="opp-type-pill">{degreeLabel}</span>
            <span className={`opp-kind-pill ${fundingCall ? "is-funding-call" : ""}`}>
              {kindLabel}
            </span>
          </div>
        </div>

        {o.fundingAmount ? (
          <span className="opp-amount-pill" title="Mentioned funding amount">
            <Banknote size={13} />
            {cleanHtmlText(o.fundingAmount)}
          </span>
        ) : (
          <span className={`opp-status-pill ${isEuGrant ? "is-eu" : "is-funded"}`}>
            {isEuGrant ? "EU Funded" : "University Funded"}
          </span>
        )}
      </div>

      {/* Row 2: Full-width title */}
      <Link href={detailHref} className="opp-v2-title-link">
        <h3>{titleLabel}</h3>
      </Link>

      {/* Row 3: University, Department, Location, Deadline, and EU Funding Programme */}
      <div className="opp-v2-meta">
        <div className="opp-meta-org">
          <Building2 size={13} />
          <span>
            {orgLabel}
            {deptLabel && !orgLabel.toLowerCase().includes(deptLabel.toLowerCase())
              ? ` · ${deptLabel}`
              : ""}
          </span>
        </div>
        <div className="opp-meta-sub">
          <span>
            <MapPin size={13} />
            {locationLabel}
          </span>
          {deadlineLabel && (
            <span className="opp-meta-deadline">
              <Calendar size={13} />
              {deadlineLabel}
            </span>
          )}
          {euProgramme && (
            <span className={`opp-meta-programme ${isEuGrant ? "is-eu" : ""}`}>
              <Award size={13} />
              {euProgramme}
            </span>
          )}
        </div>
      </div>

      {/* Row 4: Clean clamped summary */}
      <p className="opp-v2-desc">{descLabel}</p>

      {/* Row 5: All Research Fields & Subfields */}
      <div className="opp-v2-tags">
        {(compact ? fields.slice(0, 3) : fields).map((field) => (
          <span className="opp-tag is-field" key={field}>
            {field}
          </span>
        ))}
        {!compact && o.offersCount && o.offersCount > 1 && (
          <span className="opp-tag is-skill">{o.offersCount} positions</span>
        )}
      </div>

      {/* Row 6: Balanced action footer */}
      <div className="opp-v2-foot">
        <Link href={detailHref} className="opp-breakdown-btn">
          View details <ArrowRight size={14} />
        </Link>

        <div className="opp-v2-actions">
          {officialUrl && (
            <a
              className="btn btn-small btn-light"
              href={officialUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Official <ExternalLink size={13} />
            </a>
          )}
          {onTrack && (
            <button
              type="button"
              className={`btn btn-small ${tracked ? "btn-light" : "btn-primary"}`}
              onClick={onTrack}
              disabled={tracked}
            >
              {tracked ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
              {tracked ? "Tracked" : "Track"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
