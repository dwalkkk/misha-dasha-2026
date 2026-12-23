# Архив всех старых звуков (`old-sounds-all.zip`)

Собранный архив: `old-sounds-all.zip` (**6.69 MB**, лежит в корне проекта, в git не добавляется через `.gitignore`).

## Что внутри архива

- **`00_replaced_in_v121/` (8 файлов)** — старые аудиофайлы, перезаписанные по содержимому в `v121` (старые фейерверки).
- **`00_old_world_steps/` (26 файлов)** — старые шаги `world-step-*.wav`, которые до `v121` были подключены в `sfx-cozy.js` (переключены на `step-*-m1-*.wav`).
- **`01_before_v121_all/` (224 аудиофайлов, 5.96 MB)** — полный снимок всех аудиофайлов `media/sfx/` из коммита `0773615` (`v115`) прямо перед переносом `v121`.
- **`02_older_git_v86..v99/` (50 уникальных файлов)** — ещё более ранние версии звуков из истории git (`v86` `4a05ce0`, `v87` `e3fc77c`, `v88` `a6fb33a`, `v99` `0806b60`), отличавшиеся от `v115`.
- **`03_from_E_old_folder_unique/` (0 уникальных файлов из 47)** — звуки из старой папки `E:\misha-dasha-2026\media\sfx\`, отличавшиеся от всех версий выше.

## 1. Перезаписанные в `v121` аудиофайлы (старые vs новые)

| Файл | Было (байт / SHA-256) | Стало в v121 (байт / SHA-256) |
|---|---:|---:|
| `cozy/ui-firework-1.mp3` | 6 884 (`e3e487b4bc59`) | 33 689 (`77d9254ec5d6`) |
| `cozy/ui-firework-2.mp3` | 8 684 (`52938387f89a`) | 38 077 (`24c41bfb365b`) |
| `cozy/ui-firework-3.mp3` | 9 404 (`3ce92f4c3e3d`) | 28 203 (`c4109cec48fc`) |
| `cozy/ui-firework-4.mp3` | 6 524 (`0caa765b50fa`) | 32 592 (`25296c5a8040`) |
| `firework_1.m4a` | 10 721 (`acc503f5923c`) | 43 224 (`2e79415991ec`) |
| `firework_2.m4a` | 10 975 (`5d34eb620431`) | 48 132 (`b3abfdf73b46`) |
| `firework_3.m4a` | 11 720 (`5d3c8d9ef60e`) | 38 921 (`e4405ac8ac06`) |
| `firework_crackle.m4a` | 10 755 (`67ad121833bc`) | 42 911 (`e07671ad710d`) |

## 2. Старые шаги `world-step-*.wav` (заменены в `sfx-cozy.js` на `step-*-m1-*.wav`)

| Файл | Размер (байт) | SHA-256 |
|---|---:|---|
| `cozy/world-step-carpet-1.wav` | 6 214 | `1d9c60569862` |
| `cozy/world-step-carpet-2.wav` | 6 280 | `bb96c05fb2ee` |
| `cozy/world-step-carpet-3.wav` | 6 950 | `f849b781e1c1` |
| `cozy/world-step-dirt-1.wav` | 7 070 | `da3fec68a2ec` |
| `cozy/world-step-dirt-2.wav` | 7 558 | `69d360486c84` |
| `cozy/world-step-dirt-3.wav` | 7 444 | `fb2fe9488c9d` |
| `cozy/world-step-dirt-4.wav` | 6 950 | `44dfb29821af` |
| `cozy/world-step-grass-1.wav` | 8 200 | `3f9235553fa0` |
| `cozy/world-step-grass-2.wav` | 7 754 | `ed13950a262a` |
| `cozy/world-step-grass-3.wav` | 7 722 | `4bf46d3d8722` |
| `cozy/world-step-grass-4.wav` | 7 168 | `6b4f9eea2a51` |
| `cozy/world-step-leaves-1.wav` | 8 294 | `87374db9163e` |
| `cozy/world-step-leaves-2.wav` | 7 712 | `7e3ee7857b87` |
| `cozy/world-step-leaves-3.wav` | 8 608 | `68a90622423e` |
| `cozy/world-step-snow-1.wav` | 9 618 | `04c389254120` |
| `cozy/world-step-snow-2.wav` | 9 018 | `b33984cc9c52` |
| `cozy/world-step-snow-3.wav` | 9 850 | `5dd1dc1bc7b4` |
| `cozy/world-step-snow-4.wav` | 9 506 | `b262e1c2c535` |
| `cozy/world-step-stone-1.wav` | 7 098 | `f9f3829f18f3` |
| `cozy/world-step-stone-2.wav` | 6 426 | `713201b64285` |
| `cozy/world-step-stone-3.wav` | 7 100 | `7311a8e3ae7e` |
| `cozy/world-step-stone-4.wav` | 6 650 | `120c10f65721` |
| `cozy/world-step-wood-1.wav` | 7 464 | `4689bd3433fe` |
| `cozy/world-step-wood-2.wav` | 6 956 | `3b7f3a06612b` |
| `cozy/world-step-wood-3.wav` | 8 026 | `4f47701ac2d4` |
| `cozy/world-step-wood-4.wav` | 6 910 | `bee3862996e5` |

## 3. Уникальные более ранние звуки из истории git (`v86`–`v99`)

| Версия | Файл | Размер (байт) | SHA-256 |
|---|---|---:|---|
| `v86` | `car_engine_loop.m4a` | 20 753 | `927e3cccc137` |
| `v86` | `car_horn.m4a` | 5 001 | `df04e565652e` |
| `v86` | `firework_1.m4a` | 10 639 | `6d3597d2792b` |
| `v86` | `firework_2.m4a` | 11 994 | `a91040991c81` |
| `v86` | `firework_3.m4a` | 11 585 | `693d2ed374e0` |
| `v86` | `firework_crackle.m4a` | 9 346 | `f2da95d8c04a` |
| `v86` | `firework_show_loop.m4a` | 124 416 | `970f3a3054cf` |
| `v86` | `foley_clink.mp3` | 3 179 | `16bff3e8f9cb` |
| `v86` | `foley_paper.mp3` | 3 440 | `8fb69a2b1ade` |
| `v86` | `foley_punch_1.mp3` | 2 918 | `92f593cb2c02` |
| `v86` | `foley_punch_2.mp3` | 3 179 | `d532a3547cdb` |
| `v86` | `foley_whoosh.mp3` | 3 440 | `705f8ecdf438` |
| `v86` | `nature_autumn.mp3` | 104 532 | `e7906a9d7146` |
| `v86` | `nature_pond.mp3` | 100 562 | `c8b634a3e851` |
| `v86` | `nature_spring_summer.mp3` | 108 503 | `8b68d54a7e0b` |
| `v86` | `nature_winter.mp3` | 102 860 | `a09c0bf97fa6` |
| `v86` | `step_carpet_1.m4a` | 1 822 | `992f1e60c0db` |
| `v86` | `step_carpet_2.m4a` | 1 901 | `7d905d9ebbbc` |
| `v86` | `step_carpet_3.m4a` | 1 818 | `26274dba07f7` |
| `v86` | `step_dirt_1.m4a` | 2 083 | `5899ea8ae932` |
| `v86` | `step_dirt_2.m4a` | 2 089 | `b40ac7e9442a` |
| `v86` | `step_dirt_3.m4a` | 2 013 | `5e9359420d11` |
| `v86` | `step_dirt_4.m4a` | 2 083 | `bb9ac3e7746a` |
| `v86` | `step_grass_1.m4a` | 2 073 | `8c47cf1f00b7` |
| `v86` | `step_grass_2.m4a` | 2 136 | `e712108a92d6` |
| `v86` | `step_grass_3.m4a` | 2 096 | `ed9c0003c4a0` |
| `v86` | `step_grass_4.m4a` | 2 209 | `6d28ac3c4cb3` |
| `v86` | `step_gravel_1.m4a` | 4 915 | `90d81b3fcd51` |
| `v86` | `step_leaves_1.m4a` | 2 214 | `aa9ee5938a9e` |
| `v86` | `step_leaves_2.m4a` | 2 297 | `63678851c7bc` |
| `v86` | `step_leaves_3.m4a` | 2 322 | `f60247d00229` |
| `v86` | `step_snow_1.m4a` | 2 090 | `1e6f6c98322a` |
| `v86` | `step_snow_2.m4a` | 2 290 | `ffa6235c133a` |
| `v86` | `step_snow_3.m4a` | 2 244 | `f6e31430e6da` |
| `v86` | `step_snow_4.m4a` | 2 283 | `82bbaa0242d4` |
| `v86` | `step_stone_1.m4a` | 1 866 | `7279eda507eb` |
| `v86` | `step_stone_2.m4a` | 2 063 | `d9eba7cc07b7` |
| `v86` | `step_stone_3.m4a` | 1 935 | `776f6cb4e3ca` |
| `v86` | `step_stone_4.m4a` | 2 080 | `8e376c28823c` |
| `v86` | `step_wood_1.m4a` | 1 887 | `065ddfae1627` |
| `v86` | `step_wood_2.m4a` | 2 003 | `f0fe9ab09c39` |
| `v86` | `step_wood_3.m4a` | 1 960 | `efff4b970dd4` |
| `v86` | `step_wood_4.m4a` | 2 040 | `7f5a20db967f` |
| `v86` | `swing_creak_1.m4a` | 3 517 | `b083db48659e` |
| `v86` | `swing_creak_2.m4a` | 7 033 | `251336dd8e8c` |
| `v86` | `wind_trees_loop.m4a` | 123 855 | `73f5ec4f389b` |
| `v87` | `nature_autumn.mp3` | 104 532 | `5aafebe3c1ff` |
| `v87` | `nature_spring_summer.mp3` | 112 474 | `3b40eca32d4b` |
| `v87` | `nature_winter.mp3` | 90 113 | `4ea185a7962c` |
| `v87` | `wind_trees_loop.m4a` | 115 832 | `31f456c519a8` |

Подробное сравнение переноса `dot-original-heart` -> `misha-dasha-2026` см. в [SFX_COMPARISON.md](SFX_COMPARISON.md).
