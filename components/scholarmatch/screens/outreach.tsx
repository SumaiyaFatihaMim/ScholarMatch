"use client";
import {ArrowRight,Copy,Mail,MessageSquareText,Plus,Send,ShieldCheck,X} from "lucide-react";
import {buildDraft} from "@/lib/matching";
import {Empty,first} from "../ui";
import {useScholarMatch} from "../provider";

export default function OutreachScreen(){
  const {store,setStore,navigate,p,copy}=useScholarMatch();
  const withEmailCount=store.recipients.filter(x=>Boolean(x.professor.email)).length;

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow">PERSONALIZED OUTREACH</div>
        <h1>Write with purpose</h1>
        <p>Draft an individual, fact-based introduction for each researcher using discovered contact emails.</p>
      </div>
      <button className="btn btn-primary" onClick={()=>navigate("recommendations")}><Plus size={17}/> Add researchers</button>
    </div>

    <div className="notice"><ShieldCheck size={18}/><span><strong>Draft-only workflow.</strong> Copy approved drafts (and extracted contact emails) to your university or Gmail client. Automated OAuth inbox sending is planned next.</span></div>

    <div className="workflow">
      <div className="workflow-step done"><span>1</span>Select researchers</div>
      <div className="workflow-line"/>
      <div className={`workflow-step ${store.recipients.length?"done":""}`}><span>2</span>Review drafts & emails</div>
      <div className="workflow-line"/>
      <div className="workflow-step muted"><span>3</span>Connect Gmail & send (future)</div>
    </div>

    {store.recipients.length===0?(
      <div className="panel">
        <Empty icon={MessageSquareText} title="Your outreach list is empty" detail="Open the Professors page, run the Scholar pipeline or OpenAlex search, and generate a tailored first-contact email." action={<button className="btn btn-primary" onClick={()=>navigate("recommendations")}>Explore professors <ArrowRight size={17}/></button>}/>
      </div>
    ):(
      <div className="campaign-layout">
        <div className="stack">
          {store.recipients.map((rec,i)=>{
            const draft=buildDraft(p,rec.professor);
            return (
              <article className="panel draft-panel" key={rec.id}>
                <div className="draft-head">
                  <div className="face face-1">{first(rec.professor.name)}</div>
                  <div>
                    <div className="tagline">DRAFT {String(i+1).padStart(2,"0")}</div>
                    <h3>{rec.professor.name}</h3>
                    <p>
                      {rec.professor.institution}
                      {rec.professor.email?` · ${rec.professor.email}${rec.professor.emailSource?` (${rec.professor.emailSource.replace("_"," ")})`:""}`:""}
                    </p>
                  </div>
                  <button className="delete-button" title="Remove draft" onClick={()=>setStore(s=>({...s,recipients:s.recipients.filter(x=>x.id!==rec.id)}))}><X size={18}/></button>
                </div>
                <div className="draft-mail">
                  <div className="mail-subject"><span>Subject</span><strong>{draft.subject}</strong></div>
                  <pre>{draft.body}</pre>
                </div>
                <div className="draft-actions">
                  <label className="small-check">
                    <input type="checkbox" checked={rec.approved} onChange={e=>setStore(s=>({...s,recipients:s.recipients.map(x=>x.id===rec.id?{...x,approved:e.target.checked}:x)}))}/>
                    Reviewed & approved
                  </label>
                  <div className="inline-actions" style={{marginTop:0}}>
                    {rec.professor.email&&(
                      <button className="btn btn-small btn-light" onClick={()=>copy(rec.professor.email||"")}>
                        <Mail size={15}/> Copy email
                      </button>
                    )}
                    <button className="btn btn-small btn-light" onClick={()=>copy(`${rec.professor.email?`To: ${rec.professor.email}\n`:""}Subject: ${draft.subject}\n\n${draft.body}`)}>
                      <Copy size={15}/> Copy draft
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <aside className="stack">
          <div className="panel">
            <div className="section-head"><h2>Campaign overview</h2></div>
            <div className="campaign-metrics">
              <div><strong>{store.recipients.length}</strong><span>Recipients selected</span></div>
              <div><strong>{withEmailCount}</strong><span>Emails discovered</span></div>
              <div><strong>{store.recipients.filter(x=>x.approved).length}</strong><span>Drafts reviewed</span></div>
            </div>
            <div className="section-divider"/>
            <p className="fineprint">Direct inbox OAuth sending is disabled until mailbox integration is connected. Copy verified addresses and approved drafts directly to your mail client.</p>
            <button className="btn btn-primary full" disabled><Send size={16}/> Sending not connected</button>
          </div>
          <div className="side-promo">
            <ShieldCheck size={23}/>
            <h3>Protect your reputation</h3>
            <p>Personalize every message, cite real papers, and respect requests not to be contacted.</p>
          </div>
        </aside>
      </div>
    )}
  </>;
}
