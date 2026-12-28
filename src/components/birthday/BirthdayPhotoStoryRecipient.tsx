'use client';

import React, { useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import {
  getBirthdayCountdownDays,
  type BirthdayPlayerStyle,
} from '@/lib/validation/birthday';
import {
  useBirthdayPlaylistAudio,
  usePrefersReducedMotion,
} from '@/components/birthday/useBirthdayAudio';
import {
  BirthdayCake,
  BirthdayEnvelope,
  GinghamLaceRibbon,
  GoldSparkles,
  LaceHeart,
  ScrapbookStickers,
  VinylRecord,
} from '@/components/birthday/BirthdaySvgAssets';
import { BirthdayTopBar } from '@/components/birthday/BirthdayTopBar';
import {
  BirthdayReplyDialog,
  FilmStripProgress,
  PhotoStrip3,
  PolaroidCard,
  RuledLetterCard,
  type BirthdayStoryPhoto,
} from '@/components/birthday/BirthdayStoryPrimitives';
import { ViralCreateCta } from '@/components/recipient/ViralCreateCta';

const BurgundyVintagePlayer = dynamic(
  () =>
    import('@/components/birthday/BurgundyVintagePlayer').then(
      (m) => m.BurgundyVintagePlayer,
    ),
  { ssr: false },
);

const PersianVintageCassettePlayer = dynamic(
  () =>
    import('@/components/birthday/PersianVintageCassettePlayer').then(
      (m) => m.PersianVintageCassettePlayer,
    ),
  { ssr: false },
);

export interface BirthdayRecipientData {
  recipientName: string;
  senderName: string;
  birthdayDate: string | null;
  wishText: string;
  musicTrackId: string | null;
  musicTrackIds?: string[];
  playerStyle?: BirthdayPlayerStyle;
  locale: 'en' | 'uz' | 'ru';
}

type StoryStage = 'cover' | 'memories' | 'wish' | 'candle-out' | 'letter';

const CONFETTI_SPECS = [
  { left: '12%', drift: '-18px', delay: '0ms', color: '#E3B866' },
  { left: '24%', drift: '20px', delay: '120ms', color: '#F6ECD9' },
  { left: '38%', drift: '-12px', delay: '220ms', color: '#BF8187' },
  { left: '52%', drift: '16px', delay: '80ms', color: '#E3B866' },
  { left: '66%', drift: '-22px', delay: '180ms', color: '#F6ECD9' },
  { left: '78%', drift: '14px', delay: '60ms', color: '#E3B866' },
  { left: '88%', drift: '-10px', delay: '260ms', color: '#BF8187' },
];

export function BirthdayPhotoStoryRecipient({
  data,
  photos,
  token,
  previewMode = false,
  onExitPreview,
}: {
  data: BirthdayRecipientData;
  photos: BirthdayStoryPhoto[];
  token?: string;
  previewMode?: boolean;
  onExitPreview?: () => void;
}) {
  const t = useTranslations('birthday');
  const reducedMotion = usePrefersReducedMotion();
  const resolvedTrackIds = useMemo(
    () =>
      data.musicTrackIds && data.musicTrackIds.length > 0
        ? data.musicTrackIds
        : data.musicTrackId
          ? [data.musicTrackId]
          : [],
    [data.musicTrackId, data.musicTrackIds],
  );
  const audio = useBirthdayPlaylistAudio(resolvedTrackIds, token || 'preview');

  const [stage, setStage] = useState<StoryStage>('cover');
  const [openingEnvelope, setOpeningEnvelope] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [colorPhotoIds, setColorPhotoIds] = useState<Record<string, boolean>>({});
  const [replyOpen, setReplyOpen] = useState(false);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  const countdownDays = useMemo(
    () => getBirthdayCountdownDays(data.birthdayDate),
    [data.birthdayDate],
  );

  const safePhotos = photos.length > 0 ? photos : [];
  const activePhoto = safePhotos[Math.min(photoIndex, Math.max(0, safePhotos.length - 1))] ?? null;

  const handleOpenLetter = async () => {
    // Tapping "Open letter" is a genuine user gesture and starts music if attached
    if (audio.hasMusic) {
      void audio.startOnUserGesture();
    }

    if (reducedMotion) {
      setStage(safePhotos.length > 0 ? 'memories' : 'wish');
      setPhotoIndex(0);
      return;
    }

    setOpeningEnvelope(true);
    window.setTimeout(() => {
      setOpeningEnvelope(false);
      setPhotoIndex(0);
      setStage(safePhotos.length > 0 ? 'memories' : 'wish');
    }, 460);
  };

  const handleBlowOut = () => {
    setStage('candle-out');
    if (!reducedMotion) {
      setShowConfetti(true);
      window.setTimeout(() => setShowConfetti(false), 2800);
    }
  };

  const handleReplay = () => {
    setColorPhotoIds({});
    setPhotoIndex(0);
    setStage('cover');
  };

  const togglePhotoColor = (id: string) => {
    setColorPhotoIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || safePhotos.length === 0) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 42) return;
    if (delta < 0) {
      if (photoIndex < safePhotos.length - 1) setPhotoIndex((i) => i + 1);
      else setStage('wish');
    } else if (photoIndex > 0) {
      setPhotoIndex((i) => i - 1);
    }
  };

  const counterText = `${String(photoIndex + 1).padStart(2, '0')} / ${String(
    Math.max(1, safePhotos.length),
  ).padStart(2, '0')}`;

  return (
    <div
      className="bday-theme relative min-h-screen w-full overflow-x-hidden bg-[#4A0F1F] text-[#F6ECD9]"
      data-testid="birthday-recipient-root"
      data-stage={stage}
    >
      {/* Hidden audio element — lazy-loaded (preload="none"), never autoplays */}
      <audio ref={audio.audioRef} preload="none" className="hidden" />

      {previewMode && onExitPreview && (
        <div className="bday-sans sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-[#E3B866]/35 bg-[#25060F]/95 px-4 py-2 text-xs text-[#F6ECD9]">
          <span>{t('backToStudioNote')}</span>
          <button
            type="button"
            onClick={() => {
              audio.pause();
              onExitPreview();
            }}
            className="min-h-[36px] cursor-pointer rounded-full border border-[#E3B866] px-3.5 py-1 text-[11px] uppercase tracking-wider text-[#E3B866]"
          >
            ← {t('closePreviewBtn')}
          </button>
        </div>
      )}

      <BirthdayTopBar
        mode="recipient"
        hasMusic={audio.hasMusic}
        isPlaying={audio.isPlaying}
        reducedMotion={reducedMotion}
        onTogglePlay={() => setPlayerOpen(true)}
      />

      <main className="mx-auto flex min-h-[calc(100vh-76px)] w-full max-w-[1440px] flex-col items-center justify-between px-4 pt-2 pb-5 sm:px-6">
        {/* ================= STAGE 0: COVER (02 Mobile + 09 Desktop) ================= */}
        {stage === 'cover' && (
          <section
            key="stage-cover"
            className="bday-step-enter flex w-full flex-1 flex-col items-center justify-between text-center"
          >
            <div className="mt-1 flex flex-col items-center">
              <p className="bday-sans text-[10px] font-medium uppercase tracking-[0.22em] text-[#EAC47B] sm:text-[11px]">
                {t('coverEyebrow')}
              </p>

              {/* Countdown badge shown ONLY when birthdayDate is still in the future */}
              {countdownDays !== null && (
                <p
                  data-testid="birthday-countdown-badge"
                  className="bday-sans mt-1.5 rounded-full border border-[#E3B866]/70 bg-[#25060F]/55 px-3 py-0.5 text-[11px] font-medium tracking-[0.08em] text-[#F6ECD9]"
                >
                  {t('coverCountdown', { days: countdownDays })}
                </p>
              )}

              <h1 className="bday-script mt-1.5 max-w-[330px] text-[36px] leading-[1.06] text-[#F6ECD9] min-[360px]:text-[44px] sm:max-w-[460px] sm:text-[54px]">
                {t('coverTitle')}
              </h1>
              <p className="bday-serif mt-1.5 text-[18px] text-[#F0D9C8] sm:text-[21px]">
                {t('coverSubtitle', {
                  recipient: data.recipientName || '—',
                  sender: data.senderName || '—',
                })}
              </p>
            </div>

            {/* Desktop 3-column scrapbook spread (09 Recipient · Desktop) & Mobile centered collage (02 Cover) */}
            <div className="relative my-3 flex w-full items-center justify-center lg:my-2 lg:grid lg:grid-cols-[1fr_minmax(340px,460px)_1fr] lg:items-center lg:gap-4">
              {/* Left desktop satellite collage (hidden below lg) */}
              <div className="hidden flex-col items-center lg:flex" aria-hidden="true">
                <div className="relative flex w-full max-w-[270px] items-center justify-center">
                  <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 -rotate-12">
                    <GinghamLaceRibbon height={46} />
                  </div>
                  <div className="relative z-10">
                    <VinylRecord
                      isSpinning={audio.isPlaying}
                      reducedMotion={reducedMotion}
                      size={210}
                      labelTop={t('vinylLabelTop')}
                      labelBottom={t('vinylLabelBottom')}
                      testId="birthday-vinyl-desktop-left"
                    />
                  </div>
                </div>
                <ScrapbookStickers width={116} className="mt-3" />
              </div>

              {/* Center primary collage (matches 02 Cover at 320/375 & center of 09 Desktop at 1440) */}
              <div className="relative flex w-full max-w-[360px] items-center justify-center py-4 sm:max-w-[420px]">
                {/* Rose gingham scalloped band */}
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2">
                  <GinghamLaceRibbon height={58} />
                </div>

                {/* Top-right sparkles */}
                <GoldSparkles className="absolute top-1 right-2 z-20 sm:right-4" />

                {/* Vinyl record behind photo strip */}
                <div className="relative z-10 translate-x-7 sm:translate-x-9">
                  <VinylRecord
                    isSpinning={audio.isPlaying}
                    reducedMotion={reducedMotion}
                    size={182}
                    labelTop={t('vinylLabelTop')}
                    labelBottom={t('vinylLabelBottom')}
                  />
                </div>

                {/* 3-photo strip overlapping vinyl left */}
                <div className="absolute left-7 z-20 -rotate-[10deg] sm:left-11">
                  <PhotoStrip3 photos={safePhotos} />
                </div>

                {/* Bottom-left cherries & stamp stickers */}
                <ScrapbookStickers
                  width={96}
                  className="absolute bottom-0 left-1 z-30 sm:left-4"
                />

                {/* Bottom-right scalloped lace heart with both names */}
                <div className="absolute right-1 bottom-0 z-30 rotate-[8deg] sm:right-5">
                  <LaceHeart
                    recipientName={data.recipientName}
                    senderName={data.senderName}
                    size={104}
                  />
                </div>
              </div>

              {/* Right desktop satellite collage (hidden below lg) */}
              <div className="hidden flex-col items-center lg:flex" aria-hidden="true">
                <div className="relative flex w-full max-w-[270px] items-center justify-center py-6">
                  <div className="absolute inset-x-2 top-1/2 -translate-y-1/2 rotate-12">
                    <GinghamLaceRibbon height={46} />
                  </div>
                  <div className="relative z-10 rotate-[10deg]">
                    <PhotoStrip3 photos={safePhotos} />
                  </div>
                  <div className="absolute bottom-2 left-6 z-20 -rotate-[8deg]">
                    <LaceHeart
                      recipientName={data.recipientName}
                      senderName={data.senderName}
                      size={112}
                    />
                  </div>
                </div>
                <ScrapbookStickers width={96} className="mt-1 translate-x-10" />
              </div>
            </div>

            {/* Sealed envelope + gold pill CTA + footer microcopy */}
            <div className="flex w-full max-w-[336px] flex-col items-center gap-3.5 sm:max-w-[360px]">
              <button
                type="button"
                onClick={() => void handleOpenLetter()}
                aria-label={t('coverOpenCta')}
                className={`cursor-pointer bg-transparent p-1 focus-visible:rounded-xl ${
                  openingEnvelope ? 'bday-envelope-opening' : ''
                }`}
              >
                <BirthdayEnvelope
                  state={reducedMotion ? 'open' : 'sealed'}
                  width={168}
                />
              </button>

              <div className="w-full">
                <button
                  type="button"
                  onClick={() => void handleOpenLetter()}
                  data-testid="birthday-open-letter-btn"
                  className="bday-serif min-h-[50px] w-full cursor-pointer rounded-full bg-[#E3B866] px-6 py-3 text-[20px] font-medium text-[#25060F] shadow-[0_10px_24px_rgba(14,2,6,0.4)] transition-opacity hover:opacity-95"
                >
                  {t('coverOpenCta')}
                </button>
                <p className="bday-sans mt-2.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[#EAC47B]/90">
                  {t('coverSealedFooter')}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* ================= STAGE 1: MEMORIES (03..05 for 4..10 photos) ================= */}
        {stage === 'memories' && activePhoto && (
          <section
            key="stage-memories"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            style={{ touchAction: 'pan-y' }}
            className="bday-step-enter relative flex w-full max-w-[440px] flex-1 flex-col items-center justify-between text-center"
          >
            <div className="w-full">
              <h1 className="bday-script mt-1 text-[34px] leading-tight text-[#F6ECD9] min-[360px]:text-[42px] sm:text-[50px]">
                {t('memoriesTitle')}
              </h1>

              {/* Show open envelope on Memory 01 matching Figma frame 03 */}
              {photoIndex === 0 && (
                <div className="mt-2 flex justify-center">
                  <BirthdayEnvelope state="open" width={116} />
                </div>
              )}

              <div className="mt-3">
                <FilmStripProgress
                  count={safePhotos.length}
                  activeIndex={photoIndex}
                  onSelect={(idx) => setPhotoIndex(idx)}
                />
              </div>
            </div>

            {/* Polaroid stage with ambient peeking spinning vinyl behind the photo strip */}
            <div className="relative my-4 flex w-full flex-col items-center">
              <div
                className="pointer-events-none absolute top-1/2 left-1/2 z-0 -translate-y-1/2 translate-x-[24%] opacity-55 sm:translate-x-[34%]"
                aria-hidden="true"
              >
                <VinylRecord
                  isSpinning={audio.isPlaying}
                  reducedMotion={reducedMotion}
                  size={172}
                  labelTop={t('vinylLabelTop')}
                  labelBottom={t('vinylLabelBottom')}
                  testId="birthday-vinyl-memories"
                />
              </div>

              <div className="relative z-10 w-full">
                <PolaroidCard
                  photo={activePhoto}
                  index={photoIndex}
                  showColor={Boolean(colorPhotoIds[activePhoto.id])}
                  onToggleColor={() => togglePhotoColor(activePhoto.id)}
                  reducedMotion={reducedMotion}
                  tapHint={
                    colorPhotoIds[activePhoto.id]
                      ? t('memoriesShowingColor')
                      : t('memoriesTapHint')
                  }
                />
              </div>

              <p className="bday-serif mt-4 text-[16px] text-[#F0D9C8]/90">
                {colorPhotoIds[activePhoto.id]
                  ? t('memoriesShowingColor')
                  : t('memoriesTapHint')}
              </p>
            </div>

            {/* Bottom nav pills + dynamic counter */}
            <div className="w-full max-w-[336px]">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (photoIndex > 0) setPhotoIndex((i) => i - 1);
                    else setStage('cover');
                  }}
                  data-testid="birthday-memory-prev"
                  className="bday-serif min-h-[44px] min-w-[116px] cursor-pointer rounded-full border border-[#E3B866]/85 bg-transparent px-5 py-2 text-[17px] text-[#F6ECD9] hover:bg-[#E3B866]/10"
                >
                  {t('memoriesBack')}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (photoIndex < safePhotos.length - 1) {
                      setPhotoIndex((i) => i + 1);
                    } else {
                      setStage('wish');
                    }
                  }}
                  data-testid="birthday-memory-next"
                  className="bday-serif min-h-[44px] min-w-[126px] cursor-pointer rounded-full border border-[#E3B866]/85 bg-transparent px-5 py-2 text-[17px] text-[#F6ECD9] hover:bg-[#E3B866]/10"
                >
                  {photoIndex < safePhotos.length - 1
                    ? t('memoriesNext')
                    : t('memoriesToWish')}
                </button>
              </div>
              <p
                data-testid="birthday-memory-counter"
                className="bday-sans mt-3 text-[11px] font-medium tracking-[0.2em] text-[#EAC47B]"
              >
                {counterText}
              </p>
            </div>
          </section>
        )}

        {/* ================= STAGE 2 & 3: MAKE A WISH (06) & CANDLE OUT (07) ================= */}
        {(stage === 'wish' || stage === 'candle-out') && (
          <section
            key={`stage-${stage}`}
            className="bday-step-enter relative flex w-full max-w-[420px] flex-1 flex-col items-center justify-between text-center"
          >
            {showConfetti && !reducedMotion && (
              <div
                className="bday-confetti-layer pointer-events-none absolute inset-x-0 top-12 z-30 h-56 overflow-hidden"
                aria-hidden="true"
              >
                {CONFETTI_SPECS.map((c, idx) => (
                  <span
                    key={idx}
                    className="bday-confetti-piece absolute top-0 h-2.5 w-2 rounded-[1px]"
                    style={{
                      left: c.left,
                      backgroundColor: c.color,
                      animationDelay: c.delay,
                      ['--bday-drift' as string]: c.drift,
                    }}
                  />
                ))}
              </div>
            )}

            <div className="mt-4">
              <h1 className="bday-script text-[46px] leading-tight text-[#F6ECD9] sm:text-[54px]">
                {stage === 'wish' ? t('makeWishTitle') : t('candleOutTitle')}
              </h1>
              <p className="bday-serif mt-2 text-[20px] text-[#F0D9C8]">
                {stage === 'wish' ? t('makeWishSubtitle') : t('candleOutSubtitle')}
              </p>
            </div>

            {/* Cake stage with floating cherry-stamp stickers and gingham lace cloth */}
            <div className="relative my-4 flex w-full max-w-[336px] flex-col items-center pt-4">
              <ScrapbookStickers
                width={84}
                className="absolute top-3 left-2 z-20 sm:left-3"
              />
              <BirthdayCake
                candleLit={stage === 'wish'}
                onBlowOut={stage === 'wish' ? handleBlowOut : undefined}
                blowAriaLabel={t('blowCandleCta')}
              />
              <div className="relative z-0 -mt-12 w-full">
                <GinghamLaceRibbon height={56} />
              </div>
            </div>

            <div className="flex w-full max-w-[336px] flex-col items-center gap-3.5">
              {stage === 'wish' ? (
                <button
                  type="button"
                  onClick={handleBlowOut}
                  data-testid="birthday-blow-candle-btn"
                  className="bday-serif min-h-[50px] w-full cursor-pointer rounded-full bg-[#E3B866] px-6 py-3 text-[20px] font-medium text-[#25060F] shadow-[0_10px_24px_rgba(14,2,6,0.4)] hover:opacity-95"
                >
                  {t('blowCandleCta')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStage('letter')}
                  data-testid="birthday-read-letter-btn"
                  className="bday-serif min-h-[50px] w-full cursor-pointer rounded-full bg-[#E3B866] px-6 py-3 text-[20px] font-medium text-[#25060F] shadow-[0_10px_24px_rgba(14,2,6,0.4)] hover:opacity-95"
                >
                  {t('readLetterCta')}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (stage === 'candle-out') {
                    setStage('wish');
                  } else if (safePhotos.length > 0) {
                    setPhotoIndex(safePhotos.length - 1);
                    setStage('memories');
                  } else {
                    setStage('cover');
                  }
                }}
                className="bday-serif min-h-[44px] min-w-[116px] cursor-pointer rounded-full border border-[#E3B866]/85 bg-transparent px-5 py-2 text-[17px] text-[#F6ECD9] hover:bg-[#E3B866]/10"
              >
                {t('memoriesBack')}
              </button>
            </div>
          </section>
        )}

        {/* ================= STAGE 4: FINAL LETTER (08 Recipient · Letter) ================= */}
        {stage === 'letter' && (
          <section
            key="stage-letter"
            className="bday-step-enter flex w-full max-w-[440px] flex-1 flex-col items-center justify-between text-center"
          >
            <div className="w-full">
              <h1 className="bday-script mt-1 text-[44px] leading-tight text-[#F6ECD9] sm:text-[52px]">
                {t('letterTitle')}
              </h1>

              <div className="mt-4">
                <RuledLetterCard
                  salutation={t('letterSalutation', {
                    recipient: data.recipientName || '—',
                  })}
                  wishText={data.wishText}
                  signoff={t('letterSignoff', {
                    sender: data.senderName || '—',
                  })}
                />
              </div>
            </div>

            <div className="my-5 flex flex-col items-center">
              <LaceHeart
                recipientName={data.recipientName}
                senderName={data.senderName}
                size={98}
              />
              <p className="bday-serif mt-2.5 text-[16px] text-[#EAC47B]">
                {t('letterCraftedFooter')}
              </p>
            </div>

            <div className="flex w-full max-w-[340px] flex-col items-center gap-3">
              <div className="flex w-full flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleReplay}
                  data-testid="birthday-replay-btn"
                  className="bday-serif inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-[#E3B866]/85 bg-transparent px-5 py-2 text-[17px] text-[#F6ECD9] hover:bg-[#E3B866]/10"
                >
                  <span aria-hidden="true">↻</span>
                  <span>{t('replayCta')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setReplyOpen(true)}
                  data-testid="birthday-send-reply-btn"
                  className="bday-serif inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#E3B866] px-5 py-2 text-[17px] font-medium text-[#25060F] shadow-[0_8px_20px_rgba(14,2,6,0.35)] hover:opacity-95"
                >
                  <span>{t('sendReplyCta')}</span>
                </button>
              </div>

              <p aria-hidden="true" className="text-[11px] tracking-[0.45em] text-[#E3B866]/85">
                ✦ · ✦
              </p>

              {!previewMode && <ViralCreateCta variant="dark" className="pt-2" />}
            </div>
          </section>
        )}
      </main>

      <BirthdayReplyDialog
        open={replyOpen}
        onClose={() => setReplyOpen(false)}
        token={token}
        senderName={data.senderName}
        defaultRecipientName={data.recipientName}
        previewMode={previewMode}
      />

      {audio.hasMusic &&
        playerOpen &&
        (data.playerStyle === 'cassette' ? (
          <PersianVintageCassettePlayer
            open={playerOpen}
            onClose={() => setPlayerOpen(false)}
            audio={audio}
            reducedMotion={reducedMotion}
          />
        ) : (
          <BurgundyVintagePlayer
            open={playerOpen}
            onClose={() => setPlayerOpen(false)}
            audio={audio}
          />
        ))}
    </div>
  );
}
