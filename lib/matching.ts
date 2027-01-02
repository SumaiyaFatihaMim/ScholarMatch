import { countryMatches } from "./countries";
import type { Professor, Profile } from "./data";

const SYNONYM_GROUPS: string[][] = [
  ["ml", "machine learning", "statistical learning", "pattern recognition"],
  ["dl", "deep learning", "neural networks", "representation learning"],
  ["nlp", "natural language processing", "computational linguistics", "language models", "llm", "large language models", "text mining"],
  ["ai", "artificial intelligence", "intelligent systems", "trustworthy ai", "responsible ai"],
  ["cv", "computer vision", "image processing", "visual recognition", "video understanding"],
  ["rl", "reinforcement learning", "multi-agent systems", "decision making"],
  ["data science", "data mining", "big data", "analytics", "statistics"],
  ["bioinformatics", "computational biology", "genomics", "biomedical informatics"],
  ["robotics", "autonomous systems", "control systems"],
  ["cybersecurity", "security", "network security", "privacy", "applied cryptography"],
  ["hci", "human computer interaction", "human-centered ai", "human centered ai"],
  ["software engineering", "program analysis", "formal methods", "computer science", "informatics"],
];

const STOP_WORDS = new Set([
  "and", "the", "for", "with", "from", "that", "this", "into", "using", "based",
  "research", "study", "studies", "science", "sciences", "analysis", "system", "systems",
]);

const normal = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim();

const tokens = (s: string) =>
  new Set(normal(s).split(" ").filter((x) => x.length >= 3 && !STOP_WORDS.has(x)));

function splitTerms(raw: string): string[] {
  return raw
    .split(/[,;/\n]+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 2);
}

function synonymGroupIndex(tag: string): number {
  const norm = normal(tag);
  if (!norm) return -1;
  return SYNONYM_GROUPS.findIndex((group) =>
    group.some((term) => norm === term || (term.length > 3 && norm.includes(term))),
  );
}

function termSimilarity(a: string, b: string): number {
  const na = normal(a);
  const nb = normal(b);
  if (!na || !nb) return 0;
  if (na === nb || na.includes(nb) || nb.includes(na)) return 1;

  const ga = synonymGroupIndex(na);
  const gb = synonymGroupIndex(nb);
  if (ga !== -1 && ga === gb) return 0.88;

  const ta = tokens(na);
  const tb = tokens(nb);
  if (!ta.size || !tb.size) return 0;
  const shared = [...ta].filter((word) => tb.has(word)).length;
  if (!shared) return 0;
  return shared / Math.min(ta.size, tb.size);
}

function textOverlap(source: string, target: string): number {
  const srcTokens = tokens(source);
  const tgtTokens = tokens(target);
  if (!srcTokens.size || !tgtTokens.size) return 0;
  let shared = 0;
  for (const word of srcTokens) {
    if (tgtTokens.has(word)) shared += 1;
  }
  const tokenRatio = shared / Math.min(srcTokens.size, tgtTokens.size);
  const ga = synonymGroupIndex(source);
  const gb = synonymGroupIndex(target);
  const synScore = ga !== -1 && ga === gb ? 0.75 : 0;
  return Math.max(tokenRatio, synScore);
}

export type ProfileStrengthItem = {
  key: string;
  label: string;
  group: "core" | "details";
  earned: number;
  max: number;
  done: boolean;
  hint: string;
};

export type ProfileStrengthBreakdown = {
  total: number;
  coreEarned: number;
  coreMax: 75;
  detailsEarned: number;
  detailsMax: 25;
  items: ProfileStrengthItem[];
};

/**
 * Deterministic 75% / 25% Profile Readiness score (0-100%, 0% when empty):
 * - 75% Core Priority: Target Countries (35%) + Main Field (20%) + Research Interests (20%)
 * - 25% Profile Details: Skills (7%) + Projects/Research (7%) + Academics (6%) + Research Statement (5%)
 */
