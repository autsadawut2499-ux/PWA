-- Add short description to clips.
alter table clips
  add column if not exists description text not null default '';
