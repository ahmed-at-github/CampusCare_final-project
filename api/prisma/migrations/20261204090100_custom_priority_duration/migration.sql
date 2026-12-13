ALTER TABLE "complaints"
  ADD COLUMN "custom_due_days" INTEGER,
  ADD COLUMN "custom_due_hours" INTEGER;

ALTER TABLE "complaints" ADD CONSTRAINT "complaints_custom_duration_check" CHECK (
  (priority = 'Custom' AND custom_due_days IS NOT NULL AND custom_due_hours IS NOT NULL
    AND custom_due_days >= 0 AND custom_due_hours BETWEEN 0 AND 23
    AND (custom_due_days > 0 OR custom_due_hours > 0) AND due_date IS NOT NULL)
  OR ((priority IS NULL OR priority <> 'Custom') AND custom_due_days IS NULL AND custom_due_hours IS NULL)
);
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_priority_hint_preset_check"
  CHECK (priority_hint IS NULL OR priority_hint <> 'Custom');
