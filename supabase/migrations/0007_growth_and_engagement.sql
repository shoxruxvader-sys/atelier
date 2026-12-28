-- Atelier Phase 2: Growth & Engagement Suite (Items 1–9)
-- Local migration file — apply manually to production Supabase when ready.
-- Safe additive migration: preserves all existing tables and migrations 0001-0006.

-- =============================================================================
-- 1. Wedding Online RSVP responses
-- =============================================================================
create table if not exists public.wedding_rsvps (
  id uuid primary key default gen_random_uuid(),
  creation_id uuid not null references public.creations(id) on delete cascade,
  guest_name text not null check (char_length(trim(guest_name)) between 1 and 80),
  attendance text not null check (attendance in ('attending', 'declined', 'maybe')),
  guest_count integer not null default 1 check (guest_count between 1 and 20),
  note text not null default '' check (char_length(note) <= 400),
  created_at timestamptz not null default now()
);

alter table public.wedding_rsvps enable row level security;

-- Owner reads and deletes RSVPs on their own creations; public inserts go strictly
-- through validated, rate-limited server API routes using service_role.
drop policy if exists "wedding_rsvps_owner_select" on public.wedding_rsvps;
create policy "wedding_rsvps_owner_select" on public.wedding_rsvps
  for select using (
    exists (
      select 1 from public.creations c
      where c.id = creation_id and c.owner_id = auth.uid()
    )
  );

drop policy if exists "wedding_rsvps_owner_delete" on public.wedding_rsvps;
create policy "wedding_rsvps_owner_delete" on public.wedding_rsvps
  for delete using (
    exists (
      select 1 from public.creations c
      where c.id = creation_id and c.owner_id = auth.uid()
    )
  );

-- =============================================================================
-- 2. Classic Letter Replies
-- =============================================================================
create table if not exists public.creation_replies (
  id uuid primary key default gen_random_uuid(),
  creation_id uuid not null references public.creations(id) on delete cascade,
  sender_label text check (sender_label is null or char_length(sender_label) <= 80),
  message text not null check (char_length(trim(message)) between 1 and 1000),
  created_at timestamptz not null default now()
);

alter table public.creation_replies enable row level security;

-- Owner reads and deletes replies on their own creations; public inserts go strictly
-- through validated, rate-limited server API routes using service_role.
drop policy if exists "creation_replies_owner_select" on public.creation_replies;
create policy "creation_replies_owner_select" on public.creation_replies
  for select using (
    exists (
      select 1 from public.creations c
      where c.id = creation_id and c.owner_id = auth.uid()
    )
  );

drop policy if exists "creation_replies_owner_delete" on public.creation_replies;
create policy "creation_replies_owner_delete" on public.creation_replies
  for delete using (
    exists (
      select 1 from public.creations c
      where c.id = creation_id and c.owner_id = auth.uid()
    )
  );

-- =============================================================================
-- 3. Time Capsule scheduled reveal timestamp on share_links
-- =============================================================================
alter table public.share_links
  add column if not exists reveal_at timestamptz;

-- =============================================================================
-- 4. Indexes for Engagement, Read Receipts & Cleanup Cron
-- =============================================================================
create index if not exists idx_wedding_rsvps_creation_created
  on public.wedding_rsvps (creation_id, created_at desc);

create index if not exists idx_creation_replies_creation_created
  on public.creation_replies (creation_id, created_at desc);

create index if not exists idx_creation_events_creation_type
  on public.creation_events (creation_id, event_type);

create index if not exists idx_creations_status_updated
  on public.creations (status, updated_at);
