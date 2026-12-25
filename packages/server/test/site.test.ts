import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { siteHandler } from '../src/site.ts';

const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const f of cleanup.splice(0)) f();
});

function tempRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'tt-site-'));
  cleanup.push(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function build(root: string, name: string, page: string): string {
  const dir = join(root, 'releases', name);
  mkdirSync(join(dir, 'assets'), { recursive: true });
  writeFileSync(join(dir, 'index.html'), page);
  writeFileSync(join(dir, 'assets', `app-${name}.js`), `console.log(${JSON.stringify(name)})`);
  return dir;
}

/** Points `current` at a build the way tiletrigger-update does (a new link renamed over the old one). */
function point(root: string, name: string): void {
  symlinkSync(join('releases', name), join(root, 'current.new'));
  renameSync(join(root, 'current.new'), join(root, 'current'));
}

async function serve(dir: string): Promise<{ host: string; port: number }> {
  const site = siteHandler(dir);
  const http: Server = createServer((req, res) => {
    void site(req, res, () => {
      res.statusCode = 404;
      res.end('not found');
    });
  });
  cleanup.push(() => http.close());
  await new Promise<void>((r) => http.listen(0, '127.0.0.1', () => r()));
  return { host: '127.0.0.1', port: (http.address() as AddressInfo).port };
}

/** A raw GET (the path exactly as given, no URL clean-up by the client). */
function get(at: { host: string; port: number }, path: string, gzip = false): Promise<{ status: number; encoding?: string; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request({ ...at, path, headers: gzip ? { 'accept-encoding': 'gzip' } : {} }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => {
        const raw = Buffer.concat(chunks);
        const encoding = res.headers['content-encoding'];
        resolve({ status: res.statusCode ?? 0, encoding, body: (encoding === 'gzip' ? gunzipSync(raw) : raw).toString() });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

/** A raw GET with headers, answering the status and the response headers. */
function head(at: { host: string; port: number }, path: string, headers: Record<string, string> = {}): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; length: number }> {
  return new Promise((resolve, reject) => {
    const req = request({ ...at, path, headers }, (res) => {
      let length = 0;
      res.on('data', (c: Buffer) => (length += c.length));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, length }));
    });
    req.on('error', reject);
    req.end();
  });
}

