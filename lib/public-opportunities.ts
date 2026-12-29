import "server-only";
import type { Opportunity } from "@/lib/data";
import { getPlatformCatalog } from "@/lib/catalog";
import { fetchLiveOpportunities } from "@/lib/euraxess";

let fallbackCache: { items: Opportunity[]; fetchedAt: number } | null = null;
const FALLBACK_TTL_MS = 5 * 60 * 1000;

/**
 * Loads public research opportunities from the platform catalog with a safe
 * live EURAXESS fallback so unauthenticated pages never fail when DB is unavailable.
 */
export async function loadPublicOpportunities(): Promise<Opportunity[]> {
  if (process.env.DATABASE_URL) {
    try {
      const catalog = await getPlatformCatalog();
      if (catalog.opportunities.length > 0) {
        return catalog.opportunities;
      }
    } catch (error) {
      console.error("Public opportunities catalog read failed, falling back to EURAXESS", error);
    }
  }

  if (fallbackCache && Date.now() - fallbackCache.fetchedAt < FALLBACK_TTL_MS) {
    return fallbackCache.items;
  }

  try {
    const live = await fetchLiveOpportunities(2);
    if (live.length > 0) {
      fallbackCache = { items: live, fetchedAt: Date.now() };
    }
    return live;
  } catch (error) {
    console.error("Public EURAXESS fallback fetch failed", error);
    return fallbackCache?.items ?? [];
  }
}
