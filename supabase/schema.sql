-- =====================================================================
-- IronLog — Hypertrophy & Progression Tracker
-- Complete Supabase PostgreSQL Schema + Indexes + Strict RLS Policies
-- =====================================================================
-- How to run manually (if not applied via Supabase integration):
--   1. Open your Supabase project dashboard.
--   2. Go to "SQL Editor" -> "New query".
--   3. Paste this entire file and click "Run".
-- =====================================================================

-- Required for gen_random_uuid() on older Postgres setups (built-in on PG 13+)
create extension if not exists pgcrypto;

-- Private schema for internal trigger helpers (never exposed via PostgREST API)
create schema if not exists private;

-- =====================================================================
-- 1. PROFILES
-- =====================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text not null default '',
  unit_pref text not null default 'kg' check (unit_pref in ('kg', 'lbs')),
  default_rest_seconds integer not null default 120 check (default_rest_seconds between 15 and 600),
  rest_sound_enabled boolean not null default true,
  rest_vibrate_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =====================================================================
-- 2. CUSTOM EXERCISES (cloud-saved user exercises)
-- =====================================================================
create table if not exists public.custom_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  muscle_group text not null check (
    muscle_group in (
      'Chest',
      'Back Width',
      'Back Thickness',
      'Lats',
      'Mid-Back',
      'Shoulders',
      'Front Delts',
      'Side Delts',
      'Rear Delts',
      'Biceps',
      'Triceps',
      'Forearms',
      'Quads',
      'Hamstrings',
      'Glutes',
      'Calves',
      'Abs',
      'Core',
      'Traps',
      'Adductors',
      'Abductors',
      'Full Body'
    )
  ),
  equipment text not null default 'Barbell',
  default_increment_kg numeric(5,2) not null default 2.5 check (default_increment_kg > 0),
  notes text,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- =====================================================================
-- 3. ROUTINES (Split days + Rest days)
-- =====================================================================
create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  split_name text not null default 'Custom Split',
  day_order integer not null default 0,
  is_rest_day boolean not null default false,
  notes text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =====================================================================
-- 4. ROUTINE EXERCISES
-- =====================================================================
create table if not exists public.routine_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_id uuid not null references public.routines(id) on delete cascade,
  exercise_name text not null check (char_length(trim(exercise_name)) > 0),
  muscle_group text not null check (
    muscle_group in (
      'Chest',
      'Back Width',
      'Back Thickness',
      'Lats',
      'Mid-Back',
      'Shoulders',
      'Front Delts',
      'Side Delts',
      'Rear Delts',
      'Biceps',
      'Triceps',
      'Forearms',
      'Quads',
      'Hamstrings',
      'Glutes',
      'Calves',
      'Abs',
      'Core',
      'Traps',
      'Adductors',
      'Abductors',
      'Full Body'
    )
  ),
  target_sets integer not null default 3 check (target_sets between 1 and 20),
  target_rep_min integer not null default 8 check (target_rep_min >= 1),
  target_rep_max integer not null default 12 check (target_rep_max >= target_rep_min),
  target_rir integer not null default 1 check (target_rir between 0 and 5),
  is_to_failure boolean not null default false,
  weight_increment_kg numeric(5,2) not null default 2.5 check (weight_increment_kg > 0),
  default_rest_seconds integer not null default 120 check (default_rest_seconds between 15 and 600),
  form_notes text,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- 5. WORKOUT SESSIONS
-- =====================================================================
create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_id uuid references public.routines(id) on delete set null,
  routine_name text not null check (char_length(trim(routine_name)) > 0),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  total_volume_kg numeric(12,2) not null default 0 check (total_volume_kg >= 0),
  completed_sets integer not null default 0 check (completed_sets >= 0),
  pr_count integer not null default 0 check (pr_count >= 0),
  notes text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- 6. EXERCISE LOGS
