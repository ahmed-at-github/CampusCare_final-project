import { describe, expect, it } from "vitest";
import { isComponentSelectableForStudent } from "./rules.js";
import { attachmentUploadRequestSchema, complaintSubmissionSchema } from "./schemas.js";

const affiliation = { departmentComponentId: "department-id", facultyComponentId: "faculty-id" };

describe("student component eligibility", () => {
  it("allows the student's department and faculty", () => {
    expect(isComponentSelectableForStudent("Academic", {
      id: "department-id", layerName: "Academic", parentComponentId: "faculty-id", childCount: 0,
    }, affiliation)).toBe(true);
    expect(isComponentSelectableForStudent("Academic", {
      id: "faculty-id", layerName: "Academic", parentComponentId: null, childCount: 2,
    }, affiliation)).toBe(true);
  });

  it("allows only standalone university-level academic components outside the student's affiliation", () => {
    expect(isComponentSelectableForStudent("Academic", {
      id: "university-body", layerName: "Academic", parentComponentId: null, childCount: 0,
    }, affiliation)).toBe(true);
    expect(isComponentSelectableForStudent("Academic", {
      id: "other-faculty", layerName: "Academic", parentComponentId: null, childCount: 3,
    }, affiliation)).toBe(false);
    expect(isComponentSelectableForStudent("Academic", {
      id: "other-department", layerName: "Academic", parentComponentId: "other-faculty", childCount: 0,
    }, affiliation)).toBe(false);
    expect(isComponentSelectableForStudent("Academic", {
      id: "admin-body", layerName: "Administration", parentComponentId: null, childCount: 0,
    }, affiliation)).toBe(false);
  });

  it("allows any Administration-layer component and no Academic component for Administration complaints", () => {
    expect(isComponentSelectableForStudent("Administration", {
      id: "admin-child", layerName: "Administration", parentComponentId: "admin-parent", childCount: 0,
    }, affiliation)).toBe(true);
    expect(isComponentSelectableForStudent("Administration", {
      id: "academic", layerName: "Academic", parentComponentId: null, childCount: 0,
    }, affiliation)).toBe(false);
  });
});

describe("attachment upload validation", () => {
  const base = { fileName: "evidence.pdf", contentType: "application/pdf", sizeBytes: 1 };

  it("accepts supported files at or below the 10 MB limit", () => {
    expect(attachmentUploadRequestSchema.safeParse({ ...base, sizeBytes: 10 * 1024 * 1024 }).success).toBe(true);
  });

  it("rejects oversize and unsupported file types", () => {
    expect(attachmentUploadRequestSchema.safeParse({ ...base, sizeBytes: 10 * 1024 * 1024 + 1 }).success).toBe(false);
    expect(attachmentUploadRequestSchema.safeParse({ ...base, contentType: "text/plain" }).success).toBe(false);
  });

  it("rejects a sixth attachment in a complaint submission", () => {
    const result = complaintSubmissionSchema.safeParse({
      category: "Not sure",
      componentId: null,
      description: "A clear description of the issue.",
      priorityHint: null,
      isAnonymous: false,
      identityResolverId: null,
      anonymityAcknowledged: false,
      publicOptIn: false,
      flaggedAlreadyRaised: false,
      attachmentIds: [
        "00000000-0000-4000-8000-000000000001",
        "00000000-0000-4000-8000-000000000002",
        "00000000-0000-4000-8000-000000000003",
        "00000000-0000-4000-8000-000000000004",
        "00000000-0000-4000-8000-000000000005",
        "00000000-0000-4000-8000-000000000006",
      ],
    });
    expect(result.success).toBe(false);
  });
});
