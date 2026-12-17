-- One global setting controls the description share for every opted-in public complaint.
CREATE TABLE "public_dashboard_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "percentage" INTEGER NOT NULL DEFAULT 25,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "public_dashboard_settings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "public_dashboard_settings_singleton" CHECK ("id" = 1),
    CONSTRAINT "public_dashboard_settings_percentage_range" CHECK ("percentage" BETWEEN 1 AND 100)
);

INSERT INTO "public_dashboard_settings" ("id", "percentage") VALUES (1, 25);
