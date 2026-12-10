import type { NeonQueryFunction } from "@neondatabase/serverless";
import type { PersonalNote } from "@/lib/personal-notes-store";

export type PersonalNoteRow = {
  id: string;
  title: string;
  content: string;
  created_at: string | Date;
  updated_at: string | Date | null;
};

let schemaReady = false;

export async function ensurePersonalNotesSchema(sql: NeonQueryFunction<false, false>) {
  if (schemaReady) return;
  await sql`
    create table if not exists personal_notes (
      id text primary key,
      title text not null,
      content text not null,
      created_at timestamptz not null default now(),
      updated_at timestamptz
    )
  `;
  schemaReady = true;
}

export function rowToPersonalNote(row: PersonalNoteRow): PersonalNote {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    updatedAt: row.updated_at
      ? row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at)
      : undefined,
  };
}
