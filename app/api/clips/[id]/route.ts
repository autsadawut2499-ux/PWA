import { connection } from "next/server";
import { NO_STORE_HEADERS, UUID_PATTERN } from "@/lib/config";
import { databaseUrl, isYouTubeId, rowToClip, sqlClient, type ClipRow } from "@/lib/db";

const noStore = NO_STORE_HEADERS;
const UUID = UUID_PATTERN;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await context.params;

  if (!databaseUrl()) {
    return Response.json(
      { mode: "sample", error: "ยังไม่ได้ตั้ง DATABASE_URL" },
      { status: 503, headers: noStore },
    );
  }
  if (!UUID.test(id)) {
    return Response.json({ error: "ไม่พบคลิป" }, { status: 400, headers: noStore });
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
  const description = typeof record.description === "string" ? record.description.trim() : "";
  const youtubeId = typeof record.youtubeId === "string" ? record.youtubeId.trim() : "";

  if (!title || title.length > 200) {
    return Response.json({ error: "ใส่ชื่อคลิปก่อนบันทึก" }, { status: 400, headers: noStore });
  }
  if (description.length > 500) {
    return Response.json(
      { error: "คำอธิบายสั้นๆ ยาวเกินไป (สูงสุด 500 ตัวอักษร)" },
      { status: 400, headers: noStore },
    );
  }
  if (!isYouTubeId(youtubeId)) {
    return Response.json({ error: "รหัสคลิปไม่ถูกต้อง" }, { status: 400, headers: noStore });
  }

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json(
        { mode: "sample", error: "ยังไม่ได้ตั้ง DATABASE_URL" },
        { status: 503, headers: noStore },
      );
    }
    const rows = await sql`
      update clips
      set title = ${title},
          description = ${description},
          youtube_id = ${youtubeId}
      where id = ${id}::uuid
      returning id, subject_id, title, description, youtube_id, sort_order, created_at
    `;
    const row = (rows as ClipRow[])[0];
    if (!row) {
      return Response.json({ error: "ไม่พบคลิป" }, { status: 404, headers: noStore });
    }
    return Response.json({ mode: "neon", clip: rowToClip(row) }, { headers: noStore });
  } catch {
    return Response.json(
      { error: "แก้ไขข้อมูลในฐานข้อมูลไม่ได้" },
      { status: 500, headers: noStore },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await context.params;

  if (!databaseUrl()) {
    return Response.json(
      { mode: "sample", error: "ยังไม่ได้ตั้ง DATABASE_URL" },
      { status: 503, headers: noStore },
    );
  }
  if (!UUID.test(id)) {
    return Response.json({ error: "ไม่พบคลิป" }, { status: 400, headers: noStore });
  }

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json(
        { mode: "sample", error: "ยังไม่ได้ตั้ง DATABASE_URL" },
        { status: 503, headers: noStore },
      );
    }
    const rows = await sql`
      delete from clips
      where id = ${id}::uuid
      returning id
    `;
    if ((rows as { id: string }[]).length === 0) {
      return Response.json({ error: "ไม่พบคลิป" }, { status: 404, headers: noStore });
    }
    return Response.json({ ok: true }, { headers: noStore });
  } catch {
    return Response.json(
      { error: "ลบจากฐานข้อมูลไม่ได้" },
      { status: 500, headers: noStore },
    );
  }
}
