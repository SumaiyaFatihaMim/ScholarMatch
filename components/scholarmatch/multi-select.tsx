"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {Check,ChevronDown,Plus,Search,X} from "lucide-react";

type MultiSelectDropdownProps={
  id:string;
  label:string;
  placeholder:string;
  options:string[];
  selected:string[];
  onToggle:(value:string)=>void;
  onChange:(next:string[])=>void;
  profilePreset?:string[];
  profilePresetLabel?:string;
  allowCustom?:boolean;
  customPlaceholder?:string;
  required?:boolean;
  icon?:React.ReactNode;
};

export default function MultiSelectDropdown({
  id,
  label,
  placeholder,
  options,
  selected,
  onToggle,
  onChange,
  profilePreset,
  profilePresetLabel="Use profile",
  allowCustom=false,
  customPlaceholder="Add custom option...",
  required=false,
  icon,
}:MultiSelectDropdownProps){
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState("");
  const [customVal,setCustomVal]=useState("");
  const rootRef=useRef<HTMLDivElement>(null);

  useEffect(()=>{
    function handleOutside(event:MouseEvent){
      if(rootRef.current&&!rootRef.current.contains(event.target as Node)){
        setOpen(false);
      }
    }
    function handleEscape(event:KeyboardEvent){
      if(event.key==="Escape")setOpen(false);
    }
    document.addEventListener("mousedown",handleOutside);
    document.addEventListener("keydown",handleEscape);
    return ()=>{
      document.removeEventListener("mousedown",handleOutside);
      document.removeEventListener("keydown",handleEscape);
    };
  },[]);

  const allOptions=useMemo(()=>{
    const seen=new Set<string>();
    const list:string[]=[];
    for(const item of [...selected,...options]){
      const clean=item.trim();
      if(clean&&!seen.has(clean.toLowerCase())){
        seen.add(clean.toLowerCase());
        list.push(clean);
      }
    }
    return list;
  },[options,selected]);

  const filtered=useMemo(()=>{
    const q=query.trim().toLowerCase();
    if(!q)return allOptions;
    return allOptions.filter(item=>item.toLowerCase().includes(q));
  },[allOptions,query]);

  const summaryText=useMemo(()=>{
    if(selected.length===0)return placeholder;
    if(selected.length<=2)return selected.join(", ");
    return `${selected.slice(0,2).join(", ")} +${selected.length-2}`;
  },[selected,placeholder]);

  function addCustom(){
    const trimmed=customVal.trim();
    if(!trimmed)return;
    if(!selected.some(s=>s.toLowerCase()===trimmed.toLowerCase())){
      onChange([...selected,trimmed]);
    }
    setCustomVal("");
  }

  return (
    <div className={`ms-dropdown ${open?"is-open":""}`} ref={rootRef}>
      <button
        id={id}
        type="button"
        className={`ms-trigger ${selected.length>0?"has-value":""} ${required&&selected.length===0?"needs-input":""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={()=>setOpen(v=>!v)}
      >
        {icon&&<span className="ms-icon">{icon}</span>}
        <span className="ms-text">
          <span className="ms-label">{label}{required?" *":""}</span>
          <span className="ms-value">{summaryText}</span>
        </span>
        {selected.length>0&&<span className="ms-badge">{selected.length}</span>}
        <ChevronDown size={15} className={`ms-chevron ${open?"rotated":""}`}/>
      </button>

      {open&&(
        <div className="ms-popover" role="listbox" aria-multiselectable="true" aria-label={label}>
          <div className="ms-search-row">
            <Search size={14}/>
            <input
              type="text"
              value={query}
              placeholder={`Filter ${label.toLowerCase()}...`}
              onChange={e=>setQuery(e.target.value)}
            />
            {query&&<button type="button" className="ms-clear-inline" aria-label="Clear filter" onClick={()=>setQuery("")}><X size={13}/></button>}
          </div>

          <div className="ms-actions-row">
            {profilePreset&&profilePreset.length>0&&(
              <button
                type="button"
                className="ms-mini-btn"
                onClick={()=>onChange([...new Set(profilePreset)])}
              >
                {profilePresetLabel}
              </button>
            )}
            {selected.length>0&&(
              <button
                type="button"
                className="ms-mini-btn muted"
                onClick={()=>onChange([])}
              >
                Clear ({selected.length})
              </button>
            )}
          </div>

          <div className="ms-options">
            {filtered.length===0?(
              <div className="ms-empty">No matches</div>
            ):(
              filtered.map(opt=>{
                const checked=selected.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    role="option"
                    aria-selected={checked}
                    className={`ms-option ${checked?"selected":""}`}
                    onClick={()=>onToggle(opt)}
                  >
                    <span className={`ms-checkbox ${checked?"checked":""}`}>
                      {checked&&<Check size={11} strokeWidth={3}/>}
                    </span>
                    <span className="ms-option-label">{opt}</span>
                  </button>
                );
              })
            )}
          </div>

          {allowCustom&&(
            <div className="ms-custom-row">
              <input
                type="text"
                value={customVal}
                placeholder={customPlaceholder}
                onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();addCustom();}}}
                onChange={e=>setCustomVal(e.target.value)}
              />
              <button type="button" className="btn btn-small btn-light" onClick={addCustom}>
                <Plus size={13}/> Add
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
