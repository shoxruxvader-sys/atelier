'use client';

import React, { type CSSProperties, useEffect, useId, useState } from 'react';
import {
  computeCountdownParts,
  cover as C,
  deriveLocketInitials,
  enter,
  envelope as E,
  fitScriptSize,
  formatSaveTheDate,
  mailing as M,
  progress,
  TITLE_STAGGER,
} from './timeline';
import type { SaveTheDateData } from './types';

const box = (
  x: number,
  y: number,
  w: number,
  h: number,
  extra: CSSProperties = {},
): CSSProperties => ({
  position: 'absolute',
  left: x,
  top: y,
  width: w,
  height: h,
  boxSizing: 'border-box',
  ...extra,
});

const InviteImg = ({
  name,
  style,
  alt = '',
}: {
  name: string;
  style: CSSProperties;
  alt?: string;
}) => (
  <img
    src={`/invite/${name}.webp`}
    alt={alt}
    draggable={false}
    decoding="async"
    style={{ display: 'block', ...style }}
  />
);

/** Renders "First & Second" with Great Vibes ampersand matching the reference video flourish. */
function CoupleNamesInline({ names }: { names: [string, string] }) {
  return (
    <>
      {names[0]}
      <span className="std-amp">&amp;</span>
      {names[1]}
    </>
  );
}

/** Front pocket clipPath inside envelope.webp (631x780). */
const POCKET_CLIP =
  'polygon(0 328px, 89px 348px, 243px 545px, 390px 545px, 540px 348px, 100% 325px, 100% 100%, 0 100%)';

/* ============================================================================
 * SCENE 1 — COVER (720 x 1128, frames 0..109)
 * ========================================================================== */
export function CoverScene({ data, f }: { data: SaveTheDateData; f: number }) {
  const fullNames = `${data.names[0]} & ${data.names[1]}`;
  const nameSize = fitScriptSize(fullNames, 120, 1340, 56);
  const stripY = -75 * (1 - progress(f, C.film));

  return (
    <>
      <p
        className="std-caps"
        style={{
          top: 125,
          fontSize: 22,
          letterSpacing: '0.3em',
          ...enter(f, C.overline),
        }}
      >
        {data.texts.overline}
      </p>

      <h1
        className="std-script"
        style={{
          top: 180,
          fontSize: nameSize,
          ...enter(f, C.names),
        }}
      >
        <CoupleNamesInline names={data.names} />
      </h1>

      {/* Metallic chrome photobooth chute frame */}
      <InviteImg name="booth" style={box(246, 427, 231, 600, { zIndex: 1 })} />

      {/* Dropping 4-photo sepia film strip inside the recessed metallic slot */}
      <div
        style={box(299, 472, 121, 496, {
          overflow: 'hidden',
          zIndex: 2,
          borderRadius: 2,
        })}
      >
        <div
          style={{
            background: '#140b08',
            padding: '4px 0',
            transform: `translateY(${stripY.toFixed(3)}%)`,
          }}
        >
          {[0, 1, 2, 3].map((i) => (
            <img
              key={i}
              src={data.photos[i]}
              alt=""
              draggable={false}
              className="std-photo"
            />
          ))}
        </div>
      </div>

      <p
        className="std-caps"
        style={{
          top: 1061,
          fontSize: 25,
          letterSpacing: '0.4em',
          color: '#FAF3EC',
          ...enter(f, C.tap),
        }}
      >
        {data.texts.tap}
      </p>
    </>
  );
}

/* ============================================================================
 * SCENES 2–5 — CONTINUOUS VERTICAL SCROLL (Envelope -> Countdown -> Tray -> Locket)
 * Total artboard height: 720 x 2592
 * ========================================================================== */
