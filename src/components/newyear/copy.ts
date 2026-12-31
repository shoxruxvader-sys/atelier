export type NewYearLocale = 'uz' | 'ru' | 'en';

export interface NewYearCopy {
  /** Screen A: Locked / Waiting */
  lockedTitle: string;
  countdownDayUnit: string;
  countdownHourLabel: string;
  countdownMinuteLabel: string;
  countdownSecondLabel: string;
  countdownAria: string;
  hintLocked: string;
  hintReady: string;
  statusUnlocking: string;
  statusError: string;
  retryButton: string;
  sealButtonAriaLocked: string;
  sealButtonAriaReady: string;
  skipAnimationHint: string;

  /** Screen C: Greeting */
  dearPrefix: string;
  happyNewYearLine: string;
  blessedWord: string;
  fromLabel: string;
  scrollDownAria: string;

  /** Screen D: Letter body */
  defaultHeading: string;
  audioPlay: string;
  audioPause: string;
  audioLabel: string;

  /** Photo screen */
  photoAlt: string;

  /** Screen E: Closing */
  defaultClosingLine: string;
  closingBigScript: string;
  replayButton: string;
  createOwnButton: string;
}

export const NEW_YEAR_COPY: Record<NewYearLocale, NewYearCopy> = {
  uz: {
    lockedTitle: 'Sizga yarim tunda ochiladigan xat bor',
    countdownDayUnit: 'k',
    countdownHourLabel: 'soat',
    countdownMinuteLabel: 'daqiqa',
    countdownSecondLabel: 'soniya',
    countdownAria: 'Xat ochilishigacha qolgan vaqt',
    hintLocked: 'Muhr 00:00 da ochiladi',
    hintReady: 'Ochish uchun bosing',
    statusUnlocking: 'Ochilmoqda…',
    statusError: 'Xatolik yuz berdi',
    retryButton: 'Qayta urinish',
    sealButtonAriaLocked: 'Muhr hali yopiq. Yarim tunda ochiladi.',
    sealButtonAriaReady: 'Muhrni buzib xatni ochish',
    skipAnimationHint: "O'tkazib yuborish uchun bosing",

    dearPrefix: 'Qadrli',
    happyNewYearLine: 'Yangi yilingiz',
    blessedWord: 'MUBORAK',
    fromLabel: 'Kimdan',
    scrollDownAria: 'Pastga aylantirish',

    defaultHeading: 'Yangi yil tilagi',
    audioPlay: 'Tinglash',
    audioPause: "To'xtatish",
    audioLabel: 'Ovozli xabar',

    photoAlt: 'Yangi yil xatiga ilova qilingan surat',

    defaultClosingLine: 'Har bir kuningiz mehr va nurga to‘lsin',
    closingBigScript: "Baxtli bo'ling",
    replayButton: "Qayta ko'rish",
    createOwnButton: 'Men ham xat yozaman',
  },
  ru: {
    lockedTitle: 'Вам письмо, которое откроется в полночь',
    countdownDayUnit: 'д',
    countdownHourLabel: 'ч',
    countdownMinuteLabel: 'мин',
    countdownSecondLabel: 'сек',
    countdownAria: 'Время до открытия письма',
    hintLocked: 'Печать откроется в 00:00',
    hintReady: 'Нажмите, чтобы открыть',
    statusUnlocking: 'Открывается…',
    statusError: 'Не удалось открыть',
    retryButton: 'Повторить',
    sealButtonAriaLocked: 'Печать ещё закрыта. Откроется в полночь.',
    sealButtonAriaReady: 'Сломать печать и открыть письмо',
    skipAnimationHint: 'Нажмите, чтобы пропустить',

    dearPrefix: 'Дорогой(-ая)',
    happyNewYearLine: 'С Новым годом',
    blessedWord: 'ПОЗДРАВЛЯЮ',
    fromLabel: 'От кого',
    scrollDownAria: 'Листайте вниз',

    defaultHeading: 'Новогоднее пожелание',
    audioPlay: 'Слушать',
    audioPause: 'Пауза',
    audioLabel: 'Голосовое сообщение',

    photoAlt: 'Фотография к новогоднему письму',

    defaultClosingLine: 'Пусть каждый день будет наполнен теплом и светом',
    closingBigScript: 'Будьте счастливы',
    replayButton: 'Смотреть снова',
    createOwnButton: 'Я тоже напишу письмо',
  },
  en: {
    lockedTitle: 'A midnight letter is waiting for you',
    countdownDayUnit: 'd',
    countdownHourLabel: 'hrs',
    countdownMinuteLabel: 'min',
    countdownSecondLabel: 'sec',
    countdownAria: 'Time remaining until letter unlocks',
    hintLocked: 'The seal breaks at 00:00',
    hintReady: 'Tap to open',
    statusUnlocking: 'Opening…',
    statusError: 'Could not open',
    retryButton: 'Try again',
    sealButtonAriaLocked: 'The seal is locked until midnight.',
    sealButtonAriaReady: 'Break the seal and open the letter',
    skipAnimationHint: 'Tap to skip',

    dearPrefix: 'Dear',
    happyNewYearLine: 'Happy New Year',
    blessedWord: 'CHEERS',
    fromLabel: 'From',
    scrollDownAria: 'Scroll down',

    defaultHeading: 'A New Year Wish',
    audioPlay: 'Listen',
    audioPause: 'Pause',
    audioLabel: 'Voice message',

    photoAlt: 'Attached New Year letter photo',

    defaultClosingLine: 'May every day be filled with warmth and light',
    closingBigScript: 'Be happy',
    replayButton: 'Watch again',
    createOwnButton: 'Write a letter too',
  },
};
