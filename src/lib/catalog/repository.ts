import { isSupabaseConfigured, createServiceRoleClient } from '@/lib/supabase/server';
import type { AppLocale } from '@/i18n/routing';

export interface LocalizedText {
  en: string;
  uz: string;
  ru: string;
}

export interface OccasionItem {
  id: string;
  slug: string;
  title: LocalizedText;
  description: LocalizedText;
  sortOrder: number;
}

export interface TemplatePreview {
  id: string;
  slug: string;
  title: LocalizedText;
  previewImageUrl: string | null;
  paperColor: string;
  envelopeColor: string;
  accentColor: string;
}

export interface CollectionItem {
  id: string;
  slug: string;
  title: LocalizedText;
  description: LocalizedText;
  occasionSlugs: string[];
  coverImageUrl: string | null;
  isPremium: boolean;
  templates: TemplatePreview[];
}

export interface CatalogResult<T> {
  data: T;
  source: 'supabase' | 'seed-fallback';
}

export function pickLocaleText(text: LocalizedText, locale: AppLocale): string {
  return text[locale] || text.en || text.uz;
}

const FALLBACK_OCCASIONS: OccasionItem[] = [
  {
    id: 'occ-love',
    slug: 'love',
    title: { en: 'Love & Appreciation', uz: 'Sevgi va mehr', ru: 'Любовь и признание' },
    description: {
      en: 'Heartfelt letters for someone you cherish.',
      uz: 'Qalbingizdagi eng samimiy tuyg‘ular uchun.',
      ru: 'Искренние письма для любимого человека.',
    },
    sortOrder: 1,
  },
  {
    id: 'occ-birthday',
    slug: 'birthday',
    title: { en: 'Birthday', uz: 'Tug‘ilgan kun', ru: 'День рождения' },
    description: {
      en: 'Warm wishes and keepsakes for a special day.',
      uz: 'Unutilmas kun uchun samimiy tilaklar.',
      ru: 'Тёплые поздравления к особому дню.',
    },
    sortOrder: 2,
  },
  {
    id: 'occ-thank-you',
    slug: 'thank-you',
    title: { en: 'Thank You', uz: 'Minnatdorchilik', ru: 'Благодарность' },
    description: {
      en: 'Express gratitude with thoughtful stationery.',
      uz: 'Chin dildan rahmat aytish uchun.',
      ru: 'Выразите признательность красивым письмом.',
    },
    sortOrder: 3,
  },
  {
    id: 'occ-friendship',
    slug: 'friendship',
    title: { en: 'Friendship', uz: 'Do‘stlik', ru: 'Дружба' },
    description: {
      en: 'Notes for close friends near or far.',
      uz: 'Yaqin do‘stlar uchun iliq xatlar.',
      ru: 'Тёплые строки для близких друзей.',
    },
    sortOrder: 4,
  },
  {
    id: 'occ-family',
    slug: 'family',
    title: { en: 'Family', uz: 'Oila', ru: 'Семья' },
    description: {
      en: 'Letters for parents, siblings and loved ones.',
      uz: 'Ota-ona va yaqinlar uchun xatlar.',
      ru: 'Письма для родных и близких.',
    },
    sortOrder: 5,
  },
  {
    id: 'occ-congratulations',
    slug: 'congratulations',
    title: { en: 'Congratulations', uz: 'Tabrik', ru: 'Поздравление' },
    description: {
      en: 'Celebrate milestones and achievements.',
      uz: 'Yutuq va quvonchli kunlar bilan tabriklang.',
      ru: 'Поздравьте с важным достижением.',
    },
    sortOrder: 6,
  },
  {
    id: 'occ-apology',
    slug: 'apology',
    title: { en: 'Apology', uz: 'Uzr', ru: 'Извинение' },
    description: {
      en: 'Sincere words when it matters most.',
      uz: 'Samimiy uzr va yarashuv so‘zlari.',
      ru: 'Искренние слова примирения.',
    },
    sortOrder: 7,
  },
  {
    id: 'occ-just-because',
    slug: 'just-because',
    title: { en: 'Just Because', uz: 'Shunchaki mehr', ru: 'Просто так' },
    description: {
      en: 'Send a thoughtful letter without waiting for a date.',
      uz: 'Maxsus sana kutmasdan xat yuboring.',
      ru: 'Отправьте письмо без особого повода.',
    },
    sortOrder: 8,
  },
  {
    id: 'occ-wedding',
    slug: 'wedding',
    title: { en: 'Wedding Invitation', uz: 'To‘y taklifnomasi', ru: 'Свадебное приглашение' },
    description: {
      en: 'Embossed burgundy digital invitation with butterfly reveal & RSVP.',
      uz: 'Naqshli bordo konvert, kapalak va RSVP bilan raqamli to‘y taklifnomasi.',
      ru: 'Цифровое приглашение в бордовом конверте с бабочкой и RSVP.',
    },
    sortOrder: 9,
  },
];

