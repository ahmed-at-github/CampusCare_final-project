-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "system_role" AS ENUM ('user', 'ccm', 'admin');

-- CreateEnum
CREATE TYPE "member_role" AS ENUM ('senior_resolver', 'resolver');

-- CreateEnum
CREATE TYPE "complaint_category" AS ENUM ('Academic', 'Administration', 'Not sure');

-- CreateEnum
CREATE TYPE "complaint_priority" AS ENUM ('Critical', 'High', 'Medium', 'Low');

-- CreateEnum
CREATE TYPE "complaint_status" AS ENUM ('Submitted', 'Triaged', 'Assigned', 'In progress', 'Needs info from student', 'Resolution proposed', 'Closed', 'Merged (duplicate)', 'Reopened', 'Appealed');

-- CreateEnum
CREATE TYPE "complaint_outcome" AS ENUM ('Resolved', 'Rejected');

-- CreateEnum
CREATE TYPE "participant_kind" AS ENUM ('complainer', 'cosigner');

-- CreateEnum
CREATE TYPE "reveal_grant_status" AS ENUM ('pending', 'granted', 'revoked');

-- CreateEnum
CREATE TYPE "complaint_task_status" AS ENUM ('Assigned', 'In progress', 'Resolution proposed');

-- CreateEnum
CREATE TYPE "complaint_viewer_reason" AS ENUM ('shared', 'escalated_from', 'ccm_routing_metadata');

-- CreateEnum
CREATE TYPE "timeline_event_type" AS ENUM ('status_changed', 'delegated', 'forwarded', 'escalated', 'shared', 'merged', 'owner_reassigned', 'priority_changed', 'resolved', 'reopened', 'appealed');

-- CreateEnum
CREATE TYPE "attachment_status" AS ENUM ('pending', 'uploaded', 'attached');

