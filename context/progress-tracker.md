<!-- Progress tracker: live build status. The agent updates this file at the end of every session, before stopping. -->

# Progress Tracker

**Last updated:** 2026-12-16
**Current phase:** Analytics export extension, screen-first review
**Current feature:** Analytics CSV/PDF export blueprint approved. Fictional UI preview is built and awaits person visual acceptance before API integration. Feature 21 Hardening has not started. Beta feedback application deployment remains pending.
**Overall status:** Features 01–20 complete, plus the approved Student self-sign-up addition. Feature 14 delivered ratings and optional written feedback only; reopen, appeal and low-score prompts remain deferred. Feature 07 preview route was removed during Feature 08.

**2026-12-16 — Responsible viewers (locally implemented):** The person confirmed the blueprint and approved the fictional desktop and phone UI before integration. The live complaint detail now shows eligible selected readers and lets the current Owner manage several active members of involved components while the complaint is open. A migration adds the selected viewer reason and count-only timeline event. Server-authorized list/detail/attachment reads enforce current membership; Forward, Escalate, task resets and membership/account changes prune ineligible grants. Automatic Share + Subtasks access remains. Anonymous identity and individual rating feedback retain their separate access rules. The Owner options and CSRF-protected update routes, shared schemas, account-scoped query hooks, and synthetic database integration test are complete. The migration applied to disposable local PostgreSQL; the full shared/API suites passed (104/78 tests), as did the final production build and `git diff --check`. The existing web bundle-size warning remains. Login now saves the new session before responding, resolving an intermittent existing ratings-suite authentication failure. The disposable database was removed. No production migration or deployment was run.
**2026-12-16 — Responsible viewers runtime recovery:** A local API run failed because `api/dist/node_modules` held a December 14 Prisma Client that did not recognize the new `responsible` viewer reason, although the generated client in `api/node_modules` did. The API build now regenerates Prisma Client and refreshes its packaged runtime copy; the Vercel build command delegates those steps to that build. The API build passes, and an import resolved from `api/dist/db/client.js` now reports both new enum values. `git diff --check` passes. The stopped API process was not restarted; no database migration or deployment was performed in this recovery.
**2026-12-16 — Responsible viewers database recovery (person approved):** The next local API request reached PostgreSQL but failed because production `neondb` on `ep-winter-resonance-aoupaex1` lacked the `responsible` enum value. Read-only preflight found seven completed migrations with matching checksums and exactly two pending migrations. After the person confirmed the exact target and both migrations, Prisma Migrate applied `20261214100000_public_visibility_one_way` and `20261216120000_responsible_viewers` through the direct Neon endpoint with `sslmode=verify-full`. Read-only verification through the normal pooled connection confirmed both completed migration records, the `responsible`, `responsible_viewers_updated`, and `public_visibility_removed` enum values, and the public visibility trigger. The compiled API complaint count and list queries executed successfully with a synthetic unmatched user ID. No application deployment or production complaint rows were changed. The API server was not started for this verification.
**2026-12-16 — Local API restart (person confirmed):** Started the compiled API against the configured pooled `neondb` on port 4000. `/api/health` returned `ok`, `/api/ready` returned `ready`, and no new startup error appeared in the process log. The earlier compiled complaint list/count verification covered the failing enum query. No application deployment occurred.

**2026-12-16 — Separate routing-model category hints (locally implemented; rollout pending):** The approved blueprint adds on-request category labels to CCM Forward and student submission, using CMP3 API → separately hosted model `POST /predict`. The model returns broad labels rather than component IDs; neither form nor routing payload is changed by a hint. Shared schemas, guarded API routes, flags, server-side model client, student text-sharing confirmation, and token-styled UI are implemented. Both flags default off; the production model URL and authenticated model endpoint will be provided later. CCM review precedes student enablement. Shared tests: 104 passed; focused compiled API test files: 2 passed; API and web production builds passed (existing web chunk warning). Local HTTP smoke check against the active screener returned a grievance decision and Academic hint for fictional text. Fictional standalone UI preview at `/routing-suggestion-preview.html` was inspected at 320px, 390px, and 1440px; result labels appeared in the preview DOM. Authenticated browser and production model-service checks remain pending; staged rollout remains pending.
**Update (2026-12-16):** At the person's request, the on-request result now displays Yes/No grievance check with a model-score percentage and the full returned category ranking with score percentages; a negative check explicitly explains why there is no ranking. Scores are labeled as uncalibrated model scores, and only threshold-passing labels are marked Suggested. Shared, API, and web builds pass; 104 shared tests and the focused model-client test pass. A live local client call returned positive and negative scores and the positive ranked labels; fictional preview DOM checks found both result states. Authenticated browser review remains pending.
**Review (2026-12-16):** The person confirmed the positive and negative score-display preview. Authenticated submission and CCM browser flows remain to be checked. Production activation remains pending the separately hosted, authenticated model URL and token.
**Progress:** 20 / 21 features complete

---

## Context Files

### Beta feedback — approved additional feature (2026-12-04)

Update (2026-12-14): added a GitHub issues link below the modal introduction, opening `https://github.com/ahmed-at-github/CampusCare_final-project/issues` in a new tab with explicit visible wording and the shared text-link styling. Dialog keyboard focus styling now covers links.

Validation: full production build and `git diff --check` pass; existing web bundle-size warning remains. Browser visual verification was not run for this link addition.

- [x] Blueprint confirmed: all signed-in roles; top-right modal; Bug / Improvement / Other; required comment up to 5,000 characters; captured pathname without query/hash; session-derived email; PostgreSQL storage and private developer CSV export.
- [x] Build the UI preview with category, comment, context, identified-feedback disclosure and keyboard-accessible native dialog.
- [x] Person confirms the visuals before API/storage integration.
- [x] Shared strict request/response schemas, database migration, authenticated CSRF-protected submission and durable-write feedback states.
- [x] Private developer command exports `feedback-log.csv` with CSV escaping and spreadsheet formula protection.
- [x] Verify API identity boundaries, validation, persistence, CSV output and complete browser flow.
- [x] Confirm the production target and apply `20261204120000_beta_feedback`.
- [ ] Deploy the matching application changes when requested.

Implementation note (2026-12-04): after visual confirmation, connected the form using React Hook Form, the shared strict schema and a TanStack Query mutation. Added PostgreSQL `beta_feedback`, all-role authenticated/CSRF-protected submission, active-account email lookup, safe storage errors, per-instance per-user rate limiting, unique retry keys, pending-close protection and retained drafts after failure. Success is announced only after a validated receipt. Added a private backend export command with a consistent batched database snapshot, CSV/formula escaping, 0600 atomic file creation and no overwrite. No app read/export endpoints, complaint data lookups, notifications or analytics were added. Documentation: `docs/beta-feedback.md`. Existing unrelated work was preserved.

Final verification (2026-12-04): all seven migrations apply to a fresh disposable local PostgreSQL database. Shared suite: 89 tests pass. Complete compiled API suite: 47 tests pass, zero skips, covering all five roles, authentication/CSRF, email spoof rejection, exact persistence, concurrent retry deduplication, disabled users, safe actual-storage failures, export pagination beyond 500 rows, CSV/formula handling and private/no-overwrite CLI files. Real browser → API → database pass: 37 checks, three requests and two distinct synthetic feedback rows; a deliberately lost response plus retry creates only one row. Verified validation focus, pending close blocking, retained drafts, post-save toast, new submission keys, and 320/760/1440px fit, with zero browser exceptions. Final desktop/mobile screenshots inspected. Full production build, subsequent API build and diff check pass; existing >500 KB web chunk warning remains. Before production approval, read-only migration metadata confirmed the six earlier migrations were complete and only the feedback migration was pending.

Production migration (approved 2026-12-04): user confirmed `neondb` on endpoint `ep-winter-resonance-aoupaex1`. Preflight pinned the configured pooled target and direct counterpart, verified all six earlier migration checksums and confirmed only `20261204120000_beta_feedback` was pending. Prisma migrate deploy applied that migration through the direct connection with verified TLS. Follow-up through the normal pooled connection confirmed the completed migration record, eight table columns, category enum, four validated constraints and the unique retry index. Compiled Prisma reads and the private CSV export service pass against production (zero feedback records at verification); no test feedback was inserted. Matching application deployment has not been performed.

