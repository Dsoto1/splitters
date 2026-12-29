#!/usr/bin/env bash
# Rehearsal of updates in packs (docs/design/2026-12-29-site-packs.md): no AWS, no GitHub, about two minutes.
#
#   infra/test/update-packs-run.sh
#
# A throwaway origin and small sites packaged as CI does it (tools/ci/client-release.sh package), served as "GitHub
# Releases" over local HTTP; the updater runs against temporary folders with a small stand-in for the hub that serves
# <site root>/current/site. (infra/test/update-dry-run.sh runs the real hub, on single archives.)
#   TT_TEST_COSIGN, TT_TEST_TRUSTED_ROOT, TT_TEST_REAL (as in update-dry-run.sh)  also the signature checks
# shellcheck disable=SC2016,SC2034 # each check is a string eval'd by check(), with the variables it names
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
T="$(mktemp -d "${TMPDIR:-/tmp}/tt-update-packs.XXXXXX")"
WEB_PORT="${WEB_PORT:-18482}" HUB_PORT="${HUB_PORT:-18490}" # and the 4 after it
OLD_REF=fd0ea631952692712ce1690c61c225743f1687fb # the last commit whose updater knows only single archives of 1 GiB
W="$T/www"; mkdir -p "$W/download/main-latest" "$T/out"
echo "work dir: $T"

# ------------------------------------------------------------------ versions
git init -q -b main "$T/dev"; cd "$T/dev" || exit 1
git config user.email t@example.com; git config user.name t
mkdir -p infra packages/server packages/client tools; echo '{"version":"0.0.1"}' > packages/client/package.json; echo hub > packages/server/hub.txt
cp "$ROOT/infra/tiletrigger-update.sh" infra/
# A site like the real one: code, characters, guns, rooms, the same base names in subfolders.
python3 -I - "$T/dist" <<'PY'
import os, random, sys
r = random.Random(1)
def put(p, n):
    p = os.path.join(sys.argv[1], p); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'wb').write(r.randbytes(n))
