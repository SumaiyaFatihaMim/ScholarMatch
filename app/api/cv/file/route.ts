import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { cvContentType } from "@/lib/cv-file";
import { isCvStorageConfigured, readStoredCv } from "@/lib/cv-storage";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
    const cv = isCvStorageConfigured() ? await readStoredCv(user.id) : null;
    if (!cv) return NextResponse.json({ error: "No saved CV found." }, { status: 404 });

    // The in-page viewer gets a neutral type, because download managers grab PDF responses.
    const download = new URL(request.url).searchParams.has("download");
    const type = download ? cvContentType(cv.name) ?? "application/octet-stream" : "application/x-scholarmatch-cv";
    return new Response(cv.bytes, {
      headers: {
        "Content-Type": type,
        ...(download ? { "Content-Disposition": `attachment; filename="${cv.name}"` } : {}),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Could not open saved CV", error);
    return NextResponse.json({ error: "Could not open your CV. Try again." }, { status: 503 });
  }
}
