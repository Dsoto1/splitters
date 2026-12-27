"""steps.py <folder> [folder2]: how far a step on concrete stands out of the background in hear.mjs's recordings.
The bed is every frame without a step (its louder quarter's edge in each band); a step's from its loudest 93 ms frame, third octaves from 160 Hz up. Prints the best band's lead in dB per distance (middle of six)."""
import subprocess, sys, os, numpy as np
SR=48000; N=4096
bands=[160*2**(k/3) for k in range(0,20)]
def spec(x):
    w=np.hanning(N); f=np.fft.rfftfreq(N,1/SR); P=np.abs(np.fft.rfft(x*w))**2
    return np.array([P[(f>=b/2**(1/6))&(f<b*2**(1/6))].sum()+1e-12 for b in bands])
for folder in sys.argv[1:]:
    for name in sorted(os.listdir(folder)):
        if not name.endswith('.webm'): continue
        raw=subprocess.run(['ffmpeg','-v','error','-i',f'{folder}/{name}','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout
        x=np.frombuffer(raw,np.float32)
        rms=lambda a: 20*np.log10(np.sqrt(np.mean(a**2))+1e-9)
        quiet=[i for i in range(int(.1*SR),len(x)-N,N//2) if not any(2+5*k-.12<(i+N)/SR and i/SR<2+5*k+2.7 for k in range(3))]
        B=np.array([spec(x[i:i+N]) for i in quiet]); bed=np.percentile(B,75,axis=0)
        out=[]
        for k,d in enumerate([6,10,14]):
            leads=[]
            for i in range(6):
                t=2+5*k+i*.44
                fr=[spec(x[j:j+N]) for j in range(int((t-.05)*SR),int((t+.35)*SR),N//4) if j+N<=len(x)]
                if fr: leads.append(10*np.log10((np.max(fr,axis=0)/bed)).max())
            out.append(f'{d} m {np.median(leads):5.1f} dB')
        print(os.path.basename(folder), name[:-5].ljust(18), f'{len(x)/SR:5.1f} s', f'bed {np.median([rms(x[i:i+N]) for i in quiet]):6.1f} dBFS', ' | '.join(out))
