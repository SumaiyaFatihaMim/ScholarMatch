import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPlatformCatalog, savePlatformCatalog } from "@/lib/catalog";
import { discoverLiveOpportunities } from "@/lib/euraxess";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`opportunities-discover:${ip}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many refresh requests. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const user = await getAuthenticatedUser();
  const sp = request.nextUrl.searchParams;
  const q = sp.get("q")?.trim().slice(0, 120) || "";
  const country = sp.get("country")?.trim().slice(0, 80) || "";
  const degree = sp.get("degree")?.trim().slice(0, 40) || "";
  const field = sp.get("field")?.trim().slice(0, 80) || "";
  const pageRaw = Number(sp.get("page") || "0");
  const page = Number.isFinite(pageRaw) && pageRaw >= 0 ? Math.min(20, Math.floor(pageRaw)) : 0;
  const sync = sp.get("sync") === "1";

  const hasFilters = Boolean(
    q ||
      (country && country.toLowerCase() !== "all countries") ||
      (degree && degree.toLowerCase() !== "all degrees") ||
      (field && field.toLowerCase() !== "all fields"),
  );

  try {
    const result = await discoverLiveOpportunities({
      q,
      country,
      degree,
      field,
      page,
      forceRefresh: sync && !hasFilters && page === 0,
    });

    if (!result.opportunities.length && !hasFilters && page === 0) {
      return NextResponse.json(
        { error: "Live EURAXESS listings are temporarily unavailable." },
        { status: 502 },
      );
    }

    if (user && sync && !hasFilters && page === 0 && result.opportunities.length) {
      const current = await getPlatformCatalog();
      const existingNonEuraxess = current.opportunities.filter((o) => o.source !== "euraxess");
      const merged = [...result.opportunities, ...existingNonEuraxess].slice(0, 250);
      await savePlatformCatalog({ opportunities: merged, professors: current.professors });
      return NextResponse.json({
        opportunities: merged,
        hasMore: result.hasMore,
        page: result.page,
        fetchedAt: new Date().toISOString(),
        source: "euraxess",
      });
    }

    return NextResponse.json({
      opportunities: result.opportunities,
      hasMore: result.hasMore,
      page: result.page,
      fetchedAt: new Date().toISOString(),
      source: "euraxess",
    });
  } catch (error) {
    console.error("Failed to fetch live opportunities", error);
    return NextResponse.json({ error: "Could not fetch live opportunities right now." }, { status: 502 });
  }
}
