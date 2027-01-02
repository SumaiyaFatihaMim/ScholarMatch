# Codebase Map

Logical reference map of **ScholarMatch** for rapid navigation, dependency tracing, and bug resolution.

---

## 1. Project Tree

```text
ScholarMatch/
├── .env.example                          # Template env vars (DATABASE_URL, GEMINI_API_K1, Supabase, Google OAuth, optional AI providers)
├── AGENTS.md                             # Next.js agent rules + Post-Task Automation rules
├── next.config.ts                        # Legacy /dashboard/* permanent redirects + allowedDevOrigins
├── package.json                          # Next.js 16, React 19, pg, @supabase/ssr, mammoth, lucide-react
├── requirements.txt                      # Root Python deps for Vercel Python runtime and local dev
├── tsconfig.json                         # Path alias @/* -> ./*
├── vercel.json                           # Vercel Python function config (maxDuration: 180, includeFiles: python/**)
├── api/
│   └── scholar_pipeline.py               # Vercel Python Serverless Function handler (BaseHTTPRequestHandler + x-internal-secret)
├── public/
│   └── google5cfa5d2b43ceaf44.html       # Google Search Console ownership verification file (served at /google5cfa5d2b43ceaf44.html)
├── python/
│   ├── __init__.py                       # Package marker for bundled Vercel Python imports
│   └── scholar_pipeline.py               # 4-step Google Scholar parser, ranker, and dual-layer email finder
├── database/
│   └── schema.sql                        # Consolidated idempotent schema: 9 RLS-enabled tables in public schema
├── docs/
│   ├── ScholarMatch-Chapter3-Requirement-Engineering.pdf # 6-page Chapter 3 Requirement Engineering report & UML diagram (PDF local only, not in Git)
│   ├── ScholarMatch-Practicum-Report.pdf  # Full 10-chapter practicum report (PDF local only, not in Git)
│   ├── ScholarMatch-Practicum-Report.docx # Editable Word source of the practicum report
│   ├── ScholarMatch-Practicum-Defense-Presentation.pptx # Practicum final defense slides (local only, not in Git)
│   ├── ScholarMatch-Code-Explanation.pdf # File-by-file code explanation (Banglish) (local only, not in Git)
│   ├── ScholarMatch-Project-Features.pdf # What the project does, by feature (Banglish) (local only, not in Git)
│   ├── about.md                          # Problem, solution, tech stack, and architecture
│   ├── backlog.md                        # Modular backlog with [x] / [ ] status
│   ├── changelog.md                      # Modular changelog with [x] / [ ] status
│   ├── codebase-map.md                   # This file
│   └── diagrams.md                       # Report-ready ERD, Class, DFD, Use Case, Sequence, State & Architecture diagrams
├── scripts/
│   └── create-demo-accounts.mjs          # Seeds student@scholarmatch.local & admin@scholarmatch.local
├── lib/
│   ├── ai.ts                             # Multi-provider AI adapter (GEMINI_EMAIL_MODELS fallback, filters thought parts, extractJsonObject)
│   ├── auth-http.ts                      # Form/JSON auth request parser and cookie/redirect response helpers
│   ├── auth.ts                           # scrypt hashing, SHA-256 session tokens, React cache() getAuthenticatedUser + getOptionalAuthenticatedUser, upsertOAuthUser
│   ├── catalog.ts                        # getPlatformCatalog (auto-populates live EURAXESS/OpenAlex) & savePlatformCatalog
│   ├── countries.ts                      # Multi-country name/ISO-2 normalization (parseCountryList, countryMatches)
│   ├── crypto.ts                         # AES-256-GCM encryption/decryption for stored OAuth tokens
│   ├── data.ts                           # Domain types (Profile, Opportunity, Professor, Recipient, SentLog, NotificationItem, Store)
│   ├── db-url.ts                         # Sends Supabase session pooler URLs (5432) to the transaction pooler (6543)
│   ├── db.ts                             # Serverless-safe singleton pg.Pool (max: 3 / PG_POOL_MAX, idle/connection timeouts, error listener)
│   ├── euraxess.ts                       # Live EURAXESS HTML parser (university-only, funding + PhD/Master's/Postdoc, fields/subfields, EU programme, amount) + OpenAlex seed researcher fetcher
│   ├── gmail.ts                          # Encrypted Gmail mailbox CRUD, token refresh, send, and thread reply checker
│   ├── matching.ts                       # Relevance-weighted professor scoring, regex CV parser, outreach email draft builder
│   ├── openalex.ts                       # fetchOpenAlexWithFallback (tries OPENALEX_API_KEY first, falls back to free public endpoint)
│   ├── opportunity-filters.ts            # Shared Country/Degree/Main Research Field filter options, EURAXESS taxonomy IDs, and opportunity filter/label helpers
│   ├── public-opportunities.ts           # Safe server-only loader for public /opportunities & landing preview (catalog -> cached EURAXESS fallback)
│   ├── rate-limit.ts                     # In-memory sliding-window rate limiter (checkRateLimit, getClientIp)
│   ├── research-fields.ts                # Topics & fields parsing, discipline -> OpenAlex field ID map, /works query builder
│   ├── supabase-server.ts                # @supabase/ssr server client (reads SUPABASE_URL & SUPABASE_PUBLISHABLE_KEY)
│   ├── cv-file.ts                        # CV type, signature, size, and filename checks
│   ├── cv-storage.ts                     # Server-only private Supabase Storage access (per-user + admin listAllStoredCvMap)
│   ├── admin-types.ts                    # Shared AdminUserSummary, AdminPlatformStats, StoredCvMeta, formatBytes
│   ├── admin-stats.ts                    # Server-only platform totals, funnel, charts & user snapshot aggregator
│   ├── cv-extraction.ts                  # CV extraction prompt + cleanExtractedProfile (limits match isValidProfile)
│   └── workspace-validation.ts           # Runtime schema/length guards: isValidProfile, isValidWorkspace
├── app/
│   ├── apple-icon.png                    # 180x180 iOS touch icon matching ScholarMatch GraduationCap logo
│   ├── favicon.ico                       # Multi-size 16/32/48 ICO favicon matching brand logo
│   ├── globals.css                       # Minimal design system, public shell/landing, opportunity card v2, legal cards, multi-select, outreach studio
│   ├── icon.svg                          # Scalable SVG favicon matching ScholarMatch GraduationCap logo
│   ├── layout.tsx                        # RootLayout HTML shell + optional GOOGLE_SITE_VERIFICATION meta tag
│   ├── page.tsx                          # Public landing homepage with live EURAXESS opportunity preview, Scholars highlights, and footer links
│   ├── privacy/page.tsx                  # Concise public Privacy Policy (Google API Limited Use, gmail.send & gmail.readonly)
│   ├── terms/page.tsx                    # Concise public Terms of Service page
│   ├── sign-in/page.tsx                  # Renders AuthForm (signin) + query param sanitization
│   ├── sign-up/page.tsx                  # Renders AuthForm (signup) + query param sanitization
│   ├── auth/callback/route.ts            # Supabase Google OAuth callback (upserts user + stores Gmail tokens)
│   ├── opportunities/
│   │   ├── layout.tsx                    # Hybrid layout: student DashboardShell when signed in, PublicHeader/PublicFooter for guests/admins
│   │   ├── page.tsx                      # PublicOpportunitiesBrowser (guest/admin) or OpportunitiesScreen (signed-in student)
│   │   └── [id]/page.tsx                 # PublicOpportunityDetail (guest/admin) or OpportunityDetail (signed-in student)
│   ├── (admin)/
│   │   ├── layout.tsx                    # Auth + isAdmin guard -> ScholarMatchProvider + DashboardShell
│   │   └── admin/
│   │       ├── page.tsx                  # /admin -> AdminPanel (overview, platform totals & statistics charts)
│   │       ├── users/page.tsx            # /admin/users -> AdminPanel (users, ?userId= deep-link, CV view, delete)
│   │       ├── cvs/page.tsx              # /admin/cvs -> CvProfiles (profiles + real CV preview/download)
│   │       ├── opportunities/page.tsx    # /admin/opportunities -> AdminPanel (dedicated opportunities CRUD + EURAXESS sync)
│   │       ├── professors/page.tsx       # /admin/professors -> AdminPanel (professors)
│   │       ├── website/page.tsx          # /admin/website -> AdminPanel (routes & access policy)
│   │       └── exports/page.tsx          # /admin/exports -> AdminPanel (CSV/JSON exports)
│   ├── (protected)/
│   │   ├── layout.tsx                    # Auth guard (redirects admin -> /admin) -> Provider + DashboardShell
│   │   ├── dashboard/page.tsx            # /dashboard -> OverviewScreen
│   │   ├── profile/page.tsx              # /profile -> ProfileScreen
│   │   ├── professors/
│   │   │   ├── page.tsx                  # /professors -> ProfessorsScreen
│   │   │   └── [...id]/page.tsx          # /professors/[...id] -> ProfessorDetail (decodes OpenAlex & Scholar IDs)
│   │   ├── outreach/page.tsx             # /outreach -> Suspense -> OutreachScreen
│   │   ├── applications/page.tsx         # /applications -> ApplicationsScreen
│   │   └── settings/page.tsx             # /settings -> SettingsScreen
│   └── api/
│       ├── admin/
│       │   ├── route.ts                  # GET users + platform stats, PATCH account/role, DELETE account/profile/cv (admin only)
│       │   ├── catalog/route.ts          # GET/PUT shared opportunities & professors catalog (admin only; validates url/deadline/source)
│       │   ├── cvs/
│       │   │   ├── route.ts              # GET all users + saved profile fields + CV file metadata (admin only)
│       │   │   └── [userId]/file/route.ts # GET student CV preview/download from private storage (admin only)
│       │   └── export/route.ts           # GET CSV/JSON export (?type=personal|academic|opportunities|professors|summary|all&format=csv|json)
│       ├── ai/
│       │   ├── draft/route.ts            # POST Gemini outreach & follow-up email writer (no AI footprints)
│       │   ├── extract/route.ts          # POST multipart CV -> multi-provider AI extraction (PDF/DOCX/TXT/MD)
│       │   ├── review/route.ts           # POST AI SOP review & CV bullet rewrite suggestions
│       │   └── suggest-scholars/route.ts # POST AI top 1-2 scholar suggestions from filtered candidates
│       ├── auth/
│       │   ├── account/route.ts          # POST update name/email; DELETE self-service account removal
│       │   ├── google/route.ts           # GET start Supabase Google OAuth (gmail.send + gmail.readonly scopes)
│       │   ├── password/route.ts         # POST rotate password & revoke old sessions
│       │   ├── preferences/route.ts      # GET/PUT consent, retentionDays, dailySendCap (1..20)
│       │   ├── signin/route.ts           # POST verify credentials & issue session cookie (rate limited)
│       │   ├── signout/route.ts          # POST revoke session & clear cookie
│       │   └── signup/route.ts           # POST register user & issue session cookie (rate limited)
│       ├── notifications/
│       │   └── route.ts                  # GET/PATCH/DELETE user mail reply notifications
│       ├── openalex/
│       │   ├── route.ts                  # GET cached OpenAlex /works author search (q + fields -> 15 authors, requires countries)
│       │   └── author/route.ts           # GET enriched author metrics (h-index, i10, citations, 5 recent works)
│       ├── opportunities/
│       │   └── discover/route.ts         # GET public rate-limited live EURAXESS search (?q=...); ?sync=1 persists when signed in
│       ├── outreach/
│       │   ├── classify-reply/route.ts   # POST AI professor reply classifier + optional DB log & notification
│       │   ├── dnc/route.ts              # GET/POST/DELETE user Do-Not-Contact list
│       │   ├── send/route.ts             # POST Gmail send (enforces approval, rate limit, DNC, daily cap)
│       │   ├── status/route.ts           # GET/DELETE Gmail connection status & send/reply logs
│       │   └── sync-replies/route.ts     # POST Gmail thread reply poller, Gemini classifier & notification writer
│       ├── cv/route.ts                   # GET/POST/DELETE the signed-in user's saved CV
│       ├── cv/file/route.ts              # GET saved CV bytes for the viewer, or ?download=1
│       ├── scholar/route.ts              # POST 4-step Python Scholar pipeline runner (Vercel proxy or local .venv)
│       └── workspace/route.ts            # GET/PUT authenticated user's Store + shared catalog
└── components/
    ├── admin/
    │   ├── admin-chrome.tsx              # Shared admin header, tabs, scrollable mobile nav & helpers
    │   ├── admin-overview.tsx            # 8 platform total KPIs, signup trend, funnel, pipeline & catalog charts
    │   ├── admin-users.tsx               # User management (filters, sort, CV preview/delete, clear profile, delete account)
    │   ├── admin-opportunities.tsx       # Dedicated opportunities add/edit/remove manager + live EURAXESS sync
    │   ├── admin-exports.tsx             # CSV/JSON export cards for all datasets & full JSON backup
    │   ├── admin-panel.tsx               # Thin admin orchestrator wiring all sections
    │   └── cv-profiles.tsx               # Searchable student CV & profile directory with live preview/download
    ├── auth/
    │   └── auth-form.tsx                 # Slider-based Student/Admin sign-in (no admin registration/OAuth) & student sign-up form
    ├── select-field.tsx                  # Shared single-select (keyboard, typeahead, top-layer menu)
    ├── password-field.tsx                # Shared password input with show/hide eye button (auth, profile, settings)
    ├── public/
    │   └── site-chrome.tsx               # Responsive single-row PublicHeader (with mobile drawer) and PublicFooter (developer credit + legal links)
    └── scholarmatch/
        ├── cv-viewer.tsx                 # Modal viewer for the saved PDF/text CV
        ├── saved-cv.tsx                  # Save, replace, view, download, delete, re-extract CV
        ├── account-profile.tsx           # Account name/email & password change forms
        ├── dashboard-shell.tsx           # Desktop sidebar (logo -> /) & mobile single-nav (topbar logo -> /, Bell, Avatar menu [Profile/Settings], Logout icon; 5-tab bottom nav w/ Outreach & Tracker badges)
        ├── multi-select.tsx              # Reusable multi-select dropdown with search, profile presets, and custom entry
        ├── opportunity-card.tsx          # Score-free OpportunityCard (degree, Scholarship/Fellowship/Funded kind badge, department, EU funding programme, funding amount, all research fields & subfields)
        ├── provider.tsx                  # Central client state, debounced workspace sync, safeReadJson, search-only Scholars state (clears stale sessionStorage), outreach & notifications
        ├── routes.ts                     # VIEW_PATHS & pathToView(pathname)
        ├── ui.tsx                        # Nav config (Opportunities under Overview, Scholars), stageLabel (Interested -> Saved), professorOutreachHref, Ring, ScoreBar, Empty
        └── screens/
            ├── overview.tsx              # Account-name greeting, real synced KPIs (university opportunities, matched researchers, tracked, outreach), profile readiness, pipeline stage bars, next moves, top 4 researchers
            ├── profile.tsx               # Google Scholar import + CV extraction + SOP/CV review panel + profile form (current degree and degree sought)
            ├── explore.tsx               # Authenticated live university opportunity discovery (Search live, Country, Degree, Research Field, Load More, quick topics; no Fit Score)
            ├── opportunity-detail.tsx    # Authenticated opportunity detail view (funding & programme summary, department, all fields/subfields, tracker & Scholars links)
            ├── public-opportunities.tsx  # Public live university opportunity browser (Search live, Country, Degree, Research Field, Load More & account CTA)
            ├── public-opportunity-detail.tsx # Public opportunity detail view with funding/programme summary & sign-in CTA
            ├── recommendations.tsx       # Scholars directory: Official profile redirect link beside name, equal-height actions, multi-select filters, collapsible Scholar pipeline
            ├── professor-detail.tsx      # Single professor metadata, enriched OpenAlex metrics, inline email editor & direct Outreach redirect
            ├── outreach.tsx              # Structured 2-column Outreach studio (Queue + Sent log left; Composer + Reply classifier right), Connect Gmail CTA
            ├── tracker.tsx               # 5-column Kanban with drag-and-drop, sent/reply badges, search, type filter, manual items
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
        └─▶ fetch: /api/workspace, /api/scholar, /api/openalex, /api/opportunities/discover, /api/ai/*, /api/outreach/*, /api/notifications, /api/auth/preferences
```

