-- Daily attendance (clock in/out) replacing the old deviation-based exceptions from the start month on.
-- Owner-only access, same pattern as the other salary tables.

-- One row per worked/absent day. Days without a row are treated as a normal scheduled day.
create table if not exists public.attendance_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  status text not null default 'work' check (status in ('work', 'absent', 'leave', 'sick')),
  clock_in time,
  clock_out time,
  break_minutes integer check (break_minutes is null or (break_minutes >= 0 and break_minutes <= 600)),
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_days_user_date_key unique (user_id, date)
);

-- Weekly template, start date, Sunday rule and evening meal deduction, kept as one JSON document per user.
create table if not exists public.attendance_config (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.attendance_days enable row level security;
alter table public.attendance_config enable row level security;

drop policy if exists "Owners manage their attendance days" on public.attendance_days;
create policy "Owners manage their attendance days" on public.attendance_days
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Owners manage their attendance config" on public.attendance_config;
create policy "Owners manage their attendance config" on public.attendance_config
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.attendance_days, public.attendance_config from anon;
grant select, insert, update, delete on public.attendance_days, public.attendance_config to authenticated;
