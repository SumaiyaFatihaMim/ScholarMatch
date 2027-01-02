import type { Opportunity } from "@/lib/data";

export const DEGREE_FILTER_OPTIONS = [
  "All degrees",
  "PhD",
  "Master's",
  "Postdoc",
  "Bachelor's",
] as const;

export type DegreeFilter = (typeof DEGREE_FILTER_OPTIONS)[number];

export type MainResearchFieldOption = {
  label: string;
  euraxessId?: string;
  aliases: string[];
};

export const MAIN_RESEARCH_FIELDS: MainResearchFieldOption[] = [
  {
    label: "Computer Science",
    euraxessId: "78",
    aliases: [
      "computer science",
      "artificial intelligence",
      "machine learning",
      "deep learning",
      "data science",
      "natural language processing",
      "computer vision",
      "software",
      "cybersecurity",
      "cybernetics",
      "informatics",
      "information science",
      "formal sciences",
      "robotics",
      "computational",
      "database",
      "programming",
      "nlp",
    ],
  },
  {
    label: "Engineering",
    euraxessId: "164",
    aliases: [
      "engineering",
      "technology",
      "electrical",
      "mechanical",
      "civil",
      "aerospace",
      "biomedical",
      "chemical engineering",
      "materials",
      "nanotechnology",
      "robotics",
      "telecommunications",
      "professions and applied sciences",
    ],
  },
  {
    label: "Biological Sciences",
    euraxessId: "38",
    aliases: [
      "biological sciences",
      "biology",
      "biotechnology",
      "genetics",
      "genomics",
      "bioinformatics",
      "microbiology",
      "molecular",
      "biochemistry",
      "ecology",
      "life sciences",
      "natural sciences",
    ],
  },
  {
    label: "Chemistry",
    euraxessId: "47",
    aliases: ["chemistry", "chemical", "biochemistry", "catalysis", "organic", "inorganic", "polymer", "natural sciences"],
  },
  {
    label: "Physics",
    euraxessId: "345",
    aliases: ["physics", "quantum", "optics", "photonics", "astrophysics", "astronomy", "condensed matter", "natural sciences"],
  },
  {
    label: "Mathematics",
    euraxessId: "298",
    aliases: ["mathematics", "statistics", "applied mathematics", "probability", "formal sciences", "cryptography"],
  },
  {
    label: "Medical Sciences",
    euraxessId: "313",
    aliases: [
      "medical sciences",
      "medicine",
      "neurosciences",
      "pharmacological sciences",
      "pharmacology",
      "public health",
      "clinical",
      "health sciences",
      "oncology",
      "immunology",
    ],
  },
  {
    label: "Environmental Science",
    euraxessId: "195",
    aliases: [
      "environmental science",
      "environmental",
      "climate",
      "sustainability",
      "renewable energy",
      "geosciences",
      "earth",
      "ecology",
      "forestry",
      "marine",
      "agricultural sciences",
    ],
  },
  {
    label: "Economics & Management",
    euraxessId: "117",
    aliases: [
      "economics",
      "management sciences",
      "business",
      "finance",
      "marketing",
      "entrepreneurship",
      "econometrics",
      "social sciences",
    ],
  },
  {
    label: "Social Sciences",
    euraxessId: "388",
    aliases: [
      "social sciences",
      "sociology",
      "political sciences",
      "psychological sciences",
      "psychology",
      "educational sciences",
      "communication sciences",
      "juridical sciences",
      "law",
      "anthropology",
      "demography",
      "geography",
    ],
  },
  {
    label: "Humanities & Arts",
    euraxessId: "223",
    aliases: [
      "humanities",
      "history",
      "philosophy",
      "literature",
      "language sciences",
      "linguistics",
      "cultural studies",
      "arts",
      "architecture",
      "ethics",
      "religious sciences",
    ],
  },
  {
    label: "Agricultural Sciences",
    euraxessId: "2",
    aliases: ["agricultural sciences", "agriculture", "agronomy", "food science", "veterinary", "forestry"],
  },
];

export const RESEARCH_FIELD_FILTER_OPTIONS = [
  "All fields",
  ...MAIN_RESEARCH_FIELDS.map((item) => item.label),
] as const;