### Key Business Logics

1. **Multi-Provider AI Adapter (`lib/ai.ts`)**
   - `GEMINI_EMAIL_MODELS = ["gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-4-hydrogen", "gemini-helium"]` (optional `GEMINI_MODEL` override prepended).
   - Reads `GEMINI_API_K1 || GEMINI_API_KEY || GOOGLE_GENERATIVE_AI_API_KEY`; falls back cleanly across Gemini models (10s timeout for text/JSON, 20s for PDFs) with safe JSON parsing, then optional `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, and `OPENROUTER_API_KEY`.
   - Filters out Gemini `thought: true` reasoning parts and uses `maxTokens: 1024..2048` so reasoning models do not return empty text.
   - `extractJsonObject<T>` strips optional markdown code fences and parses strict JSON payloads.

2. **4-Step Google Scholar Discovery & Email Pipeline (`python/scholar_pipeline.py`)**
   - **Step 1 (`parse_scholar_profile`)**: Validates `?user=` ID, fetches `scholar.google.com/citations?user={uid}&hl=en`, parses Name, Affiliation, `h_index`, up to 5 interest tags, `Verified email at ...`, homepage, and latest paper.
   - **Step 2 (`_discover_via_scholar_labels` / `_discover_via_openalex`)**: Queries `scholar.google.com/citations?view_op=search_authors&hl=en&mauthors=label:{slug}` with `5-10s` `time.sleep()`. Falls back to OpenAlex `/works` + batch `/authors` + batch `/institutions` (resolving `homepage_url` -> `verified_domain`) when Google gates `search_authors`.
   - **Step 3 (`filter_and_rank_candidates`)**: Hard-filters verified domain and optional target countries; scores exact + `SYNONYM_GROUPS` overlap (`High` for `>= 2` matches); sorts by `highest` or `peer` (`abs(cand.h_index - user.h_index)`).
   - **Step 4 (`extract_email_dual_layer`)**: Homepage regex -> page 1 of recent paper PDF (`pdf_url` / arXiv / Semantic Scholar via `pypdf`) -> DuckDuckGo (`ddgs`) dork queries prioritizing researcher name + verified domain.

3. **Live EURAXESS University Opportunity Discovery (`lib/euraxess.ts`, `lib/opportunity-filters.ts`, `lib/catalog.ts`)**
   - Fetches batched live listings from `euraxess.ec.europa.eu/jobs/search` across Funding calls (`offer_type:funding` pages 0–10), Horizon Europe MSCA/ERC, and PhD/Master's/Postdoc feeds; filters internally to Universities/Higher Education Institutions; parses Department, City, all Research Fields & subfields, Opportunity Kind (`Scholarship`/`Fellowship`/`Studentship`/`Grant`/`Funded PhD`/`Funded Master's`/`Funded Postdoc`), EU Funding Programme, and mentioned Funding Amount; supports live filtered search (`q`, `country`, `degree`, `field`) and `Load more` pagination; auto-upgrades stale pre-metadata `platform_catalog` rows.

