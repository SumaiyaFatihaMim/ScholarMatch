import "server-only";
import type { QueryResultRow } from "pg";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { getPool } from "@/lib/db";

interface MailboxRow extends QueryResultRow {
  email: string;
  encrypted_access_token: string;
  encrypted_refresh_token: string | null;
  token_expires_at: string | Date | null;
  scope: string | null;
  connected_at: string | Date;
}

export type GmailMailboxStatus = {
  connected: boolean;
  email?: string;
  connectedAt?: string;
  hasRefreshToken?: boolean;
};

export async function saveGmailMailbox(
  userId: string,
  params: {
    email: string;
    accessToken: string;
    refreshToken?: string | null;
    expiresInSeconds?: number;
    scope?: string;
  },
): Promise<void> {
  const encryptedAccess = encryptSecret(params.accessToken);
  const encryptedRefresh = params.refreshToken ? encryptSecret(params.refreshToken) : null;
  const expiresAt = params.expiresInSeconds
    ? new Date(Date.now() + params.expiresInSeconds * 1000)
    : new Date(Date.now() + 3500 * 1000);

  await getPool().query(
    `INSERT INTO public.user_mailboxes
       (user_id, provider, email, encrypted_access_token, encrypted_refresh_token, token_expires_at, scope)
     VALUES ($1, 'gmail', $2, $3, $4, $5, $6)
     ON CONFLICT (user_id) DO UPDATE SET
       email = EXCLUDED.email,
       encrypted_access_token = EXCLUDED.encrypted_access_token,
       encrypted_refresh_token = COALESCE(EXCLUDED.encrypted_refresh_token, public.user_mailboxes.encrypted_refresh_token),
       token_expires_at = EXCLUDED.token_expires_at,
       scope = COALESCE(EXCLUDED.scope, public.user_mailboxes.scope),
       updated_at = CURRENT_TIMESTAMP`,
    [userId, params.email, encryptedAccess, encryptedRefresh, expiresAt, params.scope || "gmail.send"],
  );
}

export async function getGmailMailboxStatus(userId: string): Promise<GmailMailboxStatus> {
  const { rows } = await getPool().query<MailboxRow>(
    `SELECT email, encrypted_refresh_token, connected_at
     FROM public.user_mailboxes
     WHERE user_id = $1 AND provider = 'gmail'
     LIMIT 1`,
    [userId],
  );
  const row = rows[0];
  if (!row) return { connected: false };
  return {
    connected: true,
    email: row.email,
    connectedAt: new Date(row.connected_at).toISOString(),
    hasRefreshToken: Boolean(row.encrypted_refresh_token),
  };
}

export async function disconnectGmailMailbox(userId: string): Promise<void> {
  await getPool().query("DELETE FROM public.user_mailboxes WHERE user_id = $1", [userId]);
}

async function refreshGoogleAccessToken(refreshToken: string): Promise<{ accessToken: string; expiresIn: number }> {
  const clientId = process.env.GOOGLE_CLIENT_ID || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || "";
  if (!clientId || !clientSecret) {
    throw new Error("Gmail access token expired. Reconnect Google or configure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.");
  }
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(10000),
  });
  const data = (await response.json()) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!response.ok || !data.access_token) {
    throw new Error(data.error_description || "Could not refresh Gmail token. Please reconnect your Google account.");
  }
  return { accessToken: data.access_token, expiresIn: data.expires_in || 3500 };
}

export async function getValidGmailCredentials(userId: string): Promise<{ email: string; accessToken: string }> {
  const { rows } = await getPool().query<MailboxRow>(
    `SELECT email, encrypted_access_token, encrypted_refresh_token, token_expires_at
     FROM public.user_mailboxes
     WHERE user_id = $1 AND provider = 'gmail'
     LIMIT 1`,
    [userId],
  );
  const row = rows[0];
  if (!row) {
    throw new Error("No Gmail account connected. Click Connect Gmail first.");
  }
  const expiresMs = row.token_expires_at ? new Date(row.token_expires_at).getTime() : 0;
  const stillValid = expiresMs > Date.now() + 60_000;
  if (stillValid) {
    return { email: row.email, accessToken: decryptSecret(row.encrypted_access_token) };
  }
  if (!row.encrypted_refresh_token) {
    throw new Error("Gmail session expired. Please reconnect your Google account.");
  }
  const refreshed = await refreshGoogleAccessToken(decryptSecret(row.encrypted_refresh_token));
  await saveGmailMailbox(userId, {
    email: row.email,
    accessToken: refreshed.accessToken,
    expiresInSeconds: refreshed.expiresIn,
  });
  return { email: row.email, accessToken: refreshed.accessToken };
}

