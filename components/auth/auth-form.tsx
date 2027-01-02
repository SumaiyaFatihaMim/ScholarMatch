"use client";
import {useState,type FormEvent} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {GraduationCap,LoaderCircle,Lock,ShieldCheck} from "lucide-react";
import PasswordField from "../password-field";

type LoginRole="student"|"admin";

export default function AuthForm({
  mode,
  initialError="",
  initialRole="student",
}:{
  mode:"signin"|"signup";
  initialError?:string;
  initialRole?:LoginRole;
}){
  const router=useRouter();
  const [role,setRole]=useState<LoginRole>(mode==="signin"?initialRole:"student");
  const [pending,setPending]=useState(false);
  const [error,setError]=useState(initialError);
  const isSignup=mode==="signup";
  const isAdminLogin=!isSignup&&role==="admin";

  function switchRole(next:LoginRole){
    if(next===role||pending)return;
    setRole(next);
    setError("");
    if(typeof window!=="undefined"){
      const url=new URL(window.location.href);
      if(next==="admin")url.searchParams.set("role","admin");
      else url.searchParams.delete("role");
      url.searchParams.delete("error");
      window.history.replaceState(null,"",`${url.pathname}${url.search}`);
    }
  }

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    setPending(true);
    setError("");
    const values=new FormData(event.currentTarget);
    const payload={
      name:String(values.get("name")||""),
      email:String(values.get("email")||""),
      password:String(values.get("password")||""),
      ...(isSignup?{confirmPassword:String(values.get("confirmPassword")||"")}:{role}),
    };
    if(isSignup&&payload.password!==String(values.get("confirmPassword")||"")){
      setError("Passwords do not match.");
      setPending(false);
      return;
    }
    try{
      const response=await fetch(`/api/auth/${isSignup?"signup":"signin"}`,{
        method:"POST",
        headers:{"content-type":"application/json"},
        body:JSON.stringify(payload),
      });
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"Authentication failed.");
      router.replace(result.user?.isAdmin===true?"/admin":"/dashboard");
      router.refresh();
    }catch(cause){
      setError(cause instanceof Error?cause.message:"Could not connect. Please try again.");
      setPending(false);
    }
  }

  return <main className="auth-page">
    <section className={`auth-card ${isAdminLogin?"is-admin-mode":""}`} aria-labelledby="auth-title">
      <Link href="/" className="auth-brand" aria-label="ScholarMatch home">
        <span className="auth-brand-mark"><GraduationCap size={24} strokeWidth={2.5}/></span>
        <span>Scholar<span>Match</span></span>
      </Link>

      {!isSignup&&(
        <div className="auth-role-slider" role="tablist" aria-label="Choose login type">
          <span className={`auth-role-thumb ${isAdminLogin?"is-admin":""}`} aria-hidden="true"/>
          <button
            type="button"
            role="tab"
            aria-selected={!isAdminLogin}
            className={`auth-role-tab ${!isAdminLogin?"active":""}`}
            onClick={()=>switchRole("student")}
          >
            <GraduationCap size={15} aria-hidden="true"/>
            <span>Student Login</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isAdminLogin}
            className={`auth-role-tab ${isAdminLogin?"active":""}`}
            onClick={()=>switchRole("admin")}
          >
            <ShieldCheck size={15} aria-hidden="true"/>
            <span>Admin Login</span>
          </button>
        </div>
      )}

      <div className="auth-heading">
        <div className="eyebrow">
          {isSignup?"STUDENT REGISTRATION":isAdminLogin?"ADMINISTRATION":"STUDENT ACCESS"}
        </div>
        <h1 id="auth-title">
          {isSignup?"Create your account":isAdminLogin?"Admin console sign in":"Sign in to ScholarMatch"}
        </h1>
        <p>
          {isSignup
            ?"Build a focused path to your research goals. Student accounts only."
            :isAdminLogin
              ?"Manage opportunities, student profiles, CVs, users, statistics, and exports."
              :"Continue where you left off on your research journey."}
        </p>
      </div>

      <form className="auth-form" method="post" action={`/api/auth/${isSignup?"signup":"signin"}`} onSubmit={submit}>
        {!isSignup&&<input type="hidden" name="role" value={role}/>}
        {isSignup&&<label className="auth-field">Full name
          <input name="name" type="text" autoComplete="name" minLength={2} maxLength={100} required/>
        </label>}
        <label className="auth-field">{isAdminLogin?"Admin email address":"Email address"}
          <input name="email" type="email" autoComplete="email" maxLength={254} placeholder={isAdminLogin?"Enter admin email":undefined} required/>
        </label>
        <PasswordField
          variant="auth"
          label="Password"
          name="password"
          autoComplete={isSignup?"new-password":"current-password"}
          minLength={isSignup?8:1}
          maxLength={128}
          required
          hint={isSignup?"Use at least 8 characters.":undefined}
        />
        {isSignup&&<PasswordField variant="auth" label="Confirm password" name="confirmPassword" autoComplete="new-password" minLength={8} maxLength={128} required/>}
        {error&&<p className="auth-error" role="alert">{error}</p>}
        <button className={`btn ${isAdminLogin?"auth-submit-admin":"btn-primary"} auth-submit`} type="submit" disabled={pending}>
          {pending&&<LoaderCircle size={16} className="spin"/>}
          {pending?"Please wait…":isSignup?"Create student account":isAdminLogin?"Sign in as Admin":"Sign in as Student"}
        </button>
      </form>

      {isAdminLogin?(
        <div className="auth-admin-note" role="note">
          <Lock size={14} aria-hidden="true"/>
          <span>Admin registration is disabled. Only authorized administrator accounts can sign in here.</span>
        </div>
      ):(
        <>
          <p style={{textAlign:"center",fontSize:12,color:"#8b98ac",margin:"14px 0"}}>or</p>
          <a
            href="/api/auth/google"
            className="btn btn-light auth-submit"
            style={{display:"flex",alignItems:"center",justifyContent:"center",gap:10,textDecoration:"none"}}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continue with Google
          </a>
          <p className="auth-switch">
            {isSignup?"Already have an account?":"New student on ScholarMatch?"}{" "}
            <Link href={isSignup?"/sign-in":"/sign-up"}>{isSignup?"Sign in":"Create an account"}</Link>
          </p>
          {isSignup&&(
            <p className="auth-switch" style={{marginTop:8,fontSize:10.5,color:"#98a3b5"}}>
              Administrators do not register here.{" "}
              <Link href="/sign-in?role=admin" style={{color:"#475569"}}>Go to Admin login</Link>
            </p>
          )}
        </>
      )}

      <p className="auth-security">
        Your account is secured with a private server-side session.{" "}
        <Link href="/privacy" style={{color:"#365ee8",textDecoration:"underline"}}>Privacy Policy</Link>
        {" · "}
        <Link href="/terms" style={{color:"#365ee8",textDecoration:"underline"}}>Terms</Link>
      </p>
    </section>
  </main>;
}
