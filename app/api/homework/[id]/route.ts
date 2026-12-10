import { connection } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/config";
import { databaseUrl, sqlClient } from "@/lib/db";
import {
  ensureHomeworkSchema,
  rowToHomework,
  type HomeworkRow,
} from "@/lib/homework-db";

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
  const hasTitle = typeof record.title === "string";
  const hasSubject = typeof record.subject === "string";
  const hasDueDate = typeof record.dueDate === "string";
  const hasDetails = typeof record.details === "string";
  const hasSubmitted = typeof record.submitted === "boolean";

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json(
        { error: "ยังไม่ได้ตั้ง DATABASE_URL" },
        { status: 503, headers: noStore },
      );
    }
    await ensureHomeworkSchema(sql);

    const existingRows = await sql`
      select id, title, subject, due_date, details, submitted, created_at
      from homework_items
      where id = ${id}
      limit 1
    `;
    const existing = (existingRows as HomeworkRow[])[0];
    if (!existing) {
      return Response.json({ error: "ไม่พบรายการงานนี้" }, { status: 404, headers: noStore });
    }

    const nextTitle = hasTitle ? (record.title as string).trim() : existing.title;
    const nextSubject = hasSubject ? (record.subject as string).trim() : existing.subject;
    const nextDueDate = hasDueDate ? (record.dueDate as string).trim() : existing.due_date;
    const nextDetails = hasDetails ? (record.details as string).trim() : existing.details;
    const nextSubmitted = hasSubmitted ? (record.submitted as boolean) : existing.submitted;

    if (!nextTitle || !nextSubject || !nextDueDate) {
      return Response.json(
        { error: "กรุณากรอกชื่องาน วิชา และวันที่ส่งให้ครบถ้วน" },
        { status: 400, headers: noStore },
      );
    }

    const updatedRows = await sql`
      update homework_items
      set title = ${nextTitle},
          subject = ${nextSubject},
          due_date = ${nextDueDate},
          details = ${nextDetails},
          submitted = ${nextSubmitted}
      where id = ${id}
      returning id, title, subject, due_date, details, submitted, created_at
    `;

    return Response.json(
      { item: rowToHomework((updatedRows as HomeworkRow[])[0]) },
      { headers: noStore },
    );
  } catch {
    return Response.json(
      { error: "แก้ไขรายการงานไม่สำเร็จ" },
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
    await ensureHomeworkSchema(sql);
    await sql`
      delete from homework_items
      where id = ${id}
    `;
    return Response.json({ ok: true }, { headers: noStore });
  } catch {
    return Response.json(
      { error: "ลบรายการงานไม่สำเร็จ" },
      { status: 500, headers: noStore },
    );
  }
}
