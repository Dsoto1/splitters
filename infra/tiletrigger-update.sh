#!/usr/bin/env bash
# Tile Trigger box updater, installed as /usr/local/bin/tiletrigger-update by infra/host-setup.sh.
# The box never builds the site: it downloads the build CI produced for the exact commit, checks it, and
# switches to it in seconds. The hub runs from source (git) at the same commit.
#
#   sudo tiletrigger-update                    latest green build of main (release main-latest)
#   sudo tiletrigger-update --release v0.3.0   a release
#   sudo tiletrigger-update --channel stable   the newest release (vX.Y.Z)
#   sudo tiletrigger-update --sha <commit>     a commit CI published (main-latest, or check-builds)
#   sudo tiletrigger-update --branch check/x   the head of a check branch (its green CI build; testing)
#   sudo tiletrigger-update --rollback         back to the build before this one (kept on disk: instant)
#   sudo tiletrigger-update --status           what runs now, what is kept, the timer
#   sudo tiletrigger-update --verify           reads every kept build again and says if a file is damaged
#   tiletrigger-update --auto                  for the timer: update when main-latest names a new commit
#
#   --build-here    no CI build: build the site on this box (slow: ~5 min at full CPU and ~1.5 GB of memory on
#                   the 2 GB box; it drains the CPU burst credits). Never done without this flag.
#   --force         install even when it is already the current build (or one rolled back from)
#   --no-provenance skip the build-provenance check (emergencies only; the SHA-256 check still runs)
#
# Each update: resolve the commit → download its manifest (every pack and file of the site with its SHA-256) and check
# the manifest's Sigstore build-provenance attestation (made by this repository's CI workflow on main, a v* tag or,
# with --branch, a check/** branch, for this commit) → download only the packs with files no kept build has → build
# releases/<sha>/site from them and the kept builds' files (hard links), every file checked (a commit without a
# manifest: the whole tiletrigger-client-<sha>.tar.gz, checked and unpacked) → git reset the hub's code to <sha> (production dependencies only when
# they changed) → switch the `current` link → restart the hub only if its code changed → health check
# (hub, page, an asset) → on failure, switch the link and the code back. The last KEEP builds stay on disk.
# Too little disk space, a build over ARCHIVE_LIMIT or a failed transfer: refused, the running site untouched.
# Settings: /etc/tiletrigger-update.conf (written by host-setup.sh); TT_* variables override (tests).
set -euo pipefail
umask 022

CONF="${TT_CONF:-/etc/tiletrigger-update.conf}"
# shellcheck disable=SC1090
[ -r "$CONF" ] && . "$CONF"
APP="${TT_APP:-${APP:-/opt/tiletrigger}}"
SITE_ROOT="${TT_SITE_ROOT:-${SITE_ROOT:-/opt/tiletrigger-site}}"
REPO="${TT_REPO:-${REPO:-https://github.com/Dsoto1/splitters.git}}"
SLUG="${TT_SLUG:-${SLUG:-$(sed -E 's#^(https://|git@)github\.com[:/]##; s#\.git$##' <<<"$REPO")}}"
RELEASE_BASE="${TT_RELEASE_BASE:-${RELEASE_BASE:-https://github.com/$SLUG/releases}}"
AUTO_CHANNEL="${TT_AUTO_CHANNEL:-${AUTO_CHANNEL:-main}}"
HEALTH_URL="${TT_HEALTH_URL:-${HEALTH_URL:-http://127.0.0.1:8080}}"
HEALTH_TIMEOUT="${TT_HEALTH_TIMEOUT:-${HEALTH_TIMEOUT:-45}}"
KEEP="${TT_KEEP:-${KEEP:-3}}"
APP_USER="${TT_APP_USER-${APP_USER-tiletrigger}}"
HUB_SERVICE="${TT_HUB_SERVICE:-${HUB_SERVICE:-tiletrigger-hub}}"
SYSTEMCTL="${TT_SYSTEMCTL:-${SYSTEMCTL:-systemctl}}"
PNPM="${TT_PNPM:-${PNPM:-corepack pnpm}}"
PROVENANCE="${TT_PROVENANCE:-${PROVENANCE:-required}}"
COSIGN_DIR="${TT_COSIGN_DIR:-${COSIGN_DIR:-/usr/local/lib/tiletrigger}}"
SIGSTORE_TRUSTED_ROOT="${TT_SIGSTORE_TRUSTED_ROOT:-${SIGSTORE_TRUSTED_ROOT:-}}"
UPDATER_BIN="${TT_UPDATER_BIN:-${UPDATER_BIN:-/usr/local/bin/tiletrigger-update}}"
# cosign (Sigstore's verifier), pinned: version and the SHA-256 of its release binary per architecture.
COSIGN_VERSION=v3.0.2
cosign_sha256() {
  case "$1" in
    amd64) echo 46dbdcb5467a3dfec2526923d0b3365e40c8d9dc00ec23d5aca3437449e8cbfd ;;
    arm64) echo 17fd784737ca54d7d8a343c82da6c5d6dbdee971e66644d923d1b057fb97d7ed ;;
  esac
}
# This updater's revision. After an install the box takes the updater of the commit it installed, but never one of a
# lower revision (self_update): an older build or a rollback must not bring an old limit back. Raise it with any change
# here that a rollback must not undo. (Updaters without the line count as 1: they took 1 GiB.)
UPDATER_REV=3
# The largest site archive this box takes: 1.5 GiB. tools/ci/client-release.sh (BOX_LIMIT) must never publish more.
ARCHIVE_LIMIT=1610612736
# The small files beside it (build.json, sums, attestation: a few KB each).
META_LIMIT=1048576
MANIFEST_LIMIT=8388608
# Disk space left alone by an update: the hub's state, logs, git and dependencies, cosign (156 MB).
DISK_RESERVE=536870912
# What the hub runs (a change here restarts it) and what its dependencies are installed from.
HUB_PATHS=(packages/server packages/shared maps package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc)
DEP_FILES=(package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc packages/server/package.json packages/shared/package.json)

STATE="$SITE_ROOT/state"
RELEASES="$SITE_ROOT/releases"
CURRENT="$SITE_ROOT/current"

say() { printf '== %s\n' "$*"; }
note() { printf '   %s\n' "$*"; }
die() { printf 'tiletrigger-update: %s\n' "$*" >&2; exit 1; }
usage() { sed -n '2,29p' "$0"; exit "${1:-0}"; }

