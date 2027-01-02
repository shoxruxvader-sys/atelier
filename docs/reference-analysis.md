# Reference Analysis: Mystify (`Mystify-main.zip`) → Atelier Adaptation

> **Status:** Step 1 complete — analysis only, **no app code changed yet**. Waiting for approval before building MVP.  
> **Source inspected:** `Mystify-main.zip` (`docs/images/{home,lyrics,themes}.webp`, `vendor/rust-glass/src/{animation,material,theme}.rs`, `vendor/rust-glass/src/widgets/press.rs`, `themes/*.css`, `README.md`, `LICENSE`).  
> **License:** **MIT License** (`Copyright (c) 2026 Rustify contributors / Mystify contributors`).  
> *Excluded third-party assets (NOT reused):* Spotify logos/branding, PlayPlay resources (`CC BY-NC-SA 4.0`), lyrics reading dictionaries, Google Cast sign-in, and any Rust/wgpu binaries. We rebuild CSS/TS motion and material techniques from scratch inside Atelier's existing Next.js + Tailwind stack with zero new dependencies.

---

## 1. Design Language

### Layout
- **Floating layered shells:** Rounded translucent panes (`sidebar` + `main stage` + floating bottom `now-playing` pill) hovering over a soft color-washed backdrop rather than rigid full-bleed boxes.
- **Persistent pill navigation & filter chips:** Capsule-shaped tabs (`All`, `Music`, `Podcasts`) and segmented controls with smooth active pill transitions.
- **Focus-mode reading surface (`lyrics.webp`):** Full-height ambient wash behind large, high-contrast centered lines where inactive lines dim smoothly so the eye locks onto the active thought.
- **Grid rhythm (`themes.webp`):** Clean theme preview cards with miniature wireframe mockups showing palette/surface contrast at a glance.

### Colors & Optical Surfaces (`theme.rs` & `material.rs`)
- **Surface-aware contrast:** Text, secondary, tertiary, fill, and hairline tokens adapt continuously to backdrop darkness (`Surface::Glass { dark: 0..1 }`):
  - Primary text: `gray(0.04)` → `gray(0.99)`
  - Secondary text: `black(0.52)` → `white(0.62)`
  - Tertiary / hint: `black(0.30)` → `white(0.36)`
  - Fill / hover well: `black(0.085)` → `white(0.13)`
  - Separator line: `black(0.10)` → `white(0.14)`
- **Liquid Glass optical parameters (`Material::REGULAR`):**
  - Subtle backdrop blur (calibrated in web CSS as lightweight `blur(10–14px)` on *small* floating pills/bars only — NOT large full-screen panels, preserving mobile 60 FPS).
  - Specular rim highlight (`rim: 0.75`, `rim_width: 0.8`, `rim_base: 0.34`) → crisp `1px` top/outer inner highlight (`inset 0 1px 0 rgba(255,245,232,0.28)`).
  - Inner subtle glow (`inner_glow: 0.16`) & thin dark outer edge (`dark_edge: 0.22`).
  - Color-tinted drop shadow (`shadow: 0.16`, `shadow_radius: 16`, `shadow_y: 6`, `shadow_tint: 0.35`).
- **How this maps to Atelier (no dark Spotify look):** Keep Atelier's signature **ivory parchment (`#F4ECDD`), deep velvet burgundy (`#3C0B0E`–`#662222`), blush (`#F0B8A8`), and antique gold (`#C9935A` / `#B79A62`)**. Apply Mystify's *rim-light + soft inner glow + tinted shadow* formula to Atelier's floating pills, audio controls, and modal chrome.

### Typography
- Mystify uses compact, clean geometric UI scales (`control_height: 36px`, `spacing: 10px`, `body_size: 14px`, `caption_size: 12px`, `title_size: 24px`).
- **Keep Atelier's fonts:** `Cormorant Garamond` / `EB Garamond`, `Pinyon Script` / `Great Vibes`, and `Montserrat` — never replace with Spotify/Inter-only chrome. Apply Mystify's *clear size/opacity hierarchy* (primary → secondary → tertiary) and `tabular-nums` discipline.

