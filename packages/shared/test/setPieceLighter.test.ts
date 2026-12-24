// The dorm pieces' lighter choice (St. Jasper's, 2026-12; owner: "Free space before expanding the remaining interiors.
// Reuse building pieces ... where it has no effect on play"): a room's bunk, desks and closet fronts as one prop
// (kit.room.cadet, in a mirrored bay kit.room.cadet_mirrored; tools/content/kit/set.mjs). It saves a map's props and entities and
// must change nothing else: every solid box stands where it stood, of the same stuff, and a shot meets the same triangles.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildMapGeometry, builtInSetPieces, getKitFamily, getProp, initPhysics, loadMap, newTerrain, propBoxes, serializeMap, type MapDocument, type Rotation, type Vec3, type WorldBox } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { propMaterial } from '../src/sim/gunplay.ts';
import { glbShotMesh } from '../src/sim/propShotShapes.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const library = builtInSetPieces();
type Entity = MapDocument['entities'][number];
type Prop = Extract<Entity, { kind: 'prop' }>;

function bay(piece: string, options: Record<string, string>, rotation: Rotation = 0, mirror = false): MapDocument {
  const map = makeMap([{ id: 'home', tile: 'core.room', x: -20, y: -20, z: 0, rotation: 0 }], [[-160, 0, -160]]);
  const r = loadMap(serializeMap({ ...map, setPieces: [{ id: 'piece', piece, x: 0, y: 0, z: 0, rotation, mirror, pack: 'collegiate', overrides: { options } }], terrain: newTerrain(200, 2, [0, 0], 'grass') }));
  if (!r.ok) throw new Error(r.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
  return r.map;
}

/** Everything solid in a map: what it is (kind, stuff, what may pass or break it) and its corners in the world (m, and a turn that isn't a quarter). */
function solid(map: MapDocument): { what: string; at: number[] }[] {
  const by = new Map(map.entities.map((e) => [e.id, e]));
  const row = (b: WorldBox, breaks: boolean) => {
    let [x0, y0, z0] = b.min;
    let [x1, y1, z1] = b.max;
    let yaw = b.yaw ?? 0;
    const q = Math.round(yaw / (Math.PI / 2));
    if (Math.abs(yaw - (q * Math.PI) / 2) < 1e-4) {
      yaw = 0;
      if (q & 1) {
        const [cx, cz, hx, hz] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2];
        [x0, x1, z0, z1] = [cx - hz, cx + hz, cz - hx, cz + hx];
      }
    }
    const e = by.get(b.sourceId);
    const stuff = b.surface?.material ? `${b.surface.material} ${b.surface.tint ?? ''}` : e?.kind === 'prop' ? propMaterial(e.model) : 'the theme';
    return { what: [b.kind, stuff, b.navThrough ? 'walk through' : '', b.step ? 'step' : '', b.lattice ? 'lattice' : '', breaks ? 'breaks' : ''].join('|'), at: [x0, y0, z0, x1, y1, z1, yaw] };
  };
  return [...buildMapGeometry(map).map((b) => row(b, false)), ...propBoxes(map, true).map((b) => row(b, true))];
}

/** The boxes of `a` that `b` lacks, a millimetre's difference allowed. */
function missing(a: ReturnType<typeof solid>, b: ReturnType<typeof solid>): string[] {
  const left = [...b];
  const out: string[] = [];
  for (const r of a) {
    const k = left.findIndex((s) => s.what === r.what && s.at.every((v, i) => Math.abs(v - r.at[i]!) < 0.001));
    if (k < 0) out.push(`${r.what} ${r.at.map((v) => v.toFixed(3)).join(' ')}`);
    else left.splice(k, 1);
  }
  return out;
}

const props = (map: MapDocument) => map.entities.filter((e): e is Prop => e.kind === 'prop' && e.id.startsWith('sp_'));

/** Each piece: the parts it had before this choice, and its rooms. */
const PIECES = {
  'setpiece.dorm_bay': { parts: 71, rooms: 4 },
  'setpiece.dorm_bay_closed': { parts: 65, rooms: 4 },
  'setpiece.dorm_corner_bay': { parts: 89, rooms: 3 },
  'setpiece.dorm_entry_bay': { parts: 51, rooms: 2 },
} as const;
const HEAVY = { roomDoors: 'slim', furniture: 'paired' };

