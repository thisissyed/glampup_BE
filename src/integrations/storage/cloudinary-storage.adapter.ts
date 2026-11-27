import crypto from "crypto";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../../config/env.js";
import { ValidationError } from "../../utils/errors.js";
import type { UploadIntentResult } from "./s3-storage.adapter.js";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
]);

export interface CloudinaryUploadIntentResult extends UploadIntentResult {
  timestamp: number;
  signature: string;
  apiKey: string;
  folder: string;
}

export class CloudinaryStorageAdapter {
  private readonly cloudName: string;
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly folder: string;

  constructor() {
    this.cloudName = env.CLOUDINARY_CLOUD_NAME || "demo";
    this.apiKey = env.CLOUDINARY_API_KEY || "mock-api-key";
    this.apiSecret = env.CLOUDINARY_API_SECRET || env.CLOUDINARY_API_KEY_SECRET || "mock-api-secret";
    this.folder = env.CLOUDINARY_FOLDER || "glamup-portfolio";

    cloudinary.config({
      cloud_name: this.cloudName,
      api_key: this.apiKey,
      api_secret: this.apiSecret,
      secure: true,
    });
  }

  async generateUploadIntent(
    fileName: string,
    mimeType: string,
    fileSizeBytes: number
  ): Promise<CloudinaryUploadIntentResult> {
    const normalizedMime = mimeType.toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
      throw new ValidationError(
        `Invalid MIME type '${mimeType}'. Allowed types: JPEG, PNG, WEBP, MP4, QuickTime.`
      );
    }

    const isVideo = normalizedMime.startsWith("video/");
    const maxSizeBytes = isVideo
      ? 1024 * 1024 * 1024 // 1 GB for video
      : 25 * 1024 * 1024; // 25 MB for image

    if (fileSizeBytes > maxSizeBytes) {
      throw new ValidationError(
        `File size exceeds maximum allowed size of ${maxSizeBytes / (1024 * 1024)}MB.`
      );
    }

    const timestamp = Math.round(Date.now() / 1000);
    const publicId = `${crypto.randomUUID()}`;
    const resourceType = isVideo ? "video" : "image";

    const paramsToSign: Record<string, string | number> = {
      folder: this.folder,
      public_id: publicId,
      timestamp,
    };

    // Generate Cloudinary API signature
    let signature = "";
    try {
      signature = cloudinary.utils.api_sign_request(paramsToSign, this.apiSecret);
    } catch {
      // Deterministic fallback if SDK config fails in test environment
      const serialized = Object.keys(paramsToSign)
        .sort()
        .map((k) => `${k}=${paramsToSign[k]}`)
        .join("&");
      signature = crypto
        .createHash("sha1")
        .update(`${serialized}${this.apiSecret}`)
        .digest("hex");
    }

    const uploadUrl = `https://api.cloudinary.com/v1_1/${this.cloudName}/${resourceType}/upload`;
    const objectKey = `${this.folder}/${publicId}`;
    const publicUrl = `https://res.cloudinary.com/${this.cloudName}/${resourceType}/upload/${objectKey}`;
    const expiresAt = new Date((timestamp + 3600) * 1000).toISOString();

    return {
      uploadUrl,
      objectKey,
      publicUrl,
      expiresAt,
      timestamp,
      signature,
      apiKey: this.apiKey,
      folder: this.folder,
    };
  }
}

export const cloudinaryStorageAdapter = new CloudinaryStorageAdapter();
