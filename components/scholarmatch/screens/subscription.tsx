"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Clock, LoaderCircle, RefreshCw, TriangleAlert } from "lucide-react";
import { CycleToggle, PlanCard, PlanIcon } from "@/components/plans/plan-cards";
import {
  formatPrice,
  getPlan,
  isRenewalDue,
  planPrice,
  type BillingCycle,
  type Plan,
  type PlanConfig,
  type SubscriptionInfo,
  type UsageInfo,
} from "@/lib/plans";
import { useScholarMatch } from "../provider";

type PlanData = { ready: boolean; config: PlanConfig; subscription?: SubscriptionInfo; usage?: UsageInfo };

const formatDate = (iso: string) => new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(new Date(iso));

function UsageMeter({ label, used, limit, hint }: { label: string; used: number; limit: number | null; hint: string }) {
  const percent = limit === null ? 0 : limit === 0 ? 100 : Math.min(100, (used / limit) * 100);
  const level = percent >= 100 ? "is-full" : percent >= 80 ? "is-high" : "";
  return (
    <div className={`usage-meter ${level}`}>
      <div className="usage-meter-top">
        <span>{label}</span>
        <strong>
          {used.toLocaleString("en-US")} <small>/ {limit === null ? "unlimited" : limit.toLocaleString("en-US")}</small>
        </strong>
      </div>
      {limit !== null && (
        <div
          className="usage-track"
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={Math.min(used, limit)}
        >
          <span style={{ width: `${percent}%` }} />
        </div>
      )}
      <p>{hint}</p>
    </div>
  );
}

