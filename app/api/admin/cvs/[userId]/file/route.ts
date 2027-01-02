import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { cvContentType } from "@/lib/cv-file";
import { isCvStorageConfigured, readStoredCv } from "@/lib/cv-storage";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  const admin = await getAuthenticatedUser();
  if (!admin?.isAdmin) {
    return NextResponse.json({ error: "Administrator access is required." }, { status: 403 });
  }
  const { userId } = await context.params;
  if (!/^\d+$/.test(userId)) {
    return NextResponse.json({ error: "Invalid student ID." }, { status: 400 });
  }
  try {
    if (!isCvStorageConfigured()) {
      return NextResponse.json({ error: "CV storage is not configured." }, { status: 503 });
    }
    const cv = await readStoredCv(userId);
    if (!cv) {
      return NextResponse.json({ error: "No saved CV found for this user." }, { status: 404 });
    }

    const download = new URL(request.url).searchParams.has("download");
    const type = download
      ? cvContentType(cv.name) ?? "application/octet-stream"
      : "application/x-scholarmatch-cv";

    return new Response(cv.bytes, {
      headers: {
        "Content-Type": type,
        ...(download ? { "Content-Disposition": `attachment; filename="${cv.name}"` } : {}),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Could not open student CV for admin", error);
    return NextResponse.json({ error: "Could not load this student CV. Try again." }, { status: 503 });
  }
}
