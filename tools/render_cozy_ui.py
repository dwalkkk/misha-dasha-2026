"""Build the cozy UI/action palette. All cues are original synthesis except the three
paper leaves (StarNinjas, 10 Book Page Flips, CC0). 32 kHz mono with gapless tags.
No game music or third-party game content is sampled.
"""
import argparse, hashlib, io, shutil, subprocess, urllib.request, zipfile
from pathlib import Path
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/"media"/"sfx"/"cozy"
RATE=32000
TAU=2*np.pi
PAPER_URL="https://opengameart.org/sites/default/files/book_flips_-_starninjas.zip"
PAPER_SHA="0ff49c3677ea0e64544aeda3a0aa2ce71ee5d42b266da9e54421252a5ca5f20f"
PAPER_MEMBERS=["book_flip.2.ogg","book_flip.5.ogg","book_flip.9.ogg"]
COUNTS={"browse":4,"back":2,"confirm":2,"dialogue":2,"page":3,"pickup":3,"achievement":2,
        "type-click":3,"punch":2,"whoosh":1,"clink":1,"firework":4}
# Peak and approximate active-window RMS (dBFS); repeatable events are softer.
LEVELS={"browse":(-13,-22.5),"back":(-13,-21),"confirm":(-12,-20),"dialogue":(-16,-23),
        "page":(-12,-21.5),"pickup":(-11,-20),"achievement":(-11,-20),"type-click":(-17,-25),
        "punch":(-9,-17),"whoosh":(-12,-22),"clink":(-12,-21),"firework":(-7.5,-17.5)}
def ff(exe,args,data):
    return subprocess.run([exe,"-loglevel","error","-nostdin",*args],input=data,
                          stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True).stdout
def time(s): return np.arange(max(3,int(s*RATE)))/RATE
def db(n): return 20*np.log10(max(n,1e-10))
def env(t,atk,dec): return (-np.expm1(-t/atk))*np.exp(-t/dec)
def tone(n): return 440*2**((n-69)/12)
def note(t,hz,decay,vel=1,woody=False):
    # Damped felt tine, with short natural pitch settling and non-harmonic tap.
    ph=TAU*hz*(t+0.00042*(1-np.exp(-53*t)))
    out=np.sin(ph)*env(t,.003,decay)
    for mult,weight,ds in [(2.002,.18,.61),(3.98 if woody else 3.008,.11,.41),(5.62,.052,.23)]:
        out+=weight*np.sin(mult*ph)*env(t,.0018,decay*ds)
    return vel*out
def spectral(x,lo,hi):
    f=np.fft.rfftfreq(len(x),1/RATE)
    w=(1-np.exp(-((f/max(1,lo))**2))) / np.sqrt(1+(f/hi)**12)
    return np.fft.irfft(np.fft.rfft(x)*w,n=len(x))
def noise(t,r,lo=130,hi=1900): return spectral(r.normal(size=t.size),lo,hi)
def add(a,b,ofs):
    i=round(ofs*RATE)
    n=min(len(a)-i,len(b))
    if n>0: a[i:i+n]+=b[:n]
def room(x):
    y=x.copy()
    for delay,k in [(0.019,.087),(.039,.042),(.061,.020)]:
        i=int(delay*RATE)
        if i<len(y):y[i:]+=k*x[:-i]
    return y
def trimmed(x,pad=0.005):
    p=max(abs(x))
    occupied=np.where(np.abs(x)>p*.006)[0]
    return x[max(0,occupied[0]-int(.002*RATE)):min(len(x),occupied[-1]+int(pad*RATE))]
def paper(exe,archive,k,r):
    raw=archive.read(PAPER_MEMBERS[k-1])
    x=np.frombuffer(ff(exe,["-i","pipe:0","-ac","1","-ar",str(RATE),"-f","f32le","pipe:1"],raw),"<f4").astype(float)
    x=trimmed(spectral(x,190,3400),.012)
    # Page leaf, then a soft binding contact, not a whoosh.
    stretch=[1.06,1.10,1.02][k-1]
    x=np.interp(np.arange(round(len(x)*stretch))/stretch,np.arange(len(x)),x)
    x=x/max(abs(x))
    z=np.zeros(min(round(.66*RATE),len(x)+int(.044*RATE))); add(z,x,0)
    t=time(.076)
    add(z,.11*note(t,275+k*12,.017,woody=True),max(0,(len(z)/RATE)-.076))
    return z
