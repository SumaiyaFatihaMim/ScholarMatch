"use client";
import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from "react";
import {usePathname,useRouter} from "next/navigation";
import {
  initialProfile,initialStore,opportunities,sampleProfessors,
  type NotificationItem,type Opportunity,type Profile,type Professor,type Recipient,type SentLog,type Store,type View,
} from "@/lib/data";
import {
  buildDraft,extractBasicCV,profileStrengthBreakdown,scoreProfessorBreakdown,
} from "@/lib/matching";
import {
  EURAXESS_COUNTRY_IDS,
  matchesOpportunityFilters,
} from "@/lib/opportunity-filters";
import {countryLabel,countryMatches,TARGET_COUNTRY_OPTIONS} from "@/lib/countries";
import {isValidWorkspace} from "@/lib/workspace-validation";
import {asList,professorSlug} from "./ui";
import {pathToView,VIEW_PATHS} from "./routes";

type MailboxStatus={connected:boolean;email?:string;connectedAt?:string;hasRefreshToken?:boolean};

async function safeReadJson<T=Record<string,unknown>>(response:Response):Promise<T>{
  const raw=await response.text();
  if(!raw.trim()){
    throw new Error(response.ok?"Server returned an empty response.":"Could not sync right now. Please try again.");
  }
  try{
    return JSON.parse(raw) as T;
  }catch{
    throw new Error("Could not read server response. Please try again.");
  }
}

