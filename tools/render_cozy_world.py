"""Rebuild the four woodland ambience loops and 26 cozy footsteps.
CC0 source: Kenney, Impact Sounds 1.0, https://kenney.nl/assets/impact-sounds ;
the archive's License.txt explicitly permits personal and commercial use.
Pass --kenney-zip pointing to the release. All other waveforms are created here.
Asset names reflect game cues; no source files from Stardew Valley are used.
"""
from pathlib import Path
import argparse, hashlib, subprocess, zipfile, shutil, wave
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "media" / "sfx" / "cozy"
KENNEY = "029d734af1582474edf3a694d1b0cebc97c1c152f2f39fa34d4c2bafc5de77f8"
TWO = 2*np.pi
SURFACES = {
    # original source set, number, length, lowpass Hz, body Hz, baseline active RMS
    "grass": ("grass",4,.177,2450,131,.092),
    "dirt": (None,4,.162,1900,111,.097),
    "stone": ("concrete",4,.152,3050,183,.102),
    "wood": ("wood",4,.168,2500,153,.099),
    "carpet": ("carpet",3,.146,1590,113,.076),
    "leaves": (None,3,.188,3520,130,.090),
    "snow": ("snow",4,.209,3050,108,.096),
}
def band(n,sr,rng,lo,hi,tilt=0):
    f=np.fft.rfftfreq(n,1/sr)
    noise=np.fft.rfft(rng.standard_normal(n))
    k=1/(1+(lo/np.maximum(f,1))**4)/(1+(f/hi)**6)*(1+f/350)**(-tilt)
    a=np.fft.irfft(noise*k,n=n); a-=a.mean()
    return a/(np.sqrt(np.mean(a*a))+1e-8)
def tame(x,sr,lo,hi):
    n=len(x); m=1<<int(np.ceil(np.log2(n*2)))
    f=np.fft.rfftfreq(m,1/sr); k=1/(1+(lo/np.maximum(f,1))**4)/(1+(f/hi)**6)
    return np.fft.irfft(np.fft.rfft(x,n=m)*k,n=m)[:n]
def env(t,when,atk,dec):
    u=np.maximum(0,t-when)
    return (1-np.exp(-u/atk))*np.exp(-u/dec)
def save(name,x,sr,loop=False):
    x=np.asarray(x,float); rms=np.sqrt((x*x).mean()); peak=np.abs(x).max()
    assert peak<.81 and rms>.017 and np.isfinite(x).all(), (name,rms,peak)
    if loop:
        # All material was generated on a circular period. Place the seam at a
        # low-slope crossing as an extra guard against rounding and browser seeks.
        score=np.abs(x)+abs(x-np.roll(x,1))*3+abs(np.roll(x,-1)-x)*2
        k=np.argmin(score); x=np.roll(x,-k)
        assert abs(x[0]-x[-1])<.009,(name,x[0],x[-1])
    q=np.round(np.clip(x,-1,1)*32767).astype("<i2")
    path=OUT / ("world-"+name+".wav")
    with wave.open(str(path),"wb") as w:
        w.setparams((1,2,sr,len(q),"NONE","not compressed"))
        w.writeframes(q.tobytes())
    print(path.name, round(len(x)/sr,3), "s;",round(20*np.log10(peak),1),"dBFS peak;",round(20*np.log10(rms),1),"RMS; seam",round(abs(x[0]-x[-1]),6))
def foley(zipf,exe,member,sr,n):
    raw=subprocess.run([exe,"-v","error","-i","pipe:0","-ac","1","-ar",str(sr),"-f","f32le","pipe:1"],
                       input=zipf.read(member),capture_output=True,check=True)
    y=np.frombuffer(raw.stdout,np.dtype("<f4")).astype(float)
    smooth=np.convolve(np.abs(y),np.ones(48)/48,"same")
    keep=np.where(smooth>max(.0003,smooth.max()*.045))[0]
    assert len(keep)>200,member
    y=y[max(keep[0]-44,0):min(len(y),keep[-1]+111)]
    # Reduce excess heel padding in the licensed one-shot without flattening
    # its actual material texture. Four different source takes, not pitch clones.
    y=np.interp(np.linspace(0,len(y)-1,n),np.arange(len(y)),y)
    return y/(np.percentile(np.abs(y),97)+1e-8)
