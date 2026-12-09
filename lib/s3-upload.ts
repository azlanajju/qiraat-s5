import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getSignedUrl as getCloudFrontSignedUrl } from "@aws-sdk/cloudfront-signer";
import { promises as fs, readFileSync } from "fs";
import path from "path";

const s3Client = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

const BUCKET_NAME = process.env.AWS_S3_BUCKET_NAME!;

export interface UploadResult {
  key: string;
  url: string;
}

/**
 * Upload file to S3
 */
export async function uploadFileToS3(filePath: string, s3Key: string, contentType: string, metadata?: Record<string, string>): Promise<UploadResult> {
  const fileContent = await fs.readFile(filePath);

  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: s3Key,
    Body: fileContent,
    ContentType: contentType,
    Metadata: metadata,
  });

  await s3Client.send(command);

  return {
    key: s3Key,
    url: `s3://${BUCKET_NAME}/${s3Key}`,
  };
}

/**
 * Upload buffer to S3
 */
export async function uploadBufferToS3(buffer: Buffer, s3Key: string, contentType: string, metadata?: Record<string, string>): Promise<UploadResult> {
  if (!BUCKET_NAME) {
    throw new Error("AWS_S3_BUCKET_NAME environment variable is not set");
  }

  if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
    throw new Error("AWS credentials are not set");
  }

  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: s3Key,
    Body: buffer,
    ContentType: contentType,
    Metadata: metadata,
  });

  try {
    await s3Client.send(command);
  } catch (error: any) {
    console.error("S3 PutObjectCommand error:", {
      message: error.message,
      code: error.Code || error.code,
      name: error.name,
      bucket: BUCKET_NAME,
      key: s3Key,
      region: process.env.AWS_REGION,
    });
    throw error;
  }

  return {
    key: s3Key,
    url: `s3://${BUCKET_NAME}/${s3Key}`,
  };
}

/**
 * Upload directory contents to S3
 */
export async function uploadDirectoryToS3(dirPath: string, s3BaseKey: string): Promise<UploadResult[]> {
  const results: UploadResult[] = [];
  const files = await fs.readdir(dirPath);

  for (const file of files) {
    const filePath = path.join(dirPath, file);
    const stat = await fs.stat(filePath);

    if (stat.isFile()) {
      const s3Key = `${s3BaseKey}/${file}`;
      let contentType = "application/octet-stream";

      if (file.endsWith(".m3u8")) {
        contentType = "application/vnd.apple.mpegurl";
      } else if (file.endsWith(".ts")) {
        contentType = "video/mp2t";
      } else if (file.endsWith(".mp4")) {
        contentType = "video/mp4";
      } else if (file.endsWith(".jpg") || file.endsWith(".jpeg")) {
        contentType = "image/jpeg";
      } else if (file.endsWith(".png")) {
        contentType = "image/png";
      } else if (file.endsWith(".pdf")) {
        contentType = "application/pdf";
      }

      const result = await uploadFileToS3(filePath, s3Key, contentType);
      results.push(result);
    }
  }

  return results;
}

/**
 * CloudFront CDN (optional, same setting names as the old PHP judge portal).
 * CLOUDFRONT_DOMAIN=dxxxx.cloudfront.net turns it on; USE_CLOUDFRONT=false turns it off again.
 * With CLOUDFRONT_KEY_PAIR_ID + CLOUDFRONT_PRIVATE_KEY (or CLOUDFRONT_PRIVATE_KEY_PATH) links are
 * signed and expire, so the distribution can stay private. Without them links are plain CloudFront URLs.
 */
const CLOUDFRONT_DOMAIN = (process.env.CLOUDFRONT_DOMAIN || "").replace(/^https?:\/\//, "").replace(/\/+$/, "");
const USE_CLOUDFRONT = !!CLOUDFRONT_DOMAIN && process.env.USE_CLOUDFRONT !== "false";

let cloudFrontPrivateKey: string | null | undefined;
function getCloudFrontPrivateKey(): string | null {
  if (cloudFrontPrivateKey !== undefined) return cloudFrontPrivateKey;
  let key = process.env.CLOUDFRONT_PRIVATE_KEY?.replace(/\\n/g, "\n") || null;
  if (!key && process.env.CLOUDFRONT_PRIVATE_KEY_PATH) {
    key = readFileSync(process.env.CLOUDFRONT_PRIVATE_KEY_PATH, "utf8");
  }
  cloudFrontPrivateKey = key;
  return key;
}

export function getCloudFrontUrl(s3Key: string, expiresIn: number = 3600): string | null {
  if (!USE_CLOUDFRONT || !s3Key) return null;
  const keyPath = s3Key.replace(/^s3:\/\/[^/]+\//i, "").replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/");
  const url = `https://${CLOUDFRONT_DOMAIN}/${keyPath}`;

  const keyPairId = process.env.CLOUDFRONT_KEY_PAIR_ID;
  const privateKey = getCloudFrontPrivateKey();
  if (!keyPairId || !privateKey) return url;

  return getCloudFrontSignedUrl({
    url,
    keyPairId,
    privateKey,
    dateLessThan: new Date(Date.now() + expiresIn * 1000).toISOString(),
  });
}

/**
 * Viewing link for a competition VIDEO: CloudFront when configured, otherwise a presigned S3 URL.
 * Only use this for videos. Without a CloudFront signing key the CloudFront link is open to anyone who has it.
 */
export async function getVideoViewUrl(s3Key: string, expiresIn: number = 3600): Promise<string> {
  return getCloudFrontUrl(s3Key, expiresIn) ?? getSignedUrlForS3(s3Key, expiresIn);
}

/**
 * Presigned S3 link that expires (always S3, never CloudFront). Use for private files such as ID cards.
 */
export async function getSignedUrlForS3(
  s3Key: string,
  expiresIn: number = 3600 // 1 hour default
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: s3Key,
  });

  return await getSignedUrl(s3Client, command, { expiresIn });
}

/**
 * Generate presigned URL for upload
 */
export async function getPresignedUploadUrl(s3Key: string, contentType: string, expiresIn: number = 3600): Promise<string> {
  const { PutObjectCommand } = await import("@aws-sdk/client-s3");
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: s3Key,
    ContentType: contentType,
    // Add CORS-related metadata
    Metadata: {
      "upload-source": "browser",
    },
  });

  return await getSignedUrl(s3Client, command, { expiresIn });
}
