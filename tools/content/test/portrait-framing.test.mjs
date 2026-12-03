import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOT, applyChangeSet, context, loadRepo } from '../apply-character-edits.mjs';
import { CHANGE_SET_FORMAT, CHANGE_SET_VERSION, buildChangeSet, validateChangeSet } from '../character-edits-format.mjs';
import { manifestProblems, portraitFramingSource, staleShippedPortraits } from '../character-manifests.mjs';
import { directionAngles, framingStamp, portraitCamera, portraitDirection, portraitProblems, samePortrait, tidyPortrait } from '../portrait-framing.mjs';

/** The owner's portrait framing (the Character Manager's Portrait tab; docs/CHARACTERS.md, "Portrait framing"). */

const FILES = ['packages/client/public/portraits/core.abe.webp', 'packages/client/public/portraits/core.mei.webp', 'content/characters', 'packages/shared/src/content/looks.ts', 'packages/shared/src/content/botNames.ts', 'content/npcs.json', 'content/meshy.lock.json', 'content/grip-fit.json', 'packages/client/src/frontend/portraitIndex.ts', 'content/portrait-stamps.json', 'docs/QUEUE.md'];
let root;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'portrait-framing-'));
  for (const f of FILES) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    cpSync(join(ROOT, f), join(root, f), { recursive: true });
  }
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const cs = (characters) => ({ format: CHANGE_SET_FORMAT, version: CHANGE_SET_VERSION, created: '2026-12-01T10:00:00Z', from: 'test', characters });
const apply = (characters) => applyChangeSet(cs(characters), { root, day: '2026-12-01' });
const problemsOf = (characters) => validateChangeSet(cs(characters), context(loadRepo(root))).problems;
const manifestText = (id) => readFileSync(join(root, `content/characters/${id}.json`), 'utf8');
const FRAMING = { yaw: -25.43, pitch: 6.08, distance: 0.6381, offset: [0.01234, -0.05, 0], pose: 'idle' };

