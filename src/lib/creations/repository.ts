import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { canAccessCreation, type CreationActor } from '@/lib/security/creation-access';
import type { CreationConfig } from '@/lib/validation/creation';
import {
  buildDefaultWeddingConfig,
  buildWeddingSummaryTitle,
  DEFAULT_WEDDING_ENVELOPE_COLOR,
} from '@/lib/invitation/wedding-config';

export interface CreationRecord {
  id: string;
  ownerId: string | null;
  guestTokenHash: string | null;
  type: 'letter';
  occasionSlug: string;
  locale: 'en' | 'uz' | 'ru';
  title: string | null;
  config: CreationConfig;
  status: 'draft' | 'published' | 'unpublished';
  version: number;
  createdAt: string;
  updatedAt: string;
}

const TEMPLATE_STATIONERY_PRESETS: Record<
  string,
  { paperId?: string; paperColor: string; envelopeColor: string; sealId: string }
> = {
  'midnight-classic': {
    paperId: 'classic',
    paperColor: '#F4ECDD',
    envelopeColor: '#1B2438',
    sealId: 'seal0',
  },
  'midnight-ruled': {
    paperId: 'ruled',
    paperColor: '#FFFDF7',
    envelopeColor: '#1B2438',
    sealId: 'seal4',
  },
  'crimson-wax': {
    paperId: 'classic',
    paperColor: '#EFE6D5',
    envelopeColor: '#6A2230',
    sealId: 'seal1',
  },
  'sage-pressed': {
    paperId: 'classic',
    paperColor: '#ECE5D2',
    envelopeColor: '#25422F',
    sealId: 'seal3',
  },
};

const COLLECTION_DEFAULT_TEMPLATES: Record<string, string> = {
  'midnight-archive': 'midnight-classic',
  'burgundy-heirloom': 'crimson-wax',
  'botanical-garden': 'sage-pressed',
};

export function buildDefaultConfig(overrides?: {
  occasion?: string;
  locale?: 'en' | 'uz' | 'ru';
  collectionId?: string | null;
  templateId?: string | null;
}): CreationConfig {
  const collectionId = overrides?.collectionId ?? 'midnight-archive';
  const templateId =
    overrides?.templateId ?? COLLECTION_DEFAULT_TEMPLATES[collectionId] ?? 'midnight-classic';
  const preset =
    (templateId ? TEMPLATE_STATIONERY_PRESETS[templateId] : undefined) ??
    TEMPLATE_STATIONERY_PRESETS['midnight-classic'];

  const isWedding = overrides?.occasion === 'wedding';
  const locale = overrides?.locale || 'uz';
  const weddingDefaults = isWedding ? buildDefaultWeddingConfig(locale) : undefined;

  return {
    schemaVersion: 1,
    type: 'letter',
    occasion: overrides?.occasion || 'love',
    locale,
    design: {
      collectionId,
      templateId,
    },
    stationery: {
      paperId: preset.paperId ?? 'classic',
      envelopeId: 'classic',
      paperColor: preset.paperColor,
      envelopeColor: isWedding ? DEFAULT_WEDDING_ENVELOPE_COLOR : preset.envelopeColor,
      sealId: preset.sealId,
      fontId: isWedding ? 'classic-script' : 'cormorant',
    },
    content: {
      title: weddingDefaults ? buildWeddingSummaryTitle(weddingDefaults) : '',
      recipient: '',
      body: weddingDefaults ? weddingDefaults.message : '',
      signature: '',
    },
    decorations: [],
    music: {
      type: 'none',
      mediaId: null,
      externalUrl: null,
    },
    opening: {
      preset: 'classic-envelope',
      skipAllowed: true,
    },
    ...(weddingDefaults ? { wedding: weddingDefaults } : {}),
  };
}

