import "server-only";
import { randomBytes } from "node:crypto";
import type { QueryResultRow } from "pg";
import type { AuthUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getPlan, planPrice, type BillingCycle, type PlanId } from "@/lib/plans";
import { createCheckout, isTestGateway, verifyPayment } from "@/lib/sslcommerz";
import { getPlanConfig, isMissingTable, notifyStudent } from "@/lib/subscriptions";

export type PaymentStatus = "pending" | "paid" | "review" | "failed" | "cancelled";

interface PaymentRow extends QueryResultRow {
  tran_id: string;
  user_id: string;
  plan_id: PlanId;
  billing_cycle: BillingCycle;
  amount: string;
  currency: string;
  status: PaymentStatus;
}

/** null until database/payments-migration.sql has been run; students then use manual requests only. */
export async function getGateway(): Promise<{ test: boolean } | null> {
  try {
    await getPool().query("SELECT 1 FROM public.plan_payments LIMIT 1");
    return { test: isTestGateway() };
  } catch (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
}

/** Records the attempt, then returns the SSLCommerz page where the student pays. */
export async function startPayment(
  user: AuthUser,
  planId: PlanId,
  cycle: BillingCycle,
  phone: string,
  origin: string,
): Promise<string> {
  const config = await getPlanConfig();
  const plan = getPlan(config, planId);
  // The price always comes from the saved plan, never from the browser.
  const amount = planPrice(plan, cycle);
  const tranId = `SM${randomBytes(12).toString("hex")}`;
  await getPool().query(
    `INSERT INTO public.plan_payments (tran_id,user_id,plan_id,billing_cycle,amount,currency,is_test)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [tranId, user.id, planId, cycle, amount, config.currency, isTestGateway()],
  );
  try {
    return await createCheckout({
      tranId,
      amount,
      currency: config.currency,
      productName: `ScholarMatch ${plan.name} (${cycle})`,
      customer: { name: user.name, email: user.email, phone },
      origin,
    });
  } catch (error) {
    await markClosed(tranId, "failed");
    throw error;
  }
}

/** Marks an unfinished attempt. A verified payment can still turn it into 'paid' later. */
async function markClosed(tranId: string, status: "failed" | "cancelled"): Promise<PaymentRow | undefined> {
  const { rows } = await getPool().query<PaymentRow>(
    "UPDATE public.plan_payments SET status=$2 WHERE tran_id=$1 AND status='pending' RETURNING *",
    [tranId, status],
  );
  return rows[0];
}

/** Closes an attempt that ended on the SSLCommerz page and tells the student once. */
export async function closePayment(tranId: string, status: "failed" | "cancelled"): Promise<void> {
  const payment = await markClosed(tranId, status);
  if (!payment) return;
  const planName = getPlan(await getPlanConfig(), payment.plan_id).name;
  await notifyStudent(
    payment.user_id,
    status === "cancelled" ? "Payment cancelled" : "Payment failed",
    `Your ${planName} payment ${status === "cancelled" ? "was cancelled" : "did not go through"}. Your plan has not changed.`,
  );
}

/**
 * Confirms a payment with SSLCommerz and starts the plan.
 * The browser return and the server notification can both arrive, so this is safe to run twice.
 */
export async function settlePayment(tranId: string, valId: string): Promise<PaymentStatus | null> {
  const { rows } = await getPool().query<PaymentRow>("SELECT * FROM public.plan_payments WHERE tran_id=$1", [tranId]);
  const payment = rows[0];
  if (!payment) return null;
  if (payment.status === "paid" || payment.status === "review") return payment.status;

  const verified = await verifyPayment(valId, {
    tranId,
    amount: Number(payment.amount),
    currency: payment.currency.trim(),
  });
  if (!verified) return payment.status;

  const planName = getPlan(await getPlanConfig(), payment.plan_id).name;
  const claim = `WITH claimed AS (
    UPDATE public.plan_payments SET status=$2,card_type=$3,paid_at=CURRENT_TIMESTAMP
    WHERE tran_id=$1 AND status NOT IN ('paid','review')
    RETURNING user_id,plan_id,billing_cycle
  )`;

  // In both branches one statement claims the payment and changes the plan, so a payment counts once.
  if (verified.risky) {
    const { rowCount } = await getPool().query(
      `${claim}
       INSERT INTO public.user_subscriptions AS s (user_id,requested_plan_id,requested_cycle,requested_note,requested_at)
       SELECT user_id,plan_id,billing_cycle,$4::varchar,CURRENT_TIMESTAMP FROM claimed
       ON CONFLICT (user_id) DO UPDATE SET
         requested_plan_id=EXCLUDED.requested_plan_id,requested_cycle=EXCLUDED.requested_cycle,
         requested_note=EXCLUDED.requested_note,requested_at=EXCLUDED.requested_at,updated_at=CURRENT_TIMESTAMP`,
      [tranId, "review", verified.cardType, `Paid by SSLCommerz, flagged as risky: ${tranId}`],
    );
    if (rowCount) {
      await notifyStudent(payment.user_id, "Payment being checked", `We received your ${planName} payment and are checking it.`);
    }
    return "review";
  }

  const { rowCount } = await getPool().query(
    `${claim}, term AS (
       SELECT *,CASE billing_cycle WHEN 'yearly' THEN INTERVAL '1 year' ELSE INTERVAL '1 month' END AS length FROM claimed
     )
     INSERT INTO public.user_subscriptions AS s (user_id,plan_id,billing_cycle,current_period_end)
     SELECT user_id,plan_id,billing_cycle,CURRENT_TIMESTAMP+length FROM term
     ON CONFLICT (user_id) DO UPDATE SET
       plan_id=EXCLUDED.plan_id,billing_cycle=EXCLUDED.billing_cycle,
       -- Renewing the same plan adds to the time left; a plan with no end date keeps none.
       current_period_end=CASE
         WHEN s.plan_id=EXCLUDED.plan_id AND s.current_period_end IS NULL THEN NULL
         WHEN s.plan_id=EXCLUDED.plan_id AND s.current_period_end>CURRENT_TIMESTAMP
           THEN s.current_period_end+(SELECT length FROM term)
         ELSE EXCLUDED.current_period_end END,
       requested_plan_id=NULL,requested_cycle=NULL,requested_note=NULL,requested_at=NULL,updated_at=CURRENT_TIMESTAMP`,
    [tranId, "paid", verified.cardType],
  );
  if (rowCount) await notifyStudent(payment.user_id, `${planName} is active`, `Your payment for ${planName} was received.`);
  return "paid";
}

/** Latest checkout attempts for the admin page; empty until the payments table exists. */
export async function listRecentPayments() {
  try {
    const { rows } = await getPool().query(
      `SELECT p.tran_id AS "tranId",u.name,u.email,p.plan_id AS "planId",p.billing_cycle AS cycle,
              p.amount::float8 AS amount,p.currency,p.status,p.is_test AS "isTest",p.card_type AS "cardType",
              p.created_at AS "createdAt"
       FROM public.plan_payments p JOIN users u ON u.id=p.user_id
       ORDER BY p.created_at DESC LIMIT 30`,
    );
    return rows;
  } catch (error) {
    if (isMissingTable(error)) return [];
    throw error;
  }
}
