"""Short damped keys and tuned gym cues, rendered once for Safari."""
from pathlib import Path
import wave
import numpy as np

root = Path(__file__).resolve().parents[1]/"media/sfx/cozy"
sr = 24000

def save(name, x, peak):
    x[-240:] *= np.linspace(1,0,240)
    with wave.open(str(root/name),"wb") as w:
        w.setparams((1,2,sr,0,"NONE","NONE"))
        w.writeframes((x*peak*32767/max(abs(x))).astype("<i2").tobytes())

for i, midi in enumerate([60,62,64,65,67,69],1):
    t = np.arange(int(sr*.24))/sr
    phase = 2*np.pi*440*2**((midi-69)/12)*t
    env = (1-np.exp(-t/.004))*np.exp(-t/.055)
    save(f"gym-note-{i}.wav",env*(np.sin(phase)+.23*np.sin(2*phase)+.12*np.sin(4*phase)*np.exp(-50*t)),.36)
    save(f"gym-bell-{i}.wav",env*(np.sin(phase)+.34*np.sin(3*phase)*np.exp(-28*t)),.36)
    save(f"gym-star-{i}.wav",env*(np.sin(phase)+.38*np.sin(2*phase)+.22*np.sin(3*phase)),.36)

# Rising brass figure landing on a sustained C major chord.
t = np.arange(int(sr*1.16))/sr
fanfare = np.zeros_like(t)
for start,midi,gain in [(0,67,1),(.12,72,1),(.24,76,1),(.42,79,.78),(.42,76,.45),(.42,72,.5),(.42,60,.55)]:
    u = np.maximum(0,t-start)
    ph = 2*np.pi*440*2**((midi-69)/12)*u
    env = (1-np.exp(-u/.006))*np.exp(-u/(.24 if start==.42 else .065))
    fanfare += gain*env*(np.sin(ph)+.38*np.sin(2*ph)+.17*np.sin(3*ph))
save("gym-victory.wav",fanfare,.44)

# Rounded triangle plucks with a quiet pulse overtone and a full release.
def pluck(u, hz, decay):
    phase = hz*u
    tri = 1-4*np.abs(phase%1-.5)
    pulse = np.where((phase*2)%1 < .25,1.,-1.)+.5
    return (tri+.10*pulse)*(-np.expm1(-u/.003))*np.exp(-u/decay)

t = np.arange(int(sr*.19))/sr
for i,f in enumerate([220,224,219,222,217,221,218,223],1):
    note = pluck(t,f,.032+.001*i)
    note = np.convolve(note,np.hanning(19)/9,"same")*(-np.expm1(-t/.008))
    save(f"pixel-type-{i}.wav",note,.29)

# Two sloshes per gesture. Each has a brushed attack and pitched bubbles.
t = np.arange(int(sr*.44))/sr
for i in range(1,9):
    rng = np.random.default_rng(900+i)
    x = np.zeros_like(t)
    for start,gain in [(0,1),(.126+i*.004,.68)]:
        u = np.maximum(0,t-start)
        noise = rng.normal(size=len(t))
        grain = np.convolve(noise,np.hanning(18)/9,"same")
        x += gain*grain*(1-np.exp(-u/.022))*np.exp(-u/.060)
        for k in range(3):
            v = np.maximum(0,u-.023-k*.028)
            hz = rng.uniform(295,590)
            x += gain*.24*np.sin(2*np.pi*hz*(v+3*v*v))*(1-np.exp(-v/.005))*np.exp(-v/.024)
    save(f"pixel-shake-{i}.wav",x,.42)
