"use client";
import Link from "next/link";
import type { FormEvent } from "react";
import {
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
import {
  DEGREE_FILTER_OPTIONS,
  RESEARCH_FIELD_FILTER_OPTIONS,
  isFundingCallKind,
} from "@/lib/opportunity-filters";
import SelectField from "../../select-field";
import { Empty } from "../ui";
import { OpportunityCard } from "../opportunity-card";
import { useScholarMatch } from "../provider";

const QUICK_TOPICS = [
  "Artificial Intelligence",
  "Data Science",
  "Machine Learning",
  "Computer Science",
  "Bioinformatics",
  "Renewable Energy",
  "Robotics",
  "Economics",
];

export default function OpportunitiesScreen() {
  const {
    store,
    addTracked,
    shownOpp,
    oppQuery,
    setOppQuery,
    country,
    setCountry,
    countries,
    oppDegree,
    setOppDegree,
    oppField,
    setOppField,
    oppHasMore,
    oppsLoading,
    oppLoadingMore,
    oppsError,
    refreshLiveOpportunities,
    searchLiveOpportunities,
    loadMoreOpportunities,
  } = useScholarMatch();

  const fundingCallsCount = shownOpp.filter(isFundingCallKind).length;
  const visibleCountriesCount = new Set(
    shownOpp.map((o) => o.country).filter((c) => c && c !== "Europe"),
  ).size;

  const hasActiveFilters = Boolean(
    oppQuery.trim() ||
      country !== "All countries" ||
      oppDegree !== "All degrees" ||
      oppField !== "All fields",
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void searchLiveOpportunities();
  }

  function handleCountryChange(next: string) {
    setCountry(next);
    if (next !== "All countries") {
      void searchLiveOpportunities({ country: next });
    }
  }

  function handleDegreeChange(next: string) {
    setOppDegree(next);
    if (next !== "All degrees") {
      void searchLiveOpportunities({ degree: next });
    }
  }

  function handleFieldChange(next: string) {
    setOppField(next);
    if (next !== "All fields") {
      void searchLiveOpportunities({ field: next });
    }
  }

  function clearFilters() {
    setOppQuery("");
    setCountry("All countries");
    setOppDegree("All degrees");
    setOppField("All fields");
  }

  function applyQuickTopic(topic: string) {
    setOppQuery(topic);
    void searchLiveOpportunities({ q: topic });
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">LIVE UNIVERSITY FUNDING &amp; RESEARCH</div>
          <h1>Explore university opportunities</h1>
          <p>
            Discover scholarships, fellowships, studentships, and funded Master&apos;s, PhD &amp; Postdoc openings
            from universities synced live via EURAXESS.
          </p>
        </div>
        <div className="header-actions">
          <span className="count-pill">{shownOpp.length} results</span>
          <button
            type="button"
            className="btn btn-light"
            disabled={oppsLoading}
            onClick={() => void refreshLiveOpportunities()}
          >
            <RefreshCw size={16} className={oppsLoading ? "spin" : ""} />
            {oppsLoading ? "Syncing..." : "Refresh live"}
          </button>
        </div>
      </div>

      {oppsError && <div className="error-banner">{oppsError}</div>}

      <div className="opp-stats-strip">
        <div className="opp-stat-pill">
          <strong>{shownOpp.length}</strong>
          <span>University listings</span>
        </div>
        <div className="opp-stat-pill is-emerald">
          <strong>{fundingCallsCount}</strong>
          <span>Scholarships &amp; fellowships</span>
        </div>
        <div className="opp-stat-pill is-indigo">
          <strong>{visibleCountriesCount}</strong>
          <span>Countries</span>
        </div>
      </div>

      <form className="opp-filter-card" onSubmit={handleSubmit}>
        <div className="opp-search-row">
          <label className="searchbox" style={{ flex: 1 }}>
            <Search size={18} />
            <input
              value={oppQuery}
              placeholder="Search program, AI, Data Science, university, or keyword..."
              onChange={(e) => setOppQuery(e.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={oppsLoading}>
            {oppsLoading ? <LoaderCircle size={15} className="spin" /> : <Search size={15} />}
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
            onChange={handleCountryChange}
          />
          <SelectField
            className="sf-filter"
            ariaLabel="Filter by degree"
            icon={<GraduationCap size={15} />}
            value={oppDegree}
            options={DEGREE_FILTER_OPTIONS.map((item) => ({ value: item, label: item }))}
            onChange={handleDegreeChange}
          />
          <SelectField
            className="sf-filter"
            ariaLabel="Filter by research field"
            icon={<Layers size={15} />}
            value={oppField}
            options={RESEARCH_FIELD_FILTER_OPTIONS.map((item) => ({ value: item, label: item }))}
            onChange={handleFieldChange}
          />
        </div>
      </form>

      <div className="opps-layout">
        <div className="opportunities-list">
          {shownOpp.length ? (
            <>
              {shownOpp.map((o) => {
                const isTracked = store.tracked.some(
                  (t) => t.kind === "opportunity" && t.id === o.id,
                );
                return (
                  <OpportunityCard
                    key={o.id}
                    opportunity={o}
                    tracked={isTracked}
                    onTrack={() => addTracked("opportunity", o.id, o.title, o.organization)}
                  />
                );
              })}
              {oppHasMore && (
                <div className="opp-load-more">
                  <button
                    type="button"
                    className="btn btn-light"
                    disabled={oppLoadingMore || oppsLoading}
                    onClick={() => void loadMoreOpportunities()}
                  >
                    {oppLoadingMore ? (
                      <>
                        <LoaderCircle size={15} className="spin" /> Loading more live opportunities...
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
              detail="Try Search live to pull fresh EURAXESS matches, broaden your degree/country filter, or pick a quick topic on the right."
              action={
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    disabled={oppsLoading}
                    onClick={() => void searchLiveOpportunities()}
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
          <div className="panel">
            <div className="section-head">
              <h2>Quick explore topics</h2>
            </div>
            <p className="fineprint" style={{ marginTop: 0, marginBottom: 12 }}>
              Click a topic to query live university funding &amp; research openings right away.
            </p>
            <div className="opp-quick-chips">
              {QUICK_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  className={`opp-quick-chip ${oppQuery.toLowerCase() === topic.toLowerCase() ? "is-active" : ""}`}
                  onClick={() => applyQuickTopic(topic)}
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>

          <div className="panel">
            <div className="section-head">
              <h2>University-only feed</h2>
            </div>
            <div className="opp-scope-note">
              <University size={16} />
              <p>
                Listings come live from <strong>EURAXESS</strong> and are automatically filtered to{" "}
                <strong>universities and higher-education institutions</strong>, highlighting scholarships,
                fellowships, studentships, and funded PhD/Master&apos;s/Postdoc roles.
              </p>
            </div>
          </div>

          <div className="panel opp-side-scholars">
            <div className="section-head">
              <h2>Need a supervisor?</h2>
            </div>
            <p className="fineprint" style={{ marginTop: 0 }}>
              Find faculty matching your research topics and draft outreach emails directly inside Scholars.
            </p>
            <Link href="/professors" className="btn btn-light btn-small" style={{ width: "100%" }}>
              <Sparkles size={14} /> Open Scholars
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
