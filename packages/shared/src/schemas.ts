import { z } from "zod";
import { COMPLAINT_CATEGORIES, COMPLAINT_ROLES, COMPLAINT_STATUSES, COMPLAINT_TASK_STATUSES, COMPONENT_MEMBER_ROLES, MOCK_USER_ROLES, PRESET_PRIORITIES, PRIORITIES, SYSTEM_ROLES } from "./enums.js";

import { validCustomDuration } from "./rules.js";
import { complaintRatingSummarySchema } from "./ratings.js";

export const complaintStatusSchema = z.enum(COMPLAINT_STATUSES);
export const complaintTaskStatusSchema = z.enum(COMPLAINT_TASK_STATUSES);
export const complaintRoleSchema = z.enum(COMPLAINT_ROLES);
export const mockUserRoleSchema = z.enum(MOCK_USER_ROLES);
export const systemRoleSchema = z.enum(SYSTEM_ROLES);
export const componentMemberRoleSchema = z.enum(COMPONENT_MEMBER_ROLES);
export const prioritySchema = z.enum(PRIORITIES);
export const customDurationFields = {
  customDueDays: z.number().int().nonnegative().optional(),
  customDueHours: z.number().int().min(0).max(23).optional(),
};
function validatePriorityDeadline(value: { priority?: string; customDueDays?: number; customDueHours?: number }, ctx: z.RefinementCtx): void {
  if (value.priority === "Custom") {
    if (!validCustomDuration(value.customDueDays ?? NaN, value.customDueHours ?? NaN)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["customDueDays"], message: "Enter whole days and hours totaling at least 1 hour, within the supported date range." });
    }
  } else if (value.customDueDays !== undefined || value.customDueHours !== undefined) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["priority"], message: "Custom days and hours require Custom priority." });
  }
}
export const priorityDeadlineSchema = z.object({ priority: prioritySchema, ...customDurationFields }).strict().superRefine(validatePriorityDeadline);
export type PriorityDeadlineRequest = z.infer<typeof priorityDeadlineSchema>;
export const complaintCategorySchema = z.enum(COMPLAINT_CATEGORIES);
export const trackingIdSchema = z.string().trim().min(1).max(40);
export const userIdSchema = z.string().uuid();
export const attachmentContentTypeSchema = z.enum([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
export const attachmentUploadRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  contentType: attachmentContentTypeSchema,
  sizeBytes: z.number().int().positive().max(10 * 1024 * 1024),
}).strict();
export const attachmentUploadResponseSchema = z.object({
  attachmentId: userIdSchema,
  uploadUrl: z.string().url(),
  method: z.literal("PUT"),
  headers: z.object({ "Content-Type": attachmentContentTypeSchema }).strict(),
}).strict();
export const attachmentConfirmResponseSchema = z.object({ attachmentId: userIdSchema, status: z.literal("uploaded") }).strict();
export const complaintSubmissionSchema = z.object({
  category: complaintCategorySchema,
  componentId: userIdSchema.nullable(),
  description: z.string().trim().min(150).max(20_000),
  priorityHint: z.enum(PRESET_PRIORITIES).nullable(),
  isAnonymous: z.boolean(),
  identityResolverId: userIdSchema.nullable(),
  anonymityAcknowledged: z.boolean(),
  publicOptIn: z.boolean(),
  flaggedAlreadyRaised: z.boolean(),
  attachmentIds: z.array(userIdSchema).max(5),
}).strict();
export const complaintSubmissionResponseSchema = z.object({
  id: userIdSchema,
  trackingId: trackingIdSchema,
  status: z.literal("Submitted"),
  category: complaintCategorySchema,
  componentId: userIdSchema.nullable(),
  createdAt: z.string().datetime(),
}).strict();

export const aiAssistFeatureSchema = z.enum(["rewrite", "missing_info", "anonymity_warning"]);
export const aiAssistRequestSchema = z.object({ body: z.string().trim().min(1).max(20_000), feature: aiAssistFeatureSchema }).strict();
export const aiAssistResponseSchema = z.object({
  available: z.boolean(),
  feature: aiAssistFeatureSchema,
  suggestion: z.string().max(8_000).nullable(),
  items: z.array(z.string().max(500)).max(8),
}).strict();
export type AiAssistResponse = z.infer<typeof aiAssistResponseSchema>;
export const aiAssistStatusResponseSchema = z.object({ enabled: z.boolean() }).strict();
export const aiSuggestionActionRequestSchema = z.object({
  feature: aiAssistFeatureSchema,
  action: z.enum(["accepted", "edited", "dismissed"]),
}).strict();
export const aiSuggestionActionResponseSchema = z.object({ ok: z.literal(true) }).strict();

