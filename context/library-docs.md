# Library Docs

Project-specific usage patterns for every third party library in this project. This file only covers how we use each library in this specific project — rules, patterns, and constraints specific to the University Grievance Management System.

Read the relevant section before implementing any feature that touches these libraries.

---

## Before Using Any Library

Before implementing any feature that uses a third party library:

1. **Check AGENTS.md** at the project root — it lists every skill installed for this project and how to use them. Skills contain up-to-date API documentation, usage patterns, and best practices specific to this codebase.

2. **Check if an MCP server is configured** for that library. Some tools have MCP servers that give the AI agent direct access to documentation, logs, and debugging tools. If an MCP server is available — use it before falling back to general knowledge.

3. **Read this file** for project-specific patterns that override general library knowledge.

Never rely on general training knowledge alone for library APIs — they change frequently and training data may be outdated.

The invariants in `architecture.md` apply to every library below. If a pattern here ever conflicts with an invariant, the invariant wins.

## Separate routing model API

- The optional category-hint service is not Gemini and is not bundled into CMP3. Only the Express backend calls its `POST /predict` endpoint. Browser code never receives its URL or credential.
- `ROUTING_MODEL_API_URL` is an origin from the API environment. HTTPS is required in production; local development may use HTTP loopback. The API sends `{ text }` only, with a seven-second timeout and no redirects. The provider response is allowlisted to a grievance decision, its 0–1 score, known category labels, and ranked category scores. The UI displays those scores as percentages with an explicit warning that they are model scores, not calibrated probabilities. A negative grievance decision has no ranked categories and never blocks submission.
- `ROUTING_SUGGESTION_CCM_ENABLED` and `ROUTING_SUGGESTION_STUDENT_ENABLED` default to false. If the URL is absent, both are effectively disabled. In production, an enabled flag requires `ROUTING_MODEL_API_TOKEN`; the model service must verify that bearer token before its endpoint is exposed publicly. The current standalone screener does not verify it, so production activation needs a model-service change or a private authenticated gateway.
- Student requests use only the draft text and require an explicit text-sharing confirmation. CCM requests use the current queue case text after a fresh server-side ownership check. No identity, tracking ID, component, attachments, or priority is sent to the model. Do not persist or log the text or model output. Failure leaves submission and forwarding available.

---

## Recharts (Feature 20)

- Pinned `recharts@3.10.1` in `web`, with `react-is@19.3.1` matching the installed React runtime. Recharts was explicitly approved in the blueprint.
- Current official docs retrieved through the Context7 CLI: `/recharts/recharts/v3.10.1` for responsive charts and accessibility, `/reactjs/react.dev` for lazy/Suspense.
- The Analytics route is lazy-loaded outside render with a Suspense status fallback, keeping the chart dependency out of the initial application bundle.
- Give `ResponsiveContainer` a definite-height parent with `min-inline-size: 0`, and use `minWidth={0}` with an initial size to avoid zero-width initialization.
- Use project CSS variables for strokes, axis text, grid lines and tooltip surfaces. Disable chart animation; keep missing medians as `null` with `connectNulls={false}`.
- Enable keyboard accessibility, provide a descriptive chart title, and keep the full monthly values and closure counts available in a native disclosure/table. Tooltips include month, median and sample size.
- Chart geometry and month progression stay LTR inside mirrored layouts; surrounding controls, tables and content use logical properties.
- Official references: https://github.com/recharts/recharts/blob/v3.10.1/storybook/stories/API/ResponsiveContainer.mdx and https://github.com/recharts/recharts/blob/v3.10.1/storybook/stories/API/Accessibility.mdx.

---

## Analytics data reads (Feature 20)

