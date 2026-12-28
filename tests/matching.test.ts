import assert from "node:assert/strict";
import test from "node:test";

import type { Opportunity, Professor, Profile } from "../lib/data.ts";
import {
  buildDraft,
  extractBasicCV,
  gapActions,
  profileStrength,
  scoreOpportunity,
  scoreProfessor,
  tier,
} from "../lib/matching.ts";

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    name: "Amina Rahman",
    email: "amina@university.edu",
    university: "BUET",
    graduationYear: "2026",
    degree: "PhD",
    field: "Computer Science",
    gpa: 3.8,
    gpaScale: 4,
    ielts: 7.5,
    skills: "Python, PyTorch, NLP, Machine Learning",
    interests: "Natural Language Processing, Machine Learning",
    projects: "Built a multilingual transformer pipeline for low-resource Bengali QA",
    targetCountries: "Germany, Netherlands",
    fundingRequired: true,
    statement: "Seeking PhD research in trustworthy NLP and efficient language models.",
    ...overrides,
  };
}

function makeOpportunity(overrides: Partial<Opportunity> = {}): Opportunity {
  return {
    id: "opp-1",
    title: "PhD in NLP",
    organization: "TU Munich",
    country: "Germany",
    type: "PhD",
    area: "Natural Language Processing",
    gpaMin: 3.3,
    ieltsMin: 6.5,
    skills: ["Python", "PyTorch"],
    funded: true,
    description: "Research on multilingual language models and machine learning.",
    ...overrides,
  };
}

test("scoreOpportunity returns Pass and high score when thresholds and skills match", () => {
  const fit = scoreOpportunity(makeProfile(), makeOpportunity());
  assert.equal(fit.eligibility, "Pass");
  assert.ok(fit.score >= 80, `Expected score >= 80, got ${fit.score}`);
  assert.equal(fit.gaps.length, 0);
  assert.ok(fit.reasons.length >= 2);
});

test("scoreOpportunity returns hard-gate score 0 when GPA fails minimum", () => {
  const fit = scoreOpportunity(makeProfile({ gpa: 2.9 }), makeOpportunity({ gpaMin: 3.5 }));
  assert.equal(fit.eligibility, "Not met");
  assert.equal(fit.score, 0);
  assert.ok(fit.gaps.some((g) => g.includes("GPA")));
});

test("scoreOpportunity returns hard-gate score 0 when IELTS fails minimum", () => {
  const fit = scoreOpportunity(makeProfile({ ielts: 6.0 }), makeOpportunity({ ieltsMin: 7.0 }));
  assert.equal(fit.eligibility, "Not met");
  assert.equal(fit.score, 0);
  assert.ok(fit.gaps.some((g) => g.includes("IELTS")));
});

test("scoreOpportunity returns Unknown when thresholds or scores are missing", () => {
  const missingProfileScore = scoreOpportunity(makeProfile({ gpa: 0 }), makeOpportunity({ gpaMin: 3.2 }));
  assert.equal(missingProfileScore.eligibility, "Unknown");
  assert.ok(missingProfileScore.score > 0);

  const missingOppThreshold = scoreOpportunity(makeProfile(), makeOpportunity({ gpaMin: null, ieltsMin: null }));
  assert.equal(missingOppThreshold.eligibility, "Unknown");
});

test("scoreProfessor respects explicit matchScore and computes clamped fallback otherwise", () => {
  const profWithScore: Professor = {
    id: "p1",
    name: "Dr. Hannah Weber",
    institution: "ETH Zurich",
    country: "CH",
    topics: ["NLP"],
    paper: "Efficient transformers",
    url: "https://example.edu/hannah",
    source: "openalex",
    accepting: "Unknown",
    matchScore: 93.4,
  };
  assert.equal(scoreProfessor(makeProfile(), profWithScore), 93);
  assert.equal(scoreProfessor(makeProfile(), { ...profWithScore, matchScore: 140 }), 100);
  assert.equal(scoreProfessor(makeProfile(), { ...profWithScore, matchScore: -12 }), 0);

  const computed = scoreProfessor(makeProfile(), {
    ...profWithScore,
    matchScore: undefined,
    topics: ["Natural Language Processing", "Machine Learning"],
    paper: "Multilingual language models",
  });
  assert.ok(computed >= 50 && computed <= 90, `Expected clamped score, got ${computed}`);
});

test("tier maps score bands to Match, Explore, and Reach", () => {
  assert.equal(tier(85), "Match");
  assert.equal(tier(72), "Match");
  assert.equal(tier(60), "Explore");
  assert.equal(tier(55), "Explore");
  assert.equal(tier(54), "Reach");
  assert.equal(tier(0), "Reach");
});

test("gapActions ranks improvements by impact on eligible >= 60 count", () => {
  const items = [makeOpportunity({ ieltsMin: 6.5, gpaMin: 3.2 })];
  const actions = gapActions(makeProfile({ ielts: 6.0, gpa: 3.6 }), items);
  assert.equal(actions.length, 3);
  assert.equal(actions[0].label, "IELTS 7.0");
  assert.equal(actions[0].impact, 1);
});

test("profileStrength returns 100 for complete profile and lower for empty profile", () => {
  assert.equal(profileStrength(makeProfile()), 100);
  const demo = profileStrength(
    makeProfile({
      name: "Demo Student",
      email: "",
      gpa: 0,
      ielts: 0,
      skills: "",
      interests: "",
      projects: "",
      statement: "",
      targetCountries: "",
    }),
  );
  assert.equal(demo, 0);
});

test("extractBasicCV extracts GPA, IELTS, email, and skills", () => {
  const parsed = extractBasicCV(
    "Contact: student@example.edu | CGPA: 3.82 | IELTS overall: 7.5 | Skills: Python, PyTorch, NLP, SQL",
  );
  assert.equal(parsed.gpa, 3.82);
  assert.equal(parsed.ielts, 7.5);
  assert.equal(parsed.email, "student@example.edu");
  assert.ok(parsed.skills?.includes("Python"));
  assert.ok(parsed.skills?.includes("PyTorch"));
  assert.ok(parsed.skills?.includes("NLP"));
  assert.ok(parsed.skills?.includes("SQL"));
});

test("buildDraft produces honest inquiry referencing overlapping topic", () => {
  const prof: Professor = {
    id: "p2",
    name: "Dr. Lukas Meyer",
    institution: "LMU Munich",
    country: "DE",
    topics: ["Computer Vision", "Natural Language Processing"],
    paper: "Survey on Transformers",
    url: "https://example.edu/lukas",
    source: "openalex",
    accepting: "Unknown",
  };
  const draft = buildDraft(makeProfile({ field: "Artificial Intelligence" }), prof);
  assert.ok(draft.subject.includes("Natural Language Processing"));
  assert.ok(draft.body.includes("Dear Dr. Lukas Meyer"));
  assert.ok(draft.body.includes("Amina Rahman"));
});
