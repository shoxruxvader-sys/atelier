import type { AppLocale } from '@/i18n/routing';
import type { CreationConfig } from '@/lib/validation/creation';
import type { BirthdayRecipientData } from '@/components/birthday/BirthdayPhotoStoryRecipient';
import type { BirthdayStoryPhoto } from '@/components/birthday/BirthdayStoryPrimitives';

export const DEMO_KINDS = ['love', 'birthday'] as const;
export type DemoKind = (typeof DEMO_KINDS)[number];

export function isDemoKind(value: string): value is DemoKind {
  return (DEMO_KINDS as readonly string[]).includes(value);
}

export interface BirthdaySamplePayload {
  data: BirthdayRecipientData;
  photos: BirthdayStoryPhoto[];
}

const LOVE_SAMPLES: Record<AppLocale, CreationConfig> = {
  uz: {
    schemaVersion: 1,
    type: 'letter',
    occasion: 'love',
    locale: 'uz',
    design: {
      collectionId: null,
      templateId: null,
    },
    stationery: {
      paperId: 'classic',
      envelopeId: null,
      paperColor: '#F4ECDD',
      envelopeColor: '#6A2230',
      sealId: 'seal0',
      fontId: 'cormorant',
    },
    content: {
      title: 'Kuzgi oqshomdan maktub',
      recipient: 'Azizim Madina,',
      body: 'Ba’zan oddiy xabarlar yurakdagi eng iliq tuyg‘ularni yetkazishga kamlik qiladi. Shuning uchun senga mana shu qog‘oz xatni muhrlab yubordim.\n\nSen bilan o‘tgan har bir sokin suhbat, birga ichilgan choy va har tonggi tabassuming hayotimga o‘zgacha nur olib kiradi. Qayerda bo‘lmaylik, sening borliging men uchun eng go‘zal xotirjamlikdir.\n\nDoimo yonimda bo‘lganing uchun rahmat.',
      signature: 'Abadiy mehr bilan, Jasur',
    },
    decorations: [
      {
        id: 'demo-love-flower-1',
        assetId: 'watercolor-peony-bouquet',
        assetUrl: '/assets/flowers/watercolor-peony-bouquet.webp',
        type: 'flower',
        x: 0.16,
        y: 0.14,
        width: 0.27,
        height: 0.27,
        rotation: -12,
        zIndex: 1,
      },
      {
        id: 'demo-love-flower-2',
        assetId: 'watercolor-crimson-lily',
        assetUrl: '/assets/flowers/watercolor-crimson-lily.webp',
        type: 'flower',
        x: 0.85,
        y: 0.85,
        width: 0.27,
        height: 0.27,
        rotation: 14,
        zIndex: 2,
      },
    ],
    music: {
      type: 'none',
      mediaId: null,
      externalUrl: null,
    },
    opening: {
      preset: 'classic-envelope',
      skipAllowed: true,
    },
  },
  en: {
    schemaVersion: 1,
    type: 'letter',
    occasion: 'love',
    locale: 'en',
    design: {
      collectionId: null,
      templateId: null,
    },
    stationery: {
      paperId: 'classic',
      envelopeId: null,
      paperColor: '#F4ECDD',
      envelopeColor: '#6A2230',
      sealId: 'seal0',
      fontId: 'cormorant',
    },
    content: {
      title: 'A Note for Quiet Evenings',
      recipient: 'Dearest Clara,',
      body: 'Some words deserve more than a fleeting chat bubble, so I folded them into linen parchment and sealed them in wax for you.\n\nEvery late-evening walk, every shared laugh over warm tea, and the quiet way you brighten ordinary mornings stays with me long after the day ends. Knowing you are beside me turns even the busiest seasons into home.\n\nThank you for making every chapter warmer.',
      signature: 'Always yours, Julian',
    },
    decorations: [
      {
        id: 'demo-love-flower-1',
        assetId: 'watercolor-peony-bouquet',
        assetUrl: '/assets/flowers/watercolor-peony-bouquet.webp',
        type: 'flower',
        x: 0.16,
        y: 0.14,
        width: 0.27,
        height: 0.27,
        rotation: -12,
        zIndex: 1,
      },
      {
        id: 'demo-love-flower-2',
        assetId: 'watercolor-crimson-lily',
        assetUrl: '/assets/flowers/watercolor-crimson-lily.webp',
        type: 'flower',
        x: 0.85,
        y: 0.85,
        width: 0.27,
        height: 0.27,
        rotation: 14,
        zIndex: 2,
      },
    ],
    music: {
      type: 'none',
      mediaId: null,
      externalUrl: null,
    },
    opening: {
      preset: 'classic-envelope',
      skipAllowed: true,
    },
  },
  ru: {
    schemaVersion: 1,
    type: 'letter',
    occasion: 'love',
    locale: 'ru',
    design: {
      collectionId: null,
      templateId: null,
    },
    stationery: {
      paperId: 'classic',
      envelopeId: null,
      paperColor: '#F4ECDD',
      envelopeColor: '#6A2230',
      sealId: 'seal0',
      fontId: 'cormorant',
    },
    content: {
      title: 'Письмо для тихого вечера',
      recipient: 'Дорогая Алина,',
      body: 'Некоторые слова хочется хранить дольше, чем обычное сообщение в мессенджере — поэтому я сложил их на плотной бумаге и запечатал сургучом специально для тебя.\n\nКаждый наш неспешный вечер, твоя искренняя улыбка и умение находить свет даже в пасмурные дни делают мою жизнь по-настоящему тёплой. Рядом с тобой любое место ощущается домом.\n\nСпасибо, что ты есть в моей жизни.',
      signature: 'С нежностью, Тимур',
    },
    decorations: [
      {
        id: 'demo-love-flower-1',
        assetId: 'watercolor-peony-bouquet',
        assetUrl: '/assets/flowers/watercolor-peony-bouquet.webp',
        type: 'flower',
        x: 0.16,
        y: 0.14,
        width: 0.27,
        height: 0.27,
        rotation: -12,
        zIndex: 1,
      },
      {
        id: 'demo-love-flower-2',
        assetId: 'watercolor-crimson-lily',
        assetUrl: '/assets/flowers/watercolor-crimson-lily.webp',
        type: 'flower',
        x: 0.85,
        y: 0.85,
        width: 0.27,
        height: 0.27,
        rotation: 14,
        zIndex: 2,
      },
    ],
    music: {
      type: 'none',
      mediaId: null,
      externalUrl: null,
    },
    opening: {
      preset: 'classic-envelope',
      skipAllowed: true,
    },
  },
};

