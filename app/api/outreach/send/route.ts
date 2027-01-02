import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getValidGmailCredentials, sendGmailMessage } from "@/lib/gmail";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getDailySendLimit } from "@/lib/subscriptions";

export const runtime = "nodejs";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const limit = checkRateLimit(`send:${user.id}:${getClientIp(request)}`, 20, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Sending rate limit reached. Try again in ${limit.retryAfterSeconds}s.` },
      { status: 429 },
    );
  }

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
  const to = typeof body.to === "string" ? body.to.trim().toLowerCase() : "";
  const subject = typeof body.subject === "string" ? body.subject.trim().slice(0, 500) : "";
  const textBody = typeof body.body === "string" ? body.body.trim().slice(0, 20000) : "";

  if (!recipientId || !EMAIL_REGEX.test(to)) {
    return NextResponse.json({ error: "Enter a valid recipient email address." }, { status: 400 });
  }
  if (!subject || !textBody) {
    return NextResponse.json({ error: "Subject and email body are required." }, { status: 400 });
  }

  try {
    const pool = getPool();

    // Enforce Do-Not-Contact list
    const dnc = await pool.query(
      "SELECT email FROM public.user_do_not_contact WHERE user_id=$1 AND LOWER(email)=LOWER($2) LIMIT 1",
      [user.id, to],
    );
    if (dnc.rows.length > 0) {
      return NextResponse.json(
        { error: `${to} is on your Do-Not-Contact list and cannot be emailed.` },
        { status: 403 },
      );
    }

    // Enforce the daily send cap: the student's own setting, within what their plan allows
    const planLimit = await getDailySendLimit(user.id);
    const prefRes = await pool.query<{ daily_send_cap: number }>(
      "SELECT daily_send_cap FROM public.user_preferences WHERE user_id=$1 LIMIT 1",
      [user.id],
    );
    const dailyCap = Math.max(1, Math.min(planLimit, prefRes.rows[0]?.daily_send_cap ?? 10));
    const sent24h = await pool.query<{ cnt: number }>(
      "SELECT COUNT(*)::int AS cnt FROM public.outreach_logs WHERE user_id=$1 AND sent_at >= NOW() - INTERVAL '24 hours'",
      [user.id],
    );
    if ((sent24h.rows[0]?.cnt ?? 0) >= dailyCap) {
      return NextResponse.json(
        { error: `Daily send cap reached (${dailyCap} emails / 24h). Your plan allows up to ${planLimit}. Change your cap in Settings, see Plans, or try tomorrow.` },
        { status: 429 },
      );
    }

    const creds = await getValidGmailCredentials(user.id);
    const result = await sendGmailMessage(creds.accessToken, {
      from: creds.email,
      to,
      subject,
      body: textBody,
    });

    const inserted = await pool.query<{ sent_at: string | Date }>(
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