- Current Context7 references: Prisma `/prisma/web/v6` (safe SQL composition and transaction isolation), TanStack Query `/tanstack/query` (AbortSignal and cached-data error behavior), PostgreSQL `/websites/postgresql/16` (ordered-set aggregates, FILTER and timezone-aware monthly buckets).
- Compose trusted scope predicates with `Prisma.sql` and `Prisma.join`; bind values and UUID casts. Do not concatenate client-controlled SQL. Use Repeatable Read with a 10-second transaction timeout and 5-second max wait for one consistent directory/aggregate snapshot.
- PostgreSQL `percentile_cont(0.5)` uses the underlying durations for pooled and component medians. Independently aggregate child relations before joining. Generate monthly buckets and left-join valid closures to preserve NULL gaps.
- Query keys include user ID and component; forward the query AbortSignal to fetch. Refetch on mount/focus and every 60 seconds. Cached results can survive a refetch error, so the route explicitly hides figures and options during refetch and after errors, including 401/403.
- Dedicated aggregate integration tests create and drop only their own generated local database, avoiding pollution from append-only fixtures in other suites. All verification uses disposable local databases.

## Analytics PDF export (Feature 20)

- `pdfkit` renders the server-side PDF as a document stream collected into a buffer before sending the attachment. The API build copies bundled Noto Sans Latin and Bengali fonts to `dist/assets`; use `fileURLToPath(new URL(..., import.meta.url))` so built paths resolve across runtimes.
- Give every exported report its own fresh, authorized Analytics read. Include the snapshot time and scope in both formats; paginate long tables and keep a complete numeric monthly table alongside the PDF trend chart.
- CSV uses UTF-8 BOM, CRLF rows, quoted cells and formula-prefix protection for configuration names opened in spreadsheets.

---

## Prisma

**Check first:** Check AGENTS.md for an installed Prisma skill. If a Prisma MCP server is configured — use it. The skill/MCP will have the latest client and migration patterns.

### Client

One shared client. Only services use it, through db helpers:

```typescript
// /api/src/db/client.ts — the only place a client is created
import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();
```

```typescript
// /api/src/db/complaints.ts — query helpers, imported by services only
import { prisma } from "./client";

export async function findComplaintSummary(id: string) {
  return prisma.complaint.findUnique({
    where: { id },
    select: { id: true, status: true, priority: true, dueDate: true }, // always select
  });
}
```

**Rules:**

- Use the shared client from `db/client.ts` — never `new PrismaClient()` anywhere else
- Only `services` import from `db` — never call Prisma from routes, middleware, jobs, or `integrations/`
- Always use `select` on queries that feed a response — a new column must never reach a client by accident
- Never return a Prisma row directly from a route — map to a response DTO and parse it with the shared response schema

---

### Transactions

- Registration and Admin activation notices commit in a single interactive transaction, with password hashing before entering it and a 10-second timeout. Duplicate account errors are caught outside the transaction so partial writes cannot commit. Current transaction/rollback reference: Context7 `/prisma/web/v6`, fetched 2026-12-15.

```typescript
// /api/src/services/transitions.ts
await prisma.$transaction(
  async (tx) => {
    const { count } = await tx.complaint.updateMany({
      where: { id: complaintId, status: expectedFrom }, // guard on expected status
      data: { status: to },
    });
    if (count === 0) throw new AppError("CONFLICT", "Complaint status changed"); // 409

    await tx.complaintTimelineEvent.create({ data: timelineEvent }); // append-only: create only
  },
  { timeout: 5_000 },
);

// Notifications and emails go here — AFTER the transaction commits
```

**Rules:**

- Always wrap multi-step writes in `prisma.$transaction` with an explicit timeout
- Always use a state-guarded `updateMany` (or re-read inside the transaction) and check `count` — two concurrent requests must never both win
- Never make a network call (email, AI, storage) inside a transaction — commit first, then call
- Keep transactions short

---

### Schema and Migrations

**Rules:**

- Use `@map` / `@@map` — database stays `snake_case`, TypeScript stays `camelCase`
- Anything Prisma cannot express (partial unique indexes, triggers, CHECK constraints, append-only guards, Admin-vs-resolver exclusion, single active reveal grant) goes in a reviewed raw SQL migration — comment the rule it enforces and the matching `architecture.md` invariant
- Index every foreign key and every filter or sort column in the same migration as the query that needs it
- Local: `prisma migrate dev`. CI and production: `prisma migrate deploy` — never `prisma db push` outside a throwaway local database
- Never edit a migration that has been merged
- Destructive changes follow expand → migrate data → contract across releases, with a rollback plan in the PR
- Seed data is idempotent and contains no real personal data
- Runtime database role is least-privilege — migrations run with a separate role