-- =====================================================================
create table if not exists public.exercise_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.workout_sessions(id) on delete cascade,
  exercise_name text not null check (char_length(trim(exercise_name)) > 0),
  muscle_group text not null check (
    muscle_group in (
      'Chest',
      'Back Width',
      'Back Thickness',
      'Lats',
      'Mid-Back',
      'Shoulders',
      'Front Delts',
      'Side Delts',
      'Rear Delts',
      'Biceps',
      'Triceps',
      'Forearms',
      'Quads',
      'Hamstrings',
      'Glutes',
      'Calves',
      'Abs',
      'Core',
      'Traps',
      'Adductors',
      'Abductors',
      'Full Body'
    )
  ),
  position integer not null default 0,
  target_rep_min integer not null default 8 check (target_rep_min >= 1),
  target_rep_max integer not null default 12 check (target_rep_max >= target_rep_min),
  target_rir integer not null default 1 check (target_rir between 0 and 5),
  is_to_failure boolean not null default false,
  weight_increment_kg numeric(5,2) not null default 2.5 check (weight_increment_kg > 0),
  default_rest_seconds integer not null default 120 check (default_rest_seconds between 15 and 600),
  form_notes text,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- 7. SET LOGS
-- =====================================================================
create table if not exists public.set_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_log_id uuid not null references public.exercise_logs(id) on delete cascade,
  set_number integer not null default 1 check (set_number >= 1),
  set_type text not null default 'working' check (set_type in ('warmup', 'working', 'drop')),
  weight_kg numeric(8,2) not null default 0 check (weight_kg >= 0),
  reps integer not null default 0 check (reps >= 0),
  rir numeric(3,1) check (rir is null or (rir >= 0 and rir <= 5)),
  completed boolean not null default false,
  is_pr_weight boolean not null default false,
  is_pr_reps boolean not null default false,
  is_pr_e1rm boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- 8. BODYWEIGHT LOGS
-- =====================================================================
create table if not exists public.bodyweight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_date date not null default current_date,
  weight_kg numeric(6,2) not null check (weight_kg > 0 and weight_kg < 500),
  notes text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, logged_date)
);

-- =====================================================================
-- INDEXES (Foreign Keys + Common Query & RLS Patterns)
-- =====================================================================
create index if not exists custom_exercises_user_id_idx
  on public.custom_exercises (user_id);

create index if not exists routines_user_id_day_order_idx
  on public.routines (user_id, day_order);

create index if not exists routine_exercises_user_id_idx
  on public.routine_exercises (user_id);

create index if not exists routine_exercises_routine_id_pos_idx
  on public.routine_exercises (routine_id, position);

create index if not exists workout_sessions_user_started_idx
  on public.workout_sessions (user_id, started_at desc);

create index if not exists workout_sessions_routine_id_idx
  on public.workout_sessions (routine_id);

create index if not exists exercise_logs_user_name_idx
  on public.exercise_logs (user_id, exercise_name, created_at desc);

create index if not exists exercise_logs_session_id_pos_idx
  on public.exercise_logs (session_id, position);

create index if not exists set_logs_user_id_idx
  on public.set_logs (user_id);

create index if not exists set_logs_exercise_log_id_num_idx
  on public.set_logs (exercise_log_id, set_number);

create index if not exists bodyweight_logs_user_date_idx
  on public.bodyweight_logs (user_id, logged_date desc);

-- =====================================================================
-- TRIGGERS (updated_at + automatic profile creation on signup)
-- =====================================================================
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

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

drop trigger if exists routines_set_updated_at on public.routines;
create trigger routines_set_updated_at
  before update on public.routines
  for each row execute function private.set_updated_at();

-- Create a matching profile row when a new auth user signs up.
-- Kept in the non-exposed `private` schema and revoked from API roles.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Athlete')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- =====================================================================
-- ROW LEVEL SECURITY (RLS) + EXPLICIT GRANTS
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.custom_exercises enable row level security;
alter table public.routines enable row level security;
alter table public.routine_exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.exercise_logs enable row level security;
alter table public.set_logs enable row level security;
alter table public.bodyweight_logs enable row level security;

revoke all on public.profiles from anon;
revoke all on public.custom_exercises from anon;
revoke all on public.routines from anon;
revoke all on public.routine_exercises from anon;
revoke all on public.workout_sessions from anon;
revoke all on public.exercise_logs from anon;
revoke all on public.set_logs from anon;
revoke all on public.bodyweight_logs from anon;

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.custom_exercises to authenticated;
grant select, insert, update, delete on public.routines to authenticated;
grant select, insert, update, delete on public.routine_exercises to authenticated;
grant select, insert, update, delete on public.workout_sessions to authenticated;
grant select, insert, update, delete on public.exercise_logs to authenticated;
grant select, insert, update, delete on public.set_logs to authenticated;
grant select, insert, update, delete on public.bodyweight_logs to authenticated;

