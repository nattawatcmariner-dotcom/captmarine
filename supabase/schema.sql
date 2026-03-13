create extension if not exists "pgcrypto";

create table if not exists public.draft_documents (
  id bigint generated always as identity primary key,
  vessel_name text not null,
  imo_number text not null,
  tanker_type text not null,
  section_data jsonb not null default '{}'::jsonb,
  observations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.module_uploads (
  id uuid primary key default gen_random_uuid(),
  draft_id bigint references public.draft_documents(id) on delete cascade,
  module_key text not null,
  file_name text not null,
  storage_path text not null,
  created_at timestamptz not null default now()
);

alter table public.draft_documents enable row level security;
alter table public.module_uploads enable row level security;

drop policy if exists "service role full access draft_documents"
  on public.draft_documents;
create policy "service role full access draft_documents"
  on public.draft_documents
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

drop policy if exists "service role full access module_uploads"
  on public.module_uploads;
create policy "service role full access module_uploads"
  on public.module_uploads
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

insert into storage.buckets (id, name, public)
values ('sire-files', 'sire-files', false)
on conflict (id) do nothing;

drop policy if exists "service role full access sire-files objects"
  on storage.objects;
create policy "service role full access sire-files objects"
  on storage.objects
  for all
  using (bucket_id = 'sire-files' and auth.role() = 'service_role')
  with check (bucket_id = 'sire-files' and auth.role() = 'service_role');
