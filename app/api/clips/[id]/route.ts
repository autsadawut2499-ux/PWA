import { connection } from "next/server";
import { databaseUrl, sqlClient } from "@/lib/db";

const noStore = { "cache-control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
