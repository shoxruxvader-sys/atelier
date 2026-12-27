# Letters Atelier — Production Launch Checklist

Ushbu qo‘llanma **Letters Atelier** loyihasini ommaviy production muhitiga xavfsiz, tartibli va uzilishlarsiz chiqarish uchun bosqichma-bosqich nazorat ro‘yxatidir.

> **Muhim:** Production ma’lumotlar bazasida o‘zgartirish kiritishdan oldin zaxira nusxa (backup) oling va har bir bosqichni ketma-ket bajaring.

---

## 1. Custom domen ulash (Vercel DNS + SSL)

- [ ] **Vercel → Project Settings → Domains** bo‘limiga kiring va asosiy domeningizni qo‘shing (masalan, `lettersatelier.uz` hamda `www.lettersatelier.uz`).
- [ ] Asosiy (canonical) variantni tanlang (tavsiya: apex domen `lettersatelier.uz` asosiy bo‘lsin, `www.lettersatelier.uz` esa `308/301 Redirect` orqali asosiy domenga yo‘naltirilsin).
- [ ] Domen registratori (DNS paneli) da Vercel ko‘rsatgan yozuvlarni kiriting:
  - **Apex domen (`@`)**: `A` yozuvi → Vercel Domains oynasida ko‘rsatilgan IP manzil (odatda `76.76.21.21` yoki loyihaga berilgan yangi Vercel IP).
  - **`www` subdomeni**: `CNAME` yozuvi → Vercel ko‘rsatgan qiymat (odatda `cname.vercel-dns.com` yoki loyihaga xos `*.vercel-dns-017.com`).
