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
#   tools/ci/client-release.sh packs <out dir>
#       The same site in packs, for updates that download only what changed (tools/ci/sitePacks.mjs), cut from the
#       tarball above after its sums are checked. The release job does it for main and version tags, before attesting:
#         tiletrigger-client-<sha>.manifest.json.gz   every pack and file with its SHA-256 (attested like the tarball)
#         packs/tiletrigger-pack-<sha256>.tar.gz      the packs, named after their content
#
#   tools/ci/client-release.sh publish <out dir>
#       In CI (GH_TOKEN, GITHUB_REPOSITORY, GITHUB_REF, GITHUB_SHA): uploads the files above plus
#       tiletrigger-client-<sha>.sigstore.json (the build-provenance attestation) to
#         refs/heads/main      the rolling prerelease `main-latest` (+ build.json and SHA256SUMS naming this commit)
#         refs/tags/vX.Y.Z     the release vX.Y.Z (notes: its CHANGELOG.md section; + build.json, SHA256SUMS)
#         refs/heads/check/*   the prerelease `check-builds` (deploy-multiplayer.sh --branch, for testing)
#       and drops the per-commit files of older commits (main-latest keeps KEEP_MAIN, check-builds KEEP_CHECK).
#       On main and tags the packs follow, last: whatever goes wrong with them, the tarball's way is published already.
#       On main, a version (packages/client/package.json) with a CHANGELOG.md section and no release yet is
#       released too: vX.Y.Z is made from this build, its tag on this commit. Nobody tags by hand.
# shellcheck disable=SC2016 # backticks in release notes are Markdown
set -euo pipefail

die() { printf 'client-release: %s\n' "$*" >&2; exit 1; }
json_field() { node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))[process.argv[2]])' "$1" "$2"; }

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# A release holds at most 1,000 files (GitHub); stop well before.
ASSET_LIMIT="${ASSET_LIMIT:-900}"
# A commit's manifest (and so its packs) stays this long after publishing, even past the KEEP newest commits: an update
# under way keeps what it is downloading.
PACK_GRACE_HOURS="${PACK_GRACE_HOURS:-48}"
# The packs' uploads may take this long for one release; then they are given up (the tarball is out by then).
PACK_SECONDS="${PACK_SECONDS:-300}"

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

packs() { # the site in packs, from the very tarball that was checked
  local out="${1:?out dir}" sha name site
  sha="${SHA:-${GITHUB_SHA:-$(git rev-parse HEAD)}}"
  name="tiletrigger-client-$sha"
  (cd "$out" && sha256sum --quiet --strict -c "$name.sha256") || die "checksums don't match: no packs"
  [ "$(json_field "$out/$name.json" sha)" = "$sha" ] || die "$name.json names another commit: no packs"
  site="$(mktemp -d)"
  tar -xzf "$out/$name.tar.gz" -C "$site"
  node "$HERE/sitePacks.mjs" pack "$site" "$out" "$out/$name.json"
  rm -rf "${site:?}"
}

# The per-commit names of a release's assets, newest commit first.
commits_in() {
  gh release view "$1" --json assets --jq '.assets | sort_by(.createdAt) | reverse | .[].name' \
    | sed -n 's/^tiletrigger-client-\([0-9a-f]\{40\}\)\..*$/\1/p' | awk '!seen[$0]++'
}

prune() { # release keep
  local tag="$1" keep="$2" n=0 sha name names
  for sha in $(commits_in "$tag"); do
    n=$((n + 1))
    [ "$n" -le "$keep" ] && continue
    names="$(gh release view "$tag" --json assets --jq '.assets[].name' | grep -F "tiletrigger-client-$sha." || true)"
    for name in $names; do
      # A commit with packs keeps its manifest and attestation a while longer (prune_packs).
      if grep -q 'manifest' <<<"$names"; then case "$name" in *.manifest.json.gz | *.sigstore.json) continue ;; esac; fi
      gh release delete-asset "$tag" "$name" --yes >/dev/null && echo "pruned $tag/$name"
    done
  done
  prune_packs "$tag" "$keep"
}

