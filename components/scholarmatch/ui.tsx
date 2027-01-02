"use client";
import type React from "react";
import {LayoutDashboard,User,Compass,GraduationCap,Mail,ClipboardCheck,Crown,Settings2} from "lucide-react";
import type {View,Stage} from "@/lib/data";
export type Nav = {id:View;label:string;icon:typeof LayoutDashboard;group?:string};
export const nav:Nav[]=[
  {id:"overview",label:"Overview",icon:LayoutDashboard},
  {id:"explore",label:"Opportunities",icon:Compass},
  {id:"recommendations",label:"Scholars",icon:GraduationCap},
  {id:"outreach",label:"Outreach",icon:Mail},
  {id:"tracker",label:"Tracker",icon:ClipboardCheck},
  {id:"profile",label:"My Profile",icon:User},
  {id:"subscription",label:"Plans",icon:Crown},
  {id:"settings",label:"Settings",icon:Settings2},
];
export const stages:Stage[]=["Interested","Preparing","Applied","Interview","Result"];
export const stageLabel=(stage:Stage)=>stage==="Interested"?"Saved":stage;
export const first=(s:string)=>s.split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase();
export const asList=(s:string)=>s.split(",").map(x=>x.trim()).filter(Boolean);
export const safeURL=(s:string)=>s.startsWith("https://")||s.startsWith("http://")?s:"";
export const professorSlug=(id:string)=>{
  const openalexMatch=id.match(/^https?:\/\/openalex\.org\/(A\d+)$/i);
  return openalexMatch?openalexMatch[1]:id;
};
export const professorHref=(id:string)=>`/professors/${encodeURIComponent(professorSlug(id))}`;
export const professorOutreachHref=(id:string,autoDraft=false)=>`/outreach?professor=${encodeURIComponent(professorSlug(id))}${autoDraft?"&autoDraft=1":""}`;
export const fmt=(n:number)=>Number.isFinite(n)?n.toFixed(1):"-";

export function Ring({value,size=104}:{value:number;size?:number}){
  const r=44,c=2*Math.PI*r;
  return <div className="ring" style={{width:size,height:size}}>
    <svg viewBox="0 0 112 112" aria-label={`${value}%`} role="img">
      <circle cx="56" cy="56" r={r} stroke="#e8edf5" strokeWidth="9" fill="none"/>
      <circle cx="56" cy="56" r={r} stroke="#315ce6" strokeWidth="9" strokeLinecap="round" fill="none" strokeDasharray={`${(value/100)*c} ${c}`} transform="rotate(-90 56 56)"/>
    </svg>
    <div className="ring-number"><strong>{value}%</strong><span>Complete</span></div>
  </div>
}
export function ScoreBar({value,max,label}:{value:number;max:number;label:string}){
  return <div className="score-bar"><div className="score-bar-top"><span>{label}</span><strong>{value}/{max}</strong></div><div className="score-track"><span style={{width:`${Math.min(100,value/max*100)}%`}}/></div></div>;
}
export function Empty({icon:Icon,title,detail,action}:{icon:typeof Mail;title:string;detail:string;action?:React.ReactNode}){
  return <div className="empty"><div className="empty-icon"><Icon size={25}/></div><h3>{title}</h3><p>{detail}</p>{action}</div>
}

export const degreeOptions=[
  {value:"Master's",label:"Master's",hint:"MSc, MA, MEng"},
  {value:"PhD",label:"PhD",hint:"Doctoral research"},
] as const;
export const currentDegreeOptions=[
  {value:"",label:"Select degree"},
  {value:"Bachelor's",label:"Bachelor's",hint:"BSc, BA, BEng"},
  ...degreeOptions,
] as const;
export const gpaScaleOptions=[
  {value:4,label:"4.0"},
  {value:5,label:"5.0"},
  {value:10,label:"10.0"},
  {value:100,label:"100"},
];
