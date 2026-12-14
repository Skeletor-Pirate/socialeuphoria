-- Run this once in your Supabase SQL Editor
create table if not exists public.pass_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  dossier_code text not null unique,
  name text not null,
  instagram text not null,
  email text not null,
  phone text not null,
  city text not null default 'Dehradun',
  edition text not null,
  status text not null default 'received' check (status in ('received', 'vetting', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pass_requests_user_id on public.pass_requests(user_id);
create index if not exists idx_pass_requests_status on public.pass_requests(status);

alter table public.pass_requests enable row level security;

-- Authenticated users can read only their own pass requests
create policy "Users can view own pass requests"
  on public.pass_requests for select
  using (auth.uid() = user_id);

-- Authenticated users can insert only their own pass requests
create policy "Users can insert own pass requests"
  on public.pass_requests for insert
  with check (auth.uid() = user_id);
