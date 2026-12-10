import type { NeonQueryFunction } from "@neondatabase/serverless";

export type DocFolderRow = {
  id: string;
  name: string;
  parent_id: string | null;
  created_at: string | Date;
};

export type DocFileRow = {
  id: string;
  title: string;
  subject: string;
  folder_id: string | null;
  file_name: string;
  mime_type: string;
  file_size: number;
  r2_key: string;
  r2_url: string;
  created_at: string | Date;
};

let schemaReady = false;

export async function ensureDocumentsSchema(sql: NeonQueryFunction<false, false>) {
  if (schemaReady) return;
  await sql`
    create table if not exists doc_folders (
      id text primary key,
      name text not null,
      parent_id text references doc_folders(id) on delete cascade,
      created_at timestamptz not null default now()
    )
  `;
  await sql`
    create table if not exists doc_files (
      id text primary key,
      title text not null,
      subject text not null default '',
      folder_id text references doc_folders(id) on delete cascade,
      file_name text not null,
      mime_type text not null,
      file_size integer not null default 0,
      r2_key text not null,
      r2_url text not null default '',
      created_at timestamptz not null default now()
    )
  `;
  schemaReady = true;
}

export function rowToFolder(row: DocFolderRow) {
  return {
    id: row.id,
    name: row.name,
    parentId: row.parent_id,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

export function rowToFile(row: DocFileRow) {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject,
    folderId: row.folder_id,
    fileName: row.file_name,
    mimeType: row.mime_type,
    fileSize: Number(row.file_size) || 0,
    r2Key: row.r2_key,
    r2Url: row.r2_url,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}
