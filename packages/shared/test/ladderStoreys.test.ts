// MapMaker: a ladder through several storeys (docs/MAPMAKER_SUPPORTS_LADDERS.md part B, step 1). The Build tool's
// Ladder dragged up climbs up to 6 storeys in one run: one tall ladder, the floors it passes open over its bay (a
// shaft), its landing on the level it reaches; the bots' link runs from its foot to that floor. No new map field: a
// stair's `storeys` (there since stairs were) is what it climbs.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildingChecks,
  buildingsOn,
  buildMapGeometry,
  emptyInput,
  initPhysics,
  PhysicsWorld,
  stepMovement,
  builtInSetPieces,
  eraseCommand,
  expandSetPieces,
  ladderLinks,
  loadMap,
  mapBayCentre,
  mapTerrainMesh,
  navLinks,
  serializeMap,
  mapLadders,
  ladderHatches,
  LADDER_HATCH,
  BUTTON_JUMP,
  MapDocument as MapSchema,
  newMapDocument,
  openingCommand,
  roomCommand,
  stairCommand,
  stairwells,
  type EditCommand,
  type MapDocument,
  type MoveEnv,
  type MoveState,
} from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const lib = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Ladders');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
/** A 2 × 2-bay tower (map bays 2..3 × 2..3) of `n` storeys. */
const tower = (n: number): MapDocument => {
  let doc = blank();
  for (let z = 0; z < n; z++) doc = run(doc, roomCommand(doc, { x0: 2, y0: 2, x1: 3, y1: 3 }, z));
  // (A door in, so its ground floor can be walked to.)
  return run(doc, openingCommand(doc, { bay: [2, 2], side: 'S' }, 0, 'door'));
};
const only = (doc: MapDocument) => buildingsOn(doc)[0]!;
const ladders = (doc: MapDocument) => mapLadders(expandSetPieces(doc, lib).map.entities as Parameters<typeof mapLadders>[0]);

