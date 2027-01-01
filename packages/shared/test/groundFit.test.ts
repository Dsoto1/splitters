// Fit the ground to a build, and settle a build onto the ground (MapMaker's selection menu and Paths pane; groundFit.ts).
import { describe, expect, it } from 'vitest';
import {
  MapEntity,
  MapPath,
  applyCommand,
  digBasementCommand,
  fitGroundToPathCommand,
  fitGroundToSelectionCommand,
  invertCommand,
  newMapDocument,
  newTerrain,
  roomCommand,
  settlePathOnGroundCommand,
  settleSelectionOnGroundCommand,
  settledPropY,
  terrainHeightAt,
  terrainUnderFloors,
  type MapDocument,
} from '../src/index.ts';

/** Open ground 80 m square, sloping up to the east: 1 m of height every 4 m (0 at x = 0). */
function slope(): MapDocument {
  const doc = newMapDocument('Fit');
  const t = newTerrain(80);
  t.heights = t.heights.map((_, i) => Math.round(((t.origin[0] + (i % t.cols) * t.spacing) / 4) * 100));
  return { ...doc, terrain: t };
}
const block = (id: string, position: [number, number, number], size: [number, number, number], yaw = 0) => MapEntity.parse({ id, kind: 'block', position, size, yaw });
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const ground = (d: MapDocument, x: number, z: number) => terrainHeightAt(d.terrain!, x, z)!;

/** A house of the Build tool, 4 by 3 bays on Ground, with a cellar under all of it (`cellar`), on open ground 15 cm under its floor or on the slope. */
function cellared(d: MapDocument, cellar = true): MapDocument {
  const room = (doc: MapDocument, level: number) => applyCommand(doc, ok(roomCommand(doc, { x0: 0, y0: 0, x1: 3, y1: 2 }, level)).command);
  const up = room({ ...d, classicStructure: { ...d.classicStructure, tiles: [] } }, 0);
  return cellar ? room(up, -1) : up;
}
const flat = (): MapDocument => ({ ...newMapDocument('Fit'), terrain: { ...newTerrain(80, 2), baseY: -0.15 } });

describe('a house with a cellar stands on the ground with its ground floor', () => {
  const lowest = (d: MapDocument) => d.terrain!.baseY + Math.min(...d.terrain!.heights) / 100;
  it('Fit ground brings the ground to that floor, as for one without: it dug the lawn round it down to the cellar’s floor, 4 m', () => {
    for (const make of [flat, slope]) {
      const [plain, deep] = [false, true].map((cellar) => {
        const d = cellared(make(), cellar);
        return applyCommand(d, ok(fitGroundToSelectionCommand(d, { tiles: [], entities: [], setPieces: [d.setPieces![0]!.id] })).command);
      }) as [MapDocument, MapDocument];
      expect(deep.terrain!.heights).toEqual(plain.terrain!.heights);
    }
    const d = cellared(flat());
    expect(lowest(applyCommand(d, ok(fitGroundToSelectionCommand(d, { tiles: [], entities: [], setPieces: [d.setPieces![0]!.id] })).command))).toBeCloseTo(-0.15, 5);
  });

  it('Settle leaves it on its level: it took the house up one, its cellar onto the lawn', () => {
    const d = cellared(flat());
    expect(settleSelectionOnGroundCommand(d, { tiles: [], entities: [], setPieces: [d.setPieces![0]!.id] })).toMatchObject({ error: expect.stringMatching(/on the level nearest the ground already/) });
  });

  it('and so does one drawn cellar first, which counts its storeys from the cellar: Fit dug 4 m deep round it, or 8', () => {
    const drawn = (levels: readonly number[], from = flat) =>
      levels.reduce<MapDocument>((d, level) => applyCommand(d, ok(roomCommand(d, { x0: 0, y0: 0, x1: 3, y1: 2 }, level)).command), { ...from(), classicStructure: { ...from().classicStructure, tiles: [] } });
    const on = (d: MapDocument) => ({ tiles: [], entities: [], setPieces: [d.setPieces![0]!.id] });
    const fitted = (d: MapDocument) => applyCommand(d, ok(fitGroundToSelectionCommand(d, on(d))).command).terrain!.heights;
    for (const levels of [[-1, 0], [-1, 0, 1], [-2, -1, 0]]) {
      const d = drawn(levels);
      expect(d.setPieces![0]!.z).toBe(levels[0]);
      expect(fitted(d)).toEqual(fitted(drawn([0])));
      expect(settleSelectionOnGroundCommand(d, on(d))).toMatchObject({ error: expect.stringMatching(/on the level nearest the ground already/) });
    }
    // One whose lower storey stands in the open, on lower ground, is a house of two storeys: by its lower floor.
    const valley = drawn([-1, 0], () => ({ ...flat(), terrain: { ...flat().terrain!, heights: flat().terrain!.heights.map(() => -400) } }));
    expect(fitted(valley)).toEqual(fitted(drawn([0])).map((h) => h - 400));
  });

  it('a cellar alone, no house over it, goes by itself as before', () => {
    const d = { ...flat(), classicStructure: { ...flat().classicStructure, tiles: [] } };
    const only = applyCommand(d, ok(roomCommand(d, { x0: 0, y0: 0, x1: 1, y1: 1 }, -1)).command);
    const r = fitGroundToSelectionCommand(only, { tiles: [], entities: [], setPieces: [only.setPieces![0]!.id] });
    expect('error' in r ? r.error : 'fits').toBe('fits');
  });
});

