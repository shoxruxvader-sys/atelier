# Atelier Launch Readiness — Engineering Decisions

Concise one-line log of key architectural, security, UX, privacy, and monitoring decisions made on `feat/launch-readiness`.

## 1. Auth & Password Reset
- Added a `"forgot"` mode (also reachable via `?mode=forgot`) in `/[locale]/auth/sign-in` calling `resetPasswordForEmail` with a locale-validated same-origin redirect to `/[locale]/auth/reset-password` and showing a neutral confirmation message to avoid account enumeration.
- Built `/[locale]/auth/reset-password` to accept PKCE (`?code=`), token-hash (`?token_hash=&type=recovery`), implicit hash (`#access_token=&refresh_token=`), and `PASSWORD_RECOVERY` auth-state events, stripping callback params via `history.replaceState` and signing out the temporary recovery session after `updateUser({ password })` so users sign in cleanly with their new password.
- Enforced 8–128 char new-password validation and confirmation matching via pure helper `src/lib/security/password-reset.ts` (preserving intentional whitespace) and documented Resend Custom SMTP (`smtp.resend.com:465`) setup in Uzbek in `docs/smtp-resend-guide.md`.

## 2. Security (Rate Limiting, Media Validation & Headers)
- Added `supabase/migrations/0006_launch_rate_limits.sql` with `public.api_rate_limits` (RLS enabled, revoked from `public`/`anon`/`authenticated`), atomic `public.consume_rate_limit` (`INSERT ... ON CONFLICT DO UPDATE` with window reset, `service_role`-only), and defense-in-depth `set search_path = public` pinning on `public.is_admin()`.
- Added async `consumeServerlessRateLimit` and `enforceDualRateLimit` to `src/lib/security/rate-limit.ts` while preserving all existing synchronous exports; falls back safely to an in-memory fixed-window limiter in dev/SQLite/tests or if migration `0006` has not yet been applied in Supabase.
- Enforced dual IP + actor (`userId` or truncated `guestTokenHash`) rate limits with HTTP `429` + `Retry-After` on `POST /api/v1/creations` (30/IP, 20/actor per 10m) and `POST /api/v1/creations/[id]/media` (60/IP, 30/actor per 10m).
- Added server-side magic-byte signature validation (`src/lib/security/media-validation.ts`) verifying PNG, JPEG, WebP, MP3 (ID3 + raw frame sync), M4A/MP4 (`ftyp`), AAC (ADTS), OGG (`OggS`), and WAV (`RIFF....WAVE`) against normalized MIME types and byte caps before saving media.
- Configured global security headers on `/(.*)` in `next.config.ts` (`Content-Security-Policy-Report-Only` allowing self, Next hydration, Supabase, Vercel Analytics, Sentry ingest, and `data:`/`blob:` media; `X-Frame-Options: DENY`; `X-Content-Type-Options: nosniff`; `Referrer-Policy`; `Strict-Transport-Security`; `Permissions-Policy`) while retaining `/assets` and `/fonts` immutable cache headers.

## 3. Admin Moderation & Full Catalog CRUD
- Admin moderation (`/api/v1/admin/creations`) never selects `creations.config`, `guest_token_hash`, or returns `password_hash`, and synchronizes `share_links.revoked_at`, `creations.status`, and linked `birthday_letters.status` on revoke/restore so both standard letters and birthday stories block/restore cleanly.
- Admin catalog `DELETE` routes (`/api/v1/admin/occasions`, `/collections`, `/assets`) enforce an archive-if-in-use policy via `decideCatalogRemoval` (checking FK columns and JSONB `creations.config` references) so referenced items soft-archive (`is_active=false` or `is_published=false`) while unused uploaded assets also clean up their `catalog-assets` storage object.
- Audited `supabase/policies/0002_rls_policies.sql` and `0003_protect_profile_role.sql`: confirmed non-admin users cannot bypass RLS to write catalog tables, self-escalate `profiles.role`, or revoke other users' `share_links`.
- Direct UUID asset serving (`GET /api/v1/assets/[id]`) serves archived (`is_active = false`) catalog rows while the catalog picker (`GET /api/v1/assets`) filters to `is_active = true`, preventing archived in-use assets from breaking already-published letters.

