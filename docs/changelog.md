# Changelog

Modular release and implementation tracking for **ScholarMatch**.
Legend: `[x]` completed · `[ ]` pending

---

## Module 1: Authentication & PostgreSQL Persistence
- [x] PostgreSQL schema (`users`, `user_workspaces`, `platform_catalog`, `auth_sessions`) in `database/schema.sql`
- [x] Consolidated SQL schema in `database/schema.sql` (includes idempotent `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` guards and RLS on all 9 tables); removed redundant migration files
- [x] `scrypt` password hashing, `timingSafeEqual` verification, and SHA-256 hashed session cookies (`lib/auth.ts`)
- [x] Sign-up, sign-in, sign-out, account update, and password change API routes (`app/api/auth/*`)
- [x] Supabase Google OAuth login without OTP or email confirmation (`app/api/auth/google/route.ts`, `app/auth/callback/route.ts`, `lib/supabase-server.ts`, `upsertOAuthUser` in `lib/auth.ts`; Google button placed below email/password form)
- [x] AES-256-GCM encrypted Gmail mailbox token storage and outreach send logs (`database/schema.sql`, `lib/crypto.ts`, `lib/gmail.ts`)
- [x] Sliding-window rate limiting on auth, AI, and outreach send endpoints (`lib/rate-limit.ts`)
- [x] User preferences (`consent_accepted_at`, `retention_days`, `daily_send_cap`) and Do-Not-Contact table with RLS (`database/schema.sql`, `app/api/auth/preferences/route.ts`)
- [x] Self-service account deletion (`DELETE /api/auth/account` with `DELETE` confirmation and password or email check) and Settings UI (`components/scholarmatch/screens/settings.tsx`)
- [x] Public Google OAuth verification pages (`/`, `/privacy` with Gmail Limited Use disclosure, `/terms`), auth-form legal links, and optional `GOOGLE_SITE_VERIFICATION` meta tag support (`app/layout.tsx`)
- [x] Added Google Search Console HTML ownership verification file (`public/google5cfa5d2b43ceaf44.html`)
- [x] Serverless PostgreSQL pool hardening (`max: 3` with `PG_POOL_MAX` override, `idleTimeoutMillis: 15000`, `connectionTimeoutMillis: 10000`, idle error listener in `lib/db.ts`), React `cache()` deduplication on `getAuthenticatedUser()` + `getOptionalAuthenticatedUser()` fallback for hybrid `/opportunities` routes (`lib/auth.ts`, `app/opportunities/*`), and `getAuthenticatedUser()` wrapped inside `try/catch` in `app/api/workspace/route.ts`
- [x] Fixed `EMAXCONNSESSION` by routing Supabase session pooler URLs to the transaction pooler (`lib/db-url.ts`), with safe rollbacks, guest fallback on public pages, and a friendly error page (`app/error.tsx`)
- [x] Show/hide password eye button on sign-in, sign-up, profile account/password, and Settings account deletion forms (shared `components/password-field.tsx`)
- [x] Overview greeting uses the account name instead of the saved workspace copy (`components/scholarmatch/screens/overview.tsx`)
- [x] Fixed account name/email changes reverting in `/api/workspace` by updating `users` and the saved workspace profile in one statement (`updateAccountDetails` in `lib/auth.ts`)

