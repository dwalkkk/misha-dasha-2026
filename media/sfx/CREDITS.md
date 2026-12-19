# Credits — Sound Effects, Nature Ambience & Fonts

All third-party assets listed below are freely redistributable under open licenses:
- **CC0 1.0** — Creative Commons Zero 1.0 Universal Public Domain Dedication (`https://creativecommons.org/publicdomain/zero/1.0/`).
- **Public Domain** — Released into the public domain by the author with all copyright claims waived.
- **CC BY 4.0** — Creative Commons Attribution 4.0 International (`https://creativecommons.org/licenses/by/4.0/`). Attribution and notice of modifications are preserved below.
- **CC BY-SA 4.0** — Creative Commons Attribution-ShareAlike 4.0 International (`https://creativecommons.org/licenses/by-sa/4.0/`). Attribution and notice of modifications are preserved below.

All audio clips in `media/sfx/` were remastered for this project in a cohesive 16-bit Stardew Valley style (zero background music, zero synthetic cartoon voice tones): footsteps trimmed to crisp `<3 ms` attacks and tight `95–140 ms` tactile envelopes without room reverb (`120–145 Hz` high-pass, surface-specific EQ, `5.2–5.8 kHz` rolloff, `-10.2` to `-9.8 dBFS` peak); canopy breeze (`trees_wind`) band-shaped (`140 Hz – 3.1 kHz`, `-21.0 dBFS` RMS / `<= -8.2 dBFS` peak, `2.4 s` equal-power loop); seasonal nature loops sculpted to complement `trees_wind` without low-mid wind drone (`1.8–2.0 s` equal-power crossfades, `-20.5` to `-19.6 dBFS` RMS); and cozy wooden-paper subtitle typing ticks (`27–33 ms`, `450 Hz – 2.8 kHz`) crafted from open-licensed paper and wood foley. All clips are encoded to mono 44.1 kHz `.m4a` (AAC) or `.mp3` at 64–72 kbps and base64-bundled into `media/sfx/sfx-data.js`.

---

## 1. Canopy Breeze & Seasonal Nature Ambience Loops (`SFX_CATALOG.trees_wind / nature_*`)

| File | Catalog Key | Purpose | Original Recording(s) & Source URL(s) | Author(s) | License | Modifications |
|---|---|---|---|---|---|---|
| `wind_trees_loop.m4a` | `trees_wind`, `wind` | Dedicated warm canopy breeze rustling through pine trees (100% pure field recording, zero music, `treesBus`, 14.0 s seamless loop) | `File:Wind in Swedish pine forest at 25 mps.ogg` — https://commons.wikimedia.org/wiki/File:Wind_in_Swedish_pine_forest_at_25_mps.ogg | W.carter | **CC BY-SA 4.0** | Band-shaped (`150 Hz – 2.9 kHz`), 2.0 s equal-power crossfaded loop, soft-limited, calibrated (`-21.0 dBFS` RMS / `-9.06 dBFS` peak), mono AAC |
| `nature_spring_summer.mp3` | `nature_summer` | Peaceful real European forest birdsong (100% pure field recording, zero music, `natureBus`, 14.0 s seamless loop) | `File:Atmo – Waldatmo Vögel.mp3` — https://commons.wikimedia.org/wiki/File:Atmo_%E2%80%93_Waldatmo_V%C3%B6gel.mp3 | Pimpinellus | **CC BY-SA 4.0** | High-passed (`240 Hz`), low-passed (`6.8 kHz`), 2.0 s equal-power crossfaded loop, calibrated (`-20.5 dBFS` RMS / `-6.5 dBFS` peak), mono MP3 |
| `nature_autumn.mp3` | `nature_autumn` | Peaceful real autumn forest breeze & rustling foliage (100% pure field recording, zero music, `natureBus`, 13.0 s seamless loop) | `File:20090610 0 ambience.ogg` — https://commons.wikimedia.org/wiki/File:20090610_0_ambience.ogg | nille | **Public Domain** | Clean calm segment (`21.5–38.0 s`), band-shaped (`170 Hz – 4.5 kHz`), 2.0 s equal-power loop, calibrated (`-20.5 dBFS` RMS / `-8.32 dBFS` peak), mono MP3 |
| `nature_winter.mp3` | `nature_winter` | Quiet, cozy snowy winter wind without harsh gusts or music (`natureBus`, 11.2 s seamless loop) | `File:Windy day (Gravity Sound).wav` & `File:Wind outside atmosphere (Gravity Sound).wav` — Wikimedia Commons | Gravity Sound | **CC BY 4.0** | Band-shaped (`150 Hz – 2.8 kHz`), peak-gust soft-limited, 1.4 s equal-power loop, calibrated (`-21.0 dBFS` RMS / `-8.73 dBFS` peak), mono MP3 |
| `nature_pond.mp3` | `nature_pond` | Gentle lapping pond / brook water ripples for June pond proximity (`natureBus`, 12.5 s seamless loop) | 1. `File:363120 fractalstudios water-trickle.wav` — https://commons.wikimedia.org/wiki/File:363120_fractalstudios_water-trickle.wav<br>2. `File:River flowing (Gravity Sound).mp3` — https://commons.wikimedia.org/wiki/File:River_flowing_(Gravity_Sound).mp3 | FractalStudios (1);<br>Gravity Sound (2) | **CC0 1.0** (1);<br>**CC BY 4.0** (2) | High-passed (`240 Hz`), water ripple clarity shaped (`1.4–2.9 kHz`, `5.4 kHz` LP), 1.8 s equal-power loop, calibrated (`-19.6 dBFS` RMS / `<= -6.5 dBFS` peak), mono MP3 |

