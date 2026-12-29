"use client";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  Filter,
  RefreshCw,
  Search,
  Sparkles,
  Target,
} from "lucide-react";
import { Empty } from "../ui";
import { OpportunityCard } from "../opportunity-card";
import { useScholarMatch } from "../provider";

export default function OpportunitiesScreen() {
  const {
    store,
    navigate,
    addTracked,
    shownOpp,
    oppQuery,
    setOppQuery,
    country,
    setCountry,
    countries,
    fundedOnly,
    setFundedOnly,
    activeOpportunity,
    setActiveOpportunity,
    oppsLoading,
    oppsError,
    refreshLiveOpportunities,
  } = useScholarMatch();

  const fundedCount = shownOpp.filter((o) => o.funded).length;
  const strongCount = shownOpp.filter((o) => o.fit.eligibility !== "Not met" && o.fit.score >= 60).length;

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">LIVE RESEARCH &amp; FUNDING</div>
          <h1>Opportunities matched to your profile</h1>
          <p>
            Browse live PhD, postdoc, and funded research positions synced from EURAXESS with transparent fit scoring.
          </p>
        </div>
        <div className="header-actions">
          <span className="count-pill">{shownOpp.length} results</span>
          <button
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
          <span>Visible listings</span>
        </div>
        <div className="opp-stat-pill is-emerald">
          <strong>{fundedCount}</strong>
          <span>Funded positions</span>
        </div>
        <div className="opp-stat-pill is-indigo">
          <strong>{strongCount}</strong>
          <span>Strong fit (60+)</span>
        </div>
      </div>

      <div className="filterbar">
        <label className="searchbox">
          <Search size={18} />
          <input
            value={oppQuery}
            placeholder="Search by field, university, country, or keyword"
            onChange={(e) => setOppQuery(e.target.value)}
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
          {shownOpp.length ? (
            shownOpp.map((o) => {
              const isTracked = store.tracked.some(
                (t) => t.kind === "opportunity" && t.id === o.id,
              );
              return (
                <OpportunityCard
                  key={o.id}
                  opportunity={o}
                  fit={o.fit}
                  tracked={isTracked}
                  expanded={activeOpportunity === o.id}
                  onToggleBreakdown={() =>
                    setActiveOpportunity(activeOpportunity === o.id ? null : o.id)
                  }
                  onTrack={() => addTracked("opportunity", o.id, o.title, o.organization)}
                />
              );
            })
          ) : (
            <Empty
              icon={Search}
              title="No matching opportunities"
              detail="Try another keyword, clear filters, or click Refresh live above."
            />
          )}
        </div>

        <aside className="explore-side">
          <div className="panel">
            <div className="section-head">
              <h2>How the score works</h2>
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
              Hard eligibility failures score 0, while unspecified criteria remain Unknown. Always verify full
              eligibility on the official EURAXESS or university posting.
            </p>
          </div>
          <div className="side-promo">
            <Target size={23} />
            <h3>Know where to improve</h3>
            <p>Updating your profile recalculates matches and gap actions live.</p>
            <button onClick={() => navigate("profile")}>
              Update my profile <ArrowRight size={16} />
            </button>
          </div>
          <div className="panel opp-side-scholars">
            <div className="section-head">
              <h2>Need a supervisor?</h2>
            </div>
            <p className="fineprint" style={{ marginTop: 0 }}>
              Search ranked faculty and match your research interests directly inside Scholars.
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
