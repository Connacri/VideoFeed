begin;
select plan(8);

select has_table('public', 'profiles', 'profiles exists');
select has_table('public', 'feed_sources', 'feed_sources exists');
select has_table('public', 'feed_items', 'feed_items exists');
select has_table('public', 'watch_history', 'watch_history exists');
select has_table('public', 'favorites', 'favorites exists');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.feed_sources'::regclass),
  'RLS enabled on feed_sources'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.watch_history'::regclass),
  'RLS enabled on watch_history'
);
select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'watch_history'
      and policyname = 'history_insert_own'
  ),
  'own-history insert policy exists'
);

select * from finish();
rollback;
