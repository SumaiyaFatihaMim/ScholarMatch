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

ScholarMatch addresses both problems through a two-part architecture:

### A. Interactive Web Workspace (Current Next.js MVP)
- **Account & Workspace Sync**: PostgreSQL-backed authentication (`scrypt` password hashing + HTTP-only sessions) with per-user workspace synchronization and local browser backup.
- **Profile & CV Parsing**: Structured student profile editor with regex-based quick extraction (`extractBasicCV`) and optional server-side Claude API extraction (`POST /api/ai/extract`) for PDF, DOCX, TXT, and MD files.
- **Rule-Based & Weighted Matching**: Transparent scoring (`35%` Academic, `30%` Research, `15%` Skills, `20%` Experience) with hard eligibility gating (`Pass`, `Not met`, `Unknown`) and simulated "what-if" gap actions.
- **Researcher Search, Outreach Drafts & Tracker**: Live author search via OpenAlex (`/api/openalex`), custom professor entries, single-click tailored outreach draft generation, a 5-stage application tracker (`Interested` -> `Result`), and an Admin Center with CSV exports.

### B. Automated 4-Step Google Scholar Discovery & Dual-Layer Email Pipeline (Target Engine)
Designed to eliminate manual professor hunting without maintaining a massive pre-built database:

1. **Step 1 — User Profile Parsing (Input Processing)**
   - **Input**: User provides only their own Google Scholar profile URL.
   - **Extraction**: Python (`BeautifulSoup` / `scholarly`) extracts the user's Name, Affiliation, `h-index`, and 3–5 Research Interest tags.

2. **Step 2 — Candidate Discovery (Target Profile Discovery)**
   - **Mechanism**: Queries Google Scholar's hidden `label:` search URL (`scholar.google.com/citations?view_op=search_authors&mauthors=label:...`) for each interest tag, leveraging Google Scholar's own live index instead of a static database.
   - **Output**: Top 20–30 candidate profiles per tag (Name, Profile URL, Interest tags, Verified domain).
   - **Rate-Limit Guard**: Enforces a 5–10 second `time.sleep()` delay between requests to reduce IP block risk.

3. **Step 3 — Matching & Ranking Engine**
   - **Hard Filter**: Retains only profiles with a verified institutional email domain (`Verified email at ...`).
   - **Primary Match (Interest Overlap)**: Scores exact and synonym tag overlaps between the user and candidate (e.g., 2+ overlapping tags = High Priority).
   - **Secondary Sorting (`h-index`)**: Breaks ties within the same match score by `h-index` (sorting higher `h-index` first, or prioritizing proximity to the user's `h-index` when peer-level matches are requested).

4. **Step 4 — Dual-Layer Email Finder**
   For the top 10–15 shortlisted candidates, resolves direct contact emails using two free layers:
   - **Default Layer (Homepage Scraping & Paper PDF)**:
     1. Visit the candidate's Scholar-linked **Homepage** (personal or university page) and extract email addresses via regex.
     2. If no homepage or email is found, take the candidate's most recent paper title, fetch a free PDF link via the **arXiv** or **Semantic Scholar** API, and scan the first page with `pypdf` for the Corresponding Author email.
   - **Fallback Layer (Search Engine Dorking)**:
     - If the default layer yields no address, query a free search library (`googlesearch-python` or DuckDuckGo) with `"Researcher Name" + "@verified_domain.edu" + "email"` and extract the email from search snippets.

---

## 3. Tech Stack

| Layer | Current Implementation (Web App) | Planned / Scholar Pipeline Module |
| --- | --- | --- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, `lucide-react`, CSS (`globals.css`) | Integrated UI triggers & result views in `/professors` and `/outreach` |
| **Backend / API** | Next.js Route Handlers (`runtime = "nodejs"`), Server Components | Python worker / microservice or CLI pipeline |
| **Database** | PostgreSQL (`pg` pool) with `JSONB` workspaces & catalog | Persistent candidate cache & verified email store in PostgreSQL |
| **Auth & Security** | Node `crypto` (`scrypt`, `timingSafeEqual`, SHA-256 session tokens), HTTP-only cookies | Role-gated API integration |
| **Document & PDF Parsing** | `mammoth` (DOCX), Anthropic Claude Messages API (PDF/text extraction) | `BeautifulSoup4`, `scholarly`, `pypdf` (first-page corresponding-author scan) |
| **Research & Search APIs** | OpenAlex `/works` API (cached 3600s) | Google Scholar `label:` search, arXiv API, Semantic Scholar API, `googlesearch-python` / DuckDuckGo |

---

## 4. System Architecture

### Web Application Data Flow

```text
Browser (Next.js App Router: (protected) & (admin) layouts)
   |
   +--> ScholarMatchProvider (React Context + localStorage + sessionStorage)
           |
           +--> /api/auth/*        --> lib/auth.ts (scrypt + auth_sessions) --> PostgreSQL
           +--> /api/workspace     --> lib/workspace-validation.ts          --> PostgreSQL (user_workspaces, platform_catalog)
           +--> /api/openalex      --> OpenAlex /works (1h server cache)
           +--> /api/ai/extract    --> mammoth / Anthropic Claude API
           +--> /api/admin/*       --> Admin user/catalog/CV management & CSV export
```

### 4-Step Scholar Discovery & Email Finder Pipeline

```text
[User's Google Scholar URL]
        |
        v
(1) User Profile Extraction (BeautifulSoup / scholarly)
    -> Name, Affiliation, h-index, 3-5 Research Interest Tags
        |
        v
(2) Candidate Discovery (Google Scholar `label:` Search + 5-10s sleep)
    -> Top 20-30 profiles/tag (Name, URL, Tags, Verified Domain)
        |
        v
(3) Filtering & Ranking Engine
    -> Hard Filter: Verified email domain required
    -> Primary Score: Exact + synonym interest tag overlap
    -> Secondary Sort: h-index (or proximity to user's h-index)
        |
        v
(4) Dual-Layer Email Finder (Top 10-15 shortlisted profiles)
    |-- Default: Profile Homepage regex -> Latest paper PDF (arXiv / Semantic Scholar + pypdf)
    '-- Fallback: Search Dorking ("Name" + "@domain" + "email" via DuckDuckGo / googlesearch-python)
```
