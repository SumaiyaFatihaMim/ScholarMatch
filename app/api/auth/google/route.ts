import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

function safeNextPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  return value;
}

export async function GET(request: NextRequest) {
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const origin = request.nextUrl.origin;
  const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent(next)}`;

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        scopes: "openid email profile https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly",
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
      },
    });
    if (error || !data?.url) {
      const dest = new URL("/sign-in", origin);
      dest.searchParams.set("error", "oauth");
      return NextResponse.redirect(dest);
    }
    return NextResponse.redirect(data.url);
  } catch (error) {
    console.error("Failed to start Google OAuth:", error);
    const dest = new URL("/sign-in", origin);
    dest.searchParams.set("error", "oauth");
    return NextResponse.redirect(dest);
  }
}
