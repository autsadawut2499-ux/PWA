-- Profile single-slot assets (e.g. timetable).
create table if not exists profile_assets (
  key text primary key,
  image_data text not null,
  updated_at timestamptz not null default now()
);
