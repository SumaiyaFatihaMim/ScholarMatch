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
├── .env.example                          # Template env vars (DATABASE_URL, INTERNAL_API_SECRET, SCHOLAR_PIPELINE_URL, PYTHON_BIN, ANTHROPIC_API_KEY, OPENALEX_API_KEY)
├── AGENTS.md                             # Next.js agent rules + Post-Task Automation rules
├── next.config.ts                        # Legacy /dashboard/* permanent redirects + allowedDevOrigins
├── package.json                          # Next.js 16, React 19, pg, mammoth, lucide-react, TypeScript
├── requirements.txt                      # Root Python deps for Vercel Python runtime (mirrors python/requirements.txt)
├── tsconfig.json                         # Path alias @/* -> ./*
├── vercel.json                           # Vercel Python function config (maxDuration: 180, includeFiles: python/**)
├── api/
│   └── scholar_pipeline.py               # Vercel Python Serverless Function handler (BaseHTTPRequestHandler + x-internal-secret)
├── python/
│   ├── __init__.py                       # Package marker for bundled Vercel Python imports
│   ├── requirements.txt                  # beautifulsoup4, requests, pypdf, ddgs, lxml
│   └── scholar_pipeline.py               # 4-step Google Scholar parser, ranker, and dual-layer email finder
├── database/
│   ├── schema.sql                        # Core tables: users, user_workspaces, platform_catalog, auth_sessions, user_mailboxes, outreach_logs (RLS enabled)
│   ├── oauth-gmail-migration.sql         # Adds user_mailboxes & outreach_logs with RLS enabled
│   └── admin-panel-migration.sql         # Adds is_admin, user_workspaces, platform_catalog to older DBs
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
├── lib/
│   ├── auth-http.ts                      # Form/JSON auth request parser and cookie/redirect response helpers
│   ├── auth.ts                           # scrypt hashing, SHA-256 session tokens, upsertOAuthUser, account/password DB ops
│   ├── catalog.ts                        # getPlatformCatalog (auto-populates live EURAXESS/OpenAlex) & savePlatformCatalog
│   ├── countries.ts                      # Multi-country name/ISO-2 normalization (`parseCountryList`, `countryMatches`)
│   ├── crypto.ts                         # AES-256-GCM encryption/decryption for stored OAuth tokens
│   ├── data.ts                           # Domain types (Profile, Opportunity, Professor, Store) & clean empty defaults
│   ├── db.ts                             # Global singleton pg.Pool (max: 10) using DATABASE_URL
│   ├── euraxess.ts                       # Live EURAXESS HTML parser + OpenAlex seed researcher fetcher
│   ├── gmail.ts                          # Encrypted Gmail mailbox CRUD, token refresh, and Gmail API send helper
│   ├── matching.ts                       # Scoring, tiering, gap simulation, strength, regex CV parser, email drafter
│   ├── supabase-server.ts                # @supabase/ssr server client (reads SUPABASE_URL & SUPABASE_PUBLISHABLE_KEY)
│   └── workspace-validation.ts           # Runtime schema/length guards: isValidProfile, isValidWorkspace
├── app/
│   ├── globals.css                       # Global styles
│   ├── layout.tsx                        # RootLayout HTML shell
│   ├── page.tsx                          # Redirects / -> /dashboard
│   ├── sign-in/page.tsx                  # Renders AuthForm (signin) + query param sanitization
│   ├── sign-up/page.tsx                  # Renders AuthForm (signup) + query param sanitization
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
│       ├── ai/extract/route.ts           # POST multipart CV -> Anthropic Claude extraction
│       ├── auth/
│       │   ├── account/route.ts          # POST update name/email (verifies currentPassword)
│       │   ├── password/route.ts         # POST rotate password & revoke old sessions
│       │   ├── signin/route.ts           # POST verify credentials & issue session cookie
│       │   ├── signout/route.ts          # POST revoke session & clear cookie
│       │   └── signup/route.ts           # POST register user & issue session cookie
│       ├── openalex/
│       │   ├── route.ts                  # GET cached OpenAlex /works author search
│       │   └── author/route.ts           # GET enriched author metrics (h-index, i10, citations, 5 recent works)
│       ├── opportunities/
│       │   └── discover/route.ts         # GET live EURAXESS opportunities (?q=..., ?sync=1)
│       ├── scholar/route.ts              # POST 4-step Python Scholar pipeline runner
│       └── workspace/route.ts            # GET/PUT authenticated user's Store + shared catalog
└── components/
    ├── admin/
    │   ├── admin-panel.tsx               # User management, role control, catalog CRUD, routes, exports
    │   └── cv-profiles.tsx               # Searchable expandable list of saved user profiles
    ├── auth/
    │   └── auth-form.tsx                 # Dual JSON/form-action sign-in & sign-up form
    └── scholarmatch/
        ├── account-profile.tsx           # Account name/email & password change forms
        ├── dashboard-shell.tsx           # Responsive sidebar, topbar with Discover Professor CTA, mobile nav, sign-out, sync toast
        ├── provider.tsx                  # Central client state, API sync queue, localStorage/sessionStorage
        ├── routes.ts                     # VIEW_PATHS & pathToView(pathname)
        ├── ui.tsx                        # Nav config, stages, URL sanitizer, Ring, ScoreBar, Empty
        └── screens/
            ├── overview.tsx              # Dashboard KPIs, gap actions, top 4 matched researchers
            ├── profile.tsx               # Google Scholar import + CV upload/parse + profile form
            ├── explore.tsx               # Opportunity search, EURAXESS refresh, filters, breakdown
            ├── opportunity-detail.tsx    # Single opportunity eligibility & score view
            ├── recommendations.tsx       # 4-step Scholar pipeline UI + OpenAlex search + custom professor
            ├── professor-detail.tsx      # Single professor metadata, email/source & outreach/tracker actions
            ├── outreach.tsx              # Draft builder preview, Gmail connect/send, auto-moves tracker to Applied
            ├── tracker.tsx               # 5-column Kanban with drag-and-drop, filters, manual items, and detail links
            └── settings.tsx              # Account summary, counts, export/reset controls
