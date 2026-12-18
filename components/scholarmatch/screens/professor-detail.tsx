"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {
  ArrowLeft,Award,BookOpen,Check,Copy,ExternalLink,FileText,Globe,GraduationCap,Mail,Plus,RefreshCw,ShieldCheck,Sparkles,
} from "lucide-react";
import {countryLabel} from "@/lib/countries";
import type {Professor} from "@/lib/data";
import {scoreProfessor} from "@/lib/matching";
import {useScholarMatch} from "../provider";
import {first,professorSlug,safeURL} from "../ui";

type EnrichedAuthor={
  id:string;
  name:string;
  institution:string;
  country:string;
  institutions:Array<{name:string;country:string;ror:string}>;
  orcid:string;
  hIndex:number|null;
  i10Index:number|null;
  citedByCount:number|null;
  worksCount:number|null;
  topics:string[];
  topicDetails:Array<{name:string;count:number;field:string}>;
  publications:Array<{
    title:string;
    year:number|null;
    citedByCount:number;
    venue:string;
    doi:string;
    oaUrl:string;
  }>;
};

function formatEmailSource(source:string|null|undefined){
  if(source==="homepage")return "Homepage";
  if(source==="paper_pdf")return "Paper PDF";
  if(source==="search_dork")return "Search dork";
  if(source==="openalex")return "OpenAlex";
  if(source==="manual")return "Manual";
  return "";
}

