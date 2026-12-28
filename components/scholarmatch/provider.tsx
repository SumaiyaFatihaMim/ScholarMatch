"use client";
import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from "react";
import {usePathname,useRouter} from "next/navigation";
import {initialProfile,initialStore,opportunities,sampleProfessors,type Profile,type Professor,type Stage,type Store,type View} from "@/lib/data";
import {buildDraft,extractBasicCV,gapActions,profileStrength,scoreOpportunity,scoreProfessor,tier} from "@/lib/matching";
import {countryLabel,countryMatches,TARGET_COUNTRY_OPTIONS} from "@/lib/countries";
import {isValidWorkspace} from "@/lib/workspace-validation";
import {asList} from "./ui";
import {pathToView,VIEW_PATHS} from "./routes";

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
  const [fundedOnly,setFundedOnly]=useState(false);
  const [profSearch,setProfSearch]=useState("");
  const [selectedCountries,setSelectedCountries]=useState<string[]>([]);
  const [selectedFields,setSelectedFields]=useState<string[]>([]);
  const [liveProfessors,setLiveProfessors]=useState<Professor[]>([]);
  const [researchLoading,setResearchLoading]=useState(false);
  const [researchError,setResearchError]=useState("");
  const [scholarUrlInput,setScholarUrlInput]=useState("");
  const [scholarSortMode,setScholarSortMode]=useState<"highest"|"peer">("highest");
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
  const [activeOpportunity,setActiveOpportunity]=useState<string|null>(null);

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
        const data=await response.json();
        if(!response.ok)throw new Error(data.error||"Could not load your saved workspace.");
        if(data.workspace!==null&&data.workspace!==undefined&&!isValidWorkspace(data.workspace)){
          throw new Error("Your saved workspace has invalid data. It was not overwritten; contact support.");
        }
        if(cancelled)return;
        if(!cancelled){
          if(data.workspace)setStore({...data.workspace,customProfessors:data.workspace.customProfessors||[]});
          else setStore(local);
          if(Array.isArray(data.opportunities))setOpportunityCatalog(data.opportunities);
          if(Array.isArray(data.professors))setProfessorCatalog(data.professors);
        }
        if(!data.workspace){
          const saved=await fetch("/api/workspace",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({workspace:local})});
          const result=await saved.json();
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
    return ()=>{cancelled=true;};
  },[storageKey,userName,userEmail]);
  useEffect(()=>{try{const cached=sessionStorage.getItem("scholarmatch-live-professors-v1");if(cached){const parsed=JSON.parse(cached);if(Array.isArray(parsed))setLiveProfessors(parsed);}}catch{}},[]);
  useEffect(()=>{if(hydrated){try{localStorage.setItem(storageKey,JSON.stringify(store));}catch{setWorkspaceSyncError("This browser could not save a local backup of your workspace.");}}},[store,hydrated,storageKey]);
  useEffect(()=>{
    if(!hydrated||!workspaceSyncReady)return;
    if(!isValidWorkspace(store)){
      setWorkspaceSyncError("Some profile or workspace fields are invalid. Correct them to sync your changes.");
      return;
    }
    const workspace=JSON.stringify({workspace:store});
    workspaceSaveQueue.current=workspaceSaveQueue.current.catch(()=>{}).then(async()=>{
      const response=await fetch("/api/workspace",{method:"PUT",headers:{"Content-Type":"application/json"},body:workspace});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Could not sync your workspace.");
      setWorkspaceSyncError("");
    }).catch(error=>{
      setWorkspaceSyncError(error instanceof Error?error.message:"Workspace sync is unavailable.");
    });
  },[store,hydrated,workspaceSyncReady]);
  useEffect(()=>{
    const reloadCatalog=async()=>{
      try{
        const response=await fetch("/api/workspace");
        const data=await response.json();
        if(!response.ok)throw new Error(data.error||"Could not refresh the platform catalog.");
        if(Array.isArray(data.opportunities))setOpportunityCatalog(data.opportunities);
        if(Array.isArray(data.professors))setProfessorCatalog(data.professors);
      }catch(error){setToast(error instanceof Error?error.message:"Could not refresh the platform catalog.");}
    };
    window.addEventListener("scholarmatch-catalog-updated",reloadCatalog);
    return ()=>window.removeEventListener("scholarmatch-catalog-updated",reloadCatalog);
  },[]);
  useEffect(()=>{if(hydrated)sessionStorage.setItem("scholarmatch-live-professors-v1",JSON.stringify(liveProfessors));},[liveProfessors,hydrated]);
  const notify=useCallback((message:string)=>{setToast(message);window.setTimeout(()=>setToast(""),3500);},[]);
  const navigate=(next:View)=>{setMobileMenu(false);setActiveOpportunity(null);router.push(VIEW_PATHS[next]);window.scrollTo({top:0,behavior:"smooth"});};
  const setProfile=(patch:Partial<Profile>)=>setStore(s=>({...s,profile:{...s.profile,...patch}}));
  const reset=()=>{if(window.confirm("Reset your profile, tracker and outreach drafts?")){setStore({...initialStore,profile:{...initialProfile,name:userName,email:userEmail}});setLiveProfessors([]);setScholarProfile(null);notify("Workspace reset");}};
  const p=store.profile;
  const strength=profileStrength(p);
  const matchList=useMemo(()=>opportunityCatalog.map(o=>({...o,fit:scoreOpportunity(p,o)})).sort((a,b)=>b.fit.score-a.fit.score),[p,opportunityCatalog]);
  const eligible=matchList.filter(o=>o.fit.eligibility!=="Not met");
  const strong=eligible.filter(o=>o.fit.score>=60).length;
  const actions=useMemo(()=>gapActions(p,opportunityCatalog),[p,opportunityCatalog]);
  const professors=[...(liveProfessors.length?liveProfessors:professorCatalog),...(store.customProfessors||[])];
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
    ];
    const fromProfile=[...asList(p.interests),...(p.field.trim()?[p.field.trim()]:[])];
    const fromScholar=scholarProfile?.interests||[];
    const seen=new Set<string>();
    const out:string[]=[];
    for(const item of [...fromProfile,...fromScholar,...defaults]){
      const clean=item.trim();
      if(clean&&!seen.has(clean.toLowerCase())){
        seen.add(clean.toLowerCase());
        out.push(clean);
      }
    }
    return out;
  },[p.interests,p.field,scholarProfile]);
  const toggleField=(fieldName:string)=>{
    setSelectedFields(prev=>prev.includes(fieldName)?prev.filter(item=>item!==fieldName):[...prev,fieldName]);
    setResearchError("");
  };
  const ranked=useMemo(()=>professors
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
    .map(x=>({...x,score:scoreProfessor(p,x)}))
    .sort((a,b)=>b.score-a.score),[professors,p,selectedCountries,selectedFields]);
  const shownOpp=matchList.filter(o=>{
    const t=`${o.title} ${o.organization} ${o.country} ${o.area}`.toLowerCase();
    return t.includes(oppQuery.toLowerCase())&&(country==="All countries"||o.country===country)&&(!fundedOnly||o.funded);
  });
  const countries=["All countries",...new Set(opportunityCatalog.map(x=>x.country))];

  const addTracked=(kind:"opportunity"|"professor",id:string,title:string,subtitle:string)=>{
    if(store.tracked.some(x=>x.id===id&&x.kind===kind)){notify("Already in your tracker");return;}
    setStore(s=>({...s,tracked:[...s.tracked,{kind,id,title,subtitle,stage:"Interested"}]}));
    notify("Added to application tracker");
  };
  const addRecipient=(pr:Professor)=>{
    if(store.recipients.some(x=>x.professor.id===pr.id)){notify("Professor already in your outreach list");return;}
    setStore(s=>({...s,recipients:[...s.recipients,{id:pr.id,professor:pr,approved:false}]}));
    notify("Added to outreach drafts");
  };
  const addCustomProfessor=(details:Omit<Professor,"id"|"source"|"accepting">)=>{
    const duplicate=(store.customProfessors||[]).some(pr=>pr.name.trim().toLowerCase()===details.name.trim().toLowerCase()
      &&pr.institution.trim().toLowerCase()===details.institution.trim().toLowerCase());
    if(duplicate){notify("This professor is already in your list");return false;}
    const professor:Professor={...details,id:`student-${crypto.randomUUID()}`,source:"user",accepting:"Unknown"};
    setStore(s=>({...s,customProfessors:[...(s.customProfessors||[]),professor]}));
    notify("Professor added to your list");
    return true;
  };
  const copy=async(text:string)=>{try{await navigator.clipboard.writeText(text);notify("Copied to clipboard");}catch{notify("Clipboard unavailable; select and copy the text manually");}};
  const onSearch=async(overrideQuery?:string,overrideCountries?:string[])=>{
    const countries=(overrideCountries??selectedCountries).map(c=>c.trim()).filter(Boolean);
    if(countries.length===0){
      const msg="Please select at least one interested country before searching.";
      setResearchError(msg);
      notify(msg);
      return;
    }
    const query=(typeof overrideQuery==="string"?overrideQuery:(profSearch||selectedFields.join(" "))).trim();
    if(query.length<3){notify("Enter a research topic or pick a field of interest first");return;}
    if(typeof overrideQuery==="string"&&overrideQuery!==profSearch)setProfSearch(query);
    setResearchLoading(true);setResearchError("");
    try{
      const searchParams=new URLSearchParams({q:query,countries:countries.join(",")});
      const response=await fetch(`/api/openalex?${searchParams.toString()}`);
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"OpenAlex request failed");
      if(!Array.isArray(data.professors)||!data.professors.length){setResearchError(`No authors found in ${countries.join(", ")} for "${query}". Try a broader topic or add another country.`);setLiveProfessors([]);return;}
      setLiveProfessors(data.professors);
      notify(`${data.professors.length} research authors found via OpenAlex in ${countries.join(", ")}`);
    }catch(e){setResearchError(e instanceof Error?e.message:"Research search unavailable");}finally{setResearchLoading(false);}
  };
  const runScholarMatch=async(overrideUrl?:string,overrideCountries?:string[])=>{
    const countries=(overrideCountries??selectedCountries).map(c=>c.trim()).filter(Boolean);
    if(countries.length===0){
      const msg="Please select at least one interested country before running the Scholar pipeline.";
      setScholarError(msg);
      notify(msg);
      return;
    }
    const target=(overrideUrl??(scholarUrlInput||store.profile.scholarUrl||"")).trim();
    if(!target){notify("Paste your Google Scholar profile URL first");return;}
    setScholarLoading(true);setScholarError("");setScholarWarnings([]);
    try{
      const response=await fetch("/api/scholar",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({scholarUrl:target,mode:"match",sortMode:scholarSortMode,limit:12,countries})});
      const data=await response.json();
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
        notify(`${data.professors.length} matched researchers found in ${countries.join(", ")}`);
      }else{
        setLiveProfessors([]);
        setScholarError(`No verified-domain candidates matched your Scholar tags in ${countries.join(", ")}.`);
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
      const data=await response.json();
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
  const refreshLiveOpportunities=async()=>{
    setOppsLoading(true);setOppsError("");
    try{
      const response=await fetch("/api/opportunities/discover?sync=1");
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Could not fetch live opportunities");
      if(Array.isArray(data.opportunities)){
        setOpportunityCatalog(data.opportunities);
        notify(`Synced ${data.opportunities.length} live EURAXESS listings`);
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
    if(!text){notify("Paste CV text or upload a TXT/MD file. PDF/DOCX uses the AI extraction button.");return;}
    const patch=extractBasicCV(text);
    if(Object.keys(patch).length){setProfile(patch);notify("Possible fields extracted — review all values");}
    else notify("No common GPA, IELTS, email or skills found; enter details manually");
  };
  const doAIExtract=async()=>{
    if(!file){notify("Choose a PDF, DOCX, TXT, or MD CV first");return;}
    setExtracting(true);
    try{
      const data=new FormData();data.append("file",file);
      const res=await fetch("/api/ai/extract",{method:"POST",body:data});
      const result=await res.json();
      if(!res.ok)throw new Error(result.error||"Extraction failed");
      setProfile(result.profile||{});
      notify("AI fields extracted — please verify before relying on them");
    }catch(e){notify(e instanceof Error?e.message:"Extraction failed");}finally{setExtracting(false);}
  };
  const exportData=()=>{
    const blob=new Blob([JSON.stringify(store,null,2)],{type:"application/json"});const a=document.createElement("a");const url=URL.createObjectURL(blob);
    a.href=url;a.download="scholarmatch-demo-data.json";a.click();URL.revokeObjectURL(url);
  };
  const profileFields= [
    ["Field of study",p.field],["Research interests",p.interests],["Projects",p.projects],["Skills",p.skills]
  ];

  return {store,setStore,hydrated,workspaceSyncError,view,account:{name:userName,email:userEmail,isAdmin},toast,setToast,mobileMenu,setMobileMenu,
    opportunities:opportunityCatalog,sampleProfessors:professorCatalog,
    oppQuery,setOppQuery,country,setCountry,fundedOnly,setFundedOnly,
    profSearch,setProfSearch,selectedCountries,setSelectedCountries,toggleCountry,profCountries,selectedFields,setSelectedFields,toggleField,fieldOptions,liveProfessors,setLiveProfessors,researchLoading,researchError,
    scholarUrlInput,setScholarUrlInput,scholarSortMode,setScholarSortMode,scholarLoading,scholarError,scholarWarnings,scholarDiscoveryMode,scholarProfile,
    oppsLoading,oppsError,
    file,setFile,cvText,setCvText,extracting,activeOpportunity,setActiveOpportunity,
    notify,navigate,setProfile,reset,p,strength,matchList,eligible,strong,actions,
    professors,ranked,shownOpp,countries,addTracked,addRecipient,addCustomProfessor,copy,onSearch,
    runScholarMatch,importScholarProfile,refreshLiveOpportunities,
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
