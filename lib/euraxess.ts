import "server-only";
import type { Opportunity, Professor } from "@/lib/data";
import { fetchOpenAlexWithFallback } from "@/lib/openalex";
import {
  euraxessPositionForDegree,
  findEuraxessCountryId,
  findEuraxessFieldId,
  isFundingCallKind,
  matchesOpportunityFilters,
  type OpportunityFilterCriteria,
} from "@/lib/opportunity-filters";

const CHROME_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
};

const POOL_TTL_MS = 10 * 60 * 1000;
let defaultPoolCache: { items: Opportunity[]; fetchedAt: number } | null = null;

const UNIVERSITY_POSITIVE_RE =
  /\b(universit\w*|universität|universitat|universitet\w*|université|università|universidad|universidade|universiteit|uniwersytet|univerzit\w*|univerza|yliopisto|hogeschool|hochschule|høgskole|högskola|polytechnic\w*|politecnico|politécnica|école|ecole|college|medical school|graduate school|school of|faculty|faculté|institute of technology|technische|eth z[uü]rich|epfl|karlsruhe institute|karolinska|ku leuven|tu delft|tu munich|tu berlin|tu wien|tu dresden|rwth|dtu|kth|ntnu|aalto|ucl|ucd|trinity|sorbonne|imperial|oxford|cambridge|heidelberg|lmu|kit\b|unimc|unicamp|academ\w*|institut polytechnique)\b/i;

const NON_UNIVERSITY_RE =
  /\b(gmbh|inc\.|ltd\.|limited|plc\b|s\.a\.|s\.r\.l\.|b\.v\.|ministry of|national science centre|agency for management|research foundation|european commission|consortium|association|hospital|company|corporation|startup|start-up)\b/i;

const NON_DEGREE_STAFF_RE =
  /\b(research support specialist|administrative assistant|project manager|hr officer|accountant|secretary|technician|lab manager|legal counsel|communications officer|it specialist|software developer)\b/i;

const COUNTRY_HINT_RULES: Array<[RegExp, string]> = [
  [/\b(germany|german|deutschland|munich|münchen|berlin|hannover|karlsruhe|halle|heidelberg|aachen|bonn|hamburg|freiburg|stuttgart|dresden|leipzig|frankfurt|göttingen|tübingen|rwth|lmu|heinrich böll|dfg|daad)\b/i, "Germany"],
  [/\b(united kingdom|england|scotland|wales|london|oxford|cambridge|edinburgh|manchester|bristol|warwick|glasgow|birmingham|leeds|sheffield|imperial college|ucl|ukri)\b/i, "United Kingdom"],
  [/\b(sweden|swedish|sverige|uppsala|stockholm|gothenburg|göteborg|lund|karolinska|kth|chalmers|umeå|linköping|karlstad)\b/i, "Sweden"],
  [/\b(netherlands|dutch|amsterdam|delft|utrecht|leiden|eindhoven|wageningen|groningen|rotterdam|maastricht|nijmegen|twente)\b/i, "Netherlands"],
  [/\b(belgium|belgian|leuven|ghent|gent|brussels|bruxelles|antwerp|liège|louvain)\b/i, "Belgium"],
  [/\b(france|french|paris|lyon|toulouse|marseille|strasbourg|grenoble|bordeaux|sorbonne|inria|cnrs|école|ecole|université)\b/i, "France"],
  [/\b(italy|italian|italia|milan|milano|rome|roma|bologna|padova|padua|turin|torino|pisa|florence|firenze|naples|macerata|unimc|politecnico)\b/i, "Italy"],
  [/\b(spain|spanish|españa|madrid|barcelona|valencia|seville|bilbao|granada|catalunya|catalonia|jaume|universidad|universitat)\b/i, "Spain"],
  [/\b(portugal|portuguese|lisbon|lisboa|porto|coimbra|braga|universidade|fct\b)\b/i, "Portugal"],
  [/\b(switzerland|swiss|zurich|zürich|lausanne|geneva|genève|basel|bern|eth\b|epfl)\b/i, "Switzerland"],
  [/\b(austria|austrian|österreich|vienna|wien|graz|innsbruck|salzburg|linz)\b/i, "Austria"],
  [/\b(denmark|danish|copenhagen|københavn|aarhus|odense|aalborg|dtu\b)\b/i, "Denmark"],
  [/\b(finland|finnish|helsinki|espoo|tampere|turku|oulu|aalto|yliopisto)\b/i, "Finland"],
  [/\b(norway|norwegian|oslo|trondheim|bergen|tromsø|ntnu\b)\b/i, "Norway"],
  [/\b(ireland|irish|dublin|galway|cork|limerick|maynooth|ucd\b|trinity college dublin)\b/i, "Ireland"],
  [/\b(poland|polish|warsaw|warszawa|kraków|krakow|wrocław|gdańsk|poznań|uniwersytet)\b/i, "Poland"],
  [/\b(czech|prague|praha|brno|univerzita)\b/i, "Czech Republic"],
  [/\b(greece|greek|athens|thessaloniki|crete|patras)\b/i, "Greece"],
  [/\b(hungary|hungarian|budapest|szeged|debrecen)\b/i, "Hungary"],
  [/\b(romania|bucharest|cluj)\b/i, "Romania"],
  [/\b(estonia|tartu|tallinn)\b/i, "Estonia"],
  [/\b(luxembourg)\b/i, "Luxembourg"],
  [/\b(united states|usa\b|california|massachusetts|new york|texas|stanford|mit\b|harvard)\b/i, "United States"],
  [/\b(canada|canadian|toronto|vancouver|montreal|waterloo|mcgill|ubc\b)\b/i, "Canada"],
  [/\b(australia|australian|sydney|melbourne|brisbane|canberra)\b/i, "Australia"],
  [/\b(japan|tokyo|kyoto|osaka)\b/i, "Japan"],
  [/\b(singapore|ntu\b|nus\b)\b/i, "Singapore"],
];

