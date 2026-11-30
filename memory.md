# Memory — Feature 17 Notifications and Route Diagnosis

Last updated: 2026-11-30 11:16 Asia/Dhaka

## What was built

- Completed Feature 17 in-app notification center and local hourly overdue detection. Added authenticated notification routes, read/unread APIs and badge, strict status-only shared schemas, atomic notice writes for existing case actions, and overdue deduplication by complaint and due date.
- Notices cover submissions; complaint status changes including CCM triage; delegation and task reassignment; forward, escalation, and Share + Subtasks; identity re-selection; Admin Owner reassignment; duplicate/survivor merges; and overdue cases.
- Updated `context/build-plan.md`, `context/progress-tracker.md`, and `context/ui-registry.md`. Feature 17 visuals were previously confirmed.

## Decisions made

- In-app notifications are written in the same transaction as case changes. Old notification history remains visible after access changes; opening a linked case enforces current access.
- Email delivery, preferences, durable retries, and production scheduling are deferred. The overdue scheduler runs locally each hour.
- Preserve existing uncommitted Feature 16 and workspace changes; do not reset or clean the working tree.

## Problems solved

- The screenshot at `http://localhost:5173/notifications` shows the page shell but an API error, “Route not found.” The current API source and compiled `api/dist/app.mjs` both mount `/api/v1/notifications`; Vite proxies `/api` to port 4000 and `api/.env` sets `API_PORT=4000`. This points to a stale or different API process, but the browser's server could not be reached from the agent environment to confirm.
- No code was changed during the route-error analysis. Recommended next check: restart the local API, reload the page, and inspect the network request if 404 persists.

## Current state

- Feature 17 code and docs are complete. Shared tests (79), all 8 API test files, production build, and `git diff --check` passed. The web build emits a bundle-size warning above 500 KB.
- The user's browser still showed “Route not found” when last reported. Local ports 5173 and 4000 were not reachable from the agent execution environment, so runtime behavior remains unverified there.
- No secrets are included in this memory.

## Next session starts with

1. Restore this handoff and check whether the developer restarted the API after Feature 17.
2. If not, restart the local API, reload `/notifications`, and verify the GET `/api/v1/notifications` response. If it still returns 404, inspect the browser Network panel's request URL and response source to identify which server answered.
3. Preserve all existing uncommitted changes and follow the repo's nine-context-file read order before new implementation.

## Open questions

- Has the local API been restarted since the notification route was added? How many times has the developer tried?
- If a restarted API still returns 404, what exact URL does the browser request and which server responds?