### Spacing & Corner Geometry
- Continuous-curve ("squircle") feel using soft radii (`16–22px` cards, `9999px` capsules for tabs/pills/buttons).
- Generous breathing room inside active reading surfaces; compact, even `10–12px` gaps inside toolbars and chip rows.

---

## 2. Motion & Physics (`animation.rs` & `widgets/press.rs`)

Mystify uses damped harmonic springs everywhere so motions stay interruptible and never jump:

| Token | Response | Damping | Web CSS Equivalent | Trigger / Usage |
| --- | --- | --- | --- | --- |
| `Tuning::SNAP` | `0.22s` | `1.00` (no overshoot) | `cubic-bezier(0.2, 0.8, 0.2, 1)` `200ms` | Color, opacity, hover fills, active pill tint |
| `Tuning::SMOOTH` | `0.38s` | `0.86` (gentle settle) | `cubic-bezier(0.22, 1, 0.36, 1)` `360ms` | Position, size, tab indicator glide, panel reveal |
| `Tuning::PRESS` | `0.36s` | `0.62` (tactile bounce) | `cubic-bezier(0.34, 1.4, 0.64, 1)` `260ms` | Button/sticker press lift, release settle |
| `Tuning::BOUNCY` | `0.48s` | `0.68` (clear wobble) | `cubic-bezier(0.34, 1.56, 0.64, 1)` `420ms` | Menus, popovers, wax seal tap nudge |

### Signature Interactions
1. **Rubber-band press & pointer-follow glow (`PressEffect`):**
   - While pressed (`active`), surface grows subtly (`min(size.y * 0.16, 7px)`) and stretches slightly toward the pointer (`rubber_band(d, limit)` clamped `8–18px`).
   - A soft radial light (`glow`) appears **at the exact tap/click point** (`0.16s` snap in, `0.55s` fade out after release).
   - Release settles softly with no jittery label shake (`scale >= 1.0` at rest).
2. **Liquid active pill (`SpringRect`):**
   - Center and size glide independently on segmented controls (`Konvert / Tabrik / Matn`, `Hozir / Yangi yil / Boshqa vaqt`, `uz / ru / en`).
3. **Reading line focus (`lyrics.webp`):**
   - Inactive paragraphs soften in opacity while the active/in-view paragraph illuminates subtly; zero layout shift (only `opacity` and `transform`).
4. **Reduced motion (`theme.reduce_motion`):**
   - Disables bouncy overshoot, stretch, parallax, and ambient glow movement; keeps fast calm opacity fades.

*(All web implementations use **only `transform`, `opacity`, and `filter`** — 60 FPS GPU-composited on mobile.)*

---

## 3. User Flow

| Pattern | How Mystify Handles It | Atelier Adaptation |
| --- | --- | --- |
| **Navigation & Switching** | Instant pill-tab switches with floating indicator and keyboard shortcuts (`Esc` closes overlay) | Smooth sliding pill on wizard scene switcher & publish time selector; keep all existing URL routes & steps |
| **Tap Feedback** | Immediate pointer-down glow + subtle lift, duplicate-click protection on actions (`~20ms` audio crossfade feel) | Tactile `PressEffect` glow/lift on primary CTAs, occasion stickers, and floating audio pill |
| **Floating Media Bar** | Compact bottom translucent pill with track meta, play/pause, progress scrubber | Floating rim-lit glass audio pill on letter reader pages (reuses existing signed audio URLs, no Spotify integration) |
| **Loading States** | Smooth cached skeleton/fallback frames; graceful offline/backoff handling | Keep Atelier's existing `"Ochilmoqda…"` + retry states, styled with soft glass surface |
| **Empty States** | Friendly single-line prompt with clear primary action | Keep Atelier's localized `uz/ru/en` empty states and wizard fallback hints |

