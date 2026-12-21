-- =====================================================================
-- IronLog — Clean 3-Table Multi-User Post-Workout Gym Logbook
-- Supabase PostgreSQL Schema + Indexes + Strict Row Level Security (RLS)
-- =====================================================================
-- Run this in Supabase SQL Editor on a fresh project.
-- Every table isolates each user strictly via auth.uid() = user_id.
-- =====================================================================

create extension if not exists pgcrypto;
create schema if not exists private;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =====================================================================
-- 1. WORKOUT_DAYS (User's saved split: day name + ordered exercises[])
-- =====================================================================
create table if not exists public.workout_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  day_name text not null check (char_length(trim(day_name)) > 0),
  exercises text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists workout_days_set_updated_at on public.workout_days;
create trigger workout_days_set_updated_at
  before update on public.workout_days
  for each row execute function private.set_updated_at();

-- =====================================================================
-- 2. WORKOUT_SESSIONS (Post-workout session header by local YYYY-MM-DD)
-- =====================================================================
create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  day_name text not null check (char_length(trim(day_name)) > 0),
  week_number integer not null default 1 check (week_number >= 1),
  created_at timestamptz not null default now()
);

-- =====================================================================
-- 3. WORKOUT_SETS (Individual sets: weight stored canonically in kg)
-- =====================================================================
create table if not exists public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.workout_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_name text not null check (char_length(trim(exercise_name)) > 0),
  set_number integer not null check (set_number >= 1),
  weight numeric(8,2) not null default 0 check (weight >= 0),
  reps integer not null default 0 check (reps >= 0),
  created_at timestamptz not null default now(),
  constraint workout_sets_session_exercise_set_key unique (session_id, exercise_name, set_number)
);

-- =====================================================================
-- INDEXES (Foreign Keys + Common Query & RLS Performance)
-- =====================================================================
create index if not exists workout_days_user_id_idx
  on public.workout_days (user_id, created_at asc);

create index if not exists workout_sessions_user_date_idx
  on public.workout_sessions (user_id, log_date desc, created_at desc);

create index if not exists workout_sets_session_idx
  on public.workout_sets (session_id, set_number asc);

create index if not exists workout_sets_user_exercise_idx
  on public.workout_sets (user_id, exercise_name, created_at desc);

-- =====================================================================
-- STRICT ROW LEVEL SECURITY (Complete multi-user isolation)
-- =====================================================================
alter table public.workout_days enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.workout_sets enable row level security;

revoke all on public.workout_days from anon;
revoke all on public.workout_sessions from anon;
revoke all on public.workout_sets from anon;

grant select, insert, update, delete on public.workout_days to authenticated;
grant select, insert, update, delete on public.workout_sessions to authenticated;
grant select, insert, update, delete on public.workout_sets to authenticated;

-- workout_days
drop policy if exists "workout_days_select_own" on public.workout_days;
create policy "workout_days_select_own" on public.workout_days
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "workout_days_insert_own" on public.workout_days;
create policy "workout_days_insert_own" on public.workout_days
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "workout_days_update_own" on public.workout_days;
create policy "workout_days_update_own" on public.workout_days
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "workout_days_delete_own" on public.workout_days;
create policy "workout_days_delete_own" on public.workout_days
  for delete to authenticated using ((select auth.uid()) = user_id);

-- workout_sessions
drop policy if exists "workout_sessions_select_own" on public.workout_sessions;
create policy "workout_sessions_select_own" on public.workout_sessions
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "workout_sessions_insert_own" on public.workout_sessions;
create policy "workout_sessions_insert_own" on public.workout_sessions
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "workout_sessions_update_own" on public.workout_sessions;
create policy "workout_sessions_update_own" on public.workout_sessions
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "workout_sessions_delete_own" on public.workout_sessions;
create policy "workout_sessions_delete_own" on public.workout_sessions
  for delete to authenticated using ((select auth.uid()) = user_id);

-- workout_sets
drop policy if exists "workout_sets_select_own" on public.workout_sets;
create policy "workout_sets_select_own" on public.workout_sets
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "workout_sets_insert_own" on public.workout_sets;
create policy "workout_sets_insert_own" on public.workout_sets
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "workout_sets_update_own" on public.workout_sets;
create policy "workout_sets_update_own" on public.workout_sets
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "workout_sets_delete_own" on public.workout_sets;
create policy "workout_sets_delete_own" on public.workout_sets
  for delete to authenticated using ((select auth.uid()) = user_id);