```

---

## 2. Functional Dependencies & Core Logics

### Module Dependency Flow

```text
app/(protected|admin)/layout.tsx
  └─▶ lib/auth.ts (getAuthenticatedUser) ─▶ lib/db.ts (getPool)
  └─▶ components/scholarmatch/provider.tsx
        ├─▶ lib/data.ts (types, empty initialStore)
        ├─▶ lib/matching.ts (scoring, gaps, CV regex, draft builder)
        ├─▶ lib/workspace-validation.ts (isValidWorkspace)
        ├─▶ components/scholarmatch/routes.ts (pathToView, VIEW_PATHS)
        └─▶ fetch: /api/workspace, /api/scholar, /api/openalex, /api/opportunities/discover, /api/ai/extract
```

### Key Business Logics

1. **4-Step Google Scholar Discovery & Email Pipeline (`python/scholar_pipeline.py`)**
   - **Step 1 (`parse_scholar_profile`)**: Validates `?user=` ID, fetches `scholar.google.com/citations?user={uid}&hl=en`, parses `#gsc_prf_in`, `.gsc_prf_il`, `#gsc_rsb_st td.gsc_rsb_std` (`h_index` at index 2), `#gsc_prf_int a` (up to 5 tags), `#gsc_prf_ivh` (`Verified email at ...` + homepage link), and `#gsc_a_b .gsc_a_tr` (latest paper sorted by year).
   - **Step 2 (`_discover_via_scholar_labels` / `_discover_via_openalex`)**: Attempts `scholar.google.com/citations?view_op=search_authors&hl=en&mauthors=label:{slug}` with `5–10s` `time.sleep()`. If Google Sign-In (`accounts.google.com`) or CAPTCHA (`#gs_captcha_ccl`) is returned, falls back to OpenAlex `/works` + batch `/authors` + batch `/institutions` (resolving `homepage_url` -> `verified_domain`).
   - **Step 3 (`filter_and_rank_candidates`)**: Hard-filters out profiles without `verified_domain`; computes `match_score` & `priority` (`High` for `>= 2` exact/synonym tag matches, `Medium` for `1`) using `SYNONYM_GROUPS` + token overlap; sorts by `highest` (`-len(matched_tags), -match_score, -h_index`) or `peer` (`abs(cand.h_index - user.h_index)`).
   - **Step 4 (`extract_email_dual_layer`)**: Default Layer scrapes `homepage` regex, then scans page 1 of recent paper PDF (`pdf_url` / arXiv API / Semantic Scholar API) via `pypdf.PdfReader`; Fallback Layer runs DuckDuckGo (`ddgs`) dork queries `"{name}" "@{domain}" email` matching both the researcher's name and verified domain.

