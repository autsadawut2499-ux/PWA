import { connection } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/config";
import {
  databaseUrl,
  isYouTubeId,
  rowToClip,
  sampleCatalogClips,
  sqlClient,
  subjectIds,
  type ClipRow,
} from "@/lib/db";

const noStore = NO_STORE_HEADERS;

export async function GET(request: Request) {
  await connection();
  const subjectId = new URL(request.url).searchParams.get("subject");
  const url = databaseUrl();

  if (!url) {
    const clips = sampleCatalogClips().filter((clip) => !subjectId || clip.subjectId === subjectId);
    return Response.json({ mode: "sample", clips }, { headers: noStore });
  }

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json({ mode: "sample", clips: sampleCatalogClips() }, { headers: noStore });
    }
    const rows = subjectId
      ? await sql`
          select id, subject_id, title, description, youtube_id, sort_order, created_at
          from clips
          where subject_id = ${subjectId}
          order by sort_order, created_at
        `
      : await sql`
          select id, subject_id, title, description, youtube_id, sort_order, created_at
          from clips
          order by subject_id, sort_order, created_at
        `;
    return Response.json(
      { mode: "neon", clips: (rows as ClipRow[]).map(rowToClip) },
      { headers: noStore },
    );
  } catch {
    return Response.json(
      { error: "ยังอ่านฐานข้อมูลไม่ได้ ตรวจว่าได้รัน db/migrations/001_clips.sql แล้ว" },
      { status: 500, headers: noStore },
    );
  }
}

export async function POST(request: Request) {
  await connection();
  const url = databaseUrl();
  if (!url) {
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

  const record = body as Record<string, unknown>;
  const subjectId = typeof record.subjectId === "string" ? record.subjectId : "";
  const title = typeof record.title === "string" ? record.title.trim() : "";
  const description = typeof record.description === "string" ? record.description.trim() : "";
  const youtubeId = typeof record.youtubeId === "string" ? record.youtubeId.trim() : "";

  if (!subjectIds().has(subjectId)) {
    return Response.json({ error: "ไม่พบวิชานี้" }, { status: 400, headers: noStore });
  }
  if (!title || title.length > 200) {
    return Response.json({ error: "ใส่ชื่อคลิปก่อนฝัง" }, { status: 400, headers: noStore });
  }
  if (description.length > 500) {
    return Response.json({ error: "คำอธิบายสั้นๆ ยาวเกินไป (สูงสุด 500 ตัวอักษร)" }, { status: 400, headers: noStore });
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
      with next_order as (
        select coalesce(max(sort_order) + 1, 0) as sort_order
        from clips
        where subject_id = ${subjectId}
      )
      insert into clips (subject_id, title, description, youtube_id, sort_order)
      select ${subjectId}, ${title}, ${description}, ${youtubeId}, sort_order
      from next_order
      returning id, subject_id, title, description, youtube_id, sort_order, created_at
    `;
    const clip = rowToClip((rows as ClipRow[])[0]);
    return Response.json({ mode: "neon", clip }, { status: 201, headers: noStore });
  } catch {
    return Response.json(
      { error: "บันทึกลงฐานข้อมูลไม่ได้ ตรวจว่าได้รัน db/migrations/001_clips.sql แล้ว" },
      { status: 500, headers: noStore },
    );
  }
}
