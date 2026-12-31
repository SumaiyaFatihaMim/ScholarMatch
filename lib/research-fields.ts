export const MAX_SEARCH_FIELDS = 8;

// Broad disciplines rarely appear verbatim in papers, so they are matched
// through OpenAlex's own field taxonomy (https://api.openalex.org/fields).
const DISCIPLINE_FIELD_IDS: Record<string, number> = {
  "computer science": 17,
  "computer science and engineering": 17,
  "computer engineering": 17,
  "computer science and information technology": 17,
  "information technology": 17,
  cse: 17,
  cs: 17,
  engineering: 22,
  mathematics: 26,
  physics: 31,
  chemistry: 16,
  "chemical engineering": 15,
  "materials science": 25,
  medicine: 27,
  neuroscience: 28,
  psychology: 32,
  economics: 20,
  business: 14,
  "business administration": 14,
  "social sciences": 33,
  "environmental science": 23,
};

const normalizeField = (field: string) =>
  field.toLowerCase().replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function disciplineFieldId(field: string): number | null {
  const key = normalizeField(field);
  return Object.hasOwn(DISCIPLINE_FIELD_IDS, key) ? DISCIPLINE_FIELD_IDS[key] : null;
}

/** Trims, bounds, and case-insensitively de-duplicates the `fields` query values. */
export function parseFieldList(values: string[]): string[] {
  const seen = new Set<string>();
  return values
    .map((value) => value.trim().slice(0, 100))
    .filter((value) => {
      const key = normalizeField(value);
      if (!/[\p{L}\p{N}]/u.test(value) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

// Drops OpenAlex query syntax so user text cannot break the boolean expression.
const plainTerms = (text: string) =>
  text
    .replace(/[^\p{L}\p{N}\s.+#-]/gu, " ")
    .replace(/\b(AND|OR|NOT)\b/g, (word) => word.toLowerCase())
    .replace(/\s+/g, " ")
    .trim();

/** Builds the OpenAlex /works query for a keyword narrowed by one selected field. */
export function buildWorksParams(keyword: string, field: string | null, countryCodes: string[]): URLSearchParams {
  const filters = [
    "from_publication_date:2022-01-01",
    `authorships.institutions.country_code:${countryCodes.join("|")}`,
  ];
  const fieldId = field ? disciplineFieldId(field) : null;
  if (fieldId !== null) filters.push(`primary_topic.field.id:${fieldId}`);

  const terms = [keyword, field && fieldId === null ? field : ""].map(plainTerms).filter(Boolean);
  const params = new URLSearchParams({ filter: filters.join(","), per_page: "30" });
  if (terms.length) params.set("search", terms.length > 1 ? terms.map((t) => `(${t})`).join(" AND ") : terms[0]);
  else params.set("sort", "cited_by_count:desc");
  return params;
}