describe('site', () => {
  it('sends cache headers for a CDN and the browser, and a 304 for a file that has not changed', async () => {
    const root = tempRoot();
    const dir = build(root, 'aaa', '<p>build aaa</p>');
    mkdirSync(join(dir, 'models'));
    writeFileSync(join(dir, 'models', 'crate.glb'), 'glb-1');
    point(root, 'aaa');
    const at = await serve(join(root, 'current'));

    const page = await head(at, '/');
    expect(page.headers['cache-control']).toBe('no-cache');
    const asset = await head(at, '/assets/app-aaa.js');
    expect(asset.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(asset.headers.vary).toBe('Accept-Encoding');
    const model = await head(at, '/models/crate.glb');
    expect(model.headers['cache-control']).toBe('public, max-age=3600');
    const tag = String(model.headers.etag);
    expect(tag).toMatch(/^W\/"[\w-]{22}"$/);

    // Revalidation: unchanged → 304 without a body; the gzipped form has the same tag.
    expect(await head(at, '/models/crate.glb', { 'if-none-match': tag })).toMatchObject({ status: 304, length: 0 });
    expect(await head(at, '/models/crate.glb', { 'if-none-match': `"other", ${tag.slice(2)}` })).toMatchObject({ status: 304 });
    const zipped = await head(at, '/', { 'accept-encoding': 'gzip' });
    expect(zipped.headers.etag).toBe(page.headers.etag);
    expect(await head(at, '/', { 'accept-encoding': 'gzip', 'if-none-match': String(page.headers.etag) })).toMatchObject({ status: 304, length: 0 });

    // A new build with a changed model: a new tag, so the old one gets the file again.
    const next = build(root, 'bbb', '<p>build bbb</p>');
    mkdirSync(join(next, 'models'));
    writeFileSync(join(next, 'models', 'crate.glb'), 'glb-2');
    point(root, 'bbb');
    const changed = await head(at, '/models/crate.glb', { 'if-none-match': tag });
    expect(changed.status).toBe(200);
    expect(changed.headers.etag).not.toBe(tag);
    expect(changed.length).toBe(5);
  });

  it('follows the current-build link when an update switches it, without a hub restart', async () => {
    const root = tempRoot();
    build(root, 'aaa', '<p>build aaa</p>');
    build(root, 'bbb', '<p>build bbb</p>');
    point(root, 'aaa');
    const at = await serve(join(root, 'current'));

    expect((await get(at, '/')).body).toBe('<p>build aaa</p>');
    expect(await get(at, '/', true)).toMatchObject({ encoding: 'gzip', body: '<p>build aaa</p>' });
    expect((await get(at, '/assets/app-aaa.js')).status).toBe(200);

    point(root, 'bbb');
    // The gzipped copy of the old page is not served again.
    expect(await get(at, '/', true)).toMatchObject({ status: 200, encoding: 'gzip', body: '<p>build bbb</p>' });
    expect((await get(at, '/assets/app-bbb.js')).status).toBe(200);
    // The old build's hashed file is still there for a tab that opened it (LD01: the kept builds' assets).
    expect(await get(at, '/assets/app-aaa.js')).toMatchObject({ status: 200, body: 'console.log("aaa")' });
    expect((await get(at, '/assets/app-zzz.js')).status).toBe(404);
  });

  it('serves nothing outside the build, not even a sibling folder whose name starts the same', async () => {
    const root = tempRoot();
    const dir = build(root, 'site', '<p>game</p>');
    mkdirSync(`${dir}-old`);
    writeFileSync(join(`${dir}-old`, 'secret.txt'), 'secret');
    const at = await serve(dir);
    for (const path of ['/..%2fsite-old/secret.txt', '/%2e%2e/site-old/secret.txt', '/..%2f..%2freleases%2fsite-old%2fsecret.txt', '/../site-old/secret.txt']) {
      expect((await get(at, path)).body, path).not.toContain('secret');
    }
    expect((await get(at, '/%E0%A4%A')).status).toBe(404);
  });

  it('answers 404 while the build link is missing, and serves the build once it appears', async () => {
    const root = tempRoot();
    const at = await serve(join(root, 'current'));
    expect((await get(at, '/')).status).toBe(404);
    build(root, 'ccc', '<p>build ccc</p>');
    point(root, 'ccc');
    expect((await get(at, '/')).body).toBe('<p>build ccc</p>');
  });

  /** The box's own layout (infra/host-setup.sh): <root>/releases/<sha>/site, the hub serving <root>/current/site. */
  function release(root: string, sha: string, files: Record<string, string>): string {
    const dir = join(root, 'releases', sha, 'site');
    for (const [path, body] of Object.entries(files)) {
      mkdirSync(join(dir, path, '..'), { recursive: true });
      writeFileSync(join(dir, path), body);
    }
    return dir;
  }
  const A = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';
  const B = 'b1c2d3e4f5a60718293a4b5c6d7e8f9012345678';
  const C = 'c1d2e3f4a5b60718293a4b5c6d7e8f9012345678';

  it("keeps a kept build's hashed files addressable after an update and after a rollback (LD01)", async () => {
    const root = tempRoot();
    release(root, A, { 'index.html': '<p>A</p>', 'assets/index-AAAA1111.js': 'entry A', 'assets/match-AAAA2222.js': 'match A', 'assets/map-AAAA3333.js': 'map A', 'assets/style-AAAA4444.css': 'css A' });
    release(root, B, { 'index.html': '<p>B</p>', 'assets/index-BBBB1111.js': 'entry B', 'assets/match-BBBB2222.js': 'match B', 'models/crate.glb': 'glb B' });
    point(root, A);
    const at = await serve(join(root, 'current', 'site'));
    expect((await get(at, '/')).body).toBe('<p>A</p>');

    // A tab opened on A, its match and map code not loaded yet; the box switches to B.
    point(root, B);
    expect((await get(at, '/')).body).toBe('<p>B</p>');
    expect(await get(at, '/assets/match-AAAA2222.js')).toMatchObject({ status: 200, body: 'match A' });
    expect(await get(at, '/assets/map-AAAA3333.js', true)).toMatchObject({ status: 200, encoding: 'gzip', body: 'map A' });
    const css = await head(at, '/assets/style-AAAA4444.css');
    expect(css.status).toBe(200);
    expect(css.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(css.headers['content-type']).toBe('text/css; charset=utf-8');
    // B's own files are B's.
    expect(await get(at, '/assets/match-BBBB2222.js')).toMatchObject({ status: 200, body: 'match B' });

    // Rolled back to A: a tab opened on B keeps its chunks too.
    point(root, A);
    expect(await get(at, '/assets/match-BBBB2222.js')).toMatchObject({ status: 200, body: 'match B' });
    expect(await get(at, '/assets/match-AAAA2222.js')).toMatchObject({ status: 200, body: 'match A' });

    // Only hashed assets come from another build: a page, a named file, a missing file don't.
    expect((await get(at, '/models/crate.glb')).status).toBe(404);
    expect((await get(at, '/assets/match-CCCC2222.js')).status).toBe(404);
    // A build pruned from the box: its files are gone (the page's Reload: routeGuard.ts).
    rmSync(join(root, 'releases', B), { recursive: true, force: true });
    expect((await get(at, '/assets/match-BBBB2222.js')).status).toBe(404);
    // Nothing outside a kept build.
    release(root, C, { 'secret.txt': 'secret' });
    for (const path of ['/assets/..%2f..%2f..%2f' + C + '%2fsite%2fsecret.txt', '/assets/%2e%2e/%2e%2e/secret.txt']) expect((await get(at, path)).body, path).not.toContain('secret');
  });

  it("answers a versioned URL (?v=<build>) with that build's file when it is kept, else a miss (LD04)", async () => {
    const root = tempRoot();
    release(root, A, { 'index.html': '<p>A</p>', 'models/crate.glb': 'crate A', 'models/barrel.glb': 'barrel A', 'maps/cards/arena.webp': 'card A' });
    release(root, B, { 'index.html': '<p>B</p>', 'models/crate.glb': 'crate B', 'models/barrel.glb': 'barrel B', 'models/new.glb': 'new B', 'maps/cards/arena.webp': 'card B' });
    point(root, A);
    const at = await serve(join(root, 'current', 'site'));
    const a = A.slice(0, 9);
    const b = B.slice(0, 7);
    expect((await get(at, `/models/crate.glb?v=${a}`)).body).toBe('crate A');

    point(root, B);
    // A tab on A asks for a model it hasn't loaded yet: A's bytes, not B's (the CDN keys it by A's version).
    expect(await get(at, `/models/barrel.glb?v=${a}`)).toMatchObject({ status: 200, body: 'barrel A' });
    expect((await head(at, `/models/barrel.glb?v=${a}`)).headers['cache-control']).toBe('public, max-age=3600');
    expect((await get(at, `/maps/cards/arena.webp?v=${a}`)).body).toBe('card A');
    // B's own version, and a full SHA, and no version at all: the served build.
    expect((await get(at, `/models/barrel.glb?v=${b}`)).body).toBe('barrel B');
    expect((await get(at, `/models/barrel.glb?v=${B}`)).body).toBe('barrel B');
    expect((await get(at, '/models/barrel.glb')).body).toBe('barrel B');
    // A file A never had (a published map's new piece): the only copy there is.
    expect((await get(at, `/models/new.glb?v=${a}`)).body).toBe('new B');
    // A build no longer kept: a miss (never another build's file under its version).
    expect((await get(at, '/models/barrel.glb?v=0123abc')).status).toBe(404);
    // Not a build's version (a local build's `dev`, a time stamp when git was missing): the served build, as before.
    expect((await get(at, '/models/barrel.glb?v=dev')).body).toBe('barrel B');
    expect((await get(at, '/models/barrel.glb?v=1765900000000')).body).toBe('barrel B');

    // Pages aren't versioned files: the served build's, whatever the query.
    expect((await get(at, '/?v=0123abc')).body).toBe('<p>B</p>');

    // Rolled back to A: B's version still gets B's bytes, A's gets A's.
    point(root, A);
    expect((await get(at, `/models/crate.glb?v=${b}`)).body).toBe('crate B');
    expect((await get(at, `/models/crate.glb?v=${a}`)).body).toBe('crate A');
    // Nothing outside a kept build, whatever the version says.
    release(root, C, { 'secret.txt': 'secret' });
    expect((await get(at, `/..%2f..%2f${C}%2fsite%2fsecret.txt?v=${b}`)).body).not.toContain('secret');
  });

  it("answers a picture named by its own content (weapon icons, portraits: ?v=<ten letters of its hash>) with that very picture, else a miss (LD04)", async () => {
    const root = tempRoot();
    const named = (body: string) => createHash('sha256').update(body).digest('hex').slice(0, 10);
    const icon = '/weapon-icons/guns_rifle.webp';
    release(root, A, { 'index.html': '<p>A</p>', 'weapon-icons/guns_rifle.webp': 'rifle, first picture', 'weapon-icons/guns_smg.webp': 'smg', 'portraits/core.ansel.webp': 'ansel' });
    release(root, B, { 'index.html': '<p>B</p>', 'weapon-icons/guns_rifle.webp': 'rifle, drawn again', 'weapon-icons/guns_smg.webp': 'smg', 'portraits/core.ansel.webp': 'ansel' });
    point(root, B);
    const at = await serve(join(root, 'current', 'site'));
    // The served build's, although the letters are no build's commit.
    expect(await get(at, `${icon}?v=${named('rifle, drawn again')}`)).toMatchObject({ status: 200, body: 'rifle, drawn again' });
    expect(await get(at, `/weapon-icons/guns_smg.webp?v=${named('smg')}`)).toMatchObject({ status: 200, body: 'smg' });
    expect(await get(at, `/portraits/core.ansel.webp?v=${named('ansel')}`)).toMatchObject({ status: 200, body: 'ansel' });
    // A tab on A asks for the picture as A had it: that one, from the kept build.
    expect(await get(at, `${icon}?v=${named('rifle, first picture')}`)).toMatchObject({ status: 200, body: 'rifle, first picture' });
    // One no kept build has: a miss, never another picture under its name.
    expect((await get(at, `${icon}?v=${named('rifle, long gone')}`)).status).toBe(404);
    expect((await get(at, `/weapon-icons/guns_none.webp?v=${named('smg')}`)).status).toBe(404);
    // Nothing outside a kept build, whatever its content.
    release(root, C, { 'secret.txt': 'secret' });
    expect((await get(at, `/..%2f..%2f${C}%2fsite%2fsecret.txt?v=${named('secret')}`)).body).not.toContain('secret');
  });

  it('a site served from a plain folder (no kept builds) ignores the version', async () => {
    const root = tempRoot();
    const dir = join(root, 'client', 'dist');
    mkdirSync(join(dir, 'models'), { recursive: true });
    writeFileSync(join(dir, 'index.html'), '<p>dist</p>');
    writeFileSync(join(dir, 'models', 'crate.glb'), 'glb');
    const at = await serve(dir);
    expect((await get(at, '/models/crate.glb?v=0123abc')).body).toBe('glb');
  });
});
