import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildMapGeometry, builtInSetPieces, expandSetPieces, mapGroundBores, terrainUnderFloors, terrainUnderFloorsAgain, withPathsLaid, type MapDocument, type TerrainData, type WorldBox } from '../src/index.ts';

// The ground under the floors after an edit (MapMaker, after every one): only what lies round the edit is worked out
// again, and it is the very ground working out all of it gives.

type Ground = MapDocument & { terrain: TerrainData };
function played(id: string): { map: Ground; boxes: WorldBox[] } | null {
  const doc = expandSetPieces(JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')) as MapDocument, builtInSetPieces()).map;
  if (!doc.terrain) return null;
  const boxes = buildMapGeometry(doc);
  return boxes.length < 200 ? null : { map: withPathsLaid(doc, mapGroundBores(doc).cuts) as Ground, boxes };
}

/** A repeatable random number, 0 to 1. */
function numbers(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** One piece's boxes (or one more copy of them) put elsewhere, higher or lower, or taken out. */
function edited(boxes: readonly WorldBox[], rnd: () => number): WorldBox[] {
  const id = boxes[Math.floor(rnd() * boxes.length)]!.sourceId;
  const kind = rnd();
  if (kind < 0.1) return boxes.filter((b) => b.sourceId !== id);
  const by = [Math.round((rnd() - 0.5) * 24) / 4, Math.round((rnd() - 0.5) * 12) / 10, Math.round((rnd() - 0.5) * 24) / 4];
  const put = (b: WorldBox): WorldBox => ({ ...b, min: b.min.map((v, i) => v + by[i]!) as [number, number, number], max: b.max.map((v, i) => v + by[i]!) as [number, number, number] });
  if (kind < 0.8) return boxes.map((b) => (b.sourceId === id ? put(b) : b));
  return [...boxes, ...boxes.filter((b) => b.sourceId === id).map(put)];
}

const MANY = Number(process.env.GROUND_EDITS ?? 0);
const MAPS = MANY ? readdirSync(new URL('../../../maps', import.meta.url)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)) : ['st_johns', 'eagle_spires', 'iron_coast'];
const counted = { edits: 0, moved: 0 };

// (A map without ground has nothing to keep under its floors.)
describe('the ground under floors after an edit', () => {
  it('is the ground worked out from nothing, edit after edit', () => {
    for (const id of MAPS) {
      const at = played(id);
      if (!at) continue;
      const rnd = numbers(id.length * 7919 + 11);
      let { boxes } = at;
      let kept = terrainUnderFloorsAgain(null, at.map, boxes);
      for (let n = 0; n < (MANY || 12); n++) {
        // (Mostly an edit of the map as it was last left; now and then one taken back.)
        const next = edited(boxes, rnd);
        const again = terrainUnderFloorsAgain(kept, at.map, next);
        const whole = terrainUnderFloors(at.map, next)!;
        const off = whole.heights.findIndex((h, i) => h !== again.ground.heights[i]);
        expect(off, `${id}, edit ${n}: point ${off}`).toBe(-1);
        expect(again.ground === at.map.terrain, `${id}, edit ${n}`).toBe(whole === at.map.terrain);
        counted.edits++;
        if (again.ground !== kept.ground) counted.moved++;
        if (rnd() < 0.7) [boxes, kept] = [next, again];
      }
    }
    // (Edits that move no ground would say nothing. One in five counted while ground worked out whole to the same heights was a new ground.)
    expect(counted.moved).toBeGreaterThan(counted.edits / 6);
    if (MANY) writeFileSync('/tmp/groundAgain.json', JSON.stringify(counted));
  }, 900_000);

  it('leaves the ground away from the edit alone, and answers with the same ground where nothing on it changed', () => {
    const { map, boxes } = played('st_johns')!;
    const kept = terrainUnderFloorsAgain(null, map, boxes);
    // A mark in a far corner: working out everything would take it away.
    const heights = [...kept.ground.heights];
    heights[0] = heights[0]! + 500;
    const marked = { ...kept, ground: { ...kept.ground, heights } };
    const spot: WorldBox = { sourceId: 'new', kind: 'floor', min: [20, -0.5, 60], max: [28, 0.3, 68] } as WorldBox;
    const again = terrainUnderFloorsAgain(marked, map, [...boxes, spot]);
    expect(again.ground.heights[0]).toBe(heights[0]);
    const roof: WorldBox = { ...spot, min: [20, 40, 60], max: [28, 40.5, 68] };
    expect(terrainUnderFloorsAgain(marked, map, [...boxes, roof]).ground).toBe(marked.ground);
    expect(terrainUnderFloorsAgain(marked, map, [...boxes]).ground).toBe(marked.ground);
    // Another ground, or other paths: all of it.
    expect(terrainUnderFloorsAgain(marked, { ...map, terrain: { ...map.terrain } }, boxes).ground.heights).toEqual(kept.ground.heights);
    expect(terrainUnderFloorsAgain(marked, { ...map, paths: [...(map.paths ?? [])] }, boxes).ground.heights).toEqual(kept.ground.heights);
  });

  it('is the same whatever stands far off, so an edit by Aldergrove Hall is worked out in part and comes out right', () => {
    // (A floor over 100 m away used to decide whether the ground beside this one gave way to a lower floor.)
    const { map, boxes } = played('st_johns')!;
    const { cols, spacing, origin } = map.terrain;
    const whole = terrainUnderFloors(map, boxes)!.heights;
    const near = terrainUnderFloors(map, boxes.filter((b) => b.min[0] < 100))!.heights;
    const off = whole.findIndex((h, i) => origin[0] + (i % cols) * spacing < 80 && h !== near[i]);
    expect(off).toBe(-1);
    const kept = terrainUnderFloorsAgain(null, map, boxes);
    for (const [x, z] of [[8, 40], [15, 49], [29, 58]] as const) {
      const next = [...boxes, { sourceId: 'new', kind: 'floor', min: [x, -0.5, z], max: [x + 8, 0.3, z + 8] } as WorldBox];
      expect(terrainUnderFloorsAgain(kept, map, next).ground.heights).toEqual(terrainUnderFloors(map, next)!.heights);
    }
  });

  it('a set piece taken out or put back works out the ground round itself, though its boxes stand apart in the list', () => {
    // (Its tiles are among the tiles, its blocks among the blocks: everything between them used to count as changed.)
    const doc = JSON.parse(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8')) as MapDocument;
    const view = (d: MapDocument) => expandSetPieces(d, builtInSetPieces()).map;
    const { map, boxes } = played('st_johns')!;
    const kept = terrainUnderFloorsAgain(null, map, boxes);
    for (const piece of ['dorm_bay', 'classroom_bay', 'chapel_great_bay', 'gym_bay', 'corner_turret_round']) {
      const one = doc.setPieces!.find((p) => p.piece === `setpiece.${piece}`)!;
      const less = view({ ...doc, setPieces: doc.setPieces!.filter((p) => p !== one) });
      const there: Ground = { ...less, terrain: map.terrain, paths: map.paths };
      const rest = buildMapGeometry(less);
      const mark = (was: typeof kept) => ({ ...was, ground: { ...was.ground, heights: was.ground.heights.map((h, i) => (i ? h : h + 500)) } });
      const out = terrainUnderFloorsAgain(mark(kept), there, rest).ground.heights;
      expect(out[0], `${piece} out: the far corner is worked out again`).toBe(kept.ground.heights[0]! + 500);
      const whole = terrainUnderFloorsAgain(null, there, rest);
      expect(out.slice(1), `${piece} out`).toEqual(whole.ground.heights.slice(1));
      const back = terrainUnderFloorsAgain(mark(whole), map, boxes).ground.heights;
      expect(back[0], `${piece} in: the far corner is worked out again`).toBe(whole.ground.heights[0]! + 500);
      expect(back.slice(1), `${piece} in`).toEqual(kept.ground.heights.slice(1));
    }
  }, 120_000);
});
