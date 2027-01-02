import type { Metadata } from "next";
import OpportunityDetail from "@/components/scholarmatch/screens/opportunity-detail";
import PublicOpportunityDetail from "@/components/scholarmatch/screens/public-opportunity-detail";
import { getOptionalAuthenticatedUser } from "@/lib/auth";
import { loadPublicOpportunities } from "@/lib/public-opportunities";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Opportunity Detail | ScholarMatch",
  description: "View full university opportunity details, research fields, EU funding programme, and application links.",
};

export default async function OpportunityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const user = await getOptionalAuthenticatedUser();

  if (user && !user.isAdmin) {
    return <OpportunityDetail id={decodedId} />;
  }

  const items = await loadPublicOpportunities();
  const item = items.find((o) => o.id === decodedId) ?? null;
  return <PublicOpportunityDetail item={item} />;
}
