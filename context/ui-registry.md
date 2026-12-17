# UI Registry

Living document. Updated after every component is built. Read this before building any new component — match existing patterns exactly before inventing new ones.

### Responsible viewers panel

Files: `web/src/components/complaints/ResponsibleViewersPanel.tsx`, `web/src/styles.css`; fictional preview at `web/responsible-viewers-preview.html`
Last updated: 2026-12-17

| Property | Class / pattern |
| --- | --- |
| Background | Shared `.panel` surface; viewer rows use `var(--color-surface-secondary)` |
| Border | `1px solid var(--color-border)` on rows, search, and options; selected option uses accent border |
| Border radius | Shared 16px panel; 8–9px controls and rows |
| Text | 16px/600 panel heading; 13px/600 staff names; 11–12px supporting text |
| Spacing | 17px heading bottom padding, 14px section gap, 10px row padding, 8px list gap |
| Actions | Shared Button variants; owner-only Manage/Add and Save/Cancel; full-width phone actions |
| Focus and selection | Native `<details>` summary has a 2px `var(--color-accent)` focus outline and 4px offset; editor controls use a 3px `var(--color-accent-light)` focus ring; checked options use accent-muted surface |
| Shadow | Inherited shared `.panel` shadow |
| States | Read-only viewer list, no-viewers empty state, loading, retryable error, closed-case notice, searchable multi-select editor and pending save |

**Pattern notes:** Put this beside the complaint's ownership and people information. On the live detail, use the same collapsed native disclosure summary as People on this case, with a muted eye icon and rotating chevron. The viewer rows, access note, and Manage viewers button appear when expanded on both desktop and phone; the editor remains a separate modal. Selected staff can read case details and attachments. The disclosure states that anonymous identity and individual ratings follow separate rules. The fictional preview uses no API requests. The person approved the desktop and phone preview before the panel was connected to the live detail and Owner-only management API.

### Case people disclosure

Files: `web/src/components/complaints/ComplaintDetailPreview.tsx`, `web/src/styles.css`
Last updated: 2026-12-17

| Property | Class / pattern |
| --- | --- |
| Background | Shared `.panel` `var(--color-surface)` |
| Border | Shared `1px solid var(--color-border)` panel border; `var(--color-border)` separates person rows |
| Border radius | Shared 16px panel radius |
| Text | 16px/600 heading, 12px muted helper copy, 12px bold person labels, 11px muted details |
| Spacing | 20px panel padding, 17px heading bottom padding, 11px vertical person-row padding |
| Focus and active | Native `<details>` summary has a 2px `var(--color-accent)` focus outline with 4px offset; muted chevron rotates when expanded |
| Shadow | Shared `var(--shadow-card)` panel shadow |
| Accent usage | Shared co-signer badge appears only for positive counts |

**Pattern notes:** Use a collapsed native disclosure on desktop and phone, with the whole heading as the keyboard-accessible trigger. Hide the default summary marker and show a muted chevron. Keep identity-access messaging and protected identity states inside the expanded section; never infer a person's identity from the collapsed heading. Match the Responsible viewers disclosure styling.

### Routing category suggestion panel

Files: `web/src/components/shared/RoutingSuggestionPanel.tsx`, `web/src/pages/SubmitComplaintPage.tsx`, `web/src/pages/CcmQueuePage.tsx`; styles in `web/src/styles.css`; fictional preview at `web/routing-suggestion-preview.html`
Last updated: 2026-12-17

| Property | Class / pattern |
| --- | --- |
| Surface | `.routing-suggestion` inside the complaint detail step or CCM Forward action; secondary surface, token border, 10px radius, 14px padding |
| Border | `1px solid var(--color-border)` on the panel and label pills |
| Text | 13px/600 primary heading, 12px secondary body, muted disclosure, primary label pills |
| Heading | 13px primary text and accent Sparkles icon; supporting copy at 12px |
| Actions | Token-backed primary button, 36px minimum height, focus outline; student confirmation has Continue and Cancel |
| Hover and focus | Native button interaction; 3px `var(--color-accent-light)` focus outline with 2px offset |
| Shadow | None inside the existing `.submit-card` or `.panel` parent |
| Results | Bordered grievance check row with Yes/No and a model-score percentage; ranked category rows show labels, score percentages, and a Suggested marker for threshold-passing labels. A text note says scores are not calibrated probabilities. No component preselection |
| States | Flag off hides panel; pending status; negative grievance result explicitly explains why no categories are ranked; empty positive ranking and retryable unavailable message; request cancellation clears stale text or case results. The Check again button follows the result |

**Pattern notes:** The student sees a brief text-sharing notice and confirms before each request. On the mobile submit form, a token-styled icon beside the writing assistant opens this panel in a scrollable dialog; the icon appears only when suggestions are available. The desktop form and CCM keep the inline panel. Returned labels are broad categories, never component IDs. Both flows remain usable when the model is unavailable.

### Student Sign-up Page

File: `web/src/pages/SignupPage.tsx`; shared login surface styles in `web/src/styles.css`
Last updated: 2026-12-15

| Property | Class / pattern |
| --- | --- |
| Background | Shared `.login-page`; `.login-card` and `.login-side` surfaces |
| Border and radius | Shared token border and `.login-card` 18px radius; inputs use existing 7px login radius |
| Text | Existing login hierarchy: 24px/600 form heading, 14px body/labels, 12px helper text |
| Spacing | Reuse login-card two-column layout, 44px desktop form padding, 30px tablet, 24px phone; signup card uses 34px vertical form padding |
| Interactive states | Native required/type/pattern/minLength/maxLength validation; labeled fields; linked helper descriptions; `role=alert` errors and `role=status` success; visible focus outline on links |
| Accent usage | Existing semantic tokens for focus, errors and success; no raw color values |

**Pattern notes:** Sign-up is student-only, linked from the login page. Fields are full name, exact lowercase student email format, and password. The API is authoritative; the client schema mirrors it. After a generic success response, explain that an available address was registered and the student must wait for an Admin to activate the account before logging in. Keep a login link for previously active accounts. Do not disclose whether an address already existed. No email verification, automatic login, department/faculty assignment, role selection, or self-activation. Admin user email validation and placeholders use `@ugrad.iiuc.ac.bd` for every role.

### Feature 20 Analytics Dashboard

Files: `web/src/components/analytics/AnalyticsDashboard.tsx`, `AnalyticsExportMenu.tsx`, `TurnaroundTrend.tsx`, `ComponentTurnaround.tsx`, `WorkloadTable.tsx`, `RecurringIssues.tsx`, and `analytics.css`; route container `web/src/pages/AnalyticsPage.tsx`; standalone entry `web/analytics-preview.html` and `web/src/mocks/analyticsPreview.tsx`.
Last updated: 2026-12-17

| Property | Class / pattern |
| --- | --- |
| Background | Shared `.panel` and tooltip use `var(--color-surface)`; radio grouping uses `var(--color-surface-secondary)` with a white checked option |
| Border | Shared token border on cards, selects and tooltip; tables use block-start row dividers; preview notice uses a 3px accent inline-start rule |
| Border radius | Shared 16px panel; `var(--radius-md)` selects, grouping and tooltip; `var(--radius-sm)` radio options; full-radius median tracks |
| Text — primary | Shared page heading; section headings 16px/600; component names and body/table values 14px/500; stat values 30px/600 with tabular numerals |
| Text — secondary | `var(--color-text-secondary)` for 12px supporting text, chart ticks, captions and sample sizes; inputs use 16px text |
| Spacing | 24px page/card-section rhythm, 16px stat-card gaps, shared 20px panel padding; 20px component-row and heading spacing; 14px/12px table cells |
| Interactive states | Native component select and Clear filter; one secondary export disclosure with a 16px download icon, CSV/PDF button choices, and disabled opacity .55; native grouping radios; native monthly-data/calculation disclosures; collapsible card summaries use a 2px `var(--color-accent-dark)` focus outline with 4px offset and `var(--radius-sm)` radius |
| Shadow | Shared `var(--shadow-card)` for panels, tooltip and checked grouping option |
| Accent usage | Accent-dark median line, selection and disclosure text; accent median bars; error overdue counts; success privacy label; info open-age icon |

**Collapsible summaries (2026-12-17):** Turn-around by component and Current workload use independent native `details` cards, initially open. Reuse the shared `.panel` surface, token border, 16px radius, shadow and 20px padding. The full heading is the summary control: 16px/600 primary title, 12px secondary description, 20px gap before expanded content, and a trailing 18px secondary-color chevron. The open chevron rotates 180 degrees; reduced-motion preference removes its transition. Keep the heading and workload period visible when collapsed, and remove the heading's bottom gap in that state.

**Pattern notes:** Four summary cards lead into the monthly trend and all-time component medians, followed by workload and recurring indicators. Keep scope, snapshot and reporting periods explicit. Stat suffixes use 12px/400. Empty durations use an em dash; no closure month becomes a false zero. The chart has token-backed dashed horizontal grid lines, a 3px median line, 3px dots, no animation and no line across missing months. A keyboard tooltip includes month, duration and closed-case sample size; a monthly data table is available in a native disclosure. Horizontal median bars pair component names, days and sample counts, sorted by duration. Workload sorts overdue then open counts; recurrence grouping uses native radios, with separate merged-duplicate and co-signer columns sorted by merge count then co-signers. No case content or links appear.

**Responsive and state notes:** Use component container queries and shrinking grid tracks. Tables become labeled rows when their container is narrow; monthly data stays a compact table. The chart keeps chronological geometry LTR in mirrored pages, while surrounding content uses logical properties. Loading/error states hide earlier figures; errors provide Retry. Natural empty components and no-open-case components have distinct absent-duration states. The standalone preview provides fictional role/state controls and starts globally as Admin; those controls are not part of the normal authenticated route or production HTML entry. Visuals confirmed 2026-12-14. The normal `/analytics` route uses validated API data and a live Snapshot label. During refresh and after errors, hide prior figures and component options. Permission failures use the existing centered lock state with Try again or Clear filter; no cached scope names remain visible. Account-scoped query keys and request cancellation prevent late responses from crossing accounts.

**Export pattern:** A quiet action row follows the filter/snapshot panel. Its 14px/600 heading and 12px secondary explanation state that downloads cover all aggregate sections and use a fresh access check. One secondary Download report button opens a token-styled panel with CSV and PDF choices and short format descriptions. The disclosure exposes expanded state, closes on outside click, Escape, or focus leaving the choices, and restores trigger focus after selection. The trigger fills narrow screens, shows a pending format label, and is disabled during loading, errors, permission denial, or an active export. A polite status line appears for pending/completion or failure. The preview simulates pending/completion; the live route downloads fresh server-authorized attachments and cancels a pending request when account or filter changes. The person accepted the revised one-button screen on 2026-12-16.

### Beta Feedback Modal

Files: `web/src/components/shared/BetaFeedback.tsx`, `web/src/components/layout/AppFrame.tsx`, `web/src/styles.css`
Last updated: 2026-12-17

