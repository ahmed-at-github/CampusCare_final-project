# Beta feedback

All signed-in roles can open **Beta feedback** in the workspace header. Select Bug, Improvement, or Other and enter a comment (1–5,000 characters after trimming). The form captures the pathname when opened; query strings and fragments are excluded. The API derives the email from the authenticated account. The disclosure explains that this feedback is identified even on an anonymous complaint page.

The **View GitHub issues (opens in new tab)** link below the introduction opens the [repository issues page](https://github.com/ahmed-at-github/CampusCare_final-project/issues) in a separate tab, keeping the feedback draft open.

## Storage and API

`POST /api/v1/feedback` requires an active authenticated session and CSRF token. Its strict shared schema accepts only `submissionId`, `category`, `comment`, and `pagePath`. Email, user ID, timestamps, and unknown fields in the payload are rejected. Page context is client-reported metadata, not evidence of authorization or a verified visit.

The append-only `beta_feedback` table stores a server-generated ID, account ID, email snapshot, category, comment, pathname and server timestamp. There is no complaint relationship, complaint lookup, or automatic copying of complaint text. This feature does not write complaint timelines, ratings, notifications, or analytics.

The unique `(user_id, submission_id)` key makes retries idempotent. An unchanged retry returns the original receipt; changed content under the same key is rejected. The browser keeps the key for an unchanged retry, prevents concurrent clicks, preserves the draft on failure, and shows success only after receiving a validated saved receipt. Editing after a failure creates a new logical submission; if the previous request saved but its response was lost, both differently worded submissions may exist. Drafts are held only in component memory and cleared on cancel, route change, account change, or success. Closing is blocked while sending; network submission has a 15-second deadline.

The route has a per-account process-local limit of 20 attempts per 15 minutes. This limits requests within an API instance; it is not a distributed production quota. Database uniqueness enforces retry deduplication across instances. There is no application feedback list or export endpoint, including for Admin. Authorized developers access feedback using backend/database credentials. Stored feedback is separate from normal operational logs.

## Migration

Migration: `api/prisma/migrations/20261204120000_beta_feedback/migration.sql`. It adds only the feedback enum, table, constraints and unique index. Test on an isolated database first. Confirm the exact database target before applying it in production, using the approved direct connection for migrations. Generate the client and build normally afterward:

```bash
npm run db:generate -w @cmp3/api
npm run build
```

The backend and frontend must be deployed with the migration present. This feature does not apply migrations automatically.

## Private CSV export

After building, run from the repository root with the intended backend `DATABASE_URL` configured:

```bash
npm run feedback:export -w @cmp3/api
```

This creates `api/feedback-log.csv`. For another private destination:

```bash
npm run feedback:export -w @cmp3/api -- --output /private/path/feedback-log.csv
```

CSV columns: `id,created_at,email,category,page_path,comment`. Timestamps are UTC. The export reads a consistent database snapshot in batches of 500, with a five-minute transaction deadline. Commas, quotes, multiline text and Unicode are preserved. Potential spreadsheet formulas are prefixed with an apostrophe for safe spreadsheet opening; raw text remains in the database.

The command publishes a complete file with owner-only permissions (`0600`), refuses to replace an existing file or symlink, and removes its temporary file on handled failures. Move the old export or choose a new path before exporting again. Exports are snapshots generated on demand, not a continuously appended local file. Default export names and temporary files are ignored by Git. Any custom export name must also stay out of Git and public web directories. The CSV contains identified user feedback; keep it private.

## Verification — 2026-12-04

The migration applies cleanly with all repository migrations on a disposable local PostgreSQL database. All 89 shared tests and 47 API tests pass, with no skipped API tests. The feedback integration tests cover all five authenticated roles, strict input and identity boundaries, authentication/CSRF, real storage failures, concurrent idempotency, CSV pagination, private file permissions and overwrite refusal. Browser verification passes 37 checks against the real local API/database, including a saved request whose response is deliberately lost followed by a retry that stores only one record. Desktop and mobile screenshots were inspected at 320, 760 and 1440px, with no browser exceptions. Production build and diff checks pass, with the existing bundle-size warning.

After explicit target approval, migration `20261204120000_beta_feedback` was applied to production `neondb` on endpoint `ep-winter-resonance-aoupaex1` using the direct connection. The normal pooled connection verifies its completed migration record, columns, enum, constraints and retry uniqueness index. Compiled Prisma reads and the CSV export service also pass against production; there were zero feedback records at verification and no synthetic production submissions were created. Application deployment remains a separate pending activation step.
