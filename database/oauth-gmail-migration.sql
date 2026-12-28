-- Run once on Supabase SQL Editor (or via psql) to enable Gmail OAuth tokens and outreach send logs.

CREATE TABLE IF NOT EXISTS public.user_mailboxes (
  user_id BIGINT NOT NULL PRIMARY KEY REFERENCES public.users (id) ON DELETE CASCADE,
  provider VARCHAR(20) NOT NULL DEFAULT 'gmail',
  email VARCHAR(254) NOT NULL,
  encrypted_access_token TEXT NOT NULL,
  encrypted_refresh_token TEXT,
  token_expires_at TIMESTAMPTZ,
  scope TEXT,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.outreach_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  recipient_id VARCHAR(500) NOT NULL,
  recipient_email VARCHAR(254) NOT NULL,
  recipient_name VARCHAR(200),
  subject VARCHAR(500) NOT NULL,
  body TEXT NOT NULL,
  provider_message_id VARCHAR(255),
  provider_thread_id VARCHAR(255),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS outreach_logs_user_id_idx ON public.outreach_logs (user_id);

ALTER TABLE public.user_mailboxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outreach_logs ENABLE ROW LEVEL SECURITY;
