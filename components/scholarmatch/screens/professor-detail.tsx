"use client";
import Link from "next/link";
import {ArrowLeft,BookOpen,ExternalLink,Mail,Plus,ShieldCheck} from "lucide-react";
import {useScholarMatch} from "../provider";
import {safeURL} from "../ui";

export default function ProfessorDetail({id}:{id:string}){
  const {professors,addRecipient,addTracked,store,liveProfessors}=useScholarMatch();
  const prof=professors.find(pr=>pr.id===id);
  if(!prof)return <div className="panel detail-hero"><h1>Professor not found</h1><p>Live research results are available after running the Scholar pipeline or OpenAlex search.</p><Link className="btn btn-light" href="/professors">Search professors</Link></div>;
  const saved=store.tracked.some(t=>t.kind==="professor"&&t.id===prof.id);
  const selected=store.recipients.some(x=>x.professor.id===prof.id);
  const sourceLabel=prof.source==="scholar"
    ?"GOOGLE SCHOLAR MATCH"
    :prof.source==="user"
    ?"ADDED TO YOUR PERSONAL LIST"
    :prof.source==="curated"
    ?"CURATED RESEARCHER"
    :"OPENALEX AUTHOR";

  return <>
    <Link href="/professors" className="detail-back"><ArrowLeft size={17}/> All professors</Link>
    <div className="page-heading">
      <div>
        <div className="eyebrow">{sourceLabel}</div>
        <h1>{prof.name}</h1>
        <p>{prof.institution} · {prof.country}{typeof prof.hIndex==="number"?` · h-index ${prof.hIndex}`:""}</p>
      </div>
    </div>
    <div className="notice"><ShieldCheck size={18}/><span>Research metadata is not evidence of open supervision seats. Confirm availability and lab openings on the university website.</span></div>
    <div className="detail-layout">
      <section className="panel detail-hero">
        <h2>Research topics</h2>
        <div className="topic-tags">{prof.topics.map(t=><span className="chip" key={t}>{t}</span>)}</div>
        {prof.matchedTags?.length?(
          <>
            <h2 style={{marginTop:20}}>Matched interest tags</h2>
            <div className="topic-tags">{prof.matchedTags.map(t=><span className="chip" key={t}>{t}</span>)}</div>
          </>
        ):null}
        <h2 style={{marginTop:28}}>Representative research</h2>
        <p className="detail-meta"><BookOpen size={16}/> {prof.paper}</p>
        {prof.verifiedDomain&&<p className="detail-meta">Verified domain: <strong>{prof.verifiedDomain}</strong></p>}
        {prof.email&&<p className="detail-meta"><Mail size={16}/> <strong>{prof.email}</strong>{prof.emailSource?` (via ${prof.emailSource.replace("_"," ")})`:""}</p>}
        <p className="detail-meta">Accepting students: <strong>Unknown</strong></p>
        <div className="detail-actions">
          <button className="btn btn-primary" disabled={selected} onClick={()=>addRecipient(prof)}><Mail size={16}/>{selected?"Already in outreach":"Create outreach draft"}</button>
          <button className="btn btn-light" disabled={saved} onClick={()=>addTracked("professor",prof.id,prof.name,prof.institution)}><Plus size={16}/>{saved?"Already tracked":"Save to tracker"}</button>
        </div>
        {prof.url&&<a href={safeURL(prof.url)} rel="noreferrer" target="_blank" className="source-link">Research source <ExternalLink size={15}/></a>}
        {prof.homepage&&<a href={safeURL(prof.homepage)} rel="noreferrer" target="_blank" className="source-link">Homepage <ExternalLink size={15}/></a>}
      </section>
      <aside className="panel detail-hero">
        <h2>Before contacting</h2>
        <ul className="detail-list">
          <li>Verify the current university and research group</li>
          <li>Read the representative paper first</li>
          <li>Confirm whether supervision opportunities exist</li>
          <li>Write a fact-based email using your verified profile</li>
        </ul>
        <p className="fineprint">{liveProfessors.length?"Live search results are cached in this browser session.":"Showing live platform catalog profiles."}</p>
        <Link className="btn btn-light" href="/outreach">View outreach drafts</Link>
      </aside>
    </div>
  </>;
}
