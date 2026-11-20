import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  GetObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { config } from "../config.js";

const UPLOAD_URL_TTL_SECONDS = 300;
const DOWNLOAD_URL_TTL_SECONDS = 60;

export class UploadVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadVerificationError";
  }
}

export class UploadObjectNotFoundError extends Error {
  constructor() {
    super("Uploaded object was not found");
    this.name = "UploadObjectNotFoundError";
  }
}

let client: S3Client | undefined;

function getClient(): S3Client {
  if (client) return client;
  const { AWS_REGION, AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY } = config;
  if (!AWS_REGION || !AWS_ENDPOINT_URL_S3 || !AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY) {
    throw new Error("Neon Object Storage is not configured");
  }
  client = new S3Client({
    region: AWS_REGION,
    endpoint: AWS_ENDPOINT_URL_S3,
    credentials: { accessKeyId: AWS_ACCESS_KEY_ID, secretAccessKey: AWS_SECRET_ACCESS_KEY },
    forcePathStyle: true,
    maxAttempts: 4,
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
  return client;
}

function isNotFound(error: unknown): boolean {
  const value = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return value?.name === "NotFound" || value?.name === "NoSuchKey" || value?.$metadata?.httpStatusCode === 404;
}

export async function getUploadUrl(key: string, contentType: string) {
  const uploadUrl = await getSignedUrl(
    getClient(),
    new PutObjectCommand({ Bucket: config.NEON_BUCKET, Key: key, ContentType: contentType }),
    { expiresIn: UPLOAD_URL_TTL_SECONDS, signableHeaders: new Set(["content-type"]) },
  );
  return { uploadUrl, method: "PUT" as const, headers: { "Content-Type": contentType } };
}

export async function verifyUpload(key: string, expectedSize: number, expectedContentType: string): Promise<void> {
  let head;
  try {
    head = await getClient().send(new HeadObjectCommand({ Bucket: config.NEON_BUCKET, Key: key }));
  } catch (error) {
    if (isNotFound(error)) throw new UploadObjectNotFoundError();
    throw error;
  }

  if (
    head.ContentLength !== expectedSize ||
    head.ContentLength === undefined ||
    head.ContentLength > 10 * 1024 * 1024 ||
    (head.ContentType ?? "").split(";")[0]?.trim().toLowerCase() !== expectedContentType.toLowerCase()
  ) {
    await deleteObject(key);
    throw new UploadVerificationError("The uploaded file did not match the declared file details");
  }
}

export async function getDownloadUrl(key: string, fileName: string): Promise<string> {
  const safeFileName = fileName.replace(/[^\p{L}\p{N}._ -]/gu, "_").replace(/["\\]/g, "_");
  return getSignedUrl(
    getClient(),
    new GetObjectCommand({
      Bucket: config.NEON_BUCKET,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${safeFileName}"`,
    }),
    { expiresIn: DOWNLOAD_URL_TTL_SECONDS },
  );
}

export async function deleteObject(key: string): Promise<void> {
  try {
    await getClient().send(new DeleteObjectCommand({ Bucket: config.NEON_BUCKET, Key: key }));
  } catch (error) {
    if (!isNotFound(error)) throw error;
  }
}
