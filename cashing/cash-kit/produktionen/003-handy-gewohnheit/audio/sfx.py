import numpy as np, wave, subprocess
SR=48000; DUR=59.6; N=int(SR*DUR)
rng=np.random.default_rng(3)
def band(x,lo,hi):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); X[(f<lo)|(f>hi)]=0; return np.fft.irfft(X,len(x))
def norm(x): return x/(np.max(np.abs(x))+1e-9)
def tt(d): return np.arange(int(d*SR))/SR
L=np.zeros(N); R=np.zeros(N)
def both(sig,at,g=1.0,pan=0.0):
    i=int(max(0,at)*SR); s=sig[int(max(0,-at)*SR):]; j=min(N,i+len(s))
    if j>i: L[i:j]+=s[:j-i]*g*(1-max(0,pan)); R[i:j]+=s[:j-i]*g*(1+min(0,pan))
# room tone: low filtered noise
room=band(rng.standard_normal(N),40,400); room=norm(room)*0.012
L+=room; R+=np.roll(room,2400)
def swish(d=0.25,lo=900,hi=6000):
    x=tt(d); return norm(band(rng.standard_normal(len(x)),lo,hi))*np.sin(np.pi*x/d)**2
def tap():
    x=tt(0.04); return norm(band(rng.standard_normal(len(x)),1500,7000))*np.exp(-x*160)
def ding(f=1568,d=0.9):
    x=tt(d); return (np.sin(2*np.pi*f*x)+0.35*np.sin(2*np.pi*2*f*x))*np.exp(-x*5)*(1-np.exp(-x*400))
def pop(f=900):
    x=tt(0.08); return np.sin(2*np.pi*f*x*(1+2*x))*np.exp(-x*55)
def thud():
    x=tt(0.25); return norm(band(rng.standard_normal(len(x)),60,500))*np.exp(-x*28)
def whoosh(d=0.5):
    n=int(d*SR); x=rng.standard_normal(n); out=np.zeros(n); seg=1024
    for i in range(0,n,seg):
        u=i/n; fc=400+u*3000; out[i:i+seg]=band(x[i:i+seg],fc*0.5,fc*1.5)[:len(out[i:i+seg])]
    return norm(out*np.sin(np.pi*np.arange(n)/n)**2)
FL=[4.3,5.25,6.2,7.6,8.7,15.5,16.7,17.9,19.1,30.7,31.7,32.7]
for f in FL: both(swish(),f-0.05,0.05,0.15)
both(swish(0.45,700,5000),-0.1,0.06); both(swish(0.45,700,5000),33.6,0.05)  # home swipes
for t in [2.7,13.0,13.45,13.9,14.35,36.0,36.5,37.0,42.7,35.0,40.3]: both(tap(),t,0.07)
for t,f in [(11.05,1568),(11.4,1760),(11.75,1568),(12.05,2093)]: both(ding(f,0.7),t,0.05)
for t in [13.02,13.47,13.92,14.37]: both(pop(700),t,0.05)
for i,t in enumerate([20.5,20.82,21.13,21.44]): both(pop(1100+120*i),t,0.05)
for t in [36.05,36.55,37.05]: both(pop(520),t,0.06)
for t in [25.85,51.85]: both(thud(),t,0.12)
for t in [25.0,29.05,51.0]: both(swish(0.6,200,2500),t,0.035)  # sleeve rustle
for t in [3.75,15.05,24.95,48.35]: both(whoosh(0.45),t-0.22,0.025)
both(ding(1318.5,1.4),55.0,0.06); both(ding(1975.5,1.4),55.12,0.045)
mix=np.stack([L,R],1)
with wave.open('audio3/sfx.wav','wb') as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(mix,-1,1)*32767).astype('<i2').tobytes())
print('peak',np.abs(mix).max())
