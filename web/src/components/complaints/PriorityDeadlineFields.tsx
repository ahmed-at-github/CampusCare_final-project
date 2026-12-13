import { PRIORITIES, priorityDeadlineSchema, dueDateFromPriority, type Priority } from "@cmp3/shared";

export type PriorityDeadlineDraft = { priority: Priority; customDueDays: string; customDueHours: string };

export function priorityDeadlineDraft(value?: { priority: Priority | null; customDueDays: number | null; customDueHours: number | null }): PriorityDeadlineDraft {
  return { priority: value?.priority ?? "Medium", customDueDays: String(value?.customDueDays ?? 0), customDueHours: String(value?.customDueHours ?? 0) };
}

export function parsePriorityDeadline(value: PriorityDeadlineDraft) {
  return priorityDeadlineSchema.safeParse({
    priority: value.priority,
    ...(value.priority === "Custom" ? {
      customDueDays: value.customDueDays.trim() === "" ? NaN : Number(value.customDueDays),
      customDueHours: value.customDueHours.trim() === "" ? NaN : Number(value.customDueHours),
    } : {}),
  });
}

export function PriorityDeadlineFields({ id, value, onChange, disabled = false }: {
  id: string;
  value: PriorityDeadlineDraft;
  onChange: (value: PriorityDeadlineDraft) => void;
  disabled?: boolean;
}) {
  const parsed = parsePriorityDeadline(value);
  const dueDate = parsed.success ? dueDateFromPriority(parsed.data.priority, new Date(), parsed.data).toLocaleString() : null;
  const errorId = `${id}-error`;
  const helpId = `${id}-help`;
  return <fieldset className="priority-deadline-fields" disabled={disabled}>
    <legend className="sr-only">Priority and due date</legend>
    <div className="field-block"><label htmlFor={`${id}-priority`}>Priority</label><select id={`${id}-priority`} value={value.priority} onChange={(event) => onChange({ ...value, priority: event.target.value as Priority })}>{PRIORITIES.map((priority) => <option key={priority} value={priority}>{priority}</option>)}</select></div>
    {value.priority === "Custom" && <>
      <div className="priority-duration-inputs">
        <label className="field-block" htmlFor={`${id}-days`}><span>Days</span><input id={`${id}-days`} type="number" inputMode="numeric" min="0" step="1" required value={value.customDueDays} aria-invalid={!parsed.success} aria-describedby={`${helpId}${parsed.success ? "" : ` ${errorId}`}`} onChange={(event) => onChange({ ...value, customDueDays: event.target.value })} /></label>
        <label className="field-block" htmlFor={`${id}-hours`}><span>Hours</span><input id={`${id}-hours`} type="number" inputMode="numeric" min="0" max="23" step="1" required value={value.customDueHours} aria-invalid={!parsed.success} aria-describedby={`${helpId}${parsed.success ? "" : ` ${errorId}`}`} onChange={(event) => onChange({ ...value, customDueHours: event.target.value })} /></label>
      </div>
      <p id={helpId} className="field-help">Use whole days and 0–23 hours, totaling at least 1 hour. Days include weekends.</p>
      {!parsed.success && <p id={errorId} className="workflow-form-error" role="status">Enter whole days and hours totaling at least 1 hour, within the supported date range.</p>}
    </>}
    <p className="priority-deadline-preview" role="status" aria-live="polite">{dueDate ? <>Due date preview: <strong>{dueDate}</strong><span>Calculated from when you save.</span></> : "Enter a valid duration to preview the due date."}</p>
  </fieldset>;
}
