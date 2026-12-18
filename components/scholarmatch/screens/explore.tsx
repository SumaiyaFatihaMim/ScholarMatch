"use client";
import Link from "next/link";
import {ArrowRight,ChevronDown,ChevronRight,ExternalLink,Filter,Plus,RefreshCw,Search,Target} from "lucide-react";
import {ScoreBar,Empty,first,safeURL} from "../ui";
import {useScholarMatch} from "../provider";

export default function OpportunitiesScreen(){
  const {navigate,addTracked,shownOpp,oppQuery,setOppQuery,country,setCountry,
    countries,fundedOnly,setFundedOnly,activeOpportunity,setActiveOpportunity,
    oppsLoading,oppsError,refreshLiveOpportunities}=useScholarMatch();

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow">LIVE RESEARCH OPPORTUNITIES</div>
        <h1>Find your next opportunity</h1>
        <p>Live PhD, postdoc, and research openings synced from EURAXESS and your platform catalog.</p>
      </div>
      <div className="header-actions">
        <span className="count-pill">{shownOpp.length} results</span>
        <button className="btn btn-light" disabled={oppsLoading} onClick={()=>void refreshLiveOpportunities()}>
          <RefreshCw size={16} className={oppsLoading?"spin":""}/> {oppsLoading?"Syncing...":"Refresh live EURAXESS"}
        </button>
      </div>
    </div>

    {oppsError&&<div className="error-banner">{oppsError}</div>}

    <div className="filterbar">
      <label className="searchbox"><Search size={19}/><input value={oppQuery} placeholder="Search by field, university, or keyword" onChange={e=>setOppQuery(e.target.value)}/></label>
      <label className="select-wrap"><Filter size={17}/><select value={country} onChange={e=>setCountry(e.target.value)}>{countries.map(c=><option key={c}>{c}</option>)}</select><ChevronDown size={15}/></label>
      <label className="small-check"><input type="checkbox" checked={fundedOnly} onChange={e=>setFundedOnly(e.target.checked)}/> Funded only</label>
    </div>

    <div className="opps-layout">
      <div className="opportunities-list">
        {shownOpp.length?shownOpp.map(o=>(
          <article key={o.id} className={`opportunity-card ${activeOpportunity===o.id?"opportunity-active":""}`}>
            <div className="opp-top">
              <div className="org-mark">{first(o.organization)}</div>
              <div className="opp-title">
                <span className="tagline">{o.source==="euraxess"?"EURAXESS LIVE LISTING":"PLATFORM LISTING"}</span>
                <h3>{o.title}</h3>
                <p>{o.organization} <span className="dot-sep">·</span> {o.country}{o.deadline?` · Deadline: ${o.deadline}`:""}</p>
              </div>
              <div className="score-chip"><strong>{o.fit.score}</strong><span>/ 100</span></div>
            </div>
            <p className="opp-description">{o.description}</p>
            <div className="opp-tags">
              <span className="soft-chip">{o.area}</span>
              <span className="soft-chip">{o.type}</span>
              <span className={`soft-chip ${o.funded?"funded":""}`}>{o.funded?"Funded position":"Funding unspecified"}</span>
              <span className={`soft-chip ${o.fit.eligibility==="Not met"?"failed":o.fit.eligibility==="Pass"?"passed":""}`}>Eligibility: {o.fit.eligibility}</span>
            </div>
            <div className="opp-bottom">
              <button className="text-link" onClick={()=>setActiveOpportunity(activeOpportunity===o.id?null:o.id)}>
                {activeOpportunity===o.id?"Hide breakdown":"View fit breakdown"} <ChevronRight size={16}/>
              </button>
              <Link className="btn btn-small btn-light" href={`/opportunities/${encodeURIComponent(o.id)}`}>Details <ArrowRight size={16}/></Link>
              {o.url&&<a className="btn btn-small btn-light" href={safeURL(o.url)} target="_blank" rel="noreferrer">Official post <ExternalLink size={14}/></a>}
              <button className="btn btn-small btn-light" onClick={()=>addTracked("opportunity",o.id,o.title,o.organization)}><Plus size={16}/> Track</button>
            </div>
            {activeOpportunity===o.id&&(
              <div className="score-detail">
                <h4>Score breakdown</h4>
                <ScoreBar label="Academic" value={o.fit.academic} max={35}/>
                <ScoreBar label="Research" value={o.fit.research} max={30}/>
                <ScoreBar label="Skills" value={o.fit.skills} max={15}/>
                <ScoreBar label="Experience" value={o.fit.experience} max={20}/>
                <div className="rule-grid">
                  <div><strong>GPA minimum</strong><span>{o.gpaMin??"Not specified"}</span></div>
                  <div><strong>IELTS minimum</strong><span>{o.ieltsMin??"Not specified"}</span></div>
                </div>
                <div className="gaps">
                  <strong>{o.fit.gaps.length?"Things to review":"No gaps detected against stated criteria"}</strong>
                  {o.fit.gaps.map(g=><p key={g}><span className="red-dot"/>{g}</p>)}
                </div>
                {o.fit.eligibility==="Not met"&&<p className="fineprint">Score is 0 when a hard eligibility requirement is not met.</p>}
              </div>
            )}
          </article>
        )):<Empty icon={Search} title="No matching opportunities" detail="Try another keyword, clear filters, or click Refresh live EURAXESS above."/>}
      </div>

      <aside className="explore-side">
        <div className="panel">
          <div className="section-head"><h2>How the score works</h2></div>
          <div className="weight-list">
            <div><span>Academic fit</span><b>35%</b></div>
            <div><span>Research fit</span><b>30%</b></div>
            <div><span>Skills fit</span><b>15%</b></div>
            <div><span>Experience fit</span><b>20%</b></div>
          </div>
          <div className="section-divider"/>
          <p className="fineprint">Hard eligibility failures score 0, while unspecified criteria remain Unknown. Always verify full eligibility on the official EURAXESS or university posting.</p>
        </div>
        <div className="side-promo">
          <Target size={23}/>
          <h3>Know where to improve</h3>
          <p>Updating your profile recalculates matches and gap actions live.</p>
          <button onClick={()=>navigate("profile")}>Update my profile <ArrowRight size={16}/></button>
        </div>
      </aside>
    </div>
  </>;
}
