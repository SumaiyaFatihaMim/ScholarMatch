import {redirect} from "next/navigation";
import AdminPanel from "@/components/admin/admin-panel";
import {getAuthenticatedUser} from "@/lib/auth";

export default async function Page({
  searchParams,
}:{
  searchParams:Promise<Record<string,string|string[]|undefined>>;
}){
  const user=await getAuthenticatedUser();
  if(!user?.isAdmin)redirect("/dashboard");
  const params=await searchParams;
  const userId=Array.isArray(params.userId)?params.userId[0]:params.userId;
  return <AdminPanel currentUserId={user.id} section="users" initialUserId={userId||""}/>;
}
