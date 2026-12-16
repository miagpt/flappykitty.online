/* Регрессии сохранений: изолированные копии модуля и контролируемое хранилище. */
import assert from 'node:assert/strict';

const KEY = 'flappykitty.save.v1';
let value = null;
let writes = [];
let failRead = false;
let failWrite = false;
const listeners = [];
globalThis.window = { addEventListener(type, fn) { if (type === 'storage') listeners.push(fn); } };
globalThis.localStorage = {
  getItem() { if (failRead) throw Error('denied'); return value; },
  setItem(key, data) { if (failWrite) throw Error('quota'); writes.push(JSON.parse(data)); value = data; },
};
let copy = 0;
const fresh = async () => (await import(`../assets/js/storage.js?regression=${++copy}`)).save;
const event = (key = KEY) => listeners.forEach((fn) => fn({ key }));
const put = (data) => { value = JSON.stringify(data); writes = []; };
const raw = () => JSON.parse(value);

put({ epoch: 1, hearts: 100 });
const s = await fresh();
assert.equal(s.buyBeachItem('unknown', 30), false);
assert.equal(s.buyBeachItem('swim-coral', -1), false);
assert.equal(s.buyBeachItem('swim-coral', 1), false);
for (const n of [-1, NaN, Infinity, 1.5, '1']) assert.equal(s.spendHearts(n), false);
assert.equal(s.buySkin('unknown'), false);
assert.equal(s.data.hearts, 100);
assert.equal(writes.length, 0);
assert.equal(s.buyBeachItem('swim-coral'), true);
assert.equal(writes.length, 1);
assert.equal(writes[0].hearts, 70);
assert.deepEqual(writes[0].beachItems, ['swim-coral']);
assert.equal(writes[0].beach.swim, 'swim-coral');
assert.equal(s.buyBeachItem('swim-coral'), false);
assert.equal(writes.length, 1);
assert.equal(s.buySkin('hood'), true);
assert.equal(writes.length, 2);
assert.equal(writes[1].hearts, 30);
assert.ok(writes[1].skins.includes('hood'));
assert.equal(writes[1].skin, 'hood');
assert.equal(s.buySkin('hood'), false);
assert.equal(s.buySkin('eyes'), false); // не хватает
assert.equal(writes.length, 2);

put({ epoch: 1, v: 7, hearts: 100, futureTop: { x: 1 }, levels: { 1: { done: true, stars: 2, hearts: 4, future: { extra: 9 } }, futureRound: { done: true, special: 6 } },
  beachItems: ['hat-bucket', 'future-hat'], beach: { hat: 'future-hat', wings: { effect: 'glow' } } });
const newer = await fresh();
assert.equal(newer.data.beach.hat, null, 'неизвестная вещь не надевается в старой игре');
assert.deepEqual(newer.data.beachItems, ['hat-bucket']);
newer.completeRound(1, 3, 5);
assert.equal(raw().v, 7);
assert.deepEqual(raw().futureTop, { x: 1 });
assert.deepEqual(raw().levels[1].future, { extra: 9 });
assert.deepEqual(raw().levels.futureRound, { done: true, special: 6 });
assert.equal(raw().levels[1].stars, 3);
assert.ok(raw().beachItems.includes('future-hat'));
assert.equal(raw().beach.hat, 'future-hat');
assert.deepEqual(raw().beach.wings, { effect: 'glow' });
const next = await fresh();
next.wearBeachItem('hat', 'hat-bucket');
assert.equal(raw().beach.hat, 'hat-bucket', 'явное переодевание заменяет неизвестную надетую вещь');
assert.ok(raw().beachItems.includes('future-hat'));
assert.deepEqual(raw().beach.wings, { effect: 'glow' });
next.reset();
assert.deepEqual(raw().beachItems, []);
assert.equal(raw().beach.wings, undefined, 'сброс стирает и неизвестные данные');
assert.equal(raw().v, 1);

put({ epoch: 1, hearts: 10 });
const volatile = await fresh();
assert.equal(volatile.data.hearts, 10);
let notifications = 0;
const unsubscribe = volatile.onMemoryOnly(() => notifications++);
assert.equal(volatile.memoryOnly, false);
failWrite = true;
volatile.addHearts(20);
assert.equal(volatile.memoryOnly, true);
assert.equal(notifications, 1);
volatile.addHearts(0);
assert.equal(notifications, 1);
let late = 0;
volatile.onMemoryOnly(() => late++);
assert.equal(late, 1);
unsubscribe();
assert.equal(volatile.data.hearts, 30);
event();
event(null);
assert.equal(volatile.data.hearts, 30, 'события вкладок не уничтожают несохранённые данные');
volatile.completeRound(1, 2, 4);
assert.equal(volatile.isRoundOpen(2), true);
failWrite = false;
assert.equal(raw().hearts, 10, 'memory-only не выдаёт прогресс за сохранённый');

