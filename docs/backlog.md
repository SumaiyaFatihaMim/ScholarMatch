# Backlog

Modular sprint and feature tracker for **ScholarMatch**.
Legend: `[x]` done · `[ ]` undone

---

## Module A: Core Web Platform & Auth
- [x] Next.js 16 App Router shell with `(protected)` and `(admin)` route groups
- [x] PostgreSQL session auth (`scrypt` + HTTP-only cookies) and role guards
- [x] Account details update and password rotation (invalidating prior sessions)
- [x] Workspace validation (`isValidWorkspace`) and 1 MB payload cap
- [x] Replace dummy seed data (`lib/data.ts`, `lib/catalog.ts`) with live EURAXESS & OpenAlex data
- [x] Vercel deployment support with Python Serverless Function (`api/scholar_pipeline.py`), `vercel.json`, root `requirements.txt`, and authenticated `/api/scholar` proxy forwarding
- [ ] Rate limiting on auth and AI extraction endpoints
- [ ] User consent, retention policy, and self-service account deletion UI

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
- [x] Require at least one selected interested country before running Scholar or OpenAlex professor searches
- [x] Implement primary match scoring using exact + synonym interest tag overlap (`>= 2` matches = High Priority)
- [x] Implement secondary sorting by `h-index` (`highest` mode and `peer` mode sorting closest to user's `h-index`)

### Step 4: Dual-Layer Email Finder
- [x] **Default Layer — Homepage Scraper**: Follow candidate's homepage link and extract email via regex
- [x] **Default Layer — Recent Paper PDF Scan**: Query arXiv / Semantic Scholar API (plus direct OpenAlex PDF links) and extract Corresponding Author email from page 1 using `pypdf`
- [x] **Fallback Layer — Search Engine Dorking**: Query `"Researcher Name" + "@verified_domain" + "email"` via DuckDuckGo (`ddgs`) and extract verified-domain/name-matched email addresses
- [x] Display discovered emails and source attribution (`homepage` / `paper_pdf` / `search_dork`) in UI and outreach cards

## Module C: Matching, Discovery & AI Enhancements
- [x] Rule-based hard eligibility gates and 35/30/15/20 score breakdown (`lib/matching.ts`)
- [x] OpenAlex live author search (`GET /api/openalex`)
- [x] Live EURAXESS opportunities feed (`GET /api/opportunities/discover`)
- [x] Claude CV extraction (`POST /api/ai/extract`)
- [ ] Multi-provider AI adapter layer (Claude / Gemini / OpenAI / OpenRouter)
- [ ] Vector embeddings (`pgvector`) for semantic research-fit scoring
- [ ] Additional scholarship ingestion sources (DAAD, FindAPhD, EURAXESS detail pages)
- [ ] SOP review and CV bullet rewrite suggestions

## Module D: Outreach Campaigns & Tracker
- [x] Single-click draft generation (`buildDraft`), approval checkbox, and clipboard copy (with discovered email copy)
- [x] 5-stage application tracker (`Interested`, `Preparing`, `Applied`, `Interview`, `Result`) with drag-and-drop, filters, manual items, and auto-sync from sent outreach
- [x] Supabase Google OAuth & Gmail API (`gmail.send`) connection for sending approved drafts from the student's inbox
- [ ] Gemini API integration for drafting/polishing outreach emails
- [ ] Staggered campaign sender with daily cap, department limit, and do-not-contact list
- [ ] Automated reply classification and single follow-up scheduler

## Module E: Admin & Operations
- [x] User directory, role toggles, and workspace inspection (`/admin/users`)
- [x] CV profile directory (`/admin/cvs`)
- [x] Shared catalog editor for opportunities & professors (`/admin/professors`)
- [x] Personal & academic CSV export with formula-injection neutralization (`/admin/exports`)
- [ ] Automated test suite (unit tests for `lib/matching.ts`, Python pipeline, and API routes)