/** A house drawn on a hill counts its storeys from Ground, and its posts go down there inside the hill. */
describe('a house drawn on a hill stands on it with its lowest floor', () => {
  /** The house of the first describe on `level`, on ground that lies 15 cm under it. */
  const house = (level: number, ground = level * 400): MapDocument => {
    const d = { ...flat(), classicStructure: { ...flat().classicStructure, tiles: [] }, terrain: { ...flat().terrain!, heights: flat().terrain!.heights.map(() => ground) } };
    return applyCommand(d, ok(roomCommand(d, { x0: 0, y0: 0, x1: 3, y1: 2 }, level)).command);
  };
  const on = (d: MapDocument) => ({ tiles: [], entities: [], setPieces: [d.setPieces![0]!.id] });
  const fitted = (d: MapDocument) => applyCommand(d, ok(fitGroundToSelectionCommand(d, on(d))).command).terrain!.heights;
  const stays = { error: expect.stringMatching(/on the level nearest the ground already/) };

  it('Fit ground closes the gap under it, as on Ground: it dug the hill away down to Ground, 4 m and 8', () => {
    for (const level of [1, 2]) {
      const d = house(level);
      expect(d.setPieces![0]!.z).toBe(0);
      expect(fitted(d)).toEqual(fitted(house(0)).map((h) => h + level * 400));
      expect(settleSelectionOnGroundCommand(d, on(d))).toMatchObject(stays);
    }
  });

  it('with a storey on it and a basement dug under it too', () => {
    const plain = house(1);
    const up = applyCommand(plain, ok(roomCommand(plain, { x0: 0, y0: 0, x1: 3, y1: 2 }, 2)).command);
    const dug = applyCommand(up, ok(digBasementCommand(up, up.setPieces![0]!.id)).command);
    for (const d of [up, dug]) {
      expect(fitted(d)).toEqual(fitted(plain));
      expect(settleSelectionOnGroundCommand(d, on(d))).toMatchObject(stays);
    }
  });

  it('one on posts goes by their feet over open ground as before, and on a hill between the two by the level there', () => {
    // How far the ground moved where it did (cm): the 15 up to the level the posts stand on or pass, and never down.
    const moved = (d: MapDocument) => {
      const by = fitted(d).map((h, i) => h - d.terrain!.heights[i]!).filter((h) => h !== 0);
      return [Math.min(...by), Math.max(...by)];
    };
    for (const d of [house(1, 0), house(2, 400)]) {
      const [least, most] = moved(d);
      expect(least).toBeGreaterThan(0);
      expect(most).toBe(15);
      expect(settleSelectionOnGroundCommand(d, on(d))).toMatchObject(stays);
    }
  });
});

