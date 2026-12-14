import { COMPLAINT_ROLE, COMPLAINT_STATUS, COMPLAINT_STATUSES, type ComplaintRole, type ComplaintStatus, type Priority, type PresetPriority } from "./enums.js";
import type { ComplaintCategory } from "./enums.js";

export const PRIORITY_DUE_HOURS: Record<PresetPriority, number> = {
  Critical: 24,
  High: 48,
  Medium: 24 * 14,
  Low: 24 * 30,
};

export const ATTACHMENT_LIMITS = { maxPerComplaint: 5, maxSizeBytes: 10 * 1024 * 1024 } as const;
export const ALLOWED_ATTACHMENT_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;
export const RATING_RANGE = { min: 1, max: 5 } as const;
export const RATING_FEEDBACK_LIMIT = 2000;
export const APPEAL_WINDOW_DAYS = 14;

export type TransitionRule = {
  from: readonly ComplaintStatus[];
  to: ComplaintStatus;
  roles: readonly ComplaintRole[];
  action?: OwnershipChangeAction;
};

export const OWNERSHIP_CHANGE_ACTIONS = ["forward", "escalate", "admin_reassignment"] as const;
export type OwnershipChangeAction = (typeof OWNERSHIP_CHANGE_ACTIONS)[number];

const ownerAndCcm = [COMPLAINT_ROLE.OWNER, COMPLAINT_ROLE.CCM_MEMBER] as const satisfies readonly ComplaintRole[];
const ownerOnly = [COMPLAINT_ROLE.OWNER] as const satisfies readonly ComplaintRole[];
const openStatuses = COMPLAINT_STATUSES.filter((status) => status !== COMPLAINT_STATUS.CLOSED && status !== COMPLAINT_STATUS.MERGED);

export const ALLOWED_TRANSITIONS: readonly TransitionRule[] = [
  { from: [COMPLAINT_STATUS.SUBMITTED], to: COMPLAINT_STATUS.TRIAGED, roles: ownerAndCcm },
  { from: [COMPLAINT_STATUS.SUBMITTED], to: COMPLAINT_STATUS.CLOSED, roles: ownerAndCcm },
  { from: [COMPLAINT_STATUS.TRIAGED], to: COMPLAINT_STATUS.ASSIGNED, roles: ownerOnly },
  { from: [COMPLAINT_STATUS.TRIAGED], to: COMPLAINT_STATUS.IN_PROGRESS, roles: ownerOnly },
  { from: [COMPLAINT_STATUS.ASSIGNED], to: COMPLAINT_STATUS.IN_PROGRESS, roles: [COMPLAINT_ROLE.ASSIGNED_RESOLVER] },
  { from: [COMPLAINT_STATUS.ASSIGNED], to: COMPLAINT_STATUS.RESOLUTION_PROPOSED, roles: [COMPLAINT_ROLE.ASSIGNED_RESOLVER] },
  // Shared complaints can be In progress while some component tasks remain Assigned.
  // Starting one is a task-level action; the complaint itself stays In progress.
  { from: [COMPLAINT_STATUS.IN_PROGRESS], to: COMPLAINT_STATUS.IN_PROGRESS, roles: [COMPLAINT_ROLE.ASSIGNED_RESOLVER] },
  { from: [COMPLAINT_STATUS.SUBMITTED, COMPLAINT_STATUS.TRIAGED, COMPLAINT_STATUS.IN_PROGRESS], to: COMPLAINT_STATUS.NEEDS_INFO, roles: ownerAndCcm },
  { from: [COMPLAINT_STATUS.IN_PROGRESS], to: COMPLAINT_STATUS.NEEDS_INFO, roles: [COMPLAINT_ROLE.ASSIGNED_RESOLVER] },
  { from: [COMPLAINT_STATUS.NEEDS_INFO], to: COMPLAINT_STATUS.TRIAGED, roles: [COMPLAINT_ROLE.COMPLAINER] },
  { from: [COMPLAINT_STATUS.NEEDS_INFO], to: COMPLAINT_STATUS.IN_PROGRESS, roles: [COMPLAINT_ROLE.COMPLAINER] },
  { from: [COMPLAINT_STATUS.IN_PROGRESS], to: COMPLAINT_STATUS.RESOLUTION_PROPOSED, roles: [COMPLAINT_ROLE.ASSIGNED_RESOLVER, COMPLAINT_ROLE.OWNER] },
  { from: [COMPLAINT_STATUS.RESOLUTION_PROPOSED], to: COMPLAINT_STATUS.CLOSED, roles: ownerOnly },
  { from: [COMPLAINT_STATUS.RESOLUTION_PROPOSED], to: COMPLAINT_STATUS.IN_PROGRESS, roles: ownerOnly },
  { from: [COMPLAINT_STATUS.CLOSED], to: COMPLAINT_STATUS.REOPENED, roles: [COMPLAINT_ROLE.COMPLAINER] },
  { from: [COMPLAINT_STATUS.CLOSED], to: COMPLAINT_STATUS.APPEALED, roles: [COMPLAINT_ROLE.COMPLAINER] },
  { from: [COMPLAINT_STATUS.REOPENED, COMPLAINT_STATUS.APPEALED], to: COMPLAINT_STATUS.ASSIGNED, roles: ownerOnly },
  { from: [COMPLAINT_STATUS.REOPENED, COMPLAINT_STATUS.APPEALED], to: COMPLAINT_STATUS.IN_PROGRESS, roles: ownerOnly },
  { from: openStatuses, to: COMPLAINT_STATUS.TRIAGED, roles: ownerAndCcm, action: "forward" },
  { from: openStatuses, to: COMPLAINT_STATUS.TRIAGED, roles: ownerOnly, action: "escalate" },
  { from: openStatuses, to: COMPLAINT_STATUS.TRIAGED, roles: [COMPLAINT_ROLE.ADMIN], action: "admin_reassignment" },
];