| Property | Class / pattern |
| --- | --- |
| Background | `var(--color-surface)` dialog; `var(--color-surface-secondary)` context box |
| Border | `1px solid var(--color-border)` on dialog, fields, context box and footer divider |
| Border radius | `var(--radius-xl)` dialog; `var(--radius-md)` fields, context box and notice |
| Text | 16px/600 heading, 14px body and labels, 12px context/help/privacy; 16px inputs |
| Spacing | 20px dialog padding, 16px form gaps, 7px field gaps, 12px context padding; 16px dialog padding on phones |
| Interactive state | Shared secondary trigger and primary action; 2px accent-dark focus outline with 3px offset inside dialog |
| Shadow | `var(--shadow-card)` |
| Accent usage | Accent-dark eyebrow and focus outline; shared primary button |
| External link | Shared `.text-link` at 14px/600 with accent-dark text and accent hover; dialog focus outline applies to anchors |

The GitHub issues link appears below the introduction, opens the repository issues page in a new tab with `noopener noreferrer`, and states the new-tab behavior in its visible label. Keep one Beta feedback trigger beside the desktop profile menu and one inside the opened mobile navigation menu. The desktop trigger and profile menu must have distinct React sibling keys when keyed by route; duplicate keys caused extra, inert feedback buttons after navigation.

**Pattern notes:** Use a native `dialog` opened with `showModal()` for focus containment and Escape dismissal. Opening focuses Category; closing restores trigger focus and body scrolling. Ignore queued cleanup close events when the dialog has already reopened in React Strict Mode. Capture pathname when opening and show account email with explicit identified-feedback disclosure. Below 760px, the trigger becomes an icon with its accessible name retained; on phones, context rows and footer actions stack. Page changes close the modal. Visuals confirmed 2026-12-04. The live form uses React Hook Form with the shared schema: invalid fields show linked inline errors and receive focus. Errors use `var(--color-error)` at 14px; pending uses the info foreground and a polite status. Send and close controls disable during sending. Failure preserves input; success closes the dialog and uses the shared success toast.

---

## How to Use

Before building any component:

1. Check if a similar component already exists here
2. If yes — match its exact classes
3. If no — build it following ui-rules.md and ui-tokens.md, then add it here

After building any component — update this file with the component name, file path, and exact classes used.

---

## Components

### Feature 15 Admin Directory and Users

Files: `web/src/pages/AdminComponentsPage.tsx`, `web/src/pages/AdminUsersPage.tsx`, `web/src/pages/AdminControls.tsx`, `web/src/pages/adminData.tsx`, and `web/src/pages/admin.css`
Last updated: 2026-11-30

| Property | Class / pattern |
| --- | --- |
| Background | `.panel` and user cards use `var(--color-surface)`; selected layer/component rows use `var(--color-accent-muted)`; guidance uses info/success tokens |
| Border | `1px solid var(--color-border)` on panels, rows, fields, and dialogs; selected component uses `var(--color-accent)` |
| Border radius | 16px panels/dialog; 8–10px inputs, rows, and callouts; 999px role/status pills |
| Text — primary | `var(--color-text-primary)` for 16px/600 section headings and 13–14px/600 names |
| Text — secondary | `var(--color-text-secondary)` at 12px for descriptions and labels; `var(--color-text-muted)` at 11px for hints |
| Spacing | 18px page section gap; 20px panel/dialog padding; 10–14px row and field rhythm |
| Interactive states | Selected directory rows and tabs use accent color; search/select fields use accent border and `0 0 0 3px var(--color-accent-light)` focus ring |
| Shadow | `var(--shadow-card)` on shared panels and dialogs |
| Accent usage | `var(--color-accent)` for primary actions and selection; info/error/success semantic tokens for guidance and feedback |

**Pattern notes:** The directory uses a layer selector and visibly indented component rows beside one focused component panel for rank, members, and delegation rules. Layers are read-only in Admin: they cannot be added, removed, or renamed; the submission flow has fixed Academic, Administration, and Not sure categories. Components within a layer can still be managed. The vacant-owner tab lists only tracking ID, component, status, and due date; its reassignment dialog keeps the same metadata boundary. The user directory uses a searchable table on desktop and labeled cards with field names on narrow screens. Admin forms use the shared dialog surface and button variants. Feature 16 replaces local mock edits with a loading/error state and API-backed actions. The Senior Resolver row adds a Handover button that opens the shared dialog with an active Resolver picker; pending writes disable the submit button. Create user adds a Generate password checkbox and a one-time password notice. `.admin-generated-password` uses the shared success notice, token border/surface, an 8px radius, and wrapping selectable text. Blocked actions show a specific inline error. At phone widths, keep the app shell navigation horizontally scrollable inside the viewport and Admin content in a single column.

**Member actions (2026-12-17):** Pair Designate with a shield check, Handover with transfer arrows, Edit with a pencil, and Remove with a trash icon. Keep text labels and a 6px icon gap at desktop and mobile widths.

**Delegation rule actions (2026-12-17):** Use the same pencil icon and 6px gap for Edit; retain the trash icon for Remove.

### Feature 16 Searchable member picker

Files: `web/src/pages/AdminComponentsPage.tsx`, `web/src/pages/AdminControls.tsx`, and `web/src/pages/admin.css`
Last updated: 2026-11-30

| Property | Class / pattern |
| --- | --- |
| Background | Search, result, and selected-user surfaces use `var(--color-surface)`; hovered or active results use `var(--color-accent-muted)` |
| Border | Search, selected user, and result list use `1px solid var(--color-border)`; focused search uses `var(--color-accent)` |
| Border radius | 8px search/result/selected surfaces; selected status icon uses 50% |
| Text | Names use `var(--color-text-primary)` at 13px/600; email and availability use `var(--color-text-secondary)` at 11px; helper copy uses `var(--color-text-muted)` |
| Spacing | 7px picker gap; 9px 10px result padding; 7px 9px selected-user padding; 10px between selected-user elements |
| Hover and active | Results use `var(--color-accent-muted)`; unavailable accounts use muted text and a disabled cursor |
| Shadow | Results use `var(--shadow-card)` |
| Accent and focus | Search focus uses `0 0 0 3px var(--color-accent-light)`; selected status uses success surface/foreground tokens |
| Interaction | Search matches user name and email; Arrow keys and Enter select eligible results; Escape closes results; unavailable Admin and inactive accounts remain visible and disabled |

**Pattern notes:** The shared `AdminUserPicker` keeps a selected member visible with a secondary Change action. Its compact list scrolls within the dialog, and eligibility reasons appear alongside unavailable accounts. Keep search and result focus/selection states on the shared accent tokens, and selected-user confirmation on semantic success tokens.


### CCM Queue and Case Review Panel

Files: `web/src/pages/CcmQueuePage.tsx`, `web/src/components/complaints/OwnerMergeAction.tsx`, and merge styles in `web/src/styles.css`
Last updated: 2026-12-17

| Property | Class / pattern |
| --- | --- |
| Background | `.ccm-queue-panel`, `.ccm-stat-card`, `.ccm-case-detail`, and `.ccm-actions-panel` use `var(--color-surface)`; selected queue row uses `var(--color-accent-muted)` |
| Border | Panels, queue dividers, filters, action previews, and candidate results use `var(--color-border)`; selected candidate uses `var(--color-accent-light)` |
| Border radius | 14px stat cards, 16px shared panels/dialog, 8–10px controls and callouts, 999px semantic badges |
| Text — primary | `var(--color-text-primary)`; detail titles use 18px/600, panel headings follow the shared 16px/600 scale, queue titles use 13px/600 |
| Text — secondary | `var(--color-text-secondary)` for 11–13px explanatory copy; muted token for 10–12px helper text and timestamps |
| Spacing | 18px panel padding, 15–18px queue rows, 13–17px detail rhythm, 20px dialog padding, compact 8–12px action controls |
| Hover state | Queue and candidate rows use secondary surface; selected candidate and action tabs use accent-muted; focus uses a 3px accent-light ring |
| Shadow | Shared `var(--shadow-card)` on stat cards, panels, and the candidate dialog |
| Accent usage | Accent marks selected case, active action, category, selected candidate, and priority preview; semantic warning/success tokens identify raised flags and co-signers |

**Pattern notes:** Priority uses the shared `PriorityDeadlineFields` control: selecting Custom reveals Days/Hours and the same save-relative preview used by Owner triage and resumption. Switching queue cases restores their saved duration and clears unsaved values. The queue stays scannable in a left column while case details and one focused action form appear in a second column. At tablet widths the search field spans the queue header; below 700px the queue appears first and selection opens a separate review with Back to queue. Below 440px the summary cards form two columns with the third card spanning both, matching the dashboard summary grid. The queue and action controls use server data with loading, error, empty, and pending states. Keep AI routing suggestions hidden while that feature is off. Five action tabs share the available width, reflow to three columns on narrow phones, and keep the active state on the accent surface. CCM Forward uses a searchable component-selection modal grouped by Academic and Administration; each option shows the component and active Senior Resolver title, and a compact preview confirms the chosen Owner before forwarding. The forward modal reuses the merge picker dialog surface, search field, scrollable results, Escape and outside-click dismissal, and trigger focus restoration. The merge picker uses the shared 16px dialog pattern with surface background, border, shadow, 20px padding, and a scrollable bordered results area. Its search field has a 44px minimum height and a visible accent focus ring. Candidate rows use 8px corners and 10px padding; hover uses the secondary surface and selection uses the accent-muted surface with an accent border. CCM candidate search spans tracking ID, title, component, status, and co-signer count; its rows show tracking ID, title, component, status, and co-signer count. The non-CCM Owner picker uses the same dialog and row patterns, with server-side search and cursor-based Load more; it only returns same-component open cases. The Owner confirms the survivor in the dialog and sees the consequences before merging. Keep results keyboard-focusable and use the project color tokens.

The already-raised indicator uses a warning pill in the complaint list and a warning callout below the detail heading. Both use the same warning colors and callout treatment as the CCM review panel; keep the detail copy focused on duplicate review and possible merging. The merged-case callout follows the already-raised notice with an 8px gap; never use a negative top margin that lets these notices overlap. A case that has absorbed duplicates is protected from being merged away; show an informational notice using `var(--color-info-lightest)` and `var(--color-info-foreground)` with 9px 10px padding, 8px radius, and 11–12px text, then remove the Owner/CCM merge-as-duplicate action while leaving it selectable as a survivor target. Co-signer totals use a compact success pill beside the "People on this case" heading on detail (including zero) and in complaint list rows when the count is positive. Show totals only; identity remains behind the existing audited identity endpoint.

**Merged complaint notice (2026-12-17):** Keep its icon aligned with the heading and allow the survivor tracking link to wrap. Place status and owner in separate label/value groups: inline on desktop, exactly two stacked rows at 700px and below. Use 8px row spacing and a 7px label/value gap.

**Survivor status refresh (2026-12-17):** On the merged complaint status page, use the shared secondary button: `var(--color-surface)` background, `1px solid var(--color-border)` border, 8px radius, and `var(--color-text-dark)` text at 14px/500. Place a 16px refresh icon inline with an 8px gap; use 14px inline padding and a 44px minimum hit area. Keep the label on one line. Hover uses `var(--color-surface-secondary)`; there is no shadow or accent color. Keep the shared button focus and disabled treatments.