---

## 4. Adopt vs. Skip Table

| Item from Mystify | Decision | Reason | Atelier File(s) Affected |
| --- | --- | --- | --- |
| **Damped spring CSS tokens (`SNAP`, `SMOOTH`, `PRESS`, `BOUNCY`)** | **ADOPT (MVP)** | Makes every button, sticker, and pill feel crisp, responsive, and unified with zero JS overhead | `src/styles/tokens.css`, `src/app/globals.css` |
| **Tactile press-lift + tap-point radial glow (`PressEffect`)** | **ADOPT (MVP)** | Immediately elevates perceived craft on mobile & desktop; pure `transform`/`opacity`, `prefers-reduced-motion` safe | `src/components/ui/TactileGlass.css` (new tiny CSS utility or `globals.css`) + wire onto `WizardChrome` / `NewYearLivePreview` / primary CTAs |
| **Optical rim-lit floating pill (`Material::REGULAR`)** | **ADOPT (MVP)** | Adapted to burgundy/gold/ivory palette for floating audio bar & scene-switcher pills (small surfaces only to keep mobile 60 FPS) | `src/app/globals.css`, `src/components/newyear/NewYearLetter.css`, `src/components/newyear/NewYearLivePreview.tsx` |
| **Sliding active-tab pill indicator (`SpringRect` feel)** | **ADOPT (MVP)** | Smooth polish on `Konvert / Tabrik / Matn` preview tabs and `Qachon ochilsin?` publish picker | `src/components/newyear/NewYearLivePreview.tsx`, `src/app/[locale]/create/publish/page.tsx` |
| **Focus-dim reading mode (gentle opacity focus on letter paragraphs)** | **ADOPT (MVP)** | Brings `lyrics.webp`'s calm focus feel into long letters (`Ekran D` / classic letter body) | `src/components/newyear/NewYearLetter.css` |
| **Miniature wireframe theme preview cards (`themes.webp`)** | **ADOPT (Phase 2)** | Nice enhancement for Collections / Theme picker later; keep existing wizard stable for MVP | `src/app/[locale]/create/design/page.tsx` (later) |
| **Dark Spotify color palette & branding** | **SKIP** | Atelier must keep its vintage burgundy/ivory/gold identity, not become a Spotify clone | — |
| **Rust / `wgpu` / WGSL shaders / Electron** | **SKIP** | Wrong runtime; CSS `backdrop-filter` + `transform`/`opacity` covers web 60 FPS cleanly | — |
| **Audio engine, EQ, FFT, Sonos/Cast, Spotify OAuth, lyrics sync** | **SKIP** | Out of scope for a digital letter app | — |
| **Bundled non-MIT resources (PlayPlay, dictionaries)** | **SKIP** | License / scope exclusion | — |

---

## 5. Proposed MVP Scope (Zero new packages, zero DB changes)

1. Add Mystify-inspired spring easing tokens + optical glass rim/shadow utilities (adapted to Atelier's ivory/burgundy/gold palette) in `src/styles/tokens.css` & `src/app/globals.css`.
2. Add lightweight `TactilePress` (CSS + optional tiny pointer-coord hook for radial tap glow, disabled under `prefers-reduced-motion`) to primary buttons, occasion stickers, and floating pills.
3. Upgrade the `NewYearLivePreview` scene tabs (`Konvert / Tabrik / Matn`) and `publish/page.tsx` 3-option time picker (`Hozir / Yangi yil / Boshqa vaqt`) with a smooth sliding active pill indicator.
4. Apply subtle rim-lit glass styling to the New Year floating audio pill & action buttons + calm focus-dim readability on letter paragraphs in `NewYearLetter.css`.
5. Keep **all existing creation steps, publishing, `uz/ru/en` translations, Supabase schema/RLS, and shared links** completely unchanged.
6. Verify side-by-side screenshots at **390px** and **desktop** against the reference, confirm an existing letter still opens cleanly, and **wait for your approval before deploying**.
