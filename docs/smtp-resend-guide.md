# Resend Custom SMTP va Supabase Auth sozlash qo‘llanmasi

Supabase’ning standart (built-in) pochta xizmati faqat ishlab chiqish uchun mo‘ljallangan (soatiga ~2–4 ta xat chegarasi bor va spamga tushish ehtimoli yuqori). Production muhitida parolni tiklash (`Reset Password`) va elektron pochtani tasdiqlash (`Confirm email`) ishonchli ishlashi uchun **Resend Custom SMTP** ulanadi.

> **Muhim:** Resend API kaliti faqat Supabase Dashboard’ga kiritiladi. Uni git repozitoriyga yoki Next.js `.env` fayllariga qo‘shish shart emas.

---

## 1-qadam. Resend’da domenni qo‘shish va DNS yozuvlarini tasdiqlash

1. [resend.com](https://resend.com) hisobiga kiring va **Domains** -> **Add Domain** tugmasini bosing.
2. Yuboruvchi domenni kiriting (masalan: `atelier.uz` yoki asosiy domendan ajratish uchun `mail.atelier.uz` subdomeni tavsiya etiladi) va yaqin regionni (masalan, `eu-west-1`) tanlang.
3. Domen DNS boshqaruv panelida (Cloudflare, Namecheap va h.k.) Resend ko‘rsatgan quyidagi DNS yozuvlarini kiriting:

| Yozuv | Type | Host / Name | Value (namuna — Resend panelidan aynan nusxalang) |
| :--- | :--- | :--- | :--- |
| **DKIM** | `TXT` | `resend._domainkey` (yoki `resend._domainkey.mail`) | `p=MIGfMA0GCSqGSIb3DQEBAQUAA4...` |
| **SPF (MX)** | `MX` | `send` (yoki `send.mail`) | `feedback-smtp.<region>.amazonses.com` (Priority: `10`) |
| **SPF (TXT)** | `TXT` | `send` (yoki `send.mail`) | `v=spf1 include:amazonses.com ~all` |
| **DMARC** | `TXT` | `_dmarc` | `v=DMARC1; p=none; rua=mailto:dmarc@<domeningiz>` |

> Cloudflare’da DNS yozuvlarini qo‘shganda Proxy holatini **DNS only** (kulrang bulut) qilib qoldiring. Barqaror ishlagach, DMARC siyosatini `p=quarantine;` yoki `p=reject;` ga kuchaytirish tavsiya etiladi.

4. Resend panelida **Verify DNS Records** tugmasini bosing va domen holati **`Verified`** bo‘lishini kuting (odatda 2–15 daqiqa).

---

## 2-qadam. Resend API Key yaratish

1. Resend panelida **API Keys** -> **Create API Key** bo‘limini oching.
2. Parametrlarni kiriting:
   - **Name**: `atelier-supabase-smtp`
   - **Permission**: `Sending access` *(minimal ruxsat — faqat xat yuborish uchun)*
   - **Domain**: 1-qadamda tasdiqlangan domeningiz
3. **Add** tugmasini bosing va `re_...` bilan boshlanadigan API kalitni xavfsiz joyga nusxalab oling (faqat bir marta ko‘rsatiladi).

---

## 3-qadam. Supabase’da Custom SMTP yoqish

1. Supabase Dashboard -> **Project Settings** -> **Authentication** -> **SMTP Settings** bo‘limiga o‘ting.
2. **Enable Custom SMTP** tugmasini **ON** qiling va quyidagi maydonlarni to‘ldiring:
   - **Sender email**: `noreply@<tasdiqlangan-domeningiz>` (masalan `noreply@atelier.uz` yoki `noreply@mail.atelier.uz`)
   - **Sender name**: `Letters Atelier`
   - **Host**: `smtp.resend.com`
   - **Port number**: `465` *(SSL/TLS; faqat zarurat bo‘lsa STARTTLS uchun `587`)*
   - **Username**: `resend`
   - **Password**: 2-qadamda olingan Resend API Key (`re_...`)
   - **Minimum interval per user**: `60` *(soniya — bir foydalanuvchiga spam yuborilishining oldini oladi)*
3. **Save** tugmasini bosing.

---

## 4-qadam. Supabase `Site URL` va `Redirect URLs` ni sozlash

Supabase faqat ruxsat etilgan manzillarga (`Redirect URLs`) qayta yo‘naltirishga ruxsat beradi. Aks holda parolni tiklash havolasi ishlamaydi.

1. Supabase Dashboard -> **Authentication** -> **URL Configuration** bo‘limini oching.
2. **Site URL** maydoniga production sayt manzilini kiriting (oxirida `/` belgisiz):
   - Masalan: `https://atelier-five-pearl.vercel.app` *(yoki custom domeningiz `https://atelier.uz`, bu Vercel’dagi `NEXT_PUBLIC_APP_URL` bilan bir xil bo‘lishi kerak)*.
3. **Redirect URLs** bo‘limida **Add URL** orqali barcha tillar uchun tiklash va kirish manzillarini qo‘shing:
   - `https://<production-domeningiz>/uz/auth/reset-password`
   - `https://<production-domeningiz>/en/auth/reset-password`
   - `https://<production-domeningiz>/ru/auth/reset-password`
   - `https://<production-domeningiz>/uz/auth/sign-in`
   - `https://<production-domeningiz>/en/auth/sign-in`
   - `https://<production-domeningiz>/ru/auth/sign-in`
4. *(Faqat lokal sinov kerak bo‘lsa)* quyidagilarni ham qo‘shish mumkin:
   - `http://localhost:3000/uz/auth/reset-password`
   - `http://localhost:3000/en/auth/reset-password`
   - `http://localhost:3000/ru/auth/reset-password`
5. **Save** tugmasini bosing.

---

## 5-qadam. `Confirm email` ni qayta yoqish

Custom SMTP ulangach, soxta ro‘yxatdan o‘tishlarning oldini olish uchun pochta tasdiqlashni qayta yoqing:

1. Supabase Dashboard -> **Authentication** -> **Providers** -> **Email** bo‘limini oching.
2. **Confirm email** parametrini **ON** holatiga o‘tkazing.
3. **Save** tugmasini bosing.
4. *(Ixtiyoriy)* **Authentication** -> **Email Templates** bo‘limida **Reset Password** va **Confirm signup** sarlavha/matnlarini `Letters Atelier` uslubiga moslang. Shablon ichidagi `{{ .ConfirmationURL }}` o‘zgaruvchisini o‘chirmang.

---

## 6-qadam. Ishga tushirishdan oldingi tekshiruv (Smoke Test)

1. Saytda `/uz/auth/sign-in` sahifasini oching -> **Parolni unutdingizmi?** tugmasini bosing -> mavjud hisob pochtasini kiriting va **Tiklash havolasini yuborish** ni bosing.
2. Resend Dashboard -> **Logs** bo‘limida xat holati **`Delivered`** bo‘lganini tekshiring.
3. Pochtadagi tiklash havolasini oching:
   - Sahifa `/uz/auth/reset-password` manzilida ochilishi kerak.
   - Kamida 8 ta belgili yangi parol kiriting va **Parolni yangilash** ni bosing.
   - Muvaffaqiyatli xabar chiqqach, **Kirish sahifasiga qaytish** orqali yangi parol bilan tizimga kiring.
4. O‘sha havolani ikkinchi marta ochib ko‘ring — **Tiklash havolasi eskirgan yoki yaroqsiz** xabari chiqishi kerak.
5. Yangi pochta bilan ro‘yxatdan o‘tib (`Sign up`), tasdiqlash xati (`Confirm email`) inboxga tushishini tasdiqlang.
