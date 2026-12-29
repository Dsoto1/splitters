// The repository's name on GitHub, by itself: the nightly `flakes` job checks out tools/ci/ alone and needs no more than
// this of the landing tools (tools/ci/test/partCheckout.test.mjs).

/** owner/repo from a GitHub remote URL (https or ssh). */
export function repoSlug(url) {
  const m = /github\.com[/:]([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(url.trim());
  return m ? `${m[1]}/${m[2]}` : null;
}
