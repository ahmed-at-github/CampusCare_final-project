<!-- Code standards: how code is written, tested, and reviewed in this repo -->

# Code Standards

Applies to every package in the monorepo (`/web`, `/api`, `packages/shared`). Read this together with `architecture.md` and `project-overview.md` before writing code.

---

## Engineering Mindset

The AI agent on this project operates as a senior engineer. This means:

- **Think before implementing.** Understand what is being built and why before writing a line.
- **Read context files first.** Never assume. Verify against `architecture.md` and `project-overview.md`.
- **Scope is sacred.** Build only what the current feature requires, even if more seems helpful.
- **Every feature must be testable.** If it cannot be verified right after implementation, it is incomplete.
- **Clean over clever.** Code a junior developer can read beats a clever abstraction.
- **One thing at a time.** Finish one feature fully before starting the next.
- **Failures are expected.** Wrap external operations (storage, AI, email, jobs) in try/catch, log the failure without sensitive data, and never let one failure crash the process or roll back unrelated work.
- **Ask when a rule is missing.** If a decision is not covered here or in `architecture.md`, state the assumption in the pull request instead of guessing silently.
- **Security and privacy are part of "done."** This system holds sensitive complaints and anonymous identities. A feature that leaks either is broken, however well it works.

---

## TypeScript

- Strict mode enabled in tsconfig.json — no exceptions
- Never use any — use unknown and narrow the type
- Never use type assertions (as SomeType) unless absolutely necessary and commented why
- All function parameters and return types must be explicitly typed
- Use type for object shapes and unions — use interface only for extendable component props
- All async functions must have proper error handling — never let promises float unhandled
- Use const by default — only use let when reassignment is necessary

---


## React (Vite SPA)

### Components and state

- Components are function components with hooks. Keep them small and focused.
- Keep business and authorization logic out of components. Components render state and call hooks or the API client in `src/api`.
- Components never call `fetch` directly. All HTTP goes through `web/src/api`.
- Server state goes through a data-fetching layer with caching, loading, and error states **(TanStack Query)**. Do not copy server state into local state.
- Query keys come from one factory per feature. Mutations invalidate the specific keys they affect.
- Use local state for UI-only concerns. Avoid global state unless several distant parts of the tree truly need it.
- Forms use a form library with the shared zod schema, so client and server validate identically **(React Hook Form + `@hookform/resolvers/zod`)**.
- Every data view has explicit loading, empty, error, and unauthorized states.
- Do not use array index as a `key` for lists that can reorder or change. Do not put derived values in state. Do not suppress `react-hooks/exhaustive-deps` without a written reason.

### Routing and performance

- Split routes with lazy loading. Wrap route trees in error boundaries.
- Keep bundle size in check: import icons and utilities by name, avoid large dependencies for small jobs, and review the bundle report when adding a package.
- Use `React.memo`, `useMemo`, and `useCallback` only after a measured problem, not by default.

### Security

- Never render user-supplied content as HTML. No `dangerouslySetInnerHTML` with complaint text, remarks, or AI output. Render it as text.
- Hiding a button or page for an unauthorized role is a UX nicety only. The API is the sole authority on access.
- Only non-secret values may live in `VITE_*` environment variables. The browser bundle contains no secrets and no provider keys.
- Never fetch, cache, or store complainer identity in the browser unless the API explicitly returned it for this viewer. Do not put identity into the query cache persistence layer, local storage, URLs, or error reports.
- Do not store tokens or session identifiers in `localStorage` or `sessionStorage`. Auth rides on `httpOnly` cookies.
- Do not log complaint content, identity, or API response bodies to the browser console in committed code.
- Never open user-supplied URLs. Links to attachments come only from the API's download response and are opened with `rel="noopener noreferrer"`.

---

## API (Express)

### Structure

- Version the API under `/api/v1`. Use resource-oriented routes and correct HTTP methods and status codes.
- Layer the backend as in `architecture.md`: **route → service → db**.
  - **Route** (`routes/`): HTTP wiring only. Parse and validate input with the shared schema, call one service function, shape the response. No business logic, no Prisma calls.
  - **Service** (`services/`): business rules, authorization (`resolveComplaintAccess`), transactions, notifications. No `req`/`res`, no HTTP status codes.
  - **db** (`db/`): Prisma client and query helpers. Only services import it.