4. **Professor Relevance Scoring (`lib/matching.ts`)**
   - `scoreProfessor`: Uses `prof.matchScore` directly when populated by Scholar pipeline; otherwise computes overlap with student profile plus active topic filters and h-index bonus (`35..90`). Opportunity Fit Score was removed from discovery surfaces because EURAXESS listings do not carry structured GPA/IELTS gates.

5. **Outreach Safety, Reply Sync & Notifications (`lib/gmail.ts`, `/api/outreach/*`, `/api/notifications`)**
   - `checkRateLimit(key, max, windowMs)` provides per-IP / per-user sliding-window throttling on auth, AI, sync, and send endpoints.
   - `POST /api/outreach/send` enforces explicit `approved: true`, blocks emails in `user_do_not_contact` (`403`), and caps sends at `user_preferences.daily_send_cap` (`1..20`, default `10`) over a rolling 24h window (`429`).
   - `POST /api/outreach/sync-replies` checks Gmail threads for incoming replies, classifies them with Gemini, updates `outreach_logs.status = 'replied'`, and writes `user_notifications` rows surfaced by the topbar Notification Center.

6. **Workspace Validation (`lib/workspace-validation.ts`) & Auth (`lib/auth.ts`, `lib/crypto.ts`)**
   - `isValidWorkspace` enforces bounds (including optional persisted `draftSubject`/`draftBody`/`modelUsed` on recipients), URL safety, and `<= 1,000,000` JSON bytes.
   - `scrypt` (16-byte salt, 64-byte key) + `timingSafeEqual`; `scholarmatch_session` HTTP-only cookie (`7 days` TTL) stored as SHA-256 hash; Gmail OAuth tokens encrypted with AES-256-GCM.

