import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getDevDb } from '@/lib/creations/repository';
import { createServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { BIRTHDAY_STORAGE_BUCKET } from '@/lib/validation/birthday';
import type { CreationConfig } from '@/lib/validation/creation';

export const DEFAULT_DRAFT_CLEANUP_DAYS = 45;
export const MIN_DRAFT_CLEANUP_DAYS = 14;
export const MAX_DRAFT_CLEANUP_DAYS = 3650;
export const MAX_CLEANUP_BATCH_SIZE = 200;

export interface StaleDraftCandidateInput {
  id: string;
  status: string;
  title: string | null;
  config: Partial<CreationConfig> | null;
  updatedAt: string;
  hasShareLink: boolean;
  birthdayLetter?: {
    status: string;
    shareToken: string | null;
    recipientName: string;
    senderName: string;
    wishText: string;
  } | null;
}

export interface DraftCleanupResult {
  dryRun: boolean;
  days: number;
  cutoff: string;
  scannedCount: number;
  eligibleCount: number;
  deletedCount: number;
  storageObjectsRemoved: number;
  eligibleIds: string[];
}

export function normalizeCleanupDays(rawDays: string | number | null | undefined): number {
  const parsed =
    typeof rawDays === 'number'
      ? Math.floor(rawDays)
      : typeof rawDays === 'string' && rawDays.trim() !== ''
        ? Number.parseInt(rawDays.trim(), 10)
        : DEFAULT_DRAFT_CLEANUP_DAYS;

  if (!Number.isFinite(parsed)) {
    return DEFAULT_DRAFT_CLEANUP_DAYS;
  }
  return Math.min(MAX_DRAFT_CLEANUP_DAYS, Math.max(MIN_DRAFT_CLEANUP_DAYS, parsed));
}

export function verifyCronBearerToken(
  authHeader: string | null,
  expectedSecret: string,
): boolean {
  if (!authHeader || !expectedSecret) return false;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) return false;
  const provided = match[1]?.trim() ?? '';
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expectedSecret, 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Pure safety predicate: returns true ONLY when a creation is a genuinely stale,
 * unpublished, empty draft with zero share links and no user-authored text.
 */
export function isStaleEmptyDraftCandidate(
  input: StaleDraftCandidateInput,
  cutoffMs: number,
): boolean {
  if (input.status !== 'draft') return false;
  if (input.hasShareLink) return false;

  const updatedMs = Date.parse(input.updatedAt);
  if (!Number.isFinite(updatedMs) || updatedMs >= cutoffMs) {
    return false;
  }

  const rowTitle = (input.title ?? '').trim();
  const cfgTitle = (input.config?.content?.title ?? '').trim();
  const cfgBody = (input.config?.content?.body ?? '').trim();
  if (rowTitle.length > 0 || cfgTitle.length > 0 || cfgBody.length > 0) {
    return false;
  }

  if (input.birthdayLetter) {
    const b = input.birthdayLetter;
    if (b.status !== 'draft') return false;
    if (b.shareToken) return false;
    if (
      b.recipientName.trim().length > 0 ||
      b.senderName.trim().length > 0 ||
      b.wishText.trim().length > 0
    ) {
      return false;
    }
  }

  return true;
}

function safeParseConfig(raw: unknown): Partial<CreationConfig> | null {
  if (!raw) return null;
  if (typeof raw === 'object') return raw as Partial<CreationConfig>;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as Partial<CreationConfig>;
    } catch {
      return null;
    }
  }
  return null;
}

function tableExistsSqlite(db: ReturnType<typeof getDevDb>, tableName: string): boolean {
  const row = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(tableName) as { name?: string } | undefined;
  return Boolean(row?.name);
}

