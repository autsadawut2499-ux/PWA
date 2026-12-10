import { connection } from "next/server";
import { NO_STORE_HEADERS } from "@/lib/config";
import { databaseUrl, sqlClient } from "@/lib/db";
import {
  ensureDocumentsSchema,
  rowToFile,
  rowToFolder,
  type DocFileRow,
  type DocFolderRow,
} from "@/lib/documents-db";
import { isR2Configured } from "@/lib/r2";

const noStore = NO_STORE_HEADERS;

export async function GET() {
  await connection();
  const r2Configured = isR2Configured();

  if (!databaseUrl()) {
    return Response.json(
      { mode: "sample", r2Configured, folders: [], files: [] },
      { headers: noStore },
    );
  }

  try {
    const sql = sqlClient();
    if (!sql) {
      return Response.json(
        { mode: "sample", r2Configured, folders: [], files: [] },
        { headers: noStore },
      );
    }

    await ensureDocumentsSchema(sql);

    const [folderRows, fileRows] = await Promise.all([
      sql`
        select id, name, parent_id, created_at
        from doc_folders
        order by name asc, created_at asc
      `,
      sql`
        select id, title, subject, folder_id, file_name, mime_type, file_size, r2_key, r2_url, created_at
        from doc_files
        order by created_at desc
      `,
    ]);

    return Response.json(
      {
        mode: "neon",
        r2Configured,
        folders: (folderRows as DocFolderRow[]).map(rowToFolder),
        files: (fileRows as DocFileRow[]).map(rowToFile),
      },
      { headers: noStore },
    );
  } catch {
    return Response.json(
      { error: "ยังอ่านข้อมูลคลังเอกสารไม่ได้" },
      { status: 500, headers: noStore },
    );
  }
}