---

### Queries and Errors

**Rules:**

- Always use cursor pagination with a stable sort key and tie-breaker (`createdAt`, `id`) — never offset-paginate growing tables
- Raw SQL only through `$queryRaw` tagged templates — never `$queryRawUnsafe` or string-concatenated SQL
- Always translate known Prisma errors in the db or service layer: `P2002` → `CONFLICT`, `P2025` → `NOT_FOUND` — never let a raw Prisma error, SQL, or stack trace reach a client
- Never write `update` or `delete` helpers for `complaint_timeline_events` or `identity_access_audit` — append-only
- Never add a complainer or user id column to `complaints` or any content table — identity lives only in `complaint_participants`
- Never put a rating on `complaints` — ratings live on `complaint_participants`
- Never write `original_component_id` after creation — it is written once
- Avoid N+1 queries — use `include`, `select`, or one batched query

---

## zod

**Check first:** Check AGENTS.md for an installed zod skill.

### Shared Schemas

```typescript
// packages/shared/src/schemas.ts
import { z } from "zod";
import { ATTACHMENT_LIMITS } from "./rules";

export const createComplaintRequest = z
  .object({
    componentId: z.string().uuid(),
    description: z.string().trim().min(20).max(5_000),
    isAnonymous: z.boolean(),
    attachmentIds: z
      .array(z.string().uuid())
      .max(ATTACHMENT_LIMITS.maxPerComplaint),
  })
  .strict(); // unknown fields rejected, not dropped

export type CreateComplaintRequest = z.infer<typeof createComplaintRequest>;
```

```typescript
// /api/src/routes/complaints.ts — boundary parsing
const parsed = createComplaintRequest.safeParse(req.body);
if (!parsed.success) {
  throw AppError.validation(parsed.error); // → { error: { code: "VALIDATION_ERROR", message, details } }
}
```

**Rules:**

- All request, response, and form schemas live in `packages/shared/src/schemas.ts` — derive types with `z.infer`, never hand-write the matching type
- Enums, limits, and rules come from `enums.ts` and `rules.ts` — never retype a status, role, priority, limit, or due-date rule
- Request schemas are always `.strict()`
- Always put explicit bounds on every string (`.min()`, `.max()`) and every array (`.max()`)
- Always coerce query-string and route-param values in the schema (`z.coerce.number()`, `z.string().uuid()`) — never by hand in a handler
- Always use `safeParse` at boundaries and map failures to `VALIDATION_ERROR` with field-level `details` — never let a raw `ZodError` reach the client
- Never use `.passthrough()`, `z.any()`, or `z.unknown()` in a boundary schema without a comment explaining why
- Never keep a second, hand-written copy of a validation rule on the client

---

### Response Schemas (Allowlist)

**Rules:**

- Response schemas are an allowlist — build the response by mapping to a DTO, then parse it with the response schema
- Response DTOs may include staff names, titles, and component member roles when the viewer is authorized to read the complaint
- Complainer and co-signer identity is governed by the separate identity-access policy; never include it in complaint lists or expose it to unauthorized viewers
- Never include `actor_id` or other internal fields in a response schema. Timeline actors remain role-only

---

### Environment Variables

**Rules:**

- Validate environment variables with zod at process start — fail fast listing the invalid variable names, never their values
- Read env vars only through the validated config module — never `process.env.X!` inline, never from a service directly



## Passport.js

**Check first:** Check AGENTS.md for an installed Passport skill. The application uses Passport local authentication with PostgreSQL-backed sessions, as recorded in `architecture.md`.

### Sessions (Default)

**Rules:**

