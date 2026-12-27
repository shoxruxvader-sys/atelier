-- Initial Occasions Seed (Blueprint Section 5.2 + Wedding Invitation)
insert into public.occasions (slug, title_i18n, description_i18n, is_active, sort_order)
values
  (
    'love',
    '{"en":"Love & Appreciation","uz":"Sevgi va mehr","ru":"Любовь и признание"}'::jsonb,
    '{"en":"Heartfelt letters for someone you cherish.","uz":"Qalbingizdagi eng samimiy tuyg‘ular uchun.","ru":"Искренние письма для любимого человека."}'::jsonb,
    true, 1
  ),
  (
    'birthday',
    '{"en":"Birthday","uz":"Tug‘ilgan kun","ru":"День рождения"}'::jsonb,
    '{"en":"Warm wishes and keepsakes for a special day.","uz":"Unutilmas kun uchun samimiy tilaklar.","ru":"Тёплые поздравления к особому дню."}'::jsonb,
    true, 2
  ),
  (
    'thank-you',
    '{"en":"Thank You","uz":"Minnatdorchilik","ru":"Благодарность"}'::jsonb,
    '{"en":"Express gratitude with thoughtful stationery.","uz":"Chin dildan rahmat aytish uchun.","ru":"Выразите признательность красивым письмом."}'::jsonb,
    true, 3
  ),
  (
    'friendship',
    '{"en":"Friendship","uz":"Do‘stlik","ru":"Дружба"}'::jsonb,
    '{"en":"Notes for close friends near or far.","uz":"Yaqin do‘stlar uchun iliq xatlar.","ru":"Тёплые строки для близких друзей."}'::jsonb,
    true, 4
  ),
  (
    'family',
    '{"en":"Family","uz":"Oila","ru":"Семья"}'::jsonb,
    '{"en":"Letters for parents, siblings and loved ones.","uz":"Ota-ona va yaqinlar uchun xatlar.","ru":"Письма для родных и близких."}'::jsonb,
    true, 5
  ),
  (
    'congratulations',
    '{"en":"Congratulations","uz":"Tabrik","ru":"Поздравление"}'::jsonb,
    '{"en":"Celebrate milestones and achievements.","uz":"Yutuq va quvonchli kunlar bilan tabriklang.","ru":"Поздравьте с важным достижением."}'::jsonb,
    true, 6
  ),
  (
    'apology',
    '{"en":"Apology","uz":"Uzr","ru":"Извинение"}'::jsonb,
    '{"en":"Sincere words when it matters most.","uz":"Samimiy uzr va yarashuv so‘zlari.","ru":"Искренние слова примирения."}'::jsonb,
    true, 7
  ),
  (
    'just-because',
    '{"en":"Just Because","uz":"Shunchaki mehr","ru":"Просто так"}'::jsonb,
    '{"en":"Send a thoughtful letter without waiting for a date.","uz":"Maxsus sana kutmasdan xat yuboring.","ru":"Отправьте письмо без особого повода."}'::jsonb,
    true, 8
  ),
  (
    'wedding',
    '{"en":"Wedding Invitation","uz":"To‘y taklifnomasi","ru":"Свадебное приглашение"}'::jsonb,
    '{"en":"Embossed burgundy digital invitation with butterfly reveal & RSVP.","uz":"Naqshli bordo konvert, kapalak va RSVP bilan raqamli to‘y taklifnomasi.","ru":"Цифровое приглашение в бордовом конверте с бабочкой и RSVP."}'::jsonb,
    true, 9
  )
on conflict (slug) do nothing;

-- Private storage bucket for admin-uploaded catalog assets (served through /api/v1/assets/[id])
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'catalog-assets',
  'catalog-assets',
  false,
  5242880,
  array['image/webp', 'image/png', 'image/jpeg']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/webp', 'image/png', 'image/jpeg'];

-- Initial Catalog Assets Seed (5 watercolor flowers + 8 wax seals + 3 collection covers, idempotent)
insert into public.assets (name, category, storage_path, thumbnail_path, mime_type, metadata, license_info, is_premium, is_active)
select v.name, v.category, v.storage_path, v.storage_path, 'image/webp', jsonb_build_object('slug', v.slug), jsonb_build_object('source', v.license_source), false, true
from (
  values
    ('watercolor-peony-bouquet', 'Heirloom Peony Bouquet', 'flower', '/assets/flowers/watercolor-peony-bouquet.webp', 'Atelier Original Illustration'),
    ('watercolor-tulip-bouquet', 'Crimson Tulip Ribbon Bouquet', 'flower', '/assets/flowers/watercolor-tulip-bouquet.webp', 'Atelier Original Illustration'),
    ('watercolor-pink-lily', 'Blush Oriental Lily', 'flower', '/assets/flowers/watercolor-pink-lily.webp', 'Atelier Original Illustration'),
    ('watercolor-crimson-lily', 'Vintage Crimson Lilies', 'flower', '/assets/flowers/watercolor-crimson-lily.webp', 'Atelier Original Illustration'),
    ('watercolor-white-calla', 'White Calla & Amaranthus', 'flower', '/assets/flowers/watercolor-white-calla.webp', 'Atelier Original Illustration'),
    ('seal0', 'Wax Seal 1', 'seal', '/assets/seals/seal0.webp', 'Atelier Wax Seal Collection'),
    ('seal1', 'Wax Seal 2', 'seal', '/assets/seals/seal1.webp', 'Atelier Wax Seal Collection'),
    ('seal2', 'Wax Seal 3', 'seal', '/assets/seals/seal2.webp', 'Atelier Wax Seal Collection'),
    ('seal3', 'Wax Seal 4', 'seal', '/assets/seals/seal3.webp', 'Atelier Wax Seal Collection'),
    ('seal4', 'Wax Seal 5', 'seal', '/assets/seals/seal4.webp', 'Atelier Wax Seal Collection'),
    ('seal5', 'Wax Seal 6', 'seal', '/assets/seals/seal5.webp', 'Atelier Wax Seal Collection'),
    ('seal6', 'Wax Seal 7', 'seal', '/assets/seals/seal6.webp', 'Atelier Wax Seal Collection'),
    ('seal7', 'Wax Seal 8', 'seal', '/assets/seals/seal7.webp', 'Atelier Wax Seal Collection'),
    ('cover-midnight-navy', 'Midnight Navy Texture', 'thumbnail', '/assets/textures/texNavy.webp', 'Atelier Stationery Texture'),
    ('cover-burgundy-red', 'Burgundy Linen Texture', 'thumbnail', '/assets/textures/texRed.webp', 'Atelier Stationery Texture'),
    ('cover-forest-green', 'Forest Botanical Texture', 'thumbnail', '/assets/textures/texGreen.webp', 'Atelier Stationery Texture')
) as v(slug, name, category, storage_path, license_source)
where not exists (
  select 1 from public.assets a where a.storage_path = v.storage_path
);

