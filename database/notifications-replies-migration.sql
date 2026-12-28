-- Adds reply tracking columns to outreach_logs and introduces user_notifications.
-- Safe to run multiple times on existing databases.

ALTER TABLE public.outreach_logs
  ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'sent',
  ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reply_classification VARCHAR(40),
  ADD COLUMN IF NOT EXISTS reply_summary TEXT,
  ADD COLUMN IF NOT EXISTS reply_snippet TEXT;

CREATE TABLE IF NOT EXISTS public.user_notifications (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  kind VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  link VARCHAR(500),
  meta_json JSONB,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS user_notifications_user_id_idx
  ON public.user_notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS user_notifications_unread_idx
  ON public.user_notifications (user_id)
  WHERE is_read = FALSE;

ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;