**Mobile queue navigation:** Queue precedes review in DOM order. At narrow widths, selection opens the review and focuses its heading; a bordered Back to queue button uses a 44px minimum hit area, 8px icon gap, and 14px inline padding, then restores focus to the selected row. Actions that finish a case return to the queue heading. Desktop retains the two-column queue/review view. Do not reverse these sections with CSS `order`.

**Desktop queue collapse (2026-12-17):** At widths above 700px, a 44px token-bordered icon button in the queue heading collapses the list into a 64px left rail while the review pane takes the remaining space. Match the collapsed sidebar notification treatment: accent-muted icon surface with a small accent count badge on the button, no separate count row. The button's accessible name announces the case count. Use the secondary surface and text tokens for hover and idle states and an accent-dark 2px focus outline. Keep the queue expanded when no review case exists; below 701px, hide the toggle and retain the existing queue-to-review navigation.

**Mobile action tabs (2026-12-17):** At 700px and below, show the five action tabs as one icon-only row with 44px minimum hit areas. Keep visible labels on desktop and give each tab an accessible name and title on mobile. Preserve the existing accent selected state and focus ring.

### Global Readability Type Scale

File: `web/src/styles.css`
Last updated: 2026-11-18

| Property | Class / pattern |
| --- | --- |
| Base text | Browser default 16px; no root scaling |
| Body / navigation | 14px, following `ui-rules.md` |
| Secondary / muted | 12px, following `ui-rules.md` |
| Section headings | 16px; larger page and display headings use responsive 24–56px scales |
| Stat values | 30px |
| Layout | Spacing, widths, and control dimensions remain unchanged |
| Colors | Continue using the existing theme tokens |

**Pattern notes:** Follow the project's three-level typography hierarchy: 16px section headings, 14px body/navigation text, and 12px secondary labels. Use 16px input text for comfortable entry and preserve the larger responsive display scale for the landing hero.

### Feature 01 App Shell and Feature 05–06 Read Views

Files: `web/src/components/layout/AppFrame.tsx`, `web/src/components/dashboard/DashboardPreview.tsx`, `web/src/components/complaints/ComplaintPreview.tsx`, `web/src/components/complaints/ComplaintDetailPreview.tsx`, `web/src/components/shared/StatusBadge.tsx`, `web/src/components/landing/HowItWorksSection.tsx`, `web/src/pages/ProtectedPage.tsx`, `web/src/pages/LandingPage.tsx`, `web/src/pages/LoginPage.tsx`, and `web/src/styles.css`
Last updated: 2026-12-17

| Property | Class / pattern |
| --- | --- |
| Main shell | `.app-layout` with 250px sidebar, 76px collapsed desktop rail; `.sidebar` and `.app-header` use token-backed surface and border colors |
| Sidebar | Compact `.nav-link` rows; active uses `var(--color-accent-muted)` surface and `var(--color-accent-dark)` text; collapsed links retain visible icons, accessible names, and hover titles |
| Page shell | centered `max-w-[1440px]`, responsive horizontal padding, 24px section rhythm |
| Cards | `rounded-2xl border border-border bg-surface`, `shadow-card`, 18–20px padding |
| Buttons | `primary-button` token-backed accent, `secondary-button` bordered surface |
| Status | `status-badge` with semantic token classes and small `status-dot` |
| Account header | `.header-user` pairs a 34px token-backed avatar with 14px name and 12px muted role; native profile disclosure contains the shared secondary Sign out button; Beta feedback stays beside the profile |
| Logout feedback | `.logout-error` uses the error token, secondary surface, compact padding, 14px text, and an alert role; button shows a disabled pending label while signing out |
| Auth loading | `.auth-loading` centers 14px muted status text on a full-height surface |
| Read-view card background | `.panel` uses `var(--color-surface)`; `.task-card` uses `var(--color-surface-secondary)` |
| Dashboard summary | `.dashboard-summary-item` uses the surface and border tokens, `var(--radius-xl)`, `16px` padding, and `12px` internal gaps; values use `24px/600`, labels use `12px` secondary text |
| Read-view border | `1px solid var(--color-border)` for panels, task cards, search, and filter controls |
| Read-view radius | `16px` panels, `11px` task cards, `8px` search/select controls, `999px` status and priority pills |
| Read-view text | Headings use 16px/600; body 14px; support copy 12px; filter labels 11px; all use theme text tokens |
| Read-view spacing | `.panel` padding 20px; `.complaint-filters` gap 12px and 14px vertical padding; `.task-card` padding 14px |
| Read-view interactive states | Search and selects use accent border plus `0 0 0 3px var(--color-accent-light)` focus ring; links change to accent on hover |
| Read-view shadow | `.panel` uses shared `var(--shadow-card)` |
| Read-view accent usage | Detail summary has a 3px accent top border; timeline role labels use accent-dark; statuses and priorities use semantic tokens |
| Detail layout | Overview and workflow actions appear first in source order with a 24px gap; show up to three workflow choices and put any further choices in a labeled More actions disclosure. Authorized Owners also get an Ownership and routing jump link. `.detail-layout` then pairs the case content with a people/privacy rail; tasks and response forms precede the timeline |
| Preview controls | `.preview-controls` uses a compact panel and labeled selectors; on narrow screens selectors stack full-width |
| Timeline and task content | Role labels use accent text; event details and remarks use secondary text; separators use the border token |
| Priority and due state | Priority uses semantic priority classes; overdue dates use the error token |
| Live data states | `.complaint-loading` centers muted progress text; `.complaint-error` uses the error surface and alert role; empty views keep the existing centered `.complaint-empty` pattern |
| Complaint filters | Search stays visible. Native `details` groups secondary filters behind a bordered summary with an active count; Clear filters appears whenever a search or filter is set. The desktop table changes to labeled cards based on its panel container width; pagination follows either presentation |
| Complaint pagination | `.complaint-pagination` uses a token-border top divider and 12px muted page text; `.pagination-button` reuses the 8px-radius `.secondary-button`, with 36px minimum height, 12px horizontal padding, and 8px icon gap |
| Pagination states | Disabled controls use `--color-surface-secondary` and muted text; keyboard focus uses a 3px `--color-accent-light` ring; enabled hover reuses the secondary-button surface hover |
| Identity detail | Identity loads separately from case detail and appears only when the API grants access; protected identity uses the existing lock icon and muted copy |
| Admin dashboard | Aggregate counts use the existing stat cards and rows; Admin complaint list/detail requests show the access error state |

**Pattern notes:** The authenticated shell uses a compact role-aware sidebar on desktop. A 36px bordered toggle collapses it to a 76px icon rail and lets the content fill the freed space; its hover and focus states use the shared secondary surface and accent outline. On small screens, a 64px header keeps the brand and a 44px native burger disclosure; the open menu shows role-specific navigation, account identity, Beta feedback, and Sign out. Desktop Beta feedback remains outside the profile disclosure, which contains Sign out. Keep logout errors inline below the header with `role="alert"`. The app shows centered muted text while restoring a session. The landing and login pages have a top-only public navbar. Dashboards use compact summary counts, one role-specific primary link on desktop, a full-width case list with deadlines, and a collapsed process-help disclosure; Admin receives aggregate counts only. On phones, summary cards use two columns with the last card spanning the row, and the dashboard primary link is hidden because the same destination is in navigation. Complaint filters expand on demand, wrap on desktop, and stack on narrow screens. Mobile cards lead with a linked title and tracking ID, then status/deadline and labeled component, owner, and priority fields; they preserve duplicate flags and co-signer counts. Pagination places Previous at the left, the live page count in the center, and Next at the right; narrow screens put the count above equal-width buttons. Pagination buttons use inline-flex icon alignment, visible keyboard focus, and a distinct disabled state. Case detail puts overview and workflow actions above the long-form case content in DOM order. The supporting rail contains people and privacy information. Timeline actors stay role-only; authorized complaint readers see staff names, titles, and roles in owner, task, and remark views. Complainer identity is fetched separately and shown only when the API allows it. Loading, empty, and error states reuse the muted text, border, and error tokens. The landing explainer uses three numbered steps, a privacy callout, and a login CTA. Keep all color references tied to tokens in `web/src/styles.css`.

**Task-first spacing and disclosures:** Keep 8px gaps in compact mobile summaries, 16px card grouping, and 24px between dashboard/detail sections. Page margins are 32px on desktop and 16px on phones. Disclosure controls use the surface, border, and text tokens, visible chevrons, and accent focus outlines. Added direction-dependent spacing uses logical properties. Desktop complaint cells wrap long values instead of forcing a wider table. Long disclosure/link/button labels and badges wrap within the available inline size. Workflow form grids use `minmax(0, 1fr)` so long native-select options cannot widen the form.

### Landing How It Works Section

File: `web/src/components/landing/HowItWorksSection.tsx`
Last updated: 2026-11-18

| Property | Class / pattern |
| --- | --- |
| Background | White page surface with white step cards |
| Border | `var(--color-border)` around step cards and privacy callout |
| Border radius | 15px step cards, 13px privacy callout, 11px icon tiles |
| Text — primary | Token-backed heading and step titles |
| Text — secondary | Token-backed descriptions and helper copy |
| Spacing | Three equal desktop columns, stacked on mobile; section uses page-shell spacing |
| Hover state | Accent color on login CTA link |
| Shadow | `var(--shadow-card)` on step cards |
| Accent usage | Accent icon tiles, numbered labels and link; success privacy callout |

**Pattern notes:** The section explains reporting, review/routing, and tracking the outcome, then clarifies privacy and links to login. It stays static and mock-only in Feature 01.

### Shared Button

File: `web/src/components/ui/button.tsx`
Last updated: 2026-11-18

| Property | Class / pattern |
| --- | --- |
| Background | `primary-button`, `secondary-button`, or `icon-button` variants |
| Border | Variant styling from shared token-backed CSS |
| Border radius | 8–9px via shared CSS button classes |
| Text — primary | Inherited button typography; primary uses `--color-accent-foreground` |
| Spacing | Component accepts `className` for context-specific sizing |
| Hover state | Defined by the matching shared CSS variant |
| Shadow | Primary variant uses the shared primary-button shadow |
| Accent usage | Accent color comes from CSS variables |

**Pattern notes:** Use the shared button component for interactive buttons; use its `primary`, `secondary`, and `ghost` variants. The component preserves native button attributes and defaults to `type="button"` to avoid accidental form submission.

### Complaint Workflow Actions

File: `web/src/components/complaints/ComplaintDetailPreview.tsx` and workflow styles in `web/src/styles.css`
Last updated: 2026-11-20

