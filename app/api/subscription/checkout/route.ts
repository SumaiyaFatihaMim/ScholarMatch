import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { startPayment } from "@/lib/payments";
import { getPlan, isBillingCycle, planPrice } from "@/lib/plans";
import { checkRateLimit } from "@/lib/rate-limit";
import { getPlanConfig, getSubscription, isMissingTable } from "@/lib/subscriptions";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
    if (user.isAdmin) return NextResponse.json({ error: "Administrator accounts do not use plans." }, { status: 403 });
    const limit = checkRateLimit(`checkout:${user.id}`, 10, 10 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json({ error: `Too many attempts. Try again in ${limit.retryAfterSeconds}s.` }, { status: 429 });
    }

    const { planId, cycle } = body;
    if ((planId !== "plus" && planId !== "pro") || !isBillingCycle(cycle)) {
      return NextResponse.json({ error: "Choose a paid plan and a billing period." }, { status: 400 });
    }
    const phone = typeof body.phone === "string" ? body.phone.replace(/[\s-]/g, "") : "";
    if (!/^\+?\d{6,15}$/.test(phone)) {
      return NextResponse.json({ error: "Enter a valid mobile number." }, { status: 400 });
    }
    const [config, current] = await Promise.all([getPlanConfig(), getSubscription(user.id)]);
    if (current.planId === planId && !current.periodEnd) {
      return NextResponse.json({ error: "You are already on this plan." }, { status: 409 });
    }
    if (planPrice(getPlan(config, planId), cycle) <= 0) {
      return NextResponse.json({ error: "This plan has no price, so it cannot be paid for online." }, { status: 400 });
    }

    // The return links must use the host the student signed in on, or their session is not found there.
    const host = request.headers.get("host");
    const origin = host ? `${request.nextUrl.protocol}//${host}` : request.nextUrl.origin;
    return NextResponse.json({ url: await startPayment(user, planId, cycle, phone, origin) });
  } catch (error) {
    if (isMissingTable(error)) {
      return NextResponse.json({ error: "Online payment is not set up yet." }, { status: 503 });
    }
    console.error("Could not start checkout", error);
    return NextResponse.json({ error: "Could not open the payment page. Try again." }, { status: 502 });
  }
}
