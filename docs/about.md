# About ScholarMatch

## 1. Problem Statement

Graduate applicants and early-career researchers face two connected bottlenecks when searching for funded Master's/PhD positions and research supervisors:

1. **Fragmented University Funding & Opportunity Discovery**
   - Scholarships, fellowships, studentships, and funded Master's/PhD/Postdoc openings are scattered across university pages and portals.
   - Generic outreach emails to professors have low reply rates because they are not grounded in the researcher's recent work.

2. **Manual Researcher Discovery & Missing Contact Emails**
   - Even when a student knows their own research interests (for example, via their Google Scholar profile), finding active researchers with overlapping topics and comparable or target `h-index` levels requires manual searching.
   - Google Scholar hides direct email addresses behind verified institutional domain labels (`Verified email at ...`) to prevent bulk scraping, forcing applicants to hunt across personal homepages, recent PDFs, and search engines one professor at a time.

---

## 2. User Roles & Access Model

ScholarMatch has two user roles:

- **Guest (No Login)**
  - Openly browses, searches, and filters live university **Opportunities** (`/`, `/opportunities`, `/opportunities/[id]`) — EURAXESS scholarships, fellowships, studentships, grants, and funded Master's/PhD/Postdoc positions by Country, Degree, and Research Field — and views legal/privacy pages (`/privacy`, `/terms`).
- **Student (Signed In)**
  - Accesses everything available to guests plus the full authenticated workspace:
    - **My Profile & CV**: Private CV storage & viewer, regex and multi-provider AI CV extraction, Google Scholar profile import, and AI SOP/CV bullet review.
    - **Scholars Matching & AI Suggestions**: Live OpenAlex search and 4-step Google Scholar discovery with relevance **match scoring**, `h-index` sorting, dual-layer email discovery, and **AI top scholar suggestions** with outreach angles.
    - **Outreach & Reply Tracking**: Gemini-drafted cold outreach and follow-up emails, Gmail API sending with daily cap/DNC/same-department guardrails, thread reply sync, AI reply classification, and topbar notifications.
    - **Application Tracker & Settings**: 5-stage drag-and-drop Kanban tracker (`Saved` -> `Result`), consent/retention/daily send cap settings, Do-Not-Contact list, and self-service account deletion.

---

## 3. Solution

ScholarMatch solves both problems with real-time external research feeds and an automated 4-step Scholar matching and email extraction pipeline—without relying on static dummy datasets:

### A. Interactive Web Workspace (Next.js App Router + PostgreSQL)
- **Account & Workspace Sync**: PostgreSQL-backed student authentication (`scrypt` password hashing + HTTP-only sessions + Supabase Google OAuth) with per-user workspace synchronization and local browser backup.
- **Profile & CV Parsing**: Google Scholar profile import (`h-index`, affiliation, 3–5 interest tags), private CV storage & in-page viewer, regex-based quick CV extraction (`extractBasicCV`), strict CV/resume document verification + multi-provider AI CV extraction (`POST /api/ai/extract` rejecting non-CV/random PDFs with HTTP `422`), transparent **75% Core Priority (Target Countries 35% + Main Field 20% + Research Interests 20%) + 25% Profile Details** readiness breakdown, plus AI SOP review and CV bullet rewrites (`POST /api/ai/review`).
- **Live University Opportunities (EURAXESS)**: `GET /api/opportunities/discover`, `lib/public-opportunities.ts`, `lib/opportunity-filters.ts`, and `lib/euraxess.ts` parse live university scholarships, fellowships, studentships, grants, and funded Master's/PhD/Postdoc openings from EURAXESS (`euraxess.ec.europa.eu`) for public and student browsing on `/` and `/opportunities` — internally scoped to universities/higher-education institutions with live Search, Country, Degree, and Research Field filters, Load More pagination, full field/subfield tags, EU funding programme badges, and extracted funding amounts when mentioned.
- **Scholars Directory, Match Scoring, AI Suggestions, Outreach & Tracker**: Live author search via OpenAlex (`/api/openalex`) and 4-step Scholar pipeline (`/api/scholar`) filtered by required interested countries and optional research fields, deterministic zero-floor **75% Core Priority (Country 30% + Field/Topics 45%) + 25% Profile Details & Signals (Skills/Projects/SOP 15% + Academic/Scholar Signals 10%)** match scoring with visible breakdowns on Overview, Profile, Scholars cards, and Professor Detail, AI top 1–2 scholar suggestions (`POST /api/ai/suggest-scholars`), Gemini-drafted outreach and follow-up emails (`POST /api/ai/draft`), Gmail API sending with daily cap/DNC/same-department guardrails, thread reply sync & AI reply classification, a 5-stage drag-and-drop application tracker (`Saved` -> `Result`), and Settings (Gmail connection, consent, retention, daily cap, DNC, account deletion).

- **Subscription Plans**: Free, Plus, and Pro set monthly AI credits, monthly Scholar match runs, and daily emails. Students pay through SSLCommerz (test mode until live store keys are set), or send a request that is confirmed by hand.

### B. Automated 4-Step Google Scholar Discovery & Dual-Layer Email Pipeline (`python/scholar_pipeline.py`)
1. **Step 1 — User Profile Parsing (Input Processing)**
   - **Input**: Student provides their Google Scholar profile URL (or ID).
   - **Extraction**: Python (`requests` + `BeautifulSoup` + `lxml`) extracts Name, Affiliation, `h-index`, 3–5 Research Interest tags, verified domain, homepage, and recent papers.