| Property | Class / pattern |
| --- | --- |
| Background | Shared `.panel` surface; selected action uses `--color-accent-muted` |
| Border | `--color-border` for panels and action options; `--color-accent` for selected action |
| Border radius | 16px panels, 10px action options, shared field/button radii |
| Text — primary | Existing 16px section headings and 13px action labels |
| Text — secondary | `--color-text-secondary` for status details; muted token for helper text |
| Spacing | 16px panel rhythm and 12px action option padding; mobile workflow footer stacks status and action with a 10px gap |
| Hover state | Action option uses accent border and muted accent surface; focus uses a 3px accent-light ring; confirmation button uses the shared primary hover |
| Shadow | Shared `.panel` shadow |
| Accent usage | Accent identifies the selected action; errors use the shared error token; buttons use shared variants |

**Pattern notes:** Actions are derived from server authorization hints and rechecked by the API. Keep fields grouped under the selected action, use existing `.field-block` styles, show mutation errors in the error token, and preserve the stacked layout on narrow screens. On phones, stack and center the workflow footer status and confirmation button; keep the button label on one line. Resolver actions identify the writable task they update. Rework returns proposed tasks to `In progress`; the Owner retains task reassignment and ownership controls while the assigned resolver resumes operational work.

### Login Card

File: `web/src/pages/LoginPage.tsx` and login styles in `web/src/styles.css`
Last updated: 2026-12-15

| Property         | Class / pattern |
| ---------------- | --- |
| Background       | `.login-page` uses `--color-background`; `.login-card` and inputs use `--color-surface` |
| Border           | `.login-card` and inputs use `--color-border`; errors use `--color-error` |
| Border radius    | 18px outer card, 7px inputs, 8px error callout, shared button radius |
| Text — primary   | 24px form heading, 32px service headline, 16px input text |
| Text — secondary | 14px supporting copy and labels; 12px muted placeholder and footer text |
| Spacing          | 42–44px desktop panel padding; 30px at 760px and 24px at 560px; 14px label rhythm |
| Hover state      | `.login-submit` uses the shared primary button hover; inputs use accent border and a 3px token-backed focus ring |
| Shadow           | `--shadow-card` on the outer login card |
| Accent usage     | Token-backed accent for lock icon, eyebrow marker, focused inputs, and primary action |

**Pattern notes:**
The left panel uses a muted accent gradient and lock tile for service/privacy copy; the right panel contains the university email/password form. Authentication errors appear inline above the submit action with `role="alert"`. With correct credentials for an inactive account, show “Your account is inactive. Please wait for an Admin to activate it.” Unknown emails and incorrect passwords use the generic credentials error. The submit button spans the form width and shows a disabled wait state while signing in. Preserve labels, focus visibility, the project's 16/14/12px typography hierarchy, and the shared Button component; all colors use theme tokens.

### Landing Navbar

Files: `web/src/pages/LandingPage.tsx`, `web/src/styles.css`
Last updated: 2026-12-16

| Property         | Class or value |
| ---------------- | -------------- |
| Background       | `var(--color-surface)` on the public page and mobile menu |
| Border           | `1px solid var(--color-border)` beneath `.landing-nav` and around the mobile menu trigger |
| Border radius    | `var(--radius-md)` on the mobile trigger and menu links |
| Text — primary   | `.brand` uses `var(--color-text-primary)` with 19px/650 brand text |
| Text — secondary | `.public-links` and `.landing-mobile-links a` use 14px/500 `var(--color-text-secondary)` |
| Spacing          | 24px gap in the landing nav; aligned inline padding shared with `.landing-footer`; 23px desktop link gap; 10px inline menu-link padding |
| Hover state      | Links use `var(--color-accent-dark)`; mobile menu links also use `var(--color-surface-secondary)`; trigger uses the secondary surface when hovered or open |
| Focus state      | 2px `var(--color-accent-dark)` outline on the trigger and mobile links |
| Shadow           | `var(--shadow-card)` on the expanded mobile menu |
| Accent usage     | Accent appears on link hover and visible keyboard focus |

**Pattern notes:** The landing header and footer share the same content edges. Desktop keeps Home, Login, and Student Sign Up visible. At phone widths, a native `details`/`summary` burger control reveals the same links in a full-width surface below the header; its bars form a close icon while open. Keep the trigger and menu links easy to tap and preserve the summary's accessible name. This pattern is scoped to the landing page; login and sign-up retain their existing public header.

### Landing Hero

File: components/homepage/Hero.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                                          |
| ---------------- | -------------------------------------------------------------------------------------------------------------- |
| Background       | `border border-border bg-surface` with `landing-hero-glow`                                                     |
| Border           | `border border-border` with `border-b border-border` separating copy from preview                              |
| Border radius    | `landing-button-*` on buttons, `rounded-[26px]` on browser frame                                               |
| Text — primary   | `text-[clamp(2.75rem,7vw,4.625rem)] font-semibold leading-[0.94] tracking-[-0.045em] text-text-slate`         |
| Text — secondary | `text-base leading-7 text-text-secondary sm:text-lg`                                                           |
| Spacing          | `px-6 py-16 sm:px-10 sm:py-20 lg:px-16 lg:py-24`, buttons in `mt-9 flex ... gap-3`, preview in `px-4 pt-7`   |
| Hover state      | Shared hover from `landing-button-primary` and `landing-button-secondary`                                      |
| Shadow           | `landing-browser-shadow` on the dashboard image frame                                                          |
| Accent usage     | `landing-hero-glow` pastel band plus `landing-button-primary` primary CTA and `landing-button-secondary` secondary CTA |

**Pattern notes:**
Hero sections use the soft multicolor glow helper, centered headline copy, paired CTA buttons, and a large bordered product preview resting on a muted surface strip.

### Split Feature Panel

File: components/homepage/HowItWorks.tsx and components/homepage/Features.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| Background       | `landing-panel landing-grid` outer shell with `bg-surface` content and `bg-surface-tertiary` media side |
| Border           | `border border-border` outer shell with repeated `border-b border-border` item dividers        |
| Border radius    | `rounded-[22px]` to `rounded-[28px]` on inset media cards                                      |
| Text — primary   | `text-[clamp(2.2rem,5vw,3.6rem)] font-semibold ... text-text-slate`, item titles `text-lg font-semibold text-text-primary` |
| Text — secondary | `text-base leading-7 text-text-secondary`                                                      |
| Spacing          | Headings `px-9 py-9 sm:px-12 sm:py-12 lg:px-14 lg:py-16`, list rows `px-9 py-7`, media `px-6 py-10` |
| Hover state      | `none`                                                                                         |
| Shadow           | `landing-card-shadow` on image card in `HowItWorks`; plain bordered inset card in `Features`  |
| Accent usage     | `border-l-2 border-accent pl-5` for the first left-side callout, `border-l-2 border-success pl-5` for the middle right-side callout |

**Pattern notes:**
Feature storytelling panels alternate which side carries the visual. Copy stacks in bordered rows, and one row gets a colored left rule to anchor the section without changing the white card surfaces.

### Testimonial Section

File: components/homepage/SuccessStory.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------- |
| Background       | `landing-panel bg-surface`                                                                    |
| Border           | `border border-border`                                                                        |
| Border radius    | `rounded-full` on avatar only                                                                 |
| Text — primary   | `text-[clamp(2rem,4.1vw,3.2rem)] font-medium leading-[1.18] tracking-[-0.04em] text-text-slate` |
| Text — secondary | `text-sm text-text-secondary`                                                                 |
| Spacing          | `px-6 py-16 sm:px-10 sm:py-20 lg:px-16 lg:py-24`, avatar row `mt-9 flex ... gap-3`           |
| Hover state      | `none`                                                                                        |
| Shadow           | `none`                                                                                        |
| Accent usage     | `text-xs font-semibold uppercase tracking-[0.22em] text-accent` for section eyebrow          |

**Pattern notes:**
Social proof is centered and quiet: one accent eyebrow, a large editorial quote, then a compact identity row with the avatar and role.

### CTA Banner

File: components/homepage/CTASection.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------------------- |
| Background       | `landing-panel landing-hero-glow`                                                                           |
| Border           | `border border-border`                                                                                      |
| Border radius    | `landing-button-*` on buttons                                                                                |
| Text — primary   | `text-[clamp(2.5rem,6vw,4.5rem)] font-semibold leading-[0.96] tracking-[-0.045em] text-text-slate`        |
| Text — secondary | `text-base leading-7 text-text-secondary sm:text-lg`                                                        |
| Spacing          | `px-6 py-16 sm:px-10 sm:py-20 lg:px-16 lg:py-24`, actions in `mt-9 flex ... gap-3`                         |
| Hover state      | Shared hover from `landing-button-primary` and `landing-button-secondary`                                  |
| Shadow           | `none`                                                                                                      |
| Accent usage     | Same dark primary CTA and pastel glow pattern as the hero                                                   |

**Pattern notes:**
Bottom conversion banners reuse the hero treatment exactly, only with tighter copy width and no embedded product screenshot.

### ConnectedAccounts

File: components/profile/ConnectedAccounts.tsx
Last updated: 2026-06-04

| Property      | Class                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| Section shell | `rounded-2xl border border-border bg-surface p-6 shadow-card`                                         |
| Row           | `flex items-center justify-between gap-4 rounded-xl border border-border p-4`                         |
| Icon wrapper  | `flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-linkedin-light`               |
| Connect btn   | `rounded-lg bg-linkedin px-4 py-2 text-sm font-medium text-linkedin-foreground transition-opacity hover:opacity-90 disabled:opacity-60` |
| Save btn      | `rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60` |
| Disconnect    | `text-xs text-text-muted underline underline-offset-2 hover:text-text-secondary`                      |
| Error text    | `text-xs text-error`                                                                                   |

**Pattern notes:**
Client component with 3 button states: Connect (no context) → "I'm Connected" (pending context, new tab open) → Disconnect (connected). State held locally; `isConnected` initialised from server-fetched `linkedinConnected` prop. Fetch pattern matches `handleGenerate` in ResumeSection — plain `fetch` with loading/error state, no `useTransition`.

---

### Landing Buttons

File: app/globals.css
Last updated: 2026-06-03

| Property         | Class                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------- |
| Background       | `landing-button-primary` uses a dark token-based gradient, `landing-button-secondary` uses a soft surface fill |
| Border           | `landing-button-primary` has a dark mixed border, `landing-button-secondary` uses `var(--color-border)` |
| Border radius    | `var(--radius-md)`                                                                            |
| Text — primary   | `landing-button-primary` sets `color: var(--color-accent-foreground)`                        |
| Text — secondary | `landing-button-secondary` sets `color: var(--color-text-primary)`                           |
| Spacing          | `min-height: 3rem`, `padding: 0.75rem 1.5rem`, `font-size: 0.875rem`, `font-weight: 500`    |
| Hover state      | Primary lifts and brightens, secondary lightens and shifts border toward accent              |
| Shadow           | Primary gets depth shadow plus inset highlight, secondary gets a subtle card-like shadow     |
| Accent usage     | Focus ring uses `var(--color-accent)`                                                        |

**Pattern notes:**
All landing-page CTAs should use these shared semantic classes instead of duplicating button styling inline. This keeps contrast and polish consistent across navbar, hero, and footer CTA areas.

### Landing Footer