function decodeHtml(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&raquo;|&#187;/g, "›")
    .replace(/&laquo;|&#171;/g, "‹")
    .replace(/&ndash;|&#8211;/g, "–")
    .replace(/&mdash;|&#8212;/g, "—")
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

function extractBalancedDivAfter(block: string, markerClass: string): string {
  const markerIdx = block.indexOf(markerClass);
  if (markerIdx === -1) return "";
  const stdIdx = block.indexOf("ecl-text-standard", markerIdx);
  if (stdIdx === -1) return "";
  const openEnd = block.indexOf(">", stdIdx);
  if (openEnd === -1) return "";

  let depth = 1;
  let cursor = openEnd + 1;
  const tagRe = /<\/?div\b[^>]*>/gi;
  tagRe.lastIndex = cursor;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(block)) !== null) {
    if (m[0].startsWith("</")) {
      depth -= 1;
      if (depth === 0) {
        return block.slice(cursor, m.index);
      }
    } else {
      depth += 1;
    }
  }
  return "";
}

function parseResearchFields(rawInnerHtml: string): { area: string; researchFields: string[] } {
  if (!rawInnerHtml) return { area: "Research", researchFields: ["Research"] };

  const entries: string[] = [];
  const seen = new Set<string>();
  const addEntry = (value: string) => {
    const clean = value.replace(/\s+/g, " ").trim();
    if (!clean) return;
    const lowered = clean.toLowerCase();
    if (lowered === "research field" || lowered === "other") return;
    const normalized = lowered === "all" ? "All Fields" : clean;
    const key = normalized.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      entries.push(normalized);
    }
  };

  // Job offer format: <div><a>Main</a><span> » </span><a>Subfield</a></div>
  const groupRegex = /<div>([\s\S]*?)<\/div>/gi;
  let g: RegExpExecArray | null;
  let foundAnchorGroups = false;
  while ((g = groupRegex.exec(rawInnerHtml)) !== null) {
    const chunk = g[1];
    if (!/<a\b/i.test(chunk)) continue;
    foundAnchorGroups = true;
    const links: string[] = [];
    const aRe = /<a\b[^>]*>([\s\S]*?)<\/a>/gi;
    let a: RegExpExecArray | null;
    while ((a = aRe.exec(chunk)) !== null) {
      const txt = decodeHtml(a[1]);
      if (txt && txt.toLowerCase() !== "other") {
        links.push(txt);
      }
    }
    if (links.length >= 2) {
      addEntry(`${links[0]} › ${links[1]}`);
    } else if (links.length === 1) {
      addEntry(links[0]);
    }
  }

  // Funding card format: nested divs without <a> tags
  if (!foundAnchorGroups) {
    const leafRe = /<div>([^<]+)<\/div>/gi;
    let l: RegExpExecArray | null;
    while ((l = leafRe.exec(rawInnerHtml)) !== null) {
      const txt = decodeHtml(l[1]);
      if (txt) addEntry(txt);
    }
    if (!entries.length) {
      const fallback = decodeHtml(rawInnerHtml).replace(/^Research Field\s*/i, "").trim();
      if (fallback) {
        for (const part of fallback.split(/\s*[,;]\s*/)) {
          addEntry(part);
        }
      }
    }
  }

  if (!entries.length) {
    return { area: "Research", researchFields: ["Research"] };
  }

  const firstMain = entries[0].split("›")[0].trim() || entries[0];
  return {
    area: firstMain,
    researchFields: entries.slice(0, 8),
  };
}

function parseWorkLocation(
  rawText: string,
  org: string,
  title: string,
  description: string,
): { country: string; city?: string; offersCount: number | null } {
  const offersMatch = rawText.match(/Number of offers:\s*(\d+)/i);
  const offersCount = offersMatch ? Number(offersMatch[1]) : null;

  if (rawText) {
    const stripped = rawText.replace(/^Number of offers:\s*\d+\s*,\s*/i, "").trim();
    const parts = stripped.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) {
      const country = parts[0];
      // Typically: Country, Institution, City [, postal...]
      const rawCity = parts.length >= 3 ? parts[2] : undefined;
      const city =
        rawCity && !/^\d/.test(rawCity) && rawCity.length <= 60 ? rawCity : undefined;
      return { country, city, offersCount };
    }
  }

  // Fallback for Funding calls (which omit .id-Work-Locations on search cards)
  const blob = `${org} ${title} ${description}`;
  for (const [pattern, country] of COUNTRY_HINT_RULES) {
    if (pattern.test(blob)) {
      return { country, offersCount };
    }
  }
  return { country: "Europe", offersCount };
}

