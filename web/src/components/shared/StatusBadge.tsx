import { COMPLAINT_STATUS, type ComplaintStatus } from "@cmp3/shared";

const tones: Record<ComplaintStatus, string> = {
  [COMPLAINT_STATUS.SUBMITTED]: "badge-info",
  [COMPLAINT_STATUS.TRIAGED]: "badge-info",
  [COMPLAINT_STATUS.ASSIGNED]: "badge-neutral",
  [COMPLAINT_STATUS.IN_PROGRESS]: "badge-info",
  [COMPLAINT_STATUS.NEEDS_INFO]: "badge-warning",
  [COMPLAINT_STATUS.RESOLUTION_PROPOSED]: "badge-info",
  [COMPLAINT_STATUS.CLOSED]: "badge-success",
  [COMPLAINT_STATUS.MERGED]: "badge-neutral",
  [COMPLAINT_STATUS.REOPENED]: "badge-warning",
  [COMPLAINT_STATUS.APPEALED]: "badge-warning",
};

export function StatusBadge({ status }: { status: ComplaintStatus }) {
  return <span className={`status-badge ${tones[status]}`}><i className="status-dot" />{status}</span>;
}
