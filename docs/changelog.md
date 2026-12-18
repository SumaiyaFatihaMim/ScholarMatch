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

## Module 2: Student Workspace & Profile Extraction
- [x] Server-backed workspace sync with queued `PUT /api/workspace` saves and `localStorage` fallback (`components/scholarmatch/provider.tsx`)
- [x] Strict runtime workspace & profile payload validation (`lib/workspace-validation.ts`)
- [x] Profile strength meter and editable academic/research fields (`components/scholarmatch/screens/profile.tsx`)
- [x] Basic regex CV extraction (`extractBasicCV` in `lib/matching.ts`)
- [x] Optional Claude API CV extraction for PDF, DOCX (`mammoth`), TXT, and MD (`app/api/ai/extract/route.ts`)

## Module 3: Matching Engine & Opportunities
- [x] Weighted opportunity scoring (`35` Academic / `30` Research / `15` Skills / `20` Experience) and hard-gate eligibility (`lib/matching.ts`)
- [x] Simulated "what-if" gap action calculator (`gapActions`)
- [x] Opportunity explore filters, breakdown view, and detail routes (`/opportunities`, `/opportunities/[id]`)
- [x] Sample catalog seeded into `platform_catalog` (`lib/catalog.ts`, `lib/data.ts`)

## Module 4: Researcher Discovery & Outreach
- [x] Cached OpenAlex `/works` author search (`app/api/openalex/route.ts`) with `sessionStorage` caching
- [x] Custom student-added professor entries (`addCustomProfessor`) and professor detail pages (`/professors/[id]`)
- [x] Per-researcher outreach draft generator (`buildDraft`), approval toggle, and clipboard copy (`/outreach`)
- [x] 5-stage application Kanban tracker (`/applications`)
- [ ] Google Scholar profile parser & `label:` candidate discovery engine (Python pipeline)
- [ ] Dual-layer email finder (Homepage + PDF scan + search dorking)
- [ ] Real Gmail / Microsoft Graph OAuth sending and reply tracking

## Module 5: Admin Center & Documentation
- [x] Role-gated admin layout and routes (`/admin`, `/admin/users`, `/admin/cvs`, `/admin/professors`, `/admin/website`, `/admin/exports`)
- [x] User management, role promotion/demotion with last-admin protection, and catalog editor (`app/api/admin/*`)
- [x] Formula-safe personal and academic CSV exports (`app/api/admin/export/route.ts`)
- [x] Initial documentation suite (`docs/about.md`, `docs/changelog.md`, `docs/backlog.md`, `docs/codebase-map.md`)
- [x] Post-task agent automation rules (`AGENTS.md`, `.agents/skills/post-task-sync/SKILL.md`)