Earlier UI verification (2026-12-04): synthetic preview pass covered 65 checks across all five roles, including long text and RTL fit. React Strict Mode's queued cleanup close event initially dismissed the reopened dialog; after user-confirmed diagnosis, the close handler now ignores events while the native dialog is open. Person confirmed visuals before backend integration.

| File | Status |
|------|--------|
| `build-plan.md` | Provided |
| `project-overview.md` | Read |
| `architecture.md` | Read |
| `ui-tokens.md` | Provided and applied as CSS theme variables |

---

## Completed
Feature 01 is complete. It includes an explicit mock route access matrix, an always-visible role switcher, and a complete landing-page explanation section. Shared tests and production build pass, route redirects and role-specific sidebars passed browser checks, and the person confirmed the visuals.

Feature 04 is complete. The submission flow is connected to the API and private Neon storage; tests passed on a child branch. The production bucket is private and its configured web origin can upload directly.

Feature 06 is complete. Dashboard counts, scoped complaint lists, filters, pagination, case details, remarks, tasks, and private attachment downloads use API data. Complaint access and complainer identity visibility are enforced server-side; identity is loaded separately and audited. Authorized read views include staff names/titles/roles, while timelines remain role-only and response schemas reject actor IDs and unauthorized complainer identity.

Feature 07 delivered its approved local workflow preview and the person confirmed the visuals. Feature 08 later removed `/workflow-preview` after connecting workflow actions to the live complaint detail.

Feature 08 is complete. Complaint transitions and remarks are API-backed with role/status authorization, transactional status/timeline writes, priority due dates, resolution outcomes, needs-info replies, and task-aware resolver actions. `Triaged → Assigned` delegation remains with Feature 10 as confirmed by the person. Tests and production build pass, and the person confirmed the workflow in the UI (2026-11-19).

Feature 10 is complete. Delegation and task reassignment enforce explicit component rules; forward, escalation, and Share + Subtasks update ownership, access, task assignments, timeline, analytics, and in-app notifications. Database-backed API tests pass for former-owner access, task-scoped writes, top-level escalation, anonymous identity reset, timeline events, and notifications. Shared/API tests and the production build pass.

Feature 13 is complete. Anonymous participants choose and replace their identity resolver; only the selected resolver can access anonymous identity, including when that resolver is the Owner. CCM, Admin, and other resolvers are denied. Database-backed tests verify access boundaries and strict list/detail response privacy; identity-reveal analytics contain no properties. Grant reset and pending-work enforcement are covered. All 77 shared tests, all 7 API test files, the production build, and `git diff --check` pass. Visuals confirmed (2026-11-29). Notification read and export surfaces do not exist yet; add their privacy assertions when implemented. Appeal and Admin owner-reassignment integrations remain scoped to Features 14 and 16.

2026-11-20 Feature 10 follow-up: Share + Subtasks now supports Academic and Administration components on the same complaint while preserving the complaint's original category. Forward remains category-scoped. Ownership options include all categories so the current Owner, task assignees, and hierarchy remain available after sharing. Integration coverage verifies cross-category tasks, owner selection, category preservation, and category-scoped forwarding. `npm test` (81 shared tests and all 6 API test files) and `npm run build` pass.

2026-11-20 ownership UI refinement: Added separate Academic and Administration filters to the Share + Subtasks dialog. Category switching preserves selections, which display in separate category groups with remove controls. Component results scroll within the dialog on narrow screens. `npm run build` and `git diff --check` pass.

2026-11-22 Feature 12 Forward UI refinement: Replaced the plain CCM destination select with a searchable single-choice dropdown grouped by Academic and Administration. Each option displays its component and active Senior Resolver title, and the selected destination previews the new Owner before the existing forward action. Server queue options now include only routing fields needed by this control. Forward ownership and CCM access behavior are unchanged.

2026-11-22 Feature 12 Merge picker refinement: Replaced the native survivor complaint select with a responsive searchable modal. CCM can search candidate tracking IDs, titles, components, and statuses; each result shows its status and co-signer count. Selecting a candidate previews it in the review panel, where the existing separate Merge duplicate action must still be confirmed. Merge behavior and permissions are unchanged.

2026-11-20 follow-up: Shared complaint status now follows the slowest task: any Assigned task keeps the complaint Assigned; the complaint becomes In progress after all tasks have started and Resolution proposed after all tasks have proposed. Resolvers can progress their own tasks independently while the complaint state waits for all tasks. Task-level events use dedicated timeline types. Regression coverage checks the aggregate status rule. `npm test` (81 shared tests and all 6 API test files) and `npm run build` pass.

Delegation rework correction (2026-11-20): Owner rework now resets proposed task states to `In progress` in the same transaction as the complaint status, notifies affected task assignees, and retains Owner supervisory task/ownership controls. The API and read model block direct Owner resolution proposals when delegated tasks exist. Workspace build passes; tests were not run.

Resolver and role identity display (2026-11-20): Authorized complaint readers now receive Owner and Assigned Resolver names, component titles, and member roles in complaint lists, the case overview, ownership/task panels, and remarks. Complainer/co-signer names and student titles remain subject to the separate identity access check. Timeline events remain role-only. Workspace build passes; tests were not run.

## In Progress
**Analytics export extension (2026-12-16):** Blueprint confirmed for both CSV and PDF, a fresh server-authorized snapshot per download, current component-filter scope, and every aggregate section. Built the fictional analytics preview and restored its missing dev-only HTML entry. After the person requested one download button with two options, replaced paired controls with a disclosure offering CSV and PDF. The web build and `git diff --check` pass. Awaiting person visual acceptance of the revised UI before connecting the live route or API. No database or production changes.

## Completed This Session
**CCM complaint navigation (2026-12-16):** CCM visits to `/complaints` and its case-detail paths now redirect to `/ccm/queue` before complaint list or detail content loads. Other roles retain their existing complaint routes. Web build and diff check passed; no browser check was run.

**Inactive login feedback (2026-12-15):** Correct credentials for an inactive account now return `403 ACCOUNT_INACTIVE` and the existing login alert displays “Your account is inactive. Please wait for an Admin to activate it.” Incorrect passwords and unknown emails retain the generic error. Authentication remains blocked until Admin activation. Updated the existing registration regression's expected inactive-login status. No database changes. API TypeScript build and diff check pass. Tests were not run for this change.

**Admin signup notifications (2026-12-15):** New student registration and one in-app notice per active Admin now commit atomically. Repeated signup attempts do not notify. The notice has no complaint reference or account identity, reuses unread/read controls, and links to Admin Users & access. No schema migration or production operation. Verification: full production build, API rebuild and diff check pass; all 104 shared tests pass. The 72 other compiled API checks passed in the full run; the expanded registration check passed after fixing its HTTP helper to await full response bodies before issuing another session request. Final compiled registration regression verifies active-Admin fan-out, inactive/non-Admin exclusion, no duplicate notices, strict response privacy, recipient-only read actions, notification-failure rollback, and registration with no active Admin. Synthetic browser checks pass at 320px and 1440px for notice text/link, absence of account identity in the notice, no horizontal overflow, mark-read and navigation to Users & access, with no browser exceptions. Desktop/mobile screenshots inspected; existing row styles captured in the UI registry. The temporary local PostgreSQL container was removed after verification.

**Approved Student self-sign-up addition (2026-12-15):** Added public `/signup` for name, exact `c` + six-digit `@ugrad.iiuc.ac.bd` address, and password. The API validates the shared strict schema, hashes passwords with Argon2id, creates inactive base-role accounts without affiliations or memberships until an active Admin activates them, and returns a generic response for duplicate addresses. Signup is CSRF-protected and rate-limited by IP/email. Email verification was explicitly skipped. All roles now use `ugrad.iiuc.ac.bd` in configuration, validation, placeholders, seed source and test fixtures. Signup completion asks students to wait for Admin activation. Existing database records are unchanged. No schema migration or production operation. Verification: full production build and diff check pass; 103 shared tests and 73 compiled API tests pass with zero skips against a temporary local PostgreSQL container. The activation regression covers inactive signup, strict payload/CSRF checks, blocked login before approval, anonymous/non-Admin activation denial, Admin activation, successful login after approval, and duplicate-signup preservation of password and activation status. Browser visual verification was not run for this copy/domain update. The temporary test container was removed after verification.

