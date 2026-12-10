-- Add og:image URL column to inbox_links.
alter table inbox_links
  add column if not exists image_url text not null default '';
