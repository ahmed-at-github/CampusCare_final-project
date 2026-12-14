# Memory — Feature 14 Ratings

Last updated: 2026-12-14 21:08 Asia/Dhaka

## What was built

- Completed and user-confirmed Feature 14 within the ratings-only scope: editable whole-number 1–5 scores and optional written feedback for original complainers and co-signers on Closed complaints.
- Added shared contracts/tests in `packages/shared/src/ratings.ts` and `ratings.test.ts`; API service/integration tests in `api/src/services/ratings.ts` and `ratings.integration.test.ts`; rating endpoints in `api/src/routes/complaints.ts`.
- Added `ComplaintRatingForm.tsx`, `ComplaintRatingPanel.tsx`, `ComplaintRatings.tsx`, `PublicRatingSummary.tsx`, and `ratings.css` under `web/src/components/complaints/`. Integrated complaint detail, public dashboard, typed API client, and hooks.
- Kept the standalone development mock at `web/ratings-preview.html` with fixtures/preview files under `web/src/mocks/`. It is excluded from the production entry build.
- Updated project overview, architecture, build plan, progress tracker, and UI registry. Consult those files for the detailed confirmed policy and design patterns.

## Decisions made

- The approved scope excludes reopen, appeal, and low-score appeal prompts. Public view shows only average score and count for opted-in complaints; written feedback remains private to its author, current Owner, and current assigned resolvers.
- Existing participant rating fields were sufficient; no schema migration or dependency additions were needed.
- The user confirmed the blueprint, mock visuals, and completed feature. These confirmations do not authorize deployment or starting another feature.

## Problems solved

- Prevented delayed saves from exposing an old account's feedback after an account switch: the mutation invalidates queries and refetches through the current session instead of inserting its response into the cache. A held successful response and browser MutationObserver verified no exposure.
- Rating queries hide stale entries on authorization errors; existing detail/workflow invalidation also refreshes rating permissions.
- Saves serialize against complaint status changes, retry identical submissions without duplicate analytics, and roll back safely if analytics storage fails. Tests verified that rating does not alter complaint workflow, tasks, ownership, deadlines, or identity grants.
- The compiled API's copied Prisma client was stale during disposable integration testing. The existing `npm run prepare:vercel -w @cmp3/api` refreshed it. Use the API workspace's database scripts rather than root `npx prisma`.

## Current state

- Feature 14 is complete and user-confirmed. Progress tracker records 19/21 features complete, with Feature 20 Analytics next in the plan.
- Passed: 99 shared tests, 60 compiled API tests with no skips, 36 live browser/API/database checks, production builds, and `git diff --check`. Earlier mock UI verification passed 48 browser checks, followed by user visual confirmation.
- The existing Vite bundle-size warning remains. No blocking review findings remain for the ratings scope.
- Changes remain uncommitted. No deployment, production database mutation, migration, commit, or PR was performed. Preserve all existing workspace changes.
- Disposable integration database/container and temporary live API/frontend processes were stopped and discarded. The earlier standalone Vite preview on port 5173 was preserved; verify current process state before using it.
- Temporary evidence from this session is under `/tmp/cmp3-rating-live-results.json` and `/tmp/cmp3-rating-live-{desktop,mobile,owner,public}.png`; these are ephemeral and may disappear.
- No credentials or sensitive values are included in this handoff.

## Next session starts with

1. Run `/remember restore` and confirm the handoff with the user.
2. Wait for the user's next task; there is no pending ratings work or deployment approval. Do not automatically start Feature 20.
3. Before new implementation, read the nine context files in the order required by `AGENTS.md` and inspect the current working tree without resetting or cleaning it.

## Open questions

- None within the confirmed ratings scope. Deployment and subsequent features require a new user request.
