'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import type { CreationConfig } from '@/lib/validation/creation';
import { NEW_YEAR_COPY, type NewYearLocale } from './copy';

interface NewYearLivePreviewProps {
  config: CreationConfig;
  variant?: 'sidebar' | 'full';
}

export function NewYearLivePreview({
  config,
  variant = 'sidebar',
}: NewYearLivePreviewProps) {
  const rawLocale = useLocale();
  const locale: NewYearLocale =
    rawLocale === 'ru' || rawLocale === 'en' || rawLocale === 'uz' ? rawLocale : 'uz';
  const copy = NEW_YEAR_COPY[locale];

  const [scene, setScene] = useState<'envelope' | 'greeting' | 'body'>('envelope');

  const recipient = config.content.recipient?.trim() || '';
  const sender = config.content.signature?.trim() || '';
  const heading = config.content.title?.trim() || copy.defaultHeading;
  const body = config.content.body?.trim() || '';

  const scriptFont =
    locale === 'ru'
      ? 'var(--font-great-vibes), cursive'
      : 'var(--font-pinyon-script), var(--font-great-vibes), cursive';

  const maxWidthClass = variant === 'full' ? 'max-w-[380px]' : 'max-w-[310px]';

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* Scene switcher with smooth sliding active-pill indicator */}
      {(() => {
        const tabs = [
          { id: 'envelope' as const, label: locale === 'ru' ? 'Конверт' : locale === 'en' ? 'Envelope' : 'Konvert' },
          { id: 'greeting' as const, label: locale === 'ru' ? 'Поздрав.' : locale === 'en' ? 'Greeting' : 'Tabrik' },
          { id: 'body' as const, label: locale === 'ru' ? 'Письмо' : locale === 'en' ? 'Letter' : 'Matn' },
        ];
        const activeIdx = Math.max(0, tabs.findIndex((t) => t.id === scene));
        return (
          <div
            className="glass-pill relative grid w-full max-w-[270px] grid-cols-3 rounded-full p-1 text-[10px] uppercase tracking-[0.14em]"
            role="tablist"
            aria-label="New Year preview scene"
            style={{
              background: 'rgba(60, 11, 14, 0.72)',
              borderColor: 'rgba(201, 147, 90, 0.44)',
              boxShadow:
                'inset 0 1px 0 rgba(255, 235, 205, 0.22), 0 8px 20px rgba(14, 1, 5, 0.32)',
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-1 left-1 top-1 rounded-full bg-gradient-to-b from-[#EFC06F] to-[#C9935A] shadow-[0_2px_10px_rgba(201,147,90,0.45)]"
              style={{
                width: 'calc((100% - 8px) / 3)',
                transform: `translateX(${activeIdx * 100}%)`,
                transition: 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
            {tabs.map((tab) => {
              const active = scene === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setScene(tab.id)}
                  className={`tactile-press relative z-10 cursor-pointer rounded-full px-2 py-1.5 font-label-sans transition-colors ${
                    active
                      ? 'font-semibold text-[#2A080A]'
                      : 'text-[#F5E6DA]/80 hover:text-[#F5E6DA]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        );
      })()}

      {/* Contained 9:16 artboard (no position: fixed) */}
      <div
        className={`relative w-full ${maxWidthClass} aspect-[9/16] overflow-hidden rounded-[18px] shadow-[0_20px_50px_rgba(0,0,0,0.45)]`}
        style={{ background: '#3C0B0E' }}
      >
        {/* Velvet background */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/newyear/bg.webp"
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          decoding="async"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 44%, rgba(102,34,34,0.22) 0%, rgba(60,11,14,0.52) 72%, rgba(28,5,7,0.72) 100%)',
          }}
        />

        {/* Scene content */}
        {scene === 'envelope' && (
          <div className="relative z-10 flex h-full flex-col items-center justify-center px-[14%] text-center">
            <p
              className="mb-[5%] leading-[1.15] text-[#E0B060]"
              style={{
                fontFamily: scriptFont,
                fontSize: variant === 'full' ? '26px' : '22px',
                textShadow: '0 2px 10px rgba(0,0,0,0.45)',
              }}
            >
              {copy.lockedTitle}
            </p>
            <p
              className="mb-[10%] tabular-nums tracking-[0.06em] text-[#F5E6DA]"
              style={{
                fontFamily: 'var(--font-cormorant), Georgia, serif',
                fontSize: variant === 'full' ? '26px' : '21px',
              }}
            >
              00:00:00
            </p>

            {/* Envelope + flap + wax seal */}
            <div className="relative w-full aspect-[900/672]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/newyear/envelope-flap.webp"
                alt=""
                className="pointer-events-none absolute left-0 top-0 z-20 w-full object-contain"
                decoding="async"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/newyear/envelope-body.webp"
                alt=""
                className="pointer-events-none absolute inset-0 z-10 h-full w-full object-contain"
                decoding="async"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/newyear/seal.webp"
                alt=""
                className="pointer-events-none absolute left-1/2 top-[53%] z-30 w-[23%] -translate-x-1/2 -translate-y-1/2 object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.5)]"
                decoding="async"
              />
            </div>

            <p
              className="mt-[10%] uppercase tracking-[0.26em] text-[#F5E6DA]/60"
              style={{
                fontFamily: 'var(--font-montserrat), sans-serif',
                fontSize: '9px',
              }}
            >
              {copy.hintLocked}
            </p>
          </div>
        )}

        {scene === 'greeting' && (
          <div className="relative z-10 flex h-full flex-col items-center justify-center px-[16%] text-center">
            <div className="relative mb-3 w-[68%]">
              <div
                className="pointer-events-none absolute inset-0 rounded-full opacity-60 blur-2xl"
                style={{
                  background:
                    'radial-gradient(circle, rgba(239,192,111,0.45) 0%, transparent 70%)',
                }}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/newyear/tree.webp"
                alt=""
                className="relative z-10 mx-auto w-full object-contain"
                decoding="async"
              />
            </div>
            <p
              className="uppercase tracking-[0.24em] text-[#F5E6DA]/85"
              style={{
                fontFamily: 'var(--font-montserrat), sans-serif',
                fontSize: '9px',
              }}
            >
              {copy.dearPrefix}
              {recipient ? ` ${recipient}` : ''}
            </p>
            <p
              className="mt-1 leading-[0.95] text-[#F0B8A8]"
              style={{
                fontFamily: scriptFont,
                fontSize: variant === 'full' ? '44px' : '36px',
              }}
            >
              {copy.happyNewYearLine}
            </p>
            <p
              className="mt-1 uppercase tracking-[0.14em] text-[#F5E6DA]"
              style={{
                fontFamily: 'var(--font-cormorant), Georgia, serif',
                fontSize: variant === 'full' ? '26px' : '22px',
              }}
            >
              {copy.blessedWord}
            </p>
            {sender && (
              <div className="mt-3">
                <p
                  className="uppercase tracking-[0.24em] text-[#F5E6DA]/65"
                  style={{
                    fontFamily: 'var(--font-montserrat), sans-serif',
                    fontSize: '8px',
                  }}
                >
                  {copy.fromLabel}
                </p>
                <p
                  className="text-[#E0B060]"
                  style={{
                    fontFamily: scriptFont,
                    fontSize: variant === 'full' ? '28px' : '22px',
                  }}
                >
                  {sender}
                </p>
              </div>
            )}
          </div>
        )}

        {scene === 'body' && (
          <div className="relative z-10 flex h-full flex-col items-center justify-center px-[18%] text-center">
            <p
              className="text-[#E0B060]"
              style={{
                fontFamily: scriptFont,
                fontSize: variant === 'full' ? '30px' : '24px',
              }}
            >
              {heading}
            </p>
            <div className="my-3 h-px w-[52%] bg-[#B98A55]/85" />
            <p
              className="line-clamp-8 whitespace-pre-wrap leading-[1.6] text-[#F5E6DA]"
              style={{
                fontFamily: 'var(--font-cormorant), Georgia, serif',
                fontSize: variant === 'full' ? '15px' : '13px',
              }}
            >
              {body ||
                (locale === 'ru'
                  ? 'Здесь появится текст вашего новогоднего письма.'
                  : locale === 'en'
                    ? 'Your New Year letter message will appear here.'
                    : 'Bu yerda Yangi yil xatingiz matni ko‘rinadi.')}
            </p>
            {sender && (
              <p
                className="mt-4 text-[#E0B060]"
                style={{
                  fontFamily: scriptFont,
                  fontSize: variant === 'full' ? '22px' : '18px',
                }}
              >
                {sender}
              </p>
            )}
          </div>
        )}

        {/* Fixed embossed rose frame on top */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/newyear/frame.webp"
          alt=""
          className="pointer-events-none absolute inset-0 z-20 h-full w-full object-fill"
          decoding="async"
        />
      </div>
    </div>
  );
}

export default NewYearLivePreview;
