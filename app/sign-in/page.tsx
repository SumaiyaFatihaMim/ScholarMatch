import AuthForm from "@/components/auth/auth-form";
import {redirect} from "next/navigation";

export default async function SignInPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const params=await searchParams;
  if(params.password!==undefined)redirect("/sign-in");
  const code=Array.isArray(params.error)?params.error[0]:params.error;
  const roleParam=Array.isArray(params.role)?params.role[0]:params.role;
  const initialRole=roleParam==="admin"?"admin":"student";
  const errorMap:Record<string,string>={
    invalid:"Email or password is incorrect.",
    "admin-required":"This account does not have administrator access. Switch to Student login.",
    "student-required":"Administrator accounts must sign in using the Admin tab.",
    "admin-oauth":"Administrators must sign in with email and password on the Admin tab.",
    oauth:"Google sign-in could not be completed. Confirm Google OAuth is enabled in Supabase and try again.",
    service:"Could not sign in. Check the PostgreSQL configuration and try again.",
  };
  const initialError=code?errorMap[code]||"":"";
  return <AuthForm mode="signin" initialRole={initialRole} initialError={initialError}/>;
}
