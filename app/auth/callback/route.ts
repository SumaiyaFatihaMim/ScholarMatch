import { NextRequest, NextResponse } from "next/server";
import { findUserByEmail, getAuthenticatedUser, SESSION_COOKIE, SESSION_TTL_SECONDS, upsertOAuthUser } from "@/lib/auth";
import { saveGmailMailbox } from "@/lib/gmail";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

function safeNextPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  return value;
}

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const code = request.nextUrl.searchParams.get("code");
  const nextParam = request.nextUrl.searchParams.get("next");
  const oauthError = request.nextUrl.searchParams.get("error");

  if (oauthError || !code) {
    const dest = new URL("/sign-in", origin);
    dest.searchParams.set("error", "oauth");
    return NextResponse.redirect(dest);
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.session || !data.user?.email) {
      const dest = new URL("/sign-in", origin);
      dest.searchParams.set("error", "oauth");
      return NextResponse.redirect(dest);
    }

    const email = data.user.email.trim().toLowerCase();
    const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
    const displayName = String(meta.full_name || meta.name || email.split("@")[0] || "Scholar User");

    const existingSessionUser = await getAuthenticatedUser();
    let targetUser = existingSessionUser;
    let newSessionToken: string | null = null;

    if (!targetUser) {
      const existingAccount = await findUserByEmail(email);
      if (existingAccount?.isAdmin) {
        const dest = new URL("/sign-in", origin);
        dest.searchParams.set("role", "admin");
        dest.searchParams.set("error", "admin-oauth");
        return NextResponse.redirect(dest);
      }
      const upserted = await upsertOAuthUser(displayName, email);
      targetUser = upserted.user;
      newSessionToken = upserted.token;
    }

    if (data.session.provider_token) {
      await saveGmailMailbox(targetUser.id, {
        email,
        accessToken: data.session.provider_token,
        refreshToken: data.session.provider_refresh_token || null,
        expiresInSeconds: 3500,
        scope: "https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly",
      });
    }

    const destinationPath = nextParam
      ? safeNextPath(nextParam)
      : targetUser.isAdmin
        ? "/admin"
        : "/dashboard";
    const destination = new URL(destinationPath, origin);
    if (destinationPath === "/outreach" && data.session.provider_token) {
      destination.searchParams.set("gmail", "connected");
    }

    const response = NextResponse.redirect(destination);
    if (newSessionToken) {
      response.cookies.set(SESSION_COOKIE, newSessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: SESSION_TTL_SECONDS,
      });
    }
    return response;
  } catch (error) {
    console.error("Google OAuth callback error:", error);
    const dest = new URL("/sign-in", origin);
    dest.searchParams.set("error", "oauth");
    return NextResponse.redirect(dest);
  }
}
