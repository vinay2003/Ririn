-- =============================================================================
-- Untuk Ririn, Istriku Tersayang 💛
-- Migration 0002: Shared Songs Playlist & Private Audio Storage Bucket
-- =============================================================================

create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text not null default '',
  note text not null default '',
  source_type text not null check (source_type in ('upload', 'youtube', 'spotify', 'link')),
  storage_path text unique,
  external_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_songs_created_at on public.songs (created_at desc);

alter table public.songs enable row level security;

drop policy if exists "Authenticated users can read songs" on public.songs;
create policy "Authenticated users can read songs"
  on public.songs for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can insert songs" on public.songs;
create policy "Authenticated users can insert songs"
  on public.songs for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated users can update songs" on public.songs;
create policy "Authenticated users can update songs"
  on public.songs for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can delete songs" on public.songs;
create policy "Authenticated users can delete songs"
  on public.songs for delete
  to authenticated
  using (true);

-- Private Storage bucket: "songs"
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'songs',
  'songs',
  false,
  26214400, -- 25 MB per audio file
  array[
    'audio/mpeg',
    'audio/mp3',
    'audio/mp4',
    'audio/x-m4a',
    'audio/aac',
    'audio/wav',
    'audio/x-wav',
    'audio/ogg',
    'audio/webm'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = 26214400,
  allowed_mime_types = array[
    'audio/mpeg',
    'audio/mp3',
    'audio/mp4',
    'audio/x-m4a',
    'audio/aac',
    'audio/wav',
    'audio/x-wav',
    'audio/ogg',
    'audio/webm'
  ];

drop policy if exists "Authenticated users can view songs files" on storage.objects;
create policy "Authenticated users can view songs files"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'songs');

drop policy if exists "Authenticated users can upload songs files" on storage.objects;
create policy "Authenticated users can upload songs files"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'songs');

drop policy if exists "Authenticated users can update songs files" on storage.objects;
create policy "Authenticated users can update songs files"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'songs')
  with check (bucket_id = 'songs');

drop policy if exists "Authenticated users can delete songs files" on storage.objects;
create policy "Authenticated users can delete songs files"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'songs');