2. **Live EURAXESS Opportunity Ingestion (`lib/euraxess.ts` & `lib/catalog.ts`)**
   - `fetchLiveOpportunities(pages, query)` fetches `https://euraxess.ec.europa.eu/jobs/search?page={0,1}` with Chrome headers and extracts title, organization, country, research area, deadline, description, and `/jobs/{id}` URL.
   - `getPlatformCatalog()` automatically replaces empty or legacy dummy `Demo University` / `Sample Researcher` catalog rows in `platform_catalog` with live EURAXESS opportunities and live OpenAlex researchers.

3. **Opportunity & Professor Scoring (`lib/matching.ts`)**
   - `scoreOpportunity`: Normalizes GPA to 4.0 scale; `"Not met"` hard gate sets `score = 0`; weighted sum `35` Academic + `30` Research + `15` Skills + `20` Experience.
   - `scoreProfessor`: Uses `prof.matchScore` directly when populated by the 4-step Scholar pipeline; otherwise computes keyword overlap (`35..90`).
   - `gapActions`: Simulates IELTS `7.0`, GPA `3.5 / 4.0`, and project keyword boosts against live catalog opportunities.

4. **Workspace Validation (`lib/workspace-validation.ts`)**
   - `isValidProfile`: validates field bounds, email regex, `graduationYear` (`1950..2100`), `degree`, `gpaScale` (`4, 5, 10, 100`), `ielts` (`0..9`), and optional `scholarUrl`, `affiliation`, `hIndex`.
   - `isValidWorkspace`: validates `tracked` (`<= 500`), `recipients` (`<= 500`), `customProfessors` (`<= 200`), Professor `email`/`emailSource`/`matchedTags`, and `<= 1_000_000` JSON bytes.

5. **Auth & Session Cryptography (`lib/auth.ts`)**
   - `scrypt` (16-byte salt, 64-byte key) + `timingSafeEqual`; `scholarmatch_session` HTTP-only cookie (`7 days` TTL) stored as SHA-256 hash in `auth_sessions`.

---

## 3. Frontend Knowledgebase

### Route & Layout Matrix

| Route | Layout / Guard | Rendered Component |
| --- | --- | --- |
| `/` | Server redirect | Redirects to `/dashboard` |
| `/sign-in`, `/sign-up` | Public (strips `password` query params) | `AuthForm` |
| `/dashboard` | `(protected)/layout.tsx` (auth required; admins -> `/admin`) | `OverviewScreen` |
| `/profile` | `(protected)/layout.tsx` | `ProfileScreen` + `AccountProfile` |
| `/opportunities`, `/opportunities/[id]` | `(protected)/layout.tsx` | `OpportunitiesScreen` / `OpportunityDetail` |
| `/professors`, `/professors/[id]` | `(protected)/layout.tsx` | `ProfessorsScreen` / `ProfessorDetail` |
| `/outreach` | `(protected)/layout.tsx` | `OutreachScreen` |
| `/applications` | `(protected)/layout.tsx` | `ApplicationsScreen` |
| `/settings` | `(protected)/layout.tsx` | `SettingsScreen` |
| `/admin`, `/admin/users`, `/admin/professors`, `/admin/website`, `/admin/exports` | `(admin)/layout.tsx` (`user.isAdmin` required) | `AdminPanel` |
| `/admin/cvs` | `(admin)/layout.tsx` (`user.isAdmin` required) | `CvProfiles` |

