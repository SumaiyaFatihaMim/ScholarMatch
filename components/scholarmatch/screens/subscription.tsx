"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { CircleCheck, Clock, CreditCard, LoaderCircle, RefreshCw, TriangleAlert } from "lucide-react";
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

type PlanData = { ready: boolean; config: PlanConfig; subscription?: SubscriptionInfo; usage?: UsageInfo; gateway?: { test: boolean } | null };

/** Shown once after returning from SSLCommerz. The plan itself is always read from the server. */
const PAYMENT_RESULTS: Record<string, { title: string; text: string; good?: boolean }> = {
  paid: { title: "Payment received", text: "Your plan is up to date below.", good: true },
  review: { title: "Payment received, being checked", text: "An administrator will confirm it soon. You do not need to pay again.", good: true },
  pending: { title: "We could not confirm your payment yet", text: "If money left your account, do not pay again. Refresh this page in a few minutes, or contact support." },
  failed: { title: "The payment did not go through", text: "Your plan has not changed. You can try again." },
  cancelled: { title: "Payment cancelled", text: "Your plan has not changed." },
};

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
  const { notify, refreshNotifications } = useScholarMatch();
  const [data, setData] = useState<PlanData | null>(null);
  const [error, setError] = useState("");
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [selected, setSelected] = useState<Plan | null>(null);
  const [note, setNote] = useState("");
  const [phone, setPhone] = useState("");
  const [payManually, setPayManually] = useState(false);
  const [paymentResult, setPaymentResult] = useState("");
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
  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get("payment");
    if (!result) return;
    setPaymentResult(result);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  // Coming back with the browser's Back button can restore this page with its button still busy.
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => event.persisted && setBusy(false);
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  function choose(plan: Plan) {
    setSelected(plan);
    setNote("");
    setPayManually(false);
    if (data?.gateway?.test) setPhone("01700000000");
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
      void refreshNotifications();
      return "";
    } catch (cause) {
      return cause instanceof Error ? cause.message : "Could not update your plan.";
    } finally {
      setBusy(false);
    }
  }

  async function payOnline(plan: Plan) {
    setBusy(true);
    setDialogError("");
    try {
      const response = await fetch("/api/subscription/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: plan.id, cycle, phone }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not open the payment page.");
      window.location.assign(result.url);
    } catch (cause) {
      setDialogError(cause instanceof Error ? cause.message : "Could not open the payment page.");
      setBusy(false);
    }
  }

  async function confirmChoice(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    if (selected.id !== "free" && online) return void payOnline(selected);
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

  const online = Boolean(data?.gateway) && !payManually;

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

  const { config, subscription, usage, gateway } = data;
  const result = PAYMENT_RESULTS[paymentResult];
  const endDate = subscription?.periodEnd ? formatDate(subscription.periodEnd) : "";
  const daysLeft = subscription?.periodEnd
    ? Math.ceil((new Date(subscription.periodEnd).getTime() - Date.now()) / 86_400_000)
    : 0;
  const current = subscription && getPlan(config, subscription.planId);
  const request = subscription?.request;
  const renewalDue = Boolean(subscription && isRenewalDue(subscription.periodEnd));

  // Plans never renew by themselves, so keeping one until its end date needs no change on the server.
  function keepPlan() {
    dialog.current?.close();
    notify(endDate ? `You keep ${current?.name} until ${endDate}` : `You are still on ${current?.name}`);
  }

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

      {result && (
        <div className={`plan-request ${result.good ? "is-success" : "is-warning"}`} role="status">
          {result.good ? <CircleCheck size={18} /> : <TriangleAlert size={18} />}
          <div>
            <strong>{result.title}</strong>
            <p>{result.text}</p>
          </div>
          <button type="button" className="btn btn-light btn-small" onClick={() => setPaymentResult("")}>Dismiss</button>
        </div>
      )}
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
                  ? `${subscription.cycle === "yearly" ? "Yearly" : "Monthly"}, ends ${endDate}. Then you move to ${config.plans[0].name} automatically.`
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
                <h2 id="plan-dialog-title">{endDate ? `Keep ${current?.name} until it ends?` : `Switch to ${selected.name}?`}</h2>
                {endDate && (
                  <p>
                    You can use {current?.name} until <strong>{endDate}</strong>. After that you move to {selected.name}{" "}
                    automatically, and nothing more is charged.
                  </p>
                )}
                <p className="plan-loss-note" role="alert">
                  <TriangleAlert size={16} />
                  <span>
                    <strong>If you switch now, {current?.name} ends immediately.</strong>{" "}
                    {daysLeft > 0 && `You lose the ${daysLeft} ${daysLeft === 1 ? "day" : "days"} you have left. `}
                    To get it back you would have to pay or ask again.
                  </span>
                </p>
                <p>Your profile, drafts and tracker stay as they are either way.</p>
              </>
            ) : (
              <>
                <h2 id="plan-dialog-title">{online ? "Pay for" : "Request"} {selected.name}</h2>
                <p className="plan-dialog-price">
                  <strong>{formatPrice(planPrice(selected, cycle), config.currency)}</strong> for one{" "}
                  {cycle === "yearly" ? "year" : "month"}
                </p>
                {online ? (
                  <>
                    {gateway?.test && (
                      <p className="plan-test-note">
                        <strong>Test mode.</strong> No real money is taken. Do not enter a real card or wallet: use card
                        4111 1111 1111 1111, any future expiry date, CVV 111 and OTP 111111.
                      </p>
                    )}
                    <label className="field">
                      <span>Mobile number</span>
                      <input
                        className="form-control"
                        type="tel"
                        autoComplete="tel"
                        required
                        maxLength={20}
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                      />
                    </label>
                    <p className="fineprint">
                      You pay on the SSLCommerz page by card, mobile banking or internet banking.
                      {current && current.id !== "free" && current.id !== selected.id
                        ? ` ${selected.name} starts straight away and replaces any time left on ${current.name}.`
                        : " It does not renew by itself."}
                    </p>
                    <button type="button" className="plan-pay-switch" onClick={() => { setPayManually(true); setDialogError(""); }}>
                      Paid another way? Send a request instead
                    </button>
                  </>
                ) : (
                  <>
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
              </>
            )}
            {dialogError && <p className="auth-error" role="alert">{dialogError}</p>}
            <div className={`plan-dialog-actions ${selected.id === "free" ? "is-switching" : ""}`}>
              {selected.id === "free" ? (
                <button type="button" className="btn btn-primary" autoFocus onClick={keepPlan}>
                  {endDate ? `Keep ${current?.name} until it ends` : `Keep ${current?.name}`}
                </button>
              ) : (
                <button type="button" className="btn btn-light" onClick={() => dialog.current?.close()}>
                  Keep current plan
                </button>
              )}
              <button type="submit" className={`btn ${selected.id === "free" ? "btn-light plan-switch-now" : "btn-primary"}`} disabled={busy}>
                {selected.id === "free" ? (
                  `Switch to ${selected.name} now`
                ) : !online ? (
                  "Send request"
                ) : busy ? (
                  <><LoaderCircle className="spin" size={15} /> Opening…</>
                ) : (
                  <><CreditCard size={15} /> Pay {formatPrice(planPrice(selected, cycle), config.currency)}</>
                )}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
