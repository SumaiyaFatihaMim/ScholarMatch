import type { Metadata } from "next";
import OpportunitiesScreen from "@/components/scholarmatch/screens/explore";
import PublicOpportunitiesBrowser from "@/components/scholarmatch/screens/public-opportunities";
import { getOptionalAuthenticatedUser } from "@/lib/auth";
import { loadPublicOpportunities } from "@/lib/public-opportunities";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Opportunities | ScholarMatch",
  description:
    "Browse live university scholarships, fellowships, and funded Master's, PhD & Postdoc positions synced from EURAXESS.",
};

export default async function OpportunitiesPage() {
  const user = await getOptionalAuthenticatedUser();

  if (user && !user.isAdmin) {
    return <OpportunitiesScreen />;
  }

  const opportunities = await loadPublicOpportunities();
  return (
    <PublicOpportunitiesBrowser
      initialOpportunities={opportunities}
      isAdmin={Boolean(user?.isAdmin)}
    />
  );
}
