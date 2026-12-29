#!/usr/bin/env bash
# Local dry run of the box's update path (infra/tiletrigger-update.sh), no AWS, no GitHub:
#
#   infra/test/update-dry-run.sh            (after pnpm install; uses packages/client/dist if built, else a tiny site)
#
# It makes a throwaway origin with five commits on top of HEAD (A: HEAD, B: client-only, C: hub change,
# D: client-only, E: a hub that crashes), packages a site for each exactly as CI does
# (tools/ci/client-release.sh package), serves them as "GitHub Releases" over local HTTP, and runs the
# updater against a temporary /opt layout with a stand-in systemctl that runs the real hub. Checks:
# first install, no-op, client-only update without a hub restart, hub restart on hub changes, --auto,
# SHA-256 mismatch refused, missing attestation refused, unsafe tarball refused, missing build refused
# (no on-box build), failed health check rolled back, --rollback, --release, --channel stable, pruning.
# Optional: TT_TEST_BUILD_HERE=1 also builds a site on the "box" (--build-here). TT_TEST_COSIGN=<cosign binary> TT_TEST_TRUSTED_ROOT=<trusted_root.json> TT_TEST_BUNDLE=<a real
# Sigstore bundle of something else> also checks that cosign refuses a forged attestation.
# Then the size cases (docs/HOSTING.md, "Rehearsal"): an archive over the old updater's 1 GiB, the owner's refresh block,
# over 1.5 GiB, too little disk (small tmpfs mounts: needs root, else skipped and said), broken transfers.
#   TT_TEST_DIST=tiny          package a tiny site even if packages/client/dist is built (minutes less)
#   TT_TEST_UPDATER=<file>     rehearse another updater (an old one, to see the checks fail)
#   TT_TEST_OLD_UPDATER=<file> the 1 GiB updater (default: from commit fd0ea6319)
#   TT_TEST_REAL=<folder>      the four published files of a build over 1 GiB, with TT_TEST_COSIGN and
#                              TT_TEST_TRUSTED_ROOT: its real signature is verified. Without it a generated archive
#                              stands in and its signature check is off.
# shellcheck disable=SC2016,SC2034 # each check is a string eval'd by check(), with the variables it names
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
T="$(mktemp -d "${TMPDIR:-/tmp}/tt-update-dry-run.XXXXXX")"
HUB_PORT="${HUB_PORT:-18181}" WEB_PORT="${WEB_PORT:-18282}"
echo "work dir: $T"

# ------------------------------------------------------------------ setup
git clone -q --bare "$ROOT" "$T/origin.git"
git clone -q "$T/origin.git" "$T/dev"
cd "$T/dev" || exit 1
git config user.email dry-run@example.com; git config user.name dry-run
commit() { git add -A; git commit -q -m "$1"; git rev-parse HEAD; }
A=$(git rev-parse HEAD)
echo b > docs/DRY_RUN_B.md; B=$(commit "B: client-only change")
echo "// dry run: hub change" >> packages/server/src/hub.ts; C=$(commit "C: hub change")
echo d > docs/DRY_RUN_D.md; D=$(commit "D: client-only change")
sed -i '1i throw new Error("dry run: broken hub");' packages/server/src/hub.ts; E=$(commit "E: broken hub")
git push -q origin HEAD:main

# P: a site over 1 GiB on a commit that still has the 1 GiB updater (as main fd0ea6319 was). Q: an older small one with it.
OLD_REF=fd0ea631952692712ce1690c61c225743f1687fb
OLD_UPD="$T/old-updater.sh"
if [ -n "${TT_TEST_OLD_UPDATER:-}" ]; then cp "$TT_TEST_OLD_UPDATER" "$OLD_UPD"
else git show "$OLD_REF:infra/tiletrigger-update.sh" > "$OLD_UPD" || { echo "needs commit $OLD_REF (a full clone) or TT_TEST_OLD_UPDATER"; exit 1; }; fi
chmod 755 "$OLD_UPD"
git checkout -q -b sizes "$D"
cp "$OLD_UPD" infra/tiletrigger-update.sh; Q=$(commit "Q: a small site, the 1 GiB updater")
echo p > docs/DRY_RUN_P.md; P=$(commit "P: a large site, the 1 GiB updater")
git push -q origin sizes
if [ -n "${TT_TEST_REAL:-}" ]; then P="$(basename "$(echo "$TT_TEST_REAL"/tiletrigger-client-*.tar.gz)" .tar.gz)"; P="${P#tiletrigger-client-}"; fi

