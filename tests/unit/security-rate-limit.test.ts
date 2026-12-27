import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as postCreationsRoute } from '@/app/api/v1/creations/route';
import { POST as postCreationMediaRoute } from '@/app/api/v1/creations/[id]/media/route';
import {
  createCreation,
  deleteCreationForActor,
} from '@/lib/creations/repository';
import {
  GUEST_COOKIE_NAME,
  generateGuestToken,
  hashGuestToken,
} from '@/lib/security/guest-session';
import {
  detectMediaFormatFromBytes,
  validateUploadedMedia,
} from '@/lib/security/media-validation';
import {
  buildActorRateLimitKey,
  buildIpRateLimitKey,
  consumeServerlessRateLimit,
  enforceDualRateLimit,
  resetServerlessRateLimitMemory,
} from '@/lib/security/rate-limit';

function makePngBuffer(extraBytes = 16): Buffer {
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(extraBytes, 0x01),
  ]);
}

function makeJpegBuffer(extraBytes = 16): Buffer {
  return Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]),
    Buffer.from('JFIF\0'),
    Buffer.alloc(extraBytes, 0x02),
  ]);
}

function makeWebpBuffer(extraBytes = 16): Buffer {
  return Buffer.concat([
    Buffer.from('RIFF'),
    Buffer.from([0x24, 0x00, 0x00, 0x00]),
    Buffer.from('WEBP'),
    Buffer.from('VP8 '),
    Buffer.alloc(extraBytes, 0x03),
  ]);
}

function makeMp3Id3Buffer(extraBytes = 16): Buffer {
  return Buffer.concat([
    Buffer.from('ID3'),
    Buffer.from([0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]),
    Buffer.alloc(extraBytes, 0x04),
  ]);
}

function makeMp3RawFrameBuffer(extraBytes = 16): Buffer {
  return Buffer.concat([
    Buffer.from([0xff, 0xfb, 0x90, 0x64]),
    Buffer.alloc(extraBytes, 0x05),
  ]);
}

function makeM4aBuffer(extraBytes = 16): Buffer {
  return Buffer.concat([
    Buffer.from([0x00, 0x00, 0x00, 0x18]),
    Buffer.from('ftyp'),
    Buffer.from('M4A '),
    Buffer.alloc(extraBytes, 0x06),
  ]);
}

function makeAacAdtsBuffer(extraBytes = 16): Buffer {
  return Buffer.concat([
    Buffer.from([0xff, 0xf1, 0x50, 0x80]),
    Buffer.alloc(extraBytes, 0x07),
  ]);
}

function makeOggBuffer(extraBytes = 16): Buffer {
  return Buffer.concat([
    Buffer.from('OggS'),
    Buffer.from([0x00, 0x02, 0x00, 0x00]),
    Buffer.alloc(extraBytes, 0x08),
  ]);
}

function makeWavBuffer(extraBytes = 16): Buffer {
  return Buffer.concat([
    Buffer.from('RIFF'),
    Buffer.from([0x24, 0x00, 0x00, 0x00]),
    Buffer.from('WAVE'),
    Buffer.from('fmt '),
    Buffer.alloc(extraBytes, 0x09),
  ]);
}

beforeEach(() => {
  resetServerlessRateLimitMemory();
});

afterEach(() => {
  resetServerlessRateLimitMemory();
  vi.restoreAllMocks();
});

