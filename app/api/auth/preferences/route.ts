import {NextResponse} from "next/server";
import type {QueryResultRow} from "pg";
import {getAuthenticatedUser} from "@/lib/auth";
import {getPool} from "@/lib/db";
import {getDailySendLimit} from "@/lib/subscriptions";

export const runtime="nodejs";

interface PrefRow extends QueryResultRow{
  consent_accepted_at:string|Date|null;
  retention_days:number;
  daily_send_cap:number;
}

const ALLOWED_RETENTION=[30,90,180,365,730];

export async function GET(){
  const user=await getAuthenticatedUser();
  if(!user)return NextResponse.json({error:"Please sign in again."},{status:401});

  try{
    const [{rows},maxDailySends]=await Promise.all([
      getPool().query<PrefRow>(
        "SELECT consent_accepted_at,retention_days,daily_send_cap FROM public.user_preferences WHERE user_id=$1 LIMIT 1",
        [user.id],
      ),
      getDailySendLimit(user.id),
    ]);
    const row=rows[0];
    return NextResponse.json({
      consentAccepted:Boolean(row?.consent_accepted_at),
      consentAcceptedAt:row?.consent_accepted_at?new Date(row.consent_accepted_at).toISOString():null,
      retentionDays:row?.retention_days??365,
      dailySendCap:Math.min(maxDailySends,row?.daily_send_cap??10),
      maxDailySends,
    });
  }catch(error){
    console.error("Failed to load user preferences:",error);
    return NextResponse.json({error:"Could not load preferences."},{status:503});
  }
}

export async function PUT(request:Request){
  const user=await getAuthenticatedUser();
  if(!user)return NextResponse.json({error:"Please sign in again."},{status:401});

  let body:Record<string,unknown>;
  try{
    const parsed=await request.json();
    if(!parsed||typeof parsed!=="object"||Array.isArray(parsed)){
      return NextResponse.json({error:"Invalid preferences payload."},{status:400});
    }
    body=parsed as Record<string,unknown>;
  }catch{
    return NextResponse.json({error:"Request body must be valid JSON."},{status:400});
  }

  const consentAccepted=body.consentAccepted===true;
  const retentionRaw=typeof body.retentionDays==="number"?Math.round(body.retentionDays):365;
  const retentionDays=ALLOWED_RETENTION.includes(retentionRaw)?retentionRaw:365;
  const capRaw=typeof body.dailySendCap==="number"?Math.round(body.dailySendCap):10;

  try{
    const dailySendCap=Math.max(1,Math.min(await getDailySendLimit(user.id),capRaw));
    await getPool().query(
      `INSERT INTO public.user_preferences (user_id,consent_accepted_at,retention_days,daily_send_cap)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (user_id) DO UPDATE SET
         consent_accepted_at=CASE WHEN $5 THEN COALESCE(public.user_preferences.consent_accepted_at,CURRENT_TIMESTAMP) ELSE NULL END,
         retention_days=EXCLUDED.retention_days,
         daily_send_cap=EXCLUDED.daily_send_cap,
         updated_at=CURRENT_TIMESTAMP`,
      [user.id,consentAccepted?new Date():null,retentionDays,dailySendCap,consentAccepted],
    );
    return NextResponse.json({
      saved:true,
      consentAccepted,
      retentionDays,
      dailySendCap,
    });
  }catch(error){
    console.error("Failed to save user preferences:",error);
    return NextResponse.json({error:"Could not save preferences."},{status:503});
  }
}