Legacy `/dashboard/*` paths redirect permanently via `next.config.ts`.

### State & Persistence (`components/scholarmatch/provider.tsx`)
- Hydrates from `localStorage` (`scholarmatch-demo-v2-${userId}-${encodedEmail}`) + `GET /api/workspace`; queues `PUT /api/workspace` writes via `workspaceSaveQueue.current` when `isValidWorkspace(store)` passes.
- Exposes `runScholarMatch`, `importScholarProfile`, `refreshLiveOpportunities`, `onSearch`, `doBasicExtract`, `doAIExtract`, `addTracked`, `addRecipient`, `addCustomProfessor`.
- Persists `liveProfessors` in `sessionStorage` (`"scholarmatch-live-professors-v1"`).

---

## 4. Backend Knowledgebase

### API Endpoints

| Endpoint | Methods | Auth Guard | Tables / External Services | Key Rules & Status Codes |
| --- | --- | --- | --- | --- |
| `/api/auth/signup` | `POST` | Public | `users`, `auth_sessions` | `name` (2..100), valid `email`, `password` (8..128); `409` on duplicate email |
| `/api/auth/signin` | `POST` | Public | `users`, `auth_sessions` | `401` on bad credentials; redirects admins to `/admin`, students to `/dashboard` |
| `/api/auth/signout` | `POST` | Cookie | `auth_sessions` | Revokes token hash & clears cookie |
| `/api/auth/account` | `POST` | Session (`401`) | `users` | Verifies `currentPassword`; updates `name` & `email` |
| `/api/auth/password` | `POST` | Session (`401`) | `users`, `auth_sessions` | Validates `newPassword` & `confirmPassword`; revokes old sessions |
| `/api/auth/google` | `GET` | Public / Session | Supabase Google OAuth | Starts Google OAuth with `gmail.send` scope (`access_type=offline`, no OTP/confirmation) |
| `/auth/callback` | `GET` | OAuth callback | Supabase Auth, `users`, `user_mailboxes` | Exchanges `code`, upserts user into `public.users`, stores encrypted Gmail tokens, issues `scholarmatch_session` |
| `/api/outreach/status` | `GET`, `DELETE` | Session (`401`) | `user_mailboxes`, `outreach_logs` | Returns Gmail connection status & send logs; `DELETE` disconnects mailbox |
| `/api/outreach/send` | `POST` | Session (`401`) | Gmail API, `user_mailboxes`, `outreach_logs` | Requires `approved: true`, sends RFC 2822 email from student's Gmail, logs message/thread ID |
| `/api/workspace` | `GET`, `PUT` | Session (`401`) | `user_workspaces`, `platform_catalog` | `PUT` enforces `1,000,000` byte cap (`413`) and `isValidWorkspace` (`400`) |
| `/api/scholar` | `POST` | Session (`401`) | `/api/scholar_pipeline` (Vercel / `SCHOLAR_PIPELINE_URL`) or local `python/scholar_pipeline.py` (`.venv`) | Runs 4-step pipeline (`mode: profile\|match`, requires `countries` for `match`, `sortMode: highest\|peer`, `limit: 1..15`, `maxDuration: 180`) |
| `/api/scholar_pipeline` | `POST` | `x-internal-secret` (`401`/`503`) | `python/scholar_pipeline.py` (Vercel Python runtime) | Root-level Vercel serverless handler (`BaseHTTPRequestHandler`, `64 KB` body cap, `includeFiles: python/**`, `maxDuration: 180`) |
| `/api/opportunities/discover` | `GET` | Session (`401`) | `euraxess.ec.europa.eu`, `platform_catalog` | Live EURAXESS scrape; `?sync=1` refreshes shared `platform_catalog.opportunities` |
| `/api/openalex` | `GET` | Session (`401`) | `api.openalex.org/works` | Query `q` (3..100 chars -> `400`), requires `countries` ISO-2/name param (`400` if missing); `revalidate: 3600`, `12s` timeout |
| `/api/openalex/author` | `GET` | Session (`401`) | `api.openalex.org/authors`, `/works` | Query `id` (`A\d+` -> `400`); returns `hIndex`, `i10Index`, `citedByCount`, `worksCount`, `orcid`, `institutions`, and 5 recent works |
| `/api/ai/extract` | `POST` | Session (`401`) | Anthropic `/v1/messages` | Multipart `file` <= 5 MB (`413`), `.pdf/.docx/.txt/.md` (`415`); `503` if `ANTHROPIC_API_KEY` unset |
| `/api/admin` | `GET`, `PATCH`, `DELETE` | Admin (`403`) | `users`, `user_workspaces` | Protects self & last admin (`409`) |
| `/api/admin/catalog` | `GET`, `PUT` | Admin (`403`) | `platform_catalog` | Validates `<= 500` items/list, unique IDs (`400`); supports `scholar`/`curated`/`openalex`/`sample` |
| `/api/admin/cvs` | `GET` | Admin (`403`) | `users`, `user_workspaces` | Returns saved profile summaries (`Cache-Control: no-store`) |
| `/api/admin/export` | `GET` | Admin (`403`) | `users`, `user_workspaces` | `?type=personal\|academic`; UTF-8 BOM CSV with `csvCell` formula neutralization |

