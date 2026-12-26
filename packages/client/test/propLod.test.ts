import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Meshes/meshLODLevel';
import '@babylonjs/core/Meshes/instancedMesh';
import { PROP_LOD_HYSTERESIS, lodWithHysteresis, pickPropLevel, propLodDistance, propLodEdges } from '../src/game/propLod.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

describe('prop levels of detail by size on screen (owner, 2026-11-16: a shop shelf popped a few metres away)', () => {
  it('keeps a shop shelf (Shop Shelf, r 1.6 m, written 14 / 40 m) whole to about 40 m, and a chair to 20 m', () => {
    const shelf = propLodEdges([0, 14, 40], 1.6);
    expect(shelf[0]).toBe(0);
    expect(shelf[1]).toBeGreaterThanOrEqual(38);
    expect(shelf[2]).toBeGreaterThan(shelf[1]! * (1 + 2 * PROP_LOD_HYSTERESIS));
    const chair = propLodEdges([0, 10, 28], 0.55);
    expect(chair[1]).toBe(20);
    expect(chair[2]).toBeGreaterThanOrEqual(45);
  });

  it('never brings a level nearer than its family wrote, and caps what size alone asks of a big piece', () => {
    expect(propLodDistance(45, 1, 6.5)).toBe(60);
    expect(propLodDistance(70, 1, 9)).toBe(70);
    expect(propLodDistance(160, 2, 6.5)).toBe(160);
    expect(propLodDistance(0, 0, 3)).toBe(0);
    // A scaled-up copy is bigger on screen: it keeps its full model farther.
    expect(propLodDistance(14, 1, 2.4)).toBeGreaterThan(propLodDistance(14, 1, 1.6));
  });

  it('changes level only past the hysteresis band, either way, and never flickers walking along the line', () => {
    const edges = [0, 40, 120];
    expect(pickPropLevel(10, edges, -1)).toBe(0);
    expect(pickPropLevel(41, edges, -1)).toBe(1);
    // Going out from level 0: not until 40 × 1.15.
    expect(pickPropLevel(45, edges, 0)).toBe(0);
    expect(pickPropLevel(46.5, edges, 0)).toBe(1);
    // Coming back in from level 1: not until 40 × 0.85.
    expect(pickPropLevel(35, edges, 1)).toBe(1);
    expect(pickPropLevel(33.5, edges, 1)).toBe(0);
    // Bobbing back and forth across the line: one change at most.
    let level = 0;
    let changes = 0;
    for (let i = 0; i < 200; i++) {
      const next = pickPropLevel(40 + Math.sin(i) * 4, edges, level);
      if (next !== level) changes++;
      level = next;
    }
    expect(changes).toBe(0);
    // A jump across two boundaries (a respawn) takes the plain choice at once.
    expect(pickPropLevel(130, edges, 0)).toBe(2);
  });

  it('gives GPU instances the same hysteresis (Babylon picks by distance alone)', () => {
    const engine = new NullEngine();
    engines.push(engine);
    const s = new Scene(engine);
    const cam = new FreeCamera('c', new Vector3(0, 0, 0), s);
    const src = CreateBox('src', { size: 1 }, s);
    const low = CreateBox('low', { size: 1 }, s);
    src.addLODLevel(40, low);
    lodWithHysteresis(src);
    const inst = src.createInstance('i');
    const at = (z: number) => {
      inst.position.set(0, 0, z);
      inst.computeWorldMatrix(true);
      return inst.getLOD(cam);
    };
    expect(at(10)).toBe(src);
    expect(at(44)).toBe(src);
    expect(at(47)).toBe(low);
    expect(at(37)).toBe(low);
    expect(at(33)).toBe(src);
    // Another copy keeps its own state.
    const other = src.createInstance('j');
    other.position.set(0, 0, 44);
    other.computeWorldMatrix(true);
    expect(other.getLOD(cam)).toBe(low);
  });
});

describe('props in a split screen keep their detail to SPLIT_REACH of the distance (on by default; ?perfoff=splitreach turns it off)', () => {
  it('reads a copy as farther by 1 / reach while split, and as ever with one view', async () => {
    const { SPLIT_REACH, pickPropLevel, reachDistance, setPropLodReach, splitReachOn } = await import('../src/game/propLod.ts');
    // On unless `?perfoff=splitreach`.
    expect(splitReachOn()).toBe(true);
    const edges = [0, 20, 45];
    try {
      setPropLodReach(1);
      expect(reachDistance(16)).toBe(16);
      expect(pickPropLevel(reachDistance(16), edges, -1)).toBe(0);
      setPropLodReach(SPLIT_REACH);
      // 16 m reads as 21.3 m: past the first edge (20 m), so the lighter level from 15 m instead of 20.
      expect(reachDistance(16)).toBeCloseTo(16 / 0.75);
      expect(pickPropLevel(reachDistance(16), edges, -1)).toBe(1);
      expect(pickPropLevel(reachDistance(14), edges, -1)).toBe(0);
    } finally {
      setPropLodReach(1);
    }
  });
});

describe('props through a scope (docs/perf/2026-12-26-scope-far-models)', () => {
  it('a scope that snaps: its own magnification, in that frame; the wheel\'s next step too; plain sights and the hip: as ever', async () => {
    const { reachDistance, setPropLodZoom } = await import('../src/game/propLod.ts');
    const { ADS_FOV } = await import('../src/game/sightPose.ts');
    const HIP = 1.35;
    const power = (fov: number) => Math.tan(HIP / 2) / Math.tan(fov / 2);
    setPropLodZoom(1);
    // Iron sights come up in small steps, to 1.51 times.
    for (let a = 0; a <= 1; a += 0.1) expect(setPropLodZoom(power(HIP * (1 - (1 - ADS_FOV) * a)))).toBeNull();
    expect(setPropLodZoom(power(HIP * ADS_FOV))).toBeNull();
    expect(reachDistance(80)).toBe(80);
    expect(setPropLodZoom(1)).toBeNull();
    // The sniper scope, 4 times: 80 m reads as 20.
    expect(setPropLodZoom(power(0.4))).toBe('now');
    expect(reachDistance(80)).toBeCloseTo(80 / power(0.4), 5);
    for (let i = 0; i < 5; i++) expect(setPropLodZoom(power(0.4))).toBeNull();
    expect(setPropLodZoom(power(0.18))).toBe('now');
    expect(reachDistance(80)).toBeCloseTo(80 / power(0.18), 5);
    expect(setPropLodZoom(1)).toBe('now');
    expect(reachDistance(80)).toBe(80);
  });

  it('an optic that eases in and out: one change up, one down, both faded', async () => {
    const { SCOPE_EASED, reachDistance, setPropLodZoom } = await import('../src/game/propLod.ts');
    for (const top of [2, 3.5]) {
      setPropLodZoom(1);
      const said: (string | null)[] = [];
      const steps = Array.from({ length: 13 }, (_, i) => top ** (i / 12));
      for (const z of [...steps, top, top]) said.push(setPropLodZoom(z));
      expect(said.filter(Boolean)).toEqual(['fade']);
      expect(reachDistance(72)).toBeCloseTo(72 / SCOPE_EASED, 5);
      said.length = 0;
      for (const z of steps.slice().reverse()) said.push(setPropLodZoom(z));
      expect(said.filter(Boolean)).toEqual(['fade']);
      expect(reachDistance(72)).toBe(72);
    }
  });
});
