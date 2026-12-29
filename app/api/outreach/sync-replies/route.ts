import { NextResponse } from "next/server";
import type { QueryResultRow } from "pg";
import { extractJsonObject, GEMINI_EMAIL_MODELS, generateWithGeminiFallback } from "@/lib/ai";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { fetchGmailThreadReply, getValidGmailCredentials } from "@/lib/gmail";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const ALLOWED_CLASSES = ["Interested", "More Info", "Not Accepting", "Referral", "Auto-Reply"] as const;

interface SentThreadRow extends QueryResultRow {
  id: string | number;
  recipient_id: string;
  recipient_email: string;
  recipient_name: string | null;
  subject: string;
  provider_thread_id: string | null;
  status: string;
}

async function classifySnippet(text: string): Promise<{ label: string; summary: string }> {
  try {
    const result = await generateWithGeminiFallback(
      `Classify this professor email reply into EXACTLY one label: "Interested", "More Info", "Not Accepting", "Referral", or "Auto-Reply". Give a concise 1-sentence summary. Return JSON ONLY: {"label":"...","summary":"..."}.\n\nReply:\n${text.slice(0, 2500)}`,
      { models: GEMINI_EMAIL_MODELS, jsonMode: true, maxTokens: 512 },
    );
    const parsed = extractJsonObject<{ label?: string; summary?: string }>(result.text);
    const label =
      ALLOWED_CLASSES.find((c) => c.toLowerCase() === String(parsed.label || "").toLowerCase()) || "More Info";
    return { label, summary: String(parsed.summary || "").trim().slice(0, 400) };
  } catch {
    return { label: "More Info", summary: text.slice(0, 200) };
  }
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const limit = checkRateLimit(`sync-replies:${user.id}:${getClientIp(request)}`, 15, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Please wait ${limit.retryAfterSeconds}s before checking replies again.` },
      { status: 429 },
    );
  }

  try {
    const creds = await getValidGmailCredentials(user.id);
    const pool = getPool();
    const { rows } = await pool.query<SentThreadRow>(
      `SELECT id, recipient_id, recipient_email, recipient_name, subject, provider_thread_id, status
       FROM public.outreach_logs
       WHERE user_id = $1
         AND provider_thread_id IS NOT NULL
         AND status <> 'replied'
       ORDER BY sent_at DESC
       LIMIT 25`,
      [user.id],
    );

    let newReplies = 0;
    let needsReconnect = false;

    for (const row of rows) {
      if (!row.provider_thread_id) continue;
      const check = await fetchGmailThreadReply(creds.accessToken, row.provider_thread_id, creds.email);
      if (check.insufficientScope) {
        needsReconnect = true;
        break;
      }
      if (!check.replied) continue;

      const textForAI = check.bodyText || check.snippet || "";
      const classification = textForAI ? await classifySnippet(textForAI) : { label: "More Info", summary: "Reply received in Gmail." };
      const repliedAt = check.repliedAt || new Date().toISOString();
      const snippet = (check.snippet || "").slice(0, 300);

      await pool.query(
        `UPDATE public.outreach_logs
         SET status = 'replied',
             replied_at = $1,
             reply_classification = $2,
             reply_summary = $3,
             reply_snippet = $4
         WHERE id = $5 AND user_id = $6`,
        [repliedAt, classification.label, classification.summary, snippet, row.id, user.id],
      );

      const displayName = row.recipient_name || row.recipient_email;
      await pool.query(
        `INSERT INTO public.user_notifications (user_id, kind, title, message, link, meta_json)
         VALUES ($1, 'mail_reply', $2, $3, '/outreach', $4)`,
        [
          user.id,
          `Reply from ${displayName}`,
          `${classification.label}: ${classification.summary || snippet || "Open Outreach to read and respond."}`,
          JSON.stringify({
            recipientId: row.recipient_id,
            recipientEmail: row.recipient_email,
            classification: classification.label,
          }),
        ],
      );
      newReplies += 1;
    }

    if (needsReconnect) {
      return NextResponse.json({
        synced: false,
        newReplies: 0,
        needsReconnect: true,
        message: "Reconnect Gmail to grant read access for automatic reply notifications.",
      });
    }

    return NextResponse.json({
      synced: true,
      checked: rows.length,
      newReplies,
      needsReconnect: false,
    });
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === "42703" || code === "42P01") {
      return NextResponse.json({
        synced: false,
        newReplies: 0,
        migrationNeeded: true,
        message: "Apply database/notifications-replies-migration.sql to enable reply notifications.",
      });
    }
    const message = error instanceof Error ? error.message : "Could not sync replies from Gmail.";
    const status = message.includes("No Gmail account") || message.includes("expired") ? 403 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
