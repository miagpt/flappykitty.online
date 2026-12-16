/* Десять миров третьего уровня «Однажды в Пхукете».
   Отдельный файл: themes.js и так большой, а глава 3 живёт по своим правилам.
   Каждая тема — { name, ambient, hud, sky, far, ground, column }; колонна рисуется
   в прямоугольнике x,y,w,h, capAt = 'top' | 'bottom' — с какой стороны просвет. */

import { WORLD } from './levels.js';

const G = WORLD.GROUND;
const TAU = Math.PI * 2;
const mod = (n, m) => ((n % m) + m) % m;

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function vgrad(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach((c, i) => g.addColorStop(Array.isArray(c) ? c[0] : i / (stops.length - 1), Array.isArray(c) ? c[1] : c));
  return g;
}
function hgrad(ctx, x0, x1, stops) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
/** Повторяющийся слой с параллаксом. */
function tile(W, scroll, factor, period, draw, pad = 0) {
  const off = scroll * factor;
  const first = Math.floor((off - pad) / period);
  const last = Math.floor((off + W + pad) / period);
  for (let i = first; i <= last; i++) draw(i * period - off, i);
}
function colOutline(ctx, x, y, w, h, color, lw = 2.5) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.strokeRect(x, y, w, h);
}
/** Волна-гребень: пологая дуга с пеной. */
function wave(ctx, x, y, w, h, color, foam) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + w * 0.5, y - h, x + w, y);
  ctx.lineTo(x + w, y + h * 0.5);
  ctx.lineTo(x, y + h * 0.5);
  ctx.closePath();
  ctx.fill();
  if (foam) {
    ctx.strokeStyle = foam;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 4, y - 1);
    ctx.quadraticCurveTo(x + w * 0.5, y - h, x + w - 4, y - 1);
    ctx.stroke();
  }
}

/* ---------- помощники для самих миров ---------- */

/** Самолёт сбоку, нос смотрит вправо. */
function planeShape(ctx, x, y, L, body, trim, fin) {
  const H = L * 0.17;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.34, -H * 0.3);
  ctx.lineTo(-L * 0.48, -H * 2.3);
  ctx.lineTo(-L * 0.36, -H * 2.3);
  ctx.lineTo(-L * 0.2, -H * 0.3);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.moveTo(-L * 0.05, -H * 0.2);
  ctx.lineTo(-L * 0.3, -H * 1.7);
  ctx.lineTo(-L * 0.16, -H * 1.7);
  ctx.lineTo(L * 0.14, -H * 0.2);
  ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, L * 0.5, H, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.ellipse(L * 0.28, -H * 0.12, L * 0.1, H * 0.34, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  for (let k = 0; k < 5; k++) ctx.fillRect(-L * 0.2 + k * L * 0.09, -H * 0.16, L * 0.03, H * 0.22);
  ctx.restore();
}

