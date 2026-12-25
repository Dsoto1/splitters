# piece-numbers.py <checkout> <numbers.json> : writes new positions into the pieces' own files, line by line, nothing else touched. null keeps a number.
# For lane A: openings-numbers.json, after teacher-desk.patch; then node tools/content/setpieces.mjs and the four numbers in setPieceRooms.test.ts (OPENINGS.md).
import json,re,sys,glob
tree,ch=sys.argv[1:3]; C=json.load(open(ch)); n=0
for f in glob.glob(tree+'/content/setpieces/*.json'):
    L=open(f).read().split('\n'); d=json.loads('\n'.join(L)); d=d.get('pieces',d) if isinstance(d,dict) else d; touched=False
    for pid,parts in C.items():
        p=next((q for q in d if isinstance(q,dict) and q.get('id')==pid),None)
        if not p: continue
        i=next(k for k,l in enumerate(L) if re.search(r'"id":\s*"'+re.escape(pid)+'"',l)); i=next(k for k in range(i,len(L)) if re.search(r'"parts":\s*\[',L[k]))
        lines=[k for k in range(i+1,i+1+len(p['parts']))]
        for k,q in zip(lines,p['parts']): assert json.loads(L[k].strip().rstrip(','))==q,(pid,k)
        for idx,e in parts.items():
            k=lines[int(idx)]
            for key,v in e.items():
                m=re.search(r'("'+key+r'":\s*\[)([^\]]*)(\])',L[k]); old=[x.strip() for x in m[2].split(',')]; new=[o if y is None else f'{y:g}' if abs(y*1e4-round(y*1e4))<1e-6 and len(f'{y:g}')<8 else str(y) for o,y in zip(old,v)]
                L[k]=L[k][:m.start(2)]+(', ' if ', ' in m[2] else ',').join(new)+L[k][m.end(2):]; n+=1
        touched=True
    if touched: open(f,'w').write('\n'.join(L))
print(n,'positions or sizes written')