const FALLBACK_COLLECTIONS: CollectionItem[] = [
  {
    id: 'col-midnight-archive',
    slug: 'midnight-archive',
    title: { en: 'Midnight Archive', uz: 'Yarim tun arxivi', ru: 'Полуночный архив' },
    description: {
      en: 'Deep navy envelopes paired with warm ivory paper and antique gold accents.',
      uz: 'To‘q ko‘k konvertlar, iliq fil suyagi qog‘ozi va oltin bezaklar.',
      ru: 'Глубокие тёмно-синие конверты с тёплой бумагой цвета слоновой кости.',
    },
    occasionSlugs: ['love', 'birthday', 'congratulations', 'just-because'],
    coverImageUrl: '/assets/textures/texNavy.png',
    isPremium: false,
    templates: [
      {
        id: 'tpl-midnight-01',
        slug: 'midnight-classic',
        title: { en: 'Midnight Classic', uz: 'Yarim tun klassikasi', ru: 'Полуночная классика' },
        previewImageUrl: '/assets/seals/seal0.webp',
        paperColor: '#F4ECDD',
        envelopeColor: '#1B2438',
        accentColor: '#B08D57',
      },
      {
        id: 'tpl-midnight-02',
        slug: 'midnight-ruled',
        title: { en: 'Ruled Evening Note', uz: 'Chiziqli kechki xat', ru: 'Линованная вечерняя записка' },
        previewImageUrl: '/assets/seals/seal4.webp',
        paperColor: '#FFFDF7',
        envelopeColor: '#18233D',
        accentColor: '#B9A77A',
      },
    ],
  },
  {
    id: 'col-burgundy-heirloom',
    slug: 'burgundy-heirloom',
    title: { en: 'Burgundy Heirloom', uz: 'Bordo meros', ru: 'Бордовое наследие' },
    description: {
      en: 'Rich crimson stationery designed for heartfelt confessions and family keepsakes.',
      uz: 'Samimiy izhorlar va oilaviy xotiralar uchun bordo rangli klassik to‘plam.',
      ru: 'Насыщенная бордовая бумага для искренних признаний и семейных писем.',
    },
    occasionSlugs: ['love', 'family', 'thank-you', 'apology'],
    coverImageUrl: '/assets/textures/texRed.png',
    isPremium: false,
    templates: [
      {
        id: 'tpl-burgundy-01',
        slug: 'crimson-wax',
        title: { en: 'Crimson Seal', uz: 'To‘q qizil muhr', ru: 'Бордовая печать' },
        previewImageUrl: '/assets/seals/seal1.webp',
        paperColor: '#EFE6D5',
        envelopeColor: '#6A2230',
        accentColor: '#A1606A',
      },
    ],
  },
  {
    id: 'col-botanical-garden',
    slug: 'botanical-garden',
    title: { en: 'Forest Botanical', uz: 'O‘rmon va nafislik', ru: 'Лесная ботаника' },
    description: {
      en: 'Earthy forest-green envelopes suited for friendship, gratitude and quiet notes.',
      uz: 'Do‘stlik, minnatdorchilik va sokin xatlar uchun yashil o‘rmon uslubi.',
      ru: 'Спокойные лесные оттенки для дружбы, благодарности и тёплых слов.',
    },
    occasionSlugs: ['friendship', 'thank-you', 'birthday', 'just-because'],
    coverImageUrl: '/assets/textures/texGreen.png',
    isPremium: false,
    templates: [
      {
        id: 'tpl-forest-01',
        slug: 'sage-pressed',
        title: { en: 'Forest Keepsake', uz: 'O‘rmon esdaligi', ru: 'Лесная открытка' },
        previewImageUrl: '/assets/seals/seal3.webp',
        paperColor: '#ECE5D2',
        envelopeColor: '#25422F',
        accentColor: '#7D8F5D',
      },
    ],
  },
];

export async function getOccasions(): Promise<CatalogResult<OccasionItem[]>> {
  if (!isSupabaseConfigured()) {
    return { data: FALLBACK_OCCASIONS, source: 'seed-fallback' };
  }

  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from('occasions')
      .select('id, slug, title_i18n, description_i18n, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error || !data) {
      return { data: FALLBACK_OCCASIONS, source: 'seed-fallback' };
    }

    const mapped: OccasionItem[] = data.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title_i18n as LocalizedText,
      description: row.description_i18n as LocalizedText,
      sortOrder: row.sort_order,
    }));

    const weddingFallback = FALLBACK_OCCASIONS.find((o) => o.slug === 'wedding');
    if (weddingFallback && !mapped.some((o) => o.slug === 'wedding')) {
      mapped.push(weddingFallback);
    }

    return {
      data: mapped,
      source: 'supabase',
    };
  } catch {
    return { data: FALLBACK_OCCASIONS, source: 'seed-fallback' };
  }
}

export async function getCollections(occasionSlug?: string): Promise<CatalogResult<CollectionItem[]>> {
  const filterList = (list: CollectionItem[]) =>
    occasionSlug ? list.filter((c) => c.occasionSlugs.includes(occasionSlug)) : list;

  if (!isSupabaseConfigured()) {
    return { data: filterList(FALLBACK_COLLECTIONS), source: 'seed-fallback' };
  }

  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from('design_collections')
      .select('id, slug, title_i18n, description_i18n, is_premium, occasions(slug)')
      .eq('is_published', true);

    if (error || !data || data.length === 0) {
      return { data: filterList(FALLBACK_COLLECTIONS), source: 'seed-fallback' };
    }

    const mapped: CollectionItem[] = data.map((row) => {
      const occ = row.occasions as unknown as { slug?: string } | null;
      return {
        id: row.id,
        slug: row.slug,
        title: row.title_i18n as LocalizedText,
        description: row.description_i18n as LocalizedText,
        occasionSlugs: occ?.slug ? [occ.slug] : [],
        coverImageUrl: null,
        isPremium: row.is_premium,
        templates: [],
      };
    });

    return { data: filterList(mapped), source: 'supabase' };
  } catch {
    return { data: filterList(FALLBACK_COLLECTIONS), source: 'seed-fallback' };
  }
}

export async function getCollectionBySlug(slug: string): Promise<CatalogResult<CollectionItem | null>> {
  const result = await getCollections();
  const found = result.data.find((c) => c.slug === slug) ?? null;
  return { data: found, source: result.source };
}