describe('a ladder through several storeys', () => {
  it('a plain click is still the one-storey ladder', () => {
    const doc = tower(2);
    const r = ok(stairCommand(doc, 2, 2, 0, 'ladder', 'E'));
    expect(r.storeys).toBeUndefined();
    const after = applyCommand(doc, r.command);
    expect(ladders(after)).toHaveLength(1);
    expect(ladders(after)[0]!.height).toBe(4);
  });

  it('dragged up three storeys in a tower: one 12 m ladder, a shaft through the floors, arriving on Level 3', () => {
    const doc = tower(4);
    const r = ok(stairCommand(doc, 2, 2, 0, 'ladder', 'E', lib, { storeys: 3 }));
    expect(r.storeys).toBe(3);
    const after = applyCommand(doc, r.command);
    expect(MapSchema.safeParse(after).success).toBe(true);
    const b = only(after).def.building;
    expect(b.storeys.find((s) => s.z === 0)!.stairs).toEqual([expect.objectContaining({ kind: 'ladder', storeys: 3 })]);
    const all = ladders(after);
    expect(all).toHaveLength(1);
    expect(all[0]!.height).toBe(12);
    // The floors it passes and the one it reaches are open over its bay.
    const wells = stairwells(b);
    for (const z of [1, 2, 3]) expect(wells.get(z)?.size).toBe(1);
    // Every level can be walked to? The top one is (the ladder arrives there); the ones passed are not reached by it.
    const lost = buildingChecks(b).filter((c) => c.check === 'walkable').flatMap((c) => c.bays.map((q) => q.z));
    expect(lost).not.toContain(0);
    expect(lost).not.toContain(3);
    expect(lost).toContain(1);
    expect(lost).toContain(2);
  });

  it('the bots link runs from its foot to the floor it reaches, and back', () => {
    const doc = tower(4);
    const after = run(doc, stairCommand(doc, 2, 2, 0, 'ladder', 'E', lib, { storeys: 3 }));
    const links = ladderLinks(ladders(after));
    expect(links).toHaveLength(2);
    expect(links[0]!.start.y).toBeCloseTo(0);
    expect(links[0]!.end.y).toBeCloseTo(12);
    // The top of the link is over the bay it arrives in (east of the ladder's bay: past x = 8).
    expect(links[0]!.end.x).toBeGreaterThan(8);
  });

  it('on open ground it stands by itself: a landing at the level it reaches, on supports', () => {
    const r = ok(stairCommand(blank(), 5, 5, 0, 'ladder', 'N', lib, { storeys: 2 }));
    const after = applyCommand(blank(), r.command);
    const b = only(after).def.building;
    // (Level 1 holds its bay alone, as its shaft: nothing is drawn there.)
    expect(b.storeys.map((s) => s.z).sort()).toEqual([0, 1, 2]);
    expect(b.storeys.find((s) => s.z === 1)!.bays).toHaveLength(1);
    expect(ladders(after)[0]!.height).toBe(8);
    expect(buildingChecks(b).filter((c) => c.check === 'air')).toEqual([]);
  });

  it('never more than 6 storeys', () => {
    const r = ok(stairCommand(blank(), 5, 5, 0, 'ladder', 'N', lib, { storeys: 9 }));
    expect(r.storeys).toBe(6);
    expect(ladders(applyCommand(blank(), r.command))[0]!.height).toBe(24);
  });

  it('refused where a stair stands in its bay on a floor it would pass', () => {
    let doc = tower(3);
    doc = run(doc, stairCommand(doc, 2, 2, 1, 'ladder', 'E'));
    expect(stairCommand(doc, 2, 2, 0, 'ladder', 'E', lib, { storeys: 2 })).toMatchObject({ error: expect.stringMatching(/can’t pass/) });
  });

  it('Erase takes the whole run out and the floors close again', () => {
    const doc = tower(4);
    const after = run(doc, stairCommand(doc, 2, 2, 0, 'ladder', 'E', lib, { storeys: 3 }));
    const gone = run(after, eraseCommand(after, { kind: 'stair', bay: [2, 2] }, 0));
    expect(ladders(gone)).toHaveLength(0);
    expect(stairwells(only(gone).def.building).size).toBe(0);
  });

  it('other stairs take no storeys from the drag', () => {
    const doc = tower(3);
    const r = ok(stairCommand(doc, 2, 2, 0, 'straight', 'N', lib, { storeys: 2 }));
    expect(r.storeys).toBeUndefined();
  });

  it('in play: walking into it climbs the whole 12 m and steps off on the floor it reaches', () => {
    const doc = tower(4);
    const after = run(doc, stairCommand(doc, 2, 2, 0, 'ladder', 'E', lib, { storeys: 3 }));
    const map = expandSetPieces(after, lib).map;
    const physics = new PhysicsWorld(buildMapGeometry(map));
    const [l] = ladders(after);
    const env: MoveEnv = { ladders: [l!] };
    const c = physics.createPlayerCollider();
    // A step in front of its foot, facing it.
    const [fx, fz] = [Math.sin(l!.yaw), Math.cos(l!.yaw)];
    const yaw = Math.atan2(-fx, -fz);
    let s: MoveState = { pos: { x: l!.pos.x + fx * 1.2, y: l!.pos.y, z: l!.pos.z + fz * 1.2 }, velY: 0, grounded: true };
    let climbed = 0;
    let maxY = 0;
    for (let t = 0; t < 420; t++) {
      s = stepMovement(physics, c, s, { ...emptyInput(t), forward: 1, yaw }, 1, undefined, 1, env);
      if (s.climb) climbed++;
      maxY = Math.max(maxY, s.pos.y);
    }
    for (let t = 420; t < 480; t++) s = stepMovement(physics, c, s, { ...emptyInput(t), yaw }, 1, undefined, 1, env);
    physics.removeCollider(c);
    expect(climbed).toBeGreaterThan(150);
    expect(maxY).toBeGreaterThan(11.9);
    // Standing on Level 3's floor, past the ladder (in the bay it arrives in).
    expect(s.grounded).toBe(true);
    expect(s.pos.y).toBeGreaterThan(11.8);
    expect(s.pos.y).toBeLessThan(12.4);
    expect((s.pos.x - l!.pos.x) * -fx + (s.pos.z - l!.pos.z) * -fz).toBeGreaterThan(0.3);
  });

  it('in play: a jump off it at a floor on the way lands on that floor, and walking into the hatch takes the ladder', () => {
    const doc = tower(4);
    const after = run(doc, stairCommand(doc, 2, 2, 0, 'ladder', 'E', lib, { storeys: 3 }));
    // Levels 1 and 2 keep their floor round a hatch; the level it reaches is open as before.
    const hatches = ladderHatches(only(after).def.building);
    expect([...hatches.keys()].sort()).toEqual([1, 2]);
    const map = expandSetPieces(after, lib).map;
    const physics = new PhysicsWorld(buildMapGeometry(map));
    const [l] = ladders(after);
    const env: MoveEnv = { ladders: [l!] };
    const [fx, fz] = [Math.sin(l!.yaw), Math.cos(l!.yaw)];
    const yaw = Math.atan2(-fx, -fz);
    const out = (s: MoveState) => (s.pos.x - l!.pos.x) * fx + (s.pos.z - l!.pos.z) * fz;
    for (const floor of [4, 8]) {
      const c = physics.createPlayerCollider();
      let s: MoveState = { pos: { x: l!.pos.x + fx * 1.2, y: l!.pos.y, z: l!.pos.z + fz * 1.2 }, velY: 0, grounded: true };
      let t = 0;
      // Up through the hatches to a little over the floor, then one press of jump and hands off.
      while (s.pos.y < floor + 0.3 && t < 900) s = stepMovement(physics, c, s, { ...emptyInput(t++), forward: 1, yaw }, 1, undefined, 1, env);
      expect(s.pos.y).toBeGreaterThanOrEqual(floor + 0.3);
      s = stepMovement(physics, c, s, { ...emptyInput(t++), yaw, buttons: BUTTON_JUMP }, 1, undefined, 1, env);
      for (let i = 0; i < 120; i++) s = stepMovement(physics, c, s, { ...emptyInput(t++), yaw }, 1, undefined, 1, env);
      expect(s.grounded).toBe(true);
      expect(Math.abs(s.pos.y - floor)).toBeLessThan(0.1);
      expect(out(s)).toBeGreaterThan(LADDER_HATCH.far - 0.35);
      // Back on: walking at the ladder from that floor takes it again (no fall down the shaft), and it climbs on up.
      let climbed = 0;
      let low = s.pos.y;
      for (let i = 0; i < 240; i++) {
        s = stepMovement(physics, c, s, { ...emptyInput(t++), forward: 1, yaw }, 1, undefined, 1, env);
        if (s.climb) climbed++;
        low = Math.min(low, s.pos.y);
      }
      expect(climbed).toBeGreaterThan(30);
      expect(low).toBeGreaterThan(floor - 1);
      expect(s.pos.y).toBeGreaterThan(floor + 1);
      physics.removeCollider(c);
    }
  });

  it('no hatch where no floor meets the ladder: standing alone, or up an outside wall', () => {
    const alone = applyCommand(blank(), ok(stairCommand(blank(), 5, 5, 0, 'ladder', 'N', lib, { storeys: 3 })).command);
    expect(ladderHatches(only(alone).def.building).size).toBe(0);
    const doc = tower(3);
    const outside = run(doc, stairCommand(doc, 1, 2, 0, 'ladder', 'E', lib, { storeys: 3 }));
    expect(ladderHatches(buildingsOn(outside)[0]!.def.building).size).toBe(0);
  });

  it('bots: a route from the ground floor to the floor it reaches, and back down', () => {
    const doc = tower(4);
    const after = run(doc, stairCommand(doc, 2, 2, 0, 'ladder', 'E', lib, { storeys: 3 }));
    const r = loadMap(serializeMap(after));
    if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
    const map = r.map;
    const geo = buildMapGeometry(map);
    const physics = new PhysicsWorld(geo, mapTerrainMesh(map));
    const nav = NavWorld.build(geo, mapTerrainMesh(map), navLinks(map.entities, physics));
    // From the bay beside the ladder's on the ground floor to the bay it arrives in on Level 3 (east of its own).
    const [gx, gz] = mapBayCentre(2, 3);
    const [tx, tz] = mapBayCentre(3, 2);
    const ground = { x: gx, y: 0, z: gz };
    const top = { x: tx, y: 12, z: tz };
    for (const [from, to] of [[ground, top], [top, ground]] as const) {
      const path = nav.findPath(from, to);
      expect(path?.length).toBeGreaterThan(0);
      const last = path!.at(-1)!;
      expect(Math.hypot(last.x - to.x, last.y - to.y, last.z - to.z)).toBeLessThan(0.6);
    }
  });

  describe('up the outside of a wall (step 2)', () => {
    /** A 2 × 2-bay, two-storey house (map bays 2..3 × 2..3), flat roof. */
    const house = (): MapDocument => tower(2);

    it('against an outer wall, dragged to the roof: one building, the ladder outside, arriving on the roof', () => {
      const doc = house();
      const r = ok(stairCommand(doc, 4, 2, 0, 'ladder', 'W', lib, { storeys: 2 }));
      const after = applyCommand(doc, r.command);
      expect(MapSchema.safeParse(after).success).toBe(true);
      expect(buildingsOn(after)).toHaveLength(1);
      const b = only(after).def.building;
      const [l] = ladders(after);
      expect(l!.height).toBe(8);
      // Outside the house: east of its east wall (x = 12), within a metre of it.
      expect(l!.pos.x).toBeGreaterThan(12);
      expect(l!.pos.x).toBeLessThan(13);
      // No headroom complaint, and the roof level can be walked to.
      const checks = buildingChecks(b);
      expect(checks.filter((c) => c.check === 'headroom')).toEqual([]);
      expect(checks.filter((c) => c.check === 'walkable').flatMap((c) => c.bays.map((q) => q.z))).not.toContain(2);
    });

    it('in play: climbs the wall and steps off onto the roof', () => {
      const doc = house();
      const after = run(doc, stairCommand(doc, 4, 2, 0, 'ladder', 'W', lib, { storeys: 2 }));
      const map = expandSetPieces(after, lib).map;
      const physics = new PhysicsWorld(buildMapGeometry(map));
      const [l] = ladders(after);
      const env: MoveEnv = { ladders: [l!] };
      const c = physics.createPlayerCollider();
      const [fx, fz] = [Math.sin(l!.yaw), Math.cos(l!.yaw)];
      const yaw = Math.atan2(-fx, -fz);
      let s: MoveState = { pos: { x: l!.pos.x + fx * 1.2, y: l!.pos.y + 0.3, z: l!.pos.z + fz * 1.2 }, velY: 0, grounded: false };
      for (let t = 0; t < 360; t++) s = stepMovement(physics, c, s, { ...emptyInput(t), forward: 1, yaw }, 1, undefined, 1, env);
      for (let t = 360; t < 420; t++) s = stepMovement(physics, c, s, { ...emptyInput(t), yaw }, 1, undefined, 1, env);
      physics.removeCollider(c);
      expect(s.grounded).toBe(true);
      expect(s.pos.y).toBeGreaterThan(7.8);
      // On the roof, west of the wall line.
      expect(s.pos.x).toBeLessThan(12);
    });

    it('refused at a wall it would arrive at, and where a window or door is in its way', () => {
      const doc = house();
      expect(stairCommand(doc, 4, 2, 0, 'ladder', 'W', lib, { storeys: 1 })).toMatchObject({ error: expect.stringMatching(/arrive at a wall on Level 1/) });
      const win = run(doc, openingCommand(doc, { bay: [3, 2], side: 'E' }, 1, 'window'));
      expect(stairCommand(win, 4, 2, 0, 'ladder', 'W', lib, { storeys: 2 })).toMatchObject({ error: expect.stringMatching(/Level 1’s side .* has a window/i) });
      const door = run(doc, openingCommand(doc, { bay: [3, 2], side: 'E' }, 0, 'door'));
      expect(stairCommand(door, 4, 2, 0, 'ladder', 'W', lib, { storeys: 2 })).toMatchObject({ error: expect.stringMatching(/This side .* has a door/i) });
    });

    it('a ladder facing away from the house still stands by itself', () => {
      const doc = house();
      const r = ok(stairCommand(doc, 6, 2, 0, 'ladder', 'E', lib, { storeys: 1 }));
      expect(buildingsOn(applyCommand(doc, r.command))).toHaveLength(2);
    });
  });
});
