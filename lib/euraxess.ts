import "server-only";
import type { Opportunity, Professor } from "@/lib/data";

const CHROME_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
};

function decodeHtml(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&raquo;/g, "›")
    .replace(/&laquo;/g, "‹")
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 ? String.fromCodePoint(n) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n > 0 ? String.fromCodePoint(n) : "";
    })
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function inferType(title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes("postdoc") || lower.includes("post-doc")) return "Postdoc";
  if (lower.includes("phd") || lower.includes("doctoral")) return "PhD";
  if (lower.includes("master") || lower.includes("msc")) return "Master's";
  if (lower.includes("fellow")) return "Fellowship";
  return "Research Position";
}

function inferSkills(title: string, description: string, area: string): string[] {
  const text = `${title} ${description} ${area}`.toLowerCase();
  const catalog = [
    "Python",
    "Machine Learning",
    "Deep Learning",
    "NLP",
    "Data Science",
    "Bioinformatics",
    "Physics",
    "Chemistry",
    "Biology",
    "Computer Science",
    "Engineering",
    "Statistics",
    "Research",
  ];
  const matched = catalog.filter((item) => text.includes(item.toLowerCase()));
  return matched.length ? matched.slice(0, 4) : ["Research"];
}

function parseEuraxessArticles(html: string): Opportunity[] {
  const items: Opportunity[] = [];
  const articleRegex = /<article class="ecl-content-item">([\s\S]*?)<\/article>/g;
  let match: RegExpExecArray | null;

  while ((match = articleRegex.exec(html)) !== null) {
    const block = match[1];
    const titleMatch = block.match(
      /<h3 class="ecl-content-block__title">[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i,
    );
    if (!titleMatch) continue;

    const href = titleMatch[1].trim();
    const title = decodeHtml(titleMatch[2]);
    if (!href.includes("/jobs/") || !title) continue;

    const idMatch = href.match(/\/jobs\/(\d+)/);
    const id = idMatch ? `euraxess-${idMatch[1]}` : `euraxess-${items.length + 1}`;
    const url = href.startsWith("http") ? href : `https://euraxess.ec.europa.eu${href}`;

    const orgMatch = block.match(/<li class="ecl-content-block__primary-meta-item">([\s\S]*?)<\/li>/i);
    const organization = orgMatch ? decodeHtml(orgMatch[1]) : "European Research Institution";

    const descMatch = block.match(/<div class="ecl-content-block__description">([\s\S]*?)<\/div>/i);
    const description = descMatch ? decodeHtml(descMatch[1]) : "Live research listing from EURAXESS.";

    const locMatch = block.match(
      /id-Work-Locations[\s\S]*?<div class="ecl-text-standard[^"]*">([\s\S]*?)<\/div>/i,
    );
    const locText = locMatch ? decodeHtml(locMatch[1]) : "";
    const countryMatch = locText.match(/Number of offers:\s*\d+\s*,\s*([^,]+)/i);
    const country = countryMatch ? countryMatch[1].trim() : "Europe";

    const fieldMatch = block.match(
      /id-Research-Field[\s\S]*?<div class="ecl-text-standard[^"]*">([\s\S]*?)<\/div>/i,
    );
    const area = fieldMatch ? decodeHtml(fieldMatch[1]) : "Research";

    const deadlineMatch = block.match(
      /id-Application-Deadline[\s\S]*?<div class="ecl-text-standard[^"]*">([\s\S]*?)<\/div>/i,
    );
    const deadline = deadlineMatch ? decodeHtml(deadlineMatch[1]) : null;

    items.push({
      id,
      title,
      organization,
      country,
      type: inferType(title),
      area: area.split(",")[0].trim() || "Research",
      gpaMin: null,
      ieltsMin: null,
      skills: inferSkills(title, description, area),
      funded: true,
      description,
      url,
      deadline,
      source: "euraxess",
    });
  }

  return items;
}

export async function fetchLiveOpportunities(pages = 2, query = ""): Promise<Opportunity[]> {
  const results: Opportunity[] = [];
  const seen = new Set<string>();
  const q = query.trim().toLowerCase();

  for (let page = 0; page < pages; page += 1) {
    try {
      const res = await fetch(`https://euraxess.ec.europa.eu/jobs/search?page=${page}`, {
        headers: CHROME_HEADERS,
        signal: AbortSignal.timeout(12000),
        cache: "no-store",
      });
      if (!res.ok) continue;
      const html = await res.text();
      for (const item of parseEuraxessArticles(html)) {
        if (seen.has(item.id)) continue;
        if (
          q &&
          !`${item.title} ${item.organization} ${item.country} ${item.area} ${item.description}`
            .toLowerCase()
            .includes(q)
        ) {
          continue;
        }
        seen.add(item.id);
        results.push(item);
      }
    } catch {
      continue;
    }
  }
  return results;
}

export async function fetchLiveSeedProfessors(query = "machine learning"): Promise<Professor[]> {
  const params = new URLSearchParams({
    search: query,
    filter: "from_publication_date:2023-01-01",
    sort: "cited_by_count:desc",
    per_page: "15",
  });
  if (process.env.OPENALEX_API_KEY) params.set("api_key", process.env.OPENALEX_API_KEY);
  try {
    const res = await fetch(`https://api.openalex.org/works?${params}`, {
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as {
      results?: Array<{
        title?: string;
        topics?: Array<{ display_name?: string }>;
        authorships?: Array<{
          author?: { id?: string; display_name?: string };
          institutions?: Array<{ display_name?: string; country_code?: string }>;
        }>;
      }>;
    };
    const map = new Map<string, Professor>();
    for (const work of payload.results || []) {
      const title = work.title || "Research publication";
      const topics = (work.topics || [])
        .map((t) => t.display_name || "")
        .filter(Boolean)
        .slice(0, 4);
      for (const authorship of (work.authorships || []).slice(0, 3)) {
        const id = authorship.author?.id;
        const name = authorship.author?.display_name;
        if (!id || !name || !/^https:\/\//.test(id) || map.has(id)) continue;
        const inst = authorship.institutions?.[0];
        map.set(id, {
          id,
          name,
          institution: inst?.display_name || "Institution not listed",
          country: inst?.country_code || "Unknown",
          topics: topics.length ? topics : [query],
          paper: title,
          url: id,
          source: "openalex",
          accepting: "Unknown",
        });
        if (map.size >= 12) break;
      }
      if (map.size >= 12) break;
    }
    return [...map.values()];
  } catch {
    return [];
  }
}
