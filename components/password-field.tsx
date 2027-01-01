"use client";
import {useId,useState,type InputHTMLAttributes} from "react";
import {Eye,EyeOff} from "lucide-react";

type PasswordFieldProps=Omit<InputHTMLAttributes<HTMLInputElement>,"id"|"type"|"className">&{
  label:string;
  hint?:string;
  variant?:"auth"|"form";
};

export default function PasswordField({label,hint,variant="form",...inputProps}:PasswordFieldProps){
  const id=useId();
  const [visible,setVisible]=useState(false);
  const Icon=visible?EyeOff:Eye;
  return <div className={variant==="auth"?"auth-field":"field"}>
    <label htmlFor={id}>{label}</label>
    <div className="password-input">
      <input autoCapitalize="none" autoCorrect="off" spellCheck={false} {...inputProps} id={id} type={visible?"text":"password"} className={variant==="form"?"form-control":undefined} aria-describedby={hint?`${id}-hint`:undefined}/>
      <button type="button" aria-label={`${visible?"Hide":"Show"} password: ${label}`} aria-controls={id} onClick={()=>setVisible(value=>!value)}>
        <Icon size={18} aria-hidden="true"/>
      </button>
    </div>
    {hint&&<small id={`${id}-hint`}>{hint}</small>}
  </div>;
}
