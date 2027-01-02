# Backlog

Modular sprint and feature tracker for **ScholarMatch**.
Legend: `[x]` done · `[ ]` undone

---

## Module A: Core Web Platform & Auth
- [x] Next.js 16 App Router shell with `(protected)` and `(admin)` route groups
- [x] PostgreSQL session auth (`scrypt` + HTTP-only cookies) and role guards
- [x] Account details update and password rotation (invalidating prior sessions)
- [x] Show/hide password toggle on sign-in, sign-up, profile, and Settings forms
- [x] Show and edit all CV-extracted fields on the profile page
- [x] Record current / completed degree separately from degree sought
- [x] Private CV storage code (one CV per student)
- [x] View the saved CV inside the profile page
- [x] Replace native dropdowns with one shared select component
- [ ] Create the private `cvs` bucket and set `SUPABASE_SECRET_KEY` locally and in Vercel
- [x] Overview greeting reads the account name
- [x] Stop Supabase connection-limit errors and add an error page
- [x] Keep saved workspace profile name/email in sync with account updates
- [x] Workspace validation (`isValidWorkspace`) and 1 MB payload cap
- [x] Replace dummy seed data (`lib/data.ts`, `lib/catalog.ts`) with live EURAXESS & OpenAlex data
- [x] Vercel deployment support with Python Serverless Function (`api/scholar_pipeline.py`), `vercel.json`, root `requirements.txt`, and authenticated `/api/scholar` proxy forwarding
- [x] Rate limiting on auth, AI, and outreach send endpoints (`lib/rate-limit.ts`)
- [x] User consent, retention policy, and self-service account deletion UI (`/settings`, `/api/auth/preferences`, `DELETE /api/auth/account`)
- [x] Public homepage (`/`), Privacy Policy (`/privacy`), Terms of Service (`/terms`), `GOOGLE_SITE_VERIFICATION` meta tag support, and `public/google5cfa5d2b43ceaf44.html` for Google OAuth verification
- [x] Public `/opportunities` & `/opportunities/[id]` board (with authenticated match-score upgrade), redesigned `OpportunityCard` & landing preview, **Explore** renamed to **Scholars**, and streamlined bottom legal links/pages (`components/public/site-chrome.tsx`)
- [x] Mobile-responsive single-row public header with drawer, reorganized uniform `OpportunityCard` layout (full-width clamped title, clean deadlines, single Funded badge, Postdoc fix), tighter mobile landing spacing, and footer developer credit without raw Gmail
- [x] Brand-matched favicon and app icons (`app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png`), final JSON/storage hardening, Scholars source clarity (**Clear results**), and clean `"sample"` wording removal in `lib/matching.ts`
- [x] Report-ready UML/ERD/DFD/Use Case/Sequence/State/Architecture diagrams with short logical names (`docs/diagrams.md`)
- [x] Full 10-chapter practicum report (`docs/ScholarMatch-Practicum-Report.pdf`, `.docx`) (PDF local only, not in Git)
- [x] Practicum final defense presentation (`docs/ScholarMatch-Practicum-Defense-Presentation.pptx`) (local only, not in Git)
- [x] Fill presentation fields (student ID, supervisor, organization, role, defense date)
- [x] Code explanation PDF for defense preparation (`docs/ScholarMatch-Code-Explanation.pdf`) (local only, not in Git)
- [x] Project features PDF in simple Banglish (`docs/ScholarMatch-Project-Features.pdf`) (local only, not in Git)
- [x] Public page class names changed from `pub-*` to `site-*` so ad blockers no longer hide the page (`app/globals.css`, `components/public/site-chrome.tsx`)
- [ ] Fill highlighted practicum report fields (student ID, supervisor, organization, costs, certificate, similarity report)
- [ ] Automatic deletion of data after the saved `retention_days` period
- [x] Serverless-safe PostgreSQL pool config (`lib/db.ts`), React `cache()` auth deduplication + optional fallback on `/opportunities` (`lib/auth.ts`), and `try/catch` around session checks in `/api/workspace`
- [x] Search-only default Scholars state: removed `sessionStorage` auto-restore (`scholarmatch-live-professors-v1`) and default `professorCatalog` fallback in `components/scholarmatch/provider.tsx` so unsearched `/professors` and `/dashboard` start at `0` profiles (showing only active search results or manually added scholars)

