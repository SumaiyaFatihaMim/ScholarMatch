"use client";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Building2,
  Calendar,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MapPin,
} from "lucide-react";
import type { Opportunity } from "@/lib/data";
import type { Fit } from "@/lib/matching";
import { ScoreBar, first, safeURL } from "./ui";

function orgToneIndex(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 5;
}

function scoreToneClass(score: number, eligibility: Fit["eligibility"]): string {
  if (eligibility === "Not met" || score === 0) return "is-low";
  if (score >= 70) return "is-high";
  if (score >= 50) return "is-mid";
  return "is-low";
}

function formatDeadline(deadline?: string | null): string {
  if (!deadline) return "";
  // Strip noisy trailing time & timezone segments like "- 17:00 (Europe/Brussels)"
  const dateOnly = deadline
    .replace(/\s*[-–]\s*\d{1,2}:\d{2}.*$/, "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim();
  return dateOnly || deadline.trim();
}

function resolveTypeLabel(title: string, rawType: string): string {
  const lower = title.toLowerCase();
  if (lower.includes("postdoc") || lower.includes("post-doc")) return "Postdoc";
  if (lower.includes("phd") || lower.includes("doctoral")) return "PhD";
  if (lower.includes("master") || lower.includes("msc")) return "Master's";
  if (lower.includes("fellow")) return "Fellowship";
  return rawType || "Research";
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

function formatAreaLabel(area: string): string {
  const clean = cleanHtmlText(area);
  // Show concise primary field when EURAXESS returns "Field › Subfield"
  const parts = clean.split("›").map((part) => part.trim()).filter(Boolean);
  return parts[parts.length - 1] || parts[0] || "Research";
}

function formatOrgName(name: string): string {
  const clean = cleanHtmlText(name);
  if (!clean) return "Research Institution";
  // Soften shouting ALL-CAPS organization names for cleaner card typography
  const letters = clean.replace(/[^A-Za-z]/g, "");
  if (letters.length > 8 && letters === letters.toUpperCase()) {
    return clean
      .toLowerCase()
      .replace(/\b([a-z])/g, (m) => m.toUpperCase());
  }
  return clean;
}

export function OpportunityCard({
  opportunity: o,
  fit,
  tracked = false,
  expanded = false,
  compact = false,
  onToggleBreakdown,
  onTrack,
}: {
  opportunity: Opportunity;
  fit?: Fit;
  tracked?: boolean;
  expanded?: boolean;
  compact?: boolean;
  onToggleBreakdown?: () => void;
  onTrack?: () => void;
}) {
  const detailHref = `/opportunities/${encodeURIComponent(o.id)}`;
  const tone = orgToneIndex(o.organization || o.title);
  const officialUrl = o.url ? safeURL(o.url) : "";
  const isLive = o.source === "euraxess";
  const typeLabel = resolveTypeLabel(o.title, o.type);
  const deadlineLabel = formatDeadline(o.deadline);
  const orgLabel = formatOrgName(o.organization);
  const titleLabel = cleanHtmlText(o.title);
  const descLabel = cleanHtmlText(o.description);
  const areaLabel = formatAreaLabel(o.area);

  return (
    <article className={`opp-v2-card ${expanded ? "is-expanded" : ""} ${compact ? "is-compact" : ""}`}>
      {/* Row 1: Compact top strip with monogram, source/type pills, and single status/score badge */}
      <div className="opp-v2-top">
        <div className="opp-v2-top-left">
          <div className={`opp-v2-org opp-tone-${tone}`} aria-hidden="true">
            {first(orgLabel)}
          </div>
          <div className="opp-v2-badges">
            <span className={`opp-source-pill ${isLive ? "is-live" : ""}`}>
              {isLive && <span className="opp-live-dot" aria-hidden="true" />}
              {isLive ? "EURAXESS" : "Platform"}
            </span>
            <span className="opp-type-pill">{typeLabel}</span>
          </div>
        </div>

        {fit ? (
          <div className={`opp-v2-score ${scoreToneClass(fit.score, fit.eligibility)}`}>
            <strong>{fit.score}</strong>
            <span>/100</span>
          </div>
        ) : (
          <span className={`opp-status-pill ${o.funded ? "is-funded" : ""}`}>
            {o.funded ? "Funded" : "Open"}
          </span>
        )}
      </div>

      {/* Row 2: Full-width title so long titles never get squeezed into a narrow column */}
      <Link href={detailHref} className="opp-v2-title-link">
        <h3>{titleLabel}</h3>
      </Link>

      {/* Row 3: Organized two-tier metadata (Institution on top, Country & clean Deadline below) */}
      <div className="opp-v2-meta">
        <div className="opp-meta-org">
          <Building2 size={13} />
          <span>{orgLabel}</span>
        </div>
        <div className="opp-meta-sub">
          <span>
            <MapPin size={13} />
            {o.country}
          </span>
          {deadlineLabel && (
            <span className="opp-meta-deadline">
              <Calendar size={13} />
              Due {deadlineLabel}
            </span>
          )}
        </div>
      </div>

      {/* Row 4: Clean clamped summary */}
      <p className="opp-v2-desc">{descLabel}</p>

      {/* Row 5: Deduplicated concise tags */}
      <div className="opp-v2-tags">
        <span className="opp-tag">{areaLabel}</span>
        {!compact &&
          o.skills.slice(0, 2).map((skill) => (
            <span className="opp-tag is-skill" key={skill}>
              {skill}
            </span>
          ))}
        {fit && (
          <span
            className={`opp-tag ${
              fit.eligibility === "Pass"
                ? "is-pass"
                : fit.eligibility === "Not met"
                ? "is-fail"
                : ""
            }`}
          >
            {fit.eligibility === "Pass"
              ? "Eligible"
              : fit.eligibility === "Not met"
              ? "Criteria gap"
              : "Check criteria"}
          </span>
        )}
      </div>

      {/* Row 6: Balanced action footer */}
      <div className="opp-v2-foot">
        {fit && onToggleBreakdown ? (
          <button
            type="button"
            className="opp-breakdown-btn"
            onClick={onToggleBreakdown}
            aria-expanded={expanded}
          >
            {expanded ? "Hide fit" : "Fit breakdown"}
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        ) : (
          <Link href={detailHref} className="opp-breakdown-btn">
            Details <ArrowRight size={14} />
          </Link>
        )}

        <div className="opp-v2-actions">
          {fit && (
            <Link className="btn btn-small btn-light" href={detailHref}>
              Details
            </Link>
          )}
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

      {fit && expanded && (
        <div className="score-detail">
          <h4>Score breakdown</h4>
          <ScoreBar label="Academic" value={fit.academic} max={35} />
          <ScoreBar label="Research" value={fit.research} max={30} />
          <ScoreBar label="Skills" value={fit.skills} max={15} />
          <ScoreBar label="Experience" value={fit.experience} max={20} />
          <div className="rule-grid">
            <div>
              <strong>GPA minimum</strong>
              <span>{o.gpaMin ?? "Not specified"}</span>
            </div>
            <div>
              <strong>IELTS minimum</strong>
              <span>{o.ieltsMin ?? "Not specified"}</span>
            </div>
          </div>
          <div className="gaps">
            <strong>{fit.gaps.length ? "Things to review" : "No gaps detected against stated criteria"}</strong>
            {fit.gaps.map((g) => (
              <p key={g}>
                <span className="red-dot" />
                {g}
              </p>
            ))}
          </div>
          {fit.eligibility === "Not met" && (
            <p className="fineprint">Score is 0 when a hard eligibility requirement is not met.</p>
          )}
        </div>
      )}
    </article>
  );
}
