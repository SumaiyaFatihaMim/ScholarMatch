# Changelog

Modular release and implementation tracking for **ScholarMatch**.
Legend: `[x]` completed · `[ ]` pending

---

## Module 1: Authentication & PostgreSQL Persistence
- [x] PostgreSQL schema (`users`, `user_workspaces`, `platform_catalog`, `auth_sessions`) in `database/schema.sql`
- [x] Admin panel upgrade SQL migration in `database/admin-panel-migration.sql`
- [x] `scrypt` password hashing, `timingSafeEqual` verification, and SHA-256 hashed session cookies (`lib/auth.ts`)
- [x] Sign-up, sign-in, sign-out, account update, and password change API routes (`app/api/auth/*`)
- [x] Demo account seeding scripts (`scripts/create-demo-user.mjs`, `scripts/create-demo-accounts.mjs`)
- [x] Supabase Google OAuth login without OTP or email confirmation (`app/api/auth/google/route.ts`, `app/auth/callback/route.ts`, `lib/supabase-server.ts`, `upsertOAuthUser` in `lib/auth.ts`; Google button placed below email/password form)
- [x] AES-256-GCM encrypted Gmail mailbox token storage and outreach send logs (`database/oauth-gmail-migration.sql`, `lib/crypto.ts`, `lib/gmail.ts`)

## Module 2: Student Workspace & Profile Extraction
- [x] Server-backed workspace sync with queued `PUT /api/workspace` saves and `localStorage` fallback (`components/scholarmatch/provider.tsx`)
- [x] Strict runtime workspace & profile payload validation (`lib/workspace-validation.ts`)
- [x] Profile strength meter and editable academic/research fields (`components/scholarmatch/screens/profile.tsx`)
- [x] Google Scholar profile import (`mode=profile` via `POST /api/scholar`)
- [x] Basic regex CV extraction (`extractBasicCV` in `lib/matching.ts`)
- [x] Optional Claude API CV extraction for PDF, DOCX (`mammoth`), TXT, and MD (`app/api/ai/extract/route.ts`)

## Module 3: Live Opportunities & Matching Engine
- [x] Removed all static dummy opportunities and fictional sample researchers from `lib/data.ts`, `lib/catalog.ts`, and PostgreSQL `platform_catalog`
- [x] Live EURAXESS HTML listing parser (`lib/euraxess.ts`) and `GET /api/opportunities/discover` endpoint
- [x] Auto-population of `platform_catalog` with live EURAXESS positions and live OpenAlex authors
- [x] Weighted opportunity scoring (`35` Academic / `30` Research / `15` Skills / `20` Experience) and hard-gate eligibility (`lib/matching.ts`)
- [x] Simulated "what-if" gap action calculator (`gapActions`)
- [x] Opportunity explore filters, refresh action, breakdown view, and detail routes (`/opportunities`, `/opportunities/[id]`)

## Module 4: 4-Step Google Scholar Discovery, Email Finder & Outreach
- [x] Step 1: Python Google Scholar profile parser (`Name`, `Affiliation`, `h-index`, `3-5` interest tags, verified domain, homepage, recent papers) in `python/scholar_pipeline.py`
- [x] Step 2: Google Scholar `label:` search parser with `5-10s` sleep guard and automatic OpenAlex `/works` + `/authors` + `/institutions` live fallback when Google Sign-In is required
- [x] Step 3: Verified-domain hard filter, exact + synonym interest tag overlap scoring, and `h-index` secondary sorting (`highest` or `peer` mode)
- [x] Step 4: Dual-layer email finder (Homepage regex + arXiv/Semantic Scholar PDF first-page `pypdf` scan + DuckDuckGo `ddgs` search dorking)
- [x] `POST /api/scholar` route handler bridging Next.js and `python/scholar_pipeline.py`
- [x] Vercel-ready Python Serverless Function (`api/scholar_pipeline.py`), `vercel.json` (`includeFiles: "python/**"`, `maxDuration: 180`), root `requirements.txt`, and `INTERNAL_API_SECRET`-protected forwarding in `app/api/scholar/route.ts` (keeping local `.venv` fallback)
- [x] Integrated Scholar pipeline UI on `/professors` and email/source badges on `/professors`, `/professors/[id]`, and `/outreach`
- [x] Added global **Discover Professor** CTA across topbar, sidebar, overview, and `/professors` header
- [x] Added target-country professor filtering across `/professors`, `GET /api/openalex`, `POST /api/scholar`, and `python/scholar_pipeline.py` (`lib/countries.ts`)
- [x] Enforced required multi-select interested countries before professor discovery/search in UI and API routes
- [x] Fixed `/professors/[...id]` detail routing for OpenAlex URL IDs and upgraded research profile views with `GET /api/openalex/author` metrics and recent publications
- [x] Cached OpenAlex `/works` author search (`app/api/openalex/route.ts`) with `sessionStorage` caching
- [x] Custom student-added professor entries (`addCustomProfessor`) and 5-stage application Kanban tracker (`/applications`) with drag-and-drop, filters, manual entries, and direct detail links
- [x] Gmail API direct email sending (`POST /api/outreach/send`, `GET/DELETE /api/outreach/status`) that automatically updates the Application Tracker to `Applied`
- [ ] Automated reply tracking and follow-up scheduler

## Module 5: Admin Center & Documentation
- [x] Role-gated admin layout and routes (`/admin`, `/admin/users`, `/admin/cvs`, `/admin/professors`, `/admin/website`, `/admin/exports`)
- [x] User management, role promotion/demotion with last-admin protection, and catalog editor (`app/api/admin/*`)
- [x] Formula-safe personal and academic CSV exports (`app/api/admin/export/route.ts`)
- [x] Documentation suite (`docs/about.md`, `docs/changelog.md`, `docs/backlog.md`, `docs/codebase-map.md`)
- [x] Chapter 3 Requirement Engineering PDF (`docs/ScholarMatch-Chapter3-Requirement-Engineering.pdf`)
- [x] Post-task agent automation rules (`AGENTS.md`, `.agents/skills/post-task-sync/SKILL.md`)