describe('Serverless rate limiter (in-memory fixed-window fallback & dual keys)', () => {
  it('enforces fixed-window count, returns Retry-After when exceeded, and resets after window expires', async () => {
    const t0 = 1_750_000_000_000;
    const key = 'test:window:ip:198.51.100.1';

    const r1 = await consumeServerlessRateLimit({ key, limit: 3, windowSeconds: 60, now: t0 });
    expect(r1).toMatchObject({ allowed: true, remaining: 2, currentCount: 1, source: 'memory' });

    const r2 = await consumeServerlessRateLimit({ key, limit: 3, windowSeconds: 60, now: t0 + 1000 });
    expect(r2).toMatchObject({ allowed: true, remaining: 1, currentCount: 2 });

    const r3 = await consumeServerlessRateLimit({ key, limit: 3, windowSeconds: 60, now: t0 + 2000 });
    expect(r3).toMatchObject({ allowed: true, remaining: 0, currentCount: 3 });

    const r4 = await consumeServerlessRateLimit({ key, limit: 3, windowSeconds: 60, now: t0 + 5000 });
    expect(r4.allowed).toBe(false);
    expect(r4.remaining).toBe(0);
    expect(r4.retryAfterSeconds).toBe(55);

    // Different key is unaffected
    const other = await consumeServerlessRateLimit({
      key: 'test:window:ip:198.51.100.2',
      limit: 3,
      windowSeconds: 60,
      now: t0 + 5000,
    });
    expect(other.allowed).toBe(true);

    // Window resets after 60s
    const afterExpiry = await consumeServerlessRateLimit({
      key,
      limit: 3,
      windowSeconds: 60,
      now: t0 + 60_001,
    });
    expect(afterExpiry).toMatchObject({ allowed: true, remaining: 2, currentCount: 1 });
  });

  it('builds distinct IP and actor keys (preferring userId over guest hash)', () => {
    expect(buildIpRateLimitKey('creations:create', '203.0.113.5')).toBe(
      'creations:create:ip:203.0.113.5',
    );
    expect(buildIpRateLimitKey('creations:create', '')).toBe('creations:create:ip:unknown');

    expect(
      buildActorRateLimitKey('creations:create', {
        ownerId: 'user-abc',
        guestTokenHash: 'f'.repeat(64),
      }),
    ).toBe('creations:create:user:user-abc');

    expect(
      buildActorRateLimitKey('creations:create', {
        ownerId: null,
        guestTokenHash: 'abcdef1234567890'.repeat(4),
      }),
    ).toBe(`creations:create:guest:${'abcdef1234567890'.repeat(2)}`);

    expect(buildActorRateLimitKey('creations:create', {})).toBeNull();
  });

  it('enforces dual IP + actor limits so rotating IPs cannot bypass actor cap and rotating cookies cannot bypass IP cap', async () => {
    const t0 = 1_750_000_000_000;
    const guestHash = hashGuestToken(generateGuestToken());

    // Actor limit = 2, IP limit = 4: rotating IPs still hits actor cap on 3rd attempt
    for (let i = 0; i < 2; i += 1) {
      const res = await enforceDualRateLimit({
        scope: 'dual:test',
        ip: `203.0.113.${10 + i}`,
        actor: { guestTokenHash: guestHash },
        ipLimit: 4,
        actorLimit: 2,
        windowSeconds: 600,
        now: t0 + i * 1000,
      });
      expect(res.allowed).toBe(true);
    }

    const blockedByActor = await enforceDualRateLimit({
      scope: 'dual:test',
      ip: '203.0.113.99',
      actor: { guestTokenHash: guestHash },
      ipLimit: 4,
      actorLimit: 2,
      windowSeconds: 600,
      now: t0 + 3000,
    });
    expect(blockedByActor.allowed).toBe(false);
    expect(blockedByActor.retryAfterSeconds).toBeGreaterThan(0);

    // Same IP rotating anonymous actors hits IP cap on 5th attempt
    const sharedIp = '198.51.100.77';
    for (let i = 0; i < 4; i += 1) {
      const res = await enforceDualRateLimit({
        scope: 'dual:test',
        ip: sharedIp,
        actor: { guestTokenHash: hashGuestToken(generateGuestToken()) },
        ipLimit: 4,
        actorLimit: 2,
        windowSeconds: 600,
        now: t0 + i * 1000,
      });
      expect(res.allowed).toBe(true);
    }

    const blockedByIp = await enforceDualRateLimit({
      scope: 'dual:test',
      ip: sharedIp,
      actor: { guestTokenHash: hashGuestToken(generateGuestToken()) },
      ipLimit: 4,
      actorLimit: 2,
      windowSeconds: 600,
      now: t0 + 5000,
    });
    expect(blockedByIp.allowed).toBe(false);
    expect(blockedByIp.retryAfterSeconds).toBeGreaterThan(0);
  });
});

