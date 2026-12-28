import { NextResponse } from "next/server";
import type { QueryResultRow } from "pg";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { disconnectGmailMailbox, getGmailMailboxStatus } from "@/lib/gmail";

export const runtime = "nodejs";

interface LogRow extends QueryResultRow {
  id?: string | number;
  recipient_id: string;
  recipient_email: string;
  recipient_name?: string | null;
  subject: string;
  status?: string;
  sent_at: string | Date;
  replied_at?: string | Date | null;
  reply_classification?: string | null;
  reply_summary?: string | null;
  reply_snippet?: string | null;
  provider_thread_id?: string | null;
}

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  try {
    const mailbox = await getGmailMailboxStatus(user.id);
    let rows: LogRow[];
    try {
      const res = await getPool().query<LogRow>(
        `SELECT id, recipient_id, recipient_email, recipient_name, subject, status, sent_at,
                replied_at, reply_classification, reply_summary, reply_snippet, provider_thread_id
         FROM public.outreach_logs
         WHERE user_id = $1
         ORDER BY sent_at DESC
         LIMIT 200`,
        [user.id],
      );
      rows = res.rows;
    } catch (err) {
      if ((err as { code?: string })?.code !== "42703") throw err;
      const res = await getPool().query<LogRow>(
        `SELECT id, recipient_id, recipient_email, recipient_name, subject, sent_at, provider_thread_id
         FROM public.outreach_logs
         WHERE user_id = $1
         ORDER BY sent_at DESC
         LIMIT 200`,
        [user.id],
      );
      rows = res.rows;
    }

    return NextResponse.json({
      mailbox,
      sentLogs: rows.map((row) => ({
        id: row.id !== undefined ? String(row.id) : undefined,
        recipientId: row.recipient_id,
        recipientEmail: row.recipient_email,
        recipientName: row.recipient_name ?? null,
        subject: row.subject,
        status: row.status === "replied" ? "replied" : "sent",
        sentAt: new Date(row.sent_at).toISOString(),
        repliedAt: row.replied_at ? new Date(row.replied_at).toISOString() : null,
        replyClassification: row.reply_classification ?? null,
        replySummary: row.reply_summary ?? null,
        replySnippet: row.reply_snippet ?? null,
        threadId: row.provider_thread_id ?? null,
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
