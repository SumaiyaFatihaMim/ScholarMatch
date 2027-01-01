import type { ReactNode } from "react";
import { ScholarMatchProvider } from "@/components/scholarmatch/provider";
import DashboardShell from "@/components/scholarmatch/dashboard-shell";
import { PublicFooter, PublicHeader } from "@/components/public/site-chrome";
import { getOptionalAuthenticatedUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function OpportunitiesLayout({ children }: { children: ReactNode }) {
  const user = await getOptionalAuthenticatedUser();

  if (user && !user.isAdmin) {
    return (
      <ScholarMatchProvider
        userId={user.id}
        userName={user.name}
        userEmail={user.email}
        isAdmin={user.isAdmin}
      >
        <DashboardShell userName={user.name} isAdmin={user.isAdmin}>
          {children}
        </DashboardShell>
      </ScholarMatchProvider>
    );
  }

  return (
    <div className="site-shell">
      <PublicHeader user={user} active="opportunities" />
      <main className="site-main">{children}</main>
      <PublicFooter user={user} />
    </div>
  );
}
