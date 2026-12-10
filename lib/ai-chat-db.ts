import type { NeonQueryFunction } from "@neondatabase/serverless";

export type AiChatLinkItem = {
  title: string;
  folderPath: string;
  pageLabel: string;
  r2Key?: string;
  viewUrl: string;
  downloadUrl?: string;
};

export type AiChatMessageRecord = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: string[];
  links?: AiChatLinkItem[];
  createdAt: string;
};

export type AiChatMessageRow = {
  id: string;
  role: string;
  content: string;
  sources: unknown;
  links: unknown;
  created_at: string | Date;
};

let schemaReady = false;

export async function ensureAiChatSchema(sql: NeonQueryFunction<false, false>) {
  if (schemaReady) return;
  await sql`
    create table if not exists ai_chat_messages (
      id text primary key,
      role text not null,
      content text not null,
      sources jsonb not null default '[]'::jsonb,
      links jsonb not null default '[]'::jsonb,
      created_at timestamptz not null default now()
    )
  `;
  schemaReady = true;
}

export async function pruneOldAiChatMessages(sql: NeonQueryFunction<false, false>) {
  await sql`
    delete from ai_chat_messages
    where created_at < now() - interval '30 days'
  `;
}

export function rowToAiChatMessage(row: AiChatMessageRow): AiChatMessageRecord {
  const sources = Array.isArray(row.sources)
    ? row.sources.filter((item): item is string => typeof item === "string")
    : [];
  const links = Array.isArray(row.links) ? (row.links as AiChatLinkItem[]) : [];

  return {
    id: row.id,
    role: row.role === "user" ? "user" : "assistant",
    content: row.content,
    sources: sources.length > 0 ? sources : undefined,
    links: links.length > 0 ? links : undefined,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}
