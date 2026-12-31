import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { parseCountryList } from "@/lib/countries";
import { fetchOpenAlexWithFallback } from "@/lib/openalex";
import { MAX_SEARCH_FIELDS, buildWorksParams, parseFieldList } from "@/lib/research-fields";

type OpenAlexWork = {
  id?: string;
  title?: string;
  publication_year?: number;
  topics?: Array<{ display_name?: string }>;
  authorships?: Array<{
    author?: { id?: string; display_name?: string };
    institutions?: Array<{ display_name?: string; country_code?: string }>;
  }>;
};
const isHttp = (s: string) => /^https:\/\//.test(s);

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const query = request.nextUrl.searchParams.get("q")?.trim().slice(0, 100) || "";
  const fields = parseFieldList(request.nextUrl.searchParams.getAll("fields"));
  if (query.length < 3 && !fields.length) {
    return NextResponse.json({ error: "Please enter at least three characters or select a field." }, { status: 400 });
  }
  if (fields.length > MAX_SEARCH_FIELDS) {
    return NextResponse.json(
      { error: `Please select up to ${MAX_SEARCH_FIELDS} topics or fields per search.` },
      { status: 400 },
    );
  }

  const countriesParam =
    request.nextUrl.searchParams.get("countries")?.trim().slice(0, 200) ||
    request.nextUrl.searchParams.get("country")?.trim().slice(0, 200) ||
    "";
  const countryCodes = parseCountryList(countriesParam);
  if (!countryCodes.length) {
    return NextResponse.json(
      { error: "Please select at least one interested country before searching." },
      { status: 400 },
    );
  }

  const codeSet = new Set(countryCodes);
  const searches: Array<string | null> = fields.length ? fields : [null];

  try {
    // One request per selected field, so every result is known to match that field.
    const resultSets = await Promise.all(
      searches.map(async (field) => {
        const { response: res } = await fetchOpenAlexWithFallback(
          `https://api.openalex.org/works?${buildWorksParams(query, field, countryCodes)}`,
          { revalidate: 3600, timeoutMs: 12000 },
        );
        if (!res.ok) throw new Error(`OpenAlex returned ${res.status}. Try again later.`);
        const payload = (await res.json()) as { results?: OpenAlexWork[] };
        return (payload.results || []).map((work) => ({ work, field }));
      }),
    );
    // Interleave the sets so each selected field is represented in the capped list.
    const longest = Math.max(...resultSets.map((set) => set.length));
    const works = Array.from({ length: longest }, (_, i) => resultSets.flatMap((set) => set[i] ?? [])).flat();
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        institution: string;
        country: string;
        topics: string[];
        matchedTags?: string[];
        paper: string;
        url: string;
        source: "openalex";
        accepting: "Unknown";
      }
    >();

    for (const { work, field } of works) {
      const title = work.title || "Research publication";
      const workTopics = (work.topics || [])
        .map((t) => t.display_name || "")
        .filter(Boolean)
        .slice(0, 3);
      for (const author of (work.authorships || []).slice(0, 4)) {
        const id = author.author?.id;
        const name = author.author?.display_name;
        if (!id || !name || !isHttp(id)) continue;
        const existing = map.get(id);
        if (existing) {
          if (field && !existing.matchedTags?.includes(field)) {
            existing.matchedTags = [field, ...(existing.matchedTags || [])];
          }
          continue;
        }

        const matchingInst = author.institutions?.find((inst) =>
          codeSet.has((inst.country_code || "").toUpperCase()),
        );
        if (!matchingInst) continue;

        map.set(id, {
          id,
          name,
          institution: matchingInst.display_name || "Institution not listed",
          country: matchingInst.country_code || "Unknown",
          topics: workTopics.length ? workTopics : [query || field || "Research"],
          ...(field ? { matchedTags: [field, ...workTopics] } : {}),
          paper: title,
          url: id,
          source: "openalex",
          accepting: "Unknown",
        });
        if (map.size >= 15) break;
      }
      if (map.size >= 15) break;
    }

    return NextResponse.json({
      professors: [...map.values()],
      fetchedAt: new Date().toISOString(),
      countryFilters: countryCodes,
      fieldFilters: fields,
      note: "OpenAlex verifies research authorship, not admission requirements or whether the professor is accepting students.",
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Research search is temporarily unavailable." },
      { status: 502 },
    );
  }
}
