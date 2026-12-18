"use client";
import {ArrowRight,ArrowUpRight,BookOpen,BriefcaseBusiness,CheckCircle2,ChevronRight,Mail,Target,TrendingUp,Zap} from "lucide-react";
import {Ring,first,asList,fmt} from "../ui";
import {useScholarMatch} from "../provider";

export default function OverviewScreen(){
  const {store,navigate,p,strength,ranked,liveProfessors,opportunities,strong,actions}=useScholarMatch();
  const firstName=p.name&&p.name!=="Demo Student"?p.name.split(" ")[0]:"Researcher";

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow"><span className="eyebrow-dot"/> YOUR RESEARCH JOURNEY</div>
        <h1>Good to see you, {firstName}{"\u00a0"}<span className="wave">✳</span></h1>
        <p>Track live opportunities, matched researchers from Scholar/OpenAlex, and outreach progress in one place.</p>
      </div>
      <button className="btn btn-primary" onClick={()=>navigate("recommendations")}>Discover Professor <ArrowRight size={17}/></button>
    </div>

    <div className="metrics-grid">
      <div className="metric-card"><div className="metric-icon violet"><Target size={20}/></div><div className="metric-number">{strong}<small> / {opportunities.length}</small></div><p>Strong opportunity matches</p><span className="metric-hint">Eligible listings with score ≥ 60</span></div>
      <div className="metric-card"><div className="metric-icon teal"><BookOpen size={20}/></div><div className="metric-number">{ranked.length.toString().padStart(2,"0")}</div><p>Researcher profiles</p><span className="metric-hint">{liveProfessors.length?"From Scholar / OpenAlex pipeline":"From live OpenAlex catalog"}</span></div>
      <div className="metric-card"><div className="metric-icon orange"><BriefcaseBusiness size={20}/></div><div className="metric-number">{store.tracked.length.toString().padStart(2,"0")}</div><p>Saved applications</p><span className="metric-hint">Across your personal tracker</span></div>
      <div className="metric-card"><div className="metric-icon sky"><Mail size={20}/></div><div className="metric-number">{store.recipients.length.toString().padStart(2,"0")}</div><p>Outreach drafts</p><span className="metric-hint">Ready for review and export</span></div>
    </div>

    <div className="two-col-layout">
      <div className="stack">
        <section className="panel">
          <div className="section-head"><div><h2>Your profile, at a glance</h2><p>A complete profile improves researcher and opportunity matching.</p></div><button className="text-link" onClick={()=>navigate("profile")}>Edit profile <ArrowUpRight size={16}/></button></div>
          <div className="profile-summary">
            <Ring value={strength}/>
            <div className="profile-summary-info">
              <h3>{strength>=80?"Looking good — keep it current":"Complete your academic profile"}</h3>
              <p>{p.degree} in {p.field||"your field"} · GPA {p.gpa?`${fmt(p.gpa)} / ${p.gpaScale}`:"not added"}</p>
              <div className="summary-tags">{asList(p.skills).slice(0,4).map(x=><span className="chip" key={x}>{x}</span>)}</div>
            </div>
          </div>
          <div className="panel-bottom"><span><CheckCircle2 size={16}/> Synced to PostgreSQL</span><button className="subtle-link" onClick={()=>navigate("profile")}>Complete profile <ChevronRight size={15}/></button></div>
        </section>

        <section className="panel">
          <div className="section-head"><div><h2>Your next best moves</h2><p>Recomputed from live catalog requirements.</p></div><div className="mini-icon"><Zap size={18}/></div></div>
          <div className="actions-list">
            {actions.map((a,i)=>(
              <div className="action-item" key={a.title}>
                <div className="action-index">0{i+1}</div>
                <div>
                  <h4>{a.title}</h4>
                  <p>{a.detail}</p>
                  <small>{a.label} · {a.impact>0?`could unlock ${a.impact} additional match${a.impact>1?"es":""}`:"no additional matches calculated"}</small>
                </div>
                <ArrowUpRight size={17}/>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="stack">
        <section className="panel">
          <div className="section-head"><div><h2>Top matched researchers</h2><p>Ranked from Scholar / OpenAlex profiles.</p></div><button className="text-link" onClick={()=>navigate("recommendations")}>View all <ArrowRight size={16}/></button></div>
          <div className="professor-mini-list">
            {ranked.slice(0,4).map((pr,i)=>(
              <button className="professor-mini" key={pr.id} onClick={()=>navigate("recommendations")}>
                <div className={`face face-${i%4}`}>{first(pr.name)}</div>
                <div><strong>{pr.name}</strong><small>{pr.institution}</small></div>
                <div className="fit-small"><strong>{pr.score}</strong><span>fit</span></div>
                <ChevronRight size={16}/>
              </button>
            ))}
          </div>
          <div className="panel-footnote">Run the Google Scholar 4-step pipeline on the Professors page for tag-overlap + h-index + email discovery.</div>
        </section>

        <section className="insight-banner">
          <div className="insight-icon"><TrendingUp size={24}/></div>
          <div>
            <h3>Real listings, real researchers.</h3>
            <p>Explore live EURAXESS openings, run Scholar matching, and draft evidence-backed outreach.</p>
            <button onClick={()=>navigate("explore")}>Explore opportunities <ArrowRight size={16}/></button>
          </div>
          <div className="decorative-orbit"/>
        </section>
      </div>
    </div>
  </>;
}
