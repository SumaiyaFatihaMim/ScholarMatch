"use client";
import type { ReactNode } from "react";
import { Check, Crown, GraduationCap, Rocket } from "lucide-react";
import {
  formatPrice,
  limitLines,
  planPrice,
  yearlySavingPercent,
  type BillingCycle,
  type Currency,
  type Plan,
  type PlanConfig,
  type PlanId,
} from "@/lib/plans";

const PLAN_ICONS: Record<PlanId, typeof Crown> = { free: GraduationCap, plus: Rocket, pro: Crown };

export function PlanIcon({ id, size = 19 }: { id: PlanId; size?: number }) {
  const Icon = PLAN_ICONS[id];
  return (
    <span className={`plan-icon plan-icon-${id}`} aria-hidden="true">
      <Icon size={size} />
    </span>
  );
}

export function CycleToggle({
  config,
  cycle,
  onChange,
}: {
  config: PlanConfig;
  cycle: BillingCycle;
  onChange: (cycle: BillingCycle) => void;
}) {
  const saving = Math.max(...config.plans.map(yearlySavingPercent));
  return (
    <div className="plan-cycle" role="group" aria-label="Billing period">
      <button type="button" aria-pressed={cycle === "monthly"} onClick={() => onChange("monthly")}>
        Monthly
      </button>
      <button type="button" aria-pressed={cycle === "yearly"} onClick={() => onChange("yearly")}>
        Yearly{saving > 0 && <span>Save up to {saving}%</span>}
      </button>
    </div>
  );
}

export function PlanCard({
  plan,
  currency,
  cycle,
  current = false,
  action,
}: {
  plan: Plan;
  currency: Currency;
  cycle: BillingCycle;
  current?: boolean;
  action?: ReactNode;
}) {
  const price = planPrice(plan, cycle);
  const saving = yearlySavingPercent(plan);
  let priceNote = "Free forever";
  if (price > 0 && cycle === "monthly") priceNote = "Renew month by month";
  if (price > 0 && cycle === "yearly") {
    priceNote = `${formatPrice(price / 12, currency)} a month${saving > 0 ? `, save ${saving}%` : ""}`;
  }

  return (
    <article className={`plan-card ${plan.badge ? "is-featured" : ""} ${current ? "is-current" : ""}`}>
      <div className="plan-card-top">
        <PlanIcon id={plan.id} />
        {current ? <span className="plan-badge">Your plan</span> : plan.badge && <span className="plan-badge">{plan.badge}</span>}
      </div>
      <h3>{plan.name}</h3>
      <p className="plan-tagline">{plan.tagline}</p>
      <div className="plan-price">
        <strong>{formatPrice(price, currency)}</strong>
        {price > 0 && <span>/ {cycle === "yearly" ? "year" : "month"}</span>}
      </div>
      <p className="plan-price-note">{priceNote}</p>
      {action && <div className="plan-action">{action}</div>}
      <ul className="plan-limits">
        {limitLines(plan.limits).map((line) => (
          <li key={line}>
            <Check size={15} /> {line}
          </li>
        ))}
      </ul>
      {plan.features.length > 0 && (
        <ul className="plan-features">
          {plan.features.map((feature, index) => (
            <li key={`${index}-${feature}`}>
              <Check size={15} /> {feature}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
