import { NextResponse } from "next/server";
import { extractJsonObject, GEMINI_EMAIL_MODELS, generateWithGeminiFallback } from "@/lib/ai";
import { getAuthenticatedUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { spendQuota } from "@/lib/subscriptions";

export const runtime = "nodejs";
export const maxDuration = 60;

type CandidateInput = {
  id: string;
  name: string;
  institution: string;
  country: string;
  topics: string[];
  matchedTags: string[];
  paper: string;
  hIndex: number | null;
  matchScore: number | null;
};

function cleanText(value: unknown, maxLen: number): string {
  return String(value ?? "")
    .replace(/[—–]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function sanitizeCandidates(raw: unknown): CandidateInput[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: CandidateInput[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === "string" ? obj.id.trim().slice(0, 500) : "";
    const name = cleanText(obj.name, 200);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);

    const topics = Array.isArray(obj.topics)
      ? obj.topics.map((t) => cleanText(t, 120)).filter(Boolean).slice(0, 6)
      : [];
    const matchedTags = Array.isArray(obj.matchedTags)
      ? obj.matchedTags.map((t) => cleanText(t, 120)).filter(Boolean).slice(0, 6)
      : [];
    const hIndex = typeof obj.hIndex === "number" && Number.isFinite(obj.hIndex) ? Math.round(obj.hIndex) : null;
    const matchScore =
      typeof obj.matchScore === "number" && Number.isFinite(obj.matchScore)
        ? Math.round(Math.min(100, Math.max(0, obj.matchScore)))
        : null;

    out.push({
      id,
      name,
      institution: cleanText(obj.institution, 200),
      country: cleanText(obj.country, 80),
      topics,
      matchedTags,
      paper: cleanText(obj.paper, 400),
      hIndex,
      matchScore,
    });
    if (out.length >= 20) break;
  }

  return out;
}

export async function POST(request: Request) {
  let user;
  try {
    user = await getAuthenticatedUser();
  } catch (error) {
    console.error("Auth check failed in suggest-scholars", error);
    return NextResponse.json({ error: "Could not verify your session. Try again." }, { status: 503 });
  }
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const limit = checkRateLimit(`ai-suggest:${user.id}:${getClientIp(request)}`, 15, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many suggestion requests. Try again in ${limit.retryAfterSeconds}s.` },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const candidates = sanitizeCandidates(body.scholars);
  if (candidates.length === 0) {
    return NextResponse.json({ error: "Run a scholar search first so AI can compare candidates." }, { status: 400 });
  }

  const profile = (body.profile && typeof body.profile === "object" && !Array.isArray(body.profile)
    ? body.profile
    : {}) as Record<string, unknown>;
  const filters = (body.filters && typeof body.filters === "object" && !Array.isArray(body.filters)
    ? body.filters
    : {}) as Record<string, unknown>;

  const degree = cleanText(profile.degree || "Master's", 40);
  const field = cleanText(profile.field, 150);
  const interests = cleanText(profile.interests, 600);
  const skills = cleanText(profile.skills, 500);
  const projects = cleanText(profile.projects, 1200);
  const statement = cleanText(profile.statement, 800);
  const hIndex = typeof profile.hIndex === "number" && Number.isFinite(profile.hIndex) && profile.hIndex > 0
    ? String(Math.round(profile.hIndex))
    : "";

  const filterCountries = Array.isArray(filters.countries)
    ? filters.countries.map((c) => cleanText(c, 60)).filter(Boolean).slice(0, 10).join(", ")
    : "";
  const filterTopics = Array.isArray(filters.topics)
    ? filters.topics.map((t) => cleanText(t, 80)).filter(Boolean).slice(0, 10).join(", ")
    : "";
  const filterKeyword = cleanText(filters.keyword, 150);

  const pickCount = candidates.length === 1 ? 1 : 2;
  const candidateBlock = candidates
    .map(
      (c, idx) =>
        `${idx + 1}. id: "${c.id}" | name: "${c.name}" | institution: "${c.institution || "Not listed"}" (${c.country || "Unknown"}) | topics: [${(c.matchedTags.length ? c.matchedTags : c.topics).join(", ") || "None"}] | paper: "${c.paper || "Not listed"}" | hIndex: ${c.hIndex ?? "Unknown"} | ruleScore: ${c.matchScore ?? "N/A"}%`,
    )
    .join("\n");

  const prompt = `Select the best ${pickCount} suitable supervisor candidate${pickCount > 1 ? "s" : ""} for this student strictly from the candidate list below.

Rules:
- Use ONLY exact "id" values from the candidate list. Never invent scholars, papers, lab openings, or credentials.
- Evaluate actual research topic/paper alignment with the student's background and active search filters, not just ruleScore alone.
- Keep each "reason" concise (1-2 short factual sentences, max 32 words) and each "outreachAngle" specific and practical (1 short sentence, max 22 words).
- Do NOT use emojis, em-dashes, en-dashes, asterisks, or AI filler words ("delve", "tapestry", "seamlessly").
- Return valid JSON ONLY with this exact schema:
{"summary": "1 concise sentence explaining the selection", "picks": [{"id": "exact id", "fitLabel": "Top pick", "reason": "...", "outreachAngle": "..."}]}
(For the second pick, set "fitLabel" to "Strong alternative".)

Student Profile:
- Target degree: ${degree}
- Field: ${field || "not provided"}
- Research interests: ${interests || "not provided"}
- Skills: ${skills || "not provided"}
- Projects / experience: ${projects || "not provided"}
- Statement excerpt: ${statement || "not provided"}
- Student h-index: ${hIndex || "not provided"}

Active Search Filters:
- Countries: ${filterCountries || "none"}
- Topics: ${filterTopics || "none"}
- Keyword: ${filterKeyword || "none"}

Candidates (${candidates.length}):
${candidateBlock}`;

  const quota = await spendQuota(user, "ai_credits");
  if (quota.denied) return quota.denied;

  try {
    const result = await generateWithGeminiFallback(prompt, {
      models: GEMINI_EMAIL_MODELS,
      jsonMode: true,
      maxTokens: 1536,
      systemInstruction:
        "You are an academic supervisor matching advisor. Pick the 1-2 best grounded fits from the provided candidate list using clear, direct, factual reasoning. Never use emojis or em-dashes.",
    });

    const parsed = extractJsonObject<{
      summary?: unknown;
      picks?: Array<Record<string, unknown>>;
    }>(result.text);

    const validIds = new Set(candidates.map((c) => c.id));
    const seenPickIds = new Set<string>();
    const picks: Array<{ id: string; fitLabel: string; reason: string; outreachAngle: string }> = [];

    if (Array.isArray(parsed.picks)) {
      for (const rawPick of parsed.picks) {
        if (!rawPick || typeof rawPick !== "object") continue;
        const id = typeof rawPick.id === "string" ? rawPick.id.trim() : "";
        if (!id || !validIds.has(id) || seenPickIds.has(id)) continue;
        seenPickIds.add(id);

        const reason = cleanText(rawPick.reason, 320);
        const outreachAngle = cleanText(rawPick.outreachAngle, 220);
        if (!reason) continue;

        picks.push({
          id,
          fitLabel: picks.length === 0 ? "Top pick" : "Strong alternative",
          reason,
          outreachAngle: outreachAngle || "Reference their listed recent paper and your matching project work.",
        });
        if (picks.length >= pickCount) break;
      }
    }

    if (picks.length === 0) {
      throw new Error("AI did not return a valid match from the current list. Please try again.");
    }

    return NextResponse.json({
      summary: cleanText(parsed.summary, 280) || "Selected based on research topic and paper alignment with your profile.",
      picks,
      provider: result.provider,
      modelUsed: result.modelUsed,
    });
  } catch (error) {
    await quota.refund();
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not generate scholar suggestions." },
      { status: 502 },
    );
  }
}
