'use client';

import React, { useEffect, useRef, useState } from 'react';
import './InvitationExperience.css';
import type {
  InvitationContent,
  InvitationLocale,
} from '@/components/invitation/demoContent';

const SEQUENCE_DURATION_MS = 24000;

export interface InvitationExperienceProps {
  content: InvitationContent;
  initialLanguage?: InvitationLocale;
  onReplay?: () => void;
}

/**
 * Self-contained 9:16 digital wedding invitation component.
 * - Embossed burgundy diagonal envelope opening (0-2s)
 * - Pale pink & antique-gold butterfly entrance + flutter (2-4s & 12-18s)
 * - Blur-to-sharp timed scenes: Intro (4-6s), Couple Names (6-12s),
 *   Save the Date (12-18s), RSVP & Website (18-24s) + Replay
 * -UZ / EN / RU inline language switch, optional non-autoplay music toggle,
 *  and full prefers-reduced-motion support.
 */
export function InvitationExperience({
  content,
  initialLanguage,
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

  const copy = content.languages[lang] || content.languages[fallbackLang];
  const firstName = content.sampleNames.first || 'Name One';
  const secondName = content.sampleNames.second || 'Name Two';
  const dateText = copy.date || content.date;
  const timeText = copy.time || content.time;
  const venueName = copy.venueName || content.venueName;
  const venueAddress = copy.venueAddress || content.venueAddress;
  const rsvpDeadline = copy.rsvpDeadline || content.rsvpDeadline;
  const contactName = copy.contactName || content.contactName;
  const contactPhone = copy.contactPhone || content.contactPhone;
  const website = copy.website || content.website;

  const rsvpByLine = (copy.rsvpByTemplate || 'BY {date} TO').replace('{date}', rsvpDeadline);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const startSequence = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setPlayCount((n) => n + 1);
    setStatus('playing');

    timerRef.current = setTimeout(() => {
      setStatus('finished');
    }, SEQUENCE_DURATION_MS);
  };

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

  const stageStyle = {
    '--inv-envelope-texture': 'url("/assets/invitation/envelope-texture.svg")',
    '--inv-paper-grain': 'url("/assets/invitation/paper-grain.svg")',
  } as React.CSSProperties;

  const rootClass = [
    'inv-root',
    status === 'playing' ? 'inv-is-playing' : '',
    status === 'finished' ? 'inv-is-finished' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={rootClass}
      style={stageStyle}
      data-testid="invitation-experience-root"
      data-status={status}
      data-lang={lang}
    >
      {/* Optional audio element (no autoplay, rendered only if musicUrl is set) */}
      {content.musicUrl ? (
        <audio ref={audioRef} src={content.musicUrl} loop preload="none" />
      ) : null}

      {/* Top controls: language switch + optional music toggle */}
      <div className="inv-top-controls">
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

        {/* Scene 3 (4-6 s) */}
        <div className="inv-scene inv-scene-intro" data-testid="invitation-scene-intro">
          <p className="inv-caps">{copy.invitedLine}</p>
        </div>

        {/* Scene 4 (6-12 s) */}
        <div className="inv-scene inv-scene-names" data-testid="invitation-scene-names">
          <p className="inv-caps inv-stagger inv-stagger-1">{copy.gettingMarried}</p>
          <p className="inv-script-name inv-stagger inv-stagger-2">{firstName}</p>
          <p className="inv-amp inv-stagger inv-stagger-3">&amp;</p>
          <p className="inv-script-name inv-stagger inv-stagger-4">{secondName}</p>
        </div>

        {/* Scene 5 (12-18 s) */}
        <div className="inv-scene inv-scene-date" data-testid="invitation-scene-date">
          <h2 className="inv-script-burgundy inv-stagger inv-stagger-1">{copy.saveTheDate}</h2>
          <p className="inv-date-serif inv-stagger inv-stagger-2">{dateText}</p>
          <p className="inv-detail-line inv-stagger inv-stagger-3">{timeText}</p>
          <div className="inv-stagger inv-stagger-4">
            <p className="inv-detail-line">{venueName}</p>
            <p className="inv-detail-line">{venueAddress}</p>
          </div>
        </div>

        {/* Scene 6 (18-24 s) */}
        <div className="inv-scene inv-scene-rsvp" data-testid="invitation-scene-rsvp">
          <p className="inv-script-burgundy inv-stagger inv-stagger-1">{copy.rsvpScript}</p>
          <h2 className="inv-rsvp-title inv-stagger inv-stagger-2">{copy.rsvpTitle}</h2>
          <p className="inv-caps inv-stagger inv-stagger-3">{rsvpByLine}</p>
          <div className="inv-stagger inv-stagger-4">
            <p className="inv-detail-line">{contactName}</p>
            <p className="inv-detail-line">{contactPhone}</p>
            <p className="inv-website">{website}</p>
          </div>
        </div>
      </div>

      {/* Closed embossed burgundy envelope (0-2 s opening) */}
      <div
        className={`inv-envelope ${status === 'idle' ? 'inv-is-idle' : ''}`}
        aria-hidden={status !== 'idle'}
      >
        <div className="inv-flap inv-flap-left" />
        <div className="inv-flap inv-flap-right" />
      </div>

      {/* Tap to open trigger */}
      {status === 'idle' ? (
        <button
          type="button"
          className="inv-open-trigger"
          data-testid="invitation-open-trigger"
          onClick={startSequence}
        >
          <span className="inv-seal" aria-hidden="true">
            &amp;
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
