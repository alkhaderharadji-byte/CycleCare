-- CycleCare database setup for Supabase
-- Run this entire script in Supabase Dashboard -> SQL Editor -> New query.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  role text not null default 'customer' check (role in ('admin','customer')),
  created_at timestamptz not null default now()
);

create table if not exists public.repair_jobs (
  id uuid primary key default gen_random_uuid(),
  job_code text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  customer text not null,
  phone text not null default '',
  bike text not null,
  issue text not null,
  repair_date date not null default current_date,
  status text not null default 'Received'
    check (status in ('Received','In Progress','Ready for Pickup','Completed')),
  cost numeric(10,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.inventory_parts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sku text not null unique,
  qty integer not null default 0 check (qty >= 0),
  price numeric(10,2) not null default 0 check (price >= 0),
  min_qty integer not null default 3 check (min_qty >= 0),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.repair_jobs enable row level security;
alter table public.inventory_parts enable row level security;

-- Create a customer profile automatically after Supabase Auth signup.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    'customer'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Profiles: a user can read/update their own profile; admins can read all.
drop policy if exists "Read own profile or admin" on public.profiles;
create policy "Read own profile or admin" on public.profiles
for select to authenticated using (id = auth.uid() or public.is_admin());

drop policy if exists "Update own profile" on public.profiles;
create policy "Update own profile" on public.profiles
for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and role = 'customer');

-- Repair jobs: customers can access only their own jobs; admins can access all.
drop policy if exists "Read own jobs or admin" on public.repair_jobs;
create policy "Read own jobs or admin" on public.repair_jobs
for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Customers create own jobs" on public.repair_jobs;
create policy "Customers create own jobs" on public.repair_jobs
for insert to authenticated with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "Admins update jobs" on public.repair_jobs;
create policy "Admins update jobs" on public.repair_jobs
for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins delete jobs" on public.repair_jobs;
create policy "Admins delete jobs" on public.repair_jobs
for delete to authenticated using (public.is_admin());

-- Inventory is visible to signed-in users; only admins can change it.
drop policy if exists "Authenticated read inventory" on public.inventory_parts;
create policy "Authenticated read inventory" on public.inventory_parts
for select to authenticated using (true);

drop policy if exists "Admins insert inventory" on public.inventory_parts;
create policy "Admins insert inventory" on public.inventory_parts
for insert to authenticated with check (public.is_admin());

drop policy if exists "Admins update inventory" on public.inventory_parts;
create policy "Admins update inventory" on public.inventory_parts
for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins delete inventory" on public.inventory_parts;
create policy "Admins delete inventory" on public.inventory_parts
for delete to authenticated using (public.is_admin());

-- IMPORTANT: after registering your own account, promote it to admin manually:
-- update public.profiles set role = 'admin' where id = (
--   select id from auth.users where email = 'YOUR_ADMIN_EMAIL'
-- );
