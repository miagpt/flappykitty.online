/* Общий скрипт обычных страниц сайта (не игры):
   кошелёк сердечек в шапке и просмотр фотографий в альбоме. */

import { SAVE_KEY, save } from './storage.js';
import { roundsOf } from './game/levels.js';

// Страницу вернули кнопкой «Назад» из памяти браузера — в игре за это время мог измениться прогресс.
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload();
});

// После первого открытия сайт запускается и без связи: копию хранит sw.js.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

/* ---------- кошелёк в шапке ---------- */

const walletBox = document.querySelector('[data-wallet-box]');
if (walletBox) {
  const walletValue = walletBox.querySelector('[data-wallet]');
  const refreshWallet = () => {
    const d = save.data;
    // Пока игра ни разу не запускалась, показывать «0 сердечек» незачем.
    const visible = d.plays > 0 || d.totalHearts > 0;
    if (visible) walletValue.textContent = d.hearts;
    walletBox.hidden = !visible;
    // с кошельком в шапке телефона тесно: по этой метке site.css делает кнопку «Играть» и название компактнее
    document.documentElement.classList.toggle('has-wallet', visible);
  };
  refreshWallet();
  window.addEventListener('storage', (e) => {
    if (e.key === SAVE_KEY || e.key === null) refreshWallet();
  });
}

/* ---------- альбом ---------- */

const album = document.getElementById('album');
const box = document.getElementById('lightbox');

if (album && box) {
  const allPhotos = Array.from(album.querySelectorAll('.photo'));
  const bonuses = Array.from(album.querySelectorAll('[data-bonus-level]'));
  const img = document.getElementById('lbImg');
  const cap = document.getElementById('lbCap');
  const count = document.getElementById('lbCount');
  let photos = [];
  let current = 0;
  let opener = null;

  const show = (i) => {
    if (!photos.length) return;
    current = (i + photos.length) % photos.length;
    const btn = photos[current];
    img.src = btn.dataset.full;
    img.alt = btn.querySelector('img').alt;
    cap.textContent = btn.dataset.cap;
    count.textContent = `${current + 1} / ${photos.length}`;
    // Только открытый соседний кадр: заблокированные бонусы не включаем в просмотр.
    if (photos.length > 1) {
      const next = photos[(current + 1) % photos.length];
      new Image().src = next.dataset.full;
    }
  };

  const refreshBonuses = () => {
    const previous = box.open ? photos[current] : null;
    const progress = save.data.levels;
    for (const item of bonuses) {
      const rounds = roundsOf(Number(item.dataset.bonusLevel));
      const last = rounds[rounds.length - 1];
      // Совпадает с тем, как игра отмечает победу в финальном раунде уровня.
      const unlocked = !!(last && progress[last.id]?.done);
      item.querySelector('.photo').hidden = !unlocked;
      item.querySelector('.album-bonus__label').hidden = !unlocked;
      item.querySelector('.album-bonus__locked').hidden = unlocked;
    }
    photos = allPhotos.filter((btn) => !btn.hidden);
    if (previous) {
      const index = photos.indexOf(previous);
      if (index < 0) box.close(); // после сброса нельзя продолжать смотреть закрытый бонус
      else show(index);
    }
  };
  refreshBonuses();
  // Сохранение могло измениться в другой вкладке. storage.js инвалидирует свой кеш первым.
  window.addEventListener('storage', (e) => {
    if (e.key === SAVE_KEY || e.key === null) refreshBonuses();
  });

  if (typeof box.showModal === 'function') {
    allPhotos.forEach((btn) => {
      btn.addEventListener('click', () => {
        const index = photos.indexOf(btn);
        if (index < 0) return;
        opener = btn;
        show(index);
        box.showModal();
      });
    });

    document.getElementById('lbClose').addEventListener('click', () => box.close());
    document.getElementById('lbPrev').addEventListener('click', () => show(current - 1));
    document.getElementById('lbNext').addEventListener('click', () => show(current + 1));

    // Клик по затемнению вокруг фотографии закрывает просмотр.
    box.addEventListener('click', (e) => {
      if (e.target === box) box.close();
    });
    box.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(current - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); show(current + 1); }
    });
    box.addEventListener('close', () => {
      swipe = null;
      img.removeAttribute('src');
      const target = opener;
      opener = null;
      if (target && !target.hidden) target.focus();
      else target?.closest('.album-bonus')?.querySelector('.album-bonus__locked')?.focus();
    });

    // Свайп влево и вправо на телефоне.
    let swipe = null;
    box.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target instanceof Element && e.target.closest('button')) return;
      if (swipe !== null && e.pointerId !== swipe.id) { swipe = null; return; }
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    box.addEventListener('pointercancel', (e) => {
      if (swipe && swipe.id === e.pointerId) swipe = null;
    });
    box.addEventListener('pointerup', (e) => {
      if (!swipe || swipe.id !== e.pointerId) return;
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      swipe = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(current + (dx < 0 ? 1 : -1));
    });
  }
}
