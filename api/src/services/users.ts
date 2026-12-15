import { randomBytes } from "node:crypto";
import argon2 from "argon2";
import { Prisma } from "@prisma/client";
import { MOCK_USER_ROLE, authUserSchema, type AuthUser, type StudentRegistrationRequest } from "@cmp3/shared";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import { createInAppNotifications } from "./notifications.js";
import type { SessionUser } from "../types/auth.js";

const profileSelect = {
  id: true,
  email: true,
  name: true,
  systemRole: true,
  isActive: true,
  departmentComponent: { select: { id: true, name: true } },
  facultyComponent: { select: { id: true, name: true } },
  componentMemberships: {
    select: {
      memberRole: true,
      component: { select: { name: true } },
    },
  },
} satisfies Prisma.UserSelect;

const loginSelect = {
  ...profileSelect,
  passwordHash: true,
} satisfies Prisma.UserSelect;

type ProfileRecord = Prisma.UserGetPayload<{ select: typeof profileSelect }>;
type LoginRecord = Prisma.UserGetPayload<{ select: typeof loginSelect }>;

function deriveViewRole(user: Pick<ProfileRecord, "systemRole" | "componentMemberships">): AuthUser["viewRole"] {
  if (user.systemRole === "admin") return MOCK_USER_ROLE.ADMIN;
  if (user.systemRole === "ccm") return MOCK_USER_ROLE.CCM;
  if (user.componentMemberships.some((membership) => membership.memberRole === "senior_resolver")) return MOCK_USER_ROLE.OWNER;
  if (user.componentMemberships.some((membership) => membership.memberRole === "resolver")) return MOCK_USER_ROLE.ASSIGNED_RESOLVER;
  return MOCK_USER_ROLE.STUDENT;
}

export function toAuthUser(user: ProfileRecord): AuthUser {
  return authUserSchema.parse({
    id: user.id,
    email: user.email,
    name: user.name,
    systemRole: user.systemRole,
    viewRole: deriveViewRole(user),
    componentNames: user.componentMemberships.map((membership) => membership.component.name),
    department: user.departmentComponent,
    faculty: user.facultyComponent,
  });
}

function toSessionUser(user: ProfileRecord): SessionUser {
  return {
    ...toAuthUser(user),
    isActive: user.isActive,
    memberRoles: user.componentMemberships.map((membership) => membership.memberRole),
  };
}

export async function findSessionUserById(id: string): Promise<SessionUser | null> {
  const user = await prisma.user.findUnique({ where: { id }, select: profileSelect });
  return user ? toSessionUser(user) : null;
}

export async function findLoginAccount(email: string): Promise<LoginRecord | null> {
  return prisma.user.findUnique({ where: { email: email.trim().toLowerCase() }, select: loginSelect });
}

export async function registerStudentAccount(input: StudentRegistrationRequest): Promise<void> {
  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.create({
        data: {
          name: input.name.trim(),
          email: input.email.trim().toLowerCase(),
          passwordHash,
          systemRole: "user",
          isActive: false,
        },
        select: { id: true },
      });
      const admins = await tx.user.findMany({ where: { systemRole: "admin", isActive: true }, select: { id: true } });
      await createInAppNotifications(tx, admins.map((admin) => ({
        userId: admin.id,
        complaintId: null,
        type: "student_account_pending_activation",
      })));
    }, { timeout: 10_000 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return;
    throw error;
  }
}

const dummyPasswordHash = argon2.hash(randomBytes(32).toString("base64url"), { type: argon2.argon2id });

export async function authenticateCredentials(email: string, password: string): Promise<SessionUser | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const emailDomain = normalizedEmail.split("@").at(-1) ?? "";
  if (!config.INSTITUTIONAL_EMAIL_DOMAINS.includes(emailDomain)) {
    await argon2.verify(await dummyPasswordHash, password);
    return null;
  }

  const account = await findLoginAccount(normalizedEmail);
  if (!account) {
    await argon2.verify(await dummyPasswordHash, password);
    return null;
  }

  const validPassword = await argon2.verify(account.passwordHash, password);
  if (!validPassword) return null;
  if (!account.isActive) {
    throw new AppError(403, "ACCOUNT_INACTIVE", "Your account is inactive. Please wait for an Admin to activate it.");
  }

  const { passwordHash: _passwordHash, ...profile } = account;
  return toSessionUser(profile);
}

