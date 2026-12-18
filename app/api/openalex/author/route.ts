import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";

export type AuthorPublication = {
  title: string;
  year: number | null;
  citedByCount: number;
  venue: string;
  doi: string;
  oaUrl: string;
};

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const rawId = request.nextUrl.searchParams.get("id")?.trim() || "";
  const match = rawId.match(/(A\d{4,20})/i);
  if (!match) {
    return NextResponse.json({ error: "Valid OpenAlex author ID is required." }, { status: 400 });
  }
  const shortId = match[1].toUpperCase();
  const apiKeyParam = process.env.OPENALEX_API_KEY
    ? `api_key=${encodeURIComponent(process.env.OPENALEX_API_KEY)}`
    : "";

  try {
    const authorUrl = `https://api.openalex.org/authors/${shortId}${apiKeyParam ? `?${apiKeyParam}` : ""}`;
    const worksUrl = `https://api.openalex.org/works?filter=author.id:${shortId}&sort=publication_date:desc&per_page=5${apiKeyParam ? `&${apiKeyParam}` : ""}`;

    const [authorRes, worksRes] = await Promise.all([
      fetch(authorUrl, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(10000) }),
      fetch(worksUrl, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(10000) }),
    ]);

    if (!authorRes.ok) {
      return NextResponse.json({ error: `OpenAlex author lookup failed (${authorRes.status}).` }, { status: 502 });
    }

    const author = (await authorRes.json()) as {
      id?: string;
      display_name?: string;
      works_count?: number;
      cited_by_count?: number;
      orcid?: string;
      summary_stats?: { h_index?: number; i10_index?: number; "2yr_mean_citedness"?: number };
      last_known_institutions?: Array<{ id?: string; display_name?: string; country_code?: string; ror?: string }>;
      topics?: Array<{ display_name?: string; count?: number; field?: { display_name?: string } }>;
    };

    const worksPayload = worksRes.ok
      ? ((await worksRes.json()) as {
          results?: Array<{
            title?: string;
            publication_year?: number;
            cited_by_count?: number;
            doi?: string;
            open_access?: { oa_url?: string };
            primary_location?: { source?: { display_name?: string } };
          }>;
        })
      : { results: [] };

    const primaryInst = author.last_known_institutions?.[0];
    const institutions = (author.last_known_institutions || [])
      .map((i) => ({
        name: i.display_name || "",
        country: i.country_code || "",
        ror: i.ror || "",
      }))
      .filter((i) => i.name);

    const topics = (author.topics || [])
      .map((t) => ({
        name: t.display_name || "",
        count: t.count || 0,
        field: t.field?.display_name || "",
      }))
      .filter((t) => t.name)
      .slice(0, 8);

    const publications: AuthorPublication[] = (worksPayload.results || []).map((w) => ({
      title: w.title || "Untitled work",
      year: typeof w.publication_year === "number" ? w.publication_year : null,
      citedByCount: typeof w.cited_by_count === "number" ? w.cited_by_count : 0,
      venue: w.primary_location?.source?.display_name || "",
      doi: w.doi || "",
      oaUrl: w.open_access?.oa_url || "",
    }));

    return NextResponse.json({
      author: {
        id: author.id || `https://openalex.org/${shortId}`,
        name: author.display_name || "Researcher",
        institution: primaryInst?.display_name || "Institution not listed",
        country: primaryInst?.country_code || "Unknown",
        institutions,
        orcid: author.orcid || "",
        hIndex: author.summary_stats?.h_index ?? null,
        i10Index: author.summary_stats?.i10_index ?? null,
        citedByCount: author.cited_by_count ?? null,
        worksCount: author.works_count ?? null,
        topics: topics.map((t) => t.name),
        topicDetails: topics,
        publications,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not load author research profile." },
      { status: 502 },
    );
  }
}
