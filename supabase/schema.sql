-- Dear Next Song database setup
-- Run this entire file in Supabase Dashboard > SQL Editor > New query.

create extension if not exists pgcrypto;

create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  song_name text not null check (char_length(trim(song_name)) between 1 and 100),
  artist text check (artist is null or char_length(artist) <= 100),
  song_url text not null check (
    char_length(song_url) <= 2048 and
    song_url ~* '^https?://'
  ),
  mood text not null default 'Late-night thoughts'
    check (mood in ('Late-night thoughts','Healing','Happy','Hopeful','Nostalgic')),
  note text check (note is null or char_length(note) <= 240),
  created_at timestamptz not null default now()
);

alter table public.songs enable row level security;

-- Public visitors may add songs. The checks above limit the size and accepted fields.
drop policy if exists "Anyone can leave a song" on public.songs;
create policy "Anyone can leave a song"
on public.songs for insert
to anon, authenticated
with check (
  char_length(trim(song_name)) between 1 and 100
  and char_length(song_url) <= 2048
  and song_url ~* '^https?://'
  and (note is null or char_length(note) <= 240)
  and (artist is null or char_length(artist) <= 100)
);

-- Songs are returned via the function below, not through unrestricted table reads.
drop policy if exists "Public can read songs" on public.songs;
create policy "Public can read songs"
on public.songs for select
to anon, authenticated
using (true);

create or replace function public.get_random_song(excluded_song_ids uuid[] default '{}'::uuid[])
returns table (
  id uuid,
  song_name text,
  artist text,
  song_url text,
  mood text,
  note text
)
language sql
security definer
set search_path = public
as $$
  select s.id, s.song_name, s.artist, s.song_url, s.mood, s.note
  from public.songs as s
  where not (s.id = any(coalesce(excluded_song_ids, '{}'::uuid[])))
  order by random()
  limit 1;
$$;

revoke all on function public.get_random_song(uuid[]) from public;
grant execute on function public.get_random_song(uuid[]) to anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select, insert on public.songs to anon, authenticated;

-- Note: this starter is intentionally anonymous. Before a public launch, add
-- rate limiting / CAPTCHA or a server-side submission endpoint to reduce spam.
