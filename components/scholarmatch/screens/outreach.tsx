"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {
  ArrowRight,Ban,CheckCircle2,Clock3,Copy,Mail,MessageSquareText,
  Plus,RefreshCw,Send,ShieldCheck,Wand2,X,
} from "lucide-react";
import {buildDraft} from "@/lib/matching";
import SelectField from "../../select-field";
import {Empty,first,professorHref,professorSlug} from "../ui";
import {useScholarMatch} from "../provider";

type ReplyClass={label:string;summary:string;nextAction:string;returnDate:string|null};

async function safeReadJson<T=Record<string,unknown>>(res:Response):Promise<T>{
  const raw=await res.text();
  if(!raw.trim()){
    throw new Error(res.ok?"Server returned an empty response.":"Request failed with an empty response. Please try again.");
  }
  try{
    return JSON.parse(raw) as T;
  }catch{
    throw new Error("Could not read server response. Please try again.");
  }
}

export default function OutreachScreen(){
  const searchParams=useSearchParams();
  const requestedProf=searchParams.get("professor")||"";
  const autoDraftFlag=searchParams.get("autoDraft")==="1";
  const gmailJustConnected=searchParams.get("gmail")==="connected";

  const {
    store,setStore,navigate,p,copy,notify,professors,addRecipient,updateRecipient,updateProfessorEmail,
    mailbox,setMailbox,sentLogs,setSentLogs,dncEmails,setDncEmails,dailyCap,
    outreachLoaded,refreshOutreachStatus,refreshNotifications,syncMailReplies,syncingReplies,
  }=useScholarMatch();

  const [selectedId,setSelectedId]=useState<string>("");
  const [tone,setTone]=useState<"concise"|"formal"|"research-focused">("concise");
  const [generatingId,setGeneratingId]=useState("");
  const [sendingId,setSendingId]=useState("");
  const [sendError,setSendError]=useState("");
  const [emailInputs,setEmailInputs]=useState<Record<string,string>>({});

  const [replyText,setReplyText]=useState("");
  const [replySenderEmail,setReplySenderEmail]=useState("");
  const [saveReplyNotification,setSaveReplyNotification]=useState(true);
  const [classifying,setClassifying]=useState(false);
  const [replyResult,setReplyResult]=useState<{classification:ReplyClass;modelUsed:string;notified?:boolean}|null>(null);

  const autoDraftedRef=useRef<Set<string>>(new Set());

  useEffect(()=>{
    void refreshOutreachStatus();
  },[refreshOutreachStatus]);

  useEffect(()=>{
    if(gmailJustConnected){
      notify("Gmail connected! You can now send emails directly.");
    }
  },[gmailJustConnected,notify]);

  // Select professor redirected from Explore or Details
  useEffect(()=>{
    if(!requestedProf)return;
    const targetSlug=professorSlug(requestedProf);
    const existingRec=store.recipients.find(r=>r.id===requestedProf||professorSlug(r.id)===targetSlug||professorSlug(r.professor.id)===targetSlug);
    if(existingRec){
      setSelectedId(existingRec.id);
      return;
    }
    const foundProf=professors.find(pr=>pr.id===requestedProf||professorSlug(pr.id)===targetSlug);
    if(foundProf){
      const id=addRecipient(foundProf,true);
      setSelectedId(id);
    }
  },[requestedProf,professors,store.recipients,addRecipient]);

  // Default to first recipient when list changes
  useEffect(()=>{
    if(store.recipients.length===0){
      setSelectedId("");
      return;
    }
    if(!selectedId||!store.recipients.some(r=>r.id===selectedId)){
      setSelectedId(store.recipients[0].id);
    }
  },[store.recipients,selectedId]);

  const activeRec=useMemo(()=>store.recipients.find(r=>r.id===selectedId)||store.recipients[0]||null,[store.recipients,selectedId]);

  async function writeWithGemini(recId:string,followUp=false){
    const rec=store.recipients.find(x=>x.id===recId);
    if(!rec)return;
    setGeneratingId(recId);
    setSendError("");
    try{
      const res=await fetch("/api/ai/draft",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({professor:rec.professor,profile:p,tone,followUp}),
      });
      const data=await safeReadJson<{error?:string;subject?:string;body?:string;modelUsed?:string}>(res);
      if(!res.ok||!data.subject||!data.body)throw new Error(data.error||"Could not generate draft.");
      updateRecipient(recId,{
        draftSubject:data.subject,
        draftBody:data.body,
        modelUsed:data.modelUsed||"Gemini",
      });
      notify(`${followUp?"Follow-up":"Email draft"} ready`);
    }catch(err){
      setSendError(err instanceof Error?err.message:"AI drafting is temporarily busy. Edit the template below or try again.");
    }finally{
      setGeneratingId("");
    }
  }

  // Trigger Gemini once automatically when redirected with ?autoDraft=1 and no saved draft exists
  useEffect(()=>{
    if(!autoDraftFlag||!activeRec||!requestedProf)return;
    const slugMatch=professorSlug(activeRec.id)===professorSlug(requestedProf)||professorSlug(activeRec.professor.id)===professorSlug(requestedProf);
    if(!slugMatch)return;
    if(activeRec.draftBody||autoDraftedRef.current.has(activeRec.id))return;
    autoDraftedRef.current.add(activeRec.id);
    void writeWithGemini(activeRec.id,false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[autoDraftFlag,activeRec?.id,requestedProf]);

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
      setSendError("Check 'Reviewed & approved' before sending.");
      return;
    }
    const cleanEmail=toEmail.trim();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)){
      setSendError("Enter a valid recipient email address before sending.");
      return;
    }
    setSendingId(recId);
    try{
      const res=await fetch("/api/outreach/send",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({recipientId:recId,recipientName,to:cleanEmail,subject,body,approved}),
      });
      const data=await safeReadJson<{error?:string;sentAt?:string;threadId?:string}>(res);
      if(!res.ok)throw new Error(data.error||"Failed to send via Gmail.");
      const newLog={
        recipientId:recId,
        recipientEmail:cleanEmail,
        recipientName,
        subject,
        status:"sent" as const,
        sentAt:data.sentAt||new Date().toISOString(),
        threadId:data.threadId||null,
      };
      setSentLogs(prev=>[newLog,...prev]);
      updateProfessorEmail(recId,cleanEmail);
      const prof=store.recipients.find(r=>r.id===recId)?.professor;
      if(prof){
        setStore(s=>{
          const exists=s.tracked.some(t=>t.kind==="professor"&&(t.id===prof.id||professorSlug(t.id)===professorSlug(prof.id)));
          return {
            ...s,
            tracked:exists
              ?s.tracked.map(t=>t.kind==="professor"&&(t.id===prof.id||professorSlug(t.id)===professorSlug(prof.id))?{...t,stage:"Applied"}:t)
              :[...s.tracked,{kind:"professor",id:prof.id,title:prof.name,subtitle:prof.institution,stage:"Applied"}],
          };
        });
      }
      notify(`Sent to ${cleanEmail} and updated Tracker to Applied`);
    }catch(error){
      setSendError(error instanceof Error?error.message:"Could not send via Gmail.");
    }finally{
      setSendingId("");
    }
  }

  async function classifyReply(){
    if(replyText.trim().length<5){
      setSendError("Paste a reply email first.");
      return;
    }
    setClassifying(true);
    setSendError("");
    try{
      const res=await fetch("/api/outreach/classify-reply",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          replyText:replyText.trim(),
          senderEmail:replySenderEmail.trim(),
          recordReply:saveReplyNotification,
        }),
      });
      const data=await safeReadJson<{error?:string;classification?:ReplyClass;modelUsed?:string;notified?:boolean}>(res);
      if(!res.ok||!data.classification)throw new Error(data.error||"Could not classify reply.");
      setReplyResult({classification:data.classification,modelUsed:data.modelUsed||"Gemini",notified:data.notified});
      if(data.notified){
        notify("Reply logged and added to notifications");
        await Promise.all([refreshOutreachStatus(),refreshNotifications()]);
      }
    }catch(err){
      setSendError(err instanceof Error?err.message:"Could not classify reply.");
    }finally{
      setClassifying(false);
    }
  }

  async function blockEmail(email:string,reason:string){
    try{
      const res=await fetch("/api/outreach/dnc",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({email,reason}),
      });
      const data=await safeReadJson<{error?:string;email?:string}>(res);
      if(!res.ok||!data.email)throw new Error(data.error||"Could not block email.");
      const blockedEmail=data.email;
      setDncEmails(prev=>[...new Set([...prev,blockedEmail.toLowerCase()])]);
      notify(`Added ${blockedEmail} to Do-Not-Contact list`);
    }catch(err){
      notify(err instanceof Error?err.message:"Could not block email.");
    }
  }

  const sentTodayCount=sentLogs.filter(l=>Date.now()-new Date(l.sentAt).getTime()<86_400_000).length;
  const repliedCount=sentLogs.filter(l=>l.status==="replied").length;

  const instWarnings=useMemo(()=>{
    const counts=new Map<string,number>();
    for(const r of store.recipients){
      const key=r.professor.institution.trim().toLowerCase();
      if(key)counts.set(key,(counts.get(key)||0)+1);
    }
    return [...counts.entries()].filter(([,cnt])=>cnt>2).map(([inst,cnt])=>`${inst} (${cnt})`);
  },[store.recipients]);

  const getLogForRecipient=(recId:string)=>sentLogs.find(l=>l.recipientId===recId||professorSlug(l.recipientId)===professorSlug(recId));

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow">OUTREACH STUDIO</div>
        <h1>Personalized professor emails</h1>
        <p>Generate tailored research collaboration emails from your profile, the professor, and their university, then send via Gmail.</p>
      </div>
      <div className="header-actions">
        {mailbox.connected&&(
          <button className="btn btn-light btn-small" disabled={syncingReplies} onClick={()=>void syncMailReplies()}>
            <RefreshCw size={14} className={syncingReplies?"spin":""}/> {syncingReplies?"Checking...":"Sync replies"}
          </button>
        )}
        {mailbox.connected?(
          <button className="btn btn-light btn-small" onClick={()=>void disconnectGmail()}>
            <CheckCircle2 size={14} color="#0b9a77"/> {mailbox.email}
          </button>
        ):(
          <a className="btn btn-primary btn-small" href="/api/auth/google?next=/outreach">
            <Mail size={14}/> Connect Gmail
          </a>
        )}
        <button className="btn btn-light btn-small" onClick={()=>navigate("recommendations")}>
          <Plus size={14}/> Scholars
        </button>
      </div>
    </div>

    <div className="notice">
      <ShieldCheck size={17}/>
      <span>
        {!outreachLoaded
          ?"Checking Gmail connection..."
          :mailbox.connected
          ?<><strong>Gmail connected ({mailbox.email}).</strong> Daily cap: <strong>{sentTodayCount}/{dailyCap}</strong> | Total sent: <strong>{sentLogs.length}</strong> | Replies: <strong>{repliedCount}</strong></>
          :<><strong>Connect Gmail to send directly and track replies.</strong> You can still generate and copy tailored drafts without connecting Gmail.</>}
      </span>
    </div>

    {instWarnings.length>0&&(
      <div className="error-banner" style={{marginBottom:14}}>
        Department cap warning: more than 2 professors selected from {instWarnings.join(", ")}. Stagger emails to avoid overloading one department.
      </div>
    )}

    {sendError&&<div className="error-banner" style={{marginBottom:16}}>{sendError}</div>}

    <div className="outreach-grid">
      <div className="outreach-sidebar-col">
        <aside className="panel recipient-rail" aria-label="Recipients">
          <div className="rail-head">
            <strong>Queue ({store.recipients.length})</strong>
            <span className="fineprint" style={{margin:0}}>{repliedCount} replied</span>
          </div>
          {store.recipients.length===0?(
            <div className="rail-empty">
              <p>Queue is empty.</p>
              <button type="button" className="btn btn-light btn-small" onClick={()=>navigate("recommendations")}>
                <Plus size={13}/> Add from Scholars
              </button>
            </div>
          ):(
            <div className="rail-list">
              {store.recipients.map(rec=>{
                const log=getLogForRecipient(rec.id);
                const isActive=activeRec?.id===rec.id;
                return (
                  <button
                    key={rec.id}
                    type="button"
                    className={`rail-item ${isActive?"active":""}`}
                    onClick={()=>setSelectedId(rec.id)}
                  >
                    <div className="face face-1">{first(rec.professor.name)}</div>
                    <div className="rail-item-meta">
                      <strong>{rec.professor.name}</strong>
                      <small>{rec.professor.institution}</small>
                      <div className="rail-badges">
                        {log?.status==="replied"?(
                          <span className="status-pill replied">Replied{log.replyClassification?`: ${log.replyClassification}`:""}</span>
                        ):log?(
                          <span className="status-pill sent">Sent</span>
                        ):(
                          <span className="status-pill draft">{rec.draftBody?"Draft ready":"New"}</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <section className="panel outreach-sent-panel">
          <div className="section-head" style={{marginBottom:12}}>
            <div>
              <h2 style={{fontSize:14}}>Sent &amp; reply log</h2>
              <p style={{fontSize:11.5}}>Synced with Tracker &amp; Gmail.</p>
            </div>
            <span className="count-pill">{sentLogs.length}</span>
          </div>
          {sentLogs.length===0?(
            <p className="fineprint" style={{margin:0}}>No emails sent yet. Sent outreach and detected replies will appear here.</p>
          ):(
            <div className="sent-log-list outreach-sent-list">
              {sentLogs.slice(0,12).map((log,idx)=>(
                <div className="sent-log-row" key={`${log.id||log.recipientId}-${idx}`}>
                  <div style={{minWidth:0}}>
                    <strong>{log.recipientName||log.recipientEmail}</strong>
                    <p className="sent-log-subj">{log.subject}</p>
                    <small>{new Date(log.sentAt).toLocaleDateString()}</small>
                  </div>
                  <span className={`status-pill ${log.status==="replied"?"replied":"sent"}`}>
                    {log.status==="replied"?(log.replyClassification||"Replied"):"Sent"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="outreach-main-col">
        {!activeRec?(
          <div className="panel">
            <Empty
              icon={MessageSquareText}
              title="No professors selected for outreach"
              detail="Open Scholars, pick a matched researcher, and click Outreach to draft a tailored research collaboration email."
              action={<button className="btn btn-primary" onClick={()=>navigate("recommendations")}>Open Scholars <ArrowRight size={16}/></button>}
            />
          </div>
        ):(()=>{
          const baseDraft=buildDraft(p,activeRec.professor);
          const subject=activeRec.draftSubject??baseDraft.subject;
          const body=activeRec.draftBody??baseDraft.body;
          const targetEmail=(emailInputs[activeRec.id]??activeRec.professor.email??"").trim();
          const validEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail);
          const isBlocked=validEmail&&dncEmails.includes(targetEmail.toLowerCase());
          const lastSent=getLogForRecipient(activeRec.id);
          const isSending=sendingId===activeRec.id;
          const isGenerating=generatingId===activeRec.id;

          return (
            <section className="panel mail-composer">
              <div className="composer-head">
                <div className="draft-head" style={{marginBottom:0}}>
                  <div className="face big face-0">{first(activeRec.professor.name)}</div>
                  <div>
                    <div className="tagline">
                      {lastSent?.status==="replied"
                        ?`REPLIED ${lastSent.repliedAt?new Date(lastSent.repliedAt).toLocaleDateString():""}`
                        :lastSent
                        ?`SENT ${new Date(lastSent.sentAt).toLocaleDateString()}`
                        :activeRec.modelUsed
                        ?"GEMINI DRAFT READY"
                        :"READY TO DRAFT"}
                      {isBlocked&&<span style={{marginLeft:8,color:"#dc2626"}}>DO-NOT-CONTACT</span>}
                    </div>
                    <h3><Link href={professorHref(activeRec.professor.id)}>{activeRec.professor.name}</Link></h3>
                    <p>{activeRec.professor.institution}{activeRec.professor.country?` | ${activeRec.professor.country}`:""}</p>
                  </div>
                </div>
                <div className="composer-top-actions">
                  <SelectField
                    className="sf-tone"
                    ariaLabel="Email tone"
                    value={tone}
                    options={[
                      {value:"concise",label:"Concise"},
                      {value:"formal",label:"Formal"},
                      {value:"research-focused",label:"Research-focused"},
                    ]}
                    onChange={setTone}
                  />
                  <button
                    type="button"
                    className="delete-button"
                    title="Remove from queue"
                    onClick={()=>setStore(s=>({...s,recipients:s.recipients.filter(x=>x.id!==activeRec.id)}))}
                  >
                    <X size={16}/>
                  </button>
                </div>
              </div>

              {lastSent?.status==="replied"&&(
                <div className="reply-banner">
                  <strong>Professor replied{lastSent.replyClassification?` (${lastSent.replyClassification})`:""}</strong>
                  <p>{lastSent.replySummary||lastSent.replySnippet||"Reply detected in your Gmail thread."}</p>
                </div>
              )}

              <div className="composer-fields">
                <label className="field">
                  <span>To</span>
                  <input
                    className="form-control"
                    type="email"
                    placeholder="professor@university.edu"
                    value={emailInputs[activeRec.id]??activeRec.professor.email??""}
                    onChange={e=>setEmailInputs(prev=>({...prev,[activeRec.id]:e.target.value}))}
                  />
                </label>

                <label className="field">
                  <span>Subject</span>
                  <input
                    className="form-control"
                    value={subject}
                    onChange={e=>updateRecipient(activeRec.id,{draftSubject:e.target.value,draftBody:body})}
                  />
                </label>

                <label className="field">
                  <span>Message</span>
                  <textarea
                    className="form-control"
                    rows={12}
                    value={body}
                    onChange={e=>updateRecipient(activeRec.id,{draftSubject:subject,draftBody:e.target.value})}
                  />
                </label>
              </div>

              <div className="draft-actions">
                <label className="small-check">
                  <input
                    type="checkbox"
                    checked={activeRec.approved}
                    onChange={e=>updateRecipient(activeRec.id,{approved:e.target.checked})}
                  />
                  Reviewed &amp; approved
                </label>

                <div className="inline-actions" style={{marginTop:0}}>
                  <button className="btn btn-small btn-light" disabled={isGenerating} onClick={()=>void writeWithGemini(activeRec.id,false)}>
                    {isGenerating?<RefreshCw size={14} className="spin"/>:<Wand2 size={14}/>}
                    {isGenerating?"Writing...":"Write with Gemini"}
                  </button>
                  {lastSent&&(
                    <button className="btn btn-small btn-light" disabled={isGenerating} onClick={()=>void writeWithGemini(activeRec.id,true)}>
                      <Clock3 size={14}/> Follow-up
                    </button>
                  )}
                  <button
                    className="btn btn-small btn-light"
                    onClick={()=>void copy(`${validEmail?`To: ${targetEmail}\n`:""}Subject: ${subject}\n\n${body}`)}
                  >
                    <Copy size={14}/> Copy
                  </button>
                  {!mailbox.connected?(
                    <a className="btn btn-small btn-primary" href="/api/auth/google?next=/outreach">
                      <Mail size={14}/> Connect Gmail to send
                    </a>
                  ):(
                    <button
                      className="btn btn-small btn-primary"
                      disabled={!activeRec.approved||!validEmail||isBlocked||isSending}
                      title={!validEmail?"Enter a valid recipient email":!activeRec.approved?"Check 'Reviewed & approved' first":isBlocked?"Blocked by Do-Not-Contact list":undefined}
                      onClick={()=>void sendDraft(activeRec.id,activeRec.professor.name,targetEmail,subject,body,activeRec.approved)}
                    >
                      {isSending?<RefreshCw size={14} className="spin"/>:<Send size={14}/>}
                      {isSending?"Sending...":isBlocked?"Blocked":lastSent?"Send again":"Send email"}
                    </button>
                  )}
                </div>
              </div>
              {mailbox.connected&&(!validEmail||!activeRec.approved||isBlocked)&&(
                <p className="fineprint" style={{margin:"-6px 0 0",color:"#b45309"}}>
                  {isBlocked
                    ?"This recipient is on your Do-Not-Contact list."
                    :!validEmail
                    ?"Enter a valid recipient email address to enable sending."
                    :"Check 'Reviewed & approved' above to enable sending."}
                </p>
              )}
              {!mailbox.connected&&(
                <p className="fineprint" style={{margin:"-6px 0 0",color:"#64748b"}}>
                  Email sending requires connecting your Gmail account once. You can also click Copy to send from any mail app.
                </p>
              )}
            </section>
          );
        })()}

        <section className="panel">
          <div className="section-head" style={{marginBottom:12}}>
            <div>
              <h2>Log or classify a reply</h2>
              <p>Paste a professor&apos;s reply to classify intent with Gemini and notify your tracker.</p>
            </div>
          </div>
          <div className="fields-stack">
            <input
              className="form-control"
              type="email"
              placeholder="Professor email address"
              value={replySenderEmail}
              onChange={e=>setReplySenderEmail(e.target.value)}
            />
            <textarea
              className="form-control"
              rows={3}
              placeholder="Paste reply text here..."
              value={replyText}
              onChange={e=>setReplyText(e.target.value)}
            />
            <div className="reply-classify-bar">
              <label className="small-check">
                <input type="checkbox" checked={saveReplyNotification} onChange={e=>setSaveReplyNotification(e.target.checked)}/>
                Save reply status to tracker and notify me
              </label>
              <button className="btn btn-small btn-primary" disabled={classifying} onClick={()=>void classifyReply()}>
                {classifying?<RefreshCw size={14} className="spin"/>:<Mail size={14}/>}
                {classifying?"Classifying...":"Classify reply"}
              </button>
            </div>
          </div>
          {replyResult&&(
            <div className="reply-result-box">
              <div className="tagline">{replyResult.classification.label.toUpperCase()}</div>
              <p>{replyResult.classification.summary}</p>
              <p className="fineprint"><strong>Next:</strong> {replyResult.classification.nextAction}</p>
              {replyResult.classification.returnDate&&<p className="fineprint"><strong>Return date:</strong> {replyResult.classification.returnDate}</p>}
              {replyResult.classification.label==="Not Accepting"&&replySenderEmail.trim()&&(
                <button className="btn btn-small btn-light" style={{marginTop:8}} onClick={()=>void blockEmail(replySenderEmail.trim(),"Replied not accepting")}>
                  <Ban size={13}/> Add to Do-Not-Contact
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  </>;
}