---

## 3. Frontend Knowledgebase

### Route & Layout Matrix

| Route | Layout / Guard | Rendered Component |
| --- | --- | --- |
| `/` | Public | Public landing homepage with live EURAXESS opportunity preview, Scholars highlights, compact Limited Use note & footer |
| `/privacy`, `/terms` | Public | Concise `PrivacyPolicyPage` (Google API Limited Use + `gmail.send` / `gmail.readonly`) & `TermsOfServicePage` with shared header/footer |
| `/sign-in`, `/sign-up` | Public (strips `password` query params) | `AuthForm` (Student/Admin slider on sign-in, no admin registration or Google OAuth in admin mode; student-only sign-up) |
| `/dashboard` | `(protected)/layout.tsx` (auth required; admins -> `/admin`) | `OverviewScreen` |
| `/profile` | `(protected)/layout.tsx` | `ProfileScreen` (Scholar import, CV extract, SOP/CV bullet review) + `AccountProfile` |
| `/opportunities`, `/opportunities/[id]` | `app/opportunities/layout.tsx` (public or student shell) | `PublicOpportunitiesBrowser`/`PublicOpportunityDetail` for guests/admins; `OpportunitiesScreen`/`OpportunityDetail` for students |
| `/professors`, `/professors/[...id]` | `(protected)/layout.tsx` | `ProfessorsScreen` (Scholars directory: Multi-select Countries & Topics/Fields dropdowns) / `ProfessorDetail` |
| `/outreach` | `(protected)/layout.tsx` | `Suspense` -> `OutreachScreen` (Master-detail Gemini mail studio, reply sync & classifier) |
| `/applications` | `(protected)/layout.tsx` | `ApplicationsScreen` (5-stage drag-and-drop Kanban with live sent/reply badges) |
| `/settings` | `(protected)/layout.tsx` | `SettingsScreen` (Gmail, consent/retention/cap, DNC, Delete Account) |
| `/admin`, `/admin/users`, `/admin/opportunities`, `/admin/professors`, `/admin/website`, `/admin/exports` | `(admin)/layout.tsx` (`user.isAdmin` required) | `AdminPanel` |
| `/admin/cvs` | `(admin)/layout.tsx` (`user.isAdmin` required) | `CvProfiles` |

