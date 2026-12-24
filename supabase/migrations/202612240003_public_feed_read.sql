-- Allow anonymous visitors (TikTok-style guest UX) to read active feed sources and items only.
-- Private tables (profiles, watch_history, favorites) and all write operations remain strictly
-- restricted to authenticated users and admins via existing RLS policies.

grant usage on schema public to anon;
grant select on public.feed_sources, public.feed_items to anon;

create policy sources_select_active_anon on public.feed_sources
for select to anon
using (is_active = true);

create policy items_select_active_anon on public.feed_items
for select to anon
using (
  is_active = true and exists (
    select 1 from public.feed_sources s
    where s.id = source_id and s.is_active = true
  )
);
