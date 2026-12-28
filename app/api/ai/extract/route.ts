import { NextRequest, NextResponse } from "next/server";
import mammoth from "mammoth";
import { extractJsonObject, generateWithGeminiFallback, getConfiguredAIProviders } from "@/lib/ai";
import { getAuthenticatedUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const limit = checkRateLimit(`ai-extract:${user.id}:${getClientIp(request)}`, 12, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Please try again in ${limit.retryAfterSeconds}s.` },
      { status: 429 },
    );
  }

  if (!getConfiguredAIProviders().length) {
    return NextResponse.json(
      { error: "AI extraction is not configured. Set GEMINI_API_K1 or ANTHROPIC_API_KEY in .env.local." },
      { status: 503 },
    );
  }

  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  }
  const raw = data.get("file");
  if (!(raw instanceof File)) {
    return NextResponse.json({ error: "Choose a PDF, DOCX or TXT file first." }, { status: 400 });
  }
  if (raw.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "Files must be 5 MB or smaller." }, { status: 413 });
  }
  const lower = raw.name.toLowerCase();
  if (!/\.(pdf|docx|txt|md)$/.test(lower)) {
    return NextResponse.json({ error: "Supported types: PDF, DOCX, TXT or MD." }, { status: 415 });
  }

  const instructions =
    `Extract ONLY facts explicitly present in the CV. Never fabricate an institution, qualification, grade, score, publication, or skill. Reply with a JSON object (no markdown) using keys: name (string), email (string), degree ("Master's" or "PhD" only if explicitly indicated as degree SOUGHT, otherwise omit), field (string), gpa (number), gpaScale (number), ielts (number), skills (comma-separated string), interests (string), projects (string), statement (string). Leave absent keys out. If GPA scale is unclear, omit gpaScale. Do not infer test results.`;

  try {
    let aiRes;
    if (lower.endsWith(".pdf")) {
      const bytes = Buffer.from(await raw.arrayBuffer());
      aiRes = await generateWithGeminiFallback(instructions, {
        pdfBase64: bytes.toString("base64"),
        jsonMode: true,
        maxTokens: 2048,
      });
    } else {
      const text = lower.endsWith(".docx")
        ? (await mammoth.extractRawText({ buffer: Buffer.from(await raw.arrayBuffer()) })).value
        : await raw.text();
      aiRes = await generateWithGeminiFallback(`${instructions}\n\nCV text:\n${text.slice(0, 45000)}`, {
        jsonMode: true,
        maxTokens: 2048,
      });
    }

    const obj = extractJsonObject<Record<string, unknown>>(aiRes.text);
    const fields = ["name", "email", "degree", "field", "gpa", "gpaScale", "ielts", "skills", "interests", "projects", "statement"];
    const cleaned: Record<string, unknown> = {};
    for (const field of fields) {
      const v = obj[field];
      if (field === "gpa" || field === "gpaScale" || field === "ielts") {
        if (typeof v === "number" && Number.isFinite(v) && v >= 0) cleaned[field] = v;
      } else if (typeof v === "string" && v.length < 6000) {
        cleaned[field] = v;
      }
    }

    return NextResponse.json({
      profile: cleaned,
      provider: aiRes.provider,
      modelUsed: aiRes.modelUsed,
      note: `Extracted via ${aiRes.modelUsed}. Review every field before relying on it; uploaded files are not stored.`,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not extract profile." },
      { status: 502 },
    );
  }
}
