-- Atelier Birthday Photo-Story Playlist Tracks (1 to 5 ordered tracks per letter)
-- & Optional Player Atmosphere ('floral' default | 'cassette' Dark Persian Vintage Cassette)
-- Safe additive migration: does not modify existing migrations 0001-0004.

alter table public.birthday_letters
  add column if not exists player_style text not null default 'floral'
  check (player_style in ('floral', 'cassette'));

create table if not exists public.letter_tracks (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.birthday_letters(id) on delete cascade,
  track_key text not null check (char_length(trim(track_key)) between 1 and 64),
  position integer not null check (position >= 0 and position < 5),
  created_at timestamptz not null default now(),
  constraint letter_tracks_letter_position_unique
    unique (letter_id, position) deferrable initially deferred,
  constraint letter_tracks_letter_track_unique
    unique (letter_id, track_key)
);

create index if not exists idx_letter_tracks_letter_pos
  on public.letter_tracks(letter_id, position);

alter table public.letter_tracks enable row level security;

-- Owner-only RLS policy; guest drafts and published recipients read ordered track keys
-- exclusively through server-side validated API routes.
drop policy if exists "letter_tracks_owner_all" on public.letter_tracks;
create policy "letter_tracks_owner_all" on public.letter_tracks
  for all
  using (
    exists (
      select 1 from public.birthday_letters l
      where l.id = letter_id and l.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.birthday_letters l
      where l.id = letter_id and l.owner_id = auth.uid()
    )
  );

-- Seed additive Wedding Invitation occasion (idempotent; preserves all existing occasions)
insert into public.occasions (slug, title_i18n, description_i18n, is_active, sort_order)
values (
  'wedding',
  '{"en":"Wedding Invitation","uz":"To‘y taklifnomasi","ru":"Свадебное приглашение"}'::jsonb,
  '{"en":"Embossed burgundy digital invitation with butterfly reveal & RSVP.","uz":"Naqshli bordo konvert, kapalak va RSVP bilan raqamli to‘y taklifnomasi.","ru":"Цифровое приглашение в бордовом конверте с бабочкой и RSVP."}'::jsonb,
  true,
  9
)
on conflict (slug) do nothing;
