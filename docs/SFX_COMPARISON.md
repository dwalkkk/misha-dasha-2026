# Сравнение и перенос SFX (`media/sfx/`)

Источник сравнения и переноса: `E:\misha-dasha-2026-dot-original-heart\media\sfx\`  
Целевой проект: `C:\Users\mishos\Documents\misha-dasha-2026\media\sfx\`

## Сводка (до копирования)

- Файлов в источнике (`dot-original-heart`): **421**
- Файлов в целевом проекте до переноса: **232**
- Уникальных файлов только в целевом проекте: **0**
- Полностью идентичных (размер + SHA-256): **224**
- Добавлено новых файлов из источника: **189**
- Изменено по содержимому (не только CRLF/LF): **3**
- Отличалось только окончанием строк (CRLF ↔ LF): **5**

> Все **421** файл из `E:\misha-dasha-2026-dot-original-heart\media\sfx\` были скопированы в `C:\Users\mishos\Documents\misha-dasha-2026\media\sfx\`. Существующие файлы целевого проекта не удалялись.

## 1. Файлы, отличавшиеся по содержимому (до копирования)

| Файл | Было (байт / SHA-256) | Стало из источника (байт / SHA-256) | Суть различия |
|---|---:|---:|---|
| `cozy/SOURCES.md` | 3 149 (`c43bf6f210c5`) | 8 480 (`b955d2e54a94`) | Расширенная документация источников (добавлены разделы v104–v108 и уточнения v111). |
| `sfx-cozy.js` | 152 282 (`ebd264c01f12`) | 152 216 (`75ed689fbc17`) | Переключены шаги `step_dirt`  `step_stone`  `step_wood`  `step_carpet`  `step_leaves`  `step_snow` с `world-step-*.wav` на `step-*-m1-*.wav`. |
| `sfx-offline.js` | 4 502 491 (`f14c10a9a024`) | 4 542 653 (`17026586c33c`) | Пересобран офлайн-бандл `window.SFX_OFFLINE` (+22 ключа `step-*-m1-*.wav`  −22 ключа `world-step-*.wav`). |

## 2. Файлы, отличавшиеся только CRLF ↔ LF (идентичный текст)

| Файл | Было (байт / SHA-256) | Источник (байт / SHA-256) |
|---|---:|---:|
| `CREDITS.md` | 31 226 (`bb2922dd713e`) | 31 132 (`82bfd82887b0`) |
| `cozy/FREEDOOM-LICENSE.txt` | 1 641 (`dfc55d9a9d69`) | 1 611 (`ed60abcf1ff6`) |
| `imported/SOURCES.md` | 2 783 (`c8f11af40327`) | 2 757 (`6002774b51d9`) |
| `local/README.md` | 4 761 (`16629b2726d3`) | 4 702 (`c56799445d21`) |
| `sfx-data.js` | 966 924 (`ec815600d33d`) | 966 793 (`3bb5b09732f4`) |

## 3. Все добавленные файлы из `dot-original-heart` (189 файлов по категориям)

### Шаги (22)

| Файл | Размер (байт) | SHA-256 (12) |
|---|---:|---|
| `cozy/step-carpet-m1-1.wav` | 5 114 | `a697f1af2ab9` |
| `cozy/step-carpet-m1-2.wav` | 4 006 | `ad2712f5b3ed` |
| `cozy/step-carpet-m1-3.wav` | 2 924 | `d86be4fb0f47` |
| `cozy/step-dirt-m1-1.wav` | 9 106 | `777afc4d1067` |
| `cozy/step-dirt-m1-2.wav` | 17 666 | `1d86c6962d3a` |
| `cozy/step-dirt-m1-3.wav` | 9 124 | `aeab7809ade6` |
| `cozy/step-dirt-m1-4.wav` | 8 660 | `4e3ebca7419f` |
| `cozy/step-leaves-m1-1.wav` | 10 360 | `13f7784ca1ce` |
| `cozy/step-leaves-m1-2.wav` | 11 220 | `79f7b62b60c6` |
| `cozy/step-leaves-m1-3.wav` | 12 248 | `b1df3c8aaa12` |
| `cozy/step-snow-m1-1.wav` | 12 170 | `c1c5521fd7a9` |
| `cozy/step-snow-m1-2.wav` | 16 118 | `daedd807bb40` |
| `cozy/step-snow-m1-3.wav` | 15 106 | `4f9141bcea70` |
| `cozy/step-snow-m1-4.wav` | 14 836 | `114ee4ace646` |
| `cozy/step-stone-m1-1.wav` | 4 692 | `4cb7ef370ed4` |
| `cozy/step-stone-m1-2.wav` | 6 122 | `d76732776848` |
| `cozy/step-stone-m1-3.wav` | 5 208 | `72eb7e7944c8` |
| `cozy/step-stone-m1-4.wav` | 4 680 | `5c5495407844` |
| `cozy/step-wood-m1-1.wav` | 7 330 | `5abfb64dfc55` |
| `cozy/step-wood-m1-2.wav` | 6 406 | `52c0f4b40e19` |
| `cozy/step-wood-m1-3.wav` | 5 638 | `f1ad1b825317` |
| `cozy/step-wood-m1-4.wav` | 9 138 | `41484cb169c7` |

### UI и интерфейсные эффекты (81)

| Файл | Размер (байт) | SHA-256 (12) |
|---|---:|---|
| `cozy/ui-achievement-k1-1.mp3` | 9 552 | `4f80ddcff697` |
| `cozy/ui-achievement-k1-2.mp3` | 9 552 | `80f8f23519d4` |
| `cozy/ui-achievement-m1-1.mp3` | 10 988 | `7bb19c4ad725` |
| `cozy/ui-achievement-m1-2.mp3` | 7 820 | `cfb57d5bcf94` |
| `cozy/ui-achievement-soft-1.mp3` | 16 748 | `ab4894dec2ed` |
| `cozy/ui-achievement-soft-2.mp3` | 11 276 | `d4db44cfbfd6` |
| `cozy/ui-back-k1-1.mp3` | 3 334 | `d30423314147` |
| `cozy/ui-back-k1-2.mp3` | 3 334 | `a9e939d503a6` |
| `cozy/ui-back-m1-1.mp3` | 3 212 | `897ebdfdcde0` |
| `cozy/ui-back-m1-2.mp3` | 3 788 | `e3bc954d7719` |
| `cozy/ui-back-soft-1.mp3` | 4 364 | `5ee3c5868796` |
| `cozy/ui-back-soft-2.mp3` | 5 228 | `b3d47d03f5e6` |
| `cozy/ui-bell-k1-1.mp3` | 6 626 | `50ef858a7b7c` |
| `cozy/ui-bell-m1-1.mp3` | 5 516 | `e847069ffb5c` |
| `cozy/ui-bell-soft-1.mp3` | 8 108 | `c164333738ef` |
| `cozy/ui-browse-k1-1.mp3` | 2 603 | `cf860bb30f66` |
| `cozy/ui-browse-k1-2.mp3` | 2 237 | `373fe199c634` |
| `cozy/ui-browse-k1-3.mp3` | 2 603 | `9eb6a16dd64a` |
| `cozy/ui-browse-k1-4.mp3` | 2 237 | `446834564237` |
| `cozy/ui-browse-m1-1.mp3` | 2 348 | `b5aa95a2f41c` |
| `cozy/ui-browse-m1-2.mp3` | 3 500 | `5849644eceb7` |
| `cozy/ui-browse-m1-3.mp3` | 2 636 | `844bb9f32bcd` |
| `cozy/ui-browse-m1-4.mp3` | 3 212 | `91582022a6d9` |
| `cozy/ui-browse-soft-1.mp3` | 3 212 | `6fdcb8b1aca6` |
| `cozy/ui-browse-soft-2.mp3` | 4 652 | `25e3d8b039f9` |
| `cozy/ui-browse-soft-3.mp3` | 3 500 | `5183e4d6bb6e` |
| `cozy/ui-browse-soft-4.mp3` | 4 652 | `5ebeba131a08` |
| `cozy/ui-confirm-k1-1.mp3` | 6 626 | `22d2780dc0b4` |
| `cozy/ui-confirm-k1-2.mp3` | 6 626 | `7634b1e9d824` |
| `cozy/ui-confirm-m1-1.mp3` | 4 940 | `6f1afdd8f9d5` |
| `cozy/ui-confirm-m1-2.mp3` | 6 956 | `03bab49966d8` |
| `cozy/ui-confirm-soft-1.mp3` | 7 244 | `d135ac16d281` |
| `cozy/ui-confirm-soft-2.mp3` | 10 412 | `81ca69c4b89a` |
| `cozy/ui-dirt-k1-1.mp3` | 3 700 | `e2197abfbb69` |
| `cozy/ui-dirt-k1-2.mp3` | 4 066 | `ab5d87d59e01` |
| `cozy/ui-dirt-k1-3.mp3` | 4 066 | `1182c97de11d` |
| `cozy/ui-dirt-k1-4.mp3` | 2 969 | `4a1dc315e669` |
| `cozy/ui-latch-k1-1.mp3` | 3 334 | `572e40f4ff80` |
| `cozy/ui-latch-m1-1.mp3` | 4 652 | `67090e487b15` |
| `cozy/ui-latch-soft-1.mp3` | 6 956 | `ee093ec4dd33` |
| `cozy/ui-miss-k1-1.mp3` | 5 894 | `6a70f0f533e6` |
| `cozy/ui-miss-m1-1.mp3` | 4 076 | `36bd77b02331` |
| `cozy/ui-miss-soft-1.mp3` | 6 092 | `009dd0b8fa56` |
| `cozy/ui-page-k1-1.mp3` | 6 626 | `7a819be76e6d` |
| `cozy/ui-page-k1-2.mp3` | 5 894 | `88b43a47890d` |
| `cozy/ui-page-k1-3.mp3` | 3 700 | `9aaf5f64236a` |
| `cozy/ui-page-m1-1.mp3` | 3 500 | `4666f87566e0` |
| `cozy/ui-page-m1-2.mp3` | 4 364 | `5bdef120a0d0` |
| `cozy/ui-page-m1-3.mp3` | 3 788 | `f04b26d9c593` |
| `cozy/ui-page-soft-1.mp3` | 5 228 | `113f9497aeb7` |
| `cozy/ui-page-soft-2.mp3` | 6 092 | `60974c3c85b1` |
| `cozy/ui-page-soft-3.mp3` | 5 228 | `363b34661869` |
| `cozy/ui-pickup-k1-1.mp3` | 6 626 | `541a2997bb54` |
| `cozy/ui-pickup-k1-2.mp3` | 6 626 | `3a48269b3028` |
| `cozy/ui-pickup-k1-3.mp3` | 6 626 | `1b89d2e68e7d` |
| `cozy/ui-pickup-m1-1.mp3` | 6 092 | `23d7cf187a12` |
| `cozy/ui-pickup-m1-2.mp3` | 7 820 | `41ad951f3bf9` |
| `cozy/ui-pickup-m1-3.mp3` | 6 956 | `facd3e9ad30b` |
| `cozy/ui-pickup-soft-1.mp3` | 8 972 | `f1b49f59579b` |
| `cozy/ui-pickup-soft-2.mp3` | 11 852 | `7a85445e318f` |
| `cozy/ui-pickup-soft-3.mp3` | 10 700 | `47ead728c239` |
| `cozy/ui-punch-k1-1.mp3` | 4 066 | `941c0027b0bf` |
| `cozy/ui-punch-k1-2.mp3` | 4 797 | `2646363cbf12` |
| `cozy/ui-punch-m1-1.mp3` | 3 500 | `0deb60865ba2` |
| `cozy/ui-punch-m1-2.mp3` | 2 636 | `ab9487b7b2f7` |
| `cozy/ui-success-k1-1.mp3` | 5 894 | `7dd6f44b7314` |
| `cozy/ui-success-m1-1.mp3` | 2 924 | `a21ba51a0a2a` |
| `cozy/ui-success-soft-1.mp3` | 3 788 | `269bf6dcf42d` |
| `polish-original/ui-achievement-1.mp3` | 4 076 | `09732b0df7b7` |
| `polish-original/ui-achievement-2.mp3` | 4 076 | `0036829723cc` |
| `polish-original/ui-back-1.mp3` | 2 060 | `079e7a5074e2` |
| `polish-original/ui-back-2.mp3` | 2 060 | `fee5711a07be` |
| `polish-original/ui-browse-1.mp3` | 1 772 | `b5bc65a3f38b` |
| `polish-original/ui-browse-2.mp3` | 1 772 | `92e706a0d83d` |
| `polish-original/ui-browse-3.mp3` | 1 772 | `14d8930fd20b` |
| `polish-original/ui-confirm-1.mp3` | 2 348 | `a1e57753327b` |
| `polish-original/ui-confirm-2.mp3` | 2 348 | `536d8e2e03cc` |
| `polish-original/ui-page-1.mp3` | 2 636 | `7b2a1c6e79b8` |
| `polish-original/ui-page-2.mp3` | 2 636 | `270ea5988d89` |
| `polish-original/ui-pickup-1.mp3` | 2 636 | `210f49af908b` |
| `polish-original/ui-pickup-2.mp3` | 2 636 | `78f66143fd83` |

### Диалоги и печать (62)

| Файл | Размер (байт) | SHA-256 (12) |
|---|---:|---|
| `cozy/dialog-dasha.wav` | 15 308 | `b3cf3816679c` |
| `cozy/dialog-end.wav` | 6 764 | `a41c6d2b208e` |
| `cozy/dialog-iso-dasha-2.wav` | 16 044 | `c04b9aaa17c0` |
| `cozy/dialog-iso-dasha-3.wav` | 16 044 | `3c4509cf2e03` |
| `cozy/dialog-iso-misha-2.wav` | 14 044 | `c80608082c66` |
| `cozy/dialog-iso-misha-3.wav` | 14 044 | `152b20ee3e2b` |
| `cozy/dialog-misha.wav` | 14 108 | `1b6370795c21` |
| `cozy/dialog-next.wav` | 6 764 | `f66de339b01a` |
| `cozy/felt-key-1.wav` | 3 404 | `05f0e364ca1c` |
| `cozy/felt-key-2.wav` | 3 404 | `1337c974e93b` |
| `cozy/felt-key-3.wav` | 3 404 | `3c6fcc89a3df` |
| `cozy/mx-blue-1.wav` | 4 604 | `46b7b8aa9c99` |
| `cozy/mx-blue-2.wav` | 4 604 | `a1b32449b337` |
| `cozy/mx-blue-3.wav` | 4 604 | `20fca36f66b3` |
| `cozy/pixel-type-1.wav` | 9 164 | `118f016a57c9` |
| `cozy/pixel-type-2.wav` | 9 164 | `8a1b45d3ddb1` |
| `cozy/pixel-type-3.wav` | 9 164 | `a8420a5ba1a0` |
| `cozy/pixel-type-4.wav` | 9 164 | `319cdb10146c` |
| `cozy/pixel-type-5.wav` | 9 164 | `913b4cafba51` |
| `cozy/pixel-type-6.wav` | 9 164 | `a60c43285ef3` |
| `cozy/pixel-type-7.wav` | 9 164 | `914c1ea8ac0c` |
| `cozy/pixel-type-8.wav` | 9 164 | `7020f6e6ef01` |
| `cozy/speech-advance.wav` | 14 764 | `4cf666c74886` |
| `cozy/speech-bus-ask.wav` | 26 896 | `43fd8a9ae0d2` |
| `cozy/speech-bus-joy.wav` | 21 908 | `98efea7cc24d` |
| `cozy/speech-bus-plain.wav` | 24 760 | `f3401d7292ba` |
| `cozy/speech-cashier-ask.wav` | 25 154 | `bde0ee26c0e3` |
| `cozy/speech-cashier-joy.wav` | 20 500 | `44a3745b39dc` |
| `cozy/speech-cashier-plain.wav` | 23 162 | `b76bec811729` |
| `cozy/speech-dasha-ask.wav` | 26 240 | `42384ecd4ba8` |
| `cozy/speech-dasha-joy.wav` | 21 380 | `537164f85a6d` |
| `cozy/speech-dasha-plain.wav` | 24 160 | `d65cafa40499` |
| `cozy/speech-finish.wav` | 18 604 | `f54fa531a219` |
| `cozy/speech-gopnik-ask.wav` | 26 576 | `1123b4c8bf21` |
| `cozy/speech-gopnik-joy.wav` | 21 650 | `a7349ac33f1f` |
| `cozy/speech-gopnik-plain.wav` | 24 466 | `360336657e39` |
| `cozy/speech-koroleva-ask.wav` | 27 762 | `5cecfaf808ed` |
| `cozy/speech-koroleva-joy.wav` | 22 604 | `793bf80f54dc` |
| `cozy/speech-koroleva-plain.wav` | 25 554 | `7773e3c44b06` |
| `cozy/speech-misha-ask.wav` | 25 346 | `d0ad9949f306` |
| `cozy/speech-misha-joy.wav` | 20 656 | `735141bcc310` |
| `cozy/speech-misha-plain.wav` | 23 334 | `d3e4aa6dba1a` |
| `cozy/ui-dialogue-k1-1.mp3` | 2 969 | `563437e78fe2` |
| `cozy/ui-dialogue-k1-2.mp3` | 2 969 | `e8de68f01a6d` |
| `cozy/ui-dialogue-m1-1.mp3` | 3 500 | `d8ff733617b9` |
| `cozy/ui-dialogue-m1-2.mp3` | 2 348 | `d7996f821bc1` |
| `cozy/ui-dialogue-soft-1.mp3` | 4 940 | `d3d3394e97c1` |
| `cozy/ui-dialogue-soft-2.mp3` | 3 212 | `2db434040c96` |
| `cozy/ui-type-click-daedal-1.mp3` | 1 772 | `5f862448bc1e` |
| `cozy/ui-type-click-daedal-2.mp3` | 1 772 | `58bc2a7c3a06` |
| `cozy/ui-type-click-daedal-3.mp3` | 1 772 | `315a5839cae9` |
| `cozy/ui-type-click-k1-1.mp3` | 1 872 | `4cda55799181` |
| `cozy/ui-type-click-k1-2.mp3` | 1 872 | `a95692476e3b` |
| `cozy/ui-type-click-k1-3.mp3` | 1 872 | `b1310556f2f1` |
| `cozy/ui-type-click-m1-1.mp3` | 1 772 | `b9d379bd61a3` |
| `cozy/ui-type-click-m1-2.mp3` | 1 772 | `49ed0f92cdc5` |
| `cozy/ui-type-click-m1-3.mp3` | 1 772 | `bd41de55f1d2` |
| `cozy/ui-type-click-soft-1.mp3` | 1 772 | `568930737012` |
| `cozy/ui-type-click-soft-2.mp3` | 1 772 | `14ba4d152489` |
| `cozy/ui-type-click-soft-3.mp3` | 1 772 | `623a2d1b3db0` |
| `polish-original/ui-dialogue-1.mp3` | 1 484 | `0a4787053953` |
| `polish-original/ui-dialogue-2.mp3` | 1 484 | `0fb01443b20b` |

### Транспорт (Audi RS и автобус) (17)

| Файл | Размер (байт) | SHA-256 (12) |
|---|---:|---|
| `polish-original/VEHICLE-FOLEY.md` | 3 762 | `0add26400dc8` |
| `polish-original/bus-air-brake-1.mp3` | 11 327 | `bf2a7dfc64e2` |
| `polish-original/bus-air-brake-2.mp3` | 11 327 | `8e77190f18cd` |
| `polish-original/bus-door-close-1.mp3` | 9 238 | `e1be51e3e0f1` |
| `polish-original/bus-door-close-2.mp3` | 9 238 | `0fd44ddfde73` |
| `polish-original/bus-door-open-1.mp3` | 10 492 | `bf389a0fdc54` |
| `polish-original/bus-door-open-2.mp3` | 10 492 | `7e0615688bb5` |
| `polish-original/bus-pullaway-1.mp3` | 7 984 | `5e37866d70a7` |
| `polish-original/bus-pullaway-2.mp3` | 7 984 | `9a5683c08690` |
| `polish-original/bus-signal-1.mp3` | 5 894 | `e728fe1083a9` |
| `polish-original/bus-signal-2.mp3` | 5 894 | `6222581e7496` |
| `polish-original/car-belt-1.mp3` | 5 476 | `b5c853a15d9a` |
| `polish-original/car-belt-2.mp3` | 5 476 | `16c935363227` |
| `polish-original/car-door-close-1.mp3` | 7 148 | `3c9bc76a4557` |
| `polish-original/car-door-close-2.mp3` | 7 148 | `455ee086d220` |
| `polish-original/car-door-open-1.mp3` | 7 984 | `2f4c60f32e00` |
| `polish-original/car-door-open-2.mp3` | 7 984 | `2933093ff4f1` |

### Мини-игры (спортзал и эффекты) (4)

| Файл | Размер (байт) | SHA-256 (12) |
|---|---:|---|
| `cozy/gym-note-7.wav` | 23 084 | `1dea0f74b364` |
| `cozy/shake-1.wav` | 12 284 | `77b9297aad3f` |
| `cozy/shake-2.wav` | 12 284 | `f9044d122479` |
| `cozy/shake-3.wav` | 12 284 | `02f1669ace47` |

### Бандлы, скрипты и документация (3)

| Файл | Размер (байт) | SHA-256 (12) |
|---|---:|---|
| `imported/prepare-open-foley.py` | 4 543 | `1c28f7178269` |
| `polish-original/render_original_ui.py` | 4 971 | `4ed4215272e6` |
| `sfx-polish.js` | 252 314 | `d057cf34f313` |

## 4. Обновление звуков фейерверков и раскладки фотокарточек (v121)

### Почему старые звуки звучали плохо
- В `sfx-cozy.js` ключ `firework` перекрывал `firework_1..3.m4a` и `firework_crackle.m4a` короткими файлами `ui-firework-1..4.mp3` (0.55–0.84 с) с жёстким low-pass фильтром **3700 Гц**, из-за чего полностью отсутствовали искра, треск и естественный воздушный хвост (0% энергии выше 2.5 кГц у 1–3).
- Старые `firework_1..3.m4a` и `firework_crackle.m4a` также имели слабый среднеквадратичный уровень (`-28..-36 dBFS`) и глухой спектр (0–1% ВЧ).
- Для раскладки карточек в сердце не было отдельного мягкого банка; в `finaleRipple` использовались резкие клики `ui_pickup`/`ui_dialogue`.
- На машине (`app.js:7163-7166`) при резком повороте вызывался `Sfx.foley("action_skid", 0.16)`, который ссылался на `cozy/ui-skid-k1-1.mp3` (исходник Kenney `scratch_002` — короткий резкий писк 0.17 с с 72% энергии > 2.5 кГц).

### Что заменено и добавлено (физическое моделирование, 44.1 кГц, 0 клиппинга)

| Файл | Размер (байт) | Длит. (с) | Пик (dBFS) | RMS (dBFS) | Клип | Спектр НЧ/СЧ/ВЧ |
|---|---:|---:|---:|---:|---:|---|
| `firework_1.m4a` | 43 224 | 2.35 | -2.7 | -23.0 | 0 | 81% / 8% / 10% |
| `cozy/ui-firework-1.mp3` | 33 689 | 2.35 | -6.8 | -23.6 | 0 | 80% / 9% / 11% |
| `firework_2.m4a` | 48 132 | 2.65 | -5.8 | -22.0 | 0 | 78% / 10% / 12% |
| `cozy/ui-firework-2.mp3` | 38 077 | 2.65 | -6.5 | -22.4 | 0 | 78% / 10% / 12% |
| `firework_3.m4a` | 38 921 | 1.95 | -6.1 | -23.2 | 0 | 80% / 10% / 10% |
| `cozy/ui-firework-3.mp3` | 28 203 | 1.95 | -6.5 | -23.7 | 0 | 80% / 10% / 10% |
| `firework_crackle.m4a` | 42 911 | 2.25 | -6.4 | -27.0 | 0 | 17% / 17% / 66% |
| `cozy/ui-firework-4.mp3` | 32 592 | 2.25 | -6.3 | -27.3 | 0 | 16% / 16% / 68% |
| `cozy/ui-firework-launch-1.mp3` | 11 014 | 0.72 | -6.9 | -20.9 | 0 | 62% / 31% / 7% |
| `cozy/ui-firework-launch-2.mp3` | 9 917 | 0.64 | -6.9 | -18.5 | 0 | 59% / 33% / 8% |
| `cozy/ui-card-spread-1.mp3` | 4 797 | 0.27 | -10.4 | -23.2 | 0 | 0% / 87% / 13% |
| `cozy/ui-card-spread-2.mp3` | 5 163 | 0.29 | -10.6 | -24.7 | 0 | 0% / 88% / 12% |
| `cozy/ui-card-spread-3.mp3` | 4 432 | 0.26 | -10.4 | -23.2 | 0 | 0% / 88% / 12% |

### Обновлённые бандлы
- `media/sfx/sfx-data.js` — пересобраны встроенные base64-копии `firework_1.m4a`, `firework_2.m4a`, `firework_3.m4a`, `firework_crackle.m4a`.
- `media/sfx/sfx-cozy.js` — обновлён банк `firework`, добавлены банки `firework_launch` (2 мягких запуска с воздухом и глухим хлопком мортиры) и `card_spread` (3 нежных шёлковых звука скольжения полароидной карточки).
- `media/sfx/sfx-offline.js` — пересобран с новыми фейерверками, запусками и звуками раскладки карточек для полной работы в `file://` и офлайн.

