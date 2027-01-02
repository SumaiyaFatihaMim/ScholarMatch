"use client";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {
  ArrowRight,ArrowUpRight,BookOpen,Bookmark,BookmarkCheck,ChevronDown,ChevronUp,
  Globe,GraduationCap,Info,Mail,Plus,RefreshCw,Search,SlidersHorizontal,Sparkles,X,
} from "lucide-react";
import {countryLabel} from "@/lib/countries";
import SelectField from "../../select-field";
import MultiSelectDropdown from "../multi-select";
import {Empty,first,asList,professorHref,professorOutreachHref,professorSlug,safeURL} from "../ui";
import {useScholarMatch} from "../provider";

type SuggestedPick={
  id:string;
  fitLabel:string;
  reason:string;
  outreachAngle:string;
};

type SuggestedResponse={
  summary:string;
  picks:SuggestedPick[];
  modelUsed?:string;
};

async function readJsonSafe<T=Record<string,unknown>>(res:Response):Promise<T>{
  const raw=await res.text();
  if(!raw.trim()){
    throw new Error(res.ok?"Server returned an empty response.":"Could not get AI suggestions right now. Please try again.");
  }
  try{
    return JSON.parse(raw) as T;
  }catch{
    throw new Error("Could not read server response. Please try again.");
  }
}

function formatEmailSource(source:string|null|undefined){
  if(source==="homepage")return "Homepage";
  if(source==="paper_pdf")return "Paper PDF";
  if(source==="search_dork")return "Web";
  if(source==="openalex")return "OpenAlex";
  if(source==="manual")return "Manual";
  return "";
}

