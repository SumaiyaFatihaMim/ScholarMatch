"use client";
import {useEffect,useMemo,useState} from "react";
import {ArrowRight,Ban,CheckCircle2,Clock3,Copy,Mail,MessageSquareText,Plus,RefreshCw,Send,ShieldCheck,Sparkles,X} from "lucide-react";
import {buildDraft} from "@/lib/matching";
import {Empty,first} from "../ui";
import {useScholarMatch} from "../provider";

type MailboxStatus={connected:boolean;email?:string;connectedAt?:string;hasRefreshToken?:boolean};
type SentLog={recipientId:string;recipientEmail:string;subject:string;sentAt:string};
type DraftOverride={subject:string;body:string;modelUsed?:string};
type ReplyClass={label:string;summary:string;nextAction:string;returnDate:string|null};

export default function OutreachScreen(){
  const {store,setStore,navigate,p,copy,notify}=useScholarMatch();
  const [mailbox,setMailbox]=useState<MailboxStatus>({connected:false});
  const [sentLogs,setSentLogs]=useState<SentLog[]>([]);
  const [dncEmails,setDncEmails]=useState<string[]>([]);
  const [dailyCap,setDailyCap]=useState(10);
  const [loadingStatus,setLoadingStatus]=useState(true);
  const [emailOverrides,setEmailOverrides]=useState<Record<string,string>>({});
  const [draftOverrides,setDraftOverrides]=useState<Record<string,DraftOverride>>({});
  const [tone,setTone]=useState<"concise"|"formal"|"research-focused">("concise");
  const [generatingId,setGeneratingId]=useState("");
  const [sendingId,setSendingId]=useState("");
  const [sendError,setSendError]=useState("");

  const [replyText,setReplyText]=useState("");
  const [replySenderEmail,setReplySenderEmail]=useState("");
  const [classifying,setClassifying]=useState(false);
  const [replyResult,setReplyResult]=useState<{classification:ReplyClass;modelUsed:string}|null>(null);

  async function loadStatus(){
    setLoadingStatus(true);
    try{
      const [statusRes,dncRes,prefRes]=await Promise.all([
        fetch("/api/outreach/status",{cache:"no-store"}),
        fetch("/api/outreach/dnc",{cache:"no-store"}),
        fetch("/api/auth/preferences",{cache:"no-store"}),
      ]);
      if(statusRes.ok){
        const data=await statusRes.json() as {mailbox?:MailboxStatus;sentLogs?:SentLog[]};
        if(data.mailbox)setMailbox(data.mailbox);
        if(Array.isArray(data.sentLogs))setSentLogs(data.sentLogs);
      }
      if(dncRes.ok){
        const dncData=await dncRes.json() as {items?:Array<{email:string}>};
        if(Array.isArray(dncData.items))setDncEmails(dncData.items.map(i=>i.email.toLowerCase()));
      }
      if(prefRes.ok){
        const prefData=await prefRes.json() as {dailySendCap?:number};
        if(typeof prefData.dailySendCap==="number")setDailyCap(prefData.dailySendCap);
      }
    }catch{
      // ignore initial status fetch errors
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
      const data=await res.json() as {error?:string;subject?:string;body?:string;modelUsed?:string};
      if(!res.ok||!data.subject||!data.body)throw new Error(data.error||"Could not generate draft.");
      setDraftOverrides(prev=>({...prev,[recId]:{subject:data.subject!,body:data.body!,modelUsed:data.modelUsed}}));
      notify(`${followUp?"Follow-up":"Draft"} written with ${data.modelUsed||"Gemini"}`);
    }catch(err){
      setSendError(err instanceof Error?err.message:"Could not generate draft with Gemini.");
    }finally{
      setGeneratingId("");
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
        body:JSON.stringify({replyText:replyText.trim()}),
      });
      const data=await res.json() as {error?:string;classification?:ReplyClass;modelUsed?:string};
      if(!res.ok||!data.classification)throw new Error(data.error||"Could not classify reply.");
      setReplyResult({classification:data.classification,modelUsed:data.modelUsed||"Gemini"});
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
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||"Could not block email.");
      setDncEmails(prev=>[...new Set([...prev,data.email.toLowerCase()])]);
      notify(`Added ${data.email} to Do-Not-Contact list`);
    }catch(err){
      notify(err instanceof Error?err.message:"Could not block email.");
    }
  }

  const withEmailCount=store.recipients.filter(x=>Boolean((emailOverrides[x.id]??x.professor.email??"").trim())).length;
  const approvedRecipients=store.recipients.filter(x=>x.approved);
  const sentTodayCount=sentLogs.filter(l=>Date.now()-new Date(l.sentAt).getTime()<86_400_000).length;

  // Same-department/institution warning (>2 per campaign)
  const instWarnings=useMemo(()=>{
    const counts=new Map<string,number>();
    for(const r of store.recipients){
      const key=r.professor.institution.trim().toLowerCase();
      if(key)counts.set(key,(counts.get(key)||0)+1);
    }
    return [...counts.entries()].filter(([,cnt])=>cnt>2).map(([inst,cnt])=>`${inst} (${cnt} professors)`);
  },[store.recipients]);

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow">PERSONALIZED OUTREACH</div>
        <h1>Write with purpose</h1>
        <p>Draft with Gemini (<code>gemini-4-hydrogen</code> → <code>gemini-4-helium</code> → <code>gemini-3.8-flash</code>), approve, and send via Gmail.</p>
      </div>
      <div className="header-actions">
        <select className="form-control" style={{maxWidth:175}} aria-label="Email tone" value={tone} onChange={e=>setTone(e.target.value as typeof tone)}>
          <option value="concise">Tone: Concise</option>
          <option value="formal">Tone: Formal</option>
          <option value="research-focused">Tone: Research-focused</option>
        </select>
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
          ?<><strong>Gmail connected ({mailbox.email}).</strong> Daily cap: <strong>{sentTodayCount}/{dailyCap}</strong> sent in the last 24h.</>
          :<><strong>Connect Gmail to send directly.</strong> Sign in with Google to grant <code>gmail.send</code> access, or copy Gemini-written drafts manually.</>}
      </span>
    </div>

    {instWarnings.length>0&&(
      <div className="error-banner" style={{marginBottom:12}}>
        Department cap warning: more than 2 professors selected from {instWarnings.join(", ")}. Stagger outreach to avoid spamming one department.
      </div>
    )}

    {sendError&&<div className="error-banner" style={{marginBottom:16}}>{sendError}</div>}

    <div className="workflow">
      <div className="workflow-step done"><span>1</span>Select researchers</div>
      <div className="workflow-line"/>
      <div className={`workflow-step ${store.recipients.length?"done":""}`}><span>2</span>Write with Gemini &amp; approve</div>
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
            const baseDraft=buildDraft(p,rec.professor);
            const activeDraft=draftOverrides[rec.id]||{subject:baseDraft.subject,body:baseDraft.body};
            const targetEmail=(emailOverrides[rec.id]??rec.professor.email??"").trim();
            const validEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail);
            const isBlocked=validEmail&&dncEmails.includes(targetEmail.toLowerCase());
            const lastSent=sentLogs.find(log=>log.recipientId===rec.id);
            const isSending=sendingId===rec.id;
            const isGenerating=generatingId===rec.id;

            return (
              <article className="panel draft-panel" key={rec.id}>
                <div className="draft-head">
                  <div className="face face-1">{first(rec.professor.name)}</div>
                  <div style={{flex:1}}>
                    <div className="tagline">
                      DRAFT {String(i+1).padStart(2,"0")}
                      {activeDraft.modelUsed&&<span style={{marginLeft:8,color:"#5168dd"}}>· {activeDraft.modelUsed}</span>}
                      {lastSent&&<span style={{marginLeft:8,color:"#0b9a77"}}>· SENT {new Date(lastSent.sentAt).toLocaleDateString()}</span>}
                      {isBlocked&&<span style={{marginLeft:8,color:"#dc2626"}}>· DO-NOT-CONTACT</span>}
                    </div>
                    <h3>{rec.professor.name}</h3>
                    <p>
                      {rec.professor.institution}
                      {rec.professor.emailSource?` · source: ${rec.professor.emailSource.replace("_"," ")}`:""}
                    </p>
                  </div>
                  <button className="delete-button" title="Remove draft" onClick={()=>setStore(s=>({...s,recipients:s.recipients.filter(x=>x.id!==rec.id)}))}><X size={18}/></button>
                </div>

                <label className="field" style={{marginBottom:10}}>
                  <span>Recipient email</span>
                  <input
                    className="form-control"
                    type="email"
                    placeholder="professor@university.edu"
                    value={emailOverrides[rec.id]??rec.professor.email??""}
                    onChange={e=>setEmailOverrides(prev=>({...prev,[rec.id]:e.target.value}))}
                  />
                </label>

                <label className="field" style={{marginBottom:10}}>
                  <span>Subject</span>
                  <input
                    className="form-control"
                    value={activeDraft.subject}
                    onChange={e=>setDraftOverrides(prev=>({...prev,[rec.id]:{...activeDraft,subject:e.target.value}}))}
                  />
                </label>

                <label className="field" style={{marginBottom:10}}>
                  <span>Email body</span>
                  <textarea
                    className="form-control"
                    rows={8}
                    value={activeDraft.body}
                    onChange={e=>setDraftOverrides(prev=>({...prev,[rec.id]:{...activeDraft,body:e.target.value}}))}
                  />
                </label>

                <div className="draft-actions">
                  <label className="small-check">
                    <input type="checkbox" checked={rec.approved} onChange={e=>setStore(s=>({...s,recipients:s.recipients.map(x=>x.id===rec.id?{...x,approved:e.target.checked}:x)}))}/>
                    Reviewed &amp; approved
                  </label>
                  <div className="inline-actions" style={{marginTop:0}}>
                    <button className="btn btn-small btn-light" disabled={isGenerating} onClick={()=>void writeWithGemini(rec.id,false)}>
                      {isGenerating?<RefreshCw size={14} className="spin"/>:<Sparkles size={14}/>}
                      {isGenerating?"Writing...":"Write with Gemini"}
                    </button>
                    {lastSent&&(
                      <button className="btn btn-small btn-light" disabled={isGenerating} onClick={()=>void writeWithGemini(rec.id,true)}>
                        <Clock3 size={14}/> Follow-up draft
                      </button>
                    )}
                    <button className="btn btn-small btn-light" onClick={()=>copy(`${validEmail?`To: ${targetEmail}\n`:""}Subject: ${activeDraft.subject}\n\n${activeDraft.body}`)}>
                      <Copy size={15}/> Copy
                    </button>
                    <button
                      className="btn btn-small btn-primary"
                      disabled={!mailbox.connected||!rec.approved||!validEmail||isBlocked||isSending}
                      onClick={()=>void sendDraft(rec.id,rec.professor.name,targetEmail,activeDraft.subject,activeDraft.body,rec.approved)}
                    >
                      {isSending?<RefreshCw size={14} className="spin"/>:<Send size={14}/>}
                      {isSending?"Sending...":isBlocked?"Blocked":lastSent?"Send again":"Send via Gmail"}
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
              <div><strong>{store.recipients.length}</strong><span>Recipients</span></div>
              <div><strong>{withEmailCount}</strong><span>With email</span></div>
              <div><strong>{approvedRecipients.length}</strong><span>Approved</span></div>
              <div><strong>{sentTodayCount}/{dailyCap}</strong><span>Sent (24h)</span></div>
            </div>
            <div className="section-divider"/>
            {approvedRecipients.length>0&&(
              <div style={{marginBottom:12}}>
                <strong style={{fontSize:12}}>Suggested staggered schedule</strong>
                <ul className="detail-list" style={{marginTop:6}}>
                  {approvedRecipients.slice(0,dailyCap).map((r,idx)=>(
                    <li key={r.id}>Slot {idx+1} (+{idx*35}m): {r.professor.name}</li>
                  ))}
                </ul>
              </div>
            )}
            {mailbox.connected?(
              <p className="fineprint">Connected as <strong>{mailbox.email}</strong>. Sending automatically moves the professor to <strong>Applied</strong> in your tracker.</p>
            ):(
              <a className="btn btn-primary full" href="/api/auth/google?next=/outreach"><Mail size={16}/> Connect Gmail</a>
            )}
          </div>

          <div className="panel">
            <div className="section-head"><h2>Reply classifier</h2><Sparkles size={18} color="#5168dd"/></div>
            <p className="fineprint" style={{marginBottom:8}}>Paste a professor&apos;s reply to classify it with Gemini and flag follow-ups or Do-Not-Contact.</p>
            <input className="form-control" style={{marginBottom:8}} type="email" placeholder="Sender email (optional)" value={replySenderEmail} onChange={e=>setReplySenderEmail(e.target.value)}/>
            <textarea className="form-control" rows={4} placeholder="Paste professor's reply here..." value={replyText} onChange={e=>setReplyText(e.target.value)}/>
            <div className="inline-actions">
              <button className="btn btn-small btn-primary" disabled={classifying} onClick={()=>void classifyReply()}>
                {classifying?<RefreshCw size={14} className="spin"/>:<Sparkles size={14}/>}
                {classifying?"Classifying...":"Classify reply"}
              </button>
            </div>
            {replyResult&&(
              <div className="panel" style={{marginTop:10,background:"#f8fafd",border:"1px solid #e4e9f2"}}>
                <div className="tagline">{replyResult.classification.label.toUpperCase()} · {replyResult.modelUsed}</div>
                <p style={{fontSize:12,marginTop:4}}>{replyResult.classification.summary}</p>
                <p className="fineprint" style={{marginTop:4}}><strong>Next:</strong> {replyResult.classification.nextAction}</p>
                {replyResult.classification.returnDate&&<p className="fineprint"><strong>Return date:</strong> {replyResult.classification.returnDate}</p>}
                {replyResult.classification.label==="Not Accepting"&&replySenderEmail.trim()&&(
                  <button className="btn btn-small btn-light" style={{marginTop:8}} onClick={()=>void blockEmail(replySenderEmail.trim(),"Replied not accepting")}>
                    <Ban size={13}/> Add to Do-Not-Contact
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="side-promo">
            <ShieldCheck size={23}/>
            <h3>Protect your reputation</h3>
            <p>Personalize every message, cite real papers, verify recipient addresses, and respect Do-Not-Contact requests.</p>
          </div>
        </aside>
      </div>
    )}
  </>;
}