export function EnvelopeScrollScene({
  data,
  f,
  onOpenMailing,
  onBackToCover,
  fixedNowMs,
}: {
  data: SaveTheDateData;
  f: number;
  onOpenMailing: () => void;
  onBackToCover: () => void;
  fixedNowMs?: number;
}) {
  const sealPathId = useId().replace(/:/g, '');
  const [nowMs, setNowMs] = useState<number>(() => fixedNowMs ?? Date.now());

  useEffect(() => {
    if (typeof fixedNowMs === 'number') {
      setNowMs(fixedNowMs);
      return;
    }
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [fixedNowMs]);

  const countdown = computeCountdownParts(data.date, nowMs);
  const [initLeft, initRight] = deriveLocketInitials(data.names);
  const envBox = box(57, -5, 631, 780);
  const fullNames = `${data.names[0]} & ${data.names[1]}`;
  const doilyLongest = Math.max(data.names[0].trim().length, data.names[1].trim().length);
  const doilyFontSize = Math.max(32, Math.min(54, Math.round(420 / Math.max(4, doilyLongest))));
  const footerNamesSize = fitScriptSize(fullNames, 64, 780, 42);
  const countdownTitleSize = fitScriptSize(data.texts.countdownTitle, 96, 1780, 56);
  const kindlyReplySize = fitScriptSize(data.texts.kindlyReplyTitle, 82, 1020, 46);
  const sealRingLabel = `${data.names[0].trim().toUpperCase()}  ·  ${data.names[1].trim().toUpperCase()}  ·  `;

  return (
    <>
      {/* ===== SCENE 2: ENVELOPE (y: 0..1030) ===== */}
      <InviteImg name="envelope" style={envBox} />

      {/* Ivory card masking flap interior so only the top tip shows */}
      <div
        style={box(57, 65, 631, 268, {
          background: 'linear-gradient(#FAF3EC 80%, rgba(250, 243, 236, 0))',
        })}
      />

      {/* "Save The Date" letter-by-letter blur -> sharp */}
      <h2 className="std-script std-title" style={{ top: 70 }}>
        {Array.from(data.texts.title).map((ch, i) => (
          <span
            key={i}
            style={enter(f, {
              ...E.title,
              from: E.title.from + i * TITLE_STAGGER,
              to: E.title.to + i * TITLE_STAGGER,
            })}
          >
            {ch}
          </span>
        ))}
      </h2>

      {/* Event date rising from envelope */}
      <p className="std-date" style={{ top: 188, ...enter(f, E.date) }}>
        {formatSaveTheDate(data.date, data.locale)}
      </p>

      {/* Calla lily tucked inside envelope left */}
      <InviteImg name="lily" style={box(135, 283, 165, 200, enter(f, E.flowers))} />

      {/* Tilted Polaroid #5 inside envelope pocket */}
      <div
        style={box(248, 262, 287, 290, {
          background: '#FAF3EC',
          padding: 14,
          boxShadow: '0 6px 18px rgba(24, 3, 6, 0.25)',
          ...enter(f, E.polaroid, 'rotate(6deg)'),
        })}
      >
        <img src={data.photos[4]} alt="" draggable={false} className="std-fill" />
      </div>

      {/* Front pocket overlay clipping polaroid & lily cleanly inside */}
      <InviteImg name="envelope" style={{ ...envBox, clipPath: POCKET_CLIP, zIndex: 3 }} />

      {/* Burgundy wax heart seal on polaroid top */}
      <InviteImg name="heart" style={box(381, 232, 87, 87, { zIndex: 4, ...enter(f, E.flowers) })} />

      {/* 5 rows of subtle handwritten "i love you" */}
      <p
        className="std-love"
        aria-hidden="true"
        style={{ opacity: 0.25 * progress(f, E.love), zIndex: 2 }}
      >
        <span>i love you i love you i love you</span>
        <span>love you i love you i love you</span>
        <span>you i love you i love you i</span>
        <span>i love you i love you i love</span>
        <span>love you i love you i love you</span>
      </p>

      {/* Scalloped lace heart doily with couple names */}
      <div style={box(222, 616, 385, 392, { zIndex: 5, ...enter(f, E.doily) })}>
        <InviteImg name="doily" style={box(0, 0, 385, 392)} />
        <p className="std-doily-names" style={{ fontSize: doilyFontSize }}>
          {data.names[0]} <span className="std-amp">&amp;</span>
          <br />
          {data.names[1]}
        </p>
      </div>

      {/* Burgundy satin ribbon bow on top of everything */}
      <InviteImg name="bow" style={box(122, 515, 535, 319, { zIndex: 6, pointerEvents: 'none' })} />

      {/* ===== SCENE 3: LIVE COUNTDOWN (y: 1125..1360) ===== */}
      <h2
        className="std-script"
        style={{
          top: 1138,
          fontSize: countdownTitleSize,
          color: '#C4999A',
        }}
      >
        {data.texts.countdownTitle}
      </h2>

      <div
        className="std-countdown-row"
        style={{ top: 1266 }}
        aria-live="off"
        role="timer"
      >
        <div className="std-cd-unit">
          <span className="std-cd-num">{countdown.days}</span>
          <span className="std-cd-label">{data.texts.daysLabel}</span>
        </div>
        <span className="std-cd-colon" aria-hidden="true">
          :
        </span>
        <div className="std-cd-unit">
          <span className="std-cd-num">{countdown.hours}</span>
          <span className="std-cd-label">{data.texts.hoursLabel}</span>
        </div>
        <span className="std-cd-colon" aria-hidden="true">
          :
        </span>
        <div className="std-cd-unit">
          <span className="std-cd-num">{countdown.minutes}</span>
          <span className="std-cd-label">{data.texts.minutesLabel}</span>
        </div>
        <span className="std-cd-colon" aria-hidden="true">
          :
        </span>
        <div className="std-cd-unit">
          <span className="std-cd-num">{countdown.seconds}</span>
          <span className="std-cd-label">{data.texts.secondsLabel}</span>
        </div>
      </div>

      {/* ===== SCENE 4: SILVER TRAY & KINDLY REPLY (y: 1510..1970) ===== */}
      <InviteImg name="tray" style={box(73, 1512, 590, 453, { zIndex: 2 })} />

      {/* Clickable Kindly Reply card (427x232) */}
      <button
        type="button"
        onClick={onOpenMailing}
        className="std-reply-card"
        style={box(152, 1622, 427, 232, { zIndex: 3 })}
      >
        <span className="std-reply-title" style={{ fontSize: kindlyReplySize }}>
          {data.texts.kindlyReplyTitle}
        </span>
        <span className="std-reply-body">{data.texts.kindlyReplyBody}</span>
      </button>

      {/* Calla lily accent resting along left edge of the reply card */}
      <InviteImg
        name="lily"
        style={box(98, 1662, 134, 214, {
          zIndex: 4,
          pointerEvents: 'none',
          transform: 'rotate(-16deg)',
          filter: 'sepia(0.45) hue-rotate(-38deg) saturate(1.4) brightness(0.76)',
        })}
      />

      {/* Circular burgundy wax seal (diameter 66) with SVG curved couple names */}
      <div
        aria-hidden="true"
        style={box(438, 1806, 66, 66, { zIndex: 5, pointerEvents: 'none' })}
      >
        <InviteImg name="seal" style={box(0, 0, 66, 66)} />
        <svg
          viewBox="0 0 100 100"
          width={66}
          height={66}
          style={{ position: 'absolute', inset: 0 }}
        >
          <defs>
            <path
              id={sealPathId}
              d="M 50,50 m -33,0 a 33,33 0 1,1 66,0 a 33,33 0 1,1 -66,0"
            />
          </defs>
          <text
            fill="#E9DCD2"
            fontSize="10.5"
            letterSpacing="2.4"
            fontFamily="var(--font-eb-garamond), 'EB Garamond', serif"
          >
            <textPath href={`#${sealPathId}`} startOffset="50%" textAnchor="middle">
              {sealRingLabel}
            </textPath>
          </text>
        </svg>
      </div>

      {/* Second tilted sepia Polaroid overlapping bottom-right of silver tray */}
      <div
        aria-hidden="true"
        style={box(504, 1752, 168, 192, {
          zIndex: 6,
          background: '#FAF3EC',
          padding: '10px 10px 30px',
          boxShadow: '0 8px 22px rgba(20, 2, 5, 0.42)',
          transform: 'rotate(20deg)',
          pointerEvents: 'none',
        })}
      >
        <img src={data.photos[4]} alt="" draggable={false} className="std-fill" />
      </div>

      {/* ===== SCENE 5: LOCKET & FOOTER (y: 2130..2570) ===== */}
      <p
        style={{
          position: 'absolute',
          left: 48,
          top: 2144,
          width: 624,
          textAlign: 'center',
          fontStyle: 'italic',
          fontSize: 28,
          lineHeight: 1.35,
          color: '#E9DCD2',
        }}
      >
        {data.texts.celebrate}
      </p>

      {/* Ornate double-heart locket with HTML initial letters */}
      <div style={box(211, 2184, 302, 214)}>
        <InviteImg name="locket" style={box(0, 0, 302, 214)} />
        <span
          className="std-locket-initial"
          style={{ left: 48, top: 88, transform: 'rotate(-8deg)' }}
        >
          {initLeft}
        </span>
        <span
          className="std-locket-initial"
          style={{ left: 162, top: 76, transform: 'rotate(10deg)' }}
        >
          {initRight}
        </span>
      </div>

      {/* Couple names below locket */}
      <p
        className="std-script"
        style={{
          top: 2408,
          fontSize: footerNamesSize,
          color: '#E9DCD2',
        }}
      >
        <CoupleNamesInline names={data.names} />
      </p>

      {/* < GO BACK to cover */}
      <button
        type="button"
        onClick={onBackToCover}
        className="std-back-btn"
        style={{ top: 2504 }}
      >
        {data.texts.goBack}
      </button>
    </>
  );
}

/* ============================================================================
 * SCENE 6 — MAILING DETAILS FORM (cut at f316, fields enter at f332)
 * ========================================================================== */
export function MailingDetailsScene({
  data,
  f,
  shareSlug,
  onBackToEnvelope,
}: {
  data: SaveTheDateData;
  f: number;
  shareSlug?: string;
  onBackToEnvelope: () => void;
}) {
  const [guestName, setGuestName] = useState('');
  const [mailingAddress, setMailingAddress] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [previewDone, setPreviewDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const line1Size = fitScriptSize(data.texts.mailingLine1, 130, 960, 74);
  const line2Size = fitScriptSize(data.texts.mailingLine2, 130, 960, 74);
  const headingSize = Math.min(line1Size, line2Size);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedName = guestName.trim();
    const trimmedAddress = mailingAddress.trim();
    if (!trimmedName || !trimmedAddress) return;

    if (!shareSlug) {
      setPreviewDone(true);
      setSubmitted(true);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/public/letters/${encodeURIComponent(shareSlug)}/rsvp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guestName: trimmedName.slice(0, 80),
          attendance: 'attending',
          guestCount: 1,
          mailingAddress: trimmedAddress.slice(0, 300),
          note: note.trim().slice(0, 400),
        }),
      });
      if (res.status === 429) {
        setErrorMsg(data.texts.errorRateLimited);
        return;
      }
      if (!res.ok) {
        setErrorMsg(data.texts.errorGeneric);
        return;
      }
      setSubmitted(true);
    } catch {
      setErrorMsg(data.texts.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <h2
        className="std-script"
        style={{
          top: 28,
          fontSize: headingSize,
          lineHeight: 0.98,
          whiteSpace: 'normal',
          color: '#C4999A',
          ...enter(f, M.title),
        }}
      >
        {data.texts.mailingLine1}
        <br />
        {data.texts.mailingLine2}
      </h2>

      <div className="std-form-wrap" style={enter(f, M.fields)}>
        {submitted ? (
          <div
            role="status"
            style={{
              padding: '44px 32px',
              border: '1px solid rgba(196, 153, 154, 0.45)',
              borderRadius: 6,
              textAlign: 'center',
            }}
          >
            <p
              className="std-script"
              style={{ position: 'static', width: 'auto', fontSize: 64, color: '#FAF3EC' }}
            >
              {data.texts.submittedTitle}
            </p>
            <p
              style={{
                marginTop: 14,
                fontStyle: 'italic',
                fontSize: 24,
                lineHeight: 1.45,
                color: '#E9DCD2',
              }}
            >
              {previewDone ? data.texts.previewSubmitNote : data.texts.submittedBody}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="std-field-group">
              <label htmlFor="std-who" className="std-field-label">
                {data.texts.fieldWhoLabel}
              </label>
              <input
                id="std-who"
                name="guestName"
                type="text"
                required
                maxLength={80}
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="std-input"
              />
            </div>

            <div className="std-field-group">
              <label htmlFor="std-address" className="std-field-label">
                {data.texts.fieldAddressLabel}
              </label>
              <textarea
                id="std-address"
                name="mailingAddress"
                required
                maxLength={300}
                value={mailingAddress}
                onChange={(e) => setMailingAddress(e.target.value)}
                className="std-textarea"
              />
            </div>

            <div className="std-field-group">
              <label htmlFor="std-notes" className="std-field-label">
                {data.texts.fieldNotesLabel}
              </label>
              <textarea
                id="std-notes"
                name="note"
                maxLength={400}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="std-textarea"
              />
            </div>

            {errorMsg && (
              <p
                role="alert"
                style={{
                  marginBottom: 14,
                  fontSize: 20,
                  color: '#F8B4B4',
                  textAlign: 'center',
                }}
              >
                {errorMsg}
              </p>
            )}

            <button type="submit" disabled={submitting} className="std-submit-btn">
              {submitting ? data.texts.submittingLabel : data.texts.submitLabel}
            </button>
          </form>
        )}
      </div>

      {/* < GO BACK returns cleanly to Envelope (NOT Cover!) */}
      <button
        type="button"
        onClick={onBackToEnvelope}
        className="std-back-btn"
        style={{ top: 1054 }}
      >
        {data.texts.goBack}
      </button>
    </>
  );
}
