"use client";
import {useState} from "react";
import Link from "next/link";
import {
  ArrowRight, BookOpen, Check, ExternalLink, Globe, GraduationCap, Mail, Plus, RefreshCw, Search, Sparkles, X,
} from "lucide-react";
import {countryLabel} from "@/lib/countries";
import {Empty,first,asList,safeURL} from "../ui";
import {useScholarMatch} from "../provider";

function formatEmailSource(source:string|null|undefined){
  if(source==="homepage")return "Homepage";
  if(source==="paper_pdf")return "Paper PDF";
  if(source==="search_dork")return "Search dork";
  if(source==="openalex")return "OpenAlex";
  if(source==="manual")return "Manual";
  return "";
}

export default function ProfessorsScreen(){
  const [addingProfessor,setAddingProfessor]=useState(false);
  const [professorName,setProfessorName]=useState("");
  const [institution,setInstitution]=useState("");
  const [professorCountry,setProfessorCountry]=useState("");
  const [topics,setTopics]=useState("");
  const [paper,setPaper]=useState("");
  const [url,setUrl]=useState("");
  const [emailInput,setEmailInput]=useState("");
  const {p,ranked,liveProfessors,setLiveProfessors,notify,navigate,addTracked,addRecipient,addCustomProfessor,
    profSearch,setProfSearch,selectedCountries,setSelectedCountries,toggleCountry,profCountries,researchLoading,researchError,onSearch,
    scholarUrlInput,setScholarUrlInput,scholarSortMode,setScholarSortMode,scholarLoading,scholarError,
    scholarWarnings,scholarDiscoveryMode,scholarProfile,runScholarMatch}=useScholarMatch();

  const currentScholarUrl=scholarUrlInput||p.scholarUrl||"";
  const profileCountries=asList(p.targetCountries).map(countryLabel);
  const hasCountries=selectedCountries.length>0;

  const requireCountries=()=>{
    if(hasCountries)return true;
    document.getElementById("countrySelectorPanel")?.scrollIntoView({behavior:"smooth",block:"center"});
    notify("Select at least one interested country before searching");
    return false;
  };

  const handleDiscoverProfessor=()=>{
    if(!requireCountries())return;
    if(currentScholarUrl.trim()){
      void runScholarMatch(currentScholarUrl);
      return;
    }
    const fallbackQuery=(profSearch||p.interests||p.field).trim();
    if(fallbackQuery.length>=3){
      void onSearch(fallbackQuery);
      return;
    }
    document.getElementById("scholarUrlInput")?.focus();
    notify("Enter a Google Scholar URL or research topic to discover professors");
  };

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow">FIND YOUR RESEARCH FIT</div>
        <h1>Discover your future mentor</h1>
        <p>Select your interested destination countries first, then run the Google Scholar pipeline or OpenAlex search.</p>
      </div>
      <div className="header-actions">
        <button className="btn btn-primary" disabled={scholarLoading||researchLoading} onClick={handleDiscoverProfessor}>
          {(scholarLoading||researchLoading)?<RefreshCw size={16} className="spin"/>:<Search size={16}/>}
          {(scholarLoading||researchLoading)?"Discovering...":"Discover Professor"}
        </button>
        <button className="btn btn-light" onClick={()=>setAddingProfessor(value=>!value)}><Plus size={16}/> Add a professor</button>
        {liveProfessors.length>0&&<button className="btn btn-light" onClick={()=>{setLiveProfessors([]);notify("Showing live database catalog");}}><RefreshCw size={16}/> Catalog view</button>}
      </div>
    </div>

    <section id="countrySelectorPanel" className="panel" style={{marginBottom:20}}>
      <div className="section-head">
        <div>
          <h2>1. Select interested countries (required before search)</h2>
          <p>{hasCountries?`Searching professors only in: ${selectedCountries.join(", ")}`:"Pick one or more countries where you want to study or work with a professor."}</p>
        </div>
        <div className="inline-actions" style={{marginTop:0}}>
          {profileCountries.length>0&&(
            <button type="button" className="btn btn-small btn-light" onClick={()=>setSelectedCountries(profileCountries)}>
              <Globe size={14}/> Use profile countries
            </button>
          )}
          {hasCountries&&(
            <button type="button" className="btn btn-small btn-light" onClick={()=>setSelectedCountries([])}>
              <X size={14}/> Clear ({selectedCountries.length})
            </button>
          )}
        </div>
      </div>
      <div className="country-picker-grid" role="group" aria-label="Interested countries">
        {profCountries.map(c=>{
          const active=selectedCountries.includes(c);
          return (
            <button
              key={c}
              type="button"
              aria-pressed={active}
              className={`country-chip ${active?"selected":""}`}
              onClick={()=>toggleCountry(c)}
            >
              {active&&<Check size={13}/>}
              <span>{c}</span>
            </button>
          );
        })}
      </div>
      {!hasCountries&&(
        <p className="fineprint" style={{marginTop:10,color:"#c25b28"}}>
          Select at least one country above to unlock Google Scholar and OpenAlex professor search.
        </p>
      )}
    </section>

    <section className="panel" style={{marginBottom:20}}>
      <div className="section-head">
        <div>
          <h2>2A. Google Scholar 4-Step Match & Email Finder</h2>
          <p>Paste your Google Scholar URL to extract your tags & h-index, rank verified-domain researchers in your selected countries, and extract contact emails.</p>
        </div>
        <GraduationCap size={22} color="#5168dd"/>
      </div>
      <div className="search-entry" style={{marginBottom:12}}>
        <input
          id="scholarUrlInput"
          value={currentScholarUrl}
          placeholder="https://scholar.google.com/citations?user=..."
          onKeyDown={e=>{if(e.key==="Enter"&&requireCountries())void runScholarMatch(currentScholarUrl);}}
          onChange={e=>setScholarUrlInput(e.target.value)}
        />
        <select
          className="form-control"
          style={{maxWidth:220}}
          aria-label="h-index sorting mode"
          value={scholarSortMode}
          onChange={e=>setScholarSortMode(e.target.value==="peer"?"peer":"highest")}
        >
          <option value="highest">Sort: Highest h-index</option>
          <option value="peer">Sort: Peer h-index (near mine)</option>
        </select>
        <button className="btn btn-primary" disabled={scholarLoading||!hasCountries} onClick={()=>{if(requireCountries())void runScholarMatch(currentScholarUrl);}}>
          {scholarLoading?<RefreshCw size={16} className="spin"/>:<Sparkles size={16}/>}
          {scholarLoading?"Running 4-step pipeline...":"Run Scholar Pipeline"}
        </button>
      </div>
      {scholarProfile&&(
        <div className="notice" style={{marginTop:10,marginBottom:8}}>
          <GraduationCap size={18}/>
          <span>
            <strong>{scholarProfile.name}</strong>{scholarProfile.affiliation?` · ${scholarProfile.affiliation}`:""} · h-index: <strong>{scholarProfile.h_index}</strong> · Tags: {scholarProfile.interests.join(", ")||"None listed"}
            {scholarDiscoveryMode&&` · Mode: ${scholarDiscoveryMode==="google_scholar_label"?"Google Scholar label search":"OpenAlex live fallback"}`}
          </span>
        </div>
      )}
      {scholarWarnings.map(w=><p className="fineprint" key={w} style={{marginTop:4}}>{w}</p>)}
      {scholarError&&<div className="error-banner" style={{marginTop:10}}>{scholarError}</div>}
    </section>

    <div className="research-search">
      <div className="research-search-icon"><Search size={22}/></div>
      <div className="research-search-content">
        <label htmlFor="researchQuery">2B. Search live publication authors by research topic (OpenAlex)</label>
        <div className="search-entry">
          <input id="researchQuery" value={profSearch} placeholder="e.g. multilingual NLP, computer vision, bioinformatics" onKeyDown={e=>{if(e.key==="Enter"&&requireCountries())void onSearch();}} onChange={e=>setProfSearch(e.target.value)}/>
          <button className="btn btn-primary" disabled={researchLoading||!hasCountries} onClick={()=>{if(requireCountries())void onSearch();}}>
            {researchLoading?<RefreshCw size={16} className="spin"/>:<Search size={16}/>} {researchLoading?"Searching...":"Search OpenAlex"}
          </button>
        </div>
        <small>{hasCountries?`Searching professors only in: ${selectedCountries.join(", ")}`:"Select interested countries in Step 1 before searching."}</small>
      </div>
    </div>
    {researchError&&<div className="error-banner">{researchError}</div>}

    {addingProfessor&&(
      <section className="panel" style={{marginBottom:20}}>
        <div className="section-head"><div><h2>Add a professor</h2><p>Saved privately to your PostgreSQL account workspace.</p></div></div>
        <form onSubmit={event=>{
          event.preventDefault();
          const added=addCustomProfessor({
            name:professorName.trim(),
            institution:institution.trim(),
            country:professorCountry.trim()||"Unknown",
            topics:topics.split(",").map(topic=>topic.trim()).filter(Boolean),
            paper:paper.trim()||"Added manually by student",
            url:url.trim(),
            email:emailInput.trim()||null,
            emailSource:emailInput.trim()?"manual":null,
          });
          if(added){setProfessorName("");setInstitution("");setProfessorCountry("");setTopics("");setPaper("");setUrl("");setEmailInput("");setAddingProfessor(false);}
        }}>
          <div className="form-grid">
            <label className="field"><span>Professor name *</span><input className="form-control" required maxLength={200} value={professorName} onChange={event=>setProfessorName(event.target.value)}/></label>
            <label className="field"><span>University / institution *</span><input className="form-control" required maxLength={300} value={institution} onChange={event=>setInstitution(event.target.value)}/></label>
            <label className="field"><span>Country</span><input className="form-control" maxLength={100} value={professorCountry} onChange={event=>setProfessorCountry(event.target.value)}/></label>
            <label className="field"><span>Research topics * (comma-separated)</span><input className="form-control" required maxLength={1000} value={topics} onChange={event=>setTopics(event.target.value)}/></label>
            <label className="field"><span>Research paper or reference</span><input className="form-control" maxLength={1000} value={paper} onChange={event=>setPaper(event.target.value)}/></label>
            <label className="field"><span>Official profile URL (optional)</span><input className="form-control" type="url" maxLength={1000} value={url} onChange={event=>setUrl(event.target.value)}/></label>
            <label className="field"><span>Verified email (optional)</span><input className="form-control" type="email" maxLength={254} value={emailInput} onChange={event=>setEmailInput(event.target.value)}/></label>
          </div>
          <div className="inline-actions"><button className="btn btn-primary" type="submit"><Plus size={16}/> Save professor</button><button className="btn btn-light" type="button" onClick={()=>setAddingProfessor(false)}>Cancel</button></div>
        </form>
      </section>
    )}

    <div className="section-label-row">
      <div>
        <h2>{liveProfessors.length?"Live matched researchers":"Platform researcher directory"}{hasCountries?` · ${selectedCountries.join(", ")}`:""}</h2>
        <p>{liveProfessors.length?"Live discovery results · verify openings before outreach":"Real OpenAlex & curated researcher profiles"}</p>
      </div>
      <span className="count-pill">{ranked.length} profiles</span>
    </div>

    {ranked.length===0?(
      <div className="panel">
        <Empty icon={Search} title={hasCountries?`No researchers found in ${selectedCountries.join(", ")}`:"No researchers loaded yet"} detail={hasCountries?`Click Discover Professor or Search OpenAlex with ${selectedCountries.join(", ")} selected to fetch live professors.`:"Select interested countries above, then run the Google Scholar pipeline or OpenAlex search."}/>
      </div>
    ):(
      <div className="prof-grid">
        {ranked.map((pr,i)=>(
          <article className="prof-card" key={pr.id}>
            <div className="prof-card-top">
              <div className={`face big face-${i%4}`}>{first(pr.name)}</div>
              <div className="prof-fit"><span>{pr.priority?`${pr.priority.toUpperCase()} MATCH`:"TOPIC FIT"}</span><strong>{pr.score}<small>/100</small></strong></div>
            </div>
            <h3>{pr.name}</h3>
            <p className="prof-org">{pr.institution} <span>·</span> {countryLabel(pr.country)}</p>
            <div className="topic-tags">
              {(pr.matchedTags?.length?pr.matchedTags:pr.topics).slice(0,3).map(t=><span className="chip" key={t}>{t}</span>)}
            </div>
            {(typeof pr.hIndex==="number"||pr.verifiedDomain)&&(
              <p className="fineprint" style={{margin:"6px 0"}}>
                {typeof pr.hIndex==="number"&&<>h-index: <strong>{pr.hIndex}</strong></>}
                {typeof pr.hIndex==="number"&&pr.verifiedDomain&&" · "}
                {pr.verifiedDomain&&<>Domain: <strong>{pr.verifiedDomain}</strong></>}
              </p>
            )}
            <div className="paper-info"><BookOpen size={15}/><span>{pr.paper}</span></div>
            {pr.email?(
              <div className="availability">
                <Mail size={14}/> <strong>{pr.email}</strong>
                {pr.emailSource&&<span> ({formatEmailSource(pr.emailSource)})</span>}
              </div>
            ):(
              <div className="availability"><span className="status-dot"/> Accepting students: <strong>Unknown</strong></div>
            )}
            <div className="prof-actions">
              <button className="btn btn-small btn-primary" onClick={()=>{addRecipient(pr);navigate("outreach");}}><Mail size={15}/> Draft email</button>
              <button className="btn btn-small btn-light" onClick={()=>{navigate("tracker");addTracked("professor",pr.id,pr.name,pr.institution);}}><Plus size={15}/> Save</button>
            </div>
            <Link className="source-link" href={`/professors/${encodeURIComponent(pr.id)}`}>View professor details <ArrowRight size={13}/></Link>
            {pr.url&&<a className="source-link" href={safeURL(pr.url)} target="_blank" rel="noreferrer">Research profile <ExternalLink size={13}/></a>}
          </article>
        ))}
      </div>
    )}
  </>;
}
