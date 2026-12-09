import React from 'react';
import { Link } from '@/i18n/navigation';

interface EmptyStateProps {
  title: string;
  body: string;
  actionLabel?: string;
  actionHref?: string;
}

export function EmptyState({ title, body, actionLabel, actionHref }: EmptyStateProps) {
  return (
    <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center">
      <h3 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[var(--color-text-primary)]">
        {title}
      </h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-[var(--color-text-secondary)]">{body}</p>
      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="mt-5 inline-block rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 py-2 text-xs uppercase tracking-wider text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