function encodeMimeHeader(value: string): string {
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

export async function sendGmailMessage(
  accessToken: string,
  params: { from: string; to: string; subject: string; body: string },
): Promise<{ id: string; threadId: string }> {
  const rawLines = [
    `From: ${params.from}`,
    `To: ${params.to}`,
    `Subject: ${encodeMimeHeader(params.subject)}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: 8bit",
    "",
    params.body,
  ];
  const raw = Buffer.from(rawLines.join("\r\n"), "utf8").toString("base64url");

  const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ raw }),
    signal: AbortSignal.timeout(15000),
  });
  const payload = (await response.json()) as {
    id?: string;
    threadId?: string;
    error?: { message?: string };
  };
  if (!response.ok || !payload.id) {
    throw new Error(payload.error?.message || `Gmail API rejected the message (HTTP ${response.status}).`);
  }
  return { id: payload.id, threadId: payload.threadId || payload.id };
}

type GmailMessageHeader = { name?: string; value?: string };
type GmailMessagePayload = {
  headers?: GmailMessageHeader[];
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailMessagePayload[];
};
type GmailThreadMessage = {
  id?: string;
  internalDate?: string;
  snippet?: string;
  payload?: GmailMessagePayload;
};

function decodeBase64Url(data: string): string {
  try {
    return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
  } catch {
    return "";
  }
}

function extractPlainText(payload?: GmailMessagePayload): string {
  if (!payload) return "";
  if (payload.mimeType === "text/plain" && payload.body?.data) {
    return decodeBase64Url(payload.body.data).trim();
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      const text = extractPlainText(part);
      if (text) return text;
    }
  }
  if (payload.body?.data && (!payload.mimeType || payload.mimeType.startsWith("text/"))) {
    return decodeBase64Url(payload.body.data).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }
  return "";
}

export async function fetchGmailThreadReply(
  accessToken: string,
  threadId: string,
  ownEmail: string,
): Promise<{
  replied: boolean;
  insufficientScope?: boolean;
  from?: string;
  snippet?: string;
  bodyText?: string;
  repliedAt?: string;
}> {
  const response = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(threadId)}?format=full`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(12000),
    },
  );
  if (response.status === 403) {
    return { replied: false, insufficientScope: true };
  }
  if (!response.ok) {
    return { replied: false };
  }
  const data = (await response.json()) as { messages?: GmailThreadMessage[] };
  const messages = Array.isArray(data.messages) ? data.messages : [];
  const lowerOwn = ownEmail.trim().toLowerCase();

  const replyMessages = messages.filter((msg) => {
    const fromHeader = msg.payload?.headers?.find((h) => h.name?.toLowerCase() === "from")?.value || "";
    return fromHeader.length > 0 && !fromHeader.toLowerCase().includes(lowerOwn);
  });

  if (!replyMessages.length) return { replied: false };

  const latest = replyMessages[replyMessages.length - 1];
  const fromHeader = latest.payload?.headers?.find((h) => h.name?.toLowerCase() === "from")?.value || "";
  const bodyText = extractPlainText(latest.payload) || latest.snippet || "";
  const internalMs = Number(latest.internalDate || 0);
  const repliedAt = Number.isFinite(internalMs) && internalMs > 0
    ? new Date(internalMs).toISOString()
    : new Date().toISOString();

  return {
    replied: true,
    from: fromHeader,
    snippet: (latest.snippet || bodyText).slice(0, 280),
    bodyText: bodyText.slice(0, 4000),
    repliedAt,
  };
}