describe('Fit ground to a build', () => {
  // A house of blocks on the slope: a slab 12 m square with its top at 2 m, and a wall along its west side.
  const house = (): MapDocument => {
    const d = slope();
    return { ...d, entities: [...d.entities, block('slab', [0, 1.5, 0], [12, 0.5, 12]), block('wall', [-5.75, 2, 0], [0.5, 3, 12])] };
  };
  const sel = { tiles: [], entities: ['slab', 'wall'] };

  it('brings the ground to the base under the build and a cell round it: raised on the low side, cut on the high side', () => {
    const d = house();
    // Before: the ground is 1.5 m under the slab's west edge and 1.5 m over its east edge.
    expect(ground(d, -6, 0)).toBeCloseTo(-1.5, 5);
    expect(ground(d, 6, 0)).toBeCloseTo(1.5, 5);
    const r = ok(fitGroundToSelectionCommand(d, sel, 6));
    expect(r.raised).toBeGreaterThan(0);
    expect(r.lowered).toBeGreaterThan(0);
    const fit = applyCommand(d, r.command);
    for (const [x, z] of [[-6, 0], [6, 0], [0, 0], [0, -6], [-6, 6], [7, 7], [-7.5, 0]] as const) expect(ground(fit, x, z), `${x},${z}`).toBeCloseTo(2, 5);
  });

  it('eases back into the ground about over the blend distance, and leaves the ground past it alone', () => {
    const d = house();
    const fit = applyCommand(d, ok(fitGroundToSelectionCommand(d, sel, 6)).command);
    // Well past the footprint, the cell round it and the bank: as made.
    expect(ground(fit, -34, 0)).toBeCloseTo(-8.5, 5);
    expect(ground(fit, 34, 0)).toBeCloseTo(8.5, 5);
    expect(ground(fit, 0, 30)).toBeCloseTo(0, 5);
    // Beside it (the ground there was level with it, a metre and a half off at most): back as made within the blend.
    expect(ground(fit, 0, 16)).toBeCloseTo(0, 5);
    // Within the bank: between the ground as made and the base, and never steeper than it can be walked (the
    // ground is 6 m under the base 16 m west of it: the bank runs further than the 6 m asked for).
    const mid = ground(fit, -11, 0);
    expect(mid).toBeGreaterThan(-2.75);
    expect(mid).toBeLessThan(2);
    for (let x = -38; x < 38; x += 2) expect(Math.abs(ground(fit, x + 2, 0) - ground(fit, x, 0)), `at ${x}`).toBeLessThan(1.6);
    // A wider blend reaches further.
    const wide = applyCommand(d, ok(fitGroundToSelectionCommand(d, sel, 30)).command);
    expect(ground(wide, 0, 30)).toBeGreaterThan(0.01);
    expect(ground(wide, -12, 0)).toBeGreaterThan(ground(fit, -12, 0));
    // No blend: only under the build and the cell round it.
    const none = applyCommand(d, ok(fitGroundToSelectionCommand(d, sel, 0)).command);
    expect(ground(none, 0, 0)).toBeCloseTo(2, 5);
    expect(ground(none, -10, 0)).toBeCloseTo(-2.5, 5);
  });

  it('is one undo step, touches only the stored heights, and says when there is nothing to do', () => {
    const d = house();
    const r = ok(fitGroundToSelectionCommand(d, sel));
    expect(r.command.kind).toBe('setTerrain');
    const fit = applyCommand(d, r.command);
    expect(fit.entities).toBe(d.entities);
    expect(fit.terrain!.materials).toBe(d.terrain!.materials);
    expect(applyCommand(fit, invertCommand(r.command)).terrain).toEqual(d.terrain);
    expect(fitGroundToSelectionCommand(fit, sel)).toEqual({ error: expect.stringMatching(/already meets/) });
    expect(fitGroundToSelectionCommand(d, { tiles: [], entities: [] })).toEqual({ error: 'nothing selected' });
    expect(fitGroundToSelectionCommand({ ...d, terrain: null }, sel)).toEqual({ error: expect.stringMatching(/no terrain/) });
  });

  it('goes by what stands on the ground: a roof or an upper floor over open ground brings nothing up', () => {
    const d = house();
    const withRoof = { ...d, entities: [...d.entities, block('roof', [10, 5, 0], [30, 0.5, 12])] };
    const fit = applyCommand(withRoof, ok(fitGroundToSelectionCommand(withRoof, { tiles: [], entities: ['slab', 'wall', 'roof'] }, 0)).command);
    // Under the far end of the roof (x = 22) the ground is as made.
    expect(ground(fit, 22, 0)).toBeCloseTo(5.5, 5);
    expect(ground(fit, 0, 0)).toBeCloseTo(2, 5);
  });

  it('fits to a room of tiles (its floor at the level), and the ground as played then lies just under the floor', () => {
    const d = slope();
    const room = { ...d, classicStructure: { ...d.classicStructure, tiles: [{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 as const }] } };
    const fit = applyCommand(room, ok(fitGroundToSelectionCommand(room, { tiles: ['room'], entities: [] })).command);
    expect(ground(fit, -4, 0)).toBeCloseTo(0, 5);
    expect(ground(fit, 4, 0)).toBeCloseTo(0, 5);
    const played = terrainUnderFloors(fit)!;
    expect(terrainHeightAt(played, 4, 0)!).toBeLessThan(0);
    expect(terrainHeightAt(played, 4, 0)!).toBeGreaterThan(-0.2);
  });

  it('follows a turned block', () => {
    const d = slope();
    const turned = { ...d, entities: [...d.entities, block('turned', [0, 3, 0], [20, 1.5, 2], Math.PI / 4)] };
    const fit = applyCommand(turned, ok(fitGroundToSelectionCommand(turned, { tiles: [], entities: ['turned'] }, 0)).command);
    // Along its length (the diagonal) the ground is at its bottom; off to the side it is as made.
    expect(ground(fit, 6, 6) === 3 || ground(fit, 6, -6) === 3).toBe(true);
    expect(ground(fit, 0, 0)).toBeCloseTo(3, 5);
    expect(ground(fit, -10, 0) < 0).toBe(true);
  });
});

