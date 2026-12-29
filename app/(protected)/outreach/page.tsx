import { Suspense } from "react";
import OutreachScreen from "@/components/scholarmatch/screens/outreach";

export default function Page() {
  return (
    <Suspense fallback={<div className="panel">Loading outreach studio...</div>}>
      <OutreachScreen />
    </Suspense>
  );
}