- [ ] DNS tarqalishini kuting va Vercel’da holat **Valid Configuration** bo‘lganini tekshiring.
- [ ] **SSL (Let's Encrypt)** sertifikati avtomatik berilganini va `https://<domeningiz>/uz` hech qanday sertifikat ogohlantirishisiz ochilishini tasdiqlang.

---

## 2. Environment Variables (`NEXT_PUBLIC_APP_URL` va `NEXT_PUBLIC_CONTACT_EMAIL`)

Vercel → **Project Settings → Environment Variables** (Environment: **Production**) bo‘limida quyidagi o‘zgaruvchilarni kiriting yoki yangilang:

- [ ] `NEXT_PUBLIC_APP_URL=https://<sizning-domeningiz>`
  - Oxirida `/` belgisi bo‘lmasin (masalan, `https://lettersatelier.uz`).
  - Ushbu qiymat `robots.txt`, `sitemap.xml`, `canonical`, `hreflang` va JSON-LD strukturalangan ma’lumotlari uchun ishlatiladi (kiritilmasa `https://atelier-five-pearl.vercel.app` zaxira qiymati ishlaydi).
- [ ] `NEXT_PUBLIC_CONTACT_EMAIL=hello@<sizning-domeningiz>` (yoki `support@<sizning-domeningiz>`)
  - To‘ldirilganda `/uz/privacy`, `/en/privacy`, `/ru/privacy` hamda `/uz/terms`, `/en/terms`, `/ru/terms` sahifalarida `mailto:` aloqa havolasi ko‘rsatiladi.
  - Bo‘sh qoldirilsa hech qanday GitHub havolasi chiqmaydi — faqat neytral lokalizatsiya qilingan xabar ko‘rsatiladi.
- [ ] Asosiy production o‘zgaruvchilari ham to‘g‘ri kiritilganini qayta tekshiring:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `GUEST_SESSION_SECRET` (kamida 32 belgili tasodifiy sirli satr)
- [ ] `NEXT_PUBLIC_*` o‘zgaruvchilari build vaqtida ham ulanishi sababli, saqlagandan so‘ng Vercel’da **Redeploy** (cache’siz) bajaring.

---

## 3. Supabase Auth `Site URL` va `Redirect URLs`

Supabase Dashboard → **Authentication → URL Configuration** bo‘limini yangi domenga moslang:

- [ ] **Site URL**: `https://<sizning-domeningiz>` (masalan, `https://lettersatelier.uz`).
- [ ] **Redirect URLs** ro‘yxatiga barcha lokallar uchun parolni tiklash va kirish manzillarini qo‘shing:
  - `https://<sizning-domeningiz>/uz/auth/reset-password`
  - `https://<sizning-domeningiz>/en/auth/reset-password`
  - `https://<sizning-domeningiz>/ru/auth/reset-password`
  - `https://<sizning-domeningiz>/uz/auth/sign-in`
  - `https://<sizning-domeningiz>/en/auth/sign-in`
  - `https://<sizning-domeningiz>/ru/auth/sign-in`
- [ ] Eski `*.vercel.app` va keraksiz preview URL’lar faqat kerak bo‘lsa qoldirilsin; ishlatilmaydigan eski URL’larni olib tashlang.
- [ ] **Authentication → Email Templates** (`Confirm signup`, `Reset Password`) ichida havolalar to‘g‘ri ishlashini tekshiring.

---

## 4. Resend SMTP ulash va `Confirm email` ni qayta yoqish

Batafsil DNS va Supabase sozlash bosqichlari uchun alohida qo‘llanmaga qarang: **[`docs/smtp-resend-guide.md`](./smtp-resend-guide.md)**.

- [ ] Resend hisobida domeningizni tasdiqlang (`SPF`, `DKIM`, `DMARC` DNS yozuvlari **Verified** bo‘lsin).
- [ ] Supabase → **Project Settings → Authentication → SMTP Settings** bo‘limida **Enable Custom SMTP** ni yoqing:
  - Host: `smtp.resend.com`
  - Port: `465`
  - Username: `resend`
  - Password: `<Resend API Key>`
  - Sender email: `no-reply@<sizning-domeningiz>` (tasdiqlangan domen)
  - Sender name: `Letters Atelier`
- [ ] Supabase → **Authentication → Providers → Email** bo‘limida **`Confirm email`** ni qayta yoqing.
- [ ] End-to-end test:
  1. Yangi email bilan ro‘yxatdan o‘ting va tasdiqlash xati spam’ga tushmasdan yetib kelishini tekshiring.
  2. `/uz/auth/sign-in` sahifasida «Parolni unutdingizmi?» oqimini sinang, emaildagi havola `/uz/auth/reset-password` sahifasiga olib borishi va yangi parol saqlanishini tasdiqlang.

---

## 5. Production DB migratsiyasi (`0006_launch_rate_limits.sql`) va CSP `Report-Only` → `Enforce`

### 5.1. `0006_launch_rate_limits.sql` migratsiyasini ishga tushirish

- [ ] Lokal repodagi [`supabase/migrations/0006_launch_rate_limits.sql`](../supabase/migrations/0006_launch_rate_limits.sql) faylini ko‘zdan kechiring.
- [ ] Supabase Dashboard → **SQL Editor** (yoki `supabase db push`) orqali `0006_launch_rate_limits.sql` ni production bazada ishga tushiring.
- [ ] Migratsiya muvaffaqiyatli o‘tganini va RLS yoqilganini quyidagi **read-only** tekshiruv bilan tasdiqlang:

```sql
-- Read-only: api_rate_limits jadvali, RLS va consume_rate_limit RPC mavjudligini tekshirish
SELECT
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname = 'api_rate_limits';

SELECT proname, pg_get_function_identity_arguments(p.oid) AS args
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname = 'consume_rate_limit';
```

- [ ] Kutilayotgan natija: `rls_enabled = true` va `consume_rate_limit` funksiyasi mavjud.

### 5.2. Xavfsizlik sarlavhalari va CSP `Report-Only` → `Enforce` o‘tishi

- [ ] Deploy’dan keyin HTTP security header’larni tekshiring:
  ```bash
  curl -I https://<sizning-domeningiz>/uz
  ```
  Quyidagilar mavjud bo‘lishi kerak: `Content-Security-Policy-Report-Only`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Strict-Transport-Security`, `Permissions-Policy`.
- [ ] **24–72 soat kuzatuv davri**: Production’da barcha asosiy oqimlarni (bosh sahifa, `/create/*`, `/create/birthday`, rasm/audio yuklash, `/invitation`, `/tape`, `/l/[slug]`, `/admin`, `/auth/sign-in`, `/auth/reset-password`, Sentry va Vercel Analytics) Chrome DevTools Console’da tekshiring va CSP violation xabarlari chiqmayotganiga ishonch hosil qiling.
- [ ] Violation bo‘lmagach, `next.config.ts` da `Content-Security-Policy-Report-Only` sarlavha nomini `Content-Security-Policy` ga o‘zgartirib, yangi release qiling.

---

## 6. Google Search Console tasdiqlash va `sitemap.xml` ni qayta yuborish

- [ ] **Google Search Console** da yangi domeningiz uchun property yarating (Domain property — DNS `TXT` yozuvi eng qulay usul).
- [ ] Agar HTML meta-tag orqali tasdiqlasangiz, Google bergan tokenni Vercel’da `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` env var’iga kiriting va redeploy qiling (`src/app/[locale]/layout.tsx` avtomatik `<meta name="google-site-verification" ...>` chiqaradi).
- [ ] Quyidagi URL’larni brauzerda ochib, yangi domen bilan to‘g‘ri generatsiya bo‘layotganini tekshiring:
  - `https://<sizning-domeningiz>/robots.txt` (`Disallow: /*/l/`, `Disallow: /*/admin`, `Disallow: /*/create`, `Sitemap: https://<sizning-domeningiz>/sitemap.xml`)
  - `https://<sizning-domeningiz>/sitemap.xml` (faqat ommaviy sahifalar; `/l/`, `/create`, `/admin` umuman yo‘q)
- [ ] Search Console → **Sitemaps** bo‘limida `sitemap.xml` ni qayta yuboring.
- [ ] Maxfiylik tekshiruvi: biror test xat havolasini (`/uz/l/<slug>`) ochib sahifa manbasida `<meta name="robots" content="noindex, nofollow, nocache"/>` hamda o‘zbek/rus/ingliz tillarida to‘g‘ri OG sarlavhalar chiqayotganini tasdiqlang.

---

## 7. Sentry va Vercel Analytics faollashtirish (env vars)

Har ikkala vosita env var’lar bo‘sh bo‘lganda mutlaqo o‘chiq turadi (ortiqcha tarmoq so‘rovi va xatolarsiz). Production’da yoqish uchun:

- [ ] **Sentry** loyihasini yarating (Next.js platformasi) va Vercel Production Environment Variables’ga qo‘shing:
  - `SENTRY_DSN=https://<key>@<org>.ingest.sentry.io/<project-id>` (yoki `ingest.de.sentry.io`)
  - `NEXT_PUBLIC_SENTRY_DSN=https://<key>@<org>.ingest.sentry.io/<project-id>`
- [ ] **Vercel Analytics**:
  - Vercel Dashboard → Project → **Analytics** bo‘limida Web Analytics’ni yoqing.
  - Vercel Production Environment Variables’ga qo‘shing:
    - `NEXT_PUBLIC_VERCEL_ANALYTICS_ENABLED=true`
- [ ] Redeploy qiling va maxfiylik filtrini tekshiring:
  - `src/lib/monitoring/sanitize.ts` orqali xat matni (`body`, `message`, `wishText`), parollar, cookie/Authorization header’lar va `/l/<slug>` manzillari (`/l/[redacted]`) avtomatik tozalanadi.
  - Biror `/uz/l/<test-slug>` sahifasini ochib Vercel Analytics hamda Sentry’da haqiqiy slug yoki xat matni ko‘rinmayotganini tekshiring.

---

## 8. Zaxira nusxalar (Backups) va Supabase Free-tier 7 kunlik faolsizlik pause muammosi

Supabase Free rejasida 7 kun davomida faollik bo‘lmasa baza avtomatik **pause** holatiga tushadi va avtomatik kunlik backup mavjud bo‘lmaydi.

- [ ] **Eng ishonchli production yechim**: Foydalanuvchilar soni oshishi bilan Supabase **Pro** rejasiga o‘ting (7 kunlik pause yo‘q, Daily Backups va Point-in-Time Recovery mavjud).
- [ ] **Free-tier davridagi majburiy profilaktika**:
  - Har 3–5 kunda (yoki kunlik) ma’lumotlar bazasidan xavfsiz read-only o‘qiydigan public sahifaga (masalan, `GET https://<sizning-domeningiz>/uz/collections`) tashqi uptime monitor (masalan, UptimeRobot, Better Stack yoki GitHub Actions `schedule` cron) sozlang.
  - Monitor ogohlantirishlarini (email/Telegram) yoqib qo‘ying.
- [ ] **Muntazam qo‘lda backup**:
  - Haftalik ravishda Supabase CLI orqali schema va ma’lumotlar zaxirasini oling:
    ```bash
    supabase db dump --db-url "$SUPABASE_DB_URL" -f backup-schema-$(date +%F).sql
    supabase db dump --db-url "$SUPABASE_DB_URL" --data-only -f backup-data-$(date +%F).sql
    ```
  - Backup fayllarini xavfsiz shifrlangan joyda saqlang — **hech qachon Git repoga commit qilmang**.
  - Private Storage bucket (`birthday-letter-photos` hamda foydalanuvchi media fayllari) hajmini Supabase → **Storage** bo‘limida nazorat qiling.

---

## 9. ~102 ta test qoralamalarini (drafts) qo‘lda tozalashdan oldin tekshirish (READ-ONLY SQL)

> **QAT’IY XAVFSIZLIK QOIDASI:** Hech qachon ma’lumotlarni avtomatik o‘chiruvchi skript ishga tushirmang. Avval quyidagi **faqat o‘qish (`SELECT`)** so‘rovlari bilan production bazadagi qoralamalarni ko‘zdan kechiring, haqiqiy foydalanuvchilar xatlari ajratilganiga ishonch hosil qiling, backup oling va faqat shundan so‘ng qo‘lda tozalang.

### 9.1. Umumiy holatni ko‘rish (Read-only)

```sql
-- 1) creations jadvalida status va egasi (authenticated vs guest) bo'yicha taqsimot
SELECT
  status,
  (owner_id IS NULL) AS is_guest,
  COUNT(*) AS total_count,
  MIN(created_at) AS oldest_at,
  MAX(updated_at) AS latest_at
FROM public.creations
GROUP BY status, (owner_id IS NULL)
ORDER BY status, is_guest;
```

### 9.2. Mehmon va test qoralamalarini tekshirish (Read-only — xat matnisiz)

```sql
-- 2) Draft holatidagi mehmon yozuvlari va bog'liq link/media/birthday yozuvlari
SELECT
  c.id,
  c.status,
  c.locale,
  c.title,
  c.created_at,
  c.updated_at,
  (sl.id IS NOT NULL) AS has_share_link,
  sl.revoked_at,
  (bl.id IS NOT NULL) AS has_birthday_letter,
  COUNT(DISTINCT cm.id) AS creation_media_count,
  COUNT(DISTINCT lp.id) AS birthday_photo_count
FROM public.creations c
LEFT JOIN public.share_links sl ON sl.creation_id = c.id
LEFT JOIN public.birthday_letters bl ON bl.creation_id = c.id
LEFT JOIN public.creation_media cm ON cm.creation_id = c.id
LEFT JOIN public.letter_photos lp ON lp.letter_id = bl.id
WHERE c.status = 'draft'
  AND c.owner_id IS NULL
GROUP BY c.id, sl.id, sl.revoked_at, bl.id
ORDER BY c.created_at ASC
LIMIT 200;
```

### 9.3. Bog‘liq Storage fayllari ro‘yxatini ko‘rish (Read-only)

```sql
-- 3) Draft mehmon xatlariga tegishli Storage yo'llari (o'chirishdan oldin Storage cleanup rejasi uchun)
SELECT
  'creation_media' AS source_table,
  cm.creation_id,
  cm.storage_path,
  cm.mime_type,
  cm.size_bytes,
  cm.created_at
FROM public.creation_media cm
JOIN public.creations c ON c.id = cm.creation_id
WHERE c.status = 'draft'
  AND c.owner_id IS NULL

UNION ALL

SELECT
  'letter_photos' AS source_table,
  bl.creation_id,
  lp.storage_path,
  lp.mime_type,
  lp.size_bytes,
  lp.created_at
FROM public.letter_photos lp
JOIN public.birthday_letters bl ON bl.id = lp.letter_id
WHERE bl.status = 'draft'
  AND bl.owner_id IS NULL
ORDER BY created_at ASC;
```

### 9.4. Qo‘lda xavfsiz tozalash tartibi

- [ ] **1-qadam**: Yuqoridagi 3 ta `SELECT` natijasini CSV sifatida yuklab olib ko‘zdan kechiring.
- [ ] **2-qadam**: `owner_id IS NOT NULL` (ro‘yxatdan o‘tgan foydalanuvchilar) hamda `status = 'published'` (faol ulashilgan xatlar) yozuvlariga **mutlaqo tegmang**.
- [ ] **3-qadam**: Tozalashdan oldin 8-bo‘limdagi `supabase db dump` bilan to‘liq zaxira nusxa oling.
- [ ] **4-qadam**: Agar `9.3` so‘rovida Storage fayllari chiqsa, avval tegishli bucket’dagi (`birthday-letter-photos` / media bucket) faqat tasdiqlangan test fayllarini Supabase Storage orqali o‘chiring (DB `ON DELETE CASCADE` Storage fayllarini avtomatik o‘chirmaydi).
- [ ] **5-qadam**: DB’dagi tasdiqlangan test qoralamalarini `BEGIN;` tranzaksiyasi ichida aniq sana chegarasi (`created_at < '<launch-date>'`) va `status = 'draft' AND owner_id IS NULL` sharti bilan tekshirib (`DELETE ... RETURNING id`), avval sonini solishtirib, faqat to‘g‘ri bo‘lganda `COMMIT;` qiling (shubha bo‘lsa `ROLLBACK;`).

---

## Yakuniy Launch Go / No-Go tekshiruvi

- [ ] Yangi domenda barcha 3 til (`/uz`, `/en`, `/ru`) 200 OK bilan ochiladi.
- [ ] Mehmon xat yaratish, nashr qilish, parol bilan yopish va `/l/[slug]` orqali ochish muammosiz ishlaydi.
- [ ] `/l/[slug]` sahifasida `noindex, nofollow` hamda tanlangan tilda OG preview chiqadi.
- [ ] `/privacy` va `/terms` sahifalarida rasmiy `mailto:` email ko‘rinadi (GitHub havolasi yo‘q).
- [ ] Ro‘yxatdan o‘tish (`Confirm email`) va parolni tiklash (`/auth/reset-password`) Resend SMTP orqali ishlaydi.
- [ ] `/admin` sahifasi faqat admin rollariga ochiq, oddiy foydalanuvchilarga yopiq.
- [ ] `0006_launch_rate_limits.sql` migratsiyasi o‘tgan, security header’lar faol, Sentry va Vercel Analytics ishlamoqda.
