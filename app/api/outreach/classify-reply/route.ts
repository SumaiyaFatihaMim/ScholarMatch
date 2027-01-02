import { NextResponse } from "next/server";
import { extractJsonObject, GEMINI_EMAIL_MODELS, generateWithGeminiFallback } from "@/lib/ai";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { spendQuota } from "@/lib/subscriptions";

export const runtime = "nodejs";
export const maxDuration = 60;

const ALLOWED_CLASSES = ["Interested", "More Info", "Not Accepting", "Referral", "Auto-Reply"] as const;

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const limit = checkRateLimit(`ai-classify:${user.id}:${getClientIp(request)}`, 20, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Try again in ${limit.retryAfterSeconds}s.` },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const replyText = typeof body.replyText === "string" ? body.replyText.trim().slice(0, 6000) : "";
  const senderEmail = typeof body.senderEmail === "string" ? body.senderEmail.trim().toLowerCase().slice(0, 254) : "";
  const recordReply = body.recordReply === true;
  if (replyText.length < 5) {
    return NextResponse.json({ error: "Paste the professor's reply text to classify." }, { status: 400 });
  }

  const prompt = `Classify this email reply from a professor into EXACTLY one category: "Interested", "More Info", "Not Accepting", "Referral", or "Auto-Reply".
Also provide a 1-sentence explanation, a recommended next action, and if it is an Auto-Reply with a return date mention it.
Avoid emojis and long em-dashes in the summary.
Return valid JSON ONLY: {"label": "...", "summary": "...", "nextAction": "...", "returnDate": null}.

Reply text:
${replyText}`;

  const quota = await spendQuota(user, "ai_credits");
  if (quota.denied) return quota.denied;

  try {
    const result = await generateWithGeminiFallback(prompt, {
      models: GEMINI_EMAIL_MODELS,
      jsonMode: true,
      maxTokens: 1024,
    });
    const parsed = extractJsonObject<{
      label?: string;
      summary?: string;
      nextAction?: string;
      returnDate?: string | null;
    }>(result.text);
    const label = ALLOWED_CLASSES.find((c) => c.toLowerCase() === String(parsed.label || "").toLowerCase()) || "More Info";
    const summary = String(parsed.summary || "").replace(/[—–]/g, "-");
    const nextAction = String(parsed.nextAction || "").replace(/[—–]/g, "-");
    const returnDate = parsed.returnDate ? String(parsed.returnDate) : null;

    let notified = false;
    if (recordReply && senderEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderEmail)) {
      try {
        const pool = getPool();
        const updated = await pool.query<{ recipient_id: string; recipient_name: string | null }>(
          `UPDATE public.outreach_logs
           SET status = 'replied',
               replied_at = CURRENT_TIMESTAMP,
               reply_classification = $1,
               reply_summary = $2,
               reply_snippet = $3
           WHERE id = (
             SELECT id FROM public.outreach_logs
             WHERE user_id = $4 AND LOWER(recipient_email) = LOWER($5)
             ORDER BY sent_at DESC
             LIMIT 1
           )
           RETURNING recipient_id, recipient_name`,
          [label, summary, replyText.slice(0, 280), user.id, senderEmail],
        );
        const displayName = updated.rows[0]?.recipient_name || senderEmail;
        await pool.query(
          `INSERT INTO public.user_notifications (user_id, kind, title, message, link, meta_json)
           VALUES ($1, 'mail_reply', $2, $3, '/outreach', $4)`,
          [
            user.id,
            `Reply from ${displayName}`,
            `${label}: ${summary || replyText.slice(0, 180)}`,
            JSON.stringify({
              recipientEmail: senderEmail,
              recipientId: updated.rows[0]?.recipient_id || null,
              classification: label,
            }),
          ],
        );
        notified = true;
      } catch (dbErr) {
        console.warn("Could not persist classified reply:", dbErr);
      }
    }

    return NextResponse.json({
      classification: { label, summary, nextAction, returnDate },
      modelUsed: result.modelUsed,
      notified,
    });
  } catch (error) {
    await quota.refund();
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not classify reply." },
      { status: 502 },
    );
  }
}
