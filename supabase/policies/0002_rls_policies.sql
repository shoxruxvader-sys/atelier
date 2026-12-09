-- Row Level Security Policies for Atelier

alter table public.profiles enable row level security;
alter table public.occasions enable row level security;
alter table public.assets enable row level security;
alter table public.design_collections enable row level security;
alter table public.design_templates enable row level security;
alter table public.creations enable row level security;
alter table public.creation_media enable row level security;
alter table public.share_links enable row level security;
alter table public.creation_events enable row level security;

-- Helper: check if current authenticated user is an admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('super_admin', 'content_manager', 'support_agent', 'moderator')
  );
$$;

-- Profiles: users read/update own profile; admins read all
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id or public.is_admin());
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Public catalog: read-only for active/published items; admins manage all
create policy "occasions_public_read" on public.occasions
  for select using (is_active = true or public.is_admin());
create policy "occasions_admin_all" on public.occasions
  for all using (public.is_admin()) with check (public.is_admin());

create policy "assets_public_read" on public.assets
  for select using (is_active = true or public.is_admin());
create policy "assets_admin_all" on public.assets
  for all using (public.is_admin()) with check (public.is_admin());

create policy "collections_public_read" on public.design_collections
  for select using (is_published = true or public.is_admin());
create policy "collections_admin_all" on public.design_collections
  for all using (public.is_admin()) with check (public.is_admin());

create policy "templates_public_read" on public.design_templates
  for select using (is_published = true or public.is_admin());
create policy "templates_admin_all" on public.design_templates
  for all using (public.is_admin()) with check (public.is_admin());

-- Creations: authenticated owners manage their own; guest creations are accessed via server-side service role after guest token verification
create policy "creations_owner_select" on public.creations
  for select using (auth.uid() = owner_id);
create policy "creations_owner_insert" on public.creations
  for insert with check (auth.uid() = owner_id and guest_token_hash is null);
create policy "creations_owner_update" on public.creations
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "creations_owner_delete" on public.creations
  for delete using (auth.uid() = owner_id);

-- Creation media: owner-only via parent creation
create policy "creation_media_owner_all" on public.creation_media
  for all using (
    exists (
      select 1 from public.creations c
      where c.id = creation_id and c.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.creations c
      where c.id = creation_id and c.owner_id = auth.uid()
    )
  );

-- Share links: owner manages own share links; public recipient access goes through server-side unlock/lookup handlers
create policy "share_links_owner_all" on public.share_links
  for all using (
    exists (
      select 1 from public.creations c
      where c.id = creation_id and c.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.creations c
      where c.id = creation_id and c.owner_id = auth.uid()
    )
  );
