#!/usr/bin/env bash
# The deployable site build: packaged once in CI, published to GitHub Releases, downloaded and verified by the
# Lightsail box (infra/tiletrigger-update.sh), which never builds it itself. docs/HOSTING.md, "Updates".
#
#   tools/ci/client-release.sh package <dist dir> <out dir>
#       A reproducible tarball of the built site (sorted names, fixed owner and modes, file times = the commit's
#       time, gzip without a name or time) and its metadata, all named after the commit:
#         tiletrigger-client-<sha>.tar.gz   the site (contents of packages/client/dist)
#         tiletrigger-client-<sha>.json     build.json: sha, version, times, Node/pnpm versions, CI run
#         tiletrigger-client-<sha>.sha256   SHA256SUMS of the two (sha256sum format)
#       SHA (default: git HEAD) names another commit (the local dry run).
#
#   tools/ci/client-release.sh publish <out dir>
#       In CI (GH_TOKEN, GITHUB_REPOSITORY, GITHUB_REF, GITHUB_SHA): uploads the files above plus
#       tiletrigger-client-<sha>.sigstore.json (the build-provenance attestation) to
#         refs/heads/main      the rolling prerelease `main-latest` (+ build.json and SHA256SUMS naming this commit)
#         refs/tags/vX.Y.Z     the release vX.Y.Z (notes: its CHANGELOG.md section; + build.json, SHA256SUMS)
#         refs/heads/check/*   the prerelease `check-builds` (deploy-multiplayer.sh --branch, for testing)
#       and drops the per-commit files of older commits (main-latest keeps KEEP_MAIN, check-builds KEEP_CHECK).
#       On main, a version (packages/client/package.json) with a CHANGELOG.md section and no release yet is
#       released too: vX.Y.Z is made from this build, its tag on this commit. Nobody tags by hand.
# shellcheck disable=SC2016 # backticks in release notes are Markdown
set -euo pipefail

die() { printf 'client-release: %s\n' "$*" >&2; exit 1; }
json_field() { node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))[process.argv[2]])' "$1" "$2"; }

# The largest tarball the live box takes: its updater downloads and verifies up to 1 GiB until the owner has it on
# revision 2 (infra/tiletrigger-update.sh, ARCHIVE_LIMIT: 1.5 GiB); only then may this go up, in a commit of its own
# (docs/HOSTING.md, "The package's size"). A larger one would publish and then fail on the box, so it fails here, on
# its check branch. On 2026-12-29 main's build was 216 KB over, and the page could not be updated.
BOX_LIMIT=1073741824
# From here on, a warning in the run: room for about two content landings.
ROOM_LIMIT=1047527424

package() {
  local limit="${CLIENT_SIZE_LIMIT:-$BOX_LIMIT}" dist="${1:?dist dir}" out="${2:?out dir}"
  [ -f "$dist/index.html" ] || die "$dist has no index.html (build the client first)"
  local sha="${SHA:-$(git rev-parse HEAD)}"
  [[ "$sha" =~ ^[0-9a-f]{40}$ ]] || die "not a full commit SHA: $sha"
  local epoch="${SOURCE_DATE_EPOCH:-$(git log -1 --format=%ct "$sha")}"
  local name="tiletrigger-client-$sha"
  mkdir -p "$out"
  # Same files, same bytes: names sorted, owner root, modes normalised, times = the commit's.
  tar --sort=name --format=gnu --owner=0 --group=0 --numeric-owner --mode='u=rwX,go=rX' --mtime="@$epoch" \
    -C "$dist" -cf - . | gzip -9 -n > "$out/$name.tar.gz"
  local size hash files
  size="$(stat -c %s "$out/$name.tar.gz")"
  if [ "$size" -gt "$limit" ]; then
    rm -f "$out/$name.tar.gz"
    die "the site packs to $size bytes, $((size - limit)) over the $limit the box's updater takes: ship less (docs/HOSTING.md, \"The package's size\")"
  fi
  if [ "$size" -gt "$ROOM_LIMIT" ]; then echo "::warning title=Site package nearly full::$size of $limit bytes; $((limit - size)) left before the box can't install it"; fi
  hash="$(sha256sum "$out/$name.tar.gz" | cut -d' ' -f1)"
  files="$(find "$dist" -type f | wc -l)"
  SHA_="$sha" EPOCH="$epoch" NAME="$name.tar.gz" SIZE="$size" HASH="$hash" FILES="$files" \
    VERSION="$(json_field packages/client/package.json version)" \
    PNPM_V="$(pnpm --version 2>/dev/null || echo unknown)" \
    node -e '
      const e = process.env;
      const run = e.GITHUB_RUN_ID ? `${e.GITHUB_SERVER_URL}/${e.GITHUB_REPOSITORY}/actions/runs/${e.GITHUB_RUN_ID}` : null;
      const out = {
        name: "tiletrigger-client", sha: e.SHA_, version: e.VERSION, ref: e.GITHUB_REF ?? null,
        commitTime: new Date(Number(e.EPOCH) * 1000).toISOString(), builtAt: new Date().toISOString(),
        node: process.version, pnpm: e.PNPM_V, hub: e.VITE_HUB ?? "", run,
        tarball: e.NAME, sha256: e.HASH, size: Number(e.SIZE), files: Number(e.FILES),
      };
      process.stdout.write(JSON.stringify(out, null, 2) + "\n");
    ' > "$out/$name.json"
  (cd "$out" && sha256sum "$name.tar.gz" "$name.json" > "$name.sha256")
  printf 'packaged %s (%s bytes, %s files, sha256 %s)\n' "$name.tar.gz" "$size" "$files" "$hash"
}

