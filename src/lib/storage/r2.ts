import "server-only";
import { S3Client, PutObjectCommand, DeleteObjectCommand, HeadBucketCommand } from "@aws-sdk/client-s3";
import { env } from "@/lib/env";

/**
 * Cloudflare R2 object storage (S3-compatible). Used to host email media
 * (inline images, video) and attachments on a public URL so they can be
 * embedded in outgoing emails, tracked, and reused later (e.g. social posts).
 *
 * Config comes from env vars set in Coolify:
 *   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY,
 *   R2_BUCKET, R2_PUBLIC_URL
 */

export function r2Configured(): boolean {
  return Boolean(
    env.r2AccountId && env.r2AccessKeyId && env.r2SecretAccessKey && env.r2Bucket && env.r2PublicUrl,
  );
}

/** Human-readable list of which R2 settings are still missing. */
export function r2MissingKeys(): string[] {
  const missing: string[] = [];
  if (!env.r2AccountId) missing.push("R2_ACCOUNT_ID");
  if (!env.r2AccessKeyId) missing.push("R2_ACCESS_KEY_ID");
  if (!env.r2SecretAccessKey) missing.push("R2_SECRET_ACCESS_KEY");
  if (!env.r2Bucket) missing.push("R2_BUCKET");
  if (!env.r2PublicUrl) missing.push("R2_PUBLIC_URL");
  return missing;
}

let _client: S3Client | null = null;
function client(): S3Client {
  if (_client) return _client;
  _client = new S3Client({
    region: "auto",
    endpoint: `https://${env.r2AccountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: env.r2AccessKeyId,
      secretAccessKey: env.r2SecretAccessKey,
    },
  });
  return _client;
}

/** Build the public URL for a stored object key. */
export function publicUrl(key: string): string {
  const base = env.r2PublicUrl.replace(/\/+$/, "");
  return `${base}/${key.replace(/^\/+/, "")}`;
}

/** Slugify a filename to a safe object-key segment, keeping the extension. */
function safeName(name: string): string {
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "file";
  return ext ? `${base}.${ext}` : base;
}

export type UploadResult = {
  url: string;
  key: string;
  filename: string;
  contentType: string;
  size: number;
};

/**
 * Upload a file buffer to R2 under a dated, collision-resistant key and return
 * its public URL. `folder` groups uploads (e.g. "email", "media").
 */
export async function uploadToR2(opts: {
  body: Buffer | Uint8Array;
  filename: string;
  contentType: string;
  folder?: string;
}): Promise<UploadResult> {
  if (!r2Configured()) {
    throw new Error(`r2_not_configured: missing ${r2MissingKeys().join(", ")}`);
  }
  const folder = (opts.folder || "uploads").replace(/[^a-z0-9/_-]/gi, "");
  const now = new Date();
  const datePart = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const rand = Math.random().toString(36).slice(2, 10);
  const name = safeName(opts.filename);
  const key = `${folder}/${datePart}/${rand}-${name}`;

  await client().send(
    new PutObjectCommand({
      Bucket: env.r2Bucket,
      Key: key,
      Body: opts.body,
      ContentType: opts.contentType || "application/octet-stream",
      // Long cache: keys are immutable (randomised), safe to cache forever.
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  return {
    url: publicUrl(key),
    key,
    filename: name,
    contentType: opts.contentType || "application/octet-stream",
    size: opts.body.byteLength ?? (opts.body as Buffer).length ?? 0,
  };
}

/** Delete an object by key (best-effort). */
export async function deleteFromR2(key: string): Promise<void> {
  if (!r2Configured()) return;
  await client()
    .send(new DeleteObjectCommand({ Bucket: env.r2Bucket, Key: key }))
    .catch(() => {});
}

/** Wave 5 real health check: HeadBucket against R2 (not env presence). */
export async function r2HealthCheck(): Promise<{ ok: boolean; error?: string }> {
  try {
    await client().send(new HeadBucketCommand({ Bucket: env.r2Bucket }), {
      abortSignal: AbortSignal.timeout(6000),
    } as any);
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.name ?? "network" };
  }
}