failRead = true;
const denied = await fresh();
let readAlert = 0;
denied.onMemoryOnly(() => readAlert++);
assert.equal(denied.data.hearts, 0);
assert.equal(readAlert, 1);
failRead = false;

put({ epoch: 1, hearts: 4 });
const sync = await fresh();
assert.equal(sync.data.hearts, 4);
put({ epoch: 1, hearts: 9 });
event();
assert.equal(sync.data.hearts, 9, 'обычная синхронизация вкладок сохранена');

put({ epoch: 0, hearts: 123, v: 9, beachItems: ['future-hat'] });
const stale = await fresh();
assert.equal(stale.data.hearts, 0);
assert.equal(raw().v, 1);
assert.deepEqual(raw().beachItems, []);

put({ epoch: 1, hearts: 10, levels: { 0: { done: true, stars: 3 }, '-2': { done: true, stars: 3 }, '': { done: true, stars: 3 }, '01': { done: true, stars: 3 }, 1: { done: true, stars: 2 }, 2: [] } });
const sanitized = await fresh();
assert.equal(sanitized.totalStars(), 2, 'неканонические и неположительные ключи раундов игнорируются');
assert.deepEqual(Object.keys(sanitized.data.levels), ['1']);
for (const n of [-5, 0, NaN, Infinity, 1.5, '2']) sanitized.addHearts(n);
assert.equal(sanitized.data.hearts, 10, 'addHearts игнорирует некорректные значения');

put({ epoch: 1, levels: [{ done: true, stars: 3 }] });
const arrLevels = await fresh();
assert.equal(arrLevels.totalStars(), 0, 'массив вместо объекта levels игнорируется');

for (const bad of [null, undefined, [], 'x', 42]) arrLevels.set(bad);
assert.equal(arrLevels.data.hearts, 0, 'save.set игнорирует некорректные аргументы вместо TypeError');

// Защита от переполнения, некорректных аргументов completeRound/wearBeachItem и прототипных ключей.
put(JSON.parse('{"epoch":1,"constructor":"bad","prototype":1,"beach":{"constructor":"x","__proto__":"y"},"levels":{"constructor":{"done":true,"stars":3},"__proto__":{"done":true,"stars":3}},"skins":["super","constructor",""]}'));
const guard = await fresh();
assert.equal(guard.wearBeachItem('constructor', null), false, 'wearBeachItem отклоняет ключи прототипа');
assert.equal(guard.wearBeachItem('__proto__', null), false);
assert.equal(guard.wearBeachItem('prototype', null), false);
assert.equal(guard.completeRound(0, 3, 10), false, 'completeRound отклоняет раунд 0');
assert.equal(guard.completeRound(-1, 3, 10), false);
assert.equal(guard.data.levels[0], undefined);
assert.equal(guard.completeRound(1, NaN, -10), true);
assert.deepEqual({ stars: guard.data.levels[1].stars, hearts: guard.data.levels[1].hearts }, { stars: 0, hearts: 0 });
guard.completeRound(1, 99, 1e9);
assert.equal(guard.data.levels[1].stars, 3, 'звёзды ограничены тремя');
assert.equal(guard.data.levels[1].hearts, 1e9);
guard.addHearts(Number.MAX_SAFE_INTEGER);
guard.addHearts(10);
assert.equal(guard.data.hearts, Number.MAX_SAFE_INTEGER, 'addHearts не выходит за MAX_SAFE_INTEGER');
assert.equal(guard.data.totalHearts, Number.MAX_SAFE_INTEGER);
guard.markNoteSeen(0);
guard.markNoteSeen(NaN);
assert.deepEqual(guard.data.seenNotes, [], 'markNoteSeen игнорирует некорректные номера');
guard.unlockSkin('constructor');
guard.unlockSkin('');
assert.deepEqual(guard.data.skins, ['super'], 'unlockSkin и read фильтруют опасные и пустые ключи');
guard.set(JSON.parse('{"__proto__":{"polluted":true},"constructor":"nope"}'));
assert.equal(({}).polluted, undefined, 'Object.prototype не загрязнён');
const saved = raw();
assert.equal(Object.hasOwn(saved, 'constructor'), false, 'constructor не сохраняется в корне JSON');
assert.equal(Object.hasOwn(saved.beach, 'constructor'), false, 'constructor не сохраняется в beach');
assert.equal(Object.hasOwn(saved.levels, 'constructor'), false, 'constructor не сохраняется в levels');

console.log('✓ Сохранения: атомарные покупки, валидация, будущие поля, memory-only и общий сброс.');