function normalizeFundingProgramme(raw: string, title: string, description: string): string {
  const clean = raw.trim();
  if (clean) {
    if (/not funded by a eu programme/i.test(clean)) {
      return "Institutional / National Funding";
    }
    return clean;
  }
  const blob = `${title} ${description}`;
  if (/\bmsca\b|marie[\s-]sk[lł]odowska|marie[\s-]curie/i.test(blob)) return "Horizon Europe - MSCA";
  if (/\berc\b|european research council/i.test(blob)) return "Horizon Europe - ERC";
  if (/\berasmus\+?\b/i.test(blob)) return "Erasmus+";
  if (/horizon europe/i.test(blob)) return "Horizon Europe";
  if (/horizon 2020/i.test(blob)) return "Horizon 2020";
  return "Institutional / National Funding";
}

function extractFundingAmount(title: string, description: string): string | null {
  const text = `${title}. ${description}`.replace(/\s+/g, " ");
  const sentences = text.split(/(?<=[.!?])\s+/);

  const rejectRe = /\b(turnover|revenue|employees|staff members|inhabitants|population|students enrolled|beds|ranking|top \d+|million euros? turnover|million sek)\b/i;
  const fundingContextRe = /\b(stipend|salary|remuneration|scholarship|fellowship|studentship|grant|funding|award|tuition|gross|net|monthly|per month|per year|annually|budget|support|allowance|pay|compensation|worth|up to)\b/i;

  const moneyRe =
    /(?:(?:€|\$|£)\s?\d[\d.,]*(?:\s?(?:k|K|m|M|million|thousand))?(?:\s?(?:\/|\s?per\s?)(?:month|mo|year|yr|annum))?|\b\d[\d.,]+\s?(?:EUR|USD|GBP|CHF|SEK|NOK|DKK|PLN|euros?)\b(?:\s?(?:\/|\s?per\s?)(?:month|mo|year|yr|annum))?|\b(?:EUR|USD|GBP|CHF|SEK|NOK|DKK)\s?\d[\d.,]+(?:\s?(?:k|K|m|M|million))?(?:\s?(?:\/|\s?per\s?)(?:month|mo|year|yr|annum))?)/i;

  const pctRe = /\b(100%|full(?:\s+tuition)?|\d{2,3}%)\s*(?:tuition\s*(?:waiver|fee\s*waiver)|scholarship|funded|funding|grant)\b/i;

  for (const sentence of sentences) {
    if (rejectRe.test(sentence)) continue;
    if (!fundingContextRe.test(sentence)) continue;

    const money = sentence.match(moneyRe);
    if (money && money[0]) {
      const val = money[0].replace(/\s+/g, " ").trim();
      // Ignore trivial years/tiny single digits like "€1"
      if (/\d{2,}/.test(val) || /[kKmM]|million/i.test(val)) {
        return val.slice(0, 48);
      }
    }
    const pct = sentence.match(pctRe);
    if (pct && pct[0]) {
      return pct[0].replace(/\s+/g, " ").trim().slice(0, 48);
    }
  }
  return null;
}

