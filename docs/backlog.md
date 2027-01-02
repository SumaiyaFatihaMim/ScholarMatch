# Backlog

Modular sprint and feature tracker for **ScholarMatch**.
Legend: `[x]` done · `[ ]` undone

---

## Module A: Core Web Platform, Guest Board & Student Auth
- [x] Next.js 16 App Router shell with public Guest pages and `(protected)` Student workspace
- [x] PostgreSQL session auth (`scrypt` + HTTP-only cookies) and Supabase Google OAuth
- [x] Account details update and password rotation (invalidating prior sessions)
- [x] Show/hide password toggle on sign-in, sign-up, profile, and Settings forms
- [x] Show and edit all CV-extracted fields on the profile page
- [x] Record current / completed degree separately from degree sought
- [x] Private CV storage in Supabase Storage (one CV per student) with in-page viewer
- [x] Replace native dropdowns with one shared `SelectField` component
- [ ] Create the private `cvs` bucket and set `SUPABASE_SECRET_KEY` locally and in Vercel
- [x] Overview greeting reads the account name
- [x] Stop Supabase connection-limit errors via transaction pooler routing (`lib/db-url.ts`) and add an error page (`app/error.tsx`)
- [x] Keep saved workspace profile name/email in sync with account updates
- [x] Workspace validation (`isValidWorkspace`) and 1 MB payload cap
- [x] Replace dummy seed data (`lib/data.ts`, `lib/catalog.ts`) with live EURAXESS & OpenAlex data
- [x] Vercel deployment support with Python Serverless Function (`api/scholar_pipeline.py`), `vercel.json`, root `requirements.txt`, and authenticated `/api/scholar` proxy forwarding
- [x] Rate limiting on auth, AI, and outreach send endpoints (`lib/rate-limit.ts`)
- [x] User consent, retention policy, and self-service account deletion UI (`/settings`, `/api/auth/preferences`, `DELETE /api/auth/account`)
- [x] Public homepage (`/`), Privacy Policy (`/privacy`), Terms of Service (`/terms`), `GOOGLE_SITE_VERIFICATION` meta tag support, and `public/google5cfa5d2b43ceaf44.html` for Google OAuth verification
- [x] Public Guest `/opportunities` & `/opportunities/[id]` board with university-only EURAXESS discovery, redesigned `OpportunityCard` & landing preview, **Explore** renamed to **Scholars**, and streamlined bottom legal links/pages (`components/public/site-chrome.tsx`)
- [x] Mobile-responsive single-row public header with drawer, reorganized uniform `OpportunityCard` layout, tighter mobile landing spacing, and footer developer credit without raw Gmail
- [x] Brand-matched favicon and app icons (`app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png`), final JSON/storage hardening, and Scholars source clarity (**Clear results**)
- [x] Report-ready UML/ERD/DFD/Use Case/Sequence/State/Architecture diagrams with short logical names (`docs/diagrams.md`) aligned to Guest & Student roles
- [x] Local-only `docs/reports/` folder added to `.gitignore` for private report writing
- [x] Public page class names changed from `pub-*` to `site-*` so ad blockers no longer hide the page (`app/globals.css`, `components/public/site-chrome.tsx`)
- [ ] Automatic deletion of data after the saved `retention_days` period
- [x] Serverless-safe PostgreSQL pool config (`lib/db.ts`), React `cache()` auth deduplication + optional fallback on `/opportunities` (`lib/auth.ts`), and `try/catch` around session checks in `/api/workspace`
- [x] Search-only default Scholars state: removed `sessionStorage` auto-restore (`scholarmatch-live-professors-v1`) and default `professorCatalog` fallback in `components/scholarmatch/provider.tsx` so unsearched `/professors` and `/dashboard` start at `0` profiles (showing only active search results or manually added scholars)

## Module B: 4-Step Google Scholar Discovery & Email Finder (Python Engine)
### Step 1: User Profile Parsing (Input Processing)
- [x] Accept student's Google Scholar profile URL input (`/profile`, `/professors`, `POST /api/scholar`)
- [x] Parse Name, Affiliation, `h-index`, and 3–5 Research Interest tags using Python (`BeautifulSoup` + `lxml`)
- [x] Normalize and validate extracted interest tags for downstream search

### Step 2: Candidate Discovery (Target Profile Discovery)
- [x] Query Google Scholar hidden `label:` search URL for each interest tag without maintaining a static DB
- [x] Collect up to 20–30 candidate profiles per tag (Name, Profile URL, Interest tags, Verified domain) with OpenAlex live fallback when Google Sign-In gates `search_authors`
- [x] Enforce 5–10 second `time.sleep()` throttling and polite headers between Scholar requests