export const EURAXESS_COUNTRY_IDS: Record<string, string> = {
  Austria: "791",
  Belgium: "792",
  "Bosnia and Herzegovina": "775",
  Bulgaria: "746",
  Croatia: "776",
  Cyprus: "777",
  "Czech Republic": "747",
  Denmark: "757",
  Estonia: "758",
  Finland: "760",
  France: "793",
  Germany: "794",
  Greece: "779",
  Hungary: "748",
  Iceland: "762",
  Ireland: "763",
  Israel: "730",
  Italy: "781",
  Latvia: "766",
  Lithuania: "767",
  Luxembourg: "796",
  Malta: "782",
  Netherlands: "798",
  Norway: "768",
  Poland: "749",
  Portugal: "784",
  Romania: "751",
  Slovakia: "753",
  Slovenia: "787",
  Spain: "788",
  Sweden: "770",
  Switzerland: "799",
  "Türkiye": "739",
  "United Kingdom": "771",
  "United States": "685",
  Canada: "682",
  Australia: "802",
  "New Zealand": "803",
  Japan: "698",
  Korea: "700",
  Singapore: "720",
  China: "694",
  "Hong Kong": "695",
  Taiwan: "1826",
  India: "705",
  "United Arab Emirates": "740",
  Qatar: "735",
  "Saudi Arabia": "736",
  Brazil: "668",
};

export function findEuraxessCountryId(countryName: string): string | null {
  const clean = countryName.trim().toLowerCase();
  if (!clean || clean === "all countries") return null;
  for (const [name, id] of Object.entries(EURAXESS_COUNTRY_IDS)) {
    if (name.toLowerCase() === clean) return id;
  }
  if (clean === "uk") return EURAXESS_COUNTRY_IDS["United Kingdom"];
  if (clean === "usa" || clean === "us") return EURAXESS_COUNTRY_IDS["United States"];
  if (clean === "turkey") return EURAXESS_COUNTRY_IDS["Türkiye"];
  if (clean === "south korea") return EURAXESS_COUNTRY_IDS.Korea;
  return null;
}

export function findEuraxessFieldId(fieldLabel: string): string | null {
  const clean = fieldLabel.trim().toLowerCase();
  if (!clean || clean === "all fields") return null;
  const match = MAIN_RESEARCH_FIELDS.find(
    (item) =>
      item.label.toLowerCase() === clean ||
      item.aliases.some((alias) => alias.toLowerCase() === clean),
  );
  return match?.euraxessId ?? null;
}

export function euraxessPositionForDegree(degree: string): string | null {
  const clean = degree.trim().toLowerCase();
  if (clean === "phd" || clean === "doctoral") return "php_positions";
  if (clean === "master's" || clean === "masters" || clean === "master") return "master_positions";
  if (clean === "postdoc" || clean === "postdoctoral") return "postdoc_positions";
  if (clean === "bachelor's" || clean === "bachelors" || clean === "bachelor") return "bachelor_positions";
  return null;
}

export function getOpportunityFields(o: Opportunity): string[] {
  const raw = [
    ...(Array.isArray(o.researchFields) ? o.researchFields : []),
    o.area,
  ];
  const seen = new Set<string>();
  const list: string[] = [];
  for (const item of raw) {
    const clean = (item || "").replace(/\s+/g, " ").trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    list.push(clean);
  }
  return list.length ? list : ["Research"];
}

