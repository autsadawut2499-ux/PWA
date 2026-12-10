import { connection } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/config";
import { databaseUrl, sqlClient } from "@/lib/db";
import {
  ensureHomeworkSchema,
  rowToHomework,
  type HomeworkRow,
} from "@/lib/homework-db";

const noStore = NO_STORE_HEADERS;

export async function GET() {
  await connection();
  if (!databaseUrl()) {
    return Response.json({ mode: "sample", items: [] }, { headers: noStore });
  }

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json({ mode: "sample", items: [] }, { headers: noStore });
    }
    await ensureHomeworkSchema(sql);
    const rows = await sql`
      select id, title, subject, due_date, details, submitted, created_at
      from homework_items
      order by created_at desc
    `;
    return Response.json(
      { mode: "neon", items: (rows as HomeworkRow[]).map(rowToHomework) },
      { headers: noStore },
    );
  } catch {
    return Response.json(
      { error: "โหลดรายการบันทึกส่งงานไม่สำเร็จ" },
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
  const subject = typeof record.subject === "string" ? record.subject.trim() : "";
  const dueDate = typeof record.dueDate === "string" ? record.dueDate.trim() : "";
  const details = typeof record.details === "string" ? record.details.trim() : "";
  const submitted = Boolean(record.submitted);

  if (!title || !subject || !dueDate) {
    return Response.json(
      { error: "กรุณากรอกชื่องาน วิชา และวันที่ส่งให้ครบถ้วน" },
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
    await ensureHomeworkSchema(sql);
    const id = `hw-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const rows = await sql`
      insert into homework_items (id, title, subject, due_date, details, submitted)
      values (${id}, ${title}, ${subject}, ${dueDate}, ${details}, ${submitted})
      returning id, title, subject, due_date, details, submitted, created_at
    `;
    return Response.json(
      { item: rowToHomework((rows as HomeworkRow[])[0]) },
      { status: 201, headers: noStore },
    );
  } catch {
    return Response.json(
      { error: "บันทึกส่งงานไม่สำเร็จ" },
      { status: 500, headers: noStore },
    );
  }
}
