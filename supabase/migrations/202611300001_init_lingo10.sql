-- Lingo10 initial schema, RLS policies, and atomic quota/session RPC functions
-- Run this migration in Supabase SQL Editor or via Supabase CLI (`supabase db push`).

create extension if not exists pgcrypto;

-- 1. Practice Sessions: max 1 AI session per user per WIB quota_date
create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scenario_id text not null,
  quota_date date not null,
  status text not null default 'in_progress'
    check (status in ('in_progress', 'completed')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint practice_sessions_user_quota_date_key unique (user_id, quota_date)
);

create index if not exists idx_practice_sessions_user_started
  on public.practice_sessions (user_id, started_at desc)
  where deleted_at is null;

-- 2. Practice Attempts: max N attempts per session, unique (session_id, attempt_no)
create table if not exists public.practice_attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.practice_sessions(id) on delete cascade,
  attempt_no integer not null check (attempt_no >= 1),
  input_mode text not null default 'voice'
    check (input_mode in ('voice', 'text')),
  transcript_text text,
  confirmed_text text,
  feedback jsonb,
  is_mock boolean not null default false,
  processing_status text not null default 'draft'
    check (processing_status in ('draft', 'transcribing', 'transcribed', 'evaluating', 'completed', 'failed')),
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint practice_attempts_session_attempt_no_key unique (session_id, attempt_no)
);

create index if not exists idx_practice_attempts_session
  on public.practice_attempts (session_id, attempt_no asc);

-- 3. AI Usage: server/RPC-only global metering, idempotency, and cost accounting
-- Audio files are NEVER stored here or anywhere in the database.
-- attempt_id and session_id use ON DELETE SET NULL so deleting user history
-- permanently erases transcripts/feedback while keeping billing & global quota accurate.
create table if not exists public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid references public.practice_attempts(id) on delete set null,
  session_id uuid references public.practice_sessions(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  quota_date date not null,
  call_type text not null check (call_type in ('transcribe', 'feedback')),
  idempotency_key text not null unique,
  provider text not null,
  model text,
  status text not null check (status in ('pending', 'succeeded', 'failed', 'timeout')),
  audio_seconds integer,
  audio_bytes integer,
  input_tokens integer,
  output_tokens integer,
  error_code text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_ai_usage_quota_date_status
  on public.ai_usage (quota_date, status);

create index if not exists idx_ai_usage_session
  on public.ai_usage (session_id);

-- Row Level Security
alter table public.practice_sessions enable row level security;
alter table public.practice_attempts enable row level security;
alter table public.ai_usage enable row level security;

-- Users can only read their own non-deleted sessions.
-- All writes go through server endpoints -> validated SECURITY DEFINER RPCs.
drop policy if exists "Users can view own sessions" on public.practice_sessions;
create policy "Users can view own sessions"
  on public.practice_sessions
  for select
  to authenticated
  using (auth.uid() = user_id and deleted_at is null);

-- Users can only read attempts belonging to their own non-deleted sessions.
drop policy if exists "Users can view own attempts" on public.practice_attempts;
create policy "Users can view own attempts"
  on public.practice_attempts
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.practice_sessions s
      where s.id = practice_attempts.session_id
        and s.user_id = auth.uid()
        and s.deleted_at is null
    )
  );

-- Intentionally NO policies on public.ai_usage for anon or authenticated.
-- Global usage data is strictly accessed via server endpoints / SECURITY DEFINER RPCs.

