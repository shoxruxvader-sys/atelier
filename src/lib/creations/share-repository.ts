import crypto from 'node:crypto';
import { createServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/server';
import {
  getCreationById,
  getDevDb,
  type CreationRecord,
} from '@/lib/creations/repository';
import { hashPassword } from '@/lib/security/password';
import { canAccessCreation } from '@/lib/security/creation-access';
import { hasWeddingPublishableContent } from '@/lib/invitation/wedding-config';
import type { CreationConfig } from '@/lib/validation/creation';

export interface ShareLinkRecord {
  id: string;
  creationId: string;
  slug: string;
  hasPassword: boolean;
  passwordHash: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export function generateShareSlug(preferred?: string): string {
  const clean = (preferred ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);

  const randomSuffix = crypto.randomBytes(4).toString('hex');
  return clean ? `${clean}-${randomSuffix}` : randomSuffix;
}

export async function logCreationEvent(
  creationId: string,
  eventType: 'created' | 'published' | 'opened' | 'unlocked' | 'music_played',
): Promise<void> {
  const now = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    db.prepare(
      'INSERT INTO creation_events (id, creation_id, event_type, created_at) VALUES (?, ?, ?, ?)',
    ).run(crypto.randomUUID(), creationId, eventType, now);
    return;
  }

  const supabase = createServiceRoleClient();
  await supabase.from('creation_events').insert({
    creation_id: creationId,
    event_type: eventType,
  });
}

export async function publishCreationForGuest(params: {
  creationId: string;
  guestTokenHash?: string | null;
  ownerId?: string | null;
  password?: string | null;
  keepExistingPassword?: boolean;
  customSlug?: string;
}): Promise<
  | { ok: true; slug: string; hasPassword: boolean }
  | { ok: false; reason: 'NOT_FOUND' | 'FORBIDDEN' | 'EMPTY_BODY' | 'INVALID_PASSWORD' }
> {
  const creation = await getCreationById(params.creationId);
  if (!creation) return { ok: false, reason: 'NOT_FOUND' };
  if (
    !canAccessCreation(creation, {
      guestTokenHash: params.guestTokenHash ?? null,
      ownerId: params.ownerId ?? null,
    })
  ) {
    return { ok: false, reason: 'FORBIDDEN' };
  }
  const isPublishableWedding = hasWeddingPublishableContent(creation.config);
  if (!creation.config.content.body.trim() && !isPublishableWedding) {
    return { ok: false, reason: 'EMPTY_BODY' };
  }

  let newPasswordHash: string | null = null;
  if (params.password && params.password.trim().length > 0) {
    if (params.password.trim().length < 4) {
      return { ok: false, reason: 'INVALID_PASSWORD' };
    }
    newPasswordHash = await hashPassword(params.password.trim());
  }

  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    const existingShare = db
      .prepare('SELECT id, slug, password_hash FROM share_links WHERE creation_id = ?')
      .get(params.creationId) as
      | { id: string; slug: string; password_hash: string | null }
      | undefined;

    const slug = existingShare?.slug ?? generateShareSlug(params.customSlug);
    const passwordHash =
      newPasswordHash ??
      (params.keepExistingPassword ? (existingShare?.password_hash ?? null) : null);

    db.prepare('UPDATE creations SET status = ?, updated_at = ? WHERE id = ?').run(
      'published',
      now,
      params.creationId,
    );

    if (existingShare) {
      db.prepare(
        'UPDATE share_links SET password_hash = ?, revoked_at = NULL WHERE id = ?',
      ).run(passwordHash, existingShare.id);
    } else {
      db.prepare(
        `INSERT INTO share_links (id, creation_id, slug, password_hash, expires_at, revoked_at, created_at)
         VALUES (?, ?, ?, ?, NULL, NULL, ?)`,
      ).run(crypto.randomUUID(), params.creationId, slug, passwordHash, now);
    }

    await logCreationEvent(params.creationId, 'published');
    return { ok: true, slug, hasPassword: Boolean(passwordHash) };
  }

  const supabase = createServiceRoleClient();
  const { data: existingShare, error: lookupError } = await supabase
    .from('share_links')
    .select('id, slug, password_hash')
    .eq('creation_id', params.creationId)
    .maybeSingle();
  if (lookupError) throw lookupError;

  const slug = existingShare?.slug ?? generateShareSlug(params.customSlug);
  const passwordHash =
    newPasswordHash ??
    (params.keepExistingPassword ? (existingShare?.password_hash ?? null) : null);

  // Write the link (and its passcode) before marking the letter live.
  const { error: shareError } = existingShare
    ? await supabase
        .from('share_links')
        .update({ password_hash: passwordHash, revoked_at: null })
        .eq('id', existingShare.id)
    : await supabase.from('share_links').insert({
        creation_id: params.creationId,
        slug,
        password_hash: passwordHash,
      });
  if (shareError) throw shareError;

  const { error: statusError } = await supabase
    .from('creations')
    .update({ status: 'published' })
    .eq('id', params.creationId);
  if (statusError) throw statusError;

  await logCreationEvent(params.creationId, 'published');
  return { ok: true, slug, hasPassword: Boolean(passwordHash) };
}

