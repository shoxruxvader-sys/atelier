'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale } from 'next-intl';
import {
  SaveTheDateExperience,
  type SaveTheDateScene,
} from '@/components/invitation/save-the-date/SaveTheDateExperience';
import {
  buildDefaultSaveTheDateData,
  type SaveTheDateLocale,
} from '@/components/invitation/save-the-date/types';

function SaveTheDateDemoInner() {
  const locale = useLocale() as SaveTheDateLocale;
  const searchParams = useSearchParams();

  const rawScene = searchParams.get('scene');
  const initialScene: SaveTheDateScene =
    rawScene === 'envelope' || rawScene === 'mailing' ? rawScene : 'cover';

  const rawFrame = searchParams.get('f');
  const parsedFrame = rawFrame !== null ? Number(rawFrame) : NaN;
  const fixedFrame = Number.isFinite(parsedFrame) ? parsedFrame : undefined;

  const rawNow = searchParams.get('now');
  const parsedNow = rawNow !== null ? Number(rawNow) : NaN;
  const fixedNowMs = Number.isFinite(parsedNow) ? parsedNow : undefined;

  const data = buildDefaultSaveTheDateData(locale);

  const customFirst = searchParams.get('n1');
  const customSecond = searchParams.get('n2');
  if (customFirst || customSecond) {
    data.names = [customFirst || data.names[0], customSecond || data.names[1]];
  }

  const fullArtboard = searchParams.get('qa') === '720';

  return (
    <main data-birthday-fullscreen="true">
      <SaveTheDateExperience
        data={data}
        initialScene={initialScene}
        fixedFrame={fixedFrame}
        fixedNowMs={fixedNowMs}
        fullArtboard={fullArtboard}
        compact={fullArtboard}
      />
    </main>
  );
}

export default function SaveTheDateDemoPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100dvh', background: '#400507' }} />}>
      <SaveTheDateDemoInner />
    </Suspense>
  );
}
