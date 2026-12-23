# Rust: локальный запуск и утилиты

## Запуск (Windows)

Один файл — `start-local.bat`. Python для запуска не требуется. На ПК установлен Rust/Cargo 1.99.1; BAT сначала пользуется локальным кэшем Cargo, а при его отсутствии запускает обычную сборку зафиксированных зависимостей. Бинарники находятся в игнорируемой папке `tools/target/`, не коммитятся и не публикуются.

Игра откроется на прежнем адресе `http://127.0.0.1:8104/`. Не меняйте адрес (включая замену 127.0.0.1 на localhost) или порт обычной игры: так браузер видит прежнее localStorage. Если старый Python-сервер этой же папки ещё запущен, BAT безопасно переиспользует его, проверив точную папку и актуальную HTML-сборку. Чтобы перейти на Rust, после сохранения прогресса закрыть прежний процесс/консоль и ещё раз запустить тот же BAT. Не требуется закрывать сервер самому пользователю заранее, пока он играет.

Режим без открытия браузера и отдельный тестовый порт:

```powershell
.\start-local.bat --no-browser --port 28104
```

Сервер слушает только loopback IPv4. Реализованы HEAD, потоковый GET и одиночный byte Range (206/416), корректный MIME для шрифтов, MP4/M4A и других ассетов, no-store, SAMEORIGIN, Content Security Policy frame-ancestors self, отказ при стороннем Host, закрытый доступ к .git/tools/docs/скрытым путям и каноническая проверка от выхода из проектной папки. Для локального теста GitHub Pages работают /misha-dasha-2026/ и /misha-dasha-2026/admin/.

## Миграция рабочего генератора аудиокаталога

```powershell
cargo run --manifest-path tools/Cargo.toml --locked --offline --bin md-audio-catalog -- --check
cargo run --manifest-path tools/Cargo.toml --locked --offline --bin md-audio-catalog
```

Первая команда только читает и сравнивает ожидаемый вывод. Вторая пересобирает два JS-каталога. Rust сохраняет порядок 71 события, два алиаса, точный PCM-хронометраж диалогов, все 143 уникальных клипа и офлайн base64 без обработки самих звуков. Проверяется полное совпадение текущих данных побайтно (кроме строки с названием генератора). Если кэш отсутствует, убрать флаг `--offline`.

## Rust-проверка ресурсов для Pages

```powershell
cargo run --manifest-path tools/Cargo.toml --locked --offline --bin md-pages-check
```

Проверяет обе HTML-страницы, CSS, manifest, строковые пути игровых и звуковых ресурсов, точность имён файлов и отсутствие выходов из каталога. Rust и контрольный Python-проверяющий совпали: 315 уникальных ресурсов на момент проверки (число может измениться при добавлении ассетов). Прежний `tests/check_pages_assets.py` остаётся контрольной реализацией; DEPLOY.md теперь вызывает Rust.

## Что осталось на старых инструментах

- `tools/serve_local_game.py` — архивная реализация и совместимость со старым тестом, не используется BAT.
- `tools/build_cozy_catalog.py` — прежняя реализация рабочего Rust-генератора, сохранена как контрольный эталон.
- `tools/extract_farm_map.py`, `tools/extract_farm_objects.py`, `tools/extract_farm_hud.py`, `tools/extract_farm_people.py` — разовые экспортёры бинарного XNB/tBIN и Pillow; существующие проверенные результаты используются браузером без Python. Их не заменяли непроверенным декодером (есть чувствительные к округлению альфа-композиция, BCn, LZX и точное сравнение пикселей).
- `tools/render_cozy_transport.py`, `tools/render_cozy_ui.py`, `tools/render_cozy_world.py`, `tools/render_gym.py`, `tools/render_kenney.py`, `media/sfx/imported/prepare-open-foley.py`, `media/sfx/polish-original/render_original_ui.py` — исторические генераторы графики/звуков с зависимостями NumPy/Pillow/FFmpeg; для игры не нужны. Не перегенерировать одобренные звуки только ради смены языка.
- `tools/build-content-catalog.cjs` — редакторский AST-инструмент JavaScript (Acorn). Не Python.
- Старые Playwright/Python QA-скрипты сохраняются для полной регрессии. Игроку они не нужны.

Браузерная игра остаётся JavaScript/Canvas, GitHub Pages — обычный статический сайт. Rust не исполняется на Pages.

## Проверки

```powershell
cargo fmt --manifest-path tools/Cargo.toml -- --check
cargo clippy --manifest-path tools/Cargo.toml --locked --offline --all-targets -- -D warnings
cargo test --manifest-path tools/Cargo.toml --locked --offline
```

Пять Rust-тестов (включая проверку путей Pages): метки сборки, правила Range, ограничения путей, сквозной HTTP тест на реальном бинарнике (два временных checkout, переиспользование, отказ на другом checkout, обновление build в реальном времени, префикс, админ, MIME, HEAD, 206/416, запрет чужого Host и POST). Реальный BAT протестирован на 28104 и повторным запуском, а также на штатном 8104 со старым рабочим процессом. Chromium и WebKit в 844×390@3 прошли обычный вход в пролог и редактор при Pages-префиксе без ошибок/пропавших ресурсов/внешних запросов; в изолированных профилях старые ключи прогресса и месяца пережили перезагрузку.

Скриншоты QA (локальные, не предназначены для публикации): rust-launcher-chromium-844x390.png и rust-launcher-webkit-844x390.png.

Это эмуляция браузеров Windows, не физический iPhone. Реальный пользовательский профиль не трогали, существующий сервер 8104 не останавливали.
