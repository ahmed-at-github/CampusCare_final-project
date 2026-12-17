<!-- Build plan: features broken into phases with clear done criteria -->

# Build Plan

## Approved addition — Beta feedback (2026-12-04)

- UI: top-right workspace modal for all signed-in roles, Bug / Improvement / Other, required comment up to 5,000 characters, captured pathname, account email disclosure, responsive keyboard-accessible dialog. Visuals confirmed before logic.
- Logic: shared strict schemas; authenticated CSRF-protected submission; server-derived email/timestamp; durable PostgreSQL storage; duplicate-safe retries and retained drafts on failure; private backend CSV export with escaping, formula protection, owner-only permissions and no overwrite.
- Verification: shared validation, HTTP access/identity checks across all five roles, persisted records, concurrent retries, CSV pagination and file handling, browser success/error flow, keyboard and mobile fit. Production migration requires an exact confirmed target.

## Core Principle

Every screen is built first as a full-page UI with mock data and verified visually. Only then is the logic written and wired to that UI, step by step. Every feature must be visible and testable before the next one starts. There are no invisible backend phases: even the scaffolding in Feature 01 ends with something you can open in the browser.

---

## Context Files (read before every feature)

| File                    | Holds                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------- |
| `project-overview.md`   | Product rules, pages, flows, Fixed Definitions (statuses, roles, priorities, limits)        |
| `architecture.md`       | Stack, folder boundaries, data flows, database schema, invariants                           |
| `ui-tokens.md`          | colors, spacing, typography. To be provided in a later upload. Do not start UI work (Feature 01) until it exists. If it is missing, stop and ask. |

The Invariants section of `architecture.md` applies to every feature. This plan does not repeat it.

---

## Rules for the Agent

1. **One feature at a time, in order.** Do not start the next feature until the current one meets its done criteria. For UI features, stop and ask the person to confirm the visuals.
2. **UI features** use only `/web/src/mocks` and make no API calls. **Logic features** replace the mocks for that screen with `src/api` calls and delete the unused mock imports.
3. **Domain values** (statuses, roles, priorities, due-date rules, transition table, limits) are imported from `packages/shared`. Never hardcode them.
4. **Every logic feature ships automated tests** for the rules it adds. Access rules are tested per role.
5. **Ambiguity means stop and ask.** Do not invent behavior that neither context file nor this plan defines.
6. **No out-of-scope features** (see `project-overview.md`). The separately approved on-request category-hint addition is tracked below; duplicate-match hints and SMS/push remain deferred.

---

## Phase 1 — Foundation and App Shell

### 01 Monorepo, Shared Package and App Shell

Creates the monorepo, the single source of truth for domain rules, and a clickable app shell with mock users.

**UI:**

- Landing page `/` (what the system is, how it works, "Log in to submit or track a complaint" CTA) and `/login` (form only, not wired yet)
- Public navbar: Home, Login
- Authenticated layout with a role-aware sidebar following the Navigation section of `project-overview.md` (Dashboard, My Complaints / Assigned to Me / Owned by Me, Submit Complaint, CCM Queue, Public Dashboard, Analytics, Admin, Notifications)
- A titled placeholder page for every route in the Pages list, with route guards driven by mock auth
- Dev-only role switcher (Student, Assigned Resolver, Owner, CCM, Admin) that drives the mock auth state

**Logic:**

- npm workspaces monorepo with root `dev`, `build`, and `test` scripts: `/web` (React, Vite, TypeScript strict, React Router, Tailwind, shadcn/ui), `/api` (Express, TypeScript strict), `packages/shared` **(Vitest)**
- Apply `ui-tokens.md` as CSS variables. No hex values or raw color classes in components
- `packages/shared`: `enums.ts` (statuses, roles, priorities, categories), `rules.ts` (priority → due date, allowed-transitions table, attachment limits, rating range, 14-day window), `schemas.ts` (zod base schemas)
- `/web/src/mocks`: mock users per role and mock complaints covering every status
- Express skeleton with `GET /api/health` and startup validation of server-only environment variables

**Done when:**

- `npm run dev` at the repo starts web and api
- Every route opens for the roles allowed to see it and redirects for the others, using mock auth
- The sidebar matches the role chosen in the switcher
- `packages/shared` tests cover each priority → due date value and every row of the transition table (valid and invalid)

---

### 02 Database, Seed and Authentication

Adds the full database, seeded data, and real login.

**UI:**

