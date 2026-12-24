# Design Assets — Atelier Birthday Photo-Story & Vintage Player

## Burgundy Floral Vintage Player — Clean Plate Artwork

- **Route chosen:** **Primary Clean Plate** (Gemini image generation edit directly from the user's attached `576×1024` 9:16 oil-painting reference; fallback masked-original + impasto tile was not needed because all painted flowers, leaves, impasto brushstrokes, lighting, and dark burgundy glass panel were preserved cleanly with zero leftover UI).
- **Source reference:** User-provided 9:16 oil-painting of dark crimson roses and blush peonies framing a central burgundy glass music player (`576×1024`).
- **Generated intermediate clean plate:** `756×1344` JPEG (`732.9 KB`), verified visually to contain zero residual text, icons, borders, ornaments, divider lines, or timestamps inside the central panel.

### Exact Generation Prompt Used
> Edit the attached reference image (`576×1024`, 9:16).
>
> Task: Produce a CLEAN PLATE of this exact 9:16 oil-painting composition.
> Keep EVERY dark crimson rose, blush peony, olive-green leaf, impasto brush stroke, dramatic chiaroscuro lighting, dark burgundy-black canvas background, and the overall rounded dark burgundy glass panel surface in the center EXACTLY as they appear in the reference image.
> REMOVE completely all painted user-interface elements from inside and around the central panel:
> - Remove the top botanical ornament and the text "NOW PLAYING"
> - Remove the outer and inner thin antique-gold and dusty-rose rounded rectangular border lines and corner flourishes
> - Remove the horizontal gold divider line
> - Remove all 5 control icons (shuffle, previous, golden circular pause button, next, heart)
> - Remove the progress bar, golden slider knob, and timestamps "0:32" and "3:41"
>
> Fill the erased UI areas seamlessly with the same dark burgundy-black (#3B0D12 to #501116) smooth-to-lightly-brushed oil-painted glass surface that already exists inside the central display area, preserving the subtle dark impasto brushstrokes along the inner edges and corners where the petals overlap the glass panel.
> Maintain exact 9:16 portrait aspect ratio and exact framing/composition of every flower around the perimeter. Do NOT add any text, letters, numbers, logos, icons, borders, or new objects anywhere in the image.

### Exported Responsive WebP Assets (Lazy-Loaded on Player Open)

| File | Dimensions | File Size | Budget | Encoding |
| --- | --- | --- | --- | --- |
| `public/assets/birthday/player/floral-clean-736.webp` | `736×1308` | `119.9 KB` (`119,856 B`) | `≤ 350 KB` | Lanczos scale, `libwebp -quality 84 -compression_level 6` |
| `public/assets/birthday/player/floral-clean-1472.webp` | `1472×2616` | `189.1 KB` (`189,106 B`) | `≤ 700 KB` | Lanczos scale, `libwebp -quality 76 -compression_level 6` |

## Bundled Royalty-Free Placeholder Tracks (1–5 Track Playlist)

All 5 tracks are original polyphonic instrumental loops synthesized locally via Node PCM + `ffmpeg` (`48 kbps`, `44.1 kHz` mono MP3, lazy-loaded only after user tap; zero copyrighted downloads):

| Track Key | File | Duration | Size |
| --- | --- | --- | --- |
| `music-box-lullaby` | `public/assets/birthday/tracks/music-box-lullaby.mp3` | `0:24` | `144.4 KB` |
| `candlelight-piano` | `public/assets/birthday/tracks/candlelight-piano.mp3` | `0:24` | `144.4 KB` |
| `midnight-vinyl-waltz` | `public/assets/birthday/tracks/midnight-vinyl-waltz.mp3` | `0:24` | `144.4 KB` |
| `velvet-cello-nocturne` | `public/assets/birthday/tracks/velvet-cello-nocturne.mp3` | `0:28` | `164.5 KB` |
| `autumn-harp-reminiscence` | `public/assets/birthday/tracks/autumn-harp-reminiscence.mp3` | `0:32` | `187.9 KB` |

## Dark Persian Vintage Cassette (Additional Feature)

- **Role:** Purely additive creative atmosphere selectable optionally in the Birthday Creator Studio (`playerStyle: 'cassette'`, keeping `'floral'` as default) and accessible standalone at `/[locale]/tape`.
- **Source references:** User-uploaded 33s `720×1280` vertical video (`PFQ5Q7o25PCRzg.mp4`), smoky transparent cassette closeup, and dark burgundy antique Persian carpet photo.
- **Generated base photograph:** `756×1344` overhead photorealistic still (`vintage_cassette_persian_carpet`), zero brand names, zero modern UI, zero flowers, centered smoky plastic cassette with two symmetrical clear-spoke reels and aged beige top label (`A` side mark) resting on a dark crimson woven Persian carpet medallion.
- **Color-grading & exports:** Dark cinematic wine-red tone curve + soft dark outer vignette via `ffmpeg`:
  - `public/assets/birthday/cassette/persian-cassette-720.webp` — `720×1280`, `149.7 KB` (`153,276 B`, `≤ 350 KB`)
  - `public/assets/birthday/cassette/persian-cassette-1440.webp` — `1440×2560`, `241.1 KB` (`246,936 B`, `≤ 700 KB`)
  - Seamless 33-second `720×1280` 30fps looping analog video (`persian-cassette-33s.mp4`, `1.89 MB`, subtle temporal analog film grain + gentle exposure breathe, static stationary camera, exported to conversation artifacts).
