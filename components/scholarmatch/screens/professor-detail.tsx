"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {
  ArrowLeft,Award,BookOpen,Bookmark,BookmarkCheck,Check,Copy,ExternalLink,
  FileText,Globe,GraduationCap,Mail,Pencil,RefreshCw,ShieldCheck,TrendingUp,
} from "lucide-react";
import {countryLabel} from "@/lib/countries";
import type {Professor} from "@/lib/data";
import {scoreProfessorBreakdown} from "@/lib/matching";
import {useScholarMatch} from "../provider";
import {ScoreBar,first,professorOutreachHref,professorSlug,safeURL} from "../ui";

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
  if(source==="search_dork")return "Web";
  if(source==="openalex")return "OpenAlex";
  if(source==="manual")return "Manual";
  return "";
}

export default function ProfessorDetail({id}:{id:string}){
  const router=useRouter();
  const {professors,p,selectedCountries,selectedFields,profSearch,addRecipient,addTracked,updateProfessorEmail,store,hydrated,copy,notify}=useScholarMatch();
  const [enriched,setEnriched]=useState<EnrichedAuthor|null>(null);
  const [loadingEnrich,setLoadingEnrich]=useState(false);
  const [editingEmail,setEditingEmail]=useState(false);
  const [emailDraft,setEmailDraft]=useState("");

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
    return <div className="panel detail-hero"><RefreshCw size={18} className="spin"/> Loading researcher profile...</div>;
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
      return <div className="panel detail-hero"><RefreshCw size={18} className="spin"/> Fetching researcher profile...</div>;
    }
    return (
      <div className="panel detail-hero">
        <h1>Professor not found</h1>
        <p className="detail-meta">This researcher entry is no longer in your current session. Run a search on the Scholars page.</p>
        <Link className="btn btn-light" href="/professors">Back to Scholars</Link>
      </div>
    );
  }

  const mergedTopics=enriched?.topics.length
    ?[...new Set([...(prof.matchedTags||[]),...prof.topics,...enriched.topics])]
    :prof.topics;
  const displayHIndex=prof.hIndex??enriched?.hIndex??null;
  const fitBreakdown=scoreProfessorBreakdown(p,prof,{
    selectedCountries,
    selectedFields,
    keyword:profSearch.trim(),
  });
  const fitScore=fitBreakdown.total;
  const saved=store.tracked.some(t=>t.kind==="professor"&&(t.id===prof.id||professorSlug(t.id)===professorSlug(prof.id)));
  const sourceLabel=prof.source==="scholar"
    ?"GOOGLE SCHOLAR MATCH"
    :prof.source==="user"
    ?"SAVED RESEARCHER"
    :prof.source==="curated"
    ?"CURATED RESEARCHER"
    :"OPENALEX PROFILE";

  const handleGoToOutreach=()=>{
    addRecipient(prof,true);
    router.push(professorOutreachHref(prof.id,true));
  };

  const saveEmail=()=>{
    const clean=emailDraft.trim();
    if(clean&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)){
      notify("Enter a valid email address.");
      return;
    }
    updateProfessorEmail(prof.id,clean);
    setEditingEmail(false);
    notify(clean?"Email saved to professor profile":"Email cleared");
  };

  return <>
    <Link href="/professors" className="detail-back"><ArrowLeft size={16}/> Back to Scholars</Link>

    <div className="page-heading">
      <div className="detail-identity">
        <div className="face big face-0">{first(prof.name)}</div>
        <div>
          <div className="eyebrow">{sourceLabel}</div>
          <h1>{prof.name}</h1>
          <p>{prof.institution} | {countryLabel(prof.country)}{prof.verifiedDomain?` | @${prof.verifiedDomain}`:""}</p>
        </div>
      </div>
      <div className="header-actions">
        <span className="count-pill">{fitScore}% match</span>
        <button className="btn btn-primary" onClick={handleGoToOutreach}>
          <Mail size={15}/> Draft &amp; send email
        </button>
        <button className="btn btn-light" disabled={saved} onClick={()=>addTracked("professor",prof.id,prof.name,prof.institution)}>
          {saved?<BookmarkCheck size={15}/>:<Bookmark size={15}/>}
          {saved?"Saved":"Save"}
        </button>
      </div>
    </div>

    <div className="metrics-grid" style={{marginBottom:20}}>
      <div className="metric-card">
        <div className="metric-icon violet"><Award size={18}/></div>
        <div className="metric-number">{displayHIndex!==null?displayHIndex:"-"}</div>
        <p>h-index</p>
        <span className="metric-hint">{enriched?.i10Index!==null&&enriched?.i10Index!==undefined?`i10-index: ${enriched.i10Index}`:"Research impact"}</span>
      </div>
      <div className="metric-card">
        <div className="metric-icon teal"><TrendingUp size={18}/></div>
        <div className="metric-number">{enriched?.citedByCount!==null&&enriched?.citedByCount!==undefined?enriched.citedByCount.toLocaleString():"-"}</div>
        <p>Total citations</p>
        <span className="metric-hint">Indexed publications</span>
      </div>
      <div className="metric-card">
        <div className="metric-icon orange"><BookOpen size={18}/></div>
        <div className="metric-number">{enriched?.worksCount!==null&&enriched?.worksCount!==undefined?enriched.worksCount.toLocaleString():"-"}</div>
        <p>Published works</p>
        <span className="metric-hint">{loadingEnrich?"Refreshing...":"OpenAlex record"}</span>
      </div>
      <div className="metric-card">
        <div className="metric-icon sky"><GraduationCap size={18}/></div>
        <div className="metric-number">{fitScore}<small>%</small></div>
        <p>Relevance match</p>
        <span className="metric-hint">{prof.matchedTags?.length?`${prof.matchedTags.length} matched tags`:"Based on your profile"}</span>
      </div>
    </div>

    <div className="detail-layout">
      <section className="panel detail-hero">
        {prof.matchedTags?.length?(
          <>
            <h2>Matched research areas</h2>
            <div className="topic-tags" style={{marginBottom:22}}>
              {prof.matchedTags.map(t=><span className="country-chip selected" key={t} style={{cursor:"default"}}><Check size={12}/> {t}</span>)}
            </div>
          </>
        ):null}

        <h2>Research topics &amp; domains</h2>
        <div className="topic-tags">
          {mergedTopics.map(t=><span className="chip" key={t}>{t}</span>)}
        </div>

        <h2 style={{marginTop:26}}>Recent publications</h2>
        {loadingEnrich&&!enriched?.publications.length?(
          <p className="detail-meta"><RefreshCw size={14} className="spin"/> Loading recent publications...</p>
        ):enriched?.publications.length?(
          <div className="actions-list" style={{marginTop:12}}>
            {enriched.publications.map((pub,idx)=>(
              <div className="action-item" key={`${pub.title}-${idx}`}>
                <div className="action-index">{pub.year||"-"}</div>
                <div>
                  <h4>{pub.title}</h4>
                  <p>{pub.venue?`${pub.venue} | `:""}{pub.citedByCount} citations</p>
                  <div className="inline-actions" style={{marginTop:6}}>
                    {pub.oaUrl&&<a className="text-link" href={safeURL(pub.oaUrl)} target="_blank" rel="noreferrer">Open Access / PDF <ExternalLink size={12}/></a>}
                    {pub.doi&&pub.doi!==pub.oaUrl&&<a className="text-link" href={safeURL(pub.doi)} target="_blank" rel="noreferrer">DOI <ExternalLink size={12}/></a>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ):(
          <p className="detail-meta"><FileText size={15}/> {prof.paper}</p>
        )}
      </section>

      <aside className="stack">
        <div className="panel detail-hero">
          <h2>Contact &amp; affiliation</h2>
          <div className="detail-kv-list">
            <div className="detail-kv">
              <span>Email</span>
              {editingEmail?(
                <div className="inline-email-edit">
                  <input
                    className="form-control"
                    type="email"
                    placeholder="professor@university.edu"
                    value={emailDraft}
                    onChange={e=>setEmailDraft(e.target.value)}
                  />
                  <button type="button" className="btn btn-small btn-primary" onClick={saveEmail}>Save</button>
                  <button type="button" className="btn btn-small btn-light" onClick={()=>setEditingEmail(false)}>Cancel</button>
                </div>
              ):(
                <div className="detail-email-row">
                  <strong>{prof.email||"Not listed yet"}</strong>
                  {prof.emailSource&&<small>({formatEmailSource(prof.emailSource)})</small>}
                  {prof.email&&(
                    <button type="button" className="ms-mini-btn" onClick={()=>void copy(prof.email||"")}>
                      <Copy size={12}/> Copy
                    </button>
                  )}
                  <button type="button" className="ms-mini-btn muted" onClick={()=>{setEmailDraft(prof.email||"");setEditingEmail(true);}}>
                    <Pencil size={12}/> {prof.email?"Edit":"Add"}
                  </button>
                </div>
              )}
            </div>
            <div className="detail-kv"><span>Institution</span><strong>{prof.institution}</strong></div>
            {enriched?.institutions.length&&enriched.institutions.length>1?(
              <div className="detail-kv"><span>Additional</span><strong>{enriched.institutions.slice(1).map(i=>i.name).join(", ")}</strong></div>
            ):null}
            <div className="detail-kv"><span>Country</span><strong>{countryLabel(prof.country)}</strong></div>
            <div className="detail-kv"><span>Domain</span><strong>{prof.verifiedDomain||"Not listed"}</strong></div>
            <div className="detail-kv"><span>Accepting students</span><strong>Unknown (verify on lab page)</strong></div>
          </div>
          <div className="inline-actions" style={{marginTop:16}}>
            {prof.url&&<a href={safeURL(prof.url)} rel="noreferrer" target="_blank" className="btn btn-small btn-light"><Globe size={13}/> Profile <ExternalLink size={12}/></a>}
            {prof.homepage&&<a href={safeURL(prof.homepage)} rel="noreferrer" target="_blank" className="btn btn-small btn-light">Homepage <ExternalLink size={12}/></a>}
            {enriched?.orcid&&<a href={safeURL(enriched.orcid)} rel="noreferrer" target="_blank" className="btn btn-small btn-light">ORCID <ExternalLink size={12}/></a>}
          </div>
        </div>

        <div className="panel detail-hero">
          <h2>Match score breakdown ({fitScore}%)</h2>
          <p className="detail-meta" style={{marginBottom:12}}>75% Core priority (Country + Research field) and 25% Profile details &amp; academic signals.</p>
          <ScoreBar label="Country match (Core)" value={fitBreakdown.country} max={30}/>
          <ScoreBar label="Field & topic alignment (Core)" value={fitBreakdown.field} max={45}/>
          <ScoreBar label="Skills, projects & SOP" value={fitBreakdown.profileDetails} max={15}/>
          <ScoreBar label="Academic & scholar signals" value={fitBreakdown.academicSignals} max={10}/>
          <p className="fineprint" style={{marginTop:10}}>
            Core priority: <strong>{fitBreakdown.coreTotal}/75%</strong> · Profile &amp; signals: <strong>{fitBreakdown.detailsTotal}/25%</strong>. No arbitrary floor is added.
          </p>
        </div>

        <div className="panel detail-hero">
          <h2>Outreach</h2>
          <p className="detail-meta">Open the mail studio to generate a personalized research collaboration email using your profile, {prof.name}&apos;s work, and {prof.institution}.</p>
          <div className="notice" style={{margin:"12px 0 16px"}}>
            <ShieldCheck size={16}/>
            <span>Verify lab openings and recent papers before sending.</span>
          </div>
          <button type="button" className="btn btn-primary full" onClick={handleGoToOutreach}>
            <Mail size={15}/> Write email with Gemini
          </button>
        </div>
      </aside>
    </div>
  </>;
}
