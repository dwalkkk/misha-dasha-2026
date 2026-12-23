"""Original short game foley, generated from seeded noise and modal envelopes.
Requires numpy and imageio_ffmpeg on the renderer. No sampled source input.
"""
from pathlib import Path
import math
import subprocess
import sys
import numpy as np
from imageio_ffmpeg import get_ffmpeg_exe

SR = 32000
FAMILY = {
    "browse": (0.117, -14.5),
    "back": (0.150, -14.5),
    "confirm": (0.192, -13.6),
    "dialogue": (0.087, -16.3),
    "pickup": (0.252, -13.5),
    "achievement": (0.400, -14.0),
    "page": (0.224, -15.0),
}


def low(signal, hz):
    radius = min(75, max(5, int(SR * 2.4 / hz)))
    x = np.arange(-radius, radius + 1, dtype=float)
    taps = (2 * hz / SR) * np.sinc(x * 2 * hz / SR) * np.hanning(x.size)
    taps /= np.sum(taps)
    return np.convolve(signal, taps, mode="same")


def layer(board, at, tap):
    start = int(at * SR)
    cap = min(len(board) - start, len(tap))
    if cap > 0:
        board[start:start + cap] += tap[:cap]


def wood(output, at, frequency, level, ring, rng):
    n = math.ceil((ring * 5 + .010) * SR)
    t = np.arange(n) / SR
    white = rng.normal(0, 1, n)
    # Subtle broadband attack + three differently damped wooden modes.
    noise = (low(white, 2600) - low(white, 420)) * np.exp(-t / .0065) * .27
    modes = [
        (.58, 1, 1.0, -.015),
        (.22, 1.84, .40, .012),
        (.064, 3.25, .26, -.030),
    ]
    tap = noise
    for amp, harmonic, damping, drift in modes:
        angle = 2*np.pi*frequency*harmonic*(t + drift * t**2 / max(ring, .012))
        tap = tap + amp*np.sin(angle)*np.exp(-t/(ring*damping))
    attack = np.minimum(1, t / .0022)
    layer(output, at, level*tap*attack)


def felt(output, at, frequency, level, damping):
    n = math.ceil((damping*4.8 + .012)*SR)
    t = np.arange(n) / SR
    env = np.minimum(1, t/.006)*np.exp(-t/damping)
    phase = 2*np.pi*frequency*(t - 0.011*t**2 / max(damping, .012))
    tap = (np.sin(phase) + .17*np.sin(phase*1.98)*np.exp(-t/.033)
           + .04*np.sin(phase*3.0)*np.exp(-t/.015))
    layer(output, at, level * tap * env)


def paper(output, at, gain, rng, color):
    n = int(.14 * SR)
    t = np.arange(n) / SR
    white = rng.normal(0, 1, n)
    textured = (low(white, 1040 + color*150) - low(white, 200))*.66
    textured += (low(white, 4750) - low(white, 1280))*.42
    env = np.exp(-((t-.026)/.022)**2) + .54*np.exp(-((t-.063)/.028)**2)
    env *= np.minimum(1, t/.009)
    layer(output, at, gain*textured*env)


def make(name, variant):
    secs, peak = FAMILY[name]
    rng = np.random.default_rng(20261221 + 157 * list(FAMILY).index(name) + 71*variant)
    track = np.zeros(math.ceil(secs*SR))
    tune = [.967, 1.00, 1.041][variant-1]
    if name == "browse":
        wood(track, .003, 334*tune, .70, .020, rng)
        felt(track, .010, 474*tune, .11, .018)
    elif name == "back":
        wood(track, .003, 297*tune, .56, .023, rng)
        felt(track, .012, 473*tune, .24, .027)
        felt(track, .049, 360*tune, .35, .033)
    elif name == "confirm":
        wood(track, .002, 355*tune, .60, .017, rng)
        felt(track, .010, 424*tune, .29, .035)
        felt(track, .051, 579*tune, .36, .053)
    elif name == "dialogue":
        paper(track, .000, .39, rng, variant)
        wood(track, .004, 299*tune, .47, .013, rng)
    elif name == "pickup":
        paper(track, .000, .37, rng, variant)
        wood(track, .008, 407*tune, .21, .018, rng)
        felt(track, .049, 508*tune, .25, .041)
        felt(track, .104, 697*tune, .38, .054)
    elif name == "achievement":
        wood(track, .003, 274*tune, .39, .027, rng)
        felt(track, .028, 344*tune, .33, .064)
        felt(track, .094, 461*tune, .34, .070)
        felt(track, .168, 563*tune, .38, .093)
    elif name == "page":
        paper(track, .005, .80, rng, variant)
        paper(track, .073, .33, rng, variant + .8)
        wood(track, .107, 253*tune, .17, .013, rng)
    # Preserve the physical end transient without ever leaving an MP3 click.
    tail = min(round(.021*SR), len(track)//3)
    track[-tail:] *= np.cos(np.linspace(0, np.pi/2, tail))**2
    track = low(track, 5320)
    track *= 10**(peak/20) / max(1e-10, np.max(np.abs(track)))
    return (np.clip(track, -.99, .99)*32767).astype("<i2")


if __name__ == "__main__":
    out = Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).parent
    out.mkdir(parents=True, exist_ok=True)
    ffmpeg = get_ffmpeg_exe()
    for name in FAMILY:
        for i in range(1, 4 if name == "browse" else 3):
            dst = out/f"ui-{name}-{i}.mp3"
            payload = make(name, i)
            subprocess.run(
                [ffmpeg, "-hide_banner", "-loglevel", "error", "-f", "s16le", "-ar", str(SR),
                 "-ac", "1", "-i", "pipe:0", "-map_metadata", "-1", "-c:a", "libmp3lame",
                 "-b:a", "64k", "-y", str(dst)],
                input=payload.tobytes(), check=True,
            )
            print(dst.name, round(len(payload)*1000/SR), dst.stat().st_size)
