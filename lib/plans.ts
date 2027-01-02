/** Plan definitions and rules shared by the server, the student pages, and the admin editor. */

export const PLAN_IDS = ["free", "plus", "pro"] as const;
export type PlanId = (typeof PLAN_IDS)[number];
export type BillingCycle = "monthly" | "yearly";
export type UsageMetric = "ai_credits" | "scholar_runs";

/** null means unlimited. */
export type PlanLimits = {
  aiCredits: number | null;
  scholarRuns: number | null;
  dailySends: number;
};

export type Plan = {
  id: PlanId;
  name: string;
  tagline: string;
  monthlyPrice: number;
  /** Total charged for one year. */
  yearlyPrice: number;
  badge: string;
  features: string[];
  limits: PlanLimits;
};

export const CURRENCIES = ["USD", "EUR", "GBP", "BDT", "INR"] as const;
export type Currency = (typeof CURRENCIES)[number];

export type PlanConfig = {
  currency: Currency;
  /** Shown to students when they request an upgrade, for example how to pay. */
  paymentNote: string;
  /** Always exactly free, plus, pro, in that order. */
  plans: Plan[];
};

export type SubscriptionInfo = {
  planId: PlanId;
  cycle: BillingCycle | null;
  /** null means the plan does not expire. */
  periodEnd: string | null;
  /** Set when a paid plan ran out and the account fell back to Free. */
  expiredPlanId: PlanId | null;
  request: { planId: PlanId; cycle: BillingCycle; note: string; requestedAt: string } | null;
};

export type UsageInfo = { aiCredits: number; scholarRuns: number; sentToday: number };

/** Gmail safety ceiling that no plan can exceed. */
export const MAX_DAILY_SENDS = 20;
export const MAX_FEATURES = 8;
export const RENEWAL_WINDOW_DAYS = 14;

