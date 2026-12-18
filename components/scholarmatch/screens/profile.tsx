"use client";
import {useState} from "react";
import {Check,CheckCircle2,Download,FileText,GraduationCap,RefreshCw,ShieldCheck,Sparkles,UploadCloud,WandSparkles} from "lucide-react";
import type {Profile} from "@/lib/data";
import {Ring} from "../ui";
import {useScholarMatch} from "../provider";
import AccountProfile from "../account-profile";

export default function ProfileScreen({initialAccountError=""}:{initialAccountError?:string}){
  const [scholarInput,setScholarInput]=useState("");
  const {notify,p,strength,profileFields,exportData,reset,setProfile,file,setFile,cvText,setCvText,extracting,
    doBasicExtract,doAIExtract,scholarLoading,scholarError,importScholarProfile}=useScholarMatch();

  const effectiveScholarUrl=scholarInput||p.scholarUrl||"";

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow">YOUR INFORMATION</div>
        <h1>Academic profile</h1>
        <p>Import your Google Scholar profile or upload your CV. Matching updates immediately as you edit.</p>
      </div>
      <div className="header-actions">
        <button className="btn btn-light" onClick={exportData}><Download size={17}/> Export JSON</button>
        <button className="btn btn-primary" onClick={()=>notify("Your profile syncs automatically to your account")}><Check size={17}/> Saved automatically</button>
      </div>
    </div>

    <div className="notice"><ShieldCheck size={18}/><span>Your profile, tracker, and outreach drafts sync to PostgreSQL. AI CV extraction runs only when clicked.</span></div>
    <AccountProfile initialError={initialAccountError}/>

    <div className="profile-layout">
      <div className="stack">
        <section className="panel">
          <div className="section-head">
            <div><h2>Import from Google Scholar</h2><p>Step 1: Extract your affiliation, h-index, and 3–5 Research Interest tags from your Scholar profile URL.</p></div>
            <GraduationCap size={21} color="#5168dd"/>
          </div>
          <div className="search-entry">
            <input
              value={effectiveScholarUrl}
              placeholder="https://scholar.google.com/citations?user=..."
              onChange={e=>setScholarInput(e.target.value)}
            />
            <button className="btn btn-primary" disabled={scholarLoading} onClick={()=>void importScholarProfile(effectiveScholarUrl)}>
              {scholarLoading?<RefreshCw size={16} className="spin"/>:<GraduationCap size={16}/>}
              {scholarLoading?"Importing...":"Import Scholar"}
            </button>
          </div>
          {typeof p.hIndex==="number"&&p.hIndex>0&&(
            <p className="fineprint" style={{marginTop:8}}>Imported h-index: <strong>{p.hIndex}</strong>{p.affiliation?` · ${p.affiliation}`:""}</p>
          )}
          {scholarError&&<div className="error-banner" style={{marginTop:10}}>{scholarError}</div>}
        </section>

        <section className="panel">
          <div className="section-head"><div><h2>CV and AI extraction</h2><p>Upload a file for optional extraction, or paste CV text to detect common fields.</p></div><WandSparkles size={21} color="#5168dd"/></div>
          <label className="dropzone"><UploadCloud size={30}/><strong>{file?file.name:"Choose your CV"}</strong><span>PDF, DOCX, TXT or MD · Maximum 5 MB</span><input type="file" accept=".pdf,.docx,.txt,.md" onChange={e=>setFile(e.target.files?.[0]||null)}/></label>
          <textarea rows={4} className="form-control mt-14" placeholder="Or paste your CV text here for basic local extraction..." value={cvText} onChange={e=>setCvText(e.target.value)}/>
          <div className="inline-actions"><button className="btn btn-light" onClick={doBasicExtract}><FileText size={16}/> Basic local extraction</button><button className="btn btn-primary" disabled={extracting||!file} onClick={doAIExtract}>{extracting?<RefreshCw size={16} className="spin"/>:<Sparkles size={16}/>} {extracting?"Extracting...":"Extract with Claude (optional)"}</button></div>
          <p className="fineprint">AI extraction requires your own server-side API key. Always review and correct extracted results.</p>
        </section>

        <section className="panel">
          <div className="section-head"><div><h2>Personal & academic details</h2><p>Fields used for live eligibility checks and matching.</p></div></div>
          <div className="form-grid">
            <label className="field"><span>Current or most recent university</span><input className="form-control" value={p.university} onChange={e=>setProfile({university:e.target.value})}/></label>
            <label className="field"><span>Expected graduation year</span><input className="form-control" type="number" min="1950" max="2100" value={p.graduationYear} onChange={e=>setProfile({graduationYear:e.target.value})}/></label>
            <label className="field"><span>Degree sought</span><select className="form-control" value={p.degree} onChange={e=>setProfile({degree:e.target.value as Profile["degree"]})}><option>Master&apos;s</option><option>PhD</option></select></label>
            <label className="field"><span>Main field</span><input className="form-control" value={p.field} onChange={e=>setProfile({field:e.target.value})}/></label>
            <label className="field"><span>GPA</span><input className="form-control" type="number" min="0" max={p.gpaScale} step="0.01" value={p.gpa||""} onChange={e=>setProfile({gpa:Number(e.target.value)})}/></label>
            <label className="field"><span>GPA scale</span><select className="form-control" value={p.gpaScale} onChange={e=>setProfile({gpaScale:Number(e.target.value)})}><option value={4}>4.0</option><option value={5}>5.0</option><option value={10}>10.0</option><option value={100}>100</option></select></label>
            <label className="field"><span>IELTS overall band</span><input className="form-control" type="number" min="0" max="9" step="0.5" value={p.ielts||""} onChange={e=>setProfile({ielts:Number(e.target.value)})}/></label>
            <label className="field"><span>Target countries</span><input className="form-control" value={p.targetCountries} onChange={e=>setProfile({targetCountries:e.target.value})}/></label>
          </div>
          <label className="toggle-row"><input type="checkbox" checked={p.fundingRequired} onChange={e=>setProfile({fundingRequired:e.target.checked})}/><span>I&apos;m looking for funded opportunities</span></label>
        </section>

        <section className="panel">
          <div className="section-head"><div><h2>Skills & research</h2><p>Separate skills and research interests with commas.</p></div></div>
          <div className="fields-stack">
            <label className="field"><span>Skills</span><textarea className="form-control" rows={2} value={p.skills} onChange={e=>setProfile({skills:e.target.value})}/></label>
            <label className="field"><span>Research interests</span><textarea className="form-control" rows={2} value={p.interests} onChange={e=>setProfile({interests:e.target.value})}/></label>
            <label className="field"><span>Projects / verified research work</span><textarea className="form-control" rows={3} value={p.projects} onChange={e=>setProfile({projects:e.target.value})}/></label>
            <label className="field"><span>Research statement</span><textarea className="form-control" rows={3} value={p.statement} onChange={e=>setProfile({statement:e.target.value})}/></label>
          </div>
        </section>
      </div>

      <div className="stack">
        <section className="panel sticky-panel">
          <div className="section-head"><h2>Profile strength</h2></div>
          <div className="centered"><Ring value={strength} size={152}/><p className="center-note">Completeness, not admission probability</p></div>
          <div className="check-list">{profileFields.map(([label,value])=><div key={label}><CheckCircle2 size={16} color={value?"#0b9a77":"#cbd5e1"}/>{label}<span>{value?"Added":"Missing"}</span></div>)}</div>
          <div className="section-divider"/>
          <p className="fineprint">Your profile syncs to your account in PostgreSQL.</p>
          <button className="btn btn-light full" onClick={reset}><RefreshCw size={16}/> Reset workspace</button>
        </section>
      </div>
    </div>
  </>;
}
