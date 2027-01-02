-- Subscription plans: one row per subscribed account, plus monthly usage counters.
-- Plan names, prices, and limits are edited in /admin/plans and stored in platform_catalog ('subscription_plans').

CREATE TABLE IF NOT EXISTS public.user_subscriptions (
  user_id BIGINT NOT NULL PRIMARY KEY REFERENCES public.users (id) ON DELETE CASCADE,
  plan_id VARCHAR(20) NOT NULL DEFAULT 'free' CHECK (plan_id IN ('free', 'plus', 'pro')),
  billing_cycle VARCHAR(10) CHECK (billing_cycle IN ('monthly', 'yearly')),
  current_period_end TIMESTAMPTZ,
  requested_plan_id VARCHAR(20) CHECK (requested_plan_id IN ('plus', 'pro')),
  requested_cycle VARCHAR(10) CHECK (requested_cycle IN ('monthly', 'yearly')),
  requested_note VARCHAR(200),
  requested_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS user_subscriptions_requested_idx
  ON public.user_subscriptions (requested_at)
  WHERE requested_plan_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.user_usage (
  user_id BIGINT NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  metric VARCHAR(20) NOT NULL,
  period_start DATE NOT NULL,
  used INT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, metric, period_start)
);

ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_usage ENABLE ROW LEVEL SECURITY;