- Keep route handlers thin enough to read at a glance. If a handler grows past roughly 20 lines, logic belongs in a service.
- Use the same `Result`/error conventions across services: throw a typed `AppError` for expected failures (not found, forbidden, conflict, invalid transition). Do not return `null` to mean "forbidden."

### Request handling

- Validate and parse request input (body, query, params) with a schema before any logic runs. Reject unknown fields.
- Authenticate first, then authorize against the specific resource, before any read or mutation. Deny by default.
- Return `404` instead of `403` when revealing that a resource exists would itself leak information, unless `architecture.md` specifies otherwise (for example the documented 403 vs 409 transition responses).
- Return consistent response shapes: `{ data }` on success and `{ error: { code, message, details? } }` on failure, with stable machine-readable error codes. List endpoints use cursor pagination with a capped page size.
- Use one centralized error-handling middleware and a typed application error class. Never leak stack traces, SQL, Prisma messages, or internal details to clients.
- Handle async errors consistently: Express 5 forwards rejected promises, Express 4 needs an async wrapper. Use whichever matches the installed version, and never leave a handler that can throw outside it.
- Apply an explicit request timeout and a JSON body size limit (`express.json({ limit })`) per route group. Attachments never pass through the API body.
- Disable `x-powered-by`. Set `trust proxy` deliberately to match the real proxy chain so rate limiting and logs see the true client address.
- Shut down gracefully on `SIGTERM`: stop accepting connections, finish in-flight requests, stop jobs, close the Prisma client, then exit.

### Security middleware

- Apply `helmet`, a strict CORS allowlist (exact origins, `credentials: true` only for the web origin), rate limiting (stricter on login, AI, and upload-URL endpoints), and request size limits.
- Use `httpOnly`, `Secure`, `SameSite` cookies for sessions. Add CSRF protection for state-changing requests when cookies carry auth.
- Never build a URL from user input to call out to. Outbound calls go only to hosts from validated configuration (no SSRF).
- Treat every file name, header, and query value as hostile.

### Operations

- Assign a request ID to every request, return it in a response header, and include it in logs and error responses. Accept an upstream ID only from a trusted proxy.
- Long-running or retryable work belongs in background jobs, not request handlers: notification delivery, orphan attachment cleanup, overdue checks, and bulk analytics.
- Make mutations safe to retry where it matters (for example complaint submission and attachment confirm) with idempotency keys backed by a database unique constraint, not an in-memory check.
- Expose `/health` (process is up) and `/ready` (database reachable) endpoints. They return no sensitive information.

---

## Database (PostgreSQL and Prisma)

### Schema and migrations

- Use `snake_case` for tables and columns in the database, and map them in Prisma with `@map` and `@@map` so TypeScript stays `camelCase`.
- Use `uuid` primary keys, `timestamptz` for every timestamp, and the database `NOT NULL`, `UNIQUE`, `CHECK`, and foreign-key constraints to enforce what can be enforced there. The database is the last line of defense, not the application.
- Index every foreign key and every column used in a frequent filter, sort, or join. Add an index in the same migration as the query that needs it.
- Anything Prisma cannot express (partial unique indexes, triggers, check constraints, append-only guards) goes in a reviewed raw SQL migration, with a comment explaining the rule it enforces and the matching `architecture.md` invariant.
- Enforce append-only tables (`complaint_timeline_events`, `identity_access_audit`) in the database with a trigger that rejects `UPDATE` and `DELETE`. Do not write repository functions that update or delete them.
- Use `prisma migrate dev` locally and `prisma migrate deploy` in CI and production. Never use `prisma db push` outside a throwaway local database. Never edit a migration that has been merged.
- Make migrations backward compatible with the previous app version (expand, then migrate data, then contract in a later release). Destructive changes need a rollback plan written in the pull request.
- Seed data is idempotent and contains no real personal data.

### Queries and transactions