**Feature 20 Analytics:** Person confirmed the UI and API integration is complete. `/analytics` now uses aggregate-only server reads with current membership authorization, strict shared contracts, account-scoped cancellable queries, and loading/error/retry/access states that hide cached figures and scope metadata. All-time component medians, pooled monthly medians, current workload and separate merged/co-signer recurrence counts match the approved calculations. Shared suite: 103 pass; full compiled API suite: 72 pass, zero skips; live browser → API → database: 24 checks pass. Production build and diff check pass. No production database changes or deployment.

**Feature 19 Public Dashboard:** Implementation and UI confirmed. Replaced fixtures with a login-required sanitized API read, filters, server-derived Owner permission, and CSRF-protected permanent removal. Added strict shared response validation, a transactional role-only timeline event, and a database trigger that forbids re-enabling public visibility. The database-backed integration test now passes: it verifies the exact public response fields exclude participant and Owner user IDs, names, and emails; equivalent named and anonymous complaints have identical public representations; opted-out complaints are absent; and permanent removal cannot be reversed. API build and `git diff --check` pass.

**2026-12-17 Public description percentage extension:** Added a persistent Admin-only global 25%/33%/50%/Custom (1–100%) control, server-calculated Unicode grapheme excerpt, and an updated public response that carries the effective percentage. The setting applies to all opted-in complaints at read time, including existing cases; 100% exposes the full submitted description. The submission opt-in and public notices now disclose this explicitly. Added an Admin route with a fictional card preview and token-based responsive styling. Production workspace build and `git diff --check` passed. Static representative Admin and public screens were inspected at 390px and 1440px; authenticated browser acceptance and database migration have not been run against a live environment.

## Up Next
- [x] **01** Monorepo, Shared Package and App Shell — complete
- [x] **02** Database, Seed and Authentication — complete
- [x] **03** Submit Form — Full UI
- [x] **04** Submit Complaint — Logic
- [x] **05** Dashboard, Complaint List and Case Detail — Full UI — complete
- [x] **06** Dashboard, Complaint List and Case Detail — Logic — complete
- [x] **07** Triage and Resolution — Full UI — complete
- [x] **08** Triage and Resolution — Logic — complete
- [x] **09** Delegation, Forward, Escalate and Share — Full UI — complete
- [x] **10** Ownership Changes — Logic — complete
- [x] **11** CCM Queue and Merging — Full UI — complete
- [x] **12** CCM Queue and Merging — Logic — complete
- [x] **13** Identity Reveal — Choose, Change and Reset — complete
- [x] **17** Notifications and Overdue Detection — API-backed in-app center, atomic action notices, and local hourly overdue job complete. Email delivery, retries, and production scheduling deferred.
- [x] **20** Analytics — complete; live aggregates and access/numeric acceptance verified
- [ ] **21** Hardening and Final Audit — next; not started

Feature 06 — Done when:
- [x] Access policy tests cover Complainer, Viewer, Assigned Resolver, Owner, CCM, Admin, identity grant, and unrelated-user denial
- [x] Admin is denied with 403 by all complaint content services before database access
- [x] Strict response-schema tests reject actor IDs, complainer identity in complaint lists, and names/actor IDs in timeline events
- [x] Identity audit entry tests prove one row per returned participant; identity is available only to the participant or authorized resolver

Implementation note (2026-11-19): Added server-derived complaint access, role-scoped dashboard/list/detail APIs, filters and pagination, sanitized timeline projections, a separate identity endpoint with transactional audit writes, and short-lived permission-checked attachment downloads. Connected dashboard, complaint list, and detail views through TanStack Query; query caches clear when the account changes. Added access, Admin-denial, identity-audit, and response privacy tests. `npm test` and `npm run build` pass.

## Blocked
None.

---

## Feature Checklist

Tick each *Done when* line only when it is proven (test passing, or visuals confirmed by the person).

### Phase 1 — Foundation and App Shell

**01 Monorepo, Shared Package and App Shell** — UI + logic
- [x] `npm run dev` at the repo root starts web and api (Vite and API startup observed)
- [x] Every route opens for allowed roles and redirects for others (mock auth) — 50 browser assertions passed across all five roles
- [x] Sidebar behavior verified for each role in the dev role switcher — all five role menus and switcher passed browser checks
- [x] `packages/shared` tests pass for each priority → due date value and every transition-table row (70 tests pass, including valid and invalid transition cases)
- [x] `ui-tokens.md` applied as CSS variables, no hex values or raw color classes in components
- [x] Person confirmed the visuals (2026-11-18)

**02 Database, Seed and Authentication** — logic + login UI
- [x] Schema and migration cover the planned data model, indexes, and database invariants
- [x] Idempotent seed uses an environment-provided password
- [x] Login visuals confirmed; authenticated shell removes the mock role switcher and includes logout
- [x] Workspace production build and seed-script TypeScript check pass
- [x] Each seeded user type logs in and lands on `/dashboard` (all five user types authenticated; frontend routes to the dashboard)
- [x] Protected API returns 401 logged out and 403 for the wrong role, regardless of frontend guards
- [x] Database rejects Admin as component member, component member as Admin, and a second `senior_resolver` in one component
- [x] Seed script is idempotent, passwords come from an environment variable
- [x] Dev role switcher removed, logout returns to `/`

### Phase 2 — Submit and Track

**03 Submit Form — Full UI**
- [x] Every validation and branch state visible with mock data
- [x] Page is responsive
- [x] Person confirmed the visuals (2026-11-19)

Implementation note (2026-11-19): Built `web/src/pages/SubmitComplaintPage.tsx` and connected it to the protected `/submit` route. The form includes category/component branches, description and priority hint, attachment checks and removable list, named/anonymous branches, identity acknowledgment and resolver choice, public opt-in, already-raised flag, disabled AI panel, valid-submit gating, and mock success feedback. The person confirmed the visuals.

**04 Submit Complaint — Logic**
- [x] Student can submit end to end with attachments and lands on the new case route
- [x] Tests: component outside affiliation rejected, 6th attachment rejected, oversize or wrong-type file rejected, Not sure → CCM ownership, anonymous grant created, another user's attachments rejected
- [x] Orphan job removes an unlinked upload older than 24 hours

Implementation note (2026-11-19): Added Neon S3 upload URL generation and HeadObject verification, affiliation-validated component/resolver APIs, transactional complaint/participant/grant/attachment/timeline creation, first-owner or CCM routing, in-app notifications, and hourly orphan cleanup. Connected the form to the APIs and new complaint route. Shared tests and production build pass. End-to-end acceptance checks passed against a temporary Neon child branch. The private `complaint-attachments` bucket was verified on the production branch with a text upload/list/readback proof; its CORS allows the configured web origin to PUT files. No credentials are stored in tracked files.

**05 Dashboard, Complaint List and Case Detail — Full UI**
- [x] Every status from the Fixed Definitions renders correctly
- [x] Each role sees the right action bar
- [x] Person confirmed the visuals (2026-11-19)

Implementation note (2026-11-19): Added role-specific dashboard summaries, a searchable and filterable case list, and a detailed mock case view with timeline, tasks, remarks, resolution, attachments, and role-specific action previews. The detail page previews every shared status and complaint role; only the Chosen resolver state displays the mock identity, while Admin preview hides complaint content. Visuals confirmed.

**06 Dashboard, Complaint List and Case Detail — Logic**
- [x] Access-matrix tests pass for Complainer, Viewer, Assigned Resolver, Owner, CCM, Admin
- [x] Admin gets 403 on any complaint content route
- [x] Test scans API responses and finds no `actor_id` or complainer identity in lists; timeline actors remain role-only
- [x] Identity read by the granted resolver writes exactly one audit row, no other role can read it

### Phase 3 — Resolver Workflow

**07 Triage and Resolution — Full UI**
- [x] Every row of the transition table has a visible control for the right mock role and none for the wrong ones
- [x] Person confirmed the visuals (2026-11-19)

Implementation note (2026-11-19): Added a protected `/workflow-preview` page with a local sample case, complaint-role and status switchers, transition controls generated from shared rules, action-specific fields and validation, local due-date updates, an in-progress remark form, and an in-browser preview timeline. Expanded Feature 07 to cover every shared transition per the person's direction. No API calls are made by preview actions. The person confirmed the visuals.

**08 Triage and Resolution — Logic**
- [x] Person confirmed the workflow in the UI (2026-11-19)
- [x] API tests cover each Feature 08 transition role, invalid and wrong-role responses, Needs-info resume, and priority-required validation after reopen/appeal
- [x] Timeline entries are append-only (database trigger rejects update and delete)

