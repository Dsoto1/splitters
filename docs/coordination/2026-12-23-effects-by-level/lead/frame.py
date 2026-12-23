# What High's frame does to a colour an effect writes, core-feel's proposal, and the frame's own formula turned round.
import numpy as np, colorsys
Min=np.array([[0.59719,0.35458,0.04823],[0.07600,0.90834,0.01566],[0.02840,0.13383,0.83777]])
Mout=np.array([[1.60475,-0.53108,-0.07367],[-0.10208,1.10813,-0.00605],[-0.00327,-0.07276,1.07602]])
IMin,IMout=np.linalg.inv(Min),np.linalg.inv(Mout)
EXP,CON=1.05,1.15
L=np.array([0.2126,0.7152,0.0722])
fit=lambda v:(v*(v+0.0245786)-0.000090537)/(v*(0.983729*v+0.4329510)+0.238081)
def frame(x,curves=True):
    c=np.clip(Mout@fit(Min@(np.maximum(x,0)*EXP)),0,1)
    c=np.clip(c**(1/2.2),0,1)
    hi=c*c*(3-2*c); c=c+(hi-c)*(CON-1)
    if curves:
        y=L@c; m=np.clip(y*3-1.5,0,1); a=0.88+m*(0.88*0.80-0.88); c=y+(c-y)*a
    return np.clip(c,0,1)
def forFrame(t):
    t=np.clip(t,0,1); return np.minimum(1,0.56*t**1.26/(1-0.69*t**3.2))
def proposed(t):
    q=forFrame(t); y=L@q; return np.minimum(t,np.maximum(0,y+(q-y)*1.3))
def proposedAdd(t):
    q=np.minimum(t,forFrame(t+0.2)-forFrame(np.full(3,0.2))); y=L@q; return np.minimum(t,np.maximum(0,y+(q-y)*1.3))
def unfit(y):
    y=np.clip(y,0,0.99)
    a=0.983729*y-1; b=0.4329510*y-0.0245786; c=0.238081*y+0.000090537
    return (-b-np.sqrt(np.maximum(b*b-4*a*c,0)))/(2*a)
def uncontrast(c):
    # contrast: c + k(3c^2-2c^3-c); two Newton steps
    k=CON-1; x=c.copy()
    for _ in range(2): x=x-(x+k*(3*x*x-2*x**3-x)-c)/(1+k*(6*x-6*x*x-1))
    return np.clip(x,0,1)
def inverse(t,curves=True):
    c=np.clip(t,0,1)
    if curves:
        y=L@c; m=np.clip(y*3-1.5,0,1); a=0.88+m*(0.88*0.80-0.88); c=np.clip(y+(c-y)/a,0,1)
    c=uncontrast(c)**2.2
    return np.maximum(0,IMin@unfit(IMout@c))/EXP
hue=lambda c: colorsys.rgb_to_hsv(*[float(v) for v in c])[0]*360
sat=lambda c: colorsys.rgb_to_hsv(*[float(v) for v in c])[1]
rgb=lambda c: '%3d %3d %3d'%tuple(np.round(np.clip(c,0,1)*255)) 
print('%-26s %-30s %-30s %-30s %-30s'%('colour (as Medium shows it)','High today','High proposed','frame turned round','the same, capped at today'))
for name,t in [('wreck fire',(221,115,28)),('fire, bright',(255,160,50)),('fire, orange',(240,120,30)),('fire, yellow core',(255,215,110)),('barrel glow, strong',(200,130,55)),('camp fire foot',(255,230,140)),('camp fire middle',(225,115,95)),('toxic',(140,170,40)),('smoke',(40,38,38)),('white',(255,255,255))]:
    t=np.array(t)/255
    ex=inverse(t); capped=np.minimum(ex,t)
    f=lambda x: '%s hue %3.0f sat %.2f'%(rgb(frame(x)),hue(frame(x)),sat(frame(x)))
    print('%-13s %s hue %3.0f  | %s | %s | %s | %s   wrote %s'%(name,rgb(t),hue(t),f(t),f(proposed(t)),f(ex),f(capped),np.round(ex,2)))
print('\nadded light over a floor (floor as shown on High 110 100 85): shown = frame(floor_x + written)')
floor=inverse(np.array((110,100,85))/255)
for name,t in [('barrel glow',(170,95,30)),('barrel glow, weak',(80,45,14)),('toxic',(60,95,10)),('pad',(140,165,180))]:
    t=np.array(t)/255; want=np.clip(np.array((110,100,85))/255+t,0,1)
    ex=np.minimum(t,np.maximum(0,inverse(want)-floor))
    # the floor is not known in the shader: a grey of 0.35 assumed instead
    g=np.full(3,0.35); gu=np.minimum(t,np.maximum(0,inverse(np.clip(g+t,0,1))-inverse(g)))
    f=lambda x: '%s hue %3.0f'%(rgb(frame(floor+x)),hue(frame(floor+x)))
    print('%-18s Medium %s hue %3.0f | today %s | proposed %s | exact %s | grey assumed %s'%(name,rgb(want),hue(want),f(t),f(proposedAdd(t)),f(ex),f(gu)))
