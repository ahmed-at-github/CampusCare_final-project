import { describe, expect, it } from "vitest";
import { COMPLAINT_ROLES, COMPLAINT_STATUSES, PRESET_PRIORITIES } from "./enums.js";
import { ALLOWED_TRANSITIONS, dueDateFromPriority, isTransitionAllowed, OWNERSHIP_CHANGE_ACTIONS, PRIORITY_DUE_HOURS } from "./rules.js";

describe("priority due dates", () => {
  const start = new Date("2026-01-01T00:00:00.000Z");

  it("adds custom days and hours continuously across weekends", () => {
    const friday = new Date("2026-12-04T09:00:00.000Z");
    expect(dueDateFromPriority("Custom", friday, { customDueDays: 2, customDueHours: 6 }).toISOString()).toBe("2026-12-06T15:00:00.000Z");
    expect(dueDateFromPriority("Custom", start, { customDueDays: 45, customDueHours: 0 }).getTime() - start.getTime()).toBe(45 * 86_400_000);
    expect(dueDateFromPriority("Custom", start, { customDueDays: 0, customDueHours: 1 }).getTime() - start.getTime()).toBe(3_600_000);
  });

  it("rejects missing, zero, fractional, negative, and unrepresentable custom durations", () => {
    for (const custom of [undefined, { customDueDays: 0, customDueHours: 0 }, { customDueDays: 0, customDueHours: 24 }, { customDueDays: -1, customDueHours: 2 }, { customDueDays: 1.5, customDueHours: 0 }, { customDueDays: Number.MAX_SAFE_INTEGER, customDueHours: 0 }]) {
      expect(() => dueDateFromPriority("Custom", start, custom)).toThrow(RangeError);
    }
  });

  it.each(PRESET_PRIORITIES)("maps %s to its fixed due interval", (priority) => {
    expect(dueDateFromPriority(priority, start).getTime() - start.getTime()).toBe(PRIORITY_DUE_HOURS[priority] * 3_600_000);
  });
});

describe("allowed transitions", () => {
  it.each(ALLOWED_TRANSITIONS.flatMap((rule) => rule.from.flatMap((from) => rule.roles.map((role) => ({ rule, from, role })))))(
    "allows the documented $from → $rule.to row for $role",
    ({ rule, from, role }) => {
      expect(isTransitionAllowed(from, rule.to, role, rule.action)).toBe(true);
    },
  );

  it("rejects every status, role, and ownership-action combination missing from the table", () => {
    const actions = [undefined, ...OWNERSHIP_CHANGE_ACTIONS];

    for (const from of COMPLAINT_STATUSES) {
      for (const to of COMPLAINT_STATUSES) {
        for (const role of COMPLAINT_ROLES) {
          for (const action of actions) {
            const explicitlyAllowed = ALLOWED_TRANSITIONS.some((rule) =>
              rule.from.includes(from) && rule.to === to && rule.roles.includes(role) && rule.action === action,
            );
            expect(isTransitionAllowed(from, to, role, action)).toBe(explicitlyAllowed);
          }
        }
      }
    }
  });

  it("treats ownership changes as explicit timeline actions, not plain status transitions", () => {
    expect(isTransitionAllowed("Triaged", "Triaged", "Owner")).toBe(false);
    expect(isTransitionAllowed("Triaged", "Triaged", "Owner", "forward")).toBe(true);
    expect(isTransitionAllowed("Triaged", "Triaged", "Owner", "escalate")).toBe(true);
    expect(isTransitionAllowed("Triaged", "Triaged", "Admin", "admin_reassignment")).toBe(true);
  });

  it("allows CCM to request more information before triage", () => {
    expect(isTransitionAllowed("Submitted", "Needs info from student", "CCM member")).toBe(true);
  });

  it("requires the dedicated merge operation instead of a plain status transition", () => {
    for (const from of ["Submitted", "Triaged", "Assigned", "In progress"] as const) {
      expect(isTransitionAllowed(from, "Merged (duplicate)", "Owner")).toBe(false);
      expect(isTransitionAllowed(from, "Merged (duplicate)", "CCM member")).toBe(false);
    }
  });
});
