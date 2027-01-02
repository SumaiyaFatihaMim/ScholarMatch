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

export const CV_EXTRACTION_INSTRUCTIONS = `First verify whether this document is genuinely a personal CV, academic Curriculum Vitae, or resume belonging to an individual applicant (describing their own education, degrees, skills, experience, projects, or research history).
Do NOT treat random PDFs, research papers, lecture slides, syllabi, articles, textbooks, invoices, receipts, application forms, certificates without a resume, or blank/unreadable documents as a CV.

Reply with a single JSON object (no markdown fences) containing:
- isCv (boolean, REQUIRED): true ONLY if the document is clearly a personal CV or resume; false for any other document type.
- documentType (string, REQUIRED): short 2-5 word label of what the document actually is (e.g. "Academic CV", "Student Resume", "Research Paper", "Invoice", "Course Syllabus", "Unrelated Document").

If isCv is false, omit all profile keys below and return ONLY {"isCv": false, "documentType": "..."}.
If isCv is true, extract ONLY facts explicitly present in the CV. Never fabricate an institution, qualification, grade, score, publication, or skill. Leave absent keys out:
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

export function validateCvExtractionPayload(raw: Record<string, unknown>): {
  valid: boolean;
  documentType: string;
  reason?: string;
} {
  const docType =
    typeof raw.documentType === "string" && raw.documentType.trim()
      ? raw.documentType.trim().slice(0, 80)
      : "non-CV document";

  if (raw.isCv === false) {
    return {
      valid: false,
      documentType: docType,
      reason: `This file appears to be a ${docType}, not a personal CV or academic resume. Please upload a valid CV/resume.`,
    };
  }
  return { valid: true, documentType: docType };
}

export function countMeaningfulCvSignals(profile: Partial<Profile>): number {
  let count = 0;
  if (profile.university?.trim()) count += 1;
  if (profile.currentDegree) count += 1;
  if (profile.graduationYear?.trim()) count += 1;
  if (profile.field?.trim()) count += 1;
  if (typeof profile.gpa === "number" && profile.gpa > 0) count += 1;
  if (typeof profile.ielts === "number" && profile.ielts > 0) count += 1;
  if (profile.skills?.trim()) count += 1;
  if (profile.interests?.trim()) count += 1;
  if (profile.projects?.trim()) count += 1;
  if (profile.affiliation?.trim()) count += 1;
  return count;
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
