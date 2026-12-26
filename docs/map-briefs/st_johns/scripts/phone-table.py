# phone-table.py <folder of logs> <name> …: the views of phone.sh side by side
import re,sys
S=sys.argv[1]+'/'
def read(n):
    R={}; P={}
    for l in open(S+n+'.log'):
        m=re.match(r'\s+pictures at (.+?): (\d+), ([\d.]+) MB; page memory (\d+) MB',l)
        if m: P[m[1]]=(int(m[2]),float(m[3]),int(m[4]))
        m=re.match(r'\| st_johns \| low \| (.+?) \| (\d+) \| (\d+) / (\d+) \| ([\d.]+) M \| \d+ \| (\d+)',l)
        if m: R[m[1].strip('*')]=(int(m[2]),int(m[3]),int(m[4]),float(m[5]),int(m[6]))
    return R,P
N=sys.argv[2:]
D={n:read(n) for n in N}
for v in D[N[0]][0]:
    print('%-22s'%v,' | '.join('%4d draws %.3f M  %3d mats%s'%(D[n][0][v][0],D[n][0][v][3],D[n][0][v][4],(' %d pic %.0f MB mem %d'%D[n][1][v]) if v in D[n][1] else '') if v in D[n][0] else '-' for n in N))
