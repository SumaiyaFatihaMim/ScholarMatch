-- Create the scholarmatch database before applying this file, then connect to it.

CREATE TABLE IF NOT EXISTS users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique ON users (LOWER(email));

CREATE TABLE IF NOT EXISTS user_workspaces (
  user_id BIGINT NOT NULL PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  data_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS platform_catalog (
  catalog_key VARCHAR(32) PRIMARY KEY,
  data_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS auth_sessions_user_id_idx ON auth_sessions (user_id);
CREATE INDEX IF NOT EXISTS auth_sessions_expires_at_idx ON auth_sessions (expires_at);

CREATE TABLE IF NOT EXISTS user_mailboxes (
  user_id BIGINT NOT NULL PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  provider VARCHAR(20) NOT NULL DEFAULT 'gmail',
  email VARCHAR(254) NOT NULL,
  encrypted_access_token TEXT NOT NULL,
  encrypted_refresh_token TEXT,
  token_expires_at TIMESTAMPTZ,
  scope TEXT,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS outreach_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  recipient_id VARCHAR(500) NOT NULL,
  recipient_email VARCHAR(254) NOT NULL,
  recipient_name VARCHAR(200),
  subject VARCHAR(500) NOT NULL,
  body TEXT NOT NULL,
  provider_message_id VARCHAR(255),
  provider_thread_id VARCHAR(255),
  status VARCHAR(32) NOT NULL DEFAULT 'sent',
  replied_at TIMESTAMPTZ,
  reply_classification VARCHAR(40),
  reply_summary TEXT,
  reply_snippet TEXT,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE outreach_logs
  ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'sent',
  ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reply_classification VARCHAR(40),
  ADD COLUMN IF NOT EXISTS reply_summary TEXT,
  ADD COLUMN IF NOT EXISTS reply_snippet TEXT;

CREATE INDEX IF NOT EXISTS outreach_logs_user_id_idx ON outreach_logs (user_id);

CREATE TABLE IF NOT EXISTS user_notifications (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  link VARCHAR(500),
  meta_json JSONB,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS user_notifications_user_id_idx
  ON user_notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS user_notifications_unread_idx
  ON user_notifications (user_id)
  WHERE is_read = FALSE;

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id BIGINT NOT NULL PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  consent_accepted_at TIMESTAMPTZ,
  retention_days INT NOT NULL DEFAULT 365,
  daily_send_cap INT NOT NULL DEFAULT 10,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_do_not_contact (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  email VARCHAR(254) NOT NULL,
  reason VARCHAR(300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS user_dnc_user_email_unique
  ON user_do_not_contact (user_id, LOWER(email));

CREATE TABLE IF NOT EXISTS user_subscriptions (
  user_id BIGINT NOT NULL PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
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
  ON user_subscriptions (requested_at)
  WHERE requested_plan_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS user_usage (
  user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  metric VARCHAR(20) NOT NULL,
  period_start DATE NOT NULL,
  used INT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, metric, period_start)
);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_mailboxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE outreach_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_do_not_contact ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_usage ENABLE ROW LEVEL SECURITY;

-- SSLCommerz plan payments: one row per checkout attempt.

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
