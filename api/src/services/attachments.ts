import { randomUUID } from "node:crypto";
import { ATTACHMENT_LIMITS, ALLOWED_ATTACHMENT_TYPES, attachmentUploadRequestSchema } from "@cmp3/shared";
import { prisma } from "../db/client.js";
import { deleteObject, getUploadUrl, UploadObjectNotFoundError, UploadVerificationError, verifyUpload } from "../integrations/storage.js";
import { AppError } from "../middleware/errors.js";

const mimeExtension: Record<(typeof ALLOWED_ATTACHMENT_TYPES)[number], RegExp> = {
  "application/pdf": /\.pdf$/i,
  "image/png": /\.png$/i,
  "image/jpeg": /\.jpe?g$/i,
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": /\.docx$/i,
};

function sanitizedFileName(name: string): string {
  const safe = name.normalize("NFKC").replace(/[\\/\0]/g, "_").replace(/[^\p{L}\p{N}._ -]/gu, "_").trim();
  return safe.slice(0, 180) || "attachment";
}

function storageUnavailable(error: unknown): never {
  if (error instanceof Error && error.message === "Neon Object Storage is not configured") {
    throw new AppError(503, "STORAGE_UNAVAILABLE", "File storage is not configured");
  }
  throw error;
}

export async function requestAttachmentUpload(userId: string, input: unknown) {
  const parsed = attachmentUploadRequestSchema.safeParse(input);
  if (!parsed.success) throw new AppError(400, "INVALID_ATTACHMENT", "Check the file type and size, then try again");
  const { fileName, contentType, sizeBytes } = parsed.data;
  if (!mimeExtension[contentType].test(fileName)) {
    throw new AppError(400, "INVALID_ATTACHMENT", "The file extension does not match its type");
  }

  const unlinkedCount = await prisma.attachment.count({
    where: { uploadedBy: userId, complaintId: null, status: { in: ["pending", "uploaded"] } },
  });
  if (unlinkedCount >= ATTACHMENT_LIMITS.maxPerComplaint) {
    throw new AppError(409, "UPLOAD_LIMIT_REACHED", "Complete or remove an earlier upload before adding another file");
  }

  const safeName = sanitizedFileName(fileName);
  const storageKey = `uploads/${userId}/${randomUUID()}-${safeName}`;
  const attachment = await prisma.attachment.create({
    data: { uploadedBy: userId, storageKey, fileName: safeName, mimeType: contentType, sizeBytes, status: "pending" },
    select: { id: true },
  });

  try {
    const signed = await getUploadUrl(storageKey, contentType);
    return { attachmentId: attachment.id, ...signed };
  } catch (error) {
    await prisma.attachment.deleteMany({ where: { id: attachment.id, uploadedBy: userId, status: "pending" } });
    storageUnavailable(error);
  }
}

export async function confirmAttachmentUpload(userId: string, attachmentId: string) {
  const attachment = await prisma.attachment.findFirst({
    where: { id: attachmentId, uploadedBy: userId, complaintId: null, status: "pending" },
    select: { id: true, storageKey: true, mimeType: true, sizeBytes: true },
  });
  if (!attachment) throw new AppError(404, "ATTACHMENT_NOT_FOUND", "The upload is unavailable");

  try {
    await verifyUpload(attachment.storageKey, attachment.sizeBytes, attachment.mimeType);
  } catch (error) {
    if (error instanceof UploadObjectNotFoundError || error instanceof UploadVerificationError) {
      await deleteObject(attachment.storageKey).catch(() => undefined);
      await prisma.attachment.updateMany({
        where: { id: attachment.id, uploadedBy: userId, status: "pending", complaintId: null },
        data: { status: "rejected" },
      });
      throw new AppError(400, "UPLOAD_REJECTED", "The uploaded file could not be verified");
    }
    storageUnavailable(error);
  }

  const updated = await prisma.attachment.updateMany({
    where: { id: attachment.id, uploadedBy: userId, status: "pending", complaintId: null },
    data: { status: "uploaded" },
  });
  if (updated.count !== 1) throw new AppError(409, "UPLOAD_STATE_CHANGED", "The upload state changed; start a new upload");
  return { attachmentId: attachment.id, status: "uploaded" as const };
}
