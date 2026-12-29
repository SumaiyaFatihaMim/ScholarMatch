import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPlatformCatalog, savePlatformCatalog } from "@/lib/catalog";
import { fetchLiveOpportunities } from "@/lib/euraxess";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`opportunities-discover:${ip}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many refresh requests. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const user = await getAuthenticatedUser();
  const q = request.nextUrl.searchParams.get("q")?.trim().slice(0, 120) || "";
  const sync = request.nextUrl.searchParams.get("sync") === "1";

  try {
    const live = await fetchLiveOpportunities(2, q);
    if (!live.length && !q) {
      return NextResponse.json(
        { error: "Live EURAXESS listings are temporarily unavailable." },
        { status: 502 },
      );
    }

    if (user && sync && !q && live.length) {
      const current = await getPlatformCatalog();
      const existingNonEuraxess = current.opportunities.filter((o) => o.source !== "euraxess");
      const merged = [...live, ...existingNonEuraxess].slice(0, 200);
      await savePlatformCatalog({ opportunities: merged, professors: current.professors });
      return NextResponse.json({
        opportunities: merged,
        fetchedAt: new Date().toISOString(),
        source: "euraxess",
      });
    }

    return NextResponse.json({
      opportunities: live,
      fetchedAt: new Date().toISOString(),
      source: "euraxess",
    });
  } catch (error) {
    console.error("Failed to fetch live opportunities", error);
    return NextResponse.json({ error: "Could not fetch live opportunities right now." }, { status: 502 });
  }
}
