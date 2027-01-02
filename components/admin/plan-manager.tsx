"use client";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, LoaderCircle, RotateCcw, Save, Search, TriangleAlert } from "lucide-react";
import { CycleToggle, PlanCard, PlanIcon } from "@/components/plans/plan-cards";
import SelectField from "@/components/select-field";
import {
  CURRENCIES,
  DEFAULT_PLAN_CONFIG,
  formatPrice,
  getPlan,
  MAX_DAILY_SENDS,
  MAX_FEATURES,
  parsePlanConfig,
  planPrice,
  type BillingCycle,
  type Currency,
  type Plan,
  type PlanConfig,
  type PlanId,
  type SubscriptionInfo,
} from "@/lib/plans";
import { AdminHeader, readAdminJson } from "./admin-chrome";

type Account = { id: string; name: string; email: string; subscription: SubscriptionInfo };
type Payment = {
  tranId: string;
  name: string;
  email: string;
  planId: PlanId;
  cycle: BillingCycle;
  amount: number;
  currency: Currency;
  status: "pending" | "paid" | "review" | "failed" | "cancelled";
  isTest: boolean;
  cardType: string | null;
  createdAt: string;
};
type Term = BillingCycle | "none";

const formatDate = (iso: string) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(iso));
const PAYMENT_LABELS = { pending: "Not finished", paid: "Paid", review: "Needs review", failed: "Failed", cancelled: "Cancelled" };
const TERM_OPTIONS = [
  { value: "monthly" as Term, label: "1 month" },
  { value: "yearly" as Term, label: "1 year" },
  { value: "none" as Term, label: "No end date" },
];

