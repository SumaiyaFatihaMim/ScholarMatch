---
name: post-task-sync
description: >-
  Automate the three mandatory post-task actions in ScholarMatch: update modular docs,
  regenerate docs/codebase-map.md, and commit/push with a 2-5 word colon-free message.
  Use after completing any code, schema, config, or documentation change.
---

# Post-Task Sync and Push

Run these three steps after finishing any repository task.

## Step 1: Update Modular Docs
1. Check `git status` and `git diff` to list all modified, added, or removed modules.
2. Update `docs/changelog.md` with newly completed `[x]` items under the matching module.
3. Update `docs/backlog.md` by toggling completed items from `[ ]` to `[x]` or adding new `[ ]` items.
4. Update `docs/about.md` only if architecture, tech stack, or core solution steps changed.

## Step 2: Regenerate Codebase Map
1. Inspect the current workspace tree (excluding `node_modules`, `.next`, and `.git`):
   ```powershell
   Get-ChildItem -Recurse -Force | Where-Object { $_.FullName -notmatch 'node_modules|\.git|\.next' } | Select-Object FullName
   ```
2. Update `docs/codebase-map.md`:
   - Project Tree
   - Functional Dependencies & Core Logics
   - Frontend Knowledgebase (routes, layouts, provider state, components)
   - Backend Knowledgebase (API endpoints, auth guards, DB schema, env vars)
   - Bug Triage & Quick Debug Guide

## Step 3: Commit and Push
1. Review `git status` to ensure `.env.local` or secrets are never staged.
2. Craft a commit message that satisfies **all** rules:
   - **2 to 5 words** total.
   - Meaningful summary of the work done.
   - **No colons (`:`)** and **no prefixes** like `chore:`, `fix:`, `feat:`, `docs:`, `refactor:`, or `style:`.
3. Stage, commit, and push:
   ```powershell
   git add -A
   git commit -m "<2-5 word message>"
   git push
   ```
