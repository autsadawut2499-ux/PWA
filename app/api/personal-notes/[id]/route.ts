import { connection } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/config";
import { databaseUrl, sqlClient } from "@/lib/db";
import {
  ensurePersonalNotesSchema,
  rowToPersonalNote,
  type PersonalNoteRow,
} from "@/lib/personal-notes-db";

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

  if (!body || typeof body !== "object") {
    return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400, headers: noStore });
  }

  const record = body as Record<string, unknown>;
  const title = typeof record.title === "string" ? record.title.trim() : "";
  const content = typeof record.content === "string" ? record.content.trim() : "";

  if (!title || !content) {
    return Response.json(
      { error: "กรุณาใส่ชื่อเรื่องและเนื้อหาโน้ตก่อนบันทึก" },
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
    await ensurePersonalNotesSchema(sql);
    const rows = await sql`
      update personal_notes
      set title = ${title},
          content = ${content},
          updated_at = now()
      where id = ${id}
      returning id, title, content, created_at, updated_at
    `;
    const row = (rows as PersonalNoteRow[])[0];
    if (!row) {
      return Response.json({ error: "ไม่พบบันทึกนี้" }, { status: 404, headers: noStore });
    }
    return Response.json({ note: rowToPersonalNote(row) }, { headers: noStore });
  } catch {
    return Response.json(
      { error: "แก้ไขบันทึกส่วนตัวไม่สำเร็จ" },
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
    await ensurePersonalNotesSchema(sql);
    await sql`
      delete from personal_notes
      where id = ${id}
    `;
    return Response.json({ ok: true }, { headers: noStore });
  } catch {
    return Response.json(
      { error: "ลบบันทึกส่วนตัวไม่สำเร็จ" },
      { status: 500, headers: noStore },
    );
  }
}