Files: `web/src/pages/LandingPage.tsx`, `web/src/styles.css`
Last updated: 2026-12-16

| Property         | Class or value |
| ---------------- | -------------- |
| Background       | `var(--color-surface)` |
| Border           | `1px solid var(--color-border)` on top |
| Border radius    | None |
| Text — primary   | Copyright uses 13px `var(--color-text-secondary)` |
| Text — secondary | Contact link uses 13px/600 `var(--color-accent-dark)` |
| Spacing          | 16px block padding, the same inline content edge as the landing header, and a 16px/24px gap |
| Hover state      | Contact link underlines with a 3px offset |
| Focus state      | 2px `var(--color-accent-dark)` outline with 4px offset |
| Shadow           | None |
| Accent usage     | Contact link only |

**Pattern notes:** Keep the footer minimal: a current-year CampusCare copyright line and a Contact us link to the existing GitHub Issues page. The external link opens in a new tab and has an explicit accessible label. On phones, stack the two items from the same left edge as the header brand; on desktop, place them at opposite ends of the shared content width.

### Analytics Logout Link

File: components/analytics/PostHogLogoutLink.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | Inherited through `className`; current usage passes `bg-surface`                      |
| Border           | Inherited through `className`; current usage passes `border border-border`            |
| Border radius    | Inherited through `className`; current usage passes `rounded-md`                      |
| Text — primary   | Inherited through `className`; current usage passes `text-sm font-medium text-text-primary` |
| Text — secondary | `none`                                                                                |
| Spacing          | Inherited through `className`; current usage passes `min-h-10 px-4 py-2`              |
| Hover state      | Inherited through `className`; current usage passes `hover:bg-surface-secondary`      |
| Shadow           | `none`                                                                                |
| Accent usage     | `none`                                                                                |

**Pattern notes:**
Analytics wrapper links should preserve the exact visual classes of the link or button they replace. The component owns only the PostHog reset behavior and must not introduce standalone styling.

---

### Profile Attention Banner

File: components/profile/ProfileAttentionBanner.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                          |
| Border           | `border border-border`                                                                |
| Border radius    | `rounded-2xl`                                                                         |
| Text — primary   | `text-sm font-semibold text-text-primary`                                             |
| Text — secondary | `text-sm text-text-secondary`                                                         |
| Spacing          | `p-6`, banner layout `flex items-start justify-between gap-6`                         |
| Hover state      | `none`                                                                                |
| Shadow           | `shadow-card`                                                                         |
| Accent usage     | SVG ring stroke uses `var(--color-accent)`; warning badges use `bg-warning text-warning-foreground` |

**Pattern notes:**
Completion ring is a pure SVG circle with `stroke-dashoffset` driven by the `completionPercent` prop. Missing field badges use `rounded-sm` (not pill) with warning color. Ring is 88×88px, radius 34, stroke-width 8.

---

### Connected Accounts

File: components/profile/ConnectedAccounts.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                          |
| Border           | `border border-border` outer card; `border border-border` inner provider row          |
| Border radius    | `rounded-2xl` outer, `rounded-xl` provider row, `rounded-lg` icon box                |
| Text — primary   | `text-sm font-medium text-text-primary`                                               |
| Text — secondary | `text-xs text-text-muted`                                                             |
| Spacing          | `p-6` card, `p-4` provider row                                                        |
| Hover state      | `hover:opacity-90` on connect button                                                  |
| Shadow           | `shadow-card`                                                                         |
| Accent usage     | LinkedIn button uses `bg-linkedin text-linkedin-foreground`; icon box `bg-linkedin-light` |

**Pattern notes:**
Each provider row is a self-contained flex row with icon, name/status text, and an action button on the right. LinkedIn brand colors always come from the `linkedin` token, never hardcoded.

---

### Resume Section

File: components/profile/ResumeSection.tsx
Last updated: 2026-06-04

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface` card, `bg-surface-secondary` drop zone default                           |
| Border           | `border border-border` card; `border-2 border-dashed border-border` drop zone         |
| Border radius    | `rounded-2xl` card, `rounded-xl` drop zone, `rounded-full` upload icon ring           |
| Text — primary   | `text-sm font-medium text-text-primary`                                               |
| Text — secondary | `text-xs text-text-muted`                                                              |
| Spacing          | `p-6` card, `py-10` drop zone, `mt-4 flex flex-col gap-3` footer area                 |
| Hover state      | `hover:bg-surface-secondary` Select Resume + Generate buttons; `hover:opacity-90` Extract button |
| Shadow           | `shadow-card` card, `shadow-card` upload icon ring                                    |
| Accent usage     | `border-accent bg-accent-muted` when dragging; Extract button `bg-accent text-accent-foreground` |

**Pattern notes:**
Drop zone switches from `border-border bg-surface-secondary` to `border-accent bg-accent-muted` on `isDragging`. Hidden `<input type="file">` triggered by the Select Resume button via a `ref`. Only PDF files accepted. `Extract Profile` button only renders when a resume exists (`existingResumeUrl || fileName`). Accepts `onExtracted` callback prop. Uses separate `useTransition` instances: `isExtracting` for the extract flow, `isGenerating` for the generate flow. Generate button calls `POST /api/resume/generate`, then opens `/api/resume/download` in a new tab on success. Both action rows show error/success feedback below the button using `text-sm text-error` / `text-sm text-success`.

### Profile Page Client

File: components/profile/ProfilePageClient.tsx
Last updated: 2026-06-04

Thin client wrapper that owns the `useRef<ProfileFormHandle>` connecting `ResumeSection.onExtracted` to `ProfileForm.applyExtracted`. Has no visible UI of its own — renders `<ResumeSection>` then `<ProfileForm>` with the ref wired between them.

---

### Profile Form

File: components/profile/ProfileForm.tsx
Last updated: 2026-06-03

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                          |
| Border           | `border border-border` card; `border-t border-border` section dividers; `border border-border` work entry cards |
| Border radius    | `rounded-2xl` outer card, `rounded-xl` work entry cards, `rounded-lg` inputs/selects/buttons |
| Text — primary   | `text-sm font-semibold text-text-primary` section headings; `text-sm text-text-primary` body |
| Text — secondary | `text-xs font-medium uppercase tracking-wide text-text-secondary` form labels         |
| Spacing          | `p-6` body, `px-6 py-5` header, `px-6 py-4` footer, `space-y-8` section gaps         |
| Hover state      | `hover:bg-surface-secondary` secondary buttons; `hover:opacity-90` primary/Save button |
| Shadow           | `shadow-card`                                                                         |
| Accent usage     | `focus:ring-1 focus:ring-accent` on all inputs; `bg-accent-light text-accent` skill tags; `bg-accent text-accent-foreground` Save button |

**Pattern notes:**
Form labels use `text-xs font-medium uppercase tracking-wide` — all caps with letter-spacing, not sentence case. Tag inputs render removable pill chips with `bg-accent-light text-accent`. Work Experience entries are individually bordered sub-cards inside the main form card. Month/Year pickers use two adjacent `<select>` elements. Save Profile button is full-width at the bottom of the card.

---

### SearchControls

File: components/find-jobs/SearchControls.tsx
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                          |
| Border           | `border border-border`                                                                |
| Border radius    | `rounded-2xl` card, `rounded-lg` inputs and button                                   |
| Text — primary   | `text-sm text-text-primary`                                                           |
| Text — secondary | `text-xs font-medium uppercase tracking-wide text-text-secondary` labels              |
| Spacing          | `p-6` card, `gap-4` grid                                                              |
| Hover state      | `hover:opacity-90` Find Jobs button                                                   |
| Shadow           | `shadow-[0px_1px_3px_rgba(0,0,0,0.1),0px_1px_2px_-1px_rgba(0,0,0,0.1)]`             |
| Accent usage     | `bg-accent text-accent-foreground` button; `focus:ring-accent` inputs; `bg-success-lightest border-success-light text-success-foreground` success banner |

**Pattern notes:**
Three-column grid at `sm:` breakpoint — job title (with search icon), location, Find Jobs button aligned to bottom. Success banner uses `✨` emoji + green pill. Button disabled when job title empty or search in progress.

---

### JobFilters

File: components/find-jobs/JobFilters.tsx
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                          |
| Border           | `border border-border` on inputs and selects                                          |
| Border radius    | `rounded-lg`                                                                          |
| Text — primary   | `text-sm font-medium text-text-primary`                                               |
| Text — secondary | `text-text-muted` placeholder and chevron icons                                       |
| Spacing          | `gap-3` layout, `gap-2` dropdown row                                                  |
| Hover state      | `none`                                                                                |
| Shadow           | `none`                                                                                |
| Accent usage     | `focus:ring-accent focus:border-accent`                                               |

**Pattern notes:**
`appearance-none` on `<select>` with absolute `ChevronDown` icon overlay. Filter/sort dropdowns sit in a flex row on the right; text search stretches to fill the left. All filter/sort changes reset pagination to page 1 (handled by parent).

---

### JobsTable

File: components/find-jobs/JobsTable.tsx
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`, `hover:bg-surface-secondary` rows                                       |
| Border           | `border border-border` card, `border-b border-border` row separators                 |
| Border radius    | `rounded-2xl` card, `rounded-full` score bar, `rounded-lg` company icon box          |
| Text — primary   | `text-sm font-medium text-text-primary` company; `text-sm text-text-primary` role    |
| Text — secondary | `text-xs font-medium uppercase tracking-wide text-text-secondary` column headers; `text-sm text-text-muted` date |
| Spacing          | `px-6 py-3` headers, `px-6 py-4` cells                                               |
| Hover state      | `hover:bg-surface-secondary` on `<tr>`                                                |
| Shadow           | `shadow-[0px_1px_3px_rgba(0,0,0,0.1),0px_1px_2px_-1px_rgba(0,0,0,0.1)]`             |
| Accent usage     | Score bar fill: `bg-success` (≥80), `bg-info` (60-79), `bg-warning` (<60); source badge `bg-accent-light text-accent` for Search |

**Pattern notes:**
Each cell wraps its content in `<Link href="/find-jobs/{id}">` for full-row clickability. Score bar is `h-1 w-24 bg-border-light` track with colored fill div driven by `style={{ width: \`${score}%\` }}`. Company icon uses `Building2` from lucide as a placeholder. Source badge is pill-shaped. Accepts optional `isLoading` prop — dims table with `opacity-60 transition-opacity` during server fetch and skips empty-state when loading.

---

### JobsPagination

