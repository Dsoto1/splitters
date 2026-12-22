# The matches (out/m), one line a map, mode and way of playing: how often a route met a shut opening, the time bots stood at one, and which. python3 matches.py
import json,glob,collections,os
print('| Map | Played | Matches | Buttons pressed | Met shut: known / past the 14th | Stood at it, bot-seconds: known / past | Past, share of all bot time | Over 10 s: known / past |\n|---|---|---|---|---|---|---|---|')
T=collections.OrderedDict(); A={}
for f in sorted(glob.glob('out/m/*.json')):
    how,m,mode=os.path.basename(f)[:-5].split('-')
    for key in ((m,how,'all'),(m,how,mode)):
        t=T.setdefault(key,collections.Counter()); at=A.setdefault(key,collections.Counter())
        for r in json.load(open(f)):
            t['n']+=1; t['pressed']+=r.get('pressed',0); t['alive']+=r['alive']
            for k in ('spells','held','still','long'):
                for s,v in r[k].items(): t[k+s]+=v
            for k,v in r['at'].items():
                c=r['census'][int(k)] if int(k)>=0 else {'kind':'?','id':'?','why':[]}; at[(int(k),c['kind'],c['id'],','.join(c['why']))]+=v
for (m,how,mode),t in sorted(T.items(),key=lambda x:(x[0][2]!='all',x[0])):
    print(f"| {m} {'' if mode=='all' else mode} | {how} | {t['n']} | {t['pressed']} | {t['spellsknown']} / {t['spellspast']} | {t['stillknown']/60:.0f} / {t['stillpast']/60:.0f} | {100*t['stillpast']/t['alive']:.2f} % | {t['longknown']} / {t['longpast']} |"+(f" portal {t['spellsportal']} {t['stillportal']/60:.0f}s" if t['spellsportal'] else ''))
if os.environ.get('AT'):
    for k,a in A.items():
        if k[2]=='all': print(k,a.most_common(12))