for i in range(60): put(f'characters/hero{i}.glb', 9000)
for i in range(40): put(f'models/guns/gun{i}.glb', 9000)
for i in range(20): put(f'kit/wall{i}.glb', 3000)
for a in 'abc': put(f'characters/textures/{a}/skin.ktx2', 2000)
put('characters/skin.ktx2', 2000); put('skies/day.ktx2', 2000); put('assets/index-1.js', 20000)
PY
version() { # name: the folder $T/dist as it stands, committed and packaged as $name
  printf '<!doctype html><script type="module" src="/assets/index-1.js"></script><!-- %s -->' "$1" > "$T/dist/index.html"
  echo "$1" > version.txt; git add -A; git commit -q -m "$1"
  local sha; sha=$(git rev-parse HEAD); printf -v "$1" %s "$sha"
  SHA="$sha" VITE_HUB=self "$ROOT/tools/ci/client-release.sh" package "$T/dist" "$T/out" >/dev/null 2>"$T/pack.err" && SHA="$sha" "$ROOT/tools/ci/client-release.sh" packs "$T/out" >/dev/null 2>>"$T/pack.err" || { cat "$T/pack.err"; exit 1; }
  cp "$T/out/tiletrigger-client-$sha".* "$W/download/main-latest/"; cp "$T/out"/packs/* "$W/download/main-latest/"
}
version V1
version V2                                                                   # code only
printf changed > "$T/dist/characters/hero3.glb"; printf new > "$T/dist/characters/aaa.glb"; version V3
rm "$T/dist/kit/wall1.glb"; version V4                                       # a file gone
echo hub2 > packages/server/hub.txt; printf g > "$T/dist/models/guns/gun9.glb"; version V5
for i in $(seq 20 32); do printf 'r%s' "$i" > "$T/dist/characters/hero$i.glb"; done; version V6 # many packs
version V7                                                                   # V6's files, packed by another gzip, below
version V8
git clone -q --bare "$T/dev" "$T/origin.git"
cat > "$T/edit.py" <<'PY'
# Changes a published manifest (and packs): edit.py <release folder> <sha> <what>
import gzip, hashlib, io, json, os, sys, tarfile
d, sha, what = sys.argv[1:4]; f = f'{d}/tiletrigger-client-{sha}.manifest.json.gz'; m = json.loads(gzip.open(f).read())
def new_pack(i, raw):
    h = hashlib.sha256(raw).hexdigest(); open(f'{d}/tiletrigger-pack-{h}.tar.gz', 'wb').write(raw); m['packs'][i].update(sha256=h, size=len(raw))
def pack(i): return open(f"{d}/tiletrigger-pack-{m['packs'][i]['sha256']}.tar.gz", 'rb').read()
code = m['files']['index.html'][2]; text = None
if what == 'regzip':
    for i in range(len(m['packs'])): new_pack(i, gzip.compress(gzip.decompress(pack(i)), 1, mtime=7))
elif what == 'outside': m['files']['../evil'] = m['files']['index.html']
elif what == 'absolute': m['files']['/etc/evil'] = m['files']['index.html']
elif what == 'folder': m['files']['index.html/x'] = m['files']['index.html']
elif what == 'commit': m['sha'] = '9' * 40
elif what == 'twice': text = json.dumps(m)[:-2] + ', "index.html": ' + json.dumps(m['files']['index.html']) + '}}'
elif what in ('extra', 'link', 'short', 'swapped'):
    out = io.BytesIO()
    with tarfile.open(fileobj=io.BytesIO(pack(code))) as t, tarfile.open(fileobj=out, mode='w:gz') as o:
        for e in t:
            b = t.extractfile(e).read()
            if what == 'short' and e.name == 'index.html': continue
            if what == 'swapped' and e.name == 'index.html': b = b[:-1] + b'!'
            if what == 'link' and e.name == 'index.html': e.type = tarfile.SYMTYPE; e.linkname = '/etc/passwd'; e.size = 0; o.addfile(e); continue
            o.addfile(e, io.BytesIO(b))
        if what == 'extra': e = tarfile.TarInfo('evil'); e.size = 1; o.addfile(e, io.BytesIO(b'x'))
    new_pack(code, out.getvalue())
open(f, 'wb').write(gzip.compress((text or json.dumps(m)).encode()))
PY
python3 -I "$T/edit.py" "$W/download/main-latest" "$V7" regzip

# ------------------------------------------------------------------ servers
cat > "$T/serve.py" <<'PY'
# "releases": files under a folder; /one-broken/… cuts the packs after the first two, /damaged/… flips a pack's byte,
# /damaged-once/… only the first time, /slow/… dawdles over packs. "hub": /lobby/health and <root>/current/site.
import http.server, os, sys, time
kind, port, root = sys.argv[1], int(sys.argv[2]), sys.argv[3]; seen = {}
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a): super().__init__(*a, directory=root if kind == 'releases' else root + '/current/site')
    def log_message(self, *a): pass
    def do_GET(self):
        try: self.get()
        except OSError: pass
    def get(self):
        if kind == 'hub':
            if self.path == '/lobby/health': self.send_response(200); self.end_headers(); return
            return super().do_GET()
        p = self.path.split('/'); fault = p[1] if p[1] in ('one-broken', 'damaged', 'damaged-once', 'slow') else ''
        if fault: self.path = '/' + '/'.join(p[2:])
        with open(root + '/../web.log', 'a') as f: f.write(self.path + '\n')
        if not fault or 'tiletrigger-pack-' not in self.path or not os.path.exists(root + self.path): return super().do_GET()
        b = open(root + self.path, 'rb').read(); n = seen[fault] = seen.get(fault, 0) + 1
        if fault == 'slow': time.sleep(0.3)
        self.send_response(200); self.send_header('Content-Length', str(len(b))); self.end_headers()
        if fault == 'one-broken' and n > 2: b = b[:len(b) // 2]
        if fault == 'damaged' or (fault == 'damaged-once' and n == 1): b = b[:-1] + bytes([b[-1] ^ 1])
        self.wfile.write(b)
http.server.ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
PY
PIDS=()
python3 -I "$T/serve.py" releases "$WEB_PORT" "$W" & PIDS+=($!)
finish() { kill "${PIDS[@]}" 2>/dev/null; mountpoint -q "$T/small" && umount "$T/small"; }
trap finish EXIT
base="http://127.0.0.1:$WEB_PORT"

box() { # n: a box of its own (site root, checkout, updater, hub) at $T/box<n>
  local b="$T/box$1"
  mkdir -p "$b/bin" "$b/site"; git clone -q "$T/origin.git" "$b/app"; cp "$ROOT/infra/tiletrigger-update.sh" "$b/bin/tiletrigger-update"
  printf '#!/bin/sh\ncase "$1" in is-active) exit 0 ;; is-enabled) exit 1 ;; restart) echo RESTART >> "%s/restarts" ;; esac\n' "$b" > "$b/systemctl"; chmod +x "$b/systemctl"
  python3 -I "$T/serve.py" hub $((HUB_PORT + $1)) "$b/site" & PIDS+=($!)
}
on() { # n command…: with that box's settings
  local b="$T/box$1" n="$1"; shift
  env TT_CONF=/nonexistent TT_APP="$b/app" TT_SITE_ROOT="${SITE:-$b/site}" TT_REPO="$T/origin.git" TT_SLUG=Dsoto1/splitters TT_RELEASE_BASE="${BASE:-$base}" \
    TT_HEALTH_URL="http://127.0.0.1:$((HUB_PORT + n))" TT_APP_USER='' TT_SYSTEMCTL="$b/systemctl" TT_PNPM=true TT_PROVENANCE="${PROV:-off}" \
    TT_UPDATER_BIN="$b/bin/tiletrigger-update" TT_HEALTH_TIMEOUT=6 TT_COSIGN_DIR="$T/cosign" "$@"
}
PASS=0 FAIL=0
check() { if eval "$2"; then PASS=$((PASS + 1)); echo "  PASS $1"; else FAIL=$((FAIL + 1)); echo "  FAIL $1"; fi; }
hits() { grep -c "tiletrigger-pack-" "$T/web.log"; }
up() { local h; h=$(hits); echo "\$ tiletrigger-update $*"; out=$(on 0 "$T/box0/bin/tiletrigger-update" "$@" 2>&1); rc=$?; got=$(($(hits) - h)); cut -c1-420 <<<"$out" | sed 's/^/    /'; }
S="$T/box0/site"
cur() { basename "$(readlink "${1:-$S}/current")"; }
served() { curl -fsS "http://127.0.0.1:$((HUB_PORT + ${1:-0}))/" | grep -o 'V[0-9]*' ; }
tidy() { [ -z "$(ls -d "$1"/.stage-* "$1"/state/packs-* 2>/dev/null)" ]; }
is() { [ "$(cur)" = "${!1}" ] && [ "$(served)" = "$1" ]; }
whole() { on 0 "$T/box0/bin/tiletrigger-update" --verify >/dev/null 2>&1; }
gone() { for f in "$W/download/main-latest/tiletrigger-client-$1".*; do mv "$f" "$f.away"; done; }

box 0; sleep 0.5
echo "== from the single archive to packs"
git -C "$ROOT" show "$OLD_REF:infra/tiletrigger-update.sh" > "$T/box0/bin/tiletrigger-update"; chmod 755 "$T/box0/bin/tiletrigger-update"
up --sha "$V1"
check "today's updater installs a commit published both ways, from its single archive, and takes the new updater" '[ $rc = 0 ] && is V1 && [ "$got" = 0 ] && cmp -s "$T/box0/bin/tiletrigger-update" "$ROOT/infra/tiletrigger-update.sh"'
up --sha "$V2"
check "the next update comes in packs: one, the code" '[ $rc = 0 ] && is V2 && [ "$got" = 1 ] && [ -f "$S/releases/$V2/manifest.json.gz" ] && tidy "$S"'
check "files shared with the version before, not copied; read-only" '[ "$S/releases/$V1/site/kit/wall1.glb" -ef "$S/releases/$V2/site/kit/wall1.glb" ] && [ "$(stat -c %a "$S/releases/$V2/site/kit/wall1.glb")" = 444 ]'
echo "== packs to packs"
up --sha "$V3"; check "one file changed, one new: their packs and the code, no others" '[ $rc = 0 ] && is V3 && [ "$got" -le 3 ] && [ "$(cat "$S/releases/$V3/site/characters/aaa.glb")" = new ]'
check "the same base name in three subfolders: each its own file" '[ "$(cat "$S/releases/$V3"/site/characters/textures/?/skin.ktx2 | sha256sum)" = "$(cat "$T"/dist/characters/textures/?/skin.ktx2 | sha256sum)" ]'
up --sha "$V4"; check "a file taken out is gone, and stays in the version before" '[ $rc = 0 ] && is V4 && [ ! -e "$S/releases/$V4/site/kit/wall1.glb" ] && [ -e "$S/releases/$V3/site/kit/wall1.glb" ]'
check "a version pruned while its files are shared: V1 gone, the others whole" '[ ! -e "$S/releases/$V1" ] && whole && [ "$(find "$S/releases" -mindepth 1 -maxdepth 1 | wc -l)" = 3 ]'
n=$(wc -l < "$T/box0/restarts" 2>/dev/null || echo 0); up --sha "$V5"; check "hub code changed: restarted once" '[ $rc = 0 ] && is V5 && [ "$(wc -l < "$T/box0/restarts")" = $((n + 1)) ]'
up --sha "$V5"; check "the same again: nothing to do" '[ $rc = 0 ] && [ "$got" = 0 ]'

echo "== an unfinished update goes on"
BASE="$base/one-broken" up --sha "$V6"
check "transfers break after two packs: refused with the reason, V5 runs, the two are kept" '[ $rc = 1 ] && is V5 && grep -q "connection broke" <<<"$out" && grep -q "goes on from them" <<<"$out" && [ "$(find "$S/state/packs-$V6" -type f | wc -l)" = 2 ]'
need=$(sed -n 's/.*downloading \([0-9]*\) of.*/\1/p' <<<"$out"); f=$(find "$S/state/packs-$V6" -type f | head -1); echo x >> "$f"
up --sha "$V6"; check "again: only what is missing, and the kept pack that was damaged meanwhile ($got of $need)" '[ $rc = 0 ] && is V6 && [ "$got" = $((need - 1)) ] && grep -q "1 are here from an unfinished" <<<"$out" && tidy "$S"'
up --rollback; check "rollback" '[ $rc = 0 ] && is V5 && [ "$got" = 0 ]'
rm -f "$S/releases/$V5/withdrawn"; up --sha "$V6" --force
echo "== the same files packed by another gzip (V7)"
check "(every pack of V7 has a new name)" '[ -z "$(for v in "$V6" "$V7"; do python3 -I -c "import gzip,json,sys; print(*[p[\"sha256\"] for p in json.loads(gzip.open(sys.argv[1]).read())[\"packs\"]],sep=chr(10))" "$W/download/main-latest/tiletrigger-client-$v.manifest.json.gz"; done | sort | uniq -d)" ]'
up --sha "$V7"; check "the box downloads one pack, the code: files count, not pack names" '[ $rc = 0 ] && is V7 && [ "$got" = 1 ]'

echo "== damage"
f="$S/releases/$V7/site/kit/wall5.glb"; chmod 644 "$f"; printf 'xx' | dd of="$f" conv=notrunc status=none
up --verify; check "--verify names the damaged file, in every version that shares it" '[ $rc = 1 ] && [ "$(grep -c "DAMAGED.*kit/wall5.glb" <<<"$out")" = 3 ]'
up --sha "$V8"; check "the next update says the running build is damaged, fetches that file afresh and isn't touched by it" '[ $rc = 0 ] && is V8 && grep -q "WARNING: 1 file(s) of the running build" <<<"$out" && [ "$got" = 2 ] && cmp -s "$S/releases/$V8/site/kit/wall5.glb" "$T/dist/kit/wall5.glb"'
chmod 644 "$S/releases/$V7/site/kit/wall5.glb"
up --rollback "$V7"; check "rollback to a damaged kept build: refused, says which file and what to type, V8 runs" '[ $rc = 1 ] && is V8 && grep -q "is damaged on this disk: 1 file(s) (kit/wall5.glb)" <<<"$out" && grep -q -- "--force --sha $V7" <<<"$out" && grep -q -- "--rollback $V7 --force" <<<"$out"'
up --rollback "$V7" --force; check "with --force it goes back all the same, saying so" '[ $rc = 0 ] && is V7 && grep -q "all the same" <<<"$out"'
up --sha "$V8" --force; rm -f "$S/releases"/*/withdrawn
up --sha "$V7" --force; check "--force makes a kept build whole again" '[ $rc = 0 ] && is V7 && list=$(on 0 "$T/box0/bin/tiletrigger-update" --verify 2>/dev/null; true) && grep -q "$V7  whole" <<<"$list"'
up --sha "$V7" --force; check "--force on the running build itself" '[ $rc = 0 ] && is V7 && tidy "$S"'
up --sha "$V8" --force
BASE="$base/damaged-once" up --sha "$V6" --force; rm -rf "${S:?}/releases/$V6"; up --sha "$V8" --force >/dev/null
BASE="$base/damaged-once" up --sha "$V6"; check "a pack that arrives damaged once is fetched again" '[ $rc = 0 ] && is V6'
up --sha "$V8" --force; rm -rf "${S:?}/releases/$V6" "${S:?}/releases/$V5"
BASE="$base/damaged" up --sha "$V6"; check "damaged twice: refused, V8 runs" '[ $rc = 1 ] && is V8 && grep -q "SHA-256 mismatch for pack" <<<"$out" && [ ! -e "$S/releases/$V6" ]'

echo "== refusals (V8 stays, nothing is left)"
bad() { # what words title: V6's release changed that way
  mkdir -p "$W/bad"; rm -rf "$W/bad/download"; mkdir -p "$W/bad/download"; cp -a "$W/download/main-latest" "$W/bad/download/"
  python3 -I "$T/edit.py" "$W/bad/download/main-latest" "$V6" "$1"; BASE="$base/bad" up --sha "$V6"
  words="$2"; check "$3" '[ $rc = 1 ] && is V8 && grep -q "$words" <<<"$out" && [ ! -e "$S/releases/$V6" ] && [ ! -e "$S/evil" ] && [ -z "$(ls -d "$S"/.stage-* 2>/dev/null)" ]'
}
bad outside "path outside the site" "a path with .."
bad absolute "path outside the site" "an absolute path"
bad folder "a file where a folder is" "a file that is also a folder"
bad twice "names something twice" "a path listed twice"
bad commit "for another commit" "another commit's manifest"
bad extra "doesn't list" "a pack with a file too many"
bad link "doesn't list" "a pack with a link"
bad short "lacks 1 of its files" "a pack with a file too few"
bad swapped "are damaged (index.html)" "a pack whose file isn't the one listed"
p=$(python3 -I -c 'import gzip,json,sys; m=json.loads(gzip.open(sys.argv[1]).read()); print(m["packs"][m["files"]["index.html"][2]]["sha256"])' "$W/download/main-latest/tiletrigger-client-$V6.manifest.json.gz")
mv "$W/download/main-latest/tiletrigger-pack-$p.tar.gz" "$T/away"; up --sha "$V6"
check "a pack missing on the release: says which" '[ $rc = 1 ] && is V8 && grep -q "${p:0:12}.*HTTP 404" <<<"$out"'; mv "$T/away" "$W/download/main-latest/tiletrigger-pack-$p.tar.gz"
PROV=required up --sha "$V6"; check "a manifest without its attestation: refused before any pack" '[ $rc = 1 ] && [ "$got" = 0 ] && grep -q "no build-provenance attestation" <<<"$out" && is V8'
if [ -n "${TT_TEST_COSIGN:-}" ] && [ -n "${TT_TEST_REAL:-}" ]; then
  mkdir -p "$T/cosign"; cp "$TT_TEST_COSIGN" "$T/cosign/cosign-v3.0.2"; chmod 755 "$T/cosign/cosign-v3.0.2"; real="$(echo "$TT_TEST_REAL"/tiletrigger-client-*.sigstore.json)"
  cp "$real" "$W/download/main-latest/tiletrigger-client-$V6.sigstore.json"
  export TT_SIGSTORE_TRUSTED_ROOT="$TT_TEST_TRUSTED_ROOT"; PROV=required up --sha "$V6"
  check "another build's real attestation: refused before any pack" '[ $rc = 1 ] && [ "$got" = 0 ] && grep -q "build-provenance check failed" <<<"$out" && is V8'
  j="${real%.sigstore.json}.json"; r="$(basename "$j" .json)"; r="${r#tiletrigger-client-}"
  "$T/cosign/cosign-v3.0.2" verify-blob-attestation --new-bundle-format --bundle "$real" --type slsaprovenance1 --certificate-oidc-issuer https://token.actions.githubusercontent.com \
    --certificate-identity-regexp '^https://github\.com/Dsoto1/splitters/' --certificate-github-workflow-sha "$r" --trusted-root "$TT_TEST_TRUSTED_ROOT" --digest "$(sha256sum < "$j" | cut -d' ' -f1)" --digestAlg sha256 >/dev/null 2>&1; rc=$?
  check "a second file under one real attestation (as the manifest will be, beside the archive) verifies" '[ $rc = 0 ]'
  unset TT_SIGSTORE_TRUSTED_ROOT; rm -f "$W/download/main-latest/tiletrigger-client-$V6.sigstore.json"
else echo "  SKIPPED: the signature checks (TT_TEST_COSIGN, TT_TEST_TRUSTED_ROOT, TT_TEST_REAL)"; fi
if [ "$(id -u)" = 0 ] && mkdir "$T/small" && mount -t tmpfs -o size=300m tmpfs "$T/small" 2>/dev/null; then
  h=$(hits); SITE="$T/small" up --sha "$V6"; check "too little disk: refused before any pack, needed and free named" '[ $rc = 1 ] && [ "$got" = 0 ] && grep -q "not enough disk space" <<<"$out"'
else echo "  SKIPPED: a small disk needs root and mount"; fi

echo "== two at once; rollback with the network down"
BASE="$base/slow" on 0 "$T/box0/bin/tiletrigger-update" --sha "$V6" > "$T/two.log" 2>&1 & two=$!
for _ in $(seq 100); do grep -q "downloading" "$T/two.log" && break; sleep 0.1; done # it has the lock and is at its packs
up --sha "$V7" --force
check "the second is refused, the first goes through" '[ $rc = 1 ] && grep -q "another update is running" <<<"$out" && wait $two && is V6'
BASE=http://127.0.0.1:9 up --rollback; check "rollback: no network, no packs kept" '[ $rc = 0 ] && is V8 && tidy "$S" && whole'
gone "$V7"; up --sha "$V1"; check "back to a commit with packs that left the box: comes in packs again" '[ $rc = 0 ] && is V1'
rm -f "$W/download/main-latest/tiletrigger-client-$V3.manifest.json.gz"; rm -rf "${S:?}/releases/$V3"; up --sha "$V3"
check "a commit without a manifest: its single archive, as before" '[ $rc = 0 ] && is V3 && [ "$got" = 0 ] && [ ! -e "$S/releases/$V3/manifest.json.gz" ]'

mkdir -p "$W/download/check-builds"; for f in "$W/download/main-latest/tiletrigger-client-$V4".*; do case "$f" in *manifest*) rm "$f" ;; *) mv "$f" "$W/download/check-builds/" ;; esac; done; rm -rf "${S:?}/releases/$V4"
up --sha "$V4"; check "a check branch's build (single archive only, in check-builds): installs" '[ $rc = 0 ] && is V4 && [ "$got" = 0 ] && [ ! -e "$S/releases/$V4/manifest.json.gz" ]'

# ------------------------------------------------------------------ a sudden stop at every step
echo "== killed (SIGKILL, the whole process group) at every outside command from the first to the last, then run again"
mkdir -p "$T/shims"
for c in python3 mv ln mkdir rm sync cp touch sha256sum git curl mktemp cmp install cat basename readlink tail dirname stat df grep; do
  real=$(command -v "$c") && printf '#!/bin/bash\nexec 9<&-\nn=$(($(<"$KILL_DIR/n") + 1)); echo $n > "$KILL_DIR/n"; echo "%s ${*:1:3}" >> "$KILL_DIR/calls"\nif [ "$n" = "$KILL_AT" ]; then kill -KILL 0; fi\nexec %s "$@"\n' "$c" "$real" > "$T/shims/$c"
done; chmod +x "$T/shims"/*
start() { # n: that box as it was with V5 installed
  local b="$T/box$1"; rm -rf "${b:?}/site"/* "${b:?}/site"/.stage-*; cp -a "$b/base/." "$b/site/"; git -C "$b/app" reset -q --hard "$V5"; cp "$ROOT/infra/tiletrigger-update.sh" "$b/bin/tiletrigger-update"
}
killed() { # box at sha extra: one update to V6 killed there; prints a line when something is wrong
  local n="$1" b="$T/box$1" at="$2" now why=''
  start "$n"; [ "$3" != again ] || on "$n" "$b/bin/tiletrigger-update" --sha "$V6" >/dev/null 2>&1
  local extra=(); [ "$3" != again ] || extra=(--force)
  echo 0 > "$b/n"; : > "$b/calls"
  if [ "$at" = 0 ] || [[ "$at" =~ ^[0-9]+$ ]]; then KILL_DIR="$b" KILL_AT="$at" PATH="$T/shims:$PATH" on "$n" setsid -w "$b/bin/tiletrigger-update" --sha "$V6" "${extra[@]}" >/dev/null 2>&1
  else on "$n" setsid -w timeout -s KILL "$at" "$b/bin/tiletrigger-update" --sha "$V6" "${extra[@]}" >/dev/null 2>&1; pkill -KILL -f "$b/site/.stage"; fi
  now=$(cur "$b/site"); echo "$now" >> "$b/seen"
  case "$now" in "$V5" | "$V6") ;; *) why="serves '$now'" ;; esac
  curl -fsS "http://127.0.0.1:$((HUB_PORT + n))/" | cmp -s - "$b/site/current/site/index.html" || why="$why; no page"
  on "$n" "$b/bin/tiletrigger-update" --verify > "$b/v" 2>&1 || why="$why; $(grep -m1 DAMAGED "$b/v")"
  on "$n" "$b/bin/tiletrigger-update" --sha "$V6" > "$b/again.log" 2>&1 || why="$why; the next run failed: $(tail -1 "$b/again.log")"
  [ "$(cur "$b/site")" = "$V6" ] && [ "$(git -C "$b/app" rev-parse HEAD)" = "$V6" ] || why="$why; not on V6 after"
  on "$n" "$b/bin/tiletrigger-update" --rollback >/dev/null 2>&1; [ "$(cur "$b/site")" = "$V5" ] || why="$why; no rollback after"
  tidy "$b/site" || why="$why; leftovers"
  [ -z "$why" ] || echo "at $at ($3): $(sed -n "${at}p" "$b/calls" 2>/dev/null): $why"
}
for n in 1 2 3 4; do
  box "$n"; on "$n" "$T/box$n/bin/tiletrigger-update" --sha "$V4" >/dev/null 2>&1; on "$n" "$T/box$n/bin/tiletrigger-update" --sha "$V5" >/dev/null 2>&1; cp -a "$T/box$n/site" "$T/box$n/base"; : > "$T/box$n/seen"
done
for how in new again; do
  killed 1 0 $how > "$T/zero"; total=$(cat "$T/box1/n"); cp "$T/box1/calls" "$T/calls-$how"
  check "($how: a run with nobody killing it, $total commands)" '[ ! -s "$T/zero" ] && [ "$total" -gt 30 ]'
  JOBS=(); for n in 1 2 3 4; do (for ((k = n; k <= total; k += 4)); do killed $n $k $how; done > "$T/kills-$n") & JOBS+=($!); done; wait "${JOBS[@]}"
  cat "$T"/kills-? | head -20 | sed 's/^/    /'
  check "$how: killed at each of $total commands: a whole version served every time, the next run finishes, rollback works, nothing left" '[ -z "$(cat "$T"/kills-?)" ]'
done
JOBS=(); for n in 1 2 3 4; do (for i in $(seq 0 9); do killed $n "0.$(printf %03d $((n * 25 + i * 90)))" new; done > "$T/kills-$n") & JOBS+=($!); done; wait "${JOBS[@]}"
cat "$T"/kills-? | head | sed 's/^/    /'
check "killed at 40 moments in between (in the middle of unpacking and linking too)" '[ -z "$(cat "$T"/kills-?)" ]'
check "(both sides of the switch were met)" 'grep -q "$V5" "$T"/box?/seen && grep -q "$V6" "$T"/box?/seen'

echo; echo "passed $PASS, failed $FAIL"
finish; trap - EXIT
[ "$FAIL" != 0 ] || rm -rf "${T:?}"
[ "$FAIL" = 0 ]
