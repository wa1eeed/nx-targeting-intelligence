import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { uploadToR2, r2Configured, r2MissingKeys } from "@/lib/storage/r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Max upload size (25 MB) — well within Resend's attachment limits and keeps
// request memory bounded. Larger media should be linked by URL instead.
const MAX_BYTES = 25 * 1024 * 1024;

const ALLOWED = new Set([
  "image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml",
  "video/mp4", "video/webm", "video/quicktime",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain", "text/csv",
  "application/zip",
]);

export async function POST(req: Request) {
  // Defence in depth: middleware already gates this path behind a session.
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  if (!r2Configured()) {
    return NextResponse.json(
      { ok: false, error: "r2_not_configured", missing: r2MissingKeys() },
      { status: 503 },
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_form" }, { status: 400 });
  }

  const file = form.get("file");
  const folder = (form.get("folder") as string) || "email";
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "no_file" }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ ok: false, error: "empty_file" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { ok: false, error: "too_large", maxBytes: MAX_BYTES },
      { status: 413 },
    );
  }
  const contentType = file.type || "application/octet-stream";
  if (!ALLOWED.has(contentType)) {
    return NextResponse.json(
      { ok: false, error: "unsupported_type", contentType },
      { status: 415 },
    );
  }

  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const result = await uploadToR2({
      body: buf,
      filename: file.name || "upload",
      contentType,
      folder: folder === "media" ? "media" : "email",
    });
    const kind = contentType.startsWith("image/")
      ? "image"
      : contentType.startsWith("video/")
        ? "video"
        : "file";
    return NextResponse.json({ ok: true, kind, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "upload_failed";
    return NextResponse.json({ ok: false, error: "upload_failed", detail: message }, { status: 500 });
  }
}
