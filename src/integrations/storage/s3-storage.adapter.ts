import crypto from "crypto";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../../config/env.js";
import { ValidationError } from "../../utils/errors.js";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
]);

export interface UploadIntentResult {
  uploadUrl: string;
  objectKey: string;
  publicUrl: string;
  expiresAt: string;
}

export class S3StorageAdapter {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;

  constructor() {
    this.bucket = env.STORAGE_BUCKET || "glamup-portfolio";
    this.publicBaseUrl = env.STORAGE_PUBLIC_BASE_URL || `https://${this.bucket}.s3.amazonaws.com`;

    this.client = new S3Client({
      region: "ap-south-1",
      endpoint: env.STORAGE_ENDPOINT || undefined,
      credentials: env.STORAGE_ACCESS_KEY_ID && env.STORAGE_SECRET_ACCESS_KEY
        ? {
            accessKeyId: env.STORAGE_ACCESS_KEY_ID,
            secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY,
          }
        : undefined,
    });
  }

  async generateUploadIntent(
    fileName: string,
    mimeType: string,
    fileSizeBytes: number
  ): Promise<UploadIntentResult> {
    if (!ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) {
      throw new ValidationError(
        `Invalid MIME type '${mimeType}'. Allowed types: JPEG, PNG, WEBP, MP4, QuickTime.`
      );
    }

    const maxSizeBytes = mimeType.startsWith("video/")
      ? 1024 * 1024 * 1024 // 1 GB for video
      : 25 * 1024 * 1024; // 25 MB for image

    if (fileSizeBytes > maxSizeBytes) {
      throw new ValidationError(`File size exceeds maximum allowed size of ${maxSizeBytes / (1024 * 1024)}MB.`);
    }

    const ext = fileName.includes(".") ? fileName.slice(fileName.lastIndexOf(".")) : "";
    const objectKey = `portfolio/${crypto.randomUUID()}${ext}`;

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: objectKey,
      ContentType: mimeType,
      ContentLength: fileSizeBytes,
    });

    // 15-minute expiration for upload URL
    const expiresInSeconds = 900;
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();

    let uploadUrl = `https://${this.bucket}.s3.ap-south-1.amazonaws.com/${objectKey}?mock-presigned=true`;
    try {
      if (env.STORAGE_ACCESS_KEY_ID && env.STORAGE_SECRET_ACCESS_KEY) {
        uploadUrl = await getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
      }
    } catch {
      // Fallback in mock/test environment
    }

    const publicUrl = `${this.publicBaseUrl.replace(/\/$/, "")}/${objectKey}`;

    return {
      uploadUrl,
      objectKey,
      publicUrl,
      expiresAt,
    };
  }
}

export const s3StorageAdapter = new S3StorageAdapter();
