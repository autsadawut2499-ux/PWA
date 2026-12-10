import { connection } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/config";
import { databaseUrl, sqlClient } from "@/lib/db";
import {
  ensurePersonalNotesSchema,
  rowToPersonalNote,
  type PersonalNoteRow,
} from "@/lib/personal-notes-db";

const noStore = NO_STORE_HEADERS;

export async function GET() {
  await connection();
  if (!databaseUrl()) {
    return Response.json({ mode: "sample", notes: [] }, { headers: noStore });
  }

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json({ mode: "sample", notes: [] }, { headers: noStore });
    }
    await ensurePersonalNotesSchema(sql);
    const rows = await sql`
      select id, title, content, created_at, updated_at
      from personal_notes
      order by created_at desc
    `;
    return Response.json(
      { mode: "neon", notes: (rows as PersonalNoteRow[]).map(rowToPersonalNote) },
      { headers: noStore },
    );
  } catch {
    return Response.json(
      { error: "โหลดบันทึกส่วนตัวไม่สำเร็จ" },
      { status: 500, headers: noStore },
    );
  }
}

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
    const id = `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const rows = await sql`
      insert into personal_notes (id, title, content)
      values (${id}, ${title}, ${content})
      returning id, title, content, created_at, updated_at
    `;
    return Response.json(
      { note: rowToPersonalNote((rows as PersonalNoteRow[])[0]) },
      { status: 201, headers: noStore },
    );
  } catch {
    return Response.json(
      { error: "บันทึกส่วนตัวไม่สำเร็จ" },
      { status: 500, headers: noStore },
    );
  }
}
