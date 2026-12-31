// client-release.sh publish stopped dead (a runner lost, a job cancelled) while main-latest's two pointers change
// (build.json, which boxes read, and SHA256SUMS): what a box meets then, and what the next run makes of it.
import { describe, expect, it } from 'vitest';
import { version, sha, own, change, fault, publish, published, assets, names, text, log, right } from './publishRig.mjs';

describe('stopped dead while the two pointers change', () => {
  const POINTERS = ['SHA256SUMS', 'build.json'];
  const named = () => ({ json: JSON.parse(text('build.json') ?? 'null')?.sha?.[0] ?? 'missing', sums: /client-(.)/.exec(text('SHA256SUMS') ?? '')?.[1] ?? 'missing' });
  /** What an updater does (every version): build.json, then the four files of the commit it names; the sums must match. */
  const updaterGets = () => {
    const { json: c } = named();
    if (c === 'missing') return 'no build published: nothing installed';
    expect(names()).toEqual(expect.arrayContaining(own(c)));
    for (const x of text(`tiletrigger-client-${sha(c)}.sha256`).trim().split('\n')) expect(assets().find((a) => a.name === x.slice(66))?.digest).toBe(`sha256:${x.slice(0, 64)}`);
    return c;
  };
  /** After the recovery: both read back once nothing changed any more, in that run. */
  const readBack = (from) => {
    const l = log().slice(from).map((x) => x.replace(/ (no-)?pointer$/, ''));
    const last = l.findLastIndex((x) => /^(upload|RENAME|DELETE) .*(SHA256SUMS|build\.json)$/.test(x));
    for (const p of POINTERS) expect(l.slice(last + 1)).toContain(`READ ${p}`);
  };
  const BETWEEN = { on: '^upload main-latest next-\\w+-build\\.json$', kill: true };

  it('between the two: a box still gets the commit before, whole; the next run puts both right and reads both back', () => {
    published('a');
    fault(BETWEEN);
    expect(publish('b').ok).toBe(false);
    expect(named()).toEqual({ json: 'a', sums: 'b' });
    expect(updaterGets()).toBe('a');
    const from = log().length;
    expect(publish('b').ok).toBe(true);
    right('b', ['a']);
    readBack(from);
  });

  it('between the two, and the next run is a newer commit, or a late one of the older: both name one commit', () => {
    for (const [next, also] of [['c', ['a', 'b']], ['a', ['b']]]) {
      published('a');
      fault(BETWEEN);
      publish('b');
      const from = log().length;
      expect(publish(next).ok, next).toBe(true);
      right(next, also);
      readBack(from);
    }
  });

  it('at every other step of the change: never a commit that is not whole, and the next run puts both right', () => {
    published('a');
    const from = log().length;
    published('a', 'b');
    const steps = [...new Set(log().slice(from).map((l) => l.replace(/ (no-)?pointer$/, '')).filter((l) => /^(upload|RENAME|DELETE) .*(SHA256SUMS|build\.json)$/.test(l)))];
    expect(steps.length).toBe(8); // for each: up beside it, two renames, the old one gone
    const met = [];
    for (const on of steps) {
      published('a');
      fault({ on: `^${on.replaceAll('.', '\\.')}$`, after: true, kill: true });
      expect(publish('b').ok, on).toBe(false);
      met.push(updaterGets());
      const again = log().length;
      expect(publish('b').ok, on).toBe(true);
      right('b', ['a']);
      readBack(again);
    }
    // SHA256SUMS' four steps and build.json's upload: still a. Its first rename: none, for that one call. Then b.
    expect(met).toEqual(['a', 'a', 'a', 'a', 'a', 'no build published: nothing installed', 'b', 'b']);
  });

  it('a digest that reads back wrong ends the run red, in either file', () => {
    for (const p of POINTERS) {
      published('a');
      fault({ on: `^READ ${p.replace('.', '\\.')}$`, garble: true, times: 999 });
      expect(publish('b').ok, p).toBe(false);
    }
  });
});
