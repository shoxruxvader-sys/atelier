import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { getDevDb } from '@/lib/creations/repository';
import { createServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/server';

export const WEDDING_ATTENDANCE_VALUES = ['attending', 'declined', 'maybe'] as const;
export type WeddingAttendance = (typeof WEDDING_ATTENDANCE_VALUES)[number];

export const createWeddingRsvpSchema = z.object({
  guestName: z.string().trim().min(1, 'Guest name is required.').max(80),
  attendance: z.enum(WEDDING_ATTENDANCE_VALUES).default('attending'),
  guestCount: z.coerce.number().int().min(1).max(20).default(1),
  mailingAddress: z.string().trim().max(300).optional().default(''),
  note: z.string().trim().max(400).optional().default(''),
});

export const createCreationReplySchema = z.object({
  senderLabel: z.string().trim().max(80).optional().nullable(),
  message: z.string().trim().min(1, 'Reply message is required.').max(1000),
});

export interface WeddingRsvpRecord {
  id: string;
  creationId: string;
  guestName: string;
  attendance: WeddingAttendance;
  guestCount: number;
  mailingAddress: string;
  note: string;
  createdAt: string;
}

export interface WeddingRsvpSummary {
  totalResponses: number;
  attendingGuests: number;
  attendingCount: number;
  declinedCount: number;
  maybeCount: number;
}

export interface CreationReplyRecord {
  id: string;
  creationId: string;
  senderLabel: string | null;
  message: string;
  createdAt: string;
}

export interface CreationOpenStats {
  openCount: number;
  lastOpenedAt: string | null;
}

export function isShareRevealLocked(
  revealAt: string | null | undefined,
  now = Date.now(),
): boolean {
  if (!revealAt) return false;
  const ts = new Date(revealAt).getTime();
  return Number.isFinite(ts) && ts > now;
}

export function ensureEngagementTables(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS wedding_rsvps (
      id TEXT PRIMARY KEY,
      creation_id TEXT NOT NULL,
      guest_name TEXT NOT NULL,
      attendance TEXT NOT NULL,
      guest_count INTEGER NOT NULL DEFAULT 1,
      mailing_address TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_wedding_rsvps_creation
      ON wedding_rsvps(creation_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS creation_replies (
      id TEXT PRIMARY KEY,
      creation_id TEXT NOT NULL,
      sender_label TEXT,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_creation_replies_creation
      ON creation_replies(creation_id, created_at DESC);
  `);
  try {
    db.exec(`ALTER TABLE wedding_rsvps ADD COLUMN mailing_address TEXT NOT NULL DEFAULT ''`);
  } catch {
    // Column already exists
  }
}

export function createEmptyWeddingRsvpSummary(): WeddingRsvpSummary {
  return {
    totalResponses: 0,
    attendingGuests: 0,
    attendingCount: 0,
    declinedCount: 0,
    maybeCount: 0,
  };
}

export function summarizeWeddingRsvps(
  rows: Array<{ attendance: string; guestCount: number }>,
): WeddingRsvpSummary {
  const summary = createEmptyWeddingRsvpSummary();
  for (const row of rows) {
    summary.totalResponses += 1;
    const count = Number.isFinite(row.guestCount) && row.guestCount > 0 ? Math.floor(row.guestCount) : 1;
    if (row.attendance === 'attending') {
      summary.attendingCount += 1;
      summary.attendingGuests += count;
    } else if (row.attendance === 'declined') {
      summary.declinedCount += 1;
    } else if (row.attendance === 'maybe') {
      summary.maybeCount += 1;
    }
  }
  return summary;
}

function normalizeAttendance(raw: unknown): WeddingAttendance {
  if (raw === 'declined' || raw === 'maybe') return raw;
  return 'attending';
}

function mapRsvpRow(row: Record<string, unknown>): WeddingRsvpRecord {
  return {
    id: String(row.id),
    creationId: String(row.creation_id),
    guestName: String(row.guest_name ?? ''),
    attendance: normalizeAttendance(row.attendance),
    guestCount: Math.max(1, Number(row.guest_count ?? 1)),
    mailingAddress: String(row.mailing_address ?? ''),
    note: String(row.note ?? ''),
    createdAt: String(row.created_at),
  };
}

function mapReplyRow(row: Record<string, unknown>): CreationReplyRecord {
  const label = row.sender_label ? String(row.sender_label).trim() : '';
  return {
    id: String(row.id),
    creationId: String(row.creation_id),
    senderLabel: label.length > 0 ? label : null,
    message: String(row.message ?? ''),
    createdAt: String(row.created_at),
  };
}

export async function createWeddingRsvp(params: {
  creationId: string;
  guestName: string;
  attendance: WeddingAttendance;
  guestCount: number;
  mailingAddress?: string;
  note?: string;
}): Promise<WeddingRsvpRecord> {
  const guestName = params.guestName.trim().slice(0, 80);
  const guestCount = Math.min(20, Math.max(1, Math.floor(params.guestCount || 1)));
  const mailingAddress = (params.mailingAddress ?? '').trim().slice(0, 300);
  const note = (params.note ?? '').trim().slice(0, 400);
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    ensureEngagementTables(db);
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO wedding_rsvps (id, creation_id, guest_name, attendance, guest_count, mailing_address, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, params.creationId, guestName, params.attendance, guestCount, mailingAddress, note, now);

    return {
      id,
      creationId: params.creationId,
      guestName,
      attendance: params.attendance,
      guestCount,
      mailingAddress,
      note,
      createdAt: now,
    };
  }

  const supabase = createServiceRoleClient();
  const primary = await supabase
    .from('wedding_rsvps')
    .insert({
      creation_id: params.creationId,
      guest_name: guestName,
      attendance: params.attendance,
      guest_count: guestCount,
      mailing_address: mailingAddress,
      note,
    })
    .select('id, creation_id, guest_name, attendance, guest_count, mailing_address, note, created_at')
    .single();

  if (!primary.error && primary.data) {
    return mapRsvpRow(primary.data as Record<string, unknown>);
  }

  // Graceful fallback if migration 0008 (mailing_address column) is not applied yet
  const combinedNote = mailingAddress
    ? (note ? `${mailingAddress} — ${note}` : mailingAddress).slice(0, 400)
    : note;
  const fallback = await supabase
    .from('wedding_rsvps')
    .insert({
      creation_id: params.creationId,
      guest_name: guestName,
      attendance: params.attendance,
      guest_count: guestCount,
      note: combinedNote,
    })
    .select('id, creation_id, guest_name, attendance, guest_count, note, created_at')
    .single();

  if (fallback.error || !fallback.data) {
    throw new Error(fallback.error?.message || primary.error?.message || 'Failed to save wedding RSVP.');
  }

  return mapRsvpRow(fallback.data as Record<string, unknown>);
}

export async function listWeddingRsvps(creationId: string): Promise<WeddingRsvpRecord[]> {
  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    ensureEngagementTables(db);
    const rows = db
      .prepare(
        `SELECT id, creation_id, guest_name, attendance, guest_count, mailing_address, note, created_at
         FROM wedding_rsvps
         WHERE creation_id = ?
         ORDER BY created_at DESC`,
      )
      .all(creationId) as Array<Record<string, unknown>>;
    return rows.map(mapRsvpRow);
  }

  const supabase = createServiceRoleClient();
  const primary = await supabase
    .from('wedding_rsvps')
    .select('id, creation_id, guest_name, attendance, guest_count, mailing_address, note, created_at')
    .eq('creation_id', creationId)
    .order('created_at', { ascending: false });

  if (!primary.error && primary.data) {
    return (primary.data as Array<Record<string, unknown>>).map(mapRsvpRow);
  }

  const fallback = await supabase
    .from('wedding_rsvps')
    .select('id, creation_id, guest_name, attendance, guest_count, note, created_at')
    .eq('creation_id', creationId)
    .order('created_at', { ascending: false });

  if (fallback.error || !fallback.data) {
    return [];
  }

  return (fallback.data as Array<Record<string, unknown>>).map(mapRsvpRow);
}

export async function getWeddingRsvpSummaries(
  creationIds: string[],
): Promise<Map<string, WeddingRsvpSummary>> {
  const result = new Map<string, WeddingRsvpSummary>();
  const uniqueIds = Array.from(new Set(creationIds.filter(Boolean)));
  if (uniqueIds.length === 0) return result;

  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    ensureEngagementTables(db);
    const placeholders = uniqueIds.map(() => '?').join(', ');
    const rows = db
      .prepare(
        `SELECT creation_id, attendance, guest_count
         FROM wedding_rsvps
         WHERE creation_id IN (${placeholders})`,
      )
      .all(...uniqueIds) as Array<{
      creation_id: string;
      attendance: string;
      guest_count: number;
    }>;

    const grouped = new Map<string, Array<{ attendance: string; guestCount: number }>>();
    for (const row of rows) {
      const list = grouped.get(row.creation_id) ?? [];
      list.push({ attendance: String(row.attendance), guestCount: Number(row.guest_count ?? 1) });
      grouped.set(row.creation_id, list);
    }

    for (const id of uniqueIds) {
      result.set(id, summarizeWeddingRsvps(grouped.get(id) ?? []));
    }
    return result;
  }

  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from('wedding_rsvps')
      .select('creation_id, attendance, guest_count')
      .in('creation_id', uniqueIds);

    if (error || !data) {
      for (const id of uniqueIds) {
        result.set(id, createEmptyWeddingRsvpSummary());
      }
      return result;
    }

    const grouped = new Map<string, Array<{ attendance: string; guestCount: number }>>();
    for (const row of data) {
      const cid = String(row.creation_id);
      const list = grouped.get(cid) ?? [];
      list.push({ attendance: String(row.attendance), guestCount: Number(row.guest_count ?? 1) });
      grouped.set(cid, list);
    }

    for (const id of uniqueIds) {
      result.set(id, summarizeWeddingRsvps(grouped.get(id) ?? []));
    }
    return result;
  } catch {
    for (const id of uniqueIds) {
      result.set(id, createEmptyWeddingRsvpSummary());
    }
    return result;
  }
}

export async function createCreationReply(params: {
  creationId: string;
  senderLabel?: string | null;
  message: string;
}): Promise<CreationReplyRecord> {
  const trimmedLabel = params.senderLabel ? params.senderLabel.trim().slice(0, 80) : '';
  const senderLabel = trimmedLabel.length > 0 ? trimmedLabel : null;
  const message = params.message.trim().slice(0, 1000);
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    ensureEngagementTables(db);
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO creation_replies (id, creation_id, sender_label, message, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(id, params.creationId, senderLabel, message, now);

    return {
      id,
      creationId: params.creationId,
      senderLabel,
      message,
      createdAt: now,
    };
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('creation_replies')
    .insert({
      creation_id: params.creationId,
      sender_label: senderLabel,
      message,
    })
    .select('id, creation_id, sender_label, message, created_at')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Failed to save reply.');
  }

  return mapReplyRow(data as Record<string, unknown>);
}

export async function listCreationReplies(creationId: string): Promise<CreationReplyRecord[]> {
  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    ensureEngagementTables(db);
    const rows = db
      .prepare(
        `SELECT id, creation_id, sender_label, message, created_at
         FROM creation_replies
         WHERE creation_id = ?
         ORDER BY created_at DESC`,
      )
      .all(creationId) as Array<Record<string, unknown>>;
    return rows.map(mapReplyRow);
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('creation_replies')
    .select('id, creation_id, sender_label, message, created_at')
    .eq('creation_id', creationId)
    .order('created_at', { ascending: false });

  if (error || !data) {
    return [];
  }

  return (data as Array<Record<string, unknown>>).map(mapReplyRow);
}

export async function getCreationReplyCounts(
  creationIds: string[],
): Promise<Map<string, number>> {
  const result = new Map<string, number>();
  const uniqueIds = Array.from(new Set(creationIds.filter(Boolean)));
  if (uniqueIds.length === 0) return result;

  for (const id of uniqueIds) {
    result.set(id, 0);
  }

  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    ensureEngagementTables(db);
    const placeholders = uniqueIds.map(() => '?').join(', ');
    const rows = db
      .prepare(
        `SELECT creation_id, COUNT(*) AS cnt
         FROM creation_replies
         WHERE creation_id IN (${placeholders})
         GROUP BY creation_id`,
      )
      .all(...uniqueIds) as Array<{ creation_id: string; cnt: number }>;

    for (const row of rows) {
      result.set(String(row.creation_id), Number(row.cnt ?? 0));
    }
    return result;
  }

  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from('creation_replies')
      .select('creation_id')
      .in('creation_id', uniqueIds);

    if (error || !data) return result;

    for (const row of data) {
      const cid = String(row.creation_id);
      result.set(cid, (result.get(cid) ?? 0) + 1);
    }
    return result;
  } catch {
    return result;
  }
}

export async function getCreationOpenStats(
  creationIds: string[],
): Promise<Map<string, CreationOpenStats>> {
  const result = new Map<string, CreationOpenStats>();
  const uniqueIds = Array.from(new Set(creationIds.filter(Boolean)));
  if (uniqueIds.length === 0) return result;

  for (const id of uniqueIds) {
    result.set(id, { openCount: 0, lastOpenedAt: null });
  }

  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    const placeholders = uniqueIds.map(() => '?').join(', ');
    const rows = db
      .prepare(
        `SELECT creation_id, COUNT(*) AS open_count, MAX(created_at) AS last_opened_at
         FROM creation_events
         WHERE event_type = 'opened' AND creation_id IN (${placeholders})
         GROUP BY creation_id`,
      )
      .all(...uniqueIds) as Array<{
      creation_id: string;
      open_count: number;
      last_opened_at: string | null;
    }>;

    for (const row of rows) {
      result.set(String(row.creation_id), {
        openCount: Number(row.open_count ?? 0),
        lastOpenedAt: row.last_opened_at ? String(row.last_opened_at) : null,
      });
    }
    return result;
  }

  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from('creation_events')
      .select('creation_id, created_at')
      .eq('event_type', 'opened')
      .in('creation_id', uniqueIds);

    if (error || !data) return result;

    for (const row of data) {
      const cid = String(row.creation_id);
      const createdAt = String(row.created_at);
      const existing = result.get(cid) ?? { openCount: 0, lastOpenedAt: null };
      const nextLast =
        !existing.lastOpenedAt || createdAt > existing.lastOpenedAt
          ? createdAt
          : existing.lastOpenedAt;
      result.set(cid, {
        openCount: existing.openCount + 1,
        lastOpenedAt: nextLast,
      });
    }
    return result;
  } catch {
    return result;
  }
}
