"use client";
import {useState} from "react";
import {Award,Check,CheckCircle2,Download,ExternalLink,FileText,GraduationCap,RefreshCw,ShieldCheck,UploadCloud,Wand2} from "lucide-react";
import type {Profile} from "@/lib/data";
import {Ring,asList,safeURL} from "../ui";
import {useScholarMatch} from "../provider";
import AccountProfile from "../account-profile";
import SavedCv from "../saved-cv";

type AiReviewResult={summary:string;strengths:string[];suggestions:string[];rewrittenBullets:string[]};

export default function ProfileScreen({initialAccountError=""}:{initialAccountError?:string}){
  const [scholarInput,setScholarInput]=useState("");
  const [reviewKind,setReviewKind]=useState<"sop"|"cv_bullets">("sop");
  const [reviewText,setReviewText]=useState("");
  const [reviewLoading,setReviewLoading]=useState(false);
  const [reviewError,setReviewError]=useState("");
  const [reviewModel,setReviewModel]=useState("");
  const [reviewResult,setReviewResult]=useState<AiReviewResult|null>(null);

  const {notify,p,strength,profileFields,exportData,reset,setProfile,file,setFile,cvText,setCvText,extracting,
    doBasicExtract,doAIExtract,scholarLoading,scholarError,scholarProfile,importScholarProfile}=useScholarMatch();

  const effectiveScholarUrl=scholarInput||p.scholarUrl||"";
  const interestTags=asList(p.interests);
  const skillTags=asList(p.skills);

  async function runAiReview(){
    const payloadText=(reviewText||(reviewKind==="sop"?p.statement:p.projects)).trim();
    if(payloadText.length<20){
      setReviewError("Paste at least 20 characters of your SOP or project bullets first.");
      return;
    }
    setReviewLoading(true);
    setReviewError("");
    setReviewResult(null);
    try{
      const res=await fetch("/api/ai/review",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({kind:reviewKind,text:payloadText,targetField:p.field||p.interests}),
      });
      const data=await res.json() as {error?:string;review?:AiReviewResult;modelUsed?:string};
      if(!res.ok||!data.review)throw new Error(data.error||"AI review failed.");
      setReviewResult(data.review);
      setReviewModel(data.modelUsed||"");
      notify(`Reviewed via ${data.modelUsed||"Gemini"}`);
    }catch(err){
      setReviewError(err instanceof Error?err.message:"AI review failed.");
    }finally{
      setReviewLoading(false);
    }
  }

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow">MY PROFILE</div>
        <h1>Academic &amp; research profile</h1>
        <p>Import your Google Scholar profile or upload your CV. Matching updates immediately as you edit.</p>
      </div>
      <div className="header-actions">
        <button className="btn btn-light" onClick={exportData}><Download size={16}/> Export JSON</button>
        <button className="btn btn-primary" onClick={()=>notify("Your profile syncs automatically to your account")}><Check size={16}/> Saved automatically</button>
      </div>
    </div>

    <div className="notice"><ShieldCheck size={17}/><span>Your profile, tracker, and outreach drafts sync to PostgreSQL. AI extraction and review run only when clicked.</span></div>
    <AccountProfile initialError={initialAccountError}/>

    <div className="profile-layout">
      <div className="stack">
        <section className="panel">
          <div className="section-head">
            <div><h2>Google Scholar research profile</h2><p>Import your affiliation, h-index, and 3 to 5 Research Interest tags directly from Google Scholar.</p></div>
            <GraduationCap size={20} color="#365ee8"/>
          </div>
          <div className="search-entry">
            <input
              value={effectiveScholarUrl}
              placeholder="https://scholar.google.com/citations?user=..."
              onChange={e=>setScholarInput(e.target.value)}
            />
            <button className="btn btn-primary" disabled={scholarLoading} onClick={()=>void importScholarProfile(effectiveScholarUrl)}>
              {scholarLoading?<RefreshCw size={15} className="spin"/>:<GraduationCap size={15}/>}
              {scholarLoading?"Importing...":"Import Scholar"}
            </button>
          </div>

          {(scholarProfile||p.scholarUrl||(typeof p.hIndex==="number"&&p.hIndex>0))&&(
            <div className="panel" style={{marginTop:14,background:"#f8fafd",border:"1px solid #e4e9f2"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:12,flexWrap:"wrap"}}>
                <div>
                  <strong>{scholarProfile?.name||p.name||"Imported Scholar Profile"}</strong>
                  <p className="fineprint" style={{marginTop:4}}>{scholarProfile?.affiliation||p.affiliation||p.university||"Affiliation not listed"}</p>
                  {scholarProfile?.verified_domain&&<p className="fineprint">Verified domain: <strong>{scholarProfile.verified_domain}</strong></p>}
                </div>
                <div className="inline-actions" style={{marginTop:0}}>
                  <span className="count-pill"><Award size={13}/> h-index: {scholarProfile?.h_index??p.hIndex??0}</span>
                  {(scholarProfile?.scholar_url||p.scholarUrl)&&(
                    <a className="btn btn-small btn-light" href={safeURL(scholarProfile?.scholar_url||p.scholarUrl||"")} target="_blank" rel="noreferrer">
                      Scholar <ExternalLink size={12}/>
                    </a>
                  )}
                </div>
              </div>
              {interestTags.length>0&&(
                <div className="topic-tags" style={{marginTop:10}}>
                  {interestTags.map(tag=><span className="chip" key={tag}>{tag}</span>)}
                </div>
              )}
            </div>
          )}
          {scholarError&&<div className="error-banner" style={{marginTop:10}}>{scholarError}</div>}
        </section>

        <section className="panel">
          <div className="section-head"><div><h2>CV and extraction</h2><p>Upload a file for Gemini/Claude extraction, or paste CV text for local parsing.</p></div><Wand2 size={19} color="#365ee8"/></div>
          <label className="dropzone"><UploadCloud size={28}/><strong>{file?file.name:"Choose your CV"}</strong><span>PDF, DOCX, TXT or MD | Maximum 5 MB</span><input type="file" accept=".pdf,.docx,.txt,.md" onChange={e=>setFile(e.target.files?.[0]||null)}/></label>
          <textarea rows={4} className="form-control mt-14" placeholder="Or paste your CV text here for basic local extraction..." value={cvText} onChange={e=>setCvText(e.target.value)}/>
          <div className="inline-actions"><button className="btn btn-light" onClick={doBasicExtract}><FileText size={15}/> Basic local extraction</button><button className="btn btn-primary" disabled={extracting||!file} onClick={()=>void doAIExtract()}>{extracting?<RefreshCw size={15} className="spin"/>:<Wand2 size={15}/>} {extracting?"Extracting...":"Extract with AI"}</button></div>
          <p className="fineprint">Uses configured Gemini fallback models automatically. Always review extracted fields.</p>
          <SavedCv/>
        </section>

        <section className="panel">
          <div className="section-head"><div><h2>Personal &amp; academic details</h2><p>Filled from your CV when you run Extract with AI. Edit anything here; changes save automatically.</p></div></div>
          <div className="form-grid">
            <label className="field"><span>Current or most recent university</span><input className="form-control" value={p.university} onChange={e=>setProfile({university:e.target.value})}/></label>
            <label className="field"><span>Expected graduation year</span><input className="form-control" type="number" min="1950" max="2100" value={p.graduationYear} onChange={e=>setProfile({graduationYear:e.target.value})}/></label>
            <label className="field"><span>Current / completed degree</span><select className="form-control" value={p.currentDegree||""} onChange={e=>setProfile({currentDegree:(e.target.value||undefined) as Profile["currentDegree"]})}><option value="">Select degree</option><option value="Bachelor's">Bachelor&apos;s (BSc, BA, BEng)</option><option>Master&apos;s</option><option>PhD</option></select></label>
            <label className="field"><span>Degree sought (applying for)</span><select className="form-control" value={p.degree} onChange={e=>setProfile({degree:e.target.value as Profile["degree"]})}><option>Master&apos;s</option><option>PhD</option></select></label>
            <label className="field"><span>Main field</span><input className="form-control" value={p.field} onChange={e=>setProfile({field:e.target.value})}/></label>
            <label className="field"><span>GPA</span><input className="form-control" type="number" min="0" max={p.gpaScale} step="0.01" value={p.gpa||""} onChange={e=>setProfile({gpa:Number(e.target.value)})}/></label>
            <label className="field"><span>GPA scale</span><select className="form-control" value={p.gpaScale} onChange={e=>setProfile({gpaScale:Number(e.target.value)})}><option value={4}>4.0</option><option value={5}>5.0</option><option value={10}>10.0</option><option value={100}>100</option></select></label>
            <label className="field"><span>IELTS overall band</span><input className="form-control" type="number" min="0" max="9" step="0.5" value={p.ielts||""} onChange={e=>setProfile({ielts:Number(e.target.value)})}/></label>
            <label className="field"><span>Target countries</span><input className="form-control" placeholder="e.g. Germany, Canada, Netherlands" value={p.targetCountries} onChange={e=>setProfile({targetCountries:e.target.value})}/></label>
            <label className="field"><span>Current lab, department or employer</span><input className="form-control" maxLength={500} value={p.affiliation||""} onChange={e=>setProfile({affiliation:e.target.value})}/></label>
            <label className="field"><span>h-index</span><input className="form-control" type="number" min="0" max="10000" step="1" value={p.hIndex||""} onChange={e=>setProfile({hIndex:Number(e.target.value)})}/></label>
          </div>
          <label className="toggle-row"><input type="checkbox" checked={p.fundingRequired} onChange={e=>setProfile({fundingRequired:e.target.checked})}/><span>I&apos;m looking for funded opportunities</span></label>
        </section>

        <section className="panel">
          <div className="section-head"><div><h2>Skills &amp; research portfolio</h2><p>Separate skills and research interests with commas for accurate tag matching.</p></div></div>
          <div className="fields-stack">
            <label className="field"><span>Skills</span><textarea className="form-control auto-grow" rows={2} value={p.skills} onChange={e=>setProfile({skills:e.target.value})}/></label>
            {skillTags.length>0&&<div className="topic-tags">{skillTags.map(s=><span className="chip" key={s}>{s}</span>)}</div>}
            <label className="field"><span>Research interests</span><textarea className="form-control auto-grow" rows={2} value={p.interests} onChange={e=>setProfile({interests:e.target.value})}/></label>
            {interestTags.length>0&&<div className="topic-tags">{interestTags.map(t=><span className="chip" key={t}>{t}</span>)}</div>}
            <label className="field"><span>Projects / verified research work</span><textarea className="form-control auto-grow" rows={3} value={p.projects} onChange={e=>setProfile({projects:e.target.value})}/></label>
            <label className="field"><span>Research statement / SOP draft</span><textarea className="form-control auto-grow" rows={3} value={p.statement} onChange={e=>setProfile({statement:e.target.value})}/></label>
          </div>
        </section>

        <section className="panel">
          <div className="section-head">
            <div><h2>SOP review &amp; CV bullet rewrites</h2><p>Get grounded feedback without fabricated experience.</p></div>
            <FileText size={19} color="#365ee8"/>
          </div>
          <div className="inline-actions" style={{marginTop:0,marginBottom:10}}>
            <button type="button" className={`country-chip ${reviewKind==="sop"?"selected":""}`} onClick={()=>setReviewKind("sop")}>SOP Review</button>
            <button type="button" className={`country-chip ${reviewKind==="cv_bullets"?"selected":""}`} onClick={()=>setReviewKind("cv_bullets")}>CV Bullet Rewrite</button>
          </div>
          <textarea
            className="form-control"
            rows={4}
            placeholder={reviewKind==="sop"?"Paste your SOP draft (or leave blank to review your Research statement above)...":"Paste project/experience bullets (or leave blank to rewrite your Projects above)..."}
            value={reviewText}
            onChange={e=>setReviewText(e.target.value)}
          />
          <div className="inline-actions">
            <button className="btn btn-primary" type="button" disabled={reviewLoading} onClick={()=>void runAiReview()}>
              {reviewLoading?<RefreshCw size={15} className="spin"/>:<Wand2 size={15}/>}
              {reviewLoading?"Reviewing...":"Run review"}
            </button>
          </div>
          {reviewError&&<div className="error-banner" style={{marginTop:10}}>{reviewError}</div>}
          {reviewResult&&(
            <div className="panel" style={{marginTop:12,background:"#f8fafd",border:"1px solid #e4e9f2"}}>
              {reviewModel&&<p className="fineprint" style={{marginBottom:6}}>Generated by <strong>{reviewModel}</strong></p>}
              <p><strong>Summary:</strong> {reviewResult.summary}</p>
              {reviewResult.strengths.length>0&&<ul className="detail-list" style={{marginTop:8}}>{reviewResult.strengths.map(s=><li key={s}><strong>Strength:</strong> {s}</li>)}</ul>}
              {reviewResult.suggestions.length>0&&<ul className="detail-list" style={{marginTop:8}}>{reviewResult.suggestions.map(s=><li key={s}>{s}</li>)}</ul>}
              {reviewResult.rewrittenBullets.length>0&&(
                <div style={{marginTop:10}}>
                  <strong>Suggested CV Bullets:</strong>
                  <ul className="detail-list">{reviewResult.rewrittenBullets.map(b=><li key={b}>{b}</li>)}</ul>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <div className="stack">
        <section className="panel sticky-panel">
          <div className="section-head"><h2>Profile strength</h2></div>
          <div className="centered"><Ring value={strength} size={152}/><p className="center-note">Completeness, not admission probability</p></div>
          <div className="check-list">
            {profileFields.map(([label,value])=><div key={label}><CheckCircle2 size={16} color={value?"#0b9a77":"#cbd5e1"}/>{label}<span>{value?"Added":"Missing"}</span></div>)}
            <div><CheckCircle2 size={16} color={p.targetCountries.trim()?"#0b9a77":"#cbd5e1"}/>Target countries<span>{p.targetCountries.trim()?"Added":"Missing"}</span></div>
            <div><CheckCircle2 size={16} color={p.scholarUrl?.trim()?"#0b9a77":"#cbd5e1"}/>Scholar URL<span>{p.scholarUrl?.trim()?"Linked":"Optional"}</span></div>
          </div>
          <div className="section-divider"/>
          <p className="fineprint">Your profile syncs to your account in PostgreSQL.</p>
          <button className="btn btn-light full" onClick={reset}><RefreshCw size={16}/> Reset workspace</button>
        </section>
      </div>
    </div>
  </>;
}