describe('Settle a build onto the ground', () => {
  it('drops blocks until their base is on the lowest ground under them, in one step, the ground untouched', () => {
    const d = slope();
    const up = { ...d, entities: [...d.entities, block('slab', [8, 7.5, 0], [8, 0.5, 8]), block('wall', [4.25, 8, 0], [0.5, 3, 8])] };
    const sel = { tiles: [], entities: ['slab', 'wall'] };
    const r = ok(settleSelectionOnGroundCommand(up, sel));
    // The slab's top (8 m) goes to the lowest ground under the build: 1 m, at x = 4.
    expect(r.by).toBeCloseTo(-7, 2);
    const down = applyCommand(up, r.command);
    expect(down.terrain).toBe(up.terrain);
    expect(down.entities.find((e) => e.id === 'slab')!.position[1]).toBeCloseTo(0.5, 2);
    expect(down.entities.find((e) => e.id === 'wall')!.position[1]).toBeCloseTo(1, 2);
    expect(applyCommand(down, invertCommand(r.command)).entities).toEqual(up.entities);
    expect(settleSelectionOnGroundCommand(down, sel)).toEqual({ error: expect.stringMatching(/on the ground already/) });
  });

  it('moves tiles by whole levels, to the level nearest the ground', () => {
    const d = slope();
    const t = newTerrain(80);
    t.heights.fill(900);
    const high = { ...d, terrain: t, classicStructure: { ...d.classicStructure, tiles: [{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 as const }] } };
    const r = ok(settleSelectionOnGroundCommand(high, { tiles: ['room'], entities: [] }));
    expect(r.by).toBe(8);
    expect(applyCommand(high, r.command).classicStructure.tiles[0]!.z).toBe(2);
    const near = { ...high, terrain: { ...t, heights: t.heights.map(() => 150) } };
    expect(settleSelectionOnGroundCommand(near, { tiles: ['room'], entities: [] })).toEqual({ error: expect.stringMatching(/nearest the ground already/) });
  });
});

