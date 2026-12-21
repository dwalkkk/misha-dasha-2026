"""Warm, quiet transport palette: programmatic source, no game recordings.
Render from anywhere: python tools/render_cozy_transport.py  (numpy + imageio-ffmpeg).
The two building-door accents are derivative of qubodup's CC0 Door Set:
https://opengameart.org/content/door-open-door-close-set
Exact original archive members and license: media/sfx/imported/SOURCES.md.
Engine is PCM without encoder padding; one-shots are gapless-tagged mono MP3.
"""
import json, math, shutil, subprocess, wave, zlib
from pathlib import Path
import numpy as np
from imageio_ffmpeg import get_ffmpeg_exe

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "media" / "sfx" / "cozy"
IMPORTED = ROOT / "media" / "sfx" / "imported"
SR = 24000
TAU = np.pi * 2
FF = shutil.which("ffmpeg") or get_ffmpeg_exe()
PLAN = {
 "engine":(1,1.56,-14.5), "horn":(1,.39,-14), "car_door_open":(2,.32,-14.2),
 "car_door_close":(2,.34,-13.6), "car_belt":(2,.22,-16.3),
 "bus_air_brake":(2,.61,-14.5), "bus_door_open":(2,.57,-14.5),
 "bus_door_close":(2,.49,-14.2), "bus_signal":(2,.36,-16.3),
 "bus_pullaway":(2,.78,-14.2), "room_door_open":(1,.45,-14.7),
 "room_door_close":(1,.36,-14.8), "swing":(2,.54,-16),
}
def norm(x): return x / max(float(np.max(np.abs(x))),1e-10)
def decay(t, at, size, atk=.006, hold=.05):
    u=np.maximum(0,t-at)
    return (t>=at)*(-np.expm1(-u/atk))*np.exp(-u/hold)*(1-np.clip((u-size+.016)/.016,0,1))
def band(rng,n,lo,hi):
    freqs=np.fft.rfftfreq(n,1/SR)
    h=(1/(1+(freqs/hi)**6))*(1-1/(1+(freqs/max(1,lo))**6))
    return norm(np.fft.irfft(np.fft.rfft(rng.normal(size=n))*h,n=n))
def filt(x,hi):
    f=np.fft.rfftfreq(len(x),1/SR)
    return np.fft.irfft(np.fft.rfft(x)/(1+(f/hi)**6),n=len(x))
def note(t,f):
    return np.sin(TAU*f*t)+.21*np.sin(TAU*2*f*t+.22)+.07*np.sin(TAU*3*f*t+.17)
def bell(t,at,f,amp,hold=.09):
    u=np.maximum(0,t-at)
    return amp*decay(t,at,.63,.0035,hold)*(np.sin(TAU*f*u)+.31*np.sin(TAU*f*2.08*u)*np.exp(-u/.06))
def tap(t,rng,at,f,amp,hold=.065):
    u=np.maximum(0,t-at)
    wooden=(np.sin(TAU*(f*u+f*.115*.025*(1-np.exp(-u/.025))))+
            .28*np.sin(TAU*f*1.73*u)+.17*np.sin(TAU*f*2.31*u))
    surface=band(rng,len(t),110,1700)
    return amp*decay(t,at,.52,.0035,hold)*(wooden+.65*surface*np.exp(-u/.024))
def hiss(t,rng,at,span,lo,hi,amp):
    u=np.clip((t-at)/span,0,1)
    return amp*band(rng,len(t),lo,hi)*(np.sin(np.pi*u)**1.4)
def gliss(t,at,span,f0,f1,amp,rate=.8):
    u=np.clip((t-at)/span,0,1)
    ph=TAU*span*(f0*u+(f1-f0)*u*u*.5)
    return amp*(np.sin(np.pi*u)**rate)*(np.sin(ph)+.25*np.sin(2*ph))
def decode(path):
    raw=subprocess.check_output([FF,"-v","error","-i",str(path),"-f","f32le","-ar",str(SR),"-ac","1","-"])
    return np.frombuffer(raw,"<f4").astype(float)
