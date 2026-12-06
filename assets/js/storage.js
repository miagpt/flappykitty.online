/* Сохранение прогресса в localStorage. Общее для всех страниц сайта
   (игра, записки, гардероб) — и для будущих игр вселенной Мии. */

const KEY = 'flappykitty.save.v1';

/* Общий сброс. Прогресс лежит в браузере каждого устройства, стереть его оттуда «снаружи» нельзя.
   Поэтому у записи есть номер сброса: запись с меньшим номером (или без него) при первом же открытии
   сайта заменяется чистой — один раз, дальше прогресс копится как обычно.
   № 1 — владелец попросил обнулить всё на всех устройствах перед тем, как дарить игру (2026-11-23).
   Чтобы обнулить ещё раз, увеличь число на единицу. Уменьшать нельзя. */
export const SAVE_EPOCH = 1;

/* Пляжный гардероб (вторая полка одежды). Формат сохранения только расширяется:
   у старых записей поля `beach` нет, и оно появляется пустым. */
import { cleanBeach, EMPTY_BEACH, beachItem as beachItemById } from './game/beach.js';

const DEFAULTS = {
  v: 1,
  epoch: SAVE_EPOCH, // номер общего сброса, после которого сделана запись
  rounds: 10, // историческое поле: по нему переносили записи самой первой версии (шесть раундов). Оставлено, чтобы не менять формат
  hearts: 0, // «кошелёк» сердечек — общая валюта вселенной
  totalHearts: 0, // сколько собрано за всё время
  best: 0, // рекорд бесконечного режима
  levels: {}, // { [номер раунда 1–20]: { stars, hearts, done } } — имя поля старое, менять его нельзя: это сохранения игроков
  notes: [], // id открытых записок (номер раунда)
  seenNotes: [], // прочитанные записки
  skins: ['super'],
  skin: 'super',
  beach: { ...EMPTY_BEACH }, // { swim, hat, glasses, trinket } — что надето из пляжного набора
  beachItems: [], // купленные вещи пляжного набора
  sound: true,
  music: true,
  plays: 0,
};

let cache = null;
let memoryOnly = false;

function read() {
  if (cache) return cache;
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch (e) {
    memoryOnly = true; // приватный режим или запрет хранилища — играем без сохранения
  }
  let data = {};
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) data = parsed;
    } catch (e) {
      // запись испорчена — начинаем с чистого листа, следующая запись её заменит
    }
  }
  // Запись сделана до общего сброса — начинаем с чистого листа (см. SAVE_EPOCH).
  const stale = !!raw && !(data.epoch >= SAVE_EPOCH);
  if (stale) data = {};
  // Каждое поле проверяем: сохранение могли поправить руками или оно осталось от старой версии.
  const count = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  const ids = (v) => (Array.isArray(v) ? Array.from(new Set(v.filter((x) => Number.isInteger(x) && x > 0))) : []);
  const levels = {};
  if (data.levels && typeof data.levels === 'object') {
    for (const [id, l] of Object.entries(data.levels)) {
      if (!l || typeof l !== 'object' || !Number.isInteger(+id)) continue;
      levels[id] = { done: !!l.done, stars: Math.min(3, count(l.stars)), hearts: count(l.hearts) };
    }
  }
  const skins = Array.isArray(data.skins) ? data.skins.filter((x) => typeof x === 'string') : [];
  const beachItems = Array.isArray(data.beachItems) ? data.beachItems.filter((x) => typeof x === 'string') : [];
  const notes = ids(data.notes);
  const seenNotes = ids(data.seenNotes);
  cache = {
    ...data, // незнакомые поля сохраняем: их могут добавить будущие игры
    ...DEFAULTS,
    epoch: Math.max(SAVE_EPOCH, count(data.epoch)), // номер из более новой версии не понижаем: иначе она сбросила бы запись ещё раз
    hearts: count(data.hearts),
    totalHearts: count(data.totalHearts),
    best: count(data.best),
    levels,
    notes,
    seenNotes,
    skins: Array.from(new Set(['super', ...skins])),
    skin: typeof data.skin === 'string' ? data.skin : 'super',
    // Надетым может быть только купленное: запись могли поправить руками.
    beach: cleanBeach(data.beach),
    beachItems: Array.from(new Set(beachItems)).filter((id) => !!beachItemById(id)),
    sound: data.sound !== false,
    music: data.music !== false,
    plays: count(data.plays),
  };
  if (!cache.skins.includes(cache.skin)) cache.skin = 'super';
  for (const slot of Object.keys(cache.beach)) {
    if (!cache.beachItems.includes(cache.beach[slot])) cache.beach[slot] = null;
  }
  if (stale) write(); // чистая запись сразу ложится в хранилище: её увидят и другие страницы сайта
  return cache;
}