def steps(zipf,exe):
    sr=22050
    for j,(key,(source,count,dur,cut,body,vol)) in enumerate(SURFACES.items()):
        for i in range(count):
            rng=np.random.default_rng(4110+41*j+i)
            n=int(sr*dur*rng.uniform(.91,1.08)); t=np.arange(n)/sr
            pitch=body*rng.uniform(.92,1.09)
            e=env(t,.002,.006,.040)
            thump=np.sin(TWO*(pitch*t + .9*(1-np.exp(-t/.028))))*e
            grain=band(n,sr,rng,130,cut,.42)
            sole=band(n,sr,rng,100,620,.58)
            toe=env(t,rng.uniform(.045,.072),.007,.025)
            if source:
                member=f"Audio/footstep_{source}_{i:03d}.ogg"
                original=foley(zipf,exe,member,sr,n)
                shaped=tame(original,sr,70,cut)
                x=.70*shaped+.16*thump+.11*sole*toe
                if key=="wood":
                    x+=.13*np.sin(TWO*(pitch*1.72)*t)*env(t,.003,.003,.024)
                elif key=="snow":
                    x+=.16*grain*(e+.7*toe)*(0.82+.18*np.sin(TWO*41*t))
                elif key=="grass":
                    x+=.16*grain*env(t,.045,.009,.040)
                elif key=="carpet":
                    x+=.20*sole*(e+.35*toe)
                elif key=="stone":
                    x+=.09*np.sin(TWO*pitch*2.7*t)*env(t,.002,.002,.014)
            elif key=="dirt":
                x=.62*thump+.51*sole*(e+.65*toe)+.22*grain*toe
                for st in rng.uniform(.018,.095,9):
                    x+=rng.uniform(.10,.28)*grain*env(t,st,.0015,.008)
            else: # papery compressed leaves: overlapping rustle grains, not hiss
                x=.29*thump+.27*sole*(e+toe)
                for st in sorted(rng.uniform(.0,.117,14)):
                    x+=rng.uniform(.17,.48)*grain*env(t,st,.0018,rng.uniform(.005,.013))
            x=tame(x,sr,55,cut*1.12)
            x*=np.minimum(1,t/.003)*np.minimum(1,np.maximum(0,t[-1]-t)/.014)
            x=x*.97/(np.percentile(np.abs(x),98.3)+1e-9)
            x=np.tanh(x*1.24)/1.24
            x*=vol*rng.uniform(.96,1.03)/(np.sqrt(np.mean(x*x))+1e-9)
            x*=min(1,.48/(max(abs(x))+1e-9))
            save(f"step-{key}-{i+1}",x,sr)
def ambience():
    sr=16000
    for j,(name,secs) in enumerate([("trees-wind",12),("summer",17),("autumn",15),("winter",14)]):
        n=secs*sr; t=np.arange(n)/sr; phase=t/secs
        rng=np.random.default_rng(720+j)
        slow=.71+.19*np.sin(TWO*(phase+rng.random()))+.10*np.sin(TWO*(3*phase+rng.random()))
        if name=="trees-wind":
            x=.45*band(n,sr,rng,110,1130,.65)*(slow**2)
            x+=.14*band(n,sr,rng,660,2200,.65)*slow*(.55+.45*np.cos(TWO*(phase*2+.31)))
        elif name=="winter":
            x=.51*band(n,sr,rng,88,570,.7)*slow
            x+=.17*band(n,sr,rng,480,1080,.7)*(.60+.4*np.sin(TWO*(2*phase+.20)))
            x+=.06*band(n,sr,rng,740,980,1)*(.5+.5*np.cos(TWO*(phase+.22)))**2
        elif name=="autumn":
            x=.34*band(n,sr,rng,110,850,.55)*slow
            x+=.12*band(n,sr,rng,800,1950,.45)*slow**2
            for st in (1.7,4.0,8.3,11.8):
                for _ in range(12):
                    when=st+rng.uniform(-.17,.54)
                    x+=rng.uniform(.07,.18)*band(n,sr,rng,550,2700,.38)*env(t,when,.011,rng.uniform(.035,.098))
        else:
            x=.31*band(n,sr,rng,140,1090,.66)*slow
            x+=.07*band(n,sr,rng,1450,2700,.55)*(.54+.46*np.cos(TWO*(3*phase+.11)))**2
            # Bird couplets and one distant answer; no note sequence or music bed.
            for st,f0,delta,length in [(1.89,1850,820,.135),(2.14,2120,-700,.17),(6.55,1710,560,.15),(10.73,2240,-610,.14),(11.07,1700,720,.16),(14.33,1900,410,.13)]:
                u=t-st; mask=(u>=0)&(u<length); v=u[mask]/length
                p=TWO*(f0*u[mask]+delta*u[mask]**2/(2*length))
                x[mask]+=.125*np.sin(np.pi*v)**2*(np.sin(p)+.07*np.sin(2*p))
            # The insect flutter is an amplitude-modulated noise band, not a beeping oscillator.
            x+=.026*band(n,sr,rng,2550,3350,.4)*(.55+.45*np.cos(TWO*13*t))*(.5+.5*np.cos(TWO*(phase*2+.18)))**3
        x-=x.mean(); x=np.tanh(.98*x)
        x*=([.069,.071,.074,.061][j])/(np.sqrt(np.mean(x*x))+1e-9)
        save(name,x,sr,True)
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--kenney-zip",type=Path,required=True)
    args=parser.parse_args()
    assert hashlib.sha256(args.kenney_zip.read_bytes()).hexdigest()==KENNEY
    exe=shutil.which("ffmpeg")
    if not exe:
        import imageio_ffmpeg
        exe=imageio_ffmpeg.get_ffmpeg_exe()
    OUT.mkdir(exist_ok=True,parents=True)
    with zipfile.ZipFile(args.kenney_zip) as z:
        assert b"Creative Commons Zero, CC0" in z.read("License.txt")
        steps(z,exe)
    ambience()
if __name__=="__main__": main()