for (const [piece, { parts, rooms }] of Object.entries(PIECES)) {
  describe(`${piece}: its lighter choice`, () => {
    const light = { roomDoors: 'slim', furniture: 'set' };

    it('stop players, bots and shots in exactly the same places, in every turn and mirrored', () => {
      for (const mirror of [false, true]) {
        for (const rotation of [0, 1, 2, 3] as const) {
          const [before, after] = [solid(bay(piece, HEAVY, rotation, mirror)), solid(bay(piece, light, rotation, mirror))];
          expect(before.length).toBeGreaterThan(80);
          expect(missing(before, after), `turn ${rotation}${mirror ? ', mirrored' : ''}: gone`).toEqual([]);
          expect(missing(after, before), `turn ${rotation}${mirror ? ', mirrored' : ''}: new`).toEqual([]);
        }
      }
    });

    it('stand the same furniture in the same places', () => {
      for (const mirror of [false, true]) {
        const [before, after] = [props(bay(piece, HEAVY, 0, mirror)), props(bay(piece, light, 0, mirror))];
        const model = mirror ? 'kit.room.cadet_mirrored' : 'kit.room.cadet';
        const sets = after.filter((p) => p.model === model);
        expect(sets).toHaveLength(rooms);
        const at = (p: Prop, [x, y, z]: readonly number[], turn: number) => {
          const [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)];
          return { x: p.position[0] + x! * c + z! * s, y: p.position[1] + y!, z: p.position[2] - x! * s + z! * c, yaw: p.yaw + (turn * Math.PI) / 2 };
        };
        const held = sets.flatMap((p) => SETS[model]!.variants[p.variant ?? 0]!.set.of.map((o) => ({ model: o.prop, variant: o.variant, ...at(p, o.at, o.turn ?? 0) })));
        const gone = before.filter((p) => !after.some((q) => q.model === p.model && q.position.every((v, i) => Math.abs(v - p.position[i]!) < 1e-6)));
        expect(gone).toHaveLength(held.length);
        for (const p of gone) {
          const same = held.find((h) => h.model === p.model && h.variant === (p.variant ?? 0) && Math.hypot(h.x - p.position[0], h.y - p.position[1], h.z - p.position[2]) < 0.001 && Math.cos(h.yaw - p.yaw) > 0.999999);
          expect(same, `${p.model} at ${p.position.join(', ')}${mirror ? ', mirrored' : ''}`).toBeTruthy();
        }
      }
    });

    it('costs a map less, and nothing changes for a map that has not asked for it', () => {
      const [before, after] = [bay(piece, HEAVY), bay(piece, light)];
      expect(props(before).length - props(after).length).toBe(rooms * 2);
      expect(before.entities.length - after.entities.length).toBe(rooms * 2);
      // Every part from before stands at its number, and the new ones come after them.
      const def = library.pieces.get(piece)!;
      const added = def.parts.slice(parts);
      expect(added.map((p) => (p.kind === 'prop' ? `${p.model} or ${p.mirrorModel}` : p.kind === 'tile' ? p.tile : p.kind)).filter((k) => k !== 'kit.room.cadet or kit.room.cadet_mirrored')).toEqual([]);
      for (const p of def.parts.slice(0, parts)) expect(p.kind === 'prop' ? p.model : '').not.toMatch(/kit\.room\.cadet/);
      for (const o of def.options!) expect(o.choices[0]!.value, o.name).not.toBe('set');
      const first = bay(piece, {});
      expect(props(first).some((p) => p.model === 'kit.room.cadet')).toBe(false);
    });
  });
}

type SetData = { id: string; variants: { set: { of: { prop: string; variant: number; at: [number, number, number]; turn?: number }[] } }[] };
const SETS: Record<string, SetData> = Object.fromEntries((JSON.parse(readFileSync(new URL('../../../content/kitprops/room.json', import.meta.url), 'utf8')) as { props: SetData[] }).props.map((p) => [p.id, p]));

describe('a room as one piece (kit-prop generator `set`)', () => {
  const mesh = (file: string) => glbShotMesh(new Uint8Array(readFileSync(new URL(`../../client/public/${file}`, import.meta.url))))!;
  const file = (id: string, variant: number) => getKitFamily(id)!.variants.find((v) => v.index === variant)!.file;
  /** Every triangle's three corners, in tenths of a millimetre, in an order of their own. */
  const triangles = (m: ReturnType<typeof mesh>, put: (x: number, y: number, z: number) => number[]) => {
    const out: number[][] = [];
    for (let i = 0; i < m.indices.length; i += 3) out.push([0, 1, 2].flatMap((k) => put(m.positions[m.indices[i + k]! * 3]!, m.positions[m.indices[i + k]! * 3 + 1]!, m.positions[m.indices[i + k]! * 3 + 2]!)));
    return out;
  };

  it("is its pieces' own triangles, each where the piece stood, so a shot meets what it met", () => {
    for (const [id, index, v] of Object.values(SETS).flatMap((f) => f.variants.map((x, i) => [f.id, i, x] as const))) {
      const set = triangles(mesh(file(id, index)), (x, y, z) => [x, y, z]);
      const pieces = v.set.of.flatMap((o) => {
        const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][(o.turn ?? 0) & 3] as [number, number];
        return triangles(mesh(file(o.prop, o.variant)), (x, y, z) => [o.at[0] + x * c + z * s, o.at[1] + y, o.at[2] - x * s + z * c]);
      });
      expect(set.length).toBe(pieces.length);
      const far = set.map((t, i) => Math.max(...t.map((n, k) => Math.abs(n - pieces[i]![k]!))));
      expect(Math.max(...far), `${id}#${index}: the furthest corner (m)`).toBeLessThan(0.0006);
    }
  });

  it("has its pieces' collision boxes, never breaks by itself, and one surface with them", () => {
    for (const f of Object.values(SETS)) {
      const set = getProp(f.id)!;
      const own = f.variants[0]!.set.of.reduce((n, o) => n + (getProp(o.prop)!.collision ? (getProp(o.prop)!.boxes?.length ?? 1) : 0), 0);
      expect(set.boxes, f.id).toHaveLength(own);
      expect(set.breakable, f.id).toBeUndefined();
      for (const v of f.variants) for (const o of v.set.of) expect(propMaterial(o.prop), o.prop).toBe(propMaterial(f.id));
    }
  });
});

