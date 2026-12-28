import { NextResponse } from "next/server";
import type { QueryResultRow } from "pg";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPool } from "@/lib/db";

export const runtime = "nodejs";

interface DncRow extends QueryResultRow {
  id: string;
  email: string;
  reason: string | null;
  created_at: string | Date;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  try {
    const { rows } = await getPool().query<DncRow>(
      "SELECT id,email,reason,created_at FROM public.user_do_not_contact WHERE user_id=$1 ORDER BY created_at DESC",
      [user.id],
    );
    return NextResponse.json({
      items: rows.map((r) => ({
        id: r.id,
        email: r.email,
        reason: r.reason || "",
        createdAt: new Date(r.created_at).toISOString(),
      })),
    });
  } catch (error) {
    console.error("Failed to fetch DNC list:", error);
    return NextResponse.json({ error: "Could not load do-not-contact list." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : "Added by user";
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  try {
    await getPool().query(
      `INSERT INTO public.user_do_not_contact (user_id,email,reason)
       VALUES ($1,$2,$3)
       ON CONFLICT (user_id, LOWER(email)) DO UPDATE SET reason=EXCLUDED.reason`,
      [user.id, email, reason],
    );
    return NextResponse.json({ saved: true, email, reason });
  } catch (error) {
    console.error("Failed to save DNC entry:", error);
    return NextResponse.json({ error: "Could not save do-not-contact entry." }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email) return NextResponse.json({ error: "Email is required." }, { status: 400 });

  try {
    await getPool().query(
      "DELETE FROM public.user_do_not_contact WHERE user_id=$1 AND LOWER(email)=LOWER($2)",
      [user.id, email],
    );
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Failed to delete DNC entry:", error);
    return NextResponse.json({ error: "Could not remove do-not-contact entry." }, { status: 503 });
  }
}
