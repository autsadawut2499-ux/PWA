import { connection } from "next/server";
import { NO_STORE_HEADERS, UUID_PATTERN } from "@/lib/config";
import { databaseUrl, sqlClient } from "@/lib/db";

const noStore = NO_STORE_HEADERS;
const UUID = UUID_PATTERN;

type InboxRow = {
  id: string;
  title: string;
  description?: string | null;
  url: string;
  image_url?: string | null;
  created_at: string | Date;
};

function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2000) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeImageUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(trimmed) && trimmed.length <= 500_000) {
    return trimmed;
  }
  if (trimmed.length > 2000) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {}
  return null;
}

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
    return Response.json({ error: "ไม่พบลิงก์" }, { status: 400, headers: noStore });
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
  const rawUrl = typeof record.url === "string" ? record.url : "";
  const url = normalizeUrl(rawUrl);
  const hasImageField = Object.prototype.hasOwnProperty.call(record, "imageUrl");
  const nextImage = hasImageField ? normalizeImageUrl(record.imageUrl) : null;

  if (!title || title.length > 200) {
    return Response.json({ error: "ใส่ชื่อเรื่องก่อนบันทึก" }, { status: 400, headers: noStore });
  }
  if (description.length > 300) {
    return Response.json(
      { error: "คำอธิบายสั้นๆ ยาวเกินไป (สูงสุด 300 ตัวอักษร)" },
      { status: 400, headers: noStore },
    );
  }
  if (!url) {
    return Response.json({ error: "ลิงก์ไม่ถูกต้อง กรุณาวาง URL อีกครั้ง" }, { status: 400, headers: noStore });
  }
  if (hasImageField && nextImage === null) {
    return Response.json(
      { error: "รูปภาพไม่ถูกต้องหรือมีขนาดใหญ่เกินไป" },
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
    const rows = hasImageField
      ? await sql`
          update inbox_links
          set title = ${title},
              description = ${description},
              url = ${url},
              image_url = ${nextImage ?? ""}
          where id = ${id}::uuid
          returning id, title, description, url, image_url, created_at
        `
      : await sql`
          update inbox_links
          set title = ${title},
              description = ${description},
              url = ${url}
          where id = ${id}::uuid
          returning id, title, description, url, image_url, created_at
        `;
    const row = (rows as InboxRow[])[0];
    if (!row) {
      return Response.json({ error: "ไม่พบลิงก์" }, { status: 404, headers: noStore });
    }
    return Response.json(
      {
        mode: "neon",
        link: {
          id: row.id,
          title: row.title,
          description: row.description ?? "",
          url: row.url,
          imageUrl: row.image_url ?? "",
        },
      },
      { headers: noStore },
    );
  } catch {
    return Response.json(
      { error: "แก้ไขลิงก์ในฐานข้อมูลไม่ได้" },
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
    return Response.json({ error: "ไม่พบลิงก์" }, { status: 400, headers: noStore });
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
      delete from inbox_links
      where id = ${id}::uuid
      returning id
    `;
    if ((rows as { id: string }[]).length === 0) {
      return Response.json({ error: "ไม่พบลิงก์" }, { status: 404, headers: noStore });
    }
    return Response.json({ ok: true }, { headers: noStore });
  } catch {
    return Response.json(
      { error: "ลบลิงก์จากฐานข้อมูลไม่ได้" },
      { status: 500, headers: noStore },
    );
  }
}