- Default to server-side sessions in `httpOnly`, `Secure`, `SameSite` cookies (current implementation)
- Always use a persistent session store (PostgreSQL or Redis) — never the in-memory default
- Regenerate the session id on login and on privilege change. Destroy it server-side on logout
- Set an idle timeout and an absolute timeout
- Add CSRF protection on state-changing requests when cookies carry auth
- Never store tokens or session ids in `localStorage` or `sessionStorage`

---

## Neon Object Storage

**Check first:** Check AGENTS.md for an installed Neon storage skill. If an neon MCP server is configured — use it. The skill/MCP will have the latest storage API patterns.

Neon is used for **storage only**. The database is Prisma + PostgreSQL and auth is Passport.js.

Neon Object Storage is S3-compatible and branch-aware. The API talks to it with the standard AWS S3 SDK and a server-side credential. Presigned URLs are generated locally with `@aws-sdk/s3-request-presigner`. There are no "strategy" or "confirm-upload" endpoints.

| Bucket                  | Key                               | Contents                                                |
| ----------------------- | --------------------------------- | ------------------------------------------------------- |
| `complaint-attachments` | `uploads/{user_id}/{uuid}-{name}` | Complaint attachments (PDF, PNG, JPG, DOCX). **Private** |

### Principles

- The bucket is **private** (the Neon default access level). It is created once via `neon.ts`, the Neon CLI, the Console, or the Neon API. The app never creates buckets at runtime. This is a convention: Neon also allows `CreateBucket` over the S3 API, so enforce it in your own code and credentials.
- Files are uploaded before the complaint exists, so keys are scoped by uploader. The link to a complaint lives only in the `attachments` table. Keys are never moved.
- **Upload:** the API presigns a URL and the browser uploads straight to storage. The API never proxies bytes. The API then verifies the object with `HeadObject`.
- **Download:** the API presigns a `GetObject` URL only after `resolveComplaintAccess()` allows read. The app chooses a short expiry. Never store or log presigned URLs.
- The API validates type and size (10 MB) before presigning, caps unlinked uploads at 5 per user, and re-checks type, size, and the 5-per-complaint count when linking at submit. Storage is not trusted to enforce these limits.
- Unlinked attachments older than 24 hours are deleted by the orphan cleanup job.
- The database stores only keys and metadata. Never store a public object URL as the way to read a file.

### Setup (once)

#### 1. Bucket

Declare `complaint-attachments` as `private` in `neon.ts`, or run:

```bash
neon buckets create complaint-attachments
```

#### 2. S3 client

Neon uses **path-style addressing only** and SigV4.

```ts
import { S3Client } from '@aws-sdk/client-s3';

export const s3 = new S3Client({
  region: process.env.AWS_REGION,
  endpoint: process.env.AWS_ENDPOINT_URL_S3, // branch storage endpoint
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  forcePathStyle: true,
});
```

#### 3. CORS

Direct browser uploads need CORS rules on the bucket. Set them once with `PutBucketCors`:

- Allowed origins: your web app origin(s)
- Allowed methods: `PUT` (and `POST` if using presigned POST)
- Allowed headers: `Content-Type`
- Expose headers: `ETag`

Neon handles `OPTIONS` preflight automatically.

### Upload flow

```
Browser                    API                         Neon Object Storage      DB
   |-- 1. upload-request -->|                                   |                |
   |                        |-- validate type/size/quota ------>|                |
   |                        |-- insert attachment (pending) ----------------------->|
   |<-- presigned PUT URL --|                                   |                |
   |-- 2. PUT file ------------------------------------------->|                |
   |-- 3. complete -------->|                                   |                |
   |                        |-- HeadObject (+ optional range) ->|                |
   |                        |-- mark uploaded ------------------------------------>|
   |-- 4. submit complaint ->|-- re-check + link (transaction) -------------------->|
```

#### Step 1: Request an upload

`POST /attachments/upload-request` with `{ filename, contentType, size }`.

The API:

1. Checks `contentType` against the allowlist (PDF, PNG, JPG, DOCX).
2. Checks `size <= 10 MB`.
3. Checks the user has fewer than 5 unlinked attachments.
4. Builds the key `uploads/{user_id}/{uuid}-{sanitizedFilename}`.
5. Inserts an `attachments` row: status `pending`, key, declared type, declared size, `complaint_id = null`.
6. Presigns the upload:

```ts
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const url = await getSignedUrl(
  s3,
  new PutObjectCommand({
    Bucket: 'complaint-attachments',
    Key: key,
    ContentType: declaredType,
  }),
  { expiresIn: 300 }, // 5 minutes
);
// Return { attachmentId, url } only. Do not log url.
```

**Size enforcement note:** a presigned PUT cannot cap file size by itself. Neon's S3 docs list browser form uploads (presigned POST) as supported, which in AWS allows a `content-length-range` condition. Neon's docs do not state that POST policy conditions are enforced, so test this before relying on it. Step 3 is the authoritative check either way.

#### Step 2: Browser uploads directly

```ts
await fetch(url, {
  method: 'PUT',
  headers: { 'Content-Type': declaredType },
  body: file,
});
```

#### Step 3: Complete (verify)

`POST /attachments/{id}/complete`

The API:

1. Loads the row. Confirms it belongs to the caller and is `pending`.
2. Calls `HeadObject` on the key.
3. Verifies the object exists, `ContentLength <= 10 MB` and equals the declared size, and `ContentType` matches the declared type.
4. Optional: does a ranged `GetObject` (`Range: bytes=0-15`) and checks the file's magic bytes against the declared type.
5. On any failure: `DeleteObject`, mark the row `rejected`, return an error.
6. On success: set status `uploaded`.

Alternative: use a Neon Function Trigger on object upload to run the same verification automatically. The explicit call is simpler and gives the browser immediate feedback.

#### Step 4: Link at submit

In one DB transaction when the complaint is submitted:

- Each attachment must be `uploaded`, owned by the submitter, and have `complaint_id IS NULL`.
- Re-check allowed type and size from stored metadata.
- Re-check the complaint ends with at most 5 attachments.
- Set `complaint_id` on each row.

Keys never move.

### Download flow

`GET /attachments/{id}/download-url`

1. Load the attachment row (key, filename, `complaint_id`).
2. Call `resolveComplaintAccess(user, complaint)`. If read is not allowed, return 403/404. No presigning happens.
3. Presign a GET with a short expiry:

```ts
import { GetObjectCommand } from '@aws-sdk/client-s3';

const url = await getSignedUrl(
  s3,
  new GetObjectCommand({
    Bucket: 'complaint-attachments',
    Key: row.key,
    ResponseContentDisposition: `attachment; filename="${safeFilename}"`,
  }),
  { expiresIn: 60 },
);
return { url };
```

4. Never store the URL, and keep it out of logs, error trackers, and APM payloads.

The `ResponseContentDisposition` override is covered by the signature, so it cannot be altered after signing. Unlike a hosted-strategy API, expiry is chosen by your app, so keep it short.

### Orphan cleanup job

Run on a schedule (for example hourly):

1. Select rows where `complaint_id IS NULL` and `created_at < now() - interval '24 hours'`. This includes `pending` rows whose upload never happened.
2. `DeleteObject` for each key. Ignore "not found".
3. Delete the row (or mark it `deleted`).

Bucket lifecycle rules cannot replace this job: Neon stores `PutBucketLifecycle` configuration but does **not** enforce it.

### Neon-specific gotchas

| Topic | What to know |
| ----- | ------------ |
| Branches | Buckets and objects are scoped to a Neon branch. A child branch inherits the parent's objects at fork time and then diverges. |
| Reset vs restore | Resetting a branch from its parent also resets its buckets and objects. A Postgres point-in-time restore rolls back the DB but leaves objects as they are. After a restore, `attachments` rows and objects can disagree, so handle a missing key on download gracefully. |
| Throttling | Heavy use can return `503 SlowDown`. Retry with backoff. |
| Delete semantics | `DeleteObject` soft-deletes on the current branch. |
| Not supported (501) | `PutBucketAcl`, `PutBucketPolicy`, `PutObjectAcl`, bucket notifications, bucket logging over S3, encryption config, replication, website hosting, S3 Select. |
| Versioning / lifecycle | Configuration is stored but not enforced. |
| Size limits | Single-request upload up to 5 GiB, multipart up to 10 GiB. Your 10 MB cap is far below this. |
| Regions | Available in `aws-us-east-2`, `aws-us-east-1`, `aws-eu-central-1`, `aws-ap-southeast-1` at the time of writing. |
| Status | Object Storage launched in beta in August 2026. Pin SDK versions and re-check the docs before launch. |

