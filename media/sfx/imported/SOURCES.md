# Imported CC0 one-shots

All seven clips are redistributable under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). The source package pages and, for Kenney, the License.txt supplied in both archives confirm CC0. Credit is provided below even where the author does not require it. These are independent sound assets, not Stardew Valley game files.

| Local file | Original author and source package | Exact source member | FFmpeg decode |
|---|---|---|---|
| paper-turn-1.mp3 | [StarNinjas](https://opengameart.org/users/starninjas), [10 Book Page Flips](https://opengameart.org/content/10-book-page-flips) | book_flip.1.ogg | 341 ms, -12.37 dBFS peak |
| paper-turn-2.mp3 | StarNinjas, 10 Book Page Flips | book_flip.8.ogg | 445 ms, -13.25 dBFS peak |
| paper-turn-3.mp3 | StarNinjas, 10 Book Page Flips | book_flip.4.ogg | 576 ms, -12.30 dBFS peak |
| building-door-open.mp3 | [qubodup](https://opengameart.org/users/qubodup), [Door Open, Door Close Set](https://opengameart.org/content/door-open-door-close-set) | qubodup-DoorSet/flac/qubodup-DoorOpen05.flac | 315 ms, -12.37 dBFS peak |
| building-door-close.mp3 | qubodup, Door Open, Door Close Set | qubodup-DoorSet/flac/qubodup-DoorClose04.flac | 341 ms, -12.15 dBFS peak |
| ui-wood-tap.mp3 | [Kenney, Impact Sounds 1.0](https://kenney.nl/assets/impact-sounds) | Audio/impactWood_light_002.ogg | 132 ms, -16.45 dBFS peak |
| ui-pickup-soft.mp3 | [Kenney, Interface Sounds 1.0](https://kenney.nl/assets/interface-sounds) | Audio/pluck_002.ogg | 132 ms, -17.14 dBFS peak |

## Processing and reproduction

Converted to mono 44.1 kHz MP3 (96 kbps) with high/low cut filters, removal of unused lead/tail, short fades, and restrained peak targets. The original source packages are not redistributed:

- [StarNinjas original ZIP](https://opengameart.org/sites/default/files/book_flips_-_starninjas.zip) → paper.zip.
- [qubodup original FLAC/OGG archive](https://opengameart.org/sites/default/files/qubodup-DoorSet.7z) → door.7z.
- On both Kenney asset pages, use Download → Continue without donating. The signed asset URLs expire: use the stable asset pages above. Rename the official kenney_impact-sounds.zip and kenney_interface-sounds.zip downloads to impact.zip and ui.zip respectively.

With Python, NumPy, FFmpeg (or imageio-ffmpeg), and bsdtar with 7z support, use:

    python media/sfx/imported/prepare-open-foley.py --sources /path/to/archives

The script checks the exact source archive digests and asserts valid decoded sample ranges and no clipping from the mastered MP3s. Its timestamps refer to the uncompressed edit; decoded duration includes MP3 framing. Measurements provide a technical check, not an ear-check or a claim about a physical iPhone speaker.
