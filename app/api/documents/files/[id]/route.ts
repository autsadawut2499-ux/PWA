import { connection } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/config";
import { databaseUrl, sqlClient } from "@/lib/db";
import { ensureDocumentsSchema, rowToFile, type DocFileRow } from "@/lib/documents-db";
import { deleteFromR2, getFromR2, isR2Configured } from "@/lib/r2";

const noStore = NO_STORE_HEADERS;

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  await connection();
  if (!databaseUrl()) {
    return Response.json(
      { error: "ยังไม่ได้ตั้ง DATABASE_URL" },
      { status: 503, headers: noStore },
    );
  }

  const { id } = await context.params;
  const url = new URL(request.url);
  const download = url.searchParams.get("download") === "1";

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json(
        { error: "ยังไม่ได้ตั้ง DATABASE_URL" },
        { status: 503, headers: noStore },
      );
    }

    await ensureDocumentsSchema(sql);

    const rows = await sql`
      select id, title, subject, folder_id, file_name, mime_type, file_size, r2_key, r2_url, created_at
      from doc_files
      where id = ${id}
      limit 1
    `;
    const row = (rows as DocFileRow[])[0];
    if (!row) {
      return Response.json({ error: "ไม่พบเอกสารนี้" }, { status: 404, headers: noStore });
    }

    if (!isR2Configured()) {
      return Response.json(
        { error: "ยังไม่ได้ตั้งค่า Cloudflare R2" },
        { status: 503, headers: noStore },
      );
    }

    const obj = await getFromR2(row.r2_key);
    if (!obj.body) {
      return Response.json({ error: "ไม่พบไฟล์ใน Cloudflare R2" }, { status: 404, headers: noStore });
    }

    const encodedName = encodeURIComponent(row.file_name);
    const disposition = download
      ? `attachment; filename*=UTF-8''${encodedName}`
      : `inline; filename*=UTF-8''${encodedName}`;

    return new Response(obj.body as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": row.mime_type || obj.contentType,
        "Content-Disposition": disposition,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return Response.json(
      { error: "เปิดไฟล์เอกสารไม่สำเร็จ" },
      { status: 500, headers: noStore },
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  await connection();
  if (!databaseUrl()) {
    return Response.json(
      { error: "ยังไม่ได้ตั้ง DATABASE_URL" },
      { status: 503, headers: noStore },
    );
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400, headers: noStore });
  }

  const title =
    body && typeof body === "object" && typeof (body as Record<string, unknown>).title === "string"
      ? ((body as Record<string, unknown>).title as string).trim()
      : "";

  if (!title || title.length > 120) {
    return Response.json(
      { error: "กรุณาระบุชื่อเอกสารใหม่ (ไม่เกิน 120 ตัวอักษร)" },
      { status: 400, headers: noStore },
    );
  }

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json(
        { error: "ยังไม่ได้ตั้ง DATABASE_URL" },
        { status: 503, headers: noStore },
      );
    }

    await ensureDocumentsSchema(sql);

    const rows = await sql`
      update doc_files
      set title = ${title}
      where id = ${id}
      returning id, title, subject, folder_id, file_name, mime_type, file_size, r2_key, r2_url, created_at
    `;

    const row = (rows as DocFileRow[])[0];
    if (!row) {
      return Response.json({ error: "ไม่พบเอกสารนี้" }, { status: 404, headers: noStore });
    }

    return Response.json({ file: rowToFile(row) }, { headers: noStore });
  } catch {
    return Response.json(
      { error: "เปลี่ยนชื่อเอกสารไม่สำเร็จ" },
      { status: 500, headers: noStore },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  await connection();
  if (!databaseUrl()) {
    return Response.json(
      { error: "ยังไม่ได้ตั้ง DATABASE_URL" },
      { status: 503, headers: noStore },
    );
  }

  const { id } = await context.params;

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json(
        { error: "ยังไม่ได้ตั้ง DATABASE_URL" },
        { status: 503, headers: noStore },
      );
    }

    await ensureDocumentsSchema(sql);

    const rows = await sql`
      delete from doc_files
      where id = ${id}
      returning r2_key
    `;
    const deleted = (rows as { r2_key: string }[])[0];
    if (deleted?.r2_key && isR2Configured()) {
      await deleteFromR2(deleted.r2_key).catch(() => undefined);
    }

    return Response.json({ ok: true }, { headers: noStore });
  } catch {
    return Response.json(
      { error: "ลบเอกสารไม่สำเร็จ" },
      { status: 500, headers: noStore },
    );
  }
}
