import { connection } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/config";
import { databaseUrl, sqlClient } from "@/lib/db";
import { ensureDocumentsSchema, rowToFolder, type DocFolderRow } from "@/lib/documents-db";

const noStore = NO_STORE_HEADERS;

export async function POST(request: Request) {
  await connection();
  if (!databaseUrl()) {
    return Response.json(
      { error: "ยังไม่ได้ตั้ง DATABASE_URL" },
      { status: 503, headers: noStore },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400, headers: noStore });
  }

  if (!body || typeof body !== "object") {
    return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400, headers: noStore });
  }

  const record = body as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const parentId =
    typeof record.parentId === "string" && record.parentId.trim()
      ? record.parentId.trim()
      : null;

  if (!name || name.length > 80) {
    return Response.json(
      { error: "กรุณาระบุชื่อโฟลเดอร์ (ไม่เกิน 80 ตัวอักษร)" },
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

    const id = `fld-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const rows = await sql`
      insert into doc_folders (id, name, parent_id)
      values (${id}, ${name}, ${parentId})
      returning id, name, parent_id, created_at
    `;

    const folder = rowToFolder((rows as DocFolderRow[])[0]);
    return Response.json({ folder }, { status: 201, headers: noStore });
  } catch {
    return Response.json(
      { error: "สร้างโฟลเดอร์ไม่สำเร็จ" },
      { status: 500, headers: noStore },
    );
  }
}
