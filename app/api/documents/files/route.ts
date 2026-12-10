import { connection } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/config";
import { databaseUrl, sqlClient } from "@/lib/db";
import { ensureDocumentsSchema, rowToFile, type DocFileRow } from "@/lib/documents-db";
import { isR2Configured, uploadToR2 } from "@/lib/r2";

const noStore = NO_STORE_HEADERS;
const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

function inferMimeType(fileName: string, rawType: string): string {
  const clean = rawType.trim().toLowerCase();
  if (clean && clean !== "application/octet-stream") return clean;
  if (/\.jpe?g$|\.jfif$/i.test(fileName)) return "image/jpeg";
  if (/\.png$/i.test(fileName)) return "image/png";
  if (/\.webp$/i.test(fileName)) return "image/webp";
  if (/\.gif$/i.test(fileName)) return "image/gif";
  if (/\.avif$/i.test(fileName)) return "image/avif";
  if (/\.heic$/i.test(fileName)) return "image/heic";
  if (/\.heif$/i.test(fileName)) return "image/heif";
  if (/\.bmp$/i.test(fileName)) return "image/bmp";
  if (/\.pdf$/i.test(fileName)) return "application/pdf";
  return clean || "application/octet-stream";
}

export async function POST(request: Request) {
  await connection();
  if (!databaseUrl()) {
    return Response.json(
      { error: "ยังไม่ได้ตั้ง DATABASE_URL" },
      { status: 503, headers: noStore },
    );
  }
  if (!isR2Configured()) {
    return Response.json(
      {
        error:
          "ยังไม่ได้ตั้งค่า Cloudflare R2 (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME)",
      },
      { status: 503, headers: noStore },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "ข้อมูลอัปโหลดไม่ถูกต้อง" }, { status: 400, headers: noStore });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "กรุณาเลือกไฟล์เอกสาร" }, { status: 400, headers: noStore });
  }
  if (file.size === 0 || file.size > MAX_FILE_BYTES) {
    return Response.json(
      { error: "ไฟล์ว่างหรือมีขนาดเกิน 25 MB" },
      { status: 400, headers: noStore },
    );
  }

  const rawTitle = formData.get("title");
  const title =
    typeof rawTitle === "string" && rawTitle.trim() ? rawTitle.trim() : file.name;
  const rawSubject = formData.get("subject");
  const subject = typeof rawSubject === "string" ? rawSubject.trim() : "";
  const rawFolderId = formData.get("folderId");
  const folderId =
    typeof rawFolderId === "string" && rawFolderId.trim() ? rawFolderId.trim() : null;

  const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const safeName = file.name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 80) || "document";
  const r2Key = `documents/${id}-${safeName}`;
  const mimeType = inferMimeType(file.name, file.type || "");

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json(
        { error: "ยังไม่ได้ตั้ง DATABASE_URL" },
        { status: 503, headers: noStore },
      );
    }

    await ensureDocumentsSchema(sql);

    const bytes = new Uint8Array(await file.arrayBuffer());
    const r2Url = await uploadToR2({
      key: r2Key,
      body: bytes,
      contentType: mimeType,
    });

    const rows = await sql`
      insert into doc_files (
        id, title, subject, folder_id, file_name, mime_type, file_size, r2_key, r2_url
      )
      values (
        ${id}, ${title}, ${subject}, ${folderId}, ${file.name}, ${mimeType}, ${file.size}, ${r2Key}, ${r2Url}
      )
      returning id, title, subject, folder_id, file_name, mime_type, file_size, r2_key, r2_url, created_at
    `;

    return Response.json(
      { file: rowToFile((rows as DocFileRow[])[0]) },
      { status: 201, headers: noStore },
    );
  } catch (err: unknown) {
    return Response.json(
      { error: err instanceof Error ? err.message : "อัปโหลดเอกสารไม่สำเร็จ" },
      { status: 500, headers: noStore },
    );
  }
}
