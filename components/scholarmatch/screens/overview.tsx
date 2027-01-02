"use client";
import Link from "next/link";
import {
  AlertCircle,ArrowRight,ArrowUpRight,BriefcaseBusiness,CheckCircle2,
  ChevronRight,Compass,GraduationCap,Mail,RefreshCw,
} from "lucide-react";
import {isFundingCallKind} from "@/lib/opportunity-filters";
import {Ring,ScoreBar,first,asList,fmt,professorHref,stages,stageLabel} from "../ui";
import {useScholarMatch} from "../provider";

export default function OverviewScreen(){
  const {
    account,store,navigate,p,strength,strengthBreakdown,ranked,liveProfessors,opportunities,
    mailbox,sentLogs,dailyCap,unreadCount,notifications,workspaceSyncReady,workspaceSyncError,
    syncMailReplies,syncingReplies,
  }=useScholarMatch();

  const countriesPts=strengthBreakdown.items.find(i=>i.key==="targetCountries")?.earned??0;
  const fieldInterestsPts=(strengthBreakdown.items.find(i=>i.key==="field")?.earned??0)+(strengthBreakdown.items.find(i=>i.key==="interests")?.earned??0);

  const firstName=account.name.trim().split(/\s+/)[0]||"Researcher";
  const fundingCalls=opportunities.filter(isFundingCallKind).length;
  const sentTodayCount=sentLogs.filter(l=>Date.now()-new Date(l.sentAt).getTime()<86_400_000).length;
  const repliedCount=sentLogs.filter(l=>l.status==="replied").length;
  const activeApplied=store.tracked.filter(x=>x.stage==="Applied").length;
  const activeInterview=store.tracked.filter(x=>x.stage==="Interview").length;
  const stageCounts=stages.map(stage=>({stage,count:store.tracked.filter(x=>x.stage===stage).length}));
  const maxStage=Math.max(1,...stageCounts.map(s=>s.count));

  const nextMoves=[
    {
      title:strength>=80?"Keep your academic profile updated":"Complete your academic profile",
      detail:strength>=80
        ?"Your profile is ready for Scholars matching and tailored professor outreach drafts."
        :`Profile readiness is ${strength}%. Add your research interests, skills, and projects for better scholar discovery.`,
      meta:strength>=80?"Profile ready":`${strength}% complete`,
      href:"/profile",
    },
    {
      title:"Explore live university opportunities",
      detail:`Filter ${opportunities.length} EURAXESS university listings by country, degree level, and research field.`,
      meta:`${fundingCalls} scholarships & fellowships`,
      href:"/opportunities",
    },
    {
      title:mailbox.connected?"Discover & contact research supervisors":"Connect Gmail & reach supervisors",
      detail:mailbox.connected
        ?"Search faculty in Scholars and draft personalized research outreach emails directly from your workspace."
        :"Connect Gmail in Outreach or Settings to send approved collaboration emails and detect replies automatically.",
      meta:mailbox.connected?`${sentLogs.length} emails sent`:"Gmail optional",
      href:mailbox.connected?"/professors":"/outreach",
    },
  ];

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow">OVERVIEW</div>
        <h1>Welcome back, {firstName}</h1>
        <p>Live summary of your profile, university opportunities, matched researchers, and outreach activity.</p>
      </div>
    </div>

    <div className="metrics-grid">
      <div className="metric-card">
        <div className="metric-icon violet"><Compass size={18}/></div>
        <div className="metric-number">{opportunities.length}</div>
        <p>University opportunities</p>
        <span className="metric-hint">{fundingCalls} scholarships &amp; fellowships live</span>
      </div>
      <div className="metric-card">
        <div className="metric-icon teal"><GraduationCap size={18}/></div>
        <div className="metric-number">{ranked.length}</div>
        <p>Matched researchers</p>
        <span className="metric-hint">{liveProfessors.length>0?"From your current search":ranked.length>0?"Added manually":"Run a search in Scholars"}</span>
      </div>
      <div className="metric-card">
        <div className="metric-icon orange"><BriefcaseBusiness size={18}/></div>
        <div className="metric-number">{store.tracked.length}</div>
        <p>Tracked items</p>
        <span className="metric-hint">{activeApplied} applied, {activeInterview} in interview</span>
      </div>
      <div className="metric-card">
        <div className="metric-icon sky"><Mail size={18}/></div>
        <div className="metric-number">{sentLogs.length}<small> sent</small></div>
        <p>Outreach &amp; replies</p>
        <span className="metric-hint">{repliedCount} replied, {store.recipients.length} in draft queue</span>
      </div>
    </div>

    <div className="two-col-layout">
      <div className="stack">
        <section className="panel">
          <div className="section-head">
            <div>
              <h2>Profile readiness</h2>
              <p>Complete your details to improve scholar discovery and email drafts.</p>
            </div>
            <button className="text-link" onClick={()=>navigate("profile")}>Edit profile <ArrowUpRight size={15}/></button>
          </div>
          <div className="profile-summary">
            <Ring value={strength}/>
            <div className="profile-summary-info">
              <h3>{strength>=75?"Core priority ready for matching":"Add country & research field first"}</h3>
              <p>{p.degree} in {p.field||"your field"} | GPA {p.gpa?`${fmt(p.gpa)} / ${p.gpaScale}`:"not added"}{p.ielts?` | IELTS ${p.ielts}`:""}</p>
              <div className="summary-tags">
                {asList(p.skills).slice(0,4).map(x=><span className="chip" key={x}>{x}</span>)}
                {!asList(p.skills).length&&<span className="chip">Add skills in My Profile</span>}
              </div>
            </div>
          </div>
          <div className="overview-score-box">
            <div className="overview-score-head">
              <strong>How this % works</strong>
              <span>75% Core priority · 25% Profile details</span>
            </div>
            <div className="overview-score-bars">
              <ScoreBar label="Target countries (35%)" value={countriesPts} max={35}/>
              <ScoreBar label="Field & interests (40%)" value={fieldInterestsPts} max={40}/>
              <ScoreBar label="Skills, projects, academics & SOP (25%)" value={strengthBreakdown.detailsEarned} max={25}/>
            </div>
          </div>
          <div className="panel-bottom">
            <span className={workspaceSyncError?"sync-err":"sync-ok"}>
              {workspaceSyncError?<AlertCircle size={15}/>:<CheckCircle2 size={15}/>}
              {workspaceSyncError?"Sync issue":workspaceSyncReady?"Synced to database":"Connecting..."}
            </span>
            <button className="subtle-link" onClick={()=>navigate("profile")}>Review details <ChevronRight size={14}/></button>
          </div>
        </section>

        <section className="panel">
          <div className="section-head">
            <div>
              <h2>Application pipeline</h2>
              <p>Live counts across all five tracker stages.</p>
            </div>
            <button className="text-link" onClick={()=>navigate("tracker")}>Open tracker <ArrowUpRight size={15}/></button>
          </div>
          <div className="stage-bars">
            {stageCounts.map(s=>(
              <div className="stage-bar-row" key={s.stage}>
                <span className="stage-bar-label">{stageLabel(s.stage)}</span>
                <div className="score-track">
                  <span style={{width:`${s.count>0?Math.max(8,(s.count/maxStage)*100):0}%`}}/>
                </div>
                <strong className="stage-bar-count">{s.count}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="section-head">
            <div>
              <h2>Outreach activity</h2>
              <p>{mailbox.connected?`Connected to ${mailbox.email}`:"Connect Gmail in Outreach to send directly"}</p>
            </div>
            <div className="header-actions">
              {mailbox.connected&&(
                <button className="btn btn-small btn-light" disabled={syncingReplies} onClick={()=>void syncMailReplies()}>
                  <RefreshCw size={13} className={syncingReplies?"spin":""}/> {syncingReplies?"Syncing":"Sync replies"}
                </button>
              )}
              <button className="text-link" onClick={()=>navigate("outreach")}>Open outreach <ArrowUpRight size={15}/></button>
            </div>
          </div>
          <div className="outreach-stat-strip">
            <div><span>Draft queue</span><strong>{store.recipients.length}</strong></div>
            <div><span>Sent (24h)</span><strong>{sentTodayCount} / {dailyCap}</strong></div>
            <div><span>Replies</span><strong>{repliedCount}</strong></div>
            <div><span>Unread alerts</span><strong>{unreadCount}</strong></div>
          </div>
          {notifications.length>0&&(
            <div className="recent-alerts">
              {notifications.slice(0,2).map(item=>(
                <Link href={item.link||"/outreach"} className={`recent-alert-row ${item.isRead?"":"unread"}`} key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.message}</p>
                  </div>
                  <ChevronRight size={15}/>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="stack">
        <section className="panel">
          <div className="section-head">
            <div>
              <h2>Top matched researchers</h2>
              <p>Ranked highest relevance score first.</p>
            </div>
            <Link className="text-link" href="/professors">View all <ArrowRight size={15}/></Link>
          </div>
          {ranked.length===0?(
            <div className="inline-empty">
              <p>No researchers loaded yet.</p>
              <Link className="btn btn-small btn-light" href="/professors">Open Scholars</Link>
            </div>
          ):(
            <div className="professor-mini-list">
              {ranked.slice(0,4).map((pr,i)=>(
                <Link className="professor-mini" key={pr.id} href={professorHref(pr.id)}>
                  <div className={`face face-${i%4}`}>{first(pr.name)}</div>
                  <div>
                    <strong>{pr.name}</strong>
                    <small>{pr.institution}</small>
                  </div>
                  <div className="fit-small"><strong>{pr.score}</strong><span>match</span></div>
                  <ChevronRight size={15}/>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="section-head">
            <div>
              <h2>Next best moves</h2>
              <p>Recommended workflow steps across your research workspace.</p>
            </div>
          </div>
          <div className="actions-list">
            {nextMoves.map((a,i)=>(
              <Link className="action-item action-link" key={a.title} href={a.href}>
                <div className="action-index">0{i+1}</div>
                <div>
                  <h4>{a.title}</h4>
                  <p>{a.detail}</p>
                  <small>{a.meta}</small>
                </div>
                <ArrowUpRight size={16}/>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  </>;
}
