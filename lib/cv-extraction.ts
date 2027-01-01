import type { Profile } from "./data";

// Limits mirror isValidProfile: one invalid field would stop the whole workspace from syncing.
const TEXT_LIMITS = {
  university: 200,
  field: 200,
  affiliation: 500,
  skills: 2000,
  interests: 2000,
  projects: 10000,
  targetCountries: 1000,
  statement: 10000,
} as const;

export const CV_EXTRACTION_INSTRUCTIONS = `Extract ONLY facts explicitly present in the CV. Never fabricate an institution, qualification, grade, score, publication, or skill. Reply with a JSON object (no markdown) using these keys, and leave absent keys out:
- university (string): current or most recent university
- graduationYear (number): four-digit completion or expected completion year of that most recent degree
- currentDegree: "Bachelor's" (including BSc, BA and BEng), "Master's" or "PhD": the highest degree completed or in progress
- degree: "Master's" or "PhD", only if explicitly indicated as the degree SOUGHT
- field (string): main field of study
- gpa (number), gpaScale (number): from the most recent degree; if the scale is unclear, omit gpaScale
- ielts (number): overall band; do not infer test results
- skills (string): every technical and research skill listed, comma-separated
- interests (string): research interests, comma-separated
- projects (string): every project, thesis, publication and piece of research work, one per line, with its details
- targetCountries (string): comma-separated, only if the CV states where the person wants to study
- affiliation (string): current lab, department or employer
- statement (string): the CV's objective, summary or research statement`;

function toNumber(value: unknown): number | null {
  const number = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof number === "number" && Number.isFinite(number) ? number : null;
}

/** Keeps only usable values, so blanks never overwrite what the student already entered. */
export function cleanExtractedProfile(raw: Record<string, unknown>): Partial<Profile> {
  const profile: Partial<Profile> = {};
  for (const key of Object.keys(TEXT_LIMITS) as (keyof typeof TEXT_LIMITS)[]) {
    const value = raw[key];
    const text = Array.isArray(value)
      ? value.filter((item) => typeof item === "string").join(key === "projects" ? "\n" : ", ")
      : value;
    if (typeof text === "string" && text.trim()) profile[key] = text.trim().slice(0, TEXT_LIMITS[key]);
  }

  if (raw.degree === "Master's" || raw.degree === "PhD") profile.degree = raw.degree;

  if (raw.currentDegree === "Bachelor's" || raw.currentDegree === "Master's" || raw.currentDegree === "PhD") {
    profile.currentDegree = raw.currentDegree;
  }

  const year = toNumber(raw.graduationYear);
  if (year !== null && Number.isInteger(year) && year >= 1950 && year <= 2100) profile.graduationYear = String(year);

  const gpa = toNumber(raw.gpa);
  const scale = toNumber(raw.gpaScale);
  const knownScale = scale !== null && [4, 5, 10, 100].includes(scale);
  // Without a stated scale, only a value valid on every scale is safe to keep.
  if (gpa !== null && gpa > 0 && (knownScale ? gpa <= scale : scale === null && gpa <= 4)) {
    profile.gpa = gpa;
    if (knownScale) profile.gpaScale = scale;
  }

  const ielts = toNumber(raw.ielts);
  if (ielts !== null && ielts > 0 && ielts <= 9) profile.ielts = ielts;
  return profile;
}