export const routingSuggestionDraftRequestSchema = z.object({ text: z.string().trim().min(1).max(20_000) }).strict();
export const routingSuggestionStatusSchema = z.object({ studentEnabled: z.boolean(), ccmEnabled: z.boolean() }).strict();
const routingModelCategorySchema = z.enum(["Academic", "Administration", "Financial", "IT Division", "Proctorial", "Transportation"]);
const routingModelScoreSchema = z.number().finite().min(0).max(1);
export const routingSuggestionResponseSchema = z.object({
  available: z.boolean(),
  isGrievance: z.boolean().nullable(),
  grievanceScore: routingModelScoreSchema.nullable(),
  categories: z.array(routingModelCategorySchema).max(6),
  rankedCategories: z.array(z.object({ label: routingModelCategorySchema, score: routingModelScoreSchema }).strict()).max(6),
}).strict();
export type RoutingSuggestionResponse = z.infer<typeof routingSuggestionResponseSchema>;

export const complaintListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: complaintStatusSchema.optional(),
  priority: prioritySchema.optional(),
  componentId: userIdSchema.optional(),
  overdueOnly: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
}).strict();
export type ComplaintListQuery = z.infer<typeof complaintListQuerySchema>;

const isoDateSchema = z.string().datetime();
const complaintListItemSchema = z.object({
  id: userIdSchema,
  trackingId: trackingIdSchema,
  title: z.string().min(1).max(160),
  component: z.string().min(1).max(160),
  componentId: userIdSchema.nullable(),
  category: complaintCategorySchema,
  status: complaintStatusSchema,
  priority: prioritySchema.nullable(),
  flaggedAlreadyRaised: z.boolean(),
  coSignerCount: z.number().int().nonnegative(),
  ownerRole: z.string().min(1).max(120),
  ownerName: z.string().nullable(),
  ownerTitle: z.string().nullable(),
  ownerMemberRole: componentMemberRoleSchema.nullable(),
  dueDate: isoDateSchema.nullable(),
  overdue: z.boolean(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
}).strict();

export const complaintListResponseSchema = z.object({
  items: z.array(complaintListItemSchema),
  components: z.array(z.object({ id: userIdSchema, name: z.string().min(1).max(160) }).strict()),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  total: z.number().int().nonnegative(),
}).strict();

export const publicComplaintQuerySchema = z.object({
  category: complaintCategorySchema.optional(),
  status: complaintStatusSchema.optional(),
  component: z.string().trim().min(1).max(160).optional(),
}).strict();
export type PublicComplaintQuery = z.infer<typeof publicComplaintQuerySchema>;

export const publicDashboardPercentageSchema = z.number().int().min(1).max(100);
export const publicDashboardSettingSchema = z.object({ percentage: publicDashboardPercentageSchema }).strict();
export type PublicDashboardSetting = z.infer<typeof publicDashboardSettingSchema>;

export const publicComplaintViewSchema = z.object({
  id: userIdSchema,
  category: complaintCategorySchema,
  descriptionPreview: z.string().max(20_001),
  component: z.string().min(1).max(160),
  status: complaintStatusSchema,
  priority: prioritySchema.nullable(),
  submittedAt: isoDateSchema,
  updatedAt: isoDateSchema,
  dueAt: isoDateSchema.nullable(),
  overdue: z.boolean(),
  coSignerCount: z.number().int().nonnegative(),
  outcome: z.enum(["Resolved", "Rejected"]).nullable(),
  canRemovePublic: z.boolean(),
  rating: complaintRatingSummarySchema,
}).strict();

export const publicComplaintsResponseSchema = z.object({
  items: z.array(publicComplaintViewSchema),
  components: z.array(z.string().min(1).max(160)),
  percentage: publicDashboardPercentageSchema,
}).strict();
export type PublicComplaintView = z.infer<typeof publicComplaintViewSchema>;
export const publicVisibilityRemovedResponseSchema = z.object({ removed: z.literal(true) }).strict();

export const transitionPayloadSchema = z.object({
  priority: prioritySchema.optional(),
  ...customDurationFields,
  taskId: userIdSchema.optional(),
  outcome: z.enum(["Resolved", "Rejected"]).optional(),
  resolutionText: z.string().trim().min(1).max(10_000).optional(),
  reason: z.string().trim().min(1).max(10_000).optional(),
  message: z.string().trim().min(1).max(10_000).optional(),
}).strict().superRefine(validatePriorityDeadline);

export const complaintTransitionRequestSchema = z.object({
  to: complaintStatusSchema,
  payload: transitionPayloadSchema,
}).strict();

export const complaintTransitionResponseSchema = z.object({
  status: complaintStatusSchema,
  priority: prioritySchema.nullable(),
  dueDate: isoDateSchema.nullable(),
  outcome: z.enum(["Resolved", "Rejected"]).nullable(),
  resolutionText: z.string().nullable(),
  resolutionReason: z.string().nullable(),
}).strict();

export const identityGrantRequestSchema = z.object({ resolverUserId: userIdSchema }).strict();
export const identityGrantResponseSchema = z.object({ status: z.literal("granted") }).strict();

export const adminComponentRequestSchema = z.object({ name: z.string().trim().min(1).max(160), layerId: userIdSchema, parentId: userIdSchema.nullable(), rank: z.number().int().positive() }).strict();
export const adminMemberRequestSchema = z.object({ userId: userIdSchema, componentId: userIdSchema, role: componentMemberRoleSchema, title: z.string().trim().min(1).max(120) }).strict();
export const adminRuleRequestSchema = z.object({ componentId: userIdSchema, from: componentMemberRoleSchema, to: componentMemberRoleSchema }).strict();
export const adminUserRequestSchema = z.object({ name: z.string().trim().min(1).max(160), email: z.string().trim().email().max(255), role: systemRoleSchema, departmentId: userIdSchema.nullable(), facultyId: userIdSchema.nullable(), active: z.boolean(), password: z.string().min(12).max(256).optional(), generatePassword: z.boolean().optional() }).strict();
export const adminTargetRequestSchema = z.object({ targetId: userIdSchema }).strict();
export const adminHandoverRequestSchema = z.object({ replacementMemberId: userIdSchema }).strict();
export const adminSnapshotResponseSchema = z.object({
  layers: z.array(z.object({ id: userIdSchema, name: z.string() }).strict()),
  components: z.array(z.object({ id: userIdSchema, name: z.string(), layerId: userIdSchema, parentId: userIdSchema.nullable(), rank: z.number().int(), hasCases: z.boolean() }).strict()),
  members: z.array(z.object({ id: userIdSchema, userId: userIdSchema, componentId: userIdSchema, role: componentMemberRoleSchema, title: z.string(), appealsReviewer: z.boolean() }).strict()),
  rules: z.array(z.object({ id: userIdSchema, componentId: userIdSchema, from: componentMemberRoleSchema, to: componentMemberRoleSchema }).strict()),
  users: z.array(z.object({ id: userIdSchema, name: z.string(), email: z.string().email(), role: systemRoleSchema, departmentId: z.union([userIdSchema, z.literal("")]), facultyId: z.union([userIdSchema, z.literal("")]), active: z.boolean() }).strict()),
  vacantCases: z.array(z.object({ id: userIdSchema, trackingId: trackingIdSchema, componentId: userIdSchema, status: complaintStatusSchema, dueDate: isoDateSchema.nullable() }).strict()),
}).strict();
export type AdminSnapshot = z.infer<typeof adminSnapshotResponseSchema>;

export const complaintRemarkRequestSchema = z.object({
  body: z.string().trim().min(1).max(10_000),
  taskId: userIdSchema.optional(),
}).strict();

export const complaintRemarkResponseSchema = z.object({
  id: userIdSchema,
  body: z.string(),
  createdAt: isoDateSchema,
}).strict();
export type ComplaintTransitionRequest = z.infer<typeof complaintTransitionRequestSchema>;
export type ComplaintRemarkRequest = z.infer<typeof complaintRemarkRequestSchema>;

export const delegateComplaintRequestSchema = z.object({
  resolverId: userIdSchema,
  priority: prioritySchema.optional(),
  ...customDurationFields,
}).strict().superRefine(validatePriorityDeadline);
export const reassignComplaintTaskRequestSchema = z.object({ resolverId: userIdSchema }).strict();
export const forwardComplaintRequestSchema = z.object({ componentId: userIdSchema }).strict();
export const escalateComplaintRequestSchema = z.object({}).strict();
export const shareComplaintRequestSchema = z.object({ componentIds: z.array(userIdSchema).min(1).max(10) }).strict();
export const mergeComplaintRequestSchema = z.object({ survivorTrackingId: trackingIdSchema }).strict();
export const ccmTriageRequestSchema = priorityDeadlineSchema;
export const ccmTriageResponseSchema = z.object({ status: complaintStatusSchema, priority: prioritySchema, dueDate: isoDateSchema }).strict();
const ccmQueueItemSchema = z.object({
  id: userIdSchema,
  trackingId: trackingIdSchema,
  title: z.string().min(1).max(160),
  description: z.string().max(20_000),
  status: complaintStatusSchema,
  priority: prioritySchema.nullable(),
  customDueDays: z.number().int().nonnegative().nullable(),
  customDueHours: z.number().int().min(0).max(23).nullable(),
  dueDate: isoDateSchema.nullable(),
  flaggedAlreadyRaised: z.boolean(),
  isMergeSurvivor: z.boolean(),
  coSignerCount: z.number().int().nonnegative(),
  createdAt: isoDateSchema,
  updatedAt: isoDateSchema,
}).strict();
export const ccmQueueResponseSchema = z.object({
  items: z.array(ccmQueueItemSchema),
  components: z.array(z.object({
    id: userIdSchema,
    name: z.string().min(1).max(160),
    category: z.enum(["Academic", "Administration"]),
    seniorResolverTitle: z.string().min(1).max(120),
  }).strict()),
}).strict();
export const ccmMergeCandidatesResponseSchema = z.object({
  items: z.array(z.object({
    id: userIdSchema,
    trackingId: trackingIdSchema,
    title: z.string().min(1).max(160),
    component: z.string().min(1).max(160),
    status: complaintStatusSchema,
    coSignerCount: z.number().int().nonnegative(),
  }).strict()),
}).strict();
export const ownerMergeCandidatesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  cursor: userIdSchema.optional(),
}).strict();
export const ownerMergeCandidatesResponseSchema = z.object({
  items: z.array(z.object({
    id: userIdSchema,
    trackingId: trackingIdSchema,
    title: z.string().min(1).max(160),
    component: z.string().min(1).max(160),
    status: complaintStatusSchema,
    coSignerCount: z.number().int().nonnegative(),
  }).strict()),
  nextCursor: userIdSchema.nullable(),
}).strict();
export const ccmRoutedMetadataResponseSchema = z.object({
  items: z.array(z.object({
    trackingId: trackingIdSchema,
    destination: z.string().min(1).max(160),
    status: complaintStatusSchema,
    priority: prioritySchema.nullable(),
    dueDate: isoDateSchema.nullable(),
    createdAt: isoDateSchema,
    updatedAt: isoDateSchema,
  }).strict()),
}).strict();
export const mergeComplaintResponseSchema = z.object({
  status: z.literal("Merged (duplicate)"),
  mergedIntoTrackingId: trackingIdSchema,
}).strict();
export const mergedComplaintSummaryResponseSchema = z.object({
  trackingId: trackingIdSchema,
  status: complaintStatusSchema,
  ownerRole: z.string().min(1).max(120),
  tasks: z.array(z.object({ component: z.string().min(1).max(160), status: complaintTaskStatusSchema }).strict()),
  resolutionText: z.string().max(10_000).nullable(),
}).strict();
export const ownershipComponentOptionsResponseSchema = z.object({
  components: z.array(z.object({
    id: userIdSchema,
    name: z.string().min(1).max(160),
    category: complaintCategorySchema,
    parentComponentId: userIdSchema.nullable(),
    rankLevel: z.number().int(),
    seniorResolverId: userIdSchema.nullable(),
    seniorResolverTitle: z.string().nullable(),
    resolvers: z.array(z.object({ id: userIdSchema, name: z.string().min(1).max(160), title: z.string().min(1).max(120), memberRole: componentMemberRoleSchema }).strict()),
  }).strict()),
}).strict();
export type DelegateComplaintRequest = z.infer<typeof delegateComplaintRequestSchema>;
export type ReassignComplaintTaskRequest = z.infer<typeof reassignComplaintTaskRequestSchema>;
export type ForwardComplaintRequest = z.infer<typeof forwardComplaintRequestSchema>;
export type ShareComplaintRequest = z.infer<typeof shareComplaintRequestSchema>;

