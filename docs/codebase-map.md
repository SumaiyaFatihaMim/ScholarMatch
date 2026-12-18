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
├── .env.example                          # Template env vars (DATABASE_URL, ANTHROPIC_API_KEY, OPENALEX_API_KEY)
├── AGENTS.md                             # Next.js agent rules + Post-Task Automation rules
├── next.config.ts                        # Legacy /dashboard/* permanent redirects + allowedDevOrigins
├── package.json                          # Next.js 16, React 19, pg, mammoth, lucide-react, TypeScript
├── tsconfig.json                         # Path alias @/* -> ./*
├── database/
│   ├── schema.sql                        # Core tables: users, user_workspaces, platform_catalog, auth_sessions
│   └── admin-panel-migration.sql         # Adds is_admin, user_workspaces, platform_catalog to older DBs
├── docs/
│   ├── ORIGINAL_PROJECT_PLAN.md          # Original 60-day / 7-day product specification
│   ├── about.md                          # Problem, solution, tech stack, and architecture
│   ├── backlog.md                        # Modular backlog with [x] / [ ] status
│   ├── changelog.md                      # Modular changelog with [x] / [ ] status
│   └── codebase-map.md                   # This file
├── scripts/
│   ├── create-demo-accounts.mjs          # Seeds student@scholarmatch.local & admin@scholarmatch.local
│   └── create-demo-user.mjs              # Seeds demo@scholarmatch.local
├── lib/
│   ├── auth-http.ts                      # Form/JSON auth request parser and cookie/redirect response helpers
│   ├── auth.ts                           # scrypt hashing, SHA-256 session tokens, user/account/password DB ops
│   ├── catalog.ts                        # getPlatformCatalog & savePlatformCatalog against platform_catalog
│   ├── data.ts                           # Domain types, initialProfile, initialStore, sample opportunities & professors
│   ├── db.ts                             # Global singleton pg.Pool (max: 10) using DATABASE_URL
│   ├── matching.ts                       # Scoring, tiering, gap simulation, strength, regex CV parser, email drafter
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
│   │   ├── professors/page.tsx           # /professors -> ProfessorsScreen
│   │   ├── professors/[id]/page.tsx      # /professors/[id] -> ProfessorDetail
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
│       ├── openalex/route.ts             # GET cached OpenAlex /works author search
│       └── workspace/route.ts            # GET/PUT authenticated user's Store + shared catalog
└── components/
    ├── admin/
    │   ├── admin-panel.tsx               # User management, role control, catalog CRUD, routes, exports
    │   └── cv-profiles.tsx               # Searchable expandable list of saved user profiles
    ├── auth/
    │   └── auth-form.tsx                 # Dual JSON/form-action sign-in & sign-up form
    └── scholarmatch/
        ├── account-profile.tsx           # Account name/email & password change forms
        ├── dashboard-shell.tsx           # Responsive sidebar, top bar, mobile nav, sign-out, sync toast
        ├── provider.tsx                  # Central client state, API sync queue, localStorage/sessionStorage
        ├── routes.ts                     # VIEW_PATHS & pathToView(pathname)
        ├── ui.tsx                        # Nav config, stages, URL sanitizer, Ring, ScoreBar, Empty
        └── screens/
            ├── overview.tsx              # Dashboard KPIs, gap actions, top 4 professors
            ├── profile.tsx               # CV upload/parse + profile form + JSON export/reset
            ├── explore.tsx               # Opportunity search, country/funded filters, inline breakdown
            ├── opportunity-detail.tsx    # Single opportunity eligibility & score view
            ├── recommendations.tsx       # OpenAlex search, ranked professors, custom professor modal/form
            ├── professor-detail.tsx      # Single professor metadata & outreach/tracker actions
            ├── outreach.tsx              # Draft builder preview, approval toggle, clipboard copy
            ├── tracker.tsx               # 5-column Kanban stage manager
            └── settings.tsx              # Account summary, counts, export/reset controls
