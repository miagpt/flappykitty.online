/* Рисование пляжного набора. Один и тот же код рисует вещи на Мие в игре
   и превью в гардеробе — поэтому на экране вещь выглядит ровно так, как в полёте.

   Все функции принимают ctx, уже переведённый в «центр головы» Мии и обрезанный
   до её силуэта (см. render.js, mia): x растёт вправо, y — вниз, единица — пиксель мира. */

const TAU = Math.PI * 2;

function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fill();
}

/** Купальник: широкая лента через грудь и бретельки. Силуэт Мии обрежет всё лишнее. */
export function drawSwim(ctx, look) {
  ctx.save();
  // тонкие бретельки по краям — только намёк, силуэт всё равно обрежет лишнее
  ctx.strokeStyle = look.main;
  ctx.lineWidth = 0.035;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-0.3, -0.1);
  ctx.quadraticCurveTo(-0.26, -0.2, -0.18, -0.24);
  ctx.moveTo(0.3, -0.1);
  ctx.quadraticCurveTo(0.26, -0.2, 0.18, -0.24);
  ctx.stroke();
  // лента
  ctx.fillStyle = look.main;
  ctx.beginPath();
  ctx.moveTo(-0.42, -0.12);
  ctx.quadraticCurveTo(0, 0.02, 0.42, -0.12);
  ctx.lineTo(0.42, 0.1);
  ctx.quadraticCurveTo(0, 0.24, -0.42, 0.1);
  ctx.fill();
  // нижняя кайма
  ctx.fillStyle = look.trim;
  ctx.beginPath();
  ctx.moveTo(-0.42, 0.02);
  ctx.quadraticCurveTo(0, 0.16, 0.42, 0.02);
  ctx.lineTo(0.42, 0.1);
  ctx.quadraticCurveTo(0, 0.24, -0.42, 0.1);
  ctx.fill();
  if (look.wave) {
    // волна по ленте
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 0.03;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-0.34 + i * 0.24, -0.02);
      ctx.quadraticCurveTo(-0.25 + i * 0.24, -0.09, -0.16 + i * 0.24, -0.02);
      ctx.stroke();
    }
  } else {
    // горошек по ленте
    ctx.fillStyle = look.dot;
    for (const [x, y] of [[-0.3, 0.0], [-0.1, -0.03], [0.12, -0.02], [0.32, 0.01], [-0.2, 0.06], [0.02, 0.06], [0.24, 0.07]]) {
      ellipse(ctx, x, y, 0.035, 0.03);
    }
  }
  ctx.restore();
}

/** Панамка: тулья и поля, сидят на макушке. */
export function drawHat(ctx, look) {
  ctx.save();
  ctx.fillStyle = look.main;
  ctx.beginPath();
  ctx.ellipse(0, -0.24, 0.26, 0.07, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-0.17, -0.25);
  ctx.quadraticCurveTo(-0.16, -0.42, 0, -0.44);
  ctx.quadraticCurveTo(0.16, -0.42, 0.17, -0.25);
  ctx.fill();
  // лента
  ctx.fillStyle = look.trim;
  ctx.beginPath();
  ctx.moveTo(-0.17, -0.3);
  ctx.quadraticCurveTo(0, -0.26, 0.17, -0.3);
  ctx.lineTo(0.17, -0.25);
  ctx.quadraticCurveTo(0, -0.21, -0.17, -0.25);
  ctx.fill();
  ctx.restore();
}