### PostgreSQL Schema (`database/schema.sql`)
- `users (id, name, email, password_hash, is_admin, created_at)`
- `user_workspaces (user_id PK/FK -> users.id ON DELETE CASCADE, data_json JSONB, updated_at)`
- `platform_catalog (catalog_key PK, data_json JSONB, updated_at)` (`"opportunities"`, `"professors"`)
- `auth_sessions (token_hash PK CHAR(64), user_id FK -> users.id ON DELETE CASCADE, expires_at, created_at)`

### Environment Variables (`.env.example` / `.env.local`)
- `DATABASE_URL` (required): PostgreSQL connection string (hosted Postgres such as Neon or Supabase on Vercel).
- `INTERNAL_API_SECRET` (required on Vercel): shared secret sent in `x-internal-secret` from `/api/scholar` to `/api/scholar_pipeline`.
- `SCHOLAR_PIPELINE_URL` (optional): explicit remote Python endpoint URL; defaults on Vercel to `https://$VERCEL_URL/api/scholar_pipeline`.
- `PYTHON_BIN` (optional): overrides `.venv/Scripts/python.exe` for local `/api/scholar` execution.
- `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` (optional): enables `/api/ai/extract`.
- `OPENALEX_API_KEY` (optional): increases OpenAlex allowance.

---

## 5. Bug Triage & Quick Debug Guide

| Symptom | Where to Check First |
| --- | --- |
| Google Scholar pipeline fails or cannot spawn Python | Locally: check `resolvePythonBin()` in `app/api/scholar/route.ts` (`.venv/Scripts/python.exe` or `PYTHON_BIN`) and test `python/scholar_pipeline.py --json`. On Vercel: verify `INTERNAL_API_SECRET` is set, `vercel.json` includes `python/**`, and check `/api/scholar_pipeline` logs. |
| Scholar `label:` search shows fallback warning | Google Scholar `view_op=search_authors` redirects unauthenticated requests to `accounts.google.com`; `scholar_pipeline.py` automatically switches to OpenAlex `/works` fallback. |
| Email shows `null` for a matched candidate | Check Step 4 in `python/scholar_pipeline.py` (`extract_email_dual_layer`): candidate may have no public homepage link, non-OA paper PDF, or no `ddgs` match containing their name/domain. |
| Live EURAXESS refresh fails | Inspect `lib/euraxess.ts` (`fetchLiveOpportunities`) and confirm `CHROME_HEADERS` aren't stripped or blocked by `euraxess.ec.europa.eu`. |
| Workspace changes do not save to PostgreSQL | Check `workspaceSyncError` in `DashboardShell`; inspect `isValidWorkspace` in `lib/workspace-validation.ts` and `PUT /api/workspace` in `app/api/workspace/route.ts`. |
| Opportunity score is `0` despite good skills/research | Hard-gate failure in `lib/matching.ts` (`scoreOpportunity`): `gpa < o.gpaMin` or `ielts < o.ieltsMin` forces `score = 0`. |
