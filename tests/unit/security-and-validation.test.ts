import { describe, expect, it } from 'vitest';
import en from '../../messages/en.json';
import uz from '../../messages/uz.json';
import ru from '../../messages/ru.json';
import {
  generateGuestToken,
  hashGuestToken,
  verifyGuestTokenHash,
} from '@/lib/security/guest-session';
import { hashPassword, verifyPassword } from '@/lib/security/password';
import { creationConfigSchema } from '@/lib/validation/creation';

describe('Guest session security', () => {
  it('generates high-entropy tokens and verifies SHA-256 hash', () => {
    const token = generateGuestToken();
    const hash = hashGuestToken(token);
    expect(token.length).toBeGreaterThanOrEqual(32);
    expect(hash).toHaveLength(64);
    expect(verifyGuestTokenHash(token, hash)).toBe(true);
    expect(verifyGuestTokenHash(`${token}x`, hash)).toBe(false);
  });
});

describe('Password hashing', () => {
  it('hashes and verifies passwords with async scrypt', async () => {
    const hashed = await hashPassword('my-secret-key');
    expect(hashed).toContain(':');
    expect(await verifyPassword('my-secret-key', hashed)).toBe(true);
    expect(await verifyPassword('wrong-key', hashed)).toBe(false);
  });
});

describe('Creation JSON schema validation', () => {
  it('accepts valid normalized creation config', () => {
    const valid = creationConfigSchema.safeParse({
      schemaVersion: 1,
      type: 'letter',
      occasion: 'love',
      locale: 'uz',
      design: { collectionId: null, templateId: null },
      stationery: { paperId: 'paper-01', envelopeId: 'env-01', paperColor: '#F4ECDD' },
      content: { title: 'Salom', recipient: 'Aziza', body: 'Xat matni', signature: 'Ali' },
      decorations: [
        {
          id: 'el-1',
          assetId: 'rose-01',
          type: 'flower',
          x: 0.25,
          y: 0.5,
          width: 0.2,
          height: 0.2,
          rotation: 12,
          zIndex: 1,
        },
      ],
      music: { type: 'none', mediaId: null, externalUrl: null },
      opening: { preset: 'classic-envelope', skipAllowed: true },
    });
    expect(valid.success).toBe(true);
  });

  it('rejects out-of-bounds normalized coordinates', () => {
    const invalid = creationConfigSchema.safeParse({
      schemaVersion: 1,
      type: 'letter',
      occasion: 'love',
      locale: 'en',
      design: { collectionId: null, templateId: null },
      stationery: { paperId: null, envelopeId: null },
      content: { title: '', recipient: '', body: 'Hello', signature: '' },
      decorations: [
        {
          id: 'el-1',
          assetId: 'rose-01',
          type: 'flower',
          x: 1.5,
          y: 0.5,
          width: 0.2,
          height: 0.2,
          rotation: 0,
          zIndex: 1,
        },
      ],
      music: { type: 'none', mediaId: null, externalUrl: null },
      opening: { preset: 'classic-envelope', skipAllowed: true },
    });
    expect(invalid.success).toBe(false);
  });
});

describe('i18n message parity', () => {
  it('keeps identical top-level and nested keys across en, uz, ru', () => {
    const keys = (obj: Record<string, unknown>, prefix = ''): string[] =>
      Object.entries(obj).flatMap(([k, v]) =>
        v && typeof v === 'object' ? keys(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`]
      );
    expect(keys(uz)).toEqual(keys(en));
    expect(keys(ru)).toEqual(keys(en));
  });
});
