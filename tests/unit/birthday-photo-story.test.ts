import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  addBirthdayPhoto,
  createBirthdayLetter,
  createBirthdayReply,
  deleteBirthdayLetterWithStorage,
  getBirthdayLetterById,
  getPublishedBirthdayLetterByToken,
  listBirthdayReplies,
  listLetterPhotos,
  listStorageObjectsForBirthdayLetter,
  publishBirthdayLetter,
  reorderBirthdayPhotos,
  signLetterPhotos,
  updateBirthdayLetter,
} from '@/lib/birthday/repository';
import {
  buildSignedDevPhotoUrl,
  generateBirthdayShareToken,
  getBirthdayCountdownDays,
  verifySignedDevPhotoParams,
} from '@/lib/birthday/signed-photo-url';
import {
  computeResizedDimensions,
  isHeicFile,
  readJpegExifOrientation,
} from '@/lib/birthday/image-processor';
import {
  formatMediaTime,
  pickNextShuffleIndex,
} from '@/components/birthday/useBirthdayAudio';
import { verifyPassword } from '@/lib/security/password';

// Minimal valid JPEG header bytes for storage/upload tests
const TINY_VALID_JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01,
  0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
]);

// Synthetic JPEG with APP1 EXIF Orientation = 6 (90° CW rotation from phone camera)
function buildJpegWithExifOrientation(orientation: number): ArrayBuffer {
  const bytes = new Uint8Array([
    0xff, 0xd8, // SOI
    0xff, 0xe1, // APP1
    0x00, 0x22, // segment length = 34
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // "Exif\0\0"
    0x49, 0x49, // Little-endian ("II")
    0x2a, 0x00, // TIFF magic 42
    0x08, 0x00, 0x00, 0x00, // IFD0 offset = 8
    0x01, 0x00, // 1 directory entry
    0x12, 0x01, // Tag 0x0112 = Orientation
    0x03, 0x00, // Type SHORT
    0x01, 0x00, 0x00, 0x00, // Count = 1
    orientation & 0xff, 0x00, 0x00, 0x00, // Orientation value
    0x00, 0x00, 0x00, 0x00, // Next IFD = 0
    0xff, 0xd9, // EOI
  ]);
  return bytes.buffer;
}

