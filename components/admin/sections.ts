import {Activity,Crown,Download,FileText,Globe,GraduationCap,Users} from "lucide-react";

export const adminSections=[
  {id:"overview" as const,label:"Overview",icon:Activity,href:"/admin"},
  {id:"users" as const,label:"Users",icon:Users,href:"/admin/users"},
  {id:"cvs" as const,label:"CVs",icon:FileText,href:"/admin/cvs"},
  {id:"professors" as const,label:"Professors",icon:GraduationCap,href:"/admin/professors"},
  {id:"plans" as const,label:"Plans",icon:Crown,href:"/admin/plans"},
  {id:"website" as const,label:"Website",icon:Globe,href:"/admin/website"},
  {id:"exports" as const,label:"Exports",icon:Download,href:"/admin/exports"},
];
