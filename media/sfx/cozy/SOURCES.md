# Cozy sound bank: источники

81 активный файл, 36 событий. Нового музыкального трека нет. Звуки Stardew Valley не копировались.

| Источник | Лицензия | Что использовано |
|---|---|---|
| [Kenney — Impact Sounds](https://kenney.nl/assets/impact-sounds) | CC0 1.0, подтверждено License.txt из архива | 19 переработанных шагов: footstep_grass, concrete, wood, snow 000–003 и carpet 000–002. Камень получен из бетона с отдельной обработкой. SHA-256 исходного ZIP: 029d734af1582474edf3a694d1b0cebc97c1c152f2f39fa34d4c2bafc5de77f8. |
| [StarNinjas — 10 Book Page Flips](https://opengameart.org/content/10-book-page-flips) | CC0 1.0 | Три обработанных перелистывания: book_flip.2.ogg, .5.ogg, .9.ogg. SHA-256 исходного ZIP: 0ff49c3677ea0e64544aeda3a0aa2ce71ee5d42b266da9e54421252a5ca5f20f. |
| [qubodup — Door Open, Door Close Set](https://opengameart.org/content/door-open-door-close-set) | CC0 1.0 | Два обработанных звука: qubodup-DoorOpen05.flac и qubodup-DoorClose04.flac. SHA-256 исходного архива: 88502c82451a646fa4bc1b9021a26bbd3441b2850a613784a05336067b11a25d. |
| Оригинальная генерация для проекта | Нет сторонней записи | 57 файлов: грунт и листья, четыре фоновые петли, интерфейс кроме перелистывания, печать, залпы и треск, игровые действия, Audi, маршрутка и качели (кроме двух дверей зданий выше). |

Шаги и петли сохранены в моно PCM WAV. Короткие эффекты — в моно MP3. Обработка выполняется скриптами render_cozy_world.py, render_cozy_ui.py и render_cozy_transport.py в tools. build_cozy_catalog.py собирает каталог и проверяет наличие всех 81 файлов. Старый слой пруда в этом каталоге не изменён и не активирован.

## v114 public sound bank
- Two short dialogue timbres and popup/close cues are user-supplied game cues. The full source recording is not distributed.
- UI: [DAEDAL UI Sounds](https://daedal.art/resources/ui-sounds/) (CC0); [Kenney](https://kenney.nl/assets) (CC0).
- Ambience, grass and hand impacts: [SpritePilot](https://spritepilot.com/free-game-assets/sound-effects) Ambient, Movement and Combat packs (CC0).
- Four game impact/foley clips are adapted from [Freedoom](https://github.com/freedoom/freedoom/tree/cf61a5218bc958417d9a73151a2af5d4073ee62d/sounds), see [bundled redistribution notice](FREEDOOM-LICENSE.txt).
- Gym tones and shakes: project-generated. The original, documented v99 steps remain in the public build for dirt, stone, wood, carpet, leaves and snow. No third-party recordings with unverified distribution terms are used for these surfaces.
