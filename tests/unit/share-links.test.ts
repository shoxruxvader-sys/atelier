import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildTelegramShareUrl,
  buildWhatsAppShareUrl,
  INSTAGRAM_CHAT_URL,
} from '@/lib/share/ancient-share-card';

describe('Phase 4 — Share URLs & Privacy-Safe Envelope Share Image', () => {
  it('builds properly encoded Telegram and WhatsApp share URLs', () => {
    const shareUrl = 'https://atelier-five-pearl.vercel.app/uz/l/abc123?ref=1';
    const text = 'Siz uchun Atelier’da xat yozdim!';

    const tg = buildTelegramShareUrl(shareUrl, text);
    expect(tg.startsWith('https://t.me/share/url?')).toBe(true);
    const tgParsed = new URL(tg);
    expect(tgParsed.searchParams.get('url')).toBe(shareUrl);
    expect(tgParsed.searchParams.get('text')).toBe(text);

    const wa = buildWhatsAppShareUrl(shareUrl, text);
    expect(wa.startsWith('https://wa.me/?')).toBe(true);
    const waParsed = new URL(wa);
    expect(waParsed.searchParams.get('text')).toBe(`${text} ${shareUrl}`);

    expect(INSTAGRAM_CHAT_URL).toBe('https://www.instagram.com/direct/inbox/');
  });

  it('never references letter body, content, or password in share image generators', () => {
    const cardGenSrc = fs.readFileSync(
      path.resolve(__dirname, '../../src/lib/share/ancient-share-card.ts'),
      'utf8',
    );
    const ogSrc = fs.readFileSync(
      path.resolve(__dirname, '../../src/app/[locale]/l/[slug]/opengraph-image.tsx'),
      'utf8',
    );

    for (const src of [cardGenSrc, ogSrc]) {
      const codeOnly = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
      expect(codeOnly).not.toContain('config.content');
      expect(codeOnly).not.toContain('passwordHash');
      expect(codeOnly).not.toContain('passcode');
    }
  });
});