export const responsibleViewerSchema = z.object({
  id: userIdSchema,
  name: z.string().min(1).max(160),
  title: z.string().min(1).max(120),
  component: z.string().min(1).max(160),
}).strict();
export const responsibleViewersResponseSchema = z.object({
  viewers: z.array(responsibleViewerSchema),
  candidates: z.array(responsibleViewerSchema),
}).strict();
export const responsibleViewersRequestSchema = z.object({
  userIds: z.array(userIdSchema).max(500).refine((ids) => new Set(ids).size === ids.length, "Choose each viewer only once"),
}).strict();
export type ResponsibleViewersRequest = z.infer<typeof responsibleViewersRequestSchema>;

export const dashboardSummaryResponseSchema = z.object({
  activeAccounts: z.number().int().nonnegative().optional(),
  total: z.number().int().nonnegative(),
  active: z.number().int().nonnegative(),
  resolvedThisMonth: z.number().int().nonnegative(),
  overdue: z.number().int().nonnegative(),
  triagePending: z.number().int().nonnegative(),
}).strict();

export const notificationTypeSchema = z.enum([
  "complaint_submitted",
  "complaint_status_changed",
  "complaint_task_updated",
  "complaint_delegated",
  "complaint_task_reassigned",
  "complaint_forwarded",
  "complaint_escalated",
  "complaint_shared",
  "identity_reselection_required",
  "owner_reassigned",
  "complaint_merged_duplicate",
  "complaint_duplicate_merged",
  "complaint_overdue",
  "student_account_pending_activation",
]);
export type NotificationType = z.infer<typeof notificationTypeSchema>;

