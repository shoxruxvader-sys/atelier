import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getBodyTextScale } from '@/components/letter/LetterCanvas';
import en from '../../messages/en.json';
import uz from '../../messages/uz.json';
import ru from '../../messages/ru.json';

const ROOT = path.resolve(__dirname, '../..');

function hasDotKey(obj: Record<string, unknown>, dotKey: string): boolean {
  let cur: unknown = obj;
  for (const part of dotKey.split('.')) {
    if (!cur || typeof cur !== 'object' || !(part in (cur as Record<string, unknown>))) {
      return false;
    }
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === 'string' && cur.trim().length > 0;
}

function listTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listTsFiles(full));
    } else if (/\.tsx?$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe('Phase 1 — Unified LetterCanvas & Zero Missing i18n Keys', () => {
  it('shrinks long message body scale deterministically across all views', () => {
    expect(getBodyTextScale(80)).toBe(1);
    expect(getBodyTextScale(250)).toBe(0.88);
    expect(getBodyTextScale(500)).toBe(0.76);
    expect(getBodyTextScale(850)).toBe(0.66);
  });

  it('uses single shared LetterCanvas in editor, preview, and recipient views without double translate', () => {
    const canvasSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/letter/LetterCanvas.tsx'),
      'utf8',
    );
    expect(canvasSrc).toContain('aspect-[3/4]');
    expect(canvasSrc).toContain('translate(-50%, -50%)');
    expect(canvasSrc).not.toContain('-translate-x-1/2');
    expect(canvasSrc).not.toContain('-translate-y-1/2');

    for (const rel of [
      'src/components/editor/LetterCanvasEditor.tsx',
      'src/components/stationery/StationeryPreview.tsx',
      'src/components/recipient/LetterExperience.tsx',
    ]) {
      const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      expect(content).toContain('@/components/letter/LetterCanvas');
      expect(content).toContain('<LetterCanvas');
    }
  });

  it('has every static useTranslations() key present in en, uz, and ru', () => {
    const missing: string[] = [];
    const dicts = [
      ['en', en as Record<string, unknown>],
      ['uz', uz as Record<string, unknown>],
      ['ru', ru as Record<string, unknown>],
    ] as const;

    for (const file of listTsFiles(path.join(ROOT, 'src'))) {
      const src = fs.readFileSync(file, 'utf8');
      const declRe = /const\s+(\w+)\s*=\s*useTranslations\((?:['"]([^'"]+)['"])?\)/g;
      const decls = [...src.matchAll(declRe)].map((m) => ({
        fn: m[1],
        ns: m[2] ?? '',
        index: m.index ?? 0,
      }));
      const fnNames = [...new Set(decls.map((d) => d.fn))];
      for (const fn of fnNames) {
        const callRe = new RegExp(`\\b${fn}\\(\\s*['"]([A-Za-z0-9_.]+)['"]`, 'g');
        for (const c of src.matchAll(callRe)) {
          const callIndex = c.index ?? 0;
          const activeDecl = [...decls]
            .filter((d) => d.fn === fn && d.index < callIndex)
            .sort((a, b) => b.index - a.index)[0];
          if (!activeDecl) continue;
          const fullKey = activeDecl.ns ? `${activeDecl.ns}.${c[1]}` : c[1];
          for (const [lang, dict] of dicts) {
            if (!hasDotKey(dict, fullKey)) {
              missing.push(`${lang}:${fullKey} (${path.relative(ROOT, file)})`);
            }
          }
        }
      }
    }

    expect(missing).toEqual([]);
  });
});