export default function SubscriptionScreen() {
  const { notify } = useScholarMatch();
  const [data, setData] = useState<PlanData | null>(null);
  const [error, setError] = useState("");
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [selected, setSelected] = useState<Plan | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await fetch("/api/subscription", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load your plan.");
      setData(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load your plan.");
    }
  }, []);
  useEffect(() => void load(), [load]);

  function choose(plan: Plan) {
    setSelected(plan);
    setNote("");
    setDialogError("");
    dialog.current?.showModal();
  }

  async function update(body: Record<string, string>, success: string): Promise<string> {
    setBusy(true);
    try {
      const response = await fetch("/api/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update your plan.");
      setData((current) => current && { ...current, subscription: result.subscription });
      notify(success);
      return "";
    } catch (cause) {
      return cause instanceof Error ? cause.message : "Could not update your plan.";
    } finally {
      setBusy(false);
    }
  }

  async function confirmChoice(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    const failure =
      selected.id === "free"
        ? await update({ action: "switch_free" }, `You are now on ${selected.name}`)
        : await update({ action: "request", planId: selected.id, cycle, note }, `${selected.name} requested`);
    setDialogError(failure);
    if (!failure) dialog.current?.close();
  }

  async function withdraw() {
    const failure = await update({ action: "cancel_request" }, "Plan request withdrawn");
    if (failure) notify(failure);
  }

  if (!data) {
    return error ? (
      <div className="panel plan-load-error" role="alert">
        <p>{error}</p>
        <button type="button" className="btn btn-light" onClick={() => void load()}>
          <RefreshCw size={15} /> Try again
        </button>
      </div>
    ) : (
      <div className="admin-loading">
        <LoaderCircle className="spin" size={22} /> Loading your plan…
      </div>
    );
  }

  const { config, subscription, usage } = data;
  const current = subscription && getPlan(config, subscription.planId);
  const request = subscription?.request;
  const renewalDue = Boolean(subscription && isRenewalDue(subscription.periodEnd));

  function cardAction(plan: Plan) {
    if (!subscription || !current) return null;
    const isCurrent = plan.id === current.id;
    if (request?.planId === plan.id && request.cycle === cycle) {
      return <button type="button" className="btn btn-light full" disabled>Waiting for approval</button>;
    }
    if (isCurrent && !renewalDue) {
      return <button type="button" className="btn btn-light full" disabled>Current plan</button>;
    }
    const label = isCurrent ? `Renew ${plan.name}` : plan.id === "free" ? `Switch to ${plan.name}` : `Choose ${plan.name}`;
    return (
      <button
        type="button"
        className={`btn full ${plan.badge || isCurrent ? "btn-primary" : "btn-light"}`}
        disabled={busy}
        onClick={() => choose(plan)}
      >
        {label}
      </button>
    );
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Plans</h1>
          <p>See what you have used this month and change your plan.</p>
        </div>
      </div>

      {!data.ready && (
        <div className="notice" role="status">
          <Clock size={17} />
          <span>Plans are not open yet. You can compare them below, and your account has no plan limits for now.</span>
        </div>
      )}
      {request && (
        <div className="plan-request" role="status">
          <Clock size={18} />
          <div>
            <strong>
              {getPlan(config, request.planId).name} ({request.cycle}) is waiting for approval
            </strong>
            <p>{config.paymentNote}</p>
          </div>
          <button type="button" className="btn btn-light btn-small" disabled={busy} onClick={() => void withdraw()}>
            Withdraw request
          </button>
        </div>
      )}
      {subscription?.expiredPlanId && (
        <div className="plan-request is-warning" role="status">
          <TriangleAlert size={18} />
          <div>
            <strong>Your {getPlan(config, subscription.expiredPlanId).name} plan has ended</strong>
            <p>You are on {config.plans[0].name} now. Your profile, drafts and tracker are unchanged.</p>
          </div>
        </div>
      )}

      {current && subscription && usage && (
        <section className="panel plan-overview" aria-label="Current plan and usage">
          <div className="plan-overview-head">
            <PlanIcon id={current.id} size={22} />
            <div>
              <h2>{current.name} plan</h2>
              <p>
                {subscription.periodEnd
                  ? `${subscription.cycle === "yearly" ? "Yearly" : "Monthly"}, ends ${formatDate(subscription.periodEnd)}`
                  : "No end date"}
              </p>
            </div>
          </div>
          <div className="usage-grid">
            <UsageMeter label="AI credits" used={usage.aiCredits} limit={current.limits.aiCredits} hint="Resets on the 1st of each month" />
            <UsageMeter label="Scholar match runs" used={usage.scholarRuns} limit={current.limits.scholarRuns} hint="Resets on the 1st of each month" />
            <UsageMeter label="Outreach emails" used={usage.sentToday} limit={current.limits.dailySends} hint="Last 24 hours. You can set a lower cap in Settings." />
          </div>
        </section>
      )}

      <CycleToggle config={config} cycle={cycle} onChange={setCycle} />
      <div className="plan-grid">
        {config.plans.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            currency={config.currency}
            cycle={cycle}
            current={plan.id === current?.id}
            action={cardAction(plan)}
          />
        ))}
      </div>

      <dialog ref={dialog} className="plan-dialog" aria-labelledby="plan-dialog-title">
        {selected && (
          <form onSubmit={confirmChoice}>
            <PlanIcon id={selected.id} size={22} />
            {selected.id === "free" ? (
              <>
                <h2 id="plan-dialog-title">Switch to {selected.name}?</h2>
                <p>
                  Your {current?.name} limits end now, including any time left in this period. Your profile, drafts and
                  tracker stay as they are.
                </p>
              </>
            ) : (
              <>
                <h2 id="plan-dialog-title">Request {selected.name}</h2>
                <p className="plan-dialog-price">
                  <strong>{formatPrice(planPrice(selected, cycle), config.currency)}</strong> for one{" "}
                  {cycle === "yearly" ? "year" : "month"}
                </p>
                {config.paymentNote && <p>{config.paymentNote}</p>}
                <label className="field">
                  <span>Payment reference (optional)</span>
                  <input
                    className="form-control"
                    maxLength={200}
                    placeholder="Transaction ID, if you have already paid"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                  />
                </label>
                <p className="fineprint">Nothing is charged here. Your current plan stays active until the request is approved.</p>
              </>
            )}
            {dialogError && <p className="auth-error" role="alert">{dialogError}</p>}
            <div className="plan-dialog-actions">
              <button type="button" className="btn btn-light" onClick={() => dialog.current?.close()}>
                Keep current plan
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {selected.id === "free" ? `Switch to ${selected.name}` : "Send request"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
