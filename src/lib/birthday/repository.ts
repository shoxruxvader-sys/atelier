import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/server';
import {
  buildDefaultConfig,
  getDevDb,
} from '@/lib/creations/repository';
import type { CreationActor } from '@/lib/security/creation-access';
import { hashPassword } from '@/lib/security/password';
import {
  BIRTHDAY_ALLOWED_MIME,
  BIRTHDAY_MAX_DIMENSION,
  BIRTHDAY_MAX_PHOTOS,
  BIRTHDAY_MAX_STORED_PHOTO_BYTES,
  BIRTHDAY_MIN_PHOTOS,
  BIRTHDAY_SIGNED_URL_TTL_SECONDS,
  BIRTHDAY_STORAGE_BUCKET,
  type BirthdayAllowedMime,
  type BirthdayPlayerStyle,
} from '@/lib/validation/birthday';
import {
  buildSignedDevPhotoUrl,
  generateBirthdayShareToken,
} from '@/lib/birthday/signed-photo-url';

export interface BirthdayLetterRecord {
  id: string;
  creationId: string | null;
  ownerId: string | null;
  guestTokenHash: string | null;
  recipientName: string;
  senderName: string;
  birthdayDate: string | null;
  wishText: string;
  musicTrackId: string | null;
  musicTrackIds: string[];
  playerStyle: BirthdayPlayerStyle;
  locale: 'en' | 'uz' | 'ru';
  shareToken: string | null;
  hasPassword: boolean;
  passwordHash: string | null;
  status: 'draft' | 'published' | 'unpublished';
  createdAt: string;
  updatedAt: string;
}

export interface LetterPhotoRecord {
  id: string;
  letterId: string;
  orderIndex: number;
  caption: string;
  photoDate: string | null;
  storagePath: string;
  mimeType: BirthdayAllowedMime;
  sizeBytes: number;
  width: number;
  height: number;
  createdAt: string;
}

export interface SignedLetterPhoto extends Omit<LetterPhotoRecord, 'storagePath'> {
  url: string;
}

export interface LetterReplyRecord {
  id: string;
  letterId: string;
  senderLabel: string | null;
  message: string;
  createdAt: string;
}