2. **Step 2 — Candidate Discovery (Target Profile Discovery)**
   - **Mechanism**: Queries Google Scholar's hidden `label:` search URL (`scholar.google.com/citations?view_op=search_authors&mauthors=label:...`) with a 5–10s `time.sleep()` delay between requests to reduce IP block risk.
   - **Live Fallback**: If Google Scholar redirects `search_authors` to Google Sign-In or presents a CAPTCHA, the pipeline switches to live OpenAlex `/works` + batch `/authors` + `/institutions` discovery for each tag.

3. **Step 3 — Matching & Ranking Engine**
   - **Hard Filter**: Retains only profiles with a verified institutional domain (and matching selected countries).
   - **Primary Match (Interest Overlap)**: Scores exact and academic-synonym tag overlaps (`>= 2` matches = `High` priority).
   - **Secondary Sorting (`h-index`)**: Sorts ties by highest `h-index` or closest proximity to the student's `h-index` (`peer` mode).

4. **Step 4 — Dual-Layer Email Finder**
   For the shortlisted top 10–15 candidates:
   - **Default Layer (Homepage Scraping & Paper PDF)**:
     1. Scrapes the candidate's Homepage with email regex.
     2. If none is found, fetches the candidate's latest paper PDF (OpenAlex OA / arXiv API / Semantic Scholar API) and scans page 1 using `pypdf` for the Corresponding Author email.
   - **Fallback Layer (Search Engine Dorking)**:
     - Queries DuckDuckGo (`ddgs`) with `"Researcher Name" + "@verified_domain" + "email"` and extracts name/domain-matched addresses from snippets and institutional pages.

---

## 4. Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, `lucide-react`, CSS (`globals.css`) |
| **Backend / API** | Next.js Route Handlers (`runtime = "nodejs"`), Server Components, Vercel Python Serverless Function (`api/scholar_pipeline.py`) with local `node:child_process` fallback |
| **Python Engine** | Python 3.9+ (Vercel Python runtime / local `.venv`), `beautifulsoup4`, `lxml`, `requests`, `pypdf`, `ddgs` |
| **Database & Storage** | PostgreSQL / Supabase (`pg` pool) with 11 RLS-enabled tables (`JSONB` workspaces & live catalog, encrypted Gmail tokens, reply logs, notifications, preferences, DNC) + private Supabase Storage (`cvs` bucket) |
| **Auth & Security** | Node `crypto` (`scrypt`, `timingSafeEqual`, SHA-256 session tokens, AES-256-GCM token encryption), HTTP-only cookies, Supabase Google OAuth, sliding-window rate limiting |
| **AI & Document Parsing** | `mammoth` (DOCX), multi-provider AI adapter (`lib/ai.ts`: Gemini fallback chain, optional Anthropic/OpenAI/OpenRouter), `pypdf` (paper PDF scan) |
| **External Data Sources** | Google Scholar profiles & `label:` search, OpenAlex (`/works`, `/authors`, `/institutions`), EURAXESS live university listings, arXiv API, Semantic Scholar API, DuckDuckGo (`ddgs`) |

---

## 5. System Architecture

### Web Application & Pipeline Integration

```text
Browser (Next.js App Router: Public Guest Pages & Protected Student Workspace)
   |
   +--> Public Guest Pages (/, /opportunities, /opportunities/[id], /privacy, /terms)
   |       +--> /api/opportunities/discover  --> lib/euraxess.ts --> EURAXESS live university search
   |
   +--> ScholarMatchProvider (Signed-in Student Workspace + localStorage backup)
           |
           +--> /api/auth/*                  --> lib/auth.ts (scrypt + auth_sessions + Google OAuth) --> PostgreSQL / Supabase
           +--> /api/cv/*                    --> lib/cv-storage.ts --> Private Supabase Storage
           +--> /api/workspace               --> lib/catalog.ts + lib/euraxess.ts --> PostgreSQL + EURAXESS / OpenAlex
           +--> /api/opportunities/discover  --> lib/euraxess.ts --> EURAXESS live university search
           +--> /api/scholar                 --> /api/scholar_pipeline (Vercel) or local python/scholar_pipeline.py --> Scholar / OpenAlex / arXiv / S2 / ddgs
           +--> /api/openalex                --> OpenAlex /works + /authors (1h server cache)
           +--> /api/ai/*                    --> lib/ai.ts (CV extract, SOP/CV review, top scholar suggestions, email drafting)
           +--> /api/subscription            --> lib/subscriptions.ts + lib/plans.ts (plan, usage, requests)
           +--> /api/subscription/checkout   --> lib/payments.ts + lib/sslcommerz.ts (SSLCommerz checkout)
           +--> /api/outreach/*              --> lib/gmail.ts + DNC + daily cap + reply sync & classifier
           +--> /api/notifications           --> In-app mail reply alerts
```

### 4-Step Scholar Discovery & Email Finder Pipeline

```text
[Student's Google Scholar URL]
        |
        v
(1) User Profile Extraction (BeautifulSoup + lxml)
    -> Name, Affiliation, h-index, 3-5 Research Interest Tags
        |
        v
(2) Candidate Discovery (Google Scholar `label:` Search + 5-10s sleep, OpenAlex fallback)
    -> Candidate Profiles (Name, URL, Topics, Verified Institutional Domain, h-index)
        |
        v
(3) Filtering & Ranking Engine
    -> Hard Filter: Verified domain & selected target countries required
    -> Primary Score: Exact + synonym interest tag overlap
    -> Secondary Sort: h-index (highest or peer proximity)
        |
        v
(4) Dual-Layer Email Finder (Top 10-15 shortlisted profiles)
    |-- Default: Homepage regex -> Latest paper PDF page 1 (arXiv / Semantic Scholar / OpenAlex + pypdf)
    '-- Fallback: Search Dorking ("Name" + "@domain" + "email" via DuckDuckGo ddgs)
```
