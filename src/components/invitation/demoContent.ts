export type InvitationLocale = 'en' | 'uz' | 'ru';

export interface InvitationLanguageCopy {
  code: string;
  tapToOpen: string;
  replay: string;
  musicOn: string;
  musicOff: string;
  invitedLine: string;
  gettingMarried: string;
  saveTheDate: string;
  andWord: string;
  rsvpScript: string;
  rsvpTitle: string;
  rsvpByTemplate: string;
  mapLinkLabel?: string;
  detailsHeading?: string;
  date?: string;
  time?: string;
  venueName?: string;
  venueAddress?: string;
  rsvpDeadline?: string;
  contactName?: string;
  contactPhone?: string;
  website?: string;
}

export interface InvitationPhotoUrls {
  strip1: string;
  strip2: string;
  strip3: string;
  oval: string;
  vinyl: string;
}

export interface InvitationContent {
  defaultLanguage: InvitationLocale;
  sampleNames: {
    first: string;
    second: string;
  };
  monogram?: string;
  eventDateIso?: string;
  heartDate?: string;
  date: string;
  time: string;
  venueName: string;
  venueAddress: string;
  mapUrl?: string;
  rsvpDeadline: string;
  contactName: string;
  contactPhone: string;
  website: string;
  /** Optional audio file URL (never autoplays; vinyl play button renders only when provided) */
  musicUrl?: string;
  /** Resolved 5 photo URLs (user-uploaded /api/v1/media/<id> or neutral editorial placeholders) */
  photos?: InvitationPhotoUrls;
  languages: Record<InvitationLocale, InvitationLanguageCopy>;
}

/**
 * Neutral editorial photography placeholders (used only until the user uploads their own 5 photos).
 * Zero imagery from target.png or real third-party people.
 */
export const DEFAULT_WEDDING_PLACEHOLDER_PHOTOS: InvitationPhotoUrls = {
  strip1: '/assets/editorial/hero-white-roses.webp',
  strip2: '/assets/editorial/collection-keepsake.webp',
  strip3: '/assets/editorial/collection-rose-edit.webp',
  oval: '/assets/editorial/banner-bouquet-edit.webp',
  vinyl: '/assets/editorial/collection-blanc-rouge.webp',
};

/**
 * Editable Wedding / Digital Invitation default content object.
 */
export const demoContent: InvitationContent = {
  defaultLanguage: 'en',

  sampleNames: {
    first: 'Amira Karimova',
    second: 'Timur Rahimov',
  },
  monogram: 'K',
  eventDateIso: '2027-10-20',
  heartDate: '10.20.27',
  date: 'WEDNESDAY, 20 OCTOBER',
  time: 'ONE THIRTY IN THE AFTERNOON',
  venueName: 'Grand Garden Villa',
  venueAddress: '12 Botanical Avenue, Old Town\nTashkent, Uzbekistan',
  rsvpDeadline: '1 October 2027',
  contactName: 'Malika Karimova',
  contactPhone: '+998 90 000 00 00',
  website: 'www.example-invitation.com',
  musicUrl: '',
  photos: DEFAULT_WEDDING_PLACEHOLDER_PHOTOS,

  languages: {
    en: {
      code: 'EN',
      tapToOpen: 'Tap to open',
      replay: 'Replay',
      musicOn: 'Music On',
      musicOff: 'Music Off',
      invitedLine: 'PLEASE JOIN US',
      gettingMarried: 'Together with our families, we joyfully invite you to celebrate our wedding day.',
      saveTheDate: 'SAVE THE DATE',
      andWord: 'AND',
      rsvpScript: 'kindly',
      rsvpTitle: 'RSVP',
      rsvpByTemplate: 'BY {date} TO',
      mapLinkLabel: 'View on map ↗',
      detailsHeading: 'Celebration Details',
      date: 'WEDNESDAY, 20 OCTOBER',
      time: 'ONE THIRTY IN THE AFTERNOON',
      venueName: 'Grand Garden Villa',
      venueAddress: '12 Botanical Avenue, Old Town\nTashkent, Uzbekistan',
      rsvpDeadline: '1 October 2027',
      contactName: 'Malika Karimova',
      contactPhone: '+998 90 000 00 00',
      website: 'www.example-invitation.com',
    },
    uz: {
      code: 'UZ',
      tapToOpen: 'Ochish uchun bosing',
      replay: 'Qayta koʻrish',
      musicOn: 'Musiqa yoqilgan',
      musicOff: 'Musiqa oʻchirilgan',
      invitedLine: 'SIZNI TAKLIF ETAMIZ',
      gettingMarried: 'Baxtli kunimizda biz bilan birga bo‘lishingizdan mamnun bo‘lamiz.',
      saveTheDate: 'SANANI SAQLANG',
      andWord: 'VA',
      rsvpScript: 'iltimos',
      rsvpTitle: 'JAVOB',
      rsvpByTemplate: '{date} GACHA MUROJAAT UCHUN',
      mapLinkLabel: 'Xaritada ochish ↗',
      detailsHeading: 'Tantanali marosim tafsilotlari',
      date: 'CHORSHANBA, 20 OKTYABR',
      time: 'KUNDUZI SOAT 13:30 DA',
      venueName: 'Grand Garden Saroyi',
      venueAddress: 'Botanika koʻchasi 12, Eski shahar\nToshkent, Oʻzbekiston',
      rsvpDeadline: '1 oktyabr 2027',
      contactName: 'Malika Karimova',
      contactPhone: '+998 90 000 00 00',
      website: 'www.example-invitation.com',
    },
    ru: {
      code: 'RU',
      tapToOpen: 'Нажмите, чтобы открыть',
      replay: 'Повторить',
      musicOn: 'Музыка вкл.',
      musicOff: 'Музыка выкл.',
      invitedLine: 'ПРИГЛАШАЕМ ВАС',
      gettingMarried: 'С радостью приглашаем вас разделить с нами самый счастливый день нашей жизни.',
      saveTheDate: 'СОХРАНИТЕ ДАТУ',
      andWord: 'И',
      rsvpScript: 'пожалуйста',
      rsvpTitle: 'RSVP',
      rsvpByTemplate: 'ДО {date} ПО КОНТАКТУ',
      mapLinkLabel: 'Открыть на карте ↗',
      detailsHeading: 'Детали торжества',
      date: 'СРЕДА, 20 ОКТЯБРЯ',
      time: 'В 13:30 ДНЯ',
      venueName: 'Вилла Гранд Гарден',
      venueAddress: 'ул. Ботаническая, 12, Старый город\nТашкент, Узбекистан',
      rsvpDeadline: '1 октября 2027',
      contactName: 'Малика Каримова',
      contactPhone: '+998 90 000 00 00',
      website: 'www.example-invitation.com',
    },
  },
};