export const DEFAULT_PLAN_CONFIG: PlanConfig = {
  currency: "USD",
  paymentNote: "An administrator will review your request and contact you by email about payment.",
  plans: [
    {
      id: "free",
      name: "Free",
      tagline: "Explore openings and try your first outreach.",
      monthlyPrice: 0,
      yearlyPrice: 0,
      badge: "",
      features: ["Opportunity match scores", "Scholars search", "Application tracker"],
      limits: { aiCredits: 30, scholarRuns: 5, dailySends: 10 },
    },
    {
      id: "plus",
      name: "Plus",
      tagline: "For an active application season.",
      monthlyPrice: 9,
      yearlyPrice: 90,
      badge: "Most popular",
      features: ["Everything in Free", "More drafts, SOP reviews and CV help"],
      limits: { aiCredits: 200, scholarRuns: 40, dailySends: 15 },
    },
    {
      id: "pro",
      name: "Pro",
      tagline: "For applying widely, across many countries.",
      monthlyPrice: 19,
      yearlyPrice: 190,
      badge: "",
      features: ["Everything in Plus", "Room for a full-season campaign"],
      limits: { aiCredits: null, scholarRuns: 150, dailySends: MAX_DAILY_SENDS },
    },
  ],
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

export const isPlanId = (value: unknown): value is PlanId => PLAN_IDS.includes(value as PlanId);
export const isBillingCycle = (value: unknown): value is BillingCycle => value === "monthly" || value === "yearly";

export function getPlan(config: PlanConfig, id: PlanId): Plan {
  return config.plans.find((plan) => plan.id === id) ?? config.plans[0];
}

/** Checks an edited configuration and returns a clean copy, or a message to show the admin. */
export function parsePlanConfig(value: unknown): { config: PlanConfig } | { error: string } {
  if (!isRecord(value) || !Array.isArray(value.plans)) return { error: "The plan settings are incomplete." };
  const currency = CURRENCIES.find((code) => code === value.currency);
  if (!currency) return { error: "Choose a supported currency." };
  const paymentNote = typeof value.paymentNote === "string" ? value.paymentNote.trim() : "";
  if (paymentNote.length > 500) return { error: "Keep the payment instructions under 500 characters." };
  if (value.plans.length !== PLAN_IDS.length) return { error: "All three plans are required." };

  const plans: Plan[] = [];
  for (const id of PLAN_IDS) {
    const raw = value.plans.find((plan) => isRecord(plan) && plan.id === id);
    if (!isRecord(raw) || !isRecord(raw.limits)) return { error: "All three plans are required." };

    const name = typeof raw.name === "string" ? raw.name.trim() : "";
    if (!name || name.length > 30) return { error: "Each plan needs a name of up to 30 characters." };
    const tagline = typeof raw.tagline === "string" ? raw.tagline.trim() : "";
    if (tagline.length > 120) return { error: `Keep the ${name} description under 120 characters.` };
    const badge = typeof raw.badge === "string" ? raw.badge.trim() : "";
    if (badge.length > 24) return { error: `Keep the ${name} badge under 24 characters.` };

    const isPrice = (price: unknown): price is number =>
      typeof price === "number" && Number.isFinite(price) && price >= 0 && price <= 1_000_000;
    if (!isPrice(raw.monthlyPrice) || !isPrice(raw.yearlyPrice)) {
      return { error: `Enter valid ${name} prices between 0 and 1,000,000.` };
    }

    if (!Array.isArray(raw.features) || raw.features.some((item) => typeof item !== "string")) {
      return { error: `The ${name} feature list is invalid.` };
    }
    const features = (raw.features as string[]).map((item) => item.trim()).filter(Boolean);
    if (features.length > MAX_FEATURES || features.some((item) => item.length > 100)) {
      return { error: `${name} can list up to ${MAX_FEATURES} features of 100 characters each.` };
    }

    const isMonthlyLimit = (limit: unknown): limit is number | null =>
      limit === null || (Number.isInteger(limit) && (limit as number) >= 0 && (limit as number) <= 100_000);
    const { aiCredits, scholarRuns, dailySends } = raw.limits;
    if (!isMonthlyLimit(aiCredits) || !isMonthlyLimit(scholarRuns)) {
      return { error: `${name} monthly limits must be whole numbers from 0 to 100,000, or unlimited.` };
    }
    if (!Number.isInteger(dailySends) || (dailySends as number) < 1 || (dailySends as number) > MAX_DAILY_SENDS) {
      return { error: `${name} daily emails must be between 1 and ${MAX_DAILY_SENDS}.` };
    }

    const cents = (price: number) => Math.round(price * 100) / 100;
    plans.push({
      id,
      name,
      tagline,
      badge,
      features,
      // The fallback plan is always free, whatever was submitted.
      monthlyPrice: id === "free" ? 0 : cents(raw.monthlyPrice),
      yearlyPrice: id === "free" ? 0 : cents(raw.yearlyPrice),
      limits: { aiCredits, scholarRuns, dailySends: dailySends as number },
    });
  }
  return { config: { currency, paymentNote, plans } };
}

export function formatPrice(amount: number, currency: Currency): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function planPrice(plan: Plan, cycle: BillingCycle): number {
  return cycle === "yearly" ? plan.yearlyPrice : plan.monthlyPrice;
}

/** Whole-number percentage saved by paying yearly, or 0 when there is no saving. */
export function yearlySavingPercent(plan: Plan): number {
  const full = plan.monthlyPrice * 12;
  return full > 0 ? Math.max(0, Math.floor((1 - plan.yearlyPrice / full) * 100)) : 0;
}

/** Built from the limits themselves, so the cards always match what is enforced. */
export function limitLines(limits: PlanLimits): string[] {
  const count = (value: number | null, one: string, many: string) =>
    value === null ? `Unlimited ${many}` : `${value.toLocaleString("en-US")} ${value === 1 ? one : many}`;
  return [
    `${count(limits.aiCredits, "AI credit", "AI credits")} a month`,
    `${count(limits.scholarRuns, "Scholar match run", "Scholar match runs")} a month`,
    `${count(limits.dailySends, "outreach email", "outreach emails")} a day`,
  ];
}

/** A paid plan past its end date counts as Free. */
export function activePlanId(planId: PlanId, periodEnd: Date | null, now = new Date()): PlanId {
  return periodEnd && periodEnd.getTime() <= now.getTime() ? "free" : planId;
}

export function isRenewalDue(periodEnd: string | null, now = new Date()): boolean {
  if (!periodEnd) return false;
  return new Date(periodEnd).getTime() - now.getTime() <= RENEWAL_WINDOW_DAYS * 86_400_000;
}