-- profiles (uses id = auth.uid())
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated
  using ((select auth.uid()) = id);

-- custom_exercises
drop policy if exists "custom_exercises_select_own" on public.custom_exercises;
create policy "custom_exercises_select_own" on public.custom_exercises
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "custom_exercises_insert_own" on public.custom_exercises;
create policy "custom_exercises_insert_own" on public.custom_exercises
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "custom_exercises_update_own" on public.custom_exercises;
create policy "custom_exercises_update_own" on public.custom_exercises
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "custom_exercises_delete_own" on public.custom_exercises;
create policy "custom_exercises_delete_own" on public.custom_exercises
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- routines
drop policy if exists "routines_select_own" on public.routines;
create policy "routines_select_own" on public.routines
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "routines_insert_own" on public.routines;
create policy "routines_insert_own" on public.routines
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "routines_update_own" on public.routines;
create policy "routines_update_own" on public.routines
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "routines_delete_own" on public.routines;
create policy "routines_delete_own" on public.routines
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- routine_exercises
drop policy if exists "routine_exercises_select_own" on public.routine_exercises;
create policy "routine_exercises_select_own" on public.routine_exercises
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "routine_exercises_insert_own" on public.routine_exercises;
create policy "routine_exercises_insert_own" on public.routine_exercises
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "routine_exercises_update_own" on public.routine_exercises;
create policy "routine_exercises_update_own" on public.routine_exercises
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "routine_exercises_delete_own" on public.routine_exercises;
create policy "routine_exercises_delete_own" on public.routine_exercises
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- workout_sessions
drop policy if exists "workout_sessions_select_own" on public.workout_sessions;
create policy "workout_sessions_select_own" on public.workout_sessions
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "workout_sessions_insert_own" on public.workout_sessions;
create policy "workout_sessions_insert_own" on public.workout_sessions
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "workout_sessions_update_own" on public.workout_sessions;
create policy "workout_sessions_update_own" on public.workout_sessions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "workout_sessions_delete_own" on public.workout_sessions;
create policy "workout_sessions_delete_own" on public.workout_sessions
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- exercise_logs
drop policy if exists "exercise_logs_select_own" on public.exercise_logs;
create policy "exercise_logs_select_own" on public.exercise_logs
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "exercise_logs_insert_own" on public.exercise_logs;
create policy "exercise_logs_insert_own" on public.exercise_logs
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "exercise_logs_update_own" on public.exercise_logs;
create policy "exercise_logs_update_own" on public.exercise_logs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "exercise_logs_delete_own" on public.exercise_logs;
create policy "exercise_logs_delete_own" on public.exercise_logs
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- set_logs
drop policy if exists "set_logs_select_own" on public.set_logs;
create policy "set_logs_select_own" on public.set_logs
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "set_logs_insert_own" on public.set_logs;
create policy "set_logs_insert_own" on public.set_logs
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "set_logs_update_own" on public.set_logs;
create policy "set_logs_update_own" on public.set_logs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "set_logs_delete_own" on public.set_logs;
create policy "set_logs_delete_own" on public.set_logs
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- bodyweight_logs
drop policy if exists "bodyweight_logs_select_own" on public.bodyweight_logs;
create policy "bodyweight_logs_select_own" on public.bodyweight_logs
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "bodyweight_logs_insert_own" on public.bodyweight_logs;
create policy "bodyweight_logs_insert_own" on public.bodyweight_logs
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "bodyweight_logs_update_own" on public.bodyweight_logs;
create policy "bodyweight_logs_update_own" on public.bodyweight_logs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "bodyweight_logs_delete_own" on public.bodyweight_logs;
create policy "bodyweight_logs_delete_own" on public.bodyweight_logs
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- =====================================================================
-- 9. WEEKLY SPLIT / BLOCK METADATA & BIODATA RECOVERY LOGS
-- =====================================================================
alter table public.profiles
  add column if not exists split_start_date date not null default current_date,
  add column if not exists training_block_name text not null default 'Block 1',
  add column if not exists height_cm numeric(5,1) check (height_cm is null or (height_cm between 80 and 260));