MODE=channel CHANNEL='' RELEASE='' WANT_SHA='' BRANCH='' BUILD_HERE=0 FORCE=0 AUTO=0
while [ $# -gt 0 ]; do
  case "$1" in
    --channel) CHANNEL="${2:?}"; MODE=channel; shift ;;
    --release) RELEASE="${2:?}"; MODE=release; shift ;;
    --sha|--ref) WANT_SHA="${2:?}"; MODE=sha; shift ;;
    --branch) BRANCH="${2:?}"; MODE=branch; shift ;;
    --rollback) MODE=rollback; if [[ "${2:-}" =~ ^[0-9a-f]{7,40}$ ]]; then WANT_SHA="$2"; shift; fi ;;
    --status) MODE=status ;;
    --verify) MODE=verify ;;
    --auto) AUTO=1; MODE=channel; CHANNEL="$AUTO_CHANNEL" ;;
    --build-here) BUILD_HERE=1 ;;
    --force) FORCE=1 ;;
    --no-provenance) PROVENANCE=off ;;
    -h|--help) usage 0 ;;
    *) printf 'unknown option %s\n\n' "$1" >&2; usage 2 ;;
  esac
  shift
done
CHANNEL="${CHANNEL:-main}"
case "$CHANNEL" in main|stable) ;; *) die "--channel must be main or stable" ;; esac
[ -z "$RELEASE" ] || [[ "$RELEASE" =~ ^v[0-9]+\.[0-9]+\.[0-9]+([.-][0-9A-Za-z.-]+)?$ ]] || die "--release takes a version tag (vX.Y.Z)"
[ -z "$BRANCH" ] || [[ "$BRANCH" =~ ^[A-Za-z0-9._/-]+$ ]] || die "bad branch name"
case "$PROVENANCE" in required|off) ;; *) die "PROVENANCE must be required or off" ;; esac

# ------------------------------------------------------------------ helpers
as_app() { # run a command as the hub's user (owner of the checkout), in the checkout
  if [ -n "$APP_USER" ] && [ "$(id -un)" != "$APP_USER" ]; then
    # shellcheck disable=SC2016 # expanded by that shell
    sudo -u "$APP_USER" -H env COREPACK_ENABLE_DOWNLOAD_PROMPT=0 sh -c 'cd "$0" && exec "$@"' "$APP" "$@"
  else
    (cd "$APP" && env COREPACK_ENABLE_DOWNLOAD_PROMPT=0 "$@")
  fi
}
git_app() { as_app git -C "$APP" "$@"; }
pnpm_app() { local p; read -ra p <<<"$PNPM"; as_app "${p[@]}" --dir "$APP" "$@"; }

human() { numfmt --to=iec-i --suffix=B --format=%.2f "$1"; }
running_note() { if [ -L "$CURRENT" ]; then echo "Nothing was changed: the site keeps running ${CUR:0:12}."; else echo "Nothing was installed."; fi; }

STAGE='' TRANSFER='' FETCH_LOG=''
cleanup() { # on every way out: an unfinished transfer ends with this run (left alone it would go on, holding the lock)
  if [ -n "$TRANSFER" ]; then kill "$TRANSFER" 2>/dev/null || true; wait "$TRANSFER" 2>/dev/null || true; fi
  if [ -n "$FETCH_LOG" ]; then rm -f "$FETCH_LOG" "$FETCH_LOG.http"; fi
  if [ -n "$STAGE" ]; then rm -rf "$STAGE"; fi
}
fetch() { # url out limit seconds: 0 or 1, with curl's exit code in FETCH_RC, the HTTP status in FETCH_HTTP, its words in FETCH_ERR
  # The release host is HTTPS (redirects too); a plain-http base is the local dry run. A transfer under 50 kB/s for a
  # minute counts as stalled (four tries, so about 4 minutes in all); `seconds` bounds one that is only slow. A failed one leaves no file behind.
  local proto=(--proto '=https' --proto-redir '=https')
  case "$RELEASE_BASE" in http://*) proto=() ;; esac
  FETCH_LOG="$(mktemp)" || die "couldn't make a temporary file (is the disk full? df -h /)"
  FETCH_RC=0
  # In the background and waited for, so a signal ends this run at once and cleanup can end the transfer.
  curl -fsSL "${proto[@]}" --retry 3 --retry-delay 2 --retry-max-time 300 --connect-timeout 10 --max-time "$4" \
    --speed-limit 50000 --speed-time 60 --max-filesize "$3" -w '%{http_code}' -o "$2" "$1" >"$FETCH_LOG.http" 2>"$FETCH_LOG" &
  TRANSFER=$!
  wait "$TRANSFER" || FETCH_RC=$?
  TRANSFER=''
  FETCH_HTTP="$(cat "$FETCH_LOG.http")"; FETCH_ERR="$(tail -n 1 "$FETCH_LOG")"
  rm -f "$FETCH_LOG" "$FETCH_LOG.http"; FETCH_LOG=''
  # curl can't always tell the size beforehand: look at what arrived too.
  if [ "$FETCH_RC" = 0 ] && [ "$(stat -c %s "$2" 2>/dev/null || echo 0)" -gt "$3" ]; then FETCH_RC=63; fi
  [ "$FETCH_RC" = 0 ] || { rm -f "$2"; return 1; }
}
fetch_failed() { # what limit: stop, saying why the last fetch failed
  local why
  case "$FETCH_RC" in
    63) die "$(too_large "$1" "more than $2 bytes" "$2")" ;;
    23) why="it couldn't be written: the disk is full or not writable ($(human "$(free_bytes)") free on $SITE_ROOT; df -h shows it)" ;;
    28) why="it stalled or took too long (time-out). Try again; if it happens again, check the box's network" ;;
    22) why="the server answered HTTP ${FETCH_HTTP:-?}. Try again in a few minutes" ;;
    18|52|55|56|92) why="the connection broke before the end (curl error $FETCH_RC). Try again" ;;
    *) why="network or server trouble (curl error $FETCH_RC). Try again" ;;
  esac
  die "downloading $1 failed: $why. $(running_note)${FETCH_ERR:+ [$FETCH_ERR]}"
}
too_large() { # what size limit
  echo "$1 is too large for this updater: $2; the limit is $3 bytes ($(human "$3")). Trying again won't help: it takes a smaller build, or a newer updater (docs/HOSTING.md, \"The package's size\"). $(running_note)"
}
free_bytes() { df -B1 --output=avail "$SITE_ROOT" 2>/dev/null | tail -n 1 | tr -dc 0-9; }
need_room() { # bytes what-for: stop before anything is touched when the disk can't hold it. Kept builds are never deleted for it.
  local free; free="$(free_bytes)"
  [[ "$free" =~ ^[0-9]+$ ]] || die "couldn't tell how much disk space is free on $SITE_ROOT. $(running_note)"
  [ "$free" -lt "$1" ] || return 0
  die "not enough disk space on $SITE_ROOT: $2 needs $(human "$1") ($1 bytes), $(human "$free") ($free bytes) is free. $(running_note) The builds kept for rollback were left alone. To make room: 'sudo apt-get clean' and 'sudo journalctl --vacuum-size=100M'; 'df -h /' shows the disk. Then run this again."
}
asset_url() { # release name
  if [ "$1" = latest ]; then echo "$RELEASE_BASE/latest/download/$2"; else echo "$RELEASE_BASE/download/$1/$2"; fi
}
json_get() { python3 -I -c 'import json,sys; v=json.load(open(sys.argv[1])).get(sys.argv[2]); print("" if v is None else v)' "$1" "$2"; }

