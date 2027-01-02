import {redirect} from "next/navigation";
import PlanManager from "@/components/admin/plan-manager";
import {getAuthenticatedUser} from "@/lib/auth";

export default async function Page(){
  const user=await getAuthenticatedUser();
  if(!user?.isAdmin)redirect("/dashboard");
  return <PlanManager/>;
}
