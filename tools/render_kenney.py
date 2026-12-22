"""Render short mono Safari samples from four Kenney CC0 archives."""
from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256
import subprocess, sys
import numpy as np
from imageio_ffmpeg import get_ffmpeg_exe

archives = {
    "113b5be14cf0f0874484099f56942a0be45f5f606bac495fc8cb26e95a3a4770",
    "24e6ce28b76a6d8c89cff4d331e0965ff5c3de8a73c612028e9d363cc64e4f06",
    "029d734af1582474edf3a694d1b0cebc97c1c152f2f39fa34d4c2bafc5de77f8",
    "f2193d072726d6758a5f7871b2dcc54dcce0d5c35c6f0a62f92549b327c81232",
}
clips = {}
for path in Path(sys.argv[1]).glob("*.zip"):
    if sha256(path.read_bytes()).hexdigest() not in archives:
        continue
    with ZipFile(path) as bank:
        for item in bank.namelist():
            if item.endswith(".ogg"):
                clips[Path(item).stem] = bank.read(item)

dest = Path(__file__).resolve().parents[1] / "media/sfx/cozy"
ff = [get_ffmpeg_exe(), "-loglevel", "error", "-y"]
rate = 44100
# Short felt-key resonances over recorded contact sounds, in D major.
notes = dict(confirm=(62,69), pickup=(69,74), achievement=(62,66,69,76),
             hug=(57,64), kiss=(74,), spin=(66,69,74), hearts=(62,69,78),
             success=(69,), bell=(74,81), dialogue=(62,), miss=(54,))
def render(key, names, rms=.135, limit=.45, speed=1):
    for i, name in enumerate(names.split(), 1):
        pcm = subprocess.check_output(ff+["-i","pipe:0","-ac","1","-af",
            f"aresample={rate},asetrate={round(rate*speed)},aresample={rate},highpass=f=100,lowpass=f=3400",
            "-f","f32le","-"],input=clips[name])
        x=np.frombuffer(pcm,dtype="<f4").copy()
        loud=np.flatnonzero(abs(x)>abs(x).max()*.012)
        x=x[max(0,loud[0]-140):loud[-1]+500][:int(rate*limit)]
        attack=min(len(x)//3,180)
        x[:attack]*=np.sin(np.linspace(0,np.pi/2,attack))**2
        fade=min(len(x)//4,960)
        x[-fade:]*=np.linspace(1,0,fade)
        # Round sharp click transients before level matching on phone speakers.
        x/=max(abs(x))
        if key in notes:
            seq=notes[key]
            spacing=.092 if key=="achievement" else .066
            length=.14 if key=="dialogue" else .34
            t=np.arange(int(rate*(length+spacing*(len(seq)-1))))/rate
            x=.24*np.pad(x[:len(t)],(0,max(0,len(t)-len(x))))*np.exp(-22*t)
            for j,n in enumerate(seq):
                u=np.maximum(0,t-spacing*j)
                phase=2*np.pi*440*2**((n-69)/12)*u
                env=(1-np.exp(-u/.006))*np.exp(-5*u/length)
                x+=env*(np.sin(phase)+.22*np.sin(2.003*phase)*np.exp(-18*u)+.07*np.sin(3.01*phase))
            x[-900:]*=np.linspace(1,0,900)
            rms=.061 if key=="dialogue" else .081
        x*=min(.29/max(abs(x)),rms/np.sqrt(np.mean(x*x)))
        # Preserve the onset and give very short clicks a little decoder tail.
        x=np.pad(x,(0,max(320,int(.06*rate)-len(x))))
        print(key,name,round(len(x)/rate,3),round(np.sqrt(np.mean(x*x)),3))
        subprocess.run(ff+["-f","f32le","-ar",str(rate),"-ac","1","-i","pipe:0","-b:a","112k",
            str(dest/f"ui-{key}-k1-{i}.mp3")],input=x.astype("<f4").tobytes(),check=True)

render("browse","impactWood_light_000 impactWood_light_001 impactWood_light_002 impactWood_light_003",.064,.105,.84)
render("back","cloth_1 cloth_3",.071,.17,1.15)
render("confirm","impactWood_light_001 impactWood_light_004",speed=.84)
render("dialogue","book_flip_1 book_flip_2")
render("type-click","impactWood_light_001 impactWood_light_002 impactWood_light_004",.04,.057,.69)
render("pickup","handle_coins handle_coins_2 metal_latch")
render("achievement","book_flip_2 book_flip_3")
render("punch","impactPunch_medium_000 impactPunch_heavy_002",.185,.31)
render("clink","impactGlass_light_000",.13,.36)
render("whoosh","cloth_1 cloth_3",.115,.29,1.08)
render("page","book_flip_1 book_flip_2 book_flip_3",.104,.40,1.04)
render("fabric","cloth_2 cloth_4",.14,.36)
render("coins","handle_coins handle_coins_2",.113,.49)
render("latch","metal_latch",.115,.30)
render("bell","metal_latch")
render("creak","creak_1 creak_3",.14,.53)
render("bag","handle_small_leather handle_small_leather_2",.145,.32)
render("dirt","footstep_0 footstep_2 footstep_5 footstep_7",.138,.32)
for key, name in zip(("hug","kiss","spin","bump","hearts","slap"),
                     ("cloth_4","drop_002","cloth_1","impactSoft_medium_000","cloth_3","impactPunch_medium_000")):
    render(key,name,.085 if key in ("spin","hearts") else .137,.58,.91)
render("success","pluck_002",.14,.18)
render("miss","impactWood_light_000",.10,.17,.81)
render("skid","scratch_002",.10,.22,.80)
