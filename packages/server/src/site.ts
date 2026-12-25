import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { basename, dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ktx2': 'image/ktx2',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.env': 'application/octet-stream',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};
/** Worth compressing on the way out (models and images already are). */
const TEXT = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.gltf', '.wasm', '.txt']);

/** A content hash of a file, as a weak ETag (the same for its gzipped and plain forms). */
function hashFile(file: string): Promise<string> {
  return new Promise((ok, fail) => {
    const h = createHash('sha256');
    createReadStream(file)
      .on('data', (c) => h.update(c))
      .on('error', fail)
      .on('end', () => ok(`W/"${h.digest('base64url').slice(0, 22)}"`));
  });
}

/** The content hash in an ETag, as a picture's address names it (hex: weaponIconIndex.ts, portraitIndex.ts carry its first ten letters). */
const contentOf = (etag: string): string => Buffer.from(etag.slice(3, -1), 'base64url').toString('hex');

/** Whether an If-None-Match header names this ETag (weak comparison, as RFC 9110 has it for GET). */
function matches(header: string | string[] | undefined, etag: string): boolean {
  if (!header) return false;
  const tags = (Array.isArray(header) ? header.join(',') : header).split(',').map((t) => t.trim().replace(/^W\//, ''));
  return tags.includes('*') || tags.includes(etag.replace(/^W\//, ''));
}

/** Cache-Control for a site path: Vite's hashed files a year, pages revalidated every time, the rest (models,
 * textures and sounds under their own names) an hour, then revalidated by ETag (a 304 when unchanged). A CDN in
 * front (CloudFront, docs/HOSTING.md) follows the same headers. */
export function cacheControl(path: string, ext: string): string {
  return /\/assets\//.test(path) ? 'public, max-age=31536000, immutable' : ext === '.html' ? 'no-cache' : 'public, max-age=3600';
}

/** Vite's content-hashed output (assets/<name>-<hash>.<ext>): the same path is the same bytes in every build. */
const HASHED = /^\/assets\/[^/]+\.[a-z0-9]+$/i;

/**
 * Where the builds kept beside the served one are, when it is served the box's way (infra/host-setup.sh,
 * tiletrigger-update: <root>/releases/<sha>/site, with <root>/current a link to one of them): the releases folder, the
 * served build's folder name, and the path of the site inside each build. null for a site served from elsewhere (a
 * local packages/client/dist): it has no other builds.
 */
interface Kept {
  releases: string;
  current: string;
  sub: string;
}
function keptBuilds(base: string): Kept | null {
  const up = dirname(base);
  if (basename(dirname(up)) === 'releases') return { releases: dirname(up), current: basename(up), sub: basename(base) };
  if (basename(up) === 'releases') return { releases: up, current: basename(base), sub: '' };
  return null;
}

/** The other kept builds' site folders (the newest first; tiletrigger-update keeps KEEP of them and prunes the rest). */
function otherBuilds(k: Kept): string[] {
  let names: string[];
  try {
    names = readdirSync(k.releases);
  } catch {
    return [];
  }
  const dirs: { dir: string; t: number }[] = [];
  for (const name of names) {
    if (name === k.current || name.startsWith('.')) continue;
    const dir = join(k.releases, name, k.sub);
    try {
      const st = statSync(dir);
      if (st.isDirectory()) dirs.push({ dir, t: st.mtimeMs });
    } catch {
      /* gone meanwhile (a prune) */
    }
  }
  return dirs.sort((a, b) => b.t - a.t).map((d) => d.dir);
}

/**
 * A build's version as the client puts it on asset URLs (vite.config.ts assetVersion: `git rev-parse --short`, so a
 * prefix of the build's folder name, its full commit). Not one: `dev` (unit tests) or a time stamp (a build without git),
 * which keep the old behaviour (the served build's file). Weapon icons and portraits carry ten letters of their own content
 * instead, which look the same: siteHandler tells them by the content.
 */
const BUILD = /^(?!\d{13,}$)[0-9a-f]{7,40}$/;

/** The site folder of the kept build (not the served one) whose commit starts with `version`, or null. */
function buildFor(k: Kept, version: string): string | null {
  let names: string[];
  try {
    names = readdirSync(k.releases);
  } catch {
    return null;
  }
  const name = names.find((n) => n !== k.current && n.startsWith(version));
  if (!name) return null;
  const dir = join(k.releases, name, k.sub);
  try {
    return statSync(dir).isDirectory() ? dir : null;
  } catch {
    return null;
  }
}

/** `path` inside the build at `dir` (never outside it), or null. */
function inside(dir: string, path: string): string | null {
  const file = normalize(join(dir, path));
  return file === dir || file.startsWith(dir + sep) ? file : null;
}

const isFile = (file: string): boolean => {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
};

/**
 * Serves the built game (packages/client/dist) from the hub, so one address
 * is the whole site: pages, assets, broker and game browser. Text files are
 * gzipped once and kept in memory; Vite's hashed files are cached for a year;
 * every file carries an ETag (its content hash), so a browser or CDN whose copy
 * has expired gets a 304 instead of the file again when it hasn't changed.
 * `dir` may be a symlink that an update switches to another build while the
 * hub runs (infra/host-setup.sh, tiletrigger-update): it is resolved on every
 * request, so a request is served from one build, and the gzipped copies of
 * the build before are dropped.
 *
 * A tab opened on an earlier build still asks for that build's hashed files
 * (its match and map code load on demand). Vite names them by their content,
 * so a hashed file (assets/…) the served build doesn't have comes from the
 * other builds still kept on the box (KEEP, tiletrigger-update): an update or
 * a rollback doesn't take them from the tabs that use them. Once its build is
 * pruned it's a 404, and the page offers Reload (routeGuard.ts).
 */
export function siteHandler(dir: string) {
  const root = resolve(dir);
  const zipped = new Map<string, Buffer>();
  const etags = new Map<string, Promise<string>>();
  let served = '';
  /** A file's ETag, worked out once a build; null when it can't be read (a prune meanwhile). */
  const tagOf = async (file: string): Promise<string | null> => {
    let etag = etags.get(file);
    if (!etag) etags.set(file, (etag = hashFile(file)));
    try {
      return await etag;
    } catch {
      etags.delete(file);
      return null;
    }
  };
  /** The first of these builds' `path` whose content the version names, or null. */
  const named = async (dirs: readonly string[], path: string, version: string): Promise<string | null> => {
    for (const dir of dirs) {
      const file = inside(dir, path);
      if (file && isFile(file) && contentOf((await tagOf(file)) ?? '').startsWith(version)) return file;
    }
    return null;
  };
  return async (req: IncomingMessage, res: ServerResponse, next: () => void): Promise<void> => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    let base: string;
    try {
      base = realpathSync(root);
    } catch {
      return next();
    }
    if (base !== served) {
      zipped.clear();
      etags.clear();
      served = base;
    }
    let path: string;
    let version: string | null;
    try {
      const url = new URL(req.url ?? '/', 'http://site');
      path = decodeURIComponent(url.pathname);
      version = url.searchParams.get('v');
    } catch {
      return next();
    }
    // Inside the build only (not a sibling folder whose name starts the same).
    let file = inside(base, path);
    if (!file) return next();
    // A versioned URL (assetUrl.ts: ?v=<the build's commit>) of another build: that build's file, never the served
    // build's under its version (the CDN keeps it by that key). No kept build's commit: a picture named by its own
    // content, or a build no longer kept, a miss.
    if (version && BUILD.test(version) && extname(path)) {
      const kept = keptBuilds(base);
      if (kept && !kept.current.startsWith(version)) {
        const dir = buildFor(kept, version);
        const own = dir ? inside(dir, path) : await named([base, ...otherBuilds(kept)], path, version);
        if (!dir && !own) return next();
        // (A file that build never had, e.g. a published map's newer piece: the served build's is the only copy.)
        if (own && isFile(own)) file = own;
      }
    }
    // A hashed file of an earlier (or, after a rollback, later) build still kept on the box: the same bytes as ever.
    if (HASHED.test(path) && !isFile(file)) {
      const kept = keptBuilds(base);
      for (const dir of kept ? otherBuilds(kept) : []) {
        const other = inside(dir, path);
        if (other && isFile(other)) {
          file = other;
          break;
        }
      }
    }
    // A folder with its own page (/privacy, /privacy/) gets that page.
    if (existsSync(file) && statSync(file).isDirectory() && file !== base && existsSync(join(file, 'index.html'))) file = join(file, 'index.html');
    if (!existsSync(file) || statSync(file).isDirectory()) {
      // Pages without a file of their own (and the root) get the game.
      if (extname(path)) return next();
      file = join(base, 'index.html');
    }
    const ext = extname(file).toLowerCase();
    res.setHeader('Content-Type', TYPES[ext] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', cacheControl(path, ext));
    const tag = await tagOf(file);
    if (!tag) return next();
    res.setHeader('ETag', tag);
    if (TEXT.has(ext)) res.setHeader('Vary', 'Accept-Encoding');
    if (matches(req.headers['if-none-match'], tag)) {
      res.statusCode = 304;
      return void res.end();
    }
    if (TEXT.has(ext) && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))) {
      let body = zipped.get(file);
      if (!body) zipped.set(file, (body = gzipSync(await readFile(file), { level: 6 })));
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Content-Length', body.length);
      return void res.end(req.method === 'HEAD' ? undefined : body);
    }
    res.setHeader('Content-Length', statSync(file).size);
    if (req.method === 'HEAD') return void res.end();
    createReadStream(file).pipe(res);
  };
}