## Module B: 4-Step Google Scholar Discovery & Email Finder (Python Engine)
### Step 1: User Profile Parsing (Input Processing)
- [x] Accept user's Google Scholar profile URL input (`/profile`, `/professors`, `POST /api/scholar`)
- [x] Parse user Name, Affiliation, `h-index`, and 3–5 Research Interest tags using Python (`BeautifulSoup` + `lxml`)
- [x] Normalize and validate extracted interest tags for downstream search

### Step 2: Candidate Discovery (Target Profile Discovery)
- [x] Query Google Scholar hidden `label:` search URL for each interest tag without maintaining a static DB
- [x] Collect up to 20–30 candidate profiles per tag (Name, Profile URL, Interest tags, Verified domain) with OpenAlex live fallback when Google Sign-In gates `search_authors`
- [x] Enforce 5–10 second `time.sleep()` throttling and polite headers between Scholar requests

### Step 3: Matching & Ranking Engine
- [x] Apply hard filter requiring a verified email/institutional domain
- [x] Support optional target destination country filtering across Scholar & OpenAlex discovery (`lib/countries.ts`)
- [x] Require at least one selected interested country before running Scholar or OpenAlex professor searches, plus optional **Field of interests** multi-select filter under clean **Filter options** (removed `2A.`/`2B.` prefixes)
- [x] Implement primary match scoring using exact + synonym interest tag overlap (`>= 2` matches = High Priority)
- [x] Implement secondary sorting by `h-index` (`highest` mode and `peer` mode sorting closest to user's `h-index`)

### Step 4: Dual-Layer Email Finder
- [x] **Default Layer — Homepage Scraper**: Follow candidate's homepage link and extract email via regex
- [x] **Default Layer — Recent Paper PDF Scan**: Query arXiv / Semantic Scholar API (plus direct OpenAlex PDF links) and extract Corresponding Author email from page 1 using `pypdf`
- [x] **Fallback Layer — Search Engine Dorking**: Query `"Researcher Name" + "@verified_domain" + "email"` via DuckDuckGo (`ddgs`) and extract verified-domain/name-matched email addresses
- [x] Display discovered emails and source attribution (`homepage` / `paper_pdf` / `search_dork`) in UI and outreach cards

## Module C: Matching, Discovery & AI Enhancements
- [x] Rule-based hard eligibility gates and 35/30/15/20 score breakdown (`lib/matching.ts`)
- [x] OpenAlex live author search (`GET /api/openalex`, `/api/openalex/author`, `lib/openalex.ts`, Python `_openalex_get`) using `OPENALEX_API_KEY` first with automatic free public endpoint fallback
- [x] Send selected topics & fields together with the keyword in OpenAlex author search (`lib/research-fields.ts`)
- [x] Live EURAXESS opportunities feed (`GET /api/opportunities/discover`)
- [x] Upgraded university-only EURAXESS Opportunities discovery with Funding-first priority (Scholarships, Fellowships, Studentships, Grants + funded Master's/PhD/Postdoc), Country + Degree + Research Field filters, Load More pagination, EU Funding Programme & funding amount extraction, and Fit Score removal (`lib/euraxess.ts`, `lib/opportunity-filters.ts`, `components/scholarmatch/opportunity-card.tsx`, `explore.tsx`, `public-opportunities.tsx`, `overview.tsx`)
- [x] Claude CV extraction (`POST /api/ai/extract`)
- [x] Multi-provider AI adapter layer (Gemini `gemini-4-hydrogen` -> `gemini-4-helium` -> `gemini-3.8-flash` / Anthropic / OpenAI / OpenRouter in `lib/ai.ts`)
- [ ] Vector embeddings (`pgvector`) for semantic research-fit scoring
- [ ] Additional scholarship ingestion sources (DAAD, FindAPhD, EURAXESS detail pages)
- [x] SOP review and CV bullet rewrite suggestions (`POST /api/ai/review`, `/profile`)
- [x] AI top 1–2 scholar suggestions from filtered results (`POST /api/ai/suggest-scholars`, `/professors`) with grounded reasons, outreach angles, and inline pick highlighting

## Module D: Outreach Campaigns & Tracker
- [x] Single-click draft generation (`buildDraft`), approval checkbox, and clipboard copy (with discovered email copy)
- [x] 5-stage application tracker (`Saved` [internal `Interested`], `Preparing`, `Applied`, `Interview`, `Result`) with drag-and-drop, filters, manual items, and auto-sync from sent outreach
- [x] Supabase Google OAuth & Gmail API (`gmail.send`) connection for sending approved drafts from the student's inbox
- [x] Gemini API integration for drafting/polishing outreach emails and single follow-up drafts (`POST /api/ai/draft` via `gemini-4-hydrogen` -> `gemini-4-helium` -> `gemini-3.8-flash`)
- [x] Staggered campaign schedule preview, daily send cap (`1..20`, default `10`), same-department warning (`>2`), and Do-Not-Contact list (`/api/outreach/dnc`, `/api/outreach/send`, `/settings`)
- [x] AI reply classification (`Interested`, `More Info`, `Not Accepting`, `Referral`, `Auto-Reply`), reply logging, Gmail thread reply sync (`POST /api/outreach/sync-replies`), and notification bell system (`/api/notifications`)
- [x] Minimal UI redesign, topbar Explore button with corrected icons (`User` for Profile, `GraduationCap` for Explore), AI footprint removal, compact multi-select Country/Topic dropdowns, and real synced dashboard metrics
- [x] Master-detail Outreach studio with auto-draft redirect (`/outreach?professor=<slug>&autoDraft=1`), persisted drafts, inline email editing, and live sent/reply badges on Tracker cards
- [x] Hardened Gemini fallback chain (`gemini-3.6-flash` -> `gemini-3.5-flash-lite` -> `gemini-3.8-flash` -> `gemini-4-hydrogen` -> `gemini-helium`, 10s timeout), debounced workspace sync with safe JSON parsing, and explicit **Connect Gmail to send** UX with inline blocker hints
- [x] Mobile topbar Notification Bell beside Profile avatar, persistent default-ON **On/Off** toggle inside notification popover, and reorganized 2-column Outreach studio (`Sent & reply log` directly below `Queue`)
- [x] Global UI alignment pass: ghost icon **Scholars** topbar button matching bell, Scholar card **`Official profile ↗`** redirect link beside name, tightened vertical spacing, and equal-height action/save buttons across PC and mobile
- [x] Simplified mobile navigation: removed duplicate left sidebar, added topbar **ScholarMatch** home logo & 1-tap Logout icon, avatar **My Profile / Settings** menu, **Opportunities** under **Home**, and 5-tab bottom nav (`Home`, `Opportunities`, `Scholars`, `Outreach`, `Tracker`) with top-right count badges
- [ ] Scheduled background cron for automatic reply polling and follow-up reminders

## Module E: Admin & Operations
- [x] Slider-based Student vs Admin login toggle with disabled admin registration, blocked OAuth admin bypass, and default admin bootstrap (`admin@gmail.com`)
- [x] Platform totals & statistics dashboard with signup trend, activation funnel, pipeline stages, and opportunity breakdowns (`/admin`)
- [x] Dedicated opportunities add/edit/remove manager with live EURAXESS sync (`/admin/opportunities`)
- [x] Admin preview & download of actual uploaded student CV files from private Supabase Storage (`/admin/cvs`, `/api/admin/cvs/[userId]/file`)
- [x] User directory, role toggles, CV preview/delete, clear profile data, delete account, filtering, sorting, and workspace inspection (`/admin/users`)
- [x] CV profile directory (`/admin/cvs`)
- [x] Shared catalog editor for opportunities & professors (`/admin/opportunities`, `/admin/professors`)
- [x] CSV and JSON data exports (personal, academic, opportunities, professors, platform summary, full JSON backup) with formula-injection neutralization (`/admin/exports`)
- [ ] Change default `admin@gmail.com` password via Profile or `DEFAULT_ADMIN_PASSWORD` before production deployment
- [x] Automated unit test suite for `lib/matching.ts`, `lib/countries.ts`, `lib/rate-limit.ts`, and `python/scholar_pipeline.py` (`tests/`, `npm test`, Python `unittest`)
- [x] Repository cleanup: removed `.agents/`, superseded SQL migrations, duplicate `python/requirements.txt`, `scripts/create-demo-user.mjs`, `docs/ORIGINAL_PROJECT_PLAN.md`, and optional `tests/` folder; consolidated idempotent upgrades into `database/schema.sql` and simplified `package.json` / `tsconfig.json`
