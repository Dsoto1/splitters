// Green trains land themselves (tools/ci/autoland.mjs): the decision (green/red, waiting, docs-only or code moves on
// main, lock states), QUEUE's Ready to land → Done, and whole landings against scratch repositories.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { autoland, autolandDecision, landedEntries, moveToDone } from '../autoland.mjs';
import { readyEntries } from '../train.mjs';
import { heldMessage, lockMessage, parseLock, readLock, takeLock } from '../landingLock.mjs';

const at = new Date('2026-12-01T10:00:00.000Z');
const train = 'check/train-20261201-100000';
const tip = 'a'.repeat(40);
const lock = parseLock(heldMessage({ holder: 'lead', train, at }));
const green = { id: 101, head_sha: tip, status: 'completed', conclusion: 'success', html_url: 'u' };

describe('the decision', () => {
  const base = { lock, trigger: train, tip, run: green, mainMove: 'none' };

  it('lands a green train when main has not moved, or moved only by docs', () => {
    expect(autolandDecision(base)).toMatchObject({ act: 'land', branch: train, sha: tip });
    expect(autolandDecision({ ...base, mainMove: 'docs' })).toMatchObject({ act: 'land', why: expect.stringMatching(/only docs/) });
    // From Run workflow (no trigger branch) too, and a single branch the lead marked.
    expect(autolandDecision({ ...base, trigger: null }).act).toBe('land');
    const single = parseLock(heldMessage({ holder: 'lead', train: 'check/fixes-20261201', at }));
    expect(autolandDecision({ ...base, lock: single, trigger: 'check/fixes-20261201' }).act).toBe('land');
  });

  it('tells the holder when the run is red, main moved with code, or it is not set up', () => {
    expect(autolandDecision({ ...base, run: { ...green, conclusion: 'failure' } })).toMatchObject({ act: 'note', why: expect.stringMatching(/ended failure/) });
    const code = autolandDecision({ ...base, mainMove: 'code', codePaths: ['a.ts', 'b.ts', 'c.ts', 'd.ts', 'e.ts', 'f.ts'] });
    expect(code).toMatchObject({ act: 'note' });
    expect(code.why).toMatch(/main moved with code .*a\.ts.*and 1 more.*run the train again/);
    expect(autolandDecision({ ...base, canLand: false })).toMatchObject({ act: 'note', why: expect.stringMatching(/AUTOLAND_TOKEN/) });
    expect(autolandDecision({ ...base, tip: null })).toMatchObject({ act: 'note', why: expect.stringMatching(/not on origin/) });
  });

  it('waits, changing nothing, while the run is going, missing or for an older push', () => {
    expect(autolandDecision({ ...base, run: { ...green, status: 'in_progress', conclusion: null } }).act).toBe('none');
    expect(autolandDecision({ ...base, run: null }).act).toBe('none');
    expect(autolandDecision({ ...base, run: { ...green, head_sha: 'b'.repeat(40), conclusion: 'failure' } }).act).toBe('none');
    expect(autolandDecision({ ...base, onMain: true }).why).toMatch(/in main already/);
  });

  it('leaves alone a free lock, a lock by hand, another train, and an opt-out', () => {
    expect(autolandDecision({ ...base, lock: { held: false } })).toMatchObject({ act: 'none', why: expect.stringMatching(/free/) });
    expect(autolandDecision({ ...base, lock: parseLock(heldMessage({ holder: 'lead', at })) })).toMatchObject({ act: 'none', why: expect.stringMatching(/not a check branch/) });
    expect(autolandDecision({ ...base, trigger: 'check/other' })).toMatchObject({ act: 'none', why: expect.stringMatching(/isn't the train/) });
    const off = parseLock(lockMessage(heldMessage({ holder: 'lead', train, at }), { autoland: false }));
    expect(off.autoland).toBe(false);
    expect(autolandDecision({ ...base, lock: off })).toMatchObject({ act: 'none', why: expect.stringMatching(/autoland is off/) });
  });
});

describe('QUEUE: Ready to land → Done', () => {
  const queue = [
    '# Q',
    '## Ready to land',
    '(`branch · green sha · run`)',
    '- `wip/a` · 1234567 · run 46000000001 (lane A, fix batch)',
    '- `wip/b` · 89abcde · run 46000000002',
    '- `wip/c` · fedcba9 · run 46000000003',
    '',
    '## Features',
    '- `wip/a` · 1234567 · run 46000000001 (lane A, fix batch)',
    '## Done (last week)',
    '- **2026-11-30** older',
    '',
  ].join('\n');
  const entries = [
    { branch: 'wip/a', sha: '1234567', run: 46000000001, notes: '(lane A, fix batch)', line: '- `wip/a` · 1234567 · run 46000000001 (lane A, fix batch)' },
    { branch: 'wip/b', sha: '89abcde', run: 46000000002, line: '- `wip/b` · 89abcde · run 46000000002' },
  ];

  it('a train: its entries leave Ready to land (only there), one dated line names branch, sha and run', () => {
    const out = moveToDone(queue, { entries, date: '2026-12-01', branch: train, sha: tip, runId: 101, holder: 'lead' }).split('\n');
    expect(out.slice(1, 5)).toEqual(['## Ready to land', '(`branch · green sha · run`)', '- `wip/c` · fedcba9 · run 46000000003', '']);
    expect(out).toContain('- `wip/a` · 1234567 · run 46000000001 (lane A, fix batch)'); // the Features line stays
    const done = out.indexOf('## Done (last week)');
    expect(out[done + 1]).toBe(`- **2026-12-01** train ${train} (aaaaaaaa, run 101), landed by CI (autoland) for lead: \`wip/a\` (lane A, fix batch); \`wip/b\`.`);
    expect(out[done + 2]).toBe('- **2026-11-30** older');
  });

  it('entries written with linked runs (2026-12-02\'s trains): read, moved, notes kept; entries already on main cleared unnamed', () => {
    const url = (n) => `https://github.com/o/r/actions/runs/${n}`;
    const q = [
      '## Ready to land',
      `- \`wip/fix-ipad-flow\` · f2920765a · [46959911506](${url(46959911506)}) (the ipad flow, test-only)`,
      `- \`wip/fix-fireteams-null\` · ab735a47b · [run 46981823473](${url(46981823473)}) (the fireteams flake)`,
      `- \`wip/old\` · 0011223 · run [46000000009](${url(46000000009)})`,
      '',
      '## Done (last week)',
    ].join('\n');
    const e = readyEntries(q);
    expect(e.map((x) => [x.branch, x.sha, x.run, x.notes])).toEqual([
      ['wip/fix-ipad-flow', 'f2920765a', 46959911506, '(the ipad flow, test-only)'],
      ['wip/fix-fireteams-null', 'ab735a47b', 46981823473, '(the fireteams flake)'],
      ['wip/old', '0011223', 46000000009, ''],
    ]);
    const onMain = new Set(['0011223']);
    const inTrain = new Set(['f2920765a', 'ab735a47b', '0011223']);
    const contains = (a, ref) => (ref === 'main' ? onMain : inTrain).has(a);
    const { landed, stale } = landedEntries(e, { contains, train: 'T', oldMain: 'main' });
    expect(landed.map((x) => x.branch)).toEqual(['wip/fix-ipad-flow', 'wip/fix-fireteams-null']);
    expect(stale.map((x) => x.branch)).toEqual(['wip/old']);
    const out = moveToDone(q, { entries: landed, stale, date: '2026-12-02', branch: train, sha: tip, runId: 9, holder: 'lead' });
    expect(out).not.toMatch(/^- `wip\//m);
    expect(out).toContain(`for lead: \`wip/fix-ipad-flow\` (the ipad flow, test-only); \`wip/fix-fireteams-null\` (the fireteams flake).`);
    expect(out).not.toContain('wip/old');
  });

  it('a single branch, and no entries', () => {
    const one = moveToDone(queue, { entries: entries.slice(1), date: '2026-12-01', branch: 'check/b', sha: tip, runId: 7, holder: 'lead' });
    expect(one).toContain('- **2026-12-01** `wip/b` (green aaaaaaaa, run 7 on check/b), landed alone by CI (autoland) for lead.');
    const none = moveToDone('# Q\n', { entries: [], date: '2026-12-01', branch: 'check/x', sha: tip, runId: 7, holder: 'lead' });
    expect(none).toBe('# Q\n\n## Done (last week)\n- **2026-12-01** `check/x` (green aaaaaaaa, run 7 on check/x), landed alone by CI (autoland) for lead.\n');
  });
});

describe('landings (scratch repositories)', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'tt-autoland-'));
  afterAll(() => rmSync(tmp, { recursive: true, force: true }), 60_000);
  const origin = join(tmp, 'origin.git');
  const lead = join(tmp, 'lead');
  const ci = join(tmp, 'ci');
  const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const write = (cwd, files) => {
    for (const [f, t] of Object.entries(files)) {
      mkdirSync(join(cwd, f, '..'), { recursive: true });
      writeFileSync(join(cwd, f), t);
    }
    git(cwd, 'add', '-A');
  };
  const queueWith = (ready) => `# Q\n## Ready to land\n${ready.join('\n')}\n\n## Done (last week)\n- **2026-11-30** older\n`;
  /** Main's next commit (by another session). */
  const onMain = (files, msg) => {
    git(lead, 'fetch', '-q', 'origin');
    git(lead, 'checkout', '-q', '-B', 'tmp-main', 'origin/main');
    write(lead, files);
    git(lead, 'commit', '-qm', msg);
    git(lead, 'push', '-q', 'origin', 'HEAD:main');
  };
  /** A branch with a code change, its Ready entry on main, and a train of it pushed to `name` with the lock taken. */
  const trainOf = (name, file, text, holder = 'lead', autoland = true) => {
    git(lead, 'fetch', '-q', 'origin');
    git(lead, 'checkout', '-q', '-B', `wip/${name}`, 'origin/main');
    write(lead, { [file]: text });
    git(lead, 'commit', '-qm', name);
    git(lead, 'push', '-q', 'origin', `wip/${name}`);
    const sha = git(lead, 'rev-parse', 'HEAD');
    const queue = git(lead, 'show', 'origin/main:docs/QUEUE.md').replace('## Ready to land\n', `## Ready to land\n- \`wip/${name}\` · ${sha.slice(0, 9)} · run 46000000${String(name.length).padStart(3, '0')} (lane A)\n`);
    onMain({ 'docs/QUEUE.md': queue }, `QUEUE: ${name} ready`);
    git(lead, 'checkout', '-q', '-B', 'cand', 'origin/main');
    git(lead, 'merge', '-q', '--no-ff', '--no-edit', `wip/${name}`);
    const cand = git(lead, 'rev-parse', 'HEAD');
    const branch = `check/train-${name}`;
    git(lead, 'push', '-q', 'origin', `HEAD:${branch}`);
    takeLock(lead, { holder, train: branch, now: at, autoland });
    return { branch, cand };
  };
  const runFor = (sha, conclusion = 'success') => () => ({ id: 555, head_sha: sha, status: 'completed', conclusion, html_url: 'https://example.invalid/run/555' });
  const lockMsg = () => git(origin, 'log', '-1', '--format=%B', 'landing-lock');
  const main = () => git(origin, 'rev-parse', 'main');
  const env = { now: new Date('2026-12-01T11:00:00.000Z') };

  git(tmp, 'init', '-q', '--bare', '-b', 'main', origin);
  git(tmp, 'clone', '-q', origin, lead);
  write(lead, { 'code.ts': 'one\n', 'docs/QUEUE.md': queueWith([]), 'HANDOFF.md': '# H\n- note\n', 'docs/GUIDE.md': 'guide\n' });
  git(lead, 'commit', '-qm', 'base');
  git(lead, 'push', '-q', 'origin', 'HEAD:main');
  git(tmp, 'clone', '-q', origin, ci);

  it('a free lock: nothing happens', () => {
    const before = main();
    expect(autoland({ root: ci, getRun: () => null, ...env })).toMatchObject({ act: 'none', why: expect.stringMatching(/free/) });
    expect(main()).toBe(before);
  });

  it('green, main unmoved: main is the train plus the QUEUE move, the lock freed', () => {
    const { branch, cand } = trainOf('one', 'code.ts', 'one\nfrom one\n');
    const r = autoland({ root: ci, getRun: runFor(cand), trigger: branch, ...env });
    expect(r.act, r.why).toBe('landed');
    expect(git(origin, 'rev-parse', 'main^')).toBe(cand);
    expect(git(origin, 'show', 'main:code.ts')).toBe('one\nfrom one');
    const q = git(origin, 'show', 'main:docs/QUEUE.md');
    expect(q).not.toMatch(/## Ready to land\n- `wip\/one`/);
    expect(q).toMatch(new RegExp(`## Done \\(last week\\)\\n- \\*\\*2026-12-01\\*\\* train ${branch} \\(${cand.slice(0, 8)}, run 555\\), landed by CI \\(autoland\\) for lead: \`wip/one\` \\(lane A\\)\\.\\n- \\*\\*2026-11-30\\*\\* older`));
    expect(lockMsg()).toMatch(/^free\n\nWas: the landing lock is held by lead, train check\/train-one.*landed by CI \(autoland\): main at/);
    // Woken again for the same branch: nothing (the lock is free now).
    expect(autoland({ root: ci, getRun: runFor(cand), trigger: branch, ...env }).act).toBe('none');
  });

  it('green, main moved only by docs: main\'s docs merged in (notes as a union), entries to Done', () => {
    const { branch, cand } = trainOf('two', 'code.ts', 'one\nfrom one\nfrom two\n');
    onMain({ 'docs/GUIDE.md': 'guide\nmore\n', 'HANDOFF.md': '# H\n- note\n- main note\n' }, 'docs on main');
    const mainDocs = main();
    const r = autoland({ root: ci, getRun: runFor(cand), trigger: branch, ...env });
    expect(r.act, r.why).toBe('landed');
    expect(git(origin, 'merge-base', '--is-ancestor', mainDocs, 'main')).toBe('');
    expect(git(origin, 'merge-base', '--is-ancestor', cand, 'main')).toBe('');
    expect(git(origin, 'show', 'main:docs/GUIDE.md')).toBe('guide\nmore');
    expect(git(origin, 'show', 'main:code.ts')).toBe('one\nfrom one\nfrom two');
    expect(git(origin, 'show', 'main:docs/QUEUE.md')).toMatch(/train check\/train-two .*`wip\/two` \(lane A\)/);
    expect(git(origin, 'diff', '--name-only', cand, 'main').split('\n').sort()).toEqual(['HANDOFF.md', 'docs/GUIDE.md', 'docs/QUEUE.md']);
    expect(parseLock(lockMsg()).held).toBe(false);
  });

  it('today\'s case: the entry (a linked run) on the branch after its green sha, the train merging the branch tip', () => {
    // The branch: a code commit (checked green), then a docs commit adding its own Ready to land line, as the lead
    // asks of a fix batch; an older entry already on main sits on the list too.
    git(lead, 'fetch', '-q', 'origin');
    const stale = git(lead, 'rev-parse', 'origin/main~1');
    git(lead, 'checkout', '-q', '-B', 'wip/six', 'origin/main');
    write(lead, { 'code.ts': 'six\n' });
    git(lead, 'commit', '-qm', 'six');
    const greenSha = git(lead, 'rev-parse', 'HEAD');
    const runUrl = 'https://github.com/o/r/actions/runs/46981823473';
    const queue = git(lead, 'show', 'HEAD:docs/QUEUE.md').replace('## Ready to land\n', `## Ready to land\n- \`wip/old\` · ${stale.slice(0, 9)} · [46000000009](https://example.invalid/r/46000000009) (landed before)\n- \`wip/six\` · ${greenSha.slice(0, 9)} · [46981823473](${runUrl}) (lane A, six)\n`);
    write(lead, { 'docs/QUEUE.md': queue, 'HANDOFF.md': '# H\n- note\n- six is green\n' });
    git(lead, 'commit', '-qm', 'QUEUE: wip/six ready');
    git(lead, 'push', '-q', 'origin', 'wip/six');
    git(lead, 'checkout', '-q', '-B', 'cand', 'origin/main');
    git(lead, 'merge', '-q', '--no-ff', '--no-edit', 'wip/six');
    const cand = git(lead, 'rev-parse', 'HEAD');
    const branch = 'check/train-six';
    git(lead, 'push', '-q', 'origin', `HEAD:${branch}`);
    takeLock(lead, { holder: 'lead', train: branch, now: at });
    const r = autoland({ root: ci, getRun: runFor(cand), trigger: branch, ...env });
    expect(r.act, r.why).toBe('landed');
    const q = git(origin, 'show', 'main:docs/QUEUE.md');
    expect(q).not.toMatch(/## Ready to land\n- /);
    expect(q).not.toContain('wip/old');
    expect(q).toMatch(new RegExp(`## Done \\(last week\\)\\n- \\*\\*2026-12-01\\*\\* train ${branch} \\(${cand.slice(0, 8)}, run 555\\), landed by CI \\(autoland\\) for lead: \`wip/six\` \\(lane A, six\\)\\.`));
  });

  it('red: main untouched, the reason in the lock once, the lock still the holder\'s', () => {
    const { branch, cand } = trainOf('three', 'code.ts', 'three\n');
    const before = main();
    const r = autoland({ root: ci, getRun: runFor(cand, 'failure'), trigger: branch, ...env });
    expect(r).toMatchObject({ act: 'noted', why: expect.stringMatching(/ended failure/) });
    expect(main()).toBe(before);
    const state = readLock(ci).state;
    expect(state).toMatchObject({ held: true, holder: 'lead', train: branch, at, note: expect.stringMatching(/ended failure/) });
    const tip = git(origin, 'rev-parse', 'landing-lock');
    expect(autoland({ root: ci, getRun: runFor(cand, 'failure'), trigger: branch, ...env }).act).toBe('none');
    expect(git(origin, 'rev-parse', 'landing-lock')).toBe(tip);
  });

  it('main moved with code: main untouched, the holder told; an opt-out is left alone', () => {
    const { branch, cand } = trainOf('four', 'code.ts', 'four\n');
    onMain({ 'other.ts': 'x\n' }, 'code on main');
    const before = main();
    const r = autoland({ root: ci, getRun: runFor(cand), trigger: branch, ...env });
    expect(r).toMatchObject({ act: 'noted', why: expect.stringMatching(/main moved with code .*other\.ts/) });
    expect(main()).toBe(before);
    // The holder opts out (the same train, --no-autoland): CI leaves it.
    takeLock(lead, { holder: 'lead', train: branch, now: at, autoland: false });
    expect(readLock(ci).state.autoland).toBe(false);
    expect(autoland({ root: ci, getRun: runFor(cand), trigger: branch, ...env })).toMatchObject({ act: 'none', why: expect.stringMatching(/autoland is off/) });
  });

  it('main\'s docs that conflict outside the notes: nothing on main, the holder told', () => {
    const { branch, cand } = trainOf('five', 'docs/GUIDE.md', 'guide from five\n');
    onMain({ 'docs/GUIDE.md': 'guide from main\n' }, 'docs on main');
    const before = main();
    const r = autoland({ root: ci, getRun: runFor(cand), trigger: branch, ...env });
    expect(r).toMatchObject({ act: 'noted', why: expect.stringMatching(/conflict with check\/train-five in docs\/GUIDE\.md/) });
    expect(main()).toBe(before);
  });
});
