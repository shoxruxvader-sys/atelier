-- Atelier Birthday ("Tug'ilgan kun") Photo-Story Letter Schema, RLS & Private Storage
-- Safe additive migration: does not alter or drop any existing Atelier tables.

-- 1. Birthday photo-story letters (linked 1:1 with creations for My Letters & guest-claim parity)
create table if not exists public.birthday_letters (
  id uuid primary key default gen_random_uuid(),
  creation_id uuid unique references public.creations(id) on delete cascade,
  owner_id uuid references auth.users(id) on delete cascade,
  guest_token_hash text,
  recipient_name text not null default '' check (char_length(recipient_name) <= 80),
  sender_name text not null default '' check (char_length(sender_name) <= 80),
  birthday_date date,
  wish_text text not null default '' check (char_length(wish_text) <= 4000),
  music_track_id text check (music_track_id is null or char_length(music_track_id) <= 64),
  locale text not null default 'uz' check (locale in ('en', 'uz', 'ru')),
  -- Unguessable CSPRNG share token (>= 128 bits base64url = >= 22 chars) set on publish
  share_token text unique check (share_token is null or char_length(share_token) >= 22),
  -- Async scrypt salt:hash; never store plaintext passcodes
  password_hash text,
  status text not null default 'draft' check (status in ('draft', 'published', 'unpublished')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint birthday_letters_exclusive_owner_check
    check (
      (owner_id is not null and guest_token_hash is null)
      or (owner_id is null and guest_token_hash is not null)
    )
);

drop trigger if exists trg_birthday_letters_updated_at on public.birthday_letters;
create trigger trg_birthday_letters_updated_at
  before update on public.birthday_letters
  for each row execute function public.set_updated_at();

-- 2. Ordered story photos (4-10 enforced at publish; max 10 enforced at DB + API)
create table if not exists public.letter_photos (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.birthday_letters(id) on delete cascade,
  order_index integer not null check (order_index >= 0 and order_index < 10),
  caption text not null default '' check (char_length(caption) <= 140),
  photo_date text check (photo_date is null or char_length(photo_date) <= 40),
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/webp', 'image/jpeg')),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 1572864),
  width integer not null check (width > 0 and width <= 1600),
  height integer not null check (height > 0 and height <= 1600),
  created_at timestamptz not null default now(),
  constraint letter_photos_letter_order_unique
    unique (letter_id, order_index) deferrable initially deferred
);

-- 3. Recipient replies saved for the sender
create table if not exists public.letter_replies (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.birthday_letters(id) on delete cascade,
  sender_label text check (sender_label is null or char_length(sender_label) <= 80),
  message text not null check (char_length(trim(message)) between 1 and 1000),
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_birthday_letters_owner
  on public.birthday_letters(owner_id, status);
create index if not exists idx_birthday_letters_guest
  on public.birthday_letters(guest_token_hash) where guest_token_hash is not null;
create index if not exists idx_birthday_letters_share_token
  on public.birthday_letters(share_token) where share_token is not null;
create index if not exists idx_letter_photos_letter_order
  on public.letter_photos(letter_id, order_index);
create index if not exists idx_letter_replies_letter
  on public.letter_replies(letter_id, created_at desc);

-- Row Level Security
alter table public.birthday_letters enable row level security;
alter table public.letter_photos enable row level security;
alter table public.letter_replies enable row level security;

-- Authenticated owners manage their own birthday letters.
-- Guest drafts and recipient lookups/unlocks/replies go exclusively through server-side
-- service-role handlers after validating guest cookie, share_token, and hashed passcode.
drop policy if exists "birthday_letters_owner_all" on public.birthday_letters;
create policy "birthday_letters_owner_all" on public.birthday_letters
  for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id and guest_token_hash is null);

drop policy if exists "letter_photos_owner_all" on public.letter_photos;
create policy "letter_photos_owner_all" on public.letter_photos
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

drop policy if exists "letter_replies_owner_read" on public.letter_replies;
create policy "letter_replies_owner_read" on public.letter_replies
  for select
  using (
    exists (
      select 1 from public.birthday_letters l
      where l.id = letter_id and l.owner_id = auth.uid()
    )
  );

drop policy if exists "letter_replies_owner_delete" on public.letter_replies;
create policy "letter_replies_owner_delete" on public.letter_replies
  for delete
  using (
    exists (
      select 1 from public.birthday_letters l
      where l.id = letter_id and l.owner_id = auth.uid()
    )
  );

-- Private Storage bucket (NO public read policy; recipients receive only short-lived signed URLs)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'birthday-letter-photos',
  'birthday-letter-photos',
  false,
  1572864,
  array['image/webp', 'image/jpeg']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 1572864,
  allowed_mime_types = array['image/webp', 'image/jpeg'];
