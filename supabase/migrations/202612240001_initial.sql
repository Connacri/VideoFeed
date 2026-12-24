create extension if not exists pgcrypto;

create type public.app_role as enum ('user', 'admin');
create type public.video_platform as enum ('youtube', 'tiktok');
create type public.source_type as enum ('video', 'playlist', 'profile');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role public.app_role not null default 'user',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.feed_sources (
  id uuid primary key default gen_random_uuid(),
  platform public.video_platform not null,
  source_type public.source_type not null,
  source_url text not null,
  title text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint feed_sources_url_not_empty check (length(trim(source_url)) > 0)
);

create table public.feed_items (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.feed_sources(id) on delete cascade,
  platform public.video_platform not null,
  external_id text not null,
  canonical_url text not null,
  title text,
  thumbnail_url text,
  position bigint not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(platform, external_id)
);

create index feed_items_active_position_idx
  on public.feed_items(position, id) where is_active = true;
create index feed_items_source_idx on public.feed_items(source_id);

create table public.watch_history (
  event_id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  feed_item_id uuid not null references public.feed_items(id) on delete cascade,
  occurred_at timestamptz not null,
  progress_seconds integer,
  duration_seconds integer,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  constraint watch_progress_nonnegative check (
    (progress_seconds is null or progress_seconds >= 0) and
    (duration_seconds is null or duration_seconds >= 0)
  ),
  constraint watch_progress_lte_duration check (
    progress_seconds is null or duration_seconds is null or
    duration_seconds = 0 or progress_seconds <= duration_seconds
  )
);

create index watch_history_user_time_idx
  on public.watch_history(user_id, occurred_at desc);
create index watch_history_item_idx
  on public.watch_history(feed_item_id);

create table public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  feed_item_id uuid not null references public.feed_items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, feed_item_id)
);

-- Profile row is created on signup. Role is always user; no client-supplied role.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles(id, display_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
      and p.is_active = true
  );
$$;

alter table public.profiles enable row level security;
alter table public.feed_sources enable row level security;
alter table public.feed_items enable row level security;
alter table public.watch_history enable row level security;
alter table public.favorites enable row level security;

-- Users can read their own profile; admins can read all profiles.
create policy profiles_select_self_or_admin on public.profiles
for select to authenticated
using (id = (select auth.uid()) or public.is_active_admin());

-- No user update policy for role/is_active. Profile updates should be exposed
-- through a narrow RPC or server-controlled operation if later required.

create policy sources_select_active_or_admin on public.feed_sources
for select to authenticated
using (is_active = true or public.is_active_admin());

create policy sources_admin_insert on public.feed_sources
for insert to authenticated
with check (public.is_active_admin() and created_by = (select auth.uid()));

create policy sources_admin_update on public.feed_sources
for update to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());

create policy sources_admin_delete on public.feed_sources
for delete to authenticated
using (public.is_active_admin());

create policy items_select_active_or_admin on public.feed_items
for select to authenticated
using (
  (is_active = true and exists (
    select 1 from public.feed_sources s
    where s.id = source_id and s.is_active = true
  ))
  or public.is_active_admin()
);

create policy items_admin_insert on public.feed_items
for insert to authenticated
with check (public.is_active_admin());

create policy items_admin_update on public.feed_items
for update to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());

create policy items_admin_delete on public.feed_items
for delete to authenticated
using (public.is_active_admin());

create policy history_select_own_or_admin on public.watch_history
for select to authenticated
using (user_id = (select auth.uid()) or public.is_active_admin());

create policy history_insert_own on public.watch_history
for insert to authenticated
with check (user_id = (select auth.uid()));

create policy history_update_own on public.watch_history
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy history_delete_own_or_admin on public.watch_history
for delete to authenticated
using (user_id = (select auth.uid()) or public.is_active_admin());

create policy favorites_select_own_or_admin on public.favorites
for select to authenticated
using (user_id = (select auth.uid()) or public.is_active_admin());

create policy favorites_insert_own on public.favorites
for insert to authenticated
with check (user_id = (select auth.uid()));

create policy favorites_delete_own on public.favorites
for delete to authenticated
using (user_id = (select auth.uid()));

grant usage on schema public to authenticated;
grant select on public.profiles, public.feed_sources, public.feed_items,
  public.watch_history, public.favorites to authenticated;
grant insert, update, delete on public.feed_sources, public.feed_items to authenticated;
grant insert, update, delete on public.watch_history to authenticated;
grant insert, delete on public.favorites to authenticated;