# ------------------------------------------------------------------ talking to GitHub
# GitHub answers HTTP 500 now and then. On 2026-12-31 it did so on one asset call, after `gh release upload --clobber`
# had deleted the old build.json (it deletes first, and gives up at once on a delete that fails): for an hour the box
# had no pointer. So: calls are tried again, a file already there whole isn't sent twice, and a file that others read is
# never deleted before its successor is up.
GH_TRIES="${GH_TRIES:-5}" # per call
GH_PAUSE="${GH_PAUSE:-5}" # seconds before the second try, twice as long before each one after it (at most 8 times)
GH_RETRIES="${GH_RETRIES:-14}" # for the whole publishing together: about 6 minutes at most, then it stops red
GH_SPENT="$(mktemp)"; trap 'rm -f "$GH_SPENT"' EXIT # a line per second try (a file: most calls run in subshells)

again() { # n: after the n-th failure of something: waits, or fails when enough was tried
  [ "$1" -lt "$GH_TRIES" ] && [ "$(wc -l < "$GH_SPENT")" -lt "$GH_RETRIES" ] || return 1
  echo >> "$GH_SPENT"
  sleep "$(awk -v p="$GH_PAUSE" -v n="$1" 'BEGIN { print p * 2 ^ (n > 4 ? 3 : n - 1) }')"
}

ghr() { # gh …, again when GitHub or the network fails; prints what the try that worked printed
  local n rc dir; dir="$(mktemp -d)"
  for ((n = 1; ; n++)); do
    rc=0; gh "$@" > "$dir/out" 2> "$dir/err" || rc=$?
    if [ "$rc" = 0 ]; then cat "$dir/out"; break; fi
    # An answer that won't change: not found, already exists, not allowed (but a rate limit passes).
    if { grep -qiE 'HTTP 4(0[0134]|22)|not found' "$dir/err" && ! grep -qi 'rate limit' "$dir/err"; } || ! again "$n"; then cat "$dir/err" >&2; break; fi
    echo "note: gh ${*:1:3} failed ($n), tried again: $(tail -n 1 "$dir/err")" >&2
  done
  rm -rf "${dir:?}"
  return "$rc"
}
release_id() { # tag: the release's id, nothing when there is none; fails when GitHub doesn't say
  local out
  if out="$(ghr api "repos/$GITHUB_REPOSITORY/releases/tags/$1" --jq .id 2>&1)"; then tail -n 1 <<<"$out"
  elif grep -qiE 'HTTP 404|not found' <<<"$out"; then return 0
  else printf '%s\n' "$out" >&2; return 1; fi
}
assets_of() { # release id: a line per asset: name, id, size, state, digest, created (tabs)
  local page out
  for ((page = 1; ; page++)); do
    out="$(ghr api "repos/$GITHUB_REPOSITORY/releases/$1/assets?per_page=100&page=$page" --jq '.[] | [.name, .id, .size, .state, .digest // "-", .created_at] | @tsv')" || return 1
    [ -z "$out" ] || printf '%s\n' "$out"
    [ "$(grep -c . <<<"$out")" = 100 ] || return 0
  done
}
asset_id() { awk -F'\t' -v n="$2" '$1 == n { print $2; exit }' <<<"$1"; } # list name
asset_text() { ghr api -H 'Accept: application/octet-stream' "repos/$GITHUB_REPOSITORY/releases/assets/$1"; } # id
rename_asset() { ghr api -X PATCH "repos/$GITHUB_REPOSITORY/releases/assets/$1" -f name="$2" >/dev/null; } # id name
delete_asset() { # id: gone is gone (a delete that answered 500 may have worked)
  local err
  err="$(ghr api -X DELETE "repos/$GITHUB_REPOSITORY/releases/assets/$1" 2>&1 >/dev/null)" || grep -qiE 'HTTP 404|not found' <<<"$err" || { printf '%s\n' "$err" >&2; return 1; }
}

