import { NextResponse } from "next/server";
import { extractJsonObject, GEMINI_EMAIL_MODELS, generateWithGeminiFallback } from "@/lib/ai";
import { getAuthenticatedUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { spendQuota } from "@/lib/subscriptions";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const limit = checkRateLimit(`ai-draft:${user.id}:${getClientIp(request)}`, 20, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many draft requests. Try again in ${limit.retryAfterSeconds}s.` },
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

  const professor = (body.professor || {}) as Record<string, unknown>;
  const profile = (body.profile || {}) as Record<string, unknown>;
  const tone = typeof body.tone === "string" ? body.tone.trim().slice(0, 40) : "concise";
  const isFollowUp = body.followUp === true;

  const profName = String(professor.name || "Professor").slice(0, 200);
  const profInst = String(professor.institution || "").slice(0, 200);
  const profCountry = String(professor.country || "").slice(0, 100);
  const profPaper = String(professor.paper || "").slice(0, 500);
  const profTopics = Array.isArray(professor.topics)
    ? professor.topics.map(String).slice(0, 6).join(", ")
    : "";
  const matchedTags = Array.isArray(professor.matchedTags)
    ? professor.matchedTags.map(String).slice(0, 6).join(", ")
    : "";

  const studentName = String(profile.name || user.name || "[Your Name]").slice(0, 100);
  const degree = String(profile.degree || "Master's").slice(0, 40);
  const field = String(profile.field || "").slice(0, 150);
  const university = String(profile.university || "").slice(0, 200);
  const graduationYear = String(profile.graduationYear || "").slice(0, 10);
  const interests = String(profile.interests || "").slice(0, 600);
  const skills = String(profile.skills || "").slice(0, 500);
  const projects = String(profile.projects || "").slice(0, 1500);
  const statement = String(profile.statement || "").slice(0, 1200);
  const gpa = profile.gpa ? `${profile.gpa}/${profile.gpaScale || 4}` : "";
  const ielts = profile.ielts ? String(profile.ielts) : "";

  const prompt = isFollowUp
    ? `Write a polite, short (70-110 words) single follow-up email from ${studentName} to ${profName} (${profInst}) following up on an earlier ${degree} supervision or research collaboration inquiry about ${matchedTags || profTopics || field || "their research"}.
Rules:
- Reference only verified facts below. Never fabricate papers or achievements.
- Do NOT use emojis, em-dashes, en-dashes, or AI filler phrases ("I hope this email finds you well", "delve", "tapestry", "testament").
- Return JSON ONLY: {"subject": "...", "body": "..."}.

Student: ${studentName}, degree sought: ${degree}, field: ${field}, project: ${projects || "not provided"}.
Professor paper: ${profPaper || "not provided"}.`
    : `Write a highly personalized, ${tone} cold outreach email (130-195 words) from a prospective ${degree} student to a professor about potential research collaboration and supervision in their shared fields.
Rules:
- Use ONLY facts explicitly given below. NEVER fabricate publications, grades, awards, funding, or lab openings.
- Explicitly mention the professor's university/institution (${profInst || "their institution"}) and overlapping research fields naturally.
- Reference the professor's specific paper or topic naturally (if provided).
- Connect one concrete student project, skill, or research direction to the professor's work.
- End with a respectful, clear ask about potential research collaboration or ${degree} supervision openings, offering to share a CV.
- Plain text body with clean short paragraphs and sign-off with the student's name.
- STRICT STYLE: Do NOT use emojis, em-dashes, en-dashes, asterisks, or AI clichés ("I hope this email finds you well", "delve", "aligns seamlessly", "tapestry", "excited to reach out").
- Return valid JSON ONLY with keys: {"subject": "...", "body": "..."}.

Student Profile:
- Name: ${studentName}
- Current University: ${university || "not provided"}${graduationYear ? ` (Expected graduation: ${graduationYear})` : ""}
- Degree Sought: ${degree}
- Field: ${field || "not provided"}
- GPA: ${gpa || "not provided"}
- IELTS: ${ielts || "not provided"}
- Skills: ${skills || "not provided"}
- Research Interests: ${interests || "not provided"}
- Projects / Research Work: ${projects || "not provided"}
- Research Statement Excerpt: ${statement || "not provided"}

Professor & University Profile:
- Name: ${profName}
- University / Institution: ${profInst || "not provided"}${profCountry ? ` (${profCountry})` : ""}
- Matched Research Fields: ${matchedTags || "not specified"}
- Research Topics: ${profTopics || "not provided"}
- Representative / Recent Paper: ${profPaper || "not provided"}`;

  const quota = await spendQuota(user, "ai_credits");
  if (quota.denied) return quota.denied;

  try {
    const result = await generateWithGeminiFallback(prompt, {
      models: GEMINI_EMAIL_MODELS,
      jsonMode: true,
      maxTokens: 2048,
      systemInstruction:
        "You are an academic writing assistant helping students write direct, natural, respectful emails to professors. Never use emojis, long em-dashes, en-dashes, or robotic phrasing.",
    });
    const parsed = extractJsonObject<{ subject?: string; body?: string }>(result.text);
    const subject = typeof parsed.subject === "string"
      ? parsed.subject.replace(/[—–]/g, "-").trim()
      : "";
    const emailBody = typeof parsed.body === "string"
      ? parsed.body.replace(/[—–]/g, "-").trim()
      : "";
    if (!subject || !emailBody) {
      throw new Error("Model returned incomplete subject or body.");
    }
    return NextResponse.json({
      subject,
      body: emailBody,
      provider: result.provider,
      modelUsed: result.modelUsed,
    });
  } catch (error) {
    await quota.refund();
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not generate email draft." },
      { status: 502 },
    );
  }
}
