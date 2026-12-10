import type { NeonQueryFunction } from "@neondatabase/serverless";
import type { HomeworkItem } from "@/lib/homework-store";

export type HomeworkRow = {
  id: string;
  title: string;
  subject: string;
  due_date: string;
  details: string;
  submitted: boolean;
  created_at: string | Date;
};

let schemaReady = false;

export async function ensureHomeworkSchema(sql: NeonQueryFunction<false, false>) {
  if (schemaReady) return;
  await sql`
    create table if not exists homework_items (
      id text primary key,
      title text not null,
      subject text not null,
      due_date text not null,
      details text not null default '',
      submitted boolean not null default false,
      created_at timestamptz not null default now()
    )
  `;
  schemaReady = true;
}

export function rowToHomework(row: HomeworkRow): HomeworkItem {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject,
    dueDate: row.due_date,
    details: row.details ?? "",
    submitted: Boolean(row.submitted),
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}
