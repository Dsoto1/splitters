import sys; sys.path.insert(0, sys.argv[1] if len(sys.argv) > 1 else ".")
import io, contextlib
with contextlib.redirect_stdout(io.StringIO()):
    from frame import *
def cut(x,peak):
    m=x.max(); return x*min(1,peak/m) if m>0 else x
f=lambda c: '%s h%3.0f'%(rgb(c),hue(c))
def solid(t,s=.82): return cut(inverse(t*s), t.max())
def blended(t,a,g,s=.82):
    G=np.full(3,g); w=np.maximum(0,(inverse(np.clip(s*(a*t+(1-a)*G),0,1))-(1-a)*inverse(G*s))/a); return cut(w,t.max())
worst={}
for fl in [(20,19,18),(45,42,38),(110,100,85),(190,175,150)]:
    fd=np.array(fl)/255; floor=inverse(fd)
    print('\nfloor',fl,' (what lies under it, as shown)')
    print('%-22s %-5s %-18s| %-18s| %-18s| %-18s| %-18s'%('light over it','alpha','Medium','today','proposed','whole .82','alpha known, g .2'))
    for n,t in [('orange glow',(255,170,80)),('pale orange glow',(255,190,110)),('fire',(221,115,28)),('camp fire foot',(255,230,140)),('toxic',(140,170,40))]:
        t=np.array(t)/255
        for a in (.25,.5,.8):
            med=a*t+(1-a)*fd; show=lambda w: frame(a*w+(1-a)*floor)
            row=[show(t),show(proposed(t)),show(solid(t)),show(blended(t,a,.2))]
            print('%-22s %-5s %-18s| %-18s| %-18s| %-18s| %-18s'%(n,a,f(med),*[f(r) for r in row]))
            for k,r in zip(('today','proposed','whole .82','alpha known'),row):
                d=abs((hue(r)-hue(med)+180)%360-180); worst.setdefault(k,[]).append((d,np.abs(r-med).mean()*255))
print()
for k,v in worst.items():
    v=np.array(v); print('%-12s hue off: mean %4.1f, most %4.1f   colour off (of 255): mean %4.1f, most %4.1f'%(k,v[:,0].mean(),v[:,0].max(),v[:,1].mean(),v[:,1].max()))
