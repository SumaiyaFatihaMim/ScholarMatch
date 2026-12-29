# Codebase Map

Logical reference map of **ScholarMatch** for rapid navigation, dependency tracing, and bug resolution.

---

## 1. Project Tree

```text
ScholarMatch/
├── .agents/
│   └── skills/
│       └── post-task-sync/
│           └── SKILL.md                  # 3-step post-task doc sync, map regen, and push workflow
├── .env.example                          # Template env vars (DATABASE_URL, GEMINI_API_K1, Supabase, Google OAuth, optional AI providers)
├── AGENTS.md                             # Next.js agent rules + Post-Task Automation rules
├── next.config.ts                        # Legacy /dashboard/* permanent redirects + allowedDevOrigins
├── package.json                          # Next.js 16, React 19, pg, @supabase/ssr, mammoth, lucide-react, npm test
├── requirements.txt                      # Root Python deps for Vercel Python runtime (mirrors python/requirements.txt)
├── tsconfig.json                         # Path alias @/* -> ./*, allowImportingTsExtensions for Node TS tests
├── vercel.json                           # Vercel Python function config (maxDuration: 180, includeFiles: python/**)
├── api/
│   └── scholar_pipeline.py               # Vercel Python Serverless Function handler (BaseHTTPRequestHandler + x-internal-secret)
├── python/
│   ├── __init__.py                       # Package marker for bundled Vercel Python imports
│   ├── requirements.txt                  # beautifulsoup4, requests, pypdf, ddgs, lxml
│   └── scholar_pipeline.py               # 4-step Google Scholar parser, ranker, and dual-layer email finder
├── database/
│   ├── schema.sql                        # Full schema: 8 RLS-enabled tables in public schema
│   ├── admin-panel-migration.sql         # Adds is_admin, user_workspaces, platform_catalog to older DBs
│   ├── oauth-gmail-migration.sql         # Adds user_mailboxes & outreach_logs with RLS enabled
│   └── sprint-completion-migration.sql   # Adds user_preferences & user_do_not_contact with RLS enabled
├── docs/
│   ├── ORIGINAL_PROJECT_PLAN.md          # Original 60-day / 7-day product specification
│   ├── ScholarMatch-Chapter3-Requirement-Engineering.pdf # 6-page Chapter 3 Requirement Engineering report & UML diagram
│   ├── about.md                          # Problem, solution, tech stack, and architecture
│   ├── backlog.md                        # Modular backlog with [x] / [ ] status
│   ├── changelog.md                      # Modular changelog with [x] / [ ] status
│   └── codebase-map.md                   # This file
├── scripts/
│   ├── create-demo-accounts.mjs          # Seeds student@scholarmatch.local & admin@scholarmatch.local
│   └── create-demo-user.mjs              # Seeds demo@scholarmatch.local
├── tests/
│   ├── countries.test.ts                 # Unit tests for lib/countries.ts
│   ├── matching.test.ts                  # Unit tests for lib/matching.ts
│   ├── rate-limit.test.ts                # Unit tests for lib/rate-limit.ts
│   └── test_scholar_pipeline.py          # Python unittest suite for python/scholar_pipeline.py
├── lib/
│   ├── ai.ts                             # Multi-provider AI adapter (GEMINI_EMAIL_MODELS fallback, filters thought parts, extractJsonObject)
│   ├── auth-http.ts                      # Form/JSON auth request parser and cookie/redirect response helpers
│   ├── auth.ts                           # scrypt hashing, SHA-256 session tokens, upsertOAuthUser, account/password DB ops
│   ├── catalog.ts                        # getPlatformCatalog (auto-populates live EURAXESS/OpenAlex) & savePlatformCatalog
│   ├── countries.ts                      # Multi-country name/ISO-2 normalization (parseCountryList, countryMatches)
│   ├── crypto.ts                         # AES-256-GCM encryption/decryption for stored OAuth tokens
│   ├── data.ts                           # Domain types (Profile, Opportunity, Professor, Store) & clean empty defaults
│   ├── db.ts                             # Global singleton pg.Pool (max: 10) using DATABASE_URL
│   ├── euraxess.ts                       # Live EURAXESS HTML parser + OpenAlex seed researcher fetcher
│   ├── gmail.ts                          # Encrypted Gmail mailbox CRUD, token refresh, and Gmail API send helper
│   ├── matching.ts                       # Scoring, tiering, gap simulation, strength, regex CV parser, email drafter
│   ├── rate-limit.ts                     # In-memory sliding-window rate limiter (checkRateLimit, getClientIp)
│   ├── supabase-server.ts                # @supabase/ssr server client (reads SUPABASE_URL & SUPABASE_PUBLISHABLE_KEY)
│   └── workspace-validation.ts           # Runtime schema/length guards: isValidProfile, isValidWorkspace
├── app/
│   ├── globals.css                       # Global styles
│   ├── layout.tsx                        # RootLayout HTML shell + optional GOOGLE_SITE_VERIFICATION meta tag
│   ├── page.tsx                          # Public landing homepage (links to /privacy, /terms, /sign-in, /sign-up, or dashboard if signed in)
│   ├── privacy/page.tsx                  # Public Privacy Policy with Google API Limited Use & gmail.send disclosure
│   ├── terms/page.tsx                    # Public Terms of Service page
│   ├── sign-in/page.tsx                  # Renders AuthForm (signin) + query param sanitization
│   ├── sign-up/page.tsx                  # Renders AuthForm (signup) + query param sanitization
│   ├── auth/callback/route.ts            # Supabase Google OAuth callback (upserts user + stores Gmail tokens)
│   ├── (admin)/
│   │   ├── layout.tsx                    # Auth + isAdmin guard -> ScholarMatchProvider + DashboardShell
│   │   └── admin/
│   │       ├── page.tsx                  # /admin -> AdminPanel (overview)
│   │       ├── users/page.tsx            # /admin/users -> AdminPanel (users)
│   │       ├── cvs/page.tsx              # /admin/cvs -> CvProfiles
│   │       ├── professors/page.tsx       # /admin/professors -> AdminPanel (professors)
│   │       ├── website/page.tsx          # /admin/website -> AdminPanel (website)
│   │       └── exports/page.tsx          # /admin/exports -> AdminPanel (exports)
│   ├── (protected)/
│   │   ├── layout.tsx                    # Auth guard (redirects admin -> /admin) -> Provider + DashboardShell
│   │   ├── dashboard/page.tsx            # /dashboard -> OverviewScreen
│   │   ├── profile/page.tsx              # /profile -> ProfileScreen
│   │   ├── opportunities/page.tsx        # /opportunities -> OpportunitiesScreen
│   │   ├── opportunities/[id]/page.tsx   # /opportunities/[id] -> OpportunityDetail
│   │   ├── professors/
│   │   │   ├── page.tsx                  # /professors -> ProfessorsScreen
│   │   │   └── [...id]/page.tsx          # /professors/[...id] -> ProfessorDetail (decodes OpenAlex & Scholar IDs)
│   │   ├── outreach/page.tsx             # /outreach -> OutreachScreen
│   │   ├── applications/page.tsx         # /applications -> ApplicationsScreen
│   │   └── settings/page.tsx             # /settings -> SettingsScreen
│   └── api/
│       ├── admin/
│       │   ├── route.ts                  # GET/PATCH/DELETE users & workspaces (admin only)
│       │   ├── catalog/route.ts          # GET/PUT shared opportunities & professors catalog (admin only)
│       │   ├── cvs/route.ts              # GET all users + saved profile fields (admin only)
│       │   └── export/route.ts           # GET CSV export (?type=personal|academic, formula-safe)
│       ├── ai/
│       │   ├── draft/route.ts            # POST Gemini outreach email & single follow-up draft writer
│       │   ├── extract/route.ts          # POST multipart CV -> multi-provider AI extraction (PDF/DOCX/TXT/MD)
│       │   └── review/route.ts           # POST AI SOP review & CV bullet rewrite suggestions
│       ├── auth/
│       │   ├── account/route.ts          # POST update name/email; DELETE self-service account removal
│       │   ├── google/route.ts           # GET start Supabase Google OAuth (with gmail.send scope)
│       │   ├── password/route.ts         # POST rotate password & revoke old sessions
│       │   ├── preferences/route.ts      # GET/PUT consent, retentionDays, dailySendCap (1..20)
│       │   ├── signin/route.ts           # POST verify credentials & issue session cookie (rate limited)
│       │   ├── signout/route.ts          # POST revoke session & clear cookie
│       │   └── signup/route.ts           # POST register user & issue session cookie (rate limited)
│       ├── openalex/
│       │   ├── route.ts                  # GET cached OpenAlex /works author search (requires countries)
│       │   └── author/route.ts           # GET enriched author metrics (h-index, i10, citations, 5 recent works)
│       ├── opportunities/
│       │   └── discover/route.ts         # GET live EURAXESS opportunities (?q=..., ?sync=1)
│       ├── outreach/
│       │   ├── classify-reply/route.ts   # POST AI professor reply classifier (5 labels)
│       │   ├── dnc/route.ts              # GET/POST/DELETE user Do-Not-Contact list
│       │   ├── send/route.ts             # POST Gmail send (enforces approval, rate limit, DNC, daily cap)
│       │   └── status/route.ts           # GET/DELETE Gmail connection status & send logs
│       ├── scholar/route.ts              # POST 4-step Python Scholar pipeline runner (Vercel proxy or local .venv)
│       └── workspace/route.ts            # GET/PUT authenticated user's Store + shared catalog
└── components/
    ├── admin/
    │   ├── admin-panel.tsx               # User management, role control, catalog CRUD, routes, exports
    │   └── cv-profiles.tsx               # Searchable expandable list of saved user profiles
    ├── auth/
    │   └── auth-form.tsx                 # Dual JSON/form-action sign-in & sign-up form + Continue with Google below form
    └── scholarmatch/
        ├── account-profile.tsx           # Account name/email & password change forms
        ├── dashboard-shell.tsx           # Responsive sidebar, topbar with Discover Professor CTA, mobile nav, sign-out, sync toast
        ├── provider.tsx                  # Central client state, API sync queue, country & field filters, localStorage/sessionStorage
        ├── routes.ts                     # VIEW_PATHS & pathToView(pathname)
        ├── ui.tsx                        # Nav config, stages, URL sanitizer, professorSlug/professorHref, Ring, ScoreBar, Empty
        └── screens/
            ├── overview.tsx              # Dashboard KPIs, gap actions, top 4 matched researchers
            ├── profile.tsx               # Google Scholar import + AI CV upload/parse + SOP/CV bullet review panel + profile form
            ├── explore.tsx               # Opportunity search, EURAXESS refresh, filters, breakdown
            ├── opportunity-detail.tsx    # Single opportunity eligibility & score view
            ├── recommendations.tsx       # Filter options (Interested countries + Field of interests), Scholar pipeline & OpenAlex search
            ├── professor-detail.tsx      # Single professor metadata, enriched OpenAlex metrics, email/source & outreach/tracker actions
            ├── outreach.tsx              # Gemini draft/follow-up writer, tone picker, staggered schedule, dept warning, DNC, cap counter, reply classifier, Gmail send
            ├── tracker.tsx               # 5-column Kanban with drag-and-drop, search, type filter, manual items, detail links
            └── settings.tsx              # Gmail connect/disconnect, consent/retention/daily cap, DNC manager, self-service account deletion
```

