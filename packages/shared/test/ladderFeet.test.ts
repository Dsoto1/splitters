// LADDER-FOOT-HIGH, MapMaker's half: the check names a ladder whose foot hangs too high over the floor in front of it for anyone to walk onto it (more than LADDER_FOOT, the
// game's own reach), with a button that sets its foot down. Found on the owner's own map: two ladders half a metre over the ground that took only a jump.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LADDER_FOOT, applyCommand, builtInSetPieces, expandSetPieces, hangingLadders, invertCommand, issueFix, loadMap, validateMap, type MapDocument, type MapEntity } from '../src/index.ts';
import { makeMap } from './helpers.ts';

type Tile = MapDocument['classicStructure']['tiles'][number];

/** An open yard, 24 m square, with a shed 4 m high on it (its face at z 10, looking at -z) and a ladder on that face, its foot at `foot`. */
function shed(foot: number, more: MapEntity[] = []): MapDocument {
  const tiles: Tile[] = [];
  for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) tiles.push({ id: `yard${x}${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const doc = makeMap(tiles, [
    [0, 0, 0],
    [16, 0, 0],
  ]);
  doc.entities.push(
    { id: 'shed', kind: 'block', position: [8, 0, 13], size: [8, 4, 6], yaw: 0, material: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.5, respawnSeconds: null, health: 100 } as MapEntity,
    { id: 'ladder_1', kind: 'ladder', position: [8, foot, 10], yaw: Math.PI, height: 4 - foot, width: 0.9 } as MapEntity,
    ...more,
  );
  const r = loadMap(doc);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}
const said = (map: MapDocument) => validateMap(map).filter((i) => i.code === 'ladder.foot_high');
const ladder = (map: MapDocument) => map.entities.find((e) => e.id === 'ladder_1') as Extract<MapEntity, { kind: 'ladder' }>;

describe('a ladder that hangs too high', () => {
  it('nothing is said of one the game takes a walker onto', () => {
    for (const foot of [0, 0.2, 0.5, LADDER_FOOT]) expect(said(shed(foot)), `foot at ${foot}`).toEqual([]);
  });

  it('above that it is named, and the button sets its foot on the floor, its top where it was', () => {
    const map = shed(1.2);
    const [issue, ...rest] = said(map);
    expect(rest).toEqual([]);
    expect(issue).toMatchObject({ severity: 'warning', targetId: 'ladder_1' });
    expect(issue!.message).toContain('hangs 1.2 m over the floor');
    const fix = issueFix(map, issue!)!;
    expect(fix.label).toBe('Set its foot on the floor');
    const r = fix.run();
    if ('error' in r) throw new Error(r.error);
    const after = applyCommand(map, r.command);
    expect(said(after)).toEqual([]);
    expect([ladder(after).position[1], ladder(after).height]).toEqual([0, 4]);
    expect(applyCommand(after, invertCommand(r.command))).toEqual(map);
  });

  it('a step or a crate in front of it is a floor to get on from; one beside the way to it is none', () => {
    const step = (x: number) => ({ id: 'step', kind: 'block', position: [x, 0, 9.4], size: [1.2, 0.6, 1.2], yaw: 0, material: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.5, respawnSeconds: null, health: 100 }) as MapEntity;
    expect(said(shed(1.2, [step(8)]))).toEqual([]);
    expect(said(shed(1.2, [step(10)]))).toHaveLength(1);
  });

  it('in deep water a swimmer’s feet count, not the bed; over it, out of their reach, it is named', () => {
    const pool = { id: 'pool', kind: 'water', position: [8, 0, 5], size: [20, 3, 10], liquid: 'water' } as MapEntity;
    expect(said(shed(1.9, [pool]))).toEqual([]);
    expect(said(shed(2.9, [pool]))).toHaveLength(1);
    // A puddle carries nobody up to it.
    expect(said(shed(1.2, [{ ...pool, size: [20, 0.5, 10] } as MapEntity]))).toHaveLength(1);
  });

  it('with nothing to stand on in front of it there is no button', () => {
    const map = shed(0);
    // The same ladder on the shed's far side, where the yard has ended.
    const far = { ...map, entities: map.entities.map((e) => (e.id === 'ladder_1' ? ({ ...e, position: [8, 0, 24], yaw: 0 } as MapEntity) : e)) };
    const [issue] = said(far);
    expect(issue?.message).toContain('nothing to stand on');
    expect(issueFix(far, issue!)).toBeNull();
  });

  it('no official map has one', () => {
    const maps = new URL('../../../maps/', import.meta.url);
    let ladders = 0;
    for (const f of readdirSync(maps).filter((n) => n.endsWith('.json'))) {
      const text = readFileSync(new URL(f, maps), 'utf8');
      if (!text.includes('"ladder"') && !text.includes('"setPieces"')) continue;
      const r = loadMap(text);
      if (!r.ok) throw new Error(f);
      // (As the check sees it: with the ladders its structures bring.)
      const { map } = expandSetPieces(r.map, builtInSetPieces());
      ladders += map.entities.filter((e) => e.kind === 'ladder').length;
      expect(hangingLadders(map), f).toEqual([]);
    }
    expect(ladders).toBeGreaterThan(100);
  }, 120_000);
});
