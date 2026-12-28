export type SaveTheDateLocale = 'uz' | 'ru' | 'en';

export interface SaveTheDateTexts {
  overline: string;
  tap: string;
  title: string;
  countdownTitle: string;
  daysLabel: string;
  hoursLabel: string;
  minutesLabel: string;
  secondsLabel: string;
  kindlyReplyTitle: string;
  kindlyReplyBody: string;
  celebrate: string;
  goBack: string;
  mailingLine1: string;
  mailingLine2: string;
  fieldWhoLabel: string;
  fieldAddressLabel: string;
  fieldNotesLabel: string;
  submitLabel: string;
  submittingLabel: string;
  submittedTitle: string;
  submittedBody: string;
  previewSubmitNote: string;
  errorGeneric: string;
  errorRateLimited: string;
  musicMuteLabel: string;
  musicUnmuteLabel: string;
}

export interface SaveTheDateData {
  locale: SaveTheDateLocale;
  names: [string, string];
  /** ISO 8601 date or datetime string (e.g. "2027-10-19T17:00:00+05:00" or "2027-10-19"). */
  date: string;
  texts: SaveTheDateTexts;
  /** 5 photo URLs: [strip1, strip2, strip3, strip4, polaroid]. */
  photos: [string, string, string, string, string];
  /** Optional user-uploaded music URL (plays only after tap on Cover). */
  music?: string;
}

export const DEFAULT_SAVE_THE_DATE_PHOTOS: [string, string, string, string, string] = [
  '/assets/editorial/hero-white-roses.webp',
  '/assets/editorial/collection-rose-edit.webp',
  '/assets/editorial/collection-keepsake.webp',
  '/assets/editorial/collection-blanc-rouge.webp',
  '/assets/editorial/banner-bouquet-edit.webp',
];

export const DEFAULT_SAVE_THE_DATE_TEXTS: Record<SaveTheDateLocale, SaveTheDateTexts> = {
  en: {
    overline: 'A SPECIAL MAIL IS COMING FROM',
    tap: 'TAP TO OPEN',
    title: 'Save The Date',
    countdownTitle: 'The Countdown is on',
    daysLabel: 'DAYS',
    hoursLabel: 'HOURS',
    minutesLabel: 'MINUTES',
    secondsLabel: 'SECONDS',
    kindlyReplyTitle: 'Kindly Reply',
    kindlyReplyBody:
      'Click here and share your address using the form,\nso we can send your invitation. Thank you!',
    celebrate: "We can't wait to celebrate with you!",
    goBack: '< GO BACK',
    mailingLine1: 'Mailing',
    mailingLine2: 'Details',
    fieldWhoLabel: 'Who will the invitation arrive to?*',
    fieldAddressLabel: "What's your mailing address?*",
    fieldNotesLabel: 'Are there any additional details we need to know with your mailing address?',
    submitLabel: 'Submit',
    submittingLabel: 'Sending…',
    submittedTitle: 'Thank you!',
    submittedBody: 'Your mailing details have been received.',
    previewSubmitNote: 'Preview mode — publish your invitation to collect real guest addresses.',
    errorGeneric: 'Could not send your details right now. Please try again.',
    errorRateLimited: 'Too many submissions. Please wait a few minutes and try again.',
    musicMuteLabel: 'Pause music',
    musicUnmuteLabel: 'Play music',
  },
  uz: {
    overline: 'MAXSUS XAT SIZGA YUBORILDI',
    tap: 'OCHISH UCHUN BOSING',
    title: 'Sanani saqlang',
    countdownTitle: 'Sanoq boshlandi',
    daysLabel: 'KUN',
    hoursLabel: 'SOAT',
    minutesLabel: 'DAQIQA',
    secondsLabel: 'SONIYA',
    kindlyReplyTitle: 'Javob bering',
    kindlyReplyBody:
      'Taklifnomani yuborishimiz uchun shu yerga bosing\nva manzilingizni qoldiring. Rahmat!',
    celebrate: 'Siz bilan birga nishonlashni intiqlik bilan kutamiz!',
    goBack: '< ORQAGA',
    mailingLine1: 'Manzil',
    mailingLine2: 'Ma’lumotlari',
    fieldWhoLabel: 'Taklifnoma kimning nomiga yuborilsin?*',
    fieldAddressLabel: 'Pochta manzilingiz qanday?*',
    fieldNotesLabel: 'Manzil bo‘yicha qo‘shimcha izohingiz bormi?',
    submitLabel: 'Yuborish',
    submittingLabel: 'Yuborilmoqda…',
    submittedTitle: 'Rahmat!',
    submittedBody: 'Manzil ma’lumotlaringiz muvaffaqiyatli saqlandi.',
    previewSubmitNote: 'Oldindan ko‘rish rejimi — manzillarni yig‘ish uchun taklifnomani nashr qiling.',
    errorGeneric: 'Ma’lumotni yuborib bo‘lmadi. Qayta urinib ko‘ring.',
    errorRateLimited: 'Juda ko‘p urinish. Biroz kutib, qayta urinib ko‘ring.',
    musicMuteLabel: 'Musiqani to‘xtatish',
    musicUnmuteLabel: 'Musiqani yoqish',
  },
  ru: {
    overline: 'ДЛЯ ВАС ОСОБОЕ ПИСЬМО ОТ',
    tap: 'НАЖМИТЕ, ЧТОБЫ ОТКРЫТЬ',
    title: 'Save The Date',
    countdownTitle: 'Обратный отсчёт',
    daysLabel: 'ДНЕЙ',
    hoursLabel: 'ЧАСОВ',
    minutesLabel: 'МИНУТ',
    secondsLabel: 'СЕКУНД',
    kindlyReplyTitle: 'Подтвердите адрес',
    kindlyReplyBody:
      'Нажмите здесь и укажите ваш адрес в форме,\nчтобы мы отправили вам приглашение. Спасибо!',
    celebrate: 'С нетерпением ждём встречи на празднике!',
    goBack: '< НАЗАД',
    mailingLine1: 'Адрес',
    mailingLine2: 'Доставки',
    fieldWhoLabel: 'На чьё имя отправить приглашение?*',
    fieldAddressLabel: 'Ваш почтовый адрес?*',
    fieldNotesLabel: 'Есть ли дополнительные детали к вашему адресу?',
    submitLabel: 'Отправить',
    submittingLabel: 'Отправка…',
    submittedTitle: 'Спасибо!',
    submittedBody: 'Ваш адрес успешно сохранён.',
    previewSubmitNote: 'Режим предпросмотра — опубликуйте приглашение, чтобы собирать адреса гостей.',
    errorGeneric: 'Не удалось отправить данные. Попробуйте ещё раз.',
    errorRateLimited: 'Слишком много отправок. Подождите немного и попробуйте снова.',
    musicMuteLabel: 'Пауза',
    musicUnmuteLabel: 'Включить музыку',
  },
};

export function buildDefaultSaveTheDateData(
  locale: SaveTheDateLocale = 'uz',
): SaveTheDateData {
  return {
    locale,
    names: ['Aziza', 'Timur'],
    date: '2027-10-19T17:00:00+05:00',
    texts: { ...DEFAULT_SAVE_THE_DATE_TEXTS[locale] },
    photos: [...DEFAULT_SAVE_THE_DATE_PHOTOS],
  };
}
