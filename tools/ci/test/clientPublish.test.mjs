// client-release.sh publish against a stand-in GitHub that fails now and then (fakeGh.mjs). What the box needs is
// main-latest's build.json: on 2026-12-31 one HTTP 500 left the release without it for an hour (run 52924301822).
import { execFile } from 'node:child_process';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { root, script, version, tmp, sha, own, state, change, fault, envFor, publish, published, names, text, log, right } from './publishRig.mjs';

describe('publishing when all goes well', () => {
  it('puts up a commit and points at it, then the next one', () => {
    published('a');
    right('a');
    published('a', 'b');
    right('b', ['a']);
    expect(state().tagAt).toBe(sha('b'));
  });

  it('is without build.json for one call at most while it changes', () => {
    published('a');
    const before = log().length;
    published('a', 'b');
    const gone = log().slice(before).filter((l) => / no-pointer$/.test(l));
    expect(gone.length).toBeLessThanOrEqual(1);
    expect(gone.every((l) => l.startsWith('RENAME'))).toBe(true); // never while a file is on its way up
  });
});

describe('one HTTP 500, wherever it falls', () => {
  // Some twenty whole publishings, 40 s on a free machine and near twice that on a busy one: a time limit of its own.
  it('the publishing gets there by itself', { timeout: 240_000 }, async () => {
    published('a');
    const base = join(tmp, 'gh-a');
    const before = log().length;
    published('a', 'b');
    // Every kind of call of an ordinary publishing over an older commit, failed once: before its work, and after it (of
    // the commit's four files, which go the same way, one).
    const all = [...new Set(log().slice(before).map((l) => l.replace(/ (no-)?pointer$/, '')).filter((l) => !l.endsWith('-') && !/ tiletrigger-client-.*\.(json|sha256)$/.test(l)))];
    expect(all.length).toBeGreaterThan(5);
    const want = names();
    const cases = all.flatMap((on) => [false, true].map((after) => ({ on, after })));
    const wrong = [];
    let n = 0;
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (cases.length) {
        const { on, after } = cases.shift();
        const dir = join(tmp, `case-${n++}`);
        cpSync(base, dir, { recursive: true });
        const s = JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8'));
        s.faults = [{ on: `^${on.replace(/[.[\]()*+?^$\\]/g, '\\$&')}$`, after, times: 1 }];
        writeFileSync(join(dir, 'state.json'), JSON.stringify(s));
        const ok = await new Promise((done) => { execFile('bash', [script, 'publish', join(tmp, 'b')], { cwd: root, env: envFor('b', { FAKE_GH: dir }) }, (e) => done(!e)); });
        const end = JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8')).releases.find((r) => r.tag === 'main-latest').assets;
        const pointer = end.find((x) => x.name === 'build.json');
        const whole = JSON.stringify(end.map((x) => x.name).sort()) === JSON.stringify(want) && readFileSync(join(dir, `bytes-${pointer?.id}`), 'utf8').includes(sha('b'));
        if (!ok || !whole) wrong.push(`${on} (${after ? 'after' : 'before'} its work): ${ok ? '' : 'red'} ${whole ? '' : 'not whole'}`);
      }
    }));
    expect(wrong).toEqual([]);
  });

  it('the case of 31 December: the delete of the old build.json fails', () => {
    published('a');
    fault({ on: '(DELETE|RENAME) .*build\\.json' });
    expect(publish('b').ok).toBe(true);
    right('b', ['a']);
  });

  it('an upload that broke off is sent again; what is whole is not', () => {
    fault({ on: 'upload .*sigstore', starter: true });
    expect(publish('a').ok).toBe(true);
    right('a');
    expect(log().filter((l) => /upload .*tar\.gz/.test(l))).toHaveLength(1);
  });
});

describe('GitHub down for longer', () => {
  it('stops red with the old pointer whole; the job run again finishes, sending only what is missing', () => {
    published('a');
    fault({ on: 'upload .*sigstore', times: 99 });
    expect(publish('b').ok).toBe(false);
    expect(JSON.parse(text('build.json')).sha).toBe(sha('a'));
    expect(text('SHA256SUMS')).toContain(sha('a'));
    fault();
    const before = log().length;
    expect(publish('b').ok).toBe(true);
    right('b', ['a']);
    expect(log().slice(before).filter((l) => /upload .*tar\.gz/.test(l))).toEqual([]);
  });

  it("puts the old pointer back when the new one can't take its name", () => {
    published('a');
    fault({ on: 'RENAME next-.*-build\\.json build\\.json', times: 999 }, { on: 'upload .*build\\.json', times: 0 });
    const r = publish('b');
    expect(r.ok).toBe(false);
    expect(JSON.parse(text('build.json')).sha).toBe(sha('a'));
  });

  it("isn't taken for a release that doesn't exist", () => {
    published('a');
    fault({ on: '^(GET release|view) main-latest', times: 99 });
    expect(publish('b').ok).toBe(false);
    expect(log().filter((l) => l.startsWith('create'))).toHaveLength(1); // a's
  });
});

describe('a late re-run of an older commit', () => {
  it('leaves the pointer, the tag and the notes with the newer one', () => {
    published('b');
    const r = publish('a');
    expect(r.ok).toBe(true);
    expect(r.text).toMatch(/::notice title=Pointer kept::/);
    right('b', ['a']);
    expect(state().tagAt).toBe(sha('b'));
    expect(state().releases.find((x) => x.tag === 'main-latest').title).toContain(sha('b'));
  });

  it('with the pointer gone, names the newest commit that is up whole', () => {
    published('b', 'c');
    change((s) => { const m = s.releases.find((r) => r.tag === 'main-latest'); m.assets = m.assets.filter((x) => !['build.json', 'SHA256SUMS', `tiletrigger-client-${sha('c')}.sigstore.json`].includes(x.name)); });
    expect(publish('a').ok).toBe(true);
    expect(JSON.parse(text('build.json')).sha).toBe(sha('b')); // c lacks its attestation
    expect(text('SHA256SUMS')).toContain(sha('b'));
  });

  it("never drops the files of the commit the pointer names, and leaves a pointer it can't place", () => {
    published('c');
    publish('a', { KEEP_MAIN: '1' });
    expect(names()).toEqual(expect.arrayContaining(own('c')));
    change((s) => { s.line = [sha('b'), sha('c')]; });
    expect(publish('a').ok).toBe(false);
    expect(JSON.parse(text('build.json')).sha).toBe(sha('c'));
  });
});

it('ends red when the release does not name the commit in the end, whatever the calls answered', () => {
  published('a');
  // Every read of build.json from here on fails: nothing shows that the pointer is right.
  fault({ on: 'READ build\\.json', times: 999 });
  expect(publish('a').ok).toBe(false);
});

it('finishes a version release that broke off, when its commit runs again', () => {
  change((s) => { s.releases = []; });
  fault({ on: `upload v${version.replaceAll('.', '\\.')} .*sigstore`, times: 99 });
  expect(publish('a').ok).toBe(false);
  fault();
  expect(publish('a').ok).toBe(true);
  expect(names(`v${version}`)).toEqual([...own('a'), 'SHA256SUMS', 'build.json'].sort());
});
