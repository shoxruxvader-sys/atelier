import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement('a', { href, ...rest }, children),
}));

import { generateMetadata as generateLetterMetadata } from '@/app/[locale]/l/[slug]/layout';
import { LegalDocumentView } from '@/components/legal/LegalDocumentView';
import { PRIVACY_POLICY, TERMS_OF_SERVICE } from '@/lib/legal/content';
import { getContactEmail, getLegalContact, getLocalizedLetterMeta } from '@/lib/seo/site-url';

const ORIGINAL_CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

afterEach(() => {
  if (ORIGINAL_CONTACT_EMAIL === undefined) {
    delete process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  } else {
    process.env.NEXT_PUBLIC_CONTACT_EMAIL = ORIGINAL_CONTACT_EMAIL;
  }
});

describe('Privacy & SEO — private letter /l/[slug] generateMetadata', () => {
  it('enforces noindex, nofollow, nocache and googleBot noindex for every locale without leaking slug', async () => {
    const secretSlug = 'super-secret-letter-slug-999';

    for (const locale of ['uz', 'en', 'ru'] as const) {
      const metadata = await generateLetterMetadata({
        params: Promise.resolve({ locale, slug: secretSlug }),
      });

      expect(metadata.robots).toMatchObject({
        index: false,
        follow: false,
        nocache: true,
        googleBot: {
          index: false,
          follow: false,
        },
      });

      // Private slug must never be echoed into metadata
      expect(JSON.stringify(metadata)).not.toContain(secretSlug);
    }
  });

  it('returns localized titles, descriptions, OG locale, and Twitter metadata for uz, en, and ru', async () => {
    const uz = await generateLetterMetadata({
      params: Promise.resolve({ locale: 'uz', slug: 'abc123' }),
    });
    expect(uz.title).toEqual({ absolute: 'Sizga xat bor — Letters Atelier' });
    expect(uz.description).toContain('mum muhrli');
    expect(uz.openGraph).toMatchObject({
      type: 'website',
      locale: 'uz_UZ',
      title: 'Sizga xat bor — Letters Atelier',
      description: 'Xatni o‘qish uchun mum muhrni bosing.',
    });
    expect(uz.twitter).toMatchObject({
      card: 'summary_large_image',
      title: 'Sizga xat bor — Letters Atelier',
      description: 'Xatni o‘qish uchun mum muhrni bosing.',
    });

    const en = await generateLetterMetadata({
      params: Promise.resolve({ locale: 'en', slug: 'abc123' }),
    });
    expect(en.title).toEqual({ absolute: 'You have a letter — Letters Atelier' });
    expect(en.description).toContain('sealed parchment letter');
    expect(en.openGraph).toMatchObject({
      type: 'website',
      locale: 'en_US',
      title: 'You have a letter — Letters Atelier',
      description: 'Break the wax seal to read your letter.',
    });
    expect(en.twitter).toMatchObject({
      card: 'summary_large_image',
      title: 'You have a letter — Letters Atelier',
      description: 'Break the wax seal to read your letter.',
    });

    const ru = await generateLetterMetadata({
      params: Promise.resolve({ locale: 'ru', slug: 'abc123' }),
    });
    expect(ru.title).toEqual({ absolute: 'Вам пришло письмо — Letters Atelier' });
    expect(ru.description).toContain('сургучной печатью');
    expect(ru.openGraph).toMatchObject({
      type: 'website',
      locale: 'ru_RU',
      title: 'Вам пришло письмо — Letters Atelier',
      description: 'Сломайте сургучную печать, чтобы прочитать письмо.',
    });
    expect(ru.twitter).toMatchObject({
      card: 'summary_large_image',
      title: 'Вам пришло письмо — Letters Atelier',
      description: 'Сломайте сургучную печать, чтобы прочитать письмо.',
    });
  });

  it('falls back safely to default uz metadata when locale is unknown', async () => {
    const fallback = await generateLetterMetadata({
      params: Promise.resolve({ locale: 'fr', slug: 'abc123' }),
    });
    const uzMeta = getLocalizedLetterMeta('uz');
    expect(fallback.title).toEqual({ absolute: uzMeta.title });
    expect(fallback.openGraph).toMatchObject({
      locale: 'uz_UZ',
      title: uzMeta.ogTitle,
    });
  });
});

describe('Privacy & SEO — LegalDocumentView & legal contact rendering', () => {
  it('never outputs a github.com URL when NEXT_PUBLIC_CONTACT_EMAIL is unset or invalid', () => {
    for (const invalidValue of [undefined, '', '   ', 'not-an-email', '@broken']) {
      if (invalidValue === undefined) {
        delete process.env.NEXT_PUBLIC_CONTACT_EMAIL;
      } else {
        process.env.NEXT_PUBLIC_CONTACT_EMAIL = invalidValue;
      }

      expect(getContactEmail()).toBeNull();
      expect(getLegalContact()).toEqual({ kind: 'unavailable' });

      for (const locale of ['uz', 'en', 'ru'] as const) {
        const privacyHtml = renderToStaticMarkup(
          React.createElement(LegalDocumentView, {
            doc: PRIVACY_POLICY[locale],
            otherHref: '/terms',
          }),
        );
        const termsHtml = renderToStaticMarkup(
          React.createElement(LegalDocumentView, {
            doc: TERMS_OF_SERVICE[locale],
            otherHref: '/privacy',
          }),
        );

        for (const html of [privacyHtml, termsHtml]) {
          expect(html.toLowerCase()).not.toContain('github.com');
          expect(html).not.toContain('mailto:');
        }
        expect(privacyHtml).toContain(PRIVACY_POLICY[locale].contactBodyFallback);
        expect(termsHtml).toContain(TERMS_OF_SERVICE[locale].contactBodyFallback);
      }
    }
  });

  it('renders a mailto: contact link when NEXT_PUBLIC_CONTACT_EMAIL is configured', () => {
    process.env.NEXT_PUBLIC_CONTACT_EMAIL = 'support@lettersatelier.uz';

    expect(getContactEmail()).toBe('support@lettersatelier.uz');
    expect(getLegalContact()).toEqual({
      kind: 'email',
      email: 'support@lettersatelier.uz',
      href: 'mailto:support@lettersatelier.uz',
    });

    for (const locale of ['uz', 'en', 'ru'] as const) {
      const html = renderToStaticMarkup(
        React.createElement(LegalDocumentView, {
          doc: PRIVACY_POLICY[locale],
          otherHref: '/terms',
        }),
      );

      expect(html).toContain('href="mailto:support@lettersatelier.uz"');
      expect(html).toContain('>support@lettersatelier.uz<');
      expect(html.toLowerCase()).not.toContain('github.com');
    }
  });
});
