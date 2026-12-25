#!/usr/bin/env python3
"""openings-table.py <survey.json> <tried.json> <survey with the draft.json> <out.tsv>: one line per place, all bodies together"""
import json,sys
a,t,b=(json.load(open(f)) for f in sys.argv[1:4])
nm=lambda s: f"{(s['piece'] or 'map').replace('setpiece.','').replace('local.try_','').replace('enbay','entry_bay')}{'#'+str(s['part']) if s['part'] is not None else ''} {(s['model'] or s['kind']).replace('core.','').replace('kit.','')}"
near=lambda x,y,d=0.6: abs(x['floor']-y['floor'])<0.1 and abs(x['at'][0]-y['at'][0])+abs(x['at'][1]-y['at'][1])<d
def how(x):
    y=[z for z in t if z['body']==x['body'] and near(x,z,0.3) and z['gets']]
    if not y: return 'closed'
    g=y[0]['gets']; r=[k for k in('walk','run','crouch','jump') if g[k]['in']]
    if not r: return 'no way in'
    low=[k for k in r if k!='jump' and g[k]['y']<0.16] # (higher than a sill at the end: it went over the furniture)
    return ('walks in' if 'walk' in low or 'run' in low else 'crouched' if low else 'over the furniture')+('' if all(g[k].get('back') for k in (low or r)) else ', once not out again')
groups=[]
for x in sorted(a,key=lambda x:-(x['area'] or 0)):
    s=tuple(sorted({nm(q) for q in x['sides']})); c=sorted({q['id'] for q in x['sides']})
    for g in groups: # (the same two things, or as near as 60 cm: the bodies stop at different spots of one gap)
        if g['kind']==x['kind'] and g['sides']==s and g['floor']==x['floor'] and (g['ids']==c or near(g,x)): break
    else: g={'kind':x['kind'],'building':x['building'],'floor':x['floor'],'at':x['at'],'width':x['width'],'area':x['area'] or 0,'sides':s,'ids':c,'crouched':x.get('crouched'),'who':{}}; groups.append(g)
    g['who'].setdefault(x['body'],how(x)); g['width']=min(g['width'],x['width'])
def still(g): return any(y['kind']==g['kind'] and near(g,y) and tuple(sorted({nm(q) for q in y['sides']}))==g['sides'] and (y['area'] or 0)>=0.5*g['area'] for y in b)
L=["building\tfloor\tx\tz\twidth, m\tplace behind it, m2\tbetween\tsmall\tstandard\tlarge\twith the draft"]
for g in sorted(groups,key=lambda g:(g['kind'],-g['area'],g['building'],g['at'])):
    area='only a shorter way' if g['kind']=='way' else f"{g['area']:.2f}"
    L.append('\t'.join([g['building'],f"{g['floor']:g}",f"{g['at'][0]:.2f}",f"{g['at'][1]:.2f}",f"{g['width']:.2f}",area,' | '.join(g['sides']),*[g['who'].get(k,'open') for k in('small','standard','large')],'the same' if still(g) else 'open']))
open(sys.argv[4],'w').write('\n'.join(L)+'\n'); print(len(a),'findings,',len(groups),'places')
