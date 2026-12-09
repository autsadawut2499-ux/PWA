-- Achirawarit9 Inbox links.
create extension if not exists pgcrypto;

create table if not exists inbox_links (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null,
  created_at timestamptz not null default now()
);

create index if not exists inbox_links_created_idx
  on inbox_links (created_at desc);
