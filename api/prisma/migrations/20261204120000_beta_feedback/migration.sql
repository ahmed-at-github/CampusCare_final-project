CREATE TYPE "feedback_category" AS ENUM ('bug', 'improvement', 'other');

CREATE TABLE "beta_feedback" (
  "id" UUID NOT NULL,
  "submission_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "email" VARCHAR(255) NOT NULL,
  "category" "feedback_category" NOT NULL,
  "comment" TEXT NOT NULL,
  "page_path" VARCHAR(2048) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "beta_feedback_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "beta_feedback_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "beta_feedback_comment_check" CHECK (char_length(btrim("comment")) BETWEEN 1 AND 5000),
  CONSTRAINT "beta_feedback_page_path_check" CHECK (
    "page_path" LIKE '/%' AND "page_path" NOT LIKE '//%'
    AND "page_path" !~ '[?#[:space:]\\]'
  )
);

CREATE UNIQUE INDEX "beta_feedback_user_id_submission_id_key" ON "beta_feedback"("user_id", "submission_id");
