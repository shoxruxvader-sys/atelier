-- Atelier MVP Initial Schema (Blueprint Section 8.2)
create extension if not exists "pgcrypto";

-- Updated-at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  preferred_locale text not null default 'uz' check (preferred_locale in ('en', 'uz', 'ru')),
  role text not null default 'customer' check (
    role in ('customer', 'super_admin', 'content_manager', 'support_agent', 'moderator')
  ),
  created_at timestamptz not null default now()
);

-- 2. Occasions
create table if not exists public.occasions (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title_i18n jsonb not null,
  description_i18n jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  sort_order integer not null default 0
);

-- 3. Assets (created before collections/templates so foreign keys resolve cleanly)
create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (
    category in ('flower', 'paper', 'envelope', 'stamp', 'seal', 'decoration', 'background', 'thumbnail')
  ),
  storage_path text not null,
  thumbnail_path text,
  mime_type text not null,
  metadata jsonb not null default '{}'::jsonb,
  license_info jsonb not null default '{}'::jsonb,
  is_premium boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. Design collections
create table if not exists public.design_collections (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title_i18n jsonb not null,
  description_i18n jsonb not null default '{}'::jsonb,
  occasion_id uuid references public.occasions(id) on delete set null,
  cover_asset_id uuid references public.assets(id) on delete set null,
  is_premium boolean not null default false,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

-- 5. Templates
create table if not exists public.design_templates (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid references public.design_collections(id) on delete set null,
  slug text unique not null,
  title_i18n jsonb not null default '{}'::jsonb,
  preview_asset_id uuid references public.assets(id) on delete set null,
  config jsonb not null default '{}'::jsonb,
  is_published boolean not null default false
);

-- 6. Creations
create table if not exists public.creations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  guest_token_hash text,
  type text not null default 'letter' check (type in ('letter')),
  occasion_id uuid references public.occasions(id) on delete set null,
  template_id uuid references public.design_templates(id) on delete set null,
  title text,
  locale text not null default 'uz' check (locale in ('en', 'uz', 'ru')),
  config jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'published', 'unpublished')),
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint creations_exclusive_owner_check
    check (
      (owner_id is not null and guest_token_hash is null)
      or (owner_id is null and guest_token_hash is not null)
    )
);

create trigger trg_creations_updated_at
  before update on public.creations
  for each row execute function public.set_updated_at();

-- 7. Creation media
create table if not exists public.creation_media (
  id uuid primary key default gen_random_uuid(),
  creation_id uuid not null references public.creations(id) on delete cascade,
  storage_path text not null,
  media_type text not null check (media_type in ('image', 'audio')),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  created_at timestamptz not null default now()
);

-- 8. Share links
create table if not exists public.share_links (
  id uuid primary key default gen_random_uuid(),
  creation_id uuid not null unique references public.creations(id) on delete cascade,
  slug text unique not null,
  password_hash text,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- 9. Analytics events (never store letter body or passwords)
create table if not exists public.creation_events (
  id uuid primary key default gen_random_uuid(),
  creation_id uuid not null references public.creations(id) on delete cascade,
  event_type text not null check (event_type in ('created', 'published', 'opened', 'unlocked', 'music_played')),
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_occasions_active_sort on public.occasions(is_active, sort_order);
create index if not exists idx_collections_published on public.design_collections(is_published, occasion_id);
create index if not exists idx_assets_category_active on public.assets(category, is_active);
create index if not exists idx_templates_collection_pub on public.design_templates(collection_id, is_published);
create index if not exists idx_creations_owner on public.creations(owner_id, status);
create index if not exists idx_creations_guest_hash on public.creations(guest_token_hash) where guest_token_hash is not null;
create index if not exists idx_share_links_slug on public.share_links(slug);
create index if not exists idx_creation_media_creation on public.creation_media(creation_id);
create index if not exists idx_creation_events_creation on public.creation_events(creation_id, created_at);