export function profileStrengthBreakdown(p: Profile): ProfileStrengthBreakdown {
  const hasCountries = splitTerms(p.targetCountries).length > 0;
  const hasField = p.field.trim().length >= 2;
  const hasInterests = splitTerms(p.interests).length > 0;

  const hasSkills = splitTerms(p.skills).length > 0;
  const hasProjects = p.projects.trim().length >= 10;
  const hasUniOrDegree = p.university.trim().length >= 2 || Boolean(p.currentDegree);
  const hasScores = p.gpa > 0 || p.ielts > 0;
  const academicsEarned = (hasUniOrDegree ? 3 : 0) + (hasScores ? 3 : 0);
  const hasStatement = p.statement.trim().length >= 20;

  const items: ProfileStrengthItem[] = [
    {
      key: "targetCountries",
      label: "Target countries",
      group: "core",
      earned: hasCountries ? 35 : 0,
      max: 35,
      done: hasCountries,
      hint: hasCountries ? "Added" : "Required core priority",
    },
    {
      key: "field",
      label: "Main field of study",
      group: "core",
      earned: hasField ? 20 : 0,
      max: 20,
      done: hasField,
      hint: hasField ? "Added" : "Required core priority",
    },
    {
      key: "interests",
      label: "Research interests",
      group: "core",
      earned: hasInterests ? 20 : 0,
      max: 20,
      done: hasInterests,
      hint: hasInterests ? "Added" : "Required core priority",
    },
    {
      key: "skills",
      label: "Technical & research skills",
      group: "details",
      earned: hasSkills ? 7 : 0,
      max: 7,
      done: hasSkills,
      hint: hasSkills ? "Added" : "Missing",
    },
    {
      key: "projects",
      label: "Projects & research work",
      group: "details",
      earned: hasProjects ? 7 : 0,
      max: 7,
      done: hasProjects,
      hint: hasProjects ? "Added" : "Missing",
    },
    {
      key: "academics",
      label: "Academics (University, GPA / IELTS)",
      group: "details",
      earned: academicsEarned,
      max: 6,
      done: academicsEarned === 6,
      hint: academicsEarned === 6 ? "Complete" : academicsEarned > 0 ? "Partial" : "Missing",
    },
    {
      key: "statement",
      label: "Research statement / SOP",
      group: "details",
      earned: hasStatement ? 5 : 0,
      max: 5,
      done: hasStatement,
      hint: hasStatement ? "Added" : "Missing",
    },
  ];

  const coreEarned = items.filter((i) => i.group === "core").reduce((sum, i) => sum + i.earned, 0);
  const detailsEarned = items.filter((i) => i.group === "details").reduce((sum, i) => sum + i.earned, 0);
  return {
    total: coreEarned + detailsEarned,
    coreEarned,
    coreMax: 75,
    detailsEarned,
    detailsMax: 25,
    items,
  };
}

export function profileStrength(p: Profile): number {
  return profileStrengthBreakdown(p).total;
}

export type ProfessorScoreContext = {
  selectedCountries?: string[];
  selectedFields?: string[];
  keyword?: string;
};

export type ProfessorScoreBreakdown = {
  total: number;
  country: number;
  countryMax: 30;
  field: number;
  fieldMax: 45;
  coreTotal: number;
  coreMax: 75;
  profileDetails: number;
  profileDetailsMax: 15;
  academicSignals: number;
  academicSignalsMax: 10;
  detailsTotal: number;
  detailsMax: 25;
  countryMatched: boolean;
  matchedFieldCount: number;
};

/**
 * Deterministic 75% / 25% Scholar Match Score (0-100%, ZERO arbitrary floor):
 * - 75% Main Priority:
 *     * Country match: 30% (matches selected search countries or profile target countries)
 *     * Field & research alignment: 45% (matches profile field/interests + active topics/keyword)
 * - 25% Other Profile Details & Signals:
 *     * Skills, projects & SOP alignment: 15% (skills 6% + projects 6% + statement 3%)
 *     * Academic & scholar verification signals: 10% (student academics 5% + scholar domain/email/h-index 5%)
 */
