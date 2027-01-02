"use client";
import { useState } from "react";
import Link from "next/link";
import type { BillingCycle, PlanConfig } from "@/lib/plans";
import { CycleToggle, PlanCard } from "./plan-cards";

export default function PublicPricing({ config, account }: { config: PlanConfig; account: "guest" | "student" | "admin" }) {
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const href = account === "guest" ? "/sign-up" : account === "student" ? "/subscription" : "/admin/plans";

  return (
    <>
      <CycleToggle config={config} cycle={cycle} onChange={setCycle} />
      <div className="plan-grid">
        {config.plans.map((plan) => {
          let label = plan.id === "free" ? "Create free account" : `Get started with ${plan.name}`;
          if (account === "student") label = "View in my account";
          if (account === "admin") label = "Edit plans";
          return (
            <PlanCard
              key={plan.id}
              plan={plan}
              currency={config.currency}
              cycle={cycle}
              action={
                <Link href={href} className={`btn full ${plan.badge ? "btn-primary" : "btn-light"}`}>
                  {label}
                </Link>
              }
            />
          );
        })}
      </div>
    </>
  );
}