export const notificationItemSchema = z.object({
  id: userIdSchema,
  type: notificationTypeSchema,
  createdAt: isoDateSchema,
  readAt: isoDateSchema.nullable(),
  complaint: z.object({ trackingId: trackingIdSchema, status: complaintStatusSchema }).strict().nullable(),
}).strict();

export const notificationsResponseSchema = z.object({
  items: z.array(notificationItemSchema),
  unreadCount: z.number().int().nonnegative(),
}).strict();

export const notificationUnreadCountResponseSchema = z.object({ unreadCount: z.number().int().nonnegative() }).strict();

export const notificationReadResponseSchema = z.object({
  updated: z.number().int().nonnegative(),
  unreadCount: z.number().int().nonnegative(),
}).strict();

export const complaintDetailResponseSchema = z.object({
  id: userIdSchema,
  trackingId: trackingIdSchema,
  componentId: userIdSchema.nullable(),
  title: z.string().min(1).max(160),
  description: z.string().max(20_000),
  category: complaintCategorySchema,
  component: z.string().min(1).max(160),
  status: complaintStatusSchema,
  priority: prioritySchema.nullable(),
  customDueDays: z.number().int().nonnegative().nullable(),
  customDueHours: z.number().int().min(0).max(23).nullable(),
  flaggedAlreadyRaised: z.boolean(),
  coSignerCount: z.number().int().nonnegative(),
  isMergeSurvivor: z.boolean(),
  ownerRole: z.string().min(1).max(120),
  ownerName: z.string().nullable(),
  ownerTitle: z.string().nullable(),
  ownerMemberRole: componentMemberRoleSchema.nullable(),
  dueDate: isoDateSchema.nullable(),
  overdue: z.boolean(),
  outcome: z.enum(["Resolved", "Rejected"]).nullable(),
  resolutionText: z.string().nullable(),
  resolutionReason: z.string().nullable(),
  availableTransitions: z.array(complaintStatusSchema),
  canAddCaseRemark: z.boolean(),
  canManageOwnership: z.boolean(),
  responsibleViewers: z.array(responsibleViewerSchema),
  createdAt: isoDateSchema,
  canRequestIdentity: z.boolean(),
  identitySelectionRequired: z.boolean(),
  identityReveal: z.object({
    status: z.enum(["pending", "granted"]),
    resolverUserId: userIdSchema.nullable(),
    resolverName: z.string().min(1).max(160).nullable(),
    resolverTitle: z.string().min(1).max(120).nullable(),
    resolvers: z.array(z.object({
      id: userIdSchema,
      name: z.string().min(1).max(160),
      title: z.string().min(1).max(120),
      componentId: userIdSchema,
      component: z.string().min(1).max(160),
    }).strict()),
  }).strict().nullable(),
  mergedInto: z.object({
    trackingId: trackingIdSchema,
    status: complaintStatusSchema,
    ownerRole: z.string().min(1).max(120),
  }).strict().nullable(),
  timeline: z.array(z.object({
    id: userIdSchema,
    type: z.string().min(1).max(80),
    actorRole: z.string().min(1).max(80),
    fromValue: z.string().nullable(),
    toValue: z.string().nullable(),
    note: z.string().nullable(),
    createdAt: isoDateSchema,
  }).strict()),
  tasks: z.array(z.object({
    id: userIdSchema,
    componentId: userIdSchema,
    component: z.string().min(1).max(160),
    status: z.string().min(1).max(80),
    dueDate: isoDateSchema.nullable(),
    assigneeRole: z.string().nullable(),
    assigneeName: z.string().nullable(),
    assigneeTitle: z.string().nullable(),
    assigneeMemberRole: componentMemberRoleSchema.nullable(),
    canWrite: z.boolean(),
    remarks: z.array(z.object({
      id: userIdSchema,
      body: z.string(),
      authorName: z.string().nullable(),
      authorRole: z.string().min(1).max(80),
      authorTitle: z.string().nullable(),
      authorMemberRole: componentMemberRoleSchema.nullable(),
      createdAt: isoDateSchema,
    }).strict()),
  }).strict()),
  remarks: z.array(z.object({
    id: userIdSchema,
    body: z.string(),
    authorName: z.string().nullable(),
    authorRole: z.string().min(1).max(80),
    authorTitle: z.string().nullable(),
    authorMemberRole: componentMemberRoleSchema.nullable(),
    createdAt: isoDateSchema,
  }).strict()),
  attachments: z.array(z.object({
    id: userIdSchema,
    fileName: z.string().min(1).max(255),
    mimeType: attachmentContentTypeSchema,
    sizeBytes: z.number().int().positive(),
  }).strict()),
}).strict();

