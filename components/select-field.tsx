"use client";
import {useEffect,useId,useLayoutEffect,useRef,useState,type KeyboardEvent,type ReactNode} from "react";
import {Check,ChevronDown} from "lucide-react";

export type SelectOption<T extends string|number>={value:T;label:string;hint?:string};

type SelectFieldProps<T extends string|number>={
  /** Visible label. Use ariaLabel instead where the control stands alone. */
  label?:string;
  ariaLabel?:string;
  value:T;
  options:readonly SelectOption<T>[];
  onChange:(value:T)=>void;
  icon?:ReactNode;
  size?:"default"|"small";
  className?:string;
};

const GAP=6;
const MAX_HEIGHT=280;

export default function SelectField<T extends string|number>({label,ariaLabel,value,options,onChange,icon,size="default",className=""}:SelectFieldProps<T>){
  const id=useId();
  const [open,setOpen]=useState(false);
  const [active,setActive]=useState(0);
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const list=useRef<HTMLDivElement>(null);
  const typed=useRef({text:"",at:0});
  const selected=options.find(option=>option.value===value);

  function show(){
    setActive(Math.max(0,options.findIndex(option=>option.value===value)));
    setOpen(true);
    trigger.current?.focus(); // Safari does not focus a clicked button.
  }

  function choose(index:number){
    const option=options[index];
    setOpen(false);
    if(option&&option.value!==value)onChange(option.value);
  }

  // The top layer keeps the menu from being clipped by scrolling panels.
  useLayoutEffect(()=>{
    const menu=list.current;
    const button=trigger.current;
    if(!open||!menu||!button)return;
    menu.showPopover?.();
    const rect=button.getBoundingClientRect();
    menu.style.minWidth=`${rect.width}px`;
    const below=window.innerHeight-rect.bottom-GAP*2;
    const above=rect.top-GAP*2;
    const wanted=Math.min(menu.scrollHeight+2,MAX_HEIGHT);
    const openUp=below<wanted&&above>below;
    const height=Math.min(wanted,openUp?above:below);
    menu.style.maxHeight=`${height}px`;
    menu.style.top=`${openUp?rect.top-GAP-height:rect.bottom+GAP}px`;
    menu.style.left=`${Math.max(8,Math.min(rect.left,window.innerWidth-menu.offsetWidth-8))}px`;
  },[open]);

  useEffect(()=>{
    if(!open)return;
    const closeOutside=(event:Event)=>{
      if(!(event.target instanceof Node)||!root.current?.contains(event.target))setOpen(false);
    };
    const close=()=>setOpen(false);
    document.addEventListener("pointerdown",closeOutside);
    document.addEventListener("scroll",closeOutside,true);
    window.addEventListener("resize",close);
    return ()=>{
      document.removeEventListener("pointerdown",closeOutside);
      document.removeEventListener("scroll",closeOutside,true);
      window.removeEventListener("resize",close);
    };
  },[open]);

  useLayoutEffect(()=>{
    const menu=list.current;
    const item=menu?.children[active] as HTMLElement|undefined;
    if(!open||!menu||!item)return;
    if(item.offsetTop<menu.scrollTop)menu.scrollTop=item.offsetTop-5;
    else if(item.offsetTop+item.offsetHeight>menu.scrollTop+menu.clientHeight)menu.scrollTop=item.offsetTop+item.offsetHeight-menu.clientHeight+5;
  },[open,active]);

  function onKeyDown(event:KeyboardEvent){
    if(event.ctrlKey||event.metaKey||event.altKey)return;
    const {key}=event;
    const last=options.length-1;
    const now=Date.now();
    const typing=key.length===1&&(key!==" "||(typed.current.text!==""&&now-typed.current.at<600));
    if(typing){
      event.preventDefault();
      const text=(now-typed.current.at<600?typed.current.text:"")+key.toLowerCase();
      typed.current={text,at:now};
      const match=options.findIndex(option=>option.label.toLowerCase().startsWith(text));
      if(!open)show();
      if(match>=0)setActive(match);
      return;
    }
    if(!open){
      if(["ArrowDown","ArrowUp","Enter"," "].includes(key)){event.preventDefault();show();}
      return;
    }
    if(key==="Escape"){event.preventDefault();event.stopPropagation();setOpen(false);}
    else if(key==="Enter"||key===" "){event.preventDefault();choose(active);}
    else if(key==="ArrowDown"){event.preventDefault();setActive(Math.min(last,active+1));}
    else if(key==="ArrowUp"){event.preventDefault();setActive(Math.max(0,active-1));}
    else if(key==="Home"){event.preventDefault();setActive(0);}
    else if(key==="End"){event.preventDefault();setActive(last);}
  }

  const control=<div ref={root} className={`sf sf-${size} ${open?"is-open":""} ${className}`}>
    <button
      ref={trigger}
      type="button"
      role="combobox"
      className="sf-trigger"
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={`${id}-list`}
      aria-activedescendant={open?`${id}-${active}`:undefined}
      aria-labelledby={label?`${id}-label`:undefined}
      aria-label={label?undefined:ariaLabel}
      onClick={()=>open?setOpen(false):show()}
      onKeyDown={onKeyDown}
      onKeyUp={event=>{if(event.key===" ")event.preventDefault();}}
      onBlur={()=>setOpen(false)}
    >
      {icon&&<span className="sf-icon" aria-hidden="true">{icon}</span>}
      <span className={`sf-value ${value===""?"is-empty":""}`}>{selected?.label??String(value)}</span>
      <ChevronDown size={size==="small"?13:16} className="sf-chevron" aria-hidden="true"/>
    </button>
    {open&&<div ref={list} id={`${id}-list`} popover="manual" role="listbox" className="sf-menu" aria-labelledby={label?`${id}-label`:undefined} aria-label={label?undefined:ariaLabel} onMouseDown={event=>event.preventDefault()}>
      {options.map((option,index)=><div
        key={option.value}
        id={`${id}-${index}`}
        role="option"
        aria-selected={option.value===value}
        className={`sf-option ${index===active?"is-active":""}`}
        onMouseMove={()=>{if(index!==active)setActive(index);}}
        onClick={()=>choose(index)}
      >
        <span className="sf-option-text">{option.label}{option.hint&&<small>{option.hint}</small>}</span>
        {option.value===value&&<Check size={15} strokeWidth={2.6} aria-hidden="true"/>}
      </div>)}
    </div>}
  </div>;

  return label
    ?<div className="field"><span id={`${id}-label`} onClick={()=>trigger.current?.focus()}>{label}</span>{control}</div>
    :control;
}