## 4. UX (Dynamic Wax Seals & Atelier Error Boundaries)
- Dynamic wax seals in `/[locale]/create/stationery` initialize immediately with legacy `seal0`–`seal7` (zero layout shift & offline fallback) and hydrate from `/api/v1/assets?category=seal` via `mergeSealCatalog` (`src/lib/catalog/seals.ts`), which preserves `seal0`–`seal7` when unseeded while respecting DB active/archived seals when seeded.
- Standardized seal image resolution across `StationeryPreview`, `LetterExperience`, `InvitationExperience`, and the passcode-protected gate in `/[locale]/l/[slug]` via `resolveSealImageUrl` / `resolveOptionalSealImageUrl` backed by `resolveAssetUrl` so both legacy `seal0`–`seal7` (`/assets/seals/*.webp`) and custom admin UUID seals (`/api/v1/assets/<uuid>`) render without changing envelope visuals.
- Added Atelier parchment/burgundy error boundaries (`/[locale]/not-found.tsx`, `src/app/not-found.tsx`, `/[locale]/error.tsx`, `src/app/global-error.tsx`) with inline SVG wax-seal emblems, zero PII/raw `error.message` display (only opaque `error.digest`), and optional dynamic `@sentry/nextjs` capture gated on `NEXT_PUBLIC_SENTRY_DSN`.

## 5. Privacy, SEO & Launch Checklist
- Private letter routes (`/[locale]/l/[slug]`) set `robots: noindex, nofollow, nocache` and `googleBot: noindex, nofollow, noimageindex` with static localized `uz`/`en`/`ru` `title`/`openGraph`/`twitter` metadata via `generateMetadata`, without querying the DB or echoing the slug.
- Removed the hardcoded GitHub Issues fallback (`DEFAULT_CONTACT_URL`) from legal pages; `LegalDocumentView` renders `mailto:` when `NEXT_PUBLIC_CONTACT_EMAIL` is valid and a neutral localized notice otherwise.
- Documented production launch steps and read-only (`SELECT`) SQL inspection queries for pre-launch draft cleanup in `docs/launch-checklist.md` (never auto-deleting production drafts).

## 6. Monitoring (Sentry & Vercel Analytics)
- Wired Sentry via standard Next.js 15 `src/instrumentation.ts`, `src/instrumentation-client.ts`, `sentry.server.config.ts`, and `sentry.edge.config.ts` without wrapping `next.config.ts` in `withSentryConfig` so local/CI builds remain fast and zero-network without `SENTRY_AUTH_TOKEN`.
- Used `@sentry/nextjs` v11 `dataCollection` (superseding `sendDefaultPii`) with all PII/cookies/headers/HTTP bodies/query params/DB data/stack-frame vars disabled, paired with zero-dependency scrubbers (`scrubMonitoringEvent`, `scrubMonitoringBreadcrumb`, `scrubMonitoringSpan`) that redact private letter text, credentials/tokens, and `/l/<slug>`, `/api/v1/public/letters/<slug>`, and `/api/v1/public/birthday/<token>` paths to `/l/[redacted]`.
- Guarded Sentry initialization, `onRequestError`, and `onRouterTransitionStart` behind valid DSN env vars (`SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN`) and gated Vercel Analytics (`<AnalyticsMount />`) behind `NEXT_PUBLIC_VERCEL_ANALYTICS_ENABLED=true` with `sanitizeAnalyticsUrl` stripping `/l/<slug>` slugs and recovery tokens.

## 7. Tooling & Quality Gates
- Added ESLint 9 flat config (`eslint.config.mjs`) with `eslint-config-next@^15.5.29` (`next/core-web-vitals`, `next/typescript`) and `@eslint/eslintrc` `FlatCompat` ignoring `reference/` and build artifacts so `npm run lint` runs non-interactively and exits 0.

## 8. Phase 2 — Schema 0007, Time Capsule & Draft Cleanup Cron
- Added `supabase/migrations/0007_growth_and_engagement.sql` (local only) with RLS-protected `public.wedding_rsvps`, `public.creation_replies`, `share_links.reveal_at`, and composite indexes, mirrored idempotently in SQLite `getDevDb()` with graceful pre-0007 fallback in Supabase queries.
- Enforced Time Capsule scheduling server-side across `GET /api/v1/public/letters/[slug]` (returning `{ protected: false, scheduled: true, revealAt, ... }` with zero `config`/body and `Cache-Control: private, no-store`), `POST /api/v1/public/letters/[slug]/unlock` (403 while locked), and `GET /api/v1/media/[id]` (403 for non-owners while locked), plus best-effort `'opened'` event logging on unlocked classic and birthday letters.
- Added `/api/cron/cleanup-drafts` (`GET`/`POST`) and `vercel.json` (`0 3 * * *`) gated by timing-safe `Bearer CRON_SECRET` (503 unset, 401 invalid), supporting `?dryRun=true` and `?days=45` clamped to a 14-day safety floor, deleting ONLY stale empty `status = 'draft'` rows with no share link after pruning `creation-media` and `birthday-letter-photos` storage objects.
- Deferred Item 10 (Payme/Click/Uzum monetization, `payment_orders` DDL, and `/pricing`) per user scope decision; `feat/growth-and-engagement` ships Items 1–9 only.