export const complaintIdentityResponseSchema = z.object({
  participants: z.array(z.object({
    kind: z.enum(["complainer", "cosigner"]),
    name: z.string().min(1).max(160),
    title: z.string().nullable(),
    email: z.string().email().max(255),
  }).strict()),
}).strict();

export const attachmentDownloadResponseSchema = z.object({
  url: z.string().url(),
}).strict();
export const selectableComponentSchema = z.object({ id: userIdSchema, name: z.string().min(1).max(160) }).strict();
export type SelectableComponent = z.infer<typeof selectableComponentSchema>;
export const selectableComponentsResponseSchema = z.object({
  departmentComponentId: userIdSchema.nullable(),
  components: z.array(selectableComponentSchema),
}).strict();
export const componentResolverSchema = z.object({
  id: userIdSchema,
  name: z.string().min(1).max(160),
  title: z.string().min(1).max(120),
}).strict();
export const componentResolversResponseSchema = z.object({ componentId: userIdSchema, resolvers: z.array(componentResolverSchema) }).strict();
export const baseComplaintSchema = z.object({
  id: z.string().uuid(),
  trackingId: trackingIdSchema,
  status: complaintStatusSchema,
  category: complaintCategorySchema,
  priority: prioritySchema.nullable(),
}).strict();

const componentSummarySchema = z.object({ id: userIdSchema, name: z.string().min(1).max(160) }).strict();

export const authUserSchema = z.object({
  id: userIdSchema,
  email: z.string().email().max(255),
  name: z.string().min(1).max(160),
  systemRole: systemRoleSchema,
  viewRole: mockUserRoleSchema,
  componentNames: z.array(z.string().min(1).max(160)),
  department: componentSummarySchema.nullable(),
  faculty: componentSummarySchema.nullable(),
}).strict();

export const loginRequestSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(256),
}).strict();

export const studentRegistrationRequestSchema = z.object({
  name: z.string().trim().min(1).max(160),
  email: z.string().trim().regex(/^c[0-9]{6}@ugrad\.iiuc\.ac\.bd$/, "Use your student email, such as c231222@ugrad.iiuc.ac.bd"),
  password: z.string().min(12, "Use a password with at least 12 characters").max(256),
}).strict();

export const studentRegistrationResponseSchema = z.object({ ok: z.literal(true) }).strict();

export type AuthUser = z.infer<typeof authUserSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type StudentRegistrationRequest = z.infer<typeof studentRegistrationRequestSchema>;