describe('Birthday Photo-Story — Security, Limits, EXIF, Countdown & Storage Deletion', () => {
  it('generates >= 128-bit unguessable CSPRNG share tokens', () => {
    const t1 = generateBirthdayShareToken();
    const t2 = generateBirthdayShareToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(22); // 128 bits base64url
    expect(t1).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('signs and verifies short-lived private photo URLs and rejects unsigned/tampered/expired access', () => {
    const now = 1_760_000_000_000;
    const url = buildSignedDevPhotoUrl('photo-abc', 300, now);
    const parsed = new URL(`http://localhost${url}`);
    const exp = parsed.searchParams.get('exp');
    const sig = parsed.searchParams.get('sig');

    // Valid inside TTL
    expect(verifySignedDevPhotoParams('photo-abc', exp, sig, now + 60_000)).toBe(true);
    // Missing signature / direct access fails
    expect(verifySignedDevPhotoParams('photo-abc', null, null, now + 60_000)).toBe(false);
    // Wrong photoId fails
    expect(verifySignedDevPhotoParams('photo-other', exp, sig, now + 60_000)).toBe(false);
    // Tampered signature fails
    expect(verifySignedDevPhotoParams('photo-abc', exp, `${sig}x`, now + 60_000)).toBe(false);
    // Expired signature fails
    expect(verifySignedDevPhotoParams('photo-abc', exp, sig, now + 305_000)).toBe(false);
  });

  it('shows countdown strictly for future dates and hides it for today or past dates', () => {
    const refNow = new Date(2026, 11, 23); // Dec 23, 2026
    expect(getBirthdayCountdownDays('2026-12-28', refNow)).toBe(5);
    expect(getBirthdayCountdownDays('2026-12-23', refNow)).toBeNull();
    expect(getBirthdayCountdownDays('2026-12-22', refNow)).toBeNull();
    expect(getBirthdayCountdownDays('2024-05-12', refNow)).toBeNull();
    expect(getBirthdayCountdownDays(null, refNow)).toBeNull();
  });

  it('parses phone JPEG EXIF orientation, resizes max side to 1600px, and detects HEIC', () => {
    expect(readJpegExifOrientation(buildJpegWithExifOrientation(6))).toBe(6);
    expect(readJpegExifOrientation(buildJpegWithExifOrientation(3))).toBe(3);
    expect(readJpegExifOrientation(TINY_VALID_JPEG.buffer.slice(0))).toBe(1);

    expect(computeResizedDimensions(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(computeResizedDimensions(2000, 4000, 1600)).toEqual({ width: 800, height: 1600 });
    expect(computeResizedDimensions(1200, 900, 1600)).toEqual({ width: 1200, height: 900 });

    expect(isHeicFile({ name: 'IMG_1024.HEIC', type: '' })).toBe(true);
    expect(isHeicFile({ name: 'pic.jpg', type: 'image/heif' })).toBe(true);
    expect(isHeicFile({ name: 'pic.jpg', type: 'image/jpeg' })).toBe(false);
  });

  it('enforces 4-10 photo limits, reorders, protects with hashed password, saves replies, and removes DB + Storage on delete', async () => {
    const actor = { ownerId: null, guestTokenHash: `test-bday-${Date.now()}` };
    const stranger = { ownerId: null, guestTokenHash: 'stranger-hash' };

    const letter = await createBirthdayLetter({
      actor,
      locale: 'uz',
      recipientName: 'Malika',
      senderName: 'Aziza',
      birthdayDate: '2027-03-15',
      wishText: 'Tug‘ilgan kuning muborak! G‘oyibona mehr bilan.',
      musicTrackId: 'music-box-lullaby',
    });

    // Add 3 photos -> publish MUST fail (too few)
    const uploadedIds: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const added = await addBirthdayPhoto({
        letterId: letter.id,
        actor,
        buffer: TINY_VALID_JPEG,
        mimeType: 'image/jpeg',
        width: 800,
        height: 800,
        caption: `Xotira ${i + 1}`,
        photoDate: `0${i + 1} MAY 2025`,
      });
      expect(added.ok).toBe(true);
      if (added.ok) uploadedIds.push(added.photo.id);
    }

    const tooFewRes = await publishBirthdayLetter({ letterId: letter.id, actor });
    expect(tooFewRes.ok).toBe(false);
    if (!tooFewRes.ok) {
      expect(tooFewRes.reason).toBe('PHOTO_COUNT_OUT_OF_RANGE');
      expect(tooFewRes.photoCount).toBe(3);
    }

    // Add 7 more photos (total = 10) -> all succeed
    for (let i = 3; i < 10; i += 1) {
      const added = await addBirthdayPhoto({
        letterId: letter.id,
        actor,
        buffer: TINY_VALID_JPEG,
        mimeType: 'image/jpeg',
        width: 800,
        height: 800,
        caption: `Xotira ${i + 1}`,
      });
      expect(added.ok).toBe(true);
      if (added.ok) uploadedIds.push(added.photo.id);
    }

    // 11th photo MUST be rejected
    const eleventh = await addBirthdayPhoto({
      letterId: letter.id,
      actor,
      buffer: TINY_VALID_JPEG,
      mimeType: 'image/jpeg',
      width: 800,
      height: 800,
    });
    expect(eleventh).toEqual({ ok: false, reason: 'MAX_PHOTOS_EXCEEDED' });

    // Reorder swaps first and last cleanly
    const reorderedIds = [...uploadedIds].reverse();
    const reorderRes = await reorderBirthdayPhotos({
      letterId: letter.id,
      actor,
      photoIds: reorderedIds,
    });
    expect(reorderRes.ok).toBe(true);
    if (reorderRes.ok) {
      expect(reorderRes.photos.map((p) => p.id)).toEqual(reorderedIds);
    }

    // Stranger cannot edit or delete
    const strangerPatch = await updateBirthdayLetter({
      id: letter.id,
      actor: stranger,
      patch: { recipientName: 'Hacked' },
    });
    expect(strangerPatch).toEqual({ ok: false, reason: 'FORBIDDEN' });

    // Publish with passcode -> hashed password, >= 128-bit token
    const pub = await publishBirthdayLetter({
      letterId: letter.id,
      actor,
      password: 'secret-bday',
    });
    expect(pub.ok).toBe(true);
    if (!pub.ok) return;
    expect(pub.hasPassword).toBe(true);
    expect(pub.shareToken.length).toBeGreaterThanOrEqual(22);

    const publishedRecord = await getPublishedBirthdayLetterByToken(pub.shareToken);
    expect(publishedRecord).not.toBeNull();
    expect(publishedRecord!.passwordHash).not.toBe('secret-bday');
    expect(await verifyPassword('secret-bday', publishedRecord!.passwordHash!)).toBe(true);
    expect(await verifyPassword('wrong-pass', publishedRecord!.passwordHash!)).toBe(false);

    // Wrong token fails
    expect(await getPublishedBirthdayLetterByToken('nonexistent-random-token-123456')).toBeNull();

    // Signed URLs generated for all 10 photos
    const rawPhotos = await listLetterPhotos(letter.id);
    const signed = await signLetterPhotos(rawPhotos);
    expect(signed).toHaveLength(10);
    expect(signed[0].url).toContain('sig=');

    // Reply saved and visible
    const reply = await createBirthdayReply({
      letterId: letter.id,
      senderLabel: 'Malika',
      message: 'Katta rahmat, juda chiroyli!',
    });
    expect(reply.message).toContain('Katta rahmat');
    expect(await listBirthdayReplies(letter.id)).toHaveLength(1);

    // Storage objects exist BEFORE delete
    const objectsBefore = await listStorageObjectsForBirthdayLetter(letter.id);
    expect(objectsBefore).toHaveLength(10);

    // Delete letter -> removes DB rows AND all 10 storage objects
    const delResult = await deleteBirthdayLetterWithStorage(letter.id, actor);
    expect(delResult.status).toBe('OK');
    if (delResult.status === 'OK') {
      expect(delResult.removedStoragePaths).toHaveLength(10);
    }

    const objectsAfter = await listStorageObjectsForBirthdayLetter(letter.id);
    expect(objectsAfter).toHaveLength(0);
    expect(await getBirthdayLetterById(letter.id)).toBeNull();
    expect(await listLetterPhotos(letter.id)).toHaveLength(0);
    expect(await listBirthdayReplies(letter.id)).toHaveLength(0);
  }, 15_000);

  it('migration 0004 defines private bucket and RLS without public read policies', () => {
    const sql = fs.readFileSync(
      path.resolve(__dirname, '../../supabase/migrations/0004_birthday_photo_story.sql'),
      'utf8',
    );
    expect(sql).toContain("create table if not exists public.birthday_letters");
    expect(sql).toContain("create table if not exists public.letter_photos");
    expect(sql).toContain("create table if not exists public.letter_replies");
    expect(sql).toContain("alter table public.birthday_letters enable row level security");
    expect(sql).toContain("alter table public.letter_photos enable row level security");
    expect(sql).toContain("alter table public.letter_replies enable row level security");
    expect(sql).toContain("'birthday-letter-photos'");
    expect(sql).toContain("false");
    expect(sql.toLowerCase()).not.toContain('for select to anon');
  });

  it('persists ordered 1-5 playlist tracks, formats real durations, shuffles without immediate repeat, and meets clean-plate WebP budgets', async () => {
    const actor = { ownerId: null, guestTokenHash: `test-playlist-${Date.now()}` };
    const letter = await createBirthdayLetter({
      actor,
      locale: 'uz',
      recipientName: 'Aziza',
      senderName: 'Lola',
      birthdayDate: '2027-06-01',
      wishText: 'Tabrik!',
      musicTrackIds: ['music-box-lullaby', 'velvet-cello-nocturne', 'autumn-harp-reminiscence'],
    });
    expect(letter.musicTrackIds).toEqual([
      'music-box-lullaby',
      'velvet-cello-nocturne',
      'autumn-harp-reminiscence',
    ]);

    const updated = await updateBirthdayLetter({
      id: letter.id,
      actor,
      patch: {
        musicTrackIds: [
          'autumn-harp-reminiscence',
          'music-box-lullaby',
          'candlelight-piano',
          'midnight-vinyl-waltz',
          'velvet-cello-nocturne',
        ],
      },
    });
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.letter.musicTrackIds).toEqual([
        'autumn-harp-reminiscence',
        'music-box-lullaby',
        'candlelight-piano',
        'midnight-vinyl-waltz',
        'velvet-cello-nocturne',
      ]);
      expect(updated.letter.musicTrackId).toBe('autumn-harp-reminiscence');
    }

    // Clean up test letter
    const del = await deleteBirthdayLetterWithStorage(letter.id, actor);
    expect(del.status).toBe('OK');

    // Time formatter never shows fake timestamps
    expect(formatMediaTime(0)).toBe('0:00');
    expect(formatMediaTime(Number.NaN)).toBe('0:00');
    expect(formatMediaTime(-3)).toBe('0:00');
    expect(formatMediaTime(24.9)).toBe('0:24');
    expect(formatMediaTime(65)).toBe('1:05');

    // Shuffle never immediately repeats current index for 2+ tracks
    for (let cur = 0; cur < 3; cur += 1) {
      for (const r of [0, 0.25, 0.5, 0.99]) {
        expect(pickNextShuffleIndex(cur, 3, () => r)).not.toBe(cur);
      }
    }

    // Migration 0005 and responsive clean-plate WebP weight budgets
    const sql0005 = fs.readFileSync(
      path.resolve(__dirname, '../../supabase/migrations/0005_birthday_playlist_tracks.sql'),
      'utf8',
    );
    expect(sql0005).toContain('create table if not exists public.letter_tracks');
    expect(sql0005).toContain('alter table public.letter_tracks enable row level security');

    const mobileWebp = fs.statSync(
      path.resolve(__dirname, '../../public/assets/birthday/player/floral-clean-736.webp'),
    );
    const desktopWebp = fs.statSync(
      path.resolve(__dirname, '../../public/assets/birthday/player/floral-clean-1472.webp'),
    );
    expect(mobileWebp.size).toBeLessThanOrEqual(350 * 1024);
    expect(desktopWebp.size).toBeLessThanOrEqual(700 * 1024);
  });

  it('supports optional Dark Persian Vintage Cassette playerStyle alongside default floral style and meets WebP budgets', async () => {
    const actor = { ownerId: null, guestTokenHash: `test-cassette-${Date.now()}` };
    const created = await createBirthdayLetter({
      actor,
      locale: 'en',
      recipientName: 'Laylo',
      senderName: 'Timur',
      birthdayDate: '2027-04-12',
      wishText: 'Happy birthday!',
      musicTrackIds: ['velvet-cello-nocturne', 'autumn-harp-reminiscence'],
    });
    expect(created.playerStyle).toBe('floral');

    const switched = await updateBirthdayLetter({
      id: created.id,
      actor,
      patch: { playerStyle: 'cassette' },
    });
    expect(switched.ok).toBe(true);
    if (switched.ok) {
      expect(switched.letter.playerStyle).toBe('cassette');
    }

    const fetched = await getBirthdayLetterById(created.id);
    expect(fetched?.playerStyle).toBe('cassette');

    await deleteBirthdayLetterWithStorage(created.id, actor);

    const cassette720 = fs.statSync(
      path.resolve(__dirname, '../../public/assets/birthday/cassette/persian-cassette-720.webp'),
    );
    const cassette1440 = fs.statSync(
      path.resolve(__dirname, '../../public/assets/birthday/cassette/persian-cassette-1440.webp'),
    );
    expect(cassette720.size).toBeLessThanOrEqual(350 * 1024);
    expect(cassette1440.size).toBeLessThanOrEqual(700 * 1024);
  });

  it('accepts uploaded audio media:<uuid> track keys in Birthday playlist validation and persistence', async () => {
    const { getBirthdayTrackById, updateBirthdayLetterSchema } = await import(
      '@/lib/validation/birthday'
    );
    const uploadedKey = 'media:11111111-2222-3333-4444-555555555555';
    const parsed = updateBirthdayLetterSchema.safeParse({
      musicTrackIds: [uploadedKey],
    });
    expect(parsed.success).toBe(true);

    const resolved = getBirthdayTrackById(uploadedKey);
    expect(resolved).toMatchObject({
      id: uploadedKey,
      src: '/api/v1/media/11111111-2222-3333-4444-555555555555',
      labelKey: 'trackUploadedAudio',
      isUploaded: true,
    });

    const badParsed = updateBirthdayLetterSchema.safeParse({
      musicTrackIds: ['media:not-a-valid-uuid'],
    });
    expect(badParsed.success).toBe(false);
  });
});