## 9. Phase 2 — Wedding Online RSVP, Classic Replies & Read Receipts
- Public Wedding RSVP (`POST /api/v1/public/letters/[slug]/rsvp`) and Classic Reply (`POST /api/v1/public/letters/[slug]/replies`) enforce `consumeServerlessRateLimit` (5 req / 10 min per IP+slug), reject revoked/expired/Time-Capsule-locked shares and un-unlocked passcode links, and restrict RSVPs to `occasion === 'wedding'`.
- Owner-only engagement reads (`GET /api/v1/creations/[id]/rsvps` and `/replies`) strictly enforce `resolveCreationActor` + `canAccessCreation` (401/403/404), and `GET /api/v1/creations` batches `openCount`/`lastOpenedAt`, `classicReplyCount`, and `rsvpSummary` with graceful fallback if migration `0007` is not yet applied.
- `/[locale]/my-creations` surfaces read-receipt badges, an expandable replies drawer (combining classic `creation_replies` and birthday `letter_replies`), and an expandable Wedding RSVP guest table with attending/maybe/declined totals.

## 10. Phase 2 — Google OAuth 1-Tap Sign-In
- Added Google OAuth sign-in (`signInWithOAuth({ provider: 'google' })`) on `/[locale]/auth/sign-in` (signin/signup modes, hidden only when `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false`) with localized provider-disabled and rate-limit error handling.
- Built `/[locale]/auth/callback` to exchange PKCE `?code=` (StrictMode-deduped, with active-session and implicit-hash fallback), strip callback params via `history.replaceState`, run best-effort `/api/v1/auth/claim-guest`, refresh session, and redirect via `getPostSignInRedirect`.
- Extracted `buildOAuthCallbackUrl` in `src/lib/security/oauth-helpers.ts` using `sanitizeNextPath` to enforce same-origin locale-normalized callbacks, prevent `/auth/callback` self-loops, and reject open-redirect `next` payloads; documented Google Cloud Console + Supabase setup in Uzbek in `docs/google-oauth-guide.md`.

## 11. Phase 2 — Recipient UI (Time Capsule Gate, Replies, Wedding RSVP Form & Viral CTA)
- Built `TimeCapsuleGate` (`src/components/recipient/TimeCapsuleGate.tsx`) + pure `decomposeCountdown` (`src/lib/recipient/engagement-helpers.ts`) to display sealed wax-seal countdowns for `scheduled: true` letters and trigger a single automatic refetch in `/[locale]/l/[slug]` when remaining time reaches zero.
- Added `LetterReplyCard` below opened classic letters (only when `shareSlug` is present and not in preview/demo mode) and `WeddingRsvpForm` exclusively inside the second scrolled `.inv-details-section` of `InvitationExperience` (preserving the 736x1308 first-screen collage untouched and normalizing `declined` `guestCount` to `1` to match server/DB bounds).
- Added a discreet `ViralCreateCta` component (`light` and `dark` variants linking to `/create`) across opened classic letters, wedding invitation details, and birthday photo-story final letters (suppressed inside creator preview modes).

## 12. Phase 2 — 3 Live Interactive Demos & Branded 1200x630 OpenGraph / Twitter Cards
- Added zero-sign-in interactive live demos at `/[locale]/demo/love` and `/[locale]/demo/birthday` (backed by static localized payloads in `src/lib/demo/sample-letters.ts` and exposed in `sitemap.ts` + `robots.ts`), paired with a below-the-fold 3-card `LiveDemosSection` on the homepage linking to `/demo/love`, `/demo/birthday`, and `/invitation`.
- Built bespoke 1200x630 burgundy/antique-gold/parchment `opengraph-image.tsx` and `twitter-image.tsx` routes under `src/app/[locale]/` and removed static image overrides from `src/app/[locale]/layout.tsx`; decoded the repo's self-hosted SIL OFL EB Garamond WOFF2 fonts into `public/fonts/eb-garamond-og-{latin,cyrillic}.ttf` so `uz`/`en`/`ru` OG & Twitter PNGs render 100% offline with zero Google Fonts fetches during `next build`.
