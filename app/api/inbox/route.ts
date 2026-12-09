import { connection } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/config";
import { databaseUrl, sqlClient } from "@/lib/db";

const noStore = NO_STORE_HEADERS;

type InboxRow = {
  id: string;
  title: string;
  url: string;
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

export async function GET() {
  await connection();
  if (!databaseUrl()) {
    return Response.json({ mode: "sample", links: [] }, { headers: noStore });
  }

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json({ mode: "sample", links: [] }, { headers: noStore });
    }
    const rows = await sql`
      select id, title, url, created_at
      from inbox_links
      order by created_at desc
    `;
    const links = (rows as InboxRow[]).map((row) => ({
      id: row.id,
      title: row.title,
      url: row.url,
    }));
    return Response.json({ mode: "neon", links }, { headers: noStore });
  } catch {
    return Response.json(
      { error: "ยังอ่านรายการ Inbox ไม่ได้ ตรวจว่าได้รัน db/migrations/003_inbox_links.sql แล้ว" },
      { status: 500, headers: noStore },
    );
  }
}

export async function POST(request: Request) {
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

  const record = body as Record<string, unknown>;
  const title = typeof record.title === "string" ? record.title.trim() : "";
  const rawUrl = typeof record.url === "string" ? record.url : "";
  const url = normalizeUrl(rawUrl);

  if (!title || title.length > 200) {
    return Response.json({ error: "ใส่ชื่อลิงก์ก่อนกดตกลง" }, { status: 400, headers: noStore });
  }
  if (!url) {
    return Response.json({ error: "ลิงก์ไม่ถูกต้อง กรุณาวางลิงก์อีกครั้ง" }, { status: 400, headers: noStore });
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
      insert into inbox_links (title, url)
      values (${title}, ${url})
      returning id, title, url, created_at
    `;
    const row = (rows as InboxRow[])[0];
    return Response.json(
      { mode: "neon", link: { id: row.id, title: row.title, url: row.url } },
      { status: 201, headers: noStore },
    );
  } catch {
    return Response.json(
      { error: "บันทึกลิงก์ลงฐานข้อมูลไม่ได้" },
      { status: 500, headers: noStore },
    );
  }
}