---

## 2. Functional Dependencies & Core Logics

### Module Dependency Flow

```text
app/(protected|admin)/layout.tsx
  └─▶ lib/auth.ts (getAuthenticatedUser) ─▶ lib/db.ts (getPool)
  └─▶ components/scholarmatch/provider.tsx
        ├─▶ lib/data.ts (types, empty initialStore)
        ├─▶ lib/countries.ts (countryMatches, parseCountryList)
        ├─▶ lib/matching.ts (scoring, gaps, CV regex, draft builder)
        ├─▶ lib/workspace-validation.ts (isValidWorkspace)
        ├─▶ components/scholarmatch/routes.ts (pathToView, VIEW_PATHS)
        └─▶ fetch: /api/workspace, /api/scholar, /api/openalex, /api/opportunities/discover, /api/ai/*, /api/outreach/*, /api/auth/preferences
```

### Key Business Logics

1. **Multi-Provider AI Adapter (`lib/ai.ts`)**
   - `GEMINI_EMAIL_MODELS = ["gemini-4-hydrogen", "gemini-4-helium", "gemini-3.8-flash"]`.
   - Reads `GEMINI_API_K1 || GEMINI_API_KEY || GOOGLE_GENERATIVE_AI_API_KEY`; falls back cleanly across all 3 Gemini models (25s timeout each), then optional `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, and `OPENROUTER_API_KEY`.
   - Filters out Gemini `thought: true` reasoning parts and uses `maxTokens: 1024..2048` so `gemini-4-*` thinking models do not return empty text.
   - `extractJsonObject<T>` strips optional markdown code fences and parses strict JSON payloads.

2. **4-Step Google Scholar Discovery & Email Pipeline (`python/scholar_pipeline.py`)**
   - **Step 1 (`parse_scholar_profile`)**: Validates `?user=` ID, fetches `scholar.google.com/citations?user={uid}&hl=en`, parses Name, Affiliation, `h_index`, up to 5 interest tags, `Verified email at ...`, homepage, and latest paper.
   - **Step 2 (`_discover_via_scholar_labels` / `_discover_via_openalex`)**: Queries `scholar.google.com/citations?view_op=search_authors&hl=en&mauthors=label:{slug}` with `5–10s` `time.sleep()`. Falls back to OpenAlex `/works` + batch `/authors` + batch `/institutions` (resolving `homepage_url` -> `verified_domain`) when Google gates `search_authors`.
   - **Step 3 (`filter_and_rank_candidates`)**: Hard-filters verified domain and optional target countries; scores exact + `SYNONYM_GROUPS` overlap (`High` for `>= 2` matches); sorts by `highest` or `peer` (`abs(cand.h_index - user.h_index)`).
   - **Step 4 (`extract_email_dual_layer`)**: Homepage regex -> page 1 of recent paper PDF (`pdf_url` / arXiv / Semantic Scholar via `pypdf`) -> DuckDuckGo (`ddgs`) dork queries prioritizing researcher name + verified domain.

3. **Live EURAXESS Opportunity Ingestion (`lib/euraxess.ts` & `lib/catalog.ts`)**
   - Fetches live listings from `euraxess.ec.europa.eu/jobs/search` and auto-populates `platform_catalog` when empty.

4. **Opportunity & Professor Scoring (`lib/matching.ts`)**
   - `scoreOpportunity`: Normalizes GPA to 4.0 scale; `"Not met"` hard gate sets `score = 0`; weighted sum `35` Academic + `30` Research + `15` Skills + `20` Experience.
   - `scoreProfessor`: Uses `prof.matchScore` directly when populated by Scholar pipeline; otherwise computes keyword overlap (`35..90`).
   - `gapActions`: Simulates IELTS `7.0`, GPA `3.5 / 4.0`, and project evidence boosts.

5. **Outreach Safety & Rate Limiting (`lib/rate-limit.ts`, `/api/outreach/*`, `/api/auth/preferences`)**
   - `checkRateLimit(key, max, windowMs)` provides per-IP / per-user sliding-window throttling on auth, AI, and send endpoints.
   - `POST /api/outreach/send` enforces explicit `approved: true`, blocks emails in `user_do_not_contact` (`403`), and caps sends at `user_preferences.daily_send_cap` (`1..20`, default `10`) over a rolling 24h window (`429`).

6. **Workspace Validation (`lib/workspace-validation.ts`) & Auth (`lib/auth.ts`, `lib/crypto.ts`)**
   - `isValidWorkspace` enforces bounds, URL safety, and `<= 1,000,000` JSON bytes.
   - `scrypt` (16-byte salt, 64-byte key) + `timingSafeEqual`; `scholarmatch_session` HTTP-only cookie (`7 days` TTL) stored as SHA-256 hash; Gmail OAuth tokens encrypted with AES-256-GCM.

---

## 3. Frontend Knowledgebase

### Route & Layout Matrix

| Route | Layout / Guard | Rendered Component |
| --- | --- | --- |
| `/` | Public | Public landing homepage (links to `/privacy`, `/terms`, `/sign-in`, `/sign-up`, or dashboard CTA when signed in) |
| `/privacy`, `/terms` | Public | `PrivacyPolicyPage` (Google API Limited Use + `gmail.send` disclosure) / `TermsOfServicePage` |
| `/sign-in`, `/sign-up` | Public (strips `password` query params) | `AuthForm` (Google button below email/password form + legal links) |
| `/dashboard` | `(protected)/layout.tsx` (auth required; admins -> `/admin`) | `OverviewScreen` |
| `/profile` | `(protected)/layout.tsx` | `ProfileScreen` (Scholar import, AI CV extract, SOP/CV bullet review) + `AccountProfile` |
| `/opportunities`, `/opportunities/[id]` | `(protected)/layout.tsx` | `OpportunitiesScreen` / `OpportunityDetail` |
| `/professors`, `/professors/[...id]` | `(protected)/layout.tsx` | `ProfessorsScreen` (Interested countries + Field of interests) / `ProfessorDetail` |
| `/outreach` | `(protected)/layout.tsx` | `OutreachScreen` (Gemini writer, follow-ups, reply classifier, DNC, cap, Gmail send) |
| `/applications` | `(protected)/layout.tsx` | `ApplicationsScreen` (5-stage drag-and-drop Kanban) |
| `/settings` | `(protected)/layout.tsx` | `SettingsScreen` (Gmail, consent/retention/cap, DNC, Delete Account) |
| `/admin`, `/admin/users`, `/admin/professors`, `/admin/website`, `/admin/exports` | `(admin)/layout.tsx` (`user.isAdmin` required) | `AdminPanel` |
| `/admin/cvs` | `(admin)/layout.tsx` (`user.isAdmin` required) | `CvProfiles` |

Legacy `/dashboard/*` paths redirect permanently via `next.config.ts`.

### State & Persistence (`components/scholarmatch/provider.tsx`)
- Hydrates from `localStorage` (`scholarmatch-demo-v2-${userId}-${encodedEmail}`) + `GET /api/workspace`; queues `PUT /api/workspace` writes when `isValidWorkspace(store)` passes.
- Tracks `selectedCountries` (required before search) and `selectedFields` (optional multi-select field-of-interests filter with custom input and `fieldOptions`); `ranked` filters by both.
- Exposes `runScholarMatch`, `importScholarProfile`, `refreshLiveOpportunities`, `onSearch`, `doBasicExtract`, `doAIExtract`, `addTracked`, `addRecipient`, `addCustomProfessor`.

---

## 4. Backend Knowledgebase

### API Endpoints

| Endpoint | Methods | Auth Guard | Tables / External Services | Key Rules & Status Codes |
| --- | --- | --- | --- | --- |
| `/api/auth/signup` | `POST` | Public (RL 10/15m) | `users`, `auth_sessions` | `name` (2..100), valid `email`, `password` (8..128); `409` duplicate; `429` RL |
| `/api/auth/signin` | `POST` | Public (RL 20/15m) | `users`, `auth_sessions` | `401` bad creds; `429` RL; redirects admins `/admin`, students `/dashboard` |
| `/api/auth/signout` | `POST` | Cookie | `auth_sessions` | Revokes token hash & clears cookie |
| `/api/auth/account` | `POST`, `DELETE` | Session (`401`) | `users`, `auth_sessions` | `POST` RL 20/15m + password check; `DELETE` requires `confirmText: "DELETE"` + password or exact email, protects last admin (`409`) |
| `/api/auth/password` | `POST` | Session (`401`, RL 10/15m) | `users`, `auth_sessions` | Rotates password & revokes old sessions |
| `/api/auth/preferences` | `GET`, `PUT` | Session (`401`) | `user_preferences` | `consentAccepted`, `retentionDays` (`30\|90\|180\|365\|730`), `dailySendCap` (`1..20`, default `10`) |
| `/api/auth/google` | `GET` | Public / Session | Supabase Google OAuth | Starts Google OAuth with `gmail.send` scope (`access_type=offline`) |
| `/auth/callback` | `GET` | OAuth callback | Supabase Auth, `users`, `user_mailboxes` | Exchanges `code`, upserts user, stores encrypted Gmail tokens, sets `scholarmatch_session` |
| `/api/ai/extract` | `POST` | Session (`401`, RL 12/10m) | `lib/ai.ts` | Multipart `file` <= 5 MB (`413`), `.pdf/.docx/.txt/.md` (`415`); `503` if no AI key |
| `/api/ai/draft` | `POST` | Session (`401`, RL 20/10m) | `lib/ai.ts` (`GEMINI_EMAIL_MODELS`) | Generates cold outreach or single follow-up email JSON (`subject`, `body`, `modelUsed`) |
| `/api/ai/review` | `POST` | Session (`401`, RL 15/10m) | `lib/ai.ts` (`GEMINI_EMAIL_MODELS`) | SOP review & CV bullet rewrite suggestions (`summary`, `strengths`, `suggestions`, `rewrittenBullets`) |
| `/api/outreach/status` | `GET`, `DELETE` | Session (`401`) | `user_mailboxes`, `outreach_logs` | Connection status & send logs; `DELETE` disconnects mailbox |
| `/api/outreach/dnc` | `GET`, `POST`, `DELETE` | Session (`401`) | `user_do_not_contact` | Manages per-user Do-Not-Contact email list |
| `/api/outreach/classify-reply` | `POST` | Session (`401`, RL 20/10m) | `lib/ai.ts` (`GEMINI_EMAIL_MODELS`) | Classifies reply into `Interested`, `More Info`, `Not Accepting`, `Referral`, or `Auto-Reply` |
| `/api/outreach/send` | `POST` | Session (`401`, RL 20/10m) | Gmail API, `user_mailboxes`, `outreach_logs`, `user_do_not_contact`, `user_preferences` | Enforces `approved: true`, DNC (`403`), rolling 24h daily cap (`429`), sends via Gmail API |
| `/api/workspace` | `GET`, `PUT` | Session (`401`) | `user_workspaces`, `platform_catalog` | `PUT` enforces `1,000,000` byte cap (`413`) and `isValidWorkspace` (`400`) |
| `/api/scholar` | `POST` | Session (`401`) | `/api/scholar_pipeline` or local `python/scholar_pipeline.py` | 4-step pipeline (`mode: profile\|match`, requires `countries` for `match`, `sortMode: highest\|peer`) |
| `/api/scholar_pipeline` | `POST` | `x-internal-secret` (`401`/`503`) | `python/scholar_pipeline.py` | Vercel Python serverless handler (`maxDuration: 180`, `includeFiles: python/**`) |
| `/api/opportunities/discover` | `GET` | Session (`401`) | `euraxess.ec.europa.eu`, `platform_catalog` | Live EURAXESS scrape; `?sync=1` refreshes shared opportunities catalog |
| `/api/openalex` | `GET` | Session (`401`) | `api.openalex.org/works` | Requires `q` (3..100) and `countries` (`400`); 1h server cache |
| `/api/openalex/author` | `GET` | Session (`401`) | `api.openalex.org/authors`, `/works` | Query `id` (`A\d+`); returns `hIndex`, `i10Index`, `citedByCount`, `worksCount`, 5 recent works |
| `/api/admin` | `GET`, `PATCH`, `DELETE` | Admin (`403`) | `users`, `user_workspaces` | Protects self & last admin (`409`) |
| `/api/admin/catalog` | `GET`, `PUT` | Admin (`403`) | `platform_catalog` | Validates `<= 500` items/list, unique IDs (`400`) |
| `/api/admin/cvs` | `GET` | Admin (`403`) | `users`, `user_workspaces` | Saved profile summaries (`Cache-Control: no-store`) |
| `/api/admin/export` | `GET` | Admin (`403`) | `users`, `user_workspaces` | `?type=personal\|academic`; UTF-8 BOM CSV with formula neutralization |

### PostgreSQL Schema (`database/schema.sql`, all 8 tables RLS-enabled)
- `users (id, name, email, password_hash, is_admin, created_at)`
- `user_workspaces (user_id PK/FK -> users.id ON DELETE CASCADE, data_json JSONB, updated_at)`
- `platform_catalog (catalog_key PK, data_json JSONB, updated_at)` (`"opportunities"`, `"professors"`)
- `auth_sessions (token_hash PK CHAR(64), user_id FK -> users.id ON DELETE CASCADE, expires_at, created_at)`
- `user_mailboxes (user_id PK/FK, provider, email, encrypted_access_token, encrypted_refresh_token, expires_at, updated_at)`
- `outreach_logs (id, user_id FK, recipient_id, recipient_email, recipient_name, subject, body, provider_message_id, provider_thread_id, sent_at)`
- `user_preferences (user_id PK/FK, consent_accepted_at, retention_days, daily_send_cap, updated_at)`
- `user_do_not_contact (id, user_id FK, email, reason, created_at)` (unique on `(user_id, LOWER(email))`)

### Environment Variables (`.env.example` / `.env.local`)
- `DATABASE_URL` (required): PostgreSQL / Supabase Session pooler connection string (URL-encode `#` as `%23`).
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`: Supabase project config for Google OAuth.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY`: Gmail OAuth token refresh & AES-256-GCM encryption.
- `GOOGLE_SITE_VERIFICATION`: Optional Google Search Console meta tag token for OAuth homepage ownership verification.
- `GEMINI_API_K1`: Primary Gemini API key (`gemini-4-hydrogen` -> `gemini-4-helium` -> `gemini-3.8-flash`).
- `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`: Optional secondary AI fallbacks.
- `INTERNAL_API_SECRET`, `SCHOLAR_PIPELINE_URL`, `PYTHON_BIN`, `OPENALEX_API_KEY`: Python pipeline & OpenAlex config.

---

## 5. Bug Triage & Quick Debug Guide

| Symptom | Where to Check First |
| --- | --- |
| Gemini returns empty text or `502` | Check `lib/ai.ts`: confirm `GEMINI_API_K1` is set, `maxTokens` is `>= 1024` (reasoning models spend tokens on `thought` parts), and `thought: true` parts are filtered. |
| Google OAuth says `Unsupported provider: provider is not enabled` | In Supabase Dashboard: turn **OAuth Server (BETA)** OFF, turn **Authentication -> Sign In / Providers -> Google** ON with GCP Client ID & Secret, and add `/auth/callback` to **URL Configuration**. |
| `DATABASE_URL` fails with `Invalid URL` | Ensure special characters like `#` in the Supabase database password are URL-encoded (`%23`). |
| Outreach send returns `403` or `429` | `403` = email is in `user_do_not_contact` or Gmail disconnected; `429` = rolling 24h `daily_send_cap` (`1..20`) or rate limit reached. |
| Google Scholar pipeline fails or cannot spawn Python | Locally: check `resolvePythonBin()` in `app/api/scholar/route.ts` and test `python/scholar_pipeline.py --json`. On Vercel: verify `INTERNAL_API_SECRET` and `vercel.json` `includeFiles`. |
| Scholar `label:` search shows fallback warning | Google Scholar `view_op=search_authors` redirects unauthenticated requests to `accounts.google.com`; `scholar_pipeline.py` automatically falls back to OpenAlex `/works`. |
| Email shows `null` for a matched candidate | Check Step 4 in `python/scholar_pipeline.py` (`extract_email_dual_layer`): no homepage email, non-OA paper PDF, or no `ddgs` match for name/domain. |
| Workspace changes do not save to PostgreSQL | Check `workspaceSyncError` in `DashboardShell`; inspect `isValidWorkspace` in `lib/workspace-validation.ts` and `PUT /api/workspace`. |
| Opportunity score is `0` despite strong skills | Hard-gate failure in `lib/matching.ts` (`scoreOpportunity`): `gpa < o.gpaMin` or `ielts < o.ieltsMin` forces `score = 0`. |
| `npm test` fails or `tsc` complains about `.ts` imports | Verify `tsconfig.json` has `"allowImportingTsExtensions": true` and Node is v24+ supporting `--experimental-strip-types`. |