describe('portrait framing: the format', () => {
  it('a framing is checked: numbers in range, a known pose, clip and time only with pose clip', () => {
    expect(portraitProblems(FRAMING)).toEqual([]);
    expect(portraitProblems({ ...FRAMING, pose: 'clip', clip: 'clip_walk', time: 0.4 })).toEqual([]);
    expect(portraitProblems(null).join()).toMatch(/yaw, pitch/);
    const bad = portraitProblems({ yaw: 400, pitch: -90, distance: 9, offset: [0, 2], pose: 'dance', colour: 'red' }).join('\n');
    for (const k of ['yaw', 'pitch', 'distance', 'offset', 'pose', 'colour: unknown']) expect(bad).toMatch(new RegExp(`portrait\\.${k}`));
    expect(portraitProblems({ ...FRAMING, pose: 'clip' }).join()).toMatch(/clip: with pose clip/);
    expect(portraitProblems({ ...FRAMING, pose: 'clip', clip: 'clip_walk', time: -1 }).join()).toMatch(/time/);
    expect(portraitProblems({ ...FRAMING, clip: 'clip_walk' }).join()).toMatch(/only with pose clip/);
  });

  it('tidied: rounded short, keys in order, the same framing compares equal', () => {
    expect(tidyPortrait({ pose: 'idle', offset: [0.01234, -0.0004, 0], distance: 0.6381, pitch: 6.08, yaw: -25.43 })).toEqual({ yaw: -25.4, pitch: 6.1, distance: 0.638, offset: [0.012, 0, 0], pose: 'idle' });
    expect(samePortrait(FRAMING, tidyPortrait(FRAMING))).toBe(true);
    expect(samePortrait(FRAMING, { ...FRAMING, yaw: 10 })).toBe(false);
    expect(samePortrait(null, undefined)).toBe(true);
    expect(samePortrait(null, FRAMING)).toBe(false);
  });

  it('the camera stands at the distance along yaw and pitch from the aim point plus the offset', () => {
    const { position, target } = portraitCamera([0, 1.6, 0], 2, { yaw: 90, pitch: 0, distance: 0.5, offset: [0, 0.1, 0], pose: 'idle' });
    expect(target[1]).toBeCloseTo(1.7);
    expect(position[0]).toBeCloseTo(1);
    expect(position[1]).toBeCloseTo(1.7);
    expect(position[2]).toBeCloseTo(0);
    const a = directionAngles(portraitDirection(14.6, 3.6));
    expect(a.yaw).toBeCloseTo(14.6);
    expect(a.pitch).toBeCloseTo(3.6);
  });

  it('a change set carries a portrait entry (tidied) or null (back to automatic), and refuses a bad one', () => {
    const set = buildChangeSet({ 'core.abe': { portrait: FRAMING }, 'core.mei': { portrait: null } }, { created: 'now' });
    expect(set.characters['core.abe'].portrait).toEqual(tidyPortrait(FRAMING));
    expect(set.characters['core.mei'].portrait).toBeNull();
    expect(problemsOf({ 'core.abe': { portrait: FRAMING }, 'core.mei': { portrait: null } })).toEqual([]);
    expect(problemsOf({ 'core.abe': { portrait: { ...FRAMING, distance: 0 } } }).join()).toMatch(/characters\.core\.abe\.portrait\.distance/);
    expect(problemsOf({ 'core.abe': { portrait: 'close-up' } }).join()).toMatch(/portrait: \{ yaw/);
  });

  it('a manifest\'s portrait is checked with the others', () => {
    const m = JSON.parse(manifestText('meshy_abe'));
    expect(manifestProblems({ ...m, portrait: tidyPortrait(FRAMING) }, 'meshy_abe.json')).toEqual([]);
    expect(manifestProblems({ ...m, portrait: { ...FRAMING, pose: 'sit' } }, 'meshy_abe.json').join()).toMatch(/portrait\.pose/);
  });
});

describe('portrait framing: applying it', () => {
  it('writes the framing into the manifest (before notes), keeps the rest byte for byte, and the generator lists it', () => {
    const before = manifestText('meshy_abe');
    const r = apply({ 'core.abe': { portrait: FRAMING } });
    expect(r.problems).toEqual([]);
    expect(r.written).toContain('content/characters/meshy_abe.json');
    expect(r.summary.join()).toMatch(/core\.abe.*portrait framing: yaw -25\.4°, pitch 6\.1°, distance ×0\.638, offset \[0\.012, -0\.05, 0\] m, pose idle/);
    const after = manifestText('meshy_abe');
    const m = JSON.parse(after);
    expect(m.portrait).toEqual(tidyPortrait(FRAMING));
    expect(Object.keys(m).indexOf('portrait')).toBe(Object.keys(m).indexOf('notes') - 1);
    // Every other line as it was.
    const lines = (t) => t.split('\n').filter((l) => !/"(portrait|yaw|pitch|distance|offset|pose)"|^\s*\},?$/.test(l));
    expect(lines(after)).toEqual(lines(before));
    expect(portraitFramingSource([m])).toContain(`'core.abe': ${JSON.stringify(tidyPortrait(FRAMING))},`);
  });

  it('a clip frame keeps its clip and time', () => {
    expect(apply({ 'core.abe': { portrait: { ...FRAMING, pose: 'clip', clip: 'clip_walk', time: 0.333 } } }).problems).toEqual([]);
    expect(JSON.parse(manifestText('meshy_abe')).portrait).toMatchObject({ pose: 'clip', clip: 'clip_walk', time: 0.33 });
  });

  it('Reset to automatic (null) takes the framing away; the same framing again changes nothing', () => {
    apply({ 'core.abe': { portrait: FRAMING } });
    expect(apply({ 'core.abe': { portrait: FRAMING } }).written).toEqual([]);
    const r = apply({ 'core.abe': { portrait: null } });
    expect(r.summary.join()).toMatch(/portrait framing back to automatic/);
    expect(JSON.parse(manifestText('meshy_abe')).portrait).toBeUndefined();
    expect(apply({ 'core.abe': { portrait: null } }).written).toEqual([]);
  });

  it('a bad framing writes nothing', () => {
    const before = manifestText('meshy_abe');
    const r = apply({ 'core.abe': { portrait: { ...FRAMING, yaw: 'left' } } });
    expect(r.problems.join()).toMatch(/portrait\.yaw/);
    expect(r.written).toEqual([]);
    expect(manifestText('meshy_abe')).toBe(before);
    // A manifest edited by hand with a bad framing is caught by the manifest check too.
    // (Parsed and written back: the manifest may already carry the owner's framing.)
    writeFileSync(join(root, 'content/characters/meshy_abe.json'), `${JSON.stringify({ ...JSON.parse(before), portrait: { yaw: 0 } }, null, 2)}\n`);
    expect(apply({ 'core.abe': { name: 'Honest Abe' } }).problems.join()).toMatch(/after the edits.*portrait/);
  });
});

