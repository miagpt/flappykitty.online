/* «Браузер без браузера»: страница игры в jsdom с заглушками холста, звука и анимации.
   Нужен, чтобы прогонять сценарии e2e там, где настоящий Chromium не запускается
   (в песочнице нет libnspr4 и системных библиотек, apt недоступен).

   Это не замена tools/e2e.mjs: настоящий браузер проверяет ещё и вёрстку, прокрутку,
   размеры кнопок и загрузку картинок. Здесь проверяются экраны, состояние сохранения
   и переходы между ними — то, что чаще всего ломается при правках. */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let JSDOM = null;
try {
  ({ JSDOM } = await import('jsdom'));
} catch (e) {
  console.error('Не найден jsdom. Установи: npm i --no-save jsdom');
  process.exit(2);
}

/* ---------- заглушки, без которых модули игры не запускаются ---------- */

/** 2d-контекст: все методы — пустышки, градиенты возвращают объект с addColorStop. */
function fakeContext() {
  const gradient = () => ({ addColorStop() {} });
  return new Proxy(
    {
      canvas: null,
      createRadialGradient: gradient,
      createLinearGradient: gradient,
      createPattern: () => null,
      measureText: () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
      getImageData: () => ({ data: new Uint8ClampedArray(4) }),
      createImageData: () => ({ data: new Uint8ClampedArray(4) }),
    },
    {
      get(t, k) {
        if (k in t) return t[k];
        return () => {};
      },
      set(t, k, v) {
        t[k] = v;
        return true;
      },
    }
  );
}

/** Звук: тот же набор методов, что у Web Audio, но без звука. */
function fakeAudio() {
  const node = () => ({
    connect() {
      return node();
    },
    disconnect() {},
    start() {},
    stop() {},
    gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
    frequency: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
    type: 'sine',
    buffer: null,
    onended: null,
  });
  return class FakeAudioContext {
    constructor() {
      this.state = 'running';
      this.currentTime = 0;
      this.destination = node();
      this.sampleRate = 44100;
    }
    createOscillator() {
      return node();
    }
    createGain() {
      return node();
    }
    createBiquadFilter() {
      return node();
    }
    createBufferSource() {
      return node();
    }
    createBuffer() {
      return { getChannelData: () => new Float32Array(16) };
    }
    createDynamicsCompressor() {
      return node();
    }
    createDelay() {
      return node();
    }
    createConvolver() {
      return node();
    }
    resume() {
      this.state = 'running';
      return Promise.resolve();
    }
    suspend() {
      this.state = 'suspended';
      return Promise.resolve();
    }
    close() {
      return Promise.resolve();
    }
  };
}

// Имена, которые принадлежат Node и не должны подменяться окном.
const KEEP = new Set([
  'process', 'Buffer', 'global', 'globalThis', 'require', 'module', 'exports', '__dirname', '__filename',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate',
  'queueMicrotask', 'TextEncoder', 'TextDecoder', 'URL', 'URLSearchParams', 'AbortController', 'AbortSignal',
  'Blob', 'fetch', 'crypto', 'structuredClone', 'atob', 'btoa', 'WebSocket', 'FormData', 'Headers', 'Request', 'Response',
]);

/**
 * Открывает страницу сайта в jsdom и доводит её до готовности.
 * @param {string} file  имя страницы, например 'play.html'
 * @param {{save?: object|null, query?: string, globals?: object}} opts
 */
