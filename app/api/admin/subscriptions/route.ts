import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getPlan, isBillingCycle, isPlanId, parsePlanConfig } from "@/lib/plans";
import {
  getPlanConfig,
  getSubscription,
  isMissingTable,
  savePlanConfig,
  toSubscriptionInfo,
  type SubscriptionRow,
} from "@/lib/subscriptions";

export const runtime = "nodejs";

const FORBIDDEN = () => NextResponse.json({ error: "Administrator access is required." }, { status: 403 });
const NOT_SET_UP = "Run database/subscriptions-migration.sql on your database first.";

async function isAdmin(): Promise<boolean> {
  return Boolean((await getAuthenticatedUser())?.isAdmin);
}

export async function GET() {
  try {
    if (!(await isAdmin())) return FORBIDDEN();
    const config = await getPlanConfig();
    try {
      const { rows } = await getPool().query<SubscriptionRow & { account_id: string; name: string; email: string }>(
        `SELECT u.id AS account_id,u.name,u.email,s.*
         FROM users u LEFT JOIN public.user_subscriptions s ON s.user_id=u.id
         WHERE u.is_admin=FALSE
         ORDER BY u.created_at DESC,u.id DESC`,
      );
      return NextResponse.json({
        ready: true,
        config,
        accounts: rows.map((row) => ({
          id: row.account_id,
          name: row.name,
          email: row.email,
          subscription: toSubscriptionInfo(row),
        })),
      });
    } catch (error) {
      if (isMissingTable(error)) return NextResponse.json({ ready: false, config, accounts: [] });
      throw error;
    }
  } catch (error) {
    console.error("Could not load plans for admin", error);
    return NextResponse.json({ error: "Could not load plans. Try again." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request must be valid JSON." }, { status: 400 });
  }
  try {
    if (!(await isAdmin())) return FORBIDDEN();
    const parsed = parsePlanConfig(body);
    if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
    await savePlanConfig(parsed.config);
    return NextResponse.json({ config: parsed.config });
  } catch (error) {
    console.error("Could not save plans", error);
    return NextResponse.json({ error: "Could not save the plans. Try again." }, { status: 503 });
  }
}

async function notifyStudent(userId: string, title: string, message: string): Promise<void> {
  try {
    await getPool().query(
      `INSERT INTO public.user_notifications (user_id,kind,title,message,link)
       VALUES ($1,'subscription',$2,$3,'/subscription')`,
      [userId, title, message],
    );
  } catch (error) {
    console.error("Could not notify student about their plan", error);
  }
}

export async function PATCH(request: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Request must be valid JSON." }, { status: 400 });
  }
  const { action, userId, planId, cycle } = body;
  if (typeof userId !== "string" || !/^\d+$/.test(userId)) {
    return NextResponse.json({ error: "Invalid account ID." }, { status: 400 });
  }
  if (!isPlanId(planId)) return NextResponse.json({ error: "Choose a plan." }, { status: 400 });

  try {
    if (!(await isAdmin())) return FORBIDDEN();
    const planName = getPlan(await getPlanConfig(), planId).name;

    if (action === "approve" || action === "decline") {
      if (!isBillingCycle(cycle)) return NextResponse.json({ error: "Choose a billing period." }, { status: 400 });
      const grant = action === "approve"
        ? `plan_id=requested_plan_id,billing_cycle=requested_cycle,
           current_period_end=(CASE WHEN plan_id=requested_plan_id AND current_period_end>CURRENT_TIMESTAMP
                                    THEN current_period_end ELSE CURRENT_TIMESTAMP END)
             +(CASE requested_cycle WHEN 'yearly' THEN INTERVAL '1 year' ELSE INTERVAL '1 month' END),`
        : "";
      // Matching the plan and period stops an admin approving a request the student has since changed.
      const { rowCount } = await getPool().query(
        `UPDATE public.user_subscriptions
         SET ${grant}requested_plan_id=NULL,requested_cycle=NULL,requested_note=NULL,requested_at=NULL,
             updated_at=CURRENT_TIMESTAMP
         WHERE user_id=$1 AND requested_plan_id=$2 AND requested_cycle=$3`,
        [userId, planId, cycle],
      );
      if (!rowCount) {
        return NextResponse.json({ error: "This request changed or was withdrawn. Refresh and try again." }, { status: 409 });
      }
      if (action === "approve") {
        await notifyStudent(userId, `${planName} is active`, `Your ${planName} plan request was approved.`);
      } else {
        await notifyStudent(userId, "Plan request declined", `Your ${planName} plan request was not approved.`);
      }
    } else if (action === "assign") {
      if (planId !== "free" && cycle !== null && !isBillingCycle(cycle)) {
        return NextResponse.json({ error: "Choose a billing period." }, { status: 400 });
      }
      const paidCycle = planId === "free" ? null : cycle;
      const { rowCount } = await getPool().query(
        `INSERT INTO public.user_subscriptions (user_id,plan_id,billing_cycle,current_period_end)
         SELECT id,$2,$3::varchar,CASE $3::varchar WHEN 'yearly' THEN CURRENT_TIMESTAMP+INTERVAL '1 year'
                                          WHEN 'monthly' THEN CURRENT_TIMESTAMP+INTERVAL '1 month' END
         FROM users WHERE id=$1 AND is_admin=FALSE
         ON CONFLICT (user_id) DO UPDATE SET
           plan_id=EXCLUDED.plan_id,billing_cycle=EXCLUDED.billing_cycle,current_period_end=EXCLUDED.current_period_end,
           requested_plan_id=NULL,requested_cycle=NULL,requested_note=NULL,requested_at=NULL,updated_at=CURRENT_TIMESTAMP`,
        [userId, planId, paidCycle],
      );
      if (!rowCount) return NextResponse.json({ error: "Student account not found." }, { status: 404 });
      await notifyStudent(userId, "Your plan changed", `An administrator moved you to the ${planName} plan.`);
    } else {
      return NextResponse.json({ error: "Unknown plan action." }, { status: 400 });
    }
    return NextResponse.json({ subscription: await getSubscription(userId) });
  } catch (error) {
    if (isMissingTable(error)) return NextResponse.json({ error: NOT_SET_UP }, { status: 503 });
    console.error("Could not update subscription", error);
    return NextResponse.json({ error: "Could not update this subscription. Try again." }, { status: 503 });
  }
}