def render(key,idx):
    count,dur,target=PLAN[key]
    rng=np.random.default_rng(zlib.crc32(f"cozy-transport-v3-{key}-{idx}".encode()))
    t=np.arange(round(SR*dur))/SR; n=len(t)
    v=1 if idx==1 else 1.055
    if key=="engine":
        # All components complete an integral number of cycles: no abrupt loop reset.
        ph=t/dur
        rotor=TAU*(65*ph+.08*np.sin(TAU*ph)+.035*np.sin(TAU*3*ph))
        motor=(.45*np.sin(rotor)+.65*np.sin(2*rotor+.28)+.41*np.sin(3*rotor+.7)+
               .24*np.sin(4*rotor-.3)+.19*np.sin(6*rotor+.22)+.075*np.sin(9*rotor+.31))
        grit=.06*np.sin(7*rotor+.45*np.sin(2*rotor))+.035*np.sin(TAU*713*ph)
        x=(motor+grit)*(.95+.036*np.cos(TAU*3*ph)+.014*np.cos(TAU*7*ph))
        x=filt(np.tanh(.78*x), 2200)
    elif key=="horn":
        u=np.minimum(t/.095,1)
        body=(.60*note(t,286)+.42*note(t,352)+.22*np.sin(TAU*579*t))
        x=body*np.minimum(t/.029,1)*(1-np.clip((t-.18)/.17,0,1))**2.1
        x+=.03*hiss(t,rng,.008,.18,220,1100,1)
    elif key=="car_door_open":
        x=tap(t,rng,.004,470*v,.42,.028)+tap(t,rng,.055,240*v,.68,.045)+tap(t,rng,.119,117*v,.48,.077)
        x+=hiss(t,rng,.071,.18,180,1580,.30)+gliss(t,.115,.15,144*v,116*v,.09)
    elif key=="car_door_close":
        x=hiss(t,rng,.002,.094,100,900,.29)+tap(t,rng,.063,93*v,1.1,.078)
        x+=tap(t,rng,.075,203*v,.61,.039)+tap(t,rng,.102,515*v,.26,.027)
    elif key=="car_belt":
        x=hiss(t,rng,.004,.119,380,1950,.45)+tap(t,rng,.097,610*v,.55,.027)
        x+=tap(t,rng,.113,323*v,.51,.032)+bell(t,.115,1015*v,.075,.025)
    elif key=="bus_air_brake":
        x=hiss(t,rng,.007,.43,190,1540,1.33)+hiss(t,rng,.122,.45,85,860,.90)
        x+=gliss(t,.037,.39,211*v,114*v,.075)+tap(t,rng,.396,148*v,.15,.046)
    elif key in ("bus_door_open","bus_door_close"):
        opening=key.endswith("open")
        x=hiss(t,rng,.004,.31 if opening else .24,155,1260,.73)
        x+=gliss(t,.061,.32 if opening else .26,(178 if opening else 258)*v,(261 if opening else 157)*v,.24)
        if opening:
            x+=tap(t,rng,.026,337*v,.38,.032)+tap(t,rng,.349,131*v,.61,.056)+tap(t,rng,.406,233*v,.26,.037)
        else:
            x+=tap(t,rng,.284,149*v,.74,.056)+tap(t,rng,.320,296*v,.50,.040)+tap(t,rng,.348,492*v,.17,.025)
    elif key=="bus_signal":
        # One transit chime event with two warm electromechanical partials, not an alarm.
        x=bell(t,.003,522*v,.68,.071)+bell(t,.098,656*v,.62,.086)
        x+=tap(t,rng,.006,351*v,.13,.025)
    elif key=="bus_pullaway":
        u=t/dur
        ph=TAU*dur*(65*v*u+24*u*u)
        motor=(.78*np.sin(ph)+.52*np.sin(2*ph+.1)+.49*np.sin(3*ph)+.19*np.sin(5*ph))
        x=(motor*(np.sin(np.pi*u)**.82)*(.96+.04*np.sin(ph/2)))+hiss(t,rng,.08,.54,80,860,.24)
    elif key.startswith("room_door"):
        opening=key.endswith("open")
        source=decode(IMPORTED/("building-door-open.mp3" if opening else "building-door-close.mp3"))
        source=filt(source,1700 if opening else 1250)
        source=norm(source); speed=.87 if opening else .91
        x=.55*np.interp(t*SR*speed,np.arange(len(source)),source,left=0,right=0)
        if opening:
            x+=tap(t,rng,.029,345,.45,.048)+gliss(t,.075,.24,210,265,.10)+tap(t,rng,.26,162,.15,.05)
        else:
            x+=tap(t,rng,.042,156,.67,.075)+tap(t,rng,.077,284,.29,.041)
    elif key=="swing":
        u=t/dur
        f=(355 if idx==1 else 309)+71*np.sin(np.pi*u)+10*np.sin(TAU*7*t)
        ph=TAU*np.cumsum(f)/SR
        env=np.sin(np.pi*u)**1.24
        x=env*(.40*np.sin(ph)+.22*np.sin(2*ph+.36*np.sin(TAU*6*t))+.11*np.sin(3*ph))
        x+=hiss(t,rng,.055,.34,220,1080,.28)+tap(t,rng,.007,324*v,.18,.036)
    else: raise ValueError(key)
    if key!="engine":
        x=filt(np.tanh(x*1.00),2650)
        fade=max(2,round(SR*.003))
        x[:fade]*=np.sin(np.linspace(0,np.pi/2,fade))**2
        x[-fade:]*=np.sin(np.linspace(np.pi/2,0,fade))**2
        # Remove dead padding, keep a small shoulder for attacks/decays.
        live=np.flatnonzero(abs(x)>max(np.max(abs(x))*.0025,1e-7))
        if len(live):x=x[max(0,live[0]-round(.0025*SR)):min(len(x),live[-1]+round(.009*SR))]
    x=norm(x-np.mean(x))*10**(target/20)
    if key=="engine":
        # Pick an existing near-silent, low-slope seam. Browser sample-rate
        # converters may zero-pad both ends when decoding the 24 kHz WAV;
        # starting the periodic cycle near a quiet tangent makes that harmless.
        envelope=sum(np.abs(np.roll(x, k)) for k in range(-5, 6))/11.0
        score=envelope + 8.0*np.abs(x-np.roll(x,1))
        x=np.roll(x,-int(np.argmin(score)))
    return x