---

## Google Gemini

**Check first:** Check AGENTS.md for an installed Gemini / `@google/genai` skill. If a Gemini MCP server is configured — use it. The skill/MCP will have the latest request option names (timeout, abort signal, output limits, response schema).

AI assists the student with writing only. It never decides, applies, or routes anything. The workflow must work fully with AI disabled.

### Client

```typescript
// api/src/integrations/gemini.ts — called ONLY from services/ai.ts
import { GoogleGenAI } from "@google/genai";
import { config } from "../config"; // validated config module

const ai = new GoogleGenAI({ apiKey: config.GEMINI_API_KEY });

export async function generateSuggestion(args: {
  systemInstruction: string; // our instructions, built in services/ai.ts
  complaintBody: string; // untrusted data, delimited by the caller
  signal: AbortSignal;
}): Promise<string> {
  const response = await ai.models.generateContent({
    model: config.GEMINI_MODEL, // never hardcode
    contents: args.complaintBody,
    config: {
      systemInstruction: args.systemInstruction,
      // output cap + abort signal: confirm option names via skill/MCP
    },
  });
  return response.text ?? ""; // empty or blocked = normal "no suggestion" outcome
}
```

**Rules:**

- Gemini is called only from `/api`, only through `integrations/gemini.ts`, only from `services/ai.ts`
- `GEMINI_API_KEY` exists only in `/api` — never import it or the client from `/web` or `packages/shared`
- Model id always comes from validated config (`GEMINI_MODEL`) — never hardcode it, never `process.env.GEMINI_MODEL!`
- The default is `gemini-2.5-flash`. The first-use disclosure names Gemini 2.5 Flash; update its copy and acknowledgment version whenever the configured model changes.
- Use a paid tier whose data-use terms do not allow training on content — never change tier or model without updating the first-use disclosure
- Never use function calling — model output never triggers tool calls, database writes, or navigation

---

### What Is Sent

**Rules:**

- Send only the complaint body text and a feature name (`rewrite`, `missing_info`, `anonymity_warning`)
- Never send identity fields, category, component, priority, tracking id, or anything linking the text to a person
- Never claim the text is anonymized — it may contain names the student typed. The first-use disclosure and `anonymity_warning` exist for this reason
- Gemini writing assistance never suggests category, component, or priority. The separately hosted routing model has its own on-request category-hint flow; it never selects a routing value.
- Cap input length with the shared schema

---

### Prompts and Output

**Rules:**

- Keep every prompt in `services/ai.ts` as named, versioned constants or builder functions — never scatter prompt strings
- Instructions go in the system instruction. Complaint text goes in user content, clearly delimited and described as untrusted data
- Treat model output as untrusted. For structured output, request a JSON response schema and validate it with zod before use
- Always cap output length in the request and truncate defensively
- Render AI output as plain text only — never HTML, markdown that becomes HTML, or a link
- An empty or safety-blocked response is a friendly "no suggestion" — never an exception
- Nothing is applied without explicit student acceptance
- Never store AI output in the database unless a feature explicitly requires it and `architecture.md` says so

---

### Reliability, Cost, and Logging

**Rules:**

- Always set a request timeout and cancel with an `AbortSignal`
- Retry only transient errors (429 and 5xx), a small bounded number of times, with exponential backoff and jitter — never retry validation errors or safety blocks
- Rate limit per user and per day (stricter than general endpoints) and cap concurrent calls
- On any Gemini error, return the plain "assistant unavailable" response, keep the form working, and record a failure metric
- Put a feature flag in front of the whole integration. Optional CCM routing and duplicate-match hints get their own flag and never replace a human decision
- Log only metadata: feature, model id, latency, token counts, outcome code — never prompts, model output, or complaint text
- Record only the typed analytics events `ai_assist_used` and `ai_suggestion_resolved`, with no text and no identity in properties

