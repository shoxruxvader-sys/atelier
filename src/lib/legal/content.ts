import type { AppLocale } from '@/i18n/routing';

export interface LegalSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalDocumentCopy {
  eyebrow: string;
  title: string;
  subtitle: string;
  updatedLabel: string;
  updatedDate: string;
  backHomeLabel: string;
  otherDocLabel: string;
  contactTitle: string;
  contactBodyWithEmail: string;
  contactBodyFallback: string;
  sections: LegalSection[];
}

export const PRIVACY_POLICY: Record<AppLocale, LegalDocumentCopy> = {
  uz: {
    eyebrow: 'Huquqiy ma’lumot',
    title: 'Maxfiylik siyosati',
    subtitle:
      'Letters Atelier sizning shaxsiy xatlaringiz, suratlaringiz va ma’lumotlaringizni qanday yig‘ishi, saqlashi va himoya qilishini tushuntiradi.',
    updatedLabel: 'Oxirgi yangilanish',
    updatedDate: '27-dekabr, 2026',
    backHomeLabel: 'Bosh sahifaga qaytish',
    otherDocLabel: 'Foydalanish shartlari',
    contactTitle: 'Aloqa va ma’lumotlar bo‘yicha murojaat',
    contactBodyWithEmail:
      'Shaxsiy ma’lumotlaringizni o‘chirish yoki maxfiylik bo‘yicha savollar uchun quyidagi elektron manzilga murojaat qiling:',
    contactBodyFallback:
      'Rasmiy aloqa elektron pochta manzili loyiha rasmiy domenida e’lon qilinadi. Ma’lumotlaringizni istalgan vaqtda «Xatlarim» bo‘limidan o‘chirishingiz yoki sayt administratori orqali murojaat qilishingiz mumkin.',
    sections: [
      {
        heading: '1. Qanday ma’lumotlar yig‘iladi',
        paragraphs: [
          'Saytdan foydalanish uchun ro‘yxatdan o‘tish majburiy emas. Siz xat yaratishda o‘zingiz kiritgan ma’lumotlargina saqlanadi:',
        ],
        bullets: [
          'Xat sarlavhasi, matni, oluvchi va yuboruvchi ismlari, tug‘ilgan kun sanasi hamda oluvchining javob xatlari;',
          'Siz yuklagan xotira suratlari (Tug‘ilgan kun foto-xati) yoki ixtiyoriy audio fayllar / HTTPS havolalar;',
          'Agar hisob ochsangiz — elektron pochta manzilingiz (Supabase Auth orqali);',
          'Mehmon sessiyasi va parolni tasdiqlash uchun texnik cookie fayllar.',
        ],
      },
      {
        heading: '2. Xatlar va suratlar qanday himoyalanadi',
        paragraphs: [
          'Shaxsiy xatlar va foto-hikoyalar ommaviy katalogda chiqmaydi hamda robots.txt va noindex meta-teglari orqali qidiruv tizimlaridan (Google va boshqalardan) yopilgan.',
        ],
        bullets: [
          'Tug‘ilgan kun suratlari yopiq (private) saqlash omborida turadi va faqat vaqtinchalik (5 daqiqalik) imzolangan havola orqali ko‘rsatiladi;',
          'Xatga qo‘yilgan parollar ochiq holda saqlanmaydi — kriptografik scrypt usuli bilan xeshlanadi va ketma-ket noto‘g‘ri urinishlardan cheklov (rate-limit) bilan himoyalanadi.',
        ],
      },
      {
        heading: '3. Cookie fayllar va brauzer xotirasi',
        paragraphs: [
          'Letters Atelier uchinchi tomon reklama trekerlaridan foydalanmaydi. Faqat sayt ishlashi uchun zarur texnik cookie va localStorage ishlatiladi:',
        ],
        bullets: [
          'Mehmon qoralamalariga egalikni saqlash uchun himoyalangan httpOnly cookie;',
          'Hisobga kirish sessiyasi va parolli xatni ochish tasdig‘i uchun cookie;',
          'Tanlangan mavzu (Fil suyagi / Baxmal) va pleylistdagi sevimli kuylar uchun brauzer localStorage xotirasi.',
        ],
      },
      {
        heading: '4. Tashqi xizmat ko‘rsatuvchilar',
        paragraphs: [
          'Sayt ishlashi uchun quyidagi texnik infratuzilma xizmatlaridan foydalaniladi: Vercel (veb-xosting), Supabase (ma’lumotlar bazasi, autentifikatsiya va yopiq media saqlash) hamda Google Fonts (shriftlarni yuklash).',
        ],
      },
      {
        heading: '5. Ma’lumotlaringizni boshqarish va o‘chirish',
        paragraphs: [
          'Siz istalgan vaqtda «Xatlarim» yoki «Tug‘ilgan kun studiyasi» bo‘limidan xatingizni nashrdan olishingiz yoki butunlay o‘chirishingiz mumkin. Tug‘ilgan kun xati o‘chirilganda uning ma’lumotlar bazasidagi yozuvlari ham, yopiq ombordagi barcha suratlari ham o‘chiriladi.',
        ],
      },
    ],
  },
  en: {
    eyebrow: 'Legal',
    title: 'Privacy Policy',
    subtitle:
      'Explains what data Letters Atelier collects, how your private letters and photos are protected, and how you can delete them at any time.',
    updatedLabel: 'Last updated',
    updatedDate: 'December 27, 2026',
    backHomeLabel: 'Back to Home',
    otherDocLabel: 'Terms of Service',
    contactTitle: 'Contact & Data Requests',
    contactBodyWithEmail:
      'For privacy questions, data deletion requests, or support inquiries, please contact us at:',
    contactBodyFallback:
      'An official contact email address will be published on this page once the official domain is active. You may delete your letters at any time from My Letters or reach out via the site administrator.',
    sections: [
      {
        heading: '1. Information We Collect',
        paragraphs: [
          'No account is required to start crafting a letter. We only store the content you explicitly submit:',
        ],
        bullets: [
          'Letter titles, messages, recipient and sender names, optional birthday dates, and recipient replies;',
          'Photos uploaded for Birthday photo-stories and optional audio files or HTTPS music links;',
          'Your email address if you choose to sign in or register an account (via Supabase Auth);',
          'Essential technical session identifiers required to keep your guest drafts and unlock protected letters.',
        ],
      },
      {
        heading: '2. How Your Letters & Photos Are Protected',
        paragraphs: [
          'Private shared letters are never listed in public directories and are excluded from search engines via robots.txt and noindex meta tags.',
        ],
        bullets: [
          'Birthday story photos are stored in a private storage bucket with no public read access and are served only through short-lived (5-minute) signed URLs;',
          'Optional letter passcodes are hashed with scrypt (never stored in plain text) and protected with failed-attempt rate limiting.',
        ],
      },
      {
        heading: '3. Cookies & Local Storage',
        paragraphs: [
          'Letters Atelier does not use third-party advertising trackers. We use only strictly necessary storage for core functionality:',
        ],
        bullets: [
          'HttpOnly session cookies for guest draft ownership, authenticated accounts, and passcode unlock tokens;',
          'Browser localStorage for visual theme preference (Ivory / Velvet) and favorite playlist tracks.',
        ],
      },
      {
        heading: '4. Infrastructure & Service Providers',
        paragraphs: [
          'To deliver the application reliably, we rely on Vercel (web hosting), Supabase (database, authentication, and private file storage), and Google Fonts (typography delivery).',
        ],
      },
      {
        heading: '5. Your Control & Data Deletion',
        paragraphs: [
          'You may unpublish or permanently delete your letters at any time from My letters or the Birthday Studio. Deleting a birthday story permanently removes both its database records and all uploaded photos from private storage.',
        ],
      },
    ],
  },
  ru: {
    eyebrow: 'Правовая информация',
    title: 'Политика конфиденциальности',
    subtitle:
      'Объясняет, какие данные обрабатывает Letters Atelier, как защищаются ваши личные письма и фотографии и как их можно удалить.',
    updatedLabel: 'Последнее обновление',
    updatedDate: '27 декабря 2026',
    backHomeLabel: 'Вернуться на главную',
    otherDocLabel: 'Условия использования',
    contactTitle: 'Контакты и запросы по данным',
    contactBodyWithEmail:
      'По вопросам конфиденциальности или удаления данных свяжитесь с нами по электронной почте:',
    contactBodyFallback:
      'Официальный адрес электронной почты для обращений будет опубликован на этой странице после подключения основного домена. Вы можете удалить свои письма в любое время в разделе «Мои письма» или обратиться к администратору сайта.',
    sections: [
      {
        heading: '1. Какие данные мы собираем',
        paragraphs: [
          'Регистрация не обязательна. Мы сохраняем только те данные, которые вы сами вводите при создании письма:',
        ],
        bullets: [
          'Заголовки и текст писем, имена отправителя и получателя, дату дня рождения и ответы получателя;',
          'Фотографии, загруженные для фото-историй ко дню рождения, и прикреплённые аудиофайлы или HTTPS-ссылки;',
          'Адрес электронной почты, если вы решили создать аккаунт (через Supabase Auth);',
          'Технические файлы cookie для сохранения гостевых черновиков и доступа к защищённым письмам.',
        ],
      },
      {
        heading: '2. Как защищены письма и фотографии',
        paragraphs: [
          'Личные ссылки на письма не публикуются в общих каталогах и закрыты от индексации поисковыми системами через robots.txt и метатеги noindex.',
        ],
        bullets: [
          'Фотографии историй ко дню рождения хранятся в приватном хранилище без публичного доступа и выдаются только по краткосрочным (5 минут) подписанным ссылкам;',
          'Пароли к письмам не хранятся в открытом виде — они хешируются алгоритмом scrypt и защищены ограничением числа попыток ввода.',
        ],
      },
      {
        heading: '3. Файлы cookie и локальное хранилище',
        paragraphs: [
          'Letters Atelier не использует сторонние рекламные трекеры. Применяются только технические данные, необходимые для работы сервиса:',
        ],
        bullets: [
          'Защищённые httpOnly cookie для гостевых черновиков, сессии аккаунта и подтверждения пароля;',
          'Локальное хранилище браузера (localStorage) для выбранной темы оформления и избранных мелодий.',
        ],
      },
      {
        heading: '4. Технические провайдеры',
        paragraphs: [
          'Для работы сайта используются сервисы Vercel (хостинг), Supabase (база данных, аутентификация и приватное хранилище файлов) и Google Fonts (шрифты).',
        ],
      },
      {
        heading: '5. Управление и удаление данных',
        paragraphs: [
          'Вы можете в любой момент снять письмо с публикации или полностью удалить его в разделе «Мои письма» либо в студии дня рождения. При удалении истории удаляются как записи в базе данных, так и все загруженные фотографии из хранилища.',
        ],
      },
    ],
  },
};

