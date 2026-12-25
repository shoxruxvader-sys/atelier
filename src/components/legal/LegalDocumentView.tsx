import React from 'react';
import { Link } from '@/i18n/navigation';
import type { LegalDocumentCopy } from '@/lib/legal/content';
import { DEFAULT_CONTACT_URL, getContactEmail } from '@/lib/seo/site-url';

export function LegalDocumentView({
  doc,
  otherHref,
}: {
  doc: LegalDocumentCopy;
  otherHref: '/privacy' | '/terms';
}) {
  const contactEmail = getContactEmail();

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-card)] sm:p-10">
        <p className="text-[11px] uppercase tracking-[0.26em] text-[var(--color-accent-gold)]">
          {doc.eyebrow}
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-semibold text-[var(--color-text-primary)] sm:text-4xl">
          {doc.title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[var(--color-text-secondary)]">
          {doc.subtitle}
        </p>
        <p className="mt-4 text-xs uppercase tracking-[0.16em] text-[var(--color-text-secondary)]/80">
          {doc.updatedLabel}: {doc.updatedDate}
        </p>

        <div className="mt-8 space-y-8 border-t border-[var(--color-border)] pt-8">
          {doc.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--color-text-primary)] sm:text-2xl">
                {section.heading}
              </h2>
              {section.paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  className="mt-2.5 text-sm leading-relaxed text-[var(--color-text-secondary)] sm:text-base"
                >
                  {p}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[var(--color-text-secondary)] sm:text-base">
                  {section.bullets.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <section className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 p-5">
            <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--color-text-primary)]">
              {doc.contactTitle}
            </h2>
            {contactEmail ? (
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                {doc.contactBodyWithEmail}{' '}
                <a
                  href={`mailto:${contactEmail}`}
                  className="font-medium text-[var(--color-text-primary)] underline underline-offset-4"
                >
                  {contactEmail}
                </a>
              </p>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                {doc.contactBodyFallback}{' '}
                <a
                  href={DEFAULT_CONTACT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[var(--color-text-primary)] underline underline-offset-4"
                >
                  {doc.contactFallbackLinkText}
                </a>
              </p>
            )}
          </section>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-6 text-xs uppercase tracking-wider">
          <Link
            href="/"
            className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            ← {doc.backHomeLabel}
          </Link>
          <Link
            href={otherHref}
            className="text-[var(--color-text-primary)] underline underline-offset-4"
          >
            {doc.otherDocLabel} →
          </Link>
        </div>
      </div>
    </article>
  );
}
