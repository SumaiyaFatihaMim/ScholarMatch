import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { MAX_STORED_CV_BYTES, cvContentType, hasCvSignature } from "@/lib/cv-file";
import { deleteStoredCvs, getStoredCv, isCvStorageConfigured, saveStoredCv } from "@/lib/cv-storage";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const failure = (error: string, status: number) =>
  NextResponse.json({ error }, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return failure("Please sign in again.", 401);
    const configured = isCvStorageConfigured();
    return NextResponse.json(
      { configured, cv: configured ? await getStoredCv(user.id) : null },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Could not load saved CV", error);
    return failure("Could not load your saved CV. Try again.", 503);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return failure("Please sign in again.", 401);
    if (!isCvStorageConfigured()) return failure("CV storage is not set up yet.", 503);
    const limit = checkRateLimit(`cv-save:${user.id}`, 10, 10 * 60 * 1000);
    if (!limit.allowed) return failure(`Too many uploads. Try again in ${limit.retryAfterSeconds}s.`, 429);
    if (Number(request.headers.get("content-length") || 0) > MAX_STORED_CV_BYTES + 100_000) {
      return failure("Saved CVs must be 4 MB or smaller.", 413);
    }

    let file: FormDataEntryValue | null;
    try {
      file = (await request.formData()).get("file");
    } catch {
      return failure("Invalid upload.", 400);
    }
    if (!(file instanceof File) || !file.size) return failure("Choose a CV file first.", 400);
    if (file.size > MAX_STORED_CV_BYTES) return failure("Saved CVs must be 4 MB or smaller.", 413);
    if (!cvContentType(file.name)) return failure("Supported types: PDF, DOCX, TXT or MD.", 415);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!hasCvSignature(file.name, bytes)) return failure("This file's content does not match its type.", 415);

    return NextResponse.json({ cv: await saveStoredCv(user.id, file.name, bytes) });
  } catch (error) {
    console.error("Could not save CV", error);
    return failure("Could not save your CV. Try again.", 503);
  }
}

export async function DELETE() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return failure("Please sign in again.", 401);
    if (!isCvStorageConfigured()) return failure("CV storage is not set up yet.", 503);
    await deleteStoredCvs(user.id);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Could not delete saved CV", error);
    return failure("Could not delete your CV. Try again.", 503);
  }
}
