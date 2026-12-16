/* Отдельные праздничные силуэты для десяти раундов Новогодней Ёлки. */
const TAU = Math.PI * 2;

export function drawNewYearObstacle(ctx, theme, x, y, h, t) {
  const bob = Math.sin(t * 3 + (h.phase || 0)) * 5;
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
    case 'newyear-ornaments': { // качающиеся ёлочные шары
      ctx.strokeStyle = '#C7A65B'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(0, -16); ctx.stroke();
      ctx.fillStyle = ['#D94D69', '#4B9A77', '#6A8CC7', '#E6B84F'][h.hue || 0];
      ctx.beginPath(); ctx.arc(Math.sin(t * 2 + (h.phase || 0)) * 8, 0, 20, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(-6, -7, 4, 0, TAU); ctx.fill();
      break;
    }
    case 'newyear-snow': { // спиральный снежный вихрь
      ctx.strokeStyle = 'rgba(255,255,255,.88)'; ctx.lineWidth = 6; ctx.beginPath();
      for (let i = 0; i <= 36; i++) { const a = i / 36 * TAU * 1.7 + t * 1.8; const r = 5 + i / 36 * 26; const px = Math.cos(a) * r; const py = Math.sin(a) * r; if (!i) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.stroke();
      break;
    }
    case 'newyear-lights': { // две световые полосы и заметный проход между ними
      ctx.shadowColor = '#FFE68A'; ctx.shadowBlur = 14; ctx.strokeStyle = '#FFE68A'; ctx.lineWidth = 5;
      for (const side of [-1, 1]) { const yy = side * 31; ctx.beginPath(); ctx.moveTo(-28, yy); ctx.lineTo(28, yy + Math.sin(t * 5) * 4); ctx.stroke(); }
      ctx.shadowBlur = 0; ctx.fillStyle = '#FFF8D8'; ctx.beginPath(); ctx.arc(-23, 0, 3, 0, TAU); ctx.arc(23, 0, 3, 0, TAU); ctx.fill();
      break;
    }
    case 'newyear-gifts': { // подарок; тень-предупреждение рисуется ниже
      ctx.fillStyle = 'rgba(73,45,38,.2)'; ctx.beginPath(); ctx.ellipse(0, 104, 27, 8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#C83E55'; ctx.fillRect(-22, -20, 44, 40); ctx.fillStyle = '#F5D36E'; ctx.fillRect(-5, -20, 10, 40); ctx.fillRect(-22, -4, 44, 8);
      ctx.strokeStyle = '#F5D36E'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(-7, -23, 9, 6, -.4, 0, TAU); ctx.ellipse(7, -23, 9, 6, .4, 0, TAU); ctx.stroke();
      break;
    }
    case 'newyear-plush': { // мягкий помощник подпрыгивает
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
    case 'newyear-finale': { // звезда и расходящаяся световая волна
      ctx.shadowColor = '#FFE47A'; ctx.shadowBlur = 18; ctx.fillStyle = '#FFE47A'; ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const r = i % 2 ? 8 : 22; const px = Math.cos(a) * r; const py = Math.sin(a) * r; if (!i) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,238,170,.7)'; ctx.lineWidth = 3;
      const phase = (t * 55) % 86; ctx.beginPath(); ctx.arc(0, 0, 36 + phase, -.75, .75); ctx.stroke();
      break;
    }
  }
  ctx.restore();
}