send() { # tag release-id file name: that file on the release under that name, whole, whatever a try before this left
  local tag="$1" rid="$2" file="$3" name="$4" n=0 list id size state digest want dir sent=0 old next
  want="sha256:$(sha256sum < "$file" | cut -d' ' -f1)"
  dir="$(mktemp -d -p "$(dirname "$file")" .send-XXXXXX)" # beside the file: a link, not a copy of a gigabyte
  # Each turn looks at what is there and does the next thing; a failed one (n) waits and looks again.
  while list="$(assets_of "$rid")"; do
    IFS=$'\t' read -r _ id size state digest _ <<<"$(awk -F'\t' -v n="$name" '$1 == n' <<<"$list")" || true
    if [ -n "$id" ] && [ "$state" = uploaded ] && { [ "$digest" = "$want" ] || { [ "$digest" = - ] && [ "$sent" = 1 ] && [ "$size" = "$(stat -c %s "$file")" ]; }; }; then
      # What a swap that was cut short left under other names.
      for old in $(awk -F'\t' -v n="$name" '$1 ~ /^(next|old)-[0-9a-f]+-/ && substr($1, index(substr($1, 6), "-") + 6) == n { print $2 }' <<<"$list"); do delete_asset "$old" || true; done
      rm -rf "${dir:?}"; return 0
    fi
    if [ -n "$id" ] && [ "$state" != uploaded ]; then delete_asset "$id" || break; id=''; fi # an upload that broke off
    if [ -z "$id" ]; then
      ln -f "$file" "$dir/$name" 2>/dev/null || cp "$file" "$dir/$name"
      if [ "$sent" = 0 ] && gh release upload "$tag" "$dir/$name" 2> "$dir/err"; then sent=1; continue; fi
      # (Sent and still not listed counts as a failure too.) It may be there whatever gh said: look first.
      n=$((n + 1)); sent=0
      echo "note: sending $name failed ($n): $(tail -n 1 "$dir/err")" >&2
      again "$n" || break
      continue
    fi
    # Another file of that name: the new one goes up beside it, then they change names (two quick calls), then the old
    # one goes. If the second name can't be given, the first is taken back.
    next="next-${want:7:12}-$name"
    (send "$tag" "$rid" "$file" "$next") && list="$(assets_of "$rid")" || break
    old="$(asset_id "$list" "$next")"
    if [ -n "$old" ] && rename_asset "$id" "old-$(printf %x "$id")-$name"; then
      if rename_asset "$old" "$name"; then delete_asset "$id" || true; continue; fi
      # Not given, or given and the answer lost: only a name still free is taken back.
      if [ -z "$(asset_id "$(assets_of "$rid")" "$name")" ]; then rename_asset "$id" "$name" || true; fi
    fi
    n=$((n + 1)); again "$n" || break
  done
  rm -rf "${dir:?}"
  echo "client-release: could not get $name onto $tag whole" >&2
  return 1
}