-- Initial Design Collections Seed (3 collections)
insert into public.design_collections (slug, title_i18n, description_i18n, occasion_id, cover_asset_id, is_premium, is_published)
values
  (
    'midnight-archive',
    '{"en":"Midnight Archive","uz":"Yarim tun arxivi","ru":"Полуночный архив"}'::jsonb,
    '{"en":"Deep navy envelopes paired with warm ivory paper and antique gold accents.","uz":"To‘q ko‘k konvertlar, iliq fil suyagi qog‘ozi va oltin bezaklar.","ru":"Глубокие тёмно-синие конверты с тёплой бумагой цвета слоновой кости."}'::jsonb,
    (select id from public.occasions where slug = 'love' limit 1),
    (select id from public.assets where storage_path = '/assets/textures/texNavy.webp' limit 1),
    false,
    true
  ),
  (
    'burgundy-heirloom',
    '{"en":"Burgundy Heirloom","uz":"Bordo meros","ru":"Бордовое наследие"}'::jsonb,
    '{"en":"Rich crimson stationery designed for heartfelt confessions and family keepsakes.","uz":"Samimiy izhorlar va oilaviy xotiralar uchun bordo rangli klassik to‘plam.","ru":"Насыщенная бордовая бумага для искренних признаний и семейных писем."}'::jsonb,
    (select id from public.occasions where slug = 'family' limit 1),
    (select id from public.assets where storage_path = '/assets/textures/texRed.webp' limit 1),
    false,
    true
  ),
  (
    'botanical-garden',
    '{"en":"Forest Botanical","uz":"O‘rmon va nafislik","ru":"Лесная ботаника"}'::jsonb,
    '{"en":"Earthy forest-green envelopes suited for friendship, gratitude and quiet notes.","uz":"Do‘stlik, minnatdorchilik va sokin xatlar uchun yashil o‘rmon uslubi.","ru":"Спокойные лесные оттенки для дружбы, благодарности и тёплых слов."}'::jsonb,
    (select id from public.occasions where slug = 'friendship' limit 1),
    (select id from public.assets where storage_path = '/assets/textures/texGreen.webp' limit 1),
    false,
    true
  )
on conflict (slug) do nothing;

-- Initial Design Templates Seed (4 templates)
insert into public.design_templates (collection_id, slug, title_i18n, preview_asset_id, config, is_published)
values
  (
    (select id from public.design_collections where slug = 'midnight-archive' limit 1),
    'midnight-classic',
    '{"en":"Midnight Classic","uz":"Yarim tun klassikasi","ru":"Полуночная классика"}'::jsonb,
    (select id from public.assets where storage_path = '/assets/seals/seal0.webp' limit 1),
    '{"paperColor":"#F4ECDD","envelopeColor":"#1B2438","accentColor":"#B08D57","previewImageUrl":"/assets/seals/seal0.webp"}'::jsonb,
    true
  ),
  (
    (select id from public.design_collections where slug = 'midnight-archive' limit 1),
    'midnight-ruled',
    '{"en":"Ruled Evening Note","uz":"Chiziqli kechki xat","ru":"Линованная вечерняя записка"}'::jsonb,
    (select id from public.assets where storage_path = '/assets/seals/seal4.webp' limit 1),
    '{"paperColor":"#FFFDF7","envelopeColor":"#18233D","accentColor":"#B9A77A","previewImageUrl":"/assets/seals/seal4.webp"}'::jsonb,
    true
  ),
  (
    (select id from public.design_collections where slug = 'burgundy-heirloom' limit 1),
    'crimson-wax',
    '{"en":"Crimson Seal","uz":"To‘q qizil muhr","ru":"Бордовая печать"}'::jsonb,
    (select id from public.assets where storage_path = '/assets/seals/seal1.webp' limit 1),
    '{"paperColor":"#EFE6D5","envelopeColor":"#6A2230","accentColor":"#A1606A","previewImageUrl":"/assets/seals/seal1.webp"}'::jsonb,
    true
  ),
  (
    (select id from public.design_collections where slug = 'botanical-garden' limit 1),
    'sage-pressed',
    '{"en":"Forest Keepsake","uz":"O‘rmon esdaligi","ru":"Лесная открытка"}'::jsonb,
    (select id from public.assets where storage_path = '/assets/seals/seal3.webp' limit 1),
    '{"paperColor":"#ECE5D2","envelopeColor":"#25422F","accentColor":"#7D8F5D","previewImageUrl":"/assets/seals/seal3.webp"}'::jsonb,
    true
  )
on conflict (slug) do nothing;
