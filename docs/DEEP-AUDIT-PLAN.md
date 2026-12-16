# Исполнительный план глубокого аудита (5 проходов)

**Дата старта:** 2026-12-16  
**Репозиторий:** `miagpt/flappykitty.online`  
**Рабочая ветка:** `arena/4fbe8ea7-flappykitty-online`  
**База (`origin/main`):** `7f81c33153e60c4b1d6dfe888ac69f578c2cd4a8` (после merge PR #19)  
**Открытый PR:** #20 (текущий HEAD до старта: `2c4ea9d6826badb386ff7a7ce72e0786f248362a`)

---

## 1. Усовершенствованная цель и критерии качества

Не просто «перепроверить существующие тесты», а построить **сквозной аудит согласованности** между всеми слоями проекта:

```text
данные (levels/config/beach) ↔ физика (sim) ↔ рендер (render/themes/newyear/beach-layers)
                             ↔ звук (audio) ↔ интерфейс (main/site/love)
                             ↔ хранение (storage) ↔ офлайн/PWA (sw/manifest)
                             ↔ разметка и стили (HTML/CSS/SVG/WebP)
                             ↔ тесты (tools) и документация (README/AGENTS/docs)
```

### Принципы выполнения
1. **Сначала доказательство (воспроизведение / инвариант) → потом минимальная правка → потом постоянная регрессионная проверка.**
2. **Честная классификация находок:** `P0` (поломка/потеря данных/уязвимость), `P1` (серьёзный дефект геймплея/UI/звука), `P2` (заметная недоработка/рассинхрон), `P3` (мелочь/документация/гигиена), отдельно — **«зона решений владельца»** (не трогаем без прямого согласия).
3. **Честность по среде:** в песочнице нет системных библиотек Chromium (`libnspr4`, `libnss3`, `libgbm`), поэтому полный `test:e2e`, `test:storage-browser`, `test:sw-browser` проходят в GitHub Actions CI, а визуальный Canvas 2D-аудит всех 40 раундов запускается локально через `@napi-rs/canvas` (Skia, без добавления в `package.json`). Реальные устройства и слуховой тест автотестами не заменяются.
4. **Неизменные границы владельца:**
   - Не изменять личные тексты, записки 21–40, письма 3–4, подписи и досье в `assets/js/config.js`.
   - Не удалять `artifacts/`, 21 неиспользуемый файл `assets/img/`, не закрывать PR #13, не менять `firecracker` (если не доказан сбой), не убирать `?dev`/`?peek`/`?reset`/`window.__fk`, не перезаписывать Git-историю (`mia.zip`), не убирать `user-scalable=no`/`gesturestart`, не менять `audioSession.type = 'playback'`, не повышать `SAVE_EPOCH`.
   - Не добавлять `dependencies` в `package.json`, сборщиков, фреймворков, CDN и аналитики.
   - Уважать `docs/TEXT-APPROVED.md` (оставить `index.html:90` `❤️` из R1; не применять отклонённые `R6–R10, R13, R14, R34, R35`).
   - Не использовать внешние подключённые приложения (`figma`, `notion`, `supabase`, `wordpress`).
   - Работать строго на `arena/4fbe8ea7-flappykitty-online`; не плодить дублирующие PR; слить **PR #20** в `main` в Проходе 5 **только после** зелёного CI на финальном SHA.

---

## 2. План из 5 глубоких проходов

| Проход | Область | Главные проверки | Статус |
|---|---|---|---|
| **Проход 1** | **Исследование и тотальная диагностика** | Инвентаризация всех файлов; статика HTML (размеры `<img>`, `alt`, дубли `id`, `<use href>`, `for`/`id`, `aria-*`, `noindex`, внешние URL, `rel="noopener"`, `manifest`, EXIF, парсер вложенности `<a>`/`<button>`/`<p>`); CSS (`var(--*)`, `100vh`/`100dvh`, `prefers-reduced-motion`, совместимость); JS-инварианты (`emit`↔`handle`↔`onEvent`↔`audio`, `ENDLESS_HAZARD`, `THEMES`, `SKINS`, `BEACH`); `sim.js` прогон 40 раундов × 3 зерна + 300 с endless; расширенный Canvas 2D `Proxy`-аудит (все 41 тема × 5 состояний × 4 ширины `200/390/960/1600`, все предметы, ветер, `fest`/`flash`/`shake`, 30 опасностей × 7 состояний, `dt=5`, `resize 0×0`); `storage.js` фаззинг; аудит `sw.js`, `site.js`, `love.js`, `main.js`, `404.html`, `tools/` и доков | `DONE` |
| **Проход 2** | **Игровое ядро и рендер** | Исправлены подтверждённые крайние случаи в `sim.js` (`viewW <= 0`/`NaN` в конструкторе и `setViewW`, дозаполнение `fill()` при расширении `viewW`, `dt <= 0`/`NaN` в `step`), `levels.js` (`endlessParams` при пустом `worlds` и защите от `undefined` в `hazards`), `newyear-obstacles.js` (`warnMax = 0.85` приведён к `FIREWORK_WARN` из `sim.js`). В `audio.js` и `render.js` (0 дефектов на Canvas 2D `Proxy`) поломок не выявлено | `DONE` |
| **Проход 3** | **Сайт, UI, хранилище, PWA/SW, a11y, безопасность, доки** | Исправлены подтверждённые баги в `storage.js` (экспорт `SAVE_KEY`, фильтрация `__proto__`/`constructor`/`prototype`, ограничение `count`/`addHearts` по `MAX_SAFE_INTEGER`, валидация `completeRound`/`markNoteSeen`/`unlockSkin`, `Object.hasOwn` в `wearBeachItem`), `love.js` (живое обновление и сброс по событию `storage` из другой вкладки), `site.js` (фильтр `storage` по `SAVE_KEY || null`, `preventDefault` на `ArrowLeft`/`ArrowRight`, обнуление `opener`, отказ от повторной предзагрузки при 1 фото), `main.js` (`try/catch` на резервном `applySkin('super')`, `pageshow` для bfcache), `sw.js` (нормализация ключа кеша без query-строки, запрет кеширования `206`, `waitUntil` для записи и фонового `cacheFirst`, корень папки без `/`, пропуск `only-if-cached` с чужим `mode`), `404.html` (отклонение `.` и `..` в сегменте), `AGENTS.md` (убраны устаревшие упоминания «после восьмого» и старого правила 2-го уровня в `endlessWorlds()`) | `DONE` |
| **Проход 4** | **Закрепление регрессиями и полное тестирование** | Добавлены постоянные регрессии в `tools/storage-test.mjs`, `tools/infra-test.mjs`, `tools/unit-test.mjs` (62 теста), `tools/scenarios.mjs` (36 сценариев), `tools/check-site.mjs` (проверка дублей `id` и битых `<use href>`/`for`/`aria-labelledby`/`aria-describedby`). Локально пройдены `node --check`, `npm test` (включая `test:bot` 12 000 забегов), `npm run test:dom` (36/36), `git diff --check` | `DONE` |
| **Проход 5** | **Финализация, Push, CI, Merge в `main` и отчёт** | PR #20 слит в `main` (`59e34d90f46c41205f62d639b63f9bdf59f79625`, `--merge`). CI `Проверки` на PR (`49823442608`) **3/3 PASS**; `Проверки` на `main` (`49824393612`) **3/3 PASS** (`3m45s`); `pages-build-deployment` (`49824387426`) **success** (`30s`) | `DONE` |
| **Проход 6 (Волна 2)** | **Построчный аудит `audio.js`, `main.js`, `render.js`, `beach*`, `tools/serve.mjs`, CSS/HTML** | Проверка всех `<img>` (пропорции/размеры/EXIF), `og.jpg`, мета-тегов, контраста WCAG AA, дублей CSS/HTML-атрибутов, `sw.js` `CORE`, 30-минутного endless (`1542` ворот, 0 утечек), `emit`↔`onEvent`, гармонии `heart`/`streak` поверх `PROG.minor`. Найдены и исправлены `F15–F22`; `sw.js` `VERSION` повышен до `fk-18` | `DONE` |

---

## 3. Реестр находок

### Подтверждённые технические дефекты и недоработки (все исправлены)

| ID | Уровень | Файл | Что найдено | Что сделано | Регрессия |
|---|---|---|---|---|---|
| F1 | `P1` | `assets/js/storage.js` | `wearBeachItem('constructor', null)` возвращал `true` из-за проверки `slot in d.beach` вместо собственного свойства | Заменено на `!Object.hasOwn(EMPTY_BEACH, slot)` | `tools/storage-test.mjs` |
| F2 | `P1` | `assets/js/storage.js` | `completeRound(0, 3, 10)` писал ключ `0`; `completeRound(1, NaN, -10)` писал `stars: NaN`; `stars: 99` не ограничивались тремя | Добавлена валидация `id` (`>= 1`), `stars` (`0..3`), `hearts` (`>= 0`, `<= MAX_SAFE_INTEGER`) | `tools/storage-test.mjs` |
| F3 | `P2` | `assets/js/storage.js` | `addHearts` и `count()` не ограничивали значения сверху `Number.MAX_SAFE_INTEGER` (переход к неточным числам) | Добавлен верхний предел `Number.MAX_SAFE_INTEGER` | `tools/storage-test.mjs` |
| F4 | `P1` | `assets/js/storage.js` | Ключи `__proto__`, `constructor`, `prototype` сохранялись в корне JSON, `beach`, `levels`, `skins` (и принимались `save.set`/`unlockSkin`); `markNoteSeen` принимал `0`/`NaN` | Введён `BAD_KEYS` / `safeKey` при чтении, `set()` и `unlockSkin()`; валидация `id` в `markNoteSeen()` | `tools/storage-test.mjs` |
| F5 | `P1` | `sw.js` | `store()` кешировал полный `Request` с query-строкой (`play.html?round=1..40` плодили дубли и могли отдавать устаревшую копию) и принимал `206 Partial Content`; `store()` и фоновый `fresh` в `cacheFirst` не передавались в `event.waitUntil` | Введена нормализация `cacheKey()` (`origin + pathname`), фильтр `status === 200` (или `undefined` для моков), передача `waitUntil` (с защитой `try/catch` от `InvalidStateError` на позднем ответе после тайм-аута) | `tools/infra-test.mjs` |
| F6 | `P2` | `sw.js` | `fromCache()` не сопоставлял корень папки без завершающего `/` (например, `/flappykitty.online`); обработчик `fetch` не пропускал `only-if-cached` с чужим `mode` | Сравнение `pathname.replace(/\/$/, '')` и стандартный guard `request.cache === 'only-if-cached' && request.mode !== 'same-origin'` | `tools/infra-test.mjs` |
| F7 | `P1` | `assets/js/love.js` | Отсутствовала подписка на `storage`: при прогрессе или сбросе в соседней вкладке список записок/писем оставался устаревшим (включая уже сброшенные) | Отрисовка вынесена в `renderNotes()` через `DocumentFragment` + `replaceChildren()`, добавлен `storage`-слушатель по `SAVE_KEY || null` | `tools/scenarios.mjs` (#36) |
| F8 | `P2` | `assets/js/site.js` | Слушатели `storage` реагировали на любой ключ `localStorage`; в лайтбоксе `ArrowLeft`/`ArrowRight` не вызывали `e.preventDefault()`; `opener` не очищался при закрытии; при 1 фото запускалась лишняя предзагрузка | Фильтр по `SAVE_KEY || null`, `e.preventDefault()`, обнуление `opener = null`, условие `photos.length > 1` | `tools/scenarios.mjs` |
| F9 | `P2` | `assets/js/game/main.js` | Если в `boot()` не загружался и выбранный, и запасной облик `'super'`, экран оставался в состоянии загрузки; отсутствовал `pageshow` (`e.persisted`) для возврата из bfcache Safari | Запасной `applySkin('super')` обёрнут в `try/catch`; добавлен `pageshow` с `location.reload()` (как в `site.js`) | `npm run test:dom` |
| F10 | `P2` | `assets/js/game/sim.js` | `new Sim({ viewW })`, `setViewW()` и `step(dt)` не защищались от `<= 0`/`NaN`/`Infinity`; при расширении `viewW` в полёте не вызывался `fill()` | Нормализация `viewW`, ранняя отсечка невалидных `viewW` и `dt`, `if (grew) this.fill()` | `tools/unit-test.mjs` |
| F11 | `P2` | `assets/js/game/levels.js` | `endlessParams(passed, [])` давал `0 % 0 = NaN`, `theme = undefined` и `hazards = [undefined]` | Откат к `ENDLESS_THEMES` при пустом `worlds` и фильтрация отсутствующего `ENDLESS_HAZARD[theme]` | `tools/unit-test.mjs` |
| F12 | `P3` | `assets/js/game/newyear-obstacles.js` | Для `newyear-finale` `warnMax` был `0.9`, тогда как в `sim.js` `FIREWORK_WARN = 0.85` | Исправлено на `0.85` | `tools/unit-test.mjs` |
| F13 | `P3` | `404.html` | Проверка сегмента пути `/^[A-Za-z0-9._-]+$/` на `*.github.io` допускала `.` и `..` | Добавлено `seg !== '.' && seg !== '..'` | `tools/unit-test.mjs` |
| F14 | `P3` | `AGENTS.md` | Устаревшие формулировки: «после восьмого — письмо» (строка 176) и «пока второй уровень закрыт» для `endlessWorlds()` (строка 187) | Обновлено на «после десятого — письмо» и правило через `OPEN_LEVELS` / `isRoundOpen` | ручная сверка |
| F15 | `P1` | `assets/js/game/audio.js` | Гармоническая фальшь в `heart` и `streak` на всех 8 минорных раундах (`night`, `rain`, `gothic`, `attic`, `storm`, `typhoon`, `karon`, `newyear-lights`): `PROG.minor` строит параллельный минор от `root - 3` (`[-3, 0, 4]`), а `heart`/`streak` считались от `root` (4 из 10 ступеней на полутон мимо аккордов); плюс `Math.min(98, n)` обрезал верхнюю ступень мимо гаммы | Выделены `rootOf`, `styleOf`, `scaleBase` со сдвигом `-3` для минора в тесситуре `69..80` (A4..G#5); убрано обрезание `Math.min(98, n)` (обертон `n + 12` звучит при `n <= 93`) | `tools/unit-test.mjs` (все 44 темы) |
| F16 | `P2` | `assets/js/game/audio.js` | `tone`/`noise`/`meow`/`duck`/`setMood` не отсекали `NaN`/`Infinity` в `delay`, `vol`, `attack`, `q`, `cutoff`, `pitch`, `sec`, `intensity`; `setTheme` проверял `theme in ROOTS` вместо `Object.hasOwn`; отложенный `run.disconnect()` в `stopMusic` не был обёрнут в `try/catch` | Добавлена проверка `Number.isFinite` и безопасные значения по умолчанию; `Object.hasOwn(ROOTS, theme)`; `try/catch` вокруг `run.disconnect()` | `tools/unit-test.mjs` |
| F17 | `P1` | `assets/js/game/main.js` | Гонка промисов в `keepAwake(on)`: при быстром выходе из полёта или сворачивании вкладки до разрешения `navigator.wakeLock.request('screen')` полученный sentinel не освобождался | Введён счётчик `wakeSeq`; при `seq !== wakeSeq || document.hidden` sentinel немедленно освобождается через `l.release()` | `tools/scenarios.mjs` (#37) |
| F18 | `P2` | `assets/js/game/main.js` | `storage`-слушатель не синхронизировал `sound`/`music`, `syncToggles()` на экране `pause` и смену `skin` из другой вкладки; использовался литерал `'flappykitty.save.v1'` | Импортирован `SAVE_KEY`; добавлена синхронизация `sound.setSound`/`setMusic`, `startMusic()`, `syncToggles()` и `applySkin()` | `tools/scenarios.mjs` (#37) |
| F19 | `P2` | `assets/js/game/main.js` | Правый/средний клик мыши вызывал `flap()`/`pokeMia()`; комбинации с `Ctrl`/`Meta`/`Alt` перехватывались игрой; `beachPreview` не проверял `if (!ctx)` и не имел `aria-hidden="true"`; `showWin()` мог повторно начислить бонус за тот же `sim`; `pendingTimer` очищался только при `go('menu')` | Фильтры `pointerType === 'mouse' && button !== 0` и модификаторов; `aria-hidden="true"` и проверка `ctx` в `beachPreview`; защита `sim.wonHandled` и `clearTimeout(pendingTimer)` при `name !== 'play'` | `tools/scenarios.mjs` (#37) |
| F20 | `P3` | `assets/js/game/render.js`, `newyear-obstacles.js` | `makeSticker` делил на `naturalWidth` без проверки `> 0`; в `newyear-obstacles.js` индекс `h.hue \|\| 0` без `% 4` | Возврат `null` при пустом изображении; `Math.abs(h.hue \|\| 0) % 4` | `tools/unit-test.mjs` |
| F21 | `P3` | `tools/serve.mjs` | Локальный/тестовый сервер отправлял тело ответа на `HEAD`-запросы | Для `HEAD` возвращаются заголовки и статус без чтения файла | `tools/infra-test.mjs` |
| F22 | `P2` | `tools/e2e.mjs` | Заявленная в Проходе 4 проверка `OfflineAudioContext` на отсутствие `NaN` и жёсткого перегруза не была добавлена | Добавлен тест полного графа `Sound.open()` (реверб + лимитер) для `living`, `storm`, `newyear-finale`, `letter4` + залп SFX | CI `браузер` (`test:e2e`) |

### Проверено без ошибок (в том числе снятые ложные срабатывания)
- **Вложенность `<a>`/`<button>`/`<p>`:** наивное regex-предупреждение на `play.html` и `gallery.html` не подтвердилось разбором через Python `html.parser` (0 ошибок).
- **HTML / SVG / ARIA / EXIF / Manifest / `sw.js` `CORE`:** 0 EXIF во всех WebP/PNG; 3 иконки манифеста соответствуют размерам; 87 уникальных записей `CORE` валидны; на всех 7 страницах 1 `<h1>`, `lang="ru"`, `noindex`, 0 дублей `id`, 0 битых `<use href>`/`for`/`aria-*`, 0 пропущенных `alt`, 0 `<button>` без `type`, 0 inline `on*`, все 77 `#id`-ссылок из JS существуют, 0 битых markdown-ссылок. Проверка `id`/`<use>`/`for`/`aria-*` закреплена в `tools/check-site.mjs`.
- **CSS:** `100vh`-фолбэки перед `100dvh` присутствуют в `game.css` и `site.css`; `prefers-reduced-motion` сбрасывает `scroll-behavior` в `base.css`; `-webkit-backdrop-filter` продублирован; `var(--v)` в `site.css:959` задаётся инлайн на `mia.html:100-125`.
- **Canvas 2D `Proxy` и `Sim`:** 0 `NaN`, 0 отрицательных радиусов/градиентов, 0 дисбаланса `save`/`restore` (включая расширенный прогон: 41 тема × 5 состояний × 4 ширины `200/390/960/1600`, `resize 0×0` → `viewW=400`, `dt=5`).
- **`sw.js` `VERSION`:** в PR #20 была `'fk-17'`; в Волне 2 повышена до `'fk-18'`.
- **Волна 2 — проверено без ошибок:** все `<img>` на 7 страницах имеют `width`/`height` без искажения пропорций; `assets/img/og.jpg` (`1200×630`) и 5 PNG-иконок без EXIF; 0 дублей CSS-деклараций (кроме фолбэков `vh`/`dvh`) и HTML-атрибутов; 0 ссылок `target="_blank"` без `noopener`; 0 `tabindex > 0`; контраст основных пар `--plum` (`14.20`), `--plum-soft` (`5.91–7.39`), `--rose-deep` (`4.83–6.13`), `--sage-deep` (`5.06–5.36`) соответствует WCAG AA; 30-минутный endless (`1542` ворот) — 0 утечек (`maxG=5, maxI=23, maxH=6, maxE=5, maxW=1`); все 40 раундов пройдены без `NaN`.

### Осознанно оставлено на решение владельца (не изменено)
- `artifacts/` (~82 МБ) и 21 неиспользуемый файл `assets/img/` (~1,50 МБ) — пункт 2 был оставлен владельцем пустым.
- Старый открытый PR #13 — пункт 2 был оставлен пустым.
- `firecracker` (`sim.js`) — пункт 4 был оставлен пустым (меняется только если обнаружится реальный сбой/исключение).
- `?dev`, `?peek`, `?reset`, `window.__fk` и `mia.zip` в истории публичных репозиториев — пункт 5 был оставлен пустым.
- `user-scalable=no` / `gesturestart` — требует отдельного решения после проверки на устройствах.
- `navigator.audioSession.type = 'playback'` — политика беззвучного режима iOS.
- `index.html:90` `❤️` — утверждено в `docs/TEXT-APPROVED.md` (R1).
