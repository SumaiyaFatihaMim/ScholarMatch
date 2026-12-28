import { NextResponse } from "next/server";
import { extractJsonObject, GEMINI_EMAIL_MODELS, generateWithGeminiFallback } from "@/lib/ai";
import { getAuthenticatedUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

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
  const profPaper = String(professor.paper || "").slice(0, 500);
  const profTopics = Array.isArray(professor.topics)
    ? professor.topics.map(String).slice(0, 6).join(", ")
    : "";

  const studentName = String(profile.name || user.name || "[Your Name]").slice(0, 100);
  const degree = String(profile.degree || "Master's").slice(0, 40);
  const field = String(profile.field || "").slice(0, 150);
  const university = String(profile.university || "").slice(0, 200);
  const interests = String(profile.interests || "").slice(0, 600);
  const skills = String(profile.skills || "").slice(0, 500);
  const projects = String(profile.projects || "").slice(0, 1500);
  const gpa = profile.gpa ? `${profile.gpa}/${profile.gpaScale || 4}` : "";

  const prompt = isFollowUp
    ? `Write a polite, short (70-110 words) single follow-up email from ${studentName} to ${profName} (${profInst}) following up on an earlier prospective ${degree} inquiry about ${profTopics || field || "their research"}. Reference only verified facts below. Never fabricate papers or achievements. Return JSON ONLY: {"subject": "...", "body": "..."}.

Student: ${studentName}, degree sought: ${degree}, field: ${field}, project: ${projects || "not provided"}.
Professor paper: ${profPaper || "not provided"}.`
    : `Write a highly personalized, ${tone} cold outreach email (130-190 words) from a prospective ${degree} student to a professor.
Rules:
- Use ONLY facts explicitly given below. NEVER fabricate publications, grades, awards, funding, or lab openings.
- Reference the professor's specific paper/topics naturally (if provided).
- Connect one concrete student project or skill to the professor's research.
- End with a respectful, clear ask (whether they anticipate openings for ${degree} supervision and offering to share a CV).
- Plain text body with clean paragraphs and sign-off with the student's name.
- Return valid JSON ONLY with keys: {"subject": "...", "body": "..."}.

Student Profile:
- Name: ${studentName}
- Current University: ${university || "not provided"}
- Degree Sought: ${degree}
- Field: ${field || "not provided"}
- GPA: ${gpa || "not provided"}
- Skills: ${skills || "not provided"}
- Research Interests: ${interests || "not provided"}
- Projects / Research Work: ${projects || "not provided"}

Professor Profile:
- Name: ${profName}
- Institution: ${profInst || "not provided"}
- Topics: ${profTopics || "not provided"}
- Representative / Recent Paper: ${profPaper || "not provided"}`;

  try {
    const result = await generateWithGeminiFallback(prompt, {
      models: GEMINI_EMAIL_MODELS,
      jsonMode: true,
      maxTokens: 2048,
      systemInstruction:
        "You are an expert academic writing assistant helping graduate students write respectful, authentic, concise emails to professors.",
    });
    const parsed = extractJsonObject<{ subject?: string; body?: string }>(result.text);
    const subject = typeof parsed.subject === "string" ? parsed.subject.trim() : "";
    const emailBody = typeof parsed.body === "string" ? parsed.body.trim() : "";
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
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not generate email draft." },
      { status: 502 },
    );
  }
}
