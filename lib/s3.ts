import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl as getCloudFrontSignedUrl } from "@aws-sdk/cloudfront-signer";
import { env } from "@/lib/env";
import path from "path";
import fs from "fs/promises";

// Initialize S3 client if credentials exist
const hasAwsCredentials = Boolean(
  env.AWS_ACCESS_KEY_ID &&
  env.AWS_SECRET_ACCESS_KEY &&
  env.S3_BUCKET_NAME
);

export const s3Client = hasAwsCredentials
  ? new S3Client({
      region: env.AWS_REGION || "ap-southeast-1",
      credentials: {
        accessKeyId: env.AWS_ACCESS_KEY_ID,
        secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      },
    })
  : null;

/**
 * Key prefix for files that are intentionally public (clinic logos shown on the
 * public booking page and in emails). Everything else (patient reports, x-rays,
 * photos) is private and only reachable through short-lived CloudFront signed URLs.
 */
export const PUBLIC_PREFIX = "ORIS-EMR/public/";

/** Allowed upload types, detected from file bytes (not the client-supplied MIME). */
export const MEDICAL_UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"] as const;
export const LOGO_UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

/**
 * Detects real file type from magic bytes. Returns null for anything not recognised
 * (HTML, SVG, scripts, executables...), so those can never be stored or served.
 */
export function detectFileType(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (buffer.subarray(0, 4).toString("ascii") === "GIF8") return "image/gif";
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";
  return null;
}

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
};

/**
 * Builds S3 key: ORIS-EMR/{tenant}/{random}_{name}.{ext}  (private)
 *            or ORIS-EMR/public/{tenant}/{random}_{name}.{ext}  (public)
 * The random part is 128 bits so keys cannot be guessed or enumerated.
 */
export function buildS3Key(
  tenantSlug: string,
  originalFileName: string,
  contentType: string,
  isPublic = false
): string {
  const cleanTenant = (tenantSlug || "default").toLowerCase().replace(/[^a-z0-9_-]/g, "-");
  const baseName = originalFileName
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[^a-z0-9_-]/g, "_")
    .slice(-40);
  const ext = EXT_BY_TYPE[contentType] || "bin";
  const random = crypto.randomUUID().replace(/-/g, "");
  const prefix = isPublic ? PUBLIC_PREFIX : "ORIS-EMR/";

  return `${prefix}${cleanTenant}/${Date.now()}_${random}_${baseName}.${ext}`;
}

export interface UploadResult {
  s3Key: string;
  url: string;
  sizeBytes: number;
  contentType: string;
}

/**
 * Uploads a file buffer to S3 (or falls back to local storage if AWS credentials are not configured).
 * The content type is detected from the bytes and must be in `allowedTypes`.
 */
export async function uploadMedicalFile(
  tenantSlug: string,
  fileName: string,
  buffer: Buffer,
  _clientContentType: string,
  options: { isPublic?: boolean; allowedTypes?: readonly string[] } = {}
): Promise<UploadResult> {
  const isPublic = options.isPublic ?? false;
  const allowedTypes = options.allowedTypes ?? MEDICAL_UPLOAD_TYPES;
  const sizeBytes = buffer.length;

  const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB defensive ceiling
  if (sizeBytes > MAX_FILE_SIZE_BYTES) {
    throw new Error(
      `File size (${(sizeBytes / (1024 * 1024)).toFixed(1)}MB) exceeds maximum allowed upload size of 15MB.`
    );
  }

  const contentType = detectFileType(buffer);
  if (!contentType || !allowedTypes.includes(contentType)) {
    throw new Error("Unsupported file type. Please upload a JPG, PNG, WebP, GIF or PDF file.");
  }

  const s3Key = buildS3Key(tenantSlug, fileName, contentType, isPublic);

  if (s3Client && env.S3_BUCKET_NAME) {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET_NAME,
        Key: s3Key,
        Body: buffer,
        ContentType: contentType,
        // Patient files must never sit in shared caches; logos can.
        CacheControl: isPublic ? "public, max-age=31536000, immutable" : "private, max-age=3600",
        ContentDisposition: contentType === "application/pdf" ? "inline" : undefined,
      })
    );

    return { s3Key, url: getFileUrl(s3Key), sizeBytes, contentType };
  }

  // Local fallback for development only. Never used in production.
  if (process.env.NODE_ENV === "production") {
    throw new Error("File storage is not configured.");
  }
  const cleanTenant = (tenantSlug || "default").toLowerCase().replace(/[^a-z0-9_-]/g, "-");
  const uploadDir = path.join(process.cwd(), "public", "uploads", "ORIS-EMR", cleanTenant);
  await fs.mkdir(uploadDir, { recursive: true });

  const safeFileName = path.basename(s3Key);
  await fs.writeFile(path.join(uploadDir, safeFileName), buffer);

  const localUrl = `/uploads/ORIS-EMR/${cleanTenant}/${safeFileName}`;
  return { s3Key: localUrl, url: localUrl, sizeBytes, contentType };
}

const SIGNED_URL_TTL_SECONDS = 6 * 3600;
let warnedUnsigned = false;

function normalizePrivateKey(raw: string): string {
  // Vercel env vars often store PEM with literal "\n"
  return raw.includes("\\n") ? raw.replace(/\\n/g, "\n") : raw;
}

/**
 * Returns an accessible URL for a stored file key.
 * - Public keys (logos): plain CloudFront URL.
 * - Private keys (patient files): CloudFront signed URL, valid ~6h. The expiry is
 *   rounded to the hour so the URL stays stable (and browser-cacheable) within that hour.
 */
export function getFileUrl(s3Key: string | null | undefined, ttlSeconds = SIGNED_URL_TTL_SECONDS): string {
  if (!s3Key) return "";
  if (s3Key.startsWith("http://") || s3Key.startsWith("https://") || s3Key.startsWith("/")) {
    return s3Key;
  }

  if (env.NEXT_PUBLIC_CLOUDFRONT_DOMAIN) {
    const url = `https://${env.NEXT_PUBLIC_CLOUDFRONT_DOMAIN}/${s3Key}`;
    if (s3Key.startsWith(PUBLIC_PREFIX)) return url;

    if (env.CLOUDFRONT_KEY_PAIR_ID && env.CLOUDFRONT_PRIVATE_KEY) {
      const hourMs = 3600 * 1000;
      const expiresMs = Math.ceil(Date.now() / hourMs) * hourMs + ttlSeconds * 1000;
      return getCloudFrontSignedUrl({
        url,
        keyPairId: env.CLOUDFRONT_KEY_PAIR_ID,
        privateKey: normalizePrivateKey(env.CLOUDFRONT_PRIVATE_KEY),
        dateLessThan: new Date(expiresMs).toISOString(),
      });
    }

    if (!warnedUnsigned && process.env.NODE_ENV === "production") {
      warnedUnsigned = true;
      console.error(
        "[S3] CLOUDFRONT_KEY_PAIR_ID / CLOUDFRONT_PRIVATE_KEY not set: private patient files are served unsigned."
      );
    }
    return url;
  }

  if (env.S3_BUCKET_NAME) {
    return `https://${env.S3_BUCKET_NAME}.s3.${env.AWS_REGION || "ap-southeast-1"}.amazonaws.com/${s3Key}`;
  }

  // Fallback to local URL path
  return `/uploads/${s3Key}`;
}