describe('Server-side media magic-byte & MIME validation', () => {
  it('accepts valid image and audio signatures matching their declared MIME types', () => {
    const validCases: Array<{ buf: Buffer; mime: string; format: string; kind: 'image' | 'audio' }> = [
      { buf: makePngBuffer(), mime: 'image/png', format: 'png', kind: 'image' },
      { buf: makeJpegBuffer(), mime: 'image/jpeg', format: 'jpeg', kind: 'image' },
      { buf: makeJpegBuffer(), mime: 'image/jpg', format: 'jpeg', kind: 'image' },
      { buf: makeWebpBuffer(), mime: 'image/webp', format: 'webp', kind: 'image' },
      { buf: makeMp3Id3Buffer(), mime: 'audio/mpeg', format: 'mp3', kind: 'audio' },
      { buf: makeMp3RawFrameBuffer(), mime: 'audio/mp3', format: 'mp3', kind: 'audio' },
      { buf: makeM4aBuffer(), mime: 'audio/mp4', format: 'm4a', kind: 'audio' },
      { buf: makeM4aBuffer(), mime: 'audio/x-m4a', format: 'm4a', kind: 'audio' },
      { buf: makeAacAdtsBuffer(), mime: 'audio/aac', format: 'aac', kind: 'audio' },
      { buf: makeOggBuffer(), mime: 'audio/ogg; codecs=opus', format: 'ogg', kind: 'audio' },
      { buf: makeWavBuffer(), mime: 'audio/wav', format: 'wav', kind: 'audio' },
      { buf: makeWavBuffer(), mime: 'audio/x-wav', format: 'wav', kind: 'audio' },
    ];

    for (const tc of validCases) {
      const result = validateUploadedMedia({ buffer: tc.buf, mimeType: tc.mime });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.detectedFormat).toBe(tc.format);
        expect(result.mediaType).toBe(tc.kind);
      }
    }
  });

  it('rejects spoofed text/HTML/SVG payloads disguised with valid image or audio MIME types', () => {
    const htmlPayload = Buffer.from('<!doctype html><script>alert(1)</script>');
    const svgPayload = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>');
    const exePayload = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);

    expect(detectMediaFormatFromBytes(htmlPayload)).toBeNull();
    expect(detectMediaFormatFromBytes(svgPayload)).toBeNull();
    expect(detectMediaFormatFromBytes(exePayload)).toBeNull();

    const r1 = validateUploadedMedia({ buffer: htmlPayload, mimeType: 'image/png' });
    expect(r1).toMatchObject({ ok: false, reason: 'INVALID_MAGIC_BYTES' });

    const r2 = validateUploadedMedia({ buffer: svgPayload, mimeType: 'image/webp' });
    expect(r2).toMatchObject({ ok: false, reason: 'INVALID_MAGIC_BYTES' });

    const r3 = validateUploadedMedia({ buffer: exePayload, mimeType: 'audio/mpeg' });
    expect(r3).toMatchObject({ ok: false, reason: 'INVALID_MAGIC_BYTES' });
  });

  it('rejects MIME/signature mismatches (e.g. PNG claimed as JPEG, WAV claimed as WebP, PNG claimed as MP3)', () => {
    const pngAsJpeg = validateUploadedMedia({ buffer: makePngBuffer(), mimeType: 'image/jpeg' });
    expect(pngAsJpeg).toMatchObject({ ok: false, reason: 'MIME_SIGNATURE_MISMATCH' });

    const wavAsWebp = validateUploadedMedia({ buffer: makeWavBuffer(), mimeType: 'image/webp' });
    expect(wavAsWebp).toMatchObject({ ok: false, reason: 'MIME_SIGNATURE_MISMATCH' });

    const webpAsWav = validateUploadedMedia({ buffer: makeWebpBuffer(), mimeType: 'audio/wav' });
    expect(webpAsWav).toMatchObject({ ok: false, reason: 'MIME_SIGNATURE_MISMATCH' });

    const pngAsMp3 = validateUploadedMedia({ buffer: makePngBuffer(), mimeType: 'audio/mpeg' });
    expect(pngAsMp3).toMatchObject({ ok: false, reason: 'MIME_SIGNATURE_MISMATCH' });
  });

  it('rejects unsupported MIME types, empty buffers, and oversized buffers', () => {
    const badMime = validateUploadedMedia({
      buffer: Buffer.from('<svg></svg>'),
      mimeType: 'image/svg+xml',
    });
    expect(badMime).toMatchObject({ ok: false, reason: 'UNSUPPORTED_MIME' });

    const empty = validateUploadedMedia({ buffer: Buffer.alloc(0), mimeType: 'image/png' });
    expect(empty).toMatchObject({ ok: false, reason: 'EMPTY_FILE' });

    const tooBigImage = validateUploadedMedia({
      buffer: makePngBuffer(2048),
      mimeType: 'image/png',
      maxImageBytes: 1024,
    });
    expect(tooBigImage).toMatchObject({ ok: false, reason: 'FILE_TOO_LARGE' });
  });
});