current_sha() { if [ -L "$CURRENT" ]; then basename "$(readlink "$CURRENT")"; fi; }
deps_hash() {
  local f
  for f in "${DEP_FILES[@]}"; do
    echo "== $f"
    if [ -f "$APP/$f" ]; then cat "$APP/$f"; fi
  done | sha256sum | cut -d' ' -f1
}

health() { # sha: the hub answers, serves this build's page, and one of its scripts
  local dir="$RELEASES/$1/site" deadline=$((SECONDS + HEALTH_TIMEOUT)) page asset
  page="$(mktemp)"
  asset="$(grep -o 'src="/assets/[^"]*\.js"' "$dir/index.html" | head -1 | sed 's/^src="//; s/"$//')" || true
  while :; do
    if curl -fsS --max-time 5 "$HEALTH_URL/lobby/health" >/dev/null 2>&1 \
      && curl -fsS --max-time 10 -o "$page" "$HEALTH_URL/" 2>/dev/null && cmp -s "$page" "$dir/index.html" \
      && { [ -z "$asset" ] || curl -fsS --max-time 10 -o /dev/null "$HEALTH_URL$asset" 2>/dev/null; }; then
      rm -f "$page"; return 0
    fi
    if [ "$SECONDS" -ge "$deadline" ]; then rm -f "$page"; return 1; fi
    sleep 1
  done
}

hub_active() { "$SYSTEMCTL" is-active --quiet "$HUB_SERVICE"; }
restart_hub() { "$SYSTEMCTL" daemon-reload 9>&- 2>/dev/null || true; "$SYSTEMCTL" restart "$HUB_SERVICE" 9>&-; echo "$1" > "$STATE/hub.sha"; } # reload units first (a changed unit file would otherwise restart with the old one); the lock stays with this run

hub_code_changed() { # new sha: does the hub's code differ from what it runs now?
  local running; running="$(cat "$STATE/hub.sha" 2>/dev/null || true)"
  [ -n "$running" ] || return 0
  [ "$running" = "$1" ] && return 1
  ! git_app diff --quiet "$running" "$1" -- "${HUB_PATHS[@]}" 2>/dev/null
}

install_deps() { # production dependencies of the hub, only when they changed (or the last install was a full one)
  local want; want="prod $(deps_hash)"
  if [ "$(cat "$STATE/deps" 2>/dev/null || true)" = "$want" ] && [ -d "$APP/node_modules" ]; then return 0; fi
  if [ "$(cut -d' ' -f1 "$STATE/deps" 2>/dev/null || true)" != prod ]; then
    # Left over from a full install (on-box builds): start clean so only what the hub needs stays.
    as_app rm -rf "$APP/node_modules" "$APP/packages/server/node_modules" "$APP/packages/shared/node_modules" "$APP/packages/client/node_modules"
  fi
  note "installing the hub's production dependencies"
  pnpm_app install --frozen-lockfile --prod --filter '@tiletrigger/server...' --config.confirmModulesPurge=false
  echo "$want" > "$STATE/deps"
}

fetch_commit() { # sha [branch]: make the commit present in the checkout
  git_app cat-file -e "$1^{commit}" 2>/dev/null && return 0
  git_app fetch -q origin "$1" 2>/dev/null && git_app cat-file -e "$1^{commit}" 2>/dev/null && return 0
  git_app fetch -q origin main ${2:+"$2"} --tags 2>/dev/null || true
  git_app cat-file -e "$1^{commit}" 2>/dev/null || die "commit $1 is not in $REPO"
}

ensure_cosign() {
  local arch bin want
  case "$(uname -m)" in x86_64) arch=amd64 ;; aarch64|arm64) arch=arm64 ;; *) die "no pinned cosign for $(uname -m)" ;; esac
  bin="$COSIGN_DIR/cosign-$COSIGN_VERSION"
  want="$(cosign_sha256 "$arch")"
  if [ -x "$bin" ] && [ "$(sha256sum "$bin" | cut -d' ' -f1)" = "$want" ]; then COSIGN="$bin"; return 0; fi
  note "installing cosign $COSIGN_VERSION (Sigstore's verifier)"
  mkdir -p "$COSIGN_DIR"
  curl -fsSL --proto '=https' --proto-redir '=https' --retry 3 --connect-timeout 10 --max-time 900 --speed-limit 50000 --speed-time 60 -o "$bin.part" \
    "https://github.com/sigstore/cosign/releases/download/$COSIGN_VERSION/cosign-linux-$arch" \
    || { rm -f "$bin.part"; die "downloading cosign (the signature verifier) failed. Try again. $(running_note)"; }
  [ "$(sha256sum "$bin.part" | cut -d' ' -f1)" = "$want" ] || { rm -f "$bin.part"; die "cosign download doesn't match its pinned SHA-256"; }
  chmod 755 "$bin.part" && mv "$bin.part" "$bin"
  COSIGN="$bin"
}