def main():
    import argparse
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only", choices=tuple(PLAN))
    args=parser.parse_args()
    OUT.mkdir(exist_ok=True,parents=True)
    catalog={}; sizes=0
    for key,(count,_,peak) in PLAN.items():
        if args.only and key != args.only: continue
        catalog[key]=[]
        for idx in range(1,count+1):
            x=render(key,idx)
            ext="wav" if key=="engine" else "mp3"
            path=OUT/f"transport-{key.replace('_','-')}-{idx}.{ext}"
            if ext=="wav":
                with wave.open(str(path),"wb") as w:
                    w.setnchannels(1); w.setsampwidth(2);w.setframerate(SR)
                    w.writeframes(np.rint(x*32767).astype("<i2").tobytes())
            else:
                subprocess.run([FF,"-v","error","-y","-f","f32le","-ar",str(SR),"-ac","1","-i","pipe:0","-c:a","libmp3lame","-b:a","64k","-map_metadata","-1",str(path)],input=x.astype("<f4").tobytes(),check=True)
            test=decode(path)
            assert abs(len(test)-len(x)) <= (0 if ext=="wav" else SR*.028),(key,len(test),len(x))
            db=20*math.log10(np.max(np.abs(test)))
            assert -24<db<-9 and np.isfinite(test).all(),(key,db)
            if key=="engine":
                seam=abs(test[-1]-test[0]); slope=abs((test[1]-test[0])-(test[-1]-test[-2]))
                assert seam<.015 and slope<.002,(seam,slope)
                print(f"engine boundary amplitude {seam:.6f}, slope jump {slope:.6f}")
            catalog[key].append(str(path.relative_to(ROOT)).replace("\\","/"))
            sizes+=path.stat().st_size
            print(f"{path.name}: {len(test)/SR:.3f}s peak {db:.1f} dBFS")
    print(f"{sum(len(v) for v in catalog.values())} variants / {sizes} bytes")
    print(json.dumps(catalog))
if __name__=="__main__": main()
