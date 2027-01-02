-- SSLCommerz plan payments: one row per checkout attempt.
-- Run after database/subscriptions-migration.sql. Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.plan_payments (
  tran_id VARCHAR(30) NOT NULL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  plan_id VARCHAR(20) NOT NULL CHECK (plan_id IN ('plus', 'pro')),
  billing_cycle VARCHAR(10) NOT NULL CHECK (billing_cycle IN ('monthly', 'yearly')),
  amount NUMERIC(10, 2) NOT NULL,
  currency CHAR(3) NOT NULL,
  -- 'review' means paid, but flagged as risky by SSLCommerz and waiting for an administrator.
  status VARCHAR(12) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'review', 'failed', 'cancelled')),
  is_test BOOLEAN NOT NULL,
  card_type VARCHAR(60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS plan_payments_user_idx ON public.plan_payments (user_id);
CREATE INDEX IF NOT EXISTS plan_payments_created_idx ON public.plan_payments (created_at DESC);

ALTER TABLE public.plan_payments ENABLE ROW LEVEL SECURITY;