export function resolveOpportunityDegree(o: Opportunity): string {
  const rawType = (o.type || "").trim();
  const titleLower = `${o.title} ${rawType}`.toLowerCase();
  if (rawType === "Master's" || /\b(master'?s?|msc|m\.sc)\b/i.test(titleLower)) return "Master's";
  if (rawType === "Postdoc" || /\b(postdoc|post-doc|postdoctoral)\b/i.test(titleLower)) return "Postdoc";
  if (rawType === "PhD" || /\b(phd|ph\.d|doctoral|doctorate|predoctoral|studentship)\b/i.test(titleLower)) return "PhD";
  if (rawType === "Bachelor's" || /\b(bachelor'?s?|bsc|undergraduate)\b/i.test(titleLower)) return "Bachelor's";
  if (o.careerStage?.toLowerCase().includes("r1")) return "PhD";
  if (o.careerStage?.toLowerCase().includes("r2")) return "Postdoc";
  return rawType || "Research";
}

export function resolveOpportunityKind(o: Opportunity): string {
  if (o.opportunityKind && o.opportunityKind.trim()) return o.opportunityKind.trim();
  const blob = `${o.title} ${o.type} ${o.description}`.toLowerCase();
  if (/\bscholarship(s)?\b/.test(blob)) return "Scholarship";
  if (/\bstudentship(s)?\b/.test(blob)) return "Studentship";
  if (/\bfellowship(s)?\b|\bmsca\b|\bmarie[\s-]curie\b/.test(blob)) return "Fellowship";
  if (/\bgrant(s)?\b/.test(blob)) return "Grant";
  const degree = resolveOpportunityDegree(o);
  if (degree === "Master's") return "Funded Master's";
  if (degree === "PhD") return "Funded PhD";
  if (degree === "Postdoc") return "Funded Postdoc";
  if (degree === "Bachelor's") return "Funded Bachelor's";
  return "Research Funding";
}

export function isFundingCallKind(o: Opportunity): boolean {
  const kind = resolveOpportunityKind(o).toLowerCase();
  return (
    kind.includes("scholarship") ||
    kind.includes("fellowship") ||
    kind.includes("studentship") ||
    kind.includes("grant") ||
    kind === "research funding" ||
    o.id.startsWith("euraxess-funding-")
  );
}

export type OpportunityFilterCriteria = {
  q?: string;
  country?: string;
  degree?: string;
  field?: string;
};

export function matchesOpportunityFilters(
  o: Opportunity,
  filters: OpportunityFilterCriteria,
): boolean {
  const country = (filters.country || "").trim();
  if (country && country.toLowerCase() !== "all countries") {
    const oppCountry = (o.country || "").trim().toLowerCase();
    const target = country.toLowerCase();
    const matchesCountry =
      oppCountry === target ||
      oppCountry.includes(target) ||
      target.includes(oppCountry);
    if (!matchesCountry) return false;
  }

  const degree = (filters.degree || "").trim();
  if (degree && degree.toLowerCase() !== "all degrees") {
    const degTarget = degree.toLowerCase();
    const resolved = resolveOpportunityDegree(o).toLowerCase();
    const blob = `${o.title} ${o.type} ${o.opportunityKind || ""} ${o.description}`.toLowerCase();
    if (degTarget === "master's") {
      if (resolved !== "master's" && !/\b(master'?s?|msc|m\.sc|graduate)\b/.test(blob)) return false;
    } else if (degTarget === "phd") {
      if (resolved !== "phd" && !/\b(phd|ph\.d|doctoral|doctorate|studentship|r1)\b/.test(blob)) return false;
    } else if (degTarget === "postdoc") {
      if (resolved !== "postdoc" && !/\b(postdoc|post-doc|postdoctoral|r2)\b/.test(blob)) return false;
    } else if (degTarget === "bachelor's") {
      if (resolved !== "bachelor's" && !/\b(bachelor'?s?|bsc|undergraduate)\b/.test(blob)) return false;
    } else if (resolved !== degTarget) {
      return false;
    }
  }

  const field = (filters.field || "").trim();
  if (field && field.toLowerCase() !== "all fields") {
    const entry = MAIN_RESEARCH_FIELDS.find(
      (item) => item.label.toLowerCase() === field.toLowerCase(),
    );
    const fieldsBlob = [
      o.area,
      ...(o.researchFields || []),
      o.department || "",
      o.title,
      o.description,
      ...o.skills,
    ]
      .join(" ")
      .toLowerCase();

    const isAllFieldsCall = (o.researchFields || [o.area]).some(
      (f) => f.trim().toLowerCase() === "all" || f.trim().toLowerCase() === "all fields",
    );

    if (entry) {
      const hit = entry.aliases.some((alias) => fieldsBlob.includes(alias));
      if (!hit && !isAllFieldsCall) return false;
    } else if (!fieldsBlob.includes(field.toLowerCase()) && !isAllFieldsCall) {
      return false;
    }
  }

  const q = (filters.q || "").trim().toLowerCase();
  if (q) {
    const searchable = [
      o.title,
      o.organization,
      o.department || "",
      o.country,
      o.city || "",
      o.type,
      o.opportunityKind || "",
      o.area,
      ...(o.researchFields || []),
      o.euFundingProgramme || "",
      o.fundingAmount || "",
      o.description,
      ...o.skills,
    ]
      .join(" ")
      .toLowerCase();
    const terms = q.split(/\s+/).filter((t) => t.length >= 2);
    if (terms.length > 0 && !terms.every((term) => searchable.includes(term))) {
      return false;
    }
  }

  return true;
}