standing() { # commit commit: how the second stands to the first: ahead, behind, identical, diverged
  ghr api "repos/$GITHUB_REPOSITORY/compare/$1...$2?per_page=1" --jq .status
}
commits_in() { # asset list: the commits with files in it, newest first
  sort -t$'\t' -k6,6r <<<"$1" | cut -f1 | sed -n 's/^tiletrigger-client-\([0-9a-f]\{40\}\)\..*$/\1/p' | awk '!seen[$0]++'
}
has_whole() { # asset list, commit: all four files are up
  [ "$(awk -F'\t' -v n="tiletrigger-client-$2." 'index($1, n) == 1 && $4 == "uploaded" { print substr($1, length(n) + 1) }' <<<"$1" | grep -cxE 'tar\.gz|json|sha256|sigstore\.json')" = 4 ]
}
pointed_at() { # asset list: the commit build.json names, nothing when it is missing or unreadable
  local id text; id="$(asset_id "$1" build.json)"
  [ -n "$id" ] || return 0
  text="$(asset_text "$id")" || return 1
  sed -n 's/.*"sha": *"\([0-9a-f]\{40\}\)".*/\1/p' <<<"$text" | head -n 1
}

pointer_commit() { # release-id commit: which commit main-latest should name after this one's publishing: never an older one
  local list now best="$2" c s
  list="$(assets_of "$1")" && now="$(pointed_at "$list")" || return 1
  if [ -n "$now" ]; then
    s="$(standing "$2" "$now")" || return 1
    case "$s" in ahead) echo "$now" ;; identical | behind) echo "$2" ;; *) echo "client-release: $now, which main-latest names, and $2 aren't on one line ($s): the pointer stays" >&2; return 1 ;; esac
    return 0
  fi
  # No pointer: the newest commit that is up whole, which on a late re-run may not be this one.
  for c in $(commits_in "$list"); do
    [ "$c" != "$best" ] && has_whole "$list" "$c" || continue
    s="$(standing "$best" "$c")" || return 1
    [ "$s" != ahead ] || best="$c"
  done
  echo "$best"
}

names_it() { # folder commit asset-list: the folder's build.json and SHA256SUMS are that commit's, down to the digests
  local name="tiletrigger-client-$2" up
  [ "$(json_field "$1/build.json" sha 2>/dev/null)" = "$2" ] && [ "$(wc -l < "$1/SHA256SUMS")" = 2 ] || return 1
  # build.json is the very file SHA256SUMS lists, and the tarball it lists is the one on the release.
  grep -qxF "$(sha256sum < "$1/build.json" | cut -d' ' -f1)  $name.json" "$1/SHA256SUMS" || return 1
  up="$(awk -F'\t' -v n="$name.tar.gz" '$1 == n && $4 == "uploaded" { print $5 }' <<<"$3")"
  [ "$up" = - ] || grep -qxF "${up#sha256:}  $name.tar.gz" "$1/SHA256SUMS"
}

# The two names change one after the other, SHA256SUMS first. Stopped in between, SHA256SUMS is a commit ahead and
# build.json still names the one before, whose files are all there: that is what a box installs, since no updater reads
# SHA256SUMS (it reads build.json, then that commit's own .sha256). The next publishing puts both right.
point_to() { # tag release-id commit out: SHA256SUMS and build.json name that commit (they are its .sha256 and .json); checked
  local tag="$1" rid="$2" sha="$3" out="$4" name="tiletrigger-client-$3" dir list id n x
  dir="$(mktemp -d)"; mkdir "$dir/back"
  list="$(assets_of "$rid")" || return 1
  if [ "$sha" = "$GITHUB_SHA" ]; then cp "$out/$name.json" "$dir/build.json"; cp "$out/$name.sha256" "$dir/SHA256SUMS"
  else
    for x in json:build.json sha256:SHA256SUMS; do
      id="$(asset_id "$list" "$name.${x%:*}")"
      { [ -n "$id" ] && asset_text "$id" > "$dir/${x#*:}"; } || { echo "client-release: can't read $name.${x%:*} from $tag" >&2; return 1; }
    done
  fi
  names_it "$dir" "$sha" "$list" || { echo "client-release: the files of $sha on $tag don't belong together: the pointer was left alone" >&2; return 1; }
  send "$tag" "$rid" "$dir/SHA256SUMS" SHA256SUMS || return 1
  send "$tag" "$rid" "$dir/build.json" build.json || return 1
  # The last look: both read back from GitHub, not taken from what the calls above said, and compared whole.
  for ((n = 1; ; n++)); do
    if list="$(assets_of "$rid")"; then
      for x in SHA256SUMS build.json; do
        id="$(asset_id "$list" "$x")"
        { [ -n "$id" ] && asset_text "$id" > "$dir/back/$x"; } || : > "$dir/back/$x"
      done
      if cmp -s "$dir/SHA256SUMS" "$dir/back/SHA256SUMS" && cmp -s "$dir/build.json" "$dir/back/build.json" && names_it "$dir/back" "$sha" "$list"; then rm -rf "${dir:?}"; return 0; fi
    fi
    again "$n" || break
  done
  echo "client-release: build.json and SHA256SUMS on $tag, read back, aren't both those of $sha" >&2
  return 1
}

