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

  const limit = checkRateLimit(`ai-review:${user.id}:${getClientIp(request)}`, 15, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many review requests. Try again in ${limit.retryAfterSeconds}s.` },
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

  const kind = body.kind === "cv_bullets" ? "cv_bullets" : "sop";
  const text = typeof body.text === "string" ? body.text.trim().slice(0, 12000) : "";
  const targetField = typeof body.targetField === "string" ? body.targetField.trim().slice(0, 300) : "";
  if (text.length < 20) {
    return NextResponse.json({ error: "Enter at least 20 characters to review." }, { status: 400 });
  }

  const prompt =
    kind === "cv_bullets"
      ? `Rewrite and tighten the student's project/experience bullets below for a graduate research application in "${targetField || "their target field"}". Do NOT invent metrics or experience. Return JSON ONLY: {"summary": "...", "strengths": ["..."], "suggestions": ["..."], "rewrittenBullets": ["..."]}.\n\nText:\n${text}`
      : `Review the student's Statement of Purpose (SOP) draft below for a graduate research application in "${targetField || "their target field"}". Check clarity, research motivation, specificity, and structure. Never fabricate credentials. Return JSON ONLY: {"summary": "...", "strengths": ["..."], "suggestions": ["..."]}.\n\nDraft:\n${text}`;

  const quota = await spendQuota(user, "ai_credits");
  if (quota.denied) return quota.denied;

  try {
    const result = await generateWithGeminiFallback(prompt, {
      models: GEMINI_EMAIL_MODELS,
      jsonMode: true,
      maxTokens: 2048,
      systemInstruction: "You are a constructive graduate admissions advisor. Provide specific, factual feedback.",
    });
    const parsed = extractJsonObject<{
      summary?: string;
      strengths?: string[];
      suggestions?: string[];
      rewrittenBullets?: string[];
    }>(result.text);
    return NextResponse.json({
      review: {
        summary: String(parsed.summary || ""),
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String).slice(0, 6) : [],
        suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions.map(String).slice(0, 8) : [],
        rewrittenBullets: Array.isArray(parsed.rewrittenBullets) ? parsed.rewrittenBullets.map(String).slice(0, 8) : [],
      },
      modelUsed: result.modelUsed,
    });
  } catch (error) {
    await quota.refund();
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not complete AI review." },
      { status: 502 },
    );
  }
}
