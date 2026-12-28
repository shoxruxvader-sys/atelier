# Google OAuth (1-Click Sign-In) va Supabase Auth sozlash qo‘llanmasi

Ushbu qo‘llanma Letters Atelier foydalanuvchilariga parol kiritmasdan **Google bilan kirish** (`Continue with Google`) imkoniyatini yoqish uchun Google Cloud Console va Supabase Dashboard sozlamalarini qadam-baqadam tushuntiradi.

> **Xavfsizlik eslatmasi:** Google **Client Secret** faqat Supabase Dashboard’ga kiritiladi. Uni git repozitoriyga yoki Next.js `.env` fayllariga qo‘shmang.

---

## 1-qadam. Google Cloud Console’da OAuth Consent Screen sozlash

1. [console.cloud.google.com](https://console.cloud.google.com) ga kiring va loyihangizni tanlang (yoki **New Project** -> `Letters Atelier` yarating).
2. Chap menyudan **Google Auth Platform** -> **Overview** *(yoki eski interfeysda **APIs & Services** -> **OAuth consent screen**)* bo‘limini oching.
3. **Branding / App information** maydonlarini to‘ldiring:
   - **App name**: `Letters Atelier`
   - **User support email**: rasmiy qo‘llab-quvvatlash pochtangiz
   - **Authorized domains**:
     - Production domeningiz (masalan `atelier.uz` yoki `vercel.app`)
     - `supabase.co`
   - **Developer contact information**: emailingiz
4. **Audience** bo‘limida **User Type** ni **`External`** qilib belgilang va **Publish App** holatiga o‘tkazing (aks holda faqat `Test users` ro‘yxatidagi hisoblar kira oladi).

---

## 2-qadam. Google OAuth 2.0 Client ID va Client Secret yaratish

1. **Google Auth Platform** -> **Clients** -> **Create Client** *(yoki **APIs & Services** -> **Credentials** -> **Create Credentials** -> **OAuth client ID**)* tugmasini bosing.
2. **Application type**: **`Web application`** ni tanlang.
3. **Name**: `Atelier Web OAuth`
4. **Authorized JavaScript origins** ro‘yxatiga qo‘shing:
   - `https://<production-domeningiz>` *(masalan `https://atelier-five-pearl.vercel.app` yoki `https://atelier.uz`)*
   - *(Lokal sinov uchun)* `http://localhost:3000`
5. **Authorized redirect URIs** ro‘yxatiga Supabase callback manzilini **aynan** kiriting:
   - `https://<project-ref>.supabase.co/auth/v1/callback`
   > `<project-ref>` qiymatini Supabase Dashboard -> **Project Settings** -> **General** -> **Reference ID** (yoki `NEXT_PUBLIC_SUPABASE_URL` ichidagi subdomendan) olasiz. Next.js’dagi `/auth/callback` manzili Google Console’ga emas, 4-qadamdagi Supabase `Redirect URLs` ga qo‘shiladi.
6. **Create** tugmasini bosing va hosil bo‘lgan **Client ID** hamda **Client Secret** qiymatlarini nusxalab oling.

---

## 3-qadam. Supabase’da Google Provider’ni yoqish

1. Supabase Dashboard -> **Authentication** -> **Providers** -> **Google** bo‘limini oching.
2. **Enable Sign in with Google** tugmasini **ON** holatiga o‘tkazing.
3. 2-qadamda olingan qiymatlarni kiriting:
   - **Client ID (for OAuth)**: `<Google Client ID>`
   - **Client Secret (for OAuth)**: `<Google Client Secret>`
4. **Save** tugmasini bosing.

---

## 4-qadam. Supabase `Redirect URLs` ga Atelier callback yo‘llarini qo‘shish

Supabase OAuth yakunlangach foydalanuvchini Atelier’dagi tilga mos `/auth/callback` sahifasiga qaytaradi:

1. Supabase Dashboard -> **Authentication** -> **URL Configuration** bo‘limini oching.
2. **Site URL** production domeningizga mos ekanini tekshiring (masalan `https://atelier-five-pearl.vercel.app`).
3. **Redirect URLs** bo‘limida **Add URL** orqali quyidagi manzillarni qo‘shing:
   - `https://<production-domeningiz>/uz/auth/callback`
   - `https://<production-domeningiz>/en/auth/callback`
   - `https://<production-domeningiz>/ru/auth/callback`
4. *(Lokal sinov uchun)*:
   - `http://localhost:3000/uz/auth/callback`
   - `http://localhost:3000/en/auth/callback`
   - `http://localhost:3000/ru/auth/callback`
5. **Save** tugmasini bosing.

---

## 5-qadam. Vercel / Environment sozlamalari

- `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` — Google tugmasi sukut bo‘yicha ko‘rinadi; agar Google provider hali sozlanmagan bo‘lsa, tugmani vaqtincha yashirish uchun `false` qilib qo‘yishingiz mumkin.
- `NEXT_PUBLIC_APP_URL` — production domeningiz bilan bir xil bo‘lishi kerak.

---

## 6-qadam. Ishlashini tekshirish (Smoke Test)

1. Saytda mehmon sifatida bitta qoralama xat yarating (ixtiyoriy — mehmon xatlari hisobga o‘tishini tekshirish uchun).
2. `/uz/auth/sign-in` sahifasini oching va **Google bilan kirish** tugmasini bosing.
3. Google hisobingizni tanlang — brauzer `/uz/auth/callback` orqali sessiyani tasdiqlab, mehmon xatlarini (`/api/v1/auth/claim-guest`) hisobingizga bog‘lab `/uz/my-creations` sahifasiga o‘tishi kerak.
4. Qayta chiqib (`Sign out`), Google oynasida **Cancel** bosib ko‘ring — `/uz/auth/callback` sahifasida tushunarli xabar va **Kirish sahifasiga qaytish** tugmasi chiqishi kerak.
