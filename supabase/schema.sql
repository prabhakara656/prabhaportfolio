-- Run once in Supabase > SQL Editor. Safe to run again.

create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  collection text not null check (collection in ('experience','projects','skills','education','certifications','extras')),
  data jsonb not null default '{}',
  position int not null default 0,
  published boolean not null default true,
  updated_at timestamptz not null default now()
);
create index if not exists items_order on public.items (collection, position);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 200),
  message text not null check (char_length(message) between 5 and 4000),
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Only people whose confirmed email is listed here can use the admin.
create table if not exists public.admin_emails (email text primary key check (email = lower(email)));
insert into public.admin_emails values ('prabhakarahp463@gmail.com') on conflict do nothing;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    join public.admin_emails a on a.email = lower(u.email)
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null
  );
$$;

alter table public.settings enable row level security;
alter table public.items enable row level security;
alter table public.messages enable row level security;
alter table public.admin_emails enable row level security;

drop policy if exists "read settings" on public.settings;
create policy "read settings" on public.settings for select using (true);
drop policy if exists "admin settings" on public.settings;
create policy "admin settings" on public.settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "read published items" on public.items;
create policy "read published items" on public.items for select using (published or public.is_admin());
drop policy if exists "admin items" on public.items;
create policy "admin items" on public.items for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "send message" on public.messages;
create policy "send message" on public.messages for insert to anon, authenticated with check (read = false);
drop policy if exists "admin messages" on public.messages;
create policy "admin messages" on public.messages for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin emails" on public.admin_emails;
create policy "admin emails" on public.admin_emails for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.settings, public.items to anon, authenticated;
grant insert on public.messages to anon;
grant insert, update, delete on public.settings, public.items to authenticated;
grant select, insert, update, delete on public.messages, public.admin_emails to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 8388608, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

drop policy if exists "admin media" on storage.objects;
create policy "admin media" on storage.objects for all to authenticated
  using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());
