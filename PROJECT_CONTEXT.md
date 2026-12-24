# Контекст проекта «Даша и Миша — 2026» (v131+)

- **Рабочая папка:** `C:\Users\mishos\Documents\misha-dasha-2026`
- **GitHub / Pages:** `https://github.com/dwalkkk/misha-dasha-2026` (`main` → `https://dwalkkk.github.io/misha-dasha-2026/`)
- **Локальный запуск:** `start-local.bat` (собирает и запускает Rust-лаунчер `tools/Cargo.toml` → `md-game` на `http://127.0.0.1:8104/`).
- **Старые handoff-файлы** перенесены в `docs/archive/`.

## Инварианты движка (обязательны)
1. **Стек:** чистый Vanilla JS, HTML5 Canvas 2D, CSS, Web Audio API. Никаких сборщиков и сторонних JS-фреймворков в рантайме.
2. **Версия кэша и гейт `?v=`:** после каждой правки `.js`/`.css` увеличивать `CURRENT_VER` и все `?v=N` в `index.html` на `+1`. Запрос несовпадающего `?v=` показывает экран «Нет такой версии».
3. **Шрифт и 0 эмодзи:** только локальный `fonts/minecraft.ttf` (`MinecraftPixel`, размеры кратны `8px`, `font-weight: 400`). **0 эмодзи** в UI и текстах — только пиксельные иконки `media/sprites/ui/`. **0 вызовов `fillText` в запечённых буферах** карты/интерьеров — весь текст идёт через `window.CrispText`.
4. **Графика:** `imageSmoothingEnabled = false`, единые направленные SE-тени (`drawUnifiedShadowWorld`), 3D-крыши и правые боковые стены у зданий.
5. **Звук:** настоящие записи в `media/sfx/` (`sfx-data.js`, `sfx-cozy.js`, `sfx-offline.js`), без фоновой музыки.
6. **Приватность:** личные экспорты/отчёты переписки (`docs/CHAT_AND_KRUZH_REPORT.md`) и тяжёлые QA-архивы (`docs/*_WITH_IMAGES.zip`, `docs/evidence/`) исключены через `.gitignore` и не публикуются.

## Архитектура файлов
- **Основной мир и сюжет:**
  - `index.html` — точка входа, `#version-gate`, экраны, подключение скриптов (`?v=131`).
  - `app.js` — игровой цикл, камера, диалоги, `CrispText`, календарь, финал-сердце, сохранения (`md2026_story_v1`, `md2026_trail_v1`).
  - `trail.js` — открытый мир `3840×2560` (Йошкар-Ола / Медведево), 12 сундуков (3 сезонных испытания: апрель/июль/декабрь), 20 фотостоек, 27 уличных NPC и 4 побочных квеста.
  - `interiors.js` — 8 городских интерьеров (Астрон, Гимназия с Королёвой, К&Б, подъезд №2, двор Даши, кофейня, пекарня, цветы).
  - `sprites.js`, `pixelkit.js` — канонические 32×32 спрайты Даши и Миши (8 направлений), пожилые спрайты `dasha_elder_32.png` / `misha_elder_32.png`, 8-направленная Audi RS, `drawPortrait16`.
  - `minigames.js` — встроенные мини-игры зала «Астрон».
  - `data.js` — 12 глав и 59 воспоминаний (`media/photos/`, `media/videos/`, `media/audio/`).
  - `styles.css`, `map-ui.css`, `story-polish.css`, `finale-controls.css` — стили UI и адаптация под iPhone Landscape (`844×390`, `844×285`).
- **Эпилог, сезонные боссы и дача («Через 60 лет»):**
  - `epilogue.js` — 4 сцены будущего (2035, яхта, курорты) → переход на дачу.
  - `seasons.js` — сезонные мини-боссы (верх файла) + ядро дачи (`openDacha` / `startGarden`, сохранение `md2026_garden_v1`).
  - `farm-layout.js` — геометрия и коллизии участка дачи (архивная карта `80×65` тайлов, `E:\Star_backup_v89rc.2`).
  - `farm-interior.js` — 16×16 интерьеры Домика и Ангара.
  - `farm-hud-tutorial.js`, `seasons.css` — единый HUD дачи, интерактивное обучение и задания дня.
- **Мастерская контента (`/admin/`):**
  - `admin/index.html`, `admin/admin.js`, `admin/admin.css`, `content-catalog.js`, `content-runtime.js`, `content-overrides.json`.
- **Инструменты и автотесты:**
  - `tools/Cargo.toml` — `md-game` (локальный сервер), `md-pages-check` (валидация путей/регистра), `md-audio-catalog`.
  - `tests/playtest_map.py`, `tests/playtest_gift.py`, `tests/test_farm_reference_map.py` — базовые автотесты Playwright и геометрии.

## Обязательные проверки перед коммитом
```powershell
node --check app.js
node --check trail.js
node --check seasons.js
cargo run --manifest-path tools/Cargo.toml --locked --offline --bin md-pages-check
python tests\playtest_map.py
python tests\playtest_gift.py
```