/** An empty box means 0 while typing, so the field can be cleared and retyped. */
function NumberField({
  label,
  value,
  onChange,
  max,
  min = 0,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  max: number;
  min?: number;
  step?: number;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        className="form-control"
        type="number"
        required
        min={min}
        max={max}
        step={step}
        value={value || (min === 0 ? "0" : "")}
        onFocus={(event) => event.target.select()}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function MonthlyLimitField({
  label,
  value,
  fallback,
  onChange,
}: {
  label: string;
  value: number | null;
  fallback: number;
  onChange: (value: number | null) => void;
}) {
  return (
    <div className="plan-limit-field">
      {value === null ? (
        <div className="field">
          <span>{label}</span>
          <div className="form-control plan-unlimited">Unlimited</div>
        </div>
      ) : (
        <NumberField label={label} value={value} max={100_000} onChange={onChange} />
      )}
      <label className="toggle-row">
        <input
          type="checkbox"
          checked={value === null}
          onChange={(event) => onChange(event.target.checked ? null : fallback)}
          aria-label={`Unlimited ${label.toLowerCase()}`}
        />
        <span>Unlimited</span>
      </label>
    </div>
  );
}

function AccountRow({
  account,
  config,
  busy,
  onAssign,
}: {
  account: Account;
  config: PlanConfig;
  busy: boolean;
  onAssign: (planId: PlanId, term: Term) => void;
}) {
  const { subscription } = account;
  const [planId, setPlanId] = useState<PlanId>(subscription.planId);
  const [term, setTerm] = useState<Term>(subscription.cycle ?? "monthly");
  const plan = getPlan(config, subscription.planId);

  return (
    <li className="plan-account">
      <PlanIcon id={subscription.planId} size={17} />
      <div className="plan-account-main">
        <strong>{account.name}</strong>
        <span>{account.email}</span>
        <span>
          {plan.name}
          {subscription.periodEnd && `, ends ${formatDate(subscription.periodEnd)}`}
          {subscription.expiredPlanId && `, ${getPlan(config, subscription.expiredPlanId).name} ended`}
        </span>
      </div>
      <div className="plan-account-controls">
        <SelectField
          size="small"
          ariaLabel={`Plan for ${account.name}`}
          value={planId}
          options={config.plans.map((item) => ({ value: item.id, label: item.name }))}
          onChange={setPlanId}
        />
        {planId !== "free" && (
          <SelectField size="small" ariaLabel={`Plan length for ${account.name}`} value={term} options={TERM_OPTIONS} onChange={setTerm} />
        )}
        <button
          type="button"
          className="btn btn-light btn-small"
          disabled={busy || (planId === "free" && subscription.planId === "free")}
          onClick={() => onAssign(planId, term)}
        >
          Apply
        </button>
      </div>
    </li>
  );
}

export default function PlanManager() {
  const [saved, setSaved] = useState<PlanConfig | null>(null);
  const [draft, setDraft] = useState<PlanConfig>(DEFAULT_PLAN_CONFIG);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [ready, setReady] = useState(true);
  const [activeId, setActiveId] = useState<PlanId>("plus");
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await readAdminJson(await fetch("/api/admin/subscriptions", { cache: "no-store" }));
      setSaved(data.config);
      setDraft(data.config);
      setAccounts(data.accounts);
      setPayments(data.payments);
      setReady(data.ready);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load plans.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => void load(), [load]);

  const dirty = useMemo(() => saved !== null && JSON.stringify(saved) !== JSON.stringify(draft), [saved, draft]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const plan = getPlan(draft, activeId);
  const requests = accounts
    .filter((account) => account.subscription.request)
    .sort((a, b) => a.subscription.request!.requestedAt.localeCompare(b.subscription.request!.requestedAt));
  const term = query.trim().toLowerCase();
  const shownAccounts = accounts.filter((account) => `${account.name} ${account.email}`.toLowerCase().includes(term));

  const editPlan = (patch: Partial<Plan>) =>
    setDraft((current) => ({
      ...current,
      plans: current.plans.map((item) => (item.id === activeId ? { ...item, ...patch } : item)),
    }));
  const editLimits = (patch: Partial<Plan["limits"]>) => editPlan({ limits: { ...plan.limits, ...patch } });

  async function save(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    const checked = parsePlanConfig(draft);
    if ("error" in checked) {
      setError(checked.error);
      return;
    }
    setBusy(true);
    try {
      const data = await readAdminJson(
        await fetch("/api/admin/subscriptions", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(checked.config),
        }),
      );
      setSaved(data.config);
      setDraft(data.config);
      setMessage("Plans saved. Students see the changes now.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the plans.");
    } finally {
      setBusy(false);
    }
  }

  async function changeSubscription(account: Account, body: Record<string, unknown>, success: string) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const data = await readAdminJson(
        await fetch("/api/admin/subscriptions", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: account.id, ...body }),
        }),
      );
      setAccounts((current) =>
        current.map((item) => (item.id === account.id ? { ...item, subscription: data.subscription } : item)),
      );
      setMessage(success);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update this subscription.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-page">
      <AdminHeader
        section="plans"
        onRefresh={() => void load()}
        loading={loading}
        busy={busy || dirty}
        error={error}
        message={message}
        onDismiss={() => { setError(""); setMessage(""); }}
      />

      {loading ? (
        <div className="admin-loading"><LoaderCircle className="spin" size={24} /> Loading plans…</div>
      ) : saved && (
        <>
          {!ready && (
            <div className="plan-request is-warning" role="status">
              <TriangleAlert size={18} />
              <div>
                <strong>Subscriptions are not active yet</strong>
                <p>Run <code>database/subscriptions-migration.sql</code> on your database. Until then you can edit plans, but students cannot request them and no limits apply.</p>
              </div>
            </div>
          )}

          {ready && (
            <section className="panel admin-panel plan-section" aria-label="Plan requests">
              <div className="admin-panel-head">
                <div><h2>Requests{requests.length > 0 && ` (${requests.length})`}</h2><p>Confirm payment before you approve. The plan starts straight away.</p></div>
              </div>
              {requests.length === 0 ? (
                <p className="plan-empty">No requests are waiting.</p>
              ) : (
                <ul className="plan-accounts">
                  {requests.map((account) => {
                    const request = account.subscription.request!;
                    const wanted = getPlan(saved, request.planId);
                    const body = { planId: request.planId, cycle: request.cycle };
                    return (
                      <li className="plan-account" key={account.id}>
                        <PlanIcon id={wanted.id} size={17} />
                        <div className="plan-account-main">
                          <strong>{account.name}</strong>
                          <span>{account.email}</span>
                          <span>
                            {wanted.name} {request.cycle}, {formatPrice(planPrice(wanted, request.cycle), saved.currency)}, asked {formatDate(request.requestedAt)}
                          </span>
                          {request.note && <span>Payment reference: <b>{request.note}</b></span>}
                        </div>
                        <div className="plan-account-controls">
                          <button type="button" className="btn btn-light btn-small" disabled={busy} onClick={() => void changeSubscription(account, { action: "decline", ...body }, `Declined the request from ${account.name}.`)}>
                            Decline
                          </button>
                          <button type="button" className="btn btn-primary btn-small" disabled={busy} onClick={() => void changeSubscription(account, { action: "approve", ...body }, `${account.name} is now on ${wanted.name}.`)}>
                            <Check size={15} /> Approve
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {payments.length > 0 && (
            <section className="panel admin-panel plan-section" aria-label="Online payments">
              <div className="admin-panel-head">
                <div><h2>Online payments</h2><p>The latest 30 SSLCommerz checkouts. Paid plans start by themselves. Test payments are not real money.</p></div>
              </div>
              <ul className="plan-accounts is-scrolling">
                {payments.map((payment) => (
                  <li className="plan-account" key={payment.tranId}>
                    <PlanIcon id={payment.planId} size={17} />
                    <div className="plan-account-main">
                      <strong>{payment.name}</strong>
                      <span>{payment.email}</span>
                      <span>
                        {getPlan(saved, payment.planId).name} {payment.cycle}, {formatPrice(payment.amount, payment.currency)}, {formatDate(payment.createdAt)}
                        {payment.cardType && `, ${payment.cardType}`}
                      </span>
                      <span>Transaction ID: {payment.tranId}</span>
                    </div>
                    <div className="plan-account-controls">
                      {payment.isTest && <span className="payment-status">Test</span>}
                      <span className={`payment-status is-${payment.status}`}>{PAYMENT_LABELS[payment.status]}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <form className="plan-editor" onSubmit={save}>
            <div className="panel admin-panel">
              <div className="plan-tabs" role="group" aria-label="Plan to edit">
                {draft.plans.map((item) => (
                  <button type="button" key={item.id} aria-pressed={item.id === activeId} onClick={() => setActiveId(item.id)}>
                    <PlanIcon id={item.id} size={16} /> {item.name || "Untitled"}
                  </button>
                ))}
              </div>

              <div className="form-grid">
                <label className="field"><span>Plan name</span>
                  <input className="form-control" required maxLength={30} value={plan.name} onChange={(event) => editPlan({ name: event.target.value })} />
                </label>
                <label className="field"><span>Badge (also highlights the card)</span>
                  <input className="form-control" maxLength={24} placeholder="None" value={plan.badge} onChange={(event) => editPlan({ badge: event.target.value })} />
                </label>
              </div>
              <label className="field"><span>Short description</span>
                <input className="form-control" maxLength={120} value={plan.tagline} onChange={(event) => editPlan({ tagline: event.target.value })} />
              </label>

              <h3>Price</h3>
              {plan.id === "free" ? (
                <p className="plan-help">This plan is always free. Every new or expired account uses it.</p>
              ) : (
                <div className="form-grid">
                  <NumberField label={`Per month (${draft.currency})`} value={plan.monthlyPrice} max={1_000_000} step={0.01} onChange={(monthlyPrice) => editPlan({ monthlyPrice })} />
                  <NumberField label={`Per year, total (${draft.currency})`} value={plan.yearlyPrice} max={1_000_000} step={0.01} onChange={(yearlyPrice) => editPlan({ yearlyPrice })} />
                </div>
              )}

              <h3>Limits</h3>
              <div className="plan-limits-grid">
                <MonthlyLimitField label="AI credits a month" value={plan.limits.aiCredits} fallback={100} onChange={(aiCredits) => editLimits({ aiCredits })} />
                <MonthlyLimitField label="Scholar runs a month" value={plan.limits.scholarRuns} fallback={20} onChange={(scholarRuns) => editLimits({ scholarRuns })} />
                <NumberField label={`Emails a day (max ${MAX_DAILY_SENDS})`} value={plan.limits.dailySends} min={1} max={MAX_DAILY_SENDS} onChange={(dailySends) => editLimits({ dailySends })} />
              </div>

              <h3>Features</h3>
              <label className="field"><span>One per line, up to {MAX_FEATURES}. The limits above are listed automatically.</span>
                <textarea className="form-control" rows={4} value={plan.features.join("\n")} onChange={(event) => editPlan({ features: event.target.value.split("\n") })} />
              </label>

              <h3>All plans</h3>
              <div className="plan-shared-grid">
                <SelectField label="Currency" value={draft.currency} options={CURRENCIES.map((code) => ({ value: code, label: code }))} onChange={(currency) => setDraft({ ...draft, currency })} />
                <label className="field"><span>Payment instructions shown to students</span>
                  <textarea className="form-control" rows={3} maxLength={500} value={draft.paymentNote} onChange={(event) => setDraft({ ...draft, paymentNote: event.target.value })} />
                </label>
              </div>
            </div>

            <div className="plan-preview">
              <CycleToggle config={draft} cycle={cycle} onChange={setCycle} />
              <PlanCard plan={{ ...plan, features: plan.features.filter((item) => item.trim()) }} currency={draft.currency} cycle={cycle} />
              <div className="plan-save">
                <p role="status">{dirty ? "You have unsaved changes." : "All changes are saved."}</p>
                <button type="submit" className="btn btn-primary full" disabled={busy || !dirty}><Save size={15} /> Save all plans</button>
                {dirty ? (
                  <button type="button" className="btn btn-light full" disabled={busy} onClick={() => setDraft(saved)}><RotateCcw size={15} /> Discard changes</button>
                ) : (
                  <button type="button" className="btn btn-light full" disabled={busy} onClick={() => setDraft(DEFAULT_PLAN_CONFIG)}><RotateCcw size={15} /> Load default plans</button>
                )}
              </div>
            </div>
          </form>

          {ready && (
            <section className="panel admin-panel plan-section" aria-label="Student plans">
              <div className="admin-panel-head">
                <div><h2>Student plans</h2><p>Move an account to any plan. A new period starts when you apply it.</p></div>
              </div>
              <label className="admin-search"><Search size={17} />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or email" aria-label="Search students" />
              </label>
              {shownAccounts.length === 0 ? (
                <p className="plan-empty">{accounts.length ? "No students match your search." : "No student accounts yet."}</p>
              ) : (
                <ul className="plan-accounts is-scrolling">
                  {shownAccounts.map((account) => (
                    <AccountRow
                      // Remount after a change so the menus start from the new plan.
                      key={`${account.id}-${account.subscription.planId}-${account.subscription.periodEnd}`}
                      account={account}
                      config={saved}
                      busy={busy}
                      onAssign={(planId, length) => void changeSubscription(
                        account,
                        { action: "assign", planId, cycle: planId === "free" || length === "none" ? null : length },
                        `${account.name} is now on ${getPlan(saved, planId).name}.`,
                      )}
                    />
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