## 5. Диагностика аудио в `app.js` (передана `@gameplay`)
- **Странные звуки при поворотах Audi RS**: `app.js:7163-7166` вызывает `Sfx.foley("action_skid", 0.16)`, а `action_skid` — это Kenney `scratch_002` (`cozy/ui-skid-k1-1.mp3`, 72% ВЧ). Рекомендуется убрать вызов `action_skid` при обычном повороте (или заменить на плавную модуляцию двигателя/тихий низкочастотный шум).
- **Звуки фейерверков в финале**: `fwLaunch()` (`app.js:14330`) не проигрывает запуск (`Sfx.play("firework_launch", 0.14)`), а `fwExplode()` (`app.js:14372`) вызывает `Sfx.play("firework", big ? 0.055 : 0.038)` — слишком тихо и вперемешку с `crackle`. Рекомендуется громкость `0.24–0.36` для залпов и запуск `firework_launch` при старте ракеты.
- **Звуки раскладки фотокарточек в сердце**: добавлен мягкий банк `card_spread` (`Sfx.play("card_spread", 0.14..0.18)`), который можно вызывать деликатно с ограничением частоты (не чаще 1 раза в 110–140 мс при появлении карточек) вместо резких UI-кликов.
- **Примечание по `sfx-polish.js`**: файл перенесён в `media/sfx/sfx-polish.js`, но сейчас не подключён в `index.html`.