verify_provenance() { # dir sha check? file: the attestation was made by this repository's CI, for this commit, on an allowed ref
  local dir="$1" sha="$2" name="tiletrigger-client-$2" file="$4" refs='heads/main|tags/v[0-9]+\.[0-9]+\.[0-9]+.*'
  [ "$MODE" = branch ] || [ "${3:-}" = check ] && refs="$refs|heads/check/.+"
  [ -s "$dir/$name.sigstore.json" ] || die "no build-provenance attestation for $sha ($name.sigstore.json): refusing it (--no-provenance to skip, emergencies only)"
  ensure_cosign
  local slug_re="${SLUG//./\\.}"
  # cosign gets the archive's SHA-256, taken here from the file itself, not the file: handed the file it reads all of it
  # into memory (measured with v3.0.2: 2 GB for a 1 GiB archive, 3.4 GB for 1.5 GiB; this box has 2 GB), handed the
  # digest it needs 70 MB. The check is the same one: the signed statement must name this digest. It also means cosign's
  # own file size limit (COSIGN_MAX_ATTACHMENT_SIZE) doesn't come into it: ARCHIVE_LIMIT is the one limit.
  local digest; digest="$(sha256sum "$dir/$file" | cut -d' ' -f1)"
  [[ "$digest" =~ ^[0-9a-f]{64}$ ]] || die "couldn't read $file to check it. $(running_note)"
  local args=(verify-blob-attestation --new-bundle-format --bundle "$dir/$name.sigstore.json" --type slsaprovenance1
    --certificate-oidc-issuer https://token.actions.githubusercontent.com
    --certificate-identity-regexp "^https://github\\.com/$slug_re/\\.github/workflows/ci\\.yml@refs/($refs)\$"
    --certificate-github-workflow-repository "$SLUG" --certificate-github-workflow-sha "$sha")
  [ -n "$SIGSTORE_TRUSTED_ROOT" ] && args+=(--trusted-root "$SIGSTORE_TRUSTED_ROOT")
  # cosign keeps Sigstore's trust root (TUF) here, not in a home folder.
  if ! TUF_ROOT="$STATE/sigstore" HOME="$STATE" "$COSIGN" "${args[@]}" --digest "$digest" --digestAlg sha256 >"$dir/cosign.log" 2>&1; then
    sed 's/^/   cosign: /' "$dir/cosign.log" >&2
    die "build-provenance check failed for $sha: refusing it"
  fi
  note "provenance: built by $SLUG's CI workflow for commit ${sha:0:12} (Sigstore attestation verified)"
}

# ------------------------------------------------------------------ packs (docs/design/2026-12-29-site-packs.md)
# The part that reads and builds files, in Python (on the box already), kept in this one file so the updater always
# arrives whole. It believes only the manifest, whose signature was checked before.
packs_py() {
  python3 -I - "$@" <<'PY'
import gzip, hashlib, json, os, re, stat, sys, tarfile, zlib

def stop(why): sys.exit(f'tiletrigger-update: {why}')
def once(pairs):
    d = dict(pairs)
    if len(d) != len(pairs): stop('the manifest names something twice: refusing it')
    return d
def whole(v, top): return type(v) is int and 0 <= v <= top
HEX = re.compile(r'[0-9a-f]{64}\Z')

def load(path, sha=None):
    try:
        with gzip.open(path) as f: raw = f.read((64 << 20) + 1)
        m = json.loads(raw, object_pairs_hook=once) if len(raw) <= 64 << 20 else None
        packs, files = m['packs'], m['files']
        ok = m['format'] == 1 and (sha is None or m['sha'] == sha) and type(packs) is list and type(files) is dict
    except (OSError, EOFError, ValueError, KeyError, TypeError, zlib.error) as e: stop(f"the manifest can't be read ({type(e).__name__}): refusing it")
    if not ok: stop('the manifest is for another commit, or of a kind this updater does not know: refusing it')
    for p in packs:
        if type(p) is not dict or not HEX.match(str(p.get('sha256'))) or not whole(p.get('size'), 1 << 31): stop('the manifest has a bad pack: refusing it')
    folders, used = set(), set()
    for name, v in files.items():
        parts = name.split('/')
        if not name or len(name) > 400 or '\\' in name or not name.isprintable() or any(x in ('', '.', '..') for x in parts): stop(f'the manifest has a path outside the site: {name!r}: refusing it')
        if type(v) is not list or len(v) != 3 or not HEX.match(str(v[0])) or not whole(v[1], 1 << 31) or not whole(v[2], len(packs) - 1): stop(f'the manifest has a bad entry: {name!r}: refusing it')
        folders.update('/'.join(parts[:i]) for i in range(1, len(parts))); used.add(v[2])
    if folders & files.keys(): stop('the manifest has a file where a folder is: refusing it')
    if 'index.html' not in files: stop('the manifest has no index.html: refusing it')
    if len(used) != len(packs): stop('the manifest has an empty pack: refusing it')
    return m

def digest(path, size=None):
    """The SHA-256 of a plain file (of that size), or None."""
    try:
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW)
    except OSError: return None
    with open(fd, 'rb') as f:
        st = os.fstat(f.fileno())
        if not stat.S_ISREG(st.st_mode) or (size is not None and st.st_size != size): return None
        h = hashlib.sha256()
        try:
            while b := f.read(1 << 20): h.update(b)
        except OSError: return None # an unreadable disk block
    return h.hexdigest()

def tree(site):
    """Every path in a site folder that isn't a folder."""
    out = set()
    for at, dirs, files in os.walk(site):
        for n in files + [d for d in dirs if os.path.islink(os.path.join(at, d))]: out.add(os.path.relpath(os.path.join(at, n), site))
    return out

def damaged(site, files): return sorted(p for p, v in files.items() if digest(os.path.join(site, p), v[1]) != v[0])

def plan(manifest, sha, releases, cur, out):
    m = load(manifest, sha); files = m['files']
    if cur and os.path.exists(f'{releases}/{cur}/manifest.json.gz'):
        bad = damaged(f'{releases}/{cur}/site', load(f'{releases}/{cur}/manifest.json.gz', cur)['files'])
        if bad: print(f"   WARNING: {len(bad)} file(s) of the running build {cur[:12]} are damaged on this disk ({', '.join(bad[:3])}{', …' if len(bad) > 3 else ''}).\n   This update fetches fresh copies of what it needs. If it happens again, the disk may be failing.", file=sys.stderr)
    kept = [d for d in os.listdir(releases) if re.fullmatch(r'[0-9a-f]{40}', d) and os.path.isdir(f'{releases}/{d}/site')]
    kept.sort(key=lambda d: (d != cur, d))
    have = {p: d for p, v in files.items() for d in [next((d for d in kept if digest(f'{releases}/{d}/site/{p}', v[1]) == v[0]), None)] if d}
    need = sorted({v[2] for p, v in files.items() if p not in have})
    with open(out + '/plan.json', 'w') as f: json.dump({'have': have, 'need': need}, f)
    with open(out + '/packs', 'w') as f: f.writelines(f"{m['packs'][i]['sha256']} {m['packs'][i]['size']}\n" for i in need)
    print(sum(m['packs'][i]['size'] for i in need), sum(v[1] + 4096 for p, v in files.items() if p not in have), len(need), len(m['packs']), len(files) - len(have), len(files))

