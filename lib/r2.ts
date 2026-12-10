import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

function r2Endpoint(): string | null {
  const explicit = process.env.R2_ENDPOINT?.trim();
  if (explicit) return explicit;
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  if (accountId) return `https://${accountId}.r2.cloudflarestorage.com`;
  return null;
}

export function r2BucketName(): string | null {
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  return bucket ? bucket : null;
}

export function isR2Configured(): boolean {
  return Boolean(
    r2Endpoint() &&
      r2BucketName() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim(),
  );
}

function r2Client(): S3Client | null {
  const endpoint = r2Endpoint();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  if (!endpoint || !accessKeyId || !secretAccessKey) return null;

  return new S3Client({
    region: "auto",
    endpoint,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
}

export function r2PublicUrl(key: string): string {
  const base = process.env.R2_PUBLIC_URL?.trim().replace(/\/+$/, "");
  if (!base) return "";
  return `${base}/${key}`;
}

export async function uploadToR2(params: {
  key: string;
  body: Uint8Array;
  contentType: string;
}): Promise<string> {
  const client = r2Client();
  const bucket = r2BucketName();
  if (!client || !bucket) {
    throw new Error("ยังไม่ได้ตั้งค่า Cloudflare R2 (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME)");
  }

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
    }),
  );

  return r2PublicUrl(params.key);
}

export async function getFromR2(key: string): Promise<{
  body: ReadableStream | Uint8Array | null;
  contentType: string;
}> {
  const client = r2Client();
  const bucket = r2BucketName();
  if (!client || !bucket) {
    throw new Error("ยังไม่ได้ตั้งค่า Cloudflare R2");
  }

  const res = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );

  const bytes = res.Body ? await res.Body.transformToByteArray() : null;
  return {
    body: bytes,
    contentType: res.ContentType || "application/octet-stream",
  };
}

export async function deleteFromR2(key: string): Promise<void> {
  const client = r2Client();
  const bucket = r2BucketName();
  if (!client || !bucket || !key) return;

  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );
}
