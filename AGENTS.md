# AGENTS.md — Правила работы с репозиторием

Полный актуальный контекст проекта см. в `PROJECT_CONTEXT.md`.

## Главные правила для всех агентов
1. **Рабочая папка:** `C:\Users\mishos\Documents\misha-dasha-2026`.
2. **Не рефакторить `app.js` целиком.** Новые крупные системы (босс-арена, ветер/деревья, Live Tuning и т.п.) выносить в отдельные небольшие `.js` файлы.
3. **Параллелизм:** никогда не запускать двух агентов одновременно на правку одного и того же файла (`app.js`, `sprites.js`, `seasons.js`).
4. **Чистый Vanilla JS + Canvas 2D + CSS**, шрифт `MinecraftPixel`, **0 эмодзи**, **0 `fillText` в запечённых буферах**, единые SE-тени.
5. **После правок JS/CSS** увеличивать `CURRENT_VER` и `?v=N` в `index.html`, прогонять `node --check`, `md-pages-check` и профильные `tests/playtest_*.py`.
6. **Не публиковать приватные материалы** (`docs/CHAT_AND_KRUZH_REPORT.md`, `docs/*_WITH_IMAGES.zip`, `docs/evidence/`).
