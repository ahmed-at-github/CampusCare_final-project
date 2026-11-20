export type IdentityAuditEntry = {
  complaintId: string;
  participantId: string;
  accessedBy: string;
};

export function identityAuditEntries(
  complaintId: string,
  accessedBy: string,
  participants: Array<{ id: string }>,
): IdentityAuditEntry[] {
  return participants.map(({ id: participantId }) => ({ complaintId, participantId, accessedBy }));
}