let devDb: DatabaseSync | null = null;
export function getDevDb(): DatabaseSync {
  if (devDb) return devDb;
  const dataDir = path.join(process.cwd(), 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, 'atelier-dev.db'));
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS creations (
      id TEXT PRIMARY KEY,
      owner_id TEXT,
      guest_token_hash TEXT,
      type TEXT NOT NULL DEFAULT 'letter',
      occasion_slug TEXT NOT NULL DEFAULT 'love',
      locale TEXT NOT NULL DEFAULT 'uz',
      title TEXT,
      config TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS creation_media (
      id TEXT PRIMARY KEY,
      creation_id TEXT NOT NULL,
      storage_path TEXT NOT NULL,
      media_type TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS share_links (
      id TEXT PRIMARY KEY,
      creation_id TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      password_hash TEXT,
      expires_at TEXT,
      revoked_at TEXT,
      reveal_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS creation_events (
      id TEXT PRIMARY KEY,
      creation_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS wedding_rsvps (
      id TEXT PRIMARY KEY,
      creation_id TEXT NOT NULL,
      guest_name TEXT NOT NULL,
      attendance TEXT NOT NULL,
      guest_count INTEGER NOT NULL DEFAULT 1,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS creation_replies (
      id TEXT PRIMARY KEY,
      creation_id TEXT NOT NULL,
      sender_label TEXT,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS payment_orders (
      id TEXT PRIMARY KEY,
      creation_id TEXT,
      owner_id TEXT,
      guest_token_hash TEXT,
      provider TEXT NOT NULL,
      plan_code TEXT NOT NULL,
      amount_tiyin INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'UZS',
      status TEXT NOT NULL DEFAULT 'pending',
      provider_tx_id TEXT,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_wedding_rsvps_creation_created
      ON wedding_rsvps (creation_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_creation_replies_creation_created
      ON creation_replies (creation_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_creation_events_creation_type
      ON creation_events (creation_id, event_type);
    CREATE INDEX IF NOT EXISTS idx_creations_status_updated
      ON creations (status, updated_at);
  `);
  // Upgrade existing local SQLite dev databases seamlessly if reveal_at column is missing
  try {
    db.exec('ALTER TABLE share_links ADD COLUMN reveal_at TEXT');
  } catch {
    // Column already exists
  }
  devDb = db;
  return db;
}

function mapDevRow(row: Record<string, unknown>): CreationRecord {
  return {
    id: String(row.id),
    ownerId: row.owner_id ? String(row.owner_id) : null,
    guestTokenHash: row.guest_token_hash ? String(row.guest_token_hash) : null,
    type: 'letter',
    occasionSlug: String(row.occasion_slug || 'love'),
    locale: (row.locale as 'en' | 'uz' | 'ru') || 'uz',
    title: row.title ? String(row.title) : null,
    config: JSON.parse(String(row.config)) as CreationConfig,
    status: (row.status as 'draft' | 'published' | 'unpublished') || 'draft',
    version: Number(row.version),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function createCreation(params: {
  guestTokenHash?: string | null;
  ownerId?: string | null;
  locale: 'en' | 'uz' | 'ru';
  occasionSlug?: string;
  collectionId?: string | null;
  templateId?: string | null;
}): Promise<{ creation: CreationRecord; storage: 'supabase' | 'local-dev-sqlite' }> {
  const ownerId = params.ownerId ?? null;
  const guestTokenHash = ownerId ? null : (params.guestTokenHash ?? null);
  if (!ownerId && !guestTokenHash) {
    throw new Error('Either ownerId or guestTokenHash is required to create a draft');
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const config = buildDefaultConfig({
    occasion: params.occasionSlug,
    locale: params.locale,
    collectionId: params.collectionId,
    templateId: params.templateId,
  });

  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    db.prepare(
      `INSERT INTO creations (id, owner_id, guest_token_hash, type, occasion_slug, locale, title, config, status, version, created_at, updated_at)
       VALUES (?, ?, ?, 'letter', ?, ?, NULL, ?, 'draft', 1, ?, ?)`
    ).run(id, ownerId, guestTokenHash, config.occasion, params.locale, JSON.stringify(config), now, now);

    const row = db.prepare('SELECT * FROM creations WHERE id = ?').get(id) as Record<string, unknown>;
    return { creation: mapDevRow(row), storage: 'local-dev-sqlite' };
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('creations')
    .insert({
      id,
      owner_id: ownerId,
      guest_token_hash: guestTokenHash,
      type: 'letter',
      locale: params.locale,
      config,
      status: 'draft',
      version: 1,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Failed to create draft');
  }

  return {
    creation: {
      id: data.id,
      ownerId: data.owner_id,
      guestTokenHash: data.guest_token_hash,
      type: 'letter',
      occasionSlug: (data.config as CreationConfig)?.occasion || 'love',
      locale: data.locale,
      title: data.title,
      config: data.config as CreationConfig,
      status: data.status,
      version: data.version,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    },
    storage: 'supabase',
  };
}

export async function getCreationById(id: string): Promise<CreationRecord | null> {
  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    const row = db.prepare('SELECT * FROM creations WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    return row ? mapDevRow(row) : null;
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.from('creations').select('*').eq('id', id).maybeSingle();
  if (error || !data) return null;

  return {
    id: data.id,
    ownerId: data.owner_id,
    guestTokenHash: data.guest_token_hash,
    type: 'letter',
    occasionSlug: (data.config as CreationConfig)?.occasion || 'love',
    locale: data.locale,
    title: data.title,
    config: data.config as CreationConfig,
    status: data.status,
    version: data.version,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export type UpdateCreationResult =
  | { ok: true; creation: CreationRecord }
  | { ok: false; reason: 'NOT_FOUND' | 'FORBIDDEN' | 'VERSION_CONFLICT'; serverCreation?: CreationRecord };

export async function updateCreationWithVersion(params: {
  id: string;
  guestTokenHash?: string | null;
  ownerId?: string | null;
  expectedVersion: number;
  title?: string;
  configPatch: Partial<CreationConfig>;
}): Promise<UpdateCreationResult> {
  const existing = await getCreationById(params.id);
  if (!existing) return { ok: false, reason: 'NOT_FOUND' };

  const actor: CreationActor = {
    guestTokenHash: params.guestTokenHash ?? null,
    ownerId: params.ownerId ?? null,
  };
  if (!canAccessCreation(existing, actor)) {
    return { ok: false, reason: 'FORBIDDEN' };
  }
  if (existing.version !== params.expectedVersion) {
    return { ok: false, reason: 'VERSION_CONFLICT', serverCreation: existing };
  }

  const ownsByOwner = Boolean(actor.ownerId && existing.ownerId === actor.ownerId);

  const mergedConfig: CreationConfig = {
    ...existing.config,
    ...params.configPatch,
    design: { ...existing.config.design, ...params.configPatch.design },
    stationery: { ...existing.config.stationery, ...params.configPatch.stationery },
    content: { ...existing.config.content, ...params.configPatch.content },
    music: { ...existing.config.music, ...params.configPatch.music },
    opening: { ...existing.config.opening, ...params.configPatch.opening },
    decorations: params.configPatch.decorations ?? existing.config.decorations,
    ...(existing.config.wedding || params.configPatch.wedding
      ? {
          wedding: {
            ...buildDefaultWeddingConfig(
              params.configPatch.locale ?? existing.config.locale ?? 'en',
            ),
            ...existing.config.wedding,
            ...params.configPatch.wedding,
          },
        }
      : {}),
  };

  const nextVersion = existing.version + 1;
  const now = new Date().toISOString();
  const nextTitle = params.title ?? mergedConfig.content.title ?? existing.title;

  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    const info = ownsByOwner
      ? db
          .prepare(
            `UPDATE creations
             SET config = ?, title = ?, occasion_slug = ?, locale = ?, version = ?, updated_at = ?
             WHERE id = ? AND version = ? AND owner_id = ?`
          )
          .run(
            JSON.stringify(mergedConfig),
            nextTitle || null,
            mergedConfig.occasion,
            mergedConfig.locale,
            nextVersion,
            now,
            params.id,
            params.expectedVersion,
            actor.ownerId!
          )
      : db
          .prepare(
            `UPDATE creations
             SET config = ?, title = ?, occasion_slug = ?, locale = ?, version = ?, updated_at = ?
             WHERE id = ? AND version = ? AND guest_token_hash = ?`
          )
          .run(
            JSON.stringify(mergedConfig),
            nextTitle || null,
            mergedConfig.occasion,
            mergedConfig.locale,
            nextVersion,
            now,
            params.id,
            params.expectedVersion,
            actor.guestTokenHash!
          );

    if (info.changes === 0) {
      const latest = await getCreationById(params.id);
      return { ok: false, reason: 'VERSION_CONFLICT', serverCreation: latest ?? undefined };
    }
    const updated = await getCreationById(params.id);
    return { ok: true, creation: updated! };
  }

  const supabase = createServiceRoleClient();
  let query = supabase
    .from('creations')
    .update({
      config: mergedConfig,
      title: nextTitle || null,
      locale: mergedConfig.locale,
      version: nextVersion,
    })
    .eq('id', params.id)
    .eq('version', params.expectedVersion);

  query = ownsByOwner
    ? query.eq('owner_id', actor.ownerId!)
    : query.eq('guest_token_hash', actor.guestTokenHash!);

  const { data, error } = await query.select('*').maybeSingle();

  if (error || !data) {
    const latest = await getCreationById(params.id);
    return { ok: false, reason: 'VERSION_CONFLICT', serverCreation: latest ?? undefined };
  }

  return {
    ok: true,
    creation: {
      ...existing,
      title: data.title,
      locale: data.locale,
      config: data.config as CreationConfig,
      version: data.version,
      updatedAt: data.updated_at,
    },
  };
}

export async function deleteCreationForActor(
  id: string,
  actor: CreationActor,
): Promise<'OK' | 'NOT_FOUND' | 'FORBIDDEN'> {
  const existing = await getCreationById(id);
  if (!existing) return 'NOT_FOUND';
  if (!canAccessCreation(existing, actor)) return 'FORBIDDEN';

  // If this creation is a Birthday photo-story letter, clean up its private
  // storage objects and birthday_letters / letter_photos / letter_replies first.
  if (existing.occasionSlug === 'birthday') {
    const { getBirthdayLetterByCreationId, deleteBirthdayLetterWithStorage } = await import(
      '@/lib/birthday/repository'
    );
    const birthdayLetter = await getBirthdayLetterByCreationId(id);
    if (birthdayLetter) {
      const outcome = await deleteBirthdayLetterWithStorage(birthdayLetter.id, actor);
      if (outcome.status === 'FORBIDDEN') return 'FORBIDDEN';
      if (outcome.status === 'OK') return 'OK';
    }
  }

  const ownsByOwner = Boolean(actor.ownerId && existing.ownerId === actor.ownerId);

  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    const mediaRows = db
      .prepare('SELECT storage_path FROM creation_media WHERE creation_id = ?')
      .all(id) as Array<{ storage_path: string }>;

    db.prepare('DELETE FROM share_links WHERE creation_id = ?').run(id);
    db.prepare('DELETE FROM creation_events WHERE creation_id = ?').run(id);
    db.prepare('DELETE FROM creation_media WHERE creation_id = ?').run(id);
    db.prepare('DELETE FROM wedding_rsvps WHERE creation_id = ?').run(id);
    db.prepare('DELETE FROM creation_replies WHERE creation_id = ?').run(id);

    if (ownsByOwner) {
      db.prepare('DELETE FROM creations WHERE id = ? AND owner_id = ?').run(id, actor.ownerId!);
    } else {
      db
        .prepare('DELETE FROM creations WHERE id = ? AND guest_token_hash = ?')
        .run(id, actor.guestTokenHash!);
    }

    const mediaDir = path.join(process.cwd(), 'data', 'media');
    for (const m of mediaRows) {
      if (m.storage_path) {
        try {
          fs.rmSync(path.join(mediaDir, path.basename(m.storage_path)), { force: true });
        } catch {
          // ignore cleanup errors
        }
      }
    }
    return 'OK';
  }

  const supabase = createServiceRoleClient();
  // Clean up any private creation-media storage objects before deleting the creation row
  const { data: mediaRows } = await supabase
    .from('creation_media')
    .select('storage_path')
    .eq('creation_id', id);
  const storagePaths = (mediaRows ?? [])
    .map((m) => m.storage_path)
    .filter((p): p is string => typeof p === 'string' && p.length > 0);
  if (storagePaths.length > 0) {
    await supabase.storage.from('creation-media').remove(storagePaths).catch(() => {});
  }

  if (ownsByOwner) {
    await supabase.from('creations').delete().eq('id', id).eq('owner_id', actor.ownerId!);
  } else {
    await supabase
      .from('creations')
      .delete()
      .eq('id', id)
      .eq('guest_token_hash', actor.guestTokenHash!);
  }
  return 'OK';
}

export async function deleteCreationForGuest(
  id: string,
  guestTokenHash: string,
): Promise<'OK' | 'NOT_FOUND' | 'FORBIDDEN'> {
  return deleteCreationForActor(id, { guestTokenHash, ownerId: null });
}

export interface CreationSummaryItem extends CreationRecord {
  shareSlug: string | null;
  hasPassword: boolean;
  revokedAt: string | null;
}

export async function listCreationsForActor(params: {
  guestTokenHash: string | null;
  ownerId: string | null;
}): Promise<CreationSummaryItem[]> {
  if (!params.guestTokenHash && !params.ownerId) return [];

  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    let rows: Record<string, unknown>[] = [];
    if (params.ownerId && params.guestTokenHash) {
      rows = db
        .prepare(
          `SELECT c.*, s.slug AS share_slug, s.password_hash AS share_password_hash, s.revoked_at AS share_revoked_at
           FROM creations c
           LEFT JOIN share_links s ON s.creation_id = c.id
           WHERE c.owner_id = ? OR c.guest_token_hash = ?
           ORDER BY c.updated_at DESC`,
        )
        .all(params.ownerId, params.guestTokenHash) as Record<string, unknown>[];
    } else if (params.ownerId) {
      rows = db
        .prepare(
          `SELECT c.*, s.slug AS share_slug, s.password_hash AS share_password_hash, s.revoked_at AS share_revoked_at
           FROM creations c
           LEFT JOIN share_links s ON s.creation_id = c.id
           WHERE c.owner_id = ?
           ORDER BY c.updated_at DESC`,
        )
        .all(params.ownerId) as Record<string, unknown>[];
    } else if (params.guestTokenHash) {
      rows = db
        .prepare(
          `SELECT c.*, s.slug AS share_slug, s.password_hash AS share_password_hash, s.revoked_at AS share_revoked_at
           FROM creations c
           LEFT JOIN share_links s ON s.creation_id = c.id
           WHERE c.guest_token_hash = ?
           ORDER BY c.updated_at DESC`,
        )
        .all(params.guestTokenHash) as Record<string, unknown>[];
    }

    return rows.map((row) => ({
      ...mapDevRow(row),
      shareSlug: row.share_slug ? String(row.share_slug) : null,
      hasPassword: Boolean(row.share_password_hash),
      revokedAt: row.share_revoked_at ? String(row.share_revoked_at) : null,
    }));
  }

  const supabase = createServiceRoleClient();
  let query = supabase
    .from('creations')
    .select('*, share_links(slug, password_hash, revoked_at)')
    .order('updated_at', { ascending: false });

  if (params.ownerId && params.guestTokenHash) {
    query = query.or(`owner_id.eq.${params.ownerId},guest_token_hash.eq.${params.guestTokenHash}`);
  } else if (params.ownerId) {
    query = query.eq('owner_id', params.ownerId);
  } else if (params.guestTokenHash) {
    query = query.eq('guest_token_hash', params.guestTokenHash);
  }

  const { data, error } = await query;
  if (error || !data) return [];

  return data.map((row) => {
    const share = Array.isArray(row.share_links) ? row.share_links[0] : row.share_links;
    return {
      id: row.id,
      ownerId: row.owner_id,
      guestTokenHash: row.guest_token_hash,
      type: 'letter',
      occasionSlug: (row.config as CreationConfig)?.occasion || 'love',
      locale: row.locale,
      title: row.title,
      config: row.config as CreationConfig,
      status: row.status,
      version: row.version,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      shareSlug: share?.slug ?? null,
      hasPassword: Boolean(share?.password_hash),
      revokedAt: share?.revoked_at ?? null,
    };
  });
}

export async function duplicateCreationForActor(params: {
  creationId: string;
  guestTokenHash: string | null;
  ownerId: string | null;
}): Promise<{ ok: true; creation: CreationRecord } | { ok: false; reason: 'NOT_FOUND' | 'FORBIDDEN' }> {
  const existing = await getCreationById(params.creationId);
  if (!existing) return { ok: false, reason: 'NOT_FOUND' };

  const ownsByOwner = Boolean(params.ownerId && existing.ownerId === params.ownerId);
  const ownsByGuest = Boolean(
    params.guestTokenHash && existing.guestTokenHash === params.guestTokenHash,
  );
  if (!ownsByOwner && !ownsByGuest) {
    return { ok: false, reason: 'FORBIDDEN' };
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const clonedTitle = existing.title ? `${existing.title} (Copy)` : null;
  const clonedConfig: CreationConfig = {
    ...existing.config,
    content: {
      ...existing.config.content,
      title: existing.config.content.title
        ? `${existing.config.content.title} (Copy)`
        : '',
    },
    // Clear uploaded audio reference so the duplicate never points to the original creation's private media
    music:
      existing.config.music.type === 'uploaded'
        ? { type: 'none', mediaId: null, externalUrl: null }
        : existing.config.music,
  };

  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    db.prepare(
      `INSERT INTO creations (id, owner_id, guest_token_hash, type, occasion_slug, locale, title, config, status, version, created_at, updated_at)
       VALUES (?, ?, ?, 'letter', ?, ?, ?, ?, 'draft', 1, ?, ?)`,
    ).run(
      id,
      ownsByOwner ? params.ownerId : null,
      ownsByOwner ? null : params.guestTokenHash,
      clonedConfig.occasion,
      existing.locale,
      clonedTitle,
      JSON.stringify(clonedConfig),
      now,
      now,
    );
    const created = await getCreationById(id);
    return { ok: true, creation: created! };
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('creations')
    .insert({
      id,
      owner_id: ownsByOwner ? params.ownerId : null,
      guest_token_hash: ownsByOwner ? null : params.guestTokenHash,
      type: 'letter',
      locale: existing.locale,
      title: clonedTitle,
      config: clonedConfig,
      status: 'draft',
      version: 1,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Failed to duplicate creation');
  }

  const created = await getCreationById(data.id);
  return { ok: true, creation: created! };
}

export async function claimGuestCreationsForUser(params: {
  guestTokenHash: string;
  userId: string;
}): Promise<number> {
  if (!isSupabaseConfigured()) return 0;
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('creations')
    .update({ owner_id: params.userId, guest_token_hash: null })
    .eq('guest_token_hash', params.guestTokenHash)
    .is('owner_id', null)
    .select('id');

  if (error || !data) return 0;
  return data.length;
}