def build(manifest, sha, releases, out, packs):
    m = load(manifest, sha); files = m['files']
    with open(out + '/plan.json') as f: q = json.load(f)
    have, site = q['have'], out + '/site'
    os.mkdir(site)
    def place(p):
        os.makedirs(os.path.dirname(f'{site}/{p}'), exist_ok=True)
        return f'{site}/{p}'
    try:
        for i in q['need']:
            left = {p for p, v in files.items() if v[2] == i}
            with tarfile.open(f"{packs}/{m['packs'][i]['sha256']}", 'r|gz') as t:
                for e in t:
                    p = e.name[2:] if e.name.startswith('./') else e.name
                    if not e.isreg() or p not in left or e.size != files[p][1]: stop(f"a pack holds something its manifest doesn't list ({e.name!r}): refusing it")
                    left.remove(p)
                    if p in have: continue # a kept build's copy is linked below
                    src = t.extractfile(e)
                    with open(os.open(place(p), os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o444), 'wb') as f:
                        while b := src.read(1 << 20): f.write(b)
            if left: stop(f'a pack lacks {len(left)} of its files ({min(left)!r}): refusing it')
        for p, d in have.items(): os.link(f'{releases}/{d}/site/{p}', place(p), follow_symlinks=False)
        for p in files: os.chmod(f'{site}/{p}', 0o444)
    except (OSError, EOFError, tarfile.TarError, zlib.error) as e: stop(f'building the site failed: {e}')
    # The finished folder against the manifest: the same files, no more and no fewer, each read again.
    if tree(site) != files.keys(): stop("the built site isn't the manifest's: refusing it")
    bad = damaged(site, files)
    if bad: stop(f'{len(bad)} file(s) of the built site are damaged ({bad[0]}): refusing it. Run this again')
    info = {k: m.get(k) for k in ('name', 'sha', 'version', 'commitTime', 'builtAt', 'hub', 'run')}
    with open(out + '/build.json', 'w') as f: json.dump({**info, 'packs': len(m['packs']), 'files': len(files)}, f, indent=2)

def verify(releases):
    worst = 0
    for d in sorted(os.listdir(releases)):
        r = f'{releases}/{d}'
        if not os.path.isdir(r + '/site'): continue
        if not os.path.exists(r + '/manifest.json.gz'): print(f'  {d}  no list of its files (it came as one archive)'); continue
        files = load(r + '/manifest.json.gz', d)['files']
        bad, more = damaged(r + '/site', files), tree(r + '/site') - files.keys()
        worst |= bool(bad or more)
        print(f"  {d}  " + (f"DAMAGED: {len(bad)} file(s) differ or are missing, {len(more)} don't belong: {', '.join((bad + sorted(more))[:5])}" if bad or more else f'whole ({len(files)} files)'))
    sys.exit(1 if worst else 0)

def whole_build(releases, sha):
    """One kept build against its manifest; says what is wrong and exits 1."""
    if not os.path.exists(f'{releases}/{sha}/manifest.json.gz'): return
    files = load(f'{releases}/{sha}/manifest.json.gz', sha)['files']
    bad = sorted(damaged(f'{releases}/{sha}/site', files) + [p for p in tree(f'{releases}/{sha}/site') if p not in files])
    if bad: stop(f"the kept build {sha[:12]} is damaged on this disk: {len(bad)} file(s) ({', '.join(bad[:3])}{', …' if len(bad) > 3 else ''})")

def swap(a, b):
    """Two folders change places in one step (Linux renameat2, RENAME_EXCHANGE): the served one is never absent."""
    import ctypes
    if ctypes.CDLL(None, use_errno=True).renameat2(-100, a.encode(), -100, b.encode(), 2): sys.exit(1)

{'plan': plan, 'build': build, 'verify': verify, 'check': whole_build, 'swap': swap}[sys.argv[1]](*sys.argv[2:])
PY
}

download_packs() { # sha release: the site from its packs and the kept builds, into $STAGE (its manifest is there already)
  # Runs with `set -e` off, like download_build.
  local sha="$1" from="$2" name="tiletrigger-client-$1" sums hash size bytes room n all fresh total store got left=0 try d
  store="${STATE:?}/packs-${sha:?}"
  if ! fetch "$(asset_url "$from" "$name.sigstore.json")" "$STAGE/$name.sigstore.json" "$META_LIMIT" 120; then
    [ "$FETCH_HTTP" = 404 ] || fetch_failed "$name.sigstore.json" "$META_LIMIT"
  fi
  if [ "$PROVENANCE" = required ]; then verify_provenance "$STAGE" "$sha" "$( [ "$from" = check-builds ] && echo check )" "$name.manifest.json.gz"
  else note "WARNING: build-provenance check skipped (--no-provenance)"; fi
  sums="$(packs_py plan "$STAGE/$name.manifest.json.gz" "$sha" "$RELEASES" "$CUR" "$STAGE")" || die "couldn't work out what to download. $(running_note)"
  read -r bytes room n all fresh total <<<"$sums"
  # Verified packs of an update to this commit that didn't finish are used; another commit's go.
  for d in "${STATE:?}"/packs-*; do [ "$d" = "$store" ] || rm -rf "${d:?}"; done
  mkdir -p "$store" || die "couldn't make $store. $(running_note)"
  while read -r hash size; do
    if [ -f "$store/$hash" ] && [ "$(sha256sum < "$store/$hash" | cut -d' ' -f1)" = "$hash" ]; then left=$((left + 1)); bytes=$((bytes - size))
    else rm -f "${store:?}/${hash:?}"; fi
  done < "$STAGE/packs"
  need_room $((bytes + room + DISK_RESERVE)) "downloading and unpacking what changed beside the kept builds"
  note "$fresh of $total files changed: downloading $((n - left)) of $all packs, $(human "$bytes") (release $from)$( [ "$left" = 0 ] || echo "; $left are here from an unfinished update" )"
  while read -r hash size; do
    [ -f "$store/$hash" ] && continue
    for try in 1 2; do
      fetch "$(asset_url "$from" "tiletrigger-pack-$hash.tar.gz")" "$store/$hash.part" "$size" 2700 \
        || { note "the packs already here are kept: running this again goes on from them"; fetch_failed "a pack of the site (${hash:0:12})" "$size"; }
      got="$(sha256sum < "$store/$hash.part" | cut -d' ' -f1)"
      [ "$got" = "$hash" ] && break
      note "pack ${hash:0:12} came damaged (try $try of 2)"
      rm -f "${store:?}/${hash:?}.part"
    done
    [ "$got" = "$hash" ] || die "SHA-256 mismatch for pack ${hash:0:12}, twice: refusing it (download corrupted or tampered with). $(running_note)"
    mv "$store/$hash.part" "$store/$hash" || die "couldn't keep a pack. $(running_note)"
  done < "$STAGE/packs"
  packs_py build "$STAGE/$name.manifest.json.gz" "$sha" "$RELEASES" "$STAGE" "$store" || die "the site couldn't be built from its packs. $(running_note)"
  cp "$STAGE/$name.manifest.json.gz" "$STAGE/manifest.json.gz" || die "couldn't write the manifest. $(running_note)"
  note "every file checked: $fresh new, $((total - fresh)) shared with the kept builds"
}