export const TERMS_OF_SERVICE: Record<AppLocale, LegalDocumentCopy> = {
  uz: {
    eyebrow: 'Huquqiy ma’lumot',
    title: 'Foydalanish shartlari',
    subtitle:
      'Letters Atelier xizmatidan foydalanish, mualliflik huquqi va yuklanadigan kontent bo‘yicha asosiy qoidalar.',
    updatedLabel: 'Oxirgi yangilanish',
    updatedDate: '27-dekabr, 2026',
    backHomeLabel: 'Bosh sahifaga qaytish',
    otherDocLabel: 'Maxfiylik siyosati',
    contactTitle: 'Shikoyatlar va mualliflik huquqi (DMCA)',
    contactBodyWithEmail:
      'Mualliflik huquqi buzilishi yoki noqonuniy kontentni olib tashlash bo‘yicha murojaatlar uchun:',
    contactBodyFallback:
      'Mualliflik huquqi va shikoyatlar bo‘yicha rasmiy elektron pochta manzili loyiha rasmiy domenida e’lon qilinadi. Zarurat tug‘ilganda sayt administratori orqali murojaat qilishingiz mumkin.',
    sections: [
      {
        heading: '1. Xizmat haqida',
        paragraphs: [
          'Letters Atelier — shaxsiy raqamli xatlar, tug‘ilgan kun foto-hikoyalari va elektron taklifnomalar yaratish uchun mo‘ljallangan bepul veb-xizmat. Saytdan foydalanish orqali siz ushbu shartlarga rozilik bildirasiz.',
        ],
      },
      {
        heading: '2. Foydalanuvchi kontenti va mualliflik huquqi',
        paragraphs: [
          'Siz yaratgan xat matnlari, suratlar va audio fayllarga bo‘lgan huquq sizda qoladi. Shu bilan birga, siz quyidagilarni tasdiqlaysiz:',
        ],
        bullets: [
          'Yuklayotgan barcha surat va audio fayllardan (MP3/M4A/WAV) foydalanish uchun qonuniy huquq yoki ruxsatga egasiz;',
          'Mualliflik huquqi bilan himoyalangan musiqani ruxsatsiz yuklamaysiz;',
          'Noqonuniy, haqoratli, zararli, shaxsiy hayot daxlsizligini buzadigan yoki firibgarlik kontentini joylashtirmaysiz.',
        ],
      },
      {
        heading: '3. Maxfiy havolalar va parollar',
        paragraphs: [
          'Parol qo‘yilmagan xat havolasiga ega har qanday shaxs uni ko‘rishi mumkin. Shaxsiy yoki nozik ma’lumotlar uchun xatni nashr qilishda parol o‘rnatish tavsiya etiladi. Havolani kim bilan ulashish uchun foydalanuvchi o‘zi mas’uldir.',
        ],
      },
      {
        heading: '4. Kontentni olib tashlash (Shikoyat / DMCA)',
        paragraphs: [
          'Agar sizning mualliflik huquqingiz yoki shaxsiy huquqlaringiz buzilgan deb hisoblasangiz, tegishli havola va asos bilan murojaat qiling — asosli so‘rovlar tekshirilib, kontent tezkor ravishda olib tashlanadi.',
        ],
      },
      {
        heading: '5. Xizmat kafolati va mas’uliyat chegarasi',
        paragraphs: [
          'Xizmat «bor holicha» (as is) taqdim etiladi. Muhim surat va matnlaringizning yagona zaxira nusxasi sifatida faqat ushbu saytga tayanmaslik tavsiya etiladi. Qoidabuzarlik aniqlanganda xat havolasi oldindan ogohlantirishsiz o‘chirilishi mumkin.',
        ],
      },
    ],
  },
  en: {
    eyebrow: 'Legal',
    title: 'Terms of Service',
    subtitle:
      'Core rules covering use of Letters Atelier, user-uploaded photos and audio, copyright compliance, and content removal.',
    updatedLabel: 'Last updated',
    updatedDate: 'December 27, 2026',
    backHomeLabel: 'Back to Home',
    otherDocLabel: 'Privacy Policy',
    contactTitle: 'Abuse Reports & Copyright (DMCA) Takedowns',
    contactBodyWithEmail:
      'To report copyright infringement or request removal of unlawful content, please contact:',
    contactBodyFallback:
      'An official contact email address for copyright notices and abuse reports will be published on the official domain. In the meantime, inquiries may be directed to the site administrator.',
    sections: [
      {
        heading: '1. About the Service',
        paragraphs: [
          'Letters Atelier provides a web tool for crafting personal digital letters, birthday photo-stories, and digital invitations. By accessing or using the site, you agree to these Terms.',
        ],
      },
      {
        heading: '2. User Content & Copyright Responsibility',
        paragraphs: [
          'You retain ownership of the text, photos, and audio you upload. By uploading or publishing content, you confirm that:',
        ],
        bullets: [
          'You own or hold all necessary rights and permissions for every photo, audio file, or external link you attach;',
          'You will not upload copyrighted music or media without authorization;',
          'You will not publish unlawful, abusive, harassing, defamatory, malicious, or privacy-violating material.',
        ],
      },
      {
        heading: '3. Private Share Links & Passcodes',
        paragraphs: [
          'Anyone possessing an unprotected share URL can view that published letter. For private photos or sensitive messages, enable passcode protection before sharing. You are responsible for whom you share your links and passcodes with.',
        ],
      },
      {
        heading: '4. Content Removal & Copyright Takedown',
        paragraphs: [
          'We respect intellectual property and personal privacy rights. If you believe content hosted on Letters Atelier infringes your copyright or violates applicable law, please send the link and details via the contact channel below for prompt review and removal.',
        ],
      },
      {
        heading: '5. Availability & Disclaimer',
        paragraphs: [
          'Letters Atelier is provided on an "as is" and "as available" basis without warranties of uninterrupted availability. Please keep personal backups of important photos and messages. We reserve the right to remove content or links that violate these Terms.',
        ],
      },
    ],
  },
  ru: {
    eyebrow: 'Правовая информация',
    title: 'Условия использования',
    subtitle:
      'Основные правила использования Letters Atelier, авторских прав на загружаемые файлы и удаления контента.',
    updatedLabel: 'Последнее обновление',
    updatedDate: '27 декабря 2026',
    backHomeLabel: 'Вернуться на главную',
    otherDocLabel: 'Политика конфиденциальности',
    contactTitle: 'Жалобы и авторские права (DMCA)',
    contactBodyWithEmail:
      'Для сообщений о нарушении авторских прав или удаления неправомерного контента пишите на:',
    contactBodyFallback:
      'Официальный адрес электронной почты для обращений по авторским правам и жалобам будет опубликован на официальном домене. При необходимости вы можете связаться с администратором сайта.',
    sections: [
      {
        heading: '1. О сервисе',
        paragraphs: [
          'Letters Atelier — веб-сервис для создания личных цифровых писем, фото-историй ко дню рождения и электронных приглашений. Используя сайт, вы соглашаетесь с настоящими Условиями.',
        ],
      },
      {
        heading: '2. Контент пользователей и авторские права',
        paragraphs: [
          'Права на тексты, фотографии и аудиофайлы, которые вы загружаете, остаются за вами. Загружая материалы, вы подтверждаете, что:',
        ],
        bullets: [
          'Обладаете необходимыми правами или разрешением на использование всех прикреплённых фото, аудиофайлов и ссылок;',
          'Не загружаете защищённую авторским правом музыку без разрешения правообладателя;',
          'Не размещаете незаконный, оскорбительный, вредоносный или нарушающий чужую приватность контент.',
        ],
      },
      {
        heading: '3. Приватные ссылки и пароли',
        paragraphs: [
          'Любой, у кого есть незащищённая ссылка на опубликованное письмо, может открыть его. Для личных фотографий и конфиденциальных сообщений рекомендуем устанавливать пароль. Вы сами отвечаете за передачу ссылки и пароля получателю.',
        ],
      },
      {
        heading: '4. Удаление контента и обращения правообладателей',
        paragraphs: [
          'Если вы считаете, что размещённые на сайте материалы нарушают ваши авторские права или закон, направьте ссылку и описание обращения через контакты ниже — обоснованные запросы обрабатываются оперативно.',
        ],
      },
      {
        heading: '5. Ограничение ответственности',
        paragraphs: [
          'Сервис предоставляется «как есть» (as is). Пожалуйста, храните личные резервные копии важных фотографий и текстов. Администрация оставляет за собой право удалять материалы, нарушающие данные Условия.',
        ],
      },
    ],
  },
};
