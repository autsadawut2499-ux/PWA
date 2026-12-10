import { connection } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/config";
import { databaseUrl, sqlClient } from "@/lib/db";

const noStore = NO_STORE_HEADERS;
const TIMETABLE_KEY = "timetable";
const MAX_IMAGE_LENGTH = 3_000_000;

type AssetRow = {
  image_data: string;
};

function isValidImageData(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  if (raw.length === 0 || raw.length > MAX_IMAGE_LENGTH) return false;
  return /^data:image\/(png|jpe?g|webp);base64,/i.test(raw);
}

export async function GET() {
  await connection();
  if (!databaseUrl()) {
    return Response.json({ mode: "sample", imageData: null }, { headers: noStore });
  }

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json({ mode: "sample", imageData: null }, { headers: noStore });
    }
    const rows = await sql`
      select image_data
      from profile_assets
      where key = ${TIMETABLE_KEY}
      limit 1
    `;
    const row = (rows as AssetRow[])[0];
    return Response.json(
      { mode: "neon", imageData: row?.image_data ?? null },
      { headers: noStore },
    );
  } catch {
    return Response.json(
      { error: "ยังอ่านข้อมูลตารางเรียนไม่ได้" },
      { status: 500, headers: noStore },
    );
  }
}

export async function PUT(request: Request) {
  await connection();
  if (!databaseUrl()) {
    return Response.json(
      { mode: "sample", error: "ยังไม่ได้ตั้ง DATABASE_URL" },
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

  const imageData = (body as Record<string, unknown>).imageData;
  if (!isValidImageData(imageData)) {
    return Response.json(
      { error: "ไฟล์รูปภาพไม่ถูกต้องหรือมีขนาดใหญ่เกินไป" },
      { status: 400, headers: noStore },
    );
  }

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json(
        { mode: "sample", error: "ยังไม่ได้ตั้ง DATABASE_URL" },
        { status: 503, headers: noStore },
      );
    }
    await sql`
      insert into profile_assets (key, image_data, updated_at)
      values (${TIMETABLE_KEY}, ${imageData}, now())
      on conflict (key) do update
      set image_data = excluded.image_data,
          updated_at = now()
    `;
    return Response.json({ mode: "neon", imageData }, { headers: noStore });
  } catch {
    return Response.json(
      { error: "บันทึกรูปตารางเรียนไม่สำเร็จ" },
      { status: 500, headers: noStore },
    );
  }
}

export async function DELETE() {
  await connection();
  if (!databaseUrl()) {
    return Response.json(
      { mode: "sample", error: "ยังไม่ได้ตั้ง DATABASE_URL" },
      { status: 503, headers: noStore },
    );
  }

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json(
        { mode: "sample", error: "ยังไม่ได้ตั้ง DATABASE_URL" },
        { status: 503, headers: noStore },
      );
    }
    await sql`
      delete from profile_assets
      where key = ${TIMETABLE_KEY}
    `;
    return Response.json({ ok: true }, { headers: noStore });
  } catch {
    return Response.json(
      { error: "ลบรูปตารางเรียนไม่สำเร็จ" },
      { status: 500, headers: noStore },
    );
  }
}
