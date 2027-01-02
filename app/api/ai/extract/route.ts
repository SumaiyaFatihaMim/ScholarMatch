import { NextRequest, NextResponse } from "next/server";
import mammoth from "mammoth";
import { extractJsonObject, generateWithGeminiFallback, getConfiguredAIProviders } from "@/lib/ai";
import { getAuthenticatedUser } from "@/lib/auth";
import {
  CV_EXTRACTION_INSTRUCTIONS,
  cleanExtractedProfile,
  countMeaningfulCvSignals,
  validateCvExtractionPayload,
} from "@/lib/cv-extraction";
import { hasCvSignature } from "@/lib/cv-file";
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
  if (!(raw instanceof File) || raw.size === 0) {
    return NextResponse.json({ error: "Choose a non-empty PDF, DOCX, TXT, or MD CV first." }, { status: 400 });
  }
  if (raw.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "Files must be 5 MB or smaller." }, { status: 413 });
  }
  const lower = raw.name.toLowerCase();
  if (!/\.(pdf|docx|txt|md)$/.test(lower)) {
    return NextResponse.json({ error: "Supported types: PDF, DOCX, TXT or MD." }, { status: 415 });
  }

  const rawBuffer = Buffer.from(await raw.arrayBuffer());
  if (!hasCvSignature(raw.name, new Uint8Array(rawBuffer))) {
    return NextResponse.json(
      { error: "This file's binary content does not match its extension. Upload a valid PDF, DOCX, TXT, or MD CV." },
      { status: 415 },
    );
  }

  const quota = await spendQuota(user, "ai_credits");
  if (quota.denied) return quota.denied;

  try {
    let aiRes;
    if (lower.endsWith(".pdf")) {
      aiRes = await generateWithGeminiFallback(CV_EXTRACTION_INSTRUCTIONS, {
        pdfBase64: rawBuffer.toString("base64"),
        jsonMode: true,
        maxTokens: 8192,
      });
    } else {
      const text = lower.endsWith(".docx")
        ? (await mammoth.extractRawText({ buffer: rawBuffer })).value
        : rawBuffer.toString("utf8");
      if (text.trim().length < 40) {
        await quota.refund();
        return NextResponse.json(
          { error: "This file has too little text to be a CV or academic resume. Upload a complete CV file." },
          { status: 422 },
        );
      }
      aiRes = await generateWithGeminiFallback(`${CV_EXTRACTION_INSTRUCTIONS}\n\nDocument text:\n${text.slice(0, 45000)}`, {
        jsonMode: true,
        maxTokens: 8192,
      });
    }

    const obj = extractJsonObject<Record<string, unknown>>(aiRes.text);
    const verdict = validateCvExtractionPayload(obj);
    if (!verdict.valid) {
      await quota.refund();
      return NextResponse.json(
        {
          error:
            verdict.reason ||
            "This file does not appear to be a CV or academic resume. Please upload your actual CV.",
          documentType: verdict.documentType,
        },
        { status: 422 },
      );
    }

    const cleaned = cleanExtractedProfile(obj);
    const signalCount = countMeaningfulCvSignals(cleaned);
    if (signalCount < 2) {
      await quota.refund();
      return NextResponse.json(
        {
          error:
            "Could not verify this file as a CV or resume (too few education, skills, or research details found). Upload a valid CV or enter your details manually.",
          documentType: verdict.documentType,
        },
        { status: 422 },
      );
    }

    return NextResponse.json({
      profile: cleaned,
      documentType: verdict.documentType,
      provider: aiRes.provider,
      modelUsed: aiRes.modelUsed,
      note: `Verified ${verdict.documentType} via ${aiRes.modelUsed}. Review every field before relying on it.`,
    });
  } catch (e) {
    await quota.refund();
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not extract profile." },
      { status: 502 },
    );
  }
}