### Step 3: Matching & Ranking Engine
- [x] Apply hard filter requiring a verified email/institutional domain
- [x] Support target destination country filtering across Scholar & OpenAlex discovery (`lib/countries.ts`)
- [x] Require at least one selected interested country before running Scholar or OpenAlex professor searches, plus optional **Field of interests** multi-select filter
- [x] Implement primary match scoring using exact + synonym interest tag overlap (`>= 2` matches = High Priority)
- [x] Implement secondary sorting by `h-index` (`highest` mode and `peer` mode sorting closest to student's `h-index`)

### Step 4: Dual-Layer Email Finder
- [x] **Default Layer — Homepage Scraper**: Follow candidate's homepage link and extract email via regex
- [x] **Default Layer — Recent Paper PDF Scan**: Query arXiv / Semantic Scholar API (plus direct OpenAlex PDF links) and extract Corresponding Author email from page 1 using `pypdf`
- [x] **Fallback Layer — Search Engine Dorking**: Query `"Researcher Name" + "@verified_domain" + "email"` via DuckDuckGo (`ddgs`) and extract verified-domain/name-matched email addresses
- [x] Display discovered emails and source attribution (`homepage` / `paper_pdf` / `search_dork`) in UI and outreach cards

## Module C: Discovery, Scholar Matching & AI Enhancements
- [x] OpenAlex live author search (`GET /api/openalex`, `/api/openalex/author`, `lib/openalex.ts`, Python `_openalex_get`) using `OPENALEX_API_KEY` first with automatic free public endpoint fallback
- [x] Send selected topics & fields together with the keyword in OpenAlex author search (`lib/research-fields.ts`)
- [x] Relevance-weighted Scholar match scoring (`scoreProfessor` in `lib/matching.ts`)
- [x] Strict CV/resume document verification rejecting random/non-CV PDFs (`lib/cv-extraction.ts`, `POST /api/ai/extract`) and transparent zero-floor **75% Core Priority (Country + Field) + 25% Profile Details** scoring with visible breakdowns across Overview, My Profile, Scholars, and Professor Detail (`lib/matching.ts`, `python/scholar_pipeline.py`, `overview.tsx`, `profile.tsx`, `recommendations.tsx`, `professor-detail.tsx`)
- [x] Live EURAXESS university opportunities feed (`GET /api/opportunities/discover`)
- [x] Upgraded university-only EURAXESS Opportunities discovery with Funding-first priority (Scholarships, Fellowships, Studentships, Grants + funded Master's/PhD/Postdoc), Country + Degree + Research Field filters, Load More pagination, EU Funding Programme & funding amount extraction, and Fit Score removal (`lib/euraxess.ts`, `lib/opportunity-filters.ts`, `components/scholarmatch/opportunity-card.tsx`, `explore.tsx`, `public-opportunities.tsx`, `overview.tsx`)
- [x] Multi-provider AI adapter layer (Gemini fallback chain / Anthropic / OpenAI / OpenRouter in `lib/ai.ts`) and CV extraction (`POST /api/ai/extract`)
- [ ] Vector embeddings (`pgvector`) for semantic scholar-fit scoring
- [ ] Additional scholarship ingestion sources (DAAD, FindAPhD, EURAXESS detail pages)
- [x] SOP review and CV bullet rewrite suggestions (`POST /api/ai/review`, `/profile`)
- [x] AI top 1–2 scholar suggestions from filtered results (`POST /api/ai/suggest-scholars`, `/professors`) with grounded reasons, outreach angles, and inline pick highlighting

## Module D: Outreach Campaigns & Tracker
- [x] Single-click draft generation (`buildDraft`), approval checkbox, and clipboard copy (with discovered email copy)
- [x] 5-stage application tracker (`Saved` [internal `Interested`], `Preparing`, `Applied`, `Interview`, `Result`) with drag-and-drop, filters, manual items, and auto-sync from sent outreach
- [x] Supabase Google OAuth & Gmail API (`gmail.send`) connection for sending approved drafts from the student's inbox
- [x] Gemini API integration for drafting/polishing outreach emails and single follow-up drafts (`POST /api/ai/draft`)
- [x] Staggered campaign schedule preview, daily send cap (`1..20`, default `10`), same-department warning (`>2`), and Do-Not-Contact list (`/api/outreach/dnc`, `/api/outreach/send`, `/settings`)
- [x] AI reply classification (`Interested`, `More Info`, `Not Accepting`, `Referral`, `Auto-Reply`), reply logging, Gmail thread reply sync (`POST /api/outreach/sync-replies`), and notification bell system (`/api/notifications`)
- [x] Minimal UI redesign, compact multi-select Country/Topic dropdowns, and real synced dashboard metrics
- [x] Master-detail Outreach studio with auto-draft redirect (`/outreach?professor=<slug>&autoDraft=1`), persisted drafts, inline email editing, and live sent/reply badges on Tracker cards
- [x] Hardened Gemini fallback chain (10s timeout), debounced workspace sync with safe JSON parsing, and explicit **Connect Gmail to send** UX with inline blocker hints
- [x] Mobile topbar Notification Bell beside Profile avatar, persistent default-ON **On/Off** toggle inside notification popover, and reorganized 2-column Outreach studio (`Sent & reply log` directly below `Queue`)
- [x] Global UI alignment pass: ghost icon **Scholars** topbar button matching bell, Scholar card **`Official profile ↗`** redirect link beside name, tightened vertical spacing, and equal-height action/save buttons across PC and mobile
- [x] Simplified mobile navigation: removed duplicate left sidebar, added topbar **ScholarMatch** home logo & 1-tap Logout icon, avatar **My Profile / Settings** menu, **Opportunities** under **Overview**, and 5-tab bottom nav (`Home`, `Opportunities`, `Scholars`, `Outreach`, `Tracker`) with top-right count badges
- [ ] Scheduled background cron for automatic reply polling and follow-up reminders

## Module E: Subscription Plans
- [x] Free, Plus, and Pro plans with limits enforced on the server
- [x] Upgrade requests, renewal, and automatic fallback to Free at the end date
- [x] Run the subscriptions migration on the live database
- [x] SSLCommerz checkout in test mode
- [x] Run the payments migration on the live database
- [ ] Add live SSLCommerz store keys and take real payments
- [ ] Online payment gateway (requests are approved by hand for now)
