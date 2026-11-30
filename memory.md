# Memory — Feature 16 Admin Directory and Users

Last updated: 2026-11-30 10:22 Asia/Dhaka

## What was built

- Completed Feature 16 Admin-only directory and user APIs backed by Prisma, including component/rank/member/rule management, account editing and creation, one-time generated-password display, reviewer designation, Senior Resolver handover, and metadata-only vacant-owner reassignment.
- Added a searchable member picker in `web/src/pages/AdminControls.tsx`; it searches by name/email, supports keyboard selection, shows the selected user, and disables Admin/inactive accounts. Integrated it into `web/src/pages/AdminComponentsPage.tsx` and documented its styling in `context/ui-registry.md`.
- Removed layer creation, deletion, and renaming from the Admin UI and API. Layers are read-only; components can still be managed within existing layers. Submission categories remain fixed to Academic, Administration, and Not sure.
- Marked Feature 16 Done in `context/progress-tracker.md` after the developer confirmed it.

## Decisions made

- Admin must not read complaint content or anonymous identity. Vacant-owner recovery exposes only routing metadata to Admin.
- The submission form categories are fixed; adding arbitrary layers would not make them routable. Keep layers read-only in Admin unless category and routing support is deliberately extended.
- Preserve any existing uncommitted Feature 16 and workspace changes; do not reset or clean the working tree.

## Problems solved

- The native membership user select was not searchable. Replaced it with a keyboard-accessible picker that makes unavailable accounts visible with reasons.
- Layer creation alone did not connect new layer components to submission or routing. Removed the misleading layer mutation controls and corresponding API endpoints.

## Current state

- Feature 16 is marked Done. Feature 14 (Rating, Reopen and Appeal) remains the next unfinished feature; the progress tracker correctly keeps it in progress and reports 15/21 features complete.
- Full `npm run build` and `git diff --check` passed after the layer controls/API were removed. Vite emits its existing large-chunk advisory. Feature 16 database-backed integration checks passed earlier; tests were not rerun for the final removal of layer mutation endpoints.
- Working tree has broad uncommitted Feature 16 changes and related docs. Preserve them.
- No secrets are included in this memory.

## Next session starts with

1. Read the nine context files in the order listed in `AGENTS.md` before implementation.
2. Continue with Feature 14, checking `context/progress-tracker.md` and `context/build-plan.md` for the approved rating, reopen, and appeal scope.
3. Keep the Admin layers read-only and the submission categories fixed unless the developer changes that product decision.

## Open questions

- Feature 14 rating, reopen, appeal behavior, tests, and visual confirmation remain unfinished.
- Project assumption 19 remains unresolved: whether the public dashboard must exclude raw complaint descriptions before Feature 19.
