import argon2 from "argon2";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const password = process.env.SEED_PASSWORD;

if (!password || password.length < 12) {
  throw new Error("SEED_PASSWORD must be set and contain at least 12 characters");
}

const components = [
  { layer: "Academic", name: "Faculty of Engineering", parent: null, rank: 20, title: "Dean" },
  { layer: "Academic", name: "CSE Department", parent: "Faculty of Engineering", rank: 10, title: "Chairman" },
  { layer: "Academic", name: "Proctorial Body", parent: null, rank: 30, title: "Chief Proctor" },
  { layer: "Academic", name: "Academic Council", parent: null, rank: 30, title: "Council Chair" },
  { layer: "Academic", name: "Controller of Examinations Office", parent: null, rank: 30, title: "Controller" },
  { layer: "Administration", name: "Registrar’s Office", parent: null, rank: 20, title: "Registrar" },
  { layer: "Administration", name: "University Syndicate", parent: null, rank: 30, title: "Syndicate Chair" },
  { layer: "Administration", name: "Accounts & Finance", parent: "University Syndicate", rank: 10, title: "Division Director" },
  { layer: "Administration", name: "Student Affairs", parent: "University Syndicate", rank: 10, title: "Division Director" },
  { layer: "Administration", name: "Information Technology", parent: "University Syndicate", rank: 10, title: "Division Director" },
  { layer: "Administration", name: "Library and Information", parent: "University Syndicate", rank: 10, title: "Division Director" },
  { layer: "Administration", name: "Logistics & Maintenance", parent: "University Syndicate", rank: 10, title: "Division Director" },
  { layer: "Administration", name: "Purchase & Procurement", parent: "University Syndicate", rank: 10, title: "Division Director" },
  { layer: "Administration", name: "Transport Management", parent: "University Syndicate", rank: 10, title: "Division Director" },
  { layer: "Administration", name: "Student Hall", parent: "University Syndicate", rank: 10, title: "Hall Director" },
] as const;