export const DEMO_BIRTHDAY_DATE = '2027-05-14';

const BIRTHDAY_SAMPLES: Record<AppLocale, BirthdaySamplePayload> = {
  uz: {
    data: {
      recipientName: 'Nilufar',
      senderName: 'Kamola',
      birthdayDate: DEMO_BIRTHDAY_DATE,
      wishText:
        'Tug‘ilgan kuning muborak bo‘lsin, aziz dugonam! Ushbu kichik foto-hikoyaga birga kulgan va quvongan eng yorqin lahzalarimizni jamladim.\n\nYangi yoshing senga sokin baxt, katta orzular ro‘yobi va qalbingni quvontiradigan yangi sayohatlar olib kelsin. Shamni puflab eng samimiy tilagingni tila — barchasi albatta ijobat bo‘lsin!',
      musicTrackId: 'candlelight-piano',
      musicTrackIds: ['candlelight-piano', 'midnight-vinyl-waltz'],
      playerStyle: 'floral',
      locale: 'uz',
    },
    photos: [
      {
        id: 'demo-bday-photo-1',
        orderIndex: 0,
        url: '/assets/editorial/hero-white-roses.webp',
        caption: 'Bahorgi tongda oq atirgullar va samimiy tabassum',
        photoDate: '14-may, 2024',
        width: 1200,
        height: 900,
      },
      {
        id: 'demo-bday-photo-2',
        orderIndex: 1,
        url: '/assets/editorial/collection-rose-edit.webp',
        caption: 'Kechki qahva va bitmas-tuganmas orzular suhbati',
        photoDate: '22-avgust, 2024',
        width: 1200,
        height: 900,
      },
      {
        id: 'demo-bday-photo-3',
        orderIndex: 2,
        url: '/assets/editorial/collection-keepsake.webp',
        caption: 'Esdalik maktublar va eng iliq kuzgi xotiralar',
        photoDate: '19-oktabr, 2025',
        width: 1200,
        height: 900,
      },
      {
        id: 'demo-bday-photo-4',
        orderIndex: 3,
        url: '/assets/editorial/banner-bouquet-edit.webp',
        caption: 'Yangi yiling yanada yorqin gullarga to‘lsin',
        photoDate: '14-may, 2026',
        width: 1200,
        height: 900,
      },
    ],
  },
  en: {
    data: {
      recipientName: 'Nora',
      senderName: 'Elena',
      birthdayDate: DEMO_BIRTHDAY_DATE,
      wishText:
        'Happy birthday, dearest Nora! I gathered four favorite snapshots of our year together into this little keepsake reel.\n\nMay your new year unfold gently — filled with unhurried mornings, bold creative chapters, and people who celebrate your warmth every single day. Blow out the candle and make your brightest wish.',
      musicTrackId: 'candlelight-piano',
      musicTrackIds: ['candlelight-piano', 'midnight-vinyl-waltz'],
      playerStyle: 'floral',
      locale: 'en',
    },
    photos: [
      {
        id: 'demo-bday-photo-1',
        orderIndex: 0,
        url: '/assets/editorial/hero-white-roses.webp',
        caption: 'White roses from that slow spring morning',
        photoDate: 'May 14, 2024',
        width: 1200,
        height: 900,
      },
      {
        id: 'demo-bday-photo-2',
        orderIndex: 1,
        url: '/assets/editorial/collection-rose-edit.webp',
        caption: 'Late-afternoon tea and plans we wrote on napkins',
        photoDate: 'August 22, 2024',
        width: 1200,
        height: 900,
      },
      {
        id: 'demo-bday-photo-3',
        orderIndex: 2,
        url: '/assets/editorial/collection-keepsake.webp',
        caption: 'Keepsakes and postcards from our autumn trip',
        photoDate: 'October 19, 2025',
        width: 1200,
        height: 900,
      },
      {
        id: 'demo-bday-photo-4',
        orderIndex: 3,
        url: '/assets/editorial/banner-bouquet-edit.webp',
        caption: 'Here is to another year in full bloom',
        photoDate: 'May 14, 2026',
        width: 1200,
        height: 900,
      },
    ],
  },
  ru: {
    data: {
      recipientName: 'София',
      senderName: 'Мария',
      birthdayDate: DEMO_BIRTHDAY_DATE,
      wishText:
        'С днём рождения, дорогая София! Я собрала в этой маленькой фото-истории самые тёплые мгновения, которые мы разделили вместе.\n\nПусть новый год твоей жизни будет полон тихого счастья, смелых идей и светлых встреч. Задуй свечу и загадай самое заветное желание — пусть оно обязательно сбудется!',
      musicTrackId: 'candlelight-piano',
      musicTrackIds: ['candlelight-piano', 'midnight-vinyl-waltz'],
      playerStyle: 'floral',
      locale: 'ru',
    },
    photos: [
      {
        id: 'demo-bday-photo-1',
        orderIndex: 0,
        url: '/assets/editorial/hero-white-roses.webp',
        caption: 'Белые розы в то спокойное весеннее утро',
        photoDate: '14 мая 2024',
        width: 1200,
        height: 900,
      },
      {
        id: 'demo-bday-photo-2',
        orderIndex: 1,
        url: '/assets/editorial/collection-rose-edit.webp',
        caption: 'Вечерний чай и долгие разговоры о мечтах',
        photoDate: '22 августа 2024',
        width: 1200,
        height: 900,
      },
      {
        id: 'demo-bday-photo-3',
        orderIndex: 2,
        url: '/assets/editorial/collection-keepsake.webp',
        caption: 'Открытки и воспоминания из осенней поездки',
        photoDate: '19 октября 2025',
        width: 1200,
        height: 900,
      },
      {
        id: 'demo-bday-photo-4',
        orderIndex: 3,
        url: '/assets/editorial/banner-bouquet-edit.webp',
        caption: 'Пусть новый год расцветёт ещё ярче',
        photoDate: '14 мая 2026',
        width: 1200,
        height: 900,
      },
    ],
  },
};

export function getSampleLoveLetter(locale: AppLocale): CreationConfig {
  return LOVE_SAMPLES[locale] ?? LOVE_SAMPLES.uz;
}

export function getSampleBirthdayStory(locale: AppLocale): BirthdaySamplePayload {
  return BIRTHDAY_SAMPLES[locale] ?? BIRTHDAY_SAMPLES.uz;
}

export function getDemoStaticAssetPaths(locale: AppLocale): string[] {
  const love = getSampleLoveLetter(locale);
  const birthday = getSampleBirthdayStory(locale);

  const paths = new Set<string>();
  if (love.stationery.sealId) {
    paths.add(`/assets/seals/${love.stationery.sealId}.webp`);
  }
  for (const dec of love.decorations) {
    if (dec.assetUrl) paths.add(dec.assetUrl);
  }
  for (const photo of birthday.photos) {
    paths.add(photo.url);
  }
  for (const trackId of birthday.data.musicTrackIds ?? []) {
    paths.add(`/assets/birthday/tracks/${trackId}.mp3`);
  }
  return Array.from(paths);
}