- Use one shared Prisma client (`db/client.ts`). Do not create clients per request.
- Always use `select` (or explicit field mapping) for queries that feed responses, so a new column never reaches a response by accident. This matters most for any table touching identity.
- Multi-step writes use `prisma.$transaction`. Keep transactions short: no network calls (email, AI, storage) inside them. Send email and call integrations after commit.
- Set explicit transaction timeouts for interactive transactions. Re-read and re-check state inside the transaction for check-then-write logic, or rely on a unique constraint, so concurrent requests cannot both succeed.
- Use a state-guarded update for transitions (for example `updateMany` where `id` and expected `status` match, then check the count) so two concurrent transitions cannot both apply.
- Avoid N+1 queries. Load related rows with `include` or `select` or one batched query. Review the generated queries for list endpoints.
- Use cursor pagination with a stable, indexed sort key and a tie-breaker (`created_at`, `id`). Never offset-paginate growing tables.
- Raw SQL only through `$queryRaw` tagged templates with parameters. Never use `$queryRawUnsafe` or string-concatenate SQL.
- Translate known Prisma errors at the db or service layer: `P2002` (unique violation) to a `CONFLICT` application error, `P2025` (not found) to `NOT_FOUND`. Never let raw Prisma errors reach the client.
- The application connects with a least-privilege database role (no superuser, no schema ownership at runtime). Migrations run with a separate role. Use TLS to the database in production.
- Configure the connection pool size deliberately and match it to the number of API instances.

---

## Authentication and Sessions (Passport.js)

- The API is the sole authority on identity and access. Authenticate first on every protected route, then authorize against the specific resource.
- Use server-side sessions in `httpOnly` cookies for this same-origin web app, as recorded in `architecture.md`.
  - Use a persistent session store (PostgreSQL or Redis), never the in-memory default.
  - Regenerate the session ID on login and on privilege change. Destroy it server-side on logout.
  - Set an idle timeout and an absolute timeout.
- JWT is not used by this application.
- Institutional email login:
  - Prefer the institution's OIDC single sign-on if available **(Assumption)**. If login is by email code or link, tokens are single-use, short-lived, stored hashed, and rate limited.
  - If passwords are used, hash with `argon2id` (or `bcrypt` with cost 12 or more), enforce a sensible minimum length, and never log or return them.
  - Restrict sign-in to the institutional email domain allowlist and normalize email case before comparison.
- Public student self-sign-up accepts only `c` plus six digits at `ugrad.iiuc.ac.bd`; the server assigns the base `user` role with `is_active = false` and does not accept affiliations or activation flags. Only an active Admin can activate the account through the application. Email verification is intentionally skipped. Store no password outside its Argon2id hash and use a generic response for duplicate addresses.
- All roles use the institutional domain `ugrad.iiuc.ac.bd`; the domain policy does not rewrite existing database emails.
- Check `users.is_active` on every authenticated request, so deactivation takes effect immediately.
- Unknown emails and incorrect passwords return the same generic login error. Only after verifying the correct password may login return `403 ACCOUNT_INACTIVE` explaining that Admin activation is required; do not create an authenticated session. Rate limit by IP and by account, with backoff.
- Role guards in middleware are coarse (system role only). Per-complaint permission always goes through `resolveComplaintAccess` in the service.
- Never trust a role, user ID, or ownership value from the request. Derive them from the session.
- Do not put identity or role data into JWT claims or cookies beyond what is needed to look the user up.

---
## File Storage (Neon Object Storage)

