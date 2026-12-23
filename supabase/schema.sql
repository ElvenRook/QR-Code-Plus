-- ============================================================================
-- QR Studio Plus — database schema
--
-- Paste this whole file into the Supabase SQL Editor and run it, or run
-- `supabase db reset` locally. It is idempotent: running it again upgrades an
-- existing installation without deleting any QR codes or scans.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Tables
-- ----------------------------------------------------------------------------
create table if not exists public.qr_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique,
  name text not null,
  destination_url text not null,
  fg_color text not null default '#000000',
  bg_color text not null default '#ffffff',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.scans (
  id uuid primary key default gen_random_uuid(),
  qr_code_id uuid not null references public.qr_codes(id) on delete cascade,
  scanned_at timestamptz not null default now(),
  device_type text not null default 'Unknown',
  country text not null default 'Unknown',
  referrer text
);

-- Repair any legacy rows before adding stricter constraints.
update public.qr_codes set fg_color = '#000000' where fg_color !~ '^#[0-9a-f]{6}$';
update public.qr_codes set bg_color = '#ffffff' where bg_color !~ '^#[0-9a-f]{6}$';
update public.qr_codes set fg_color = lower(fg_color), bg_color = lower(bg_color)
  where fg_color <> lower(fg_color) or bg_color <> lower(bg_color);
update public.scans set country = 'Unknown' where country is null or char_length(country) = 0 or char_length(country) > 56;
update public.scans set referrer = left(referrer, 500) where char_length(referrer) > 500;
update public.scans set device_type = 'Unknown' where device_type not in ('Mobile', 'Tablet', 'Desktop', 'Unknown');

