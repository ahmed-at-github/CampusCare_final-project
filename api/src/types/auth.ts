import type { AuthUser, ComponentMemberRole } from "@cmp3/shared";

export type SessionUser = AuthUser & {
  isActive: boolean;
  memberRoles: ComponentMemberRole[];
};