alter table public.workout_sessions
  add column if not exists training_block_name text,
  add column if not exists training_week integer check (training_week is null or training_week >= 1),
  add column if not exists block_start_date date;

create table if not exists public.recovery_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.workout_sessions(id) on delete set null,
  logged_date date not null default current_date,
  sleep_hours numeric(4,2) check (sleep_hours is null or (sleep_hours between 0 and 24)),
  sleep_quality integer check (sleep_quality is null or (sleep_quality between 1 and 5)),
  energy_level integer check (energy_level is null or (energy_level between 1 and 5)),
  soreness_level integer check (soreness_level is null or (soreness_level between 1 and 5)),
  bodyweight_kg numeric(6,2) check (bodyweight_kg is null or (bodyweight_kg > 0 and bodyweight_kg < 500)),
  notes text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, logged_date)
);

create index if not exists recovery_logs_user_date_idx
  on public.recovery_logs (user_id, logged_date desc);

create index if not exists recovery_logs_session_id_idx
  on public.recovery_logs (session_id);

create index if not exists workout_sessions_user_week_idx
  on public.workout_sessions (user_id, block_start_date, training_week);

drop trigger if exists recovery_logs_set_updated_at on public.recovery_logs;
create trigger recovery_logs_set_updated_at
  before update on public.recovery_logs
  for each row execute function private.set_updated_at();

alter table public.recovery_logs enable row level security;
revoke all on public.recovery_logs from anon;
grant select, insert, update, delete on public.recovery_logs to authenticated;

drop policy if exists "recovery_logs_select_own" on public.recovery_logs;
create policy "recovery_logs_select_own" on public.recovery_logs
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "recovery_logs_insert_own" on public.recovery_logs;
create policy "recovery_logs_insert_own" on public.recovery_logs
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "recovery_logs_update_own" on public.recovery_logs;
create policy "recovery_logs_update_own" on public.recovery_logs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "recovery_logs_delete_own" on public.recovery_logs;
create policy "recovery_logs_delete_own" on public.recovery_logs
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- =====================================================================
-- 10. PERSONAL FITNESS DIARY (Diet, Custom Foods, Sleep, Body / BMI)
-- =====================================================================
alter table public.profiles
  add column if not exists daily_calories_target integer check (daily_calories_target is null or (daily_calories_target between 500 and 12000)),
  add column if not exists daily_protein_target_g numeric(6,1) check (daily_protein_target_g is null or (daily_protein_target_g between 0 and 1000)),
  add column if not exists daily_carbs_target_g numeric(6,1) check (daily_carbs_target_g is null or (daily_carbs_target_g between 0 and 2000)),
  add column if not exists daily_fats_target_g numeric(6,1) check (daily_fats_target_g is null or (daily_fats_target_g between 0 and 500));