Implementation note (2026-11-19): Added shared request/response schemas, server-derived transition actions, transactional transition and remark endpoints, due-date and outcome updates, timeline and analytics events, and post-commit notifications. Connected the live complaint detail action/remark forms and task selection to the API; removed `/workflow-preview`. Delegation (`Triaged → Assigned`) remains deferred to Feature 10 per the person's direction. `npm test` and `npm run build` pass. The person confirmed the workflow in the UI.

**09 Delegation, Forward, Escalate and Share — Full UI**
- [x] All three ownership paths and both previous-owner states visible with mock data
- [x] Person confirmed the visuals (2026-11-19)

Implementation note (2026-11-19): Added local-only Delegate, Reassign task, Forward, Escalate, and Share + Subtasks dialogs, task status/assignee controls, derived complaint status, timeline preview, top-of-hierarchy escalation disable state, and previous-owner views. No API calls are made by these controls. The person confirmed the visuals and requested narrower action buttons; buttons now wrap within the card at mobile widths. Fixed the previous-owner preview toggle overflowing narrow cards by overriding its icon-sized button dimensions and stacking it below its label on small screens. Production build passed before this CSS adjustment.

**10 Ownership Changes — Logic**
- [x] Access tests: zero access after forward, Read only after escalation, Share = read all / write own task only
- [x] Escalating at the top returns 409
- [x] Forward, escalate, share each append a timeline event and notify the new owner and complainer

Implementation note (2026-11-19): Added server-authorized delegate, reassign, forward, escalate, and share services; explicit-rule-only delegation; transaction-scoped task, ownership, viewer, timeline, and analytics updates; anonymous grant reset; post-commit notifications; and live complaint-detail controls driven by authorized component options. Database-backed tests cover access after ownership changes, task-scoped writes, delegation rules, escalation at the top, timeline events, notifications, and anonymous grant reset. `npm test` and `npm run build` pass.

### Phase 4 — CCM, Merging and Anonymity

**11 CCM Queue and Merging — Full UI**
- [x] Queue, forward, merge, and reject states visible with mock data
- [x] AI routing placeholder hidden (feature-flagged off, not built)
- [x] Person confirmed the visuals (2026-11-21)

Implementation note (2026-11-21): Added the role-gated `/ccm/queue` mock UI with a selectable case list, already-raised badges, co-signer counts, case details, priority and due-date preview, forwarding to Academic or Administration components, cross-component merge candidate review, rejection reason, and local action feedback. Per the person's direction, merge UI is limited to the CCM queue; the non-CCM Owner merge preview was removed, and the merged-case detail display is deferred to Feature 12. CCM actions are local previews; Feature 12 connects them to the API. The AI routing placeholder remains hidden while the feature is off. The web production build passes. The person confirmed the visuals (2026-11-21).

**12 CCM Queue and Merging — Logic**
- [x] Not sure case goes student → CCM → component owner end to end
- [x] Tests: CCM keeps only non-content metadata after forwarding, `original_component_id` never changes after first set, merge adds a co-signer, merged cases count as not overdue

Implementation note (2026-11-21): Connected `/ccm/queue` to the CCM-only API, including queue data, component options, merge candidates, priority and due-date triage, forwarding, more-information requests, rejection, and merge actions. Forwarding sets `original_component_id` only once and exposes a strict routing/status metadata projection to CCM after ownership transfers. Merge preserves duplicate history, links the survivor, adds a flagged complainer as an anonymous-aware co-signer with a pending reveal grant when needed, and treats merged cases as not overdue. Added `complaint_routed` and `duplicate_flagged` analytics events. API integration coverage verifies submission through CCM routing, metadata-only access, repeated routing, co-signing, more-info resumption, Owner merge, and overdue handling. `npm test` and `npm run build` pass.

2026-11-22 Feature 12 merge visibility follow-up: The survivor keeps its Owner. Merges add a timeline event to both complaints. The permission-checked survivor view shows duplicate readers the tracking ID, status, Owner role/title, component and status for each task, and the resolution message when present. Assignees, due dates, remarks, rejection reason, description, attachments, timeline, and complainer identity remain hidden. The notification list, unread badge, and Feature 12 triage/merge alerts are deferred to Feature 17 in Phase 7; existing notification records and workflow writes from earlier features remain in place until then. Production builds passed before the task-status update; no tests or builds were run for the resolution-message update.

2026-11-29 Feature 12 non-CCM Owner merge UI: Added a merge action to the complaint detail action panel for the current Owner, a same-component candidate endpoint with search and cursor pagination, and a confirmation dialog matching the CCM candidate picker. The existing transactional merge service remains responsible for status changes, timeline entries, and flagged complainer co-signing. Merge UI notifications remain deferred to Feature 17.

2026-11-29 Feature 12 merge transition consistency: Removed `Merged (duplicate)` from the generic shared transition table. Duplicate merging is documented and tested as a dedicated operation so shared transition checks and API authorization agree.

2026-11-29 Already-raised Owner visibility: Complaint list and detail read models now include the flag, and authorized complaint views display a warning badge/callout. Added response-schema and ownership integration coverage.

2026-11-29 Co-signer visibility: Complaint list and detail responses include aggregate co-signer counts. The list shows a co-signer pill when the count is positive; case detail always shows the count beside People on this case. Participant identities remain gated by the existing audited access path.

2026-11-29 Merge survivor protection: Once a complaint has absorbed duplicates, the Owner or CCM cannot later merge it away. The transactional merge API and source-candidate endpoints reject protected complaints; Owner and CCM views explain the protected state. Protected survivors remain valid targets for additional duplicate merges.

**13 Identity Reveal — Choose, Change and Reset** — UI + logic
- [x] Tests prove only the granted resolver (including an explicitly selected Owner) sees anonymous identity; other resolvers, CCM, and Admin are denied. Current detail/list response schemas exclude unauthorized identity and reveal analytics contain no identity properties.
- [x] Forward, escalation, and Share + Subtasks reset every anonymous participant's grant to `pending`; appeal coverage follows Feature 14.
- [x] Resolver work and delegation are blocked while any anonymous participant has no active grant.
- [x] Second active grant for one participant rejected by the database.
- [x] Person confirmed the visuals (2026-11-29)

Implementation note (2026-11-29): Added participant-only grant selection and replacement, per-participant grant state on detail, active resolver choices from all task components (or the routed component before tasks exist), audited resolver identity display, and transactional grant replacement. Anonymous co-signer grants now reset and receive reselection prompts on forward, escalation, and Share + Subtasks. Pending grants block delegation and resolver work while triage, routing, and assignment remain available. Added database-backed privacy assertions for the explicitly selected Owner, other resolvers, CCM and Admin, plus strict response-schema checks on actual list/detail read models. Shared/API tests, production build, and diff check pass. The person confirmed the visuals. Appeal and Admin owner-reassignment hooks remain with Features 14 and 16.

### Phase 5 — Close-out: Ratings and Feedback

**14 Ratings and Optional Written Feedback** — UI + logic
- [x] Blueprint confirmed 2026-12-14: own 1–5 score and optional written feedback for complainer/co-signers; editable while Closed without a time limit; feedback read by author/current Owner/current assigned resolvers; public average/count only on opted-in cases.
- [x] Interactive mock UI, saved/edit states, feedback visibility views and public score summaries.
- [x] Shared validation/build/responsive and keyboard verification completed.
- [x] Person confirmed the visuals before API integration (2026-12-14).
- [x] Authenticated/CSRF-protected rating API, own-participant persistence, permission-filtered reads and live UI wiring.
- [x] Integration tests cover validation, Closed-only writes, both participant kinds, own-row isolation, editing, privacy, public opt-in, anonymity and preserved workflow state.

Scope correction (2026-12-14): Reopen, appeal, and low-score appeal prompts are excluded from Feature 14. Existing workflow definitions remain deferred. Preview: `/ratings-preview.html` on the Vite dev server; fictional browser-local data only, no API calls or database writes. Public preview shows average score/count, never feedback/identities. Rating form uses the shared strict schema and a 2,000-character feedback cap. After visual confirmation, the complaint detail and public dashboard were connected to the rating APIs; the standalone preview remains isolated from production routes.