-- RPC 1: Global AI daily capacity check (exposes aggregate counts only, zero PII)
create or replace function public.get_global_ai_capacity(
  p_quota_date date,
  p_global_limit integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used integer;
  v_limit integer;
begin
  v_limit := greatest(coalesce(p_global_limit, 0), 0);

  select count(*)::integer
    into v_used
  from public.ai_usage
  where quota_date = p_quota_date
    and status in ('pending', 'succeeded', 'failed', 'timeout');

  return jsonb_build_object(
    'quotaDate', p_quota_date::text,
    'used', v_used,
    'limit', v_limit,
    'remaining', greatest(v_limit - v_used, 0),
    'available', (v_used < v_limit)
  );
end;
$$;

-- RPC 2: Atomically get or create today's daily session (unique per user_id + quota_date)
create or replace function public.get_or_create_daily_session(
  p_scenario_id text,
  p_quota_date date
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_inserted_id uuid;
  v_session public.practice_sessions%rowtype;
  v_attempts jsonb;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED' using errcode = '28000';
  end if;

  insert into public.practice_sessions (user_id, scenario_id, quota_date, status)
  values (v_user_id, p_scenario_id, p_quota_date, 'in_progress')
  on conflict (user_id, quota_date) do nothing
  returning id into v_inserted_id;

  select *
    into v_session
  from public.practice_sessions
  where user_id = v_user_id
    and quota_date = p_quota_date;

  if v_session.deleted_at is not null then
    return jsonb_build_object(
      'outcome', 'deleted_today',
      'scenarioMismatch', false,
      'session', null,
      'attempts', '[]'::jsonb
    );
  end if;

  select coalesce(
    jsonb_agg(to_jsonb(a) order by a.attempt_no asc),
    '[]'::jsonb
  )
    into v_attempts
  from public.practice_attempts a
  where a.session_id = v_session.id;

  return jsonb_build_object(
    'outcome', case when v_inserted_id is not null then 'created' else 'existing' end,
    'scenarioMismatch', (v_session.scenario_id <> p_scenario_id),
    'session', to_jsonb(v_session),
    'attempts', v_attempts
  );
end;
$$;

-- RPC 3: Atomically reserve global AI quota with idempotency & ownership checks
create or replace function public.reserve_ai_call(
  p_session_id uuid,
  p_attempt_no integer,
  p_call_type text,
  p_idempotency_key text,
  p_quota_date date,
  p_global_limit integer,
  p_max_attempts integer,
  p_provider text,
  p_model text default null,
  p_input_mode text default 'voice',
  p_audio_seconds integer default null,
  p_audio_bytes integer default null,
  p_confirmed_text text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.practice_sessions%rowtype;
  v_attempt public.practice_attempts%rowtype;
  v_usage public.ai_usage%rowtype;
  v_used integer;
  v_limit integer := greatest(coalesce(p_global_limit, 0), 0);
  v_usage_id uuid;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED' using errcode = '28000';
  end if;

  if p_call_type not in ('transcribe', 'feedback') then
    return jsonb_build_object('outcome', 'invalid_call_type');
  end if;

  -- Lock and verify session ownership
  select *
    into v_session
  from public.practice_sessions
  where id = p_session_id
    and user_id = v_user_id
    and deleted_at is null
  for update;

  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  if v_session.status = 'completed' then
    return jsonb_build_object('outcome', 'session_completed');
  end if;

  if v_session.quota_date <> p_quota_date then
    return jsonb_build_object('outcome', 'session_expired');
  end if;

  if p_attempt_no < 1 or p_attempt_no > greatest(coalesce(p_max_attempts, 1), 1) then
    return jsonb_build_object('outcome', 'attempt_limit_exceeded');
  end if;

  -- Ensure attempt row exists
  insert into public.practice_attempts (session_id, attempt_no, input_mode)
  values (
    p_session_id,
    p_attempt_no,
    case when p_input_mode in ('voice', 'text') then p_input_mode else 'voice' end
  )
  on conflict (session_id, attempt_no) do nothing;

  select *
    into v_attempt
  from public.practice_attempts
  where session_id = p_session_id
    and attempt_no = p_attempt_no
  for update;

  -- Check idempotency FIRST so retries never duplicate provider calls
  select *
    into v_usage
  from public.ai_usage
  where idempotency_key = p_idempotency_key
  for update;

  if found then
    if v_usage.user_id <> v_user_id or v_usage.session_id <> p_session_id then
      return jsonb_build_object('outcome', 'not_found');
    end if;

    if v_usage.status = 'succeeded' then
      return jsonb_build_object(
        'outcome', 'replay_succeeded',
        'usageId', v_usage.id,
        'attempt', to_jsonb(v_attempt)
      );
    end if;

    if v_usage.status = 'pending' then
      -- If a prior request hung for >90s without finalizing, mark it timeout
      -- instead of auto-sending a duplicate billable call.
      if v_usage.created_at < now() - interval '90 seconds' then
        update public.ai_usage
           set status = 'timeout',
               error_code = coalesce(error_code, 'STALE_PENDING_TIMEOUT'),
               completed_at = coalesce(completed_at, now())
         where id = v_usage.id;

        update public.practice_attempts
           set processing_status = 'failed',
               error_message = 'Permintaan sebelumnya kehabisan waktu. Kamu dapat melanjutkan dengan mengetik jawaban.',
               updated_at = now()
         where id = v_attempt.id
        returning * into v_attempt;

        return jsonb_build_object(
          'outcome', 'previous_timeout',
          'usageId', v_usage.id,
          'attempt', to_jsonb(v_attempt)
        );
      end if;

      return jsonb_build_object(
        'outcome', 'in_progress',
        'usageId', v_usage.id,
        'attempt', to_jsonb(v_attempt)
      );
    end if;

    if v_usage.status = 'timeout' then
      return jsonb_build_object(
        'outcome', 'previous_timeout',
        'usageId', v_usage.id,
        'attempt', to_jsonb(v_attempt)
      );
    end if;

    return jsonb_build_object(
      'outcome', 'previous_failed',
      'usageId', v_usage.id,
      'attempt', to_jsonb(v_attempt)
    );
  end if;

  -- Serialize global daily capacity check across all concurrent users
  perform pg_advisory_xact_lock(hashtext('lingo10_ai_quota_' || p_quota_date::text));

  select count(*)::integer
    into v_used
  from public.ai_usage
  where quota_date = p_quota_date
    and status in ('pending', 'succeeded', 'failed', 'timeout');

  if v_used >= v_limit then
    return jsonb_build_object(
      'outcome', 'quota_exceeded',
      'used', v_used,
      'limit', v_limit
    );
  end if;

  insert into public.ai_usage (
    attempt_id,
    session_id,
    user_id,
    quota_date,
    call_type,
    idempotency_key,
    provider,
    model,
    status,
    audio_seconds,
    audio_bytes
  )
  values (
    v_attempt.id,
    p_session_id,
    v_user_id,
    p_quota_date,
    p_call_type,
    p_idempotency_key,
    p_provider,
    p_model,
    'pending',
    p_audio_seconds,
    p_audio_bytes
  )
  returning id into v_usage_id;

  if p_call_type = 'transcribe' then
    update public.practice_attempts
       set input_mode = 'voice',
           processing_status = 'transcribing',
           error_message = null,
           updated_at = now()
     where id = v_attempt.id
    returning * into v_attempt;
  else
    update public.practice_attempts
       set input_mode = case when p_input_mode in ('voice', 'text') then p_input_mode else input_mode end,
           confirmed_text = coalesce(p_confirmed_text, confirmed_text),
           processing_status = 'evaluating',
           error_message = null,
           updated_at = now()
     where id = v_attempt.id
    returning * into v_attempt;
  end if;

  return jsonb_build_object(
    'outcome', 'reserved',
    'usageId', v_usage_id,
    'attemptId', v_attempt.id,
    'attempt', to_jsonb(v_attempt),
    'remainingAfterReserve', greatest(v_limit - (v_used + 1), 0)
  );
end;
$$;

-- RPC 4: Finalize reserved AI call and persist attempt transcript or feedback
create or replace function public.finalize_ai_call(
  p_usage_id uuid,
  p_status text,
  p_transcript_text text default null,
  p_confirmed_text text default null,
  p_feedback jsonb default null,
  p_is_mock boolean default false,
  p_attempt_status text default null,
  p_error_code text default null,
  p_error_message text default null,
  p_audio_seconds integer default null,
  p_input_tokens integer default null,
  p_output_tokens integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_usage public.ai_usage%rowtype;
  v_attempt public.practice_attempts%rowtype;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED' using errcode = '28000';
  end if;

  if p_status not in ('succeeded', 'failed', 'timeout') then
    raise exception 'INVALID_STATUS';
  end if;

  select *
    into v_usage
  from public.ai_usage
  where id = p_usage_id
    and user_id = v_user_id
  for update;

  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  update public.ai_usage
     set status = p_status,
         audio_seconds = coalesce(p_audio_seconds, audio_seconds),
         input_tokens = coalesce(p_input_tokens, input_tokens),
         output_tokens = coalesce(p_output_tokens, output_tokens),
         error_code = p_error_code,
         completed_at = now()
   where id = v_usage.id;

  if v_usage.attempt_id is not null then
    update public.practice_attempts
       set transcript_text = coalesce(p_transcript_text, transcript_text),
           confirmed_text = coalesce(p_confirmed_text, confirmed_text),
           feedback = coalesce(p_feedback, feedback),
           is_mock = (is_mock or coalesce(p_is_mock, false)),
           processing_status = coalesce(p_attempt_status, processing_status),
           error_message = p_error_message,
           updated_at = now()
     where id = v_usage.attempt_id
    returning * into v_attempt;
  end if;

  return jsonb_build_object(
    'outcome', 'finalized',
    'attempt', case when v_attempt.id is not null then to_jsonb(v_attempt) else null end
  );
end;
$$;

-- RPC 5: Idempotently complete a session without consuming quota or calling AI
create or replace function public.complete_practice_session(
  p_session_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.practice_sessions%rowtype;
  v_attempts jsonb;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED' using errcode = '28000';
  end if;

  update public.practice_sessions
     set status = 'completed',
         completed_at = coalesce(completed_at, now()),
         updated_at = now()
   where id = p_session_id
     and user_id = v_user_id
     and deleted_at is null
  returning * into v_session;

  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  select coalesce(
    jsonb_agg(to_jsonb(a) order by a.attempt_no asc),
    '[]'::jsonb
  )
    into v_attempts
  from public.practice_attempts a
  where a.session_id = v_session.id;

  return jsonb_build_object(
    'outcome', 'completed',
    'session', to_jsonb(v_session),
    'attempts', v_attempts
  );
end;
$$;

-- RPC 6: Delete a session from user history (purges transcripts & feedback, preserves quota & billing)
create or replace function public.delete_practice_session(
  p_session_id uuid,
  p_today_quota_date date
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.practice_sessions%rowtype;
  v_has_usage boolean;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED' using errcode = '28000';
  end if;

  select *
    into v_session
  from public.practice_sessions
  where id = p_session_id
    and user_id = v_user_id
    and deleted_at is null
  for update;

  if not found then
    return jsonb_build_object('outcome', 'not_found');
  end if;

  -- Permanently remove all transcripts and feedback for this session
  delete from public.practice_attempts
   where session_id = p_session_id;

  select exists(
    select 1
    from public.ai_usage
    where session_id = p_session_id
  ) into v_has_usage;

  if v_session.quota_date = p_today_quota_date and v_has_usage then
    -- Keep a tombstone for today so deleting history cannot reset daily session quota
    update public.practice_sessions
       set deleted_at = now(),
           updated_at = now()
     where id = p_session_id;
  else
    delete from public.practice_sessions
     where id = p_session_id;
  end if;

  return jsonb_build_object('outcome', 'deleted');
end;
$$;

-- Tighten RPC permissions
revoke all on function public.get_global_ai_capacity(date, integer) from public;
grant execute on function public.get_global_ai_capacity(date, integer) to anon, authenticated;

revoke all on function public.get_or_create_daily_session(text, date) from public;
grant execute on function public.get_or_create_daily_session(text, date) to authenticated;

revoke all on function public.reserve_ai_call(uuid, integer, text, text, date, integer, integer, text, text, text, integer, integer, text) from public;
grant execute on function public.reserve_ai_call(uuid, integer, text, text, date, integer, integer, text, text, text, integer, integer, text) to authenticated;

revoke all on function public.finalize_ai_call(uuid, text, text, text, jsonb, boolean, text, text, text, integer, integer, integer) from public;
grant execute on function public.finalize_ai_call(uuid, text, text, text, jsonb, boolean, text, text, text, integer, integer, integer) to authenticated;

revoke all on function public.complete_practice_session(uuid) from public;
grant execute on function public.complete_practice_session(uuid) to authenticated;

revoke all on function public.delete_practice_session(uuid, date) from public;
grant execute on function public.delete_practice_session(uuid, date) to authenticated;
