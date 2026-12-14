"""Render the original 16-bar orbital battle loop. Requires numpy, scipy, ffmpeg."""
import numpy as np
from scipy.signal import butter,sosfilt
import subprocess
sr=44100
length=24
rng=np.random.default_rng(7)
mix=np.zeros((length*sr,2))
def add(start,sound,pan=0):
    i=int(sr*start)
    samples=np.arange(i,i+len(sound))%len(mix)
    mix[samples]+=sound[:,None]*np.array([1-pan,1+pan])
def time(d):
    return np.arange(int(sr*d))/sr
def noise(t,f):
    return sosfilt(butter(2,f,fs=sr,output='sos'),rng.normal(size=len(t)))
def freq(n):
    return 440*2**((n-69)/12)
sin=lambda x:np.sin(2*np.pi*x)
for bar,root in enumerate([26,26,22,24,26,29,22,24,26,26,22,24,26,29,24,25]):
    b=bar*1.5
    minor=root in (26,29)
    for interval in [0,7,12,15 if minor else 16,19,24]:
        f=freq(root+interval)
        t=time(2.4)
        for p in [-.55,.55]:
            s=sum(sin(t*f*k*(1+p*.005)+rng.random())/k**1.35 for k in range(1,8))
            add(b,s*(1-np.exp(-t*4))*np.exp(-t*1.4)*.105,p)
    for step in range(8):
        now=b+step*.1875
        t=time(.44)
        f=freq(root+[12,19,24,19,27 if minor else 28,24,19,24][step])
        add(now,(sin(t*f)+.3*sin(t*f*2)+.16*sin(t*f*3))*np.exp(-t*13)*(1-np.exp(-t*138))*.085,(-1)**step*.4)
        if step in (0,3,4,6) or bar>11:
            t=time(.52)
            add(now,(sin(t*freq(root))+.24*sin(t*freq(root)*2))*np.exp(-t*8)*.29)
        if step in ([0,3,6] if bar%4!=3 else [0,3,5,6,7]):
            t=time(.86)
            add(now,(sin(46*t+1.67*(1-np.exp(-t*48)))*.61+noise(t,550)*.48)*np.exp(-t*7))
        if step==4:
            t=time(.7)
            add(now,(noise(t,5100)*.36+sin(t*166)*.25)*np.exp(-t*12))
        if step%2==1:
            add(now,noise(t,14000)*np.exp(-t*36)*.046,.3)
    if bar%4==0:
        t=time(3)
        add(b,noise(t,8700)*np.exp(-t*2.7)*.13)
    if bar%4==3:
        t=time(1.5)
        add(b,noise(t,2300)*(t/1.5)**4*.25)
mix=np.tanh((mix+np.roll(mix[::-1,::-1][::-1],12403,axis=0)*.17)*1.17)
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','-','-b:a','192k','public/score.mp3'],input=mix.astype('f').tobytes(),check=True)
