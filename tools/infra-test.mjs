/* Регрессионные проверки сервера разработки и установки service worker без браузера. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createServer } from './serve.mjs';

const ROOT = fs.realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
const fixture = fs.mkdtempSync(path.join(ROOT, 'serve-test-'));
const sibling = fs.mkdtempSync(ROOT + '-test-');
try {
  fs.writeFileSync(path.join(fixture, 'inside.txt'), 'inside');
  fs.writeFileSync(path.join(fixture, '.secret'), 'hidden');
  fs.mkdirSync(path.join(fixture, '.hidden'));
  fs.writeFileSync(path.join(fixture, '.hidden', 'secret.txt'), 'hidden');
  fs.symlinkSync(path.join(fixture, '.secret'), path.join(fixture, 'secret-link'));
  fs.symlinkSync(path.join(fixture, '.hidden'), path.join(fixture, 'hidden-link'), 'dir');
  fs.writeFileSync(path.join(sibling, 'outside.txt'), 'outside');
  fs.symlinkSync(sibling, path.join(fixture, 'outside-link'), 'dir');
  fs.symlinkSync(path.join(ROOT, '.git'), path.join(fixture, 'git-link'), 'dir');
  fs.symlinkSync(path.join(sibling, 'outside.txt'), path.join(fixture, 'index.html'));
  for (const base of ['/', '/flappykitty.online/']) {
    const server = createServer({ base });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const request = (url, method = 'GET') => new Promise((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port: server.address().port, path: url, method }, (res) => {
        let body = '';
        res.on('data', (chunk) => { body += chunk; });
        res.on('end', () => resolve({ status: res.statusCode, body }));
      }).on('error', reject);
      req.end();
    });
    try {
      const own = path.basename(fixture);
      const outside = path.basename(sibling);
      assert.equal((await request(base + 'index.html')).status, 200);
      const headRes = await request(base + 'index.html', 'HEAD');
      assert.deepEqual(headRes, { status: 200, body: '' }, 'HEAD возвращает статус без тела');
      assert.equal((await request(base + own + '/inside.txt')).body, 'inside');
      assert.equal((await request(base + '%2e%2e%2f' + outside + '%2foutside.txt')).status, 404, 'выход в соседнюю папку');
      assert.equal((await request(base + own + '/outside-link/outside.txt')).status, 404, 'ссылка наружу');
      assert.equal((await request(base + own + '/git-link/HEAD')).status, 404, 'ссылка на .git');
      assert.equal((await request(base + own + '/')).status, 404, 'index.html через ссылку наружу');
      assert.equal((await request(base + '.git/HEAD')).status, 404);
      assert.equal((await request(base + '.gitignore')).status, 404);
      assert.equal((await request(base + own + '/.secret')).status, 404);
      assert.equal((await request(base + own + '/%2esecret')).status, 404);
      assert.equal((await request(base + own + '/.hidden/secret.txt')).status, 404);
      assert.equal((await request(base + own + '/secret-link')).status, 404);
      assert.equal((await request(base + own + '/hidden-link/secret.txt')).status, 404);
      assert.equal((await request(base + 'assets/js/config.js')).status, 200);
      assert.equal((await request(base + 'bad%00path')).status, 404);
      assert.equal((await request(base + 'missing')).status, 404);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  }
  console.log('✓ Сервер: корень, подпапка, обходы пути и символические ссылки.');
} finally {
  fs.rmSync(fixture, { recursive: true, force: true });
  fs.rmSync(sibling, { recursive: true, force: true });
}

const source = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const currentCache = `flappykitty-${source.match(/const VERSION = '([^']+)'/)[1]}`;
async function installation(fail) {
  const handlers = {};
  const data = new Map([['flappykitty-fk-old', new Map([['play.html', 'old']])], ['unrelated', new Map()]]);
  const deleted = [];
  let skipped = false;
  let claimed = false;
  const caches = {
    async open(name) {
      if (!data.has(name)) data.set(name, new Map());
      return { async add(request) {
        if (fail.has(request.url)) throw new Error('offline');
        data.get(name).set(request.url, 'new');
      } };
    },
    async keys() { return [...data.keys()]; },
    async delete(name) { deleted.push(name); return data.delete(name); },
  };
  const self = {
    location: { origin: 'https://example.test' },
    addEventListener(type, fn) { handlers[type] = fn; },
    async skipWaiting() { skipped = true; },
    clients: { async claim() { claimed = true; } },
  };
  class Request { constructor(url) { this.url = url; } }
  vm.runInNewContext(source, { self, caches, Request, URL, Promise, setTimeout, clearTimeout, Response });
  let pending;
  handlers.install({ waitUntil(promise) { pending = promise; } });
  let error = null;
  try { await pending; } catch (e) { error = e; }
  if (!error) {
    handlers.activate({ waitUntil(promise) { pending = promise; } });
    await pending;
  }
  return { error, skipped, claimed, data, deleted };
}

for (const file of ['play.html', 'assets/js/game/main.js', 'assets/css/game.css', 'site.webmanifest', 'assets/img/skins/super.webp']) {
  const result = await installation(new Set([file]));
  assert.ok(result.error, `отсутствие ${file} должно остановить установку`);
  assert.equal(result.skipped, false);
  assert.equal(result.claimed, false);
  assert.equal(result.data.get('flappykitty-fk-old').get('play.html'), 'old');
  assert.equal(result.data.has(currentCache), false, 'неполный новый кеш удалён');
  assert.deepEqual(result.deleted, [currentCache]);
}
const optional = await installation(new Set(['assets/img/gallery/trip-airport-thumb.webp']));
assert.equal(optional.error, null, 'картинка необязательна для установки');
assert.equal(optional.skipped, true);
assert.equal(optional.claimed, true);
assert.equal(optional.data.has('flappykitty-fk-old'), false);
assert.equal(optional.data.has('unrelated'), true);
assert.equal(optional.data.get(currentCache).get('play.html'), 'new');
const all = await installation(new Set());
assert.equal(all.error, null);
assert.equal(all.data.get(currentCache).get('assets/js/game/main.js'), 'new');
console.log('✓ Offline: отказ обязательного файла сохраняет старую версию; необязательные файлы не блокируют установку.');

// Детерминированная модель сетевого тайм-аута, в том числе при отказе Cache API.
function networkCase({ cached, cacheFailure = false } = {}) {
  let timeout;
  let resolveFetch, rejectFetch;
  const writes = [];
  const network = new Promise((resolve, reject) => { resolveFetch = resolve; rejectFetch = reject; });
  const cache = {
    async match() { if (cacheFailure) throw new Error('Cache API'); return cached; },
    async put(request, response) { writes.push({ request, response }); },
  };
  const self = { location: { origin: 'https://example.test' }, addEventListener() {} };
  const networkFirst = vm.runInNewContext(source + '\nnetworkFirst;', {
    self, caches: { async open() { if (cacheFailure) throw new Error('Cache API'); return cache; } },
    fetch: () => network, URL, Promise, Response,
    setTimeout: (fn) => { timeout = fn; return 1; }, clearTimeout: () => {},
  });
  const result = networkFirst({ url: 'https://example.test/page.html' });
  return { result, fire: () => timeout(), resolveFetch, rejectFetch, writes };
}
async function bounded(promise) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('ответ SW завис')), 1000); })]);
  } finally { clearTimeout(timer); }
}
const response = (name, ok = true) => ({ name, ok, type: 'basic', clone() { return { name }; } });
{
  const c = networkCase();
  const fresh = response('fresh');
  c.resolveFetch(fresh);
  assert.equal(await bounded(c.result), fresh, 'быстрая сеть');
  c.fire(); // уже готовый ответ не заменяется тайм-аутом
  assert.equal(await c.result, fresh);
}
{
  const cached = response('cached');
  const c = networkCase({ cached });
  c.fire();
  assert.equal(await bounded(c.result), cached, 'тайм-аут с копией');
  c.resolveFetch(response('late'));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(c.writes[0]?.response.name, 'late', 'поздний ответ записывается, пока worker работает');
  assert.equal(await c.result, cached, 'поздняя сеть не меняет уже отданный ответ');
}
for (const cacheFailure of [false, true]) {
  const c = networkCase({ cacheFailure });
  c.fire();
  assert.equal((await bounded(c.result)).type, 'error', 'тайм-аут без копии завершает запрос');
  c.rejectFetch(new Error('offline'));
}
{
  const c = networkCase({ cacheFailure: true });
  const fresh = response('fresh');
  c.resolveFetch(fresh);
  assert.equal(await bounded(c.result), fresh, 'отказ кеша не мешает сети');
}
for (const cached of [undefined, response('cached')]) {
  for (const fail of ['reject', 'http']) {
    const c = networkCase({ cached });
    const errorResponse = response('http-error', false);
    if (fail === 'reject') c.rejectFetch(new Error('offline'));
    else c.resolveFetch(errorResponse);
    const got = await bounded(c.result);
    if (cached) assert.equal(got, cached, 'при отказе сети возвращается копия');
    else if (fail === 'http') assert.equal(got, errorResponse, 'сетевая HTTP-ошибка без копии');
    else assert.equal(got.type, 'error', 'ошибка сети без копии');
  }
}
console.log('✓ Offline: сетевой тайм-аут с копией и без, ошибки Cache API, сети и поздний ответ.');

// Навигация в корень папки (без index.html) без сети возвращает закешированный index.html.
{
  const indexRes = response('index');
  const cache = {
    async match(req) {
      const key = typeof req === 'string' ? req : req.url;
      return key === 'index.html' ? indexRes : undefined;
    },
    async put() {},
  };
  const self = { location: { origin: 'https://miagpt.github.io', href: 'https://miagpt.github.io/flappykitty.online/sw.js' }, addEventListener() {} };
  const fromCache = vm.runInNewContext(source + '\nfromCache;', {
    self, caches: { async open() { return cache; } }, URL, Promise, Response, setTimeout, clearTimeout,
  });
  assert.equal(await fromCache({ url: 'https://miagpt.github.io/flappykitty.online/', mode: 'navigate' }), indexRes, 'корень папки → index.html');
  assert.equal(await fromCache({ url: 'https://miagpt.github.io/flappykitty.online', mode: 'navigate' }), indexRes, 'корень папки без слэша → index.html');
  assert.equal(await fromCache({ url: 'https://miagpt.github.io/flappykitty.online/missing.html', mode: 'navigate' }), undefined, 'чужой путь не подменяется index.html');
  assert.equal(await fromCache({ url: 'https://miagpt.github.io/flappykitty.online/', mode: 'cors' }), undefined, 'не-навигация не подменяется index.html');
  console.log('✓ Offline: корень папки при навигации отдаёт index.html.');
}

// Ключи кеша нормализуются без query-строки, 206 не кешируется, waitUntil вызывается, only-if-cached чужого mode пропускается.
{
  const writes = [];
  const waited = [];
  const handlers = {};
  const cache = {
    async match() { return response('cached-img'); },
    async put(key, res) { writes.push({ key, res }); },
  };
  let nextRes = { name: 'play', ok: true, status: 200, type: 'basic', clone() { return { name: 'play' }; } };
  const self = {
    location: { origin: 'https://example.test', href: 'https://example.test/sw.js' },
    addEventListener(type, fn) { handlers[type] = fn; },
  };
  const { store, cacheFirst } = vm.runInNewContext(source + '\n({ store, cacheFirst });', {
    self, caches: { async open() { return cache; } },
    fetch: async () => nextRes, URL, Promise, Response, setTimeout, clearTimeout,
  });
  store({ url: 'https://example.test/play.html?round=17&dev=1' }, nextRes, (p) => waited.push(p));
  await Promise.all(waited);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].key, 'https://example.test/play.html', 'query-строка не создаёт дублей в кеше');

  store({ url: 'https://example.test/partial.webp' }, { ok: true, status: 206, type: 'basic', clone() { return {}; } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(writes.length, 1, 'частичный ответ 206 не кладётся в кеш');

  const bgWaited = [];
  await cacheFirst({ url: 'https://example.test/assets/img/hero.webp' }, (p) => bgWaited.push(p));
  assert.ok(bgWaited.length >= 1, 'фоновое обновление cacheFirst передаётся в waitUntil');
  await Promise.all(bgWaited);
  assert.equal(writes.length, 2, 'фоновое обновление записывается в кеш');

  let responded = false;
  handlers.fetch({
    request: { method: 'GET', url: 'https://example.test/x', cache: 'only-if-cached', mode: 'cors' },
    respondWith() { responded = true; },
    waitUntil() {},
  });
  assert.equal(responded, false, 'only-if-cached с чужим mode пропускается');
  console.log('✓ Offline: нормализация ключей кеша, запрет 206, waitUntil и only-if-cached.');
}
