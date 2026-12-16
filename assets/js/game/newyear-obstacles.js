/* Отдельные праздничные силуэты для десяти раундов Новогодней Ёлки. */
const TAU = Math.PI * 2;

/** Соответствие новогодней темы типу её собственного обитателя в sim.js.
    В бесконечном режиме сторонние опасности (например огурец) и остатки прошлого мира
    сохраняют свой настоящий силуэт, а не маскируются под тему. */
export const NEWYEAR_HAZARD = {
  'newyear-bags': 'bun',
  'newyear-treebox': 'soldier',
  'newyear-ornaments': 'balloon',
  'newyear-snow': 'wind',
  'newyear-lights': 'lightning',
  'newyear-gifts': 'dust',
  'newyear-plush': 'frog',
  'newyear-candy': 'bat',
  'newyear-branch': 'ember',
  'newyear-finale': 'firework',
};

export function drawNewYearObstacle(ctx, theme, x, y, h, t) {
  if ((theme === 'newyear-lights' || theme === 'newyear-finale') && h.state === 'idle') return;
  if (theme === 'newyear-lights' || theme === 'newyear-finale') {
    const half = Math.max(15, h.r || 16);
    const isFinale = theme === 'newyear-finale';
    const warnMax = isFinale ? 0.85 : 0.8;
    const strikeMax = isFinale ? 0.5 : 0.42;
    ctx.save();
    if (h.state === 'warn') {
      const k = Math.max(0, Math.min(1, 1 - (h.timer || 0) / warnMax));
      const blink = 0.5 + 0.5 * Math.sin(t * (14 + k * 20));
      // Полоса от верха до точки y — точная зона будущего удара (пролетать нужно ниже).
      ctx.fillStyle = `rgba(255,234,150,${0.09 + 0.16 * k})`;
      ctx.fillRect(x - half, -90, half * 2, y + 90);
      ctx.strokeStyle = `rgba(255,242,178,${0.55 + 0.4 * blink})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.lineDashOffset = -t * 58;
      ctx.beginPath(); ctx.moveTo(x, -90); ctx.lineTo(x, y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = isFinale ? '#FFE47A' : '#FFF0A8';
      ctx.strokeStyle = '#E09F3E';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, 7 + 4 * k, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
      return;
    }
    // Активный удар: вертикальный луч сверху до y (совпадает с проверкой m.y < h.y).
    const life = Math.max(0.15, Math.min(1, (h.timer || strikeMax) / strikeMax));
    ctx.fillStyle = `rgba(255,232,140,${0.32 * life})`;
    ctx.fillRect(x - half, -90, half * 2, y + 90);
    ctx.strokeStyle = `rgba(255,248,204,${0.95 * life})`;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, -90); ctx.lineTo(x, y); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${life})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, -90); ctx.lineTo(x, y); ctx.stroke();
    if (isFinale) {
      // Звезда на конце луча и залп искр.
      const f = 1 - life;
      for (let k = 0; k < 14; k++) {
        const ang = (k / 14) * TAU;
        const dist = 16 + f * 64;
        ctx.fillStyle = ['#FFE47A', '#FF8FA8', '#FFFFFF', '#9ED9FF'][k % 4];
        ctx.globalAlpha = life;
        ctx.beginPath(); ctx.arc(x + Math.cos(ang) * dist, y + Math.sin(ang) * dist, 3.2, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FFE47A';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5;
        const r = i % 2 ? 8 : 20;
        if (!i) ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        else ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill();
    } else {
      // Огоньки гирлянды вдоль границы луча.
      for (let yy = y; yy > -40; yy -= 42) {
        ctx.fillStyle = yy === y ? '#FFF8D8' : '#FFE07A';
        ctx.beginPath(); ctx.arc(x, yy, yy === y ? 8 : 4.5, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  const grounded = theme === 'newyear-plush' && (h.state === 'sit' || h.state === 'warn');
  const bob = grounded ? 0 : Math.sin(t * 3 + (h.phase || 0)) * 5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  switch (theme) {
    case 'newyear-bags': { // длинные ленты от упаковки
      ctx.strokeStyle = '#D94D69';
      ctx.beginPath(); ctx.moveTo(-27, -20); ctx.bezierCurveTo(-8, -48, 16, 2, 26, -30); ctx.stroke();
      ctx.strokeStyle = '#F2C55D';
      ctx.beginPath(); ctx.moveTo(-24, 12); ctx.bezierCurveTo(0, -12, 5, 42, 28, 14); ctx.stroke();
      break;
    }
    case 'newyear-treebox': { // раскрывающиеся картонные клапаны
      ctx.fillStyle = '#B8794F'; ctx.strokeStyle = '#875536'; ctx.lineWidth = 3;
      ctx.save(); ctx.rotate(Math.sin(t * 2 + (h.phase || 0)) * .12);
      ctx.fillRect(-27, -22, 54, 44); ctx.strokeRect(-27, -22, 54, 44);
      ctx.fillStyle = '#E0AE78'; ctx.beginPath(); ctx.moveTo(-27, -22); ctx.lineTo(-10, -39); ctx.lineTo(10, -39); ctx.lineTo(27, -22); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      break;
    }
    case 'newyear-ornaments': { // качающиеся ёлочные шары (безопасный бонус +2 сердечка)
      const sway = Math.sin(t * 2 + (h.phase || 0)) * 8;
      ctx.strokeStyle = '#C7A65B'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(sway, -18); ctx.stroke();
      ctx.fillStyle = ['#D94D69', '#4B9A77', '#6A8CC7', '#E6B84F'][Math.abs(h.hue || 0) % 4];
      ctx.beginPath(); ctx.arc(sway, 0, 20, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.stroke();
      // Небольшое сердечко на шаре: подсказывает, что его можно собирать.
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.beginPath();
      ctx.moveTo(sway, 7);
      ctx.bezierCurveTo(sway - 9, 1, sway - 9, -8, sway, -3);
      ctx.bezierCurveTo(sway + 9, -8, sway + 9, 1, sway, 7);
      ctx.fill();
      break;
    }
    case 'newyear-snow': { // спиральный снежный вихрь
      ctx.strokeStyle = 'rgba(255,255,255,.88)'; ctx.lineWidth = 6; ctx.beginPath();
      for (let i = 0; i <= 36; i++) { const a = i / 36 * TAU * 1.7 + t * 1.8; const r = 5 + i / 36 * 26; const px = Math.cos(a) * r; const py = Math.sin(a) * r; if (!i) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.stroke();
      break;
    }
    case 'newyear-gifts': { // встречный подарок (летит горизонтально, без ложной тени на воздухе)
      ctx.fillStyle = '#C83E55'; ctx.fillRect(-22, -20, 44, 40); ctx.fillStyle = '#F5D36E'; ctx.fillRect(-5, -20, 10, 40); ctx.fillRect(-22, -4, 44, 8);
      ctx.strokeStyle = '#F5D36E'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(-7, -23, 9, 6, -.4, 0, TAU); ctx.ellipse(7, -23, 9, 6, .4, 0, TAU); ctx.stroke();
      break;
    }
    case 'newyear-plush': { // мягкий помощник подпрыгивает (в warn приседает и показывает кольцо)
      if (h.state === 'warn') {
        const pulse = 0.5 + 0.5 * Math.sin(t * 24);
        ctx.strokeStyle = `rgba(217,77,105,${0.45 + 0.45 * pulse})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, 18, 22 + pulse * 10, 8 + pulse * 3, 0, 0, TAU); ctx.stroke();
        ctx.translate(0, 4);
        ctx.scale(1.12, 0.88);
      }
      ctx.fillStyle = '#D7B999'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(-16, -16, 8, 0, TAU); ctx.arc(16, -16, 8, 0, TAU); ctx.fill();
      ctx.fillStyle = '#513E38'; ctx.beginPath(); ctx.arc(-7, -3, 2, 0, TAU); ctx.arc(7, -3, 2, 0, TAU); ctx.fill();
      ctx.fillStyle = '#D94D69'; ctx.beginPath(); ctx.arc(0, 5, 3, 0, TAU); ctx.fill();
      break;
    }
    case 'newyear-candy': { // вращающаяся карамельная вертушка
      ctx.rotate(t * 2.2 + (h.phase || 0)); ctx.fillStyle = '#FFF6E8'; ctx.strokeStyle = '#D94D69'; ctx.lineWidth = 5;
      for (let i = 0; i < 8; i++) { ctx.rotate(TAU / 8); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(26, -5); ctx.lineTo(28, 0); ctx.lineTo(26, 5); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = '#E4B94F'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill();
      break;
    }
    case 'newyear-branch': { // хвойная ветвь с иголками
      ctx.rotate(Math.sin(t * 2 + (h.phase || 0)) * .16); ctx.strokeStyle = '#6E573A'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(30, 0); ctx.stroke();
      ctx.strokeStyle = '#2F785A'; ctx.lineWidth = 4;
      for (let i = -20; i <= 20; i += 10) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i - 9, -12); ctx.moveTo(i, 0); ctx.lineTo(i - 7, 13); ctx.stroke(); }
      break;
    }
  }
  ctx.restore();
}