prune() { # release-id keep commit: the files of all but the newest `keep` commits (never of the one the pointer names)
  local list n=0 sha name id
  list="$(assets_of "$1")" || return 0 # next time
  for sha in $(commits_in "$list"); do
    n=$((n + 1))
    if [ "$n" -le "$2" ] || [ "$sha" = "$3" ]; then continue; fi
    while IFS=$'\t' read -r name id _; do
      if delete_asset "$id"; then echo "pruned $name"; fi
    done < <(awk -F'\t' -v n="tiletrigger-client-$sha." 'index($1, n) == 1' <<<"$list")
  done
}

publish() {
  local out="${1:?out dir}"
  : "${GITHUB_REPOSITORY:?}" "${GITHUB_REF:?}" "${GITHUB_SHA:?}"
  local sha="$GITHUB_SHA" name="tiletrigger-client-$GITHUB_SHA"
  local files=("$out/$name.tar.gz" "$out/$name.json" "$out/$name.sha256" "$out/$name.sigstore.json")
  for f in "${files[@]}"; do [ -s "$f" ] || die "missing $f"; done
  # Asked again here: main publishes its check run's package without packing it again.
  local limit="${CLIENT_SIZE_LIMIT:-$BOX_LIMIT}" size
  size="$(stat -c %s "$out/$name.tar.gz")"
  [ "$size" -le "$limit" ] || die "not publishing: $name.tar.gz is $size bytes, $((size - limit)) over the $limit the box's updater takes"
  (cd "$out" && sha256sum --quiet -c "$name.sha256") || die "checksums don't match"
  [ "$(json_field "$out/$name.json" sha)" = "$sha" ] || die "$name.json names another commit"
  local version tag title notes prerelease=1 keep=0 rolling=1 rid target="$sha" f
  version="$(json_field "$out/$name.json" version)"
  notes="$(mktemp)"
  case "$GITHUB_REF" in
    refs/tags/v*)
      tag="${GITHUB_REF#refs/tags/}"
      [ "$tag" = "v$version" ] || die "tag $tag doesn't match packages/client/package.json version $version"
      title="Tile Trigger $version"; prerelease=0
      # This version's CHANGELOG section (from its heading to the next one).
      awk -v v="$version" '/^## /{p = ($2 == v); next} p' CHANGELOG.md > "$notes"
      [ -s "$notes" ] || echo "See CHANGELOG.md." > "$notes"
      # GitHub caps a release body at 125,000 characters: a long section keeps its start (the highlights) and
      # links the full list.
      if [ "$(wc -c < "$notes")" -gt 120000 ]; then
        head -c 110000 "$notes" | sed '$d' > "$notes.cut"
        printf '\n\n*The full list is longer than a release page allows: see [CHANGELOG.md](https://github.com/%s/blob/v%s/CHANGELOG.md).*\n' "$GITHUB_REPOSITORY" "$version" >> "$notes.cut"
        mv "$notes.cut" "$notes"
      fi
      ;;
    refs/heads/main)
      tag=main-latest; title="Latest main build"; keep="${KEEP_MAIN:-20}"
      printf 'The newest site build of `main` that passed CI: %s (version %s).\n\nThe Lightsail box installs it with `sudo tiletrigger-update` (docs/HOSTING.md). Rolling: `build.json` names the current commit; each commit'"'"'s files are kept for the last %s commits.\n' "$sha" "$version" "$keep" > "$notes"
      ;;
    refs/heads/check/*)
      tag=check-builds; title="Check-branch builds (testing)"; keep="${KEEP_CHECK:-8}"; rolling=0
      printf 'Site builds of `check/**` branches that passed CI, for `infra/deploy-multiplayer.sh --branch` (testing only). The last %s commits are kept.\n' "$keep" > "$notes"
      ;;
    *) die "nothing to publish for $GITHUB_REF" ;;
  esac
  local flags=()
  [ "$prerelease" = 1 ] && flags+=(--prerelease --latest=false)
  rid="$(release_id "$tag")" || die "GitHub doesn't say whether the release $tag exists: nothing was changed"
  if [ -z "$rid" ]; then
    # (A create that answered with an error may have worked: what counts is whether the release is there.)
    ghr release create "$tag" --title "$title" --notes-file "$notes" --target "$sha" "${flags[@]}" >/dev/null || true
    rid="$(release_id "$tag")"
    [ -n "$rid" ] || die "could not make the release $tag"
  fi
  # The commit's own files first; the rolling pointer last, so it never names a commit whose files aren't there.
  for f in "${files[@]}"; do send "$tag" "$rid" "$f" "$(basename "$f")" || die "$tag doesn't have all of this build: its pointer was left alone. Run the job again: what is up stays"; done
  if [ "$rolling" = 1 ]; then
    if [ "$tag" = main-latest ]; then target="$(pointer_commit "$rid" "$sha")" || die "the pointer of $tag was left alone"; fi
    [ "$target" = "$sha" ] || echo "::notice title=Pointer kept::main-latest names $target, which is newer than $sha: it stays there"
    point_to "$tag" "$rid" "$target" "$out" || die "the pointer of $tag isn't right: the box can't update from it. Run the job again"
  fi
  # Title and notes (what people read; the box doesn't).
  if [ "$target" = "$sha" ]; then ghr release edit "$tag" --title "$title" --notes-file "$notes" >/dev/null || echo "note: could not update the notes of $tag"; fi
  # A rolling tag follows the commit it names (best effort: the release assets are what the box reads).
  if [ "$tag" = main-latest ]; then
    ghr api -X PATCH "repos/$GITHUB_REPOSITORY/git/refs/tags/main-latest" -f sha="$target" -F force=true >/dev/null 2>&1 \
      || echo "note: could not move the main-latest tag (the release assets are up to date)"
  fi
  [ "$keep" -gt 0 ] && prune "$rid" "$keep" "$target"
  echo "published $name to $tag"
  if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
    local on_box='' deploy=''
    case "$tag" in
      main-latest) ;;
      check-builds) on_box=" --sha $sha"; deploy=" --branch ${GITHUB_REF#refs/heads/}" ;;
      *) on_box=" --release $tag"; deploy=" --release $tag" ;;
    esac
    printf '### Site build published\n\n- `%s` → release `%s` (%s)\n- Deploy: `sudo tiletrigger-update%s` on the box, or `infra/deploy-multiplayer.sh%s`\n' \
      "$name.tar.gz" "$tag" "$version" "$on_box" "$deploy" >> "$GITHUB_STEP_SUMMARY"
  fi
  # main reached a new version (bumped, with its CHANGELOG section): release it from this green build. Creating
  # the release makes the tag on this commit (a tag made with the workflow's token starts no other run).
  if [ "$tag" = main-latest ] && [ "$target" = "$sha" ] && [ -n "$(awk -v v="$version" '/^## /{p = ($2 == v)} p' CHANGELOG.md)" ]; then
    rid="$(release_id "v$version")" || die "GitHub doesn't say whether v$version is released"
    # Not there yet, or this commit's and without its pointer: a publishing that broke off, finished now.
    if [ -z "$rid" ] || { [ -z "$(asset_id "$(assets_of "$rid")" build.json)" ] && [ "$(standing "$sha" "v$version")" = identical ]; }; then
      GITHUB_REF="refs/tags/v$version" publish "$out"
    fi
  fi
}

case "${1:-}" in
  package) shift; package "$@" ;;
  publish) shift; publish "$@" ;;
  *) sed -n '2,21p' "$0"; exit 2 ;;
esac