UI verification (2026-12-14): all 97 shared tests pass, including five rating validation cases covering integer bounds, optional/trimmed feedback, the length limit, unknown identity/permission fields and native-radio parsing. Browser preview: 48 checks pass across participant/co-signer/Owner/assigned resolver/other reader/public views at 320/760/1440px; covers native radio arrow keys, validation focus, save focus, edit/cancel restoration, pending controls, failed-save draft retention/retry, optional feedback, Closed-only edits (including Rejected), loading/read-error/retry, public opt-in and average/count display, empty scores, and LTR/RTL fit. No browser exceptions or API requests. Desktop, mobile, Owner and public screenshots inspected. These initial checks used synthetic UI state. Visuals were confirmed before API integration; the subsequent live checks below cover server authorization and persistence.

UI-stage checks: full shared/API/web production build and `git diff --check` pass; the existing web bundle warning above 500 KB remains. Preview URL returns HTTP 200. The standalone preview entry is absent from the production build and it does not replace the live complaint/public routes.


Live integration (2026-12-14): after visual confirmation, added the authenticated/CSRF-protected own-participant rating endpoint and a separate ratings read model. Both participant kinds can submit/edit whole scores 1–5 and optional feedback while Closed, with no time window. A complaint row lock makes the status check and participant update safe against concurrent status changes. Equal retries retain the timestamp and do not duplicate analytics; changed ratings and score-only analytics commit together. Exceptions expose safe errors without logging feedback. No new database fields or migration were needed; the existing range constraint remains authoritative.

The server returns individual submissions only to their author, the current Owner and current task assignees, with no participant identity fields. Former assignees with read-only access lose feedback access. Admin is denied before database access. Public queries aggregate average/count in one batched query for already opted-in cases, including no-ratings state; feedback and identity never enter public responses. Complaint detail uses the approved panel after Resolution; public cards use the approved score summary. Query invalidation refreshes detail/ratings/public views; late mutation responses are never inserted into an account's cache after an account switch. The legacy public test now preserves immutable timeline fixtures instead of attempting to delete them.

Final verification: 99 shared tests and all 60 compiled API tests pass with zero skips, on a disposable PostgreSQL 16 container with all eight repository migrations. Refreshed the stale compiled Prisma client using the existing prepare:vercel script. Real browser → API → database verification passes 36 checks with five actual rating POST requests: lost response after a committed save and duplicate-safe retry, saved-value reload/edit/cancel, optional feedback, case switching, Closed-only controls, author/co-signer/Owner/assignee/read-only views, anonymous labels, public opt-in/aggregate-only payloads, and no overflow at 320/760/1440px plus RTL form fit. A delayed old-account save response released after SPA logout/login never appears in the co-signer view; a MutationObserver and current-session read verify this boundary. Direct database checks confirm exactly two participant ratings and unchanged complaint status, ownership, deadlines, tasks and identity grants. Zero browser runtime exceptions. Live desktop/mobile/Owner/public screenshots inspected. Build and diff checks pass with the existing >500 KB web bundle warning. Production data and deployment were not changed.

Review: plan alignment PASS, system integrity PASS, and implemented flow readiness PASS. No blocking findings. Final web build passed after the account-switch cache change. Temporary API/frontend processes and the disposable PostgreSQL container were removed after verification; the original standalone preview server was preserved.

### Phase 6 — Administration

**15 Admin Directory and Users — Full UI**
- [x] All screens and error messages visible with mock data
- [x] Person confirmed the visuals (2026-11-30)

Implementation note (2026-11-30): Built interactive mock Admin pages for layers, components, hierarchy/rank, members, delegation rules, appeals-reviewer designation, vacant-owner metadata and reassignment, and searchable user management with role, affiliation, and active controls. Mock mutations remain in browser state across Admin page navigation and show rule-specific errors for protected changes. The Admin user table becomes labeled cards on narrow screens; phone-width browser review found and fixed app-shell horizontal overflow. No API writes were added. Web production build and diff check passed; the person confirmed the visuals.

**16 Admin Directory and Users — Done**
- [x] Tests prove Admin cannot read content or identity, cannot transition a case, cannot become a component member (service and database)
- [x] Reassigning a vacant owner works end to end, new owner sees full case history
- [x] Admin UI and API actions match the approved scope; layers are read-only and components remain manageable within them
- [x] Person confirmed Feature 16 as Done (2026-11-30)

Implementation note (2026-11-30): Replaced the Feature 15 local Admin preview with Admin-only directory and user APIs backed by Prisma. Admin can view layers and manage components, ranks, members, delegation rules, accounts, affiliations, and the appeals reviewer. Account creation accepts an initial password or generates one that is shown once; only an Argon2id hash is stored. A Senior Resolver handover promotes an existing active Resolver and transfers open cases atomically. Vacant cases are listed with metadata only and can be reassigned to an active Senior Resolver in the owner component. Both paths return cases to Triaged, clear active tasks and content viewers, retain case history, priority, and due date, reset anonymous grants, and create in-app notifications. Database-backed integration coverage passes for Admin privacy, the membership triggers, handover, vacancy recovery, history access, identity reset, and password hashing. Shared/API tests and production build pass against a disposable local PostgreSQL database. Feature 16 is confirmed Done by the person (2026-11-30).

Follow-up (2026-11-30): Removed layer creation from the Admin directory and removed the API endpoint that created layers. Components can still be added to existing layers. This keeps the directory aligned with the fixed Academic, Administration, and Not sure submission categories.

Follow-up (2026-11-30): Removed layer deletion from the Admin directory and API.

Follow-up (2026-11-30): Removed layer editing from the Admin directory and API. Layers are now read-only in Admin; components can still be managed within them.

### Phase 7 — Notifications, AI, Public View and Analytics

**17 Notifications and Overdue Detection** — UI + logic
- [x] Mock Notifications page and unread badge built and visually reviewed; person confirmed the visuals
- [x] Running the overdue job twice notifies once; a recomputed due date can notify again
- [x] Existing in-app notification writes moved into `services/notifications.ts` and share the triggering action transaction
- [x] Submission, status changes (including CCM triage), delegation, task reassignment, forward, escalation, Share + Subtasks, identity re-selection, Admin Owner reassignment, merge, and overdue actions create notices
- [x] Merge alerts reach duplicate and survivor participants, Owners, and assigned resolvers; notices carry only tracking ID and current status metadata, with current access enforced on case open
- [x] Email delivery, email preferences, retries, and production scheduler deferred by the person; local hourly scheduler only
- [x] Shared/API tests and production build pass; `git diff --check` passes

Implementation note (2026-11-30): Replaced the approved mock list with authenticated notification APIs, unread badge polling, per-item and bulk read actions, strict status-only response schemas, and transaction-scoped notices across existing case actions. Added a local hourly job that deduplicates by complaint and due date and notifies the current Owner. Integration coverage verifies merge alerts, repeated overdue runs, and re-notification after a due-date change. Shared suite: 79 tests pass; API suite: 8 test files pass; production build passes. The web bundle reports the existing-size warning above 500 KB.

**18 AI Writing Assistant** — UI + logic
- [x] Mocked Gemini test proves only the complaint body and writing instructions are sent; identity and routing fields are absent
- [x] Form submits normally when AI is disabled or errors
- [x] Gemini API key exists only in `/api`
- [x] Person confirmed the visuals

Implementation note (2026-11-30): Added a student-only Gemini API with strict shared schemas, CSRF protection, a disabled-by-default feature flag, explicit data-sharing configuration guard, per-student daily limits and concurrent-call caps, bounded retries, request timeout/abort, schema-checked JSON output, metadata-only logging and typed analytics. Only the complaint body is Gemini user content; no identity or routing fields reach the provider. The live UI requests suggestions after persistent browser disclosure scoped to the signed-in student, supports rewrite accept/edit/dismiss and advisory missing-detail/anonymity guidance, and remains usable when disabled or unavailable. Gemini tests use an injected mock; no provider calls occur in tests. Shared suite (79 tests), API suite, production builds and diff check pass. The visual panel was confirmed before API integration.

Feature 18 startup follow-up (2026-11-30): Fixed the API listen callback to report bind failures and exit with code 1 instead of printing a false success message and exiting cleanly. Removed a duplicate local API process occupying port 4000. API build passes; live startup remains running and returns HTTP 200 from health; a duplicate launch reports EADDRINUSE and exits with code 1.

Feature 18 provider recovery follow-up (2026-11-30): Increased the shared Gemini request deadline from 12 to 30 seconds and transient-error retry delays to roughly 1 and 2 seconds with jitter (three attempts maximum). Logs now distinguish timeout from provider HTTP failure and include only numeric provider status, never error messages or complaint text. Backoff removes abort listeners when complete and handles an already-aborted signal. Targeted AI tests, API build, and diff check pass. A live fictional-text request still timed out at 30 seconds; provider availability remains unresolved.

