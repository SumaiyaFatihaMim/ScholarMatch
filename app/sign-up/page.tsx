import AuthForm from "@/components/auth/auth-form";
import {redirect} from "next/navigation";

export default async function SignUpPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const params=await searchParams;
  if(params.password!==undefined||params.confirmPassword!==undefined)redirect("/sign-up");
  const code=Array.isArray(params.error)?params.error[0]:params.error;
  const errorMap:Record<string,string>={
    name:"Name must be between 2 and 100 characters.",
    email:"Enter a valid email address.",
    password:"Password must be between 8 and 128 characters.",
    mismatch:"Passwords do not match.",
    exists:"An account with this email already exists. Sign in instead.",
    "admin-disabled":"Administrator accounts cannot be self-registered. Sign in under Admin login.",
    oauth:"Google sign-in could not be completed. Confirm Google OAuth is enabled in Supabase and try again.",
    service:"Could not create your account. Check the PostgreSQL configuration and try again.",
  };
  const initialError=code?errorMap[code]||"":"";
  return <AuthForm mode="signup" initialError={initialError}/>;
}
