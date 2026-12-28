"use client";
import {useMemo,useState,type FormEvent} from "react";
import Link from "next/link";
import {ArrowRight,ClipboardCheck,Plus,Search,X} from "lucide-react";
import type {Stage} from "@/lib/data";
import {Empty,professorHref,stages} from "../ui";
import {useScholarMatch} from "../provider";

export default function ApplicationsScreen(){
  const {store,setStore,navigate,notify}=useScholarMatch();
  const [query,setQuery]=useState("");
  const [kindFilter,setKindFilter]=useState<"all"|"opportunity"|"professor">("all");
  const [draggedKey,setDraggedKey]=useState<string>("");
  const [dragOverStage,setDragOverStage]=useState<Stage|null>(null);
  const [adding,setAdding]=useState(false);
  const [newKind,setNewKind]=useState<"opportunity"|"professor">("opportunity");
  const [newTitle,setNewTitle]=useState("");
  const [newSubtitle,setNewSubtitle]=useState("");
  const [newStage,setNewStage]=useState<Stage>("Interested");

  const filtered=useMemo(()=>{
    const term=query.trim().toLowerCase();
    return store.tracked.filter(item=>{
      if(kindFilter!=="all"&&item.kind!==kindFilter)return false;
      if(!term)return true;
      return `${item.title} ${item.subtitle} ${item.stage}`.toLowerCase().includes(term);
    });
  },[store.tracked,query,kindFilter]);

  function moveItem(kind:"opportunity"|"professor",id:string,nextStage:Stage){
    setStore(s=>({
      ...s,
      tracked:s.tracked.map(x=>x.id===id&&x.kind===kind?{...x,stage:nextStage}:x),
    }));
    notify(`Moved to ${nextStage}`);
  }

  function removeItem(kind:"opportunity"|"professor",id:string){
    setStore(s=>({
      ...s,
      tracked:s.tracked.filter(x=>!(x.id===id&&x.kind===kind)),
    }));
    notify("Removed from tracker");
  }

  function handleAddManual(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const title=newTitle.trim();
    const subtitle=newSubtitle.trim();
    if(!title)return;
    const id=`manual-${crypto.randomUUID()}`;
    setStore(s=>({
      ...s,
      tracked:[...s.tracked,{id,kind:newKind,title,subtitle:subtitle||"Added manually",stage:newStage}],
    }));
    setNewTitle("");
    setNewSubtitle("");
    setNewStage("Interested");
    setAdding(false);
    notify("Added to application tracker");
  }

  function itemHref(kind:"opportunity"|"professor",id:string):string|null{
    if(id.startsWith("manual-"))return null;
    return kind==="professor"?professorHref(id):`/opportunities/${encodeURIComponent(id)}`;
  }

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow">YOUR APPLICATION PIPELINE</div>
        <h1>Keep every application on track</h1>
        <p>Drag cards across columns or use the stage selector to follow progress from shortlist to final result.</p>
      </div>
      <div className="header-actions">
        <button className="btn btn-light" onClick={()=>setAdding(v=>!v)}><Plus size={16}/> Add manually</button>
        <button className="btn btn-primary" onClick={()=>navigate("explore")}><Search size={16}/> Find opportunities</button>
      </div>
    </div>

    <div className="tracker-summary">
      <span><span className="status-dot"/> {store.tracked.length} tracked items</span>
      <span>{store.tracked.filter(x=>x.stage==="Applied").length} applied</span>
      <span>{store.tracked.filter(x=>x.stage==="Interview").length} in interview</span>
      <span>{store.tracked.filter(x=>x.stage==="Result").length} with results</span>
    </div>

    {adding&&(
      <section className="panel" style={{marginBottom:18}}>
        <div className="section-head"><div><h2>Add tracker item</h2><p>Track an external university, scholarship, or professor manually.</p></div></div>
        <form onSubmit={handleAddManual}>
          <div className="form-grid">
            <label className="field"><span>Type</span>
              <select className="form-control" value={newKind} onChange={e=>setNewKind(e.target.value as "opportunity"|"professor")}>
                <option value="opportunity">Opportunity / Program</option>
                <option value="professor">Professor / Supervisor</option>
              </select>
            </label>
            <label className="field"><span>Stage</span>
              <select className="form-control" value={newStage} onChange={e=>setNewStage(e.target.value as Stage)}>
                {stages.map(st=><option key={st} value={st}>{st}</option>)}
              </select>
            </label>
            <label className="field"><span>Title *</span>
              <input className="form-control" required maxLength={200} placeholder="e.g. MSc AI · TU Munich" value={newTitle} onChange={e=>setNewTitle(e.target.value)}/>
            </label>
            <label className="field"><span>Institution / notes</span>
              <input className="form-control" maxLength={200} placeholder="e.g. Germany · Deadline Jan 15" value={newSubtitle} onChange={e=>setNewSubtitle(e.target.value)}/>
            </label>
          </div>
          <div className="inline-actions">
            <button className="btn btn-primary" type="submit"><Plus size={16}/> Save item</button>
            <button className="btn btn-light" type="button" onClick={()=>setAdding(false)}>Cancel</button>
          </div>
        </form>
      </section>
    )}

    {store.tracked.length>0&&(
      <div className="filterbar" style={{marginBottom:16}}>
        <label className="searchbox"><Search size={18}/><input value={query} placeholder="Filter tracked items..." onChange={e=>setQuery(e.target.value)}/></label>
        <div className="inline-actions" style={{marginTop:0}}>
          {(["all","opportunity","professor"] as const).map(k=>(
            <button
              key={k}
              type="button"
              className={`country-chip ${kindFilter===k?"selected":""}`}
              onClick={()=>setKindFilter(k)}
            >
              {k==="all"?"All":k==="opportunity"?"Opportunities":"Professors"}
            </button>
          ))}
        </div>
      </div>
    )}

    <div className="kanban">
      {stages.map((stage,i)=>{
        const items=filtered.filter(x=>x.stage===stage);
        const isOver=dragOverStage===stage;
        return (
          <section
            key={stage}
            className="kanban-col"
            style={isOver?{outline:"2px dashed #315ce6",outlineOffset:-2,background:"#f4f7ff"}:undefined}
            onDragOver={e=>{e.preventDefault();if(dragOverStage!==stage)setDragOverStage(stage);}}
            onDragLeave={()=>{if(dragOverStage===stage)setDragOverStage(null);}}
            onDrop={e=>{
              e.preventDefault();
              setDragOverStage(null);
              const payload=e.dataTransfer.getData("text/plain")||draggedKey;
              setDraggedKey("");
              const sep=payload.indexOf("::");
              if(sep>0){
                const k=payload.slice(0,sep) as "opportunity"|"professor";
                const itemId=payload.slice(sep+2);
                moveItem(k,itemId,stage);
              }
            }}
          >
            <div className="kanban-head">
              <span className={`kanban-dot dot-${i}`}/>
              <strong>{stage}</strong>
              <span className="kanban-count">{items.length}</span>
            </div>
            {items.map(t=>{
              const key=`${t.kind}::${t.id}`;
              const href=itemHref(t.kind,t.id);
              return (
                <article
                  className="kanban-card"
                  key={key}
                  draggable
                  onDragStart={e=>{
                    setDraggedKey(key);
                    e.dataTransfer.setData("text/plain",key);
                    e.dataTransfer.effectAllowed="move";
                  }}
                  onDragEnd={()=>{setDraggedKey("");setDragOverStage(null);}}
                  style={{cursor:"grab"}}
                >
                  <div className="tagline">{t.kind==="professor"?"PROFESSOR":"OPPORTUNITY"}</div>
                  <h4>
                    {href?(
                      <Link href={href} style={{color:"inherit",textDecoration:"none"}}>{t.title}</Link>
                    ):t.title}
                  </h4>
                  <p>{t.subtitle}</p>
                  <select
                    className="stage-select"
                    aria-label={`Stage for ${t.title}`}
                    value={t.stage}
                    onChange={e=>moveItem(t.kind,t.id,e.target.value as Stage)}
                  >
                    {stages.map(x=><option key={x}>{x}</option>)}
                  </select>
                  <button
                    className="kanban-remove"
                    aria-label={`Remove ${t.title}`}
                    onClick={()=>removeItem(t.kind,t.id)}
                  >
                    <X size={14}/>
                  </button>
                </article>
              );
            })}
            {items.length===0&&<div className="kanban-empty">{isOver?"Drop here":"No items yet"}</div>}
          </section>
        );
      })}
    </div>

    {store.tracked.length===0&&(
      <div className="panel tracker-empty">
        <Empty
          icon={ClipboardCheck}
          title="Build your shortlist"
          detail="Save a live EURAXESS opportunity or professor — or click Add manually above — then move its card through each stage."
          action={<button className="btn btn-primary" onClick={()=>navigate("explore")}>Browse opportunities <ArrowRight size={17}/></button>}
        />
      </div>
    )}
  </>;
}
