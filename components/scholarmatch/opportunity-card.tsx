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
  Sparkles,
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

  return (
    <article className={`opp-v2-card ${expanded ? "is-expanded" : ""} ${compact ? "is-compact" : ""}`}>
      <div className="opp-v2-head">
        <div className={`opp-v2-org opp-tone-${tone}`} aria-hidden="true">
          {first(o.organization || o.title)}
        </div>
        <div className="opp-v2-title-col">
          <div className="opp-v2-badges">
            <span className={`opp-source-pill ${isLive ? "is-live" : ""}`}>
              {isLive && <span className="opp-live-dot" aria-hidden="true" />}
              {isLive ? "EURAXESS Live" : "Platform"}
            </span>
            <span className="opp-type-pill">{o.type}</span>
          </div>
          <Link href={detailHref} className="opp-v2-title-link">
            <h3>{o.title}</h3>
          </Link>
        </div>

        {fit ? (
          <div className={`opp-v2-score ${scoreToneClass(fit.score, fit.eligibility)}`}>
            <strong>{fit.score}</strong>
            <span>/ 100</span>
          </div>
        ) : (
          <div className={`opp-v2-funding-badge ${o.funded ? "is-funded" : ""}`}>
            <Sparkles size={12} />
            <span>{o.funded ? "Funded" : "Open"}</span>
          </div>
        )}
      </div>

      <div className="opp-v2-meta">
        <span>
          <Building2 size={13} />
          <span className="opp-meta-text">{o.organization}</span>
        </span>
        <span>
          <MapPin size={13} />
          <span className="opp-meta-text">{o.country}</span>
        </span>
        {o.deadline && (
          <span className="opp-meta-deadline">
            <Calendar size={13} />
            <span className="opp-meta-text">Due {o.deadline}</span>
          </span>
        )}
      </div>

      <p className="opp-v2-desc">{o.description}</p>

      <div className="opp-v2-tags">
        <span className="opp-tag">{o.area}</span>
        {o.funded && <span className="opp-tag is-funded">Funded position</span>}
        {!compact &&
          o.skills.slice(0, 3).map((skill) => (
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
            Eligibility: {fit.eligibility}
          </span>
        )}
      </div>

      <div className="opp-v2-foot">
        <div className="opp-v2-foot-left">
          {fit && onToggleBreakdown ? (
            <button
              type="button"
              className="opp-breakdown-btn"
              onClick={onToggleBreakdown}
              aria-expanded={expanded}
            >
              {expanded ? "Hide breakdown" : "Fit breakdown"}
              {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
          ) : (
            <Link href={detailHref} className="opp-breakdown-btn">
              View details <ArrowRight size={14} />
            </Link>
          )}
        </div>

        <div className="opp-v2-actions">
          {fit && (
            <Link className="btn btn-small btn-light" href={detailHref}>
              Details <ArrowRight size={14} />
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
          {onTrack ? (
            <button
              type="button"
              className={`btn btn-small ${tracked ? "btn-light" : "btn-primary"}`}
              onClick={onTrack}
              disabled={tracked}
            >
              {tracked ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
              {tracked ? "Tracked" : "Track"}
            </button>
          ) : (
            !compact && (
              <Link className="btn btn-small btn-primary" href="/sign-in">
                Check match
              </Link>
            )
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
