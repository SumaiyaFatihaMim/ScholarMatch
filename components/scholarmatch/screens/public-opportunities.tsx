"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  Filter,
  GraduationCap,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import type { Opportunity } from "@/lib/data";
import { Empty } from "../ui";
import { OpportunityCard } from "../opportunity-card";

export default function PublicOpportunitiesBrowser({
  initialOpportunities,
  isAdmin = false,
}: {
  initialOpportunities: Opportunity[];
  isAdmin?: boolean;
}) {
  const [items, setItems] = useState<Opportunity[]>(initialOpportunities);
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("All countries");
  const [typeFilter, setTypeFilter] = useState("All types");
  const [fundedOnly, setFundedOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const countries = useMemo(
    () => ["All countries", ...new Set(items.map((o) => o.country).filter(Boolean))].sort((a, b) =>
      a === "All countries" ? -1 : b === "All countries" ? 1 : a.localeCompare(b),
    ),
    [items],
  );

  const types = useMemo(
    () => ["All types", ...new Set(items.map((o) => o.type).filter(Boolean))],
    [items],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((o) => {
      if (country !== "All countries" && o.country !== country) return false;
      if (typeFilter !== "All types" && o.type !== typeFilter) return false;
      if (fundedOnly && !o.funded) return false;
      if (!q) return true;
      return `${o.title} ${o.organization} ${o.country} ${o.area} ${o.type} ${o.description} ${o.skills.join(" ")}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, query, country, typeFilter, fundedOnly]);

  const fundedCount = filtered.filter((o) => o.funded).length;

  async function refreshLive() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/opportunities/discover", { cache: "no-store" });
      const data = (await res.json()) as { opportunities?: Opportunity[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Could not refresh live listings.");
      if (Array.isArray(data.opportunities)) {
        setItems(data.opportunities);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not refresh live listings right now.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="site-container site-section">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            PUBLIC RESEARCH &amp; FUNDING BOARD
          </div>
          <h1>Live PhD, postdoc &amp; research opportunities</h1>
          <p>
            Openly browse funded university and institute positions synced from EURAXESS. Sign in anytime to score
            every listing against your GPA, IELTS, and research skills.
          </p>
        </div>
        <div className="header-actions">
          <span className="count-pill">{filtered.length} open</span>
          <button
            type="button"
            className="btn btn-light"
            disabled={loading}
            onClick={() => void refreshLive()}
          >
            <RefreshCw size={15} className={loading ? "spin" : ""} />
            {loading ? "Refreshing..." : "Refresh live"}
          </button>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="opp-stats-strip">
        <div className="opp-stat-pill">
          <strong>{filtered.length}</strong>
          <span>Open positions</span>
        </div>
        <div className="opp-stat-pill is-emerald">
          <strong>{fundedCount}</strong>
          <span>Funded roles</span>
        </div>
        <div className="opp-stat-pill is-indigo">
          <strong>{Math.max(0, countries.length - 1)}</strong>
          <span>Countries</span>
        </div>
      </div>

      <div className="filterbar site-opp-filterbar">
        <label className="searchbox">
          <Search size={18} />
          <input
            value={query}
            placeholder="Search by topic, university, country, or skill..."
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label className="select-wrap">
          <Filter size={16} />
          <select value={country} onChange={(e) => setCountry(e.target.value)}>
            {countries.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <ChevronDown size={15} />
        </label>
        <label className="select-wrap">
          <GraduationCap size={16} />
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            {types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <ChevronDown size={15} />
        </label>
        <label className="small-check">
          <input
            type="checkbox"
            checked={fundedOnly}
            onChange={(e) => setFundedOnly(e.target.checked)}
          />
          Funded only
        </label>
      </div>

      <div className="opps-layout">
        <div className="opportunities-list">
          {filtered.length > 0 ? (
            filtered.map((o) => <OpportunityCard key={o.id} opportunity={o} />)
          ) : (
            <Empty
              icon={Search}
              title="No matching opportunities"
              detail="Try clearing your search or filters, or click Refresh live to load the latest EURAXESS positions."
              action={
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => {
                    setQuery("");
                    setCountry("All countries");
                    setTypeFilter("All types");
                    setFundedOnly(false);
                  }}
                >
                  Clear filters
                </button>
              }
            />
          )}
        </div>

        <aside className="explore-side">
          <div className="site-cta-card">
            <div className="site-cta-icon">
              <Sparkles size={20} />
            </div>
            <h3>See your personalized Match Score</h3>
            <p>
              Create a free account to score every opportunity (0–100) using your GPA, IELTS, skills, and research
              interests—plus unlock the Scholars directory and application tracker.
            </p>
            <div className="site-cta-actions">
              <Link href={isAdmin ? "/admin" : "/sign-up"} className="btn btn-primary" style={{ width: "100%" }}>
                {isAdmin ? "Back to Admin" : "Create free account"} <ArrowRight size={15} />
              </Link>
              {!isAdmin && (
                <Link href="/sign-in" className="btn btn-light" style={{ width: "100%" }}>
                  Sign in
                </Link>
              )}
            </div>
          </div>

          <div className="panel">
            <div className="section-head">
              <h2>How matching works</h2>
            </div>
            <div className="weight-list">
              <div>
                <span>Academic fit</span>
                <b>35%</b>
              </div>
              <div>
                <span>Research fit</span>
                <b>30%</b>
              </div>
              <div>
                <span>Experience fit</span>
                <b>20%</b>
              </div>
              <div>
                <span>Skills fit</span>
                <b>15%</b>
              </div>
            </div>
            <div className="section-divider" />
            <p className="fineprint">
              Your profile data stays private inside your account and is never sent to external job boards or
              universities.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
