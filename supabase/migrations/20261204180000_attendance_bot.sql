-- Telegram attendance bot.
-- The bot (Edge Function `attendance-bot`) never uses the service_role key: it calls these
-- functions with the anon key plus a long secret. Each secret belongs to one user and one
-- Telegram chat, so the bot can only read and write that user's attendance.

create schema if not exists bot;
revoke all on schema bot from public, anon, authenticated;

create table if not exists bot.links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  secret_hash text not null unique,
  telegram_chat_id bigint,
  created_at timestamptz not null default now()
);

-- Changes understood from a message, waiting for the user to press confirm.
create table if not exists bot.pending (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  edits jsonb not null,
  created_at timestamptz not null default now()
);

alter table bot.links enable row level security;
alter table bot.pending enable row level security;

-- Resolve a secret to its link; raises when the secret is unknown.
create or replace function bot.link_for(p_secret text)
returns bot.links
language plpgsql
security definer
set search_path = ''
as $$
declare
  l bot.links;
begin
  select * into l from bot.links
  where secret_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex');
  if not found then
    raise exception 'unknown bot secret' using errcode = '28000';
  end if;
  return l;
end;
$$;

-- What the bot needs to understand a message: the allowed chat, the schedule settings and nearby days.
create or replace function public.bot_context(p_secret text, p_from date, p_to date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  l bot.links := bot.link_for(p_secret);
begin
  return jsonb_build_object(
    'telegram_chat_id', l.telegram_chat_id,
    'config', (select c.config from public.attendance_config c where c.user_id = l.user_id),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', d.date, 'status', d.status,
        'clock_in', to_char(d.clock_in, 'HH24:MI'), 'clock_out', to_char(d.clock_out, 'HH24:MI'),
        'break_minutes', d.break_minutes, 'note', d.note) order by d.date)
      from public.attendance_days d
      where d.user_id = l.user_id and d.date between p_from and p_to
    ), '[]'::jsonb)
  );
end;
$$;

-- Remember the chat that may talk to the bot (only while none is set yet).
create or replace function public.bot_claim_chat(p_secret text, p_chat_id bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  l bot.links := bot.link_for(p_secret);
begin
  if l.telegram_chat_id is not null then
    return l.telegram_chat_id = p_chat_id;
  end if;
  update bot.links set telegram_chat_id = p_chat_id where user_id = l.user_id;
  return true;
end;
$$;

create or replace function public.bot_stage(p_secret text, p_edits jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  l bot.links := bot.link_for(p_secret);
  new_id uuid;
begin
  if jsonb_typeof(p_edits) <> 'array' or jsonb_array_length(p_edits) = 0 or jsonb_array_length(p_edits) > 31 then
    raise exception 'edits must be a non-empty array of at most 31 days';
  end if;
  delete from bot.pending where created_at < now() - interval '2 days';
  insert into bot.pending (user_id, edits) values (l.user_id, p_edits) returning id into new_id;
  return new_id;
end;
$$;

create or replace function public.bot_cancel(p_secret text, p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  l bot.links := bot.link_for(p_secret);
begin
  delete from bot.pending where id = p_id and user_id = l.user_id;
  return found;
end;
$$;

-- Apply staged edits. Each edit: {date, action: 'set'|'clear', status?, clock_in?, clock_out?, break_minutes?, note?}.
-- 'set' changes only the fields given and keeps the rest of an existing day; 'clear' removes the
-- record so the day goes back to the normal schedule.
create or replace function public.bot_confirm(p_secret text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  l bot.links := bot.link_for(p_secret);
  p bot.pending;
  e jsonb;
  d date;
  has_break boolean;
  brk integer;
begin
  select * into p from bot.pending where id = p_id and user_id = l.user_id;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'expired');
  end if;

  for e in select * from jsonb_array_elements(p.edits) loop
    d := (e->>'date')::date;
    if coalesce(e->>'action', 'set') = 'clear' then
      delete from public.attendance_days where user_id = l.user_id and date = d;
      continue;
    end if;
    has_break := e ? 'break_minutes';
    brk := nullif(e->>'break_minutes', '')::integer;
    insert into public.attendance_days as a (user_id, date, status, clock_in, clock_out, break_minutes, note)
    values (
      l.user_id, d,
      coalesce(e->>'status', 'work'),
      nullif(e->>'clock_in', '')::time,
      nullif(e->>'clock_out', '')::time,
      brk,
      coalesce(e->>'note', '')
    )
    on conflict (user_id, date) do update set
      status = coalesce(e->>'status', a.status),
      clock_in = case when e ? 'clock_in' then nullif(e->>'clock_in', '')::time else a.clock_in end,
      clock_out = case when e ? 'clock_out' then nullif(e->>'clock_out', '')::time else a.clock_out end,
      break_minutes = case when has_break then brk else a.break_minutes end,
      note = case when e ? 'note' then coalesce(e->>'note', '') else a.note end,
      updated_at = now();
  end loop;

  delete from bot.pending where id = p.id;
  return jsonb_build_object('ok', true, 'edits', p.edits);
end;
$$;

revoke all on function bot.link_for(text) from public, anon, authenticated;
revoke all on function public.bot_context(text, date, date) from public;
revoke all on function public.bot_claim_chat(text, bigint) from public;
revoke all on function public.bot_stage(text, jsonb) from public;
revoke all on function public.bot_cancel(text, uuid) from public;
revoke all on function public.bot_confirm(text, uuid) from public;
grant execute on function public.bot_context(text, date, date) to anon;
grant execute on function public.bot_claim_chat(text, bigint) to anon;
grant execute on function public.bot_stage(text, jsonb) to anon;
grant execute on function public.bot_cancel(text, uuid) to anon;
grant execute on function public.bot_confirm(text, uuid) to anon;
