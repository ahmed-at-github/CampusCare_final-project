-- Preserve failed upload verification as a rejected attachment row for audit and idempotent cleanup.
ALTER TYPE "attachment_status" ADD VALUE 'rejected';
