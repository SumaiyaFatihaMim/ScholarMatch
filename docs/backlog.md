# Backlog

Modular sprint and feature tracker for **ScholarMatch**.
Legend: `[x]` done · `[ ]` undone

---

## Module A: Core Web Platform & Auth
- [x] Next.js 16 App Router shell with `(protected)` and `(admin)` route groups
- [x] PostgreSQL session auth (`scrypt` + HTTP-only cookies) and role guards
- [x] Account details update and password rotation (invalidating prior sessions)
- [x] Workspace validation (`isValidWorkspace`) and 1 MB payload cap
- [ ] Rate limiting on auth and AI extraction endpoints
- [ ] User consent, retention policy, and self-service account deletion UI

## Module B: 4-Step Google Scholar Discovery & Email Finder (Python Engine)
### Step 1: User Profile Parsing (Input Processing)
- [ ] Accept user's Google Scholar profile URL input
- [ ] Parse user Name, Affiliation, `h-index`, and 3–5 Research Interest tags using Python (`BeautifulSoup` / `scholarly`)
- [ ] Normalize and validate extracted interest tags for downstream search

### Step 2: Candidate Discovery (Target Profile Discovery)
- [ ] Query Google Scholar hidden `label:` search URL for each interest tag without maintaining a static DB
- [ ] Collect top 20–30 candidate profiles per tag (Name, Profile URL, Interest tags, Verified domain)
- [ ] Enforce 5–10 second `time.sleep()` throttling and polite headers between requests to prevent IP blocks

### Step 3: Matching & Ranking Engine
- [ ] Apply hard filter requiring a verified email domain (`Verified email at ...`)
- [ ] Implement primary match scoring using exact + synonym interest tag overlap (e.g., 2+ matches = High Priority)
- [ ] Implement secondary sorting by `h-index` (with optional peer-level mode sorting closest to the user's `h-index`)

### Step 4: Dual-Layer Email Finder
- [ ] **Default Layer — Homepage Scraper**: Follow candidate's Scholar "Homepage" link and extract institutional/personal email via regex
- [ ] **Default Layer — Recent Paper PDF Scan**: On missing homepage email, query arXiv / Semantic Scholar API for the latest paper PDF and extract Corresponding Author email from page 1 using `pypdf`
- [ ] **Fallback Layer — Search Engine Dorking**: Query `"Researcher Name" + "@verified_domain" + "email"` via `googlesearch-python` or DuckDuckGo and parse email addresses from snippets
- [ ] Persist discovered emails and source attribution (`homepage` / `paper_pdf` / `search_dork`) into workspace/catalog

## Module C: Matching, Discovery & AI Enhancements
- [x] Rule-based hard eligibility gates and 35/30/15/20 score breakdown (`lib/matching.ts`)
- [x] OpenAlex live author search (`GET /api/openalex`)
- [x] Claude CV extraction (`POST /api/ai/extract`)
- [ ] Multi-provider AI adapter layer (Claude / Gemini / OpenAI / OpenRouter)
- [ ] Vector embeddings (`pgvector`) for semantic research-fit scoring
- [ ] Automated scholarship ingestion workers (EURAXESS, DAAD, academic job feeds)
- [ ] SOP review and CV bullet rewrite suggestions

## Module D: Outreach Campaigns & Tracker
- [x] Single-click draft generation (`buildDraft`), approval checkbox, and clipboard copy
- [x] 5-stage application tracker (`Interested`, `Preparing`, `Applied`, `Interview`, `Result`)
- [ ] Gmail / Microsoft Graph OAuth connection for sending from user's inbox
- [ ] Staggered campaign sender with daily cap, department limit, and do-not-contact list
- [ ] Automated reply classification and single follow-up scheduler

## Module E: Admin & Operations
- [x] User directory, role toggles, and workspace inspection (`/admin/users`)
- [x] CV profile directory (`/admin/cvs`)
- [x] Shared catalog editor for opportunities & professors (`/admin/professors`)
- [x] Personal & academic CSV export with formula-injection neutralization (`/admin/exports`)
- [ ] Automated test suite (unit tests for `lib/matching.ts` and API integration tests)
