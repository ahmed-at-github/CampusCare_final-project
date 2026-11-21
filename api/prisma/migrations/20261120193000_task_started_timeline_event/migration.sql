ALTER TYPE "timeline_event_type" ADD VALUE 'task_started';
ALTER TYPE "timeline_event_type" ADD VALUE 'task_resolution_proposed';

UPDATE "complaints" AS complaint
SET "status" = CASE
  WHEN EXISTS (
    SELECT 1 FROM "complaint_tasks" AS task
    WHERE task."complaint_id" = complaint."id" AND task."status" = 'Assigned'
  ) THEN 'Assigned'::"complaint_status"
  WHEN NOT EXISTS (
    SELECT 1 FROM "complaint_tasks" AS task
    WHERE task."complaint_id" = complaint."id" AND task."status" <> 'Resolution proposed'
  ) THEN 'Resolution proposed'::"complaint_status"
  ELSE 'In progress'::"complaint_status"
END,
"updated_at" = now()
WHERE complaint."status" IN ('Assigned', 'In progress', 'Resolution proposed')
  AND EXISTS (
    SELECT 1 FROM "complaint_tasks" AS task
    WHERE task."complaint_id" = complaint."id"
  );
