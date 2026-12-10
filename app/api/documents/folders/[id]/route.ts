import { connection } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/config";
import { databaseUrl, sqlClient } from "@/lib/db";
import { ensureDocumentsSchema, rowToFolder, type DocFolderRow } from "@/lib/documents-db";
import { deleteFromR2, isR2Configured } from "@/lib/r2";

const noStore = NO_STORE_HEADERS;

type RouteContext = {
  params: Promise<{ id: string }>;
};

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

  const name =
    body && typeof body === "object" && typeof (body as Record<string, unknown>).name === "string"
      ? ((body as Record<string, unknown>).name as string).trim()
      : "";

  if (!name || name.length > 80) {
    return Response.json(
      { error: "กรุณาระบุชื่อโฟลเดอร์ใหม่ (ไม่เกิน 80 ตัวอักษร)" },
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
      update doc_folders
      set name = ${name}
      where id = ${id}
      returning id, name, parent_id, created_at
    `;

    const row = (rows as DocFolderRow[])[0];
    if (!row) {
      return Response.json({ error: "ไม่พบโฟลเดอร์นี้" }, { status: 404, headers: noStore });
    }

    return Response.json({ folder: rowToFolder(row) }, { headers: noStore });
  } catch {
    return Response.json(
      { error: "เปลี่ยนชื่อโฟลเดอร์ไม่สำเร็จ" },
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

    // Find all files in this folder and any descendant subfolders so we can clean up R2
    const fileRows = await sql`
      with recursive tree as (
        select id from doc_folders where id = ${id}
        union all
        select f.id from doc_folders f
        join tree t on f.parent_id = t.id
      )
      select r2_key from doc_files
      where folder_id in (select id from tree)
    `;

    if (isR2Configured()) {
      const keys = (fileRows as { r2_key: string }[]).map((r) => r.r2_key).filter(Boolean);
      await Promise.allSettled(keys.map((key) => deleteFromR2(key)));
    }

    await sql`
      delete from doc_folders
      where id = ${id}
    `;

    return Response.json({ ok: true }, { headers: noStore });
  } catch {
    return Response.json(
      { error: "ลบโฟลเดอร์ไม่สำเร็จ" },
      { status: 500, headers: noStore },
    );
  }
}