Legacy `/dashboard/*` paths redirect permanently via `next.config.ts`.

### State & Persistence (`components/scholarmatch/provider.tsx`)
- Hydrates from `localStorage` (`scholarmatch-demo-v2-${userId}-${encodedEmail}`) + `GET /api/workspace`; queues `PUT /api/workspace` writes when `isValidWorkspace(store)` passes.
- Loads real outreach status (`GET /api/outreach/status`, `/api/outreach/dnc`, `/api/auth/preferences`) and notifications (`GET /api/notifications`) on mount.
- Tracks `selectedCountries` (required before search), `selectedFields` (multi-select topics/fields), and `profSortBy` (`match` | `hindex` | `peer`).
- Exposes `runScholarMatch`, `importScholarProfile`, `refreshLiveOpportunities`, `onSearch`, `doBasicExtract`, `doAIExtract`, `addTracked`, `addRecipient`, `updateRecipient`, `updateProfessorEmail`, `addCustomProfessor`, `syncMailReplies`, `markNotificationRead`, `markAllNotificationsRead`.

---

## 4. Backend Knowledgebase

### API Endpoints

| Endpoint | Methods | Auth Guard | Tables / External Services | Key Rules & Status Codes |
| --- | --- | --- | --- | --- |
| `/api/auth/signup` | `POST` | Public (RL 10/15m) | `users`, `auth_sessions` | Student-only (`403` for admin role or default admin email); `name` (2..100), valid `email`, `password` (8..128); `409` duplicate; `429` RL |
| `/api/auth/signin` | `POST` | Public (RL 20/15m) | `users`, `auth_sessions` | Bootstraps default admin (`admin@gmail.com`) idempotently; enforces Student/Admin `role` match (`403` mismatch); `401` bad creds; `429` RL |
| `/api/auth/signout` | `POST` | Cookie | `auth_sessions` | Revokes token hash & clears cookie |
| `/api/auth/account` | `POST`, `DELETE` | Session (`401`) | `users`, `auth_sessions` | `POST` RL 20/15m + password check; `DELETE` requires `confirmText: "DELETE"` + password or exact email, protects last admin (`409`) |
| `/api/auth/password` | `POST` | Session (`401`, RL 10/15m) | `users`, `auth_sessions` | Rotates password & revokes old sessions |
| `/api/auth/preferences` | `GET`, `PUT` | Session (`401`) | `user_preferences` | `consentAccepted`, `retentionDays` (`30\|90\|180\|365\|730`), `dailySendCap` (`1..20`, default `10`) |
| `/api/auth/google` | `GET` | Public / Session | Supabase Google OAuth | Starts Google OAuth with `gmail.send` + `gmail.readonly` scopes (`access_type=offline`) |
| `/auth/callback` | `GET` | OAuth callback | Supabase Auth, `users`, `user_mailboxes` | Exchanges `code`, upserts user, stores encrypted Gmail tokens, sets `scholarmatch_session` |
| `/api/cv`, `/api/cv/file` | `GET`, `POST`, `DELETE` | Session (`401`) | Supabase Storage (`lib/cv-storage.ts`) | One private CV per user; 4 MB (`413`), type and signature checks (`415`), RL 10/10m on save; `503` if not configured |
| `/api/ai/extract` | `POST` | Session (`401`, RL 12/10m) | `lib/ai.ts`, `lib/cv-extraction.ts` | Multipart `file` <= 5 MB (`413`), `.pdf/.docx/.txt/.md` (`415`); `503` if no AI key |
| `/api/ai/draft` | `POST` | Session (`401`, RL 20/10m) | `lib/ai.ts` (`GEMINI_EMAIL_MODELS`) | Generates tailored research collaboration cold outreach or follow-up email JSON (`subject`, `body`, `modelUsed`) without emojis or em-dashes |
| `/api/ai/review` | `POST` | Session (`401`, RL 15/10m) | `lib/ai.ts` (`GEMINI_EMAIL_MODELS`) | SOP review & CV bullet rewrite suggestions (`summary`, `strengths`, `suggestions`, `rewrittenBullets`) |
| `/api/ai/suggest-scholars` | `POST` | Session (`401`, RL 15/10m) | `lib/ai.ts` (`GEMINI_EMAIL_MODELS`) | Picks 1–2 best grounded scholars from up to 20 candidates (`summary`, `picks[{id, fitLabel, reason, outreachAngle}]`, `modelUsed`) |
| `/api/notifications` | `GET`, `PATCH`, `DELETE` | Session (`401`) | `user_notifications` | Lists notifications + `unreadCount`, marks single/all read, deletes read items; degrades cleanly if migration missing |
| `/api/outreach/status` | `GET`, `DELETE` | Session (`401`) | `user_mailboxes`, `outreach_logs` | Connection status & send/reply logs (with fallback for pre-migration columns); `DELETE` disconnects mailbox |
| `/api/outreach/sync-replies` | `POST` | Session (`401`, RL 15/10m) | Gmail API, `outreach_logs`, `user_notifications`, `lib/ai.ts` | Polls sent threads for replies, classifies intent, saves reply metadata & emits notification |
| `/api/outreach/dnc` | `GET`, `POST`, `DELETE` | Session (`401`) | `user_do_not_contact` | Manages per-user Do-Not-Contact email list |
| `/api/outreach/classify-reply` | `POST` | Session (`401`, RL 20/10m) | `lib/ai.ts`, `outreach_logs`, `user_notifications` | Classifies reply into 5 labels; optionally records reply status & emits notification |
| `/api/outreach/send` | `POST` | Session (`401`, RL 20/10m) | Gmail API, `user_mailboxes`, `outreach_logs`, `user_do_not_contact`, `user_preferences` | Enforces `approved: true`, DNC (`403`), rolling 24h daily cap (`429`), sends via Gmail API |
| `/api/workspace` | `GET`, `PUT` | Session (`401`) | `user_workspaces`, `platform_catalog` | `PUT` enforces `1,000,000` byte cap (`413`) and `isValidWorkspace` (`400`) |
| `/api/scholar` | `POST` | Session (`401`) | `/api/scholar_pipeline` or local `python/scholar_pipeline.py` | 4-step pipeline (`mode: profile\|match`, requires `countries` for `match`, `sortMode: highest\|peer`) |
| `/api/scholar_pipeline` | `POST` | `x-internal-secret` (`401`/`503`) | `python/scholar_pipeline.py` | Vercel Python serverless handler (`maxDuration: 180`, `includeFiles: python/**`) |
| `/api/opportunities/discover` | `GET` | Public (RL 30/m/IP) | `euraxess.ec.europa.eu`, `platform_catalog` | Live university EURAXESS discovery (`?q=&country=&degree=&field=&page=`); `?sync=1` persists up to 250 items to catalog when signed in |
| `/api/openalex` | `GET` | Session (`401`) | `api.openalex.org/works` | Requires `countries` plus `q` (3..100) or repeated `fields` (max 8) (`400`); one 30-work request per field, interleaved into up to 15 unique authors tagged with the matching field in `matchedTags`; 1h cache |
| `/api/openalex/author` | `GET` | Session (`401`) | `api.openalex.org/authors`, `/works` | Query `id` (`A\d+`); returns `hIndex`, `i10Index`, `citedByCount`, `worksCount`, 5 recent works |
| `/api/admin` | `GET`, `PATCH`, `DELETE` | Admin (`403`) | `users`, `user_workspaces`, `outreach_logs`, `user_mailboxes`, `auth_sessions`, `user_preferences`, `user_do_not_contact`, CV storage | Returns users + `stats`; `DELETE` supports `scope: account\|profile\|cv`; protects self & last admin (`409`) |
| `/api/admin/catalog` | `GET`, `PUT` | Admin (`403`) | `platform_catalog` | Validates `<= 500` items/list, unique IDs, safe optional `url`/`deadline`/`source` (`400`) |
| `/api/admin/cvs` | `GET` | Admin (`403`) | `users`, `user_workspaces`, CV storage | Saved profile summaries + `cvFile` metadata (`Cache-Control: no-store`) |
| `/api/admin/cvs/[userId]/file` | `GET` | Admin (`403`) | CV storage (`lib/cv-storage.ts`) | Streams student CV for inline viewer or `?download=1` (`private, no-store`, `nosniff`) |
| `/api/admin/export` | `GET` | Admin (`403`) | `users`, `user_workspaces`, `platform_catalog`, stats | `?type=personal\|academic\|opportunities\|professors\|summary\|all&format=csv\|json`; formula-safe UTF-8 BOM CSV & JSON |