---

## Resend

**Check first:** Check AGENTS.md for an installed Resend skill. If a Resend MCP server is configured — use it. The skill/MCP will have the latest send and idempotency options.

### Email Client

```typescript
// /api/src/integrations/email.ts — called ONLY from services/notifications.ts
import { Resend } from "resend";
import { config } from "../config";

const resend = new Resend(config.RESEND_API_KEY);

export async function sendEmail(args: {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey: string; // derived from the notification id
}): Promise<void> {
  const { error } = await resend.emails.send(
    {
      from: config.EMAIL_FROM,
      to: args.to,
      subject: args.subject,
      html: args.html,
      text: args.text,
    },
    { idempotencyKey: args.idempotencyKey }, // confirm option shape via skill/MCP
  );
  if (error) throw error; // caller catches, logs, records for retry — never rolls back the action
}
```

**Rules:**

- Send only from `integrations/email.ts`, called only by `services/notifications.ts`
- `RESEND_API_KEY` exists only in `/api` — never import it or the client from `/web` or `packages/shared`
- Always send **after** the database transaction commits
- A failed email never fails or rolls back a complaint action — catch, log, and record the failure so a job can retry
- Always pass an idempotency key derived from the notification id — a retry must never send a duplicate
- Always check `notification_preferences.email` before sending — in-app notifications are always created
- `EMAIL_FROM` must belong to the verified sending domain (SPF, DKIM, DMARC)

---

### Email Content

An email contains only: the tracking id, a short status line, and a link to `{APP_BASE_URL}/complaints/[id]`.

**Rules:**

- Never include the complaint description, remarks, attachments, names of other parties, or any identity information
- Build emails from typed template functions that return both HTML and plain text
- Always escape every interpolated value — never concatenate user text into HTML
- Never log message bodies or full recipient addresses — log recipient domain and error code only
- In development, test, and staging, route mail to a sink or an allowlist of test addresses — never email real students or staff from a non-production environment


---

## TanStack Query

**Check first:** Check AGENTS.md for an installed TanStack Query skill.

### Query Keys and Hooks

```typescript
// /web/src/hooks/complaints.ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getComplaint, transitionComplaint } from "../api/complaints";

export const complaintKeys = {
  all: ["complaints"] as const,
  list: (filters: object) => [...complaintKeys.all, "list", filters] as const,
  detail: (id: string) => [...complaintKeys.all, "detail", id] as const,
};

export function useComplaint(id: string) {
  return useQuery({
    queryKey: complaintKeys.detail(id),
    queryFn: () => getComplaint(id),
  });
}

export function useTransition(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: transitionComplaint,
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: complaintKeys.detail(id) }),
  });
}
```

**Rules:**

- Server state always goes through TanStack Query — never copy it into local state
- One query key factory per feature
- Mutations invalidate the specific keys they affect — never call `invalidateQueries()` with no key
- Never enable query-cache persistence for anything that could hold complaint content or identity
- Hooks wrap the typed client in `src/api` — query functions never call `fetch` directly

---

## React Hook Form

**Check first:** Check AGENTS.md for an installed React Hook Form skill.

### Form With Shared Schema

```typescript
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createComplaintRequest, type CreateComplaintRequest } from "@repo/shared";

const form = useForm<CreateComplaintRequest>({
  resolver: zodResolver(createComplaintRequest), // the SHARED schema
});
```

**Rules:**

- Always use the shared zod schema from `packages/shared` as the resolver — client and server validate identically
- Never write a second, hand-written validation rule on the client
- Every input has a label and an associated error message. Move focus to the first error on a failed submit
- Announce async results (saved, error, AI suggestion ready) in a polite live region
- The anonymity explanation at submission requires an explicit acknowledgement

---

