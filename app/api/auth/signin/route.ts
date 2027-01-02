import {authenticateUser,DEFAULT_ADMIN_EMAIL,ensureDefaultAdmin} from "@/lib/auth";
import {authErrorResponse,authSuccessResponse,readAuthRequest} from "@/lib/auth-http";
import {checkRateLimit,getClientIp} from "@/lib/rate-limit";

export const runtime="nodejs";

export async function POST(request:Request){
  const limit=checkRateLimit(`signin:${getClientIp(request)}`,20,15*60*1000);
  if(!limit.allowed){
    return authErrorResponse(request,"/sign-in","rate-limit",`Too many sign-in attempts. Try again in ${limit.retryAfterSeconds}s.`,429);
  }

  let body:unknown;
  try{
    body=await readAuthRequest(request);
  }catch{
    return authErrorResponse(request,"/sign-in","invalid","Enter valid sign-in details.",400);
  }

  if(!body||typeof body!=="object")return authErrorResponse(request,"/sign-in","invalid","Enter valid sign-in details.",400);
  const data=body as Record<string,unknown>;
  const rawRole=typeof data.role==="string"?data.role.trim().toLowerCase():"";
  const expectedRole=rawRole==="admin"?"admin":rawRole==="student"?"student":undefined;
  const errorDest=expectedRole==="admin"?"/sign-in?role=admin":"/sign-in";
  const email=typeof data.email==="string"?data.email.trim().toLowerCase():"";
  const password=typeof data.password==="string"?data.password:"";
  if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<1||password.length>128){
    return authErrorResponse(request,errorDest,"invalid","Email or password is incorrect.",401);
  }

  try{
    if(expectedRole==="admin"||email===DEFAULT_ADMIN_EMAIL){
      await ensureDefaultAdmin();
    }
    const result=await authenticateUser(email,password,expectedRole);
    if(!result.ok){
      if(result.reason==="admin-required"){
        return authErrorResponse(request,"/sign-in?role=admin","admin-required","This account does not have administrator access. Switch to Student login.",403);
      }
      if(result.reason==="student-required"){
        return authErrorResponse(request,"/sign-in","student-required","Administrator accounts must sign in using the Admin tab.",403);
      }
      return authErrorResponse(request,errorDest,"invalid","Email or password is incorrect.",401);
    }
    return authSuccessResponse(request,result.user,result.token,result.user.isAdmin?"/admin":"/dashboard");
  }catch(error){
    console.error("Account sign-in failed",error);
    return authErrorResponse(request,errorDest,"service","Could not sign in. Check the PostgreSQL configuration and try again.",503);
  }
}