describe('portrait framing: a saved framing reaches the menu before the next capture (QUEUE Bugs, 2026-12-02)', () => {
  const index = () => readFileSync(join(root, 'packages/client/src/frontend/portraitIndex.ts'), 'utf8');
  const shipped = (look) => existsSync(join(root, `packages/client/public/portraits/${look}.webp`));

  it('a framing\'s stamp: auto for none, the same for the same framing once tidied, another for another', () => {
    expect(framingStamp(null)).toBe('auto');
    expect(framingStamp(FRAMING)).toMatch(/^[0-9a-f]{8}$/);
    expect(framingStamp(tidyPortrait(FRAMING))).toBe(framingStamp(FRAMING));
    expect(framingStamp({ ...FRAMING, yaw: 10 })).not.toBe(framingStamp(FRAMING));
  });

  it('the index keeps a picture only while its stamp is the manifest\'s framing now', () => {
    const list = [{ look: 'core.a', portrait: FRAMING }, { look: 'core.b', portrait: { ...FRAMING, yaw: 3 } }, { look: 'core.c' }, { look: 'core.q', status: 'queued', portrait: FRAMING }];
    const text = [
      'export const SHIPPED_PORTRAITS = {',
      "  'core.a': 'core.a.webp?v=1',",
      "  'core.b': 'core.b.webp?v=2',",
      "  'core.c': 'core.c.webp?v=3',",
      "  'core.d': 'core.d.webp?v=4',",
      "  'npc:soldier': 'npc_soldier.webp?v=5',",
      '};',
      '',
    ].join('\n');
    const stamps = { 'core.a': framingStamp(FRAMING), 'core.b': framingStamp(FRAMING), 'core.c': 'auto', 'npc:soldier': 'auto' };
    const r = staleShippedPortraits(text, list, stamps);
    expect(r.stale).toEqual([{ look: 'core.b', file: 'core.b.webp' }, { look: 'core.d', file: 'core.d.webp' }]);
    expect(r.stamps).toEqual({ 'core.a': framingStamp(FRAMING), 'core.c': 'auto', 'npc:soldier': 'auto' });
    expect(r.text).not.toMatch(/core\.b|core\.d/);
    expect(r.text).toMatch(/'core\.a'.*\n.*'core\.c'.*\n.*'npc:soldier'/);
  });

  it('the shipped index matches the manifests\' framings now (nothing stale)', () => {
    const stamps = JSON.parse(readFileSync(join(root, 'content/portrait-stamps.json'), 'utf8'));
    expect(staleShippedPortraits(index(), [...loadRepo(root).manifests.values()].map((m) => m.file), stamps).stale).toEqual([]);
    // Every shipped picture has its stamp, and the index itself carries none (the menu's first JS stays as it was).
    expect(Object.keys(stamps).length).toBe([...index().matchAll(/^ {2}'/gm)].length);
    expect(index()).not.toMatch(/&f=/);
  });

  it('applying a framing sets that look\'s shipped picture aside (the menu renders it live); the others stay', () => {
    expect(index()).toMatch(/'core\.abe':/);
    expect(shipped('core.abe')).toBe(true);
    const r = apply({ 'core.abe': { portrait: FRAMING } });
    expect(r.problems).toEqual([]);
    expect(index()).not.toMatch(/'core\.abe':/);
    expect(index()).toMatch(/'core\.mei':/);
    expect(shipped('core.abe')).toBe(false);
    expect(JSON.parse(readFileSync(join(root, 'content/portrait-stamps.json'), 'utf8'))).not.toHaveProperty(['core.abe']);
    expect(shipped('core.mei')).toBe(true);
    expect(r.deleted).toContain('packages/client/public/portraits/core.abe.webp');
    expect(r.summary.join('\n')).toMatch(/rendered live until the next capture.*core\.abe/);
    // Back to automatic: nothing shipped for it to set aside now.
    expect(apply({ 'core.abe': { portrait: null } }).summary.join()).not.toMatch(/rendered live/);
    // A name change alone keeps the picture.
    const mei = index().match(/^ {2}'core\.mei'.*$/m)[0];
    apply({ 'core.mei': { name: 'Mei Two' } });
    expect(index()).toContain(mei);
    expect(shipped('core.mei')).toBe(true);
  });
});