export default function ProfessorDetail({id}:{id:string}){
  const {professors,p,addRecipient,addTracked,store,hydrated,copy}=useScholarMatch();
  const [enriched,setEnriched]=useState<EnrichedAuthor|null>(null);
  const [loadingEnrich,setLoadingEnrich]=useState(false);

  const normalizedSlug=professorSlug(id);
  const matchedProf=useMemo(()=>professors.find(pr=>
    pr.id===id ||
    professorSlug(pr.id)===normalizedSlug ||
    pr.id.toLowerCase()===id.toLowerCase()
  ),[professors,id,normalizedSlug]);

  const openalexIdMatch=(matchedProf?.id||id).match(/(A\d{4,20})/i);
  const openalexShortId=openalexIdMatch?openalexIdMatch[1].toUpperCase():"";

  useEffect(()=>{
    if(!openalexShortId)return;
    let cancelled=false;
    setLoadingEnrich(true);
    fetch(`/api/openalex/author?id=${encodeURIComponent(openalexShortId)}`)
      .then(res=>res.ok?res.json():null)
      .then(data=>{
        if(!cancelled&&data?.author){
          setEnriched(data.author as EnrichedAuthor);
        }
      })
      .catch(()=>{})
      .finally(()=>{if(!cancelled)setLoadingEnrich(false);});
    return ()=>{cancelled=true;};
  },[openalexShortId]);

  if(!hydrated&&!matchedProf){
    return <div className="panel detail-hero"><RefreshCw size={20} className="spin"/> Loading researcher profile...</div>;
  }

  const prof:Professor|null=matchedProf||(enriched?{
    id:enriched.id,
    name:enriched.name,
    institution:enriched.institution,
    country:enriched.country,
    topics:enriched.topics,
    paper:enriched.publications[0]?.title||"Recent publication",
    url:enriched.id,
    source:"openalex",
    accepting:"Unknown",
    hIndex:enriched.hIndex??undefined,
  }:null);

  if(!prof){
    if(loadingEnrich){
      return <div className="panel detail-hero"><RefreshCw size={20} className="spin"/> Fetching live OpenAlex researcher profile...</div>;
    }
    return (
      <div className="panel detail-hero">
        <h1>Professor not found</h1>
        <p>This researcher entry is no longer in your current session. Run a live search or Scholar pipeline on the Professors page.</p>
        <Link className="btn btn-light" href="/professors">Search professors</Link>
      </div>
    );
  }

  const mergedTopics=enriched?.topics.length
    ?[...new Set([...(prof.matchedTags||[]),...prof.topics,...enriched.topics])]
    :prof.topics;
  const displayHIndex=prof.hIndex??enriched?.hIndex??null;
  const fitScore=scoreProfessor(p,prof);
  const saved=store.tracked.some(t=>t.kind==="professor"&&(t.id===prof.id||professorSlug(t.id)===professorSlug(prof.id)));
  const selected=store.recipients.some(x=>x.professor.id===prof.id||professorSlug(x.professor.id)===professorSlug(prof.id));
  const sourceLabel=prof.source==="scholar"
    ?"GOOGLE SCHOLAR MATCH"
    :prof.source==="user"
    ?"PERSONAL RESEARCHER LIST"
    :prof.source==="curated"
    ?"CURATED RESEARCHER"
    :"OPENALEX RESEARCH PROFILE";

  return <>
    <Link href="/professors" className="detail-back"><ArrowLeft size={17}/> All professors</Link>

    <div className="page-heading">
      <div style={{display:"flex",gap:16,alignItems:"center"}}>
        <div className="face big face-0" style={{flexShrink:0}}>{first(prof.name)}</div>
        <div>
          <div className="eyebrow">{sourceLabel}</div>
          <h1>{prof.name}</h1>
          <p>{prof.institution} · {countryLabel(prof.country)}{prof.verifiedDomain?` · @${prof.verifiedDomain}`:""}</p>
        </div>
      </div>
      <div className="header-actions">
        <span className="count-pill">{prof.priority?`${prof.priority} Match · `:""}{fitScore}/100 Fit</span>
        <button className="btn btn-primary" disabled={selected} onClick={()=>addRecipient(prof)}>
          {selected?<Check size={16}/>:<Mail size={16}/>}
          {selected?"In outreach":"Draft email"}
        </button>
        <button className="btn btn-light" disabled={saved} onClick={()=>addTracked("professor",prof.id,prof.name,prof.institution)}>
          {saved?<Check size={16}/>:<Plus size={16}/>}
          {saved?"Saved":"Save"}
        </button>
      </div>
    </div>

    <div className="metrics-grid" style={{marginBottom:20}}>
      <div className="metric-card">
        <div className="metric-icon violet"><Award size={20}/></div>
        <div className="metric-number">{displayHIndex!==null?displayHIndex:"—"}</div>
        <p>h-index</p>
        <span className="metric-hint">{enriched?.i10Index!==null&&enriched?.i10Index!==undefined?`i10-index: ${enriched.i10Index}`:"Research impact metric"}</span>
      </div>
      <div className="metric-card">
        <div className="metric-icon teal"><Sparkles size={20}/></div>
        <div className="metric-number">{enriched?.citedByCount!==null&&enriched?.citedByCount!==undefined?enriched.citedByCount.toLocaleString():"—"}</div>
        <p>Total citations</p>
        <span className="metric-hint">Across indexed publications</span>
      </div>
      <div className="metric-card">
        <div className="metric-icon orange"><BookOpen size={20}/></div>
        <div className="metric-number">{enriched?.worksCount!==null&&enriched?.worksCount!==undefined?enriched.worksCount.toLocaleString():"—"}</div>
        <p>Published works</p>
        <span className="metric-hint">{loadingEnrich?"Refreshing works...":"OpenAlex publication record"}</span>
      </div>
      <div className="metric-card">
        <div className="metric-icon sky"><GraduationCap size={20}/></div>
        <div className="metric-number">{fitScore}<small> / 100</small></div>
        <p>Profile topic fit</p>
        <span className="metric-hint">{prof.matchedTags?.length?`${prof.matchedTags.length} matched interest tags`:"Based on your skills & interests"}</span>
      </div>
    </div>

    <div className="detail-layout">
      <section className="panel detail-hero">
        {prof.matchedTags?.length?(
          <>
            <h2>Matched interest tags</h2>
            <div className="topic-tags" style={{marginBottom:22}}>
              {prof.matchedTags.map(t=><span className="country-chip selected" key={t} style={{cursor:"default"}}><Check size={12}/> {t}</span>)}
            </div>
          </>
        ):null}

        <h2>Research topics & domains</h2>
        <div className="topic-tags">
          {mergedTopics.map(t=><span className="chip" key={t}>{t}</span>)}
        </div>

        <h2 style={{marginTop:26}}>Recent publications</h2>
        {loadingEnrich&&!enriched?.publications.length?(
          <p className="detail-meta"><RefreshCw size={15} className="spin"/> Loading recent publications...</p>
        ):enriched?.publications.length?(
          <div className="actions-list" style={{marginTop:12}}>
            {enriched.publications.map((pub,idx)=>(
              <div className="action-item" key={`${pub.title}-${idx}`} style={{alignItems:"flex-start"}}>
                <div className="action-index">{pub.year||"—"}</div>
                <div style={{flex:1}}>
                  <h4>{pub.title}</h4>
                  <p>
                    {pub.venue?`${pub.venue} · `:""}
                    {pub.citedByCount} citations
                  </p>
                  <div className="inline-actions" style={{marginTop:6}}>
                    {pub.oaUrl&&<a className="text-link" href={safeURL(pub.oaUrl)} target="_blank" rel="noreferrer">Open Access / PDF <ExternalLink size={13}/></a>}
                    {pub.doi&&pub.doi!==pub.oaUrl&&<a className="text-link" href={safeURL(pub.doi)} target="_blank" rel="noreferrer">DOI <ExternalLink size={13}/></a>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ):(
          <p className="detail-meta"><FileText size={16}/> {prof.paper}</p>
        )}
      </section>

      <aside className="stack">
        <div className="panel detail-hero">
          <h2>Contact & verified identity</h2>
          <ul className="detail-list">
            <li>
              <strong>Email: </strong>
              {prof.email?(
                <>
                  <span>{prof.email}</span>
                  {prof.emailSource&&<small> ({formatEmailSource(prof.emailSource)})</small>}
                  <button type="button" className="btn btn-small btn-light" style={{marginLeft:8}} onClick={()=>void copy(prof.email||"")}>
                    <Copy size={12}/> Copy
                  </button>
                </>
              ):(
                <span>Not extracted yet</span>
              )}
            </li>
            <li><strong>Verified domain:</strong> {prof.verifiedDomain||"Not listed"}</li>
            <li><strong>Primary institution:</strong> {prof.institution}</li>
            {enriched?.institutions.length&&enriched.institutions.length>1?(
              <li><strong>Additional affiliations:</strong> {enriched.institutions.slice(1).map(i=>i.name).join(", ")}</li>
            ):null}
            <li><strong>Country:</strong> {countryLabel(prof.country)}</li>
            <li><strong>Accepting students:</strong> Unknown (verify on lab page)</li>
          </ul>
          <div className="inline-actions">
            {prof.url&&<a href={safeURL(prof.url)} rel="noreferrer" target="_blank" className="btn btn-small btn-light"><Globe size={14}/> Research profile <ExternalLink size={13}/></a>}
            {prof.homepage&&<a href={safeURL(prof.homepage)} rel="noreferrer" target="_blank" className="btn btn-small btn-light">Homepage <ExternalLink size={13}/></a>}
            {enriched?.orcid&&<a href={safeURL(enriched.orcid)} rel="noreferrer" target="_blank" className="btn btn-small btn-light">ORCID <ExternalLink size={13}/></a>}
          </div>
        </div>

        <div className="panel detail-hero">
          <h2>Before contacting</h2>
          <ul className="detail-list">
            <li>Read one of the recent publications listed on the left</li>
            <li>Confirm lab openings and application deadlines on the official department page</li>
            <li>Reference shared research interests from your verified profile</li>
          </ul>
          <div className="notice" style={{marginTop:12,marginBottom:14}}>
            <ShieldCheck size={17}/>
            <span>Authorship metadata does not confirm open PhD/Master&apos;s funding seats.</span>
          </div>
          <Link className="btn btn-primary full" href="/outreach"><Mail size={16}/> Go to outreach drafts</Link>
        </div>
      </aside>
    </div>
  </>;
}