- Storage is accessed only through `integrations/storage.ts`, imported only by `services/attachments.ts`. The Neon storage credentials (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`) never leave `apps/api`.
- The bucket is private. Files are read only through a presigned GET URL requested after `resolveComplaintAccess()` allows it.
- Do not trust the client's file name, MIME type, or size. Validate all three server-side before issuing an upload URL, and re-check when linking at submit. A presigned PUT cannot cap file size, so `HeadObject` at confirm is the enforcement, and Neon is not relied on to enforce the limits.
- Generate object keys on the server (`uploads/{user_id}/{uuid}-{sanitized-name}`). Sanitize file names: strip path separators and control characters, limit length, and never use the raw name to build a path.
- Allow only the types in `packages/shared` (PDF, PNG, JPG, DOCX). Where feasible, verify file content (magic bytes, via a ranged `GetObject`) after upload, because a spoofed extension or MIME type is not proof of type. Serve downloads as attachments (`ResponseContentDisposition: attachment`) with the stored MIME type, never as inline HTML.
- Never store, log, or cache presigned URLs. Return them to the caller only for the immediate request. Keep upload URLs short-lived (300 seconds) and download URLs shorter (60 seconds).
- Put a timeout and bounded retries (idempotent calls only, exponential backoff with jitter, including `503 SlowDown`) on every Neon request. A storage failure maps to a clear application error and never leaves the database claiming an upload that does not exist.
- Delete the database row only after the object delete succeeds or returns not found. Cleanup jobs are idempotent. Bucket lifecycle rules are not enforced by Neon, so the orphan cleanup job is required.
- Buckets and objects are scoped to a Neon branch. A Postgres restore does not roll back objects, so handle a missing key on download gracefully.
- Fail closed if the S3 endpoint or credentials are missing at startup. This app requires `AWS_ENDPOINT_URL_S3` with `forcePathStyle: true`.

---

## AI Integration (Google Gemini)

AI assists the student with writing. It never decides, applies, or routes anything. The workflow must work fully with AI disabled.

### Boundaries and data handling

- Call Gemini only from `/api`, only through `integrations/gemini.ts`, and only from `services/ai.ts`. The key never reaches the browser or `packages/shared`.
- Send the minimum necessary: the complaint body text and a feature name. Never send identity fields, category, component, priority, tracking IDs, or anything that links the text to a person.
- Complaint text may still contain names or details the student typed. Do not claim the text is anonymized. The first-use disclosure and the `anonymity_warning` feature exist for this reason.
- Use a paid tier whose data-use terms do not allow training on content. Do not switch tiers or models without updating the disclosure.
- Never log prompts, model output, or complaint text. Log only metadata: feature, model id, latency, token counts, and an outcome code.
- Do not store AI output in the database unless a feature explicitly requires it and `architecture.md` says so.

### Prompt and output safety

- Keep prompts in one place in `services/ai.ts`, as named, versioned constants or builder functions. Do not scatter prompt strings across the code.
- Put instructions in the system instruction and the complaint text in the user content, clearly delimited and described as untrusted data. The complaint body is attacker-controlled: it may contain text that tries to change the instructions. Never let model output trigger tool calls, database writes, or navigation. This integration uses no function calling.
- Treat model output as untrusted. If a feature needs structured output, request a JSON response schema and validate it with zod before use. Cap the output length in the request and truncate defensively.
- Render AI output as plain text only. Never as HTML, markdown that becomes HTML, or a link.
- Handle an empty or blocked response (`response.text` can be empty, or the candidate can be blocked by safety filters) as a normal, user-friendly "no suggestion" outcome, not an exception.
- The student must explicitly accept any suggestion. Nothing is applied automatically.

### Reliability and cost

- Read the model id from validated config (`GEMINI_MODEL`). Never hardcode it.
- Set a request timeout and cancel with an `AbortSignal`. Retry only transient errors (429 and 5xx) a small, bounded number of times with exponential backoff and jitter. Never retry validation or safety blocks.
- Cap input length with the shared schema. Rate limit per user and per day, stricter than general endpoints, and cap the number of concurrent calls.
- On any Gemini error, return the plain "assistant unavailable" response, keep the form working, and record a failure metric.
- Put a feature flag in front of the whole integration so it can be turned off without a deploy. Optional CCM routing and duplicate-match hints stay behind their own flag and never replace a human decision.
- Record only the typed analytics events from `project-overview.md` (`ai_assist_used`, `ai_suggestion_resolved`), with no text and no identity in the properties.

### Testing

- Never call Gemini from tests. Mock the integration module at its boundary.
- Cover: success, empty response, safety block, timeout, 429 with retry, malformed structured output, and over-length input.
- Add a test that asserts the request payload contains no identity or routing fields.
- Keep a small set of fixed example complaints, including injection attempts ("ignore previous instructions"), and test that the service treats the output only as a suggestion.

---

## Email (Resend)

- Send only from `integrations/email.ts`, called only by `services/notifications.ts`. The API key never leaves `/api`.
- Send only **after** the database transaction commits. A failed email never fails or rolls back a complaint action. Catch, log the failure (recipient domain and error code only), and record it so a job can retry.
- Email content is tracking ID, a short status line, and a link to `{APP_BASE_URL}/complaints/[id]`. Never include the complaint description, remarks, attachments, names of other parties, or any identity information.
- Build emails from typed template functions with an HTML and a plain-text version. Escape every interpolated value. Never concatenate user text into HTML.
- Respect `notification_preferences.email`. In-app notifications are always created.
- Pass an idempotency key (Resend supports one) derived from the notification ID, so a retry never sends a duplicate.
- The sending domain is verified (SPF, DKIM, DMARC) and `EMAIL_FROM` belongs to it. Do not send from a personal or unverified address.
- In development, test, and staging, route mail to a sink or an allowlist of test addresses. Real students and staff are never emailed from a non-production environment.
- Never log message bodies or full recipient addresses.

---

## Observability and Logging

- Use structured JSON logs with levels and request IDs **(pino)**. Use `pino` redaction paths as a safety net, not as the primary control.
- Never log passwords, tokens, session IDs, cookies, presigned URLs, API keys, complaint bodies, remark text, attachment contents, AI prompts or responses, or identity fields.
- Log at the right level: `error` for failures needing attention, `warn` for handled anomalies, `info` for lifecycle events, `debug` off in production.
- Record analytics events from the typed list in `project-overview.md`. Keep event payloads free of identity data and free text.
- Expose health and readiness endpoints. Report errors to a monitoring tool **(Assumption)** with the same redaction rules applied before send.

---
## Environment Variables

All environment variables defined in `.env.local` for development. Never hardcode any key, URL, or secret anywhere in the codebase.

---

## Testing

- Every unit ships with tests that run in CI. Colocate unit tests next to the code they cover **(Vitest)**.
- Test behavior, not implementation details. One reason to fail per test.
- Policy and state-machine modules need exhaustive table-driven tests across role, complaint state, and action.
- Access-control and identity-visibility work requires integration tests against a real PostgreSQL instance (for example via Testcontainers), covering each relevant role: Complainer, Viewer, Assigned Resolver, Owner, CCM member, Admin, and previous owner after forwarding. These tests run migrations, including the raw SQL triggers and partial indexes.
- Add explicit tests that serialized responses for anonymous complaints never contain identity fields for unauthorized viewers, and that no response includes `actor_id`.
- Add tests that the database rejects what the application also rejects: Admin as component member, a second active reveal grant, and updates or deletes on append-only tables.
- Add concurrency tests for state transitions and idempotent operations (two simultaneous requests, one winner).
- Add end-to-end tests for the critical flows: submit with attachment, triage, delegate, forward, share with subtasks, close, rate, appeal.
- Component tests for the web app use accessible queries (role, label) and cover the loading, empty, error, and unauthorized states.
- Mock external services (Gemini, Resend, Neon) at the boundary. Never call real providers from tests. Use fake timers for due dates and windows (the 14-day reopen window, overdue detection) instead of real time.
- Tests create their own data and do not depend on order or shared state. Use no real personal data.
- Fix flaky tests or remove them. Do not skip them silently.

---

## Quality Gates

- Type check, lint, format check, and the test suite must pass before a unit is considered done **(ESLint with typescript-eslint, and Prettier)**.
- Keep changes small and reviewable. One logical change per commit, with a clear message **(Conventional Commits)**.
- Do not suppress type or lint errors (`@ts-ignore`, `eslint-disable`) without a written reason on the same line. Prefer `@ts-expect-error` over `@ts-ignore`.
- Keep dependencies locked and run a dependency audit in CI. Fix or document high-severity findings before merging.
- A pull request that changes access rules, identity visibility, the transition table, or the schema includes the matching test changes and, if needed, an update to `architecture.md`.
- Remove dead code, unused exports, and commented-out blocks instead of leaving them.

---

## Dependencies

Never install a new package without a clear reason. Before installing anything check:

1. Does shadcn/ui already have this component?
2. Does Express or React already provide this functionality?
3. Is there a simpler native solution (platform APIs, `fetch`, `Intl`, `crypto`)?
4. Is the package actively maintained, widely used, and licensed compatibly? Check its size and its transitive dependencies.

Pin versions through the lockfile, add runtime dependencies only to the package that needs them, and put tooling in `devDependencies`. State the reason for each new package in the pull request.

---

## Naming and File Conventions

- Name files after the responsibility they contain, not the technology.
- Use `kebab-case` for file and folder names, `PascalCase` for React components and types, `camelCase` for variables and functions, `snake_case` for database objects, and `camelCase` for JSON fields in the API.
- Constants that are domain values live in `packages/shared`. Local constants use `UPPER_SNAKE_CASE` only for true constants.
- Booleans read as questions (`isAnonymous`, `canRead`). Functions are verbs (`resolveComplaintAccess`, `sendEmail`). Avoid abbreviations.
- One component per file. Co-locate a component's tests and styles with it.
- Features may depend on `lib/` and `packages/shared`, never on each other's internals.