prune_packs() { # release keep: manifests past both the KEEP newest and the grace time, then the packs none left names
  local tag="$1" keep="$2" n=0 sha name dir
  dir="$(mktemp -d)"
  gh release view "$tag" --json assets > "$dir/assets.json"
  for sha in $(commits_in "$tag"); do
    n=$((n + 1))
    [ "$n" -le "$keep" ] && continue
    # Written so that a file it can't date stays.
    node -e '
      const [file, sha, hours] = process.argv.slice(1);
      const mine = JSON.parse(require("fs").readFileSync(file, "utf8")).assets.filter((a) => a.name.startsWith(`tiletrigger-client-${sha}.`));
      process.exit(mine.length && mine.every((a) => Date.now() - Date.parse(a.createdAt) > Number(hours) * 36e5) ? 0 : 1);
    ' "$dir/assets.json" "$sha" "$PACK_GRACE_HOURS" || continue
    for name in "tiletrigger-client-$sha.manifest.json.gz" "tiletrigger-client-$sha.sigstore.json"; do
      gh release delete-asset "$tag" "$name" --yes >/dev/null 2>&1 && echo "pruned $tag/$name"
    done
  done
  gh release view "$tag" --json assets > "$dir/assets.json"
  if grep -q 'manifest\.json\.gz' "$dir/assets.json"; then
    # Every manifest left must be read before a pack may go: one that doesn't come down stops the pruning.
    mkdir "$dir/m" && gh release download "$tag" --pattern '*.manifest.json.gz' --dir "$dir/m" || { echo "note: couldn't read the manifests of $tag: no pack pruned"; rm -rf "$dir"; return 0; }
    if [ "$(find "$dir/m" -name '*.manifest.json.gz' | wc -l)" != "$(grep -o '"name":"[^"]*manifest\.json\.gz"' "$dir/assets.json" | wc -l)" ]; then
      echo "note: not every manifest of $tag came down: no pack pruned"; rm -rf "$dir"; return 0
    fi
    for name in $(node "$HERE/sitePacks.mjs" stale "$dir/assets.json" "$dir"/m/*.manifest.json.gz); do
      gh release delete-asset "$tag" "$name" --yes >/dev/null && echo "pruned $tag/$name"
    done
  fi
  rm -rf "$dir"
}

upload_packs() { # release out: the packs this release doesn't hold yet, then the manifest that names them
  local tag="$1" out="$2" name="tiletrigger-client-$GITHUB_SHA" dir have list
  dir="$(mktemp -d)"
  gh release view "$tag" --json assets > "$dir/assets.json"
  node "$HERE/sitePacks.mjs" upload "$out/$name.manifest.json.gz" "$out/packs" "$dir/assets.json" > "$dir/list"
  mapfile -t list < "$dir/list"
  have="$(node -p 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).assets.length' "$dir/assets.json")"
  rm -rf "$dir"
  if [ $((have + ${#list[@]} + 8)) -gt "$ASSET_LIMIT" ]; then
    die "$tag holds $have files and this build adds ${#list[@]} packs: over $ASSET_LIMIT (GitHub takes 1,000 a release)"
  fi
  echo "packs: ${#list[@]} new, the others are in $tag already"
  local i
  for ((i = 0; i < ${#list[@]}; i += 20)); do gh release upload "$tag" "${list[@]:i:20}" --clobber; done
  gh release upload "$tag" "$out/$name.manifest.json.gz" --clobber
}

publish_packs() { # release out: never stops the publishing; without a manifest, boxes take the tarball
  local tag="$1" out="$2"
  # In a shell of its own: its own `set -e`, and a time limit.
  if [ -s "$out/tiletrigger-client-$GITHUB_SHA.manifest.json.gz" ] && timeout "$PACK_SECONDS" bash "$HERE/client-release.sh" upload-packs "$tag" "$out"; then
    echo "published the packs of $GITHUB_SHA to $tag"
  else
    echo "::warning title=Site packs not published::$tag has this build as one archive only: boxes download all of it. The step's log says why; run the release job again to retry."
  fi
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
  local version tag title notes prerelease=1 keep=0 rolling=1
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
  if gh release view "$tag" >/dev/null 2>&1; then
    gh release edit "$tag" --title "$title" --notes-file "$notes" >/dev/null
  else
    gh release create "$tag" --title "$title" --notes-file "$notes" --target "$sha" "${flags[@]}" >/dev/null
  fi
  # The commit's own files; the rolling pointer last, so it never names a commit whose files aren't there.
  gh release upload "$tag" "${files[@]}" --clobber
  if [ "$rolling" = 1 ]; then
    local roll; roll="$(mktemp -d)"
    cp "$out/$name.json" "$roll/build.json"
    (cd "$out" && sha256sum "$name.tar.gz" "$name.json") > "$roll/SHA256SUMS"
    gh release upload "$tag" "$roll/SHA256SUMS" "$roll/build.json" --clobber
  fi
  # Everything a box needs is out. Now the packs (not for check branches: --branch takes the tarball).
  case "$GITHUB_REF" in refs/heads/check/*) ;; *) publish_packs "$tag" "$out" ;; esac
  # A rolling tag follows the commit it names (best effort: the release assets are what the box reads).
  if [ "$tag" = main-latest ]; then
    gh api -X PATCH "repos/$GITHUB_REPOSITORY/git/refs/tags/main-latest" -f sha="$sha" -F force=true >/dev/null 2>&1 \
      || echo "note: could not move the main-latest tag (the release assets are up to date)"
  fi
  [ "$keep" -gt 0 ] && prune "$tag" "$keep"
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
  if [ "$tag" = main-latest ] && [ -n "$(awk -v v="$version" '/^## /{p = ($2 == v)} p' CHANGELOG.md)" ] && ! gh release view "v$version" >/dev/null 2>&1; then
    GITHUB_REF="refs/tags/v$version" publish "$out"
  fi
}

case "${1:-}" in
  package) shift; package "$@" ;;
  packs) shift; packs "$@" ;;
  publish) shift; publish "$@" ;;
  upload-packs) shift; : "${GITHUB_SHA:?}"; upload_packs "$@" ;; # (publish's own)
  *) sed -n '2,30p' "$0"; exit 2 ;;
esac
