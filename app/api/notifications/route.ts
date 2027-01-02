import { NextResponse } from "next/server";
import type { QueryResultRow } from "pg";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { notifyPlanEnded } from "@/lib/subscriptions";

export const runtime = "nodejs";

interface NotificationRow extends QueryResultRow {
  id: string | number;
  kind: string;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string | Date;
}

function isMissingTable(error: unknown): boolean {
  const code = (error as { code?: string })?.code;
  return code === "42P01";
}

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  try {
    await notifyPlanEnded(user.id);
    const [listRes, unreadRes] = await Promise.all([
      getPool().query<NotificationRow>(
        `SELECT id, kind, title, message, link, is_read, created_at
         FROM public.user_notifications
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [user.id],
      ),
      getPool().query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
         FROM public.user_notifications
         WHERE user_id = $1 AND is_read = FALSE`,
        [user.id],
      ),
    ]);

    return NextResponse.json({
      notifications: listRes.rows.map((row) => ({
        id: String(row.id),
        kind: row.kind,
        title: row.title,
        message: row.message,
        link: row.link,
        isRead: Boolean(row.is_read),
        createdAt: new Date(row.created_at).toISOString(),
      })),
      unreadCount: unreadRes.rows[0]?.cnt ?? 0,
    });
  } catch (error) {
    if (isMissingTable(error)) {
      return NextResponse.json({ notifications: [], unreadCount: 0, migrationNeeded: true });
    }
    console.error("Failed to load notifications:", error);
    return NextResponse.json({ error: "Could not load notifications." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  let body: { id?: string; markAllRead?: boolean };
  try {
    body = (await request.json()) as { id?: string; markAllRead?: boolean };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  try {
    if (body.markAllRead) {
      await getPool().query(
        "UPDATE public.user_notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE",
        [user.id],
      );
      return NextResponse.json({ updated: true });
    }
    if (!body.id || !/^\d+$/.test(String(body.id))) {
      return NextResponse.json({ error: "Valid notification id is required." }, { status: 400 });
    }
    await getPool().query(
      "UPDATE public.user_notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2",
      [body.id, user.id],
    );
    return NextResponse.json({ updated: true });
  } catch (error) {
    if (isMissingTable(error)) {
      return NextResponse.json({ updated: false, migrationNeeded: true });
    }
    console.error("Failed to update notifications:", error);
    return NextResponse.json({ error: "Could not update notifications." }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  let body: { id?: string; clearRead?: boolean } = {};
  try {
    body = (await request.json()) as { id?: string; clearRead?: boolean };
  } catch {
    body = { clearRead: true };
  }

  try {
    if (body.id && /^\d+$/.test(String(body.id))) {
      await getPool().query(
        "DELETE FROM public.user_notifications WHERE id = $1 AND user_id = $2",
        [body.id, user.id],
      );
      return NextResponse.json({ deleted: true });
    }
    await getPool().query(
      "DELETE FROM public.user_notifications WHERE user_id = $1 AND is_read = TRUE",
      [user.id],
    );
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (isMissingTable(error)) {
      return NextResponse.json({ deleted: false, migrationNeeded: true });
    }
    console.error("Failed to delete notifications:", error);
    return NextResponse.json({ error: "Could not delete notifications." }, { status: 503 });
  }
}