```

---

## 2. Functional Dependencies & Core Logics

### Module Dependency Flow

```text
app/(protected|admin)/layout.tsx
  └─▶ lib/auth.ts (getAuthenticatedUser) ─▶ lib/db.ts (getPool)
  └─▶ components/scholarmatch/provider.tsx
        ├─▶ lib/data.ts (types, initialStore)
        ├─▶ lib/matching.ts (scoring, gaps, CV regex, draft builder)
        ├─▶ lib/workspace-validation.ts (isValidWorkspace)
        ├─▶ components/scholarmatch/routes.ts (pathToView, VIEW_PATHS)
        └─▶ fetch: /api/workspace, /api/openalex, /api/ai/extract
```

### Key Business Logics

1. **Opportunity Scoring & Hard Gates (`lib/matching.ts` -> `scoreOpportunity`)**
   - Normalizes GPA to a 4.0 scale: `gpa = p.gpaScale > 0 ? (p.gpa / p.gpaScale) * 4 : 0`.
   - **Eligibility Gate**:
     - `"Not met"` if `p.gpa` is provided and `< o.gpaMin`, OR `p.ielts` is provided and `< o.ieltsMin`.
     - `"Unknown"` if either `gpaMin`/`ieltsMin` is `null` or the student left `gpa`/`ielts` as `0`/empty (unless already `"Not met"`).
     - `"Pass"` only when both thresholds exist and are met.
   - **Weights (Total 100)**:
     - `academic` (`35`): average of `acadG` and `acadI` (`0.7` if threshold is `null`, `0.3` if student value is `0`, else `min(1, student / threshold)`).
     - `research` (`30`): `min(1, 0.2 + overlap(studentText, oppAreaDesc) * 2)` using token overlap for words `length >= 3`.
     - `skills` (`15`): fraction of `o.skills` matching `p.skills` by substring or `overlap >= 0.5` (`0.5` fallback if `o.skills` is empty).
     - `experience` (`20`): `min(1, 0.35 + (projects ? 0.38 : 0) + (statement ? 0.15 : 0))`.
   - **Final Score**: `eligibility === "Not met" ? 0 : Math.round(weighted)`.

2. **Professor Ranking (`lib/matching.ts` -> `scoreProfessor` & `tier`)**
   - `scoreProfessor`: `Math.round(Math.min(90, Math.max(35, 45 + overlap(studentText, topics + " " + paper) * 57)))`.
   - `tier`: `>= 72` -> `"Match"`, `>= 55` -> `"Explore"`, `< 55` -> `"Reach"`.

3. **Gap Simulation (`lib/matching.ts` -> `gapActions`)**
   - Counts opportunities with `eligibility !== "Not met" && score >= 60`.
   - Simulates 3 patches (`ielts: max(current, 7)`, `gpa: max(current, 3.5 / gpaScale * 4)`, `projects` keyword boost) and sorts by `impact` descending.

4. **Workspace Validation (`lib/workspace-validation.ts`)**
   - `isValidProfile`: checks string lengths, valid email regex `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`, `graduationYear` in `1950..2100`, `degree` in `["Master's", "PhD"]`, `gpaScale` in `[4, 5, 10, 100]`, `0 <= gpa <= gpaScale`, `0 <= ielts <= 9`.
   - `isValidWorkspace`: validates `profile`, `tracked` (`<= 500`, valid stage), `recipients` (`<= 500`), `customProfessors` (`<= 200`), and serialized byte/char length `<= 1_000_000`.
   - **Gotcha**: `initialProfile.email` defaults to `""`, which fails `isValidProfile` until the user has a valid email (supplied from `userEmail` during `ScholarMatchProvider` initialization).

5. **Auth & Session Cryptography (`lib/auth.ts`)**
   - Passwords: `scrypt` with 16-byte random salt and 64-byte key, stored as `scrypt$<salt_b64url>$<key_b64url>`, verified via `timingSafeEqual`.
   - Sessions: 32-byte random `base64url` token in `scholarmatch_session` HTTP-only cookie (`7 days` TTL); database stores `SHA-256` hex hash in `auth_sessions.token_hash`.
   - Password change (`changePassword`) uses a `FOR UPDATE` row lock, updates `password_hash`, deletes all existing sessions for that user, and issues a fresh session token.

6. **Catalog Seeding & Sync (`lib/catalog.ts`)**
   - `getPlatformCatalog` inserts default `opportunities` and `sampleProfessors` from `lib/data.ts` with `ON CONFLICT DO NOTHING` if `platform_catalog` rows are absent, then reads and decodes JSONB.
   - `savePlatformCatalog` runs inside a transaction updating `opportunities` and `professors`.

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

Legacy `/dashboard/*` paths redirect permanently via `next.config.ts` (`redirects()`).

### State & Persistence (`components/scholarmatch/provider.tsx`)
- **Hydration order**:
  1. Reads `localStorage` key `scholarmatch-demo-v2-${userId}-${encodedEmail}`.
  2. Fetches `GET /api/workspace`. If `data.workspace` exists and passes `isValidWorkspace`, it becomes `store`. If `data.workspace` is null, it seeds the server via `PUT /api/workspace` with the local fallback.
  3. Subsequent `store` mutations write to `localStorage` and enqueue serialized `PUT /api/workspace` calls via `workspaceSaveQueue.current` (only when `hydrated && workspaceSyncReady && isValidWorkspace(store)`).
- **Cross-component Catalog Refresh**: `AdminPanel.saveCatalog` dispatches `window.dispatchEvent(new Event("scholarmatch-catalog-updated"))`; `ScholarMatchProvider` listens and reloads `/api/workspace`.
- **OpenAlex Cache**: `liveProfessors` is persisted in `sessionStorage` under `"scholarmatch-live-professors-v1"`. Clearing `profSearch` back to sample mode calls `setLiveProfessors([])`.

### UI Primitives (`components/scholarmatch/ui.tsx` & `routes.ts`)
- `VIEW_PATHS` / `pathToView`: maps `View` union (`overview`, `profile`, `explore`, `recommendations`, `outreach`, `tracker`, `settings`) to Next.js URLs.
- `safeURL(url)`: only allows `http:` or `https:` URLs to prevent `javascript:` links.
- `DashboardShell`: renders admin sidebar links vs student sidebar + mobile bottom tab bar (`<= 780px` body scroll lock when mobile menu opens).

---

## 4. Backend Knowledgebase

### API Endpoints

| Endpoint | Methods | Auth Guard | Tables / External Services | Key Rules & Status Codes |
| --- | --- | --- | --- | --- |
| `/api/auth/signup` | `POST` | Public | `users`, `auth_sessions` | `name` (2..100), valid `email`, `password` (8..128); `409` on duplicate email |
| `/api/auth/signin` | `POST` | Public | `users`, `auth_sessions` | `401` on bad credentials; redirects admins to `/admin`, students to `/dashboard` |
| `/api/auth/signout` | `POST` | Cookie | `auth_sessions` | Revokes token hash & clears cookie |
| `/api/auth/account` | `POST` | Session (`401`) | `users` | Verifies `currentPassword`; updates `name` & `email`; `409` on email conflict |
| `/api/auth/password` | `POST` | Session (`401`) | `users`, `auth_sessions` | Validates `newPassword` (8..128) & `confirmPassword`; revokes all old sessions |
| `/api/workspace` | `GET`, `PUT` | Session (`401`) | `user_workspaces`, `platform_catalog` | `PUT` enforces `1,000,000` byte cap (`413`) and `isValidWorkspace` (`400`) |
| `/api/openalex` | `GET` | Session (`401`) | `api.openalex.org/works` | Query `q` (3..100 chars -> `400`); `revalidate: 3600`, 12s timeout; returns up to 18 authors |
| `/api/ai/extract` | `POST` | Session (`401`) | Anthropic `/v1/messages` | Multipart `file` <= 5 MB (`413`), `.pdf/.docx/.txt/.md` (`415`); `503` if `ANTHROPIC_API_KEY` unset |
| `/api/admin` | `GET`, `PATCH`, `DELETE` | Admin (`403`) | `users`, `user_workspaces` | Blocks self-demotion, self-deletion, or removing/demoting the last admin (`409`) |
| `/api/admin/catalog` | `GET`, `PUT` | Admin (`403`) | `platform_catalog` | Validates `<= 500` items/list with unique `id`s (`400`) |
| `/api/admin/cvs` | `GET` | Admin (`403`) | `users`, `user_workspaces` | Returns saved profile summaries (`Cache-Control: no-store`) |
| `/api/admin/export` | `GET` | Admin (`403`) | `users`, `user_workspaces` | `?type=personal\|academic`; UTF-8 BOM CSV with `csvCell` formula-injection prefixing |

### PostgreSQL Schema (`database/schema.sql`)
- `users (id, name, email, password_hash, is_admin, created_at)` + unique index `users_email_lower_unique` on `LOWER(email)`
- `user_workspaces (user_id PK/FK -> users.id ON DELETE CASCADE, data_json JSONB, updated_at)`
- `platform_catalog (catalog_key PK, data_json JSONB, updated_at)` (`"opportunities"`, `"professors"`)
- `auth_sessions (token_hash PK CHAR(64), user_id FK -> users.id ON DELETE CASCADE, expires_at, created_at)` + indexes on `user_id` and `expires_at`

### Environment Variables (`.env.example` / `.env.local`)
- `DATABASE_URL` (required): PostgreSQL connection string.
- `ANTHROPIC_API_KEY` (optional): enables `/api/ai/extract`.
- `ANTHROPIC_MODEL` (optional): defaults to `claude-sonnet-4-5` in `app/api/ai/extract/route.ts`.
- `OPENALEX_API_KEY` (optional): appended to OpenAlex `/works` query string if present.

---

## 5. Bug Triage & Quick Debug Guide

| Symptom | Where to Check First |
| --- | --- |
| Workspace changes do not save to PostgreSQL | Check `workspaceSyncError` banner in `DashboardShell`; inspect `isValidWorkspace` in `lib/workspace-validation.ts` (most common cause: invalid email or field length) and `PUT /api/workspace` in `app/api/workspace/route.ts`. |
| User redirected back to `/sign-in` after login | Check `DATABASE_URL` in `.env.local`, `auth_sessions` expiry, and `secure: process.env.NODE_ENV === "production"` cookie flag in `lib/auth-http.ts` if serving production build over plain HTTP. |
| Admin cannot demote or delete a user | Intentional guard in `app/api/admin/route.ts`: self-demotion, self-deletion, and modifying the last remaining admin return `409`. |
| AI CV extraction returns `503` or `415`/`413` | Check `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` in `.env.local`; verify file extension (`.pdf`, `.docx`, `.txt`, `.md`) and size `<= 5 MB` in `app/api/ai/extract/route.ts`. |
| OpenAlex search fails or shows stale results | Inspect `app/api/openalex/route.ts` (12s timeout, `revalidate: 3600`, `q` min 3 chars) and `sessionStorage` key `scholarmatch-live-professors-v1` in `components/scholarmatch/provider.tsx`. |
| Opportunity score is `0` despite good skills/research | Hard-gate failure in `lib/matching.ts` (`scoreOpportunity`): `gpa < o.gpaMin` or `ielts < o.ieltsMin` forces `score = 0`. |
| Admin catalog edits don't show in student view | Verify `AdminPanel` saved via `PUT /api/admin/catalog` and fired `"scholarmatch-catalog-updated"`, or reload `/api/workspace`. |
