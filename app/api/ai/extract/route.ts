import { NextRequest, NextResponse } from "next/server";
import mammoth from "mammoth";
import { extractJsonObject, generateWithGeminiFallback, getConfiguredAIProviders } from "@/lib/ai";
import { getAuthenticatedUser } from "@/lib/auth";
import { CV_EXTRACTION_INSTRUCTIONS, cleanExtractedProfile } from "@/lib/cv-extraction";
import { isCvStorageConfigured, readStoredCv } from "@/lib/cv-storage";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { spendQuota } from "@/lib/subscriptions";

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
  let raw = data.get("file");
  if (data.get("useSaved") === "1") {
    try {
      const saved = isCvStorageConfigured() ? await readStoredCv(user.id) : null;
      if (!saved) return NextResponse.json({ error: "No saved CV found. Choose a file instead." }, { status: 404 });
      raw = new File([saved.bytes], saved.name);
    } catch (error) {
      console.error("Could not read saved CV for extraction", error);
      return NextResponse.json({ error: "Could not open your saved CV. Try again." }, { status: 503 });
    }
  }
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

  const quota = await spendQuota(user, "ai_credits");
  if (quota.denied) return quota.denied;

  try {
    let aiRes;
    if (lower.endsWith(".pdf")) {
      const bytes = Buffer.from(await raw.arrayBuffer());
      aiRes = await generateWithGeminiFallback(CV_EXTRACTION_INSTRUCTIONS, {
        pdfBase64: bytes.toString("base64"),
        jsonMode: true,
        maxTokens: 8192,
      });
    } else {
      const text = lower.endsWith(".docx")
        ? (await mammoth.extractRawText({ buffer: Buffer.from(await raw.arrayBuffer()) })).value
        : await raw.text();
      aiRes = await generateWithGeminiFallback(`${CV_EXTRACTION_INSTRUCTIONS}\n\nCV text:\n${text.slice(0, 45000)}`, {
        jsonMode: true,
        maxTokens: 8192,
      });
    }

    const obj = extractJsonObject<Record<string, unknown>>(aiRes.text);
    const cleaned = cleanExtractedProfile(obj);

    return NextResponse.json({
      profile: cleaned,
      provider: aiRes.provider,
      modelUsed: aiRes.modelUsed,
      note: `Extracted via ${aiRes.modelUsed}. Review every field before relying on it. Extraction does not store the file.`,
    });
  } catch (e) {
    await quota.refund();
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not extract profile." },
      { status: 502 },
    );
  }
}
