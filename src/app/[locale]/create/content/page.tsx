'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useLocale, useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import {
  buildWeddingSummaryTitle,
  formatLocalizedWeekdayDate,
  resolveWeddingConfig,
} from '@/lib/invitation/wedding-config';
import { isSafeHttpsUrl, type WeddingConfig } from '@/lib/validation/creation';
import type { InvitationLocale } from '@/components/invitation/demoContent';

const WeddingPhotoSlotsEditor = dynamic(
  () =>
    import('@/components/invitation/WeddingPhotoSlotsEditor').then(
      (m) => m.WeddingPhotoSlotsEditor,
    ),
  { ssr: false },
);

const CONTENT_LIMITS = {
  title: 60,
  recipient: 40,
  body: 1200,
  signature: 40,
} as const;

const WEDDING_LIMITS = {
  brideName: 80,
  groomName: 80,
  monogram: 2,
  heading: 120,
  message: 240,
  date: 80,
  time: 60,
  venueName: 120,
  venueAddress: 200,
  mapUrl: 500,
  rsvpContactName: 100,
  rsvpContactPhone: 60,
  rsvpDeadline: 80,
  website: 160,
} as const;

export default function ContentStepPage() {
  const t = useTranslations('wizard');
  const tStatus = useTranslations('status');
  const locale = useLocale() as InvitationLocale;
  const { creationId, config, isLoading, updateConfig } = useCreation();

  const [mapUrlDraft, setMapUrlDraft] = useState('');
  const [mapUrlError, setMapUrlError] = useState(false);

  const isWedding = config?.occasion === 'wedding';
  const wedding = config ? resolveWeddingConfig(config, locale) : null;

  useEffect(() => {
    if (wedding) {
      setMapUrlDraft(wedding.mapUrl);
      setMapUrlError(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config?.occasion, wedding?.mapUrl]);

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">{tStatus('loading')}</p>;
  }

  if (isWedding && wedding) {
    const patchWedding = (patch: Partial<WeddingConfig>) => {
      const nextWedding: WeddingConfig = {
        ...wedding,
        ...patch,
      };
      const summaryTitle = buildWeddingSummaryTitle(nextWedding);
      updateConfig({
        wedding: nextWedding,
        content: {
          ...config.content,
          title: summaryTitle.slice(0, 160),
          body: (nextWedding.message || nextWedding.heading || summaryTitle).slice(0, 1200),
        },
      });
    };

    const handleDatePickerChange = (iso: string) => {
      const formatted = iso
        ? formatLocalizedWeekdayDate(iso, locale, wedding.date)
        : wedding.date;
      patchWedding({
        eventDateIso: iso,
        date: formatted,
      });
    };

    const handleMapUrlChange = (raw: string) => {
      const clipped = raw.slice(0, WEDDING_LIMITS.mapUrl);
      setMapUrlDraft(clipped);
      const trimmed = clipped.trim();
      if (!trimmed) {
        setMapUrlError(false);
        patchWedding({ mapUrl: '' });
      } else if (isSafeHttpsUrl(trimmed)) {
        setMapUrlError(false);
        patchWedding({ mapUrl: trimmed });
      } else {
        setMapUrlError(true);
      }
    };

    const inputClass =
      'mt-1.5 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]';
    const labelClass =
      'font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]';

    return (
      <div data-testid="wedding-content-editor">
        <h1 className="font-script-accent text-4xl text-[var(--color-text-primary)] sm:text-5xl">
          {t('weddingEditorTitle')}
        </h1>
        <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">
          {t('weddingEditorSub')}
        </p>

        <div className="mt-6 space-y-5">
          {/* Wedding Template Selector: Editorial Collage vs Save the Date */}
          <div className="sticker-base sticker-scallop space-y-3 p-5 sm:p-6">
            <p className="font-label-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6a1628]">
              {t('weddingTemplateSection')}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    id: 'editorial-collage' as const,
                    titleKey: 'weddingTemplateEditorialTitle',
                    descKey: 'weddingTemplateEditorialDesc',
                  },
                  {
                    id: 'save-the-date' as const,
                    titleKey: 'weddingTemplateSaveTheDateTitle',
                    descKey: 'weddingTemplateSaveTheDateDesc',
                  },
                ] as const
              ).map((tpl) => {
                const active = (wedding.template ?? 'editorial-collage') === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`wedding-template-${tpl.id}`}
                    onClick={() => patchWedding({ template: tpl.id })}
                    className={`cursor-pointer rounded-[var(--radius-control)] border p-4 text-left transition-colors ${
                      active
                        ? 'border-[#6a1628] bg-[#6a1628] text-[#fbf6ee]'
                        : 'border-[#b79a62]/50 bg-[#fffdf9] text-[#2d181c] hover:border-[#6a1628]'
                    }`}
                  >
                    <p className="font-[family-name:var(--font-display)] text-base font-semibold">
                      {t(tpl.titleKey)}
                    </p>
                    <p className={`mt-1 text-xs leading-relaxed ${active ? 'text-[#f4ecdd]/85' : 'text-[#5c4347]'}`}>
                      {t(tpl.descKey)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Couple Names, Monogram & Invitation Heading / Message */}
          <div className="sticker-base sticker-scallop space-y-4 p-5 sm:p-6">
            <p className="font-label-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6a1628]">
              {t('weddingSectionCouple')}
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="wedding-bride-name" className={labelClass}>
                  {t('weddingBrideNameLabel')}
                </label>
                <input
                  id="wedding-bride-name"
                  type="text"
                  maxLength={WEDDING_LIMITS.brideName}
                  value={wedding.brideName}
                  onChange={(e) =>
                    patchWedding({
                      brideName: e.target.value.slice(0, WEDDING_LIMITS.brideName),
                    })
                  }
                  data-testid="wedding-bride-name-input"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="wedding-groom-name" className={labelClass}>
                  {t('weddingGroomNameLabel')}
                </label>
                <input
                  id="wedding-groom-name"
                  type="text"
                  maxLength={WEDDING_LIMITS.groomName}
                  value={wedding.groomName}
                  onChange={(e) =>
                    patchWedding({
                      groomName: e.target.value.slice(0, WEDDING_LIMITS.groomName),
                    })
                  }
                  data-testid="wedding-groom-name-input"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-[1fr_130px]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="wedding-heading" className={labelClass}>
                    {t('weddingHeadingLabel')}
                  </label>
                  <span className="font-label-sans text-[11px] tabular-nums text-[#5c4347]">
                    {wedding.heading.length} / {WEDDING_LIMITS.heading}
                  </span>
                </div>
                <input
                  id="wedding-heading"
                  type="text"
                  maxLength={WEDDING_LIMITS.heading}
                  value={wedding.heading}
                  onChange={(e) =>
                    patchWedding({
                      heading: e.target.value.slice(0, WEDDING_LIMITS.heading),
                    })
                  }
                  data-testid="wedding-heading-input"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="wedding-monogram" className={labelClass}>
                  {t('weddingMonogramLabel')}
                </label>
                <input
                  id="wedding-monogram"
                  type="text"
                  maxLength={WEDDING_LIMITS.monogram}
                  value={wedding.monogram}
                  placeholder="K"
                  onChange={(e) =>
                    patchWedding({
                      monogram: e.target.value.slice(0, WEDDING_LIMITS.monogram).toUpperCase(),
                    })
                  }
                  data-testid="wedding-monogram-input"
                  className={`${inputClass} text-center uppercase`}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="wedding-message" className={labelClass}>
                  {t('weddingMessageLabel')}
                </label>
                <span className="font-label-sans text-[11px] tabular-nums text-[#5c4347]">
                  {wedding.message.length} / {WEDDING_LIMITS.message}
                </span>
              </div>
              <textarea
                id="wedding-message"
                rows={3}
                maxLength={WEDDING_LIMITS.message}
                value={wedding.message}
                onChange={(e) =>
                  patchWedding({
                    message: e.target.value.slice(0, WEDDING_LIMITS.message),
                  })
                }
                data-testid="wedding-message-input"
                className="mt-1.5 w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm leading-relaxed text-[#2d181c]"
              />
            </div>
          </div>

          {/* Save the Date custom cover & envelope texts */}
          {wedding.template === 'save-the-date' && (
            <div className="sticker-base sticker-scallop space-y-4 p-5 sm:p-6">
              <p className="font-label-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6a1628]">
                {t('weddingSaveTheDateTextsSection')}
              </p>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="wedding-std-overline" className={labelClass}>
                    {t('weddingStdOverlineLabel')}
                  </label>
                  <input
                    id="wedding-std-overline"
                    type="text"
                    maxLength={100}
                    placeholder={t('weddingStdOverlinePlaceholder')}
                    value={wedding.overline ?? ''}
                    onChange={(e) => patchWedding({ overline: e.target.value.slice(0, 100) })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="wedding-std-title" className={labelClass}>
                    {t('weddingStdTitleLabel')}
                  </label>
                  <input
                    id="wedding-std-title"
                    type="text"
                    maxLength={80}
                    placeholder="Save The Date"
                    value={wedding.saveTheDateTitle ?? ''}
                    onChange={(e) => patchWedding({ saveTheDateTitle: e.target.value.slice(0, 80) })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="wedding-std-tap" className={labelClass}>
                    {t('weddingStdTapLabel')}
                  </label>
                  <input
                    id="wedding-std-tap"
                    type="text"
                    maxLength={60}
                    placeholder={t('weddingStdTapPlaceholder')}
                    value={wedding.tapLabel ?? ''}
                    onChange={(e) => patchWedding({ tapLabel: e.target.value.slice(0, 60) })}
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          )}

          {/* 5 Photos with crop */}
          <WeddingPhotoSlotsEditor
            creationId={creationId}
            photos={wedding.photos ?? {}}
            template={wedding.template ?? 'editorial-collage'}
            onChangePhotos={(nextPhotos) => patchWedding({ photos: nextPhotos })}
          />

          {/* Date Picker (auto MM.DD.YY + Weekday), Time & Venue */}
          <div className="sticker-base sticker-scallop space-y-4 p-5 sm:p-6">
            <p className="font-label-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6a1628]">
              {t('weddingSectionSchedule')}
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="wedding-date" className={labelClass}>
                  {t('weddingDateLabel')}
                </label>
                <input
                  id="wedding-date"
                  type="date"
                  value={wedding.eventDateIso}
                  onChange={(e) => handleDatePickerChange(e.target.value)}
                  data-testid="wedding-date-input"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="wedding-time" className={labelClass}>
                  {t('weddingTimeLabel')}
                </label>
                <input
                  id="wedding-time"
                  type="text"
                  maxLength={WEDDING_LIMITS.time}
                  value={wedding.time}
                  onChange={(e) =>
                    patchWedding({ time: e.target.value.slice(0, WEDDING_LIMITS.time) })
                  }
                  data-testid="wedding-time-input"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label htmlFor="wedding-venue-name" className={labelClass}>
                {t('weddingVenueNameLabel')}
              </label>
              <input
                id="wedding-venue-name"
                type="text"
                maxLength={WEDDING_LIMITS.venueName}
                value={wedding.venueName}
                onChange={(e) =>
                  patchWedding({
                    venueName: e.target.value.slice(0, WEDDING_LIMITS.venueName),
                  })
                }
                data-testid="wedding-venue-name-input"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="wedding-venue-address" className={labelClass}>
                {t('weddingVenueAddressLabel')}
              </label>
              <textarea
                id="wedding-venue-address"
                rows={2}
                maxLength={WEDDING_LIMITS.venueAddress}
                value={wedding.venueAddress}
                onChange={(e) =>
                  patchWedding({
                    venueAddress: e.target.value.slice(0, WEDDING_LIMITS.venueAddress),
                  })
                }
                data-testid="wedding-venue-address-input"
                className="mt-1.5 w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm leading-relaxed text-[#2d181c]"
              />
            </div>

            <div>
              <label htmlFor="wedding-map-url" className={labelClass}>
                {t('weddingMapUrlLabel')}
              </label>
              <input
                id="wedding-map-url"
                type="url"
                maxLength={WEDDING_LIMITS.mapUrl}
                value={mapUrlDraft}
                placeholder="https://maps.google.com/..."
                onChange={(e) => handleMapUrlChange(e.target.value)}
                data-testid="wedding-map-url-input"
                className={inputClass}
              />
              {mapUrlError && (
                <p role="alert" className="mt-1 text-xs text-[#9b1c2e]">
                  {t('weddingMapUrlError')}
                </p>
              )}
            </div>
          </div>

          {/* RSVP Contact & Deadline */}
          <div className="sticker-base sticker-scallop space-y-4 p-5 sm:p-6">
            <p className="font-label-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6a1628]">
              {t('weddingSectionRsvp')}
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="wedding-rsvp-contact-name" className={labelClass}>
                  {t('weddingRsvpContactNameLabel')}
                </label>
                <input
                  id="wedding-rsvp-contact-name"
                  type="text"
                  maxLength={WEDDING_LIMITS.rsvpContactName}
                  value={wedding.rsvpContactName}
                  onChange={(e) =>
                    patchWedding({
                      rsvpContactName: e.target.value.slice(0, WEDDING_LIMITS.rsvpContactName),
                    })
                  }
                  data-testid="wedding-rsvp-contact-name-input"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="wedding-rsvp-contact-phone" className={labelClass}>
                  {t('weddingRsvpContactPhoneLabel')}
                </label>
                <input
                  id="wedding-rsvp-contact-phone"
                  type="text"
                  maxLength={WEDDING_LIMITS.rsvpContactPhone}
                  value={wedding.rsvpContactPhone}
                  onChange={(e) =>
                    patchWedding({
                      rsvpContactPhone: e.target.value.slice(0, WEDDING_LIMITS.rsvpContactPhone),
                    })
                  }
                  data-testid="wedding-rsvp-contact-phone-input"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="wedding-rsvp-deadline" className={labelClass}>
                  {t('weddingRsvpDeadlineLabel')}
                </label>
                <input
                  id="wedding-rsvp-deadline"
                  type="text"
                  maxLength={WEDDING_LIMITS.rsvpDeadline}
                  value={wedding.rsvpDeadline}
                  onChange={(e) =>
                    patchWedding({
                      rsvpDeadline: e.target.value.slice(0, WEDDING_LIMITS.rsvpDeadline),
                    })
                  }
                  data-testid="wedding-rsvp-deadline-input"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="wedding-website" className={labelClass}>
                  {t('weddingWebsiteLabel')}
                </label>
                <input
                  id="wedding-website"
                  type="text"
                  maxLength={WEDDING_LIMITS.website}
                  value={wedding.website}
                  onChange={(e) =>
                    patchWedding({
                      website: e.target.value.slice(0, WEDDING_LIMITS.website),
                    })
                  }
                  data-testid="wedding-website-input"
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        </div>

        <WizardNavigation currentStep="content" />
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-script-accent text-4xl text-[var(--color-text-primary)] sm:text-5xl">
        {t('contentTitle')}
      </h1>
      <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">{t('contentSub')}</p>

      <div className="mt-6">
        <div className="sticker-base sticker-scallop space-y-4 p-5 sm:p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]">
                {t('letterTitleLabel')}
              </label>
              <span className="font-label-sans text-[11px] tabular-nums text-[#5c4347]">
                {config.content.title.length} / {CONTENT_LIMITS.title}
              </span>
            </div>
            <input
              type="text"
              maxLength={CONTENT_LIMITS.title}
              value={config.content.title}
              onChange={(e) =>
                updateConfig({
                  content: {
                    ...config.content,
                    title: e.target.value.slice(0, CONTENT_LIMITS.title),
                  },
                })
              }
              className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]">
                {t('recipientLabel')}
              </label>
              <span className="font-label-sans text-[11px] tabular-nums text-[#5c4347]">
                {config.content.recipient.length} / {CONTENT_LIMITS.recipient}
              </span>
            </div>
            <input
              type="text"
              maxLength={CONTENT_LIMITS.recipient}
              value={config.content.recipient}
              onChange={(e) =>
                updateConfig({
                  content: {
                    ...config.content,
                    recipient: e.target.value.slice(0, CONTENT_LIMITS.recipient),
                  },
                })
              }
              className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]">
                {t('bodyLabel')}
              </label>
              <span className="font-label-sans text-[11px] tabular-nums text-[#5c4347]">
                {config.content.body.length} / {CONTENT_LIMITS.body}
              </span>
            </div>
            <textarea
              rows={7}
              maxLength={CONTENT_LIMITS.body}
              value={config.content.body}
              placeholder={t('bodyPlaceholder')}
              onChange={(e) =>
                updateConfig({
                  content: {
                    ...config.content,
                    body: e.target.value.slice(0, CONTENT_LIMITS.body),
                  },
                })
              }
              className="mt-1.5 w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm leading-relaxed text-[#2d181c]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]">
                {t('signatureLabel')}
              </label>
              <span className="font-label-sans text-[11px] tabular-nums text-[#5c4347]">
                {config.content.signature.length} / {CONTENT_LIMITS.signature}
              </span>
            </div>
            <input
              type="text"
              maxLength={CONTENT_LIMITS.signature}
              value={config.content.signature}
              onChange={(e) =>
                updateConfig({
                  content: {
                    ...config.content,
                    signature: e.target.value.slice(0, CONTENT_LIMITS.signature),
                  },
                })
              }
              className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]"
            />
          </div>
        </div>
      </div>

      <WizardNavigation currentStep="content" />
    </div>
  );
}