Feature 18 provider diagnostics follow-up (2026-11-30): Compared `gemini-3.7-flash` and `gemini-3.8-flash` with one live synthetic-text request each, SDK retries disabled for the comparison and a 30-second deadline. Both returned HTTP 503 (about 1.8s and 8.0s respectively), so the configured model was retained. The integration now reports its model and actual attempt count to the service through a local callback; success/failure logs include `model` and `attempt_count` without provider messages, prompts, or output. An already-aborted request starts no provider call. Provider availability remains unresolved; this change adds diagnosis, not an availability guarantee. API TypeScript build and all six compiled AI service tests pass. A separate SDK-fetch mock check verifies exhausted 503 retries (three calls), successful retry, no retry for 400, no call after abort, and the synthetic-text payload boundary. Diff check passes.

Feature 18 approved model recovery (2026-12-15): Reproduced `gemini-3.8-flash` HTTP 503 after three attempts in 16.3 seconds; a minimal request also returned HTTP 504. A comparison through the existing service succeeded with `gemini-2.5-flash`, and the user approved that model change. Updated the validated default, environment template, architecture/library documentation, and disclosure copy. The local environment override already names `gemini-2.5-flash`. Disclosure acknowledgment is now version 2, requiring a fresh acknowledgment per student. Full workspace build and the targeted AI test command pass. Live service checks using fictional text and disabled analytics writes returned `available: true` for rewrite, missing details, and anonymity guidance on their first attempts (about 2.2, 1.1, and 1.3 seconds); no provider text or credentials were logged. An isolated browser preview with mocked authentication/provider responses verified the named model, renewed acknowledgment, no request before consent, and desktop/390px layout without overflow. Full authenticated browser verification stopped at HTTP 401 from the existing Sample Student login. No production deployment was performed.

**19 Public Dashboard** — UI + logic
- [x] Database-backed tests: no identity or owner user fields, anonymous indistinguishable from named, opted-out never appear
- [x] Logged-out public dashboard request rejected
- [x] Person confirmed the visuals

**20 Analytics** — UI + logic
- [x] Blueprint confirmed: closure-month trend, Resolved/Rejected duration, current-component single attribution, current membership scope without hierarchy inheritance, CCM/Admin global scope, separate duplicate/co-signer proxies.
- [x] Full mock dashboard with component filtering, summary cards, Recharts monthly medians and sample counts, component medians, workload, recurrence grouping, accessible monthly data and calculation disclosures.
- [x] Loading/error/retry/empty/unauthorized states and existing role-gated route; the live container hides cached figures and scope metadata during refresh and after errors.
- [x] Authenticated strict aggregate endpoint and safe SQL queries within one Repeatable Read snapshot; no migrations or complaint/event writes.
- [x] API-backed component filter, account-scoped cancellable reads, and refetch on mount/focus/every 60 seconds.
- [x] Full production build, final web build, and diff check; browser checks cover sample calculations, filters, keyboard, narrow widths, missing data and RTL.
- [x] Numbers match a hand-calculated seed scenario
- [x] A resolver cannot see another component's data
- [x] Person confirmed the visuals before API integration (2026-12-14)

Analytics export addition (2026-12-16): The person accepted the revised one-button CSV/PDF screen and authorized API integration. Added a fresh, authenticated `/api/v1/analytics/export/:format` read with the existing strict component filter and Repeatable Read aggregate service. Both attachments include timestamp, selected scope, summary, all 12 monthly buckets, component workload/turn-around, and recurring counts by component and category; no case rows or identities. CSV escapes spreadsheet formulas; the paginated PDF embeds Latin/Bengali fonts and includes a compact trend chart plus the full numeric table. The API build copies font assets to `dist` for deployment. Web downloads use a cancellable request and show pending/success/error status. API and web builds pass; export unit tests and 13 Analytics integration checks pass against disposable local PostgreSQL. A live browser session downloaded and checked both formats from the authenticated page. Large-table PDF generation (200 component and 600 recurring rows) completed with pagination. No production deployment was performed.

UI-stage verification (2026-12-14): 65 standalone browser checks pass with fictional browser-local data, no API calls and no runtime exceptions. Covers all role previews, component filters and reset, category grouping, CSE's independently calculated 4 open / 1 overdue / 5-day average age / 6.75-day median over 30 closures (displayed 6.8), monthly closure sample counts, missing-month gaps, natural empty and no-open-case states, loading/error/retry, native radio/keyboard chart interaction, accessible mobile table semantics, expanded disclosures and text, LTR/RTL and no overflow at 320/560/760/1024/1440px. Checked 720px equivalent reflow; native browser 200% zoom and actual translated locales are not verified. Desktop/mobile screenshots inspected. A narrow-screen component-label width issue found during visual inspection was corrected before the final web build. The existing >500 KB initial web bundle warning remains; Analytics is split into its own ~396 KB JS chunk. Live acceptance was completed in the integration stage below.

Final shell verification: 21 additional checks pass using intercepted synthetic authentication/unread-count responses, with no live backend or write requests. Admin/CCM/Owner/Assigned Resolver workspace layouts fit 320/760/1440px, the mobile label fix is confirmed, Student is redirected away and logged-out access returns to login. No runtime exceptions. Settled desktop and mobile workload/recurrence screenshots inspected; wait for SVG layout before capturing charts. The full production build and final web build pass, and both standalone preview HTML files are excluded from the production output. Test harnesses/results/screenshots are under `/tmp/cmp3-analytics-*`; the dev-only preview is available at `/analytics-preview.html` while Vite is running.

Integration verification (2026-12-14): 103 shared tests and the entire compiled API suite (72 tests, zero skips) pass against disposable local PostgreSQL. The dedicated Analytics test contributes 12 passing checks, with hand-calculated A = 4 open / 1 overdue / 60-hour average age / 8-hour median over 4 closures, and global = 6 open / 3 overdue / 100-hour average age / pooled 10-hour median over 5 closures at a frozen snapshot. Covers strict deadline equality, no-deadline and reopened cases, Resolved/Rejected and historical closures, Dhaka month boundaries, 12-month gaps, forwarding/current-component attribution, shared task exclusion, and separate 2-merge/3-co-signer counts without multiplication. Role checks cover Owner, Resolver, multiple memberships, parent-only membership, former viewers, Student, CCM, Admin, disabled users and membership removal. Unknown/out-of-scope components share a 403; query extras/arrays are rejected; real storage failures expose a safe 503. Response allowlists and canary tests exclude case content, identities, feedback and case IDs, while Admin remains denied complaint content. Read-only checks preserve complaint/participant rows and event/audit/notification counts. The aggregate test creates and drops its own generated local database so other suites' append-only fixtures cannot change expected totals.

Live browser verification: 24 checks pass with real UI login, local API and disposable database fixtures; no mocked analytics payloads or production resources. Verifies global/component/unrouted/empty data, exact median and recurrence values, Owner/Resolver/CCM access, Student redirect plus independent API denial, real pending states, simulated network loss and retry, delayed CCM response delivery after SPA logout/login, and membership revocation after cached data. Revocation removes figures and scope metadata. No complaint/event/audit/notification writes and zero runtime exceptions. Layout fits 320/760/1440px and RTL at 320px. Settled desktop and mobile screenshots inspected. Evidence: `/tmp/cmp3-analytics-live-results.json`, `/tmp/cmp3-analytics-live-*.png`, `/tmp/cmp3-analytics-full-api-results.txt`, `/tmp/cmp3-analytics-final-shared-results.txt`, `/tmp/cmp3-analytics-final-build.txt`. Temporary API/frontend servers and the disposable database container are removed after verification. No production changes or deployment. Native browser zoom and actual translated locales retain the UI-stage limitations above.

Review: plan alignment PASS; system integrity PASS; feature readiness PASS, with no blocking findings. Imprinted live snapshot and access/error/cache-visibility patterns into `ui-registry.md`. Full production build and diff check pass. Analytics is lazy-loaded (~394 KB JS); the pre-existing >500 KB initial bundle warning remains for hardening.

### Phase 8 — Hardening

