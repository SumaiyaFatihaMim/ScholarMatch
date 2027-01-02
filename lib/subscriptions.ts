import "server-only";
import { NextResponse } from "next/server";
import type { QueryResultRow } from "pg";
import type { AuthUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import {
  activePlanId,
  DEFAULT_PLAN_CONFIG,
  getPlan,
  MAX_DAILY_SENDS,
  parsePlanConfig,
  type BillingCycle,
  type PlanConfig,
  type PlanId,
  type SubscriptionInfo,
  type UsageInfo,
  type UsageMetric,
} from "@/lib/plans";

const CONFIG_KEY = "subscription_plans";
/** Usage counters reset on the first day of each month, UTC. */
const PERIOD_SQL = "date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date";

export interface SubscriptionRow extends QueryResultRow {
  plan_id: PlanId | null;
  billing_cycle: BillingCycle | null;
  current_period_end: Date | string | null;
  requested_plan_id: PlanId | null;
  requested_cycle: BillingCycle | null;
  requested_note: string | null;
  requested_at: Date | string | null;
}

/** True until database/subscriptions-migration.sql has been run. Plans are then shown but not enforced. */
export function isMissingTable(error: unknown): boolean {
  return (error as { code?: string })?.code === "42P01";
}

export async function getPlanConfig(): Promise<PlanConfig> {
  const { rows } = await getPool().query<{ data_json: unknown }>(
    "SELECT data_json FROM platform_catalog WHERE catalog_key=$1",
    [CONFIG_KEY],
  );
  if (!rows[0]) return DEFAULT_PLAN_CONFIG;
  const parsed = parsePlanConfig(rows[0].data_json);
  if ("config" in parsed) return parsed.config;
  console.error("Saved subscription plans are invalid, using defaults:", parsed.error);
  return DEFAULT_PLAN_CONFIG;
}

export async function savePlanConfig(config: PlanConfig): Promise<void> {
  await getPool().query(
    `INSERT INTO platform_catalog (catalog_key,data_json) VALUES ($1,$2)
     ON CONFLICT (catalog_key) DO UPDATE SET data_json=EXCLUDED.data_json,updated_at=CURRENT_TIMESTAMP`,
    [CONFIG_KEY, JSON.stringify(config)],
  );
}

export function toSubscriptionInfo(row: SubscriptionRow | undefined): SubscriptionInfo {
  const storedPlan = row?.plan_id ?? "free";
  const end = row?.current_period_end ? new Date(row.current_period_end) : null;
  const planId = activePlanId(storedPlan, end);
  const expired = planId !== storedPlan;
  return {
    planId,
    cycle: expired ? null : row?.billing_cycle ?? null,
    periodEnd: expired || !end ? null : end.toISOString(),
    expiredPlanId: expired ? storedPlan : null,
    request:
      row?.requested_plan_id && row.requested_cycle && row.requested_at
        ? {
            planId: row.requested_plan_id,
            cycle: row.requested_cycle,
            note: row.requested_note ?? "",
            requestedAt: new Date(row.requested_at).toISOString(),
          }
        : null,
  };
}

export async function getSubscription(userId: string): Promise<SubscriptionInfo> {
  const { rows } = await getPool().query<SubscriptionRow>(
    "SELECT * FROM public.user_subscriptions WHERE user_id=$1",
    [userId],
  );
  return toSubscriptionInfo(rows[0]);
}

export async function getUsage(userId: string): Promise<UsageInfo> {
  const { rows } = await getPool().query<{ ai: number; scholar: number; sent: number }>(
    `SELECT
       COALESCE((SELECT used FROM public.user_usage WHERE user_id=$1 AND metric='ai_credits' AND period_start=${PERIOD_SQL}),0) AS ai,
       COALESCE((SELECT used FROM public.user_usage WHERE user_id=$1 AND metric='scholar_runs' AND period_start=${PERIOD_SQL}),0) AS scholar,
       (SELECT COUNT(*)::int FROM public.outreach_logs WHERE user_id=$1 AND sent_at>=NOW()-INTERVAL '24 hours') AS sent`,
    [userId],
  );
  return { aiCredits: rows[0].ai, scholarRuns: rows[0].scholar, sentToday: rows[0].sent };
}

/** The most emails per day this account's plan allows. */
export async function getDailySendLimit(userId: string): Promise<number> {
  try {
    const [config, subscription] = await Promise.all([getPlanConfig(), getSubscription(userId)]);
    return getPlan(config, subscription.planId).limits.dailySends;
  } catch (error) {
    if (isMissingTable(error)) return MAX_DAILY_SENDS;
    throw error;
  }
}

export async function notifyStudent(userId: string, title: string, message: string): Promise<void> {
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

/**
 * Adds one notification after a paid plan reaches its end date. Nothing runs at that moment,
 * so this is checked when the student's notifications load.
 */
export async function notifyPlanEnded(userId: string): Promise<void> {
  try {
    const { expiredPlanId } = await getSubscription(userId);
    if (!expiredPlanId) return;
    const config = await getPlanConfig();
    const ended = getPlan(config, expiredPlanId).name;
    await getPool().query(
      `INSERT INTO public.user_notifications (user_id,kind,title,message,link)
       SELECT s.user_id,'subscription_ended',$2,$3,'/subscription' FROM public.user_subscriptions s
       WHERE s.user_id=$1 AND s.current_period_end<=CURRENT_TIMESTAMP AND NOT EXISTS (
         SELECT 1 FROM public.user_notifications n
         WHERE n.user_id=s.user_id AND n.kind='subscription_ended' AND n.created_at>=s.current_period_end)`,
      [userId, `${ended} has ended`, `Your ${ended} plan reached its end date. You are on ${config.plans[0].name} now.`],
    );
  } catch (error) {
    if (!isMissingTable(error)) console.error("Could not check for an ended plan", error);
  }
}

type Quota = { denied: NextResponse; refund?: never } | { denied: null; refund: () => Promise<void> };
const UNMETERED: Quota = { denied: null, refund: async () => {} };

/**
 * Uses one unit of a monthly allowance. Return `denied` when set; call `refund` if the work then fails.
 * The check and the increment are one statement, so parallel requests cannot pass the limit.
 */
export async function spendQuota(user: AuthUser, metric: UsageMetric): Promise<Quota> {
  if (user.isAdmin) return UNMETERED;
  try {
    const [config, subscription] = await Promise.all([getPlanConfig(), getSubscription(user.id)]);
    const plan = getPlan(config, subscription.planId);
    const limit = metric === "ai_credits" ? plan.limits.aiCredits : plan.limits.scholarRuns;

    const { rows } = limit === 0
      ? { rows: [] }
      : await getPool().query<{ period: string }>(
          `INSERT INTO public.user_usage (user_id,metric,period_start,used) VALUES ($1,$2,${PERIOD_SQL},1)
           ON CONFLICT (user_id,metric,period_start) DO UPDATE SET used=user_usage.used+1
           WHERE $3::int IS NULL OR user_usage.used<$3::int
           RETURNING period_start::text AS period`,
          [user.id, metric, limit],
        );
    if (!rows[0]) {
      const what = metric === "ai_credits" ? "AI credits" : "Scholar match runs";
      return {
        denied: NextResponse.json(
          {
            error: `You have used all ${limit} ${what} in your ${plan.name} plan this month. Open Plans to upgrade.`,
            code: "plan_limit",
          },
          { status: 402 },
        ),
      };
    }

    const period = rows[0].period;
    return {
      denied: null,
      refund: async () => {
        try {
          await getPool().query(
            "UPDATE public.user_usage SET used=GREATEST(used-1,0) WHERE user_id=$1 AND metric=$2 AND period_start=$3::date",
            [user.id, metric, period],
          );
        } catch (error) {
          console.error("Could not refund plan usage", error);
        }
      },
    };
  } catch (error) {
    // Metering problems should not take the feature down with them.
    if (!isMissingTable(error)) console.error("Plan usage check failed", error);
    return UNMETERED;
  }
}
