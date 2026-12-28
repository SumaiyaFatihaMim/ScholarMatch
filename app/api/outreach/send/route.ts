import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getValidGmailCredentials, sendGmailMessage } from "@/lib/gmail";

export const runtime = "nodejs";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (body.approved !== true) {
    return NextResponse.json(
      { error: "Review and approve the draft before sending." },
      { status: 400 },
    );
  }

  const recipientId = typeof body.recipientId === "string" ? body.recipientId.trim().slice(0, 500) : "";
  const recipientName = typeof body.recipientName === "string" ? body.recipientName.trim().slice(0, 200) : "";
  const to = typeof body.to === "string" ? body.to.trim() : "";
  const subject = typeof body.subject === "string" ? body.subject.trim().slice(0, 500) : "";
  const textBody = typeof body.body === "string" ? body.body.trim().slice(0, 20000) : "";

  if (!recipientId || !EMAIL_REGEX.test(to)) {
    return NextResponse.json({ error: "Enter a valid recipient email address." }, { status: 400 });
  }
  if (!subject || !textBody) {
    return NextResponse.json({ error: "Subject and email body are required." }, { status: 400 });
  }

  try {
    const creds = await getValidGmailCredentials(user.id);
    const result = await sendGmailMessage(creds.accessToken, {
      from: creds.email,
      to,
      subject,
      body: textBody,
    });

    const inserted = await getPool().query<{ sent_at: string | Date }>(
      `INSERT INTO public.outreach_logs
         (user_id, recipient_id, recipient_email, recipient_name, subject, body, provider_message_id, provider_thread_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING sent_at`,
      [user.id, recipientId, to, recipientName || null, subject, textBody, result.id, result.threadId],
    );

    return NextResponse.json({
      sent: true,
      id: result.id,
      threadId: result.threadId,
      from: creds.email,
      sentAt: new Date(inserted.rows[0].sent_at).toISOString(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not send email via Gmail.";
    const status = message.includes("No Gmail account") || message.includes("expired") ? 403 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
