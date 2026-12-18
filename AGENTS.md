<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Post-Task Automation

After completing any implementation, bug fix, refactor, or feature change in this repository, automatically perform these three tasks before finishing (unless the user explicitly asks to skip git push or doc updates):

1. **Update Documentation**:
   - Update `docs/changelog.md` and `docs/backlog.md` using modular `[x]` (done) and `[ ]` (undone) checkboxes.
   - Update `docs/about.md` if problem scope, solution flow, tech stack, or architecture changed.
2. **Regenerate Codebase Map**:
   - Refresh `docs/codebase-map.md` so the project tree, functional dependencies and logics, frontend knowledgebase, backend knowledgebase, and debug triage table accurately reflect the current code.
3. **Commit and Push**:
   - Stage changes, commit, and push to the active remote branch.
   - Commit message rules:
     - Must be **2 to 5 words** long.
     - Must describe the actual change meaningfully.
     - **Never** include AI/conventional-commit footprints such as `chore:`, `fix:`, `feat:`, `docs:`, `refactor:`, or any colon (`:`).
     - Examples of valid messages: `Add ScholarMatch project docs`, `Update matching score rules`, `Sync admin catalog validation`.

Follow `.agents/skills/post-task-sync/SKILL.md` when executing this workflow.
