import assert from "node:assert/strict";
import test from "node:test";

import { cleanExtractedProfile } from "../lib/cv-extraction.ts";
import { initialProfile } from "../lib/data.ts";
import { isValidProfile } from "../lib/workspace-validation.ts";

const base = { ...initialProfile, name: "Test Student", email: "student@example.com" };

test("CV extraction keeps every supported profile field", () => {
  const result = cleanExtractedProfile({
    university: " Example University ", graduationYear: 2025, currentDegree: "Bachelor's", degree: "PhD", field: "CSE", gpa: "3.3", gpaScale: 4,
    ielts: 7.5, skills: ["Python", "SQL"], interests: "NLP", projects: ["Thesis", "App"],
    targetCountries: "Germany", affiliation: "AI Lab", statement: "Goal",
  });
  assert.deepEqual(result, {
    university: "Example University", graduationYear: "2025", currentDegree: "Bachelor's", degree: "PhD", field: "CSE", gpa: 3.3, gpaScale: 4,
    ielts: 7.5, skills: "Python, SQL", interests: "NLP", projects: "Thesis\nApp",
    targetCountries: "Germany", affiliation: "AI Lab", statement: "Goal",
  });
  assert.equal(isValidProfile({ ...base, ...result }), true);
});

test("CV extraction drops blanks and values that would block workspace sync", () => {
  const result = cleanExtractedProfile({
    university: " ", graduationYear: "May 2025", currentDegree: "Diploma", degree: "Bachelor's", gpa: 8.5, ielts: 75,
    skills: "x".repeat(5000), name: "Someone Else", email: "not-an-email",
  });
  assert.deepEqual(Object.keys(result), ["skills"]);
  assert.equal(isValidProfile({ ...base, ...result }), true);
  assert.deepEqual(cleanExtractedProfile({ gpa: 3.5, gpaScale: 7 }), {});
  assert.equal(isValidProfile({ ...base, currentDegree: "Diploma" }), false);
});