# (Called with `||`, so `set -e` is off in here: every step that can fail says what happens then.)
download_build() { # sha release(s)...: fetch and check into $STAGE; prints nothing on a missing build
  local sha="$1" name="tiletrigger-client-$1" from='' rel size unpacked
  shift
  for rel in "$@"; do
    if fetch "$(asset_url "$rel" "$name.manifest.json.gz")" "$STAGE/$name.manifest.json.gz" "$MANIFEST_LIMIT" 120; then download_packs "$sha" "$rel"; return 0; fi
    [ "$FETCH_HTTP" = 404 ] || fetch_failed "$name.manifest.json.gz" "$MANIFEST_LIMIT"
  done
  # A commit from before the packs: the whole site as one archive.
  for rel in "$@"; do
    if fetch "$(asset_url "$rel" "$name.sha256")" "$STAGE/$name.sha256" "$META_LIMIT" 120; then from="$rel"; break; fi
    [ "$FETCH_HTTP" = 404 ] || fetch_failed "$name.sha256" "$META_LIMIT"
  done
  [ -n "$from" ] || return 1
  fetch "$(asset_url "$from" "$name.json")" "$STAGE/$name.json" "$META_LIMIT" 120 || fetch_failed "$name.json" "$META_LIMIT"
  if ! fetch "$(asset_url "$from" "$name.sigstore.json")" "$STAGE/$name.sigstore.json" "$META_LIMIT" 120; then
    [ "$FETCH_HTTP" = 404 ] || fetch_failed "$name.sigstore.json" "$META_LIMIT"
  fi
  # The size build.json claims only saves a pointless download: nothing has checked it yet, so curl holds the transfer
  # to ARCHIVE_LIMIT whatever it says, and the room to unpack is worked out again from the verified archive below.
  size="$(json_get "$STAGE/$name.json" size 2>/dev/null)"
  [[ "$size" =~ ^[1-9][0-9]{0,14}$ ]] || size="$ARCHIVE_LIMIT"
  [ "$size" -le "$ARCHIVE_LIMIT" ] || die "$(too_large "$name.tar.gz" "$size bytes" "$ARCHIVE_LIMIT")"
  # The archive and, beside it, the site it unpacks to (1.36 times its size in December 2026; 1.5 allowed for).
  need_room $((size + size * 3 / 2 + DISK_RESERVE)) "downloading and unpacking this build beside the kept ones"
  note "downloading $name.tar.gz ($(human "$size"), release $from)"
  fetch "$(asset_url "$from" "$name.tar.gz")" "$STAGE/$name.tar.gz" "$ARCHIVE_LIMIT" 2700 || fetch_failed "$name.tar.gz" "$ARCHIVE_LIMIT"
  # Only the two expected names, each with a 64-hex sum.
  grep -Evq "^[0-9a-f]{64}  $name\.(tar\.gz|json)\$" "$STAGE/$name.sha256" && die "unexpected lines in $name.sha256"
  [ "$(wc -l < "$STAGE/$name.sha256")" = 2 ] || die "$name.sha256 should list the tarball and build.json"
  (cd "$STAGE" && sha256sum --quiet --strict -c "$name.sha256") || die "SHA-256 mismatch for $name: refusing it (download corrupted or tampered with)"
  note "SHA-256 sums match"
  [ "$(json_get "$STAGE/$name.json" sha)" = "$sha" ] || die "$name.json is for another commit"
  if [ "$PROVENANCE" = required ]; then verify_provenance "$STAGE" "$sha" "$( [ "$from" = check-builds ] && echo check )" "$name.tar.gz"
  else note "WARNING: build-provenance check skipped (--no-provenance)"; fi
  # A site is files and folders only, all inside it.
  tar --numeric-owner -tvzf "$STAGE/$name.tar.gz" > "$STAGE/types" && tar -tzf "$STAGE/$name.tar.gz" > "$STAGE/names" \
    || die "couldn't read $name.tar.gz: refusing it. $(running_note)"
  # (grep reads the file itself: behind a pipe it stops at its first find, and pipefail could turn that into "none found".)
  if grep -qv '^[-d]' "$STAGE/types"; then die "$name.tar.gz holds links or special files: refusing it"; fi
  if grep -Eq '^/|(^|/)\.\.(/|$)' "$STAGE/names"; then die "$name.tar.gz has paths outside the site: refusing it"; fi
  unpacked="$(awk '{ n += $3 + 4096 } END { printf "%.0f", n }' "$STAGE/types")" # each file's last disk block
  need_room $((unpacked + DISK_RESERVE)) "unpacking this build beside the kept ones"
  mkdir -p "$STAGE/site"
  tar -xzf "$STAGE/$name.tar.gz" -C "$STAGE/site" --no-same-owner --no-same-permissions \
    || die "unpacking $name.tar.gz failed ($(human "$(free_bytes)") free on $SITE_ROOT). $(running_note)"
  [ -f "$STAGE/site/index.html" ] || die "$name.tar.gz has no index.html"
  cp "$STAGE/$name.json" "$STAGE/build.json" || die "couldn't write build.json. $(running_note)"
  rm -f "$STAGE/$name.tar.gz"
}

build_here() { # sha: the slow path, by request only
  local mem; mem="$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo 2>/dev/null || echo 0)"
  say "Building the site on this box (--build-here): several minutes at full CPU, ~1.5 GB of memory (${mem} MB here)"
  local swap; swap="$(awk '/SwapTotal/ {print int($2/1024)}' /proc/meminfo 2>/dev/null || echo 0)"
  [ $((mem + swap)) -ge 5000 ] || note "WARNING: ${mem} MB of memory + ${swap} MB of swap may not be enough (infra/deploy-multiplayer.sh --build-here grows the swap to 4 GB)"
  git_app reset -q --hard "$1"
  pnpm_app install --frozen-lockfile --config.confirmModulesPurge=false
  echo "full" > "$STATE/deps"
  local p; read -ra p <<<"$PNPM"
  as_app env VITE_HUB=self NODE_OPTIONS=--max-old-space-size=3072 "${p[@]}" --dir "$APP" build
  mkdir -p "$STAGE/site"
  cp -a "$APP/packages/client/dist/." "$STAGE/site/"
  printf '{"name":"tiletrigger-client","sha":"%s","builtOnBox":true,"builtAt":"%s"}\n' "$1" "$(date -u +%FT%TZ)" > "$STAGE/build.json"
}