## Module 2: Student Workspace & Profile Extraction
- [x] Server-backed workspace sync with queued `PUT /api/workspace` saves and `localStorage` fallback (`components/scholarmatch/provider.tsx`)
- [x] Strict runtime workspace & profile payload validation (`lib/workspace-validation.ts`)
- [x] Profile strength meter and editable academic/research fields (`components/scholarmatch/screens/profile.tsx`)
- [x] Google Scholar profile import (`mode=profile` via `POST /api/scholar`)
- [x] Basic regex CV extraction (`extractBasicCV` in `lib/matching.ts`)
- [x] Multi-provider AI adapter (`lib/ai.ts`) with Gemini fallback chain (`GEMINI_API_K1`), filtering `thought` parts, plus optional Anthropic/OpenAI/OpenRouter fallbacks for CV extraction (`app/api/ai/extract/route.ts` supporting PDF, DOCX via `mammoth`, TXT, and MD)
- [x] AI CV extraction fills every academic field (adds university, graduation year, target countries, affiliation) with sync-safe cleaning (`lib/cv-extraction.ts`), and the profile form adds editable affiliation/h-index and auto-growing text boxes
- [x] Current / completed degree field (Bachelor's, Master's, PhD) on the profile form and in AI CV extraction
- [x] Private CV storage in Supabase Storage: save, replace, view, download, delete, and re-extract (`app/api/cv/*`, `lib/cv-storage.ts`, `components/scholarmatch/saved-cv.tsx`), removed automatically when the student deletes their account
- [x] Shared accessible `SelectField` (`components/select-field.tsx`) replaces native dropdowns across guest and student screens
- [x] In-page PDF/text viewer for the saved CV (`components/scholarmatch/cv-viewer.tsx`)
- [x] AI SOP review and CV bullet rewrite suggestions (`POST /api/ai/review` and panel in `components/scholarmatch/screens/profile.tsx`)
- [x] Strict CV/resume validation in `lib/cv-extraction.ts` and `POST /api/ai/extract` (verifies binary file signature, requires `isCv: true` + `documentType` classification and `>= 2` academic/experience signals, rejecting random/non-CV PDFs with HTTP `422` and inline error banner on `/profile`)
- [x] Replaced arbitrary baseline scoring with transparent zero-floor **75% Core Priority + 25% Profile Details** formulas in `lib/matching.ts` and `python/scholar_pipeline.py`: Profile Readiness (`Target Countries 35% + Main Field 20% + Research Interests 20%` = 75%; `Skills 7% + Projects 7% + Academics 6% + SOP 5%` = 25%, starting at `0%` when empty) and Scholar Match Score (`Country 30% + Field/Topics 45%` = 75%; `Skills/Projects/SOP 15% + Academic/Scholar Signals 10%` = 25%) with visible **How this % works** breakdowns on `/dashboard`, `/profile`, `/professors`, and `/professors/[...id]`

## Module 3: Live University Opportunities (Guest & Student)
- [x] Removed all static dummy opportunities and fictional sample researchers from `lib/data.ts`, `lib/catalog.ts`, and PostgreSQL `platform_catalog`
- [x] Live EURAXESS HTML listing parser (`lib/euraxess.ts`) and `GET /api/opportunities/discover` endpoint
- [x] Auto-population of `platform_catalog` with live EURAXESS positions and live OpenAlex authors
- [x] Made `/opportunities` and `/opportunities/[id]` publicly accessible for Guests without login via hybrid layout (`app/opportunities/layout.tsx`, `lib/public-opportunities.ts`, `PublicOpportunitiesBrowser`, `PublicOpportunityDetail`), while keeping DB catalog writes authenticated and rate-limiting `GET /api/opportunities/discover`
- [x] Redesigned reusable `OpportunityCard` (`components/scholarmatch/opportunity-card.tsx`) with color-coded organization monograms, live badges, deadline metadata, hover elevation, and compact preview mode on the landing page (`app/page.tsx`)
- [x] Renamed user-facing **Explore** navigation and labels to **Scholars** across sidebar, topbar, mobile nav, overview, tracker, outreach, professor details, and `/professors` directory
- [x] Added shared `PublicHeader`/`PublicFooter` (`components/public/site-chrome.tsx`) and dashboard footer legal links, streamlined `/privacy` (preserving Google API Limited Use disclosures) and `/terms`, keeping legal links cleanly at the bottom
- [x] Fixed mobile header wrapping via single-row header + hamburger drawer (`components/public/site-chrome.tsx`), reorganized `OpportunityCard` (full-width 2-line clamped titles, clean deadlines, softened org names, decoded HTML entities like `&#187;`), fixed `Postdoc` detection priority in `lib/euraxess.ts`, tightened mobile landing/feature card spacing, and replaced naked footer Gmail with `Developed by Sumaiya Fatiha Mim`
- [x] Upgraded live Opportunities discovery (`lib/euraxess.ts`, `lib/opportunity-filters.ts`, `app/api/opportunities/discover/route.ts`, `lib/catalog.ts`, `components/scholarmatch/opportunity-card.tsx`, `explore.tsx`, `public-opportunities.tsx`, `opportunity-detail.tsx`, `public-opportunity-detail.tsx`, `overview.tsx`, `provider.tsx`, `app/page.tsx`): internally scoped EURAXESS to universities/higher-education institutions prioritizing Funding calls (Scholarships, Fellowships, Studentships, Grants) plus funded PhD/Master's/Postdoc roles; added Country, Degree, and main Research Field filters with live search and Load More pagination; surfaced Opportunity Kind, Department, all Research Fields & subfields, EU Funding Programme, and mentioned Funding Amount on cards/details; removed Fit Score (`38/100`, breakdown, `How the score works`) across Opportunities, Details, Landing, and Overview

