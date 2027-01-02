"use client";
import {useEffect,useState,type FormEvent} from "react";
import {useRouter} from "next/navigation";
import {Ban,CheckCircle2,Download,Mail,Plus,RefreshCw,Save,Settings2,ShieldCheck,Trash2,X} from "lucide-react";
import {useScholarMatch} from "../provider";
import PasswordField from "../../password-field";
import SelectField from "../../select-field";
import {first} from "../ui";

type DncItem={id:string;email:string;reason:string;createdAt:string};
type MailboxStatus={connected:boolean;email?:string;connectedAt?:string};

export default function SettingsScreen(){
  const {account,store,exportData,reset,notify}=useScholarMatch();
  const router=useRouter();

  const [mailbox,setMailbox]=useState<MailboxStatus>({connected:false});
  const [consentAccepted,setConsentAccepted]=useState(false);
  const [retentionDays,setRetentionDays]=useState(365);
  const [dailySendCap,setDailySendCap]=useState(10);
  const [maxDailySends,setMaxDailySends]=useState(20);
  const [savingPrefs,setSavingPrefs]=useState(false);

  const [dncItems,setDncItems]=useState<DncItem[]>([]);
  const [dncEmail,setDncEmail]=useState("");
  const [dncReason,setDncReason]=useState("");
  const [addingDnc,setAddingDnc]=useState(false);

  const [deleteConfirmText,setDeleteConfirmText]=useState("");
  const [deletePassword,setDeletePassword]=useState("");
  const [deleteEmailConfirm,setDeleteEmailConfirm]=useState("");
  const [deleting,setDeleting]=useState(false);
  const [deleteError,setDeleteError]=useState("");

  useEffect(()=>{
    void fetch("/api/outreach/status",{cache:"no-store"})
      .then(r=>r.ok?r.json():null)
      .then(d=>{if(d?.mailbox)setMailbox(d.mailbox);})
      .catch(()=>{});
    void fetch("/api/auth/preferences",{cache:"no-store"})
      .then(r=>r.ok?r.json():null)
      .then(d=>{
        if(d){
          setConsentAccepted(Boolean(d.consentAccepted));
          setRetentionDays(Number(d.retentionDays||365));
          setDailySendCap(Number(d.dailySendCap||10));
          setMaxDailySends(Number(d.maxDailySends||20));
        }
      })
      .catch(()=>{});
    void fetch("/api/outreach/dnc",{cache:"no-store"})
      .then(r=>r.ok?r.json():null)
      .then(d=>{if(Array.isArray(d?.items))setDncItems(d.items);})
      .catch(()=>{});
  },[]);

  async function savePreferences(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    setSavingPrefs(true);
    try{
      const res=await fetch("/api/auth/preferences",{
        method:"PUT",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({consentAccepted,retentionDays,dailySendCap}),
      });
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||"Could not save preferences.");
      notify("Privacy & outreach preferences saved");
    }catch(err){
      notify(err instanceof Error?err.message:"Could not save preferences.");
    }finally{
      setSavingPrefs(false);
    }
  }

  async function disconnectGmail(){
    try{
      const res=await fetch("/api/outreach/status",{method:"DELETE"});
      if(!res.ok)throw new Error("Could not disconnect Gmail.");
      setMailbox({connected:false});
      notify("Gmail disconnected");
    }catch(err){
      notify(err instanceof Error?err.message:"Could not disconnect Gmail.");
    }
  }

  async function addDnc(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(!dncEmail.trim())return;
    setAddingDnc(true);
    try{
      const res=await fetch("/api/outreach/dnc",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({email:dncEmail.trim(),reason:dncReason.trim()||"Added in Settings"}),
      });
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||"Could not add email.");
      setDncItems(prev=>[{id:Date.now().toString(),email:data.email,reason:data.reason,createdAt:new Date().toISOString()},...prev.filter(i=>i.email.toLowerCase()!==data.email.toLowerCase())]);
      setDncEmail("");
      setDncReason("");
      notify("Added to Do-Not-Contact list");
    }catch(err){
      notify(err instanceof Error?err.message:"Could not add email.");
    }finally{
      setAddingDnc(false);
    }
  }

  async function removeDnc(email:string){
    try{
      const res=await fetch("/api/outreach/dnc",{
        method:"DELETE",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({email}),
      });
      if(!res.ok)throw new Error("Could not remove email.");
      setDncItems(prev=>prev.filter(i=>i.email!==email));
      notify("Removed from Do-Not-Contact list");
    }catch(err){
      notify(err instanceof Error?err.message:"Could not remove email.");
    }
  }

  async function deleteAccount(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    setDeleteError("");
    setDeleting(true);
    try{
      const res=await fetch("/api/auth/account",{
        method:"DELETE",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          confirmText:deleteConfirmText.trim(),
          currentPassword:deletePassword,
          confirmEmail:deleteEmailConfirm.trim(),
        }),
      });
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||"Could not delete account.");
      router.replace("/sign-in");
      router.refresh();
    }catch(err){
      setDeleteError(err instanceof Error?err.message:"Could not delete account.");
      setDeleting(false);
    }
  }

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow">WORKSPACE SETTINGS</div>
        <h1>Settings</h1>
        <p>Manage your ScholarMatch account, Gmail connection, privacy &amp; retention, and Do-Not-Contact list.</p>
      </div>
    </div>

    <div className="settings-grid">
      <section className="panel">
        <Settings2 size={24}/>
        <h2>Account &amp; Gmail mailbox</h2>
        <div className="settings-account">
          <span className="settings-account-avatar" role="img" aria-label={`Profile avatar for ${account.name}`}>{first(account.name)}</span>
          <div><strong>{account.name}</strong><span>{account.email}</span></div>
        </div>
        <p className="detail-meta">{store.tracked.length} tracked applications · {store.recipients.length} outreach drafts</p>
        <div className="notice" style={{margin:"12px 0"}}>
          {mailbox.connected?<CheckCircle2 size={17} color="#0b9a77"/>:<Mail size={17}/>}
          <span>{mailbox.connected?<>Gmail connected: <strong>{mailbox.email}</strong></>:<>No Gmail account connected yet.</>}</span>
        </div>
        <div className="inline-actions" style={{marginTop:8}}>
          {mailbox.connected?(
            <button type="button" className="btn btn-light" onClick={()=>void disconnectGmail()}>Disconnect Gmail</button>
          ):(
            <a className="btn btn-primary" href="/api/auth/google?next=/settings"><Mail size={16}/> Connect Gmail</a>
          )}
          <button type="button" className="btn btn-light" onClick={exportData}><Download size={16}/> Export JSON</button>
        </div>
      </section>

      <section className="panel">
        <ShieldCheck size={24}/>
        <h2>Consent, retention &amp; send limits</h2>
        <form onSubmit={savePreferences} className="fields-stack" style={{marginTop:10}}>
          <label className="toggle-row">
            <input type="checkbox" checked={consentAccepted} onChange={e=>setConsentAccepted(e.target.checked)}/>
            <span>I consent to storing my profile, tracker, and outreach drafts in PostgreSQL (Supabase).</span>
          </label>
          <div className="form-grid">
            <SelectField
              label="Data retention window"
              value={retentionDays}
              options={[
                {value:30,label:"30 days"},
                {value:90,label:"90 days"},
                {value:180,label:"180 days"},
                {value:365,label:"1 year"},
                {value:730,label:"2 years"},
              ]}
              onChange={setRetentionDays}
            />
            <label className="field">
              <span>Daily outreach send cap (your plan allows {maxDailySends})</span>
              <input className="form-control" type="number" min={1} max={maxDailySends} value={dailySendCap} onChange={e=>setDailySendCap(Number(e.target.value))}/>
            </label>
          </div>
          <div className="inline-actions" style={{marginTop:4}}>
            <button className="btn btn-primary" type="submit" disabled={savingPrefs}>
              <Save size={15}/> {savingPrefs?"Saving...":"Save preferences"}
            </button>
            <button className="btn btn-light" type="button" onClick={reset}><RefreshCw size={15}/> Reset workspace</button>
          </div>
        </form>
      </section>
    </div>

    <section className="panel" style={{marginTop:18}}>
      <div className="section-head">
        <div>
          <h2>Do-Not-Contact list</h2>
          <p>Emails here are automatically blocked from Gmail outreach sending.</p>
        </div>
        <Ban size={20} color="#c25b28"/>
      </div>
      <form onSubmit={addDnc} className="search-entry" style={{marginBottom:12}}>
        <input type="email" required placeholder="professor@university.edu" value={dncEmail} onChange={e=>setDncEmail(e.target.value)}/>
        <input placeholder="Reason (optional, e.g. Not accepting students)" value={dncReason} onChange={e=>setDncReason(e.target.value)}/>
        <button className="btn btn-light" type="submit" disabled={addingDnc}><Plus size={15}/> Block email</button>
      </form>
      {dncItems.length===0?(
        <p className="fineprint">No blocked addresses yet.</p>
      ):(
        <div className="topic-tags">
          {dncItems.map(item=>(
            <span className="soft-chip" key={item.email} style={{display:"inline-flex",alignItems:"center",gap:6}}>
              <strong>{item.email}</strong>{item.reason?` · ${item.reason}`:""}
              <button type="button" aria-label={`Unblock ${item.email}`} onClick={()=>void removeDnc(item.email)} style={{border:0,background:"none",cursor:"pointer",padding:0,display:"inline-flex"}}>
                <X size={13}/>
              </button>
            </span>
          ))}
        </div>
      )}
    </section>

    <section className="panel" style={{marginTop:18,borderColor:"#fecaca"}}>
      <div className="section-head">
        <div>
          <h2>Delete account</h2>
          <p>Permanently remove your account, sessions, workspace, saved CV, Gmail tokens, and outreach logs.</p>
        </div>
        <Trash2 size={20} color="#dc2626"/>
      </div>
      <form onSubmit={deleteAccount}>
        <div className="form-grid">
          <label className="field">
            <span>Type DELETE to confirm *</span>
            <input className="form-control" required placeholder="DELETE" value={deleteConfirmText} onChange={e=>setDeleteConfirmText(e.target.value)}/>
          </label>
          <PasswordField label="Current password (email/password accounts)" autoComplete="current-password" placeholder="Leave blank for Google-only accounts" value={deletePassword} onChange={e=>setDeletePassword(e.target.value)}/>
          <label className="field">
            <span>Or confirm exact account email (Google-only accounts)</span>
            <input className="form-control" type="email" placeholder={account.email} value={deleteEmailConfirm} onChange={e=>setDeleteEmailConfirm(e.target.value)}/>
          </label>
        </div>
        {deleteError&&<p className="auth-error" role="alert" style={{marginTop:8}}>{deleteError}</p>}
        <div className="inline-actions">
          <button className="btn btn-danger" type="submit" disabled={deleting||deleteConfirmText.trim()!=="DELETE"}>
            <Trash2 size={15}/> {deleting?"Deleting...":"Permanently delete my account"}
          </button>
        </div>
      </form>
    </section>
  </>;
}
