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
  rsvpScript: string;
  rsvpTitle: string;
  rsvpByTemplate: string;
  mapLinkLabel?: string;
  date?: string;
  time?: string;
  venueName?: string;
  venueAddress?: string;
  rsvpDeadline?: string;
  contactName?: string;
  contactPhone?: string;
  website?: string;
}

export interface InvitationContent {
  defaultLanguage: InvitationLocale;
  sampleNames: {
    first: string;
    second: string;
  };
  date: string;
  time: string;
  venueName: string;
  venueAddress: string;
  mapUrl?: string;
  rsvpDeadline: string;
  contactName: string;
  contactPhone: string;
  website: string;
  /** Optional audio file URL (never autoplays; toggle renders only when provided) */
  musicUrl?: string;
  languages: Record<InvitationLocale, InvitationLanguageCopy>;
}

/**
 * Editable Wedding / Digital Invitation content object.
 * Edit names, date, venue, RSVP, contact, website, and UZ/EN/RU copy in this ONE object.
 */
export const demoContent: InvitationContent = {
  defaultLanguage: 'en',

  sampleNames: {
    first: 'Name One',
    second: 'Name Two',
  },
  date: '27 June 2027',
  time: '11:00 - 19:00',
  venueName: 'Grand Garden Hall',
  venueAddress: '12 Sample Street, Tashkent',
  rsvpDeadline: '1 June 2027',
  contactName: 'Contact Name',
  contactPhone: '+998 90 000 00 00',
  website: 'www.example-invitation.com',

  // Optional audio file URL (never autoplays; button appears only if non-empty)
  musicUrl: '',

  languages: {
    en: {
      code: 'EN',
      tapToOpen: 'Tap to open',
      replay: 'Replay',
      musicOn: 'Music On',
      musicOff: 'Music Off',
      invitedLine: "YOU'RE CORDIALLY INVITED",
      gettingMarried: "WE'RE GETTING MARRIED",
      saveTheDate: 'Save the Date',
      rsvpScript: 'kindly',
      rsvpTitle: 'RSVP',
      rsvpByTemplate: 'BY {date} TO',
      mapLinkLabel: 'View on map ↗',
      date: '27 June 2027',
      time: '11:00 - 19:00',
      venueName: 'Grand Garden Hall',
      venueAddress: '12 Sample Street, Tashkent',
      rsvpDeadline: '1 June 2027',
      contactName: 'Contact Name',
      contactPhone: '+998 90 000 00 00',
      website: 'www.example-invitation.com',
    },
    uz: {
      code: 'UZ',
      tapToOpen: 'Ochish uchun bosing',
      replay: 'Qayta koʻrish',
      musicOn: 'Musiqa yoqilgan',
      musicOff: 'Musiqa oʻchirilgan',
      invitedLine: 'SIZNI SAMIMIY TAKLIF ETAMIZ',
      gettingMarried: 'BIZ OILA QURMOQDAMIZ',
      saveTheDate: 'Sanani saqlang',
      rsvpScript: 'iltimos',
      rsvpTitle: 'JAVOB',
      rsvpByTemplate: '{date} GACHA MUROJAAT UCHUN',
      mapLinkLabel: 'Xaritada ochish ↗',
      date: '27 iyun 2027',
      time: '11:00 - 19:00',
      venueName: 'Grand Garden Saroyi',
      venueAddress: 'Namuna koʻchasi 12, Toshkent',
      rsvpDeadline: '1 iyun 2027',
      contactName: 'Bogʻlanish uchun ism',
      contactPhone: '+998 90 000 00 00',
      website: 'www.example-invitation.com',
    },
    ru: {
      code: 'RU',
      tapToOpen: 'Нажмите, чтобы открыть',
      replay: 'Повторить',
      musicOn: 'Музыка вкл.',
      musicOff: 'Музыка выкл.',
      invitedLine: 'ВЫ СЕРДЕЧНО ПРИГЛАШЕНЫ',
      gettingMarried: 'МЫ ЖЕНИМСЯ',
      saveTheDate: 'Сохраните дату',
      rsvpScript: 'пожалуйста',
      rsvpTitle: 'RSVP',
      rsvpByTemplate: 'ДО {date} ПО КОНТАКТУ',
      mapLinkLabel: 'Открыть на карте ↗',
      date: '27 июня 2027',
      time: '11:00 - 19:00',
      venueName: 'Зал Grand Garden',
      venueAddress: 'ул. Примерная 12, Ташкент',
      rsvpDeadline: '1 июня 2027',
      contactName: 'Контактное лицо',
      contactPhone: '+998 90 000 00 00',
      website: 'www.example-invitation.com',
    },
  },
};