### PostgreSQL Schema (`database/schema.sql`, all 9 tables RLS-enabled)
- `users (id, name, email, password_hash, is_admin, created_at)`
- `user_workspaces (user_id PK/FK -> users.id ON DELETE CASCADE, data_json JSONB, updated_at)`
- `platform_catalog (catalog_key PK, data_json JSONB, updated_at)` (`"opportunities"`, `"professors"`)
- `auth_sessions (token_hash PK CHAR(64), user_id FK -> users.id ON DELETE CASCADE, expires_at, created_at)`
- `user_mailboxes (user_id PK/FK, provider, email, encrypted_access_token, encrypted_refresh_token, expires_at, updated_at)`
- `outreach_logs (id, user_id FK, recipient_id, recipient_email, recipient_name, subject, body, provider_message_id, provider_thread_id, status, replied_at, reply_classification, reply_summary, reply_snippet, sent_at)`
- `user_notifications (id, user_id FK, kind, title, message, link, meta_json, is_read, created_at)`
- `user_preferences (user_id PK/FK, consent_accepted_at, retention_days, daily_send_cap, updated_at)`
- `user_do_not_contact (id, user_id FK, email, reason, created_at)` (unique on `(user_id, LOWER(email))`)

### Environment Variables (`.env.example` / `.env.local`)
- `DATABASE_URL` (required): PostgreSQL / Supabase pooler connection string; port 5432 on the Supabase pooler is switched to 6543 in code (URL-encode `#` as `%23`).
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`: Supabase project config for Google OAuth.
- `SUPABASE_SECRET_KEY` (server only), `SUPABASE_CV_BUCKET` (default `cvs`): private CV storage.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY`: Gmail OAuth token refresh & AES-256-GCM encryption.
- `GOOGLE_SITE_VERIFICATION`: Optional Google Search Console meta tag token for OAuth homepage ownership verification.
- `GEMINI_API_K1`: Primary Gemini API key (`gemini-4-hydrogen` -> `gemini-4-helium` -> `gemini-3.8-flash`).
- `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`: Optional secondary AI fallbacks.
- `INTERNAL_API_SECRET`, `SCHOLAR_PIPELINE_URL`, `PYTHON_BIN`, `OPENALEX_API_KEY`: Python pipeline & OpenAlex config.

