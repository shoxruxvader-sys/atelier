'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import './InvitationExperience.css';
import {
  DEFAULT_WEDDING_PLACEHOLDER_PHOTOS,
  type InvitationContent,
  type InvitationLocale,
} from '@/components/invitation/demoContent';
import {
  DEFAULT_WEDDING_ENVELOPE_COLOR,
  DEFAULT_WEDDING_FONT_ID,
  splitAddressTwoLines,
} from '@/lib/invitation/wedding-config';
import { isSafeHttpsUrl } from '@/lib/validation/creation';
import { resolveOptionalSealImageUrl } from '@/lib/catalog/seals';
import { WeddingRsvpForm } from '@/components/invitation/WeddingRsvpForm';
import { ViralCreateCta } from '@/components/recipient/ViralCreateCta';

const ARTBOARD_W = 736;
const ARTBOARD_H = 1308;
const SEQUENCE_DURATION_MS = 17200;

export type InvitationPreviewScene = 'envelope' | 'collage' | 'details';

export interface InvitationExperienceProps {
  content: InvitationContent;
  initialLanguage?: InvitationLocale;
  envelopeColor?: string;
  sealId?: string;
  fontId?: string;
  /**
   * 'envelope' = starts closed (tap to open -> 17s animation);
   * 'collage' = shows final collage immediately so live edits appear on every keystroke;
   * 'details' = shows collage + highlights scrolled details section.
   */
  previewScene?: InvitationPreviewScene | null;
  /** Incrementing this triggers a full 17s envelope + butterfly + collage replay. */
  replaySignal?: number;
  /** Hide top control bar (EN/UZ/RU + Music) when embedded in a compact wizard sidebar. */
  hideTopControls?: boolean;
  /** Hide the scrolled second details section (e.g., for compact sidebar or pure 736x1308 poster capture). */
  hideDetailsSection?: boolean;
  /** Published share slug (enables live RSVP submission to `/api/v1/public/letters/[slug]/rsvp`). */
  shareSlug?: string;
  /** Optional back-link slot rendered in the non-overlapping header bar. */
  backLink?: React.ReactNode;
  onReplay?: () => void;
}

function resolveFontVars(fontId?: string): { caps: string; script: string; serif: string } {
  switch (fontId) {
    case 'ebgaramond':
      return {
        caps: 'var(--font-eb-garamond), "EB Garamond", Georgia, serif',
        script: 'var(--font-eb-garamond), "EB Garamond", Georgia, serif',
        serif: 'var(--font-eb-garamond), "EB Garamond", Georgia, serif',
      };
    case 'cormorant':
      return {
        caps: 'var(--font-cormorant), "Cormorant Garamond", Georgia, serif',
        script: 'var(--font-cormorant), "Cormorant Garamond", Georgia, serif',
        serif: 'var(--font-cormorant), "Cormorant Garamond", Georgia, serif',
      };
    case 'marck':
      return {
        caps: 'var(--font-cormorant-sc), var(--font-cormorant), Georgia, serif',
        script: 'var(--font-marck), "Marck Script", var(--font-great-vibes), cursive',
        serif: 'var(--font-cormorant), "Cormorant Garamond", Georgia, serif',
      };
    case 'classic-script':
    default:
      return {
        caps: 'var(--font-cormorant-sc), var(--font-cormorant), Georgia, serif',
        script: 'var(--font-pinyon-script), "Pinyon Script", var(--font-great-vibes), cursive',
        serif: 'var(--font-cormorant), "Cormorant Garamond", Georgia, serif',
      };
  }
}

/** Auto-fit font size in artboard px so long UZ/RU names never truncate or overflow L4 card / L9 venue. */
function computeAutoFitFontSize(
  text: string,
  basePx: number,
  minPx: number,
  softCharLimit: number,
): number {
  const len = text.trim().length;
  if (len <= softCharLimit) return basePx;
  const ratio = softCharLimit / len;
  return Math.max(minPx, Math.round(basePx * Math.pow(ratio, 0.88)));
}

