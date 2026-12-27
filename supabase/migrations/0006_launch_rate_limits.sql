-- Atelier Launch Readiness: Atomic Serverless Rate Limiting
-- Local migration file — apply manually to production Supabase when ready.
-- Safe additive migration: does not alter existing tables or migrations 0001-0005.

create table if not exists public.api_rate_limits (
  key text primary key check (char_length(key) between 1 and 256),
  count integer not null default 0 check (count >= 0),
  window_started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_api_rate_limits_expires_at
  on public.api_rate_limits (expires_at);

-- Strict RLS: service-role only (no anon/authenticated policies, explicit REVOKE).
alter table public.api_rate_limits enable row level security;

revoke all on table public.api_rate_limits from public, anon, authenticated;
grant all on table public.api_rate_limits to service_role;

-- Atomic fixed-window rate-limit counter using INSERT ... ON CONFLICT DO UPDATE.
-- Resets the window in-place once expires_at <= now() and caps count to avoid int4 overflow.
create or replace function public.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (
  allowed boolean,
  current_count integer,
  remaining integer,
  retry_after_seconds integer,
  reset_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_window interval;
  v_count integer;
  v_expires_at timestamptz;
  v_retry integer;
begin
  if p_key is null or char_length(trim(p_key)) = 0 or char_length(p_key) > 256 then
    raise exception 'Invalid rate limit key' using errcode = '22023';
  end if;

  if p_limit is null or p_limit < 1 then
    raise exception 'p_limit must be >= 1' using errcode = '22023';
  end if;

  if p_window_seconds is null or p_window_seconds < 1 then
    raise exception 'p_window_seconds must be >= 1' using errcode = '22023';
  end if;

  v_window := make_interval(secs => p_window_seconds);

  insert into public.api_rate_limits as rl (
    key,
    count,
    window_started_at,
    expires_at,
    updated_at
  )
  values (
    p_key,
    1,
    v_now,
    v_now + v_window,
    v_now
  )
  on conflict (key) do update
  set
    count = case
      when rl.expires_at <= v_now then 1
      else least(rl.count + 1, 2147483647)
    end,
    window_started_at = case
      when rl.expires_at <= v_now then v_now
      else rl.window_started_at
    end,
    expires_at = case
      when rl.expires_at <= v_now then v_now + v_window
      else rl.expires_at
    end,
    updated_at = v_now
  returning rl.count, rl.expires_at
  into v_count, v_expires_at;

  if v_count <= p_limit then
    allowed := true;
    current_count := v_count;
    remaining := greatest(0, p_limit - v_count);
    retry_after_seconds := 0;
    reset_at := v_expires_at;
  else
    v_retry := greatest(1, ceil(extract(epoch from (v_expires_at - v_now)))::integer);
    allowed := false;
    current_count := v_count;
    remaining := 0;
    retry_after_seconds := v_retry;
    reset_at := v_expires_at;
  end if;

  return next;
end;
$$;

-- Restrict RPC execution strictly to server-side service_role callers.
revoke all on function public.consume_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer)
  to service_role;

-- Optional maintenance helper to purge expired rate-limit buckets (service_role only).
create or replace function public.purge_expired_rate_limits()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer;
begin
  delete from public.api_rate_limits
  where expires_at < now() - interval '1 hour';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.purge_expired_rate_limits()
  from public, anon, authenticated;
grant execute on function public.purge_expired_rate_limits()
  to service_role;

-- Defense-in-depth hardening: pin search_path on existing security-definer helper public.is_admin()
-- (matching 0003_protect_profile_role.sql convention; no-op if 0002_rls_policies.sql is not yet applied).
do $$
begin
  if to_regprocedure('public.is_admin()') is not null then
    execute 'alter function public.is_admin() set search_path = public';
  end if;
end;
$$;
