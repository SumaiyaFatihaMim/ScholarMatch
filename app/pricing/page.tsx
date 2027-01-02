import type { Metadata } from "next";
import PublicPricing from "@/components/plans/public-pricing";
import { PublicFooter, PublicHeader } from "@/components/public/site-chrome";
import { getOptionalAuthenticatedUser } from "@/lib/auth";
import { getPlanConfig } from "@/lib/subscriptions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pricing | ScholarMatch",
  description: "Compare ScholarMatch plans for graduate applicants.",
};

export default async function PricingPage() {
  const [user, config] = await Promise.all([getOptionalAuthenticatedUser(), getPlanConfig()]);

  return (
    <div className="site-shell">
      <PublicHeader user={user} active="pricing" />
      <main className="site-main site-container site-section">
        <div className="plan-intro">
          <h1>Pick the plan that fits your application season</h1>
          <p>Start free. Upgrade when you need more AI help, Scholar matching, or daily outreach.</p>
        </div>
        <PublicPricing config={config} account={!user ? "guest" : user.isAdmin ? "admin" : "student"} />
        <div className="plan-faq">
          <div>
            <h2>What is an AI credit?</h2>
            <p>One email draft, SOP or CV review, CV extraction, scholar suggestion, or reply classification. Failed requests are not counted.</p>
          </div>
          <div>
            <h2>How do upgrades work?</h2>
            <p>Request a plan from your account. An administrator confirms it, and your new limits start right away.</p>
          </div>
          <div>
            <h2>Will it renew by itself?</h2>
            <p>No. When a paid period ends, your account returns to {config.plans[0].name} and your data stays in place.</p>
          </div>
        </div>
      </main>
      <PublicFooter user={user} />
    </div>
  );
}