-- ----------------------------------------------------------------------------
-- 2. Constraints (defence in depth — the app validates everything as well)
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.qr_codes'::regclass and conname = 'qr_codes_slug_format') then
    alter table public.qr_codes add constraint qr_codes_slug_format check (slug ~ '^[A-Za-z0-9_-]{6}$');
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.qr_codes'::regclass and conname = 'qr_codes_name_length') then
    alter table public.qr_codes add constraint qr_codes_name_length check (char_length(name) between 1 and 100);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.qr_codes'::regclass and conname = 'qr_codes_destination_length') then
    alter table public.qr_codes add constraint qr_codes_destination_length check (char_length(destination_url) between 1 and 2048);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.qr_codes'::regclass and conname = 'qr_codes_destination_scheme') then
    alter table public.qr_codes add constraint qr_codes_destination_scheme check (destination_url ~* '^https?://');
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.qr_codes'::regclass and conname = 'qr_codes_fg_color_format') then
    alter table public.qr_codes add constraint qr_codes_fg_color_format check (fg_color ~ '^#[0-9a-f]{6}$');
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.qr_codes'::regclass and conname = 'qr_codes_bg_color_format') then
    alter table public.qr_codes add constraint qr_codes_bg_color_format check (bg_color ~ '^#[0-9a-f]{6}$');
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.scans'::regclass and conname = 'scans_device_type_valid') then
    alter table public.scans add constraint scans_device_type_valid check (device_type in ('Mobile', 'Tablet', 'Desktop', 'Unknown'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.scans'::regclass and conname = 'scans_country_length') then
    alter table public.scans add constraint scans_country_length check (char_length(country) between 1 and 56);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.scans'::regclass and conname = 'scans_referrer_length') then
    alter table public.scans add constraint scans_referrer_length check (referrer is null or char_length(referrer) <= 500);
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 3. Indexes
--    The unique constraint on slug already provides a slug index.
-- ----------------------------------------------------------------------------
drop index if exists public.qr_codes_slug_idx;
drop index if exists public.scans_qr_code_id_idx;
drop index if exists public.scans_scanned_at_idx;

create index if not exists qr_codes_user_created_idx on public.qr_codes (user_id, created_at desc);
create index if not exists scans_qr_scanned_idx on public.scans (qr_code_id, scanned_at desc);

-- ----------------------------------------------------------------------------
-- 4. Triggers
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- A printed QR code points at /r/<slug>. The slug, owner and creation time must
-- never change, even through a direct API call.
create or replace function public.protect_qr_identity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.slug is distinct from old.slug
     or new.created_at is distinct from old.created_at then
    raise exception 'QR identity columns cannot be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists qr_codes_protect_identity on public.qr_codes;
create trigger qr_codes_protect_identity
  before update on public.qr_codes
  for each row execute function public.protect_qr_identity();

drop trigger if exists qr_codes_updated_at on public.qr_codes;
create trigger qr_codes_updated_at
  before update on public.qr_codes
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Row Level Security & grants
--    - Owners can read and manage only their own QR codes.
--    - Owners can read scans for their own QR codes, but cannot insert,
--      update or delete scans. Only the server (service role) records scans.
-- ----------------------------------------------------------------------------
alter table public.qr_codes enable row level security;
alter table public.scans enable row level security;

revoke all on table public.qr_codes from anon;
revoke all on table public.scans from anon, authenticated;
grant select, insert, update, delete on table public.qr_codes to authenticated;
grant select on table public.scans to authenticated;
grant all on table public.qr_codes, public.scans to service_role;

drop policy if exists "qr owner select" on public.qr_codes;
drop policy if exists "qr owner insert" on public.qr_codes;
drop policy if exists "qr owner update" on public.qr_codes;
drop policy if exists "qr owner delete" on public.qr_codes;
drop policy if exists "scan owner select" on public.scans;

create policy "qr owner select" on public.qr_codes
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "qr owner insert" on public.qr_codes
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "qr owner update" on public.qr_codes
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "qr owner delete" on public.qr_codes
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "scan owner select" on public.scans
  for select to authenticated
  using (
    exists (
      select 1 from public.qr_codes q
      where q.id = scans.qr_code_id and q.user_id = (select auth.uid())
    )
  );

-- ----------------------------------------------------------------------------
-- 6. Dashboard aggregate: QR codes with scan count and last scan
--    One round trip instead of downloading every scan row to the browser.
-- ----------------------------------------------------------------------------
drop function if exists public.get_qr_codes_with_stats();

create function public.get_qr_codes_with_stats()
returns table (
  id uuid,
  name text,
  slug text,
  destination_url text,
  fg_color text,
  bg_color text,
  is_active boolean,
  created_at timestamptz,
  updated_at timestamptz,
  scan_count bigint,
  last_scan_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    q.id,
    q.name,
    q.slug,
    q.destination_url,
    q.fg_color,
    q.bg_color,
    q.is_active,
    q.created_at,
    q.updated_at,
    coalesce(s.scan_count, 0)::bigint as scan_count,
    s.last_scan_at
  from public.qr_codes q
  left join lateral (
    select count(*)::bigint as scan_count, max(sc.scanned_at) as last_scan_at
    from public.scans sc
    where sc.qr_code_id = q.id
  ) s on true
  where q.user_id = (select auth.uid())
  order by q.created_at desc;
$$;

-- ----------------------------------------------------------------------------
-- 7. Analytics aggregate for one QR code, bucketed in the viewer's timezone
--    Returns NULL when the QR code does not exist or belongs to another user.
-- ----------------------------------------------------------------------------
drop function if exists public.get_qr_analytics(uuid, text);

create function public.get_qr_analytics(p_qr_code_id uuid, p_tz text default 'UTC')
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_tz text := coalesce(nullif(trim(p_tz), ''), 'UTC');
  v_now timestamp;
  v_today date;
  v_week_start date;
  v_total bigint;
  v_today_count bigint;
  v_week_count bigint;
  v_last timestamptz;
  v_devices jsonb;
  v_countries jsonb;
  v_daily jsonb;
begin
  -- Ownership check first: never reveal whether someone else's QR exists.
  if not exists (
    select 1 from public.qr_codes q
    where q.id = p_qr_code_id and q.user_id = (select auth.uid())
  ) then
    return null;
  end if;

  if not exists (select 1 from pg_catalog.pg_timezone_names tz where tz.name = v_tz) then
    v_tz := 'UTC';
  end if;

  v_now := now() at time zone v_tz;
  v_today := v_now::date;
  v_week_start := date_trunc('week', v_now)::date; -- Monday

  select
    count(*),
    count(*) filter (where (s.scanned_at at time zone v_tz)::date = v_today),
    count(*) filter (
      where (s.scanned_at at time zone v_tz)::date >= v_week_start
        and (s.scanned_at at time zone v_tz)::date <= v_today
    ),
    max(s.scanned_at)
  into v_total, v_today_count, v_week_count, v_last
  from public.scans s
  where s.qr_code_id = p_qr_code_id;

  select coalesce(
    jsonb_agg(jsonb_build_object('device', d.device_type, 'count', d.cnt) order by d.cnt desc, d.device_type),
    '[]'::jsonb
  )
  into v_devices
  from (
    select s.device_type, count(*)::bigint as cnt
    from public.scans s
    where s.qr_code_id = p_qr_code_id
    group by s.device_type
  ) d;

  select coalesce(
    jsonb_agg(jsonb_build_object('country', c.country, 'count', c.cnt) order by c.cnt desc, c.country),
    '[]'::jsonb
  )
  into v_countries
  from (
    select coalesce(nullif(s.country, ''), 'Unknown') as country, count(*)::bigint as cnt
    from public.scans s
    where s.qr_code_id = p_qr_code_id
    group by 1
  ) c;

  select coalesce(
    jsonb_agg(
      jsonb_build_object('date', to_char(days.day, 'YYYY-MM-DD'), 'count', coalesce(sc.cnt, 0))
      order by days.day
    ),
    '[]'::jsonb
  )
  into v_daily
  from generate_series(v_today - 6, v_today, interval '1 day') as days(day)
  left join (
    select (s.scanned_at at time zone v_tz)::date as day, count(*)::bigint as cnt
    from public.scans s
    where s.qr_code_id = p_qr_code_id
      and (s.scanned_at at time zone v_tz)::date between v_today - 6 and v_today
    group by 1
  ) sc on sc.day = days.day::date;

  return jsonb_build_object(
    'totalScans', v_total,
    'scansToday', v_today_count,
    'scansThisWeek', v_week_count,
    'lastScanAt', v_last,
    'devices', v_devices,
    'countries', v_countries,
    'daily', v_daily,
    'timezone', v_tz,
    'today', to_char(v_today, 'YYYY-MM-DD')
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 8. Function permissions
-- ----------------------------------------------------------------------------
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.protect_qr_identity() from public, anon, authenticated;

revoke all on function public.get_qr_codes_with_stats() from public, anon;
grant execute on function public.get_qr_codes_with_stats() to authenticated, service_role;

revoke all on function public.get_qr_analytics(uuid, text) from public, anon;
grant execute on function public.get_qr_analytics(uuid, text) to authenticated, service_role;

-- Ask PostgREST (Supabase's API layer) to pick up new functions immediately.
notify pgrst, 'reload schema';
