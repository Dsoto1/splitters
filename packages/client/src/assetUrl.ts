/**
 * Asset URLs carry a version, so a browser never mixes model, texture or sound files cached from an older build with
 * newer code: a file that changed has a new address, and the browser fetches it instead of reusing the stale one.
 *
 * The version is what the file's folder holds (assetFolders.ts), not the build: it stays the same until something in that
 * folder changes, and with it the copy the browser has. It used to be the build's commit, so after every update a player
 * fetched every model and picture again, 80 MB for a match on St. Jasper's, though most updates change none of them.
 */
// Unit tests run without Vite's define: fall back to a fixed tag.
export const ASSET_VERSION: string = typeof __ASSET_VERSION__ === 'string' ? __ASSET_VERSION__ : 'dev';
const FOLDERS: Readonly<Record<string, string>> = typeof __ASSET_FOLDERS__ === 'object' ? __ASSET_FOLDERS__ : {};

/**
 * The version of the file at `path` (under the site's root): its folder's, else the build's (a file of no folder known:
 * a build without git). A folder's starts with a `t`, so nobody takes it for a commit (a server that keeps older builds
 * looks those up by it).
 */
export function versionOf(path: string, folders = FOLDERS): string {
  let dir = path.replace(/^\.?\//, '');
  for (let i = dir.lastIndexOf('/'); i > 0; i = dir.lastIndexOf('/')) {
    dir = dir.slice(0, i);
    if (folders[dir]) return `t${folders[dir]}`;
  }
  return ASSET_VERSION;
}

export const versioned = (url: string): string => {
  const base = import.meta.env.BASE_URL;
  return `${url}${url.includes('?') ? '&' : '?'}v=${versionOf(url.startsWith(base) ? url.slice(base.length) : url)}`;
};

/** Options for loading a .glb whose URL has the version query (the loader can't tell the format from it). */
export const GLB = { pluginExtension: '.glb' } as const;
