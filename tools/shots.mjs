/* Кадры раундов для главной страницы: рисует настоящий Renderer игры на canvas в Node.
   Запуск: npm i --no-save @napi-rs/canvas && node tools/shots.mjs [номера раундов]
   Без чисел — все раунды третьего уровня. Кадры кладутся в assets/img/shots/.

   Это замена браузера: в песочнице без системных библиотек Chromium не запускается,
   а холст игры от этого не зависит — ему нужен только 2d-контекст и картинка облика. */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { Renderer } from '../assets/js/game/render.js';
import { Sim } from '../assets/js/game/sim.js';
import { ROUNDS, SKINS, WORLD } from '../assets/js/game/levels.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const W = 540; // ширина кадра в пикселях, как у прежних снимков
const H = 996;

// render.js трогает только эти два имени; в браузере они есть всегда
globalThis.window = { devicePixelRatio: 1 };
globalThis.document = {
  createElement(tag) {
    if (tag !== 'canvas') throw new Error('render.js просит не canvas: ' + tag);
    return createCanvas(1, 1);
  },
};

const canvas = createCanvas(W, H);
// размеры в CSS-пикселях, чтобы resize() посчитал масштаб как в игре на телефоне
Object.defineProperty(canvas, 'clientWidth', { value: W });
Object.defineProperty(canvas, 'clientHeight', { value: H });

const renderer = new Renderer(canvas);
renderer.resize();

const skin = SKINS[0];
const skinImg = await loadImage(path.join(ROOT, skin.src));

// В браузере makeSticker берёт настоящий <img>; здесь картинку из Node надо завернуть так,
// чтобы render.js увидел у неё naturalWidth/naturalHeight и смог нарисовать её сам.
function htmlImage(img) {
  // render.js читает у картинки только naturalWidth/naturalHeight (оба — геттеры без сеттеров),
  // поэтому оборачиваем её в отдельный объект, а рисуем через drawImage самой картинки.
  return {
    naturalWidth: img.width,
    naturalHeight: img.height,
    width: img.width,
    height: img.height,
    draw(ctx, ...args) {
      ctx.drawImage(img, ...args);
    },
  };
}
// setSkin зовёт makeSticker, который рисует DOM-картинку — в Node так нельзя.
// Ставим облик и стикер напрямую: стикер лучше вырезать из настоящей картинки (см. sticker ниже).
renderer.skin = skin;

// makeSticker рисует картинку — подменим её содержимое на настоящую: render.js ждёт HTMLImageElement.
// Проще: пересобрать стикер самим, повторив логику makeSticker из render.js.
function sticker(canvasApi, img, worldW) {
  const px = Math.ceil(worldW * 3);
  const ratio = img.height / img.width;
  const h = Math.ceil(px * ratio);
  const pad = Math.ceil(px * 0.04);
  const c = canvasApi.createCanvas(px + pad * 2, h + pad * 2);
  const x = c.getContext('2d');
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    x.drawImage(img, pad + Math.cos(a) * pad * 0.85, pad + Math.sin(a) * pad * 0.85, px, h);
  }
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = '#FFFFFF';
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  x.drawImage(img, pad, pad, px, h);
  return { canvas: c, ratio, pad: pad / px };
}
renderer.sticker = sticker({ createCanvas }, skinImg, skin.w);

const ids = process.argv.slice(2).map(Number).filter(Boolean);
const list = ids.length ? ROUNDS.filter((r) => ids.includes(r.id)) : ROUNDS.filter((r) => r.level === 3);

for (const r of list) {
  const sim = new Sim({ mode: 'story', roundId: r.id, viewW: renderer.viewW, seed: 20260521 + r.id });
  sim.flap();

  // Кадр нужен не пустой: ждём момент, когда в кадре есть и Мия, и хоть одна опасность рядом с ней.
  // «Рядом» — чтобы на картинке было видно, с чем тут играют, а не пустое небо.
  const framed = () =>
    sim.hazards.some((h) => {
      const sx = h.x - sim.dist;
      return sx > 70 && sx < renderer.viewW - 70 && Math.abs(h.y - sim.mia.y) < 240;
    });
  const advance = () => {
    const wx = sim.dist + sim.miaX;
    const g = sim.gates.find((x) => x.x + x.w > wx - WORLD.RADIUS);
    const target = g ? g.gapY + 22 : 330;
    if (sim.mia.y + sim.mia.vy * 0.07 > target) sim.flap();
  };

  // проматываем к середине раунда: там уже есть ворота, обитатели и мелочи мира
  const warm = 120 * 14;
  let shot = null;
  for (let i = 0; i < warm + 120 * 40 && !shot; i++) {
    if (i % 15 === 0) advance();
    sim.step(1 / 120);
    sim.events.length = 0;
    if (i < warm) continue;
    if (i % 3 === 0) {
      renderer.draw(sim, 1 / 120);
      if (framed()) shot = canvas.toBuffer('image/png');
    }
  }
  if (!shot) {
    renderer.draw(sim, 0.016);
    shot = canvas.toBuffer('image/png');
  }
  const out = path.join(ROOT, 'assets/img/shots', `${r.id}-${r.theme}.webp`);
  fs.writeFileSync('/tmp/shot.png', shot);
  const { execFileSync } = await import('node:child_process');
  execFileSync('convert', ['/tmp/shot.png', '-quality', '82', out]);
  console.log('✓', path.relative(ROOT, out), `(${Math.round(fs.statSync(out).size / 1024)} КБ)`);
}