describe('API routes rate-limiting and magic-byte enforcement', () => {
  it('returns 429 with Retry-After on POST /api/v1/creations when actor limit (20) is exceeded', async () => {
    const rawGuestToken = generateGuestToken();
    const guestHash = hashGuestToken(rawGuestToken);
    const createdIds: string[] = [];

    try {
      for (let i = 0; i < 20; i += 1) {
        const req = new NextRequest('http://localhost:3000/api/v1/creations', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-forwarded-for': `203.0.113.${20 + i}`,
            cookie: `${GUEST_COOKIE_NAME}=${rawGuestToken}`,
          },
          body: JSON.stringify({ locale: 'uz', occasion: 'love' }),
        });
        const res = await postCreationsRoute(req);
        expect(res.status).toBe(201);
        const data = (await res.json()) as { id: string };
        createdIds.push(data.id);
      }

      // 21st request from same actor (even on a new IP) must be rate-limited
      const blockedReq = new NextRequest('http://localhost:3000/api/v1/creations', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '203.0.113.250',
          cookie: `${GUEST_COOKIE_NAME}=${rawGuestToken}`,
        },
        body: JSON.stringify({ locale: 'uz', occasion: 'love' }),
      });
      const blockedRes = await postCreationsRoute(blockedReq);
      expect(blockedRes.status).toBe(429);
      expect(Number(blockedRes.headers.get('Retry-After'))).toBeGreaterThan(0);
    } finally {
      for (const id of createdIds) {
        await deleteCreationForActor(id, { guestTokenHash: guestHash, ownerId: null });
      }
    }
  });

  it('rejects spoofed uploads with 400 and accepts valid PNG on POST /api/v1/creations/[id]/media', async () => {
    const rawGuestToken = generateGuestToken();
    const guestHash = hashGuestToken(rawGuestToken);
    const { creation } = await createCreation({
      guestTokenHash: guestHash,
      locale: 'en',
      occasionSlug: 'love',
    });

    try {
      // Spoofed HTML pretending to be PNG -> 400
      const spoofForm = new FormData();
      spoofForm.append(
        'file',
        new File([Buffer.from('<html>evil</html>')], 'spoof.png', { type: 'image/png' }),
      );
      const spoofReq = new NextRequest(
        `http://localhost:3000/api/v1/creations/${creation.id}/media`,
        {
          method: 'POST',
          headers: {
            'x-forwarded-for': '198.51.100.42',
            cookie: `${GUEST_COOKIE_NAME}=${rawGuestToken}`,
          },
          body: spoofForm,
        },
      );
      const spoofRes = await postCreationMediaRoute(spoofReq, {
        params: Promise.resolve({ id: creation.id }),
      });
      expect(spoofRes.status).toBe(400);

      // Valid PNG -> 201
      const validForm = new FormData();
      validForm.append(
        'file',
        new File([new Uint8Array(makePngBuffer())], `valid-${crypto.randomUUID()}.png`, {
          type: 'image/png',
        }),
      );
      const validReq = new NextRequest(
        `http://localhost:3000/api/v1/creations/${creation.id}/media`,
        {
          method: 'POST',
          headers: {
            'x-forwarded-for': '198.51.100.42',
            cookie: `${GUEST_COOKIE_NAME}=${rawGuestToken}`,
          },
          body: validForm,
        },
      );
      const validRes = await postCreationMediaRoute(validReq, {
        params: Promise.resolve({ id: creation.id }),
      });
      expect(validRes.status).toBe(201);
    } finally {
      await deleteCreationForActor(creation.id, { guestTokenHash: guestHash, ownerId: null });
    }
  });

  it('returns 429 with Retry-After on POST /api/v1/creations/[id]/media when actor upload limit (30) is exceeded', async () => {
    const rawGuestToken = generateGuestToken();
    const guestHash = hashGuestToken(rawGuestToken);
    const { creation } = await createCreation({
      guestTokenHash: guestHash,
      locale: 'uz',
      occasionSlug: 'love',
    });

    try {
      for (let i = 0; i < 30; i += 1) {
        const emptyForm = new FormData();
        const req = new NextRequest(
          `http://localhost:3000/api/v1/creations/${creation.id}/media`,
          {
            method: 'POST',
            headers: {
              'x-forwarded-for': `198.51.100.${10 + i}`,
              cookie: `${GUEST_COOKIE_NAME}=${rawGuestToken}`,
            },
            body: emptyForm,
          },
        );
        const res = await postCreationMediaRoute(req, {
          params: Promise.resolve({ id: creation.id }),
        });
        expect(res.status).toBe(400);
      }

      // 31st upload attempt by the same actor must be blocked with 429 + Retry-After
      const blockedReq = new NextRequest(
        `http://localhost:3000/api/v1/creations/${creation.id}/media`,
        {
          method: 'POST',
          headers: {
            'x-forwarded-for': '198.51.100.200',
            cookie: `${GUEST_COOKIE_NAME}=${rawGuestToken}`,
          },
          body: new FormData(),
        },
      );
      const blockedRes = await postCreationMediaRoute(blockedReq, {
        params: Promise.resolve({ id: creation.id }),
      });
      expect(blockedRes.status).toBe(429);
      expect(Number(blockedRes.headers.get('Retry-After'))).toBeGreaterThan(0);
    } finally {
      await deleteCreationForActor(creation.id, { guestTokenHash: guestHash, ownerId: null });
    }
  });
});
