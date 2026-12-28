'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import type {
  WeddingAttendance,
  WeddingRsvpRecord,
  WeddingRsvpSummary,
} from '@/lib/creations/engagement-repository';

interface CreationListItem {
  id: string;
  title: string | null;
  occasion: string;
  locale: string;
  status: 'draft' | 'published' | 'unpublished';
  version: number;
  shareSlug: string | null;
  hasPassword: boolean;
  revokedAt: string | null;
  updatedAt: string;
  birthdayLetterId?: string | null;
  replyCount?: number;
  classicReplyCount?: number;
  openCount?: number;
  lastOpenedAt?: string | null;
  rsvpSummary?: WeddingRsvpSummary | null;
}

interface ReplyListEntry {
  id: string;
  senderLabel: string | null;
  message: string;
  createdAt: string;
}

interface PanelState<T> {
  loading: boolean;
  error: string | null;
  loaded: boolean;
  data: T;
}

function formatDateTime(iso: string, locale: AppLocale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const intlLocale = locale === 'ru' ? 'ru-RU' : locale === 'en' ? 'en-US' : 'uz-UZ';
  return new Intl.DateTimeFormat(intlLocale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function attendanceBadgeClass(attendance: WeddingAttendance): string {
  if (attendance === 'attending') {
    return 'border-[var(--color-success)]/40 bg-[var(--color-success)]/10 text-[var(--color-success)]';
  }
  if (attendance === 'declined') {
    return 'border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 text-[var(--color-danger)]';
  }
  return 'border-[var(--color-accent-gold)]/60 bg-[var(--color-surface-muted)] text-[var(--color-text-secondary)]';
}

export default function MyCreationsPage() {
  const t = useTranslations('dashboard');
  const tBirthday = useTranslations('birthday');
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const [items, setItems] = useState<CreationListItem[]>([]);
  const [authConfigured, setAuthConfigured] = useState(false);
  const [user, setUser] = useState<{ id: string; email: string | null; role: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Expandable engagement panels per creation card
  const [openRepliesId, setOpenRepliesId] = useState<string | null>(null);
  const [repliesByCreation, setRepliesByCreation] = useState<
    Record<string, PanelState<ReplyListEntry[]>>
  >({});

  const [openRsvpId, setOpenRsvpId] = useState<string | null>(null);
  const [rsvpsByCreation, setRsvpsByCreation] = useState<
    Record<string, PanelState<{ rsvps: WeddingRsvpRecord[]; summary: WeddingRsvpSummary | null }>>
  >({});

  const loadCreations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/creations', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load creations');
      const json = (await res.json()) as {
        creations: CreationListItem[];
        authConfigured: boolean;
        user: { id: string; email: string | null; role: string } | null;
      };
      setItems(json.creations ?? []);
      setAuthConfigured(Boolean(json.authConfigured));
      setUser(json.user ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load creations');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCreations();
  }, [loadCreations]);

  const handleToggleReplies = async (item: CreationListItem) => {
    if (openRepliesId === item.id) {
      setOpenRepliesId(null);
      return;
    }

    setOpenRepliesId(item.id);
    if (openRsvpId === item.id) {
      setOpenRsvpId(null);
    }

    setRepliesByCreation((prev) => ({
      ...prev,
      [item.id]: {
        loading: true,
        error: null,
        loaded: prev[item.id]?.loaded ?? false,
        data: prev[item.id]?.data ?? [],
      },
    }));

    try {
      const requests: Array<Promise<ReplyListEntry[]>> = [];

      if (item.birthdayLetterId) {
        requests.push(
          fetch(`/api/v1/birthday/letters/${encodeURIComponent(item.birthdayLetterId)}`, {
            cache: 'no-store',
          }).then(async (res) => {
            if (!res.ok) throw new Error(t('repliesLoadFailed'));
            const json = (await res.json()) as { replies?: ReplyListEntry[] };
            return json.replies ?? [];
          }),
        );
      }

      if (!item.birthdayLetterId || (item.classicReplyCount ?? 0) > 0) {
        requests.push(
          fetch(`/api/v1/creations/${encodeURIComponent(item.id)}/replies`, {
            cache: 'no-store',
          }).then(async (res) => {
            if (!res.ok) throw new Error(t('repliesLoadFailed'));
            const json = (await res.json()) as { replies?: ReplyListEntry[] };
            return json.replies ?? [];
          }),
        );
      }

      const batches = await Promise.all(requests);
      const merged = batches
        .flat()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      setRepliesByCreation((prev) => ({
        ...prev,
        [item.id]: {
          loading: false,
          error: null,
          loaded: true,
          data: merged,
        },
      }));
    } catch (err) {
      setRepliesByCreation((prev) => ({
        ...prev,
        [item.id]: {
          loading: false,
          error: err instanceof Error ? err.message : t('repliesLoadFailed'),
          loaded: false,
          data: [],
        },
      }));
    }
  };

  const handleToggleRsvps = async (item: CreationListItem) => {
    if (openRsvpId === item.id) {
      setOpenRsvpId(null);
      return;
    }

    setOpenRsvpId(item.id);
    if (openRepliesId === item.id) {
      setOpenRepliesId(null);
    }

    setRsvpsByCreation((prev) => ({
      ...prev,
      [item.id]: {
        loading: true,
        error: null,
        loaded: prev[item.id]?.loaded ?? false,
        data: prev[item.id]?.data ?? { rsvps: [], summary: item.rsvpSummary ?? null },
      },
    }));

    try {
      const res = await fetch(`/api/v1/creations/${encodeURIComponent(item.id)}/rsvps`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error(t('rsvpLoadFailed'));
      }
      const json = (await res.json()) as {
        rsvps?: WeddingRsvpRecord[];
        summary?: WeddingRsvpSummary;
      };
      setRsvpsByCreation((prev) => ({
        ...prev,
        [item.id]: {
          loading: false,
          error: null,
          loaded: true,
          data: {
            rsvps: json.rsvps ?? [],
            summary: json.summary ?? item.rsvpSummary ?? null,
          },
        },
      }));
    } catch (err) {
      setRsvpsByCreation((prev) => ({
        ...prev,
        [item.id]: {
          loading: false,
          error: err instanceof Error ? err.message : t('rsvpLoadFailed'),
          loaded: false,
          data: { rsvps: [], summary: item.rsvpSummary ?? null },
        },
      }));
    }
  };

  const handleDuplicate = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/v1/creations/${id}/duplicate`, { method: 'POST' });
      if (!res.ok) throw new Error('Duplicate failed');
      await loadCreations();
    } catch {
      setError(t('actionFailed'));
    } finally {
      setBusyId(null);
    }
  };

  const handleUnpublish = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/v1/creations/${id}/publish`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Unpublish failed');
      await loadCreations();
    } catch {
      setError(t('actionFailed'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/v1/creations/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      setItems((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
      if (openRepliesId === id) setOpenRepliesId(null);
      if (openRsvpId === id) setOpenRsvpId(null);
    } catch {
      setError(t('actionFailed'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--color-accent-gold)]">
            {t('eyebrow')}
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold">
            {t('title')}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t('subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user ? (
            <span className="rounded-full border border-[var(--color-border)] px-3 py-1 text-xs">
              {user.email}
            </span>
          ) : (
            <Link
              href="/auth/sign-in"
              className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3.5 py-2 text-xs uppercase tracking-wider hover:bg-[var(--color-surface-muted)]"
            >
              {t('signInBtn')}
            </Link>
          )}
          <Link
            href="/create"
            className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 py-2 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)]"
          >
            {t('newLetterBtn')}
          </Link>
        </div>
      </div>

      {!authConfigured && (
        <div className="mt-5 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/45 px-4 py-3 text-xs text-[var(--color-text-secondary)]">
          {t('guestModeNote')}
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-4 py-3 text-sm text-[var(--color-danger)]">
          {error}
        </div>
      )}

      <div className="mt-6">
        {loading ? (
          <p className="text-sm text-[var(--color-text-secondary)]">{t('loading')}</p>
        ) : items.length === 0 ? (
          <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center">
            <h2 className="font-[family-name:var(--font-display)] text-2xl font-semibold">
              {t('emptyTitle')}
            </h2>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">{t('emptyBody')}</p>
            <Link
              href="/create"
              className="mt-5 inline-block rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 py-2.5 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)]"
            >
              {t('newLetterBtn')}
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {items.map((item) => {
              const isPublished = item.status === 'published' && Boolean(item.shareSlug);
              const openCount = item.openCount ?? 0;
              const totalReplies = (item.replyCount ?? 0) + (item.classicReplyCount ?? 0);
              const isWedding = item.occasion === 'wedding';
              const rsvpSummary = item.rsvpSummary ?? null;
              const showEngagementRow =
                isPublished ||
                openCount > 0 ||
                totalReplies > 0 ||
                (isWedding && Boolean(rsvpSummary && rsvpSummary.totalResponses > 0));

              const isRepliesOpen = openRepliesId === item.id;
              const repliesPanel = repliesByCreation[item.id];
              const isRsvpOpen = openRsvpId === item.id;
              const rsvpPanel = rsvpsByCreation[item.id];

              return (
                <div
                  key={item.id}
                  className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">
                          {item.title || t('untitled')}
                        </h2>
                        <span className="rounded-full border border-[var(--color-border)] px-2.5 py-0.5 text-[11px] uppercase tracking-wider">
                          {t(`status_${item.status}`)}
                        </span>
                        {item.hasPassword && (
                          <span className="rounded-full bg-[var(--color-surface-muted)] px-2.5 py-0.5 text-[11px]">
                            {t('protectedBadge')}
                          </span>
                        )}
                        {item.birthdayLetterId && (item.replyCount ?? 0) > 0 && (
                          <span className="rounded-full border border-[var(--color-accent-gold)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-accent)]">
                            {tBirthday('myLettersReplyBadge', { count: item.replyCount ?? 0 })}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--color-text-secondary)]">
                        {item.occasion} · {item.locale.toUpperCase()} · v{item.version} ·{' '}
                        {new Date(item.updatedAt).toLocaleDateString()}
                      </p>

                      {showEngagementRow && (
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                          {/* Read Receipts Badge */}
                          <span
                            title={
                              item.lastOpenedAt
                                ? t('lastOpenedLabel', {
                                    date: formatDateTime(item.lastOpenedAt, locale),
                                  })
                                : undefined
                            }
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] ${
                              openCount > 0
                                ? 'border-[var(--color-accent-gold)]/70 bg-[var(--color-surface-muted)]/60 text-[var(--color-text-primary)]'
                                : 'border-[var(--color-border)] text-[var(--color-text-secondary)]'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${
                                openCount > 0
                                  ? 'bg-[var(--color-accent-gold)]'
                                  : 'bg-[var(--color-border)]'
                              }`}
                            />
                            {openCount > 0
                              ? t('openedCount', { count: openCount })
                              : t('notOpenedYet')}
                          </span>

                          {/* Replies Drawer Toggle */}
                          <button
                            type="button"
                            aria-expanded={isRepliesOpen}
                            onClick={() => void handleToggleReplies(item)}
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] transition-colors cursor-pointer ${
                              isRepliesOpen
                                ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                                : totalReplies > 0
                                  ? 'border-[var(--color-accent)]/50 text-[var(--color-accent)] hover:bg-[var(--color-accent)]/10'
                                  : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]'
                            }`}
                          >
                            {t('repliesBtn', { count: totalReplies })}
                          </button>

                          {/* Wedding RSVP Guest List Toggle */}
                          {isWedding && (
                            <button
                              type="button"
                              aria-expanded={isRsvpOpen}
                              onClick={() => void handleToggleRsvps(item)}
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] transition-colors cursor-pointer ${
                                isRsvpOpen
                                  ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                                  : (rsvpSummary?.totalResponses ?? 0) > 0
                                    ? 'border-[var(--color-accent-gold)] text-[var(--color-accent)] hover:bg-[var(--color-accent)]/10'
                                    : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]'
                              }`}
                            >
                              {t('rsvpBtn', { attending: rsvpSummary?.attendingGuests ?? 0 })}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          router.push(
                            item.birthdayLetterId
                              ? `/create/birthday?letterId=${item.birthdayLetterId}`
                              : `/create/content?draftId=${item.id}`,
                          )
                        }
                        className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-[var(--color-surface-muted)]"
                      >
                        {t('editBtn')}
                      </button>

                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleDuplicate(item.id)}
                        className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs cursor-pointer hover:bg-[var(--color-surface-muted)]"
                      >
                        {t('duplicateBtn')}
                      </button>

                      {isPublished && item.shareSlug && (
                        <>
                          <Link
                            href={`/l/${item.shareSlug}`}
                            className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3 py-1.5 text-xs font-medium text-[var(--color-accent-contrast)]"
                          >
                            {t('openShareBtn')}
                          </Link>
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleUnpublish(item.id)}
                            className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs text-[var(--color-text-secondary)] cursor-pointer"
                          >
                            {t('unpublishBtn')}
                          </button>
                        </>
                      )}

                      {confirmDeleteId === item.id ? (
                        <span className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleDelete(item.id)}
                            className="rounded-[var(--radius-control)] bg-[var(--color-danger)] px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                          >
                            ✓ {t('deleteBtn')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1.5 text-xs text-[var(--color-text-secondary)] cursor-pointer"
                          >
                            ✕
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 px-3 py-1.5 text-xs text-[var(--color-danger)] cursor-pointer"
                        >
                          {t('deleteBtn')}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expandable Replies Drawer */}
                  {isRepliesOpen && (
                    <div className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/35 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-[family-name:var(--font-display)] text-base font-semibold">
                          {t('repliesPanelTitle')}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setOpenRepliesId(null)}
                          className="text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                        >
                          {t('closePanelBtn')}
                        </button>
                      </div>

                      {repliesPanel?.loading ? (
                        <p className="text-xs text-[var(--color-text-secondary)]">
                          {t('repliesLoading')}
                        </p>
                      ) : repliesPanel?.error ? (
                        <p role="alert" className="text-xs text-[var(--color-danger)]">
                          {repliesPanel.error}
                        </p>
                      ) : !repliesPanel?.data.length ? (
                        <p className="text-xs text-[var(--color-text-secondary)]">
                          {t('repliesEmpty')}
                        </p>
                      ) : (
                        <ul className="space-y-2.5">
                          {repliesPanel.data.map((reply) => (
                            <li
                              key={reply.id}
                              className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-secondary)]">
                                <span className="font-medium text-[var(--color-text-primary)]">
                                  {reply.senderLabel || t('repliesAnonymous')}
                                </span>
                                <span>{formatDateTime(reply.createdAt, locale)}</span>
                              </div>
                              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed">
                                {reply.message}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* Expandable Wedding RSVP Guest List Panel */}
                  {isWedding && isRsvpOpen && (
                    <div className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/35 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-[family-name:var(--font-display)] text-base font-semibold">
                          {t('rsvpPanelTitle')}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setOpenRsvpId(null)}
                          className="text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                        >
                          {t('closePanelBtn')}
                        </button>
                      </div>

                      {rsvpPanel?.data.summary && (
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="rounded-full border border-[var(--color-success)]/40 bg-[var(--color-success)]/10 px-2.5 py-0.5 text-[var(--color-success)]">
                            {t('rsvpStatAttending', {
                              guests: rsvpPanel.data.summary.attendingGuests,
                              responses: rsvpPanel.data.summary.attendingCount,
                            })}
                          </span>
                          <span className="rounded-full border border-[var(--color-accent-gold)]/60 bg-[var(--color-surface)] px-2.5 py-0.5 text-[var(--color-text-secondary)]">
                            {t('rsvpStatMaybe', { count: rsvpPanel.data.summary.maybeCount })}
                          </span>
                          <span className="rounded-full border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-2.5 py-0.5 text-[var(--color-danger)]">
                            {t('rsvpStatDeclined', {
                              count: rsvpPanel.data.summary.declinedCount,
                            })}
                          </span>
                        </div>
                      )}

                      {rsvpPanel?.loading ? (
                        <p className="text-xs text-[var(--color-text-secondary)]">
                          {t('rsvpLoading')}
                        </p>
                      ) : rsvpPanel?.error ? (
                        <p role="alert" className="text-xs text-[var(--color-danger)]">
                          {rsvpPanel.error}
                        </p>
                      ) : !rsvpPanel?.data.rsvps.length ? (
                        <p className="text-xs text-[var(--color-text-secondary)]">
                          {t('rsvpEmpty')}
                        </p>
                      ) : (
                        <div className="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)]">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface-muted)]/45 uppercase tracking-wider text-[10px] text-[var(--color-text-secondary)]">
                              <tr>
                                <th className="px-3 py-2 font-medium">{t('rsvpColGuest')}</th>
                                <th className="px-3 py-2 font-medium">{t('rsvpColStatus')}</th>
                                <th className="px-3 py-2 font-medium">{t('rsvpColCount')}</th>
                                <th className="px-3 py-2 font-medium">{t('rsvpColNote')}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--color-border)]">
                              {rsvpPanel.data.rsvps.map((rsvp) => (
                                <tr key={rsvp.id}>
                                  <td className="px-3 py-2.5 font-medium whitespace-nowrap">
                                    <div>{rsvp.guestName}</div>
                                    <div className="text-[10px] font-normal text-[var(--color-text-secondary)]">
                                      {formatDateTime(rsvp.createdAt, locale)}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2.5 whitespace-nowrap">
                                    <span
                                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${attendanceBadgeClass(rsvp.attendance)}`}
                                    >
                                      {t(`rsvpStatus_${rsvp.attendance}`)}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2.5 whitespace-nowrap text-[var(--color-text-secondary)]">
                                    {rsvp.attendance === 'declined'
                                      ? '—'
                                      : t('rsvpPartySize', { count: rsvp.guestCount })}
                                  </td>
                                  <td className="px-3 py-2.5 text-[var(--color-text-secondary)] max-w-xs break-words">
                                    {rsvp.mailingAddress ? (
                                      <div className="space-y-0.5">
                                        <div className="font-medium text-[var(--color-text-primary)]">
                                          {rsvp.mailingAddress}
                                        </div>
                                        {rsvp.note && <div>{rsvp.note}</div>}
                                      </div>
                                    ) : (
                                      rsvp.note || '—'
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
