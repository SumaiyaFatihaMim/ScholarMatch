import {NextResponse} from "next/server";
import type {PoolClient,QueryResultRow} from "pg";
import {authActionSuccessResponse,authErrorResponse,readAuthRequest} from "@/lib/auth-http";
import {getAuthenticatedUser,SESSION_COOKIE,updateAccountDetails,verifyPassword} from "@/lib/auth";
import {deleteStoredCvs} from "@/lib/cv-storage";
import {getPool,rollbackQuietly} from "@/lib/db";
import {checkRateLimit,getClientIp} from "@/lib/rate-limit";

export const runtime="nodejs";

interface DeleteRow extends QueryResultRow{
  id:string;
  email:string;
  password_hash:string;
  is_admin:boolean|number;
}

export async function POST(request:Request){
  const limit=checkRateLimit(`account:${getClientIp(request)}`,20,15*60*1000);
  if(!limit.allowed){
    return authErrorResponse(request,"/profile","rate-limit",`Too many requests. Try again in ${limit.retryAfterSeconds}s.`,429);
  }

  let body:unknown;
  try{
    body=await readAuthRequest(request);
  }catch{
    return authErrorResponse(request,"/profile","invalid","Enter valid account details.",400);
  }

  if(!body||typeof body!=="object")return authErrorResponse(request,"/profile","invalid","Enter valid account details.",400);
  const data=body as Record<string,unknown>;
  const name=typeof data.name==="string"?data.name.trim():"";
  const email=typeof data.email==="string"?data.email.trim().toLowerCase():"";
  const currentPassword=typeof data.currentPassword==="string"?data.currentPassword:"";
  if(name.length<2||name.length>100)return authErrorResponse(request,"/profile","name","Name must be between 2 and 100 characters.",400);
  if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return authErrorResponse(request,"/profile","email","Enter a valid email address.",400);
  if(currentPassword.length<1||currentPassword.length>128)return authErrorResponse(request,"/profile","current-password","Enter your current password to save account changes.",400);

  try{
    const user=await getAuthenticatedUser();
    if(!user)return authErrorResponse(request,"/profile","session","Your session expired. Sign in again.",401);
    const updated=await updateAccountDetails(user.id,name,email,currentPassword);
    if(!updated)return authErrorResponse(request,"/profile","current-password","Current password is incorrect.",401);
    return authActionSuccessResponse(request,"/profile",{user:updated});
  }catch(error){
    if(error&&typeof error==="object"&&"code" in error&&error.code==="23505"){
      return authErrorResponse(request,"/profile","exists","That email is already in use.",409);
    }
    console.error("Account profile update failed",error);
    return authErrorResponse(request,"/profile","service","Could not update your account. Try again.",503);
  }
}

export async function DELETE(request:Request){
  const user=await getAuthenticatedUser();
  if(!user)return NextResponse.json({error:"Please sign in again."},{status:401});

  let body:Record<string,unknown>={};
  try{
    const parsed=await request.json();
    if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed)){
      body=parsed as Record<string,unknown>;
    }
  }catch{
    return NextResponse.json({error:"Invalid confirmation payload."},{status:400});
  }

  const confirmText=typeof body.confirmText==="string"?body.confirmText.trim():"";
  const currentPassword=typeof body.currentPassword==="string"?body.currentPassword:"";
  const confirmEmail=typeof body.confirmEmail==="string"?body.confirmEmail.trim().toLowerCase():"";

  if(confirmText!=="DELETE"){
    return NextResponse.json({error:"Type DELETE to confirm permanent account removal."},{status:400});
  }

  const connection:PoolClient=await getPool().connect();
  try{
    await connection.query("BEGIN");
    const {rows}=await connection.query<DeleteRow>(
      "SELECT id,email,password_hash,is_admin FROM public.users WHERE id=$1 FOR UPDATE",
      [user.id],
    );
    const row=rows[0];
    if(!row){
      await connection.query("ROLLBACK");
      return NextResponse.json({error:"Account not found."},{status:404});
    }

    if(currentPassword){
      const ok=await verifyPassword(currentPassword,row.password_hash);
      if(!ok){
        await connection.query("ROLLBACK");
        return NextResponse.json({error:"Current password is incorrect."},{status:401});
      }
    }else if(confirmEmail!==row.email.trim().toLowerCase()){
      await connection.query("ROLLBACK");
      return NextResponse.json({error:"Enter your current password or your exact account email to confirm deletion."},{status:400});
    }

    if(Boolean(row.is_admin)){
      const admins=await connection.query<{id:string}>("SELECT id FROM public.users WHERE is_admin=TRUE FOR UPDATE");
      if(admins.rows.length<=1){
        await connection.query("ROLLBACK");
        return NextResponse.json({error:"The last administrator account cannot be deleted."},{status:409});
      }
    }

    await connection.query("DELETE FROM public.users WHERE id=$1",[user.id]);
    await deleteStoredCvs(user.id); // A failure rolls back, so no CV outlives its account.
    await connection.query("COMMIT");

    const response=NextResponse.json({deleted:true});
    response.cookies.set(SESSION_COOKIE,"",{
      httpOnly:true,
      secure:process.env.NODE_ENV==="production",
      sameSite:"lax",
      path:"/",
      maxAge:0,
    });
    return response;
  }catch(error){
    await rollbackQuietly(connection);
    console.error("Self-service account deletion failed",error);
    return NextResponse.json({error:"Could not delete your account. Try again."},{status:503});
  }finally{
    connection.release();
  }
}