- Login form wired to the API with error states (wrong credentials, inactive account)
- Logged-out users hitting a protected route go to `/login`, then return to the original route. After login go to `/dashboard`. After logout go to `/`
- Logout control in the layout. The dev role switcher is removed

**Logic:**

- Prisma schema for every table in `architecture.md`, plus the initial migration
- Raw SQL migration with: the two admin/member triggers, the unique index and check constraint on `identity_reveal_grants`, a partial unique index for one `senior_resolver` per component, and a partial unique index for one `is_appeals_reviewer` **(one at a time)**
- Idempotent seed script: Academic and Administration layers, Faculty → Department hierarchy, the components listed in `project-overview.md` with rank levels, members with titles and roles, one Admin, one CCM member, students with department and faculty affiliations, one appeals reviewer. Passwords come from an environment variable
- Passport local strategy, PostgreSQL-backed sessions, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/me`, auth middleware, coarse role guards, error handler, login rate limiting
- `services/analytics.ts` with an `emitEvent` helper that writes to `analytics_events` and rejects any property that looks like an identity field

**Done when:**

- Each seeded user type logs in and lands on `/dashboard`
- A protected API route returns 401 logged out and 403 for the wrong role, regardless of frontend guards
- Tests prove the database itself rejects: making an Admin a component member, making a component member an Admin, and a second `senior_resolver` in one component

---

## Phase 2 — Submit and Track

### 03 Submit Form — Full UI

Builds the whole `/submit` page with mock data. Nothing is saved yet.

**UI:**

- Category selector: Academic, Administration, Not sure
- Component selector: Academic defaults to the student's own Department and offers Faculty and university-level academic bodies; Administration lists admin components; Not sure disables it and explains CCM will route the case
- Description, priority hint (labeled as a hint only), and attachment dropzone with client-side checks (max 5 files, 10 MB each, PDF/PNG/JPG/DOCX) and a removable file list
- Named / Anonymous choice. Anonymous shows the identity-visibility explanation, a required acknowledgment checkbox, and (for Academic/Administration) a resolver picker. For Not sure it says the choice comes after CCM routes the case
- "Allow on public dashboard" checkbox (default off) and "Is this already raised?" checkbox
- AI assistant panel shown in a disabled placeholder state
- Submit button disabled until the form is valid, and a mock success state linking to a mock case

**Done when:** every validation and branch state above is visible with mock data, the page is responsive, and the person has confirmed the visuals.

---

### 04 Submit Complaint — Logic

Wires the form to real attachments, validation, routing, and storage.

**Logic:**

- `integrations/storage.ts` for Neon: `getUploadUrl` (presigned PUT, no `direct` mode to check), `verifyUpload` (replaces `confirmUpload`, uses `HeadObject`), `getDownloadUrl` (presigned GET), `deleteObject`
- `POST /api/attachments/upload-url`: validate type and size (max 10 MB), cap unlinked uploads at 5 per user, create the attachment row (pending), return a presigned PUT URL and headers
- `POST /api/attachments/:id/confirm`: check the row belongs to the caller and is pending, HeadObject to verify existence, size, and content type, delete the object and reject the row on mismatch, otherwise set status uploaded
- Shared rule and server-side check that the selected component is allowed for the student. Academic allows: the student's own department, the student's own faculty, and university-level academic components (no parent and no child components) **(Assumption)**. Administration allows any component in the Administration layer
- `GET /api/components/selectable` (for the form) and `GET /api/components/:id/resolvers` (name and title only, for the anonymous resolver picker)
- `POST /api/complaints`: in one transaction create the complaint (`Submitted`, tracking ID), the participant row, the reveal grant (anonymous: `granted` to the chosen resolver of the selected component, or `pending` for Not sure), link `uploaded` attachments, and append the timeline event
- First-owner rule: Academic/Administration → Senior Resolver of the selected component, with `original_component_id` and `component_id` set. Not sure → `owned_by_ccm = true`
- Create in-app notifications for the owner and complainer (email comes in Feature 17)
- Hourly orphan attachment cleanup job via `node-cron` **(Assumption)**, deleting storage objects before rows
- Replace the form mocks with real API calls

**Analytics events:** `complaint_submitted`, `complaint_routed` (method `direct`), `attachment_rejected`

**Done when:**

- A student can submit end to end with attachments and lands on the new case route
- Tests cover: component outside affiliation rejected, 6th attachment rejected, oversize or wrong-type file rejected, Not sure → CCM ownership, anonymous grant created, attachments of another user rejected
- The orphan job removes an unlinked upload older than 24 hours

---

### 05 Dashboard, Complaint List and Case Detail — Full UI

Builds the read-side screens with mock data for every role.

**UI:**

- `/dashboard`, role-based: student sees own cases, resolver sees assigned cases, owner sees owned cases, CCM sees the triage queue count, Admin sees system-wide counts only (no case content)
- `/complaints` list with filters (status, priority, component, overdue). Rows show status badge, authorized Owner name and title with role, due date, and overdue flag
- `/complaints/[id]` case detail: status, authorized Owner name and title with role, priority, due date and overdue flag, timeline (role labels only, never names), task cards and remarks with authorized staff names/titles and roles, resolution block, attachments list, identity card (visible only in the mock "chosen resolver" state)
- Role-specific action bar with visible but inert buttons (resolver actions, owner actions, student actions)
- A mock state switcher on the detail page to preview every status and role

**Done when:** every status from the Fixed Definitions renders correctly, each role sees the right action bar, and the person has confirmed the visuals.

---

### 06 Dashboard, Complaint List and Case Detail — Logic

Wires the read side and builds the central access policy.

**Logic:**

- `services/access.ts` `resolveComplaintAccess(userId, complaintId)` returning roles, `canRead`, `canWriteTask`, `canOwnerAct`, `canSeeIdentity`. Admin never gets content access
- `GET /api/dashboard` (role-based summaries; Admin gets aggregate counts only), `GET /api/complaints` (filters; may include authorized staff attribution, never complainer identity or `actor_id`), `GET /api/complaints/:id`
- Case detail identity rule: for anonymous complaints, identity appears only for the single granted resolver, only in this view, and every read writes to `identity_access_audit`
- Overdue flag computed at read time from `due_date` and `status`
- Timeline actors are role-only and never expose names or `actor_id`. Authorized complaint detail/task/remark views may include staff names, titles, and member roles; complainer identity remains separately access-controlled
- `GET /api/complaints/:id/attachments/:attachmentId/download`: access check first, then a presigned GET URL from Neon (S3 SDK, expiresIn 60). Never store or log the URL
- Replace the screen mocks with API calls

**Analytics events:** `complaint_viewed`

**Done when:**

- Access-matrix tests pass for Complainer, Viewer, Assigned Resolver, Owner, CCM, and Admin
- Admin gets 403 on any complaint content route
- Tests verify responses never expose `actor_id`, lists never include complainer identity, timelines remain role-only, and detail identity is returned only under the separate access policy
- An identity read by the granted resolver writes exactly one audit row, and no other role can read it

---

## Phase 3 — Resolver Workflow

### 07 Triage and Resolution — Full UI

Builds a separate interactive workflow preview using local mock data. The preview covers every row in the shared allowed-transitions table so all role and status controls can be reviewed before transition logic is connected.

**UI:**

- Triage panel: priority selector with a live due-date preview (from shared rules), Triage, Request info, and Reject-with-reason (required reason)
- Needs-info exchange: owner/resolver request form, and the student's reply box
- Resolver tools: Start work, add remark, Propose resolution form (what was decided, action to be taken, by when)
- Owner decision: Approve (Resolved), Reject (reason required), Request rework (with a remark), Close. Rework resets proposed task states to `In progress` and notifies affected resolvers; direct Owner proposals are only available when no delegated tasks exist.
- Include mock controls for every other shared transition, including merge, forward, escalation, Admin reassignment, reopen, appeal, and resuming after a reply
- Actions update local preview state and timeline only; they do not call the API
- Controls appear only for roles and statuses allowed by the shared transition table, in the mock state switcher

**Done when:** every row of the allowed-transitions table has a visible control for the right mock role and none for the wrong ones, local actions validate and update the preview, and the person has confirmed the visuals.

---

### 08 Triage and Resolution — Logic

Builds the single transition function and wires the forms.

**Logic:**

- `POST /api/complaints/:id/transitions { to, payload }` backed by one service function that checks `(from → to, role)` against the shared table. Wrong role returns 403, invalid transition returns 409. Feature 08 excludes `Triaged → Assigned` delegation (Feature 10), merge, reopen, appeal, forward, escalation, and Admin reassignment.
- Side effects: priority sets `due_date` (and recomputes on change, with a `priority_changed` timeline event); reason required for `Rejected`; `closed_at`, `outcome`, `resolution_text`, `resolution_reason` set on close; task status sync when tasks exist
- `Needs info from student`: store `resume_status` on entry, return to exactly that status on the complainer's reply, then clear it. The reply is saved as a remark
- Leaving `Reopened` or `Appealed` for `In progress` requires a priority in the payload and recomputes `due_date`; the `Assigned` path is part of Feature 10 delegation
- `POST /api/complaints/:id/remarks`: only the Assigned Resolver on that task, or the Owner when handling directly
- Every change plus its timeline event runs in one transaction
- Replace the form mocks with API calls

**Analytics events:** `complaint_status_changed`, `complaint_resolved`

**Done when:**

- A seeded Owner can take a case from `Submitted` to `Closed (Resolved)` and `(Rejected)` through the UI
- Tests cover every Feature 08 transition row, excluded rows return 409, wrong-role attempts return 403, Needs-info resume, and the priority-required rule after reopen/appeal using a fixture
- Timeline entries are append-only (no update or delete path exists)

---

### 09 Delegation, Forward, Escalate and Share — Full UI

Builds the ownership and task screens with mock data.

**UI:**

- Delegate dialog (pick an Assigned Resolver from the component) and a Reassign-task control
- Forward dialog (pick the receiving component) and an Escalate button, disabled with an explanation when the component is at the top
- Share + Subtasks dialog: pick additional components and preview which member becomes the overall owner (highest rank)
- Task cards per component showing resolver and task status. Complaint status shown as following its tasks
- Previous-owner states: "No access" after a forward, and a read-only banner after an escalation

**Done when:** all three ownership paths and both previous-owner states are visible with mock data, and the person has confirmed the visuals.

---

### 10 Ownership Changes — Logic

Wires delegation, forward, escalate, and share, with the access guarantees.

**Logic:**

- Delegate (`Triaged → Assigned`): create the task and allow it only when `delegation_rules` has a matching role pair (no rule means reject). Reassign task: Owner only and the same explicit rule applies. Resuming `Reopened` or `Appealed` into `Assigned` also requires a priority and recomputes the due date.
- `POST /api/complaints/:id/forward | /escalate | /share` following Flow 3 in `architecture.md`, each in one transaction
  - Forward: new owner is the receiving component's Senior Resolver; previous owner, assigned resolvers, and prior shared viewers lose case-content access; assignments cleared
  - Escalate: next-higher component by the `parent_component_id` chain (409 at the top); only the previous owner keeps Read only (`complaint_viewers.escalated_from`); other previous shared viewers and assignees lose access; assignments cleared
  - Share: one task per involved component, each assigned to that component's Senior Resolver; owner is the highest `rank_level` Senior Resolver; component members get Read and each resolver writes only their task. A rank tie returns 409
- Forward and escalate return the case to `Triaged`; Share sets new tasks to `Assigned`, so the complaint status follows the shared-task status rule. Priority and due date are kept unless a resumed case receives a new priority.
- Share + Subtasks is allowed while the complaint is `Triaged` or `Assigned`, so it cannot discard active task progress.
- For anonymous complaints, reset the reveal grant to `pending` and create an in-app notification prompting the complainer to choose again
- Complaint status follows its tasks per the shared rule. Only the overall owner can close
- Replace the mocks with API calls

**Analytics events:** `complaint_delegated`, `complaint_forwarded`, `complaint_escalated`, `complaint_shared`

**Done when:**

- Automated access tests prove: after a forward, the previous owner and their resolvers have zero access; after an escalation, the previous owner has Read only; with Share, each side reads everything and writes only its own task
- Escalating at the top returns 409
- Forward, escalate, and share each append a timeline event and notify the new owner and the complainer

---

## Phase 4 — CCM, Merging and Anonymity

### 11 CCM Queue and Merging — Full UI

Builds `/ccm/queue` and the merge experience with mock data.

**UI:**

- `/ccm/queue`: Not sure cases and cross-component duplicate candidates, with "already raised" badges and co-signer counts
- Per case: priority selector (with due-date preview), forward to a component, merge into another case (candidate picker), reject with reason
- Per the person's direction (2026-11-21), merge UI in Feature 11 is limited to the CCM queue; no non-CCM Owner merge preview
- Merged-case display on the detail page ("Merged into …") and co-signer count on the surviving case are deferred to Feature 12 per the person's direction (2026-11-21)
- The original hidden AI routing placeholder was left off in Feature 11. A later approved addition places an on-request category hint beside CCM forwarding and on student submission; it shows the grievance check and model score, then ranked category scores for positive decisions. It never selects a component.

**Done when:** the queue, forward, merge, and reject states are visible with mock data, and the person has confirmed the visuals.

---

### 12 CCM Queue and Merging — Logic

Wires CCM triage, routing, and duplicate merging.

**Logic:**

- CCM queue endpoint (CCM only, `owned_by_ccm` cases). CCM sees content but never anonymous identity
- CCM triage: set priority and due date, `Submitted → Triaged`, reject with reason, request more info
- CCM forward: set `component_id` (and `original_component_id` the first time only), set `owned_by_ccm = false`, owner becomes the component's Senior Resolver, add a `ccm_routing_metadata` viewer (non-content fields only)
- Merge: Owner within the component, CCM for Not sure and cross-component duplicates. Allowed from `Submitted`, `Triaged`, `Assigned`, `In progress`. Sets `merged_into_id` and status `Merged (duplicate)`. A flagged complaint's complainer becomes a co-signer of the surviving case, keeping their own named/anonymous choice (anonymous co-signers get a `pending` grant)
- Once a complaint has absorbed a duplicate, it is protected from becoming a duplicate itself; it remains eligible as a survivor target for later merges. Enforce this in the transactional merge operation and surface it in Owner and CCM controls.
- Replace the mocks with API calls

Implementation note (2026-11-21): The CCM queue now uses live API queries and actions. CCM's post-forward projection contains routing/status metadata only; complaint detail, identity, attachments, and general complaint-list access remain unavailable through that relationship. Merges preserve the duplicate's records, add a flagged complainer to the survivor, and create a pending identity grant for an anonymous co-signer. CCM can request more information before triage; student replies resume at `Triaged` so CCM can continue routing.

**Analytics events:** `complaint_routed` (method `ccm`), `duplicate_flagged`

**Done when:**

- A Not sure case goes student → CCM → component owner end to end
- Tests cover: CCM keeps only non-content metadata after forwarding, `original_component_id` never changes after first set, merge adds a co-signer, merged cases count as not overdue

---

### 13 Identity Reveal — Choose, Change and Reset

Completes the anonymity flow after routing, forwards, escalations, and appeals.

**UI:**

- Banner on an anonymous participant's case detail when the grant is `pending`, with a "Choose who can see your identity" dialog. Include active resolvers from every component with a current task; before tasks exist, use the routed component. Show resolver name, title, and component
- Change control and a clear status line ("Your identity is hidden from everyone"). A granted participant cannot revoke without choosing a replacement
- Resolver-side identity card shown only to the granted resolver on the case detail view

**Logic:**

- `POST /api/complaints/:id/identity-grant { resolver_user_id }`, participant only. The chosen user must be an active resolver in a component handling a current task, or the routed component before tasks exist. Replace the old grant and insert the new one in one transaction (one active grant per participant); no revoke-to-pending operation after a choice
- Pending selection blocks delegation and starting/proposing resolver work. Case triage, routing, and task assignment may continue. Every anonymous participant, including co-signers, must have a granted resolver before work starts
- In-app prompts to each anonymous participant after forward, escalation, Share + Subtasks, appeal, or Admin reassignment. The Phase 7 notification list remains deferred
- Per-co-signer grants follow the same rules

**Analytics events:** `complaint_identity_reveal`

**Done when:**

- Tests prove only the granted resolver (including an explicitly selected Owner) can see anonymous identity; other resolvers, CCM, and Admin cannot. Current list/detail responses and identity-reveal analytics contain no participant identity; notification read and export surfaces must preserve this boundary when implemented.
- A forward, escalation, or Share + Subtasks resets each anonymous participant's grant to `pending`; appeal and Admin owner-reassignment resets are covered by Features 14 and 16
- Resolver work and delegation are rejected while any anonymous participant has no granted resolver
- A second active grant for one participant is rejected by the database

---

## Phase 5 — Close-out: Ratings and Feedback

### 14 Ratings and Optional Written Feedback

Scope confirmed 2026-12-14: ratings and optional written feedback only. Reopen, appeal, and low-score appeal prompts are excluded. Build and visually confirm the mock UI before adding API integration.

**UI:**

- Required whole-number rating (1–5) and optional written feedback up to 2,000 characters, per complainer or co-signer on a Closed case
- Saved and edit states; participants can update their own submission while Closed, with no time limit
- Written feedback visible to its author, current Owner and currently assigned resolvers; no individual submissions for other participants/readers; existing anonymity protections preserved
- Public cards show average score and rating count only for opted-in complaints; no written feedback or identities
- Loading, empty, error, failed-save draft retention, pending, keyboard and phone states

**Logic:**

- `POST /api/v1/complaints/:trackingId/rate`: authenticated/CSRF-protected; own participant row only, guarded by Closed status; score, feedback and rated_at stored on `complaint_participants`
- Shared strict validation; no client-supplied participant, author or permission fields
- Permission-filtered individual reads and aggregate-only public reads; invalidate affected complaint/public queries after saving
- Preserve statuses, ownership, tasks, identity grants and deadlines

**Analytics events:** `complaint_rated` only; no feedback or identity properties

**Done when:**

- Validation covers whole scores 1–5, feedback optional/length bounds, and rejected unknown fields
- Integration covers Closed-only writes, own-participant isolation, edits without a time limit, both participant kinds, feedback visibility, anonymity, public opt-in/aggregate-only responses, CSRF/auth, and unchanged workflow data
- Rating lives on the participant row, never on `complaints`
- Person confirms visuals before API wiring; relevant tests, build and responsive checks pass

---

## Phase 6 — Administration

### 15 Admin Directory and Users — Full UI

Builds the admin screens with mock data.

**UI:**

- `/admin/components`: tree of layers and components with rank levels, member lists with titles and roles, add/edit/remove, a delegation-rules editor, and an appeals-reviewer designation control
- "Vacant owner" tab: cases whose owner position is vacant, showing metadata only (tracking ID, component, status, due date) with a Reassign owner action **(Assumption: lives on this page)**
- `/admin/users`: searchable user table with role, affiliation (department, faculty), active toggle, create/edit form, and clear messages for the Admin-exclusivity rule

**Done when:** all screens and error messages are visible with mock data, and the person has confirmed the visuals.

---

### 16 Admin Directory and Users — Logic

Wires admin management and vacant-owner reassignment.

**Logic:**

- Admin-only CRUD in `services/directory` and `services/users` for layers, components, rank levels, members, roles, delegation rules, users, affiliations, and the appeals-reviewer designation
- Service-level checks for Admin exclusivity, one Senior Resolver per component, and one appeals reviewer. The database constraints from Feature 02 remain the backstop
- `GET` vacant-owner cases (metadata fields only) and `POST /api/complaints/:id/reassign-owner`: Admin only, target must be a `senior_resolver` member of the case's owner component. Metadata only: case returns to `Triaged`, a timeline event is appended, the anonymous grant is reset, the new owner and complainer are notified
- Replace the mocks with API calls

**Analytics events:** `complaint_owner_reassigned`

**Done when:**

- Tests prove Admin cannot read complaint content or anonymous identity, cannot transition a case, and cannot be made a component member (service and database)
- Reassigning a vacant owner works end to end and the new owner sees the full case history

---

## Phase 7 — Notifications, AI, Public View and Analytics

### 17 Notifications and Overdue Detection

Delivers the in-app notification center and local overdue detection. Email delivery and production scheduling are deferred.

**UI:**

- `/notifications` list (unread state, mark read, link to the case) and an unread badge in the sidebar
- Keep notification rows status-only: tracking ID and current status metadata, with no complaint description or identity fields

**Logic:**

- `services/notifications.ts`: create each in-app notification in the same database transaction as its case action; list and mark notifications read for the signed-in user
- Create notices for complaint submission; status changes (including CCM triage); task delegation and reassignment; forward, escalation, and Share + Subtasks; anonymous identity re-selection; Admin Owner reassignment; duplicate and surviving complaint merge alerts; and overdue cases
- Keep status-only history when case access changes; opening the case must enforce current access
- Hourly local job (Flow 7): find overdue open cases without an `overdue_notifications` row for `(complaint_id, due_date)`, insert the row and notify the current Owner in one transaction
- Email preferences, Resend delivery, durable email retries, and a production scheduled trigger are deferred

**Analytics events:** `complaint_overdue`

**Done when:**

- A notification privacy test rejects complaint content and identity fields
- Running the overdue job twice notifies once; a recomputed due date can notify again

---

### 18 AI Writing Assistant

Turns on the optional Gemini assistant in the submit form.

**UI:**

- Panel buttons: Rewrite, Find missing details, Check anonymity
- First-use disclosure that the complaint text is sent to an AI service, acknowledged before the first call (remembered in the browser) **(Assumption)**
- Suggestion cards with Accept, Edit, and Dismiss. Nothing changes the text without the student's confirmation
- "Assistant unavailable" state that leaves the form fully usable

**Logic:**

- Student-only `POST /api/ai/assist { body, feature }`, validated and size-limited; only the body is Gemini user content, with no identity or routing fields
- Server-only `integrations/gemini.ts`, using configured `GEMINI_MODEL`, schema-checked output, timeout/abort, and bounded retries
- `AI_ASSIST_ENABLED` defaults to `false`; the form remains usable while disabled or unavailable
- Per-student daily request limits and concurrent-call cap; record only metadata and suggestion action events
- Browser-stored first-use disclosure acknowledgment scoped to the signed-in student
- Endpoint to record the student's action on a suggestion (accepted, edited, dismissed)

**Analytics events:** `ai_assist_used`, `ai_suggestion_resolved`

**Done when:**

- A test with a mocked Gemini client proves only the body text is sent
- The form submits normally when AI is disabled or errors
- The Gemini API key exists only in `/api`

---

### 19 Public Dashboard

Builds the login-only public view with identity-free structured fields and an Admin-selected share of the submitted description.

**UI:**

- `/public`: filterable list (component, status, category) of opted-in complaints, with identity-free structured fields and the configured description share. Empty state when nothing is opted in

**Logic:**

- `GET /api/public/complaints`: login required, returns only `public_opt_in = true` complaints
- A shared strict `PublicComplaintView` zod schema limits the response to an internal complaint id for Owner actions, category, the Admin-selected 1–100% prefix of the submitted description (append `…` when truncated), component name, status, priority, dates, overdue flag, co-signer count, outcome and a server-derived `canRemovePublic` permission bit. At 100%, the full description is included. Resolution text, account identity, anonymity and Owner fields are excluded
- `POST /api/v1/complaints/:complaintId/public-visibility`: CSRF-protected; only the current Owner can change a currently public complaint to private. The change and `public_visibility_removed` timeline event are atomic; a database trigger prevents `public_opt_in` being turned back on
- Replace the mocks with authenticated API calls and invalidate public reads after a successful removal

**Done when:** the Admin-only global setting accepts 25%, 33%, 50% or a custom whole percentage from 1–100; every opted-in complaint immediately uses that percentage, including older complaints; 100% shows the full description; truncated descriptions receive an ellipsis; no account identity or Owner user fields appear; an anonymous complaint is indistinguishable from a named one apart from its authored description; opted-out complaints never appear; a logged-out request is rejected; only the current Owner can remove public visibility; and neither API nor database can re-enable it.

---

### 20 Analytics

Builds `/analytics` with aggregated, identity-free data.

Completed 2026-12-14 after blueprint and visual confirmation. The authenticated route reads live aggregates from `GET /api/v1/analytics` with an optional component filter. `/analytics-preview.html` is a standalone dev entry for fictional role/state review; the normal `/analytics` route retains authentication and role guards.

**UI:**

- Median turn-around per component and a pooled monthly trend using Recharts; include closed-case sample sizes and an accessible monthly data table
- Turn-around includes both Resolved and Rejected closures, excludes merged duplicates, and uses the entire creation-to-closure interval. Monthly buckets use closure month in Asia/Dhaka, latest 12 months including the partial current month; gaps mean no closures
- Recurring reports: separate merged-duplicate and co-signer counts, grouped by survivor's current component or submitted category, ordered by merged count then co-signers. Counts may overlap; they are a proxy rather than issue tags
- Workload per component: open cases, overdue cases, average open age. Closed/Merged are terminal; no deadline means not overdue
- Current `component_id` determines single attribution after forwarding or sharing. Shared tasks do not duplicate complaint totals across components
- Component filter. Resolvers/Owners see current resolver membership components only, without hierarchy inheritance. CCM/Admin see all, including a separate unrouted CCM bucket
- All-time component medians/recurrence, current workload, and explicit loading/error/retry/empty/unauthorized states with responsive tables and token-based styling
- One Download report control offering CSV and PDF for the complete selected scope, with a fresh server-authorized, timestamped snapshot per download

**Logic:**

- Aggregation queries in services over `complaints`, never exposing identity or case content, using `closed_at − created_at` for turn-around
- Role-gated endpoint (resolvers, owners, CCM, Admin)
- Derive component scope from fresh active account and membership reads before aggregation and filter-option queries; never return complaint content, written feedback, identity fields or case links
- Avoid join multiplication of duplicate and participant counts; pooled medians use individual durations, not an average of component medians
- Replace the mocks with API calls
- Export through an authenticated, strictly filtered endpoint that reuses the Analytics aggregate reader; encode spreadsheet-safe CSV and a paginated PDF with embedded fonts

**Done when:** numbers match a hand-calculated seed scenario, and a resolver cannot see another component's data.

---

## Phase 8 — Hardening

### 21 Hardening and Final Audit

Proves every success criterion in `project-overview.md`.

**UI:**

- Responsive pass on every page at phone, tablet, and desktop widths
- Loading, empty, and error states on every screen

**Logic:**

- Full access-test matrix covering every Success Criteria line: exactly one owner per case, zero access after a forward, Read-only after an escalation or appeal, Admin without content or identity, anonymous visibility rules, affiliation-validated component selection, due dates matching the priority table, 14-day window, attachment limits
- Invariants audit script: no hardcoded statuses/roles/priorities in `/*`, no `VITE_` secrets, no Prisma imports in routes or components, [no hex values or raw color classes], no `actor_id` in any API response
- End-to-end smoke test (Playwright **(Assumption)**) for the three flows: submit, resolve, and results/appeal
- README with setup, environment variables, seeding, and test commands

**Done when:** every success criterion maps to a passing test or audit check, and the smoke test passes from a fresh database.

---

## Approved follow-up — Custom priority deadlines (2026-12-04)

Owner/CCM triage and Owner resumption after reopen/appeal support a fifth priority, Custom, with a shared Days/Hours form and deadline preview. Days are whole numbers >= 0, hours are 0–23, and the total must be >= 1 hour. Durations above 30 days are allowed; deadlines count continuously from saving. Student hints retain the four presets. Persist Custom duration, calculate deadlines on the server, record old/new deadlines in timeline notes, and preserve values across routing. Resumption resets a deadline even when priority stays unchanged. Validate requests, database constraints, workflow permissions, overdue behavior, and mobile layout.

## Approved addition — Student self-sign-up (2026-12-15)

Provide a public `/signup` page linked from `/login` for student accounts only. Collect name, password, and an email matching exactly `^c[0-9]{6}@ugrad\.iiuc\.ac\.bd$`. Trim names; enforce a 12–256 character password; hash with Argon2id. A CSRF-protected, IP- and email-rate-limited `POST /api/v1/auth/register` creates an inactive base `user` account pending Admin activation, without email verification, department, faculty, or memberships. Never accept role or affiliation values from the request. Duplicate addresses return the same generic success response as new addresses. Keep the existing session login flow. Use `ugrad.iiuc.ac.bd` as the only institutional domain for all roles. Update source validation, placeholders, configuration, seed examples and test fixtures; do not rewrite database records or run seeds. The signup completion message tells students to wait for Admin activation. Existing Admin Users & access activation remains the only application activation path. Send one in-app `student_account_pending_activation` notice to each active Admin within the same transaction as new account creation. Duplicate signup attempts send nothing. The notice contains no account identity or complaint data and links to `/admin/users`; existing unread/read controls apply. No schema migration is needed.

## Approved addition — Responsible viewers (2026-12-16)

The current Owner may select multiple active members of the complaint's current component or shared task components as explicit read-only viewers while the case is open. The existing Share + Subtasks automatic viewers remain. A selected viewer can read complaint details and attachments, but has no task or Owner actions from this grant; anonymous identity and individual rating feedback follow their existing policies. Store selected grants under a distinct `responsible` viewer reason. Recheck active involved-component membership for list, detail, and attachment access, and prune ineligible grants on routing, task reset, membership removal, and account deactivation. Expose selected staff names, titles, and components to authorized case readers, without email. Owner-only candidate and update endpoints enforce authentication, CSRF, strict selection validation, and a closed/merged write lock. Record list changes in the timeline without staff or student identity. Build and visually confirm the fictional complaint-detail panel before connecting the API. Verify multiple grants, removals, revoked access, privacy boundaries, routes, and responsive states against a disposable database.

## Feature Count

| Phase     | Name                                              | Features |
| --------- | ------------------------------------------------- | -------- |
| 1         | Foundation and App Shell                          | 2        |
| 2         | Submit and Track                                  | 4        |
| 3         | Resolver Workflow                                 | 4        |
| 4         | CCM, Merging and Anonymity                        | 3        |
| 5         | Close-out: Ratings and Feedback                  | 1        |
| 6         | Administration                                    | 2        |
| 7         | Notifications, AI, Public View and Analytics      | 4        |
| 8         | Hardening                                         | 1        |
| **Total** |                                                   | **21**   |