export async function unpublishCreationForGuest(params: {
  creationId: string;
  guestTokenHash?: string | null;
  ownerId?: string | null;
}): Promise<'OK' | 'NOT_FOUND' | 'FORBIDDEN'> {
  const creation = await getCreationById(params.creationId);
  if (!creation) return 'NOT_FOUND';
  if (
    !canAccessCreation(creation, {
      guestTokenHash: params.guestTokenHash ?? null,
      ownerId: params.ownerId ?? null,
    })
  ) {
    return 'FORBIDDEN';
  }

  const now = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    db.prepare('UPDATE creations SET status = ?, updated_at = ? WHERE id = ?').run(
      'unpublished',
      now,
      params.creationId,
    );
    db.prepare('UPDATE share_links SET revoked_at = ? WHERE creation_id = ?').run(
      now,
      params.creationId,
    );
    return 'OK';
  }

  const supabase = createServiceRoleClient();
  // Revoke the link first: it is what keeps the letter reachable.
  const { error: revokeError } = await supabase
    .from('share_links')
    .update({ revoked_at: now })
    .eq('creation_id', params.creationId);
  if (revokeError) throw revokeError;
  const { error: statusError } = await supabase
    .from('creations')
    .update({ status: 'unpublished' })
    .eq('id', params.creationId);
  if (statusError) throw statusError;

  return 'OK';
}

export function isShareExpired(expiresAt: string | null | undefined, now = Date.now()): boolean {
  if (!expiresAt) return false;
  const ts = new Date(expiresAt).getTime();
  return Number.isFinite(ts) && ts <= now;
}

export async function getShareMetaForCreation(creationId: string): Promise<{
  slug: string;
  hasPassword: boolean;
  revokedAt: string | null;
  expiresAt: string | null;
} | null> {
  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    const row = db
      .prepare('SELECT slug, password_hash, revoked_at, expires_at FROM share_links WHERE creation_id = ?')
      .get(creationId) as
      | {
          slug: string;
          password_hash: string | null;
          revoked_at: string | null;
          expires_at: string | null;
        }
      | undefined;
    if (!row) return null;
    return {
      slug: row.slug,
      hasPassword: Boolean(row.password_hash),
      revokedAt: row.revoked_at,
      expiresAt: row.expires_at ?? null,
    };
  }

  const supabase = createServiceRoleClient();
  const { data } = await supabase
    .from('share_links')
    .select('slug, password_hash, revoked_at, expires_at')
    .eq('creation_id', creationId)
    .maybeSingle();

  if (!data) return null;
  return {
    slug: data.slug,
    hasPassword: Boolean(data.password_hash),
    revokedAt: data.revoked_at,
    expiresAt: data.expires_at ?? null,
  };
}

export async function getPublicShareBySlug(slug: string): Promise<{
  creation: CreationRecord;
  share: ShareLinkRecord;
} | null> {
  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    const shareRow = db
      .prepare('SELECT * FROM share_links WHERE slug = ? AND revoked_at IS NULL')
      .get(slug) as Record<string, unknown> | undefined;
    if (!shareRow) return null;
    const expiresAt = shareRow.expires_at ? String(shareRow.expires_at) : null;
    if (isShareExpired(expiresAt)) return null;

    const creation = await getCreationById(String(shareRow.creation_id));
    if (!creation || creation.status !== 'published') return null;

    return {
      creation,
      share: {
        id: String(shareRow.id),
        creationId: String(shareRow.creation_id),
        slug: String(shareRow.slug),
        hasPassword: Boolean(shareRow.password_hash),
        passwordHash: shareRow.password_hash ? String(shareRow.password_hash) : null,
        expiresAt,
        revokedAt: shareRow.revoked_at ? String(shareRow.revoked_at) : null,
        createdAt: String(shareRow.created_at),
      },
    };
  }

  const supabase = createServiceRoleClient();
  const { data: shareRow } = await supabase
    .from('share_links')
    .select('*')
    .eq('slug', slug)
    .is('revoked_at', null)
    .maybeSingle();

  if (!shareRow) return null;
  if (isShareExpired(shareRow.expires_at)) return null;

  const { data: cRow } = await supabase
    .from('creations')
    .select('*')
    .eq('id', shareRow.creation_id)
    .eq('status', 'published')
    .maybeSingle();

  if (!cRow) return null;

  const creation: CreationRecord = {
    id: cRow.id,
    ownerId: cRow.owner_id,
    guestTokenHash: cRow.guest_token_hash,
    type: 'letter',
    occasionSlug: (cRow.config as CreationConfig)?.occasion || 'love',
    locale: cRow.locale,
    title: cRow.title,
    config: cRow.config as CreationConfig,
    status: cRow.status,
    version: cRow.version,
    createdAt: cRow.created_at,
    updatedAt: cRow.updated_at,
  };

  return {
    creation,
    share: {
      id: shareRow.id,
      creationId: shareRow.creation_id,
      slug: shareRow.slug,
      hasPassword: Boolean(shareRow.password_hash),
      passwordHash: shareRow.password_hash ?? null,
      expiresAt: shareRow.expires_at ?? null,
      revokedAt: shareRow.revoked_at ?? null,
      createdAt: shareRow.created_at,
    },
  };
}
