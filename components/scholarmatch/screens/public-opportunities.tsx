"use client";
import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Filter,
  GraduationCap,
  Layers,
  LoaderCircle,
  RefreshCw,
  Search,
  Sparkles,
  University,
  X,
} from "lucide-react";
import type { Opportunity } from "@/lib/data";
import {
  DEGREE_FILTER_OPTIONS,
  EURAXESS_COUNTRY_IDS,
  RESEARCH_FIELD_FILTER_OPTIONS,
  isFundingCallKind,
  matchesOpportunityFilters,
} from "@/lib/opportunity-filters";
import SelectField from "../../select-field";
import { Empty } from "../ui";
import { OpportunityCard } from "../opportunity-card";

function mergeUniqueOpportunities(base: Opportunity[], incoming: Opportunity[]): Opportunity[] {
  const map = new Map<string, Opportunity>();
  for (const item of base) map.set(item.id, item);
  for (const item of incoming) map.set(item.id, item);
  return [...map.values()];
}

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
  const [degree, setDegree] = useState("All degrees");
  const [field, setField] = useState("All fields");
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const countries = useMemo(() => {
    const names = new Set<string>([
      ...Object.keys(EURAXESS_COUNTRY_IDS),
      ...items.map((o) => o.country).filter((c) => Boolean(c) && c !== "Europe"),
    ]);
    return ["All countries", ...[...names].sort((a, b) => a.localeCompare(b))];
  }, [items]);

  const filtered = useMemo(() => {
    const list = items.filter((o) =>
      matchesOpportunityFilters(o, { q: query, country, degree, field }),
    );
    if (field && field !== "All fields") {
      return [...list].sort((a, b) => {
        const aAll = (a.researchFields || [a.area]).every((f) => f.toLowerCase() === "all fields");
        const bAll = (b.researchFields || [b.area]).every((f) => f.toLowerCase() === "all fields");
        return aAll === bAll ? 0 : aAll ? 1 : -1;
      });
    }
    return list;
  }, [items, query, country, degree, field]);

  const fundingCallsCount = filtered.filter(isFundingCallKind).length;
  const visibleCountries = new Set(
    filtered.map((o) => o.country).filter((c) => c && c !== "Europe"),
  ).size;

  const hasActiveFilters = Boolean(
    query.trim() ||
      country !== "All countries" ||
      degree !== "All degrees" ||
      field !== "All fields",
  );

  async function fetchDiscover(
    nextPage: number,
    overrides?: { q?: string; country?: string; degree?: string; field?: string },
    append = false,
  ) {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError("");
    try {
      const qVal = (overrides?.q ?? query).trim();
      const cVal = overrides?.country ?? country;
      const dVal = overrides?.degree ?? degree;
      const fVal = overrides?.field ?? field;
      const params = new URLSearchParams({ page: String(nextPage) });
      if (qVal) params.set("q", qVal);
      if (cVal && cVal !== "All countries") params.set("country", cVal);
      if (dVal && dVal !== "All degrees") params.set("degree", dVal);
      if (fVal && fVal !== "All fields") params.set("field", fVal);

      const res = await fetch(`/api/opportunities/discover?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        opportunities?: Opportunity[];
        hasMore?: boolean;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Could not load live listings.");
      if (Array.isArray(data.opportunities)) {
        setItems((prev) =>
          append ? mergeUniqueOpportunities(prev, data.opportunities!) : mergeUniqueOpportunities(data.opportunities!, prev),
        );
        setPage(nextPage);
        setHasMore(Boolean(data.hasMore));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not refresh live listings right now.");
    } finally {
      if (append) setLoadingMore(false);
      else setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void fetchDiscover(0);
  }

  function clearFilters() {
    setQuery("");
    setCountry("All countries");
    setDegree("All degrees");
    setField("All fields");
  }

  return (
    <div className="site-container site-section">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            PUBLIC UNIVERSITY FUNDING &amp; RESEARCH BOARD
          </div>
          <h1>Live university scholarships, fellowships &amp; degrees</h1>
          <p>
            Openly browse funded Master&apos;s, PhD, Postdoc, scholarship, and fellowship opportunities from
            universities synced live via EURAXESS.
          </p>
        </div>
        <div className="header-actions">
          <span className="count-pill">{filtered.length} open</span>
          <button
            type="button"
            className="btn btn-light"
            disabled={loading}
            onClick={() => void fetchDiscover(0)}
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
          <span>University openings</span>
        </div>
        <div className="opp-stat-pill is-emerald">
          <strong>{fundingCallsCount}</strong>
          <span>Scholarships &amp; fellowships</span>
        </div>
        <div className="opp-stat-pill is-indigo">
          <strong>{visibleCountries}</strong>
          <span>Countries</span>
        </div>
      </div>

      <form className="opp-filter-card" onSubmit={handleSubmit}>
        <div className="opp-search-row">
          <label className="searchbox" style={{ flex: 1 }}>
            <Search size={18} />
            <input
              value={query}
              placeholder="Search AI, Data Science, university, scholarship, or keyword..."
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? <LoaderCircle size={15} className="spin" /> : <Search size={15} />}
            Search live
          </button>
          {hasActiveFilters && (
            <button type="button" className="btn btn-light" onClick={clearFilters}>
              <X size={15} /> Clear
            </button>
          )}
        </div>

        <div className="opp-select-row">
          <SelectField
            className="sf-filter"
            ariaLabel="Filter by country"
            icon={<Filter size={15} />}
            value={country}
            options={countries.map((item) => ({ value: item, label: item }))}
            onChange={(next) => {
              setCountry(next);
              if (next !== "All countries") void fetchDiscover(0, { country: next });
            }}
          />
          <SelectField
            className="sf-filter"
            ariaLabel="Filter by degree"
            icon={<GraduationCap size={15} />}
            value={degree}
            options={DEGREE_FILTER_OPTIONS.map((item) => ({ value: item, label: item }))}
            onChange={(next) => {
              setDegree(next);
              if (next !== "All degrees") void fetchDiscover(0, { degree: next });
            }}
          />
          <SelectField
            className="sf-filter"
            ariaLabel="Filter by research field"
            icon={<Layers size={15} />}
            value={field}
            options={RESEARCH_FIELD_FILTER_OPTIONS.map((item) => ({ value: item, label: item }))}
            onChange={(next) => {
              setField(next);
              if (next !== "All fields") void fetchDiscover(0, { field: next });
            }}
          />
        </div>
      </form>

      <div className="opps-layout">
        <div className="opportunities-list">
          {filtered.length > 0 ? (
            <>
              {filtered.map((o) => (
                <OpportunityCard key={o.id} opportunity={o} />
              ))}
              {hasMore && (
                <div className="opp-load-more">
                  <button
                    type="button"
                    className="btn btn-light"
                    disabled={loadingMore || loading}
                    onClick={() => void fetchDiscover(page + 1, undefined, true)}
                  >
                    {loadingMore ? (
                      <>
                        <LoaderCircle size={15} className="spin" /> Loading more...
                      </>
                    ) : (
                      <>Load more from EURAXESS</>
                    )}
                  </button>
                </div>
              )}
            </>
          ) : (
            <Empty
              icon={Search}
              title="No matching university opportunities"
              detail="Click Search live to query EURAXESS directly or clear filters to browse all available listings."
              action={
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    disabled={loading}
                    onClick={() => void fetchDiscover(0)}
                  >
                    <Search size={14} /> Search EURAXESS live
                  </button>
                  {hasActiveFilters && (
                    <button type="button" className="btn btn-light btn-small" onClick={clearFilters}>
                      Clear filters
                    </button>
                  )}
                </div>
              }
            />
          )}
        </div>

        <aside className="explore-side">
          <div className="site-cta-card">
            <div className="site-cta-icon">
              <Sparkles size={20} />
            </div>
            <h3>Track applications &amp; reach supervisors</h3>
            <p>
              Create a free account to save opportunities into your 5-stage tracker, discover matching faculty in
              Scholars, and draft tailored outreach emails.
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
              <h2>University-only feed</h2>
            </div>
            <div className="opp-scope-note">
              <University size={16} />
              <p>
                Listings are synced live from <strong>EURAXESS</strong> and automatically scoped to universities and
                higher-education institutions—highlighting scholarships, fellowships, and funded degrees.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
