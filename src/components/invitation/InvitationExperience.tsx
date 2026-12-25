'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import './InvitationExperience.css';
import type {
  InvitationContent,
  InvitationLocale,
} from '@/components/invitation/demoContent';
import { isSafeHttpsUrl } from '@/lib/validation/creation';

const SEQUENCE_DURATION_MS = 24000;

export type InvitationPreviewScene = 'envelope' | 'intro' | 'names' | 'date' | 'rsvp';

export interface InvitationExperienceProps {
  content: InvitationContent;
  initialLanguage?: InvitationLocale;
  envelopeColor?: string;
  sealId?: string;
  fontId?: string;
  /** Optional static preview focus for live editing; tapping Play/Replay still runs the full 24s animation. */
  previewScene?: InvitationPreviewScene | null;
  /** Incrementing this counter triggers a full animation replay from the closed envelope. */
  replaySignal?: number;
  /** Hide the inline EN/UZ/RU language pills when embedded inside a localized wizard sidebar. */
  hideLanguageSwitch?: boolean;
  onReplay?: () => void;
}

function resolveFontVars(fontId?: string): { serif: string; script: string } {
  switch (fontId) {
    case 'ebgaramond':
      return {
        serif: 'var(--font-eb-garamond), "EB Garamond", Georgia, serif',
        script: 'var(--font-eb-garamond), "EB Garamond", Georgia, serif',
      };
    case 'marck':
      return {
        serif: 'var(--font-cormorant), "Cormorant Garamond", Georgia, serif',
        script: 'var(--font-marck), "Marck Script", var(--font-cormorant), cursive',
      };
    case 'cormorant':
    default:
      return {
        serif: 'var(--font-cormorant), "Cormorant Garamond", Georgia, "Times New Roman", serif',
        script: 'var(--font-marck), "Marck Script", var(--font-cormorant), cursive',
      };
  }
}

/**
 * Self-contained 9:16 digital wedding invitation component.
 * - Embossed diagonal envelope opening (0-2s, burgundy default or chosen color + wax seal)
 * - Pale pink & antique-gold butterfly entrance + flutter (2-4s & 12-18s)
 * - Blur-to-sharp timed scenes: Intro/Heading (4-6s), Couple Names & Message (6-12s),
 *   Save the Date & Venue/Map (12-18s), RSVP & Contact (18-24s) + Replay
 * - UZ / EN / RU inline language switch, optional non-autoplay music toggle,
 *   safe text wrapping for long names/messages, and full prefers-reduced-motion support.
 */