export async function cleanupStaleDrafts(params: {
  dryRun: boolean;
  days?: number;
  now?: number;
}): Promise<DraftCleanupResult> {
  const days = normalizeCleanupDays(params.days);
  const now = params.now ?? Date.now();
  const cutoffMs = now - days * 24 * 60 * 60 * 1000;
  const cutoffIso = new Date(cutoffMs).toISOString();

  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    const hasBirthdayTable = tableExistsSqlite(db, 'birthday_letters');
    const hasLetterPhotosTable = tableExistsSqlite(db, 'letter_photos');
    const hasLetterRepliesTable = tableExistsSqlite(db, 'letter_replies');
    const hasLetterTracksTable = tableExistsSqlite(db, 'letter_tracks');

    const rows = db
      .prepare(
        `SELECT c.id, c.status, c.title, c.config, c.updated_at,
                (SELECT COUNT(1) FROM share_links s WHERE s.creation_id = c.id) AS share_count
         FROM creations c
         WHERE c.status = 'draft' AND c.updated_at < ?
         ORDER BY c.updated_at ASC
         LIMIT ?`,
      )
      .all(cutoffIso, MAX_CLEANUP_BATCH_SIZE) as Array<{
      id: string;
      status: string;
      title: string | null;
      config: string;
      updated_at: string;
      share_count: number;
    }>;

    const eligibleIds: string[] = [];
    const birthdayIdsByCreation = new Map<string, string>();

    for (const row of rows) {
      let bdayInfo: StaleDraftCandidateInput['birthdayLetter'] = null;
      if (hasBirthdayTable) {
        const bRow = db
          .prepare(
            'SELECT id, status, share_token, recipient_name, sender_name, wish_text FROM birthday_letters WHERE creation_id = ?',
          )
          .get(row.id) as
          | {
              id: string;
              status: string;
              share_token: string | null;
              recipient_name: string;
              sender_name: string;
              wish_text: string;
            }
          | undefined;
        if (bRow) {
          birthdayIdsByCreation.set(row.id, bRow.id);
          bdayInfo = {
            status: bRow.status,
            shareToken: bRow.share_token,
            recipientName: bRow.recipient_name ?? '',
            senderName: bRow.sender_name ?? '',
            wishText: bRow.wish_text ?? '',
          };
        }
      }

      if (
        isStaleEmptyDraftCandidate(
          {
            id: row.id,
            status: row.status,
            title: row.title,
            config: safeParseConfig(row.config),
            updatedAt: row.updated_at,
            hasShareLink: Number(row.share_count) > 0,
            birthdayLetter: bdayInfo,
          },
          cutoffMs,
        )
      ) {
        eligibleIds.push(row.id);
      }
    }

    if (params.dryRun || eligibleIds.length === 0) {
      return {
        dryRun: params.dryRun,
        days,
        cutoff: cutoffIso,
        scannedCount: rows.length,
        eligibleCount: eligibleIds.length,
        deletedCount: 0,
        storageObjectsRemoved: 0,
        eligibleIds,
      };
    }

    let deletedCount = 0;
    let storageObjectsRemoved = 0;
    const mediaDir = path.join(process.cwd(), 'data', 'media');
    const birthdayPhotosRoot = path.join(process.cwd(), 'data', 'birthday-photos');

    for (const id of eligibleIds) {
      const mediaRows = db
        .prepare('SELECT storage_path FROM creation_media WHERE creation_id = ?')
        .all(id) as Array<{ storage_path: string }>;

      for (const m of mediaRows) {
        if (m.storage_path) {
          const target = path.join(mediaDir, path.basename(m.storage_path));
          if (fs.existsSync(target)) {
            try {
              fs.rmSync(target, { force: true });
              storageObjectsRemoved += 1;
            } catch {
              // ignore individual filesystem cleanup errors
            }
          }
        }
      }

      const birthdayId = birthdayIdsByCreation.get(id);
      if (birthdayId && hasBirthdayTable) {
        if (hasLetterPhotosTable) {
          const photoRows = db
            .prepare('SELECT storage_path FROM letter_photos WHERE letter_id = ?')
            .all(birthdayId) as Array<{ storage_path: string }>;
          for (const p of photoRows) {
            if (p.storage_path) {
              const target = path.join(birthdayPhotosRoot, p.storage_path);
              if (fs.existsSync(target)) {
                try {
                  fs.rmSync(target, { force: true });
                  storageObjectsRemoved += 1;
                } catch {
                  // ignore
                }
              }
            }
          }
          db.prepare('DELETE FROM letter_photos WHERE letter_id = ?').run(birthdayId);
        }
        if (hasLetterRepliesTable) {
          db.prepare('DELETE FROM letter_replies WHERE letter_id = ?').run(birthdayId);
        }
        if (hasLetterTracksTable) {
          db.prepare('DELETE FROM letter_tracks WHERE letter_id = ?').run(birthdayId);
        }
        db.prepare("DELETE FROM birthday_letters WHERE id = ? AND status = 'draft'").run(birthdayId);
      }

      db.prepare('DELETE FROM creation_media WHERE creation_id = ?').run(id);
      db.prepare('DELETE FROM creation_events WHERE creation_id = ?').run(id);
      db.prepare('DELETE FROM wedding_rsvps WHERE creation_id = ?').run(id);
      db.prepare('DELETE FROM creation_replies WHERE creation_id = ?').run(id);
      const delInfo = db
        .prepare("DELETE FROM creations WHERE id = ? AND status = 'draft'")
        .run(id);
      if (Number(delInfo.changes) > 0) {
        deletedCount += 1;
      }
    }

    return {
      dryRun: false,
      days,
      cutoff: cutoffIso,
      scannedCount: rows.length,
      eligibleCount: eligibleIds.length,
      deletedCount,
      storageObjectsRemoved,
      eligibleIds,
    };
  }

  // Supabase production path (service-role only)
  const supabase = createServiceRoleClient();
  const { data: draftRows, error: scanError } = await supabase
    .from('creations')
    .select('id, status, title, config, updated_at, share_links(id)')
    .eq('status', 'draft')
    .lt('updated_at', cutoffIso)
    .order('updated_at', { ascending: true })
    .limit(MAX_CLEANUP_BATCH_SIZE);

  if (scanError || !draftRows) {
    throw new Error(scanError?.message || 'Failed to scan stale draft creations');
  }

  const candidateIds = draftRows.map((r) => String(r.id));
  const birthdayByCreationId = new Map<
    string,
    {
      id: string;
      status: string;
      shareToken: string | null;
      recipientName: string;
      senderName: string;
      wishText: string;
    }
  >();

  if (candidateIds.length > 0) {
    const { data: bRows } = await supabase
      .from('birthday_letters')
      .select('id, creation_id, status, share_token, recipient_name, sender_name, wish_text')
      .in('creation_id', candidateIds);

    for (const b of bRows ?? []) {
      if (b.creation_id) {
        birthdayByCreationId.set(String(b.creation_id), {
          id: String(b.id),
          status: String(b.status ?? 'draft'),
          shareToken: b.share_token ? String(b.share_token) : null,
          recipientName: String(b.recipient_name ?? ''),
          senderName: String(b.sender_name ?? ''),
          wishText: String(b.wish_text ?? ''),
        });
      }
    }
  }

  const eligibleIds: string[] = [];
  for (const row of draftRows) {
    const shareLinks = Array.isArray(row.share_links)
      ? row.share_links
      : row.share_links
        ? [row.share_links]
        : [];
    const bday = birthdayByCreationId.get(String(row.id)) ?? null;
    if (
      isStaleEmptyDraftCandidate(
        {
          id: String(row.id),
          status: String(row.status),
          title: row.title ? String(row.title) : null,
          config: safeParseConfig(row.config),
          updatedAt: String(row.updated_at),
          hasShareLink: shareLinks.length > 0,
          birthdayLetter: bday,
        },
        cutoffMs,
      )
    ) {
      eligibleIds.push(String(row.id));
    }
  }

  if (params.dryRun || eligibleIds.length === 0) {
    return {
      dryRun: params.dryRun,
      days,
      cutoff: cutoffIso,
      scannedCount: draftRows.length,
      eligibleCount: eligibleIds.length,
      deletedCount: 0,
      storageObjectsRemoved: 0,
      eligibleIds,
    };
  }

  let storageObjectsRemoved = 0;

  // 1. Clean up creation-media storage objects first
  const { data: mediaRows } = await supabase
    .from('creation_media')
    .select('storage_path')
    .in('creation_id', eligibleIds);

  const creationMediaPaths = (mediaRows ?? [])
    .map((m) => m.storage_path)
    .filter((p): p is string => typeof p === 'string' && p.length > 0);

  if (creationMediaPaths.length > 0) {
    const { error: rmErr } = await supabase.storage
      .from('creation-media')
      .remove(creationMediaPaths);
    if (!rmErr) {
      storageObjectsRemoved += creationMediaPaths.length;
    }
  }

  // 2. Clean up linked birthday-letter-photos storage objects & rows
  const eligibleBirthdayIds = eligibleIds
    .map((cid) => birthdayByCreationId.get(cid)?.id)
    .filter((bid): bid is string => Boolean(bid));

  if (eligibleBirthdayIds.length > 0) {
    const { data: photoRows } = await supabase
      .from('letter_photos')
      .select('storage_path')
      .in('letter_id', eligibleBirthdayIds);

    const photoPaths = (photoRows ?? [])
      .map((p) => p.storage_path)
      .filter((p): p is string => typeof p === 'string' && p.length > 0);

    if (photoPaths.length > 0) {
      const { error: rmPhotoErr } = await supabase.storage
        .from(BIRTHDAY_STORAGE_BUCKET)
        .remove(photoPaths);
      if (!rmPhotoErr) {
        storageObjectsRemoved += photoPaths.length;
      }
    }

    await supabase
      .from('birthday_letters')
      .delete()
      .in('id', eligibleBirthdayIds)
      .eq('status', 'draft');
  }

  // 3. Delete eligible draft creations (explicit status='draft' guard; cascades child tables)
  const { data: deletedRows, error: delError } = await supabase
    .from('creations')
    .delete()
    .in('id', eligibleIds)
    .eq('status', 'draft')
    .select('id');

  if (delError) {
    throw new Error(delError.message);
  }

  return {
    dryRun: false,
    days,
    cutoff: cutoffIso,
    scannedCount: draftRows.length,
    eligibleCount: eligibleIds.length,
    deletedCount: deletedRows?.length ?? 0,
    storageObjectsRemoved,
    eligibleIds,
  };
}