export function scoreProfessorBreakdown(
  p: Profile,
  prof: Professor,
  context: ProfessorScoreContext = {},
): ProfessorScoreBreakdown {
  const activeCountries = (context.selectedCountries || []).map((c) => c.trim()).filter(Boolean);
  const profileCountries = splitTerms(p.targetCountries);
  const effectiveCountries = activeCountries.length ? activeCountries : profileCountries;

  const countryMatched =
    effectiveCountries.length > 0 &&
    countryMatches(prof.country || "", effectiveCountries, prof.institution || "");
  const country = countryMatched ? 30 : 0;

  // Field & research topic alignment (0..45)
  const profileFieldTerms = [...splitTerms(p.field), ...splitTerms(p.interests)];
  const searchFieldTerms = [
    ...(context.selectedFields || []).map((f) => f.trim()).filter((f) => f.length >= 2),
    ...((context.keyword || "").trim().length >= 2 ? [(context.keyword || "").trim()] : []),
  ];

  const allTargetTerms: string[] = [];
  const seenTerms = new Set<string>();
  for (const term of [...profileFieldTerms, ...searchFieldTerms]) {
    const key = normal(term);
    if (key && !seenTerms.has(key)) {
      seenTerms.add(key);
      allTargetTerms.push(term);
    }
  }

  const profTopics = [...new Set([...(prof.matchedTags || []), ...(prof.topics || [])].filter(Boolean))];
  const profCombined = `${profTopics.join(" ")} ${prof.paper || ""}`.trim();

  let field = 0;
  let matchedFieldCount = 0;
  if (allTargetTerms.length > 0 && profCombined) {
    const termScores: number[] = [];
    let profileTermMatched = false;

    for (const term of allTargetTerms) {
      let bestForTerm = textOverlap(term, profCombined);
      for (const topic of profTopics) {
        const sim = termSimilarity(term, topic);
        if (sim > bestForTerm) bestForTerm = sim;
      }
      termScores.push(bestForTerm);
      if (bestForTerm >= 0.45) {
        matchedFieldCount += 1;
        if (profileFieldTerms.some((pt) => normal(pt) === normal(term))) {
          profileTermMatched = true;
        }
      }
    }

    // Also credit explicit pipeline matchedTags if the student's profile interests align
    if (matchedFieldCount === 0 && (prof.matchedTags?.length || 0) > 0) {
      for (const tag of prof.matchedTags || []) {
        if (allTargetTerms.some((term) => termSimilarity(term, tag) >= 0.45)) {
          matchedFieldCount += 1;
          termScores.push(0.85);
        }
      }
    }

    termScores.sort((a, b) => b - a);
    const bestOverall = termScores[0] ?? 0;
    if (bestOverall >= 0.35) {
      // Average over the top 2 terms so listing a broad parent degree (e.g. "Computer Science")
      // does not penalize exact research-interest matches.
      const topSlice = termScores.slice(0, Math.min(2, termScores.length));
      const topAvg = topSlice.reduce((sum, val) => sum + val, 0) / topSlice.length;
      const multiBonus = Math.min(1, matchedFieldCount / 2);
      const rawRatio = Math.min(1, bestOverall * 0.5 + topAvg * 0.3 + multiBonus * 0.2);
      // Full 45% requires profile field/interests alignment; search-only with blank profile caps at 38%
      const fieldCap = profileFieldTerms.length === 0 ? 38 : profileTermMatched ? 45 : 41;
      field = Math.round(rawRatio * fieldCap);
    }
  }

  // Other Profile Details: Skills (6%) + Projects (6%) + Statement (3%) = 15%
  const inMatchedDomain = field >= 20;
  let skillsPts = 0;
  if (splitTerms(p.skills).length > 0) {
    const skillOverlap = textOverlap(p.skills, profCombined);
    if (skillOverlap >= 0.2) {
      skillsPts = Math.min(6, Math.max(2, Math.round(skillOverlap * 7)));
    } else if (inMatchedDomain) {
      skillsPts = 2;
    }
  }

  let projectsPts = 0;
  if (p.projects.trim().length >= 10) {
    const projOverlap = textOverlap(p.projects, profCombined);
    if (projOverlap >= 0.15) {
      projectsPts = Math.min(6, Math.max(2, Math.round(projOverlap * 8)));
    } else if (inMatchedDomain) {
      projectsPts = 2;
    }
  }

  let statementPts = 0;
  if (p.statement.trim().length >= 20) {
    const stmtOverlap = textOverlap(p.statement, profCombined);
    if (stmtOverlap >= 0.15) {
      statementPts = Math.min(3, Math.max(1, Math.round(stmtOverlap * 5)));
    } else if (inMatchedDomain) {
      statementPts = 1;
    }
  }

  const profileDetails = Math.min(15, skillsPts + projectsPts + statementPts);

  // Academic & Scholar Signals (10% = 5% student academics + 5% scholar verification/impact)
  let studentAcademic = 0;
  if (p.university.trim().length >= 2 || Boolean(p.currentDegree)) studentAcademic += 2;
  if (p.gpa > 0 || p.ielts > 0) studentAcademic += 2;
  if (Boolean(p.scholarUrl?.trim()) || (typeof p.hIndex === "number" && p.hIndex > 0)) studentAcademic += 1;

  let scholarSignal = 0;
  if (Boolean(prof.verifiedDomain?.trim()) || Boolean(prof.email?.trim())) scholarSignal += 2;
  const h = typeof prof.hIndex === "number" && Number.isFinite(prof.hIndex) ? prof.hIndex : 0;
  if (h >= 25) scholarSignal += 3;
  else if (h >= 10) scholarSignal += 2;
  else if (h >= 3) scholarSignal += 1;

  const academicSignals = Math.min(10, studentAcademic + scholarSignal);

  const coreTotal = country + field;
  const detailsTotal = profileDetails + academicSignals;
  const total = Math.min(100, Math.max(0, coreTotal + detailsTotal));

  return {
    total,
    country,
    countryMax: 30,
    field,
    fieldMax: 45,
    coreTotal,
    coreMax: 75,
    profileDetails,
    profileDetailsMax: 15,
    academicSignals,
    academicSignalsMax: 10,
    detailsTotal,
    detailsMax: 25,
    countryMatched,
    matchedFieldCount,
  };
}

