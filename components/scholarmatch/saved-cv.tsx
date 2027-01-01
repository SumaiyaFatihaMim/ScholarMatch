"use client";
import {useEffect,useState} from "react";
import {Download,Eye,FileText,RefreshCw,Save,Trash2,Wand2} from "lucide-react";
import {MAX_STORED_CV_BYTES,cvContentType} from "@/lib/cv-file";
import type {StoredCv} from "@/lib/cv-storage";
import CvViewer from "./cv-viewer";
import {useScholarMatch} from "./provider";

type CvResponse={error?:string;configured?:boolean;cv?:StoredCv|null};

async function requestCv(init?:RequestInit):Promise<CvResponse>{
  const response=await fetch("/api/cv",{cache:"no-store",...init});
  const data=await response.json().catch(()=>({})) as CvResponse;
  if(!response.ok)throw new Error(data.error||"Could not reach CV storage. Try again.");
  return data;
}

const fileSize=(bytes:number)=>bytes<1024*1024?`${Math.max(1,Math.round(bytes/1024))} KB`:`${(bytes/1024/1024).toFixed(1)} MB`;

export default function SavedCv(){
  const {file,extracting,doAIExtract,notify}=useScholarMatch();
  const [cv,setCv]=useState<StoredCv|null>(null);
  const [configured,setConfigured]=useState(true);
  const [busy,setBusy]=useState<"load"|"save"|"view"|"delete"|null>("load");
  const [error,setError]=useState("");
  const [viewer,setViewer]=useState<{name:string;url:string}|null>(null);

  useEffect(()=>{
    let cancelled=false;
    requestCv()
      .then(data=>{if(!cancelled){setConfigured(data.configured!==false);setCv(data.cv??null);}})
      .catch(cause=>{if(!cancelled)setError(cause instanceof Error?cause.message:"Could not load your saved CV.");})
      .finally(()=>{if(!cancelled)setBusy(null);});
    return ()=>{cancelled=true;};
  },[]);

  async function save(){
    if(!file)return;
    if(file.size>MAX_STORED_CV_BYTES){setError("Saved CVs must be 4 MB or smaller.");return;}
    if(cv&&!window.confirm(`Replace your saved CV "${cv.name}" with "${file.name}"?`))return;
    setBusy("save");setError("");
    try{
      const body=new FormData();body.append("file",file);
      setCv((await requestCv({method:"POST",body})).cv??null);
      notify("CV saved to your account.");
    }catch(cause){
      setError(cause instanceof Error?cause.message:"Could not save your CV.");
    }finally{setBusy(null);}
  }

  async function view(){
    if(!cv)return;
    setBusy("view");setError("");
    try{
      const response=await fetch("/api/cv/file",{cache:"no-store"});
      if(!response.ok){
        const data=await response.json().catch(()=>({})) as CvResponse;
        throw new Error(data.error||"Could not open your CV. Try again.");
      }
      const type=cvContentType(cv.name)||"";
      const blob=new Blob([await response.arrayBuffer()],{type:type==="text/plain"?"text/plain;charset=utf-8":type});
      setViewer({name:cv.name,url:URL.createObjectURL(blob)});
    }catch(cause){
      setError(cause instanceof Error?cause.message:"Could not open your CV.");
    }finally{setBusy(null);}
  }

  function closeViewer(){
    if(viewer)URL.revokeObjectURL(viewer.url);
    setViewer(null);
  }

  async function remove(){
    if(!cv||!window.confirm(`Delete your saved CV "${cv.name}"? Your profile fields stay as they are.`))return;
    setBusy("delete");setError("");
    try{
      await requestCv({method:"DELETE"});
      setCv(null);
      notify("Saved CV deleted.");
    }catch(cause){
      setError(cause instanceof Error?cause.message:"Could not delete your CV.");
    }finally{setBusy(null);}
  }

  return <div className="saved-cv">
    <div className="saved-cv-info">
      <FileText size={18} aria-hidden="true"/>
      <div>
        <strong>{cv?cv.name:"Saved CV"}</strong>
        <span>{!configured?"CV storage is not set up yet.":busy==="load"?"Loading…":cv?`${fileSize(cv.size)} | Saved ${new Date(cv.savedAt).toLocaleDateString()}`:"No CV saved. Choose a file above, then save it (max 4 MB)."}</span>
      </div>
    </div>
    {configured&&<div className="inline-actions">
      <button type="button" className="btn btn-light" disabled={!file||busy!==null} onClick={()=>void save()}>{busy==="save"?<RefreshCw size={15} className="spin"/>:<Save size={15}/>} {busy==="save"?"Saving...":cv?"Replace with chosen file":"Save CV"}</button>
      {cv&&<>
        {!/\.docx$/i.test(cv.name)&&<button type="button" className="btn btn-light" disabled={busy!==null} onClick={()=>void view()}><Eye size={15}/> {busy==="view"?"Opening...":"View"}</button>}
        <a className="btn btn-light" href="/api/cv/file?download=1"><Download size={15}/> Download</a>
        <button type="button" className="btn btn-light" disabled={extracting||busy!==null} onClick={()=>void doAIExtract(true)}><Wand2 size={15}/> Extract from saved CV</button>
        <button type="button" className="btn btn-danger" disabled={busy!==null} onClick={()=>void remove()}><Trash2 size={15}/> {busy==="delete"?"Deleting...":"Delete"}</button>
      </>}
    </div>}
    {error&&<p className="auth-error" role="alert">{error}</p>}
    {viewer&&<CvViewer name={viewer.name} url={viewer.url} onClose={closeViewer}/>}
  </div>;
}
