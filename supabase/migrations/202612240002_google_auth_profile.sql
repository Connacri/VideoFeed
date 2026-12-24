-- Support Google OAuth user metadata (full_name / name) when creating profiles.
-- Role always remains 'user' and cannot be supplied by the client.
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
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      ''
    ),
    'user'
  )
  on conflict (id) do update
    set display_name = case
      when nullif(trim(public.profiles.display_name), '') is null
        then excluded.display_name
      else public.profiles.display_name
    end,
    updated_at = now();
  return new;
end;
$$;
