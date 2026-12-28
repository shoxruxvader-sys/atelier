import React from 'react';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

interface DemoCardSpec {
  id: 'love' | 'birthday' | 'wedding';
  href: '/demo/love' | '/demo/birthday' | '/invitation';
  image: string;
  sealImage: string;
  tagKey: 'demos.loveTag' | 'demos.birthdayTag' | 'demos.weddingTag';
  titleKey: 'demos.loveTitle' | 'demos.birthdayTitle' | 'demos.weddingTitle';
  descKey: 'demos.loveDesc' | 'demos.birthdayDesc' | 'demos.weddingDesc';
}

const DEMO_CARDS: readonly DemoCardSpec[] = [
  {
    id: 'love',
    href: '/demo/love',
    image: '/assets/editorial/collection-rose-edit.webp',
    sealImage: '/assets/seals/seal0.webp',
    tagKey: 'demos.loveTag',
    titleKey: 'demos.loveTitle',
    descKey: 'demos.loveDesc',
  },
  {
    id: 'birthday',
    href: '/demo/birthday',
    image: '/assets/editorial/collection-keepsake.webp',
    sealImage: '/assets/seals/seal2.webp',
    tagKey: 'demos.birthdayTag',
    titleKey: 'demos.birthdayTitle',
    descKey: 'demos.birthdayDesc',
  },
  {
    id: 'wedding',
    href: '/invitation',
    image: '/assets/editorial/collection-blanc-rouge.webp',
    sealImage: '/assets/seals/seal5.webp',
    tagKey: 'demos.weddingTag',
    titleKey: 'demos.weddingTitle',
    descKey: 'demos.weddingDesc',
  },
];

export async function LiveDemosSection() {
  const t = await getTranslations('home');

  return (
    <section
      id="section-live-demos"
      data-testid="live-demos-section"
      className="bg-[#F6F0E4] py-20 text-[#221D17]"
    >
      <div className="mx-auto max-w-6xl px-6 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[11px] uppercase tracking-[0.26em] text-[#7C5C34]">
              — {t('demos.eyebrow')}
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-semibold leading-tight text-[#221D17] sm:text-5xl">
              {t('demos.title')}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#4A4136] sm:text-base">
              {t('demos.subtitle')}
            </p>
          </div>
          <span className="inline-flex items-center rounded-full border border-[#7C5C34]/35 bg-[#FFFDF7] px-4 py-1.5 text-[11px] uppercase tracking-[0.18em] text-[#6A2230]">
            ✦ {t('demos.noSignIn')}
          </span>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_CARDS.map((card) => (
            <Link
              key={card.id}
              href={card.href}
              prefetch={false}
              data-testid={`live-demo-card-${card.id}`}
              className="group flex flex-col overflow-hidden rounded-[8px] border border-[#221D17]/14 bg-[#FFFDF7] shadow-[0_14px_34px_rgba(34,29,23,0.08)] transition-all duration-300 hover:-translate-y-1 hover:border-[#6A2230]/40 hover:shadow-[0_22px_46px_rgba(66,11,19,0.16)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6A2230]"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#3B0A11]">
                <Image
                  src={card.image}
                  alt={t(card.titleKey)}
                  fill
                  sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 33vw"
                  loading="lazy"
                  quality={72}
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#240409]/75 via-[#240409]/15 to-transparent"
                />
                <span className="absolute left-4 top-4 rounded-full border border-[#F4ECDD]/35 bg-[#2B060C]/75 px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-[#F4ECDD] backdrop-blur-sm">
                  {t(card.tagKey)}
                </span>
                <div
                  aria-hidden="true"
                  className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full border border-[#D4B57E]/55 bg-[#2B060C]/75 p-1.5 shadow-md"
                >
                  <img
                    src={card.sealImage}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <h3 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[#221D17] transition-colors group-hover:text-[#6A2230]">
                    {t(card.titleKey)}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#4A4136]">
                    {t(card.descKey)}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-[#221D17]/10 pt-4">
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6A2230]">
                    {t('demos.openDemo')}
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-sm text-[#6A2230] transition-transform duration-200 group-hover:translate-x-1"
                  >
                    →
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
