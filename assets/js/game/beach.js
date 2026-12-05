/* Пляжный гардероб: вторая полка одежды, которая открывается с третьим уровнем.
   Облик Мии остаётся прежним — вещи рисуются поверх него отдельными слоями,
   поэтому надеть можно что угодно с чем угодно. Хитбокс и крылья не меняются.

   Цены — за сердечки. Набор открывается, когда открыт первый раунд третьего уровня,
   иначе гардероб спойлерит сюжет. */

export const BEACH_SLOTS = [
  { id: 'swim', name: 'Купальник', required: true, note: 'Без него на пляж нельзя' },
  { id: 'hat', name: 'Панамка', required: false },
  { id: 'glasses', name: 'Очки', required: false },
  { id: 'trinket', name: 'Аксессуар', required: false },
];

/* У каждой вещи:
   id, slot, name, hint, price — как у обликов;
   look — как рисовать (цвета и мелочи), чтобы картинки не лежали в репозитории отдельными файлами:
   вещь рисуется тем же кодом, что и в игре, поэтому на экране гардероба она выглядит как на Мие. */
export const BEACH_ITEMS = [
  // купальники: обязательный слой
  {
    id: 'swim-coral', slot: 'swim', name: 'Коралловый', hint: 'Как кораллы Патонга', price: 30,
    look: { main: '#FF8B7A', trim: '#FFD9C9', dot: '#FFF3EC' },
  },
  {
    id: 'swim-lime', slot: 'swim', name: 'Лаймовый', hint: 'Как сок на рынке', price: 30,
    look: { main: '#B6E06A', trim: '#EAF7C8', dot: '#FFFFFF' },
  },
  {
    id: 'swim-wave', slot: 'swim', name: 'Волна', hint: 'Море на груди', price: 45,
    look: { main: '#5FB6D9', trim: '#D6F0FA', dot: '#FFFFFF', wave: true },
  },
  // панамки
  {
    id: 'hat-straw', slot: 'hat', name: 'Соломенная', hint: 'Пахнет солнцем', price: 35,
    look: { main: '#F3D79B', trim: '#C99B5B' },
  },
  {
    id: 'hat-bucket', slot: 'hat', name: 'Рыбацкая', hint: 'Как у лодочника', price: 40,
    look: { main: '#7FB7A6', trim: '#E7F3EE' },
  },
  // очки
  {
    id: 'glasses-round', slot: 'glasses', name: 'Круглые', hint: 'Почти профессор', price: 30,
    look: { main: '#4B3A44', lens: 'rgba(255,255,255,.35)' },
  },
  {
    id: 'glasses-sport', slot: 'glasses', name: 'Спортивные', hint: 'Зеркальные, для скорости', price: 50,
    look: { main: '#2E3A4A', lens: 'rgba(150,220,255,.75)', sport: true },
  },
  {
    id: 'glasses-cat', slot: 'glasses', name: 'Кошачьи', hint: 'Стрелки вверх', price: 50,
    look: { main: '#6E3B57', lens: 'rgba(255,215,235,.45)', cat: true },
  },
  // аксессуары на шею
  {
    id: 'trinket-shell', slot: 'trinket', name: 'Ракушка', hint: 'Слушает море', price: 40,
    look: { main: '#FFE7D6', trim: '#E8B8A0' },
  },
  {
    id: 'trinket-camera', slot: 'trinket', name: 'Камера', hint: 'Снимает всё подряд', price: 55,
    look: { main: '#3F3A46', trim: '#C9CBD6', lens: '#8FD3F4' },
  },
  {
    id: 'trinket-krathong', slot: 'trinket', name: 'Кратонг', hint: 'Фонарик на счастье', price: 55,
    look: { main: '#FFD9A0', trim: '#F2A45C', glow: true },
  },
];

export const beachItemsOf = (slot) => BEACH_ITEMS.filter((i) => i.slot === slot);
export const beachItem = (id) => BEACH_ITEMS.find((i) => i.id === id) || null;

/** Пустой набор: ни одной вещи не надето. */
export const EMPTY_BEACH = { swim: null, hat: null, glasses: null, trinket: null };

/** Приводит сохранённый набор к известным вещам: чужие id и вещи не из своего слота выбрасываются. */
export function cleanBeach(raw) {
  const out = { ...EMPTY_BEACH };
  if (!raw || typeof raw !== 'object') return out;
  for (const slot of BEACH_SLOTS) {
    const it = beachItem(raw[slot.id]);
    if (it && it.slot === slot.id) out[slot.id] = it.id;
  }
  return out;
}