**21 Hardening and Final Audit**
- [ ] Every success criterion in `project-overview.md` maps to a passing test or audit check
- [ ] Invariants audit script passes (no hardcoded statuses/roles/priorities, no `VITE_` secrets, no Prisma in routes or components, no hex or raw color classes, no `actor_id` in responses)
- [ ] Responsive pass at phone, tablet, desktop, with loading, empty, and error states everywhere
- [ ] Playwright smoke test (submit, resolve, results/appeal) passes from a fresh database
- [ ] README covers setup, environment variables, seeding, test commands

---

## Phase Summary

| Phase | Name | Features | Done |
|-------|------|----------|------|
| 1 | Foundation and App Shell | 01–02 | 2 / 2 |
| 2 | Submit and Track | 03–06 | 4 / 4 |
| 3 | Resolver Workflow | 07–10 | 4 / 4 |
| 4 | CCM, Merging and Anonymity | 11–13 | 3 / 3 |
| 5 | Close-out: Ratings and Feedback | 14 | 1 / 1 |
| 6 | Administration | 15–16 | 2 / 2 |
| 7 | Notifications, AI, Public View and Analytics | 17–20 | 4 / 4 |
| 8 | Hardening | 21 | 0 / 1 |
| **Total** | | | **20 / 21** |

---

## Known Issues
- The production database schema was left unchanged. Deploy migration `20261119120000_attachment_rejected_status` before running this code against production; it was applied and the acceptance flow passed on the disposable `feature-04-submit` branch.

---

## Open Assumptions (confirm with the person before or when the feature is reached)

- **14 resolved 2026-12-14** Complainer and co-signers may rate/edit while Closed, without a time limit. Optional written feedback is visible to its author, current Owner and current assigned resolvers; opted-in public complaints show average score/count only. Reopen/appeal are excluded.
- **15** "Vacant owner" tab lives on `/admin/components`
- **18** AI disclosure acknowledgment is remembered in the browser. `AI_ASSIST_ENABLED` env switch exists so the workflow runs with AI off
- **20 resolved 2026-12-14** Recharts; separate merged-duplicate/co-signer proxies; current-component single attribution; active resolver memberships without hierarchy inheritance, CCM/Admin global; closure-month medians including Resolved/Rejected, latest 12 months in Asia/Dhaka; mock UI visual confirmation precedes API integration.
- **21** Playwright for the end-to-end smoke test

---

## Decisions Made

- **2026-12-14** — Feature 20 blueprint confirmed. Complaint counts belong once to the current component; shared tasks do not duplicate totals. Resolver/Owner analytics scope uses current resolver memberships with no parent/child inheritance; CCM/Admin see all and an unrouted bucket. Turn-around includes Resolved and Rejected closures, groups by closure month in Asia/Dhaka, shows sample counts and excludes merges. Latest 12-month trend includes a partial current month; all-time component/recurrence summaries and current workload. Recurrence shows overlapping merged/co-signer counts separately by survivor component/category. Build mock UI and obtain person visual confirmation before API integration.

- **2026-12-14** — Feature 14 is ratings and optional written feedback only. Complainer/co-signers may edit their own submissions while Closed without a time limit. Feedback is read by author/current Owner/current assignees; opted-in public cases show average/count only. Reopen, appeal and low-rating prompts are excluded. Visuals confirmed before integration.