---

## 5. Bug Triage & Quick Debug Guide

| Symptom | Where to Check First |
| --- | --- |
| Public pages look blank, without header or text | An ad blocker may be hiding a class name. Public classes use `site-*`; avoid ad-like names such as `pub-*`, `ad-*` or `banner`. |
| Gemini returns empty text or `502` | Check `lib/ai.ts`: confirm `GEMINI_API_K1` is set, `maxTokens` is `>= 1024` (reasoning models spend tokens on `thought` parts), and `thought: true` parts are filtered. |
| Google OAuth says `Unsupported provider: provider is not enabled` | In Supabase Dashboard: turn **OAuth Server (BETA)** OFF, turn **Authentication -> Sign In / Providers -> Google** ON with GCP Client ID & Secret, and add `/auth/callback` to **URL Configuration**. |
| `EMAXCONNSESSION` / max clients reached | The app must use the transaction pooler (`lib/db-url.ts`). Restart the dev server or redeploy so old pools close. |
| `DATABASE_URL` fails with `Invalid URL` | Ensure special characters like `#` in the Supabase database password are URL-encoded (`%23`). |
| Outreach send returns `403` or `429` | `403` = email is in `user_do_not_contact` or Gmail disconnected; `429` = rolling 24h `daily_send_cap` (`1..20`) or rate limit reached. |
| Google Scholar pipeline fails or cannot spawn Python | Locally: check `resolvePythonBin()` in `app/api/scholar/route.ts` and test `python/scholar_pipeline.py --json`. On Vercel: verify `INTERNAL_API_SECRET` and `vercel.json` `includeFiles`. |
| Scholar `label:` search shows fallback warning | Google Scholar `view_op=search_authors` redirects unauthenticated requests to `accounts.google.com`; `scholar_pipeline.py` automatically falls back to OpenAlex `/works`. |
| Scholars search returns results but shows `0 profiles` | Check the `ranked` field filter in `provider.tsx` and that `/api/openalex` returns the selected field in `matchedTags`; broad disciplines are mapped in `lib/research-fields.ts`. |
| Email shows `null` for a matched candidate | Check Step 4 in `python/scholar_pipeline.py` (`extract_email_dual_layer`): no homepage email, non-OA paper PDF, or no `ddgs` match for name/domain. |
| Overview greeting shows the wrong name | Greeting reads `account.name` (`users.name`, edited under Profile > Account information), not `user_workspaces.data_json.profile.name`. |
| `/api/workspace` shows an old account name | `updateAccountDetails` in `lib/auth.ts` updates `users` and `user_workspaces.data_json.profile` together; saving the account again resyncs old data. |
| CV save fails or says storage is not set up | Set `SUPABASE_SECRET_KEY`, restart or redeploy, and confirm a private `cvs` bucket exists. |
| Workspace changes do not save to PostgreSQL | Check `workspaceSyncError` in `DashboardShell`; inspect `isValidWorkspace` in `lib/workspace-validation.ts` and `PUT /api/workspace`. |
| Opportunities list shows stale 20-item pre-upgrade catalog | Click **Refresh live** (`GET /api/opportunities/discover?sync=1`) or reload once so `needsMetadataUpgrade` in `lib/catalog.ts` refreshes `platform_catalog` with university funding + degree listings. |