export function scoreProfessor(
  p: Profile,
  prof: Professor,
  extraTopicsOrContext: string[] | ProfessorScoreContext = [],
): number {
  const ctx: ProfessorScoreContext = Array.isArray(extraTopicsOrContext)
    ? { selectedFields: extraTopicsOrContext }
    : extraTopicsOrContext;
  return scoreProfessorBreakdown(p, prof, ctx).total;
}

export function extractBasicCV(text: string): Partial<Profile> {
  const gpa = text.match(/(?:CGPA|GPA)\s*(?::|=|-)?\s*(\d(?:\.\d{1,2})?)/i);
  const ielts = text.match(/IELTS\s*(?:(?:overall|band|score)\s*)?(?::|=|-)?\s*([4-9](?:\.5)?)/i);
  const email = text.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i);
  const skillList = [
    "Python",
    "React",
    "Next.js",
    "TypeScript",
    "Machine Learning",
    "Natural Language Processing",
    "NLP",
    "PyTorch",
    "TensorFlow",
    "Java",
    "SQL",
    "PostgreSQL",
    "Docker",
    "Research",
    "Data Analysis",
  ];
  const skills = skillList.filter((s) => text.toLowerCase().includes(s.toLowerCase()));
  return {
    ...(gpa ? { gpa: Number(gpa[1]) } : {}),
    ...(ielts ? { ielts: Number(ielts[1]) } : {}),
    ...(email ? { email: email[0] } : {}),
    ...(skills.length ? { skills: skills.join(", ") } : {}),
  };
}

export function buildDraft(p: Profile, prof: Professor): { subject: string; body: string } {
  const common = prof.topics.filter((t) => textOverlap(`${p.interests} ${p.field} ${p.projects}`, t) > 0);
  const topic = common[0] || prof.topics[0] || "your research area";
  const subject = `Prospective ${p.degree} student: interest in ${topic}`;
  const name = !p.name || p.name === "Demo Student" ? "[Your name]" : p.name;
  const uni = prof.institution ? ` at ${prof.institution}` : "";
  const body = `Dear ${prof.name},\n\nI am exploring ${p.degree} research opportunities in ${p.field || "my field"} and came across your work${uni} related to ${topic}.\n\nMy relevant background includes ${p.projects.trim() || "[briefly describe a verified project]"}. I am especially interested in ${p.interests.trim() || "[your research interests]"}.\n\nCould you let me know whether your group expects to consider new students or collaborators, or whether there is an appropriate application route I should follow? I would be glad to share my CV and further details.\n\nThank you for your time.\n\nBest regards,\n${name}`;
  return { subject, body };
}