- **2026-12-04** — Staff Custom priority uses whole days >= 0 plus hours 0–23, totaling at least 1 hour, from saving including weekends; durations above 30 days are allowed. It applies to Owner/CCM triage and direct/delegated reopen/appeal resumption. Student hints keep the four presets.
[Log important decisions here so the agent doesn't re-debate them.]

- **2026-11-06** — Every screen is built as a full-page mock-data UI and visually confirmed before its logic is written. There are no invisible backend phases.
- **2026-11-06** — Stack: npm workspaces monorepo with `/web` (React, Vite, TypeScript strict, React Router, Tailwind, shadcn/ui), `/api` (Express, TypeScript strict), `packages/shared` (Vitest, zod). Prisma + PostgreSQL, Passport local auth with PostgreSQL-backed sessions.
- **2026-11-06** — All domain rules live in `packages/shared` (`enums.ts`, `rules.ts`, `schemas.ts`) and are imported, never duplicated.
- **2026-11-06** — Admin never gets complaint content or anonymous identity. Enforced in services and by database constraints.
- **2026-11-06** — Ownership changes: Forward = previous owner loses all access. Escalate = previous owner keeps Read only. Share = highest `rank_level` becomes overall owner (tie → 409).
- **2026-11-06** — Notifications: in-app always, email via Resend only after commit, bodies contain tracking ID, status line, and link only.
- **2026-11-06** — Deferred, not in this plan: AI routing suggestions at CCM, duplicate-match hints, SMS/push.
- **2026-11-19** — Feature 04: university-level Academic components have no parent and no children; orphan attachment cleanup runs hourly via `node-cron`.
- **2026-11-19** — Feature 06: list scope comes from the signed-in user's complaint relationships; identity is read through a separate audited detail request; an active identity grant provides read-only case access to the chosen resolver. TanStack Query owns browser server state, and its cache clears when the account changes.
- **2026-11-19** — Feature 10: delegation and task reassignment require an explicit matching `delegation_rules` row. Share assigns each component's Senior Resolver to its task; the highest-ranked involved Senior Resolver owns the complaint. Forward and escalation revoke former shared viewers and task assignees; escalation retains read-only access only for the previous Owner.
- **2026-11-21** — Feature 11 UI: merge controls are limited to the CCM queue; merged-case detail display is deferred to Feature 12. No Academic or Administration Owner merge preview.
- **2026-11-29** — Feature 12 follow-up: same-component duplicate merge controls are available to non-CCM Owners from complaint detail; CCM retains cross-component merging.
- **2026-11-30** — Feature 17: in-app notification writes are atomic with case actions; old notices stay in history while case opening checks current access. Only a local hourly overdue scheduler is included. Email work and production scheduling are deferred.

---

## Session Notes

**2026-12-04 — Custom priority and flexible deadlines**
- Implemented the confirmed staff-only fifth priority, Custom, in Owner and CCM triage, direct reopen/appeal resumption, and resumed delegation. The shared form reveals Days/Hours, validates whole days >= 0 and hours 0–23 with a minimum total of 1 hour, allows durations above 30 days, and previews the deadline continuously from saving (including weekends). Student hints retain the four presets.
- Shared request schemas, Prisma enum and nullable duration fields, and two reviewed migrations support the change. Database constraints require duration and a deadline for Custom, clear duration for presets, and reject Custom hints. Server-derived access remains authoritative; unrelated participants and Assigned Resolvers cannot inject priority changes through transition requests.
- All explicit resumption priorities create fresh deadlines, including unchanged priority labels. Custom-to-Custom edits are recorded with old/new due dates in timeline notes. Routing and ownership changes preserve custom values; delegated task deadlines match the complaint.
- Verification: 85 shared tests and 33 API tests pass against a disposable local PostgreSQL database, with no skipped API tests. Both new migrations apply cleanly and direct constraint checks pass. Full production build and the final web build pass with the existing >500 KB bundle warning. Final browser pass: 102 checks pass with six real local synthetic saves covering Owner triage, direct reopen/appeal, resumed delegation, CCM triage and a Custom-to-Custom update. Verified keyboard order, invalid-value blocking, preset toggling, saved-value restoration, case-switch resets, and no horizontal overflow at 320, 760 and 1440px (including existing tasks), with zero browser exceptions. Direct database reads confirm the five saved complaints’ duration/deadline/history and the delegated task deadline. Desktop/mobile screenshots were inspected; repeated long-page Chromium screenshot timeouts were avoided in the final assertion pass by reusing the captured visual evidence. Initial verification used disposable databases. Production recovery (approved 2026-12-04): applied both Custom migrations to the confirmed `neondb` on endpoint `ep-winter-resonance-aoupaex1` through its direct connection. Verified both integer columns and completed migration records through the normal pooled connection; the compiled authorized complaint-detail read and strict response schema pass. A stale copied Prisma client in `api/dist/node_modules` was refreshed with the existing `prepare:vercel` script for compiled-runtime verification.
- Corrected the new priority dropdown’s accessible label and an existing task-picker minimum-width overflow exposed by resumed cases with existing tasks at 320px. Updated the architecture, product rules, build plan, and UI registry. Person visual acceptance remains pending.


**2026-12-03 — Academic submission subcategory dropdowns**
- Implemented the confirmed UI-only grouping: Academic → Core Academic / Disciplinary Body → eligible component. Core Academic defaults to the student's department when available and excludes Proctorial Body; Disciplinary Body contains only Proctorial Body.
- Existing category, component ID, server eligibility, and owner routing remain authoritative. No schema or API changes. UI grouping matches the normalized Proctorial Body name; an Admin rename will place it in Core Academic.
- Switching subcategory resets component selection and anonymous resolver/acknowledgment state. Unavailable groups explain the issue and offer Not sure / CCM routing.
- Full production build and `git diff --check` pass. Synthetic browser verification passes 29 checks at 320, 760, and 1440px, including both groups, anonymous resolver/acknowledgment resets, Administration/Not sure paths, unavailable Proctorial Body, and six captured submission payloads retaining Academic + component ID without a subcategory field. No live complaints were created. Fixed an existing hidden file-input width override that caused mobile horizontal overflow. Desktop and mobile screenshots inspected; person visual acceptance pending.

**2026-12-03 — Task-first layout refinement**
- Implemented the approved layout proposal: role-specific dashboard action, compact counts and full-width recent cases with deadlines, collapsible help, visible search with secondary filter disclosure and active count, and complaint cards when the list container becomes narrow.
- Moved complaint overview and workflow actions before long-form case content in DOM order; tasks and response forms precede the timeline. Identity notices and server-provided action permissions remain in place.
- Mobile CCM starts with the queue; selection opens review and Back to queue restores selection focus. Completing a case returns to the queue. Removed the CSS reading-order reversal.
- Added a mobile navigation scroll cue, logical direction rules for changed surfaces, and updated existing UI registry entries and obsolete navigation guidance.
- Final production build and `git diff --check` pass. Initial browser pass covered 165 synthetic-data checks across all five roles and widths 320, 560, 700, 760, 761, 900, 1024, and 1440px, including filter counts/clearing, action reading order, CCM selection/back focus, empty/error states, RTL, and 200% equivalent reflow. Expanded-text overflow findings were corrected. The final 36 focused checks pass with zero overflow and zero JavaScript exceptions across 320px, 720px reflow, and 1440px, in LTR/RTL, including open filters and the expanded secondary decision form. These checks compare against usable viewport width (excluding the desktop scrollbar); removed the body minimum width that caused horizontal scrolling at 320px. A separate final 102-check role/layout pass confirmed the ordinary layouts and action disclosures; its three expanded-text findings are covered by the corrected stress pass. Desktop dashboard and mobile dashboard/list/detail/CCM screenshots were inspected. A final two-width check verifies the 24px gap between the complaint notice and overview. Native browser 200% zoom and actual translated locales: Not verified (equivalent reflow and pseudo-localized text expansion checked). Person visual acceptance remains pending.

[Brief notes from the last few sessions: what was done, what broke, what to watch for. Newest first.]

**2026-11-19**
- Added eight stable fictional complaints to the idempotent Prisma seed, covering academic and administrative routing, CCM triage, anonymity, varied priorities, and several workflow states. The configured Neon branch is `production`, so the seed was not run against it; demo rows will be added only when pointed at a non-production database.
- Feature 05 UI complete; the person confirmed visuals. Added dashboard, complaint filters, and detail preview states; updated UI registry patterns. No tests or builds were run.
- Complaint descriptions now require at least 150 non-whitespace characters in both the web form and shared API schema.
- Complaint submission validates required details, component selection, and anonymous identity requirements inline before sending; description length is capped at 20,000 characters.
- Complaint submission now reports success (including the tracking ID) or failure with an accessible, auto-dismissing toast.
- Feature 04 complete: implemented direct Neon uploads, API validation/routing/submission, notification rows, and hourly orphan cleanup; ran 76 shared tests and a production build. Nine end-to-end acceptance checks passed on a temporary child branch. Confirmed private storage bucket and CORS, then uploaded, listed, and read back a small proof file without exposing credentials.
- Feature 03 complete: implemented the mock-data submit form, recorded its visual patterns in `context/ui-registry.md`, and received visual confirmation.

**2026-11-18**
- Feature 02 complete: PostgreSQL migration applied; 21 seeded users across 15 components; seed rerun verified idempotent; all five user types passed login/profile/logout checks; anonymous API access returned 401, wrong-role access returned 403, and admin access succeeded. Rolled-back database checks confirmed all three component/Admin invariants. Prisma migration status is up to date. Production build, seed typecheck, schema validation pass; login visuals confirmed.
- Completed browser verification for Feature 01: 50 role-route access/redirect assertions and 5 role-specific sidebar/switcher assertions passed in headless Chrome. All Feature 01 done-when checks now pass.
- Built Feature 01 with npm workspaces, shared domain enums/rules/schemas, role-aware mock web shell, and Express health endpoint.
- Resolved review findings: added ownership-change transition rows and comprehensive valid/invalid transition tests; all 70 shared tests pass.
- Added a mock role route-access matrix and completed the landing-page “See how it works” section. Production build passes.
- The person confirmed Feature 01 visuals; Feature 01 is complete.


### 2026-12-17 — CCM desktop queue collapse

- Added a desktop-only side collapse control for Awaiting review, leaving a narrow reopen rail beside the active case review. Mobile queue navigation remains unchanged.
- Refined the collapsed desktop rail to a compact notification-style icon and count badge without extra vertical content.
- Reflowed the three CCM queue summary cards to a two-column mobile grid with the third card full width, matching the dashboard.
- Replaced the CCM Forward destination dropdown with a searchable modal matching the merge picker, with grouped components and focus return to its trigger.
- Made CCM review action tabs icon-only in one mobile row while retaining accessible names and desktop labels.
- Adjusted the mobile Back to queue button spacing and tap target in the CCM review pane.
- Aligned the merged complaint notice status and owner metadata into label/value rows and allowed long survivor IDs to wrap.
- Kept merged complaint status and owner as two distinct mobile rows while allowing inline desktop groups.
- Aligned the survivor status Refresh button icon and label with a one-line 44px control.

### 2026-12-17 — Analytics collapsible cards

- Made Turn-around by component and Current workload independently collapsible on desktop and mobile, initially expanded with accessible summary controls.

### 2026-12-17 — Admin Users mobile directory

- Adjusted `/admin/users` mobile navigation: full-width search, compact filter controls, and expandable account cards showing identity, role, and status before secondary details and actions. Desktop keeps the existing table.
- Added 20-account pagination to the filtered directory and aligned search and Filters on the same row, matching the Complaints page controls.
- Kept Admin Users filter selectors in a two-column grid at narrow mobile widths.
- Kept mobile account actions in two columns and replaced their visible labels with edit and account-state icons with accessible names.
- Placed affiliation and component membership details side by side in expanded mobile account cards.
- Moved the mobile Create user action to a labeled plus icon at the right of User directory; desktop retains its heading button.
- Added matching icons to Admin Components member actions: Designate, Handover, and Edit.
- Added a pencil icon to delegation rule Edit actions.

### 2026-12-03 — Anonymized grievance spreadsheet import

- User approved deduplication, simple-English rewrites of up to 200 words per complaint, splitting unrelated issues, and approximate category/component routing; explicitly selected production and approved synthetic identity grants to current owners.
- Prepared 41 complaints (27 Academic, 14 Administration) covering all 49 nonempty source responses; excluded empty worksheet rows 5 and 15. Source-row/date mappings, grouping notes, routing confidence, and source SHA-256 are in `api/prisma/data/grievances-20261203.json`; readable translations and import instructions are in `docs/imports/grievances-20261203.md`.
- Added the explicit, additive `api/scripts/import-grievances.mjs` command, defaulting to dry-run and pinned to the approved production database. General directory/demo seeding was not invoked. One transaction creates anonymous, non-public Submitted cases, an inactive synthetic participant account, granted synthetic identity access to each current Senior Resolver, append-only provenance events, owner notices, and a separate historical-import analytics event. Priorities and deadlines remain unset. Original respondent identities, co-signers, and consent were not reconstructed.
- Production import created and verified all 41 complaints; a rerun skipped all 41. Application read-service/schema checks pass for every case across 12 owners with no pending identity selection; Admin receives 403 and an unrelated student 404. Shared suite: 79 tests pass; full production build passes with the existing web chunk-size warning. The synthetic account cannot sign in; original respondents cannot reply/rate through it, and later ownership changes retain the usual identity-reset rules. No new UI patterns or application workflow changes.
