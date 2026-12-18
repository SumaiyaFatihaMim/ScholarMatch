export type CountryOption = { code: string; name: string };

export const TARGET_COUNTRY_OPTIONS: CountryOption[] = [
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" },
  { code: "DE", name: "Germany" },
  { code: "NL", name: "Netherlands" },
  { code: "CH", name: "Switzerland" },
  { code: "SE", name: "Sweden" },
  { code: "FI", name: "Finland" },
  { code: "DK", name: "Denmark" },
  { code: "NO", name: "Norway" },
  { code: "FR", name: "France" },
  { code: "BE", name: "Belgium" },
  { code: "AT", name: "Austria" },
  { code: "IT", name: "Italy" },
  { code: "ES", name: "Spain" },
  { code: "IE", name: "Ireland" },
  { code: "AU", name: "Australia" },
  { code: "NZ", name: "New Zealand" },
  { code: "JP", name: "Japan" },
  { code: "KR", name: "South Korea" },
  { code: "SG", name: "Singapore" },
  { code: "CN", name: "China" },
  { code: "IN", name: "India" },
  { code: "BD", name: "Bangladesh" },
];

const ALIAS_TO_CODE: Record<string, string> = {
  usa: "US",
  "u.s.": "US",
  "u.s.a.": "US",
  "united states": "US",
  "united states of america": "US",
  uk: "GB",
  "u.k.": "GB",
  england: "GB",
  britain: "GB",
  "great britain": "GB",
  "united kingdom": "GB",
  holland: "NL",
  "the netherlands": "NL",
};

for (const item of TARGET_COUNTRY_OPTIONS) {
  ALIAS_TO_CODE[item.code.toLowerCase()] = item.code;
  ALIAS_TO_CODE[item.name.toLowerCase()] = item.code;
}

export function normalizeCountryCode(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === "all countries") return "";
  const lower = trimmed.toLowerCase();
  if (ALIAS_TO_CODE[lower]) return ALIAS_TO_CODE[lower];
  if (/^[a-z]{2}$/i.test(trimmed)) return trimmed.toUpperCase();
  return "";
}

export function countryLabel(value: string): string {
  const code = normalizeCountryCode(value);
  if (!code) return value;
  return TARGET_COUNTRY_OPTIONS.find((item) => item.code === code)?.name || value;
}

export function countryMatches(candidateCountry: string, selectedCountry: string, institution = ""): boolean {
  const rawSelected = selectedCountry.trim();
  if (!rawSelected || rawSelected.toLowerCase() === "all countries") return true;

  const targetCode = normalizeCountryCode(rawSelected);
  const candCode = normalizeCountryCode(candidateCountry);

  if (targetCode && candCode) {
    return targetCode === candCode;
  }

  const targetName = countryLabel(rawSelected).toLowerCase();
  const candLower = candidateCountry.trim().toLowerCase();
  if (candLower && candLower !== "unknown") {
    return candLower.includes(targetName) || targetName.includes(candLower);
  }

  return institution.toLowerCase().includes(targetName);
}
