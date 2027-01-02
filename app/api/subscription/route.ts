import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getGateway } from "@/lib/payments";
import { activePlanId, getPlan, isBillingCycle, type PlanId } from "@/lib/plans";
import { checkRateLimit } from "@/lib/rate-limit";
import { getPlanConfig, getSubscription, getUsage, isMissingTable, notifyStudent } from "@/lib/subscriptions";

export const runtime = "nodejs";

const NOT_SET_UP = "Subscriptions are not set up yet. Please try again later.";

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
    const config = await getPlanConfig();
    try {
      const [subscription, usage, gateway] = await Promise.all([getSubscription(user.id), getUsage(user.id), getGateway()]);
      return NextResponse.json({ ready: true, config, subscription, usage, gateway });
    } catch (error) {
      if (isMissingTable(error)) return NextResponse.json({ ready: false, config });
      throw error;
    }
  } catch (error) {
    console.error("Could not load subscription", error);
    return NextResponse.json({ error: "Could not load your plan. Try again." }, { status: 503 });
  }
}

export async function POST(request: Request) {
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
    const limit = checkRateLimit(`subscription:${user.id}`, 15, 10 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json({ error: `Too many changes. Try again in ${limit.retryAfterSeconds}s.` }, { status: 429 });
    }

    if (body.action === "request") {
      const { planId, cycle } = body;
      const note = typeof body.note === "string" ? body.note.trim() : "";
      if ((planId !== "plus" && planId !== "pro") || !isBillingCycle(cycle)) {
        return NextResponse.json({ error: "Choose a paid plan and a billing period." }, { status: 400 });
      }
      if (note.length > 200) {
        return NextResponse.json({ error: "Keep the payment reference under 200 characters." }, { status: 400 });
      }
      const current = await getSubscription(user.id);
      if (current.planId === planId && !current.periodEnd) {
        return NextResponse.json({ error: "You are already on this plan." }, { status: 409 });
      }
      await getPool().query(
        `INSERT INTO public.user_subscriptions (user_id,requested_plan_id,requested_cycle,requested_note,requested_at)
         VALUES ($1,$2,$3,$4,CURRENT_TIMESTAMP)
         ON CONFLICT (user_id) DO UPDATE SET
           requested_plan_id=EXCLUDED.requested_plan_id,requested_cycle=EXCLUDED.requested_cycle,
           requested_note=EXCLUDED.requested_note,requested_at=EXCLUDED.requested_at,updated_at=CURRENT_TIMESTAMP`,
        [user.id, planId, cycle, note || null],
      );
    } else if (body.action === "cancel_request") {
      const { rows } = await getPool().query<{ plan_id: PlanId }>(
        `WITH old AS (
           SELECT user_id,requested_plan_id FROM public.user_subscriptions
           WHERE user_id=$1 AND requested_plan_id IS NOT NULL FOR UPDATE
         )
         UPDATE public.user_subscriptions s
         SET requested_plan_id=NULL,requested_cycle=NULL,requested_note=NULL,requested_at=NULL,updated_at=CURRENT_TIMESTAMP
         FROM old WHERE s.user_id=old.user_id RETURNING old.requested_plan_id AS plan_id`,
        [user.id],
      );
      if (rows[0]) {
        const name = getPlan(await getPlanConfig(), rows[0].plan_id).name;
        await notifyStudent(user.id, "Plan request withdrawn", `You withdrew your ${name} request. Your plan has not changed.`);
      }
    } else if (body.action === "switch_free") {
      const { rows } = await getPool().query<{ plan_id: PlanId; period_end: Date | null }>(
        `WITH old AS (
           SELECT user_id,plan_id,current_period_end FROM public.user_subscriptions WHERE user_id=$1 FOR UPDATE
         )
         UPDATE public.user_subscriptions s
         SET plan_id='free',billing_cycle=NULL,current_period_end=NULL,
             requested_plan_id=NULL,requested_cycle=NULL,requested_note=NULL,requested_at=NULL,updated_at=CURRENT_TIMESTAMP
         FROM old WHERE s.user_id=old.user_id
         RETURNING old.plan_id,old.current_period_end AS period_end`,
        [user.id],
      );
      const left = rows[0] && activePlanId(rows[0].plan_id, rows[0].period_end);
      if (left && left !== "free") {
        const config = await getPlanConfig();
        const [leftName, freeName] = [getPlan(config, left).name, config.plans[0].name];
        await notifyStudent(user.id, `You switched to ${freeName}`, `Your ${leftName} plan was cancelled and has ended.`);
      }
    } else {
      return NextResponse.json({ error: "Unknown plan action." }, { status: 400 });
    }
    return NextResponse.json({ subscription: await getSubscription(user.id) });
  } catch (error) {
    if (isMissingTable(error)) return NextResponse.json({ error: NOT_SET_UP }, { status: 503 });
    console.error("Could not change subscription", error);
    return NextResponse.json({ error: "Could not update your plan. Try again." }, { status: 503 });
  }
}
