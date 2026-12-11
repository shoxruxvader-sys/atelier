export type LetterBackgroundId = 'bg-1' | 'bg-2' | 'bg-3' | 'bg-4';

export interface LetterBackgroundTemplate {
  id: LetterBackgroundId;
  labelKey: 'paperBg1' | 'paperBg2' | 'paperBg3' | 'paperBg4';
  imageUrl: string;
  /** Safe-area padding inset so letter text never overlaps flowers or frames */
  safeArea: {
    top: string;
    right: string;
    bottom: string;
    left: string;
  };
  textColor: string;
  mutedColor: string;
  /** Page backdrop behind the 9:16 card (e.g. deep burgundy #3a0508 for bg-4) */
  pageBackdrop?: string;
}

export const LETTER_BACKGROUNDS: readonly LetterBackgroundTemplate[] = [
  {
    id: 'bg-1',
    labelKey: 'paperBg1',
    imageUrl: '/assets/letter-bg/bg-1.webp',
    safeArea: { top: '12%', right: '14%', bottom: '12%', left: '14%' },
    textColor: '#3a1520',
    mutedColor: '#5c2836',
  },
  {
    id: 'bg-2',
    labelKey: 'paperBg2',
    imageUrl: '/assets/letter-bg/bg-2.webp',
    safeArea: { top: '12%', right: '12%', bottom: '38%', left: '12%' },
    textColor: '#3a1520',
    mutedColor: '#5c2836',
  },
  {
    id: 'bg-3',
    labelKey: 'paperBg3',
    imageUrl: '/assets/letter-bg/bg-3.webp',
    safeArea: { top: '14%', right: '18%', bottom: '14%', left: '18%' },
    textColor: '#3a1520',
    mutedColor: '#5c2836',
  },
  {
    id: 'bg-4',
    labelKey: 'paperBg4',
    imageUrl: '/assets/letter-bg/bg-4.webp',
    safeArea: { top: '24%', right: '20%', bottom: '14%', left: '20%' },
    textColor: '#3a1520',
    mutedColor: '#5c2836',
    pageBackdrop: '#3a0508',
  },
] as const;

export function getLetterBackground(paperId?: string | null): LetterBackgroundTemplate | null {
  if (!paperId) return null;
  return LETTER_BACKGROUNDS.find((bg) => bg.id === paperId) ?? null;
}