DIST="$ROOT/packages/client/dist"
if [ "${TT_TEST_DIST:-}" = tiny ] || [ ! -f "$DIST/index.html" ]; then
  DIST="$T/tiny-dist"; mkdir -p "$DIST/assets"
  echo '<!doctype html><html><body><script type="module" src="/assets/index-dry.js"></script></body></html>' > "$DIST/index.html"
  echo 'console.log("dry run")' > "$DIST/assets/index-dry.js"
  echo "(packaging a tiny site)"
fi
W="$T/www"; mkdir -p "$W/download/main-latest" "$W/download/v0.0.1" "$W/latest/download" "$T/out"
for n in A B C D E Q; do
  sha="${!n}"; d="$T/dist-$n"
  cp -al "$DIST" "$d" 2>/dev/null || cp -a "$DIST" "$d"
  rm "$d/index.html"; sed "s#</body>#<!-- build $n --></body>#" "$DIST/index.html" > "$d/index.html"
  SHA="$sha" VITE_HUB=self "$ROOT/tools/ci/client-release.sh" package "$d" "$T/out" >/dev/null || exit 1
  rm -rf "$d"
  # These versions come as single archives (packs: infra/test/update-packs-run.sh), all but B: the real hub on a site
  # built from packs, between two that weren't.
  if [ "$n" = B ]; then cp "$T/out/packs"/* "$W/download/main-latest/"; else rm "$T/out/tiletrigger-client-$sha.manifest.json.gz"; fi
  cp "$T/out/tiletrigger-client-$sha".* "$W/download/main-latest/"
done
cp "$T/out/tiletrigger-client-$A".* "$W/download/v0.0.1/"; cp "$T/out/tiletrigger-client-$A".* "$W/latest/download/"
cp "$T/out/tiletrigger-client-$A.json" "$W/download/v0.0.1/build.json"; cp "$T/out/tiletrigger-client-$A.json" "$W/latest/download/build.json"
git clone -q "$T/origin.git" "$T/app"
mkdir -p "$T/bin"

# The stand-in for systemctl: tiletrigger-hub is the real hub, run as the box runs it.
cat > "$T/systemctl" <<SYSTEMCTL
#!/usr/bin/env bash
running() { [ -f "$T/hub.pid" ] && kill -0 "\$(cat "$T/hub.pid")" 2>/dev/null; }
case "\$1" in
  is-active) if running; then [ "\$2" = --quiet ] || echo active; exit 0; else [ "\$2" = --quiet ] || echo inactive; exit 3; fi ;;
  is-enabled) echo disabled; exit 1 ;;
  restart)
    if running; then kill "\$(cat "$T/hub.pid")"; for _ in \$(seq 1 50); do running || break; sleep 0.1; done; fi
    cd "$T/app/packages/server" || exit 1
    PORT=$HUB_PORT HOST=127.0.0.1 TRUST_PROXY=1 NODE_ENV=production SITE_DIR="$T/site/current/site" \\
      nohup node --import tsx src/hub.ts >> "$T/hub.log" 2>&1 &
    echo \$! > "$T/hub.pid"
    echo RESTART >> "$T/systemctl.log"
    ;;
esac
SYSTEMCTL
chmod +x "$T/systemctl"

export TT_CONF=/nonexistent TT_APP="$T/app" TT_SITE_ROOT="$T/site" TT_REPO="$T/origin.git" TT_SLUG=Dsoto1/splitters \
  TT_RELEASE_BASE="http://127.0.0.1:$WEB_PORT" TT_HEALTH_URL="http://127.0.0.1:$HUB_PORT" TT_APP_USER='' \
  TT_SYSTEMCTL="$T/systemctl" TT_PNPM=pnpm TT_PROVENANCE=off TT_UPDATER_BIN="$T/bin/tiletrigger-update" \
  TT_HEALTH_TIMEOUT=25 TT_COSIGN_DIR="$T/cosign"
UPD="$ROOT/infra/tiletrigger-update.sh"
if [ -n "${TT_TEST_UPDATER:-}" ]; then UPD="$T/given-updater"; cp "$TT_TEST_UPDATER" "$UPD"; chmod 755 "$UPD"; fi
# "GitHub Releases": plain files, and under /broken, /http500, /stall and /slow the same files with a failing archive.
cat > "$T/web.py" <<'WEB'
import http.server, os, sys, time
root, port, log = sys.argv[1], int(sys.argv[2]), sys.argv[3]
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a): super().__init__(*a, directory=root)
    def log_message(self, *a): pass
    def do_GET(self):
        fault, path = '', self.path
        for f in ('broken', 'http500', 'stall', 'slow'):
            if path.startswith(f'/{f}/'): fault, self.path = f, path[len(f) + 1:]
        with open(log, 'a') as f: f.write(path + '\n')
        if not fault or not self.path.endswith('.tar.gz'): return super().do_GET()
        if fault == 'http500': return self.send_error(500)
        self.send_response(200); self.send_header('Content-Length', str(200_000_000)); self.end_headers()
        self.wfile.write(b'x' * 1_000_000); self.wfile.flush()
        try:
            while fault == 'stall' or fault == 'slow':
                time.sleep(0.2)
                if fault == 'slow': self.wfile.write(b'x' * 100_000); self.wfile.flush()
        except OSError: pass
http.server.ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
WEB
python3 -I "$T/web.py" "$W" "$WEB_PORT" "$T/web.log" &
WEB=$!
stop() { for m in "$T"/disk-*; do mountpoint -q "$m" && umount "$m"; done 2>/dev/null; kill "$WEB" 2>/dev/null; [ -f "$T/hub.pid" ] && kill "$(cat "$T/hub.pid")" 2>/dev/null; }
trap stop EXIT
sleep 1

# ------------------------------------------------------------------ checks
PASS=0 FAIL=0
check() { if eval "$2"; then PASS=$((PASS + 1)); echo "  PASS $1"; else FAIL=$((FAIL + 1)); echo "  FAIL $1"; fi; }
cur() { basename "$(readlink "$T/site/current" 2>/dev/null)" 2>/dev/null; }
restarts() { grep -c '^RESTART' "$T/systemctl.log" 2>/dev/null || echo 0; }
served() { curl -fsS "http://127.0.0.1:$HUB_PORT/" 2>/dev/null | grep -o '<!-- build [A-E] -->' | cut -c12; }
pointer() { cp "$T/out/tiletrigger-client-$1.json" "$W/download/main-latest/build.json"; }
run() { echo "\$ tiletrigger-update $*"; "$UPD" "$@" 2>&1 | grep -v 'UNDICI\|trace-warnings' | sed 's/^/    /'; return "${PIPESTATUS[0]}"; }

echo "== first install (--sha A, hub not running)"
run --sha "$A"; rc=$?
check "installed A, hub started, serves A" '[ $rc = 0 ] && [ "$(cur)" = "$A" ] && [ "$(restarts)" = 1 ] && [ "$(served)" = A ]'
check "production dependencies only" '[ -e "$T/app/packages/server/node_modules/tsx" ] && [ ! -e "$T/app/node_modules/vitest" ] && [ ! -e "$T/app/node_modules/playwright" ]'
check "updater installed from the checkout" '[ -x "$T/bin/tiletrigger-update" ]'
run --sha "$A"; rc=$?
check "same build again: no-op" '[ $rc = 0 ] && [ "$(restarts)" = 1 ]'

echo "== main -> B (client-only): no hub restart"
pointer "$B"; pid=$(cat "$T/hub.pid"); run; rc=$?
check "on B, same hub process serves B" '[ $rc = 0 ] && [ "$(cur)" = "$B" ] && [ "$(restarts)" = 1 ] && [ "$(cat "$T/hub.pid")" = "$pid" ] && [ "$(served)" = B ]'
[ -n "${TT_TEST_UPDATER:-}" ] || check "B came in packs, the real hub serves it" '[ -f "$T/site/releases/$B/manifest.json.gz" ]'
out=$("$UPD" --auto 2>&1); rc=$?
check "--auto with nothing new is silent" '[ $rc = 0 ] && [ -z "$out" ]'

echo "== --auto -> C (hub code changed): restart"
pointer "$C"; run --auto; rc=$?
check "on C, hub restarted, serves C" '[ $rc = 0 ] && [ "$(cur)" = "$C" ] && [ "$(restarts)" = 2 ] && [ "$(served)" = C ]'

echo "== refusals (all leave C running)"
mv "$W/download/main-latest/tiletrigger-client-$D.tar.gz" "$T/D.tar.gz"
{ cat "$T/D.tar.gz"; printf x; } > "$W/download/main-latest/tiletrigger-client-$D.tar.gz"
pointer "$D"; run; rc=$?
check "SHA-256 mismatch refused" '[ $rc = 1 ] && [ "$(cur)" = "$C" ] && [ ! -d "$T/site/releases/$D" ] && [ "$(git -C "$T/app" rev-parse HEAD)" = "$C" ]'
mv -f "$T/D.tar.gz" "$W/download/main-latest/tiletrigger-client-$D.tar.gz"
TT_PROVENANCE=required run; rc=$?
check "no attestation: refused" '[ $rc = 1 ] && [ "$(cur)" = "$C" ]'
if [ -n "${TT_TEST_COSIGN:-}" ]; then
  mkdir -p "$T/cosign"; cp "$TT_TEST_COSIGN" "$T/cosign/cosign-v3.0.2"
  cp "$TT_TEST_BUNDLE" "$W/download/main-latest/tiletrigger-client-$D.sigstore.json"
  TT_PROVENANCE=required TT_SIGSTORE_TRUSTED_ROOT="$TT_TEST_TRUSTED_ROOT" run; rc=$?
  check "forged attestation: refused by cosign" '[ $rc = 1 ] && [ "$(cur)" = "$C" ]'
  rm -f "$W/download/main-latest/tiletrigger-client-$D.sigstore.json"
fi
mkdir -p "$T/evil" "$W/download/v6.6.6"; echo '<p>x</p>' > "$T/evil/index.html"; ln -s /etc/passwd "$T/evil/0passwd"
# (Thousands of files after it, as a real site has: the check must not depend on the list being short.)
mkdir "$T/evil/z"; (cd "$T/evil/z" && seq -f 'file-%06g' 1 40000 | xargs touch)
(cd "$T/dev" && SHA="$D" "$ROOT/tools/ci/client-release.sh" package "$T/evil" "$W/download/v6.6.6" >/dev/null 2>&1)
rm -f "$W/download/v6.6.6"/*.manifest.json.gz
cp "$W/download/v6.6.6/tiletrigger-client-$D.json" "$W/download/v6.6.6/build.json"
run --release v6.6.6; rc=$?
check "tarball with a symlink refused" '[ $rc = 1 ] && [ "$(cur)" = "$C" ]'
nosha=$(git -C "$T/dev" rev-parse "$A~1" 2>/dev/null || echo 0000000000000000000000000000000000000000)
out=$("$UPD" --sha "$nosha" 2>&1); rc=$?; echo "$out" | sed 's/^/    /'
check "no CI build: refused, points at --build-here, no build" '[ $rc = 1 ] && grep -q -- --build-here <<<"$out" && [ "$(cur)" = "$C" ]'

echo "== D (client-only), then E (crashing hub): health check fails, automatic rollback"
pointer "$D"; run
check "on D without a restart" '[ "$(cur)" = "$D" ] && [ "$(restarts)" = 2 ]'
pointer "$E"; run; rc=$?
check "E failed: link and code back on D, hub restarted twice, serves D" '[ $rc = 1 ] && [ "$(cur)" = "$D" ] && [ "$(git -C "$T/app" rev-parse HEAD)" = "$D" ] && [ "$(restarts)" = 4 ] && [ "$(served)" = D ]'
out=$("$UPD" --auto 2>&1); rc=$?
check "--auto doesn't retry E" '[ $rc = 0 ] && [ -z "$out" ] && [ "$(cur)" = "$D" ]'

echo "== --rollback"
run --rollback; rc=$?
check "D -> C, no restart (same hub code)" '[ $rc = 0 ] && [ "$(cur)" = "$C" ] && [ "$(served)" = C ] && [ "$(restarts)" = 4 ]'
run --rollback; rc=$?
check "C -> B (D was rolled back from), hub restarted (older hub code)" '[ $rc = 0 ] && [ "$(cur)" = "$B" ] && [ "$(served)" = B ] && [ "$(restarts)" = 5 ]'

echo "== releases"
run --release v0.0.1; rc=$?
check "--release v0.0.1 = A" '[ $rc = 0 ] && [ "$(cur)" = "$A" ] && [ "$(served)" = A ]'
pointer "$C"; run; run --channel stable; rc=$?
check "--channel stable = A" '[ $rc = 0 ] && [ "$(cur)" = "$A" ]'
if [ "${TT_TEST_BUILD_HERE:-}" = 1 ]; then
  echo "== --build-here (TT_TEST_BUILD_HERE=1: a real vite build, a few minutes)"
  run --sha "$B" --build-here --force; rc=$?
  check "built B on the box, serves it, back to production dependencies" '[ $rc = 0 ] && [ "$(cur)" = "$B" ] && [ "$(served)" = "" ] && grep -q builtOnBox "$T/site/releases/$B/build.json" && [ ! -e "$T/app/node_modules/vitest" ]'
fi
check "at most 3 builds kept" '[ "$(find "$T/site/releases" -mindepth 1 -maxdepth 1 -type d | wc -l)" -le 3 ]'

# ------------------------------------------------------------------ sizes, disk, transfers
BIN="$T/bin/tiletrigger-update"
GIB=1073741824 LIMIT=1610612736
web_hits() { grep -c "$1" "$T/web.log"; }
stages() { find "$1" -maxdepth 1 -name '.stage-*' | wc -l; }
bin_is() { cmp -s "$T/bin/tiletrigger-update" "$1"; }
quiet() { ! grep -qi 'SHA-256\|checksum\|No such file' <<<"$1"; } # no checksum talk about a file that never came
try() { echo "\$ $(basename "$1") ${*:2}"; out=$("$@" 2>&1); rc=$?; grep -v 'UNDICI\|trace-warnings' <<<"$out" | cut -c1-600 | sed 's/^/    /'; }

echo "== a site over 1 GiB (P)"
if [ -n "${TT_TEST_REAL:-}" ]; then
  cp "$TT_TEST_REAL/tiletrigger-client-$P".* "$W/download/main-latest/"
  mkdir -p "$T/cosign"; cp "$TT_TEST_COSIGN" "$T/cosign/cosign-v3.0.2"; chmod 755 "$T/cosign/cosign-v3.0.2"
  big_env=(env TT_PROVENANCE=required "TT_SIGSTORE_TRUSTED_ROOT=$TT_TEST_TRUSTED_ROOT")
  echo "   a real published build with its real signature"
else
  big_env=(env)
  echo "   GENERATED data, signature check off for this one"
  python3 -I - "$W/download/main-latest/tiletrigger-client-$P" "$P" "$P" <<'PY'
import gzip, hashlib, io, json, os, sys, tarfile
name, sha, mark = sys.argv[1:4]
page = f'<!doctype html><html><body><!-- build P --></body></html>'.encode()
with gzip.GzipFile(name + '.tar.gz', 'wb', compresslevel=0, mtime=0) as z, tarfile.open(fileobj=z, mode='w|') as t:
    for n, size, data in (('./index.html', len(page), io.BytesIO(page)), ('./big.bin', 1100 << 20, open('/dev/zero', 'rb'))):
        i = tarfile.TarInfo(n); i.size = size; i.mode = 0o644; t.addfile(i, data)
h = hashlib.sha256()
with open(name + '.tar.gz', 'rb') as f:
    while b := f.read(1 << 20): h.update(b)
js = json.dumps({'sha': sha, 'size': os.path.getsize(name + '.tar.gz')}).encode()
open(name + '.json', 'wb').write(js)
b = os.path.basename(name)
open(name + '.sha256', 'w').write(f'{h.hexdigest()}  {b}.tar.gz\n{hashlib.sha256(js).hexdigest()}  {b}.json\n')
PY
fi
bigsize=$(stat -c %s "$W/download/main-latest/tiletrigger-client-$P.tar.gz")
check "the archive is over 1 GiB ($bigsize bytes)" '[ "$bigsize" -gt $GIB ]'
cp "$OLD_UPD" "$BIN"; chmod 755 "$BIN"; was=$(cur) n=$(restarts) pid=$(cat "$T/hub.pid")
try "${big_env[@]}" "$BIN" --sha "$P"
check "the 1 GiB updater fails on it as on 2026-12-29: curl 63, then a misleading SHA-256 message; old site stays" \
  '[ $rc = 1 ] && grep -q "(63)" <<<"$out" && grep -q "SHA-256 mismatch" <<<"$out" && [ "$(cur)" = "$was" ]'

echo "== the owner's refresh block (docs/HOSTING.md)"
block() { awk -v m="<!-- $1" 'index($0, m) == 1 { on = 1; next } on && /^```bash$/ { p = 1; next } p && /^```$/ { exit } p' "$ROOT/docs/HOSTING.md"; }
block updater-refresh > "$T/refresh.txt"; block updater-undo > "$T/undo.txt"
R="$W/raw"; mkdir -p "$R/$D/infra" "$T/root"; cp "$ROOT/infra/tiletrigger-update.sh" "$R/$D/infra/"
want=$(sha256sum < "$ROOT/infra/tiletrigger-update.sh" | cut -d' ' -f1)
# Only its paths, its address (plain http here) and its two values differ from what the owner pastes.
local_paths() { sed -e 's#^sudo bash#bash#' -e "s#/usr/local/bin/tiletrigger-update#$BIN#g" -e "s#/root/#$T/root/#g" -e "s#/opt/tiletrigger-site#$T/site#g" \
  -e "s#https://raw.githubusercontent.com/Dsoto1/splitters#http://127.0.0.1:$WEB_PORT/raw#" -e "s#--proto '=https'#--proto '=http'#"; }
refresh() { local_paths < "$T/refresh.txt" | sed -e "s#^SHA=.*#SHA=$1#" -e "s#^WANT=.*#WANT=$2#" > "$T/refresh.sh"; try bash "$T/refresh.sh"; }
refused() { [ "$rc" != 0 ] && grep -q "NOT REFRESHED" <<<"$out" && bin_is "$OLD_UPD" && [ ! -e "$BIN.new" ] && [ -z "$(ls -A "$T/root")" ]; }
if [ "$(id -u)" = 0 ]; then
  local_paths < "$T/refresh.txt" > "$T/refresh.sh"; try bash "$T/refresh.sh"
  check "refresh: as printed, with nothing filled in: refused" refused
  refresh "$D" "${want/[0-9]/a}"; check "refresh: another SHA-256: refused, old updater in place" refused
  refresh "$C" "$want"; check "refresh: no such file at that commit: refused" refused
  echo 'if then (' > "$R/bad.sh"; mkdir -p "$R/$E/infra"; mv "$R/bad.sh" "$R/$E/infra/tiletrigger-update.sh"
  refresh "$E" "$(sha256sum < "$R/$E/infra/tiletrigger-update.sh" | cut -d' ' -f1)"; check "refresh: not a valid script: refused" refused
  ( flock -n 9; sleep 4 ) 9> "$T/site/state/lock" & sleep 0.5
  refresh "$D" "$want"; check "refresh: while an update runs: refused" refused
  sleep 4
  refresh "$D" "$want"
  check "refresh: the new updater in place, 0755 root, old one kept, digest and status printed" \
    '[ $rc = 0 ] && bin_is "$ROOT/infra/tiletrigger-update.sh" && [ "$(stat -c "%a %U:%G" "$BIN")" = "755 root:root" ] && cmp -s "$T/root/tiletrigger-update.before-refresh" "$OLD_UPD" && grep -q "now:    $want" <<<"$out" && grep -q "^updater:  revision 3" <<<"$out"'
  check "refresh: no site installed, hub not restarted" '[ "$(cur)" = "$was" ] && [ "$(restarts)" = "$n" ] && [ "$(cat "$T/hub.pid")" = "$pid" ]'
  refresh "$D" "$want"; check "refresh again: nothing changes, the kept copy is still the old updater" '[ $rc = 0 ] && cmp -s "$T/root/tiletrigger-update.before-refresh" "$OLD_UPD"'
  local_paths < "$T/undo.txt" | sed 's/^sudo //' > "$T/undo.sh"; try bash "$T/undo.sh"
  check "undo: the old updater is back" '[ $rc = 0 ] && bin_is "$OLD_UPD" && [ "$(stat -c %a "$BIN")" = 755 ]'
  refresh "$D" "$want"
else
  echo "  SKIPPED: the refresh block needs root"; cp "$ROOT/infra/tiletrigger-update.sh" "$BIN"
fi
[ -z "${TT_TEST_UPDATER:-}" ] || BIN="$UPD" # from here on, the one under test

echo "== the refreshed updater: the large site, the next update, back again"
try "${big_env[@]}" "$BIN" --sha "$P"
check "the same archive installs" '[ $rc = 0 ] && [ "$(cur)" = "$P" ] && curl -fsS "http://127.0.0.1:$HUB_PORT/" | cmp -s - "$T/site/releases/$P/site/index.html"'
[ -z "${TT_TEST_REAL:-}" ] || check "its real signature was verified" 'grep -q "Sigstore attestation verified" <<<"$out"'
check "that commit has the 1 GiB updater: it isn't taken" 'grep -q "kept this updater" <<<"$out" && ! bin_is "$OLD_UPD"'
pointer "$D"; try "$BIN"; check "the next normal update" '[ $rc = 0 ] && [ "$(cur)" = "$D" ] && [ "$(served)" = D ]'
try "$BIN" --rollback; check "--rollback to the large site" '[ $rc = 0 ] && [ "$(cur)" = "$P" ]'
check "after the rollback still the 1.5 GiB updater" '! bin_is "$OLD_UPD"'
try "$BIN" --sha "$D"
cp "$ROOT/infra/tiletrigger-update.sh" "$T/new-bin"; TT_UPDATER_BIN="$T/new-bin" "$OLD_UPD" --sha "$Q" >/dev/null 2>&1
check "(what the revision is for: a 1 GiB updater installing an older commit does put the 1 GiB one back)" 'cmp -s "$T/new-bin" "$OLD_UPD"'
"$UPD" --sha "$D" >/dev/null 2>&1

echo "== refused downloads (D stays, nothing left behind)"
fake() { # sha size-in-json file-size: a published build with a sparse archive of zeros
  local b="$W/download/main-latest/tiletrigger-client-$1"
  rm -f "$b".*; truncate -s "$3" "$b.tar.gz"; printf '{"sha":"%s","size":%s}\n' "$1" "$2" > "$b.json"
  (cd "$(dirname "$b")" && { printf '%064d  %s\n' 0 "$(basename "$b").tar.gz"; sha256sum "$(basename "$b").json"; } > "$b.sha256")
}
X=1111111111111111111111111111111111111111
same() { [ "$(cur)" = "$D" ] && [ "$(served)" = D ] && [ "$(stages "$T/site")" = 0 ] && [ ! -e "$T/site/releases/$X" ]; }
fake $X $((LIMIT + 1)) $((LIMIT + 1)); h=$(web_hits "$X.tar.gz"); try "$BIN" --sha $X
check "over 1.5 GiB by its build.json: refused before downloading, clearly" '[ $rc = 1 ] && grep -q "too large for this updater: $((LIMIT + 1)) bytes; the limit is $LIMIT" <<<"$out" && [ "$(web_hits "$X.tar.gz")" = "$h" ] && quiet "$out" && same'
fake $X 1000 $((LIMIT + 1)); try "$BIN" --sha $X
check "over 1.5 GiB with a build.json that says 1000 bytes: refused by curl, clearly" '[ $rc = 1 ] && grep -q "too large for this updater: more than $LIMIT" <<<"$out" && quiet "$out" && same'
base="http://127.0.0.1:$WEB_PORT"
fake $X 200000000 1000
TT_RELEASE_BASE="$base/broken" try "$BIN" --sha $X
check "a transfer that breaks: says so, the site keeps running" '[ $rc = 1 ] && grep -q "the connection broke" <<<"$out" && grep -q "keeps running ${D:0:12}" <<<"$out" && quiet "$out" && same'
( SECONDS=0; TT_SITE_ROOT="$T/site-stall" TT_RELEASE_BASE="$base/stall" "$BIN" --sha $X > "$T/stall.log" 2>&1; echo $? > "$T/stall.rc"; echo "(after $SECONDS s)" >> "$T/stall.log" ) & STALL=$!
TT_RELEASE_BASE="$base/http500" try "$BIN" --sha $X
check "HTTP 500: says so" '[ $rc = 1 ] && grep -q "HTTP 500" <<<"$out" && quiet "$out" && same'
TT_RELEASE_BASE="http://127.0.0.1:9" try "$BIN" --sha $X
check "no server: a network message, not \"no build published\"" '[ $rc = 1 ] && grep -q "network or server trouble" <<<"$out" && ! grep -q "no CI build" <<<"$out" && same'
TT_RELEASE_BASE="$base/slow" "$BIN" --sha $X > /dev/null 2>&1 & slow=$!; sleep 3; mid=$(stages "$T/site"); kill -TERM "$slow"; wait "$slow"; sleep 1
check "stopped in the middle of a download: its partial files go, its transfer ends, the lock is free" '[ "$mid" = 1 ] && same && ! pgrep -f "$T/site/.stage" >/dev/null && flock -n "$T/site/state/lock" true'
pkill -f "$T/site/.stage" # (an updater before revision 2 leaves its curl running)
mkdir -p "$T/site/.stage-dead01"; echo x > "$T/site/.stage-dead01/part"; TT_RELEASE_BASE="$base/http500" "$BIN" --sha $X >/dev/null 2>&1
check "a killed run's leftovers go with the next run" same
b="$W/download/main-latest/tiletrigger-client-$X"; mkdir -p "$T/cut"; echo '<p>cut</p>' > "$T/cut/a"; cp "$T/cut/a" "$T/cut/index.html"; head -c 3000000 /dev/urandom > "$T/cut/z.bin"
tar --sort=name --owner=0 --group=0 -C "$T/cut" -czf - ./index.html ./z.bin | head -c 2000000 > "$b.tar.gz"
printf '{"sha":"%s","size":2000000}\n' $X > "$b.json"; (cd "$(dirname "$b")" && sha256sum "$(basename "$b").tar.gz" "$(basename "$b").json" > "$b.sha256")
"$BIN" --sha $X > "$T/cut.log" 2>&1; rc=$?; out=$(cat "$T/cut.log")
check "a cut-off archive whose sums match: refused as unreadable" '[ $rc = 1 ] && grep -q "couldn.t read" <<<"$out" && same'

echo "== too little disk"
disk() { # name MB: a small disk with a running and a kept build on it
  mkdir -p "$T/disk-$1" && mount -t tmpfs -o "size=$2m" tmpfs "$T/disk-$1" 2>/dev/null || return 1
  mkdir -p "$T/disk-$1/state" "$T/disk-$1/releases/$A/site" "$T/disk-$1/releases/$B/site"; echo a > "$T/disk-$1/releases/$A/site/index.html"; echo b > "$T/disk-$1/releases/$B/site/index.html"
  printf 't %s x\nt %s x\n' "$A" "$B" > "$T/disk-$1/state/history"; ln -s "releases/$B" "$T/disk-$1/current"
}
kept() { [ -f "$T/disk-$1/releases/$A/site/index.html" ] && [ "$(readlink "$T/disk-$1/current")" = "releases/$B" ] && [ -f "$T/disk-$1/current/site/index.html" ] && [ "$(stages "$T/disk-$1")" = 0 ]; }
if [ "$(id -u)" = 0 ] && disk small 300; then
  fake $X 500000000 500000000; h=$(web_hits "$X.tar.gz"); TT_SITE_ROOT="$T/disk-small" try "$BIN" --sha $X
  check "refused before downloading: needed, free, what to do; both kept builds still there" '[ $rc = 1 ] && grep -q "not enough disk space" <<<"$out" && grep -q "1786870912 bytes" <<<"$out" && grep -q "is free" <<<"$out" && grep -q "journalctl --vacuum" <<<"$out" && [ "$(web_hits "$X.tar.gz")" = "$h" ] && quiet "$out" && kept small'
  disk full 700; fake $X 1000 $GIB; TT_SITE_ROOT="$T/disk-full" try "$BIN" --sha $X
  check "the disk fills during the download (build.json understated it): says so" '[ $rc = 1 ] && grep -q "the disk is full" <<<"$out" && quiet "$out" && kept full'
  disk bomb 700; rm -rf "$T/cut"; mkdir -p "$T/cut"; echo '<p>x</p>' > "$T/cut/index.html"; truncate -s 400M "$T/cut/zeros.bin"
  tar --owner=0 --group=0 -C "$T/cut" -czf "$b.tar.gz" .; printf '{"sha":"%s","size":%s}\n' $X "$(stat -c %s "$b.tar.gz")" > "$b.json"; (cd "$(dirname "$b")" && sha256sum "$(basename "$b").tar.gz" "$(basename "$b").json" > "$b.sha256")
  TT_SITE_ROOT="$T/disk-bomb" try "$BIN" --sha $X
  check "a small archive that unpacks to more than there is room for: refused before unpacking" '[ $rc = 1 ] && grep -q "unpacking this build.*needs" <<<"$out" && kept bomb'
else
  echo "  SKIPPED: small disks need root and mount"
fi
wait "$STALL"; sed 's/^/    /' "$T/stall.log" | cut -c1-400
check "a stalled transfer is given up, clearly" '[ "$(cat "$T/stall.rc")" = 1 ] && grep -q "stalled or took too long" "$T/stall.log" && [ "$(stages "$T/site-stall")" = 0 ]'
check "D still runs, never restarted by any of this" same

"$UPD" --status | sed 's/^/    /'

echo
echo "passed $PASS, failed $FAIL"
stop
[ "$FAIL" = 0 ] && rm -rf "$T"
[ "$FAIL" = 0 ]
