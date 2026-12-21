/**
 * AS-F2 (2026-12-21): a round striking the terrain is made of the ground it lands on. The host's materialAt gave a
 * terrain hit no level box, so it fell through to concrete (ricochet 0.1) and rounds could skip off dirt and sand; the
 * client draws the same hit from the cell's ground (cellGround → materialSurface). Both now read the ground at the
 * hit point (groundAt); the host takes that ground's ballistic class (surfaceMaterial, as for a free block), so a
 * round that lands in dirt neither skips off it nor draws a ricochet the client shows as dust.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BUTTON_FIRE,
  DEFAULT_DEATHMATCH_RULES,
  GROUND_MATERIALS,
  MATERIAL_BALLISTICS,
  PLAYER,
  SURFACE_TYPES,
  getWeapon,
  groundAt,
  initPhysics,
  lookAngles,
  materialSurface,
  newTerrain,
  ricochets,
  surfaceMaterial,
  weaponCode,
  type BallisticMaterial,
  type MapDocument,
  type MatchRules,
  type Vec3,
} from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const rules: MatchRules = { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 };

/** A flat 40 m terrain, no tiles: the base ground, with the east half (x ≥ 0) painted `east` when given. */
function field(base: string, east?: string): Match {
  const terrain = newTerrain(40, 2);
  terrain.grounds = [base, ...(east ? [east] : [])];
  const cols = terrain.cols - 1;
  terrain.materials = terrain.materials.map((_, i) => (east && terrain.origin[0] + ((i % cols) + 0.5) * terrain.spacing >= 0 ? 2 : 1));
  const doc = { ...makeMap([], [[0, 0, 0]]), terrain } as MapDocument;
  return new Match(doc, rules);
}

/** The ballistic class the host gives the thing a ray straight down at (x, z) strikes. */
function hostClassAt(match: Match, x: number, z: number): BallisticMaterial {
  const from: Vec3 = { x, y: 5, z };
  const hit = match.physics.raycastHit(from, { x: 0, y: -1, z: 0 }, 20);
  expect(hit, 'the ray strikes the terrain').not.toBeNull();
  const at = { x, y: from.y - hit!.dist, z };
  return (match as unknown as { materialAt(h: number, at: Vec3): BallisticMaterial }).materialAt(hit!.handle, at);
}

/** The ballistic class of the surface the client draws there (fxMap terrainSurfaceAt: the cell's ground's surface type). */
const clientClassAt = (match: Match, x: number, z: number): BallisticMaterial => SURFACE_TYPES[materialSurface(groundAt(match.map.terrain!, x, z)!)].ballistic;

describe('terrain hits are the ground they land on (AS-F2)', () => {
  it('soil grounds (dirt, sand) are soil on the host, as the client draws them; never ricochet', () => {
    for (const g of ['core.packed_dirt', 'core.pbr_sand']) {
      const match = field(g);
      expect(hostClassAt(match, 3, 3), g).toBe('soil');
      expect(clientClassAt(match, 3, 3), g).toBe('soil');
      expect(MATERIAL_BALLISTICS.soil.ricochet).toBe(0);
      expect(ricochets(hostClassAt(match, 3, 3), 0.01, 0)).toBe(false);
    }
  });

  it('a stone ground keeps its own class (control), and a painted cell beside the base is its own ground', () => {
    const rock = field('core.pbr_rock');
    expect(hostClassAt(rock, 3, 3)).toBe('stone');
    expect(clientClassAt(rock, 3, 3)).toBe('stone');
    const mixed = field('core.pbr_rock', 'core.packed_dirt');
    expect(hostClassAt(mixed, -5, 1)).toBe('stone');
    expect(hostClassAt(mixed, 5, 1)).toBe('soil');
    expect(clientClassAt(mixed, -5, 1)).toBe('stone');
    expect(clientClassAt(mixed, 5, 1)).toBe('soil');
  });

  it('every ground drawn as soft ground (dirt, grass, sand, gravel, snow) is soil to the host; hard-looking grounds keep their materials.json class', () => {
    const soft = GROUND_MATERIALS.filter((g) => SURFACE_TYPES[materialSurface(g)].ballistic === 'soil');
    expect(soft.length).toBeGreaterThan(5);
    expect(soft.filter((g) => surfaceMaterial(g) !== 'soil')).toEqual([]);
    // (Asphalt, ice and lava grounds set `ballistic: soil` in content/materials.json: the host goes by that, as for a free block.)
    const asphalt = field('core.pbr_asphalt');
    expect(hostClassAt(asphalt, 3, 3)).toBe(surfaceMaterial('core.pbr_asphalt'));
  });

  it('in a match: grazing rounds into dirt ground never skip off it', () => {
    const match = field('core.packed_dirt');
    const a: Combatant = match.addHuman('a')!;
    a.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    const def = getWeapon('core.rifle');
    a.weapons.set(weaponCode(def), { def, mag: 1000, reserve: 0, alt: 0 });
    a.current = weaponCode(def);
    a.raiseTicks = 0;
    let seq = 0;
    let shots = 0;
    let skips = 0;
    // About 7° below level, 12 m out: well inside the grazing angle a hard surface ricochets at.
    const aim = lookAngles({ x: 0, y: PLAYER.eyeHeight, z: 0 }, { x: 12, y: 0, z: 0 });
    for (let n = 0; n < 60; n++) {
      a.fireCooldown = 0;
      match.queueInputs(a.slot, [{ seq: ++seq, forward: 0, right: 0, ...aim, buttons: BUTTON_FIRE }]);
      for (let i = 0; i < 6; i++) {
        for (const e of match.step()) {
          if (e.e === 'shot') shots++;
          if ((e.e === 'shot' || e.e === 'impact') && 'pn' in e && e.pn?.length) skips++;
        }
        match.queueInputs(a.slot, [{ seq: ++seq, forward: 0, right: 0, ...aim, buttons: 0 }]);
      }
    }
    expect(shots).toBeGreaterThan(20);
    expect(skips).toBe(0);
  });
});