function useStateValue(userId:string,userName:string,userEmail:string,isAdmin:boolean){
  const [store,setStore]=useState<Store>(()=>({...initialStore,profile:{...initialProfile,name:userName,email:userEmail}}));
  const [hydrated,setHydrated]=useState(false);
  const [workspaceSyncReady,setWorkspaceSyncReady]=useState(false);
  const [workspaceSyncError,setWorkspaceSyncError]=useState("");
  const [opportunityCatalog,setOpportunityCatalog]=useState(opportunities);
  const [professorCatalog,setProfessorCatalog]=useState(sampleProfessors);
  const workspaceSaveQueue=useRef(Promise.resolve());
  const storageKey=`scholarmatch-demo-v2-${userId}-${encodeURIComponent(userEmail.trim().toLowerCase())}`;
  const pathname=usePathname();
  const router=useRouter();
  const view=pathToView(pathname);
  const [toast,setToast]=useState("");
  const [mobileMenu,setMobileMenu]=useState(false);
  const [oppQuery,setOppQuery]=useState("");
  const [country,setCountry]=useState("All countries");
  const [oppDegree,setOppDegree]=useState("All degrees");
  const [oppField,setOppField]=useState("All fields");
  const [oppPage,setOppPage]=useState(0);
  const [oppHasMore,setOppHasMore]=useState(true);
  const [oppLoadingMore,setOppLoadingMore]=useState(false);
  const [profSearch,setProfSearch]=useState("");
  const [selectedCountries,setSelectedCountries]=useState<string[]>([]);
  const [selectedFields,setSelectedFields]=useState<string[]>([]);
  const [liveProfessors,setLiveProfessors]=useState<Professor[]>([]);
  const [researchLoading,setResearchLoading]=useState(false);
  const [researchError,setResearchError]=useState("");
  const [scholarUrlInput,setScholarUrlInput]=useState("");
  const [scholarSortMode,setScholarSortMode]=useState<"highest"|"peer">("highest");
  const [profSortBy,setProfSortBy]=useState<"match"|"hindex"|"peer">("match");
  const [scholarLoading,setScholarLoading]=useState(false);
  const [scholarError,setScholarError]=useState("");
  const [scholarWarnings,setScholarWarnings]=useState<string[]>([]);
  const [scholarDiscoveryMode,setScholarDiscoveryMode]=useState("");
  const [scholarProfile,setScholarProfile]=useState<{id:string;name:string;affiliation:string;h_index:number;interests:string[];verified_domain:string;homepage:string;scholar_url:string}|null>(null);
  const [oppsLoading,setOppsLoading]=useState(false);
  const [oppsError,setOppsError]=useState("");
  const [file,setFile]=useState<File|null>(null);
  const [cvText,setCvText]=useState("");
  const [extracting,setExtracting]=useState(false);
  const [cvExtractError,setCvExtractError]=useState("");

  // Real synced outreach & notification state
  const [mailbox,setMailbox]=useState<MailboxStatus>({connected:false});
  const [sentLogs,setSentLogs]=useState<SentLog[]>([]);
  const [dncEmails,setDncEmails]=useState<string[]>([]);
  const [dailyCap,setDailyCap]=useState(10);
  const [outreachLoaded,setOutreachLoaded]=useState(false);
  const [notifications,setNotifications]=useState<NotificationItem[]>([]);
  const [unreadCount,setUnreadCount]=useState(0);
  const [syncingReplies,setSyncingReplies]=useState(false);

  const notify=useCallback((message:string)=>{setToast(message);window.setTimeout(()=>setToast(""),3500);},[]);

  const refreshOutreachStatus=useCallback(async()=>{
    if(isAdmin)return;
    try{
      const [statusRes,dncRes,prefRes]=await Promise.all([
        fetch("/api/outreach/status",{cache:"no-store"}),
        fetch("/api/outreach/dnc",{cache:"no-store"}),
        fetch("/api/auth/preferences",{cache:"no-store"}),
      ]);
      if(statusRes.ok){
        const data=await safeReadJson<{mailbox?:MailboxStatus;sentLogs?:SentLog[]}>(statusRes);
        if(data.mailbox)setMailbox(data.mailbox);
        if(Array.isArray(data.sentLogs))setSentLogs(data.sentLogs);
      }
      if(dncRes.ok){
        const dncData=await safeReadJson<{items?:Array<{email:string}>}>(dncRes);
        if(Array.isArray(dncData.items))setDncEmails(dncData.items.map(i=>i.email.toLowerCase()));
      }
      if(prefRes.ok){
        const prefData=await safeReadJson<{dailySendCap?:number}>(prefRes);
        if(typeof prefData.dailySendCap==="number")setDailyCap(prefData.dailySendCap);
      }
    }catch{
      // keep existing state when network unavailable
    }finally{
      setOutreachLoaded(true);
    }
  },[isAdmin]);

  const refreshNotifications=useCallback(async()=>{
    if(isAdmin)return;
    try{
      const res=await fetch("/api/notifications",{cache:"no-store"});
      if(!res.ok)return;
      const data=await safeReadJson<{notifications?:NotificationItem[];unreadCount?:number}>(res);
      if(Array.isArray(data.notifications))setNotifications(data.notifications);
      if(typeof data.unreadCount==="number")setUnreadCount(data.unreadCount);
    }catch{
      // silent fallback
    }
  },[isAdmin]);

  const markNotificationRead=useCallback(async(id:string)=>{
    setNotifications(prev=>prev.map(n=>n.id===id?{...n,isRead:true}:n));
    setUnreadCount(prev=>Math.max(0,prev-(notifications.find(n=>n.id===id&&!n.isRead)?1:0)));
    try{
      await fetch("/api/notifications",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});
    }catch{}
  },[notifications]);

  const markAllNotificationsRead=useCallback(async()=>{
    setNotifications(prev=>prev.map(n=>({...n,isRead:true})));
    setUnreadCount(0);
    try{
      await fetch("/api/notifications",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({markAllRead:true})});
    }catch{}
  },[]);

  const syncMailReplies=useCallback(async()=>{
    setSyncingReplies(true);
    try{
      const res=await fetch("/api/outreach/sync-replies",{method:"POST"});
      const data=await safeReadJson<{synced?:boolean;newReplies?:number;needsReconnect?:boolean;migrationNeeded?:boolean;message?:string;error?:string}>(res);
      if(!res.ok)throw new Error(data.error||"Could not sync replies.");
      if(data.needsReconnect||data.migrationNeeded){
        notify(data.message||"Reconnect Gmail to sync replies.");
      }else if(data.newReplies&&data.newReplies>0){
        notify(`${data.newReplies} new email repl${data.newReplies>1?"ies":"y"} detected.`);
      }else{
        notify("Checked Gmail threads. No new replies yet.");
      }
      await Promise.all([refreshOutreachStatus(),refreshNotifications()]);
    }catch(error){
      notify(error instanceof Error?error.message:"Could not sync replies.");
    }finally{
      setSyncingReplies(false);
    }
  },[notify,refreshNotifications,refreshOutreachStatus]);

  useEffect(()=>{
    let cancelled=false;
    const localStore=()=>{
      try{
        const saved=localStorage.getItem(storageKey);
        if(saved){
          const obj=JSON.parse(saved) as Partial<Store>;
          if(obj?.profile&&Array.isArray(obj.tracked)&&Array.isArray(obj.recipients)){
            const profile={...initialProfile,...obj.profile};
            if(profile.name===initialProfile.name)profile.name=userName;
            if(!profile.email)profile.email=userEmail;
            return {...initialStore,...obj,profile,tracked:obj.tracked,recipients:obj.recipients,customProfessors:obj.customProfessors||[]};
          }
        }
      }catch{}
      return {...initialStore,profile:{...initialProfile,name:userName,email:userEmail}};
    };
    const load=async()=>{
      const local=localStore();
      setWorkspaceSyncReady(false);
      try{
        const response=await fetch("/api/workspace");
        const data=await safeReadJson<{error?:string;workspace?:Store|null;opportunities?:typeof opportunities;professors?:typeof sampleProfessors}>(response);
        if(!response.ok)throw new Error(data.error||"Could not load your saved workspace.");
        if(data.workspace!==null&&data.workspace!==undefined&&!isValidWorkspace(data.workspace)){
          throw new Error("Your saved workspace has invalid data. It was not overwritten; contact support.");
        }
        if(cancelled)return;
        if(data.workspace)setStore({...data.workspace,customProfessors:data.workspace.customProfessors||[]});
        else setStore(local);
        if(Array.isArray(data.opportunities))setOpportunityCatalog(data.opportunities);
        if(Array.isArray(data.professors))setProfessorCatalog(data.professors);
        if(!data.workspace){
          const saved=await fetch("/api/workspace",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({workspace:local})});
          const result=await safeReadJson<{error?:string}>(saved);
          if(!saved.ok)throw new Error(result.error||"Could not move your saved data to your account.");
        }
        if(!cancelled){
          setWorkspaceSyncError("");
          setWorkspaceSyncReady(true);
        }
      }catch(error){
        if(!cancelled){
          setStore(local);
          setWorkspaceSyncError(error instanceof Error?error.message:"Workspace sync is unavailable.");
        }
      }finally{if(!cancelled)setHydrated(true);}
    };
    void load();
    void refreshOutreachStatus();
    void refreshNotifications();
    return ()=>{cancelled=true;};
  },[storageKey,userName,userEmail,refreshOutreachStatus,refreshNotifications]);

  useEffect(()=>{try{sessionStorage.removeItem("scholarmatch-live-professors-v1");}catch{}},[]);
  useEffect(()=>{if(hydrated){try{localStorage.setItem(storageKey,JSON.stringify(store));}catch{setWorkspaceSyncError("This browser could not save a local backup of your workspace.");}}},[store,hydrated,storageKey]);
  useEffect(()=>{
    if(!hydrated||!workspaceSyncReady)return;
    if(!isValidWorkspace(store)){
      setWorkspaceSyncError("Some profile or workspace fields are invalid. Correct them to sync your changes.");
      return;
    }
    const workspace=JSON.stringify({workspace:store});
    const timer=window.setTimeout(()=>{
      workspaceSaveQueue.current=workspaceSaveQueue.current.catch(()=>{}).then(async()=>{
        const response=await fetch("/api/workspace",{method:"PUT",headers:{"Content-Type":"application/json"},body:workspace});
        const data=await safeReadJson<{error?:string}>(response);
        if(!response.ok)throw new Error(data.error||"Could not sync your workspace.");
        setWorkspaceSyncError("");
      }).catch(error=>{
        setWorkspaceSyncError(error instanceof Error?error.message:"Workspace sync is unavailable.");
      });
    },500);
    return ()=>window.clearTimeout(timer);
  },[store,hydrated,workspaceSyncReady]);
  useEffect(()=>{
    const reloadCatalog=async()=>{
      try{
        const response=await fetch("/api/workspace");
        const data=await safeReadJson<{error?:string;opportunities?:typeof opportunities;professors?:typeof sampleProfessors}>(response);
        if(!response.ok)throw new Error(data.error||"Could not refresh the platform catalog.");
        if(Array.isArray(data.opportunities))setOpportunityCatalog(data.opportunities);
        if(Array.isArray(data.professors))setProfessorCatalog(data.professors);
      }catch(error){setToast(error instanceof Error?error.message:"Could not refresh the platform catalog.");}
    };
    window.addEventListener("scholarmatch-catalog-updated",reloadCatalog);
    return ()=>window.removeEventListener("scholarmatch-catalog-updated",reloadCatalog);
  },[]);
  const navigate=(next:View)=>{setMobileMenu(false);router.push(VIEW_PATHS[next]);window.scrollTo({top:0,behavior:"smooth"});};
  const setProfile=(patch:Partial<Profile>)=>setStore(s=>({...s,profile:{...s.profile,...patch}}));
  const reset=()=>{if(window.confirm("Reset your profile, tracker and outreach drafts?")){setStore({...initialStore,profile:{...initialProfile,name:userName,email:userEmail}});setLiveProfessors([]);setScholarProfile(null);notify("Workspace reset");}};
  const p=store.profile;
  const strengthBreakdown=useMemo(()=>profileStrengthBreakdown(p),[p]);
  const strength=strengthBreakdown.total;
  const professors=useMemo(()=>[...liveProfessors,...(store.customProfessors||[])],[liveProfessors,store.customProfessors]);

  const profCountries=useMemo(()=>{
    const fromProfile=asList(p.targetCountries).map(countryLabel);
    const fromList=professors.map(pr=>pr.country).filter(c=>c&&c!=="Unknown").map(countryLabel);
    const defaults=TARGET_COUNTRY_OPTIONS.map(item=>item.name);
    return [...new Set([...fromProfile,...defaults,...fromList])];
  },[p.targetCountries,professors]);

  const toggleCountry=(countryName:string)=>{
    setSelectedCountries(prev=>prev.includes(countryName)?prev.filter(item=>item!==countryName):[...prev,countryName]);
    setResearchError("");
    setScholarError("");
  };

  const fieldOptions=useMemo(()=>{
    const defaults=[
      "Machine Learning",
      "Deep Learning",
      "Natural Language Processing",
      "Artificial Intelligence",
      "Computer Vision",
      "Data Science",
      "Bioinformatics",
      "Cybersecurity",
      "Robotics",
      "Software Engineering",
      "Human-Centered AI",
      "Statistics",
      "Climate Modeling",
      "Biomedical Engineering",
      "Renewable Energy",
    ];
    const fromProfile=[...asList(p.interests),...(p.field.trim()?[p.field.trim()]:[])];
    const fromScholar=scholarProfile?.interests||[];
    const fromProfs=professors.flatMap(pr=>pr.topics||[]).slice(0,25);
    const seen=new Set<string>();
    const out:string[]=[];
    for(const item of [...fromProfile,...fromScholar,...defaults,...fromProfs]){
      const clean=item.trim();
      if(clean&&!seen.has(clean.toLowerCase())){
        seen.add(clean.toLowerCase());
        out.push(clean);
      }
    }
    return out;
  },[p.interests,p.field,scholarProfile,professors]);

  const toggleField=(fieldName:string)=>{
    setSelectedFields(prev=>prev.includes(fieldName)?prev.filter(item=>item!==fieldName):[...prev,fieldName]);
    setResearchError("");
  };

  const ranked=useMemo(()=>{
    const filtered=professors
      .filter(x=>selectedCountries.length===0||countryMatches(x.country,selectedCountries,x.institution))
      .filter(x=>{
        if(selectedFields.length===0)return true;
        const hay=`${(x.matchedTags||[]).join(" ")} ${x.topics.join(" ")} ${x.paper}`.toLowerCase();
        return selectedFields.some(f=>{
          const norm=f.toLowerCase();
          if(hay.includes(norm))return true;
          const words=norm.split(/\s+/).filter(w=>w.length>=3);
          return words.length>0&&words.every(w=>hay.includes(w));
        });
      })
      .map(x=>{
        const scoreBreakdown=scoreProfessorBreakdown(p,x,{
          selectedCountries,
          selectedFields,
          keyword:profSearch.trim(),
        });
        return {...x,score:scoreBreakdown.total,scoreBreakdown};
      });

    if(profSortBy==="hindex"){
      return filtered.sort((a,b)=>(b.hIndex??-1)-(a.hIndex??-1)||b.score-a.score);
    }
    if(profSortBy==="peer"){
      const myH=typeof p.hIndex==="number"?p.hIndex:0;
      return filtered.sort((a,b)=>{
        const da=typeof a.hIndex==="number"?Math.abs(a.hIndex-myH):9999;
        const db=typeof b.hIndex==="number"?Math.abs(b.hIndex-myH):9999;
        return da-db||b.score-a.score;
      });
    }
    return filtered.sort((a,b)=>b.score-a.score||(b.hIndex??-1)-(a.hIndex??-1));
  },[professors,p,selectedCountries,selectedFields,profSearch,profSortBy]);

  const shownOpp=useMemo(()=>{
    const list=opportunityCatalog.filter(o=>matchesOpportunityFilters(o,{
      q:oppQuery,
      country,
      degree:oppDegree,
      field:oppField,
    }));
    if(oppField&&oppField!=="All fields"){
      return [...list].sort((a,b)=>{
        const aAll=(a.researchFields||[a.area]).every(f=>f.toLowerCase()==="all fields");
        const bAll=(b.researchFields||[b.area]).every(f=>f.toLowerCase()==="all fields");
        return aAll===bAll?0:aAll?1:-1;
      });
    }
    return list;
  },[opportunityCatalog,oppQuery,country,oppDegree,oppField]);

  const countries=useMemo(()=>{
    const names=new Set<string>([
      ...Object.keys(EURAXESS_COUNTRY_IDS),
      ...opportunityCatalog.map(x=>x.country).filter(c=>Boolean(c)&&c!=="Europe"),
    ]);
    return ["All countries",...[...names].sort((a,b)=>a.localeCompare(b))];
  },[opportunityCatalog]);

  const addTracked=(kind:"opportunity"|"professor",id:string,title:string,subtitle:string)=>{
    if(store.tracked.some(x=>x.id===id&&x.kind===kind)){notify("Already in your tracker");return;}
    setStore(s=>({...s,tracked:[...s.tracked,{kind,id,title,subtitle,stage:"Interested"}]}));
    notify("Added to tracker");
  };

  const addRecipient=(pr:Professor,silent=false):string=>{
    const existing=store.recipients.find(x=>x.professor.id===pr.id||professorSlug(x.professor.id)===professorSlug(pr.id));
    if(existing){
      if(!silent)notify("Professor already in outreach");
      return existing.id;
    }
    setStore(s=>({...s,recipients:[...s.recipients,{id:pr.id,professor:pr,approved:false}]}));
    if(!silent)notify("Added to outreach drafts");
    return pr.id;
  };

  const updateRecipient=useCallback((recId:string,patch:Partial<Recipient>)=>{
    setStore(s=>({
      ...s,
      recipients:s.recipients.map(r=>r.id===recId||professorSlug(r.id)===professorSlug(recId)?{...r,...patch}:r),
    }));
  },[]);

  const updateProfessorEmail=useCallback((profId:string,email:string)=>{
    const clean=email.trim();
    const targetSlug=professorSlug(profId);
    setLiveProfessors(prev=>prev.map(pr=>pr.id===profId||professorSlug(pr.id)===targetSlug?{...pr,email:clean||null,emailSource:clean?"manual":null}:pr));
    setStore(s=>({
      ...s,
      customProfessors:(s.customProfessors||[]).map(pr=>pr.id===profId||professorSlug(pr.id)===targetSlug?{...pr,email:clean||null,emailSource:clean?"manual":null}:pr),
      recipients:s.recipients.map(r=>r.professor.id===profId||professorSlug(r.professor.id)===targetSlug?{...r,professor:{...r.professor,email:clean||null,emailSource:clean?"manual":null}}:r),
    }));
  },[]);

  const addCustomProfessor=(details:Omit<Professor,"id"|"source"|"accepting">)=>{
    const duplicate=(store.customProfessors||[]).some(pr=>pr.name.trim().toLowerCase()===details.name.trim().toLowerCase()
      &&pr.institution.trim().toLowerCase()===details.institution.trim().toLowerCase());
    if(duplicate){notify("This professor is already in your list");return false;}
    const professor:Professor={...details,id:`student-${crypto.randomUUID()}`,source:"user",accepting:"Unknown"};
    setStore(s=>({...s,customProfessors:[...(s.customProfessors||[]),professor]}));
    notify("Professor added to your list");
    return true;
  };

  const copy=async(text:string)=>{try{await navigator.clipboard.writeText(text);notify("Copied to clipboard");}catch{notify("Clipboard unavailable; select and copy manually");}};

  const onSearch=async(overrideQuery?:string,overrideCountries?:string[])=>{
    const targetCountries=(overrideCountries??selectedCountries).map(c=>c.trim()).filter(Boolean);
    if(targetCountries.length===0){
      const msg="Select at least one country before searching.";
      setResearchError(msg);
      notify(msg);
      return;
    }
    const keyword=(typeof overrideQuery==="string"?overrideQuery:profSearch).trim();
    const query=keyword||(selectedFields.length?"":(p.interests||p.field).trim());
    if(query.length<3&&selectedFields.length===0){notify("Enter a topic or pick a research field first");return;}
    if(typeof overrideQuery==="string"&&overrideQuery!==profSearch)setProfSearch(query);
    setResearchLoading(true);setResearchError("");
    try{
      const searchParams=new URLSearchParams({q:query,countries:targetCountries.join(",")});
      selectedFields.forEach(field=>searchParams.append("fields",field));
      const response=await fetch(`/api/openalex?${searchParams.toString()}`);
      const data=await safeReadJson<{error?:string;professors?:Professor[]}>(response);
      if(!response.ok)throw new Error(data.error||"OpenAlex request failed");
      if(!Array.isArray(data.professors)||!data.professors.length){setResearchError(`No authors found in ${targetCountries.join(", ")} for "${[query,...selectedFields].filter(Boolean).join(", ")}". Try a broader topic or add another country.`);setLiveProfessors([]);return;}
      setLiveProfessors(data.professors);
      notify(`${data.professors.length} matching researchers found`);
    }catch(e){setResearchError(e instanceof Error?e.message:"Research search unavailable");}finally{setResearchLoading(false);}
  };

  const runScholarMatch=async(overrideUrl?:string,overrideCountries?:string[])=>{
    const targetCountries=(overrideCountries??selectedCountries).map(c=>c.trim()).filter(Boolean);
    if(targetCountries.length===0){
      const msg="Select at least one country before running the Scholar pipeline.";
      setScholarError(msg);
      notify(msg);
      return;
    }
    const target=(overrideUrl??(scholarUrlInput||store.profile.scholarUrl||"")).trim();
    if(!target){notify("Paste your Google Scholar profile URL first");return;}
    setScholarLoading(true);setScholarError("");setScholarWarnings([]);
    try{
      const response=await fetch("/api/scholar",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({scholarUrl:target,mode:"match",sortMode:scholarSortMode,limit:15,countries:targetCountries})});
      const data=await safeReadJson<{error?:string;userProfile?:{id:string;name:string;affiliation:string;h_index:number;interests:string[];verified_domain:string;homepage:string;scholar_url:string};discoveryMode?:string;warnings?:string[];professors?:Professor[]}>(response);
      if(!response.ok)throw new Error(data.error||"Scholar pipeline failed");
      if(data.userProfile){
        setScholarProfile(data.userProfile);
        setProfile({
          scholarUrl:data.userProfile.scholar_url||target,
          affiliation:data.userProfile.affiliation||store.profile.affiliation,
          hIndex:typeof data.userProfile.h_index==="number"?data.userProfile.h_index:store.profile.hIndex,
          interests:store.profile.interests||((data.userProfile.interests||[]).join(", ")),
          university:store.profile.university||data.userProfile.affiliation||"",
        });
      }
      setScholarDiscoveryMode(data.discoveryMode||"");
      setScholarWarnings(Array.isArray(data.warnings)?data.warnings:[]);
      if(Array.isArray(data.professors)&&data.professors.length){
        setLiveProfessors(data.professors);
        notify(`${data.professors.length} matched researchers found in ${targetCountries.join(", ")}`);
      }else{
        setLiveProfessors([]);
        setScholarError(`No verified-domain candidates matched your Scholar tags in ${targetCountries.join(", ")}.`);
      }
    }catch(e){
      setScholarError(e instanceof Error?e.message:"Could not run the Google Scholar pipeline");
    }finally{
      setScholarLoading(false);
    }
  };

  const importScholarProfile=async(overrideUrl:string)=>{
    const target=overrideUrl.trim();
    if(!target){notify("Enter a Google Scholar profile URL");return;}
    setScholarLoading(true);setScholarError("");
    try{
      const response=await fetch("/api/scholar",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({scholarUrl:target,mode:"profile"})});
      const data=await safeReadJson<{error?:string;userProfile?:{id:string;name:string;affiliation:string;h_index:number;interests:string[];verified_domain:string;homepage:string;scholar_url:string}}>(response);
      if(!response.ok)throw new Error(data.error||"Could not parse Google Scholar profile");
      if(data.userProfile){
        setScholarProfile(data.userProfile);
        setProfile({
          scholarUrl:data.userProfile.scholar_url||target,
          affiliation:data.userProfile.affiliation||"",
          university:store.profile.university||data.userProfile.affiliation||"",
          hIndex:typeof data.userProfile.h_index==="number"?data.userProfile.h_index:0,
          interests:(data.userProfile.interests||[]).join(", "),
        });
        notify(`Imported Scholar profile for ${data.userProfile.name}`);
      }
    }catch(e){
      setScholarError(e instanceof Error?e.message:"Could not import Google Scholar profile");
    }finally{
      setScholarLoading(false);
    }
  };

  const mergeCatalogOpps=(base:Opportunity[],incoming:Opportunity[],preferIncoming=true)=>{
    const map=new Map<string,Opportunity>();
    if(preferIncoming){
      for(const item of incoming)map.set(item.id,item);
      for(const item of base)if(!map.has(item.id))map.set(item.id,item);
    }else{
      for(const item of base)map.set(item.id,item);
      for(const item of incoming)map.set(item.id,item);
    }
    return [...map.values()];
  };

  const searchLiveOpportunities=async(overrides?:{q?:string;country?:string;degree?:string;field?:string})=>{
    setOppsLoading(true);setOppsError("");
    try{
      const qVal=(overrides?.q??oppQuery).trim();
      const cVal=overrides?.country??country;
      const dVal=overrides?.degree??oppDegree;
      const fVal=overrides?.field??oppField;
      const params=new URLSearchParams({page:"0"});
      if(qVal)params.set("q",qVal);
      if(cVal&&cVal!=="All countries")params.set("country",cVal);
      if(dVal&&dVal!=="All degrees")params.set("degree",dVal);
      if(fVal&&fVal!=="All fields")params.set("field",fVal);
      const response=await fetch(`/api/opportunities/discover?${params.toString()}`,{cache:"no-store"});
      const data=await safeReadJson<{error?:string;opportunities?:Opportunity[];hasMore?:boolean}>(response);
      if(!response.ok)throw new Error(data.error||"Could not search live opportunities");
      if(Array.isArray(data.opportunities)){
        setOpportunityCatalog(prev=>mergeCatalogOpps(prev,data.opportunities!,true));
        setOppPage(0);
        setOppHasMore(Boolean(data.hasMore));
        notify(`${data.opportunities.length} matching university opportunities loaded`);
      }
    }catch(e){
      setOppsError(e instanceof Error?e.message:"Live opportunity search failed");
    }finally{
      setOppsLoading(false);
    }
  };

  const loadMoreOpportunities=async()=>{
    const nextPage=oppPage+1;
    setOppLoadingMore(true);setOppsError("");
    try{
      const params=new URLSearchParams({page:String(nextPage)});
      if(oppQuery.trim())params.set("q",oppQuery.trim());
      if(country&&country!=="All countries")params.set("country",country);
      if(oppDegree&&oppDegree!=="All degrees")params.set("degree",oppDegree);
      if(oppField&&oppField!=="All fields")params.set("field",oppField);
      const response=await fetch(`/api/opportunities/discover?${params.toString()}`,{cache:"no-store"});
      const data=await safeReadJson<{error?:string;opportunities?:Opportunity[];hasMore?:boolean}>(response);
      if(!response.ok)throw new Error(data.error||"Could not load more opportunities");
      if(Array.isArray(data.opportunities)){
        let addedCount=0;
        setOpportunityCatalog(prev=>{
          const existingIds=new Set(prev.map(x=>x.id));
          addedCount=data.opportunities!.filter(x=>!existingIds.has(x.id)).length;
          return mergeCatalogOpps(prev,data.opportunities!,false);
        });
        setOppPage(nextPage);
        setOppHasMore(Boolean(data.hasMore));
        notify(addedCount>0?`Loaded ${addedCount} more university opportunities`:"Checked EURAXESS for additional listings");
      }
    }catch(e){
      setOppsError(e instanceof Error?e.message:"Could not load more opportunities");
    }finally{
      setOppLoadingMore(false);
    }
  };

  const refreshLiveOpportunities=async()=>{
    setOppsLoading(true);setOppsError("");
    try{
      const response=await fetch("/api/opportunities/discover?sync=1",{cache:"no-store"});
      const data=await safeReadJson<{error?:string;opportunities?:Opportunity[];hasMore?:boolean}>(response);
      if(!response.ok)throw new Error(data.error||"Could not fetch live opportunities");
      if(Array.isArray(data.opportunities)){
        setOpportunityCatalog(data.opportunities);
        setOppPage(0);
        setOppHasMore(data.hasMore??true);
        notify(`Synced ${data.opportunities.length} live EURAXESS university opportunities`);
      }
    }catch(e){
      setOppsError(e instanceof Error?e.message:"Live opportunity sync failed");
    }finally{
      setOppsLoading(false);
    }
  };

  const doBasicExtract=async()=>{
    let text=cvText.trim();
    if(file&&/\.(txt|md)$/i.test(file.name))text=(await file.text()).slice(0,100000);
    if(!text){notify("Paste CV text or upload a TXT/MD file. PDF/DOCX uses AI extraction.");return;}
    const patch=extractBasicCV(text);
    delete patch.email; // The account email is edited under Account information.
    if(Object.keys(patch).length){setProfile(patch);notify("Possible fields extracted. Review all values.");}
    else notify("No common GPA, IELTS, email or skills found; enter details manually.");
  };

  const doAIExtract=async(useSaved=false)=>{
    if(!useSaved&&!file){notify("Choose a PDF, DOCX, TXT, or MD CV first");return;}
    setExtracting(true);
    setCvExtractError("");
    try{
      const data=new FormData();
      if(useSaved)data.append("useSaved","1");
      else if(file)data.append("file",file);
      const res=await fetch("/api/ai/extract",{method:"POST",body:data});
      const result=await safeReadJson<{error?:string;profile?:Partial<Profile>}>(res);
      if(!res.ok)throw new Error(result.error||"Extraction failed");
      const patch=result.profile||{};
      const count=Object.keys(patch).length;
      if(count){setProfile(patch);notify(`${count} fields filled from your CV. Review and edit them below.`);}
      else notify("No profile details found in this CV. Enter them manually.");
    }catch(e){
      const msg=e instanceof Error?e.message:"Extraction failed";
      setCvExtractError(msg);
      notify(msg);
    }finally{setExtracting(false);}
  };

  const exportData=()=>{
    const blob=new Blob([JSON.stringify(store,null,2)],{type:"application/json"});const a=document.createElement("a");const url=URL.createObjectURL(blob);
    a.href=url;a.download="scholarmatch-data.json";a.click();URL.revokeObjectURL(url);
  };

  const profileFields=[
    ["Field of study",p.field],["Research interests",p.interests],["Projects",p.projects],["Skills",p.skills]
  ];

  // Expose fallback builder if needed
  const getDraft=(prof:Professor)=>buildDraft(p,prof);

  return {store,setStore,hydrated,workspaceSyncReady,workspaceSyncError,view,account:{name:userName,email:userEmail,isAdmin},toast,setToast,mobileMenu,setMobileMenu,
    opportunities:opportunityCatalog,sampleProfessors:professorCatalog,
    oppQuery,setOppQuery,country,setCountry,oppDegree,setOppDegree,oppField,setOppField,oppPage,oppHasMore,oppLoadingMore,
    profSearch,setProfSearch,selectedCountries,setSelectedCountries,toggleCountry,profCountries,
    selectedFields,setSelectedFields,toggleField,fieldOptions,liveProfessors,setLiveProfessors,
    researchLoading,researchError,profSortBy,setProfSortBy,
    scholarUrlInput,setScholarUrlInput,scholarSortMode,setScholarSortMode,scholarLoading,scholarError,scholarWarnings,scholarDiscoveryMode,scholarProfile,
    oppsLoading,oppsError,
    file,setFile,cvText,setCvText,extracting,cvExtractError,setCvExtractError,
    mailbox,setMailbox,sentLogs,setSentLogs,dncEmails,setDncEmails,dailyCap,setDailyCap,outreachLoaded,refreshOutreachStatus,
    notifications,unreadCount,refreshNotifications,markNotificationRead,markAllNotificationsRead,syncMailReplies,syncingReplies,
    notify,navigate,setProfile,reset,p,strength,strengthBreakdown,
    professors,ranked,shownOpp,countries,addTracked,addRecipient,updateRecipient,updateProfessorEmail,addCustomProfessor,copy,onSearch,
    runScholarMatch,importScholarProfile,refreshLiveOpportunities,searchLiveOpportunities,loadMoreOpportunities,getDraft,
    doBasicExtract,doAIExtract,exportData,profileFields};
}
type StateValue=ReturnType<typeof useStateValue>;
const ScholarMatchContext=createContext<StateValue|null>(null);
export function ScholarMatchProvider({children,userId,userName,userEmail,isAdmin}:{children:ReactNode;userId:string;userName:string;userEmail:string;isAdmin:boolean}){
 const value=useStateValue(userId,userName,userEmail,isAdmin);
 return <ScholarMatchContext.Provider value={value}>{children}</ScholarMatchContext.Provider>;
}
export function useScholarMatch(){
 const value=useContext(ScholarMatchContext);
 if(!value)throw new Error("useScholarMatch must be used within ScholarMatchProvider");
 return value;
}