function ensureDevBirthdayTables() {
  const db = getDevDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS birthday_letters (
      id TEXT PRIMARY KEY,
      creation_id TEXT UNIQUE,
      owner_id TEXT,
      guest_token_hash TEXT,
      recipient_name TEXT NOT NULL DEFAULT '',
      sender_name TEXT NOT NULL DEFAULT '',
      birthday_date TEXT,
      wish_text TEXT NOT NULL DEFAULT '',
      music_track_id TEXT,
      player_style TEXT NOT NULL DEFAULT 'floral',
      locale TEXT NOT NULL DEFAULT 'uz',
      share_token TEXT UNIQUE,
      password_hash TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS letter_photos (
      id TEXT PRIMARY KEY,
      letter_id TEXT NOT NULL,
      order_index INTEGER NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      photo_date TEXT,
      storage_path TEXT NOT NULL UNIQUE,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      width INTEGER NOT NULL,
      height INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS letter_replies (
      id TEXT PRIMARY KEY,
      letter_id TEXT NOT NULL,
      sender_label TEXT,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS letter_tracks (
      id TEXT PRIMARY KEY,
      letter_id TEXT NOT NULL,
      track_key TEXT NOT NULL,
      position INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  // Upgrade existing local SQLite dev databases seamlessly if player_style column is missing
  try {
    db.exec(`ALTER TABLE birthday_letters ADD COLUMN player_style TEXT NOT NULL DEFAULT 'floral'`);
  } catch {
    // Column already exists
  }
  return db;
}

function getDevPhotosRoot(): string {
  return path.join(process.cwd(), 'data', 'birthday-photos');
}

function mapLetterRow(
  row: Record<string, unknown>,
  trackKeys?: string[],
): BirthdayLetterRecord {
  const legacyTrackId = row.music_track_id ? String(row.music_track_id) : null;
  const resolvedTracks =
    trackKeys && trackKeys.length > 0
      ? trackKeys
      : legacyTrackId
        ? [legacyTrackId]
        : [];
  return {
    id: String(row.id),
    creationId: row.creation_id ? String(row.creation_id) : null,
    ownerId: row.owner_id ? String(row.owner_id) : null,
    guestTokenHash: row.guest_token_hash ? String(row.guest_token_hash) : null,
    recipientName: String(row.recipient_name ?? ''),
    senderName: String(row.sender_name ?? ''),
    birthdayDate: row.birthday_date ? String(row.birthday_date).slice(0, 10) : null,
    wishText: String(row.wish_text ?? ''),
    musicTrackId: resolvedTracks[0] ?? legacyTrackId,
    musicTrackIds: resolvedTracks,
    playerStyle: row.player_style === 'cassette' ? 'cassette' : 'floral',
    locale: ((row.locale as string) || 'uz') as 'en' | 'uz' | 'ru',
    shareToken: row.share_token ? String(row.share_token) : null,
    hasPassword: Boolean(row.password_hash),
    passwordHash: row.password_hash ? String(row.password_hash) : null,
    status: ((row.status as string) || 'draft') as 'draft' | 'published' | 'unpublished',
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function listLetterTrackKeys(letterId: string): Promise<string[]> {
  if (!isSupabaseConfigured()) {
    const db = ensureDevBirthdayTables();
    const rows = db
      .prepare('SELECT track_key FROM letter_tracks WHERE letter_id = ? ORDER BY position ASC')
      .all(letterId) as Array<{ track_key: string }>;
    return rows.map((r) => String(r.track_key));
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('letter_tracks')
    .select('track_key')
    .eq('letter_id', letterId)
    .order('position', { ascending: true });
  if (error || !data) return [];
  return data.map((row) => String(row.track_key));
}

export async function replaceLetterTrackKeys(
  letterId: string,
  trackKeys: string[],
): Promise<void> {
  const uniqueClean = [...new Set(trackKeys)].slice(0, 5);
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    const db = ensureDevBirthdayTables();
    db.prepare('DELETE FROM letter_tracks WHERE letter_id = ?').run(letterId);
    uniqueClean.forEach((trackKey, position) => {
      db.prepare(
        `INSERT INTO letter_tracks (id, letter_id, track_key, position, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      ).run(crypto.randomUUID(), letterId, trackKey, position, now);
    });
    return;
  }

  const supabase = createServiceRoleClient();
  const { error: delErr } = await supabase
    .from('letter_tracks')
    .delete()
    .eq('letter_id', letterId);
  if (delErr) {
    // Gracefully ignore missing-table errors until migration 0005 is applied remotely
    if (delErr.code === '42P01' || delErr.code === 'PGRST205') return;
    throw new Error(delErr.message);
  }
  if (uniqueClean.length === 0) return;

  const { error: insErr } = await supabase.from('letter_tracks').insert(
    uniqueClean.map((trackKey, position) => ({
      letter_id: letterId,
      track_key: trackKey,
      position,
    })),
  );
  if (insErr && insErr.code !== '42P01' && insErr.code !== 'PGRST205') {
    throw new Error(insErr.message);
  }
}

function mapPhotoRow(row: Record<string, unknown>): LetterPhotoRecord {
  return {
    id: String(row.id),
    letterId: String(row.letter_id),
    orderIndex: Number(row.order_index),
    caption: String(row.caption ?? ''),
    photoDate: row.photo_date ? String(row.photo_date) : null,
    storagePath: String(row.storage_path),
    mimeType: String(row.mime_type) as BirthdayAllowedMime,
    sizeBytes: Number(row.size_bytes),
    width: Number(row.width),
    height: Number(row.height),
    createdAt: String(row.created_at),
  };
}

function mapReplyRow(row: Record<string, unknown>): LetterReplyRecord {
  return {
    id: String(row.id),
    letterId: String(row.letter_id),
    senderLabel: row.sender_label ? String(row.sender_label) : null,
    message: String(row.message),
    createdAt: String(row.created_at),
  };
}

export function canAccessBirthdayLetter(
  letter: Pick<BirthdayLetterRecord, 'ownerId' | 'guestTokenHash'>,
  actor: CreationActor,
): boolean {
  const ownsByUser = Boolean(actor.ownerId && letter.ownerId && letter.ownerId === actor.ownerId);
  const ownsByGuest = Boolean(
    actor.guestTokenHash && letter.guestTokenHash && letter.guestTokenHash === actor.guestTokenHash,
  );
  return ownsByUser || ownsByGuest;
}

export async function createBirthdayLetter(params: {
  actor: CreationActor;
  locale: 'en' | 'uz' | 'ru';
  recipientName?: string;
  senderName?: string;
  birthdayDate?: string | null;
  wishText?: string;
  musicTrackId?: string | null;
  musicTrackIds?: string[];
  playerStyle?: BirthdayPlayerStyle;
}): Promise<BirthdayLetterRecord> {
  const ownerId = params.actor.ownerId ?? null;
  const guestTokenHash = ownerId ? null : (params.actor.guestTokenHash ?? null);
  if (!ownerId && !guestTokenHash) {
    throw new Error('Either ownerId or guestTokenHash is required');
  }

  const creationId = crypto.randomUUID();
  const letterId = crypto.randomUUID();
  const now = new Date().toISOString();
  const recipientName = params.recipientName?.trim() ?? '';
  const senderName = params.senderName?.trim() ?? '';
  const wishText = params.wishText ?? '';
  const birthdayDate = params.birthdayDate || null;
  const trackIds =
    params.musicTrackIds !== undefined
      ? [...new Set(params.musicTrackIds)].slice(0, 5)
      : params.musicTrackId
        ? [params.musicTrackId]
        : [];
  const musicTrackId = trackIds[0] ?? null;
  const playerStyle: BirthdayPlayerStyle =
    params.playerStyle === 'cassette' ? 'cassette' : 'floral';

  const baseConfig = buildDefaultConfig({
    occasion: 'birthday',
    locale: params.locale,
  });
  baseConfig.content.recipient = recipientName;
  baseConfig.content.signature = senderName;
  baseConfig.content.body = wishText;
  baseConfig.content.title = recipientName ? `${recipientName}` : '';

  if (!isSupabaseConfigured()) {
    const db = ensureDevBirthdayTables();
    db.prepare(
      `INSERT INTO creations (id, owner_id, guest_token_hash, type, occasion_slug, locale, title, config, status, version, created_at, updated_at)
       VALUES (?, ?, ?, 'letter', 'birthday', ?, ?, ?, 'draft', 1, ?, ?)`,
    ).run(
      creationId,
      ownerId,
      guestTokenHash,
      params.locale,
      recipientName || null,
      JSON.stringify(baseConfig),
      now,
      now,
    );

    db.prepare(
      `INSERT INTO birthday_letters (id, creation_id, owner_id, guest_token_hash, recipient_name, sender_name, birthday_date, wish_text, music_track_id, player_style, locale, share_token, password_hash, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, 'draft', ?, ?)`,
    ).run(
      letterId,
      creationId,
      ownerId,
      guestTokenHash,
      recipientName,
      senderName,
      birthdayDate,
      wishText,
      musicTrackId,
      playerStyle,
      params.locale,
      now,
      now,
    );

    if (trackIds.length > 0) {
      await replaceLetterTrackKeys(letterId, trackIds);
    }

    const row = db
      .prepare('SELECT * FROM birthday_letters WHERE id = ?')
      .get(letterId) as Record<string, unknown>;
    return mapLetterRow(row, trackIds);
  }

  const supabase = createServiceRoleClient();
  const { error: creationErr } = await supabase.from('creations').insert({
    id: creationId,
    owner_id: ownerId,
    guest_token_hash: guestTokenHash,
    type: 'letter',
    locale: params.locale,
    title: recipientName || null,
    config: baseConfig,
    status: 'draft',
    version: 1,
  });
  if (creationErr) throw new Error(creationErr.message);

  const insertPayload: Record<string, unknown> = {
    id: letterId,
    creation_id: creationId,
    owner_id: ownerId,
    guest_token_hash: guestTokenHash,
    recipient_name: recipientName,
    sender_name: senderName,
    birthday_date: birthdayDate,
    wish_text: wishText,
    music_track_id: musicTrackId,
    player_style: playerStyle,
    locale: params.locale,
    status: 'draft',
  };

  let { data, error } = await supabase
    .from('birthday_letters')
    .insert(insertPayload)
    .select('*')
    .single();

  // Gracefully retry without player_style until migration 0005 is applied remotely
  if (error && (error.code === '42703' || error.code === 'PGRST204')) {
    delete insertPayload.player_style;
    const retry = await supabase
      .from('birthday_letters')
      .insert(insertPayload)
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    await supabase.from('creations').delete().eq('id', creationId);
    throw new Error(error?.message || 'Failed to create birthday letter');
  }

  if (trackIds.length > 0) {
    await replaceLetterTrackKeys(letterId, trackIds);
  }

  return mapLetterRow(data as Record<string, unknown>, trackIds);
}

export async function getBirthdayLetterById(id: string): Promise<BirthdayLetterRecord | null> {
  if (!isSupabaseConfigured()) {
    const db = ensureDevBirthdayTables();
    const row = db
      .prepare('SELECT * FROM birthday_letters WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!row) return null;
    const tracks = await listLetterTrackKeys(id);
    return mapLetterRow(row, tracks);
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('birthday_letters')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return null;
  const tracks = await listLetterTrackKeys(String(data.id));
  return mapLetterRow(data as Record<string, unknown>, tracks);
}

export async function getBirthdayLetterByCreationId(
  creationId: string,
): Promise<BirthdayLetterRecord | null> {
  if (!isSupabaseConfigured()) {
    const db = ensureDevBirthdayTables();
    const row = db
      .prepare('SELECT * FROM birthday_letters WHERE creation_id = ?')
      .get(creationId) as Record<string, unknown> | undefined;
    if (!row) return null;
    const tracks = await listLetterTrackKeys(String(row.id));
    return mapLetterRow(row, tracks);
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('birthday_letters')
    .select('*')
    .eq('creation_id', creationId)
    .maybeSingle();
  if (error || !data) return null;
  const tracks = await listLetterTrackKeys(String(data.id));
  return mapLetterRow(data as Record<string, unknown>, tracks);
}

export async function getPublishedBirthdayLetterByToken(
  token: string,
): Promise<BirthdayLetterRecord | null> {
  if (!token || token.length < 16) return null;

  if (!isSupabaseConfigured()) {
    const db = ensureDevBirthdayTables();
    const row = db
      .prepare(
        "SELECT * FROM birthday_letters WHERE share_token = ? AND status = 'published'",
      )
      .get(token) as Record<string, unknown> | undefined;
    if (!row) return null;
    const tracks = await listLetterTrackKeys(String(row.id));
    return mapLetterRow(row, tracks);
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('birthday_letters')
    .select('*')
    .eq('share_token', token)
    .eq('status', 'published')
    .maybeSingle();
  if (error || !data) return null;
  const tracks = await listLetterTrackKeys(String(data.id));
  return mapLetterRow(data as Record<string, unknown>, tracks);
}

export async function listBirthdayLettersForActor(
  actor: CreationActor,
): Promise<BirthdayLetterRecord[]> {
  if (!actor.ownerId && !actor.guestTokenHash) return [];

  if (!isSupabaseConfigured()) {
    const db = ensureDevBirthdayTables();
    let rows: Record<string, unknown>[] = [];
    if (actor.ownerId && actor.guestTokenHash) {
      rows = db
        .prepare(
          'SELECT * FROM birthday_letters WHERE owner_id = ? OR guest_token_hash = ? ORDER BY updated_at DESC',
        )
        .all(actor.ownerId, actor.guestTokenHash) as Record<string, unknown>[];
    } else if (actor.ownerId) {
      rows = db
        .prepare('SELECT * FROM birthday_letters WHERE owner_id = ? ORDER BY updated_at DESC')
        .all(actor.ownerId) as Record<string, unknown>[];
    } else if (actor.guestTokenHash) {
      rows = db
        .prepare('SELECT * FROM birthday_letters WHERE guest_token_hash = ? ORDER BY updated_at DESC')
        .all(actor.guestTokenHash) as Record<string, unknown>[];
    }
    return rows.map((row) => mapLetterRow(row));
  }

  const supabase = createServiceRoleClient();
  let query = supabase
    .from('birthday_letters')
    .select('*')
    .order('updated_at', { ascending: false });

  if (actor.ownerId && actor.guestTokenHash) {
    query = query.or(`owner_id.eq.${actor.ownerId},guest_token_hash.eq.${actor.guestTokenHash}`);
  } else if (actor.ownerId) {
    query = query.eq('owner_id', actor.ownerId);
  } else if (actor.guestTokenHash) {
    query = query.eq('guest_token_hash', actor.guestTokenHash);
  }

  const { data, error } = await query;
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map((row) => mapLetterRow(row));
}

export async function listLetterPhotos(letterId: string): Promise<LetterPhotoRecord[]> {
  if (!isSupabaseConfigured()) {
    const db = ensureDevBirthdayTables();
    const rows = db
      .prepare('SELECT * FROM letter_photos WHERE letter_id = ? ORDER BY order_index ASC')
      .all(letterId) as Record<string, unknown>[];
    return rows.map(mapPhotoRow);
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('letter_photos')
    .select('*')
    .eq('letter_id', letterId)
    .order('order_index', { ascending: true });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(mapPhotoRow);
}

export async function signLetterPhotos(
  photos: LetterPhotoRecord[],
  ttlSeconds = BIRTHDAY_SIGNED_URL_TTL_SECONDS,
): Promise<SignedLetterPhoto[]> {
  if (photos.length === 0) return [];

  if (!isSupabaseConfigured()) {
    return photos.map(({ storagePath: _omit, ...rest }) => ({
      ...rest,
      url: buildSignedDevPhotoUrl(rest.id, ttlSeconds),
    }));
  }

  const supabase = createServiceRoleClient();
  const paths = photos.map((p) => p.storagePath);
  const { data, error } = await supabase.storage
    .from(BIRTHDAY_STORAGE_BUCKET)
    .createSignedUrls(paths, ttlSeconds);

  if (error || !data) {
    throw new Error(error?.message || 'Failed to generate signed photo URLs');
  }

  const urlMap = new Map<string, string>();
  for (const item of data) {
    if (item.path && item.signedUrl) {
      urlMap.set(item.path, item.signedUrl);
    }
  }

  return photos.map(({ storagePath, ...rest }) => {
    const signedUrl = urlMap.get(storagePath);
    if (!signedUrl) {
      throw new Error(`Missing signed URL for ${storagePath}`);
    }
    return {
      ...rest,
      url: signedUrl,
    };
  });
}

export async function getDevBirthdayPhotoBinary(
  photoId: string,
): Promise<{ buffer: Buffer; mimeType: BirthdayAllowedMime; letterId: string } | null> {
  if (isSupabaseConfigured()) return null;
  const db = ensureDevBirthdayTables();
  const row = db
    .prepare('SELECT letter_id, storage_path, mime_type FROM letter_photos WHERE id = ?')
    .get(photoId) as
    | { letter_id: string; storage_path: string; mime_type: BirthdayAllowedMime }
    | undefined;
  if (!row) return null;

  // Prevent path traversal outside data/birthday-photos
  const root = path.resolve(getDevPhotosRoot());
  const fullPath = path.resolve(root, row.storage_path);
  if (!fullPath.startsWith(root + path.sep) || !fs.existsSync(fullPath)) {
    return null;
  }

  return {
    buffer: fs.readFileSync(fullPath),
    mimeType: row.mime_type,
    letterId: row.letter_id,
  };
}

export async function updateBirthdayLetter(params: {
  id: string;
  actor: CreationActor;
  patch: {
    locale?: 'en' | 'uz' | 'ru';
    recipientName?: string;
    senderName?: string;
    birthdayDate?: string | null;
    wishText?: string;
    musicTrackId?: string | null;
    musicTrackIds?: string[];
    playerStyle?: BirthdayPlayerStyle;
  };
}): Promise<{ ok: true; letter: BirthdayLetterRecord } | { ok: false; reason: 'NOT_FOUND' | 'FORBIDDEN' }> {
  const existing = await getBirthdayLetterById(params.id);
  if (!existing) return { ok: false, reason: 'NOT_FOUND' };
  if (!canAccessBirthdayLetter(existing, params.actor)) {
    return { ok: false, reason: 'FORBIDDEN' };
  }

  const nextRecipient = params.patch.recipientName ?? existing.recipientName;
  const nextSender = params.patch.senderName ?? existing.senderName;
  const nextDate =
    params.patch.birthdayDate === undefined
      ? existing.birthdayDate
      : params.patch.birthdayDate || null;
  const nextWish = params.patch.wishText ?? existing.wishText;
  const hasExplicitTrackList = params.patch.musicTrackIds !== undefined;
  const nextTrackIds = hasExplicitTrackList
    ? [...new Set(params.patch.musicTrackIds!)].slice(0, 5)
    : params.patch.musicTrackId !== undefined
      ? params.patch.musicTrackId
        ? [params.patch.musicTrackId]
        : []
      : existing.musicTrackIds;
  const nextMusic = nextTrackIds[0] ?? null;
  const nextPlayerStyle: BirthdayPlayerStyle =
    params.patch.playerStyle ?? existing.playerStyle;
  const nextLocale = params.patch.locale ?? existing.locale;
  const now = new Date().toISOString();

  if (hasExplicitTrackList || params.patch.musicTrackId !== undefined) {
    await replaceLetterTrackKeys(existing.id, nextTrackIds);
  }

  if (!isSupabaseConfigured()) {
    const db = ensureDevBirthdayTables();
    db.prepare(
      `UPDATE birthday_letters
       SET recipient_name = ?, sender_name = ?, birthday_date = ?, wish_text = ?, music_track_id = ?, player_style = ?, locale = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      nextRecipient,
      nextSender,
      nextDate,
      nextWish,
      nextMusic,
      nextPlayerStyle,
      nextLocale,
      now,
      existing.id,
    );

    if (existing.creationId) {
      db.prepare('UPDATE creations SET title = ?, locale = ?, updated_at = ? WHERE id = ?').run(
        nextRecipient || null,
        nextLocale,
        now,
        existing.creationId,
      );
    }

    const updated = await getBirthdayLetterById(existing.id);
    return { ok: true, letter: updated! };
  }

  const supabase = createServiceRoleClient();
  const updatePayload: Record<string, unknown> = {
    recipient_name: nextRecipient,
    sender_name: nextSender,
    birthday_date: nextDate,
    wish_text: nextWish,
    music_track_id: nextMusic,
    player_style: nextPlayerStyle,
    locale: nextLocale,
  };

  let { data, error } = await supabase
    .from('birthday_letters')
    .update(updatePayload)
    .eq('id', existing.id)
    .select('*')
    .single();

  if (error && (error.code === '42703' || error.code === 'PGRST204')) {
    delete updatePayload.player_style;
    const retry = await supabase
      .from('birthday_letters')
      .update(updatePayload)
      .eq('id', existing.id)
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) throw new Error(error?.message || 'Failed to update birthday letter');

  if (existing.creationId) {
    await supabase
      .from('creations')
      .update({ title: nextRecipient || null, locale: nextLocale })
      .eq('id', existing.creationId);
  }

  return { ok: true, letter: mapLetterRow(data as Record<string, unknown>, nextTrackIds) };
}

export async function addBirthdayPhoto(params: {
  letterId: string;
  actor: CreationActor;
  buffer: Buffer;
  mimeType: BirthdayAllowedMime;
  width: number;
  height: number;
  caption?: string;
  photoDate?: string | null;
}): Promise<
  | { ok: true; photo: SignedLetterPhoto }
  | {
      ok: false;
      reason:
        | 'NOT_FOUND'
        | 'FORBIDDEN'
        | 'MAX_PHOTOS_EXCEEDED'
        | 'INVALID_IMAGE';
    }
> {
  const letter = await getBirthdayLetterById(params.letterId);
  if (!letter) return { ok: false, reason: 'NOT_FOUND' };
  if (!canAccessBirthdayLetter(letter, params.actor)) {
    return { ok: false, reason: 'FORBIDDEN' };
  }

  const ext = BIRTHDAY_ALLOWED_MIME[params.mimeType];
  if (
    !ext ||
    params.buffer.byteLength <= 0 ||
    params.buffer.byteLength > BIRTHDAY_MAX_STORED_PHOTO_BYTES ||
    params.width <= 0 ||
    params.width > BIRTHDAY_MAX_DIMENSION ||
    params.height <= 0 ||
    params.height > BIRTHDAY_MAX_DIMENSION
  ) {
    return { ok: false, reason: 'INVALID_IMAGE' };
  }

  const existingPhotos = await listLetterPhotos(letter.id);
  if (existingPhotos.length >= BIRTHDAY_MAX_PHOTOS) {
    return { ok: false, reason: 'MAX_PHOTOS_EXCEEDED' };
  }

  const photoId = crypto.randomUUID();
  const orderIndex = existingPhotos.length;
  const storagePath = `letters/${letter.id}/${photoId}.${ext}`;
  const caption = (params.caption ?? '').trim().slice(0, 140);
  const photoDate = params.photoDate ? params.photoDate.trim().slice(0, 40) : null;
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    const root = getDevPhotosRoot();
    const targetFile = path.join(root, storagePath);
    fs.mkdirSync(path.dirname(targetFile), { recursive: true });
    fs.writeFileSync(targetFile, params.buffer);

    const db = ensureDevBirthdayTables();
    db.prepare(
      `INSERT INTO letter_photos (id, letter_id, order_index, caption, photo_date, storage_path, mime_type, size_bytes, width, height, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      photoId,
      letter.id,
      orderIndex,
      caption,
      photoDate,
      storagePath,
      params.mimeType,
      params.buffer.byteLength,
      params.width,
      params.height,
      now,
    );

    const record: LetterPhotoRecord = {
      id: photoId,
      letterId: letter.id,
      orderIndex,
      caption,
      photoDate,
      storagePath,
      mimeType: params.mimeType,
      sizeBytes: params.buffer.byteLength,
      width: params.width,
      height: params.height,
      createdAt: now,
    };
    const [signed] = await signLetterPhotos([record]);
    return { ok: true, photo: signed };
  }

  const supabase = createServiceRoleClient();
  const { error: uploadErr } = await supabase.storage
    .from(BIRTHDAY_STORAGE_BUCKET)
    .upload(storagePath, params.buffer, {
      contentType: params.mimeType,
      upsert: false,
    });
  if (uploadErr) {
    throw new Error(uploadErr.message);
  }

  const { data, error } = await supabase
    .from('letter_photos')
    .insert({
      id: photoId,
      letter_id: letter.id,
      order_index: orderIndex,
      caption,
      photo_date: photoDate,
      storage_path: storagePath,
      mime_type: params.mimeType,
      size_bytes: params.buffer.byteLength,
      width: params.width,
      height: params.height,
    })
    .select('*')
    .single();

  if (error || !data) {
    // Clean up orphaned upload if DB insert failed
    await supabase.storage.from(BIRTHDAY_STORAGE_BUCKET).remove([storagePath]);
    throw new Error(error?.message || 'Failed to save photo metadata');
  }

  const record = mapPhotoRow(data as Record<string, unknown>);
  const [signed] = await signLetterPhotos([record]);
  return { ok: true, photo: signed };
}

export async function updateBirthdayPhotoMeta(params: {
  letterId: string;
  photoId: string;
  actor: CreationActor;
  caption?: string;
  photoDate?: string | null;
}): Promise<{ ok: true; photo: SignedLetterPhoto } | { ok: false; reason: 'NOT_FOUND' | 'FORBIDDEN' }> {
  const letter = await getBirthdayLetterById(params.letterId);
  if (!letter) return { ok: false, reason: 'NOT_FOUND' };
  if (!canAccessBirthdayLetter(letter, params.actor)) {
    return { ok: false, reason: 'FORBIDDEN' };
  }

  const photos = await listLetterPhotos(letter.id);
  const existing = photos.find((p) => p.id === params.photoId);
  if (!existing) return { ok: false, reason: 'NOT_FOUND' };

  const nextCaption = params.caption !== undefined ? params.caption.slice(0, 140) : existing.caption;
  const nextDate =
    params.photoDate === undefined
      ? existing.photoDate
      : params.photoDate
        ? params.photoDate.trim().slice(0, 40)
        : null;

  if (!isSupabaseConfigured()) {
    const db = ensureDevBirthdayTables();
    db.prepare('UPDATE letter_photos SET caption = ?, photo_date = ? WHERE id = ? AND letter_id = ?').run(
      nextCaption,
      nextDate,
      existing.id,
      letter.id,
    );
    const updated: LetterPhotoRecord = {
      ...existing,
      caption: nextCaption,
      photoDate: nextDate,
    };
    const [signed] = await signLetterPhotos([updated]);
    return { ok: true, photo: signed };
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('letter_photos')
    .update({ caption: nextCaption, photo_date: nextDate })
    .eq('id', existing.id)
    .eq('letter_id', letter.id)
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Failed to update photo');

  const [signed] = await signLetterPhotos([mapPhotoRow(data as Record<string, unknown>)]);
  return { ok: true, photo: signed };
}

export async function deleteBirthdayPhoto(params: {
  letterId: string;
  photoId: string;
  actor: CreationActor;
}): Promise<'OK' | 'NOT_FOUND' | 'FORBIDDEN'> {
  const letter = await getBirthdayLetterById(params.letterId);
  if (!letter) return 'NOT_FOUND';
  if (!canAccessBirthdayLetter(letter, params.actor)) return 'FORBIDDEN';

  const photos = await listLetterPhotos(letter.id);
  const target = photos.find((p) => p.id === params.photoId);
  if (!target) return 'NOT_FOUND';

  const remaining = photos.filter((p) => p.id !== target.id);

  if (!isSupabaseConfigured()) {
    const fullPath = path.resolve(getDevPhotosRoot(), target.storagePath);
    if (fullPath.startsWith(path.resolve(getDevPhotosRoot()) + path.sep)) {
      fs.rmSync(fullPath, { force: true });
    }
    const db = ensureDevBirthdayTables();
    db.prepare('DELETE FROM letter_photos WHERE id = ? AND letter_id = ?').run(target.id, letter.id);
    remaining.forEach((p, idx) => {
      db.prepare('UPDATE letter_photos SET order_index = ? WHERE id = ?').run(idx, p.id);
    });
    return 'OK';
  }

  const supabase = createServiceRoleClient();
  const { error: rmErr } = await supabase.storage
    .from(BIRTHDAY_STORAGE_BUCKET)
    .remove([target.storagePath]);
  if (rmErr) throw new Error(`Failed to remove photo from storage: ${rmErr.message}`);

  const { error: delErr } = await supabase
    .from('letter_photos')
    .delete()
    .eq('id', target.id)
    .eq('letter_id', letter.id);
  if (delErr) throw new Error(delErr.message);

  // Re-compact order_index sequentially (two-pass via temporary offset to avoid uniqueness collisions)
  for (let i = 0; i < remaining.length; i += 1) {
    if (remaining[i].orderIndex !== i) {
      await supabase
        .from('letter_photos')
        .update({ order_index: i })
        .eq('id', remaining[i].id);
    }
  }

  return 'OK';
}

export async function reorderBirthdayPhotos(params: {
  letterId: string;
  actor: CreationActor;
  photoIds: string[];
}): Promise<
  | { ok: true; photos: SignedLetterPhoto[] }
  | { ok: false; reason: 'NOT_FOUND' | 'FORBIDDEN' | 'MISMATCHED_IDS' }
> {
  const letter = await getBirthdayLetterById(params.letterId);
  if (!letter) return { ok: false, reason: 'NOT_FOUND' };
  if (!canAccessBirthdayLetter(letter, params.actor)) {
    return { ok: false, reason: 'FORBIDDEN' };
  }

  const existing = await listLetterPhotos(letter.id);
  if (existing.length !== params.photoIds.length) {
    return { ok: false, reason: 'MISMATCHED_IDS' };
  }
  const existingSet = new Set(existing.map((p) => p.id));
  if (!params.photoIds.every((id) => existingSet.has(id))) {
    return { ok: false, reason: 'MISMATCHED_IDS' };
  }

  if (!isSupabaseConfigured()) {
    const db = ensureDevBirthdayTables();
    params.photoIds.forEach((id, idx) => {
      db.prepare('UPDATE letter_photos SET order_index = ? WHERE id = ? AND letter_id = ?').run(
        idx,
        id,
        letter.id,
      );
    });
    const refreshed = await listLetterPhotos(letter.id);
    return { ok: true, photos: await signLetterPhotos(refreshed) };
  }

  const supabase = createServiceRoleClient();
  // Because letter_photos_letter_order_unique is DEFERRABLE, or in case of separate REST statements,
  // reassigning via clean deletes/updates isn't needed if we update cleanly; however PostgREST commits
  // each statement independently, so check if any slot conflicts: shift via temp or update order cleanly.
  // Note: check constraint is 0..9, so swap sequentially using a single RPC-free safe strategy:
  // Re-insert is unsafe because it changes nothing; instead if Supabase check is < 10, swap pairs in-place!
  const currentOrder = [...existing].sort((a, b) => a.orderIndex - b.orderIndex).map((p) => p.id);
  const desired = [...params.photoIds];

  // Since unique(letter_id, order_index) is DEFERRABLE INITIALLY DEFERRED in Postgres,
  // individual autocommit REST updates can collide unless we temporarily drop & restore or use a free slot.
  // With <= 10 photos, if count < 10 there's a free slot; if count === 10 we temporarily use a single
  // Postgres upsert array so Postgres checks the deferred constraint at statement/commit end!
  const upsertRows = desired.map((id, idx) => {
    const row = existing.find((p) => p.id === id)!;
    return {
      id: row.id,
      letter_id: letter.id,
      order_index: idx,
      caption: row.caption,
      photo_date: row.photoDate,
      storage_path: row.storagePath,
      mime_type: row.mimeType,
      size_bytes: row.sizeBytes,
      width: row.width,
      height: row.height,
    };
  });

  if (JSON.stringify(currentOrder) !== JSON.stringify(desired)) {
    const { error } = await supabase
      .from('letter_photos')
      .upsert(upsertRows, { onConflict: 'id' });
    if (error) throw new Error(error.message);
  }

  const refreshed = await listLetterPhotos(letter.id);
  return { ok: true, photos: await signLetterPhotos(refreshed) };
}

export async function publishBirthdayLetter(params: {
  letterId: string;
  actor: CreationActor;
  password?: string | null;
  keepExistingPassword?: boolean;
}): Promise<
  | { ok: true; shareToken: string; hasPassword: boolean }
  | {
      ok: false;
      reason:
        | 'NOT_FOUND'
        | 'FORBIDDEN'
        | 'MISSING_FIELDS'
        | 'PHOTO_COUNT_OUT_OF_RANGE'
        | 'INVALID_PASSWORD';
      photoCount?: number;
    }
> {
  const letter = await getBirthdayLetterById(params.letterId);
  if (!letter) return { ok: false, reason: 'NOT_FOUND' };
  if (!canAccessBirthdayLetter(letter, params.actor)) {
    return { ok: false, reason: 'FORBIDDEN' };
  }

  if (
    !letter.recipientName.trim() ||
    !letter.senderName.trim() ||
    !letter.birthdayDate ||
    !letter.wishText.trim()
  ) {
    return { ok: false, reason: 'MISSING_FIELDS' };
  }

  const photos = await listLetterPhotos(letter.id);
  if (photos.length < BIRTHDAY_MIN_PHOTOS || photos.length > BIRTHDAY_MAX_PHOTOS) {
    return {
      ok: false,
      reason: 'PHOTO_COUNT_OUT_OF_RANGE',
      photoCount: photos.length,
    };
  }

  let newPasswordHash: string | null = null;
  if (params.password && params.password.trim().length > 0) {
    if (params.password.trim().length < 4) {
      return { ok: false, reason: 'INVALID_PASSWORD' };
    }
    newPasswordHash = await hashPassword(params.password.trim());
  }

  const shareToken = letter.shareToken ?? generateBirthdayShareToken();
  const passwordHash =
    newPasswordHash ?? (params.keepExistingPassword ? letter.passwordHash : null);
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    const db = ensureDevBirthdayTables();
    db.prepare(
      `UPDATE birthday_letters
       SET share_token = ?, password_hash = ?, status = 'published', updated_at = ?
       WHERE id = ?`,
    ).run(shareToken, passwordHash, now, letter.id);

    if (letter.creationId) {
      db.prepare("UPDATE creations SET status = 'published', updated_at = ? WHERE id = ?").run(
        now,
        letter.creationId,
      );
      const existingShare = db
        .prepare('SELECT id FROM share_links WHERE creation_id = ?')
        .get(letter.creationId) as { id: string } | undefined;
      if (existingShare) {
        db.prepare(
          'UPDATE share_links SET slug = ?, password_hash = ?, revoked_at = NULL WHERE id = ?',
        ).run(shareToken, passwordHash, existingShare.id);
      } else {
        db.prepare(
          `INSERT INTO share_links (id, creation_id, slug, password_hash, expires_at, revoked_at, created_at)
           VALUES (?, ?, ?, ?, NULL, NULL, ?)`,
        ).run(crypto.randomUUID(), letter.creationId, shareToken, passwordHash, now);
      }
    }

    return { ok: true, shareToken, hasPassword: Boolean(passwordHash) };
  }

  const supabase = createServiceRoleClient();
  const { error } = await supabase
    .from('birthday_letters')
    .update({
      share_token: shareToken,
      password_hash: passwordHash,
      status: 'published',
    })
    .eq('id', letter.id);
  if (error) throw new Error(error.message);

  if (letter.creationId) {
    const { data: existingShare } = await supabase
      .from('share_links')
      .select('id')
      .eq('creation_id', letter.creationId)
      .maybeSingle();

    if (existingShare) {
      await supabase
        .from('share_links')
        .update({ slug: shareToken, password_hash: passwordHash, revoked_at: null })
        .eq('id', existingShare.id);
    } else {
      await supabase.from('share_links').insert({
        creation_id: letter.creationId,
        slug: shareToken,
        password_hash: passwordHash,
      });
    }

    await supabase
      .from('creations')
      .update({ status: 'published' })
      .eq('id', letter.creationId);
  }

  return { ok: true, shareToken, hasPassword: Boolean(passwordHash) };
}

export async function unpublishBirthdayLetter(
  letterId: string,
  actor: CreationActor,
): Promise<'OK' | 'NOT_FOUND' | 'FORBIDDEN'> {
  const letter = await getBirthdayLetterById(letterId);
  if (!letter) return 'NOT_FOUND';
  if (!canAccessBirthdayLetter(letter, actor)) return 'FORBIDDEN';

  const now = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    const db = ensureDevBirthdayTables();
    db.prepare("UPDATE birthday_letters SET status = 'unpublished', updated_at = ? WHERE id = ?").run(
      now,
      letter.id,
    );
    if (letter.creationId) {
      db.prepare("UPDATE creations SET status = 'unpublished', updated_at = ? WHERE id = ?").run(
        now,
        letter.creationId,
      );
      db.prepare('UPDATE share_links SET revoked_at = ? WHERE creation_id = ?').run(
        now,
        letter.creationId,
      );
    }
    return 'OK';
  }

  const supabase = createServiceRoleClient();
  const { error } = await supabase
    .from('birthday_letters')
    .update({ status: 'unpublished' })
    .eq('id', letter.id);
  if (error) throw new Error(error.message);

  if (letter.creationId) {
    await supabase.from('share_links').update({ revoked_at: now }).eq('creation_id', letter.creationId);
    await supabase.from('creations').update({ status: 'unpublished' }).eq('id', letter.creationId);
  }
  return 'OK';
}

/**
 * Lists every storage object currently stored for a Birthday letter (used for deletion and verification).
 */
export async function listStorageObjectsForBirthdayLetter(letterId: string): Promise<string[]> {
  if (!isSupabaseConfigured()) {
    const dir = path.join(getDevPhotosRoot(), 'letters', letterId);
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir)
      .filter((name) => !name.startsWith('.'))
      .map((name) => `letters/${letterId}/${name}`);
  }

  const supabase = createServiceRoleClient();
  const prefix = `letters/${letterId}`;
  const { data, error } = await supabase.storage
    .from(BIRTHDAY_STORAGE_BUCKET)
    .list(prefix, { limit: 100 });
  if (error || !data) return [];
  return data
    .filter((entry) => Boolean(entry.name) && entry.name !== '.emptyFolderPlaceholder')
    .map((entry) => `${prefix}/${entry.name}`);
}

/**
 * Deletes a Birthday letter AND explicitly removes every storage object from the private bucket
 * (since Postgres ON DELETE CASCADE never removes Supabase Storage files).
 */
export async function deleteBirthdayLetterWithStorage(
  letterId: string,
  actor: CreationActor,
): Promise<{ status: 'OK'; removedStoragePaths: string[] } | { status: 'NOT_FOUND' | 'FORBIDDEN' }> {
  const letter = await getBirthdayLetterById(letterId);
  if (!letter) return { status: 'NOT_FOUND' };
  if (!canAccessBirthdayLetter(letter, actor)) return { status: 'FORBIDDEN' };

  const photos = await listLetterPhotos(letter.id);
  const bucketListed = await listStorageObjectsForBirthdayLetter(letter.id);
  const allPaths = [...new Set([...photos.map((p) => p.storagePath), ...bucketListed])];

  if (!isSupabaseConfigured()) {
    const root = path.resolve(getDevPhotosRoot());
    for (const rel of allPaths) {
      const fullPath = path.resolve(root, rel);
      if (fullPath.startsWith(root + path.sep)) {
        fs.rmSync(fullPath, { force: true });
      }
    }
    const letterDir = path.join(root, 'letters', letter.id);
    fs.rmSync(letterDir, { recursive: true, force: true });

    const db = ensureDevBirthdayTables();
    db.prepare('DELETE FROM letter_photos WHERE letter_id = ?').run(letter.id);
    db.prepare('DELETE FROM letter_replies WHERE letter_id = ?').run(letter.id);
    db.prepare('DELETE FROM letter_tracks WHERE letter_id = ?').run(letter.id);
    db.prepare('DELETE FROM birthday_letters WHERE id = ?').run(letter.id);
    if (letter.creationId) {
      db.prepare('DELETE FROM share_links WHERE creation_id = ?').run(letter.creationId);
      db.prepare('DELETE FROM creation_events WHERE creation_id = ?').run(letter.creationId);
      db.prepare('DELETE FROM creation_media WHERE creation_id = ?').run(letter.creationId);
      db.prepare('DELETE FROM creations WHERE id = ?').run(letter.creationId);
    }

    return { status: 'OK', removedStoragePaths: allPaths };
  }

  const supabase = createServiceRoleClient();
  if (allPaths.length > 0) {
    const { error: storageErr } = await supabase.storage
      .from(BIRTHDAY_STORAGE_BUCKET)
      .remove(allPaths);
    if (storageErr) {
      throw new Error(`Storage cleanup failed before DB delete: ${storageErr.message}`);
    }
  }

  const { error: delLetterErr } = await supabase
    .from('birthday_letters')
    .delete()
    .eq('id', letter.id);
  if (delLetterErr) throw new Error(delLetterErr.message);

  if (letter.creationId) {
    await supabase.from('creations').delete().eq('id', letter.creationId);
  }

  return { status: 'OK', removedStoragePaths: allPaths };
}

export async function listBirthdayReplies(letterId: string): Promise<LetterReplyRecord[]> {
  if (!isSupabaseConfigured()) {
    const db = ensureDevBirthdayTables();
    const rows = db
      .prepare('SELECT * FROM letter_replies WHERE letter_id = ? ORDER BY created_at DESC')
      .all(letterId) as Record<string, unknown>[];
    return rows.map(mapReplyRow);
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('letter_replies')
    .select('*')
    .eq('letter_id', letterId)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(mapReplyRow);
}

export async function createBirthdayReply(params: {
  letterId: string;
  senderLabel?: string | null;
  message: string;
}): Promise<LetterReplyRecord> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const cleanLabel = params.senderLabel?.trim() ? params.senderLabel.trim().slice(0, 80) : null;
  const cleanMessage = params.message.trim().slice(0, 1000);

  if (!isSupabaseConfigured()) {
    const db = ensureDevBirthdayTables();
    db.prepare(
      `INSERT INTO letter_replies (id, letter_id, sender_label, message, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(id, params.letterId, cleanLabel, cleanMessage, now);
    return {
      id,
      letterId: params.letterId,
      senderLabel: cleanLabel,
      message: cleanMessage,
      createdAt: now,
    };
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('letter_replies')
    .insert({
      id,
      letter_id: params.letterId,
      sender_label: cleanLabel,
      message: cleanMessage,
    })
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Failed to save reply');
  return mapReplyRow(data as Record<string, unknown>);
}

export async function claimGuestBirthdayLettersForUser(params: {
  guestTokenHash: string;
  userId: string;
}): Promise<number> {
  if (!isSupabaseConfigured()) return 0;
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('birthday_letters')
    .update({ owner_id: params.userId, guest_token_hash: null })
    .eq('guest_token_hash', params.guestTokenHash)
    .is('owner_id', null)
    .select('id');
  if (error || !data) return 0;
  return data.length;
}
