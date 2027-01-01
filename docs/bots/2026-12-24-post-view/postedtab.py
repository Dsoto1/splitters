# Stays at posts, before and after, from posted.mts's rows. python3 -I postedtab.py <folder with post_1.<map>.jsonl (as found) and post_0.<map>.jsonl>
import json,sys,glob,os
R={}
for a in '10':
  for f in glob.glob(f'{sys.argv[1]}/post_{a}.*.jsonl'):
    for l in open(f):
      if not l.startswith('{'): print('?',f,l[:100]); continue
      r=json.loads(l)
      if 'err' in r: print(f,r)
      R.setdefault(a,[]).append(r)
for k in ('sniper','camp'):
  for a,n in (('1','before'),('0','after')):
    A=[r for r in R[a] if r.get('k')==k]; t=sum(r['secs'] for r in A)
    print(k,n,'matches',sum('end' in r for r in R[a]),'stays',len(A),'secs',round(t),'nothing in view',round(sum(r['blind'] for r in A)),f"({100*sum(r['blind'] for r in A)/max(1,t):.1f}%)",'stays wholly blind',sum(r['blind']>=.9*r['secs'] for r in A),'places in view',round(sum(r['places']*r['secs'] for r in A)/max(1,t),1),'enemy seen',round(sum(r['seen'] for r in A)),f"({100*sum(r['seen'] for r in A)/max(1,t):.1f}%)",'shots',sum(r['shots'] for r in A),'lying',round(sum(r['lie'] for r in A)))
    if a=='1':
      by={}
      for r in A: by.setdefault(r['id'],[0,0]); by[r['id']][0]+=r['secs']; by[r['id']][1]+=r['blind']
      print('   ',{i:(round(x),round(y)) for i,(x,y) in by.items()})
