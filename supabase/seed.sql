-- Initial Occasions Seed (Blueprint Section 5.2)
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
  )
on conflict (slug) do nothing;
