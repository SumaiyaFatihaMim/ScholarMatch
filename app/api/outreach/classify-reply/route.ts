import { NextResponse } from "next/server";
import { extractJsonObject, GEMINI_EMAIL_MODELS, generateWithGeminiFallback } from "@/lib/ai";
import { getAuthenticatedUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const ALLOWED_CLASSES = ["Interested", "More Info", "Not Accepting", "Referral", "Auto-Reply"] as const;

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const limit = checkRateLimit(`ai-classify:${user.id}:${getClientIp(request)}`, 20, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Try again in ${limit.retryAfterSeconds}s.` },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const replyText = typeof body.replyText === "string" ? body.replyText.trim().slice(0, 6000) : "";
  if (replyText.length < 5) {
    return NextResponse.json({ error: "Paste the professor's reply text to classify." }, { status: 400 });
  }

  const prompt = `Classify this email reply from a professor into EXACTLY one category: "Interested", "More Info", "Not Accepting", "Referral", or "Auto-Reply".
Also provide a 1-sentence explanation, a recommended next action, and if it is an Auto-Reply with a return date mention it.
Return valid JSON ONLY: {"label": "...", "summary": "...", "nextAction": "...", "returnDate": null}.

Reply text:
${replyText}`;

  try {
    const result = await generateWithGeminiFallback(prompt, {
      models: GEMINI_EMAIL_MODELS,
      jsonMode: true,
      maxTokens: 1024,
    });
    const parsed = extractJsonObject<{
      label?: string;
      summary?: string;
      nextAction?: string;
      returnDate?: string | null;
    }>(result.text);
    const label = ALLOWED_CLASSES.find((c) => c.toLowerCase() === String(parsed.label || "").toLowerCase()) || "More Info";
    return NextResponse.json({
      classification: {
        label,
        summary: String(parsed.summary || ""),
        nextAction: String(parsed.nextAction || ""),
        returnDate: parsed.returnDate ? String(parsed.returnDate) : null,
      },
      modelUsed: result.modelUsed,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not classify reply." },
      { status: 502 },
    );
  }
}