export async function openPage(file, { save = null, rawSave = null, query = '', globals = {} } = {}) {
  // Счётчик страниц: модули игры (а с ними и кэш сохранения) загружаются заново на каждую страницу,
  // как в браузере. Иначе второй тест увидел бы сохранение, которое прочитал первый.
  globalThis.__pageNo = (globalThis.__pageNo || 0) + 1;
  const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const dom = new JSDOM(html, {
    url: `https://flappykitty.online/${file}${query}`,
    pretendToBeVisual: true,
    runScripts: 'outside-only',
  });
  const { window } = dom;

  // --- окно
  window.matchMedia = () => ({ matches: false, media: '', addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  window.devicePixelRatio = 1;
  // Кадры: игра сама зовёт requestAnimationFrame; здесь её «часы» — setInterval. Останавливаем,
  // когда доиграли, иначе процесс не завершится.
  window.__raf = new Set();
  window.requestAnimationFrame = (fn) => {
    const id = setInterval(() => {
      clearInterval(id);
      window.__raf.delete(id);
      if (!window.__stopped) fn(Date.now());
    }, 16);
    window.__raf.add(id);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    clearInterval(id);
    window.__raf.delete(id);
  };
  window.HTMLCanvasElement.prototype.getContext = function () {
    const ctx = fakeContext();
    ctx.canvas = this;
    return ctx;
  };
  window.HTMLCanvasElement.prototype.toDataURL = () => 'data:,';
  window.HTMLCanvasElement.prototype.toBlob = (cb) => cb(null);
  // Картинки: сообщаем «загрузилась» на следующем тике, размеры — как у файла из атрибутов
  window.Image = class {
    constructor() {
      this.width = 400;
      this.height = 400;
      this.naturalWidth = 400;
      this.naturalHeight = 400;
      this.complete = true;
    }
    set src(v) {
      this._src = v;
      this.naturalWidth = this.width = 400;
      this.naturalHeight = this.height = 400;
      setTimeout(() => this.onload && this.onload(), 0);
    }
    get src() {
      return this._src;
    }
    addEventListener(ev, fn) {
      if (ev === 'load') setTimeout(fn, 0);
    }
  };
  window.AudioContext = fakeAudio();
  window.webkitAudioContext = window.AudioContext;
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = () => {};
  if (!window.Element.prototype.animate) {
    window.Element.prototype.animate = () => ({ finished: Promise.resolve(), cancel() {}, onfinish: null, addEventListener() {} });
  }

  // --- localStorage: чистое сохранение или заданное
  window.localStorage.clear();
  if (save) {
    window.localStorage.setItem('flappykitty.save.v1', JSON.stringify({ epoch: 1, ...save }));
  }
  if (rawSave) window.localStorage.setItem('flappykitty.save.v1', rawSave); // испорченная запись — как есть
  // --- глобальные имена, которых ждут модули.
  // Копируем заново на каждую страницу: иначе после love.html игра увидела бы чужие document и location.
  // Не трогаем то, на чём держится сам Node (см. KEEP ниже).
  for (const key of Object.getOwnPropertyNames(globalThis)) {
    if (key in window || key.startsWith('__') || KEEP.has(key)) continue;
    try {
      delete globalThis[key];
    } catch (e) {
      // не всё можно удалить — не страшно
    }
  }
  // Не копируем из окна то, на чём держится сам Node: таймеры, промисы, консоль и сам объект globalThis
  // (скопировав globalThis/self/top, мы подменили бы Node-объект, и таймеры ушли бы в бесконечную рекурсию).
  const skip = new Set([
    'window', 'globalThis', 'self', 'top', 'parent', 'frames', 'document', 'location', 'localStorage',
    'sessionStorage', 'history', 'navigator', 'performance', 'console',
    'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate',
    'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame',
    'fetch', 'crypto', 'structuredClone', 'atob', 'btoa', 'URL', 'URLSearchParams', 'TextEncoder',
    'TextDecoder', 'AbortController', 'AbortSignal', 'Blob', 'FormData', 'Headers', 'Request', 'Response',
    'WebSocket', 'process', 'Buffer', 'module', 'require', 'exports',
  ]);
  for (const key of Object.getOwnPropertyNames(window)) {
    if (skip.has(key)) continue;
    try {
      globalThis[key] = window[key];
    } catch (e) {
      // некоторые свойства окна только для чтения — пропускаем
    }
  }
  Object.assign(globalThis, globals);
  // jsdom определяет window как свойство только для чтения внутри самого окна,
  // поэтому на globalThis его ставим через defineProperty — и заново на каждую страницу.
  const put = (name, value) => Object.defineProperty(globalThis, name, { value, writable: true, configurable: true, enumerable: true });
  put('window', window);
  put('document', window.document);
  put('location', window.location);
  put('localStorage', window.localStorage);
  put('sessionStorage', window.sessionStorage);
  put('navigator', window.navigator);
  // Кадры и matchMedia — из окна, но с нашими заглушками: модули зовут их без «window.»
  put('requestAnimationFrame', window.requestAnimationFrame);
  put('cancelAnimationFrame', window.cancelAnimationFrame);
  put('matchMedia', window.matchMedia);

  // Скрипты страницы выполняются в конце openPage: им нужны уже установленные глобальные имена.

  // Прочие модули страницы (site.js, love.js) выполняем сами: jsdom не умеет ES-модули файлом.
  // Игра грузится отдельно, через loadGame(), — её сценарии хотят управлять моментом старта.
  //
  // Важно: в Node модуль кэшируется на процесс, а в браузере — нет. Поэтому одну и ту же страницу
  // в процессе открывать дважды нельзя: второй раз она увидит сохранение, прочитанное первым.
  globalThis.__opened = globalThis.__opened || new Set();
  if (globalThis.__opened.has(file)) {
    throw new Error(
      `страница ${file} уже открывалась в этом процессе: в Node её модули берутся из кэша. ` +
        `Разнесите проверки по разным сценариям — каждый идёт в своём процессе.`
    );
  }
  globalThis.__opened.add(file);
  if (file !== 'play.html') {
    const srcs = Array.from(window.document.querySelectorAll('script[type="module"][src]')).map((s) => s.getAttribute('src'));
    for (const src of srcs) {
      await import(pathToFileURL(path.join(ROOT, src)).href + `?page=${globalThis.__pageNo}`);
      await wait(20);
    }
  }

  return { dom, window, document: window.document };
}

/** Загружает модуль игры заново (свежий кэш сохранения) и ждёт готовности экрана. */
export async function loadGame(bust = '') {
  await import(pathToFileURL(path.join(ROOT, 'assets/js/game/main.js')).href + bust);
  await wait(120);
  return globalThis.window.__fk;
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Нажимает элемент так, как это сделал бы палец. */
export function tap(el) {
  if (!el) throw new Error('нечего нажимать: элемента нет');
  el.dispatchEvent(new globalThis.window.MouseEvent('click', { bubbles: true, cancelable: true }));
  return el;
}

/** Видна ли кнопка/панель: атрибут hidden и display/visibility у самого элемента и у родителей. */
export function shown(el) {
  if (!el) return false;
  let node = el;
  while (node && node.nodeType === 1) {
    if (node.hidden) return false;
    const cs = globalThis.window.getComputedStyle(node);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    node = node.parentElement;
  }
  return true;
}

export const text = (sel) => (globalThis.document.querySelector(sel) || {}).textContent?.trim() ?? null;
export const q = (sel) => globalThis.document.querySelector(sel);
export const qa = (sel) => Array.from(globalThis.document.querySelectorAll(sel));

export const stored = () => JSON.parse(globalThis.localStorage.getItem('flappykitty.save.v1') || 'null');

/** Останавливает кадры игры: после этого таймеры не мешают завершить процесс. */
export function stop() {
  if (!globalThis.window) return;
  globalThis.window.__stopped = true;
  for (const id of globalThis.window.__raf) clearInterval(id);
  globalThis.window.__raf.clear();
}

/**
 * Проматывает текущий раунд, не трогая отрисовку:
 * 'win' — автопилот долетает до финиша (неуязвимый), 'lose' — Мия падает.
 * Экраны победы и проигрыша игра показывает сама по событию sim, но с задержкой
 * (1,5 с на победу и 0,35 с на проигрыш) — поэтому после прогона надо подождать.
 */
export function fastForward(fk, how, { hits = 0 } = {}) {
  const sim = fk.sim;
  const DT = 1 / 120;
  sim.flap();
  let i = 0;
  let left = hits;
  while ((sim.status === 'playing' || sim.status === 'dying') && i < 120 * 400) {
    if (how === 'win') {
      if (left > 0 && i === 240) {
        sim.inv = 0;
        sim.hit('test');
        left--;
      }
      sim.inv = Math.max(sim.inv, 0.5);
      if (i % 15 === 0) {
        const wx = sim.dist + sim.miaX;
        const g = sim.gates.find((x) => x.x + x.w > wx - 20);
        if (sim.mia.y + sim.mia.vy * 0.07 > (g ? g.gapY + 22 : 330)) sim.flap();
      }
    }
    sim.step(DT);
    for (const ev of sim.events) fk.onEvent(ev);
    sim.events.length = 0;
    i++;
  }
  return { status: sim.status, stars: sim.stars(), hearts: sim.hearts, passed: sim.passed };
}

/** Ждёт, пока экран станет нужным (или истечёт время). */
export async function waitScreen(fk, name, ms = 4000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (fk.screen === name) return true;
    await wait(30);
  }
  throw new Error(`экран не сменился на «${name}»: сейчас «${fk.screen}»`);
}