function write() {
  if (memoryOnly) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch (e) {
    memoryOnly = true;
  }
}

// Сайт открыт в двух вкладках: если в другой что-то изменилось, перечитываем при следующем обращении.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY || e.key === null) cache = null;
  });
}

export const save = {
  get data() {
    return read();
  },
  set(patch) {
    Object.assign(read(), patch);
    write();
  },
  addHearts(n) {
    const d = read();
    d.hearts += n;
    d.totalHearts += n;
    write();
  },
  spendHearts(n) {
    const d = read();
    if (d.hearts < n) return false;
    d.hearts -= n;
    write();
    return true;
  },
  /** Записать результат раунда. Возвращает true, если раунд пройден впервые. */
  completeRound(id, stars, hearts) {
    const d = read();
    const prev = d.levels[id];
    const first = !prev || !prev.done;
    d.levels[id] = {
      done: true,
      stars: Math.max(stars, prev ? prev.stars || 0 : 0),
      hearts: Math.max(hearts, prev ? prev.hearts || 0 : 0),
    };
    if (!d.notes.includes(id)) d.notes.push(id);
    write();
    return first;
  },
  isRoundOpen(id) {
    if (id <= 1) return true;
    const levels = read().levels;
    // уже пройденный раунд открыт всегда: у старых игроков финал пройден, а раунды перед ним — ещё нет
    if (levels[id] && levels[id].done) return true;
    const prev = levels[id - 1];
    return !!(prev && prev.done);
  },
  nextRound(total) {
    const d = read();
    for (let i = 1; i <= total; i++) if (!d.levels[i] || !d.levels[i].done) return i;
    return total;
  },
  totalStars() {
    return Object.values(read().levels).reduce((s, l) => s + (l.stars || 0), 0);
  },
  markNoteSeen(id) {
    const d = read();
    if (!d.seenNotes.includes(id)) {
      d.seenNotes.push(id);
      write();
    }
  },
  /** Купить вещь пляжного набора и сразу надеть её в свой слот. */
  buyBeachItem(id, price) {
    const d = read();
    if (d.beachItems.includes(id)) return false;
    if (!this.spendHearts(price)) return false;
    const it = beachItemById(id);
    if (!it) return false;
    d.beachItems.push(id);
    d.beach[it.slot] = id;
    write();
    return true;
  },
  /** Надеть купленную вещь (или снять, передав null). Купальник снять нельзя. */
  wearBeachItem(slot, id) {
    const d = read();
    if (!(slot in d.beach)) return false;
    if (id === null) {
      if (slot === 'swim') return false;
      d.beach[slot] = null;
      write();
      return true;
    }
    const it = beachItemById(id);
    if (!it || it.slot !== slot || !d.beachItems.includes(id)) return false;
    d.beach[slot] = id;
    write();
    return true;
  },
  unlockSkin(id) {
    const d = read();
    if (!d.skins.includes(id)) d.skins.push(id);
    write();
  },
  reset() {
    const epoch = Math.max(SAVE_EPOCH, read().epoch || 0);
    cache = { ...DEFAULTS, epoch, levels: {}, notes: [], seenNotes: [], skins: ['super'], beach: { ...EMPTY_BEACH }, beachItems: [] };
    write();
  },
};
