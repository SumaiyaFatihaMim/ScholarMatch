import { NextResponse } from "next/server";
import type { QueryResultRow } from "pg";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { disconnectGmailMailbox, getGmailMailboxStatus } from "@/lib/gmail";

export const runtime = "nodejs";

interface LogRow extends QueryResultRow {
  recipient_id: string;
  recipient_email: string;
  subject: string;
  sent_at: string | Date;
}

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  try {
    const [mailbox, logs] = await Promise.all([
      getGmailMailboxStatus(user.id),
      getPool().query<LogRow>(
        `SELECT recipient_id, recipient_email, subject, sent_at
         FROM public.outreach_logs
         WHERE user_id = $1
         ORDER BY sent_at DESC
         LIMIT 200`,
        [user.id],
      ),
    ]);
    return NextResponse.json({
      mailbox,
      sentLogs: logs.rows.map((row) => ({
        recipientId: row.recipient_id,
        recipientEmail: row.recipient_email,
        subject: row.subject,
        sentAt: new Date(row.sent_at).toISOString(),
      })),
    });
  } catch (error) {
    console.error("Failed to load outreach status:", error);
    return NextResponse.json({ error: "Could not load Gmail connection status." }, { status: 503 });
  }
}

export async function DELETE() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  try {
    await disconnectGmailMailbox(user.id);
    return NextResponse.json({ disconnected: true });
  } catch (error) {
    console.error("Failed to disconnect Gmail:", error);
    return NextResponse.json({ error: "Could not disconnect Gmail." }, { status: 503 });
  }
}
