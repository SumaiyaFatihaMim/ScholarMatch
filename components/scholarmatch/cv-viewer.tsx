"use client";
import {useEffect,useRef} from "react";
import {Download,X} from "lucide-react";

export default function CvViewer({
  name,
  url,
  downloadUrl="/api/cv/file?download=1",
  onClose,
}:{
  name:string;
  url:string;
  downloadUrl?:string;
  onClose:()=>void;
}){
  const dialog=useRef<HTMLDialogElement>(null);
  const canShow=!/\.pdf$/i.test(name)||navigator.pdfViewerEnabled!==false;

  useEffect(()=>{
    if(dialog.current&&!dialog.current.open)dialog.current.showModal();
  },[]);

  return <dialog ref={dialog} className="cv-viewer" aria-label={`Preview of ${name}`} onClose={onClose}>
    <div className="cv-viewer-head">
      <strong>{name}</strong>
      <a className="btn btn-small btn-light" href={downloadUrl}><Download size={14}/> Download</a>
      <button type="button" className="btn btn-small btn-light" onClick={()=>dialog.current?.close()}><X size={14}/> Close</button>
    </div>
    {canShow
      ?<iframe src={url} title={name}/>
      :<p>This browser can&apos;t show PDFs inside a page. In Chrome or Edge, set PDF files to open in the browser in its settings, or use Download.</p>}
  </dialog>;
}