File: components/find-jobs/JobsPagination.tsx
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface` on page number and Previous/Next buttons                                 |
| Border           | `border border-border`                                                                |
| Border radius    | `rounded-lg`                                                                          |
| Text — primary   | `text-sm font-medium text-text-primary`                                               |
| Text — secondary | `text-sm text-text-muted` "Showing X to Y of Z" label                                |
| Spacing          | `gap-1` between page buttons, `h-8 w-8` page number buttons                          |
| Hover state      | `hover:bg-surface-secondary` on Previous/Next and inactive page numbers               |
| Shadow           | `none`                                                                                |
| Accent usage     | `bg-accent text-accent-foreground` active page button                                 |

**Pattern notes:**
`getPageNumbers()` returns ellipsis items as `"..."` strings alongside page numbers. Always shows first/last page; ellipsis collapses middle range. `disabled:opacity-40` on Previous/Next at boundaries. Returns `null` when `totalCount === 0`.

---

### Job Details Page

File: app/find-jobs/[id]/page.tsx and components/job-details/*
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Page shell       | `mx-auto flex min-h-[calc(100vh-4rem)] max-w-[820px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-0` |
| Cards            | `rounded-2xl border border-border bg-surface p-6 shadow-card`; research card uses `overflow-hidden` and a `border-b border-border` header |
| Header icon      | `flex h-14 w-14 ... rounded-2xl border border-border bg-surface-secondary`; info icons use `h-10 w-10 rounded-xl` with token backgrounds |
| Text — primary   | Page title `text-2xl font-semibold leading-8 text-text-primary`; card headings `text-base font-semibold leading-6 text-text-primary`; body `whitespace-pre-line text-sm font-medium leading-6 text-text-primary` |
| Text — secondary | Section eyebrows `text-xs font-semibold uppercase leading-4 tracking-wide text-text-secondary`; labels `text-xs font-medium uppercase leading-4 tracking-wide text-text-muted` |
| Buttons          | Primary CTA `min-h-12 w-full rounded-lg bg-accent px-4 py-3 text-sm font-medium text-accent-foreground`; secondary external link `min-h-10 rounded-lg border border-border bg-surface px-4 py-2` |
| Badges           | Match score `rounded-full bg-success-lightest px-3 py-1 text-xs font-medium text-success-foreground`; matched skills `bg-success-lightest text-success-foreground`; gap skills `bg-accent-muted text-accent` |
| Empty state      | `flex min-h-64 flex-col items-center justify-center px-6 py-14 text-center` with `h-12 w-12 rounded-2xl bg-surface-secondary` icon shell and `bg-accent-muted text-accent` helper badge |

**Pattern notes:**
Job detail pages use a narrow centered column rather than the full dashboard width. Job descriptions render the complete stored text with `whitespace-pre-line`, append any populated structured bullet sections, and show a bordered `View Full Job Post` notice when the saved Adzuna preview ends with `…` or `...`. Company research now renders a saved 9-field dossier read-only; once research exists, the generate action is hidden. Authenticated app pages pass `isAuthenticated` to `Navbar` so the top-right user icon and sign-out action match the signed-in designs.

### Company Research Dossier

File: components/job-details/CompanyResearch.tsx and components/job-details/ResearchCompanyButton.tsx
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface` outer card; `bg-surface-secondary` inner dossier panels                  |
| Border           | `border border-border` outer card and inner panels; `border-b border-border` header; `border-t border-border` sources footer |
| Border radius    | `rounded-2xl` outer card, `rounded-xl` panels, `rounded-lg` section icons and button, `rounded-full` tags |
| Text — primary   | `text-base font-semibold leading-6 text-text-primary` card heading; `text-sm font-semibold leading-5 text-text-primary` section headings; `text-sm font-medium leading-6 text-text-primary` body |
| Text — secondary | `text-xs font-medium uppercase tracking-wide text-text-muted` source label; `text-xs text-error` and `text-xs text-success` button feedback |
| Spacing          | Header `p-6`, body `p-6` with `gap-6`, inner panels `p-4`, list items `space-y-2`     |
| Hover state      | Research button `hover:opacity-90`; source links `hover:text-text-primary`            |
| Shadow           | `shadow-card` on outer card only                                                      |
| Accent usage     | Button `bg-accent text-accent-foreground`; tech tags `bg-accent-muted text-accent`; section icon shells rotate between `bg-accent-muted`, `bg-success-lightest`, and `bg-info-lightest` token backgrounds |

**Pattern notes:**
The research card preserves the Feature 12 card shell and header, then swaps between an empty state with a client action and a dense read-only dossier. The client action lives in its own component, uses plain `fetch` plus `useTransition`, and calls `router.refresh()` after the API saves research. Dossier sections should stay compact, token-driven, and source-linked; do not add a refresh action unless Feature 13 scope changes.

---

### StatsBar

File: components/dashboard/StatsBar.tsx
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                          |
| Border           | `border border-border`                                                                |
| Border radius    | `rounded-2xl`                                                                         |
| Text — primary   | `text-3xl font-semibold leading-9 text-text-primary` stat value                       |
| Text — secondary | `text-sm font-medium text-text-secondary` label; `text-xs text-text-muted` sub-label  |
| Spacing          | `p-6` card, `mt-2` between value and trend row, `gap-2` trend row                    |
| Trend badge      | `rounded-sm bg-success-lightest px-2 py-0.5 text-xs font-medium text-success-darker` |
| Shadow           | `shadow-card`                                                                         |

**Pattern notes:**
Four cards in a responsive grid (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`). Trend badge only renders when a `trend` string is present. Badge uses `TrendingUp` lucide icon at `h-3 w-3`.

---

### RecentActivity

File: components/dashboard/RecentActivity.tsx
Last updated: 2026-06-05

| Property         | Class                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Background       | `bg-surface`                                                                          |
| Border           | `border border-border`                                                                |
| Border radius    | `rounded-2xl`                                                                         |
| Text — primary   | `text-sm font-medium leading-5 text-text-primary` activity text                       |
| Text — secondary | `text-xs text-text-muted` timestamp                                                   |
| Spacing          | `p-6` card, `mt-5 space-y-5` list, `gap-3` item row                                  |
| Shadow           | `shadow-card`                                                                         |
| Dot — job_found  | outer `h-4 w-4 rounded-full bg-success-light`, inner `h-2 w-2 rounded-full bg-success-alt` |
| Dot — researched | outer `h-4 w-4 rounded-full bg-info-light`, inner `h-2 w-2 rounded-full bg-info`     |

**Pattern notes:**
Activity dots use inline `style` with CSS variables for the exact token colors (success-light/success-alt, info-light/info) since Tailwind v4 generates classes from these tokens but the dot outer ring needs the `background` shorthand. `mt-0.5` on the dot aligns it with the first line of multi-line activity text.

---

### Analytics Charts

File: components/dashboard/AnalyticsCharts.tsx
Last updated: 2026-06-05

| Property      | Value                                                                           |
| ------------- | ------------------------------------------------------------------------------- |
| Library       | `recharts` — `BarChart`, `AreaChart`, `ResponsiveContainer`                     |
| Chart height  | `h-55` (220px) container, `ResponsiveContainer width="100%" height="100%"`      |
| Grid lines    | `vertical={false}`, `stroke="var(--color-border)"`, `strokeDasharray="4 4"`    |
| Axis labels   | `fill: "#9CA3AF"`, `fontSize: 12`, `axisLine={false}`, `tickLine={false}`       |
| Tooltip       | `borderRadius: 8`, `border: "1px solid var(--color-border)"`, `fontSize: 12`   |
| Research bars | `fill="var(--color-info)"`, `radius={[4,4,0,0]}`, `maxBarSize={40}`             |
| Jobs area     | `stroke="var(--color-accent)"`, `strokeWidth={3}`, gradient fill id `jobsGradient` (opacity 0.2→0) |
| Match bars    | `fill="var(--color-success)"`, `radius={[4,4,0,0]}`, `maxBarSize={60}`          |
| Card shell    | `rounded-2xl border border-border bg-surface p-6 shadow-card`                  |

**Pattern notes:**
Three named exports from one file — `CompanyResearchChart`, `JobsOverTimeChart`, `MatchDistributionChart`. All are `"use client"` (recharts needs browser). Colors use CSS variable references (`var(--color-*)`) so they stay token-driven inside recharts props. Left margin is `left: -20` on all charts to trim excess YAxis whitespace. Area gradient defined in `<defs>` with id `jobsGradient`.

### Submit Complaint Form

File: `web/src/pages/SubmitComplaintPage.tsx` and submit form styles in `web/src/styles.css`
Last updated: 2026-12-17

| Property         | Class / pattern |
| ---------------- | --------------- |
| Background       | `var(--color-surface)` form cards; subtle token surfaces for notices and selected states |
| Border           | `var(--color-border)`; accent token for selected fields and focus |
| Border radius    | 16px cards, 10px choice cards, 8–9px fields and file rows |
| Text — primary   | `var(--color-text-primary)` headings, `var(--color-text-dark)` labels |
| Text — secondary | `var(--color-text-secondary)` helper copy; `var(--color-text-muted)` hints |
| Spacing          | 20px card padding, 16px between major sections, 12px choice-card padding, 9px choice gap, 7px field gap |
| Hover state      | Choice cards and upload zone use accent-light border with accent-muted surface |
| Shadow           | `var(--shadow-card)` on form cards |
| Accent usage     | Accent token for selected radio, focus, step indicators, links; semantic success/info/error tokens for messages |

**Pattern notes:** Keep the submit form in a one-column content layout with a desktop side rail; stack the four numbered steps and place Submit last on narrower screens. Category and identity choices use bordered selectable cards. Academic, Administration, and Not sure each have a distinct token-backed icon; mobile shows the three icons as compact choices with accessible names and a visible selected border, while desktop retains labels and supporting copy. Group optional choices with native checkbox controls. Inputs share an 8px radius and 10–11px internal padding; use a 3px accent-light focus halo. Keep validation text next to the related control, expose errors and confirmation with live-region semantics, and use only project CSS variables for color.

Academic submission adds a labeled native subcategory dropdown above the component dropdown, reusing `.field-block` spacing, field surfaces, borders, radii, and focus rings. The subcategory field has no explanatory helper line. Core Academic is the default and contains all eligible Academic components except Proctorial Body; Disciplinary Body contains only Proctorial Body. This grouping matches the normalized component name and is presentation-only; Admin renaming Proctorial Body moves it into Core Academic. Both groups submit the existing Academic category and component ID. Changing subcategory selects the department when available or the first eligible component and clears anonymous resolver/acknowledgment state. Unavailable components show an inline status with CCM guidance and cannot be submitted. Keep the two dropdowns stacked at all widths. Hidden file inputs inside `.field-block` must retain 1px width with zero padding/border so the generic full-width input style cannot cause horizontal overflow.

Feature 04 preserves these visual patterns while replacing mock selectors and confirmation with API-backed component/resolver choices, per-file upload status, inline request errors, and navigation to the created complaint route.

Submission results use the shared `ToastProvider`: a fixed, dismissible token-styled notification remains mounted across route changes, announces success politely and failure assertively, and dismisses automatically after five seconds.

Validation appears beside the affected control after the first submit attempt. Required complaint details, the selected component, and anonymous sharing acknowledgment/resolver use `aria-invalid` and linked descriptions. The description requires at least 150 non-whitespace characters, is limited to 20,000 characters, and shows progress in a live count. Keep the submit action available so users can trigger and understand validation.

Feature 18 writing assistant uses the existing 17px padded side-rail card on desktop, a token-backed accent icon, and three full-width action rows. On mobile, a 44px icon button at the right of the "Tell us what happened" heading opens the assistant in a viewport-safe, scrollable native dialog; the adjacent category suggestion icon opens a matching dialog. Both icon buttons use an accent-muted surface, accent-light border, and visible focus outline. The mobile privacy card is hidden; desktop keeps it in the side rail. The disclosure and suggestion states sit in a 10px rounded, bordered secondary-surface panel with 12px padding. Result actions use 8px rounded buttons; the first action uses the accent surface and foreground, while secondary actions use the base surface. Focus rings use the accent-light token. Rewrite results can be accepted, edited, or dismissed; missing-detail and anonymity guidance is advisory and dismissible. Keep all guidance and suggested text as plain text. Feature 18 provider diagnostics follow-up (2026-11-30) changes only server metadata logging; the disclosure, suggestions, and unavailable state retain these visual patterns.

Feature 18 model recovery (2026-12-15): The disclosure names Google Gemini 2.5 Flash. Its per-student acknowledgment key is version 2, so an earlier acknowledgment does not bypass the updated disclosure. Keep the existing panel layout and controls.

### Ownership and Task Controls

File: `web/src/components/complaints/ComplaintOwnershipPreview.tsx` and ownership styles in `web/src/styles.css`
Last updated: 2026-11-20

| Property | Class / pattern |
| --- | --- |
| Background | Shared `.panel`; task cards use `var(--color-surface-secondary)`; dialogs and controls use `var(--color-surface)` |
| Border | `var(--color-border)` for task cards, controls, and dialog |
| Border radius | 16px panel/dialog, 11px task cards, 8px selects |
| Text — primary | Existing 16px panel headings, 13px task and owner labels |
| Text — secondary | `var(--color-text-secondary)` for descriptions and task labels; muted token for helper copy |
| Spacing | 16px panel rhythm, 13px task padding, 20px dialog padding; action buttons use a responsive grid and wrap labels |
| Interactive state | Selects use accent border and a 3px `var(--color-accent-light)` focus ring; action buttons use shared button variants |
| Shadow | Shared `var(--shadow-card)` on dialog |
| Accent usage | Info tokens identify task status; errors use the shared workflow error token |
| Share filters and selections | 8px bordered category buttons; active category uses accent border and muted accent surface; selected components use a secondary surface and removable rows |

**Pattern notes:** Task picker cards, labels, and selects must permit shrinking (`min-inline-size: 0`); task selects fill and stay within their container so long resolver labels cannot widen a narrow case page. Reopened/appealed delegation uses the shared `PriorityDeadlineFields` control, with the same validation and preview as triage. Ownership actions are API-backed and are shown only when the server grants ownership control. Use the responsive action grid: two columns on narrow screens, one column on very small screens, with wrapping labels kept inside the card. Dialogs use the shared panel and button patterns. Share + Subtasks uses two persistent category filters; changing the filter preserves selections, which appear in a separate category-grouped section with remove controls. Keep the component list independently scrollable inside the dialog. Authorized complaint readers see names, component titles, and roles for the Owner and Assigned Resolvers in ownership, people, task, and remark views. Student names remain behind the identity access check. Keep timeline actor labels role-only. After a successful change, refresh complaint data so access and task state match the server.

Share + Subtasks lists active Senior Resolver components from the selected category and shows chosen components separately under Academic and Administration. The selection preserves the complaint's original category. Forward continues to show only components in the complaint's category; ownership options include all categories so task assignments and the current Owner's hierarchy still resolve after a cross-category share.

### Merge Status Summary

Files: `web/src/components/complaints/ComplaintDetailPreview.tsx`, `web/src/pages/MergedComplaintStatusPage.tsx`, and merge styles in `web/src/styles.css`
Last updated: 2026-11-22

| Property | Class / pattern |
| --- | --- |
| Background | Merge summary uses `var(--color-accent-muted)`; status facts use shared `.panel` and `var(--color-surface-secondary)` |
| Border | `var(--color-accent-light)` for the merge callout; `var(--color-border)` for status facts |
| Border radius | 12px summary callout, 10px status facts |
| Text — primary | `var(--color-text-primary)` for merge labels; 12–13px emphasis |
| Text — secondary | `var(--color-text-secondary)` for status explanation |
| Spacing | 12–18px panel and row padding |
| Interactive state | Survivor status link uses accent-dark with underline |
| Shadow | Shared panel shadow on summary cards |
| Accent usage | Accent tokens identify merge relationships and unread items; status remains rendered by shared `StatusBadge` |
| Task status rows | `.merged-status-task-row` uses a 1px `var(--color-border)` border, 10px radius, secondary surface, and 10px 12px padding; `.task-state` uses the existing info foreground token |

**Pattern notes:** The merged duplicate shows a banner linking to a restricted survivor status view. That view reveals survivor tracking ID, current status, Owner role/title, component-labeled task statuses, and the resolution message when present to authorized readers of the duplicate. Task rows wrap on narrow widths and pair the component label with the current status. The view does not show assignees, due dates, remarks, rejection reason, description, attachments, timeline, or complainer identity. The notification list, unread indicator, and merge alerts are deferred to Feature 17 in Phase 7.

### Feature 17 Notifications

File: `web/src/pages/NotificationsPage.tsx` and notification styles in `web/src/styles.css`
Last updated: 2026-12-15

| Property | Class / pattern |
| --- | --- |
| Background | Shared `.panel`; unread rows use `var(--color-accent-muted)`; type icons sit on `var(--color-surface)` |
| Border | `var(--color-border)` separators and filter control border |
| Border radius | 16px panel, 11px type icon, 9px filter group, 7px active filter |
| Text — primary | Existing 14px page/body hierarchy; notification title uses 14px semibold |
| Text — secondary | `var(--color-text-secondary)` for detail; `var(--color-text-muted)` for time and helper note |
| Spacing | 18px row padding, 14px icon gap, 9px metadata rhythm; reduce to 15px rows on narrow screens |
| Interactive state | Active filter uses white surface and card shadow; unread rows use accent-muted surface; mark-read uses ghost button |
| Shadow | Shared `var(--shadow-card)` on panel and active filter |
| Accent usage | Accent identifies unread state; info, error, and accent tokens distinguish identity, overdue, and merge notice icons |

**Pattern notes:** Each row shows a status-only title and detail, tracking ID link, optional status chip, timestamp, and a read action when unread. All/Unread filters and Mark all as read update the API-backed list and unread badge. Loading, request errors, and empty results use a centered state within the panel body; request errors use `role="alert"`. At narrow widths, filters become equal-width controls and notification metadata wraps. Case links use the normal case route so current access is checked. Notification content excludes complaint descriptions, participant names, and identity details. Account activation notices reuse the identity/user icon and the existing row styling, show “New account awaiting activation”, and offer an “Open users” link to `/admin/users`. They contain no names, emails, password data or complaint link. The page introduction, empty state and privacy note cover both account and case updates. Existing read actions and unread badges apply. Synthetic browser checks at 320px and 1440px confirm the account notice, mark-read action and Users & access navigation, with no horizontal overflow or browser exceptions; screenshots inspected 2026-12-15.

### Identity Reveal Choice

File: `web/src/components/complaints/IdentityRevealPanel.tsx` and identity styles in `web/src/styles.css`
Last updated: 2026-11-29

| Property | Class / pattern |
| --- | --- |
| Background | Pending banner uses `var(--color-info-lightest)`; granted banner uses `var(--color-success-lightest)`; dialog uses shared `.ownership-dialog` surface |
| Border | `var(--color-info-light)` pending, `var(--color-success-light)` granted, shared `var(--color-border)` for neutral controls |
| Border radius | 12px banner, 9px icon and dialog controls; shared dialog radius |
| Text — primary | `var(--color-text-primary)` for the choice heading and resolver name; 13px heading |
| Text — secondary | `var(--color-text-secondary)` for privacy explanation and resolver component/title |
| Spacing | 14–16px banner padding, 10px icon gap, shared field and dialog spacing |
| Interactive state | Shared button variants and field focus treatment; Escape and backdrop close the dialog |
| Shadow | Shared `var(--shadow-card)` on the banner |
| Accent usage | Info state communicates pending selection; success state confirms the active resolver; errors use `.workflow-form-error` |

**Pattern notes:** Each anonymous participant sees only their own grant state and can choose or replace a resolver from current task components. When tasks do not exist yet, use the routed component. A granted participant must select a replacement; do not offer a revoke-to-none control. Keep the pending banner visible above case details, and show the separate work-wait message only when another participant's pending choice blocks resolver work.


### 2026-12-03 — Historical complaint data import

The anonymized spreadsheet import adds data only and introduces no UI components, styles, or interaction patterns. Imported complaints use the existing complaint list/detail, role-based access, anonymous identity, and notification patterns. See `docs/imports/grievances-20261203.md` for the source mapping and synthetic-account limitations.

### Priority and Custom Deadline Fields

File: `web/src/components/complaints/PriorityDeadlineFields.tsx` and `.priority-deadline-*` in `web/src/styles.css`
Last updated: 2026-12-04

| Property | Class / value |
| --- | --- |
| Background | `.field-block` controls use `var(--color-surface)`; `.priority-deadline-preview` and `.priority-custom` use `var(--color-surface-secondary)`; fieldset inherits its parent surface |
| Border | `.priority-deadline-fields`: none; controls and preview: `1px solid var(--color-border)` |
| Border radius | Controls: `8px`; preview: `var(--radius-md)` (8px); Custom pill inherits `.priority-label` at `999px` |
| Text — primary | Controls and preview date: `var(--color-text-primary)`; standard child labels: `var(--color-text-dark)` |
| Text — secondary | Preview and Custom pill: `var(--color-text-secondary)`; helper copy: `var(--color-text-muted)` |
| Typography | Controls: 14px by default; preview: 12px, date weight 600; helper: 11px with 1.5 line-height; `.workflow-form-error`: 12px in `var(--color-error)`; Custom pill: 12px / 600 |
| Spacing | Fieldset and duration gaps: `calc(var(--spacing) * 3)` (12px); existing field label/control gap: 7px; control padding: `10px 11px`; preview padding: 12px and text gap: `var(--spacing)` (4px); field/help/error margins reset to zero within the group |
| Hover state | Native controls; no custom hover surface |
| Focus state | `var(--color-accent)` border and `0 0 0 3px var(--color-accent-light)` ring; ownership selects reuse the same treatment |
| Shadow | None on the group or preview; focus ring only on active controls |
| Accent usage | Focus only; Custom badge uses neutral tokens rather than an urgency color |
| Invalid / pending state | Associated `.workflow-form-error`, `aria-invalid`, shared validation and disabled save while invalid; fieldset disabled while saving; preview uses a polite live region |

**Pattern notes:** Reuse this control in Owner triage, CCM triage and direct/delegated reopen/appeal resumption. Keep preset choices visible in the same dropdown; reveal Days/Hours only for Custom. Show a localized date/time preview and explain that the deadline starts when saved and includes weekends. Keep the actual saved due date visible separately in case metadata. Use shared validation for whole days >= 0, hours 0–23 and a total >= 1 hour; allow durations above 30 days within the supported date range. Switching from Custom to a preset omits custom duration from requests; switching back retains the current form draft. New case selection restores its persisted duration. Student hints use the four shared preset choices.

**Observed typography variation:** Priority uses a child `<label>` and receives the standard 13px / 600 label style; Days and Hours use wrapping labels with `<span>` captions and inherit their surrounding text style. CCM captions receive its 12px / 600 span rule, and CCM selects use 13px while number inputs retain 14px. Ownership selects inherit dialog typography. These are existing rendered differences captured by imprint; no visual normalization was performed.

### Feature 19 Public Dashboard and Owner Visibility Control

File: `web/src/pages/PublicDashboardPage.tsx` and `web/src/styles.css`
Last updated: 2026-12-17

| Property | Class / pattern |
| --- | --- |
| Background | `var(--color-surface)` complaint cards and dialog; `var(--color-success-lightest)` privacy notice; `var(--color-accent-muted)` category label |
| Border | `1px solid var(--color-border)` on cards, filters and dialog; `var(--color-success-light)` privacy notice border |
| Border radius | Shared panel/dialog; 12px complaint cards; 8px filter controls; 9px warning; 999px status/category/privacy pills |
| Text — primary | `var(--color-text-primary)` for bold complaint previews and dialog headings; `var(--color-text-dark)` for fact values |
| Text — secondary | `var(--color-text-secondary)` for the lighter department heading and fact labels; `var(--color-text-muted)` for filter labels and dialog helper copy |
| Typography | Department heading 13px / 500; complaint preview 14px / 700; fact labels 11px and values 13px; filter labels 11px and select text 12px; compact notice copy 12–13px |
| Spacing | 8px vertical list gap; 12px desktop card padding and 10px phone padding; 8–10px fact grid gaps; 11–13px privacy notice padding |
| Interactive states | Left-aligned Filters disclosure uses the shared complaints-page button and an active count; selects use accent border and `0 0 0 3px var(--color-accent-light)` focus ring; pagination uses shared Previous/Next buttons; dialog buttons share the same focus ring; permanent removal uses semantic warning/error tokens |
| Shadow | Shared `var(--shadow-card)` on cards and confirmation dialog |
| Accent usage | Accent-muted category label and preview rule; semantic success privacy notice and warning permanent-removal notice |

**Pattern notes:** Keep public complaints in a compact single vertical list. Give the complaint excerpt the strongest type emphasis; render the department name smaller, lighter, and in secondary text. The server supplies the Admin-selected 1–100% prefix of the submitted description; allow wrapping and line breaks for long text, and show an ellipsis only when truncated. Grid and list views use the same text. Use three fact columns on wider screens and two on phones. Put the Filters button on the left and expanded controls on the right at wider widths; on phones, Category and Status share a row and Component spans the next row. The public page displays 20 filtered cards per page with shared Previous/Next controls and resets to page one when filters change. Keep written resolutions, account identity, owner details, and named/anonymous markers hidden; description text itself can identify someone. Show the removal action only when the authenticated API grants the current Owner control. The confirmation dialog states that removal is permanent and offers Cancel and Remove permanently. Keep the filters and list API-backed, with explicit loading, error, retry, and empty states.

### Admin Public Dashboard Text Setting

File: `web/src/pages/PublicDashboardSettingsPage.tsx` and `web/src/pages/publicDashboardSettings.css`
Last updated: 2026-12-17

| Property | Class / pattern |
| --- | --- |
| Background | Shared `panel` and `var(--color-surface)` option and sample-card surfaces; `var(--color-accent-muted)` selected option |
| Border | `1px solid var(--color-border)` on options and preview; accent border on the selected option |
| Border radius | `var(--radius-md)` options and input; 12px fictional public card |
| Text | 13px / 600 choice labels; 14px / 700 sample description; secondary token for helper text |
| Spacing | 20px panel sections; 8px option gaps; 14px sample-card padding |
| Interactive states | Native radio group, 44px minimum option height, 2px accent focus outline, disabled Save until a valid changed value exists |
| Shadow | `var(--shadow-card)` on fictional public card |
| Accent usage | Accent-muted selected option; shared info notice warns that description text may identify someone |

**Pattern notes:** The setting page shows preset 25%, 33%, 50% and a 1–100 whole-number Custom choice. Its fictional card uses the same bold description rule as `/public`. At 100%, explain that the full submitted description appears to all signed-in users. The Admin page never fetches complaint content. On narrow screens, options use two columns and Save fills the width.

### Feature 14 Ratings and Optional Written Feedback

Files: `web/src/components/complaints/ComplaintRatings.tsx`, `ComplaintRatingPanel.tsx`, `ComplaintRatingForm.tsx`, `PublicRatingSummary.tsx`, and `ratings.css`; standalone mock entry `web/ratings-preview.html`, `web/src/mocks/ratingsPreview.tsx`, `ratings.ts`, and `ratingsPreview.css`.
Last updated: 2026-12-14

| Property | Class / pattern |
| --- | --- |
| Background | `.panel`, `.rating-option-surface` and textarea use `var(--color-surface)`; saved entries inherit the panel surface; checked choices use `var(--color-accent-muted)` |
| Border | `1px solid var(--color-border)` for panel, choices, textarea and saved entries; footer uses the same border on block-start only; checked choice uses `var(--color-accent-dark)` |
| Border radius | Shared 16px panel; `var(--radius-md)` (8px) choices, textarea and saved entries |
| Text — primary | `var(--color-text-primary)` for panel heading, saved score and textarea; `var(--color-text-dark)` for field labels and rendered feedback |
| Text — secondary | `var(--color-text-secondary)` for unselected choices, privacy, scale endpoints, counter, timestamps, placeholders and editing hint; panel subtitle uses `var(--color-text-muted)` |
| Typography | Panel heading 16px/600; labels and score choices 14px/600; textarea 16px with 1.6 line-height; rendered feedback 14px with 1.7 line-height; helper copy 12px with 1.6 line-height (scale endpoints 1.5); empty/error/status copy 14px with 1.6 line-height |
| Spacing | Panel padding and form gaps 20px; heading bottom padding 17px; choice/feedback field gaps 8px; star/score gap 5px; textarea padding 10px 12px; saved-entry padding 14px; entry heading gap 10px; feedback top margin 12px; timestamp top margin 8px; review row gap 12px; footer top padding 16px and action gap 8px |
| Hover / checked | `.rating-option input:hover:not(:disabled) + span` uses `var(--color-accent)` border; checked radio uses accent-dark border/text and accent-muted surface; filled stars through the selected score use `currentColor` |
| Focus | `2px solid var(--color-accent-dark)` outline: 3px offset for score choices/buttons, 2px for textarea, 4px for the programmatically focused panel heading; native radios retain Tab/arrow behavior |
| Actions | Shared `.primary-button` for Save and `.secondary-button` for Cancel/Edit/Retry; primary hover uses accent-dark, secondary hover uses surface-secondary; retain shared button typography, radius and shadow |
| Shadow | Shared `var(--shadow-card)` on panel; no added choice, textarea or entry shadows |
| Accent and states | `var(--color-accent-dark)` stars/selection/focus; `var(--color-success-foreground)` saved status; `var(--color-error)` linked validation and failed-save message; disabled score inputs use a wait cursor |

**Pattern notes:** Native radios sit in a fieldset with a legend; display five numbered/star choices and endpoint labels. The shared schema converts radio strings into integer scores. Optional feedback uses a 2,000-character counter and explicit author/Owner/current-assignee visibility copy. Save disables controls and announces pending/success; failure preserves the draft. Success focuses the panel heading; editing restores saved values and Cancel returns focus to Edit. Buttons have a 44px minimum height; footer actions fill the available phone width. Read views use identity-free “Participant rating” labels and plain-text wrapping feedback. Public summary accepts only average/count, never feedback or identity. Empty summaries say “No ratings yet.” Mock role/state controls belong only to the standalone dev preview and are not wired into production routes. Person confirmed the visuals on 2026-12-14 before API integration. The live container uses server-provided edit permissions and filtered entries, with query loading/error/retry states. Preserve the draft on failed writes, disable Edit during saving/refetching, and keep feedback hidden after a failed authorization refresh. Refetch using the current session after saving; never inject delayed prior-account feedback into the new account’s cache. Complaint detail places ratings after Resolution and before Timeline. Live public cards use the same summary component with 14px/600 score text inside the fact grid; the public API supplies average/count only.

#### PublicRatingSummary

File: `web/src/components/complaints/PublicRatingSummary.tsx`; `.rating-summary` in `web/src/components/complaints/ratings.css`
Last updated: 2026-12-14

| Property | Class / pattern |
| --- | --- |
| Background / border / radius | None added; inherit the host panel or public fact surface |
| Text — primary | `.rating-summary strong`: `var(--color-text-primary)`, 16px/600; `.public-card-facts .rating-summary strong`: 14px/600 |
| Text — secondary | `.rating-summary` and the `/ 5` suffix: `var(--color-text-secondary)`, 12px/400, 1.6 line-height |
| Spacing | 6px between star, score and count; no added padding |
| Hover / focus | None; this is a noninteractive summary |
| Shadow | None |
| Accent usage | Star uses `var(--color-accent-dark)` |

**Pattern notes:** Reuse this component for both case headings and public cards. Format averages with one decimal place, pair the score with a singular/plural rating count, and use “No ratings yet” when empty. Keep the star decorative and the summary named “Participant rating” for assistive technology. The card variant changes only the emphasized score size; it retains the same supporting typography and colors.

#### Admin Users mobile directory

File: `web/src/pages/AdminUsersPage.tsx`; `.admin-user-mobile-*` in `web/src/pages/admin.css`
Last updated: 2026-12-17

| Property | Class / pattern |
| --- | --- |
| Card | `var(--color-surface)` with `1px solid var(--color-border)` and 10px radius; 10px between cards |
| Summary | Native `details`/`summary` disclosure with avatar, wrapping name/email, role and status badges, and a rotating chevron |
| Details | Border at block start; affiliation and membership count in two equal columns; two 44px icon actions across the full row below, each with a person-specific accessible name |
| Filter toolbar | Search and Filters share one row; conditional Clear sits below; 16px panel insets |

**Pattern notes:** The desktop account table remains the wide view. At 700px and below, show a compact account list with identity, system role, and status visible before expansion. Keep secondary details and account actions in the disclosure. Use the same filtered user set for both views and preserve the empty state.

**Pagination and filters (2026-12-17):** Search and the Filters disclosure share one row at desktop and mobile widths; Clear filters sits below when active. Filtered accounts are sliced into 20-item pages for both table and cards. Reuse the complaint pagination controls below the directory, reset to page 1 when search or filters change, and show the visible, matching, and total account counts.

**Mobile filter grid:** Keep the seven filter selectors in two equal columns through narrow mobile widths; labels may wrap above their selects.

**Create user action:** Hide the page-heading text button at mobile widths and show one 44px plus icon button at the trailing edge of the User directory heading. Give the icon button an accessible name.