/**
 * Editorial Scrapbook Collage Wedding Invitation (736x1308 scaled 9:16 artboard).
 * - Preserves 0-2s diagonal embossed envelope + 2-4s butterfly reveal
 * - 4-17s choreographed collage entrance (L0 bg -> L2 silver frame -> L3 strip -> L4 card
 *   -> L1 heading -> L5 oval frame -> L6 vinyl -> L7 olive heart -> L8 bouquet -> L9 bottom text)
 * - Fixed 736x1308 coordinate space scaled uniformly via ResizeObserver (zero text reflow)
 * - Vinyl Play button controls real audio playback and spins vinyl only while playing
 * - Extra details (message, RSVP, contact, website, map link, Replay) live in a clean
 *   scrolled second section below the first 9:16 artboard so the poster stays unobstructed.
 */
export function InvitationExperience({
  content,
  initialLanguage,
  envelopeColor,
  sealId,
  fontId,
  previewScene = null,
  replaySignal,
  hideTopControls = false,
  hideDetailsSection = false,
  shareSlug,
  backLink,
  onReplay,
}: InvitationExperienceProps) {
  const availableLangs = Object.keys(content.languages) as InvitationLocale[];
  const fallbackLang: InvitationLocale = availableLangs.includes('en')
    ? 'en'
    : availableLangs[0] ?? 'en';
  const [lang, setLang] = useState<InvitationLocale>(
    initialLanguage && availableLangs.includes(initialLanguage)
      ? initialLanguage
      : content.defaultLanguage || fallbackLang,
  );

  // "idle" (envelope closed) | "playing" (0-17s choreography) | "finished" (final collage settled)
  const [status, setStatus] = useState<'idle' | 'playing' | 'finished'>(
    previewScene === 'collage' || previewScene === 'details' ? 'finished' : 'idle',
  );
  const [playCount, setPlayCount] = useState(0);

  // Uniform 736x1308 scale factor computed synchronously from container width
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const artboardRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);

  // Real audio element controlled by vinyl play button & top music toggle (never autoplays)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [musicOn, setMusicOn] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastReplaySignalRef = useRef<number | undefined>(replaySignal);

  useEffect(() => {
    const el = stageContainerRef.current;
    if (!el) return;
    const updateScale = () => {
      const width = el.getBoundingClientRect().width || el.clientWidth;
      if (width > 0) {
        const nextScale = width / ARTBOARD_W;
        if (artboardRef.current) {
          artboardRef.current.style.setProperty('--inv-scale', String(nextScale));
        }
        setScale(nextScale);
      }
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateScale);
      observer.observe(el);
    }
    return () => {
      window.removeEventListener('resize', updateScale);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (previewScene === 'collage' || previewScene === 'details') {
      if (timerRef.current) clearTimeout(timerRef.current);
      setStatus('finished');
    } else if (previewScene === 'envelope') {
      if (timerRef.current) clearTimeout(timerRef.current);
      setStatus('idle');
    }
  }, [previewScene]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // Keep musicOn strictly synchronized with real HTMLAudioElement play/pause/ended events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) {
      setMusicOn(false);
      return;
    }
    const onPlay = () => setMusicOn(true);
    const onPause = () => setMusicOn(false);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onPause);
    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onPause);
    };
  }, [content.musicUrl]);

  const startSequence = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setPlayCount((n) => n + 1);
    setStatus('playing');
    timerRef.current = setTimeout(() => {
      setStatus('finished');
    }, SEQUENCE_DURATION_MS);
  }, []);

  useEffect(() => {
    if (replaySignal !== undefined && replaySignal !== lastReplaySignalRef.current) {
      lastReplaySignalRef.current = replaySignal;
      startSequence();
    }
  }, [replaySignal, startSequence]);

  const handleReplay = () => {
    startSequence();
    if (typeof onReplay === 'function') {
      onReplay();
    }
  };

  const toggleMusic = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    try {
      await audio.play();
    } catch {
      setMusicOn(false);
    }
  };

  const copy = content.languages[lang] || content.languages[fallbackLang];
  const firstName = content.sampleNames.first || '';
  const secondName = content.sampleNames.second || '';
  const monogram = (content.monogram || firstName.charAt(0) || 'A').slice(0, 2).toUpperCase();
  const headingText = copy.invitedLine;
  const messageText = copy.gettingMarried;
  const heartDate = content.heartDate || '10.20.27';
  const dateText = copy.date ?? content.date;
  const timeText = copy.time ?? content.time;
  const venueName = copy.venueName ?? content.venueName;
  const venueAddress = copy.venueAddress ?? content.venueAddress;
  const [addrLine1, addrLine2] = splitAddressTwoLines(venueAddress);
  const rsvpDeadline = copy.rsvpDeadline ?? content.rsvpDeadline;
  const contactName = copy.contactName ?? content.contactName;
  const contactPhone = copy.contactPhone ?? content.contactPhone;
  const website = copy.website ?? content.website;
  const safeMapUrl =
    content.mapUrl && isSafeHttpsUrl(content.mapUrl) ? content.mapUrl : null;
  const mapLabel = copy.mapLinkLabel || 'View on map ↗';
  const hasMusic = Boolean(content.musicUrl && content.musicUrl.trim());

  const photos = content.photos ?? DEFAULT_WEDDING_PLACEHOLDER_PHOTOS;

  const rsvpByLine = rsvpDeadline
    ? (copy.rsvpByTemplate || 'BY {date} TO').replace('{date}', rsvpDeadline)
    : '';

  const validEnvelopeColor =
    envelopeColor && /^#[0-9A-Fa-f]{6}$/.test(envelopeColor)
      ? envelopeColor
      : DEFAULT_WEDDING_ENVELOPE_COLOR;
  const validSealId = sealId && /^[a-zA-Z0-9_-]+$/.test(sealId) ? sealId : null;
  const sealImageUrl = resolveOptionalSealImageUrl(validSealId);
  const resolvedFontId = fontId || DEFAULT_WEDDING_FONT_ID;
  const fontVars = resolveFontVars(resolvedFontId);

  const brideFontPx = computeAutoFitFontSize(firstName, 33, 15, 13);
  const groomFontPx = computeAutoFitFontSize(secondName, 33, 15, 13);
  const venueFontPx = computeAutoFitFontSize(venueName, 74, 38, 16);
  const headingFontPx = computeAutoFitFontSize(headingText, 26, 17, 22);
  const dateFontPx = computeAutoFitFontSize(dateText, 21, 15, 26);

  const stageStyle = {
    '--inv-envelope-color': validEnvelopeColor,
    '--inv-font-caps': fontVars.caps,
    '--inv-font-script': fontVars.script,
    '--inv-font-serif': fontVars.serif,
    '--inv-envelope-texture': 'url("/assets/invitation/envelope-texture.svg")',
    '--inv-scale': String(scale),
  } as React.CSSProperties;

  const rootClass = [
    'inv-root',
    resolvedFontId === 'ebgaramond' || resolvedFontId === 'cormorant'
      ? 'inv-font-italic-script'
      : '',
    status === 'playing' ? 'inv-is-playing' : '',
    status === 'finished' ? 'inv-is-finished' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const showClosedEnvelope = status === 'idle';
  const hasDetailsContent = Boolean(
    messageText || contactName || contactPhone || website || safeMapUrl || rsvpByLine,
  );

  return (
    <div
      className="inv-shell"
      data-testid="invitation-experience-shell"
      style={stageStyle}
    >
      {/* Optional audio element (never autoplays; controlled by vinyl play button or top toggle) */}
      {hasMusic ? (
        <audio ref={audioRef} src={content.musicUrl} loop preload="none" />
      ) : null}

      {/* Non-overlapping top bar (lives cleanly ABOVE the 736x1308 artboard) */}
      {!hideTopControls && (
        <header className="inv-bar" data-testid="invitation-top-bar">
          <div className="inv-bar-left">{backLink ?? null}</div>

          <div className="inv-bar-right">
            <div className="inv-lang-switch" role="group" aria-label="Language">
              {availableLangs.map((code) => (
                <button
                  key={code}
                  type="button"
                  className="inv-lang-btn"
                  aria-pressed={lang === code}
                  data-testid={`invitation-lang-${code}`}
                  onClick={() => setLang(code)}
                >
                  {content.languages[code]?.code || code.toUpperCase()}
                </button>
              ))}
            </div>

            {hasMusic ? (
              <button
                type="button"
                className="inv-icon-btn"
                aria-pressed={musicOn}
                data-testid="invitation-music-toggle"
                onClick={() => void toggleMusic()}
              >
                {musicOn ? copy.musicOn || 'Music On' : copy.musicOff || 'Music Off'}
              </button>
            ) : null}
          </div>
        </header>
      )}

      {/* First Screen: Fixed 736x1308 scaled 9:16 Editorial Scrapbook Collage Artboard */}
      <div
        ref={stageContainerRef}
        className={rootClass}
        data-testid="invitation-experience-root"
        data-status={status}
        data-lang={lang}
        data-envelope-color={validEnvelopeColor}
        data-seal-id={validSealId ?? 'default'}
        data-font-id={resolvedFontId}
      >
        <div
          ref={artboardRef}
          className="inv-artboard"
          key={playCount}
          style={{ width: ARTBOARD_W, height: ARTBOARD_H }}
        >
          {/* L0: Full-bleed 3D embossed dark burgundy rose backdrop */}
          <div className="inv-layer inv-l0-bg" aria-hidden="true">
            <img
              src="/assets/invitation/collage/bg.webp"
              alt=""
              width={736}
              height={1308}
              fetchPriority="high"
              decoding="async"
              className="inv-l0-img"
              draggable={false}
            />
          </div>

          {/* L1: Top heading ("PLEASE JOIN US") centered at (368, 94) */}
          <p
            className="inv-layer inv-l1-heading"
            data-testid="invitation-scene-intro"
            style={{ fontSize: `${headingFontPx}px` }}
          >
            {headingText}
          </p>

          {/* L2: Antique silver baroque frame (x262-505 visible, y150-882) */}
          <div className="inv-layer inv-l2-silver" aria-hidden="true">
            {status !== 'idle' ? (
              <img
                src="/assets/invitation/collage/frame-silver.webp"
                alt=""
                width={680}
                height={1152}
                decoding="async"
                className="inv-fill-img"
                draggable={false}
              />
            ) : null}
          </div>

          {/* L3: Vintage photo booth strip (x131-298, y217-580, rotate -6deg) with 3 grayscale photos */}
          <div className="inv-layer inv-l3-strip" data-testid="invitation-photo-strip">
            <div className="inv-strip-win inv-strip-win-1">
              {status !== 'idle' ? (
                <img src={photos.strip1} alt="" decoding="async" className="inv-photo-bw" draggable={false} />
              ) : null}
            </div>
            <div className="inv-strip-win inv-strip-win-2">
              {status !== 'idle' ? (
                <img src={photos.strip2} alt="" decoding="async" className="inv-photo-bw" draggable={false} />
              ) : null}
            </div>
            <div className="inv-strip-win inv-strip-win-3">
              {status !== 'idle' ? (
                <img src={photos.strip3} alt="" decoding="async" className="inv-photo-bw" draggable={false} />
              ) : null}
            </div>
            {status !== 'idle' ? (
              <img
                src="/assets/invitation/collage/strip.webp"
                alt=""
                width={270}
                height={820}
                decoding="async"
                className="inv-strip-overlay"
                draggable={false}
              />
            ) : null}
          </div>

          {/* L4: Notched ivory blind-embossed calla lily invitation card (rotate +4deg) */}
          <div className="inv-layer inv-l4-card" data-testid="invitation-scene-names">
            {status !== 'idle' ? (
              <img
                src="/assets/invitation/collage/card.webp"
                alt=""
                width={624}
                height={820}
                decoding="async"
                className="inv-fill-img"
                draggable={false}
              />
            ) : null}
            <div className="inv-card-content">
              <div className="inv-monogram" aria-hidden="true">
                <span className="inv-monogram-letter">{monogram}</span>
              </div>
              <p className="inv-save-the-date">{copy.saveTheDate || 'SAVE THE DATE'}</p>
              <p
                className="inv-couple-name inv-couple-bride"
                style={{ fontSize: `${brideFontPx}px` }}
              >
                {firstName}
              </p>
              {firstName && secondName ? (
                <p className="inv-couple-and">{copy.andWord || 'AND'}</p>
              ) : null}
              <p
                className="inv-couple-name inv-couple-groom"
                style={{ fontSize: `${groomFontPx}px` }}
              >
                {secondName}
              </p>
            </div>
          </div>

          {/* L6: Glossy black vinyl record (center 457,694; d=204) tucked under L5 left edge */}
          <div className="inv-layer inv-l6-vinyl" data-testid="invitation-vinyl-layer">
            <div
              className={`inv-vinyl-disc ${musicOn ? 'inv-vinyl-spinning' : ''}`}
              data-playing={musicOn ? 'true' : 'false'}
            >
              <div className="inv-vinyl-photo-mask">
                {status !== 'idle' ? (
                  <img src={photos.vinyl} alt="" decoding="async" className="inv-photo-bw" draggable={false} />
                ) : null}
              </div>
              {status !== 'idle' ? (
                <img
                  src="/assets/invitation/collage/vinyl.webp"
                  alt=""
                  width={420}
                  height={420}
                  decoding="async"
                  className="inv-vinyl-ring"
                  draggable={false}
                />
              ) : null}
            </div>

            {hasMusic ? (
              <button
                type="button"
                className="inv-vinyl-play-btn"
                data-testid="invitation-vinyl-play"
                aria-label={musicOn ? copy.musicOff || 'Pause music' : copy.musicOn || 'Play music'}
                aria-pressed={musicOn}
                onClick={() => void toggleMusic()}
              >
                {musicOn ? (
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                    <rect x="2.5" y="2" width="3.2" height="10" rx="0.8" />
                    <rect x="8.3" y="2" width="3.2" height="10" rx="0.8" />
                  </svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                    <path d="M4 2.2 L11.8 7 L4 11.8 Z" />
                  </svg>
                )}
              </button>
            ) : null}
          </div>

          {/* L5: White plaster floral oval frame (x76-386, y518-868) with color photo */}
          <div className="inv-layer inv-l5-oval" data-testid="invitation-oval-frame">
            <div className="inv-oval-photo-mask">
              {status !== 'idle' ? (
                <img src={photos.oval} alt="" decoding="async" className="inv-photo-color" draggable={false} />
              ) : null}
            </div>
            {status !== 'idle' ? (
              <img
                src="/assets/invitation/collage/frame-oval.webp"
                alt=""
                width={660}
                height={748}
                decoding="async"
                className="inv-oval-overlay"
                draggable={false}
              />
            ) : null}
          </div>

          {/* L7: Olive scalloped lace fabric heart (x431-620, y491-663) with MM.DD.YY */}
          <div className="inv-layer inv-l7-heart" data-testid="invitation-heart-date">
            {status !== 'idle' ? (
              <img
                src="/assets/invitation/collage/heart.webp"
                alt=""
                width={420}
                height={378}
                decoding="async"
                className="inv-fill-img"
                draggable={false}
              />
            ) : null}
            <span className="inv-heart-date-text">{heartDate}</span>
          </div>

          {/* L8: Cascading floral bouquet (x505-637, y605-935) */}
          <div className="inv-layer inv-l8-bouquet" aria-hidden="true">
            {status !== 'idle' ? (
              <img
                src="/assets/invitation/collage/bouquet.webp"
                alt=""
                width={324}
                height={740}
                decoding="async"
                className="inv-fill-img"
                draggable={false}
              />
            ) : null}
          </div>

          {/* L9: Bottom centered cream typography (Date, Venue, 2-line Address, Time) */}
          <div className="inv-layer inv-l9-bottom" data-testid="invitation-scene-date">
            {dateText ? (
              <p className="inv-l9-date" style={{ fontSize: `${dateFontPx}px` }}>
                {dateText}
              </p>
            ) : null}
            {venueName ? (
              <h2 className="inv-l9-venue" style={{ fontSize: `${venueFontPx}px` }}>
                {venueName}
              </h2>
            ) : null}
            {addrLine1 ? <p className="inv-l9-addr inv-l9-addr-1">{addrLine1}</p> : null}
            {addrLine2 ? <p className="inv-l9-addr inv-l9-addr-2">{addrLine2}</p> : null}
            {timeText ? <p className="inv-l9-time">{timeText}</p> : null}
          </div>

          {/* Butterfly reveal (2-4 s) */}
          <div className="inv-butterfly-wrap" aria-hidden="true">
            <img
              src="/assets/invitation/butterfly.svg"
              alt=""
              className="inv-butterfly-img"
              draggable={false}
            />
          </div>

          {/* Closed embossed diagonal envelope (0-2 s opening) */}
          <div
            className={`inv-envelope ${showClosedEnvelope ? 'inv-is-idle' : ''}`}
            aria-hidden={!showClosedEnvelope}
          >
            <div className="inv-flap inv-flap-left" />
            <div className="inv-flap inv-flap-right" />
          </div>

          {/* Tap to open trigger */}
          {showClosedEnvelope ? (
            <button
              type="button"
              className="inv-open-trigger"
              data-testid="invitation-open-trigger"
              onClick={startSequence}
            >
              <span
                className={`inv-seal ${sealImageUrl ? 'inv-seal--image' : ''}`}
                aria-hidden="true"
              >
                {sealImageUrl ? (
                  <img
                    src={sealImageUrl}
                    alt=""
                    className="inv-seal-img"
                    draggable={false}
                  />
                ) : (
                  '&'
                )}
              </span>
              <span className="inv-open-label">{copy.tapToOpen}</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Second Scrolled Section (below the 9:16 artboard — keeps first screen 100% pure) */}
      {!hideDetailsSection && (hasDetailsContent || Boolean(shareSlug)) && (
        <section
          className="inv-details-section"
          data-testid="invitation-scene-rsvp"
          aria-label={copy.detailsHeading || 'RSVP & Details'}
        >
          <div className="inv-details-inner">
            <div className="inv-details-ornament" aria-hidden="true">
              <span className="inv-details-line" />
              <span className="inv-details-diamond">✦</span>
              <span className="inv-details-line" />
            </div>

            {messageText ? <p className="inv-details-message">{messageText}</p> : null}

            <div className="inv-details-rsvp">
              <p className="inv-details-rsvp-script">{copy.rsvpScript}</p>
              <h3 className="inv-details-rsvp-title">{copy.rsvpTitle}</h3>
              {rsvpByLine ? <p className="inv-details-caps">{rsvpByLine}</p> : null}
              {contactName ? <p className="inv-details-contact">{contactName}</p> : null}
              {contactPhone ? <p className="inv-details-contact">{contactPhone}</p> : null}
              {website ? <p className="inv-details-website">{website}</p> : null}
            </div>

            <div className="inv-details-actions">
              {safeMapUrl ? (
                <a
                  href={safeMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="invitation-map-link"
                  className="inv-details-btn inv-details-btn--primary"
                >
                  {mapLabel}
                </a>
              ) : null}

              <button
                type="button"
                data-testid="invitation-replay-btn"
                onClick={handleReplay}
                className="inv-details-btn"
              >
                ↺ {copy.replay}
              </button>
            </div>

            <WeddingRsvpForm shareSlug={shareSlug} />

            <ViralCreateCta variant="dark" className="mt-6" />
          </div>
        </section>
      )}
    </div>
  );
}

export default InvitationExperience;