function inferDegree(
  title: string,
  description: string,
  careerStage: string,
  degreeHint?: string,
): string {
  const titleLower = title.toLowerCase();
  const blob = `${title} ${description}`.toLowerCase();

  if (/\b(postdoc|post-doc|postdoctoral)\b/.test(titleLower)) return "Postdoc";
  if (/\b(phd|ph\.d\.?|doctoral|doctorate|predoctoral|studentship)\b/.test(titleLower)) return "PhD";
  if (/\b(master'?s?|msc|m\.sc\.?)\b/.test(titleLower)) return "Master's";
  if (/\b(bachelor'?s?|bsc|undergraduate)\b/.test(titleLower)) return "Bachelor's";

  if (degreeHint && degreeHint !== "All degrees") return degreeHint;

  if (/\b(postdoc|post-doc|postdoctoral)\b/.test(blob)) return "Postdoc";
  if (/\b(phd|ph\.d\.?|doctoral|doctorate|studentship)\b/.test(blob)) return "PhD";
  if (/\b(master'?s?|msc|m\.sc\.?)\b/.test(blob)) return "Master's";
  if (/\b(bachelor'?s?|bsc|undergraduate)\b/.test(blob)) return "Bachelor's";

  if (careerStage.toLowerCase().includes("r1")) return "PhD";
  if (careerStage.toLowerCase().includes("r2")) return "Postdoc";
  return "Research";
}

function inferOpportunityKind(
  title: string,
  description: string,
  degree: string,
  isFundingCall: boolean,
  euFundingProgramme: string,
): string {
  const blob = `${title} ${description}`.toLowerCase();
  if (/\bscholarship(s)?\b/.test(blob)) return "Scholarship";
  if (/\bstudentship(s)?\b/.test(blob)) return "Studentship";
  if (/\bfellowship(s)?\b|\bmsca\b|marie[\s-]curie/.test(blob) || /msca/i.test(euFundingProgramme)) {
    return "Fellowship";
  }
  if (/\bgrant(s)?\b/.test(blob) && isFundingCall) return "Grant";
  if (isFundingCall) return "Research Funding";
  if (degree === "Master's") return "Funded Master's";
  if (degree === "PhD") return "Funded PhD";
  if (degree === "Postdoc") return "Funded Postdoc";
  if (degree === "Bachelor's") return "Funded Bachelor's";
  return "Research Funding";
}

function isUniversityOpportunity(
  organization: string,
  department: string,
  title: string,
  description: string,
  careerStage: string,
  isFundingCall: boolean,
): boolean {
  const orgAndDept = `${organization} ${department}`.trim();
  const hasUniOrg = UNIVERSITY_POSITIVE_RE.test(orgAndDept);
  const hasNonUniOrg = NON_UNIVERSITY_RE.test(organization);

  if (!hasUniOrg) {
    // Allow explicit university-hosted fellowships/scholarships mentioned in title/description
    if (isFundingCall && !hasNonUniOrg && UNIVERSITY_POSITIVE_RE.test(`${title} ${description}`)) {
      return true;
    }
    return false;
  }

  // Exclude purely administrative / support staff roles with no degree/fellowship signal
  if (!isFundingCall) {
    const isOtherProf = /other profession/i.test(careerStage);
    const hasDegreeSignal = /\b(phd|ph\.d|doctoral|master|msc|postdoc|bachelor|fellowship|scholarship|studentship|msca|erc)\b/i.test(
      `${title} ${description}`,
    );
    if ((isOtherProf || NON_DEGREE_STAFF_RE.test(title)) && !hasDegreeSignal) {
      return false;
    }
  }

  return true;
}

function inferSkills(title: string, description: string, fields: string[]): string[] {
  const text = `${title} ${description} ${fields.join(" ")}`.toLowerCase();
  const catalog = [
    "Python",
    "Machine Learning",
    "Deep Learning",
    "Artificial Intelligence",
    "NLP",
    "Data Science",
    "Bioinformatics",
    "Computer Science",
    "Robotics",
    "Cybersecurity",
    "Physics",
    "Chemistry",
    "Biology",
    "Engineering",
    "Mathematics",
    "Statistics",
    "Economics",
    "Medicine",
    "Climate",
    "Research",
  ];
  const matched = catalog.filter((item) => text.includes(item.toLowerCase()));
  return matched.length ? matched.slice(0, 4) : ["Research"];
}

function buildEuraxessId(href: string, fallbackIdx: number): string {
  const jobMatch = href.match(/\/jobs\/(\d+)/);
  if (jobMatch) return `euraxess-${jobMatch[1]}`;
  const fundingMatch = href.match(/\/jobs\/funding\/([^/?#]+)/);
  if (fundingMatch) {
    const slug = fundingMatch[1].toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 96);
    return `euraxess-funding-${slug}`;
  }
  const genericSlug = href
    .replace(/^https?:\/\/[^/]+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 96);
  return genericSlug ? `euraxess-${genericSlug}` : `euraxess-${fallbackIdx}`;
}

function parseSearchResultCount(html: string): number | null {
  const match = html.match(/Search results\s*\((\d[\d,\s]*)\)/i);
  if (!match) return null;
  const num = Number(match[1].replace(/[,\s]/g, ""));
  return Number.isFinite(num) ? num : null;
}

function parseEuraxessArticles(
  html: string,
  options: { isFundingFeed?: boolean; degreeHint?: string } = {},
): Opportunity[] {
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
    if (!title || href.includes("/hosting/") || !href.includes("/jobs/")) continue;

    const isFundingCall = Boolean(options.isFundingFeed || href.includes("/jobs/funding/"));
    const id = buildEuraxessId(href, items.length + 1);
    const url = href.startsWith("http") ? href : `https://euraxess.ec.europa.eu${href}`;

    const primaryMetaMatches = [
      ...block.matchAll(/<li class="ecl-content-block__primary-meta-item">([\s\S]*?)<\/li>/gi),
    ];
    const organization = primaryMetaMatches[0]
      ? decodeHtml(primaryMetaMatches[0][1])
      : "European University";
    const postedRaw = primaryMetaMatches[1] ? decodeHtml(primaryMetaMatches[1][1]) : "";
    const postedAt = postedRaw.replace(/^Posted on:\s*/i, "").trim() || null;

    const descMatch = block.match(/<div class="ecl-content-block__description">([\s\S]*?)<\/div>/i);
    const description = descMatch ? decodeHtml(descMatch[1]) : "Live university research opportunity from EURAXESS.";

    const department = decodeHtml(extractBalancedDivAfter(block, "id-Department"));
    const locRaw = decodeHtml(extractBalancedDivAfter(block, "id-Work-Locations"));
    const fieldHtml = extractBalancedDivAfter(block, "id-Research-Field");
    const careerStage = decodeHtml(extractBalancedDivAfter(block, "id-Researcher-Profile"));
    const fundingProgRaw = decodeHtml(extractBalancedDivAfter(block, "id-Funding-Programme"));
    const deadlineRaw =
      decodeHtml(extractBalancedDivAfter(block, "id-Application-Deadline")) ||
      decodeHtml(extractBalancedDivAfter(block, "id-Deadline"));

    // Enforce University / Higher Education Institution scope internally
    if (
      !isUniversityOpportunity(
        organization,
        department,
        title,
        description,
        careerStage,
        isFundingCall,
      )
    ) {
      continue;
    }

    const { country, city, offersCount } = parseWorkLocation(locRaw, organization, title, description);
    const { area, researchFields } = parseResearchFields(fieldHtml);
    const euFundingProgramme = normalizeFundingProgramme(fundingProgRaw, title, description);
    const degree = inferDegree(title, description, careerStage, options.degreeHint);
    const opportunityKind = inferOpportunityKind(
      title,
      description,
      degree,
      isFundingCall,
      euFundingProgramme,
    );
    const fundingAmount = extractFundingAmount(title, description);

    items.push({
      id,
      title,
      organization,
      country,
      ...(city ? { city } : {}),
      ...(department ? { department } : {}),
      type: degree,
      opportunityKind,
      area,
      researchFields,
      euFundingProgramme,
      fundingAmount,
      ...(careerStage ? { careerStage } : {}),
      offersCount,
      postedAt,
      gpaMin: null,
      ieltsMin: null,
      skills: inferSkills(title, description, researchFields),
      funded: true,
      description,
      url,
      deadline: deadlineRaw || null,
      source: "euraxess",
    });
  }

  return items;
}

async function fetchEuraxessPage(
  params: Record<string, string>,
  options: { isFundingFeed?: boolean; degreeHint?: string } = {},
): Promise<{ items: Opportunity[]; total: number | null }> {
  const cleanParams: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    if (k === "page" && v === "0") continue;
    cleanParams[k] = v;
  }
  const qs = new URLSearchParams(cleanParams).toString();
  const url = `https://euraxess.ec.europa.eu/jobs/search${qs ? `?${qs}` : ""}`;
  try {
    const res = await fetch(url, {
      headers: CHROME_HEADERS,
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    });
    if (!res.ok) return { items: [], total: null };
    const html = await res.text();
    return {
      items: parseEuraxessArticles(html, options),
      total: parseSearchResultCount(html),
    };
  } catch {
    return { items: [], total: null };
  }
}

async function runInBatches<T>(
  factories: Array<() => Promise<T>>,
  batchSize = 4,
): Promise<T[]> {
  const results: T[] = [];
  for (let i = 0; i < factories.length; i += batchSize) {
    const slice = factories.slice(i, i + batchSize);
    const chunk = await Promise.all(slice.map((fn) => fn()));
    results.push(...chunk);
  }
  return results;
}

function mergeOpportunities(batches: Opportunity[][]): Opportunity[] {
  const map = new Map<string, Opportunity>();
  for (const batch of batches) {
    for (const item of batch) {
      const existing = map.get(item.id);
      if (!existing) {
        map.set(item.id, item);
        continue;
      }
      // Keep richer metadata if the same listing was seen across multiple queries
      map.set(item.id, {
        ...existing,
        ...item,
        department: existing.department || item.department,
        city: existing.city || item.city,
        country: existing.country !== "Europe" ? existing.country : item.country,
        fundingAmount: existing.fundingAmount || item.fundingAmount,
        researchFields:
          (item.researchFields?.length || 0) >= (existing.researchFields?.length || 0)
            ? item.researchFields
            : existing.researchFields,
      });
    }
  }

  // Default priority: Scholarships/Fellowships/Studentships/Grants first,
  // then EU-programme funded University PhD/Master's/Postdoc, then other University openings.
  return [...map.values()].sort((a, b) => {
    const scorePriority = (o: Opportunity) => {
      let score = 0;
      if (isFundingCallKind(o)) score += 30;
      if (o.fundingAmount) score += 12;
      if (
        o.euFundingProgramme &&
        !/institutional \/ national/i.test(o.euFundingProgramme)
      ) {
        score += 15;
      }
      if (o.type === "PhD" || o.type === "Master's") score += 8;
      if (o.country && o.country !== "Europe") score += 4;
      return score;
    };
    return scorePriority(b) - scorePriority(a);
  });
}

async function loadDefaultUniversityPool(forceRefresh = false): Promise<Opportunity[]> {
  if (
    !forceRefresh &&
    defaultPoolCache &&
    Date.now() - defaultPoolCache.fetchedAt < POOL_TTL_MS &&
    defaultPoolCache.items.length > 0
  ) {
    return defaultPoolCache.items;
  }

  // Polite batched multi-feed fetch (avoids EURAXESS burst throttling):
  // 1) All EURAXESS Funding calls (Scholarships, Fellowships, Studentships, Grants) — pages 0..10
  // 2) Horizon Europe MSCA & ERC funded university roles
  // 3) University PhD, Master's, and Postdoc positions + upcoming deadlines
  const taskFactories: Array<() => Promise<{ items: Opportunity[]; total: number | null }>> = [
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(
      (p) => () =>
        fetchEuraxessPage({ "f[0]": "offer_type:funding", page: String(p) }, { isFundingFeed: true }),
    ),
    ...[0, 1, 2].map(
      (p) => () => fetchEuraxessPage({ "f[0]": "job_is_eu_founded:4348", page: String(p) }),
    ),
    ...[0, 1].map(
      (p) => () => fetchEuraxessPage({ "f[0]": "job_is_eu_founded:4345", page: String(p) }),
    ),
    ...[0, 1].map(
      (p) => () =>
        fetchEuraxessPage({ "f[0]": "positions:php_positions", page: String(p) }, { degreeHint: "PhD" }),
    ),
    ...[0, 1].map(
      (p) => () =>
        fetchEuraxessPage({ "f[0]": "positions:master_positions", page: String(p) }, { degreeHint: "Master's" }),
    ),
    () =>
      fetchEuraxessPage({ "f[0]": "positions:postdoc_positions", page: "0" }, { degreeHint: "Postdoc" }),
    () =>
      fetchEuraxessPage({
        "sort[name]": "field_job_application_deadline_z",
        "sort[direction]": "ASC",
      }),
    () => fetchEuraxessPage({ page: "0" }),
  ];

  const settled = await runInBatches(taskFactories, 4);
  const merged = mergeOpportunities(settled.map((res) => res.items));
  if (merged.length > 0) {
    defaultPoolCache = { items: merged, fetchedAt: Date.now() };
  }
  return merged;
}

export type DiscoverOpportunitiesOptions = OpportunityFilterCriteria & {
  page?: number;
  forceRefresh?: boolean;
};

export type DiscoverOpportunitiesResult = {
  opportunities: Opportunity[];
  hasMore: boolean;
  page: number;
};

export async function discoverLiveOpportunities(
  options: DiscoverOpportunitiesOptions = {},
): Promise<DiscoverOpportunitiesResult> {
  const page = Math.max(0, Math.min(20, Math.floor(options.page || 0)));
  const q = (options.q || "").trim();
  const country = (options.country || "").trim();
  const degree = (options.degree || "").trim();
  const field = (options.field || "").trim();

  const hasFilters = Boolean(
    q ||
      (country && country.toLowerCase() !== "all countries") ||
      (degree && degree.toLowerCase() !== "all degrees") ||
      (field && field.toLowerCase() !== "all fields"),
  );

  // Page 0 without filters: return the full cached University Funding + PhD/Master's/Postdoc pool
  if (!hasFilters && page === 0) {
    const pool = await loadDefaultUniversityPool(Boolean(options.forceRefresh));
    return {
      opportunities: pool,
      hasMore: true,
      page: 0,
    };
  }

  const targetedFactories: Array<() => Promise<{ items: Opportunity[]; total: number | null }>> = [];

  // Query EURAXESS with single-facet URLs in polite batches
  const countryId = findEuraxessCountryId(country);
  const positionVal = euraxessPositionForDegree(degree);
  const fieldId = findEuraxessFieldId(field);

  const startOffset = page * 2;
  if (countryId) {
    for (let i = 0; i < 2; i += 1) {
      const pIdx = String(startOffset + i);
      targetedFactories.push(() =>
        fetchEuraxessPage({ "f[0]": `job_country:${countryId}`, page: pIdx }),
      );
    }
  }
  if (positionVal) {
    for (let i = 0; i < 2; i += 1) {
      const pIdx = String(startOffset + i);
      targetedFactories.push(() =>
        fetchEuraxessPage({ "f[0]": `positions:${positionVal}`, page: pIdx }, { degreeHint: degree }),
      );
    }
  }
  if (fieldId) {
    for (let i = 0; i < 2; i += 1) {
      const pIdx = String(startOffset + i);
      targetedFactories.push(() =>
        fetchEuraxessPage({ "f[0]": `job_research_field:${fieldId}`, page: pIdx }),
      );
    }
  }
  if (q) {
    for (let i = 0; i < 2; i += 1) {
      const pIdx = String(page * 2 + i);
      targetedFactories.push(() =>
        fetchEuraxessPage({ "f[0]": `keywords:${q}`, page: pIdx }),
      );
    }
  }

  // When paginating deeper (Load More), fetch deeper MSCA / Horizon Europe / ERC / PhD / Master's pages
  if (page > 0 || !targetedFactories.length) {
    const deeperFeeds: Array<[Record<string, string>, { degreeHint?: string }]> = [
      [{ "f[0]": "job_is_eu_founded:4348", page: String(2 + page) }, {}],
      [{ "f[0]": "job_is_eu_founded:4344", page: String(page) }, {}],
      [{ "f[0]": "job_is_eu_founded:4345", page: String(1 + page) }, {}],
      [{ "f[0]": "positions:php_positions", page: String(1 + page) }, { degreeHint: "PhD" }],
      [{ "f[0]": "positions:master_positions", page: String(1 + page) }, { degreeHint: "Master's" }],
      [{ "f[0]": "positions:postdoc_positions", page: String(page) }, { degreeHint: "Postdoc" }],
    ];
    for (const [params, opts] of deeperFeeds) {
      targetedFactories.push(() => fetchEuraxessPage(params, opts));
    }
  }

  const [pool, targeted] = await Promise.all([
    loadDefaultUniversityPool(false),
    runInBatches(targetedFactories, 4),
  ]);

  const combined = mergeOpportunities([pool, ...targeted.map((t) => t.items)]);

  // Update in-memory pool with newly discovered unique university items so subsequent searches are even richer
  if (combined.length > pool.length) {
    defaultPoolCache = { items: combined.slice(0, 450), fetchedAt: Date.now() };
  }

  const filtered = hasFilters
    ? combined
        .filter((item) => matchesOpportunityFilters(item, { q, country, degree, field }))
        .sort((a, b) => {
          if (field && field.toLowerCase() !== "all fields") {
            const aAll = (a.researchFields || [a.area]).every((f) => f.toLowerCase() === "all fields");
            const bAll = (b.researchFields || [b.area]).every((f) => f.toLowerCase() === "all fields");
            if (aAll !== bAll) return aAll ? 1 : -1;
          }
          return 0;
        })
    : combined;

  return {
    opportunities: filtered,
    hasMore: page < 15,
    page,
  };
}

/**
 * Legacy helper signature retained for catalog bootstrap & callers.
 */
export async function fetchLiveOpportunities(pages = 2, query = ""): Promise<Opportunity[]> {
  const result = await discoverLiveOpportunities({
    q: query,
    page: 0,
    forceRefresh: pages > 2,
  });
  return result.opportunities;
}

export async function fetchLiveSeedProfessors(query = "machine learning"): Promise<Professor[]> {
  const params = new URLSearchParams({
    search: query,
    filter: "from_publication_date:2023-01-01",
    sort: "cited_by_count:desc",
    per_page: "15",
  });
  try {
    const { response: res } = await fetchOpenAlexWithFallback(
      `https://api.openalex.org/works?${params}`,
      { cache: "no-store", timeoutMs: 10000 },
    );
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