export default function ProfessorsScreen(){
  const router=useRouter();
  const [addingProfessor,setAddingProfessor]=useState(false);
  const [showScholarPanel,setShowScholarPanel]=useState(false);
  const [professorName,setProfessorName]=useState("");
  const [institution,setInstitution]=useState("");
  const [professorCountry,setProfessorCountry]=useState("");
  const [topics,setTopics]=useState("");
  const [paper,setPaper]=useState("");
  const [url,setUrl]=useState("");
  const [emailInput,setEmailInput]=useState("");
  const [aiSuggestLoading,setAiSuggestLoading]=useState(false);
  const [aiSuggestError,setAiSuggestError]=useState("");
  const [aiSuggestion,setAiSuggestion]=useState<SuggestedResponse|null>(null);

  const {
    store,p,ranked,liveProfessors,setLiveProfessors,notify,addTracked,addRecipient,addCustomProfessor,
    profSearch,setProfSearch,selectedCountries,setSelectedCountries,toggleCountry,profCountries,
    selectedFields,setSelectedFields,toggleField,fieldOptions,researchLoading,researchError,onSearch,
    profSortBy,setProfSortBy,scholarUrlInput,setScholarUrlInput,scholarSortMode,setScholarSortMode,
    scholarLoading,scholarError,scholarWarnings,scholarDiscoveryMode,scholarProfile,runScholarMatch,
  }=useScholarMatch();

  const currentScholarUrl=scholarUrlInput||p.scholarUrl||"";
  const profileCountries=asList(p.targetCountries).map(countryLabel);
  const profileInterests=[...new Set([...asList(p.interests),...(p.field.trim()?[p.field.trim()]:[])])];
  const hasCountries=selectedCountries.length>0;
  const rankedKey=useMemo(()=>ranked.map(pr=>pr.id).join("|"),[ranked]);

  useEffect(()=>{
    setAiSuggestion(null);
    setAiSuggestError("");
  },[rankedKey]);

  const suggestedIds=useMemo(()=>new Set((aiSuggestion?.picks||[]).map(pick=>pick.id)),[aiSuggestion]);
  const resolvedPicks=useMemo(()=>{
    if(!aiSuggestion)return [];
    return aiSuggestion.picks
      .map(pick=>{
        const scholar=ranked.find(pr=>pr.id===pick.id);
        return scholar?{...pick,scholar}:null;
      })
      .filter((item):item is (SuggestedPick&{scholar:typeof ranked[number]})=>Boolean(item));
  },[aiSuggestion,ranked]);

  const runAiSuggest=async()=>{
    if(ranked.length===0)return;
    setAiSuggestLoading(true);
    setAiSuggestError("");
    try{
      const payload={
        profile:{
          degree:p.degree,
          field:p.field,
          interests:p.interests,
          skills:p.skills,
          projects:p.projects,
          statement:p.statement,
          hIndex:p.hIndex,
        },
        filters:{
          countries:selectedCountries,
          topics:selectedFields,
          keyword:profSearch.trim(),
        },
        scholars:ranked.slice(0,20).map(pr=>({
          id:pr.id,
          name:pr.name,
          institution:pr.institution,
          country:countryLabel(pr.country),
          topics:pr.topics,
          matchedTags:pr.matchedTags||[],
          paper:pr.paper,
          hIndex:pr.hIndex??null,
          matchScore:pr.score,
        })),
      };
      const res=await fetch("/api/ai/suggest-scholars",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify(payload),
      });
      const data=await readJsonSafe<SuggestedResponse&{error?:string}>(res);
      if(!res.ok)throw new Error(data.error||"Could not generate AI scholar suggestions.");
      if(!Array.isArray(data.picks)||data.picks.length===0){
        throw new Error("No valid picks returned. Please try again.");
      }
      setAiSuggestion({
        summary:data.summary||"Selected from your current search results.",
        picks:data.picks,
        modelUsed:data.modelUsed,
      });
      notify(`AI suggested ${data.picks.length} best-fit scholar${data.picks.length>1?"s":""}`);
    }catch(error){
      setAiSuggestError(error instanceof Error?error.message:"Could not generate AI scholar suggestions.");
    }finally{
      setAiSuggestLoading(false);
    }
  };

  const requireCountries=()=>{
    if(hasCountries)return true;
    document.getElementById("countryMultiSelect")?.focus();
    notify("Select at least one country before searching.");
    return false;
  };

  const handleSearchClick=()=>{
    if(!requireCountries())return;
    const query=(profSearch.trim()||(selectedFields.length?"":p.interests||p.field)).trim();
    if(query.length>=3||selectedFields.length>0){
      void onSearch(query);
      return;
    }
    if(currentScholarUrl.trim()){
      void runScholarMatch(currentScholarUrl);
      return;
    }
    document.getElementById("exploreTopicInput")?.focus();
    notify("Enter a topic or select a research field first.");
  };

  const handleOutreach=(prof:typeof ranked[number])=>{
    addRecipient(prof,true);
    router.push(professorOutreachHref(prof.id,true));
  };

  const isTracked=(id:string)=>store.tracked.some(t=>t.kind==="professor"&&(t.id===id||professorSlug(t.id)===professorSlug(id)));

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow">SCHOLARS DIRECTORY</div>
        <h1>Find scholars matching your field</h1>
        <p>Select one or more countries and research topics to surface ranked faculty profiles with relevance scores.</p>
      </div>
      <div className="header-actions">
        <button className="btn btn-light btn-small" onClick={()=>setShowScholarPanel(v=>!v)}>
          <GraduationCap size={15}/> Scholar pipeline {showScholarPanel?<ChevronUp size={14}/>:<ChevronDown size={14}/>}
        </button>
        <button className="btn btn-light btn-small" onClick={()=>setAddingProfessor(v=>!v)}>
          <Plus size={15}/> Add manually
        </button>
        {liveProfessors.length>0&&(
          <button className="btn btn-light btn-small" title="Clear search results" onClick={()=>{setLiveProfessors([]);notify("Search results cleared.");}}>
            <RefreshCw size={14}/> Clear results
          </button>
        )}
      </div>
    </div>

    <section className="explore-filter-bar panel" aria-label="Search filters">
      <div className="explore-filter-grid">
        <MultiSelectDropdown
          id="countryMultiSelect"
          label="Countries"
          placeholder="Select countries"
          options={profCountries}
          selected={selectedCountries}
          onToggle={toggleCountry}
          onChange={setSelectedCountries}
          profilePreset={profileCountries}
          profilePresetLabel="Use profile countries"
          required
          icon={<Globe size={15}/>}
        />

        <MultiSelectDropdown
          id="fieldMultiSelect"
          label="Topics & fields"
          placeholder="Any research field"
          options={fieldOptions}
          selected={selectedFields}
          onToggle={toggleField}
          onChange={setSelectedFields}
          profilePreset={profileInterests}
          profilePresetLabel="Use profile fields"
          allowCustom
          customPlaceholder="Add custom topic..."
          icon={<BookOpen size={15}/>}
        />

        <div className="explore-search-input">
          <Search size={15}/>
          <input
            id="exploreTopicInput"
            value={profSearch}
            placeholder="Keyword (e.g. multilingual NLP)"
            onKeyDown={e=>{if(e.key==="Enter")handleSearchClick();}}
            onChange={e=>setProfSearch(e.target.value)}
          />
        </div>

        <SelectField
          ariaLabel="Sort researchers"
          icon={<SlidersHorizontal size={14}/>}
          value={profSortBy}
          options={[
            {value:"match",label:"Best match"},
            {value:"hindex",label:"Highest h-index"},
            {value:"peer",label:"Peer h-index"},
          ]}
          onChange={setProfSortBy}
        />

        <button
          className="btn btn-primary explore-search-btn"
          disabled={researchLoading||scholarLoading}
          onClick={handleSearchClick}
        >
          {(researchLoading||scholarLoading)?<RefreshCw size={15} className="spin"/>:<Search size={15}/>}
          {(researchLoading||scholarLoading)?"Searching...":"Search"}
        </button>
      </div>
    </section>

    {(researchError||scholarError)&&(
      <div className="error-banner">{researchError||scholarError}</div>
    )}

    <section className="score-formula-bar" aria-label="How match score works">
      <div className="score-formula-title">
        <Info size={15}/>
        <strong>How Match Score (%) works</strong>
        <span>No arbitrary baseline — every point is earned transparently:</span>
      </div>
      <div className="score-formula-pills">
        <span className="formula-pill is-core"><strong>75% Core Priority:</strong> Country match (30%) + Field &amp; topic match (45%)</span>
        <span className="formula-pill"><strong>25% Profile Details:</strong> Skills, projects &amp; SOP (15%) + Academic &amp; scholar signals (10%)</span>
      </div>
    </section>

    {showScholarPanel&&(
      <section className="panel" style={{marginBottom:20}}>
        <div className="section-head">
          <div>
            <h2>Google Scholar 4-step pipeline</h2>
            <p>Import tags and h-index from a Scholar URL to discover verified-domain faculty and extract contact emails.</p>
          </div>
          <GraduationCap size={20} color="#365ee8"/>
        </div>
        <div className="search-entry">
          <input
            id="scholarUrlInput"
            value={currentScholarUrl}
            placeholder="https://scholar.google.com/citations?user=..."
            onKeyDown={e=>{if(e.key==="Enter"&&requireCountries())void runScholarMatch(currentScholarUrl);}}
            onChange={e=>setScholarUrlInput(e.target.value)}
          />
          <SelectField
            className="sf-scholar-sort"
            ariaLabel="Scholar h-index sort"
            value={scholarSortMode}
            options={[
              {value:"highest",label:"Sort: Highest h-index"},
              {value:"peer",label:"Sort: Peer h-index"},
            ]}
            onChange={setScholarSortMode}
          />
          <button
            className="btn btn-primary"
            disabled={scholarLoading||!hasCountries}
            onClick={()=>{if(requireCountries())void runScholarMatch(currentScholarUrl);}}
          >
            {scholarLoading?<RefreshCw size={15} className="spin"/>:<Search size={15}/>}
            {scholarLoading?"Running...":"Run pipeline"}
          </button>
        </div>
        {scholarProfile&&(
          <div className="notice" style={{marginTop:12,marginBottom:0}}>
            <GraduationCap size={17}/>
            <span>
              <strong>{scholarProfile.name}</strong>{scholarProfile.affiliation?`, ${scholarProfile.affiliation}`:""} | h-index: <strong>{scholarProfile.h_index}</strong> | Tags: {scholarProfile.interests.join(", ")||"None listed"}
              {scholarDiscoveryMode&&` | Source: ${scholarDiscoveryMode==="google_scholar_label"?"Google Scholar":"OpenAlex fallback"}`}
            </span>
          </div>
        )}
        {scholarWarnings.map(w=><p className="fineprint" key={w}>{w}</p>)}
      </section>
    )}

    {addingProfessor&&(
      <section className="panel" style={{marginBottom:20}}>
        <div className="section-head">
          <div>
            <h2>Add a professor</h2>
            <p>Saved privately to your workspace.</p>
          </div>
        </div>
        <form onSubmit={event=>{
          event.preventDefault();
          const added=addCustomProfessor({
            name:professorName.trim(),
            institution:institution.trim(),
            country:professorCountry.trim()||"Unknown",
            topics:topics.split(",").map(topic=>topic.trim()).filter(Boolean),
            paper:paper.trim()||"Added manually",
            url:url.trim(),
            email:emailInput.trim()||null,
            emailSource:emailInput.trim()?"manual":null,
          });
          if(added){setProfessorName("");setInstitution("");setProfessorCountry("");setTopics("");setPaper("");setUrl("");setEmailInput("");setAddingProfessor(false);}
        }}>
          <div className="form-grid">
            <label className="field"><span>Professor name *</span><input className="form-control" required maxLength={200} value={professorName} onChange={e=>setProfessorName(e.target.value)}/></label>
            <label className="field"><span>University / institution *</span><input className="form-control" required maxLength={300} value={institution} onChange={e=>setInstitution(e.target.value)}/></label>
            <label className="field"><span>Country</span><input className="form-control" maxLength={100} value={professorCountry} onChange={e=>setProfessorCountry(e.target.value)}/></label>
            <label className="field"><span>Research topics * (comma-separated)</span><input className="form-control" required maxLength={1000} value={topics} onChange={e=>setTopics(e.target.value)}/></label>
            <label className="field"><span>Recent paper or reference</span><input className="form-control" maxLength={1000} value={paper} onChange={e=>setPaper(e.target.value)}/></label>
            <label className="field"><span>Profile URL (optional)</span><input className="form-control" type="url" maxLength={1000} value={url} onChange={e=>setUrl(e.target.value)}/></label>
            <label className="field"><span>Email (optional)</span><input className="form-control" type="email" maxLength={254} value={emailInput} onChange={e=>setEmailInput(e.target.value)}/></label>
          </div>
          <div className="inline-actions">
            <button className="btn btn-primary" type="submit"><Plus size={15}/> Save professor</button>
            <button className="btn btn-light" type="button" onClick={()=>setAddingProfessor(false)}>Cancel</button>
          </div>
        </form>
      </section>
    )}

    <div className="section-label-row">
      <div>
        <h2>{liveProfessors.length>0?"Search results":ranked.length>0?"Saved scholars":"Scholars"}{hasCountries?` (${selectedCountries.join(", ")})`:""}</h2>
        <p>{liveProfessors.length>0?"From your current search":ranked.length>0?"Manually added to your workspace":"No search run yet"} · Sorted by {profSortBy==="match"?"relevance match score":profSortBy==="hindex"?"highest h-index":"closest h-index"}{selectedFields.length?` | Filtered by ${selectedFields.join(", ")}`:""}</p>
      </div>
      <div className="section-label-actions">
        {ranked.length>0&&(
          <button
            type="button"
            className="btn btn-small ai-suggest-btn"
            disabled={aiSuggestLoading}
            onClick={()=>void runAiSuggest()}
          >
            {aiSuggestLoading?<RefreshCw size={14} className="spin"/>:<Sparkles size={14}/>}
            {aiSuggestLoading?"Analyzing...":ranked.length===1?"AI suggest best fit":"AI suggest top 2"}
          </button>
        )}
        <span className="count-pill">{ranked.length} profiles</span>
      </div>
    </div>

    {aiSuggestError&&<div className="error-banner">{aiSuggestError}</div>}

    {resolvedPicks.length>0&&aiSuggestion&&(
      <section className="ai-picks-panel" aria-label="AI suggested scholars">
        <div className="ai-picks-head">
          <div>
            <div className="ai-picks-title-row">
              <Sparkles size={15}/>
              <h3>Top suggested scholar{resolvedPicks.length>1?"s":""}</h3>
              {aiSuggestion.modelUsed&&<span className="ai-model-pill">{aiSuggestion.modelUsed}</span>}
            </div>
            <p>{aiSuggestion.summary}</p>
          </div>
          <button
            type="button"
            className="ai-picks-close"
            aria-label="Dismiss AI suggestions"
            onClick={()=>setAiSuggestion(null)}
          >
            <X size={16}/>
          </button>
        </div>
        <div className={`ai-picks-grid ${resolvedPicks.length===1?"is-single":""}`}>
          {resolvedPicks.map(({scholar:pr,fitLabel,reason,outreachAngle},idx)=>{
            const saved=isTracked(pr.id);
            return (
              <article className="ai-pick-card" key={pr.id}>
                <div className="ai-pick-top">
                  <span className={`ai-pick-badge ${idx===0?"is-primary":""}`}>{fitLabel}</span>
                  <span className="ai-pick-score">{pr.score}% match</span>
                </div>
                <div className="ai-pick-identity">
                  <Link href={professorHref(pr.id)} className="prof-name-link">
                    <h4>{pr.name}</h4>
                  </Link>
                  <p>{pr.institution}<span>·</span>{countryLabel(pr.country)}</p>
                </div>
                <div className="ai-pick-copy">
                  <p><strong>Why this fits:</strong> {reason}</p>
                  <p><strong>Outreach angle:</strong> {outreachAngle}</p>
                </div>
                <div className="prof-actions ai-pick-actions">
                  <button className="btn btn-small btn-primary" onClick={()=>handleOutreach(pr)}>
                    <Mail size={14}/> Outreach
                  </button>
                  <Link className="btn btn-small btn-light" href={professorHref(pr.id)}>
                    Details <ArrowRight size={13}/>
                  </Link>
                  <button
                    type="button"
                    className={`btn-icon-square ${saved?"is-saved":""}`}
                    aria-label={saved?"Saved in tracker":"Save to tracker"}
                    title={saved?"Saved in tracker":"Save to tracker"}
                    onClick={()=>addTracked("professor",pr.id,pr.name,pr.institution)}
                  >
                    {saved?<BookmarkCheck size={16}/>:<Bookmark size={16}/>}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    )}

    {ranked.length===0?(
      <div className="panel">
        <Empty
          icon={Search}
          title={hasCountries?"No matching scholars found":"Select filters to find scholars"}
          detail={hasCountries?"Try broadening your selected topics or clicking Search to pull up to 15 researchers from OpenAlex.":"Choose one or more countries and topics above, then run Search to discover ranked faculty."}
        />
      </div>
    ):(
      <div className="prof-grid">
        {ranked.map((pr,i)=>{
          const saved=isTracked(pr.id);
          const isAiPick=suggestedIds.has(pr.id);
          return (
            <article className={`prof-card ${isAiPick?"is-ai-pick":""}`} key={pr.id}>
              <div className="prof-card-top">
                <div className="prof-top-left">
                  <div className={`face big face-${i%4}`}>{first(pr.name)}</div>
                  {isAiPick&&<span className="ai-pick-inline-tag"><Sparkles size={11}/> AI pick</span>}
                </div>
                <div className={`prof-fit ${pr.score>=75?"high":pr.score>=50?"mid":""}`} title={`Country ${pr.scoreBreakdown.country}/30 · Field ${pr.scoreBreakdown.field}/45 · Profile details ${pr.scoreBreakdown.profileDetails}/15 · Signals ${pr.scoreBreakdown.academicSignals}/10`}>
                  <span>MATCH SCORE</span>
                  <strong>{pr.score}<small>%</small></strong>
                </div>
              </div>

              <div className="prof-score-mini" aria-label="Match score breakdown">
                <span className={pr.scoreBreakdown.country>0?"is-hit":""}>Country <b>{pr.scoreBreakdown.country}/30</b></span>
                <span className={pr.scoreBreakdown.field>=25?"is-hit":""}>Field <b>{pr.scoreBreakdown.field}/45</b></span>
                <span>Details <b>{pr.scoreBreakdown.detailsTotal}/25</b></span>
              </div>

              <div className="prof-identity">
                <div className="prof-name-row">
                  <Link href={professorHref(pr.id)} className="prof-name-link">
                    <h3>{pr.name}</h3>
                  </Link>
                  {pr.url&&(
                    <a
                      className="prof-official-link"
                      href={safeURL(pr.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${pr.name} official profile in a new tab`}
                    >
                      <span>Official profile</span>
                      <ArrowUpRight size={13}/>
                    </a>
                  )}
                </div>
                <p className="prof-org">{pr.institution}<span>·</span>{countryLabel(pr.country)}</p>
              </div>

              <div className="topic-tags">
                {(pr.matchedTags?.length?pr.matchedTags:pr.topics).slice(0,3).map(t=><span className="chip" key={t}>{t}</span>)}
              </div>

              {(typeof pr.hIndex==="number"||pr.verifiedDomain)&&(
                <div className="prof-meta-line">
                  {typeof pr.hIndex==="number"&&<span>h-index {pr.hIndex}</span>}
                  {pr.verifiedDomain&&<span className="truncate">@{pr.verifiedDomain}</span>}
                </div>
              )}

              <div className="paper-info"><BookOpen size={14}/><span>{pr.paper}</span></div>

              {pr.email?(
                <div className="availability has-email">
                  <Mail size={13}/>
                  <span className="truncate">{pr.email}</span>
                  {pr.emailSource&&<small>{formatEmailSource(pr.emailSource)}</small>}
                </div>
              ):(
                <div className="availability">Email not listed yet</div>
              )}

              <div className="prof-actions">
                <button className="btn btn-small btn-primary" onClick={()=>handleOutreach(pr)}>
                  <Mail size={14}/> Outreach
                </button>
                <Link className="btn btn-small btn-light" href={professorHref(pr.id)}>
                  Details <ArrowRight size={13}/>
                </Link>
                <button
                  type="button"
                  className={`btn-icon-square ${saved?"is-saved":""}`}
                  aria-label={saved?"Saved in tracker":"Save to tracker"}
                  title={saved?"Saved in tracker":"Save to tracker"}
                  onClick={()=>addTracked("professor",pr.id,pr.name,pr.institution)}
                >
                  {saved?<BookmarkCheck size={16}/>:<Bookmark size={16}/>}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    )}
  </>;
}
