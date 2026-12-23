"""Prepare the exact CC0 clips listed in SOURCES.md from official source archives."""
from __future__ import annotations
import argparse
import hashlib
import math
from pathlib import Path
import shutil
import subprocess
import zipfile

ARCHIVES = {
    "paper.zip": "0ff49c3677ea0e64544aeda3a0aa2ce71ee5d42b266da9e54421252a5ca5f20f",
    "door.7z": "88502c82451a646fa4bc1b9021a26bbd3441b2850a613784a05336067b11a25d",
    "ui.zip": "f2193d072726d6758a5f7871b2dcc54dcce0d5c35c6f0a62f92549b327c81232",
    "impact.zip": "029d734af1582474edf3a694d1b0cebc97c1c152f2f39fa34d4c2bafc5de77f8",
}
# Output, archive, archive member, trim start/end (seconds), HP/LP (Hz), release (seconds), peak target (dBFS).
TAKES = [
    ("paper-turn-1.mp3", "paper.zip", "book_flip.1.ogg", .266, .590, 190, 5800, .040, -12.0),
    ("paper-turn-2.mp3", "paper.zip", "book_flip.8.ogg", .000, .429, 190, 5500, .043, -12.6),
    ("paper-turn-3.mp3", "paper.zip", "book_flip.4.ogg", .069, .629, 190, 5900, .050, -12.3),
    ("building-door-open.mp3", "door.7z", "qubodup-DoorSet/flac/qubodup-DoorOpen05.flac", .000, .302, 105, 4800, .041, -12.0),
    ("building-door-close.mp3", "door.7z", "qubodup-DoorSet/flac/qubodup-DoorClose04.flac", .000, .332, 95, 4450, .045, -11.4),
    ("ui-wood-tap.mp3", "impact.zip", "Audio/impactWood_light_002.ogg", .000, .105, 165, 4900, .021, -16.0),
    ("ui-pickup-soft.mp3", "ui.zip", "Audio/pluck_002.ogg", .000, .117, 230, 4650, .027, -16.6),
]

def ffmpeg_exe() -> str:
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()

def ffmpeg(exe: str, data: bytes, args: list[str]) -> bytes:
    return subprocess.run(
        [exe, "-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-vn", *args, "pipe:1"],
        input=data, capture_output=True, check=True
    ).stdout

def original(folder: Path, archive: str, member: str) -> bytes:
    if archive.endswith(".7z"):
        return subprocess.run(["tar", "-xOf", str(folder / archive), member],
                              capture_output=True, check=True).stdout
    with zipfile.ZipFile(folder / archive) as source:
        return source.read(member)

def format_db(sample: float) -> str:
    return f"{20 * math.log10(max(sample, 1.e-9)):.2f}"

def main() -> None:
    import numpy as np
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--sources", type=Path, required=True, help="directory with the original archives named as in SOURCES.md")
    p.add_argument("--out", type=Path, default=Path(__file__).parent)
    args = p.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    for name, sha in ARCHIVES.items():
        if hashlib.sha256((args.sources / name).read_bytes()).hexdigest() != sha:
            raise SystemExit(f"Archive differs from the documented release: {name}")
    exe = ffmpeg_exe()
    rate = 44100
    for name, archive, member, t0, t1, hp, lp, release, target in TAKES:
        src = original(args.sources, archive, member)
        decoded = ffmpeg(exe, src, ["-ac", "1", "-ar", str(rate), "-af", f"highpass=f={hp},lowpass=f={lp}", "-f", "f32le"])
        x = np.frombuffer(decoded, dtype="<f4")[round(t0*rate):round(t1*rate)].copy()
        if len(x) < 1200:
            raise ValueError(f"{member}: audio too short")
        x -= float(np.mean(x))
        attack_len = round(.003 * rate)
        release_len = min(round(release * rate), len(x)//3)
        x[:attack_len] *= np.sin(np.linspace(0, math.pi/2, attack_len))**2
        x[-release_len:] *= np.cos(np.linspace(0, math.pi/2, release_len))**2
        x *= 10**(target/20) / max(float(np.max(np.abs(x))), 1.e-9)
        mp3 = subprocess.run(
            [exe, "-hide_banner", "-loglevel", "error", "-f", "f32le", "-ac", "1", "-ar", str(rate), "-i", "pipe:0",
             "-c:a", "libmp3lame", "-b:a", "96k", "-map_metadata", "-1", "-write_xing", "1", "-y", str(args.out / name)],
            input=x.astype("<f4").tobytes(), capture_output=True, check=True
        )
        got = np.frombuffer(ffmpeg(exe, (args.out / name).read_bytes(),
                                        ["-ac", "1", "-ar", str(rate), "-f", "f32le"]), dtype="<f4")
        peak = float(np.max(np.abs(got)))
        rms = float(np.sqrt(np.mean(got**2)))
        assert np.isfinite(got).all() and .07 <= len(got)/rate < .65 and .03 <= peak < .55, name
        print(f"{name} | {1000*len(got)/rate:.0f} ms | peak {format_db(peak)} dBFS | RMS {format_db(rms)} dBFS")

if __name__ == "__main__":
    main()