function slug(value: string): string {
  return value.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function main() {
  const passwordHash = await argon2.hash(password!, { type: argon2.argon2id });
  const academic = await prisma.layer.upsert({ where: { name: "Academic" }, update: {}, create: { name: "Academic" } });
  const administration = await prisma.layer.upsert({ where: { name: "Administration" }, update: {}, create: { name: "Administration" } });
  const layerIds = new Map([[academic.name, academic.id], [administration.name, administration.id]]);
  const componentIds = new Map<string, string>();

  for (const item of components) {
    const layerId = layerIds.get(item.layer);
    if (!layerId) throw new Error(`Missing seed layer: ${item.layer}`);
    const parentComponentId = item.parent ? componentIds.get(item.parent) ?? null : null;
    if (item.parent && !parentComponentId) throw new Error(`Missing parent component: ${item.parent}`);
    const component = await prisma.component.upsert({
      where: { layerId_name: { layerId, name: item.name } },
      update: { parentComponentId, rankLevel: item.rank },
      create: { layerId, name: item.name, parentComponentId, rankLevel: item.rank },
    });
    componentIds.set(item.name, component.id);
  }

  const cseId = componentIds.get("CSE Department");
  const facultyId = componentIds.get("Faculty of Engineering");
  if (!cseId || !facultyId) throw new Error("Required seed academic components are missing");

  const upsertUser = async (input: {
    email: string;
    name: string;
    systemRole?: "user" | "ccm" | "admin";
    departmentComponentId?: string | null;
    facultyComponentId?: string | null;
    isActive?: boolean;
  }) => {
    const user = await prisma.user.upsert({
      where: { email: input.email },
      update: {
        name: input.name,
        passwordHash,
        systemRole: input.systemRole ?? "user",
        departmentComponentId: input.departmentComponentId ?? null,
        facultyComponentId: input.facultyComponentId ?? null,
        isActive: input.isActive ?? true,
      },
      create: {
        email: input.email,
        name: input.name,
        passwordHash,
        systemRole: input.systemRole ?? "user",
        departmentComponentId: input.departmentComponentId ?? null,
        facultyComponentId: input.facultyComponentId ?? null,
        isActive: input.isActive ?? true,
      },
    });
    await prisma.notificationPreference.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
    return user;
  };

  const admin = await upsertUser({ email: "admin@ugrad.iiuc.ac.bd", name: "Sample Administrator", systemRole: "admin" });
  const ccm = await upsertUser({ email: "ccm@ugrad.iiuc.ac.bd", name: "Sample CCM Member", systemRole: "ccm" });
  const student = await upsertUser({ email: "student@ugrad.iiuc.ac.bd", name: "Sample Student", departmentComponentId: cseId, facultyComponentId: facultyId });
  const studentTwo = await upsertUser({ email: "student.two@ugrad.iiuc.ac.bd", name: "Sample Student Two", departmentComponentId: cseId, facultyComponentId: facultyId });
  await upsertUser({ email: "inactive.student@ugrad.iiuc.ac.bd", name: "Sample Inactive Student", departmentComponentId: cseId, facultyComponentId: facultyId, isActive: false });

  for (const item of components) {
    const componentId = componentIds.get(item.name);
    if (!componentId) throw new Error(`Missing seed component: ${item.name}`);
    const email = `${slug(item.name)}.owner@ugrad.iiuc.ac.bd`;
    const owner = await upsertUser({ email, name: `Sample ${item.title}` });
    const isAppealsReviewer = item.name === "Faculty of Engineering";
    await prisma.componentMember.upsert({
      where: { componentId_userId: { componentId, userId: owner.id } },
      update: { memberRole: "senior_resolver", title: item.title, isAppealsReviewer },
      create: { componentId, userId: owner.id, memberRole: "senior_resolver", title: item.title, isAppealsReviewer },
    });
  }

  const resolver = await upsertUser({ email: "cse.resolver@ugrad.iiuc.ac.bd", name: "Sample Senior Teacher" });
  await prisma.componentMember.upsert({
    where: { componentId_userId: { componentId: cseId, userId: resolver.id } },
    update: { memberRole: "resolver", title: "Senior Teacher", isAppealsReviewer: false },
    create: { componentId: cseId, userId: resolver.id, memberRole: "resolver", title: "Senior Teacher" },
  });

  for (const componentId of componentIds.values()) {
    await prisma.delegationRule.upsert({
      where: { componentId_fromMemberRole_toMemberRole: { componentId, fromMemberRole: "senior_resolver", toMemberRole: "resolver" } },
      update: {},
      create: { componentId, fromMemberRole: "senior_resolver", toMemberRole: "resolver" },
    });
  }

  // Stable, fictional demo complaints. Tracking IDs make this section safe to rerun.
  const demoComplaints = [
    { trackingId: "CMP-DEMO-001", category: "Academic" as const, component: "CSE Department", student: student, status: "Submitted" as const, priority: "Medium" as const, anonymous: false, daysAgo: 1, description: "Several students in the evening section have had repeated timetable changes with little notice. Could the department publish updates in one place and give students more time to adjust?" },
    { trackingId: "CMP-DEMO-002", category: "Academic" as const, component: "Controller of Examinations Office", student: studentTwo, status: "Triaged" as const, priority: "High" as const, anonymous: true, daysAgo: 5, description: "My grade for a completed course is still missing from the student portal, although the instructor confirmed that results were submitted. Please check whether the result is awaiting processing." },
    { trackingId: "CMP-DEMO-003", category: "Administration" as const, component: "Library and Information", student: student, status: "Assigned" as const, priority: "Low" as const, anonymous: false, daysAgo: 8, description: "The quiet study area has several lights that have been out for more than a week. The affected desks are difficult to use after sunset, so please arrange a repair." },
    { trackingId: "CMP-DEMO-004", category: "Administration" as const, component: "Transport Management", student: studentTwo, status: "InProgress" as const, priority: "Medium" as const, anonymous: false, daysAgo: 12, description: "The afternoon shuttle has been leaving before the posted departure time on several days. Students arriving from the last class are then left waiting for the next trip." },
    { trackingId: "CMP-DEMO-005", category: "Academic" as const, component: "Faculty of Engineering", student: student, status: "NeedsInfoFromStudent" as const, priority: "Low" as const, anonymous: true, daysAgo: 16, description: "A lab session was moved to a room that does not appear to have enough working computers for the enrolled group. Please review the room assignment and let students know what to expect." },
    { trackingId: "CMP-DEMO-006", category: "Administration" as const, component: "Student Hall", student: studentTwo, status: "ResolutionProposed" as const, priority: "High" as const, anonymous: false, daysAgo: 20, description: "A water dispenser on the second floor has been unavailable repeatedly this month. Residents would appreciate a repair schedule or a temporary replacement nearby." },
    { trackingId: "CMP-DEMO-007", category: "Academic" as const, component: "Academic Council", student: student, status: "Closed" as const, priority: "Medium" as const, anonymous: false, daysAgo: 28, description: "The published course registration guide did not mention a prerequisite check that blocked several students from enrolling. Please consider updating the guide before the next registration period." },
    { trackingId: "CMP-DEMO-008", category: "NotSure" as const, component: null, student: studentTwo, status: "Reopened" as const, priority: "Critical" as const, anonymous: false, daysAgo: 2, description: "A broken glass panel near a busy campus walkway has been reported, but it is still present. Please route this safety concern to the team that can secure the area promptly." },
  ];

  const now = new Date();
  for (const item of demoComplaints) {
    const originalComponentId = item.component ? componentIds.get(item.component) ?? null : null;
    if (item.component && !originalComponentId) throw new Error(`Missing demo complaint component: ${item.component}`);
    const ownerUser = item.category === "NotSure"
      ? ccm
      : await prisma.user.findUniqueOrThrow({ where: { email: `${slug(item.component!)}.owner@ugrad.iiuc.ac.bd` }, select: { id: true } });
    const createdAt = new Date(now.getTime() - item.daysAgo * 24 * 60 * 60 * 1000);
    const dueDate = new Date(createdAt.getTime() + ({ Critical: 1, High: 2, Medium: 14, Low: 30 }[item.priority] * 24 * 60 * 60 * 1000));
    const complaint = await prisma.complaint.upsert({
      where: { trackingId: item.trackingId },
      update: {
        category: item.category,
        componentId: originalComponentId,
        description: item.description,
        priorityHint: item.priority,
        priority: item.priority,
        dueDate,
        status: item.status,
        ownerUserId: ownerUser.id,
        ownerComponentId: originalComponentId,
        ownedByCcm: item.category === "NotSure",
        isAnonymous: item.anonymous,
        closedAt: item.status === "Closed" ? createdAt : null,
      },
      create: {
        trackingId: item.trackingId,
        category: item.category,
        originalComponentId,
        componentId: originalComponentId,
        description: item.description,
        priorityHint: item.priority,
        priority: item.priority,
        dueDate,
        status: item.status,
        ownerUserId: ownerUser.id,
        ownerComponentId: originalComponentId,
        ownedByCcm: item.category === "NotSure",
        isAnonymous: item.anonymous,
        closedAt: item.status === "Closed" ? createdAt : null,
        createdAt,
      },
    });
    await prisma.complaintParticipant.upsert({
      where: { complaintId_userId: { complaintId: complaint.id, userId: item.student.id } },
      update: { kind: "complainer", isAnonymous: item.anonymous },
      create: { complaintId: complaint.id, userId: item.student.id, kind: "complainer", isAnonymous: item.anonymous },
    });
  }

  if (!admin.id || !ccm.id || !student.id || !studentTwo.id) throw new Error("Seed users were not created");
  console.log(`Seeded ${componentIds.size + 6} named users, component owners across ${componentIds.size} components, and ${demoComplaints.length} demo complaints`);
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed", error instanceof Error ? error.message : "unknown error");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