describe('Fit ground to a path, and a path onto the ground', () => {
  const road = MapPath.parse({ id: 'road', points: [[-20, 3, 0], [0, 3, 0], [20, 3, 0]], width: 6, lay: false });

  it('brings the ground to the path across its width and eases it out either side and past its ends', () => {
    const d = { ...slope(), paths: [road] };
    const r = ok(fitGroundToPathCommand(d, 'road', 6));
    const fit = applyCommand(d, r.command);
    for (const x of [-20, -10, 0, 10, 20]) for (const z of [-2, 0, 2]) expect(ground(fit, x, z), `${x},${z}`).toBeCloseTo(3, 1);
    expect(ground(fit, 0, 30)).toBeCloseTo(0, 5);
    expect(ground(fit, -38, 30)).toBeCloseTo(-9.5, 5);
    const beside = ground(fit, -10, 8);
    expect(beside).toBeGreaterThan(-2.5);
    expect(beside).toBeLessThan(3);
    expect(applyCommand(fit, invertCommand(r.command)).terrain).toEqual(d.terrain);
    expect(fit.paths).toBe(d.paths);
  });

  it('settles a path onto the ground: each point at the ground there, one step', () => {
    const d = { ...slope(), paths: [road] };
    const r = ok(settlePathOnGroundCommand(d, 'road'));
    expect(r.moved).toBe(3);
    const down = applyCommand(d, r.command);
    expect(down.paths![0]!.points.map((p) => p[1])).toEqual([-5, 0, 5]);
    expect(down.terrain).toBe(d.terrain);
    expect(applyCommand(down, invertCommand(r.command)).paths).toEqual(d.paths);
    expect(settlePathOnGroundCommand(down, 'road')).toEqual({ error: expect.stringMatching(/on the ground already/) });
  });
});

describe('Fit ground: a lone platform and a foundation slab (owner, 2026-11-13)', () => {
  // A slab 12 m square on the slope, 0.5 m thick: its underside at 1.5 m, its top at 2 m.
  const slab = block('slab', [0, 1.5, 0], [12, 0.5, 12]);
  const fitted = (entities: MapEntity[], ids = ['slab']) => {
    const d = slope();
    const doc = { ...d, entities: [...d.entities, ...entities] };
    return applyCommand(doc, ok(fitGroundToSelectionCommand(doc, { tiles: [], entities: ids }, 6)).command);
  };

  it('fits a lone platform to its underside, so it stands on the ground', () => {
    const fit = fitted([slab]);
    for (const [x, z] of [[-6, 0], [6, 0], [0, 0], [5, 5]] as const) expect(ground(fit, x, z), `${x},${z}`).toBeCloseTo(1.5, 5);
  });

  it('fits a foundation (a wall standing on its top) flush with its top, whether or not the wall is selected', () => {
    const wall = block('wall', [-5.75, 2, 0], [0.5, 3, 12]);
    for (const ids of [['slab', 'wall'], ['slab']]) {
      const fit = fitted([slab, wall], ids);
      for (const [x, z] of [[-6, 0], [6, 0], [0, 0]] as const) expect(ground(fit, x, z), `${ids} ${x},${z}`).toBeCloseTo(2, 5);
    }
  });

  it('does not count props on the platform, or a wall beside it, as built on it', () => {
    const crate = MapEntity.parse({ id: 'crate', kind: 'prop', model: 'kit.crate.wood', position: [0, 2, 0], yaw: 0, scale: 1 });
    const beside = block('beside', [12, 0, 0], [0.5, 3, 12]);
    const fit = fitted([slab, crate, beside]);
    expect(ground(fit, 0, 0)).toBeCloseTo(1.5, 5);
  });

  it('keeps a room of tiles (walls on its floor) flush with its floor', () => {
    const d = slope();
    const room = { ...d, classicStructure: { ...d.classicStructure, tiles: [{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 as const }] } };
    const fit = applyCommand(room, ok(fitGroundToSelectionCommand(room, { tiles: ['room'], entities: [] })).command);
    expect(ground(fit, 4, 0)).toBeCloseTo(0, 5);
  });
});

