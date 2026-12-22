# What differs in the code of the two builds once the chunks' names, the revision, and the digits 3 and 4 swapped in the
# minifier's short names (it orders its letters by how often each appears, the revision's own included) are put aside.
import os, re, sys, subprocess, tempfile
A, B = sys.argv[1] + '/assets', sys.argv[2] + '/assets'
plain = lambda n: re.sub(r'-[\w-]{8}(\.\w+)$', r'-#\1', n)
na, nb = set(os.listdir(A)), set(os.listdir(B))
def text(d, n, sha):
    t = open(f'{d}/{n}', encoding='utf8').read()
    return re.sub(r'[\w.-]+-[\w-]{8}\.(?:js|css|woff2?|wasm|png)', lambda m: plain(m.group(0)), t).replace(sha, 'REVISION')
def group(d, names, sha):
    out = {}
    for n in sorted(names): out.setdefault(plain(n), []).append(text(d, n, sha))
    return out
ga, gb = group(A, na - nb, '3dcd041de7'), group(B, nb - na, 'b29237fb81')
print('files with their own name in each build:', len(na - nb), 'and', len(nb - na), '; the same set of names:', sorted((k, len(v)) for k, v in ga.items()) == sorted((k, len(v)) for k, v in gb.items()))
tok = re.compile(r'[A-Za-z_$][\w$]*|\s+|.', re.S)
def lines(t):
    out = []
    for w in tok.findall(t):
        out.append(re.sub('[34]', '#', w) if re.match(r'^[A-Za-z_$][\w$]{1,3}$', w) else w.replace('\n', '\\n'))
    return out
same = 0; swapped = 0
for k in sorted(ga):
    left = list(gb[k])
    for x in ga[k]:
        if x in left: left.remove(x); same += 1; continue
        y = left.pop(0)
        la, lb = lines(x), lines(y)
        with tempfile.TemporaryDirectory() as t:
            open(t + '/a', 'w').write('\n'.join(la) + '\n'); open(t + '/b', 'w').write('\n'.join(lb) + '\n')
            d = subprocess.run(['diff', '--minimal', t + '/a', t + '/b'], capture_output=True, text=True).stdout
        hunks = [h for h in re.split(r'^(?=\d)', d, flags=re.M) if h]
        if not hunks: swapped += 1; print(f'{k}: the same but for 3 and 4 in short names'); continue
        ta, tb = tok.findall(x), tok.findall(y)
        print(f'{k}: {len(hunks)} real differences')
        for h in hunks:
            m = re.match(r'(\d+)(?:,(\d+))?([acd])(\d+)(?:,(\d+))?', h)
            a1, a2, op, b1, b2 = int(m[1]), int(m[2] or m[1]), m[3], int(m[4]), int(m[5] or m[4])
            sa = '' if op == 'a' else ''.join(ta[a1 - 1:a2]); sb = '' if op == 'd' else ''.join(tb[b1 - 1:b2])
            print('   before it:', ''.join(tb[max(0, b1 - 26):b1 - 1]).replace('\n', ' ')[-110:], '\n      today:', sa or '(nothing)', '\n      b1   :', sb or '(nothing)')
print(f'{same} the same text, {swapped} the same but for those names')