## Module 4: 4-Step Google Scholar Discovery, Match Scoring, AI Suggestions & Outreach
- [x] Step 1: Python Google Scholar profile parser (`Name`, `Affiliation`, `h-index`, `3-5` interest tags, verified domain, homepage, recent papers) in `python/scholar_pipeline.py`
- [x] Step 2: Google Scholar `label:` search parser with `5-10s` sleep guard and automatic OpenAlex `/works` + `/authors` + `/institutions` live fallback when Google Sign-In is required
- [x] Step 3: Verified-domain hard filter, exact + synonym interest tag overlap scoring, and `h-index` secondary sorting (`highest` or `peer` mode)
- [x] Step 4: Dual-layer email finder (Homepage regex + arXiv/Semantic Scholar PDF first-page `pypdf` scan + DuckDuckGo `ddgs` search dorking)
- [x] `POST /api/scholar` route handler bridging Next.js and `python/scholar_pipeline.py`
- [x] Vercel-ready Python Serverless Function (`api/scholar_pipeline.py`), `vercel.json` (`includeFiles: "python/**"`, `maxDuration: 180`), root `requirements.txt`, and `INTERNAL_API_SECRET`-protected forwarding in `app/api/scholar/route.ts` (keeping local `.venv` fallback)
- [x] Integrated Scholar pipeline UI on `/professors` and email/source badges on `/professors`, `/professors/[id]`, and `/outreach`
- [x] Added target-country professor filtering across `/professors`, `GET /api/openalex`, `POST /api/scholar`, and `python/scholar_pipeline.py` (`lib/countries.ts`)
- [x] Enforced required multi-select interested countries before professor discovery/search in UI and API routes
- [x] Fixed `/professors/[...id]` detail routing for OpenAlex URL IDs and upgraded research profile views with `GET /api/openalex/author` metrics and recent publications
- [x] Cached OpenAlex `/works` author search (`app/api/openalex/route.ts`) with in-memory session state only (no auto-restored `sessionStorage` or default catalog fallback on `/professors` or `/dashboard`; fresh visits start at `0` until searching or adding manually)
- [x] Fixed **Topics & fields** being ignored when a keyword was entered: `/api/openalex` now receives repeated `fields` params, matches broad disciplines through the OpenAlex field taxonomy (`lib/research-fields.ts`), and tags results so the client filter no longer hides them
- [x] AI top 1–2 scholar suggestion feature (`POST /api/ai/suggest-scholars` + **AI suggest top 2** button, picks panel with reason/outreach angle, and inline `AI pick` card highlight in `components/scholarmatch/screens/recommendations.tsx`) using the shared Gemini fallback chain
- [x] Added API-key-first OpenAlex fallback (`OPENALEX_API_KEY` first, free public endpoint fallback on non-2xx/timeout/error) across `/api/openalex`, `/api/openalex/author`, `lib/euraxess.ts`, and `python/scholar_pipeline.py` (`lib/openalex.ts`)
- [x] Custom student-added professor entries (`addCustomProfessor`) and 5-stage application Kanban tracker (`/applications`) with drag-and-drop, filters, manual entries, and direct detail links
- [x] Gmail API direct email sending (`POST /api/outreach/send`, `GET/DELETE /api/outreach/status`) that automatically updates the Application Tracker to `Applied`
- [x] Gemini outreach email drafting & single follow-up drafts (`POST /api/ai/draft`), tone picker, staggered schedule preview, same-department warning (`>2`), daily send cap enforcement (`1..20`, default `10`), and Do-Not-Contact list (`app/api/outreach/dnc/route.ts`)
- [x] AI professor reply classification (`POST /api/outreach/classify-reply`: `Interested`, `More Info`, `Not Accepting`, `Referral`, `Auto-Reply`) with 1-click Do-Not-Contact, optional reply logging, and notification creation
- [x] Gmail reply sync endpoint (`POST /api/outreach/sync-replies`) and `user_notifications` API (`app/api/notifications/route.ts`, schema in `database/schema.sql`)
- [x] Topbar Notification Center bell popover with unread count, mark-read, persistent On/Off toggle, and reply sync controls (`components/scholarmatch/dashboard-shell.tsx`)
- [x] Compact multi-select dropdown component (`components/scholarmatch/multi-select.tsx`) for Countries and Topics/Fields on `/professors` with relevance match scoring and sorting (15 results)
- [x] Direct Outreach redirect (`/outreach?professor=<slug>&autoDraft=1`) from Scholars and Professor Details, structured 2-column Outreach studio, persisted drafts, inline email editing, and tracker outreach/reply status badges
- [x] Hardened Gemini fallback chain (10s text timeout, safe JSON parsing, concise error messages), debounced workspace saves (`500ms`) with `safeReadJson`, Gmail connected toast, and actionable **Connect Gmail to send** CTA + inline send-blocker hints
- [x] Renamed Tracker stage display label **Interested** to **Saved** via `stageLabel()` (`components/scholarmatch/ui.tsx`) across Kanban headers, dropdowns, and overview pipeline bars while preserving backward compatibility for stored `"Interested"` values
- [x] Simplified mobile navigation by removing duplicate left sidebar drawer, adding **ScholarMatch** home logo & 1-tap Logout icon in topbar, avatar **My Profile / Settings** dropdown, reordering **Opportunities** under **Overview**, and 5-tab bottom nav (`Home`, `Opportunities`, `Scholars`, `Outreach`, `Tracker`) with count badges
- [ ] Scheduled background cron for automatic reply polling and follow-up reminders

