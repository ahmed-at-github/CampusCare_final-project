import { createContext, useContext, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { COMPONENT_MEMBER_ROLE, SYSTEM_ROLE, type ComplaintStatus, type ComponentMemberRole, type SystemRole as SharedSystemRole } from "@cmp3/shared";
import { getAdminSnapshot, sendAdminAction } from "../api/admin";

export type SystemRole = SharedSystemRole;
export type MemberRole = ComponentMemberRole;
export const systemRoleLabel: Record<SystemRole, string> = { [SYSTEM_ROLE.USER]: "User", [SYSTEM_ROLE.CCM]: "CCM", [SYSTEM_ROLE.ADMIN]: "Admin" };
export const memberRoleLabel: Record<MemberRole, string> = { [COMPONENT_MEMBER_ROLE.SENIOR_RESOLVER]: "Senior Resolver", [COMPONENT_MEMBER_ROLE.RESOLVER]: "Resolver" };
export type AdminUser = { id: string; name: string; email: string; role: SystemRole; departmentId: string; facultyId: string; active: boolean };
export type AdminLayer = { id: string; name: string };
export type AdminComponent = { id: string; name: string; layerId: string; parentId: string | null; rank: number; hasCases: boolean };
export type AdminMember = { id: string; userId: string; componentId: string; role: MemberRole; title: string; appealsReviewer: boolean };
export type AdminRule = { id: string; componentId: string; from: MemberRole; to: MemberRole };
export type VacantCase = { id: string; trackingId: string; componentId: string; status: ComplaintStatus; dueDate: string | null };
export type AdminData = { users: AdminUser[]; layers: AdminLayer[]; components: AdminComponent[]; members: AdminMember[]; rules: AdminRule[]; vacantCases: VacantCase[] };

type AdminContextValue = { data: AdminData; run: (method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown) => Promise<unknown>; pending: boolean };
const AdminContext = createContext<AdminContextValue | null>(null);
const key = ["admin", "snapshot"] as const;

export function AdminDataProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => getAdminSnapshot(signal) });
  const [pending, setPending] = useState(false);
  async function run(method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<unknown> {
    setPending(true);
    try {
      const result = await sendAdminAction(method, path, body);
      await queryClient.invalidateQueries({ queryKey: key });
      return result;
    } finally { setPending(false); }
  }
  if (query.isPending) return <main className="page-shell admin-page" aria-live="polite">Loading administration…</main>;
  if (query.isError) return <main className="page-shell admin-page"><div role="alert">Unable to load administration. {query.error.message}</div><button type="button" onClick={() => void query.refetch()}>Try again</button></main>;
  return <AdminContext.Provider value={{ data: query.data, run, pending }}>{children}</AdminContext.Provider>;
}

export function useAdminData(): AdminContextValue {
  const context = useContext(AdminContext);
  if (!context) throw new Error("Admin data provider is missing");
  return context;
}
