-- Secure Supabase Schema & Row Level Security (RLS) Policies for Library Manager SaaS
-- Run this in Supabase SQL Editor.

create extension if not exists "pgcrypto";

-- 1. Libraries table owned by authenticated user (auth.uid())
create table if not exists public.libraries (
  id text primary key,
  owner_uid uuid not null default auth.uid(),
  name text not null,
  owner_name text,
  mobile text not null,
  address text not null,
  upi text default '',
  policy text default 'NO REFUND: Fees once paid are non-refundable.',
  prefix text default 'LIB',
  seq int default 0,
  logo_url text default '',
  qr_url text default '',
  wa_config jsonb default '{}'::jsonb,
  email_config jsonb default '{}'::jsonb,
  subscription jsonb default '{"plan":"Not Started","exp":0,"seatsLimit":50,"trialUsed":false,"manualLock":false}'::jsonb,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

-- 2. Students table isolated per library
create table if not exists public.students (
  id bigint primary key,
  library_id text not null references public.libraries(id) on delete cascade,
  owner_uid uuid not null default auth.uid(),
  sid text,
  name text not null,
  phone_91 text not null,
  email text default '',
  address text default '',
  shift text not null,
  seat text default '',
  fee numeric not null default 1200,
  join_ts bigint not null,
  exp_ts bigint not null,
  status text not null default 'temp',
  paid jsonb not null default '[]'::jsonb,
  pens jsonb not null default '[]'::jsonb,
  meta jsonb not null default '{}'::jsonb,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

-- 3. Super admins table (verified server-side in RLS, never hardcoded as secret in frontend)
create table if not exists public.super_admins (
  user_uid uuid primary key,
  email text unique not null,
  created_at timestamptz default now()
);

alter table public.libraries enable row level security;
alter table public.students enable row level security;
alter table public.super_admins enable row level security;

-- Helper function to check if current auth user is super admin
create or replace function public.is_super_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.super_admins where user_uid = auth.uid()
  );
$$;

-- Libraries RLS: owner can manage own library; super admin can read/update subscriptions
drop policy if exists "libraries_select_own_or_super" on public.libraries;
create policy "libraries_select_own_or_super"
  on public.libraries for select
  using (auth.uid() = owner_uid or public.is_super_admin());

drop policy if exists "libraries_insert_own" on public.libraries;
create policy "libraries_insert_own"
  on public.libraries for insert
  with check (auth.uid() = owner_uid);

drop policy if exists "libraries_update_own_or_super" on public.libraries;
create policy "libraries_update_own_or_super"
  on public.libraries for update
  using (auth.uid() = owner_uid or public.is_super_admin())
  with check (auth.uid() = owner_uid or public.is_super_admin());

drop policy if exists "libraries_delete_own" on public.libraries;
create policy "libraries_delete_own"
  on public.libraries for delete
  using (auth.uid() = owner_uid);

-- Students RLS: strictly scoped to library owner (or super admin read)
drop policy if exists "students_select_own_or_super" on public.students;
create policy "students_select_own_or_super"
  on public.students for select
  using (auth.uid() = owner_uid or public.is_super_admin());

drop policy if exists "students_insert_own" on public.students;
create policy "students_insert_own"
  on public.students for insert
  with check (auth.uid() = owner_uid);

drop policy if exists "students_update_own" on public.students;
create policy "students_update_own"
  on public.students for update
  using (auth.uid() = owner_uid)
  with check (auth.uid() = owner_uid);

drop policy if exists "students_delete_own" on public.students;
create policy "students_delete_own"
  on public.students for delete
  using (auth.uid() = owner_uid);

-- Super admins table policy: user can only check their own row
drop policy if exists "super_admins_select_self" on public.super_admins;
create policy "super_admins_select_self"
  on public.super_admins for select
  using (user_uid = auth.uid());