no_build() { # sha where
  cat >&2 <<MSG
tiletrigger-update: no CI build of $1 is published ($2).
  The box doesn't build the site by itself (on a 2 GB box that takes ~5 minutes at full CPU and drains the
  CPU burst credits). Either:
    - wait for CI to go green and publish it (main: release main-latest; a check/** branch: check-builds),
    - deploy a build that exists: tiletrigger-update (latest main), --release vX.Y.Z, --rollback, or
    - build it here on purpose: tiletrigger-update ... --build-here
MSG
  exit 1
}

switch_to() { # sha: point `current` at releases/<sha> (atomic rename of a new link)
  ln -sfn "releases/$1" "$SITE_ROOT/current.new"
  mv -T "$SITE_ROOT/current.new" "$CURRENT"
}

prune() { # keep the KEEP most recently installed builds (and always the current one)
  local cur keep_list sha n=0
  cur="$(current_sha)"
  keep_list="$(tac "$STATE/history" 2>/dev/null | awk '{print $2}' | awk '!s[$0]++')"
  for sha in $keep_list; do
    [ -d "$RELEASES/$sha" ] || continue
    n=$((n + 1))
    if [ "$n" -gt "$KEEP" ] && [ "$sha" != "$cur" ]; then rm -rf "${RELEASES:?}/$sha"; note "removed old build ${sha:0:12}"; fi
  done
  # Builds no longer in the history, and unfinished downloads.
  for d in "$RELEASES"/*; do
    [ -d "$d" ] || continue
    sha="$(basename "$d")"
    grep -q " $sha " "$STATE/history" 2>/dev/null || [ "$sha" = "$cur" ] || rm -rf "$d"
  done
  rm -rf "${SITE_ROOT:?}"/.stage-* "${STATE:?}"/packs-*
}

self_update() { # the updater from the checkout (takes effect on the next run)
  local src="$APP/infra/tiletrigger-update.sh"
  [ -f "$src" ] && [ -w "$(dirname "$UPDATER_BIN")" ] || return 0
  cmp -s "$src" "$UPDATER_BIN" 2>/dev/null && return 0
  local rev; rev="$(sed -n 's/^UPDATER_REV=\([0-9]\{1,6\}\)$/\1/p' "$src" | head -n 1)"
  if [ "${rev:-1}" -lt "$UPDATER_REV" ]; then
    note "kept this updater (revision $UPDATER_REV): the installed commit has an older one (revision ${rev:-1})"
    return 0
  fi
  install -m 755 "$src" "$UPDATER_BIN.new" && mv -f "$UPDATER_BIN.new" "$UPDATER_BIN" && note "updater updated from the checkout (next run)"
}

status() {
  local cur; cur="$(current_sha)"
  echo "site:     ${cur:-none}  $( [ -n "$cur" ] && python3 -I -c 'import json,sys; d=json.load(open(sys.argv[1])); print(d.get("version","?"), d.get("commitTime",""), "built on the box" if d.get("builtOnBox") else "CI build")' "$RELEASES/$cur/build.json" 2>/dev/null )"
  echo "hub code: $(cat "$STATE/hub.sha" 2>/dev/null || echo unknown)  ($("$SYSTEMCTL" is-active "$HUB_SERVICE" 2>/dev/null || true))"
  echo "checkout: $(git_app log -1 --format='%H %s' 2>/dev/null || echo none)"
  echo "kept:"
  for d in "$RELEASES"/*; do [ -d "$d" ] && echo "  $(basename "$d")$( [ -e "$d/withdrawn" ] && echo ' (rolled back from)')"; done
  echo "history (newest last):"; { tail -n 5 "$STATE/history" 2>/dev/null || true; } | sed 's/^/  /'
  local timer; timer="$("$SYSTEMCTL" is-enabled tiletrigger-update.timer 2>/dev/null || true)"
  echo "updater:  revision $UPDATER_REV, takes site archives up to $(human "$ARCHIVE_LIMIT"); $(human "$(free_bytes)") free on the disk"
  echo "auto-update timer: ${timer:-not installed} (systemctl enable --now tiletrigger-update.timer to turn it on)"
}

# ------------------------------------------------------------------ main
mkdir -p "$STATE" "$RELEASES"
[ "$MODE" = status ] && { status; exit 0; }
[ "$MODE" = verify ] && { packs_py verify "$RELEASES" && exit 0; echo "A damaged build: 'sudo tiletrigger-update --force --sha <its commit>' makes it again from good copies." >&2; exit 1; }
exec 9>"$STATE/lock"
flock -n 9 || die "another update is running"
trap cleanup EXIT

CUR="$(current_sha)"
SOURCE=''
SHA=''
case "$MODE" in
  rollback)
    if [ -n "$WANT_SHA" ]; then
      for d in "$RELEASES"/"$WANT_SHA"*; do [ -d "$d" ] && SHA="$(basename "$d")" && break; done
      [ -n "$SHA" ] || die "no kept build starts with $WANT_SHA (see --status)"
    else
      # The most recently installed build before this one that's still on disk and wasn't rolled back from.
      SHA="$(tac "$STATE/history" 2>/dev/null | awk '{print $2}' | awk '!s[$0]++' | while read -r s; do
        [ "$s" != "$CUR" ] && [ -d "$RELEASES/$s/site" ] && [ ! -e "$RELEASES/$s/withdrawn" ] && { echo "$s"; break; }; done)"
      [ -n "$SHA" ] || die "no earlier build kept on this box (see --status)"
    fi
    SOURCE=rollback
    ;;
  channel|release)
    if [ "$MODE" = release ]; then REL="$RELEASE"; elif [ "$CHANNEL" = stable ]; then REL=latest; else REL=main-latest; fi
    PTR="$(mktemp)"
    if ! fetch "$(asset_url "$REL" build.json)" "$PTR" "$META_LIMIT" 120; then
      [ "$FETCH_HTTP" = 404 ] || fetch_failed "build.json of release $REL" "$META_LIMIT"
      die "no build.json in release $REL at $RELEASE_BASE (nothing published yet?)"
    fi
    SHA="$(json_get "$PTR" sha)"; rm -f "$PTR"
    SOURCE="$REL"
    ;;
  sha)
    if [[ "$WANT_SHA" =~ ^[0-9a-f]{40}$ ]]; then SHA="$WANT_SHA"
    else SHA="$(git_app rev-parse --verify -q "$WANT_SHA^{commit}" 2>/dev/null || true)"; fi
    [[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || die "--sha takes a full commit SHA (or one this checkout knows)"
    SOURCE=sha
    ;;
  branch)
    SHA="$(git_app ls-remote origin "refs/heads/$BRANCH" | cut -f1)"
    [ -n "$SHA" ] || die "no branch $BRANCH in $REPO"
    SOURCE="branch $BRANCH"
    ;;
esac
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || die "could not tell which commit to install (got '$SHA')"

if [ "$SHA" = "$CUR" ] && [ "$FORCE" = 0 ] && [ ! -e "$RELEASES/$SHA/withdrawn" ]; then
  [ "$AUTO" = 1 ] || say "Already on ${SHA:0:12} ($SOURCE): nothing to do (--force to reinstall)"
  exit 0
fi
if [ "$AUTO" = 1 ] && [ -e "$RELEASES/$SHA/withdrawn" ] && [ "$FORCE" = 0 ]; then
  exit 0 # rolled back from on purpose: wait for a newer build
fi
[ "$AUTO" = 1 ] && say "New build on $CHANNEL: ${SHA:0:12}"
say "Installing ${SHA:0:12} ($SOURCE)"

# A kept build is read again before going back to it (a few seconds).
if [ "$MODE" = rollback ] && ! packs_py check "$RELEASES" "$SHA"; then
  [ "$FORCE" = 1 ] || die "not going back to it. $(running_note) Type one of these:
    sudo tiletrigger-update --force --sha $SHA   (makes that build again from good copies; needs the network)
    sudo tiletrigger-update --rollback <commit>   (another kept build: --status lists them, --verify checks them)
    sudo tiletrigger-update --rollback $SHA --force   (goes back to it damaged as it is)"
  note "going back to it all the same (--force)"
fi

# 1. The site build: kept on disk (rollback), downloaded and checked, or built here on request.
if [ "$MODE" != rollback ] && { [ ! -f "$RELEASES/$SHA/site/index.html" ] || [ "$FORCE" = 1 ]; }; then
  rm -rf "$SITE_ROOT"/.stage-* # an interrupted run's leftovers (this run holds the lock, so nobody uses them)
  STAGE="$(mktemp -d "$SITE_ROOT/.stage-XXXXXX")"
  chmod 755 "$STAGE"
  if [ "$BUILD_HERE" = 1 ]; then
    fetch_commit "$SHA" "${BRANCH:-}"
    build_here "$SHA"
  else
    case "$MODE" in
      release) rels=("$RELEASE") ;;
      channel) rels=("$REL") ;;
      branch) rels=(check-builds) ;;
      *) rels=(main-latest check-builds) ;;
    esac
    download_build "$SHA" "${rels[@]}" || no_build "$SHA" "looked in: ${rels[*]} at $RELEASE_BASE"
  fi
  # The finished build goes into its place in one step, written to the disk first: a build in releases/ is always whole,
  # however suddenly this run or the box stops.
  mkdir "$STAGE/release"
  mv "$STAGE/site" "$STAGE/build.json" "$STAGE/release/"
  if [ -f "$STAGE/manifest.json.gz" ]; then mv "$STAGE/manifest.json.gz" "$STAGE/release/"; fi
  sync -f "$STAGE/release"
  if [ ! -e "$RELEASES/$SHA" ]; then mv -T "$STAGE/release" "$RELEASES/$SHA"
  elif ! packs_py swap "$STAGE/release" "$RELEASES/$SHA"; then # (a filesystem without the exchange)
    mv -T "$RELEASES/$SHA" "$STAGE/before"; mv -T "$STAGE/release" "$RELEASES/$SHA"
  fi
fi
[ -f "$RELEASES/$SHA/site/index.html" ] || die "build ${SHA:0:12} is not on this box"
rm -f "$RELEASES/$SHA/withdrawn"

# 2. The hub's code at the same commit (and its production dependencies when they changed).
OLD_CODE="$(git_app rev-parse HEAD 2>/dev/null || true)"
fetch_commit "$SHA" "${BRANCH:-}"
git_app reset -q --hard "$SHA"
install_deps
RESTART=0 WHY=''
if ! hub_active; then RESTART=1 WHY="hub not running: starting it"
elif hub_code_changed "$SHA"; then RESTART=1 WHY="hub code changed: restarting the hub"; fi

# 3. Switch, restart the hub only if its code changed, check.
switch_to "$SHA"
if [ "$RESTART" = 1 ]; then note "$WHY"; restart_hub "$SHA"
else note "hub code unchanged: no restart (the hub serves the new build at once)"; echo "$SHA" > "$STATE/hub.sha"; fi

if health "$SHA"; then
  printf '%s %s %s\n' "$(date -u +%FT%TZ)" "$SHA" "${SOURCE// /:}" >> "$STATE/history"
  [ -n "$CUR" ] && [ "$MODE" = rollback ] && touch "$RELEASES/$CUR/withdrawn"
  say "Tile Trigger now runs ${SHA:0:12}: $(git_app log -1 --format='%s' 2>/dev/null | cut -c1-80)"
  prune
  self_update
  exit 0
fi

# 4. Failed: the build before, as it was.
printf 'tiletrigger-update: health check failed for %s (hub %s/lobby/health, the page, an asset): rolling back\n' "${SHA:0:12}" "$HEALTH_URL" >&2
touch "$RELEASES/$SHA/withdrawn"
if [ -n "$CUR" ] && [ -d "$RELEASES/$CUR/site" ]; then
  switch_to "$CUR"
  if [ -n "$OLD_CODE" ]; then git_app reset -q --hard "$OLD_CODE"; install_deps; fi
  if [ "$RESTART" = 1 ] || hub_code_changed "${OLD_CODE:-$CUR}" || ! hub_active; then restart_hub "${OLD_CODE:-$CUR}"; fi
  if health "$CUR"; then say "Rolled back to ${CUR:0:12}; it is healthy. Logs: journalctl -u $HUB_SERVICE -n 80"
  else say "Rolled back to ${CUR:0:12}, but it doesn't answer either. Logs: journalctl -u $HUB_SERVICE -n 80"; fi
else
  say "No earlier build to go back to. Logs: journalctl -u $HUB_SERVICE -n 80"
fi
exit 1
