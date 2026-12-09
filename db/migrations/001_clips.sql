-- Achirawarit clip library.
-- Run this once in the Neon SQL editor, or:
--   psql "$DATABASE_URL" -f db/migrations/001_clips.sql
-- Do not put the connection string in this file.

create extension if not exists pgcrypto;

create table if not exists clips (
  id uuid primary key default gen_random_uuid(),
  subject_id text not null,
  title text not null,
  youtube_id text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists clips_subject_sort_idx
  on clips (subject_id, sort_order, created_at);