create table if not exists public.custom_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  category text not null default 'Custom',
  serving_label text not null default '100g',
  serving_grams numeric(7,2) check (serving_grams is null or serving_grams > 0),
  calories numeric(7,2) not null default 0 check (calories >= 0),
  protein_g numeric(6,2) not null default 0 check (protein_g >= 0),
  carbs_g numeric(6,2) not null default 0 check (carbs_g >= 0),
  fats_g numeric(6,2) not null default 0 check (fats_g >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create index if not exists custom_foods_user_id_idx
  on public.custom_foods (user_id);

create table if not exists public.diet_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  meal_type text not null default 'Lunch' check (meal_type in ('Breakfast', 'Lunch', 'Dinner', 'Snack')),
  food_name text not null check (char_length(trim(food_name)) > 0),
  serving_label text not null default '100g',
  quantity numeric(8,2) not null default 1 check (quantity > 0),
  calories numeric(8,2) not null default 0 check (calories >= 0),
  protein_g numeric(7,2) not null default 0 check (protein_g >= 0),
  carbs_g numeric(7,2) not null default 0 check (carbs_g >= 0),
  fats_g numeric(7,2) not null default 0 check (fats_g >= 0),
  base_calories numeric(7,2) not null default 0 check (base_calories >= 0),
  base_protein_g numeric(6,2) not null default 0 check (base_protein_g >= 0),
  base_carbs_g numeric(6,2) not null default 0 check (base_carbs_g >= 0),
  base_fats_g numeric(6,2) not null default 0 check (base_fats_g >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists diet_logs_user_date_idx
  on public.diet_logs (user_id, log_date desc);

create table if not exists public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  sleep_hours numeric(4,2) check (sleep_hours is null or (sleep_hours between 0 and 24)),
  sleep_quality integer check (sleep_quality is null or (sleep_quality between 1 and 5)),
  energy_level integer check (energy_level is null or (energy_level between 1 and 5)),
  soreness_level integer check (soreness_level is null or (soreness_level between 1 and 5)),
  recovery_index integer check (recovery_index is null or (recovery_index between 0 and 100)),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

create index if not exists sleep_logs_user_date_idx
  on public.sleep_logs (user_id, log_date desc);

create table if not exists public.body_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  height_cm numeric(5,1) check (height_cm is null or (height_cm between 80 and 260)),
  weight_kg numeric(6,2) not null check (weight_kg > 0 and weight_kg < 500),
  bmi numeric(5,1) check (bmi is null or (bmi > 0 and bmi < 100)),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

create index if not exists body_metrics_user_date_idx
  on public.body_metrics (user_id, log_date desc);

drop trigger if exists diet_logs_set_updated_at on public.diet_logs;
create trigger diet_logs_set_updated_at
  before update on public.diet_logs
  for each row execute function private.set_updated_at();

drop trigger if exists sleep_logs_set_updated_at on public.sleep_logs;
create trigger sleep_logs_set_updated_at
  before update on public.sleep_logs
  for each row execute function private.set_updated_at();

drop trigger if exists body_metrics_set_updated_at on public.body_metrics;
create trigger body_metrics_set_updated_at
  before update on public.body_metrics
  for each row execute function private.set_updated_at();

alter table public.custom_foods enable row level security;
alter table public.diet_logs enable row level security;
alter table public.sleep_logs enable row level security;
alter table public.body_metrics enable row level security;

revoke all on public.custom_foods from anon;
revoke all on public.diet_logs from anon;
revoke all on public.sleep_logs from anon;
revoke all on public.body_metrics from anon;

grant select, insert, update, delete on public.custom_foods to authenticated;
grant select, insert, update, delete on public.diet_logs to authenticated;
grant select, insert, update, delete on public.sleep_logs to authenticated;
grant select, insert, update, delete on public.body_metrics to authenticated;

drop policy if exists "custom_foods_select_own" on public.custom_foods;
create policy "custom_foods_select_own" on public.custom_foods for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "custom_foods_insert_own" on public.custom_foods;
create policy "custom_foods_insert_own" on public.custom_foods for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "custom_foods_update_own" on public.custom_foods;
create policy "custom_foods_update_own" on public.custom_foods for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "custom_foods_delete_own" on public.custom_foods;
create policy "custom_foods_delete_own" on public.custom_foods for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "diet_logs_select_own" on public.diet_logs;
create policy "diet_logs_select_own" on public.diet_logs for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "diet_logs_insert_own" on public.diet_logs;
create policy "diet_logs_insert_own" on public.diet_logs for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "diet_logs_update_own" on public.diet_logs;
create policy "diet_logs_update_own" on public.diet_logs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "diet_logs_delete_own" on public.diet_logs;
create policy "diet_logs_delete_own" on public.diet_logs for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "sleep_logs_select_own" on public.sleep_logs;
create policy "sleep_logs_select_own" on public.sleep_logs for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "sleep_logs_insert_own" on public.sleep_logs;
create policy "sleep_logs_insert_own" on public.sleep_logs for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "sleep_logs_update_own" on public.sleep_logs;
create policy "sleep_logs_update_own" on public.sleep_logs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "sleep_logs_delete_own" on public.sleep_logs;
create policy "sleep_logs_delete_own" on public.sleep_logs for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "body_metrics_select_own" on public.body_metrics;
create policy "body_metrics_select_own" on public.body_metrics for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "body_metrics_insert_own" on public.body_metrics;
create policy "body_metrics_insert_own" on public.body_metrics for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "body_metrics_update_own" on public.body_metrics;
create policy "body_metrics_update_own" on public.body_metrics for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "body_metrics_delete_own" on public.body_metrics;
create policy "body_metrics_delete_own" on public.body_metrics for delete to authenticated using ((select auth.uid()) = user_id);
