-- Add short description column to inbox_links.
alter table inbox_links
  add column if not exists description text not null default '';