describe('Fit ground re-beds the props on the ground it moved (owner, 2026-11-13)', () => {
  const prop = (id: string, x: number, z: number, y?: number) => MapEntity.parse({ id, kind: 'prop', model: 'kit.crate.wood', position: [x, y ?? 0, z], yaw: 0, scale: 1 });
  /** The house of the first tests, with props: two settled on the slope beside it, one far off, one on the slab, one hung high. */
  const yard = (): MapDocument => {
    const d = slope();
    const t = d.terrain!;
    const onGround = (id: string, x: number, z: number) => {
      const p = prop(id, x, z);
      return prop(id, x, z, settledPropY(t, p as never)!);
    };
    return {
      ...d,
      entities: [
        block('slab', [0, 1.5, 0], [12, 0.5, 12]),
        block('wall', [-5.75, 2, 0], [0.5, 3, 12]),
        onGround('west', -9, 0),
        onGround('east', 9, 2),
        onGround('farr', 0, 34),
        prop('onSlab', 2, 0, 2),
        prop('lamp', -9, 4, settledPropY(t, prop('probe', -9, 4) as never)! + 3),
      ],
    };
  };
  const at = (d: MapDocument, id: string) => d.entities.find((e) => e.id === id)!.position[1];

  it('puts each prop standing on the moved ground back on it by the settle rule, in the same step as the fit', () => {
    const d = yard();
    const r = ok(fitGroundToSelectionCommand(d, { tiles: [], entities: ['slab', 'wall'] }, 6));
    expect(r.command.kind).toBe('batch');
    expect(r.rebedded).toBe(2);
    const fit = applyCommand(d, r.command);
    // The ground moved under both (raised to the west, cut to the east), and each sits on it again: nothing floats or sinks.
    for (const id of ['west', 'east']) {
      const e = fit.entities.find((x) => x.id === id)!;
      expect(at(fit, id), id).not.toBeCloseTo(at(d, id), 1);
      expect(at(fit, id), id).toBeCloseTo(settledPropY(fit.terrain!, e as never)!, 5);
    }
    // Out of reach, held by the slab, or hung well above the ground: as they were.
    for (const id of ['farr', 'onSlab', 'lamp']) expect(at(fit, id), id).toBe(at(d, id));
    // The blocks fitted to stay where they are.
    expect(at(fit, 'slab')).toBe(1.5);
  });

  it('undoes the fit and the re-bedded props together', () => {
    const d = yard();
    const r = ok(fitGroundToSelectionCommand(d, { tiles: [], entities: ['slab', 'wall'] }, 6));
    const fit = applyCommand(d, r.command);
    const back = applyCommand(fit, invertCommand(r.command));
    expect(back.terrain).toEqual(d.terrain);
    expect(back.entities).toEqual(d.entities);
  });

  it('re-beds the props beside a path the ground is fitted to', () => {
    const d = slope();
    const path = MapPath.parse({ id: 'p', width: 3, lay: false, points: [[-20, 2, 0], [20, 2, 0]] });
    const t = d.terrain!;
    const p = prop('bush', -12, 3);
    const doc = { ...d, paths: [path], entities: [prop('bush', -12, 3, settledPropY(t, p as never)!)] };
    const r = ok(fitGroundToPathCommand(doc, 'p', 6));
    expect(r.rebedded).toBe(1);
    const fit = applyCommand(doc, r.command);
    expect(at(fit, 'bush')).toBeCloseTo(settledPropY(fit.terrain!, fit.entities[0] as never)!, 5);
    expect(at(fit, 'bush')).toBeGreaterThan(at(doc, 'bush'));
  });
});
