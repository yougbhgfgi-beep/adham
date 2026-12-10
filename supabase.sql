create table if not exists public.site_content (
  key text primary key,
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;

drop policy if exists "open public read" on public.site_content;
create policy "open public read" on public.site_content
  for select
  to anon, authenticated
  using (true);

drop policy if exists "open public write" on public.site_content;
create policy "open public write" on public.site_content
  for all
  to anon, authenticated
  using (true)
  with check (true);

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'site_content'
  ) then
    alter publication supabase_realtime add table public.site_content;
  end;
end $$;

insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;

drop policy if exists "open public media read" on storage.objects;
create policy "open public media read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'media');

drop policy if exists "open public media write" on storage.objects;
create policy "open public media write"
  on storage.objects for all
  to anon, authenticated
  using (bucket_id = 'media')
  with check (bucket_id = 'media');
