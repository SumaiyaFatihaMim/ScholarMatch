# ScholarMatch

A Next.js App Router + PostgreSQL + Python research workspace for discovering live university funding opportunities, matching academic supervisors, drafting grounded outreach emails, and tracking graduate applications.

Full architecture and reference documentation live in `docs/about.md`, `docs/codebase-map.md`, `docs/diagrams.md`, `docs/changelog.md`, and `docs/backlog.md`.

---

## User Roles & Capabilities

### Guest (No Login)
- **Live University Opportunities (`/`, `/opportunities`, `/opportunities/[id]`)**: Openly browse, search, and filter live university scholarships, fellowships, studentships, grants, and funded Master's/PhD/Postdoc positions synced from EURAXESS by **Country**, **Degree**, and **Research Field** with Load More pagination, EU funding programme badges, department details, and official application links.
- **Public Legal & Auth Pages**: `/privacy`, `/terms`, `/sign-in`, `/sign-up`.

### Student (Signed In)
- **Overview (`/dashboard`)**: Live summary of open university opportunities, matched researchers, 5-stage application pipeline, outreach & reply stats, and profile readiness.
- **My Profile & CV (`/profile`)**: Private CV storage & in-page viewer (`Supabase Storage`), regex & multi-provider AI CV extraction (PDF, DOCX, TXT, MD), Google Scholar profile import (`h-index`, affiliation, interest tags), and AI SOP/CV bullet review.
- **Opportunities (`/opportunities`)**: Everything in the guest opportunity board plus 1-click **Track** into the application pipeline.
- **Scholars (`/professors`, `/professors/[...id]`)**:
  - Live author search via **OpenAlex** (`/api/openalex`) filtered by required target countries and research fields.
  - Automated **4-step Google Scholar pipeline** (`/api/scholar` -> `python/scholar_pipeline.py`) with dual-layer email discovery (homepage regex, latest paper PDF page-1 scan, DuckDuckGo search dorking).
  - Transparent relevance **match scores**, `h-index` sorting (`highest` or `peer`), and **AI top 1–2 scholar suggestions** (`POST /api/ai/suggest-scholars`).
- **Outreach (`/outreach`)**: Master-detail email studio with Gemini-drafted cold outreach & follow-up emails, explicit per-draft approval, Gmail API sending (`gmail.send`) with daily send cap (`1..20`), Do-Not-Contact list, same-department warnings, Gmail reply sync (`gmail.readonly`), AI reply classification, and topbar notifications.
- **Application Tracker (`/applications`)**: 5-stage drag-and-drop Kanban (`Saved` -> `Preparing` -> `Applied` -> `Interview` -> `Result`) synced with sent outreach and reply badges.
- **Settings (`/settings`)**: Gmail connect/disconnect, consent & retention settings, daily send cap, Do-Not-Contact management, and self-service account deletion.

---

## Local Setup

Requires Node.js 20.9+ (Node 22+ recommended), PostgreSQL (or Supabase), and Python 3.9+ (for the local Google Scholar pipeline).

```bash
npm install
cp .env.example .env.local
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Apply the consolidated schema in `database/schema.sql` to your PostgreSQL database, configure `.env.local` (`DATABASE_URL`, `GEMINI_API_K1`, optional Supabase/Google OAuth/OpenAlex keys), then start the dev server:

```bash
psql "$DATABASE_URL" -f database/schema.sql
npm run dev
```

Open **http://localhost:3000** to browse live opportunities as a guest, or create a student account at `/sign-up` and sign in at `/sign-in`.

---

## Verification Commands

```bash
npm run typecheck
npm run build
```

---

## Project Structure

```text
app/
  page.tsx                        Public landing page with live EURAXESS preview
  opportunities/                  Hybrid public + student university opportunity board & detail views
  privacy/, terms/                Public Privacy Policy (Google API Limited Use) & Terms of Service
  sign-in/, sign-up/              Student authentication & Supabase Google OAuth
  (protected)/                    Authenticated student workspace (/dashboard, /profile, /professors, /outreach, /applications, /settings)
  api/                            Next.js Route Handlers (auth, cv, workspace, opportunities, openalex, scholar, ai, outreach, notifications)
api/scholar_pipeline.py           Vercel Python Serverless Function for 4-step Scholar pipeline
python/scholar_pipeline.py        4-step Google Scholar parser, ranker & dual-layer email finder
components/scholarmatch/          Student workspace shell, provider, cards & screens
components/public/                Public header & footer chrome
lib/                              Auth, PostgreSQL pool, AI adapter, EURAXESS discovery, opportunity filters, OpenAlex, Gmail & matching helpers
database/schema.sql               9 RLS-enabled PostgreSQL tables
docs/                             about.md, codebase-map.md, diagrams.md, changelog.md, backlog.md
```
