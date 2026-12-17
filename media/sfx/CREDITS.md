# Credits — Sound Effects, Nature Ambience & Fonts

All third-party assets listed below are freely redistributable under open licenses:
- **CC0 1.0** — Creative Commons Zero 1.0 Universal Public Domain Dedication (`https://creativecommons.org/publicdomain/zero/1.0/`).
- **Public Domain** — Released into the public domain by the author with all copyright claims waived.
- **CC BY 4.0** — Creative Commons Attribution 4.0 International (`https://creativecommons.org/licenses/by/4.0/`). Attribution and notice of modifications are preserved below.

All audio clips in `media/sfx/` were edited for this project (trimmed to remove leading/trailing dead air, high-pass/low-pass EQ-shaped, equal-power crossfaded for seamless loops, loudness-calibrated to `-6 dBFS` peak / `-19 dBFS` RMS for nature loops and `-9.5` to `-11 dBFS` peak for footsteps & foley, encoded to mono 44.1 kHz `.mp3` or AAC `.m4a` at 72–80 kbps, and base64-bundled into `media/sfx/sfx-data.js` for offline `file://` and iPhone Safari / desktop compatibility).

---

## 1. Nature Ambience Loops (`SFX_CATALOG.nature_*`)

| File | Catalog Key | Purpose | Original Recording(s) & Source URL(s) | Author(s) | License | Modifications |
|---|---|---|---|---|---|---|
| `nature_spring_summer.mp3` | `nature_summer` | Warm breeze through leafy branches + peaceful temperate forest birdsong (13.5 s seamless loop) | 1. `File:Wind in forest (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Wind_in_forest_(Gravity_Sound).wav<br>2. `File:Leaves in the wind (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Leaves_in_the_wind_(Gravity_Sound).wav<br>3. `File:Forest ambience (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Forest_ambience_(Gravity_Sound).wav<br>4. `File:Fringilla coelebs.ogg` — https://commons.wikimedia.org/wiki/File:Fringilla_coelebs.ogg | Gravity Sound (1–3);<br>Oona Räisänen / Mysid (4) | **CC BY 4.0** (1–3);<br>**Public Domain** (4) | Excerpted, EQ-filtered, layered, 2.0 s equal-power crossfaded loop, normalized (`-6.4 dBFS` peak / `-19.2 dBFS` RMS), mono MP3 |
| `nature_autumn.mp3` | `nature_autumn` | Autumn breeze blowing through tree branches & dry rustling leaves, no summer birds (13.0 s seamless loop) | 1. `File:Leaves in the wind (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Leaves_in_the_wind_(Gravity_Sound).wav<br>2. `File:Wind in forest (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Wind_in_forest_(Gravity_Sound).wav<br>3. `File:Rustling leaves (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Rustling_leaves_(Gravity_Sound).wav | Gravity Sound | **CC BY 4.0** | Excerpted, EQ-filtered, soft-limited, layered, 2.0 s equal-power crossfaded loop, normalized (`-6.1 dBFS` peak / `-19.2 dBFS` RMS), mono MP3 |
| `nature_winter.mp3` | `nature_winter` | Soft, cozy winter breeze sighing through snowy pines without harsh HF hiss (12.8 s seamless loop) | 1. `File:Windy day (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Windy_day_(Gravity_Sound).wav<br>2. `File:Wind outside atmosphere (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Wind_outside_atmosphere_(Gravity_Sound).wav<br>3. `File:Wind in forest (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Wind_in_forest_(Gravity_Sound).wav | Gravity Sound | **CC BY 4.0** | Excerpted, band-shaped (`140 Hz – 3.4 kHz`), layered, 2.0 s equal-power crossfaded loop, normalized (`-6.2 dBFS` peak / `-19.3 dBFS` RMS), mono MP3 |
| `nature_pond.mp3` | `nature_pond` | Gentle lapping pond / brook water ripples for June pond proximity (12.5 s seamless loop) | 1. `File:363120 fractalstudios water-trickle.wav` — https://commons.wikimedia.org/wiki/File:363120_fractalstudios_water-trickle.wav<br>2. `File:River flowing (Gravity Sound).mp3` — https://commons.wikimedia.org/wiki/File:River_flowing_(Gravity_Sound).mp3 | FractalStudios (1);<br>Gravity Sound (2) | **CC0 1.0** (1);<br>**CC BY 4.0** (2) | Excerpted, EQ-filtered, layered, 1.8 s equal-power crossfaded loop, normalized (`-6.2 dBFS` peak / `-19.4 dBFS` RMS), mono MP3 |
| `wind_trees_loop.m4a` | *(legacy on-disk file)* | Wind through tree leaves (22.0 s loop) | `File:Leaves in the wind (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Leaves_in_the_wind_(Gravity_Sound).wav | Gravity Sound | **CC BY 4.0** | Trimmed, crossfaded, 60 Hz high-pass, mono AAC |

---

## 2. Organic Surface Footsteps (`SFX_CATALOG.step_*`)

| File(s) | Catalog Key | Surface | Original Recording(s) & Source URL(s) | Author(s) | License | Modifications |
|---|---|---|---|---|---|---|
| `step_snow_1..3.m4a` | `step_snow` | Crisp soft snow crunch | `File:Cold Walk (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Cold_Walk_(Gravity_Sound).wav | Gravity Sound | **CC BY 4.0** | Sliced single steps, onset-trimmed (`<5 ms`), EQ-shaped, normalized (`-10.1` to `-10.9 dBFS` peak), mono AAC |
| `step_snow_4.m4a` | `step_snow` | Soft deep snow step | `File:Walking through snow.mp3` — https://commons.wikimedia.org/wiki/File:Walking_through_snow.mp3 | Lukas Beck | **CC BY 4.0** | Sliced single step, onset-trimmed, EQ-shaped, normalized (`-10.3 dBFS` peak), mono AAC |
| `step_grass_1..3.m4a` | `step_grass` | Soft leafy grass steps | `File:Walking on grass (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Walking_on_grass_(Gravity_Sound).wav | Gravity Sound | **CC BY 4.0** | Sliced single steps, onset-trimmed, EQ-shaped, normalized (`-10.1` to `-10.8 dBFS` peak), mono AAC |
| `step_grass_4.m4a` | `step_grass` | Tall grass brush step | `File:Walking through tall grass (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Walking_through_tall_grass_(Gravity_Sound).wav | Gravity Sound | **CC BY 4.0** | Sliced single step, onset-trimmed, EQ-shaped, normalized (`-10.9 dBFS` peak), mono AAC |
| `step_dirt_1..3.m4a` | `step_dirt` | Soft earth / park trail path | `File:Walking on gravel (Gravity Sound).mp3` — https://commons.wikimedia.org/wiki/File:Walking_on_gravel_(Gravity_Sound).mp3 | Gravity Sound | **CC BY 4.0** | Sliced single steps, onset-trimmed, low-passed (`5 kHz`) for soft earth tone, normalized (`-10.3` to `-10.7 dBFS` peak), mono AAC |
| `step_dirt_4.m4a` | `step_dirt` | Soft damp earth path | `mud02.ogg` — "Different steps on wood, stone, leaves, gravel and mud" (https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud) | TinyWorlds | **CC0 1.0** | Trimmed, EQ-shaped, normalized (`-10.5 dBFS` peak), mono AAC |
| `step_stone_1.m4a` | `step_stone` | Shoe on paving stone | `stone01.ogg` — "Different steps on wood, stone, leaves, gravel and mud" (https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud) | TinyWorlds | **CC0 1.0** | Trimmed, warmed (`3.9 kHz` low-pass), normalized (`-10.6 dBFS` peak), mono AAC |
| `step_stone_2..4.m4a` | `step_stone` | Soft shoe on brick / pavement | `File:Sandle on brick 2 (Gravity Sound).wav` & `File:Sandle on brick 3 (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Sandle_on_brick_2_(Gravity_Sound).wav , https://commons.wikimedia.org/wiki/File:Sandle_on_brick_3_(Gravity_Sound).wav | Gravity Sound | **CC BY 4.0** | Sliced single steps, onset-trimmed, warmed (`3.9 kHz` low-pass), normalized (`-10.8` to `-10.9 dBFS` peak), mono AAC |
| `step_wood_1..3.m4a` | `step_wood` | Warm muted wooden floor | `wood01.ogg`, `wood02.ogg`, `wood03.ogg` — "Different steps on wood, stone, leaves, gravel and mud" (https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud) | TinyWorlds | **CC0 1.0** | Trimmed, warmed (`3.2 kHz` low-pass), normalized (`-10.6` to `-10.8 dBFS` peak), mono AAC |
| `step_wood_4.m4a` | `step_wood` | Warm wooden plank step | `File:Walking on small wooden bridge (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Walking_on_small_wooden_bridge_(Gravity_Sound).wav | Gravity Sound | **CC BY 4.0** | Sliced single step, warmed (`3.0 kHz` low-pass), normalized (`-10.6 dBFS` peak), mono AAC |
| `step_leaves_1..2.m4a` | `step_leaves` | Crisp dry leaves | `leaves01.ogg`, `leaves02.ogg` — "Different steps on wood, stone, leaves, gravel and mud" (https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud) | TinyWorlds | **CC0 1.0** | Trimmed, EQ-shaped, normalized (`-10.4` to `-10.5 dBFS` peak), mono AAC |
| `step_leaves_3.m4a` | `step_leaves` | Dry autumn leaves rustle step | `File:Walking through leaves (Gravity Sound).wav` — https://commons.wikimedia.org/wiki/File:Walking_through_leaves_(Gravity_Sound).wav | Gravity Sound | **CC BY 4.0** | Sliced single step, onset-trimmed, EQ-shaped, normalized (`-10.5 dBFS` peak), mono AAC |
| `step_carpet_1..3.m4a` | *(extra on-disk)* | Indoor carpet | `footstep_carpet_000, 001, 003.ogg` — Impact Sounds (https://kenney.nl/assets/impact-sounds) | Kenney | **CC0 1.0** | Mono AAC |
| `step_gravel_1.m4a` | *(extra on-disk)* | Gravel | `gravel.ogg` — "Different steps on wood, stone, leaves, gravel and mud" (https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud) | TinyWorlds | **CC0 1.0** | Mono AAC |

---

## 3. Organic Foley One-Shots (`SFX_CATALOG.punch / whoosh / clink / paper`)

| File | Catalog Key | Purpose | Original Recording(s) & Source URL(s) | Author(s) | License | Modifications |
|---|---|---|---|---|---|---|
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
