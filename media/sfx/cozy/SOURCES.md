# Cozy sound bank: источники

## v108

Переход и завершение диалога выделены из той же записи около 4,95 и 8,83 с. Фрагменты длиной 140 мс обработаны полосовым фильтром и плавным затуханием.

## v107

Реплики dialog-misha и dialog-dasha выделены частотной фильтрацией из предоставленной записи (около 6,3 и 1,3 секунды соответственно). Оригинальный микс не добавлен. Старый ключ type_click сохранён для совместимости настроек, звук вызывается один раз на реплику. Варианты попаданий gym-bell и gym-star создаёт tools/render_gym.py.

## v106

У печати и шейкера по восемь оригинальных синтезированных вариантов. Сборка без входных записей через `python tools/render_gym.py`, затем `python tools/build_cozy_catalog.py`. Записи v105 больше не используются.

## v105

Печать — [Cherry MX Blue, SamsterBirdies](https://freesound.org/people/SamsterBirdies/sounds/489424/). Шейкер — [Water Bottle Shake, qubodup](https://freesound.org/people/qubodup/sounds/184287/). Обе записи CC0. Для сборки передайте HQ MP3 этих записей в указанном порядке в `python tools/render_gym.py keyboard.mp3 bottle.mp3`. Скрипт также создаёт финальную фанфару. Затем запустите `python tools/build_cozy_catalog.py`.

## v104

Печать и семь нот для спортзала созданы скриптом `python tools/render_gym.py`. После рендера обновить каталог через `python tools/build_cozy_catalog.py`.

## v103

Кнопки, перелистывание, диалоги, печать, награды и сигналы действий используют [DAEDAL UI Sounds](https://daedal.art/resources/ui-sounds/) (CC0 1.0, LICENSE.txt в архиве). Сборка из [оригинального ZIP](https://github.com/luciansofronie/daedal-downloads/releases/download/packs-v1/DAEDAL_UI_Sounds.zip) через `python tools/render_minimal.py DAEDAL_ZIP SPRITEPILOT_DIR STEPS_DIR FREEDOOM_SOUNDS`, затем `python tools/build_cozy_catalog.py`. Номера исходных WAV перечислены в скрипте. Сохранены боевые эффекты v102 и окружение v101.

## v102

Для кнопок, печати, уведомлений и наград использован [UI SFX Soft](https://github.com/romainsimon/uisfx/tree/9950fe6/packages/uisfx/sounds/soft) (CC0). Для стрельбы, залпа, перезарядки и тяжёлого удара использованы dspistol, dsshotgn, dssgcock и dspunch из [Freedoom](https://github.com/freedoom/freedoom/tree/cf61a5218bc958417d9a73151a2af5d4073ee62d/sounds), [условия распространения](FREEDOOM-LICENSE.txt). Передайте каталог с этими WAV четвёртым аргументом render_minimal.py. Обычные удары остаются из SpritePilot.

## v101

Файлы с меткой m1 подготовлены через `python tools/render_minimal.py UISFX_REPO SPRITEPILOT_DIR STEPS_DIR`, затем каталог обновлён через `python tools/build_cozy_catalog.py`.

- [UI SFX Minimal](https://github.com/romainsimon/uisfx/tree/9950fe6/packages/uisfx/sounds/minimal), CC0 по LICENSE-AUDIO. Кнопки, печать, награды, уведомления.
- SpritePilot CC0 по LICENSE.txt из архивов [Ambient](https://spritepilot.com/free-game-assets/sound-effects/ambient), [Movement](https://spritepilot.com/free-game-assets/sound-effects/movement), [Combat](https://spritepilot.com/free-game-assets/sound-effects/combat). Лес, дождь, два ветра, шаги по траве, удары.
- Остальные шаги взяты из предоставленных пользователем папок Tiles, Dirt, Carpet, Wood, Snow и Gravel. Лицензия на эти записи не указана. Проверить права перед публичным распространением.

## v100

99 активных файлов для 50 событий. 49 коротких эффектов с меткой `-k1-` обработаны из наборов [Kenney](https://kenney.nl/assets) с лицензией [CC0](https://creativecommons.org/publicdomain/zero/1.0/).

- [Interface Sounds, Digital Audio, Impact Sounds](https://github.com/mge372585-png/kenney-audio-packs)
- [RPG Audio](https://github.com/Boyquotes/kenney-rpg-audio-for-godot/tree/22eb79b)

Исходные имена, контрольные суммы ZIP, обработка и уровни указаны в [скрипте подготовки](../../../tools/render_kenney.py). Из корня проекта запустите `python tools/render_kenney.py ПАПКА_С_ZIP` с установленными numpy и imageio-ffmpeg, затем `python tools/build_cozy_catalog.py`. Для RPG Audio нужен архив репозитория GitHub API zipball.

## Архивное описание v99

81 активный файл, 36 событий. Нового музыкального трека нет. Звуки Stardew Valley не копировались.

| Источник | Лицензия | Что использовано |
|---|---|---|
| [Kenney — Impact Sounds](https://kenney.nl/assets/impact-sounds) | CC0 1.0, подтверждено License.txt из архива | 19 переработанных шагов: footstep_grass, concrete, wood, snow 000–003 и carpet 000–002. Камень получен из бетона с отдельной обработкой. SHA-256 исходного ZIP: 029d734af1582474edf3a694d1b0cebc97c1c152f2f39fa34d4c2bafc5de77f8. |
| [StarNinjas — 10 Book Page Flips](https://opengameart.org/content/10-book-page-flips) | CC0 1.0 | Три обработанных перелистывания: book_flip.2.ogg, .5.ogg, .9.ogg. SHA-256 исходного ZIP: 0ff49c3677ea0e64544aeda3a0aa2ce71ee5d42b266da9e54421252a5ca5f20f. |
| [qubodup — Door Open, Door Close Set](https://opengameart.org/content/door-open-door-close-set) | CC0 1.0 | Два обработанных звука: qubodup-DoorOpen05.flac и qubodup-DoorClose04.flac. SHA-256 исходного архива: 88502c82451a646fa4bc1b9021a26bbd3441b2850a613784a05336067b11a25d. |
| Оригинальная генерация для проекта | Нет сторонней записи | 57 файлов: грунт и листья, четыре фоновые петли, интерфейс кроме перелистывания, печать, залпы и треск, игровые действия, Audi, маршрутка и качели (кроме двух дверей зданий выше). |

Шаги и петли сохранены в моно PCM WAV. Короткие эффекты — в моно MP3. Обработка выполняется скриптами render_cozy_world.py, render_cozy_ui.py и render_cozy_transport.py в tools. build_cozy_catalog.py собирает каталог и проверяет наличие всех 81 файлов. Старый слой пруда в этом каталоге не изменён и не активирован.


## v111: пользовательские звуки начала и конца диалога

Прежние dialog-misha.wav и dialog-dasha.wav из пользовательской записи возвращены без обработки. Для начала/перехода и завершения подключены popup_1..3.wav и close_1..3.wav из ранее указанной папки Desktop/1 (совпадают имя и размер свежих вложений). Копии без обработки и с SHA-256-проверкой после копирования. Синтетические speech-*.wav не используются.

## v121: физически смоделированные фейерверки, запуски и раскладка карточек

Заменены старые глухие файлы `firework_1..3.m4a`, `firework_crackle.m4a` и `cozy/ui-firework-1..4.mp3` (ранее обрезанные low-pass 3.7 кГц, 0.55–0.84 с). Созданы 100% оригинальные записи (44.1 кГц, моно, 0 клиппинга, пики < -1 dBFS):
- `firework_1..3.m4a` / `cozy/ui-firework-1..3.mp3` — реалистичные залпы салюта (начальный хлопок заряда + глубокий тёплый бас + многолучевое уличное эхо/реверберация + рассыпающийся искристый треск до 12.8 кГц).
- `firework_crackle.m4a` / `cozy/ui-firework-4.mp3` — каскад золотых трещащих звёзд (willow/dragon-eggs).
- `cozy/ui-firework-launch-1..2.mp3` — новый банк `firework_launch` (мягкий хлопок мортиры + лёгкий воздушный свист подъёма).
- `cozy/ui-card-spread-1..3.mp3` — новый банк `card_spread` (деликатное шёлковое скольжение фотокарточки с тёплым еле заметным обертоном для Финала).
Пересобраны бандлы `sfx-data.js`, `sfx-cozy.js` и `sfx-offline.js`. Подробное сравнение всех 421 файла приведено в `docs/SFX_COMPARISON.md`.