---

## 2. 16-Bit Tactile Surface Footsteps (`SFX_CATALOG.step_*`, `footstepBus`)

| File(s) | Catalog Key | Surface | Original Recording(s) & Source URL(s) | Author(s) | License | Modifications |
|---|---|---|---|---|---|---|
| `step_snow_1..3.m4a` | `step_snow` | Crisp soft snow crunch (`122–130 ms`) | `File:Cold Walk (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Cold_Walk_(Gravity_Sound).wav | Gravity Sound | **CC BY 4.0** | Onset `<2 ms`, tight cosine decay, EQ (`125 Hz` HP, `+2.8 dB @ 1.85 kHz`, `5.6 kHz` LP), calibrated (`-10.1` to `-9.8 dBFS` peak), mono AAC |
| `step_snow_4.m4a` | `step_snow` | Soft deep snow step (`136 ms`) | `File:Walking through snow.mp3` — https://commons.wikimedia.org/wiki/File:Walking_through_snow.mp3 | Lukas Beck | **CC BY 4.0** | Onset `<2 ms`, tight cosine decay, EQ (`125 Hz` HP, `5.6 kHz` LP), calibrated (`-10.2 dBFS` peak), mono AAC |
| `step_grass_1..3.m4a` | `step_grass` | Soft leafy grass steps (`114–122 ms`) | `File:Walking on grass (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Walking_on_grass_(Gravity_Sound).wav | Gravity Sound | **CC BY 4.0** | Onset `<2 ms`, tight cosine decay, EQ (`128 Hz` HP, `+2.4 dB @ 1.55 kHz`, `5.5 kHz` LP), calibrated (`-10.2` to `-9.9 dBFS` peak), mono AAC |
| `step_grass_4.m4a` | `step_grass` | Tall grass brush step (`126 ms`) | `File:Walking through tall grass (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Walking_through_tall_grass_(Gravity_Sound).wav | Gravity Sound | **CC BY 4.0** | Onset `<2 ms`, tight cosine decay, EQ (`128 Hz` HP, `5.5 kHz` LP), calibrated (`-10.1 dBFS` peak), mono AAC |
| `step_dirt_1..3.m4a` | `step_dirt` | Warm earth / park trail path (`108–114 ms`) | `File:Walking on gravel (Gravity Sound).mp3` — https://commons.wikimedia.org/wiki/File:Walking_on_gravel_(Gravity_Sound).mp3 | Gravity Sound | **CC BY 4.0** | Onset `<2 ms`, tight decay, EQ (`120 Hz` HP, `+2.8 dB @ 340 Hz`, `5.25 kHz` LP), calibrated (`-10.1` to `-9.8 dBFS` peak), mono AAC |
| `step_dirt_4.m4a` | `step_dirt` | Soft damp earth path (`118 ms`) | `mud02.ogg` — "Different steps on wood, stone, leaves, gravel and mud" (https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud) | TinyWorlds | **CC0 1.0** | Onset `<2 ms`, tight decay, EQ (`120 Hz` HP, `5.25 kHz` LP), calibrated (`-10.2 dBFS` peak), mono AAC |
| `step_stone_1.m4a` | `step_stone` | Solid shoe tap on paving stone (`98 ms`) | `stone01.ogg` — "Different steps on wood, stone, leaves, gravel and mud" (https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud) | TinyWorlds | **CC0 1.0** | Onset `<2 ms`, tight `98 ms` decay, EQ (`135 Hz` HP, `+2.8 dB @ 960 Hz`, `5.4 kHz` LP), calibrated (`-9.9 dBFS` peak), mono AAC |
| `step_stone_2..4.m4a` | `step_stone` | Crisp shoe on brick / tile (`101–108 ms`) | `File:Sandle on brick 2 (Gravity Sound).wav` & `File:Sandle on brick 3 (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Sandle_on_brick_2_(Gravity_Sound).wav , https://commons.wikimedia.org/wiki/File:Sandle_on_brick_3_(Gravity_Sound).wav | Gravity Sound | **CC BY 4.0** | Onset `<2 ms`, tight decay, EQ (`135 Hz` HP, `+2.8 dB @ 960 Hz`, `5.4 kHz` LP), calibrated (`-10.1` to `-9.8 dBFS` peak), mono AAC |
| `step_wood_1..3.m4a` | `step_wood` | Warm oak parquet / bridge plank (`102–108 ms`) | `wood01.ogg`, `wood02.ogg`, `wood03.ogg` — "Different steps on wood, stone, leaves, gravel and mud" (https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud) | TinyWorlds | **CC0 1.0** | Onset `<2 ms`, tight decay, EQ (`120 Hz` HP, `+3.4 dB @ 290 Hz`, `5.2 kHz` LP), calibrated (`-10.1` to `-9.9 dBFS` peak), mono AAC |
| `step_wood_4.m4a` | `step_wood` | Warm wooden plank step (`112 ms`) | `File:Walking on small wooden bridge (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Walking_on_small_wooden_bridge_(Gravity_Sound).wav | Gravity Sound | **CC BY 4.0** | Onset `<2 ms`, tight decay, EQ (`120 Hz` HP, `+3.4 dB @ 290 Hz`, `5.2 kHz` LP), calibrated (`-9.8 dBFS` peak), mono AAC |
| `step_leaves_1..2.m4a` | `step_leaves` | Crisp dry autumn leaves (`124–134 ms`) | `leaves01.ogg`, `leaves02.ogg` — "Different steps on wood, stone, leaves, gravel and mud" (https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud) | TinyWorlds | **CC0 1.0** | Onset `<2 ms`, tight decay, EQ (`145 Hz` HP, `+2.6 dB @ 2.25 kHz`, `5.75 kHz` LP), calibrated (`-10.2` to `-10.0 dBFS` peak), mono AAC |
| `step_leaves_3.m4a` | `step_leaves` | Dry autumn leaves rustle step (`128 ms`) | `File:Walking through leaves (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Walking_through_leaves_(Gravity_Sound).wav | Gravity Sound | **CC BY 4.0** | Onset `<2 ms`, tight decay, EQ (`145 Hz` HP, `+2.6 dB @ 2.25 kHz`, `5.75 kHz` LP), calibrated (`-9.9 dBFS` peak), mono AAC |
| `step_carpet_1..3.m4a` | `step_carpet` | Soft indoor rug & gym rubber flooring (`100–106 ms`) | `footstep_carpet_000, 001, 003.ogg` — Impact Sounds (https://kenney.nl/assets/impact-sounds) | Kenney | **CC0 1.0** | Onset `<2 ms`, tight decay, EQ (`120 Hz` HP, `+3.2 dB @ 220 Hz`, `-4.2 dB @ 2.4 kHz`, `5.2 kHz` LP), calibrated (`-10.2` to `-9.9 dBFS` peak), mono AAC |
| `step_gravel_1.m4a` | *(extra on-disk)* | Gravel | `gravel.ogg` — "Different steps on wood, stone, leaves, gravel and mud" (https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud) | TinyWorlds | **CC0 1.0** | Mono AAC |

---

## 3. Cozy Subtitle Letter Typing & Organic Foley (`SFX_CATALOG.type_click / punch / whoosh / clink / paper`)

| File(s) | Catalog Key | Purpose | Original Recording(s) & Source URL(s) | Author(s) | License | Modifications |
|---|---|---|---|---|---|---|
| `type_click_1..3.m4a` | `type_click` | Ultra-short warm wooden-paper subtitle typing ticks (`dialogueBus`, `27–33 ms`, non-tonal) | 1. `wood01.ogg`, `wood02.ogg`, `wood03.ogg` — https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud<br>2. `File:Turning a page.ogg` — https://commons.wikimedia.org/wiki/File:Turning_a_page.ogg | TinyWorlds (1);<br>planish (2) | **CC0 1.0** (1);<br>**Public Domain** (2) | Layered micro-transients (`27–33 ms`), band-shaped (`450 Hz – 2.8 kHz`), soft cosine envelope (`<1.5 ms` attack, 0 click, 0 tonal pitch), calibrated (`-10.6` to `-10.3 dBFS` peak), mono AAC |
| `foley_punch_1.mp3` | `punch` | Soft cloth / body punch thud (yard & boss hits) | `File:Punch Gut (Gravity Sound).mp3` — https://commons.wikimedia.org/wiki/File:Punch_Gut_(Gravity_Sound).mp3 | Gravity Sound | **CC BY 4.0** | Trimmed (`0.22 s`), onset `<2 ms`, low-passed (`3.8 kHz`), normalized (`-9.7 dBFS` peak), mono MP3 |
| `foley_punch_2.mp3` | `punch` | Soft mitt / body punch thud (variation 2) | `File:Punch.wav` — https://commons.wikimedia.org/wiki/File:Punch.wav | Bob Smaude | **CC BY 4.0** | Sliced impact (`0.24 s`), onset `<1 ms`, low-passed (`3.6 kHz`), normalized (`-10.1 dBFS` peak), mono MP3 |
| `foley_whoosh.mp3` | `whoosh` | Soft air / cloth whoosh (dash & kettlebell swing) | `File:Dodge (Gravity Sound).mp3` — https://commons.wikimedia.org/wiki/File:Dodge_(Gravity_Sound).mp3 | Gravity Sound | **CC BY 4.0** | Trimmed (`0.28 s`), band-shaped (`110 Hz – 4.6 kHz`), normalized (`-10.0 dBFS` peak), mono MP3 |
| `foley_clink.mp3` | `clink` | Subtle soft gym weight / shaker clink | 1. `File:Placing glass object on tile 2 (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Placing_glass_object_on_tile_2_(Gravity_Sound).wav<br>2. `File:Metal Hit (Gravity Sound).mp3` — https://commons.wikimedia.org/wiki/File:Metal_Hit_(Gravity_Sound).mp3 | Gravity Sound | **CC BY 4.0** | Layered & trimmed (`0.25 s`), onset `<2 ms`, EQ-shaped, normalized (`-10.7 dBFS` peak), mono MP3 |
| `foley_paper.mp3` | `paper` | Soft album page / chest / note rustle | `File:Turning a page.ogg` — https://commons.wikimedia.org/wiki/File:Turning_a_page.ogg | planish | **Public Domain** | Sliced page turn (`0.29 s`), onset `<2 ms`, EQ-shaped, normalized (`-10.5 dBFS` peak), mono MP3 |

---

## 4. Vehicle, Swing & Fireworks (`SFX_CATALOG.engine / horn / swing / firework`)

| File(s) | Catalog Key | Purpose | Original File(s) & Source URL | Author | License | Modifications |
|---|---|---|---|---|---|---|
| `car_engine_loop.m4a` | `engine` | Car engine idle (seamless 2.4 s loop) | `Car_Engine_Loop.ogg` — "Car Sound Effects Pack (Low Quality)" (https://opengameart.org/content/car-sound-effects-pack-low-quality) | GGBotNet | **CC0 1.0** | Seamless loop, normalized (`-9.9 dBFS` peak / `-22.0 dBFS` RMS), mono AAC |
| `car_horn.m4a` | `horn` | Car horn | `Car_Horn.ogg` — same pack (https://opengameart.org/content/car-sound-effects-pack-low-quality) | GGBotNet | **CC0 1.0** | Onset-trimmed (`<2 ms`), normalized (`-9.4 dBFS` peak), mono AAC |
| `swing_creak_1..2.m4a` | `swing` | Yard swing creak | `creak1.ogg`, `creak2.ogg` — RPG Audio (https://kenney.nl/assets/rpg-audio) | Kenney | **CC0 1.0** | Leading silence removed (`<3 ms` onset), normalized (`-10.0` to `-10.1 dBFS` peak), mono AAC |
| `firework_1..3.m4a` | `firework` | Firework burst / pop | `fw_01.ogg`, `fw_06.ogg`, `fw_03.ogg` — "25 CC0 bang / firework SFX" (https://opengameart.org/content/25-cc0-bang-firework-sfx) | rubberduck | **CC0 1.0** | Onset-trimmed (`<5 ms`), headroom-calibrated (`-6.2` to `-7.0 dBFS` peak), mono AAC |
| `firework_crackle.m4a` | `firework` | Firework crackle | `fw_02.ogg` — same pack (https://opengameart.org/content/25-cc0-bang-firework-sfx) | rubberduck | **CC0 1.0** | Leading silence removed (`<3 ms` onset), calibrated (`-7.3 dBFS` peak), mono AAC |
| `firework_show_loop.m4a` | *(extra on-disk)* | Continuous fireworks loop (14.9 s) | `fw_loop.ogg` — same pack (https://opengameart.org/content/25-cc0-bang-firework-sfx) | rubberduck | **CC0 1.0** | Mono AAC |

---

## 5. Fonts (`fonts/`)

| File | Font | Author | Source | License |
|---|---|---|---|---|
| `fonts/minecraft.ttf` | Minecraft Rus Regular (`MinecraftPixel`, active 8px pixel font across UI and `CrispText`) | Local user-supplied Cyrillic/Latin pixel font | `fonts/minecraft.ttf` | Bundled local font |
| `fonts/ark-pixel-12px.woff2` | Ark Pixel Font (12px proportional/monospaced pixel font) | TakWolf | https://github.com/TakWolf/ark-pixel-font | SIL Open Font License 1.1 |
| `fonts/minecraft-pixel.woff2`, `fonts/minecraft-pixel-bold.woff2` | MinecraftPixel (derived from Pixeloid Sans) | GGBotNet | https://ggbot.net/fonts/ | SIL Open Font License 1.1 (`fonts/LICENSE-FONT.txt`) |
| `fonts/monocraft.woff2`, `fonts/monocraft-bold.woff2` | Monocraft v4.2.1 | Idrees Hassan | https://github.com/IdreesInc/Monocraft | SIL Open Font License 1.1 (`fonts/Monocraft-OFL.txt`) |