-- CreateEnum
CREATE TYPE "notification_channel" AS ENUM ('in_app', 'email', 'sms', 'push');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "system_role" "system_role" NOT NULL DEFAULT 'user',
    "department_component_id" UUID,
    "faculty_component_id" UUID,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "layers" (
    "id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "layers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "components" (
    "id" UUID NOT NULL,
    "layer_id" UUID NOT NULL,
    "parent_component_id" UUID,
    "name" VARCHAR(160) NOT NULL,
    "rank_level" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "components_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "component_members" (
    "id" UUID NOT NULL,
    "component_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "member_role" "member_role" NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "is_appeals_reviewer" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "component_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delegation_rules" (
    "id" UUID NOT NULL,
    "component_id" UUID NOT NULL,
    "from_member_role" "member_role" NOT NULL,
    "to_member_role" "member_role" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "delegation_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaints" (
    "id" UUID NOT NULL,
    "tracking_id" VARCHAR(40) NOT NULL,
    "category" "complaint_category" NOT NULL,
    "original_component_id" UUID,
    "component_id" UUID,
    "description" TEXT NOT NULL,
    "priority_hint" "complaint_priority",
    "priority" "complaint_priority",
    "due_date" TIMESTAMPTZ(6),
    "status" "complaint_status" NOT NULL DEFAULT 'Submitted',
    "resume_status" "complaint_status",
    "outcome" "complaint_outcome",
    "resolution_text" TEXT,
    "resolution_reason" TEXT,
    "owner_user_id" UUID,
    "owner_component_id" UUID,
    "owned_by_ccm" BOOLEAN NOT NULL DEFAULT false,
    "is_anonymous" BOOLEAN NOT NULL,
    "public_opt_in" BOOLEAN NOT NULL DEFAULT false,
    "flagged_already_raised" BOOLEAN NOT NULL DEFAULT false,
    "merged_into_id" UUID,
    "closed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "complaints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_participants" (
    "id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "participant_kind" NOT NULL,
    "is_anonymous" BOOLEAN NOT NULL,
    "rating" INTEGER,
    "feedback" TEXT,
    "rated_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identity_reveal_grants" (
    "id" UUID NOT NULL,
    "participant_id" UUID NOT NULL,
    "resolver_user_id" UUID,
    "status" "reveal_grant_status" NOT NULL DEFAULT 'pending',
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "identity_reveal_grants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identity_access_audit" (
    "id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "participant_id" UUID NOT NULL,
    "accessed_by" UUID NOT NULL,
    "accessed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "identity_access_audit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_tasks" (
    "id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "component_id" UUID NOT NULL,
    "assigned_resolver_id" UUID,
    "status" "complaint_task_status" NOT NULL DEFAULT 'Assigned',
    "due_date" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "complaint_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_viewers" (
    "id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "reason" "complaint_viewer_reason" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_viewers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_timeline_events" (
    "id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "type" "timeline_event_type" NOT NULL,
    "actor_id" UUID NOT NULL,
    "actor_role" VARCHAR(80) NOT NULL,
    "from_value" TEXT,
    "to_value" TEXT,
    "note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_timeline_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_remarks" (
    "id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "task_id" UUID,
    "author_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_remarks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attachments" (
    "id" UUID NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "complaint_id" UUID,
    "status" "attachment_status" NOT NULL DEFAULT 'pending',
    "storage_key" VARCHAR(512) NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(120) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "overdue_notifications" (
    "id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "due_date" TIMESTAMPTZ(6) NOT NULL,
    "notified_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "overdue_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "complaint_id" UUID,
    "type" VARCHAR(100) NOT NULL,
    "channel" "notification_channel" NOT NULL DEFAULT 'in_app',
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
    "user_id" UUID NOT NULL,
    "email" BOOLEAN NOT NULL DEFAULT true,
    "sms" BOOLEAN NOT NULL DEFAULT false,
    "push" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "analytics_events" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "properties" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_department_component_id_idx" ON "users"("department_component_id");

-- CreateIndex
CREATE INDEX "users_faculty_component_id_idx" ON "users"("faculty_component_id");

-- CreateIndex
CREATE INDEX "users_system_role_is_active_idx" ON "users"("system_role", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "layers_name_key" ON "layers"("name");

-- CreateIndex
CREATE INDEX "components_parent_component_id_idx" ON "components"("parent_component_id");

-- CreateIndex
CREATE INDEX "components_layer_id_rank_level_idx" ON "components"("layer_id", "rank_level");

-- CreateIndex
CREATE UNIQUE INDEX "components_layer_id_name_key" ON "components"("layer_id", "name");

-- CreateIndex
CREATE INDEX "component_members_user_id_member_role_idx" ON "component_members"("user_id", "member_role");

-- CreateIndex
CREATE UNIQUE INDEX "component_members_component_id_user_id_key" ON "component_members"("component_id", "user_id");

-- CreateIndex
CREATE INDEX "delegation_rules_component_id_idx" ON "delegation_rules"("component_id");

-- CreateIndex
CREATE UNIQUE INDEX "delegation_rules_component_id_from_member_role_to_member_ro_key" ON "delegation_rules"("component_id", "from_member_role", "to_member_role");

-- CreateIndex
CREATE UNIQUE INDEX "complaints_tracking_id_key" ON "complaints"("tracking_id");

-- CreateIndex
CREATE INDEX "complaints_component_id_status_created_at_idx" ON "complaints"("component_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "complaints_owner_user_id_status_created_at_idx" ON "complaints"("owner_user_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "complaints_owner_component_id_status_created_at_idx" ON "complaints"("owner_component_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "complaints_status_due_date_idx" ON "complaints"("status", "due_date");

-- CreateIndex
CREATE INDEX "complaints_created_at_id_idx" ON "complaints"("created_at", "id");

-- CreateIndex
CREATE INDEX "complaints_merged_into_id_idx" ON "complaints"("merged_into_id");

-- CreateIndex
CREATE INDEX "complaint_participants_user_id_created_at_idx" ON "complaint_participants"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "complaint_participants_complaint_id_user_id_key" ON "complaint_participants"("complaint_id", "user_id");

-- CreateIndex
CREATE INDEX "identity_reveal_grants_resolver_user_id_status_idx" ON "identity_reveal_grants"("resolver_user_id", "status");

-- CreateIndex
CREATE INDEX "identity_access_audit_complaint_id_accessed_at_idx" ON "identity_access_audit"("complaint_id", "accessed_at");

-- CreateIndex
CREATE INDEX "identity_access_audit_participant_id_accessed_at_idx" ON "identity_access_audit"("participant_id", "accessed_at");

-- CreateIndex
CREATE INDEX "complaint_tasks_complaint_id_status_idx" ON "complaint_tasks"("complaint_id", "status");

-- CreateIndex
CREATE INDEX "complaint_tasks_assigned_resolver_id_status_idx" ON "complaint_tasks"("assigned_resolver_id", "status");

-- CreateIndex
CREATE INDEX "complaint_tasks_component_id_idx" ON "complaint_tasks"("component_id");

-- CreateIndex
CREATE INDEX "complaint_viewers_user_id_complaint_id_idx" ON "complaint_viewers"("user_id", "complaint_id");

-- CreateIndex
CREATE UNIQUE INDEX "complaint_viewers_complaint_id_user_id_reason_key" ON "complaint_viewers"("complaint_id", "user_id", "reason");

-- CreateIndex
CREATE INDEX "complaint_timeline_events_complaint_id_created_at_id_idx" ON "complaint_timeline_events"("complaint_id", "created_at", "id");

-- CreateIndex
CREATE INDEX "complaint_remarks_complaint_id_created_at_idx" ON "complaint_remarks"("complaint_id", "created_at");

-- CreateIndex
CREATE INDEX "complaint_remarks_task_id_idx" ON "complaint_remarks"("task_id");

-- CreateIndex
CREATE UNIQUE INDEX "attachments_storage_key_key" ON "attachments"("storage_key");

-- CreateIndex
CREATE INDEX "attachments_uploaded_by_status_created_at_idx" ON "attachments"("uploaded_by", "status", "created_at");

-- CreateIndex
CREATE INDEX "attachments_complaint_id_idx" ON "attachments"("complaint_id");

-- CreateIndex
CREATE INDEX "overdue_notifications_notified_at_idx" ON "overdue_notifications"("notified_at");

-- CreateIndex
CREATE UNIQUE INDEX "overdue_notifications_complaint_id_due_date_key" ON "overdue_notifications"("complaint_id", "due_date");

-- CreateIndex
CREATE INDEX "notifications_user_id_read_at_created_at_idx" ON "notifications"("user_id", "read_at", "created_at");

-- CreateIndex
CREATE INDEX "notifications_complaint_id_idx" ON "notifications"("complaint_id");

-- CreateIndex
CREATE INDEX "analytics_events_name_created_at_idx" ON "analytics_events"("name", "created_at");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_department_component_id_fkey" FOREIGN KEY ("department_component_id") REFERENCES "components"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_faculty_component_id_fkey" FOREIGN KEY ("faculty_component_id") REFERENCES "components"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "components" ADD CONSTRAINT "components_layer_id_fkey" FOREIGN KEY ("layer_id") REFERENCES "layers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "components" ADD CONSTRAINT "components_parent_component_id_fkey" FOREIGN KEY ("parent_component_id") REFERENCES "components"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "component_members" ADD CONSTRAINT "component_members_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "components"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "component_members" ADD CONSTRAINT "component_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delegation_rules" ADD CONSTRAINT "delegation_rules_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "components"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_original_component_id_fkey" FOREIGN KEY ("original_component_id") REFERENCES "components"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "components"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_owner_component_id_fkey" FOREIGN KEY ("owner_component_id") REFERENCES "components"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_merged_into_id_fkey" FOREIGN KEY ("merged_into_id") REFERENCES "complaints"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_participants" ADD CONSTRAINT "complaint_participants_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_participants" ADD CONSTRAINT "complaint_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity_reveal_grants" ADD CONSTRAINT "identity_reveal_grants_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "complaint_participants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity_reveal_grants" ADD CONSTRAINT "identity_reveal_grants_resolver_user_id_fkey" FOREIGN KEY ("resolver_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity_access_audit" ADD CONSTRAINT "identity_access_audit_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity_access_audit" ADD CONSTRAINT "identity_access_audit_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "complaint_participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity_access_audit" ADD CONSTRAINT "identity_access_audit_accessed_by_fkey" FOREIGN KEY ("accessed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_tasks" ADD CONSTRAINT "complaint_tasks_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_tasks" ADD CONSTRAINT "complaint_tasks_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "components"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_tasks" ADD CONSTRAINT "complaint_tasks_assigned_resolver_id_fkey" FOREIGN KEY ("assigned_resolver_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_viewers" ADD CONSTRAINT "complaint_viewers_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_viewers" ADD CONSTRAINT "complaint_viewers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_timeline_events" ADD CONSTRAINT "complaint_timeline_events_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_timeline_events" ADD CONSTRAINT "complaint_timeline_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_remarks" ADD CONSTRAINT "complaint_remarks_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_remarks" ADD CONSTRAINT "complaint_remarks_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "complaint_tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_remarks" ADD CONSTRAINT "complaint_remarks_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "overdue_notifications" ADD CONSTRAINT "overdue_notifications_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Enforce uniqueness that Prisma cannot model with partial indexes.
CREATE UNIQUE INDEX "users_email_case_insensitive_key" ON "users" (LOWER("email"));
CREATE UNIQUE INDEX "component_members_one_senior_resolver_per_component"
  ON "component_members" ("component_id") WHERE "member_role" = 'senior_resolver';
CREATE UNIQUE INDEX "component_members_one_appeals_reviewer"
  ON "component_members" ("is_appeals_reviewer") WHERE "is_appeals_reviewer" = true;
CREATE UNIQUE INDEX "identity_reveal_grants_one_active_per_participant"
  ON "identity_reveal_grants" ("participant_id") WHERE "status" IN ('pending', 'granted');

-- Prevent a granted identity reveal without a single named resolver.
ALTER TABLE "identity_reveal_grants"
  ADD CONSTRAINT "identity_reveal_grants_granted_requires_resolver"
  CHECK ("status" <> 'granted' OR "resolver_user_id" IS NOT NULL);

-- Preserve domain limits in the database as well as service validation.
ALTER TABLE "complaint_participants"
  ADD CONSTRAINT "complaint_participants_rating_range"
  CHECK ("rating" IS NULL OR "rating" BETWEEN 1 AND 5);
ALTER TABLE "attachments"
  ADD CONSTRAINT "attachments_size_bytes_range"
  CHECK ("size_bytes" BETWEEN 1 AND 10485760);

-- An Admin account cannot be added to a component; a resolver cannot become Admin.
CREATE FUNCTION "forbid_admin_as_component_member"() RETURNS trigger AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "users" WHERE "id" = NEW."user_id" AND "system_role" = 'admin') THEN
    RAISE EXCEPTION 'Admin users cannot be component members' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "component_members_no_admin"
  BEFORE INSERT OR UPDATE ON "component_members"
  FOR EACH ROW EXECUTE FUNCTION "forbid_admin_as_component_member"();

CREATE FUNCTION "forbid_component_member_as_admin"() RETURNS trigger AS $$
BEGIN
  IF NEW."system_role" = 'admin'
     AND EXISTS (SELECT 1 FROM "component_members" WHERE "user_id" = NEW."id") THEN
    RAISE EXCEPTION 'Component members cannot be made Admin' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "users_no_member_admin"
  BEFORE INSERT OR UPDATE OF "system_role" ON "users"
  FOR EACH ROW EXECUTE FUNCTION "forbid_component_member_as_admin"();

-- original_component_id records first routing and is immutable after it is set.
CREATE FUNCTION "preserve_original_component_id"() RETURNS trigger AS $$
BEGIN
  IF OLD."original_component_id" IS NOT NULL
     AND NEW."original_component_id" IS DISTINCT FROM OLD."original_component_id" THEN
    RAISE EXCEPTION 'Original complaint component is immutable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "complaints_original_component_immutable"
  BEFORE UPDATE OF "original_component_id" ON "complaints"
  FOR EACH ROW EXECUTE FUNCTION "preserve_original_component_id"();

-- These audit tables only accept inserts; updates and deletes are forbidden.
CREATE FUNCTION "reject_append_only_mutation"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only', TG_TABLE_NAME USING ERRCODE = '23514';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "complaint_timeline_events_append_only"
  BEFORE UPDATE OR DELETE ON "complaint_timeline_events"
  FOR EACH ROW EXECUTE FUNCTION "reject_append_only_mutation"();
CREATE TRIGGER "identity_access_audit_append_only"
  BEFORE UPDATE OR DELETE ON "identity_access_audit"
  FOR EACH ROW EXECUTE FUNCTION "reject_append_only_mutation"();