export function InvitationExperience({
  content,
  initialLanguage,
  envelopeColor,
  sealId,
  fontId,
  previewScene = null,
  replaySignal,
  hideLanguageSwitch = false,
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

  // "idle" | "playing" | "finished"
  const [status, setStatus] = useState<'idle' | 'playing' | 'finished'>('idle');
  // Incrementing key forces CSS animations to restart cleanly on Replay
  const [playCount, setPlayCount] = useState(0);

  // Optional music toggle (never autoplays)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [musicOn, setMusicOn] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastReplaySignalRef = useRef<number | undefined>(replaySignal);

  const copy = content.languages[lang] || content.languages[fallbackLang];
  const firstName = content.sampleNames.first || '';
  const secondName = content.sampleNames.second || '';
  const headingText = copy.invitedLine;
  const messageText = copy.gettingMarried;
  const dateText = copy.date ?? content.date;
  const timeText = copy.time ?? content.time;
  const venueName = copy.venueName ?? content.venueName;
  const venueAddress = copy.venueAddress ?? content.venueAddress;
  const rsvpDeadline = copy.rsvpDeadline ?? content.rsvpDeadline;
  const contactName = copy.contactName ?? content.contactName;
  const contactPhone = copy.contactPhone ?? content.contactPhone;
  const website = copy.website ?? content.website;
  const safeMapUrl =
    content.mapUrl && isSafeHttpsUrl(content.mapUrl) ? content.mapUrl : null;
  const mapLabel = copy.mapLinkLabel || 'View on map ↗';

  const rsvpByLine = rsvpDeadline
    ? (copy.rsvpByTemplate || 'BY {date} TO').replace('{date}', rsvpDeadline)
    : '';

  const longNames = firstName.length > 16 || secondName.length > 16;
  const longMessage = messageText.length > 36;
  const longHeading = headingText.length > 44;

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // When previewScene changes while user clicks a scene tab in the editor, return to static inspection
  useEffect(() => {
    if (previewScene !== null) {
      if (timerRef.current) clearTimeout(timerRef.current);
      setStatus('idle');
    }
  }, [previewScene]);

  const startSequence = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setPlayCount((n) => n + 1);
    setStatus('playing');

    timerRef.current = setTimeout(() => {
      setStatus('finished');
    }, SEQUENCE_DURATION_MS);
  }, []);

  // Allow parent live-preview controls to trigger a clean replay from the closed envelope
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
    if (!audioRef.current) return;
    if (musicOn) {
      audioRef.current.pause();
      setMusicOn(false);
    } else {
      try {
        await audioRef.current.play();
        setMusicOn(true);
      } catch {
        setMusicOn(false);
      }
    }
  };

  const validEnvelopeColor =
    envelopeColor && /^#[0-9A-Fa-f]{6}$/.test(envelopeColor) ? envelopeColor : '#6b1d2a';
  const validSealId =
    sealId && /^[a-zA-Z0-9_-]+$/.test(sealId) ? sealId : null;
  const fontVars = resolveFontVars(fontId);

  const stageStyle = {
    '--inv-envelope-color': validEnvelopeColor,
    '--inv-font-serif': fontVars.serif,
    '--inv-font-script': fontVars.script,
    '--inv-envelope-texture': 'url("/assets/invitation/envelope-texture.svg")',
    '--inv-paper-grain': 'url("/assets/invitation/paper-grain.svg")',
  } as React.CSSProperties;

  const activeStaticScene =
    status === 'idle' && previewScene && previewScene !== 'envelope' ? previewScene : null;

  const rootClass = [
    'inv-root',
    fontId === 'ebgaramond' ? 'inv-font-italic-script' : '',
    fontId === 'marck' ? 'inv-font-script-heavy' : '',
    status === 'playing' ? 'inv-is-playing' : '',
    status === 'finished' ? 'inv-is-finished' : '',
    activeStaticScene ? `inv-preview-static inv-preview-scene-${activeStaticScene}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const showClosedEnvelope = status === 'idle' && !activeStaticScene;

  return (
    <div
      className={rootClass}
      style={stageStyle}
      data-testid="invitation-experience-root"
      data-status={status}
      data-lang={lang}
      data-envelope-color={validEnvelopeColor}
      data-seal-id={validSealId ?? 'default'}
      data-font-id={fontId ?? 'cormorant'}
    >
      {/* Optional audio element (no autoplay, rendered only if musicUrl is set) */}
      {content.musicUrl ? (
        <audio ref={audioRef} src={content.musicUrl} loop preload="none" />
      ) : null}

      {/* Top controls: language switch + optional music toggle */}
      {(!hideLanguageSwitch || Boolean(content.musicUrl)) && (
        <div className="inv-top-controls">
          {!hideLanguageSwitch ? (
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
          ) : (
            <span />
          )}

          {content.musicUrl ? (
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
      )}

      {/* Ivory card and animated scenes */}
      <div className="inv-card" key={playCount}>
        {/* Butterfly (2-4 s entrance, subtle flutter during 12-18 s) */}
        <div className="inv-butterfly-wrap" aria-hidden="true">
          <img
            src="/assets/invitation/butterfly.svg"
            alt=""
            className="inv-butterfly-img"
            draggable={false}
          />
        </div>

        {/* Scene 3 (4-6 s): Invitation Heading */}
        <div className="inv-scene inv-scene-intro" data-testid="invitation-scene-intro">
          <p className={longHeading ? 'inv-caps inv-caps--long' : 'inv-caps'}>
            {headingText}
          </p>
        </div>

        {/* Scene 4 (6-12 s): Invitation Message + Bride & Groom Names */}
        <div className="inv-scene inv-scene-names" data-testid="invitation-scene-names">
          {messageText ? (
            <p
              className={`${
                longMessage ? 'inv-message-body' : 'inv-caps'
              } inv-stagger inv-stagger-1`}
            >
              {messageText}
            </p>
          ) : null}
          <p
            className={`inv-script-name inv-stagger inv-stagger-2 ${
              longNames ? 'inv-script-name--long' : ''
            }`}
          >
            {firstName}
          </p>
          {firstName && secondName ? (
            <p className="inv-amp inv-stagger inv-stagger-3">&amp;</p>
          ) : null}
          <p
            className={`inv-script-name inv-stagger inv-stagger-4 ${
              longNames ? 'inv-script-name--long' : ''
            }`}
          >
            {secondName}
          </p>
        </div>

        {/* Scene 5 (12-18 s): Date, Time, Venue & Map Link */}
        <div className="inv-scene inv-scene-date" data-testid="invitation-scene-date">
          <h2 className="inv-script-burgundy inv-stagger inv-stagger-1">{copy.saveTheDate}</h2>
          {dateText ? (
            <p className="inv-date-serif inv-stagger inv-stagger-2">{dateText}</p>
          ) : null}
          {timeText ? (
            <p className="inv-detail-line inv-stagger inv-stagger-3">{timeText}</p>
          ) : null}
          <div className="inv-stagger inv-stagger-4 inv-detail-stack">
            {venueName ? <p className="inv-detail-line">{venueName}</p> : null}
            {venueAddress ? <p className="inv-detail-line">{venueAddress}</p> : null}
            {safeMapUrl ? (
              <a
                href={safeMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="invitation-map-link"
                className="inv-map-link"
              >
                {mapLabel}
              </a>
            ) : null}
          </div>
        </div>

        {/* Scene 6 (18-24 s): RSVP Contact, Deadline & Website */}
        <div className="inv-scene inv-scene-rsvp" data-testid="invitation-scene-rsvp">
          <p className="inv-script-burgundy inv-stagger inv-stagger-1">{copy.rsvpScript}</p>
          <h2 className="inv-rsvp-title inv-stagger inv-stagger-2">{copy.rsvpTitle}</h2>
          {rsvpByLine ? (
            <p className="inv-caps inv-stagger inv-stagger-3">{rsvpByLine}</p>
          ) : null}
          <div className="inv-stagger inv-stagger-4 inv-detail-stack">
            {contactName ? <p className="inv-detail-line">{contactName}</p> : null}
            {contactPhone ? <p className="inv-detail-line">{contactPhone}</p> : null}
            {website ? <p className="inv-website">{website}</p> : null}
            {safeMapUrl ? (
              <a
                href={safeMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="invitation-rsvp-map-link"
                className="inv-map-link"
              >
                {mapLabel}
              </a>
            ) : null}
          </div>
        </div>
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
            className={`inv-seal ${validSealId ? 'inv-seal--image' : ''}`}
            aria-hidden="true"
          >
            {validSealId ? (
              <img
                src={`/assets/seals/${validSealId}.webp`}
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

      {/* Replay button (shown at the end of the 24 s sequence) */}
      <button
        type="button"
        className="inv-replay-btn"
        data-testid="invitation-replay-btn"
        onClick={handleReplay}
        tabIndex={status === 'finished' ? 0 : -1}
      >
        {copy.replay}
      </button>
    </div>
  );
}

export default InvitationExperience;
