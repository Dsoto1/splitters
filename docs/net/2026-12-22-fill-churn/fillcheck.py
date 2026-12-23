# The two ways side by side on made-up matches: today's trim-then-refill, and trimming only what the refill wouldn't put back.
import random
def least(cnt,tar):
    best,bf=0,float('inf')
    for i in range(len(cnt)):
        f=cnt[i]/tar[i]
        if f<bf-1e-9: bf=f; best=i
    return best
def today(h,b,tar,want):
    b=b[:]; rem=add=0
    for i in range(len(tar)):
        while h[i]+b[i]>tar[i] and b[i]: b[i]-=1; rem+=1
    if sum(b)>want: return None
    while sum(b)<want:
        i=least([h[k]+b[k] for k in range(len(tar))],tar); b[i]+=1; add+=1
    return b,rem,add
def cure(h,b,tar,want):
    # counts after today's trim, then the refill on the counts alone
    c=[b[i]-min(b[i],max(0,h[i]+b[i]-tar[i])) for i in range(len(tar))]
    if sum(c)>want: return None
    end=c[:]
    while sum(end)<want: end[least([h[k]+end[k] for k in range(len(tar))],tar)]+=1
    rem=sum(max(0,b[i]-max(c[i],end[i])) for i in range(len(tar))); nb=[min(b[i],max(c[i],end[i])) for i in range(len(tar))]; add=0
    while sum(nb)<want:
        i=least([h[k]+nb[k] for k in range(len(tar))],tar); nb[i]+=1; add+=1
    return nb,rem,add
random.seed(7); same=diff=0; worst=0; under_changed=0; n=0; saved=0
for _ in range(400000):
    k=random.randint(2,6); tar=[random.randint(1,24) for _ in range(k)]; h=[random.randint(0,6) for _ in range(k)]; b=[random.randint(0,30) for _ in range(k)]
    want=random.randint(0,96)
    A=today(h,b,tar,want); B=cure(h,b,tar,want)
    if A is None or B is None:
        assert (A is None)==(B is None); continue
    n+=1
    if A[0]==B[0]: same+=1
    else: diff+=1; ex=(h,b,tar,want,A,B)
    if sum(h)+want<=sum(tar) and all(h[i]<=tar[i] for i in range(k)) and (A[1],A[2])!=(B[1],B[2]): under_changed+=1
    saved+=A[1]-B[1]; worst=max(worst,B[1]-A[1])
print(n,'same end',same,'other end',diff,'| within the sizes, other moves:',under_changed,'| removals saved',saved,'worst extra',worst)
if diff: print(ex)
# the counted cases: a join (one bot of the smaller-need team already replaced) and a leave
for places in (96,40,24,16):
    h=[1,0]; b=[places//2-1,places//2]; print(places,'join',today(h,b,[8,8],places-1),cure(h,b,[8,8],places-1),'leave',today([0,0],[places//2-1,places//2],[8,8],places),cure([0,0],[places//2-1,places//2],[8,8],places))