def build(key,k,r,exe,arc):
    cents=2**(r.uniform(-7,7)/1200)
    if key=="page": return paper(exe,arc,k,r)
    if key in ("browse","dialogue","type-click"):
        dur={"browse":.15,"dialogue":.12,"type-click":.052}[key]
        base={"browse":[59,62,64,61],"dialogue":[57,59],"type-click":[55,58,56]}[key][k-1]
        d={"browse":.030,"dialogue":.023,"type-click":.0105}[key]
        t=time(dur)
        x=note(t,tone(base)*cents,d,woody=True)
        x+=noise(t,r,550,1800)*env(t,.0009,.006)*.38
        if key=="type-click":
            x+=.24*np.sin(TAU*(870+37*k)*t)*env(t,.0012,.0064)
        return x
    if key in ("back","confirm","pickup","achievement"):
        # A small shared pitch vocabulary; never a loop or a melody from another game.
        recipes={"back":([65,60],[0,.044],.047,.31),
                 "confirm":([62,69],[0,.061],.082,.48),
                 "pickup":([69,74,78],[0,.041,.105],.096,.63),
                 "achievement":([62,66,69,74],[0,.075,.161,.270],.130,.92)}
        notes,onsets,decay,length=recipes[key]; t=time(length)
        shift=([0,2, -2][k-1] if key=="pickup" else [0,-2][k-1])
        x=noise(t,r,450,1800)*env(t,.0018,.012)*.13
        for j,(n,on) in enumerate(zip(notes,onsets)):
            add(x,note(t,tone(n+shift)*cents,decay*(1.17 if j==len(notes)-1 else .78),.56+.08*j),on)
        if key=="achievement":
            add(x,.10*note(t,tone(50+shift)*cents,.14),.028)
        return room(x)
    if key=="punch":
        t=time(.25); base=(107+14*k)*cents
        phase=TAU*(base*t + 1.22*(1-np.exp(-40*t)))
        return room(.68*np.sin(phase)*env(t,.0019,.042)+.45*noise(t,r,100,1500)*env(t,.0015,.056)
                    +.14*note(t,310+31*k,.026,woody=True))
    if key=="whoosh":
        t=time(.34); window=(np.sin(np.pi*t/t[-1])**2.1)
        return window*(noise(t,r,190,1190)*(.95-.38*t/t[-1])+noise(t,r,820,2610)*(.34*t/t[-1]))
    if key=="clink":
        t=time(.42)
        return room(.70*note(t,788,.080)+.32*note(t,1184,.064)+.11*note(t,1753,.032)+noise(t,r,1000,2800)*env(t,.001,.010)*.25)
    t=time([.60,.76,.84,.67][k-1]); x=np.zeros(t.size)
    if k<=3:
        # Rounded distant pop and fine ember tail, never four samples at once.
        base=[87,104,75][k-1]
        core=np.sin(TAU*(base*t+.86*(1-np.exp(-40*t))))*env(t,.0036,.074)
        x+=.84*core + .85*noise(t,r,80,1500)*env(t,.003,.084)
        add(x,.18*core,.055+k*.012)
        for i in range(8+k*3):
            off=r.uniform(.062,.35+.025*k)
            z=time(r.uniform(.018,.054))
            add(x,.34*np.exp(-off*2.9)*noise(z,r,430,r.uniform(1750,2800))*env(z,.0011,.009),off)
    else:
        for i,off in enumerate(np.linspace(.002,.46,22)):
            off=max(0,off+r.uniform(-.009,.009))
            z=time(.064)
            add(x,r.uniform(.36,1)*noise(z,r,340,r.uniform(1400,2700))*env(z,.001,.012),off)
        x+=.105*noise(t,r,70,440)*env(t,.010,.19)
    return room(x)
def master(key,x):
    x=trimmed(spectral(x,46,4400 if key=="page" else 3700),.007)
    a=min(len(x)//3,round(.0017*RATE)); b=min(len(x)//3,round(.007*RATE))
    x[:a]*=np.sin(np.linspace(0,np.pi/2,a))**2; x[-b:]*=np.cos(np.linspace(0,np.pi/2,b))**2
    pk,rl=LEVELS[key]
    energy=np.convolve(x*x,np.ones(96)/96,"same")
    active=energy>max(energy)*.009
    rms=np.sqrt(np.mean(x[active]**2))
    x*=10**(rl/20)/max(1e-5,rms)
    return np.tanh(x/(10**(pk/20)))*(10**(pk/20))
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--paper-zip",type=Path,help="verified offline CC0 source archive (optional)")
    parser.add_argument("--out",type=Path,default=OUT)
    args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    pack=args.paper_zip.read_bytes() if args.paper_zip else urllib.request.urlopen(PAPER_URL,timeout=12).read()
    assert hashlib.sha256(pack).hexdigest()==PAPER_SHA,"unexpected paper archive"
    arc=zipfile.ZipFile(io.BytesIO(pack))
    exe=shutil.which("ffmpeg")
    if not exe:
        import imageio_ffmpeg
        exe=imageio_ffmpeg.get_ffmpeg_exe()
    sizes=[];peaks=[]
    for ix,(key,total) in enumerate(COUNTS.items()):
        for k in range(1,total+1):
            r=np.random.default_rng(20261221+ix*300+k*13)
            x=master(key,build(key,k,r,exe,arc))
            out=args.out/f"ui-{key}-{k}.mp3"
            ff(exe,["-y","-f","f32le","-ar",str(RATE),"-ac","1","-i","pipe:0","-map_metadata","-1",
                    "-c:a","libmp3lame","-b:a","80k","-write_xing","1",str(out)],x.astype("<f4").tobytes())
            y=np.frombuffer(ff(exe,["-i",str(out),"-ac","1","-ar",str(RATE),"-f","f32le","pipe:1"],b""),"<f4")
            peak=max(abs(y))
            assert np.isfinite(y).all() and .035<peak<.71 and abs(len(x)-len(y))<192,(out,len(x),len(y),peak)
            sizes.append(out.stat().st_size);peaks.append(db(peak))
            print(f"{out.name} {len(y)/RATE:.3f}s | decoded peak {db(peak):.1f} dBFS")
    print(f"{len(sizes)} unique clips, {sum(sizes)} bytes, peaks {min(peaks):.1f}..{max(peaks):.1f} dBFS")
if __name__=="__main__":main()