/** Очки: два стекла и дужки, разные по форме. */
export function drawGlasses(ctx, look) {
  ctx.save();
  ctx.strokeStyle = look.main;
  ctx.fillStyle = look.lens;
  ctx.lineWidth = 0.035;
  ctx.lineJoin = 'round';
  const lens = (x, rx, ry, rot = 0) => {
    ctx.beginPath();
    ctx.ellipse(x, 0, rx, ry, rot, 0, TAU);
    ctx.fill();
    ctx.stroke();
  };
  if (look.sport) {
    // одно широкое зеркальное стекло
    ctx.beginPath();
    ctx.moveTo(-0.24, -0.06);
    ctx.lineTo(0.24, -0.06);
    ctx.quadraticCurveTo(0.26, 0.08, 0.14, 0.09);
    ctx.quadraticCurveTo(0, 0.12, -0.14, 0.09);
    ctx.quadraticCurveTo(-0.26, 0.08, -0.24, -0.06);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -0.06);
    ctx.lineTo(0, 0.1);
    ctx.stroke();
  } else {
    const rx = look.cat ? 0.12 : 0.1;
    const ry = look.cat ? 0.075 : 0.09;
    lens(-0.14, rx, ry, look.cat ? -0.25 : 0);
    lens(0.14, rx, ry, look.cat ? 0.25 : 0);
    ctx.beginPath();
    ctx.moveTo(-0.04, 0);
    ctx.lineTo(0.04, 0);
    ctx.stroke();
    if (look.cat) {
      // «стрелки» вверх, как у кошачьих очков
      ctx.beginPath();
      ctx.moveTo(-0.24, -0.04);
      ctx.lineTo(-0.3, -0.12);
      ctx.moveTo(0.24, -0.04);
      ctx.lineTo(0.3, -0.12);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Аксессуар на шее: ракушка, камера или фонарик-кратонг. */
export function drawTrinket(ctx, look, id) {
  ctx.save();
  if (id === 'trinket-camera') {
    ctx.fillStyle = look.main;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-0.16, 0.2, 0.32, 0.22, 0.05) : ctx.rect(-0.16, 0.2, 0.32, 0.22);
    ctx.fill();
    ctx.fillStyle = look.lens;
    ellipse(ctx, 0, 0.31, 0.07, 0.07);
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 0.02;
    ctx.beginPath();
    ctx.arc(0, 0.31, 0.07, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = look.trim;
    ctx.fillRect(-0.1, 0.16, 0.08, 0.05);
    // ремешок
    ctx.strokeStyle = look.main;
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.moveTo(-0.14, 0.22);
    ctx.quadraticCurveTo(0, 0.1, 0.14, 0.22);
    ctx.stroke();
  } else if (id === 'trinket-krathong') {
    // маленький фонарик на шнурке
    if (look.glow) {
      const g = ctx.createRadialGradient(0, 0.36, 0.02, 0, 0.36, 0.3);
      g.addColorStop(0, 'rgba(255,206,130,.75)');
      g.addColorStop(1, 'rgba(255,206,130,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-0.3, 0.06, 0.6, 0.6);
    }
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 0.02;
    ctx.beginPath();
    ctx.moveTo(-0.12, 0.16);
    ctx.quadraticCurveTo(0, 0.08, 0.12, 0.16);
    ctx.stroke();
    ctx.fillStyle = look.main;
    ctx.beginPath();
    ctx.moveTo(0, 0.24);
    ctx.quadraticCurveTo(0.09, 0.3, 0.08, 0.43);
    ctx.lineTo(-0.08, 0.43);
    ctx.quadraticCurveTo(-0.09, 0.3, 0, 0.24);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,150,.95)';
    ellipse(ctx, 0, 0.44, 0.045, 0.02);
  } else {
    // ракушка
    ctx.fillStyle = look.main;
    ctx.beginPath();
    ctx.moveTo(0, 0.24);
    ctx.quadraticCurveTo(0.14, 0.28, 0.1, 0.4);
    ctx.quadraticCurveTo(0, 0.46, -0.1, 0.4);
    ctx.quadraticCurveTo(-0.14, 0.28, 0, 0.24);
    ctx.fill();
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 0.018;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0.26);
      ctx.quadraticCurveTo(i * 0.03, 0.34, i * 0.045, 0.4);
      ctx.stroke();
    }
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 0.02;
    ctx.beginPath();
    ctx.moveTo(-0.1, 0.2);
    ctx.quadraticCurveTo(0, 0.12, 0.1, 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

/* Куда садится каждая вещь. Ноль — центр головы Мии в её картинке; y вниз.
   Числа подобраны по фотографии: глаза выше центра головы, шея и грудь — ниже. */
export const SLOT_OFFSET = {
  hat: { x: 0, y: 0.02, s: 0.86 },
  glasses: { x: 0, y: -0.03, s: 0.72 },
  trinket: { x: 0, y: 0.2, s: 0.62 },
  swim: { x: 0, y: 0.42, s: 0.95 },
};

/** Рисует весь набор по порядку: купальник, аксессуар, очки, панамка (сверху). */
export function drawBeachWear(ctx, beach, items) {
  if (!beach) return;
  const pick = (id) => items.find((i) => i.id === id) || null;
  const at = (slot, fn) => {
    const o = SLOT_OFFSET[slot];
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.scale(o.s, o.s);
    fn();
    ctx.restore();
  };
  const swim = pick(beach.swim);
  if (swim) at('swim', () => drawSwim(ctx, swim.look));
  const trinket = pick(beach.trinket);
  if (trinket) at('trinket', () => drawTrinket(ctx, trinket.look, trinket.id));
  const glasses = pick(beach.glasses);
  if (glasses) at('glasses', () => drawGlasses(ctx, glasses.look));
  const hat = pick(beach.hat);
  if (hat) at('hat', () => drawHat(ctx, hat.look));
}