// Keep deadlines within the four-digit ISO year range used by API response schemas.
// This is a storage/serialization limit, not a business-day cap.
export function validCustomDuration(days: number, hours: number, setAt = new Date()): boolean {
  const deadline = setAt.getTime() + (days * 24 + hours) * 3_600_000;
  return Number.isSafeInteger(days) && days >= 0 && Number.isInteger(hours) && hours >= 0 && hours <= 23 &&
    days * 24 + hours >= 1 && Number.isFinite(deadline) && deadline <= Date.parse("9999-12-31T23:59:59.999Z");
}

export function dueDateFromPriority(priority: Priority, setAt: Date = new Date(), custom?: { customDueDays?: number; customDueHours?: number }): Date {
  if (priority === "Custom" && !validCustomDuration(custom?.customDueDays ?? NaN, custom?.customDueHours ?? NaN, setAt)) {
    throw new RangeError("Enter whole days and hours with a total of at least 1 hour and a representable due date");
  }
  const hours = priority === "Custom" ? custom!.customDueDays! * 24 + custom!.customDueHours! : PRIORITY_DUE_HOURS[priority];
  return new Date(setAt.getTime() + hours * 3_600_000);
}

export function priorityDeadlineNote(previous: Date | null, next: Date): string {
  return `Due date: ${previous?.toISOString() ?? "Not set"} → ${next.toISOString()}`;
}

export function isTransitionAllowed(from: ComplaintStatus, to: ComplaintStatus, role: ComplaintRole, action?: OwnershipChangeAction): boolean {
  return ALLOWED_TRANSITIONS.some((rule) =>
    rule.from.includes(from) && rule.to === to && rule.roles.includes(role) && rule.action === action,
  );
}

export function isOpenStatus(status: ComplaintStatus): boolean {
  return status !== COMPLAINT_STATUS.CLOSED && status !== COMPLAINT_STATUS.MERGED;
}

export type SelectableComponentFacts = {
  id: string;
  layerName: string;
  parentComponentId: string | null;
  childCount: number;
};

export function isComponentSelectableForStudent(
  category: ComplaintCategory,
  component: SelectableComponentFacts,
  affiliation: { departmentComponentId: string | null; facultyComponentId: string | null },
): boolean {
  if (category === "Academic") {
    return component.layerName === "Academic" && (
      component.id === affiliation.departmentComponentId ||
      component.id === affiliation.facultyComponentId ||
      // University-level academic bodies are roots with no child components.
      (component.parentComponentId === null && component.childCount === 0)
    );
  }
  return category === "Administration" && component.layerName === "Administration";
}
