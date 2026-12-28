-- Sprint completion migration: user preferences (consent/retention/daily cap) and Do-Not-Contact list.

CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id BIGINT NOT NULL PRIMARY KEY REFERENCES public.users (id) ON DELETE CASCADE,
  consent_accepted_at TIMESTAMPTZ,
  retention_days INT NOT NULL DEFAULT 365,
  daily_send_cap INT NOT NULL DEFAULT 10,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.user_do_not_contact (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  email VARCHAR(254) NOT NULL,
  reason VARCHAR(300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS user_dnc_user_email_unique
  ON public.user_do_not_contact (user_id, LOWER(email));

ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_do_not_contact ENABLE ROW LEVEL SECURITY;
