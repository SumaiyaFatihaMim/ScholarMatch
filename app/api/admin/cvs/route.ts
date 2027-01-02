import {NextResponse} from "next/server";
import type {QueryResultRow} from "pg";
import {decodeWorkspace,hasMeaningfulProfile} from "@/lib/admin-stats";
import {getAuthenticatedUser} from "@/lib/auth";
import {isCvStorageConfigured,listAllStoredCvMap} from "@/lib/cv-storage";
import type {Profile,Store} from "@/lib/data";
import {getPool} from "@/lib/db";

export const runtime="nodejs";

interface CvRow extends QueryResultRow{
  id:string;
  name:string;
  email:string;
  is_admin:boolean;
  created_at:Date|string;
  data_json:Store|string|null;
}

export async function GET(){
  const admin=await getAuthenticatedUser();
  if(!admin?.isAdmin)return NextResponse.json({error:"Administrator access is required."},{status:403});
  try{
    const cvStorageConfigured=isCvStorageConfigured();
    const [{rows},cvMap]=await Promise.all([
      getPool().query<CvRow>(
        `SELECT u.id,u.name,u.email,u.is_admin,u.created_at,w.data_json
         FROM users u LEFT JOIN user_workspaces w ON w.user_id=u.id
         ORDER BY u.created_at DESC,u.id DESC`,
      ),
      listAllStoredCvMap(),
    ]);
    const profiles=rows.map(row=>{
      const workspace=decodeWorkspace(row.data_json);
      const profile=workspace?.profile as Profile|undefined;
      return {
        id:row.id,
        accountName:row.name,
        accountEmail:row.email,
        isAdmin:Boolean(row.is_admin),
        createdAt:row.created_at,
        profile,
        hasProfile:hasMeaningfulProfile(profile),
        trackedCount:workspace?.tracked.length||0,
        outreachCount:workspace?.recipients.length||0,
        cvFile:cvMap.get(row.id)||null,
      };
    });
    return NextResponse.json({profiles,cvStorageConfigured},{headers:{"Cache-Control":"no-store"}});
  }catch(error){
    console.error("Could not load saved CV profiles",error);
    return NextResponse.json({error:"Could not load saved CV profiles. Try again."},{status:503});
  }
}
