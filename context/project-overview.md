# Project Overview

## About the Project

**Beta feedback:** Every signed-in role can send identified product feedback from the workspace header: Bug, Improvement, or Other with a required comment (up to 5,000 characters). The form discloses that the account email and current page pathname are included, even when viewing an anonymous complaint. Feedback is stored separately in PostgreSQL and exported privately by a developer as `feedback-log.csv`; it does not become a grievance, rating, timeline event or notification, and creates no Admin access to complaint content.

A university Grievance Management System where logged-in students submit complaints (Academic, Administration, or Not sure). Each complaint is routed to the correct component and resolved through a transparent, role-based workflow. Every case has a visible status, owner, deadline, and written resolution, and complainants can choose to stay anonymous to resolvers while still tracking their case.

---

## The Problem It Solves

**Before:** Students don't know who to complain to. Complaints get lost between departments, nobody is clearly responsible, status is invisible, and students fear retaliation (especially for faculty-related complaints). The same problem is reported many times by different people with no aggregation. When a complaint touches multiple offices, resolvers overwrite each other or close it prematurely.

**After:**

- Every complaint reaches the right component: directly for Academic/Administration, via CCM for "Not sure".
- Exactly one overall owner (the first owner is the component's Senior Resolver, or CCM for "Not sure"; with Share + Subtasks it is the highest-ranking component member involved) and one operational writer per task, so there are no access conflicts.
- Students see status, owner role, due date, timeline, and a written resolution with a reason, even for rejections.
- Anonymous-but-trackable submissions protect students, with identity revealed only to a resolver the student explicitly chooses.
- Complainers can flag a complaint as already raised, so the Owner (or CCM) can merge duplicates into one strong, co-signed case.
- Turn-around-time data helps departments fix recurring problems (exam routine, labs, results).

---

## Pages

```
/                      → Landing page: what the system is, how it works, "Log in to submit or track a complaint" CTA
/login                 → Login for everyone: students, resolvers, CCM, admins (login is required to submit or track)
/signup                → Public student sign-up using an institutional student email, name, and password; account stays inactive until Admin activation
/submit                → Complaint form: category (Academic / Administration / Not sure), component selector (validated against the student's affiliation), details, attachments, named/anonymous choice with identity-visibility explanation, "Allow on public dashboard" opt-in checkbox (default off), "Is this already raised?" checkbox (complainer checks/unchecks it; checked = flagged as a merging complaint for the Owner), optional AI writing assistance, and an on-request grievance and category suggestion
/dashboard             → Role-based home: student sees own cases; resolver sees assigned cases; owner sees owned cases; CCM sees triage queue; admin sees system overview
/complaints            → List with filters (status, priority, component, overdue)
/complaints/[id]       → Case detail: status, owner, due date, timeline, tasks/subtasks, remarks, resolution, rating/feedback, appeal
/ccm/queue             → CCM triage queue for "Not sure" cases: on-request grievance and category suggestions before forwarding, set priority, forward, merge duplicates, reject with reason
/public                → Public complaint dashboard (login required; structured fields exclude identity, submitted description shown at the Admin-selected percentage for opted-in complaints)
/analytics             → Turn-around-time, recurring issues, workload per component (resolvers, owners, CCM, admins)
/admin/components      → Admin only: manage layers, components, rank levels, members, roles, and delegation rules; designate the appeals reviewer
/admin/users           → Admin only: manage user accounts, role assignment, and affiliation records
/admin/public-dashboard → Admin only: set the global percentage of submitted complaint descriptions shown on the public dashboard
/notifications         → Notification list and preferences (email, optional SMS/push)
```

---

## Navigation

**Top navbar (public):** Home · Login. Students can open sign-up from the login page.

**Sidebar (after login, items shown by role):**

1. Dashboard
2. My Complaints / Assigned to Me / Owned by Me
3. Submit Complaint (students)
4. CCM Queue (CCM members only)
5. Public Dashboard
6. Analytics (resolvers, owners, CCM, admins)
7. Admin: Components, Users (Admin role only)
8. Notifications (with preferences)

Tracking a complaint happens through **My Complaints**: all users are logged in, so no separate tracking page or token is needed.

---

## Account registration

Students register with name, password and an email matching `c` followed by six digits at `@ugrad.iiuc.ac.bd`. New self-registered accounts are inactive. Each new registration sends an in-app notification to every active Admin, linking to Users & access for activation. Duplicate signup attempts do not send another notice. The signup completion message asks the student to wait for an Admin to activate the account from Users & access. Email verification is skipped. All account roles use `@ugrad.iiuc.ac.bd`; this source/configuration change does not rewrite existing database emails.

## Core User Flow

### Flow 1: Submit a Complaint (Student)

1. Student logs in, opens `/submit`, and picks a category: **Academic**, **Administration**, or **Not sure**.
2. Student selects the relevant component, which the system validates against the student's affiliation:
   - **Academic:** defaults to the student's own **Department** (e.g. CSE Department). The student may instead select another relevant academic component, such as their Faculty, the Proctorial Body, or the Controller of Examinations Office. The system only allows components that fit the student's academic affiliation.
   - **Administration:** student selects the relevant admin component or division (e.g. Registrar's Office, Accounts & Finance, Student Affairs).
   - **Not sure:** no component is selected, and the complaint goes to CCM.
3. Student fills in the description, optional attachments (max 5 files, 10 MB each, PDF/PNG/JPG/DOCX), and a priority hint (only a hint; the Owner or CCM sets the real priority), optionally opts the complaint in to the public dashboard (default off), and chooses **named** or **anonymous**. For anonymous, the form must explain, and the student must acknowledge before submitting:
   - Their identity is hidden from every resolver, owner, and CCM member except the one they choose.
   - They must choose **exactly one user with a resolver role** in the selected component to reveal their identity to. For Academic/Administration complaints the choice is made at submission. For "Not sure" complaints there is no component yet, so the student acknowledges the rule at submission and makes the choice after CCM routes the case (see Identity and Anonymity); until then the identity is hidden from everyone.
   - Only that chosen resolver will see who they are.
   - If they opt in to the public dashboard, every signed-in user may see the Admin-selected percentage of their submitted description, up to 100%. The setting applies to existing opted-in complaints when changed. Account identity and attachments remain excluded from public responses, but text the student wrote may identify them.
4. **AI writing assistant** (optional, student-controlled) works only on the complaint body and its clarity:
   - Rewrites a rough description into a clear, factual, well-structured complaint, shown as a suggestion the student can accept, edit, or ignore.
   - Flags missing details (course, date, location, people or offices involved, evidence) with follow-up questions.
   - For anonymous submissions, warns about identifying details in the text (names, roll numbers, unique events) and suggests generalizing them.
   - It does **not** suggest the category, component, or priority, and never submits or changes the text without the student's confirmation.
   - The student is told before first use that the complaint text is sent to an AI service.
5. Student can check or uncheck an **"Is this already raised?"** field. When checked, the complaint is submitted flagged as a merging complaint: the Owner (or CCM for "Not sure" and cross-component duplicates) reviews it and may merge it into the existing case, and the student then becomes a co-signer of that case. When unchecked, the complaint is submitted as a new case. Co-signers log in like any other user and each chooses named or anonymous under the same visibility rules.
6. On submit, the system creates the complaint with status `Submitted` and a tracking ID. The student follows it under **My Complaints**.
7. Routing and first owner:
   - **Academic / Administration** → the Senior Resolver of the selected component (e.g. Chairman for CSE Department, Registrar/Director for the Registrar's Office) is the **first owner**, triages the case, and sets its priority, which sets the due date.
   - **Not sure** → **CCM** is the first owner, sets the priority (and so the due date), and forwards the case to the highest resolver-member of the relevant component (CCM decides; an optional model category hint may assist). If the complaint is anonymous, the student is then notified and prompted to choose the resolver who may see their identity.

### Flow 2: Resolve a Complaint (Resolver side)

1. The first owner (component Senior Resolver, or CCM for "Not sure") triages: sets the priority (which sets the due date per Fixed Definitions), merges duplicates, requests more info (`Needs info from student`), forwards if the case is out of scope, or rejects the case with a written reason. Otherwise status → `Triaged`; a rejection goes straight to `Closed` (outcome `Rejected`).
2. The Owner either handles the case or **delegates** to an Assigned Resolver (e.g. Senior Teacher, Authorized department officer). Status → `Assigned`.
3. The Assigned Resolver investigates, adds updates and remarks, and recommends a solution. Status → `In progress`, then `Resolution proposed`.
4. The Owner approves or rejects the final resolution. Status → `Closed`, with outcome **Resolved** or **Rejected**. A written reason is required for rejections.
5. Responsibility changes (all Owner-only actions, recorded as timeline events, not statuses):
   - **Forward:** used when only one other layer is responsible. Ownership transfers, and the previous owner loses ownership, Read, and Write access.
   - **Escalate:** a forward upward to the next-higher component owner (e.g. Chairman → Dean), with the loss of ownership and Write access for the previous owner.
   - **Share + Subtasks:** used when multiple components are genuinely responsible, including components across Academic and Administration. The complaint keeps its submitted category; each involved component gets a task, and the highest-ranked involved component's Senior Resolver becomes Owner. Forward remains restricted to the complaint's category.
6. Other statuses: `Needs info from student` and `Merged (duplicate)`. After a forward or escalation, the case returns to `Triaged` under the new owner, and task assignments under the previous owner are cleared. The existing priority and due date are kept unless the new owner changes the priority (then the due date is recomputed).
7. Merging duplicates: the Owner merges within their component. CCM merges "Not sure" cases and cross-component duplicates. Merging a case flagged "Is this already raised?" adds its complainer as a co-signer of the surviving case.
8. **Admin** does not resolve complaints. If a case's owner position is vacant (e.g. the owner left), Admin reassigns ownership to the correct component member. This is a metadata-only action recorded as a timeline event, and the case returns to `Triaged`

### Flow 3: Results, Ratings, and Feedback (Student side)

1. Student sees on every case: current status and owner role (never a hidden queue), due date and overdue flag, full timeline with timestamps (including ownership changes), and the written resolution (what was decided, action to be taken, by when).
2. While a case is `Closed`, each complainer and co-signer may submit and edit their own **rating (1–5) and optional written feedback**. There is no time limit while it remains Closed. Feedback is limited to 2,000 characters.
3. Individual ratings and written feedback are visible to their author, the current Owner, and currently assigned resolvers. Other participants and other case readers cannot read another participant's submission. Existing anonymous identity protections remain in force.
4. For complaints already opted into public visibility, the login-only public dashboard shows the average score and rating count only. It never shows individual feedback or author identities. Private complaints remain absent.
5. Feature 14 scope was reduced to ratings and feedback on 2026-12-14. Reopen, appeal, and low-score appeal prompts are excluded from this delivery. Their existing future workflow definitions below remain deferred.
6. Aggregated, anonymized data feeds the department analytics (turn-around-time, recurring issues).

---

## On-request grievance and category suggestions

- On `/submit`, a signed-in student may ask for a suggestion after entering complaint details. The student explicitly confirms sending the complaint text to a separate model service for each request. In the CCM queue, the CCM member reviewing a case may request the same suggestion before choosing where to forward it. The two entry points have separate feature flags.
- The model first checks whether the text appears to be a grievance. The result shows **Yes** or **No** and the grievance model score as a percentage. For a positive check, it shows the model's ranked broad categories and each category's score as a percentage; labels above the model's suggestion threshold are marked **Suggested**. These percentages are model scores, **not calibrated probabilities**, and require human review.
- A negative grievance check returns no ranked categories. It never prevents submission or forwarding. An unavailable model also leaves both workflows usable.
- The model's broad labels are not necessarily CMP3 submission categories. They are hints only: they do not select or change the submission category, component, priority, or case route. A component is always a current CMP3 directory record identified by its component ID; the student or CCM member chooses it through the existing form or Forward action.
- The browser requests suggestions through the authenticated CMP3 API. CMP3 sends only complaint text to the separate model endpoint; identity, component, tracking ID, attachments, and priority are excluded. No suggestion or complaint text from this request is persisted or logged. Production use requires an authenticated model endpoint configured through the API environment.

---

## Analytics (Feature 20 complete 2026-12-14)

- `/analytics` shows aggregated, identity-free workload, turn-around and recurring-report indicators. The signed-in route uses the aggregate API; the separate dev preview uses fictional data.
- Resolvers/Owners see only components where they currently hold resolver membership, with no inherited parent/child access. CCM/Admin see all components, including an Awaiting component routing bucket for cases without a current component. The API derives current scope before aggregation.
- Each complaint counts once under its current `component_id`. Forwarding changes that attribution; shared tasks do not count the complaint again under their other components.
- Turn-around is `closed_at − created_at`, including Resolved and Rejected closures, with the closed-case sample count. Merged duplicates are excluded. Overall medians use individual durations, never an average of component medians.
- The monthly trend groups closures by calendar month in `Asia/Dhaka`, covering the latest 12 months including the partial current month. Months without closures have no median. Component medians and recurring counts use all available records; workload is a current snapshot.
- Open workload excludes Closed and Merged cases. Overdue requires a passed due date. Average open age uses elapsed time since creation, including cases without deadlines.
- Recurrence uses separate merged-duplicate and co-signer counts by the surviving complaint's current component and submitted category. These signals may overlap and are not added into a combined score or treated as issue tags.
- Analytics returns no complaint content, written feedback, identity fields or case links. Admin's aggregate access does not grant case access.
- A single Download report control offers CSV and PDF. Each download rechecks the signed-in user's current scope and creates a fresh, timestamped aggregate snapshot for the selected component filter. Both formats include summary, 12-month trend, component workload and turn-around, and recurring counts by component and category, regardless of the on-screen recurring grouping.

---

## Fixed Definitions

Use these names, values, and limits everywhere (UI, API, database, tests). They live in `packages/shared` as the single source of truth.

**Statuses:** `Submitted`, `Triaged`, `Assigned`, `In progress`, `Needs info from student`, `Resolution proposed`, `Closed` (outcome: `Resolved` | `Rejected`), `Merged (duplicate)`, `Reopened`, `Appealed`.
Forward, escalate, and Admin ownership reassignment are **timeline events, not statuses**.

**Roles:** Complainer, Viewer, Assigned Resolver, Owner, CCM member, Admin. The **appeals reviewer** is not a separate role: it is a designation Admin gives to an existing component member, who then acts as the Owner for appealed cases whose owner is already at the top of the hierarchy.

**Priority → due date** (set by the Owner, or by CCM for "Not sure"; the student's priority is only a hint):

| Priority | Due      |
| -------- | -------- |
| Critical | 24 hours |
| High     | 2 days   |
| Medium   | 14 days  |
| Low      | 30 days  |
| Custom   | Staff-entered days and hours |

The due date is computed from the moment staff save the priority. Custom is a staff-only fifth priority: whole days ≥ 0 plus hours 0–23, totaling at least 1 hour, including weekends. Durations above 30 days are allowed within the API’s supported date range. Owner and CCM triage, and Owner resumption after reopening or appeal (direct work or delegation), support Custom. Student priority hints retain Critical, High, Medium, and Low. Explicitly saving a priority or custom duration recomputes the deadline; resumption always starts a fresh deadline even when the priority label is unchanged. Timeline entries record the previous and new deadline. Routing and ownership transfers preserve the priority, custom duration, and deadline. A case is overdue when it is past its due date and not `Closed` or `Merged (duplicate)`.

**Rating:** one whole-number score from 1–5 per participant, with optional written feedback up to 2,000 characters. Participants may submit or edit while the case is Closed, without a time limit. Low scores do not trigger an appeal prompt in the current Feature 14 scope.

**Appeal window:** 14 days after closing (applies to both reopen and appeal).

**Attachments:** max 5 files per complaint, 10 MB each, types PDF / PNG / JPG / DOCX. A file that fails the type, size, or count check is rejected.

--- 

## Workflow States

```
Submitted → Triaged → Assigned → In progress → Resolution proposed → Closed (Resolved | Rejected, with reason)
   │           │                     ⇄ Needs info from student
   │           ├→ In progress (Owner handles directly)
   │           ├⇄ Needs info from student (reply returns to Triaged)
   │
   └→ Closed (Rejected, with reason: Owner or CCM at triage)
Closed → Reopened | Appealed (within 14 days) → Assigned | In progress
Forward / Escalate / Admin reassignment: timeline events (not statuses); any open case returns to Triaged under the new owner
```

Duplicate merging is a dedicated operation, not a plain status transition. It is available while both complaints are `Submitted`, `Triaged`, `Assigned`, or `In progress`. The Owner can merge within their component; CCM can merge across components. The operation requires a different surviving complaint, marks the duplicate `Merged (duplicate)`, links it to the survivor, and records the merge on both complaints.

A complaint that has absorbed at least one duplicate is a protected survivor: it cannot later be merged away as the duplicate. It remains eligible to receive additional duplicate complaints, so its history and tracking ID stay canonical. The merge endpoint enforces this rule; the Owner and CCM merge controls explain the protected state.

**Allowed transitions**

| From                                      | To                            | Who                                                     |
| ----------------------------------------- | ----------------------------- | ------------------------------------------------------- |
| Submitted                                 | Triaged                       | Owner (CCM for "Not sure"); sets priority and due date  |
| Submitted                                 | Closed (Rejected)             | Owner or CCM at triage; a reason is required            |
| Triaged                                   | Assigned                      | Owner (delegates to an Assigned Resolver)               |
| Triaged                                   | In progress                   | Owner (handles directly)                                |
| Assigned                                  | In progress                   | Assigned Resolver                                       |
| Assigned, In progress                     | Resolution proposed           | Assigned Resolver (proposes their own In progress task) |
| In progress                               | In progress                   | Assigned Resolver (starts another Assigned task; complaint status stays In progress) |
| Triaged, In progress                      | Needs info from student       | Owner (CCM for "Not sure"); also the Assigned Resolver when In progress |
| Needs info from student                   | Triaged or In progress (the status it came from) | Complainer replies                   |
| In progress                               | Resolution proposed           | Assigned Resolver (or Owner when handling directly and no delegated tasks exist) |
| Resolution proposed                       | Closed (Resolved or Rejected) | Owner; a reason is required for Rejected                |
| Resolution proposed                       | In progress                   | Owner (requests rework, with a remark); all proposed tasks return to In progress and their resolvers are notified |
| Closed                                    | Reopened                      | Complainer, within 14 days                              |
| Closed                                    | Appealed                      | Complainer, within 14 days                              |
| Reopened, Appealed                        | Assigned or In progress       | Owner (the appeal authority for Appealed)               |
| Any open status                           | Triaged                       | Forward / Escalate / Admin reassignment (timeline events) |

Any other transition is rejected. Forward, escalate, and Admin reassignment are allowed on any open case (not `Closed` or `Merged (duplicate)`); afterwards the case returns to `Triaged` under the new owner, keeping its priority and due date unless the new owner changes the priority.

**Complaint status with multiple tasks (Share + Subtasks):** the complaint's status follows the slowest task: `Assigned` while any task is `Assigned`, `In progress` once every task has started and at least one remains `In progress`, and `Resolution proposed` only when every task is `Resolution proposed`. Resolvers can start or propose their own task independently while the overall status waits for the other tasks to reach that stage. If the Owner sends it back for rework, each proposed task returns to `In progress`, the complaint remains `In progress`, and affected Assigned Resolvers are notified. The Owner can supervise and reassign tasks or change ownership, but cannot submit a direct resolution while delegated tasks exist. Only the Overall Owner closes it.

---

## Access Control (RBAC)

**Core rules**

- One complaint has **one overall owner**: the **highest-ranking component member** among the components involved. Example: if a complaint involves the CSE Department (Chairman) and the Faculty of Engineering (Dean), the Dean is the owner. Rank levels are set per component in the Component / Role Directory; ties are decided by CCM.
- **Owner precedence:** the first owner is the Senior Resolver of the selected component (CCM for "Not sure"). Forward moves ownership to the receiving component's Senior Resolver, Escalate to the next-higher component owner, and Appeal as described in Flow 3. Only when Share + Subtasks is used does the owner become the highest-ranking component member among the components involved.
- A complaint can have **multiple assigned resolver tasks**.
- Share + Subtasks may include components from either the Academic or Administration category. The complaint category remains its original classification; task components and the current Owner may belong to the other category. Forward remains category-scoped. Components without an active Senior Resolver are unavailable for sharing.
- **Operational Write** on a task (updates, remarks, investigation, recommendations): only the currently Assigned Resolver on that task, or the Owner when handling it directly.
- **Supervisory and final actions** (delegate, reassign tasks, forward, escalate, merge, approve/reject, close): Owner only. The one exception is Admin's metadata-only reassignment of ownership when the owner position is vacant (see Admin role).
- Everyone else authorized keeps Read (R) according to the sharing policy.

**Roles**
| Role | Access | Capability |
|---|---|---|
| Complainer | R (own case) | Reply to "Needs info", rate, appeal, co-sign duplicates |
| Viewer (shared component member or Owner-selected responsible viewer) | R | Can see the complaint and attachments, cannot modify it; anonymous identity and individual ratings remain separately protected |
| Assigned Resolver | W on own task | Investigate, add updates and remarks, recommend a solution. Cannot transfer outside the component or take restricted final actions |
| Owner (highest-ranking component member involved; Senior Resolver of the component) | R + W | Delegate, reassign tasks, forward, escalate, merge, approve/reject final resolution, close |
| CCM member | Owner for "Not sure" | Triage, set priority, forward, merge, reject with reason. Owner of a "Not sure" case until it is forwarded |
| Admin | System administration, no case content | Manage the directory (layers, components, rank levels, members, roles, delegation rules) and user accounts, designate the appeals reviewer, view system-wide dashboards and analytics, and reassign ownership of a case whose owner position is vacant (metadata only, recorded in the timeline). Cannot read complaint content or anonymous identity, and cannot resolve, close, or otherwise act as an Owner or Resolver |

**Role scope:** Complainer, Viewer, Assigned Resolver, and Owner are per-complaint roles. One user can hold different roles on different complaints, and Owner is derived from directory rank. CCM member and Admin are system-level roles. A user cannot hold the Admin role together with a resolver or CCM role, to keep administration separate from case handling **(Assumption)**. The appeals reviewer is a designation set by Admin on an existing component member, not a separate role.

**Forward is an action, not a role.** Only the Owner can forward.

**Responsible viewers:** While a complaint is open, its current Owner may select several active members of the currently involved components for explicit read access. This works alongside the automatic viewers created by Share + Subtasks. Selected readers may not update tasks or perform Owner actions. Their grants end when they lose active membership in all involved components or the case moves away from those components. The selected list is fixed after closure or merge. Viewer changes appear in the timeline by count, without exposing participant identity.

**Forwarded vs Shared**

- **Forwarded:** ownership moves to the new layer. The previous owner, and any resolvers assigned under them, **lose ownership, Read, and Write access**. The new owner sees the full case history, including earlier remarks, so no information is lost. When CCM forwards a "Not sure" case, CCM keeps only non-content routing metadata (component, status, timestamps) for monitoring.
- **Escalated or appealed:** ownership moves to the next-higher component owner (or the appeals reviewer). The previous owner keeps **Read only**; assignments under them are cleared.
- **Shared:** both layers get Read. Each component's Assigned Resolver gets Write on their own task only. The overall owner is the highest-ranking component member involved.

**Academic and Admin overlap (Hybrid approach)**

- Only one layer responsible → **Forward**.
- Multiple layers genuinely responsible → **Share + Subtasks**:

```
Complaint #1025  (Overall Owner = highest-ranking component member involved)
├── Academic Task → Assigned: Academic Resolver (W on this task)
├── Admin Task    → Assigned: Admin Resolver (W on this task)
└── Overall Resolution → Approve/Close: Overall Owner
```

Both sides can read the whole complaint, but each writes only to its own task. Only the Overall Owner closes the complaint.

**Delegation example:** A laboratory equipment complaint arrives at the CSE Department. Chairman (Owner) delegates to Senior Teacher (Assigned Resolver). The Senior Teacher can read, investigate, add updates, and recommend a solution, but cannot transfer the case outside the department or take restricted final actions. The Chairman can read, reassign tasks, delegate, forward, and approve or reject the final resolution.

---

## Organizational Hierarchy

```
LAYER
└── COMPONENT (has a rank level)
    ├── Senior Complaint Resolver  (component Owner)
    └── Complaint Resolver         (Assigned Resolver)
```

**CCM (Central Complaint Manager):** authorized employees or teachers who act as complaint routers.

**Admin:** a system role outside the component hierarchy. Admin maintains the directory and users but is not a complaint resolver.

**Academic layer**

- Faculty component: Dean (Senior Resolver)
- Department component, under a Faculty: Chairman (Senior Resolver), Senior Teacher and Authorized department officer (Assigned Resolvers)
- The Proctorial Body
- Academic Council
- Controller of Examinations Office

**Administration layer**

- Registrar's Office (Admin component): Registrar/Director (Senior Resolver), Authorized Employee (Assigned Resolver)
- University Syndicate with divisions: Accounts & Finance, Student Affairs, Information Technology, Library and Information, Logistics & Maintenance, Purchase & Procurement, Transport Management, Student Hall

Resolvers for components not listed above (Proctorial Body, Academic Council, Controller of Examinations, Syndicate divisions) are defined by admins in the directory.

---

## Data Architecture

### Complaint

- Lives in the primary database, one record per complaint, with child records for tasks, timeline events, and remarks. Attachment files live in blob storage and the database holds only their keys and metadata.
- Holds the `priority` and `due_date`. Both are set by the Owner (or CCM for "Not sure") at triage, per Fixed Definitions.
- Attachments follow the Fixed Definitions limits (type, size, count).
- Changes on every status transition, assignment, delegation, forward/escalate/share, merge, resolution, rating, or appeal.
- Used for tracking, routing, analytics, and the public dashboard (only opted-in complaints appear; their submitted description is shown at the Admin-selected percentage, potentially in full).
- Must never be modified by: users without Write access on the relevant task, a previous owner after forwarding, a previous owner after escalating or an appeal, or any resolver closing a multi-task complaint (only the overall owner can). Timeline entries, including ownership changes, are append-only and never edited or deleted.

### Complaint Task (subtask)

- Lives as a child of Complaint: `complaint_id`, `component`, `assigned_resolver`, `status` (`Assigned`, `In progress`, `Resolution proposed`), `due_date`.
- Changes when its resolver updates it, or when the Owner reassigns it.
- Used to give separate write domains to Academic and Admin layers.

### Identity and Anonymity

- All users are authenticated. The system always knows the complainer's account.
- Complainer identity is stored separately from complaint content. For **named** complaints it is visible to resolvers. For **anonymous** complaints it is hidden from every resolver, owner, and CCM member (except the single resolver in the reveal grant, who sees it only in the case detail view), and from exports, notifications, and the public dashboard for everyone.
- A per-complaint **identity reveal grant** records the single resolver the complainer must choose to reveal themselves to (anonymous complaints only). Only that resolver can see the identity. The complainer is told this before submitting. For "Not sure" complaints the grant starts as **pending**: the complainer acknowledges the rule at submission, and after CCM forwards the case the complainer is notified and prompted to choose the resolver. Until a choice is made, the identity is hidden from everyone.
- If the reveal grant is cleared or the resolver loses access (e.g. after forwarding), the identity becomes hidden again unless the complainer grants it anew. The complainer is notified and prompted to choose again after any forward, escalation, or appeal.
- The identity mapping is accessible only for account and abuse-prevention purposes, and never through any admin screen or any resolver screen other than the case detail view of the single chosen resolver. Every access is audited **(Assumption)**.
- Identity fields are never sent to the AI service.
- Co-signers follow the same rules: each chooses named or anonymous, and resolvers see the co-signer count.

### Component / Role Directory

- Lives in the admin-managed directory of layers, components, rank levels, members, and roles.
- Changes when staff join, leave, change roles, or components are reorganized.
- Used by routing, ownership (highest-ranking member), delegation, and permission checks.
- Student affiliation (department and faculty) comes from university records and is used to validate component selection **(Assumption)**.

---

## Features In Scope

- Mandatory login for all users, with category selection and component selection validated against the student's affiliation
- Routing: direct to the selected component for Academic/Administration, via CCM for "Not sure"
- Status, priority, and progress tracking with a full timeline
- Role-based read/write access: Complainer, Viewer, Assigned Resolver, Owner (highest-ranking component member involved), CCM member, and Admin (system administration only, no case content)
- Admin tools: manage the directory (components, rank levels, members, roles, delegation rules), users, and the appeals reviewer
- Delegation within a component, and Owner-only forward, escalate, and share with subtasks
- Anonymous-but-trackable submissions, with identity revealed only to a resolver the complainer chooses, and clear explanation of this at submission
- AI writing assistance during submission, limited to complaint body clarity, missing-detail prompts, and anonymity warnings, always optional and student-confirmed
- Optional, on-request grievance and category model scores on student submission and in CCM Forward review; the "Is this already raised?" flag marks a merging complaint for the Owner, with co-signing on merge
- Private vs public complaint dashboard (public view is opt-in per complaint and login-only; its structured fields exclude identity, but description text can identify someone)
- Priority-based due dates (Critical 24 hours, High 2 days, Medium 14 days, Low 30 days, or Custom days and hours), overdue flags, and Turn-Around-Time analytics
- Written resolution (reason required for rejections), rating/feedback, and 14-day appeal/reopen
- Attachments (max 5 files, 10 MB each, PDF/PNG/JPG/DOCX)
- Notifications: email, with optional SMS/push

---

## Features Out of Scope

- Legal or disciplinary adjudication: this system routes and tracks grievances, it does not issue punishments **(Assumption)**
- Complaints from outside the university (public, vendors) **(Assumption)**
- Logged-out access of any kind (including the public dashboard) or token-only anonymous access: all users must log in **(per review decision)**
- Automatic AI category, component, or priority selection at submission or forwarding. The on-request model displays reviewable hints only, as defined above; duplicate-match hints remain deferred.
- Admin access to complaint content or anonymous identity, or Admin acting as an Owner or Resolver **(Assumption)**
- AI auto-resolution or auto-submission: humans always decide **(Assumption)**
- Chat or live-support features: communication is via case remarks and "Needs info" requests **(Assumption)**
- Native mobile apps: responsive web only for v1 **(Assumption)**

---

## Tech Stack

*(Frontend, backend, UI library, and blob storage are as specified. Items marked **(Assumption)** are suggested defaults to confirm.)*

- **Frontend:** React (Vite, TypeScript), Tailwind CSS, shadcn/ui 
- **Backend:** Express (Node.js) REST API, which also enforces all RBAC and identity-visibility checks server-side
- **Database:** PostgreSQL and Prisma
- **Blob storage:** Neon Object Storage (S3-compatible object storage)
- **Auth:** Express-based JWT or session auth (e.g. Passport.js) with institutional email login for all users, and affiliation data loaded into the user profile
- **AI:** Google Gemini (@google/genai)
- **Other:** Email provider (e.g. Resend), optional SMS/push provider

---

## Repository Structure

```
web/             React app (src/pages, src/components, src/mocks, src/api)
api/             Express app (src/routes, src/middleware, src/services, src/db)
packages/shared/ Shared types, enums (statuses, roles, priorities), zod schemas
```

`packages/shared` holds the Fixed Definitions (statuses, roles, priorities, due-date rules, limits) so the web app and API never disagree.

---

## Analytics Events

```typescript
ai_assist_used;             // { feature: "rewrite" | "missing_info" | "anonymity_warning" }
ai_suggestion_resolved;     // { feature, action: "accepted" | "edited" | "dismissed" }
complaint_submitted;        // { category, component, is_anonymous, public_opt_in, flagged_already_raised, has_attachments, used_ai_assist }
complaint_identity_reveal;  // { complaint_id, action: "requested" | "granted" | "revoked", resolver_role }
complaint_routed;           // { complaint_id, method: "direct" | "ccm" | "ccm_ai_suggested", target_component }
duplicate_flagged;          // { complaint_id, matched_id, action: "merged" | "kept_separate" }
complaint_status_changed;   // { complaint_id, from_status, to_status, actor_role }
complaint_delegated;        // { complaint_id, from_role, to_role, component }
complaint_forwarded;        // { complaint_id, from_component, to_component }
complaint_escalated;        // { complaint_id, from_component, to_component }
complaint_shared;           // { complaint_id, components, task_count }
complaint_resolved;         // { complaint_id, turnaround_hours, outcome: "resolved" | "rejected" }
complaint_overdue;          // { complaint_id, component, hours_overdue }
complaint_rated;            // { complaint_id, rating }
complaint_appealed;         // { complaint_id, days_since_closed, type: "reopen" | "appeal" }
complaint_owner_reassigned; // { complaint_id, from_role, to_role, actor_role: "admin" }
attachment_rejected;        // { complaint_id, reason: "type" | "size" | "count" }
complaint_viewed;           // { complaint_id, viewer_role }
```

---

## Target User

**Primary:** University students who have an academic or administrative problem (exam results, lab equipment, certificate delays) and don't know who is responsible, or fear retaliation for speaking up. 

**Secondary:** Complaint resolvers (Chairmen, Senior Teachers, Authorized officers, Deans, Registrar, authorized employees) who need clear ownership and workload visibility, CCM members who route complaints, and Admins who manage the directory, users, and roles and want turn-around-time data to fix recurring problems.

---

## Success Criteria

- 100% of complaints have exactly one overall owner (the first owner, or after Share + Subtasks the highest-ranking component member involved; CCM for a "Not sure" case before forwarding) and, per task, one operational writer.
- After a forward, the previous owner has zero access to the case, verified by automated access tests.
- After an escalation or appeal, the previous owner has only Read access to the case, verified by automated access tests.
- Every case shows status, owner role, due date, and a timeline, and every closed case has a written resolution (with a reason for rejections).
- Anonymous complainers can track their case while their identity is visible to no resolver except the one they explicitly chose, and every anonymous submission shows the identity-visibility explanation before it is sent. For "Not sure" cases the reveal choice is requested right after CCM routes the case.
- The component a student selects is always validated against their affiliation, defaulting to their Department for Academic complaints.
- AI writing assistance in v1 is limited to the complaint body, is always optional, and is never applied without student confirmation. The separate grievance and category model provides on-request hints on submission and during CCM review; neither hint changes routing, and the workflow works fully without it. Duplicate-match hints remain deferred. Writing-assistance acceptance rate and complaint completeness (fewer "Needs info" requests) are tracked.
- "Not sure" complaints are routed by CCM to the right component, with a measurable reduction in re-routing over time.
- When the complainer checks "Is this already raised?", the complaint is flagged as a merging complaint for the Owner (or CCM), and merged duplicates add their complainers as co-signers.
- Median Turn-Around-Time is tracked per component and trending down. Overdue cases are flagged automatically, and due dates follow the priority table (Critical 24 hours, High 2 days, Medium 14 days, Low 30 days) or the validated staff-entered Custom duration.
- Ratings are whole numbers from 1–5, stored per participant and editable while Closed without a time limit. Written feedback is optional and limited to its author, current Owner and currently assigned resolvers. Public views show only an average score and rating count for opted-in complaints. Reopen, appeal and low-score prompts are deferred from Feature 14.
- Attachments never exceed 5 files per complaint or 10 MB per file, only PDF/PNG/JPG/DOCX are accepted.
- Admin can manage the directory and users but cannot read complaint content or anonymous identity, verified by automated access tests.
- Every status, role, and priority in the system matches the Fixed Definitions in `packages/shared`.