describe('rounds sent through the old room and the new one, the same ones from every side', () => {
  /** What a round asks a match about its way (Match.bulletSegment): what it strikes, of what stuff, where it comes out. */
  type Way = { physics: { raycastNormal(a: Vec3, u: Vec3, max: number): { dist: number; handle: number } | null }; materialAt(handle: number, at: Vec3): string; exitPoint(at: Vec3, u: Vec3): Vec3 | null };
  const matchOf = (map: MapDocument) => new Match(map, undefined, 1, { lean: true, propMeshes: (f) => readFileSync(new URL(`../../client/public/${f}`, import.meta.url)) }) as unknown as Way;
  const along = (a: Vec3, u: Vec3, d: number): Vec3 => ({ x: a.x + u.x * d, y: a.y + u.y * d, z: a.z + u.z * d });
  /** Everything one round meets in a row, up to five things: how far off, its stuff, how thick there. */
  function meets(m: Way, from: Vec3, u: Vec3): { at: number; stuff: string; thick: number }[] {
    const out: { at: number; stuff: string; thick: number }[] = [];
    let gone = 0;
    for (let k = 0; k < 5; k++) {
      const hit = m.physics.raycastNormal(along(from, u, gone), u, 30 - gone);
      if (!hit) break;
      gone += hit.dist;
      const at = along(from, u, gone);
      const exit = m.exitPoint(at, u);
      const thick = exit ? Math.hypot(exit.x - at.x, exit.y - at.y, exit.z - at.z) : Infinity;
      out.push({ at: gone, stuff: m.materialAt(hit.handle, at), thick });
      if (!exit) break;
      gone += thick + 0.01;
    }
    return out;
  }

  for (const piece of Object.keys(PIECES)) {
    for (const mirror of [false, true]) {
      it(`${piece}${mirror ? ', mirrored' : ''}`, { timeout: 60_000 }, () => {
        const [old, light] = [matchOf(bay(piece, HEAVY, 0, mirror)), matchOf(bay(piece, { roomDoors: 'slim', furniture: 'set' }, 0, mirror))];
        let seed = 7;
        const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
        let struck = 0;
        const other: string[] = [];
        for (let n = 0; n < 1600; n++) {
          // From all round (16 sides, shoulder height or lower and higher) at a place in one of the rooms.
          const side = ((n % 16) + rnd()) * (Math.PI / 8);
          const to: Vec3 = { x: -4 + rnd() * 8, y: 0.05 + rnd() * 2.4, z: -4 + rnd() * 16 };
          const from: Vec3 = { x: to.x + Math.cos(side) * 9, y: 0.4 + rnd() * 2.2, z: to.z + Math.sin(side) * 9 };
          const l = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
          const u: Vec3 = { x: (to.x - from.x) / l, y: (to.y - from.y) / l, z: (to.z - from.z) / l };
          const [a, b] = [meets(old, from, u), meets(light, from, u)];
          struck += a.length;
          const near = (x: number, y: number) => x === y || Math.abs(x - y) < 0.003;
          if (a.length !== b.length || a.some((t, i) => t.stuff !== b[i]!.stuff || !near(t.at, b[i]!.at) || !near(t.thick, b[i]!.thick))) other.push(`round ${n}: ${JSON.stringify(a)} and ${JSON.stringify(b)}`);
        }
        expect(struck).toBeGreaterThan(3000);
        // (A round along the very edge of a board may meet it or miss it: its corner lies up to half a millimetre off.)
        expect(other.length, other.join('\n')).toBeLessThanOrEqual(1);
      });
    }
  }
});
