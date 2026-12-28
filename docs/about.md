# About ScholarMatch

## 1. Problem Statement

Graduate applicants and early-career researchers face two connected bottlenecks when searching for funded Master's/PhD positions and research supervisors:

1. **Fragmented Fit & Eligibility Assessment**
   - Admission floors (GPA, IELTS/TOEFL, required skills, and research alignment) are scattered across university pages and portals.
   - Students waste time applying to opportunities where hard eligibility gates fail while overlooking realistic funded matches.
   - Generic outreach emails to professors have low reply rates because they are not grounded in the researcher's recent work.

2. **Manual Researcher Discovery & Missing Contact Emails**
   - Even when a student knows their own research interests (for example, via their Google Scholar profile), finding active researchers with overlapping topics and comparable or target `h-index` levels requires manual searching.
   - Google Scholar hides direct email addresses behind verified institutional domain labels (`Verified email at ...`) to prevent bulk scraping, forcing applicants to hunt across personal homepages, recent PDFs, and search engines one professor at a time.

---

## 2. Solution

ScholarMatch solves both problems with real-time external research feeds and an automated 4-step Scholar matching and email extraction pipeline—without relying on static dummy datasets:

### A. Interactive Web Workspace (Next.js App Router + PostgreSQL)
- **Account & Workspace Sync**: PostgreSQL-backed authentication (`scrypt` password hashing + HTTP-only sessions) with per-user workspace synchronization and local browser backup.
- **Profile & CV Parsing**: Google Scholar profile import (`h-index`, affiliation, 3–5 interest tags), regex-based quick CV extraction (`extractBasicCV`), and optional server-side Claude API extraction (`POST /api/ai/extract`) for PDF, DOCX, TXT, and MD files.
- **Live Opportunities (EURAXESS)**: `GET /api/opportunities/discover` and `lib/euraxess.ts` parse live PhD, postdoc, and research openings from EURAXESS (`euraxess.ec.europa.eu`) into the shared catalog, scored transparently (`35%` Academic, `30%` Research, `15%` Skills, `20%` Experience) with hard eligibility gating (`Pass`, `Not met`, `Unknown`).
- **Researcher Search, Outreach Drafts & Tracker**: Live author search via OpenAlex (`/api/openalex`), 4-step Scholar pipeline (`/api/scholar`), custom professor entries, tailored outreach drafts with discovered contact emails, a 5-stage application tracker (`Interested` -> `Result`), and an Admin Center with CSV exports.

### B. Automated 4-Step Google Scholar Discovery & Dual-Layer Email Pipeline (`python/scholar_pipeline.py`)
1. **Step 1 — User Profile Parsing (Input Processing)**
   - **Input**: User provides their Google Scholar profile URL (or ID).
   - **Extraction**: Python (`requests` + `BeautifulSoup` + `lxml`) extracts Name, Affiliation, `h-index`, 3–5 Research Interest tags, verified domain, homepage, and recent papers.

2. **Step 2 — Candidate Discovery (Target Profile Discovery)**
   - **Mechanism**: Queries Google Scholar's hidden `label:` search URL (`scholar.google.com/citations?view_op=search_authors&mauthors=label:...`) with a 5–10s `time.sleep()` delay between requests to reduce IP block risk.
   - **Live Fallback**: If Google Scholar redirects `search_authors` to Google Sign-In or presents a CAPTCHA, the pipeline switches to live OpenAlex `/works` + batch `/authors` + `/institutions` discovery for each tag.

3. **Step 3 — Matching & Ranking Engine**
   - **Hard Filter**: Retains only profiles with a verified institutional domain.
   - **Primary Match (Interest Overlap)**: Scores exact and academic-synonym tag overlaps (`>= 2` matches = `High` priority).
   - **Secondary Sorting (`h-index`)**: Sorts ties by highest `h-index` or closest proximity to the user's `h-index` (`peer` mode).

4. **Step 4 — Dual-Layer Email Finder**
   For the shortlisted top 10–15 candidates:
   - **Default Layer (Homepage Scraping & Paper PDF)**:
     1. Scrapes the candidate's Homepage with email regex.
     2. If none is found, fetches the candidate's latest paper PDF (OpenAlex OA / arXiv API / Semantic Scholar API) and scans page 1 using `pypdf` for the Corresponding Author email.
   - **Fallback Layer (Search Engine Dorking)**:
     - Queries DuckDuckGo (`ddgs`) with `"Researcher Name" + "@verified_domain" + "email"` and extracts name/domain-matched addresses from snippets and institutional pages.

---

## 3. Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, `lucide-react`, CSS (`globals.css`) |
| **Backend / API** | Next.js Route Handlers (`runtime = "nodejs"`), Server Components, Vercel Python Serverless Function (`api/scholar_pipeline.py`) with local `node:child_process` fallback |
| **Python Engine** | Python 3.9+ (Vercel Python runtime / local `.venv`), `beautifulsoup4`, `lxml`, `requests`, `pypdf`, `ddgs` |
| **Database** | PostgreSQL (`pg` pool) with `JSONB` workspaces & live catalog |
| **Auth & Security** | Node `crypto` (`scrypt`, `timingSafeEqual`, SHA-256 session tokens), HTTP-only cookies |
| **Document & PDF Parsing** | `mammoth` (DOCX), Anthropic Claude Messages API (CV extraction), `pypdf` (paper PDF scan) |
| **External Data Sources** | Google Scholar profiles & `label:` search, OpenAlex (`/works`, `/authors`, `/institutions`), EURAXESS live listings, arXiv API, Semantic Scholar API, DuckDuckGo (`ddgs`) |

---

## 4. System Architecture

### Web Application & Pipeline Integration

```text
Browser (Next.js App Router: (protected) & (admin) layouts)
   |
   +--> ScholarMatchProvider (React Context + localStorage + sessionStorage)
           |
           +--> /api/auth/*                  --> lib/auth.ts (scrypt + auth_sessions) --> PostgreSQL
           +--> /api/workspace               --> lib/catalog.ts + lib/euraxess.ts     --> PostgreSQL + EURAXESS / OpenAlex
           +--> /api/opportunities/discover  --> lib/euraxess.ts                      --> EURAXESS live search
           +--> /api/scholar                 --> /api/scholar_pipeline (Vercel) or local python/scholar_pipeline.py --> Scholar / OpenAlex / arXiv / S2 / ddgs
           +--> /api/openalex                --> OpenAlex /works (1h server cache)
           +--> /api/ai/extract              --> mammoth / Anthropic Claude API
           +--> /api/admin/*                 --> Admin user/catalog/CV management & CSV export
```

### 4-Step Scholar Discovery & Email Finder Pipeline

```text
[User's Google Scholar URL]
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
    -> Hard Filter: Verified domain required
    -> Primary Score: Exact + synonym interest tag overlap
    -> Secondary Sort: h-index (highest or peer proximity)
        |
        v
(4) Dual-Layer Email Finder (Top 10-15 shortlisted profiles)
    |-- Default: Homepage regex -> Latest paper PDF page 1 (arXiv / Semantic Scholar / OpenAlex + pypdf)
    '-- Fallback: Search Dorking ("Name" + "@domain" + "email" via DuckDuckGo ddgs)
```