/** Пальма. */
function palm(ctx, x, baseY, h, lean = 0.25) {
  ctx.save();
  ctx.strokeStyle = '#9A7B52';
  ctx.lineWidth = Math.max(5, h * 0.05);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + lean * h * 0.5, baseY - h * 0.6, x + lean * h, baseY - h);
  ctx.stroke();
  const tx = x + lean * h;
  const ty = baseY - h;
  ctx.strokeStyle = '#4E8A55';
  ctx.lineWidth = Math.max(3, h * 0.028);
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI * 0.95 + (k / 6) * Math.PI * 0.9;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.cos(a) * h * 0.3, ty + Math.sin(a) * h * 0.22 - h * 0.06, tx + Math.cos(a) * h * 0.46, ty + Math.sin(a) * h * 0.38);
    ctx.stroke();
  }
  ctx.fillStyle = '#3F7448';
  ctx.beginPath();
  ctx.arc(tx + 6, ty + 8, Math.max(4, h * 0.035), 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Длиннохвостая лодка: корпус, навес, мотор на длинной штанге. */
function longtail(ctx, x, y, len) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#E8D9BE';
  ctx.beginPath();
  ctx.moveTo(-len * 0.5, 0);
  ctx.quadraticCurveTo(-len * 0.2, len * 0.14, len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.1, len * 0.22, -len * 0.5, 0);
  ctx.fill();
  ctx.fillStyle = '#F2C48A';
  ctx.fillRect(-len * 0.18, -len * 0.12, len * 0.4, len * 0.07);
  ctx.strokeStyle = '#C49A62';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-len * 0.18, 0);
  ctx.lineTo(-len * 0.18, -len * 0.12);
  ctx.moveTo(len * 0.22, 0);
  ctx.lineTo(len * 0.22, -len * 0.12);
  ctx.stroke();
  ctx.strokeStyle = '#6B5A44';
  ctx.lineWidth = Math.max(2, len * 0.02);
  ctx.beginPath();
  ctx.moveTo(len * 0.4, -len * 0.01);
  ctx.lineTo(len * 0.95, len * 0.16);
  ctx.stroke();
  ctx.fillStyle = '#4A4238';
  ctx.beginPath();
  ctx.arc(len * 0.95, len * 0.16, Math.max(3, len * 0.04), 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Известняковая скала, как на Пхи-Пхи. */
function karst(ctx, x, baseY, w, h, tone = 0) {
  const dark = ['#7E8A80', '#6E7F7B', '#8C857A'][mod(tone, 3)];
  const light = ['#AEB8A2', '#9FB2A6', '#BCB29E'][mod(tone, 3)];
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, baseY);
  ctx.lineTo(x - w * 0.34, baseY - h * 0.55);
  ctx.lineTo(x - w * 0.16, baseY - h * 0.86);
  ctx.lineTo(x + w * 0.06, baseY - h);
  ctx.lineTo(x + w * 0.3, baseY - h * 0.78);
  ctx.lineTo(x + w * 0.46, baseY - h * 0.4);
  ctx.lineTo(x + w * 0.5, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.16, baseY - h * 0.86);
  ctx.lineTo(x + w * 0.06, baseY - h);
  ctx.lineTo(x + w * 0.3, baseY - h * 0.78);
  ctx.lineTo(x + w * 0.12, baseY - h * 0.6);
  ctx.lineTo(x - w * 0.1, baseY - h * 0.66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(86,124,84,.8)';
  for (let k = 0; k < 5; k++) {
    ctx.beginPath();
    ctx.arc(x - w * 0.1 + hash(tone * 17 + k) * w * 0.3, baseY - h * (0.82 + hash(k) * 0.12), w * (0.05 + hash(k + 3) * 0.06), 0, TAU);
    ctx.fill();
  }
}

/** Китайско-португальский дом в два этажа с аркадой и ставнями. */
function shophouse(ctx, x, baseY, w, h, color, shutter) {
  ctx.fillStyle = color;
  ctx.fillRect(x, baseY - h, w, h);
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.fillRect(x, baseY - h, w, 8);
  ctx.fillRect(x + 6, baseY - h * 0.52, w - 12, 5);
  ctx.fillStyle = 'rgba(80,60,50,.32)';
  for (let k = 0; k < 3; k++) {
    const aw = (w - 24) / 3;
    ctx.beginPath();
    ctx.moveTo(x + 9 + k * aw, baseY);
    ctx.lineTo(x + 9 + k * aw, baseY - h * 0.2);
    ctx.quadraticCurveTo(x + 9 + k * aw + aw / 2, baseY - h * 0.3, x + 9 + (k + 1) * aw, baseY - h * 0.2);
    ctx.lineTo(x + 9 + (k + 1) * aw, baseY);
    ctx.fill();
  }
  for (let k = 0; k < 2; k++) {
    const wx = x + w * 0.16 + k * w * 0.42;
    ctx.fillStyle = shutter;
    ctx.fillRect(wx, baseY - h * 0.42, w * 0.26, h * 0.2);
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.fillRect(wx + 3, baseY - h * 0.39, w * 0.26 - 6, h * 0.14);
  }
}

/** Кратонг: лотос из бананового листа со свечкой. */
function krathong(ctx, x, y, s) {
  ctx.fillStyle = '#7FBF6A';
  ctx.beginPath();
  ctx.ellipse(x, y, s, s * 0.42, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#A6D98C';
  for (let k = 0; k < 5; k++) {
    const a = Math.PI + (k / 4) * Math.PI;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * s * 0.62, y - s * 0.1, s * 0.22, s * 0.3, a * 0.3, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#FFF2C0';
  ctx.beginPath();
  ctx.arc(x, y - s * 0.18, s * 0.22, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,196,90,.9)';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.28, s * 0.07, s * 0.14, 0, 0, TAU);
  ctx.fill();
}

/** Золотая пагода-чеди. */
function chedi(ctx, x, baseY, w, h) {
  const steps = 6;
  for (let k = 0; k < steps; k++) {
    const f = k / steps;
    const sw = w * (1 - f * 0.72);
    const sy = baseY - h * f;
    ctx.fillStyle = k % 2 ? '#E8C77E' : '#DFB96C';
    ctx.fillRect(x - sw / 2, sy - h / steps, sw, h / steps);
  }
  ctx.fillStyle = '#D9AE5F';
  ctx.beginPath();
  ctx.moveTo(x, baseY - h * 1.24);
  ctx.lineTo(x - w * 0.1, baseY - h);
  ctx.lineTo(x + w * 0.1, baseY - h);
  ctx.fill();
  ctx.fillStyle = '#FFE7A8';
  ctx.beginPath();
  ctx.arc(x, baseY - h * 1.28, w * 0.05, 0, TAU);
  ctx.fill();
}


/** Грибная лампа над прилавком ночного рынка. */
function marquee(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(255,214,150,.55)';
  ctx.fillRect(x, y, w, 6);
  for (let k = 0; k < 3; k++) {
    const lx = x + 34 + k * ((w - 68) / 2);
    ctx.fillStyle = '#FFD98A';
    ctx.beginPath();
    ctx.arc(lx, y + 22, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,.22)';
    ctx.beginPath();
    ctx.arc(lx, y + 22, 15, 0, TAU);
    ctx.fill();
  }
}

/** Прилавок ночного рынка: тент в полоску, лотки и пар над сковородой. */
function stall(ctx, x, baseY, w, a, b) {
  ctx.fillStyle = '#3E3244';
  ctx.fillRect(x + 6, baseY - 96, w - 12, 96);
  // тент в полоску
  for (let k = 0; k < 6; k++) {
    ctx.fillStyle = k % 2 ? a : b;
    ctx.beginPath();
    ctx.moveTo(x + 2 + (k * (w - 4)) / 6, baseY - 150);
    ctx.lineTo(x + 2 + ((k + 1) * (w - 4)) / 6, baseY - 150);
    ctx.lineTo(x + 2 + ((k + 1) * (w - 4)) / 6, baseY - 102);
    ctx.lineTo(x + 2 + (k * (w - 4)) / 6, baseY - 102);
    ctx.closePath();
    ctx.fill();
  }
  for (let k = 0; k < 4; k++) {
    ctx.fillStyle = 'rgba(255,214,150,.85)';
    ctx.beginPath();
    ctx.arc(x + 18 + k * ((w - 36) / 3), baseY - 92, 3.4, 0, TAU);
    ctx.fill();
  }
  // пар
  ctx.strokeStyle = 'rgba(255,240,214,.22)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.4, baseY - 88);
  ctx.quadraticCurveTo(x + w * 0.3, baseY - 112, x + w * 0.42, baseY - 128);
  ctx.stroke();
}

/** Чеди-ориентир: белый столб с золотым шпилем (для смотровой у Биг Будды). */
function spire(ctx, x, baseY, h) {
  ctx.fillStyle = '#F3EADC';
  ctx.fillRect(x - 12, baseY - h, 24, h);
  ctx.fillStyle = '#E3D2B6';
  ctx.fillRect(x - 4, baseY - h, 8, h);
  ctx.fillStyle = '#EBC66A';
  ctx.beginPath();
  ctx.moveTo(x - 18, baseY - h);
  ctx.lineTo(x, baseY - h - 54);
  ctx.lineTo(x + 18, baseY - h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,238,186,.8)';
  ctx.beginPath();
  ctx.arc(x, baseY - h - 60, 5, 0, TAU);
  ctx.fill();
}

/* ============================================================
   МИРЫ
   ============================================================ */

export const PHUKET_THEMES = {
  /* ---------- 21. Аэропорт дома: рассвет, чемодан, взлётное поле ---------- */
  airport: {
    name: 'Аэропорт дома',
    ambient: 'pollen',
    hud: '#5A4A3A',
    sky(ctx, W, VH) {
      ctx.fillStyle = vgrad(ctx, 0, G, ['#F8CFAE', '#FDE4C8', '#FFF6E6']);
      ctx.fillRect(0, -90, W, VH + 90);
      ctx.fillStyle = 'rgba(255,246,214,.85)';
      ctx.beginPath();
      ctx.arc(W * 0.72, G - 150, 66, 0, TAU);
      ctx.fill();
    },
    far(ctx, W, scroll) {
      // дальние самолёты на поле
      tile(W, scroll, 0.06, 520, (x, i) => {
        ctx.globalAlpha = 0.25;
        planeShape(ctx, x + 150, G - 210, 120, '#FFFFFF', '#D8DEE6', '#F0F3F6');
        ctx.globalAlpha = 1;
      }, 260);
      // диспетчерская вышка
      tile(W, scroll, 0.12, 700, (x) => {
        ctx.fillStyle = 'rgba(190,200,210,.5)';
        ctx.fillRect(x + 120, G - 300, 22, 300);
        ctx.fillStyle = 'rgba(214,224,232,.65)';
        rr(ctx, x + 104, G - 348, 54, 52, 8);
        ctx.fill();
      }, 350);
      // огни взлётной полосы
      tile(W, scroll, 0.3, 90, (x, i) => {
        ctx.fillStyle = i % 2 ? 'rgba(255,205,120,.55)' : 'rgba(255,255,255,.4)';
        ctx.beginPath();
        ctx.arc(x + 40, G - 40, 4, 0, TAU);
        ctx.fill();
      }, 45);
    },
    ground(ctx, W, VH, scroll) {
      ctx.fillStyle = '#6E6A64';
      ctx.fillRect(0, G, W, VH - G);
      ctx.fillStyle = '#8E8A82';
      ctx.fillRect(0, G, W, 8);
      tile(W, scroll, 1, 160, (x, i) => {
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.fillRect(x + 20, G + 34, 80, 7);
        ctx.fillStyle = 'rgba(255,255,255,.18)';
        ctx.fillRect(x + 100, G + 34, 40, 7);
      }, 80);
    },
    column(ctx, x, y, w, h, capAt, seed) {
      // багажная стойка: чемоданы, поставленные друг на друга
      const cols = ['#E6A05E', '#7FA9C9', '#D98FA6', '#9CC79A'];
      for (let k = 0; k * 54 < h; k++) {
        const bh = Math.min(46, h - k * 54);
        if (bh < 6) break;
        ctx.fillStyle = cols[(Math.floor(seed) + k) % 4];
        rr(ctx, x + 10 + (k % 2) * 4, y + k * 54, w - 20 - (k % 2) * 8, bh, 6);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.fillRect(x + w / 2 - 8, y + k * 54 + bh * 0.42, 16, 4);
      }
      colOutline(ctx, x + 10, y, w - 20, h, '#9A8468');
      if (capAt === 'top') {
        // бортовой трап
        ctx.fillStyle = '#DDE3E8';
        rr(ctx, x + 4, y - 18, w - 8, 16, 4);
        ctx.fill();
      } else {
        ctx.fillStyle = '#6E6A64';
        ctx.fillRect(x + 6, y + h - 8, w - 12, 8);
      }
    },
  },

  /* ---------- 22. Ночная гроза над заливом ---------- */
  typhoon: {
    name: 'Ночная гроза',
    ambient: 'rain',
    hud: '#E8EEFF',
    dark: true,
    sky(ctx, W, VH, t) {
      ctx.fillStyle = vgrad(ctx, 0, G, ['#1B2540', '#26344F', '#3A4A66']);
      ctx.fillRect(0, -90, W, VH + 90);
      // всполохи в облаках
      const flash = Math.pow(Math.max(0, Math.sin(t * 0.7) * Math.sin(t * 1.9)), 8);
      if (flash > 0.05) {
        ctx.fillStyle = `rgba(200,220,255,${flash * 0.35})`;
        ctx.fillRect(0, -90, W, VH + 90);
      }
      // тучи
      tile(W, 0, 0, 300, (x, i) => {
        ctx.fillStyle = ['rgba(40,52,78,.9)', 'rgba(52,64,92,.85)'][mod(i, 2)];
        ctx.beginPath();
        ctx.ellipse(x + 90, 60 + hash(i) * 70, 130, 46, 0, 0, TAU);
        ctx.ellipse(x + 200, 40 + hash(i + 4) * 60, 90, 34, 0, 0, TAU);
        ctx.fill();
      }, 150);
    },
    far(ctx, W, scroll) {
      // далёкие огни острова
      tile(W, scroll, 0.15, 380, (x, i) => {
        ctx.fillStyle = 'rgba(255,214,150,.5)';
        for (let k = 0; k < 7; k++) {
          ctx.beginPath();
          ctx.arc(x + 30 + hash(i * 9 + k) * 300, G - 120 - hash(i + k) * 90, 2.2, 0, TAU);
          ctx.fill();
        }
      }, 190);
      // море
      tile(W, scroll, 0.35, 120, (x, i) => wave(ctx, x, G - 70 + (i % 3) * 10, 120, 12, 'rgba(70,96,130,.65)', 'rgba(180,205,235,.35)'), 60);
      tile(W, scroll, 0.55, 160, (x, i) => wave(ctx, x, G - 30 + (i % 2) * 8, 160, 16, 'rgba(52,74,104,.8)', 'rgba(200,220,245,.4)'), 80);
    },
    ground(ctx, W, VH, scroll) {
      ctx.fillStyle = '#22304A';
      ctx.fillRect(0, G, W, VH - G);
      ctx.fillStyle = 'rgba(150,180,220,.35)';
      ctx.fillRect(0, G, W, 5);
      tile(W, scroll, 1, 90, (x, i) => {
        ctx.fillStyle = 'rgba(180,205,240,.2)';
        ctx.fillRect(x + 10, G + 20 + (i % 3) * 14, 60, 3);
      }, 45);
    },
    column(ctx, x, y, w, h, capAt, seed) {
      // столб дождя и молнии
      ctx.fillStyle = hgrad(ctx, x, x + w, ['#2C3A58', '#46597F', '#2C3A58']);
      ctx.fillRect(x + 6, y, w - 12, h);
      ctx.strokeStyle = 'rgba(185,212,255,.45)';
      ctx.lineWidth = 2;
      for (let k = 0; k < 16; k++) {
        const yy = y + hash(seed + k * 3.1) * h;
        ctx.beginPath();
        ctx.moveTo(x + 10 + hash(k + seed) * (w - 20), yy);
        ctx.lineTo(x + 6 + hash(k + seed) * (w - 20), yy + 26);
        ctx.stroke();
      }
      colOutline(ctx, x + 6, y, w - 12, h, '#8FA9D6');
      if (capAt === 'top') {
        ctx.fillStyle = 'rgba(214,228,255,.9)';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y - 4, w * 0.55, 14, 0, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(120,150,200,.5)';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h, w / 2 + 6, 10, 0, 0, TAU);
        ctx.fill();
      }
    },
  },

  /* ---------- 23. Посадочная полоса: Май Кхао ---------- */
  runway: {
    name: 'Посадочная полоса',
    ambient: 'pollen',
    hud: '#3F4A3A',
    sky(ctx, W, VH) {
      ctx.fillStyle = vgrad(ctx, 0, G, ['#8ED2F0', '#BEE8F8', '#F2FBFF']);
      ctx.fillRect(0, -90, W, VH + 90);
      ctx.fillStyle = 'rgba(255,250,225,.5)';
      ctx.beginPath();
      ctx.arc(W * 0.24, G - 210, 54, 0, TAU);
      ctx.fill();
      // облака
      tile(W, 0, 0, 380, (x, i) => {
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.beginPath();
        ctx.ellipse(x + 100, 120 + hash(i) * 90, 70, 26, 0, 0, TAU);
        ctx.ellipse(x + 170, 110 + hash(i + 2) * 90, 54, 22, 0, 0, TAU);
        ctx.fill();
      }, 190);
    },
    far(ctx, W, scroll) {
      // самолёт, который садится
      tile(W, scroll, 0.08, 760, (x) => {
        ctx.globalAlpha = 0.35;
        planeShape(ctx, x + 240, G - 380, 190, '#FFFFFF', '#E3E9EF', '#F4F7FA');
        ctx.globalAlpha = 1;
      }, 380);
      // лес казуарин за полосой
      tile(W, scroll, 0.16, 90, (x, i) => {
        ctx.fillStyle = 'rgba(96,138,96,.55)';
        ctx.beginPath();
        ctx.arc(x + 45, G - 110 - hash(i) * 40, 34 + hash(i + 2) * 16, 0, TAU);
        ctx.fill();
      }, 45);
      // море за пляжем
      ctx.fillStyle = 'rgba(96,190,206,.5)';
      ctx.fillRect(0, G - 96, W, 44);
      tile(W, scroll, 0.4, 140, (x, i) => wave(ctx, x, G - 66 + (i % 2) * 8, 140, 10, 'rgba(120,205,220,.65)', 'rgba(255,255,255,.5)'), 70);
    },
    ground(ctx, W, VH, scroll) {
      ctx.fillStyle = '#E8D9B4';
      ctx.fillRect(0, G, W, VH - G);
      ctx.fillStyle = '#F5E9C8';
      ctx.fillRect(0, G, W, 8);
      tile(W, scroll, 1, 170, (x, i) => {
        ctx.fillStyle = 'rgba(190,165,120,.35)';
        ctx.beginPath();
        ctx.ellipse(x + 60, G + 30 + (i % 2) * 12, 34, 6, 0, 0, TAU);
        ctx.fill();
      }, 85);
    },
    column(ctx, x, y, w, h, capAt, seed) {
      // колонна — посадочная полоса с огнями
      ctx.fillStyle = hgrad(ctx, x, x + w, ['#565A5E', '#7A7F84', '#565A5E']);
      ctx.fillRect(x + 4, y, w - 8, h);
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      for (let k = 0; k * 40 < h; k++) ctx.fillRect(x + w / 2 - 5, y + 16 + k * 40, 10, 18);
      colOutline(ctx, x + 4, y, w - 8, h, '#3C4044');
      if (capAt === 'top') {
        // посадочные огни
        for (let k = 0; k < 3; k++) {
          ctx.fillStyle = k === 1 ? '#8CFFB0' : '#FFE08A';
          ctx.beginPath();
          ctx.arc(x + w * 0.25 + k * w * 0.25, y - 6, 4.5, 0, TAU);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = '#E8D9B4';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h, w / 2 + 2, 8, 0, 0, TAU);
        ctx.fill();
      }
    },
  },

  /* ---------- 24. Пляж Патонг ---------- */
  patong: {
    name: 'Пляж Патонг',
    ambient: 'pollen',
    hud: '#3E4E5E',
    sky(ctx, W, VH) {
      ctx.fillStyle = vgrad(ctx, 0, G, ['#5FC0E8', '#9BDCF2', '#EAF9FF']);
      ctx.fillRect(0, -90, W, VH + 90);
      ctx.fillStyle = 'rgba(255,252,214,.9)';
      ctx.beginPath();
      ctx.arc(W * 0.78, 120, 52, 0, TAU);
      ctx.fill();
    },
    far(ctx, W, scroll) {
      // отели и зонты у воды
      tile(W, scroll, 0.1, 210, (x, i) => {
        const h = 120 + hash(i) * 150;
        ctx.fillStyle = ['rgba(226,240,246,.85)', 'rgba(246,232,224,.85)', 'rgba(214,238,232,.85)'][mod(i, 3)];
        ctx.fillRect(x + 20, G - 120 - h, 150, h);
        ctx.fillStyle = 'rgba(120,170,190,.45)';
        for (let r = 0; r < Math.floor(h / 40); r++) for (let c = 0; c < 4; c++) ctx.fillRect(x + 34 + c * 34, G - 120 - h + 18 + r * 40, 20, 18);
      }, 105);
      // море
      ctx.fillStyle = 'rgba(84,190,214,.55)';
      ctx.fillRect(0, G - 108, W, 56);
      tile(W, scroll, 0.4, 120, (x, i) => wave(ctx, x, G - 80 + (i % 3) * 9, 120, 12, 'rgba(120,214,232,.7)', 'rgba(255,255,255,.65)'), 60);
      tile(W, scroll, 0.7, 170, (x, i) => wave(ctx, x, G - 44 + (i % 2) * 8, 170, 14, 'rgba(72,170,200,.65)', 'rgba(255,255,255,.75)'), 85);
    },
    ground(ctx, W, VH, scroll) {
      ctx.fillStyle = '#F2E3BF';
      ctx.fillRect(0, G, W, VH - G);
      ctx.fillStyle = '#FBF1D8';
      ctx.fillRect(0, G, W, 8);
      tile(W, scroll, 1, 130, (x, i) => {
        // полосы от волн и ракушки
        ctx.fillStyle = 'rgba(210,186,140,.35)';
        ctx.beginPath();
        ctx.ellipse(x + 50, G + 26 + (i % 3) * 12, 44, 5, 0, 0, TAU);
        ctx.fill();
        if (i % 4 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,.85)';
          ctx.beginPath();
          ctx.arc(x + 100, G + 22, 4, 0, TAU);
          ctx.fill();
        }
      }, 65);
    },
    column(ctx, x, y, w, h, capAt, seed) {
      // шезлонг с зонтом
      ctx.fillStyle = hgrad(ctx, x, x + w, ['#F6F2E6', '#FFFFFF', '#EDE7D6']);
      rr(ctx, x + 8, y, w - 16, h, 10);
      ctx.fill();
      colOutline(ctx, x + 8, y, w - 16, h, '#C9BE9E');
      ctx.strokeStyle = 'rgba(200,190,160,.6)';
      ctx.lineWidth = 2;
      for (let k = 1; k < 6; k++) {
        ctx.beginPath();
        ctx.moveTo(x + 8, y + (h * k) / 6);
        ctx.lineTo(x + w - 8, y + (h * k) / 6);
        ctx.stroke();
      }
      const stripe = ['#F58CA5', '#5FC0E8', '#F4C97B'][Math.floor(seed) % 3];
      if (capAt === 'top') {
        ctx.fillStyle = stripe;
        ctx.beginPath();
        ctx.moveTo(x - 4, y + 6);
        ctx.quadraticCurveTo(x + w / 2, y - 40, x + w + 4, y + 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.moveTo(x + 4 + k * (w / 4), y + 6);
          ctx.quadraticCurveTo(x + w / 2, y - 34, x + 12 + k * (w / 3), y + 6);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = 'rgba(230,215,180,.6)';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h, w / 2, 8, 0, 0, TAU);
        ctx.fill();
      }
    },
  },

  /* ---------- 25. Лодка к островам: Пхи-Пхи ---------- */
  longtail: {
    name: 'Лодка к островам',
    ambient: 'pollen',
    hud: '#2E5748',
    sky(ctx, W, VH) {
      ctx.fillStyle = vgrad(ctx, 0, G, ['#7BD2E4', '#AEE8F2', '#ECFBFF']);
      ctx.fillRect(0, -90, W, VH + 90);
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.beginPath();
      ctx.arc(W * 0.2, 120, 46, 0, TAU);
      ctx.fill();
    },
    far(ctx, W, scroll) {
      // известняковые скалы
      tile(W, scroll, 0.09, 460, (x, i) => karst(ctx, x + 160, G - 90, 220 + hash(i) * 90, 300 + hash(i + 3) * 150, i), 230);
      tile(W, scroll, 0.2, 520, (x, i) => karst(ctx, x + 300, G - 80, 170 + hash(i) * 70, 220 + hash(i + 5) * 120, i + 1), 260);
      // бирюзовая лагуна
      ctx.fillStyle = 'rgba(64,196,190,.7)';
      ctx.fillRect(0, G - 100, W, 52);
      tile(W, scroll, 0.45, 150, (x, i) => wave(ctx, x, G - 74 + (i % 2) * 9, 150, 12, 'rgba(104,220,208,.7)', 'rgba(255,255,255,.7)'), 75);
      tile(W, scroll, 0.75, 190, (x, i) => wave(ctx, x, G - 36 + (i % 2) * 7, 190, 14, 'rgba(52,170,166,.7)', 'rgba(255,255,255,.8)'), 95);
      // лодки вдалеке
      tile(W, scroll, 0.3, 600, (x) => {
        ctx.globalAlpha = 0.7;
        longtail(ctx, x + 200, G - 88 + Math.sin(x * 0.01) * 3, 90);
        ctx.globalAlpha = 1;
      }, 300);
    },
    ground(ctx, W, VH, scroll) {
      ctx.fillStyle = '#2E9E9C';
      ctx.fillRect(0, G, W, VH - G);
      ctx.fillStyle = '#7DE0D2';
      ctx.fillRect(0, G, W, 6);
      tile(W, scroll, 1, 100, (x, i) => {
        ctx.strokeStyle = 'rgba(255,255,255,.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 20, G + 22 + (i % 3) * 12);
        ctx.quadraticCurveTo(x + 45, G + 14 + (i % 3) * 12, x + 70, G + 22 + (i % 3) * 12);
        ctx.stroke();
      }, 50);
    },
    column(ctx, x, y, w, h, capAt, seed) {
      // колонна — сталагмит в воде
      const sky = hgrad(ctx, x, x + w, ['#8FA98E', '#C4D2B2', '#7E9A86']);
      ctx.fillStyle = sky;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5, y);
      ctx.lineTo(x + w * 0.86, y + h * 0.5);
      ctx.lineTo(x + w * 0.74, y + h);
      ctx.lineTo(x + w * 0.26, y + h);
      ctx.lineTo(x + w * 0.14, y + h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(70,96,78,.5)';
      ctx.lineWidth = 2;
      for (let k = 1; k < 6; k++) {
        ctx.beginPath();
        ctx.moveTo(x + w * (0.14 + k * 0.12), y + h * 0.3);
        ctx.lineTo(x + w * (0.16 + k * 0.11), y + h * 0.9);
        ctx.stroke();
      }
      if (capAt === 'top') {
        ctx.fillStyle = '#5F8E68';
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.arc(x + w * 0.3 + k * w * 0.14, y + 4, w * 0.11, 0, TAU);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h, w / 2, 10, 0, 0, TAU);
        ctx.fill();
      }
    },
  },

  /* ---------- 26. Красный флаг: Карон ---------- */
  karon: {
    name: 'Красный флаг',
    ambient: 'spray',
    hud: '#5A4A3E',
    sky(ctx, W, VH) {
      ctx.fillStyle = vgrad(ctx, 0, G, ['#6FBFD8', '#A9DDE6', '#E6F2E4']);
      ctx.fillRect(0, -90, W, VH + 90);
      ctx.fillStyle = 'rgba(255,255,255,.65)';
      tile(W, 0, 0, 340, (x, i) => {
        ctx.beginPath();
        ctx.ellipse(x + 120, 100 + hash(i) * 80, 84, 30, 0, 0, TAU);
        ctx.fill();
      }, 170);
    },
    far(ctx, W, scroll) {
      // полоса течения и буруны
      ctx.fillStyle = 'rgba(96,168,180,.6)';
      ctx.fillRect(0, G - 120, W, 110);
      tile(W, scroll, 0.28, 210, (x, i) => {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(122,138,120,.5)' : 'rgba(88,150,164,.6)';
        ctx.beginPath();
        ctx.moveTo(x + 40, G - 20);
        ctx.lineTo(x + 140, G - 20);
        ctx.lineTo(x + 100, G - 118);
        ctx.lineTo(x + 70, G - 118);
        ctx.closePath();
        ctx.fill();
      }, 105);
      tile(W, scroll, 0.5, 140, (x, i) => wave(ctx, x, G - 40 + (i % 2) * 10, 140, 16, 'rgba(64,140,156,.7)', 'rgba(255,255,255,.85)'), 70);
      // спасательная вышка
      tile(W, scroll, 0.22, 620, (x) => {
        ctx.fillStyle = '#E9E3D2';
        ctx.fillRect(x + 200, G - 190, 64, 90);
        ctx.fillStyle = '#D4514B';
        ctx.fillRect(x + 190, G - 210, 84, 20);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(x + 200, G - 250, 5, 60);
        ctx.fillStyle = '#D4514B';
        ctx.fillRect(x + 205, G - 250, 34, 20);
      }, 310);
    },
    ground(ctx, W, VH, scroll) {
      ctx.fillStyle = '#B49A72';
      ctx.fillRect(0, G, W, VH - G);
      ctx.fillStyle = '#CDB289';
      ctx.fillRect(0, G, W, 8);
      tile(W, scroll, 1, 120, (x, i) => {
        ctx.fillStyle = 'rgba(150,124,88,.4)';
        ctx.beginPath();
        ctx.ellipse(x + 40, G + 24 + (i % 2) * 12, 30, 5, 0, 0, TAU);
        ctx.fill();
        // бугорки крабов
        if (i % 3 === 0) {
          ctx.fillStyle = 'rgba(120,98,70,.5)';
          ctx.beginPath();
          ctx.arc(x + 86, G + 12, 7, Math.PI, TAU);
          ctx.fill();
        }
      }, 60);
    },
    column(ctx, x, y, w, h, capAt, seed) {
      // пальма-колонна: ствол и листья
      ctx.fillStyle = hgrad(ctx, x, x + w, ['#8A6A46', '#B08A5E', '#7A5C3C']);
      ctx.fillRect(x + w * 0.3, y, w * 0.4, h);
      ctx.strokeStyle = 'rgba(90,64,40,.35)';
      ctx.lineWidth = 2;
      for (let k = 0; k * 18 < h; k++) {
        ctx.beginPath();
        ctx.moveTo(x + w * 0.3, y + k * 18);
        ctx.lineTo(x + w * 0.7, y + k * 18 + 9);
        ctx.stroke();
      }
      if (capAt === 'top') {
        // запрещающий флаг
        ctx.fillStyle = '#C4443E';
        ctx.fillRect(x + w * 0.66, y - 4, w * 0.5, h * 0.06 + 12);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(x + w * 0.7, y + 2, w * 0.14, 3);
      } else {
        ctx.fillStyle = '#C9B289';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h, w / 2, 9, 0, 0, TAU);
        ctx.fill();
      }
    },
  },

  /* ---------- 27. Старый город: Таланг-роуд ---------- */
  oldtown: {
    name: 'Старый город',
    ambient: 'lanterns',
    hud: '#FFF0D8',
    dark: true,
    sky(ctx, W, VH) {
      ctx.fillStyle = vgrad(ctx, 0, G, ['#2C2A4A', '#46406A', '#7A5E72']);
      ctx.fillRect(0, -90, W, VH + 90);
    },
    far(ctx, W, scroll) {
      // фасады в китайско-португальском стиле
      tile(W, scroll, 0.1, 170, (x, i) => {
        shophouse(ctx, x + 6, G - 40, 150, 220 + hash(i) * 90, ['#F2C9A0', '#EFB6A8', '#C9D8C0', '#E8D5A8'][mod(i, 4)], ['#3E6A58', '#7A4A50', '#4A5E7A'][mod(i, 3)]);
      }, 85);
      // гирлянда фонариков
      tile(W, scroll, 0.3, 220, (x, i) => {
        ctx.strokeStyle = 'rgba(255,220,160,.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, 150);
        ctx.quadraticCurveTo(x + 60, 178, x + 120, 150);
        ctx.quadraticCurveTo(x + 170, 174, x + 220, 150);
        ctx.stroke();
        for (let k = 0; k < 3; k++) {
          const lx = x + 40 + k * 70;
          const ly = 162 + Math.sin((k / 3) * Math.PI) * 10;
          ctx.fillStyle = 'rgba(255,160,120,.9)';
          ctx.beginPath();
          ctx.ellipse(lx, ly, 10, 13, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,238,190,.85)';
          ctx.beginPath();
          ctx.arc(lx, ly, 4, 0, TAU);
          ctx.fill();
        }
      }, 110);
      // тёплое зарево
      const glow = ctx.createRadialGradient(W * 0.5, G - 60, 40, W * 0.5, G - 60, W * 0.8);
      glow.addColorStop(0, 'rgba(255,170,110,.18)');
      glow.addColorStop(1, 'rgba(255,170,110,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, G);
    },
    ground(ctx, W, VH, scroll) {
      ctx.fillStyle = '#4A3C48';
      ctx.fillRect(0, G, W, VH - G);
      ctx.fillStyle = '#6A5460';
      ctx.fillRect(0, G, W, 7);
      tile(W, scroll, 1, 80, (x, i) => {
        ctx.fillStyle = 'rgba(255,196,130,.22)';
        ctx.fillRect(x + 8, G + 22 + (i % 2) * 14, 56, 4);
      }, 40);
    },
    column(ctx, x, y, w, h, capAt, seed) {
      // колонна — уличный фонарь с флажками
      ctx.fillStyle = hgrad(ctx, x, x + w, ['#3E3440', '#5A4A56', '#3E3440']);
      ctx.fillRect(x + w * 0.32, y, w * 0.36, h);
      ctx.strokeStyle = 'rgba(255,214,150,.35)';
      ctx.lineWidth = 2;
      for (let k = 0; k < 5; k++) {
        const yy = y + (h * (k + 0.5)) / 5;
        ctx.beginPath();
        ctx.arc(x + w / 2, yy, w * 0.2, 0, TAU);
        ctx.stroke();
      }
      if (capAt === 'top') {
        ctx.fillStyle = '#FFD27A';
        ctx.beginPath();
        ctx.arc(x + w / 2, y - 2, w * 0.42, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,250,220,.9)';
        ctx.beginPath();
        ctx.arc(x + w / 2, y - 2, w * 0.24, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255,196,130,.4)';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h, w / 2, 8, 0, 0, TAU);
        ctx.fill();
      }
    },
  },

  /* ---------- 28. Мыс Промтеп: рассвет ---------- */
  promthep: {
    name: 'Мыс Промтеп · рассвет',
    ambient: 'hearts',
    hud: '#FFF3EA',
    dark: true,
    sky(ctx, W, VH) {
      ctx.fillStyle = vgrad(ctx, 0, G, ['#3E4E7A', '#8A6FA8', '#E08FA0', '#FFC49A', '#FFE9C4']);
      ctx.fillRect(0, -90, W, VH + 90);
      const sx = W * 0.7;
      const sy = G - 46;
      const g = ctx.createRadialGradient(sx, sy, 16, sx, sy, 320);
      g.addColorStop(0, 'rgba(255,242,204,.85)');
      g.addColorStop(1, 'rgba(255,242,204,0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - 320, sy - 320, 640, 640);
      ctx.fillStyle = '#FFF6DC';
      ctx.beginPath();
      ctx.arc(sx, sy, 92, 0, TAU);
      ctx.fill();
    },
    far(ctx, W, scroll) {
      // золотая дорожка по морю
      tile(W, scroll, 0.25, 80, (x, i) => {
        ctx.fillStyle = i % 2 ? 'rgba(255,232,180,.55)' : 'rgba(255,210,160,.4)';
        ctx.fillRect(x + 10, G - 110 + (i % 5) * 14, 50 + (i % 3) * 20, 5);
      }, 40);
      ctx.fillStyle = 'rgba(74,90,140,.55)';
      ctx.fillRect(0, G - 96, W, 96);
      // мыс с маяком
      tile(W, scroll, 0.14, 700, (x) => {
        ctx.fillStyle = 'rgba(58,54,78,.75)';
        ctx.beginPath();
        ctx.moveTo(x + 80, G);
        ctx.lineTo(x + 240, G - 150);
        ctx.lineTo(x + 400, G);
        ctx.fill();
        ctx.fillStyle = '#F4EAD8';
        ctx.fillRect(x + 300, G - 236, 30, 96);
        ctx.fillStyle = '#D4514B';
        ctx.fillRect(x + 296, G - 246, 38, 16);
        ctx.fillStyle = 'rgba(255,244,200,.75)';
        ctx.beginPath();
        ctx.arc(x + 315, G - 246, 10, 0, TAU);
        ctx.fill();
      }, 350);
      // лежбище королевских кошек Таиланда: силуэты на скале
      tile(W, scroll, 0.05, 900, (x) => {
        ctx.fillStyle = 'rgba(255,246,230,.35)';
        for (let k = 0; k < 4; k++) {
          const cx = x + 160 + k * 46;
          const cy = G - 34;
          ctx.beginPath();
          ctx.ellipse(cx, cy - 12, 12, 12, 0, 0, TAU);
          ctx.ellipse(cx, cy, 16, 10, 0, 0, TAU);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(cx - 8, cy - 24);
          ctx.lineTo(cx - 4, cy - 34);
          ctx.lineTo(cx - 1, cy - 24);
          ctx.moveTo(cx + 8, cy - 24);
          ctx.lineTo(cx + 4, cy - 34);
          ctx.lineTo(cx + 1, cy - 24);
          ctx.fill();
        }
      }, 450);
    },
    ground(ctx, W, VH, scroll) {
      ctx.fillStyle = '#6A5468';
      ctx.fillRect(0, G, W, VH - G);
      ctx.fillStyle = 'rgba(255,226,200,.6)';
      ctx.fillRect(0, G, W, 7);
      tile(W, scroll, 1, 110, (x, i) => {
        ctx.fillStyle = 'rgba(255,232,214,.3)';
        ctx.beginPath();
        ctx.ellipse(x + 55, G + 24 + (i % 3) * 12, 26, 5, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,242,220,.85)';
        ctx.beginPath();
        ctx.arc(x + 20 + (i % 3) * 30, G + 30 + (i % 2) * 10, 3.5, 0, TAU);
        ctx.fill();
      }, 55);
    },
    column(ctx, x, y, w, h, capAt, seed) {
      // колонна — золотая чеди в утреннем свете
      ctx.fillStyle = hgrad(ctx, x, x + w, ['#D7B37A', '#F3DCA6', '#C9A26A']);
      ctx.fillRect(x + 8, y, w - 16, h);
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      for (let k = 0; k < 10; k++) {
        const yy = y + hash(seed + k) * h;
        heartPathFallback(ctx, x + w / 2, yy, 6 + hash(k) * 4);
      }
      colOutline(ctx, x + 8, y, w - 16, h, '#A98350');
      if (capAt === 'top') {
        ctx.fillStyle = '#F6E6B8';
        ctx.beginPath();
        ctx.moveTo(x + w / 2, y - 30);
        ctx.lineTo(x + 6, y + 4);
        ctx.lineTo(x + w - 6, y + 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFE7A8';
        ctx.beginPath();
        ctx.arc(x + w / 2, y - 34, 5, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255,226,190,.7)';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h, w / 2, 9, 0, 0, TAU);
        ctx.fill();
      }
    },
  },


  /* ---------- 29. Ночной рынок: тук-туки, прилавки, гирлянды ---------- */
  nightmarket: {
    name: 'Ночной рынок',
    ambient: 'lanterns',
    hud: '#FFF0D8',
    dark: true,
    sky(ctx, W, VH) {
      ctx.fillStyle = vgrad(ctx, 0, G, ['#241E38', '#3A2C4E', '#5E3E52']);
      ctx.fillRect(0, -90, W, VH + 90);
      // звёзды
      for (let i = 0; i < 34; i++) {
        const a = hash(i + 3) * 0.6 + 0.25;
        ctx.fillStyle = `rgba(255,244,220,${a})`;
        ctx.beginPath();
        ctx.arc(hash(i + 11) * W, hash(i + 29) * (G - 300), 1.7, 0, TAU);
        ctx.fill();
      }
    },
    far(ctx, W, scroll) {
      // дальние ряды прилавков
      tile(W, scroll, 0.08, 200, (x, i) => {
        stall(ctx, x + 10, G - 6, 168, ['#D86A6A', '#C9A05A', '#7FA8B8', '#C88AA8'][mod(i, 4)], 'rgba(255,250,238,.9)');
      }, 100);
      // гирлянда лампочек над улицей
      tile(W, scroll, 0.3, 240, (x, i) => {
        ctx.strokeStyle = 'rgba(255,220,160,.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, 118);
        ctx.quadraticCurveTo(x + 60, 152, x + 120, 118);
        ctx.quadraticCurveTo(x + 180, 152, x + 240, 118);
        ctx.stroke();
        for (let k = 0; k < 6; k++) {
          const lx = x + 20 + k * 40;
          const ly = 128 + Math.sin((k / 6) * Math.PI * 2) * 8;
          ctx.fillStyle = ['#FFD98A', '#FFB0A0', '#FFE7B0'][k % 3];
          ctx.beginPath();
          ctx.arc(lx, ly, 5.5, 0, TAU);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,220,160,.16)';
          ctx.beginPath();
          ctx.arc(lx, ly, 12, 0, TAU);
          ctx.fill();
        }
      }, 120);
      // тук-тук с цветной подсветкой
      tile(W, scroll, 0.16, 460, (x, i) => {
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#2F8FA8';
        rr(ctx, x + 40, G - 116, 150, 58, 14);
        ctx.fill();
        ctx.fillStyle = '#F2C84A';
        rr(ctx, x + 40, G - 92, 150, 12, 5);
        ctx.fill();
        ctx.fillStyle = '#2A6E82';
        rr(ctx, x + 68, G - 158, 96, 44, 10);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,240,200,.7)';
        rr(ctx, x + 76, G - 152, 34, 28, 6);
        ctx.fill();
        rr(ctx, x + 118, G - 152, 34, 28, 6);
        ctx.fill();
        ctx.fillStyle = '#221B2C';
        ctx.beginPath();
        ctx.arc(x + 76, G - 56, 17, 0, TAU);
        ctx.arc(x + 154, G - 56, 17, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#FF8FB0';
        ctx.beginPath();
        ctx.arc(x + 46, G - 120, 5, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#8FE6FF';
        ctx.beginPath();
        ctx.arc(x + 184, G - 120, 5, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }, 230);
      // тёплое зарево над рынком
      const glow = ctx.createRadialGradient(W * 0.5, G - 130, 50, W * 0.5, G - 130, W * 0.9);
      glow.addColorStop(0, 'rgba(255,170,110,.2)');
      glow.addColorStop(1, 'rgba(255,170,110,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, G);
    },
    ground(ctx, W, VH, scroll) {
      ctx.fillStyle = '#443248';
      ctx.fillRect(0, G, W, VH - G);
      ctx.fillStyle = '#6A4F63';
      ctx.fillRect(0, G, W, 7);
      tile(W, scroll, 1, 90, (x, i) => {
        ctx.fillStyle = i % 2 ? 'rgba(255,196,130,.16)' : 'rgba(255,240,210,.1)';
        ctx.fillRect(x + 6, G + 20 + (i % 3) * 13, 62, 5);
      }, 45);
    },
    column(ctx, x, y, w, h, capAt, seed) {
      // колонна — шест с гирляндой лампочек и флажками
      ctx.fillStyle = hgrad(ctx, x, x + w, ['#3B3040', '#5A4A58', '#3B3040']);
      ctx.fillRect(x + w * 0.34, y, w * 0.32, h);
      for (let k = 0; k < 6; k++) {
        const yy = y + (h * (k + 0.5)) / 6;
        ctx.fillStyle = ['#FFD98A', '#FFB0A0', '#FFE7B0'][k % 3];
        ctx.beginPath();
        ctx.arc(x + w / 2, yy, w * 0.11, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,220,160,.14)';
        ctx.beginPath();
        ctx.arc(x + w / 2, yy, w * 0.24, 0, TAU);
        ctx.fill();
      }
      if (capAt === 'top') {
        marquee(ctx, x - 6, y - 6, w + 12);
      } else {
        ctx.fillStyle = 'rgba(255,196,130,.35)';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h, w / 2, 8, 0, 0, TAU);
        ctx.fill();
      }
    },
  },

  /* ---------- 30. Биг Будда: лестница, смотровая, ветер ---------- */
  bigbuddha: {
    name: 'Биг Будда',
    ambient: 'pollen',
    hud: '#4A4038',
    sky(ctx, W, VH) {
      ctx.fillStyle = vgrad(ctx, 0, G, ['#9FD0EC', '#C8E6F2', '#F2F4E8']);
      ctx.fillRect(0, -90, W, VH + 90);
      // солнце над заливом
      ctx.fillStyle = 'rgba(255,248,222,.9)';
      ctx.beginPath();
      ctx.arc(W * 0.24, G - 250, 52, 0, TAU);
      ctx.fill();
      // лёгкие облака
      for (let i = 0; i < 5; i++) {
        const cx = hash(i + 7) * W;
        const cy = 90 + hash(i + 21) * 150;
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 46, 16, 0, 0, TAU);
        ctx.ellipse(cx + 30, cy - 10, 32, 14, 0, 0, TAU);
        ctx.fill();
      }
    },
    far(ctx, W, scroll) {
      // Статуя — ориентир на горизонте: стоит на месте, как солнце, а не уезжает с декорациями.
      // Силуэт собран из простых форм: постамент, колени, плечи, голова, ушниша и золотой нимб.
      const bx = W * 0.64;
      const by = G - 210;
      // холм под статуей
      ctx.fillStyle = 'rgba(150,190,180,.5)';
      ctx.beginPath();
      ctx.moveTo(bx - 300, G);
      ctx.quadraticCurveTo(bx, G - 150, bx + 300, G);
      ctx.closePath();
      ctx.fill();
      // нимб за головой
      ctx.fillStyle = 'rgba(255,240,190,.75)';
      ctx.beginPath();
      ctx.arc(bx, by - 118, 54, 0, TAU);
      ctx.fill();
      // постамент
      ctx.fillStyle = 'rgba(226,232,226,.95)';
      ctx.beginPath();
      ctx.moveTo(bx - 74, by - 10);
      ctx.lineTo(bx + 74, by - 10);
      ctx.lineTo(bx + 96, by + 40);
      ctx.lineTo(bx - 96, by + 40);
      ctx.closePath();
      ctx.fill();
      // колени и тело
      ctx.beginPath();
      ctx.moveTo(bx - 92, by + 14);
      ctx.quadraticCurveTo(bx - 54, by - 46, bx - 30, by - 52);
      ctx.lineTo(bx + 30, by - 52);
      ctx.quadraticCurveTo(bx + 54, by - 46, bx + 92, by + 14);
      ctx.closePath();
      ctx.fill();
      // плечи
      ctx.beginPath();
      ctx.moveTo(bx - 52, by - 44);
      ctx.quadraticCurveTo(bx, by - 92, bx + 52, by - 44);
      ctx.closePath();
      ctx.fill();
      // голова
      ctx.beginPath();
      ctx.ellipse(bx, by - 96, 30, 34, 0, 0, TAU);
      ctx.fill();
      // ушниша (шишка на голове)
      ctx.beginPath();
      ctx.moveTo(bx - 11, by - 124);
      ctx.quadraticCurveTo(bx, by - 156, bx + 11, by - 124);
      ctx.closePath();
      ctx.fill();
      // тень на правой половине, чтобы силуэт не был плоским
      ctx.fillStyle = 'rgba(186,200,196,.9)';
      ctx.beginPath();
      ctx.ellipse(bx + 34, by - 24, 30, 52, 0.1, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(bx + 12, by - 96, 15, 32, 0, 0, TAU);
      ctx.fill();
      // маленькие шпили храма у подножия
      for (let k = 0; k < 3; k++) {
        const sx = bx + 120 + k * 74;
        ctx.fillStyle = 'rgba(214,222,218,.9)';
        ctx.fillRect(sx - 5, by + 92, 10, 30);
        ctx.fillStyle = 'rgba(226,188,116,.9)';
        ctx.beginPath();
        ctx.moveTo(sx - 12, by + 92);
        ctx.lineTo(sx, by + 62);
        ctx.lineTo(sx + 12, by + 92);
        ctx.closePath();
        ctx.fill();
      }
      // холмы и море внизу
      tile(W, scroll, 0.1, 320, (x, i) => {
        ctx.fillStyle = 'rgba(122,168,140,.55)';
        ctx.beginPath();
        ctx.moveTo(x, G);
        ctx.quadraticCurveTo(x + 120, G - 130 - hash(i) * 60, x + 320, G);
        ctx.fill();
      }, 160);
      ctx.fillStyle = 'rgba(140,198,214,.55)';
      ctx.fillRect(0, G - 34, W, 34);
      // золотые шпили
      tile(W, scroll, 0.2, 380, (x) => spire(ctx, x + 180, G - 20, 120), 190);
      // пальмы по краю
      tile(W, scroll, 0.26, 300, (x, i) => palm(ctx, x + 150, G - 4, 130 + hash(i) * 40, 0.2), 150);
    },
    ground(ctx, W, VH, scroll) {
      ctx.fillStyle = '#E4DFD2';
      ctx.fillRect(0, G, W, VH - G);
      ctx.fillStyle = '#F4F1E6';
      ctx.fillRect(0, G, W, 8);
      tile(W, scroll, 1, 120, (x, i) => {
        ctx.fillStyle = 'rgba(180,172,156,.35)';
        ctx.fillRect(x + 4, G + 18, 112, 3);
        ctx.fillRect(x + 4, G + 40, 112, 3);
        ctx.fillStyle = i % 2 ? 'rgba(210,204,188,.5)' : 'rgba(240,236,226,.6)';
        ctx.fillRect(x + 8, G + 22, 48, 14);
      }, 60);
    },
    column(ctx, x, y, w, h, capAt, seed) {
      // колонна — мраморная балюстрада с золотой чашей
      ctx.fillStyle = hgrad(ctx, x, x + w, ['#DCD6C6', '#F6F3E8', '#DCD6C6']);
      ctx.fillRect(x + 12, y, w - 24, h);
      for (let k = 0; k * 46 < h; k++) {
        ctx.strokeStyle = 'rgba(176,168,150,.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 16, y + 22 + k * 46);
        ctx.lineTo(x + w - 16, y + 22 + k * 46);
        ctx.stroke();
      }
      colOutline(ctx, x + 12, y, w - 24, h, '#B9B2A0');
      if (capAt === 'top') {
        ctx.fillStyle = '#EBC66A';
        ctx.beginPath();
        ctx.moveTo(x + w / 2 - 16, y);
        ctx.lineTo(x + w / 2, y - 26);
        ctx.lineTo(x + w / 2 + 16, y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFF0C0';
        ctx.beginPath();
        ctx.arc(x + w / 2, y - 30, 4.5, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(196,190,174,.55)';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h, w / 2, 8, 0, 0, TAU);
        ctx.fill();
      }
    },
  },
};

/** Сердечко-блик: маленькая копия heartPath, чтобы файл не зависел от themes.js. */
function heartPathFallback(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.85);
  ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.38);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.85);
  ctx.fill();
}
