"use client";
import {useEffect,useState} from "react";
import {ArrowRight,CheckCircle2,Copy,Mail,MessageSquareText,Plus,RefreshCw,Send,ShieldCheck,X} from "lucide-react";
import {buildDraft} from "@/lib/matching";
import {Empty,first} from "../ui";
import {useScholarMatch} from "../provider";

type MailboxStatus={connected:boolean;email?:string;connectedAt?:string;hasRefreshToken?:boolean};
type SentLog={recipientId:string;recipientEmail:string;subject:string;sentAt:string};

export default function OutreachScreen(){
  const {store,setStore,navigate,p,copy,notify}=useScholarMatch();
  const [mailbox,setMailbox]=useState<MailboxStatus>({connected:false});
  const [sentLogs,setSentLogs]=useState<SentLog[]>([]);
  const [loadingStatus,setLoadingStatus]=useState(true);
  const [emailOverrides,setEmailOverrides]=useState<Record<string,string>>({});
  const [sendingId,setSendingId]=useState<string>("");
  const [sendError,setSendError]=useState("");

  async function loadStatus(){
    setLoadingStatus(true);
    try{
      const res=await fetch("/api/outreach/status",{cache:"no-store"});
      if(!res.ok)return;
      const data=await res.json() as {mailbox?:MailboxStatus;sentLogs?:SentLog[]};
      if(data.mailbox)setMailbox(data.mailbox);
      if(Array.isArray(data.sentLogs))setSentLogs(data.sentLogs);
    }catch{
      // ignore initial status fetch errors gracefully
    }finally{
      setLoadingStatus(false);
    }
  }

  useEffect(()=>{void loadStatus();},[]);

  async function disconnectGmail(){
    try{
      const res=await fetch("/api/outreach/status",{method:"DELETE"});
      if(!res.ok)throw new Error("Could not disconnect Gmail.");
      setMailbox({connected:false});
      notify("Gmail disconnected");
    }catch(error){
      notify(error instanceof Error?error.message:"Could not disconnect Gmail.");
    }
  }

  async function sendDraft(recId:string,recipientName:string,toEmail:string,subject:string,body:string,approved:boolean){
    setSendError("");
    if(!approved){
      setSendError("Check 'Reviewed & approved' before sending this draft.");
      return;
    }
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail.trim())){
      setSendError("Enter a valid recipient email address before sending.");
      return;
    }
    setSendingId(recId);
    try{
      const res=await fetch("/api/outreach/send",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({recipientId:recId,recipientName,to:toEmail.trim(),subject,body,approved}),
      });
      const data=await res.json() as {error?:string;sentAt?:string};
      if(!res.ok)throw new Error(data.error||"Failed to send via Gmail.");
      setSentLogs(prev=>[{recipientId:recId,recipientEmail:toEmail.trim(),subject,sentAt:data.sentAt||new Date().toISOString()},...prev]);
      const prof=store.recipients.find(r=>r.id===recId)?.professor;
      if(prof){
        setStore(s=>{
          const exists=s.tracked.some(t=>t.kind==="professor"&&t.id===prof.id);
          return {
            ...s,
            tracked:exists
              ?s.tracked.map(t=>t.kind==="professor"&&t.id===prof.id?{...t,stage:"Applied"}:t)
              :[...s.tracked,{kind:"professor",id:prof.id,title:prof.name,subtitle:prof.institution,stage:"Applied"}],
          };
        });
      }
      notify(`Email sent to ${toEmail.trim()} & moved to Applied`);
    }catch(error){
      setSendError(error instanceof Error?error.message:"Could not send via Gmail.");
    }finally{
      setSendingId("");
    }
  }

  const withEmailCount=store.recipients.filter(x=>Boolean((emailOverrides[x.id]??x.professor.email??"").trim())).length;

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow">PERSONALIZED OUTREACH</div>
        <h1>Write with purpose</h1>
        <p>Draft, approve, and send individualized outreach emails directly from your connected Gmail account.</p>
      </div>
      <div className="header-actions">
        {mailbox.connected?(
          <button className="btn btn-light" onClick={()=>void disconnectGmail()}>
            <CheckCircle2 size={16} color="#0b9a77"/> {mailbox.email} · Disconnect
          </button>
        ):(
          <a className="btn btn-primary" href="/api/auth/google?next=/outreach">
            <Mail size={16}/> Connect Gmail
          </a>
        )}
        <button className="btn btn-light" onClick={()=>navigate("recommendations")}><Plus size={17}/> Add researchers</button>
      </div>
    </div>

    <div className="notice">
      <ShieldCheck size={18}/>
      <span>
        {loadingStatus
          ?"Checking Gmail connection..."
          :mailbox.connected
          ?<><strong>Gmail connected ({mailbox.email}).</strong> Emails are sent from your own inbox only after you check <em>Reviewed &amp; approved</em>.</>
          :<><strong>Connect Gmail to send directly.</strong> Sign in with Google via Supabase OAuth (no OTP or email confirmation) to grant <code>gmail.send</code> access, or copy drafts to send manually.</>}
      </span>
    </div>

    {sendError&&<div className="error-banner" style={{marginBottom:16}}>{sendError}</div>}

    <div className="workflow">
      <div className="workflow-step done"><span>1</span>Select researchers</div>
      <div className="workflow-line"/>
      <div className={`workflow-step ${store.recipients.length?"done":""}`}><span>2</span>Review &amp; approve drafts</div>
      <div className="workflow-line"/>
      <div className={`workflow-step ${mailbox.connected?"done":"muted"}`}><span>3</span>{mailbox.connected?"Send via Gmail":"Connect Gmail"}</div>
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
            const targetEmail=(emailOverrides[rec.id]??rec.professor.email??"").trim();
            const validEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail);
            const lastSent=sentLogs.find(log=>log.recipientId===rec.id);
            const isSending=sendingId===rec.id;

            return (
              <article className="panel draft-panel" key={rec.id}>
                <div className="draft-head">
                  <div className="face face-1">{first(rec.professor.name)}</div>
                  <div style={{flex:1}}>
                    <div className="tagline">
                      DRAFT {String(i+1).padStart(2,"0")}
                      {lastSent&&<span style={{marginLeft:8,color:"#0b9a77"}}>· SENT {new Date(lastSent.sentAt).toLocaleDateString()}</span>}
                    </div>
                    <h3>{rec.professor.name}</h3>
                    <p>
                      {rec.professor.institution}
                      {rec.professor.emailSource?` · source: ${rec.professor.emailSource.replace("_"," ")}`:""}
                    </p>
                  </div>
                  <button className="delete-button" title="Remove draft" onClick={()=>setStore(s=>({...s,recipients:s.recipients.filter(x=>x.id!==rec.id)}))}><X size={18}/></button>
                </div>

                <label className="field" style={{marginBottom:12}}>
                  <span>Recipient email</span>
                  <input
                    className="form-control"
                    type="email"
                    placeholder="professor@university.edu"
                    value={emailOverrides[rec.id]??rec.professor.email??""}
                    onChange={e=>setEmailOverrides(prev=>({...prev,[rec.id]:e.target.value}))}
                  />
                </label>

                <div className="draft-mail">
                  <div className="mail-subject"><span>Subject</span><strong>{draft.subject}</strong></div>
                  <pre>{draft.body}</pre>
                </div>
                <div className="draft-actions">
                  <label className="small-check">
                    <input type="checkbox" checked={rec.approved} onChange={e=>setStore(s=>({...s,recipients:s.recipients.map(x=>x.id===rec.id?{...x,approved:e.target.checked}:x)}))}/>
                    Reviewed &amp; approved
                  </label>
                  <div className="inline-actions" style={{marginTop:0}}>
                    {validEmail&&(
                      <button className="btn btn-small btn-light" onClick={()=>copy(targetEmail)}>
                        <Mail size={15}/> Copy email
                      </button>
                    )}
                    <button className="btn btn-small btn-light" onClick={()=>copy(`${validEmail?`To: ${targetEmail}\n`:""}Subject: ${draft.subject}\n\n${draft.body}`)}>
                      <Copy size={15}/> Copy draft
                    </button>
                    <button
                      className="btn btn-small btn-primary"
                      disabled={!mailbox.connected||!rec.approved||!validEmail||isSending}
                      onClick={()=>void sendDraft(rec.id,rec.professor.name,targetEmail,draft.subject,draft.body,rec.approved)}
                    >
                      {isSending?<RefreshCw size={14} className="spin"/>:<Send size={14}/>}
                      {isSending?"Sending...":lastSent?"Send again":"Send via Gmail"}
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
              <div><strong>{withEmailCount}</strong><span>With email</span></div>
              <div><strong>{store.recipients.filter(x=>x.approved).length}</strong><span>Approved</span></div>
              <div><strong>{sentLogs.length}</strong><span>Sent via Gmail</span></div>
            </div>
            <div className="section-divider"/>
            {mailbox.connected?(
              <p className="fineprint">Connected as <strong>{mailbox.email}</strong>. Each approved draft sends individually from your Gmail account.</p>
            ):(
              <a className="btn btn-primary full" href="/api/auth/google?next=/outreach"><Mail size={16}/> Connect Gmail</a>
            )}
          </div>
          <div className="side-promo">
            <ShieldCheck size={23}/>
            <h3>Protect your reputation</h3>
            <p>Personalize every message, cite real papers, verify recipient addresses, and respect requests not to be contacted.</p>
          </div>
        </aside>
      </div>
    )}
  </>;
}
