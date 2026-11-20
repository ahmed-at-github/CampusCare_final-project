import { COMPLAINT_STATUS, COMPLAINT_STATUSES, type ComplaintStatus, type Priority } from "@cmp3/shared";

const priorities: Priority[] = ["High", "Medium", "Critical", "Low"];
const titles = [
  "Delayed publication of semester results",
  "Laboratory equipment unavailable during scheduled sessions",
  "Request for clarification on course registration",
  "Repeated interruption to evening classes",
  "Maintenance request for the east campus washroom",
  "Incorrect course fee shown in student portal",
  "Request for accessible seating in lecture hall",
  "Concern about examination routine changes",
  "Duplicate report about hostel water supply",
  "Review of an appealed attendance decision",
];

export type MockComplaint = {
  trackingId: string;
  status: ComplaintStatus;
  title: string;
  component: string;
  category: "Academic" | "Administration";
  priority: Priority;
  ownerRole: string;
  dueDate: string;
  updatedAt: string;
  overdue: boolean;
  outcome?: "Resolved" | "Rejected";
};

export const MOCK_COMPLAINTS: MockComplaint[] = COMPLAINT_STATUSES.map((status, index) => ({
  trackingId: `CMP-${String(1001 + index)}`,
  status,
  title: titles[index],
  component: index % 2 === 0 ? "CSE Department" : "Student Affairs",
  category: index % 2 === 0 ? "Academic" : "Administration",
  priority: priorities[index % priorities.length],
  ownerRole: index % 3 === 0 ? "CCM member" : "Component Owner",
  dueDate: index === 0 ? "Nov 22, 2026" : `Nov ${String(20 + (index % 8)).padStart(2, "0")}, 2026`,
  updatedAt: `${index + 1}h ago`,
  overdue: index === 1 || index === 7,
  ...(status === COMPLAINT_STATUS.CLOSED ? { outcome: "Resolved" as const } : {}),
}));
