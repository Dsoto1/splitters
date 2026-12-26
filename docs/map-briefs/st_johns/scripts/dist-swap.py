# dist-swap.py <dist> <new dist> <map.json>: the same build with another st_johns map in it (hard links but for that one chunk)
import sys,os,glob,json,subprocess
a,b,m=sys.argv[1:4]; subprocess.check_call(['cp','-al',a,b]); f=glob.glob(b+'/assets/st_johns-*.js'); assert len(f)==1; f=f[0]
d=json.load(open(m)); os.remove(f)
keys=[k for k in d if k.isidentifier()]
open(f,'w').write('const m=JSON.parse('+json.dumps(json.dumps(d,separators=(',',':')))+');'+''.join(f'const _{k}=m.{k};' for k in keys)+'export{m as default,'+','.join(f'_{k} as {k}' for k in keys)+'};')
print(f, os.path.getsize(f))
