import { connection } from "next/server";
import { NO_STORE_HEADERS, UUID_PATTERN } from "@/lib/config";
import { databaseUrl, sqlClient } from "@/lib/db";

const noStore = NO_STORE_HEADERS;
const UUID = UUID_PATTERN;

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
