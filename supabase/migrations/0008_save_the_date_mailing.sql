-- Atelier Save the Date: Mailing Address support on Wedding RSVPs
-- Local migration file — apply manually to production Supabase after user approval.
-- Safe additive migration: preserves existing wedding_rsvps rows and owner-only RLS policies.

alter table public.wedding_rsvps
  add column if not exists mailing_address text not null default ''
  check (char_length(mailing_address) <= 300);
