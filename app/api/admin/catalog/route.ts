import {NextResponse} from "next/server";
import type {Opportunity,Professor} from "@/lib/data";
import {getAuthenticatedUser} from "@/lib/auth";
import {getPlatformCatalog,savePlatformCatalog} from "@/lib/catalog";

export const runtime="nodejs";
const isRecord=(value:unknown):value is Record<string,unknown>=>Boolean(value)&&typeof value==="object"&&!Array.isArray(value);
const isStringList=(value:unknown):value is string[]=>Array.isArray(value)&&value.length<=50&&value.every(item=>typeof item==="string"&&item.length<=200);

function isSafeOptionalUrl(value:unknown):boolean{
  if(value===undefined||value===null||value==="")return true;
  if(typeof value!=="string"||value.length>1000)return false;
  try{
    const parsed=new URL(value);
    return parsed.protocol==="https:"||parsed.protocol==="http:";
  }catch{
    return false;
  }
}

function isOptionalString(value:unknown,max:number):boolean{
  return value===undefined||value===null||(typeof value==="string"&&value.length<=max);
}

function validOpportunity(value:unknown):value is Opportunity{
  if(!isRecord(value))return false;
  return typeof value.id==="string"&&value.id.length>0&&value.id.length<=120
    &&typeof value.title==="string"&&value.title.trim().length>0&&value.title.length<=250
    &&typeof value.organization==="string"&&value.organization.length<=250
    &&typeof value.country==="string"&&value.country.length<=100
    &&isOptionalString(value.city,120)
    &&isOptionalString(value.department,300)
    &&typeof value.type==="string"&&value.type.length<=100
    &&isOptionalString(value.opportunityKind,100)
    &&typeof value.area==="string"&&value.area.length<=200
    &&(value.researchFields===undefined||isStringList(value.researchFields))
    &&isOptionalString(value.euFundingProgramme,200)
    &&isOptionalString(value.fundingAmount,120)
    &&isOptionalString(value.careerStage,120)
    &&(value.offersCount===undefined||value.offersCount===null||(typeof value.offersCount==="number"&&Number.isFinite(value.offersCount)&&value.offersCount>=0&&value.offersCount<=1000))
    &&isOptionalString(value.postedAt,100)
    &&(value.gpaMin===null||(typeof value.gpaMin==="number"&&Number.isFinite(value.gpaMin)&&value.gpaMin>=0&&value.gpaMin<=100))
    &&(value.ieltsMin===null||(typeof value.ieltsMin==="number"&&Number.isFinite(value.ieltsMin)&&value.ieltsMin>=0&&value.ieltsMin<=9))
    &&isStringList(value.skills)
    &&typeof value.funded==="boolean"
    &&typeof value.description==="string"&&value.description.length<=5000
    &&isSafeOptionalUrl(value.url)
    &&isOptionalString(value.deadline,100)
    &&(value.source===undefined||value.source==="euraxess"||value.source==="curated"||value.source==="sample");
}

function validProfessor(value:unknown):value is Professor{
  if(!isRecord(value))return false;
  return typeof value.id==="string"&&value.id.length<=500&&typeof value.name==="string"&&value.name.length<=200
    &&typeof value.institution==="string"&&value.institution.length<=300&&typeof value.country==="string"&&value.country.length<=100
    &&isStringList(value.topics)&&typeof value.paper==="string"&&value.paper.length<=1000&&typeof value.url==="string"&&value.url.length<=1000
    &&(value.source==="sample"||value.source==="openalex"||value.source==="scholar"||value.source==="curated")&&value.accepting==="Unknown";
}

export async function GET(){
  const user=await getAuthenticatedUser();
  if(!user?.isAdmin)return NextResponse.json({error:"Administrator access is required."},{status:403});
  try{return NextResponse.json(await getPlatformCatalog());}
  catch(error){
    console.error("Could not load admin catalog",error);
    return NextResponse.json({error:"Could not load the catalog. Try again."},{status:503});
  }
}

export async function PUT(request:Request){
  const user=await getAuthenticatedUser();
  if(!user?.isAdmin)return NextResponse.json({error:"Administrator access is required."},{status:403});
  let body:unknown;
  try{body=await request.json();}catch{return NextResponse.json({error:"Catalog data must be valid JSON."},{status:400});}
  if(!isRecord(body)||!Array.isArray(body.opportunities)||!Array.isArray(body.professors)
    ||body.opportunities.length>500||body.professors.length>500
    ||!body.opportunities.every(validOpportunity)||!body.professors.every(validProfessor)){
    return NextResponse.json({error:"The catalog has invalid or incomplete entries."},{status:400});
  }
  const opportunityIds=(body.opportunities as Opportunity[]).map(item=>item.id);
  const professorIds=(body.professors as Professor[]).map(item=>item.id);
  if(new Set(opportunityIds).size!==opportunityIds.length||new Set(professorIds).size!==professorIds.length){
    return NextResponse.json({error:"Catalog IDs must be unique."},{status:400});
  }
  try{
    await savePlatformCatalog({opportunities:body.opportunities as Opportunity[],professors:body.professors as Professor[]});
    return NextResponse.json({saved:true});
  }catch(error){
    console.error("Could not save admin catalog",error);
    return NextResponse.json({error:"Could not save the catalog. Try again."},{status:503});
  }
}