## Module 6: Subscription Plans
- [x] Free, Plus, and Pro plans with shared rules and validation (`lib/plans.ts`)
- [x] Plan page with usage meters, upgrade requests, renewal, and switch to Free (`/subscription`), plus public `/pricing`
- [x] Server-side limits for AI credits, Scholar match runs, and daily emails, with failed runs refunded (`lib/subscriptions.ts`)
- [x] Subscription and usage tables (`database/schema.sql`, `database/subscriptions-migration.sql`)
- [x] Run `database/subscriptions-migration.sql` on the live database
- [x] SSLCommerz checkout for Plus and Pro, confirmed with SSLCommerz before a plan starts (`lib/sslcommerz.ts`, `lib/payments.ts`); uses the public demo store until store keys are set
- [x] Run `database/payments-migration.sql` on the live database
- [x] Warning before leaving a paid plan, with the option to keep it until its end date (`components/scholarmatch/screens/subscription.tsx`)
- [x] Notifications when a plan is cancelled or ends, a payment is cancelled or fails, and a request is withdrawn
- [x] Plans button in the mobile bottom bar

## Module 5: Polish & Documentation
- [x] Brand-matched favicon and app icons (`app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png`) using the ScholarMatch blue rounded-square `GraduationCap` logo
- [x] Public page class names changed from `pub-*` to `site-*` so ad blockers no longer hide the page (`app/globals.css`, `components/public/site-chrome.tsx`)
- [x] Documentation suite (`README.md`, `docs/about.md`, `docs/changelog.md`, `docs/backlog.md`, `docs/codebase-map.md`, `docs/diagrams.md`) aligned to the two-role Guest (no login) + Student (signed in) architecture
- [x] Added local-only `docs/reports/` directory excluded via `.gitignore` so report drafts and generated report files are never pushed to GitHub
- [x] Post-task agent automation rules (`AGENTS.md`); removed duplicate `.agents/` folder, duplicate `python/requirements.txt`, superseded docs, and optional `tests/` folder
