// HIP-TEETH (2026-12-25): a hip roof's slopes narrow upward, and only boxes are to be had. Its four strips a side were each
// as wide as the slope is at their lower edge, so every one of them stood out over the slope beside it at its upper edge, by
// up to a metre: along all four hip lines the roof had the teeth of a saw. Now the strips are narrower and more, a board
// runs along each hip line over their corners, the ridge's cap closes them at the top (a pyramid's tip too), and a flat foot
// shuts the slit under the skin at the eaves (editor/buildingShapes.ts roofShape, hipLines, boardEnds). A house saved before
// is drawn and numbered as it was until its next edit; then its paint goes over to the new parts by place, not by number
// (editor/buildTool.ts roofsKept).
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BAY,
  EditHistory,
  PhysicsWorld,
  applyCommand,
  boardEnds,
  boxCorners,
  buildMapDecor,
  buildMapGeometry,
  buildingsOn,
  builtInSetPieces,
  coplanarOverlaps,
  deriveBuilding,
  derivationOf,
  expandSetPieces,
  initPhysics,
  loadMap,
  newMapDocument,
  openingCommand,
  partRuleOf,
  roofShape,
  roomCommand,
  serializeMap,
  setRoofCommand,
  visibleFaces,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type PlayedTrim,
  type Rotation,
  type SurfaceStyle,
  type WorldBox,
} from '../src/index.ts';

const lib = builtInSetPieces();
type Block = Extract<MapEntity, { kind: 'block' }>;
type Part = ReturnType<typeof roofShape>[number];
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const blank = (): MapDocument => {
  const d = newMapDocument('Hip roofs');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const setRoof = (doc: MapDocument, roof: BuildingData['roof']): MapDocument => run(doc, setRoofCommand(doc, doc.setPieces![0]!.id, roof));
/** A house of `w` × `d` bays under a hip roof, from 0 to 4w m along x and from 0 to 4d along z. */
const house = (w: number, d: number): MapDocument => {
  const doc = blank();
  return setRoof(run(doc, roomCommand(doc, { x0: 1, y0: 1, x1: w, y1: d }, 0)), 'hip');
};
/** The same house as it was stored until 2026-12-25 (`dress`: its paint and the parts left out, by address). */
const saved = (w: number, d: number, dress: Pick<BuildingData, 'paint' | 'hide'> = {}): MapDocument => {
  const doc = house(w, d);
  const def = doc.setPieceDefs![0]!;
  const building = { ...def.building!, ...dress };
  return { ...doc, setPieceDefs: [{ ...def, building, parts: deriveBuilding(building, undefined, 1).parts }] };
};
const only = (doc: MapDocument) => buildingsOn(doc)[0]!;
const blocks = (doc: MapDocument): Block[] => expandSetPieces(doc, lib).map.entities.filter((e): e is Block => e.kind === 'block');
const role = (q: Part): string => (q.material as { role: string }).role;
const sloped = (q: Pick<Block, 'pitch' | 'roll'>): boolean => !!(q.pitch || q.roll);
const corners = ({ position: [x, y, z], size: [w, h, d], yaw, pitch, roll }: Part): [number, number, number][] => boxCorners({ min: [x - w / 2, y, z - d / 2], max: [x + w / 2, y + h, z + d / 2], yaw, pitch, roll });

beforeAll(async () => {
  await initPhysics();
});

/** From one bay to the longest and the widest a span goes (over 10 m it rises 3.5 m, whatever its width). */
const SIZES = [1, 2, 3, 5, 8].flatMap((w) => [1, 2, 3, 4, 7].map((d) => [w, d] as const));
/** Where a house's roof slab ends, over its floor (m). */
const SLAB = 4;

/**
 * A roof met by rays from above and from the sides. `over(x, z)`: how high its top stands over what a hip roof's four
 * slopes are there: 35° up from the outline on every side, or as steep as 3.5 m over half the width.
 */
function met(doc: MapDocument, w: number, d: number) {
  const physics = new PhysicsWorld(buildMapGeometry(expandSetPieces(doc, lib).map), null);
  const [W, D] = [w * BAY, d * BAY];
  const half = Math.min(W, D) / 2 - 0.01;
  const tan = Math.min(Math.tan((35 * Math.PI) / 180), 3.5 / half);
  const eaves = SLAB + 0.25 * Math.hypot(1, tan);
  return {
    over: (x: number, z: number): number => {
      const hit = physics.raycastWorld({ x, y: 20, z }, { x: 0, y: -1, z: 0 }, 30);
      return 20 - hit! - eaves - (Math.min(x, W - x, z, D - z) - 0.01) * tan;
    },
    /** How far past the outline a level shot goes in at height `y` over the slab, from each side, every 20 cm along. */
    into: (y: number): number[] => {
      const shot = (x: number, z: number, dx: number, dz: number): number => (physics.raycastWorld({ x, y: SLAB + y, z }, { x: dx, y: 0, z: dz }, 60) ?? 60) - 1;
      const at = (n: number): number[] => Array.from({ length: Math.round(n / 0.2) }, (_, i) => 0.1 + i * 0.2);
      return [...at(W).flatMap((x) => [shot(x, -1, 0, 1), shot(x, D + 1, 0, -1)]), ...at(D).flatMap((z) => [shot(-1, z, 1, 0), shot(W + 1, z, -1, 0)])];
    },
    tan,
    half,
    free: () => physics.free(),
  };
}

describe('a hip roof', () => {
  it('of any size runs straight along its hip lines: as high over them at the eaves as at the ridge, right on them and beside them', () => {
    for (const [w, d] of SIZES) {
      const { over, half, free } = met(house(w, d), w, d);
      for (const [x0, dx] of [[0.01, 1], [w * BAY - 0.01, -1]] as const)
        for (const [z0, dz] of [[0.01, 1], [d * BAY - 0.01, -1]] as const)
          for (const beside of [-0.6, -0.15, 0, 0.15, 0.6]) {
            const heights: number[] = [];
            // (From where the board begins to where the ridge's cap does.)
            for (let t = 0.62; t < half - 0.8; t += 0.07) heights.push(over(x0 + dx * (t + beside / 2), z0 + dz * (t - beside / 2)));
            if (heights.length) expect(Math.max(...heights) - Math.min(...heights), `${w} × ${d}, ${beside} m beside the hip at ${x0}, ${z0}`).toBeLessThan(0.012);
          }
      free();
    }
  });

  it('is its four slopes and nothing else away from the hip lines and the ridge, and nowhere lower than they are', () => {
    for (const [w, d] of SIZES) {
      const { over, half, free } = met(house(w, d), w, d);
      const [W, D] = [w * BAY, d * BAY];
      let asked = 0;
      const [low, corner, high, off]: [number[], number[], number[], string[]] = [[], [], [], []];
      for (let x = 0.13; x < W; x += 0.23)
        for (let z = 0.09; z < D; z += 0.21) {
          const [a, b] = [Math.min(x, W - x), Math.min(z, D - z)];
          const h = over(x, z);
          // (In the outline's corners the lowest strips end short of one another: the board and the foot are there, lower by a few centimetres.)
          (Math.max(a, b) < 0.62 ? corner : low).push(h);
          high.push(h);
          if (Math.abs(a - b) / Math.SQRT2 < 0.56 || half - Math.min(a, b) < 0.75) continue;
          asked++;
          if (Math.abs(h) > 0.012) off.push(`${x.toFixed(2)}, ${z.toFixed(2)}: ${h.toFixed(2)}`);
        }
      expect(Math.min(...low), `${w} × ${d}`).toBeGreaterThan(-0.012);
      expect(Math.min(...corner), `${w} × ${d}, in the corners`).toBeGreaterThan(-0.08);
      expect(Math.max(...high), `${w} × ${d}`).toBeLessThan(0.4);
      expect(off, `${w} × ${d}`).toEqual([]);
      if (Math.min(w, d) > 1) expect(asked).toBeGreaterThan(100);
      free();
    }
  });

  it('has one level cap along its ridge, over the four boards where they run into it (a pyramid’s on its tip)', () => {
    for (const [w, d] of [...SIZES, [16, 16], [20, 3]] as const) {
      const [W, D] = [w * BAY, d * BAY];
      const parts = roofShape('hip', { x0: 0, x1: W, z0: 0, z1: D }, 0);
      const [cap, ...more] = parts.filter((q) => role(q) === 'trim' && !sloped(q));
      expect(more).toEqual([]);
      const top = cap!.position[1] + cap!.size[1];
      const ends = ([0, 2] as const).map((k) => [cap!.position[k] - cap!.size[k] / 2, cap!.position[k] + cap!.size[k] / 2]);
      // The ridge runs over the middle of the shorter side, half that side in from the ends of the longer: the cap goes past both.
      const half = Math.min(W, D) / 2;
      expect(ends[0]![0], `${w} × ${d}`).toBeLessThan((w >= d ? half : W / 2) - 0.1);
      expect(ends[1]![1], `${w} × ${d}`).toBeGreaterThan((w >= d ? D / 2 : D - half) + 0.1);
      const boards = parts.filter((q) => role(q) === 'trim' && sloped(q));
      for (const b of boards) {
        const upper = corners(b).sort((p, q) => q[1] - p[1]).slice(0, 2);
        // (Two centimetres: in one plane the two would show through one another.)
        for (const [x, y, z] of upper) {
          expect(top - y, `${w} × ${d}`).toBeGreaterThan(0.015);
          expect(Math.min(x - ends[0]![0]!, ends[0]![1]! - x, z - ends[1]![0]!, ends[1]![1]! - z), `${w} × ${d}, a board's end in the cap`).toBeGreaterThan(-0.001);
        }
      }
    }
  });

  it('is shut at the eaves: no level shot goes in under its skin, from any side', () => {
    for (const [w, d] of SIZES) {
      const { into, free } = met(house(w, d), w, d);
      for (const y of [0.02, 0.08, 0.14, 0.2, 0.24]) expect(Math.max(...into(y)), `${w} × ${d}, ${y} m over the slab`).toBeLessThan(0.02);
      free();
    }
  });

  it('lays each slope’s strips in one plane, with no slit between two, whatever its size', () => {
    // (On whole millimetres each stood up to 0.9 mm over the one below it, or as far from it: from above those edges, in
    // the shade, showed as rows of dark dots on a light roof.)
    const slopes = (older: boolean): { open: number; step: number; off: number; joints: number } => {
      let [open, step, off, joints] = [-Infinity, 0, 0, 0];
      for (const [w, d] of [...SIZES, [16, 16], [20, 3]] as const) {
        const sides = new Map<string, Part[]>();
        for (const q of roofShape('hip', { x0: 0, x1: w * BAY, z0: 0, z1: d * BAY }, 0, older))
          if (role(q) === 'roof' && sloped(q)) sides.set(`${q.pitch ?? 0} ${q.roll ?? 0}`, [...(sides.get(`${q.pitch ?? 0} ${q.roll ?? 0}`) ?? []), q]);
        expect(sides.size, `${w} × ${d}`).toBe(4);
        for (const strips of sides.values()) {
          const [k, turn] = strips[0]!.pitch ? ([2, strips[0]!.pitch] as const) : ([0, strips[0]!.roll!] as const);
          const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
          const at = strips
            .map((q) => {
              const [flat, high] = [q.position[k], q.position[1] + q.size[1] / 2];
              // Up the slope from end to end, and how high its top lies square to it.
              const along = Math.sign(turn) * (flat * cos + high * sin);
              return { from: along - q.size[k] / 2, to: along + q.size[k] / 2, top: high * cos - flat * sin + q.size[1] / 2 };
            })
            .sort((p, q) => p.from - q.from);
          // (It begins a skin's height over the slab, a centimetre in from the outline.)
          const eaves = 0.25 / cos;
          const edge = turn > 0 ? 0.01 : (k ? d : w) * BAY - 0.01;
          for (const q of at) off = Math.max(off, Math.abs(q.top - (eaves * cos - edge * sin)));
          for (let i = 1; i < at.length; i++) {
            joints++;
            open = Math.max(open, at[i]!.from - at[i - 1]!.to);
            step = Math.max(step, Math.abs(at[i]!.top - at[i - 1]!.top));
          }
        }
      }
      return { open, step, off, joints };
    };
    const now = slopes(false);
    expect(now.joints).toBeGreaterThan(500);
    expect(now.open).toBeLessThan(-0.002);
    // (What the drawing takes for one plane: map/faces.ts EPS.)
    expect(now.step).toBeLessThan(0.0001);
    expect(now.off).toBeLessThan(0.0005);
    const then = slopes(true);
    expect(then.open).toBeGreaterThan(0.0005);
    expect(then.step).toBeGreaterThan(0.0005);
  });

  it('draws nothing of a strip but its top: no edge of one shows between two', () => {
    const edges = (doc: MapDocument): number => {
      const { map } = expandSetPieces(doc, lib);
      const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
      return visibleFaces(boxes).filter((f) => {
        const b = boxes[f.box]!;
        // (A strip's end looks up or down along the slope, at most 35° from level; its sides are level, under the boards.)
        const tall = Math.abs(f.normal[1]);
        if (!(b.pitch || b.roll) || Math.abs(b.max[1] - b.min[1] - 0.25) > 1e-6 || tall < 0.01 || tall > 0.6) return false;
        const sides = f.corners.map((c, i) => Math.hypot(...c.map((v, n) => v - f.corners[(i + 1) % f.corners.length]![n]!)));
        return Math.min(...sides) < 0.002;
      }).length;
    };
    for (const [w, d] of [[2, 1], [3, 2], [6, 3], [8, 7]] as const) expect(edges(house(w, d)), `${w} × ${d}`).toBe(0);
    expect(edges(saved(6, 3))).toBeGreaterThan(0);
  });

  it('as it was made until then, the same rays find the teeth and the slit', () => {
    for (const [w, d] of [[1, 1], [3, 2], [8, 7]] as const) {
      const { over, into, half, free } = met(saved(w, d), w, d);
      const beside: number[] = [];
      for (let t = 0.62; t < half - 0.4; t += 0.07) beside.push(over(0.01 + t + 0.3, 0.01 + t - 0.3));
      expect(Math.max(...beside) - Math.min(...beside), `${w} × ${d}`).toBeGreaterThan(0.1);
      expect(Math.max(...into(0.02)), `${w} × ${d}`).toBeGreaterThan(0.05);
      free();
    }
  });

  it('stays in the outline and on its slab, tilts at most 45°, and from afar no strip shines through a board', () => {
    // (The level is drawn a hair behind what stands on it, on a slope by about what a pixel covers: LEVEL_DEPTH_BIAS. The
    // corners of the strips lie at least 5 cm under the boards' tops, and well inside their edges.)
    for (const [w, d] of [...SIZES, [16, 16], [20, 3]] as const) {
      const [W, D] = [w * BAY, d * BAY];
      const parts = roofShape('hip', { x0: 0, x1: W, z0: 0, z1: D }, 0);
      const boards = parts.filter((q) => role(q) === 'trim' && sloped(q));
      expect(boards).toHaveLength(4);
      for (const q of parts) {
        expect(Math.max(Math.abs(q.pitch ?? 0), Math.abs(q.roll ?? 0))).toBeLessThanOrEqual(Math.PI / 4);
        for (const [x, y, z] of corners(q)) {
          expect(Math.min(x, W - x, z, D - z), `${w} × ${d}, ${role(q)} at ${q.position.join(', ')}`).toBeGreaterThan(-0.001);
          expect(y).toBeGreaterThan(-0.2);
        }
      }
      // Each strip's highest corners stand out across a hip line: under the board there.
      const under: number[] = [];
      for (const q of parts.filter((s) => role(s) === 'roof' && sloped(s)))
        for (const c of corners(q).sort((a, b) => b[1] - a[1]).slice(0, 2)) {
          const [x, , z] = c;
          for (const s of boards) {
            const [cx, cy, cz] = [s.position[0], s.position[1] + s.size[1] / 2, s.position[2]];
            const [sin, cos] = [Math.sin(s.yaw!), Math.cos(s.yaw!)];
            // In the board's frame: across it, up from its middle, along it.
            const [dx, dz] = [x - cx, z - cz];
            const [across, along] = [dx * cos - dz * sin, dx * sin + dz * cos];
            const up = (c[1] - cy) * Math.cos(s.pitch!) - along * Math.sin(s.pitch!);
            const far = along * Math.cos(s.pitch!) + (c[1] - cy) * Math.sin(s.pitch!);
            if (Math.abs(far) > s.size[2] / 2 || Math.abs(across) > s.size[0] / 2 + 0.3) continue;
            expect(Math.abs(across), `${w} × ${d}, a corner at ${c.map((v) => v.toFixed(2)).join(', ')}`).toBeLessThan(s.size[0] / 2 - 0.01);
            under.push(s.size[1] / 2 - up);
          }
        }
      expect(under.length, `${w} × ${d}`).toBeGreaterThan(15);
      expect(Math.min(...under), `${w} × ${d}`).toBeGreaterThan(0.04);
    }
  });

  it('draws no two faces in one place', () => {
    for (const [w, d] of [[1, 1], [2, 2], [3, 2], [2, 5], [8, 7]] as const) {
      const map = expandSetPieces(house(w, d), lib).map;
      const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
      expect(coplanarOverlaps(boxes, { faces: visibleFaces(boxes) }), `${w} × ${d}`).toEqual([]);
    }
  });

  it('one made until then is made the same, number for number', () => {
    const made = (x1: number, z1: number) => roofShape('hip', { x0: 0, x1, z0: 0, z1 }, 3.5, true).map((q) => [role(q), ...q.position, ...q.size, q.pitch ?? 0, q.roll ?? 0].join(' '));
    expect(made(8, 4)).toEqual([
      'roof 4 3.5 2 6.512 0.5 2.512 0 0',
      'roof 4 4 2 5.084 0.5 1.084 0 0',
      'roof 4 3.752 0.33 7.98 0.25 0.607 0.611 0',
      'roof 4 4.1 0.828 6.985 0.25 0.607 0.611 0',
      'roof 4 4.449 1.325 5.99 0.25 0.607 0.611 0',
      'roof 4 4.797 1.823 4.995 0.25 0.607 0.611 0',
      'roof 4 3.752 3.67 7.98 0.25 0.607 -0.611 0',
      'roof 4 4.1 3.172 6.985 0.25 0.607 -0.611 0',
      'roof 4 4.449 2.675 5.99 0.25 0.607 -0.611 0',
      'roof 4 4.797 2.177 4.995 0.25 0.607 -0.611 0',
      'roof 0.33 3.752 2 0.607 0.25 3.98 0 0.611',
      'roof 0.828 4.1 2 0.607 0.25 2.985 0 0.611',
      'roof 1.325 4.449 2 0.607 0.25 1.99 0 0.611',
      'roof 1.823 4.797 2 0.607 0.25 0.995 0 0.611',
      'roof 7.67 3.752 2 0.607 0.25 3.98 0 -0.611',
      'roof 7.172 4.1 2 0.607 0.25 2.985 0 -0.611',
      'roof 6.675 4.449 2 0.607 0.25 1.99 0 -0.611',
      'roof 6.177 4.797 2 0.607 0.25 0.995 0 -0.611',
      'trim 4 5.119 2 4 0.18 0.32 0 0',
    ]);
    // A pyramid had no cap.
    expect(made(8, 8)).toHaveLength(21);
    expect(made(8, 8).filter((q) => q.startsWith('trim'))).toEqual([]);
  });
});

describe('the lower ends of a hip roof’s boards', () => {
  /** The blocks drawn at them on a map, by their board's id. */
  const drawn = (doc: MapDocument): Map<string, WorldBox[]> => {
    const boards = new Set(boardsOn(doc).map((e) => e.id));
    const out = new Map<string, WorldBox[]>();
    for (const b of (expandSetPieces(doc, lib).map as PlayedTrim).setPieceTrim ?? []) if (boards.has(b.sourceId)) out.set(b.sourceId, [...(out.get(b.sourceId) ?? []), b]);
    return out;
  };
  /** (Along the diagonals of the plan, however the house is turned.) */
  const boardsOn = (doc: MapDocument): Block[] => blocks(doc).filter((e) => sloped(e) && Math.abs(Math.sin(2 * (e.yaw ?? 0))) > 0.5);

  it('reach down into the foot, in the outline, a hair inside the board’s sides, whatever the size', () => {
    for (const [w, d] of SIZES) {
      const [W, D] = [w * BAY, d * BAY];
      const parts = roofShape('hip', { x0: 0, x1: W, z0: 0, z1: D }, 0);
      const foot = parts.at(-1)!;
      expect([role(foot), foot.position[1], foot.size[0], foot.size[2]]).toEqual(['roof', 0, W, D]);
      const ends = parts.flatMap((q) => boardEnds(q, 'hip').map((e) => [q, e] as const));
      expect(ends).toHaveLength(4);
      for (const [q, e] of ends) {
        expect(e.yaw).toBe(q.yaw);
        expect(q.size[0] - e.size[0]).toBeCloseTo(0.02, 6);
        // Its top is on the board's upper edge there, its foot under the top of the course it stands on.
        const lowest = Math.min(...corners(q).map((c) => c[1]));
        expect(e.position[1]).toBeCloseTo(lowest - 0.05, 2);
        expect(e.position[1], `${w} × ${d}`).toBeLessThan(foot.size[1] - 0.02);
        const edge = corners(q).map((c) => c[1]).sort((a, b) => a - b);
        expect(e.position[1] + e.size[1]).toBeCloseTo(edge[2]!, 2);
        for (const [x, , z] of corners(e)) expect(Math.min(x, W - x, z, D - z)).toBeGreaterThan(0);
      }
    }
  });

  it('on a map, turned and mirrored any way: one at each board’s lower corners, in its look, drawn only', () => {
    const doc = house(3, 2);
    for (const rotation of [0, 1, 2, 3] as Rotation[])
      for (const mirror of [false, true]) {
        const at = { ...doc, setPieces: [{ ...doc.setPieces![0]!, rotation, mirror }] };
        const boards = boardsOn(at);
        expect(boards).toHaveLength(4);
        const ends = drawn(at);
        for (const e of boards) {
          const tilted = corners(e as unknown as Part).sort((a, b) => a[1] - b[1]);
          const [b, ...more] = ends.get(e.id)!;
          expect(more).toEqual([]);
          expect([b!.kind, b!.surface]).toEqual(['trim', { material: e.material, tint: e.tint }]);
          // Its upper corners are the board's at the top of its cut, a centimetre in from its sides.
          const top = boxCorners(b!).filter((c) => Math.abs(c[1] - b!.max[1]) < 1e-6);
          for (const c of tilted.slice(2, 4)) expect(Math.min(...top.map((t) => Math.hypot(t[0] - c[0], t[1] - c[1], t[2] - c[2]))), `${rotation} ${mirror} ${e.id}`).toBeLessThan(0.015);
        }
        const { map } = expandSetPieces(at, lib);
        const { setPieceTrim: _t, ...bare } = map as MapDocument & PlayedTrim;
        void _t;
        expect(buildMapGeometry(map)).toEqual(buildMapGeometry(bare));
      }
  });
});

describe('a house saved before, its hip roof with teeth', () => {
  const open = (text: string): MapDocument => {
    const r = loadMap(text, undefined, { forEditing: true });
    if (!r.ok) throw new Error(JSON.stringify(r.issues));
    return r.map;
  };
  const style = (i: number): SurfaceStyle => ({ material: 'core.pbr_brick_red', tint: `#${(0x100000 + i).toString(16)}` });
  const own = (e: Block): number | null => (e.material === style(0).material && e.tint ? parseInt(e.tint.slice(1), 16) - 0x100000 : null);
  const roofed = (doc: MapDocument): Block[] => blocks(doc).filter((e) => partRuleOf(doc, e.id)!.rule === 'roof');
  const window = (doc: MapDocument): MapDocument => run(doc, openingCommand(doc, { bay: [2, 1], side: 'S' }, 0, 'window'));

  /** A strip's side and how high its middle is, in tenths of the slope from the eaves: "S 3". */
  const SIDES = ['S', 'N', 'W', 'E'];
  const sideOf = (e: Pick<Block, 'pitch' | 'roll'>): number => (e.pitch ? (e.pitch > 0 ? 0 : 1) : e.roll! > 0 ? 2 : 3);
  /** What each part of a roof wears, by what it is: the strips of each side from the eaves up, the boards by their corner, the cap, the foot. */
  const worn = (doc: MapDocument) => {
    const all = roofed(doc);
    const strips = SIDES.map((_, s) => all.filter((e) => sloped(e) && !e.yaw && sideOf(e) === s).sort((p, q) => p.position[1] - q.position[1]).map(own));
    const flat = all.filter((e) => !sloped(e) && partRole(doc, e) === 'roof').sort((p, q) => q.size[0] * q.size[2] - p.size[0] * p.size[2]);
    return {
      strips,
      boards: all.filter((e) => sloped(e) && e.yaw).map(own),
      cap: all.filter((e) => !sloped(e) && partRole(doc, e) === 'trim').map(own),
      foot: flat.slice(0, 1).map(own),
    };
  };
  const partRole = (doc: MapDocument, e: Block): string => {
    const def = only(doc).def;
    const n = Number(e.id.slice(e.id.lastIndexOf('_') + 1));
    const { paint: _p, hide: _h, ...bare } = def.building;
    void _p;
    void _h;
    // (By its place: paint takes a part's role.)
    const at = derivationOf(def)!.addresses[n]![0]!;
    const plain = deriveBuilding(bare, undefined, derivationOf(def)!.parts.some((q) => q.kind === 'block' && q.yaw && q.pitch) ? 0 : 1);
    return role(plain.parts[plain.addresses.findIndex((a) => a[0] === at)] as Part);
  };
  /** The numbers of the old roof's parts, as `deriveBuilding` lists them: its courses, then its strips side by side (four each, from the eaves up; `sides`: whose they are), then its cap. */
  const addresses = (w: number, d: number): { strips: string[]; sides: number[]; cap: string | null; courses: string[] } => {
    const d1 = deriveBuilding(house(w, d).setPieceDefs![0]!.building!, undefined, 1);
    const roof = d1.rules.flatMap((r, i) => (r === 'roof' ? [i] : []));
    const at = (i: number): string => d1.addresses[i]![0]!;
    const strips = roof.filter((i) => sloped(d1.parts[i] as Part));
    return { strips: strips.map(at), sides: strips.map((i) => sideOf(d1.parts[i] as Part)), courses: roof.filter((i) => i < strips[0]!).map(at), cap: roof.filter((i) => i > strips.at(-1)!).map(at)[0] ?? null };
  };
  /** Each strip in a colour of its own (its side's ten and how many are below it), the cap in 90, the courses in 80. */
  const dressed = (w: number, d: number): Record<string, SurfaceStyle> => {
    const { strips, sides, cap, courses } = addresses(w, d);
    return Object.fromEntries([...strips.map((at, i) => [at, style(10 * sides[i]! + (i % 4))] as const), ...(cap ? [[cap, style(90)] as const] : []), ...courses.map((at) => [at, style(80)] as const)]);
  };
  /** The old strips' colours where today's are: the nearest one in height, on its own side. */
  const goesOn = (now: number): number[] => Array.from({ length: now }, (_, j) => Math.round((3 * j) / (now - 1) - 1e-9));

  it('opens, is drawn and is saved again as it is, each part under the number it had; the next edit takes the teeth off, and undone it is as it was', () => {
    for (const [w, d] of [[3, 2], [2, 2], [2, 5]] as const) {
      const doc = open(serializeMap(saved(w, d)));
      const text = serializeMap(doc);
      expect(serializeMap(open(text))).toBe(text);
      const b = only(doc);
      const was = deriveBuilding(b.def.building, undefined, 1);
      expect(b.def.parts).toEqual(was.parts);
      expect(derivationOf(b.def)!.addresses).toEqual(was.addresses);
      was.parts.forEach((_, i) => expect([i, partRuleOf(doc, `sp_${b.placement.id}_${i}`)]).toMatchObject([i, { rule: was.rules[i], stale: false }]));
      expect(roofed(doc).filter((e) => e.yaw)).toEqual([]);
      const h = new EditHistory(doc);
      h.execute('Window', ok(openingCommand(doc, { bay: [2, 1], side: 'S' }, 0, 'window')).command);
      expect(roofed(h.doc).filter((e) => e.yaw)).toHaveLength(4);
      expect(only(h.doc).def.parts).toEqual(deriveBuilding(only(h.doc).def.building).parts);
      h.undo();
      expect(h.doc).toEqual(doc);
      expect(serializeMap(h.doc)).toBe(text);
    }
  });

  it.each([['by hand', false], ['by number', true]] as const)('painted %s, strip by strip: at the next edit each strip takes the colour of the one it lies in the place of, the boards the cap’s, the foot a lowest strip’s', (_how, byNumber) => {
    for (const [w, d] of [[3, 2], [2, 4], [2, 2], [1, 1], [5, 3]] as const) {
      const paint = dressed(w, d);
      let doc = saved(w, d, byNumber ? {} : { paint });
      if (byNumber) {
        const at = derivationOf(only(doc).def)!.addresses;
        const held = Object.fromEntries(at.flatMap(([a], i) => (paint[a!] ? [[i, paint[a!]!]] : [])));
        doc = { ...doc, setPieces: [{ ...doc.setPieces![0]!, overrides: { paint: held } }] };
      }
      const was = worn(doc);
      const order = SIDES.map((_, s) => [0, 1, 2, 3].map((j) => 10 * s + j));
      expect(was.strips, `${w} × ${d}, before`).toEqual(order);
      const after = window(doc);
      const now = worn(after);
      const n = now.strips[0]!.length;
      expect(n).toBe(Math.min(w, d) * 4);
      expect(now.strips, `${w} × ${d}`).toEqual(order.map((o) => goesOn(n).map((j) => o[j])));
      const cap = w === d ? null : 90;
      expect([now.boards, now.cap], `${w} × ${d}`).toEqual([[cap, cap, cap, cap], [cap]]);
      expect([0, 10, 20, 30]).toContain(now.foot[0]);
      // Nothing else of the building has a new colour, and a second edit leaves all of it as it is.
      expect(blocks(after).filter((e) => own(e) !== null)).toHaveLength(roofed(after).filter((e) => own(e) !== null).length);
      expect(worn(run(after, openingCommand(after, { bay: [1, 1], side: 'W' }, 0, 'door')))).toEqual(now);
      expect(only(after).def.building.paint).toEqual(only(open(serializeMap(after))).def.building.paint);
    }
  });

  it('another kind of roof tried on: back on the hip every part wears what it wore', () => {
    const paint = dressed(3, 2);
    const doc = saved(3, 2, { paint });
    const right = worn(window(doc));
    for (const other of ['gable', 'lean_to', 'cone', 'flat', 'none'] as const) {
      expect(worn(setRoof(setRoof(doc, other), 'hip')), other).toEqual(right);
      expect(worn(setRoof(window(setRoof(doc, other)), 'hip')), `${other}, and a window meanwhile`).toEqual(right);
    }
  });

  it('a strip left out by hand stays out where it was, and no more; the cap left out takes no board along', () => {
    const { strips, sides, cap } = addresses(3, 2);
    // The second strip from the eaves on the north side: a hole there.
    const out = saved(3, 2, { hide: [strips.filter((_, i) => sides[i] === 1)[1]!, cap!].sort() });
    expect(worn(out).strips.map((s) => s.length)).toEqual([4, 3, 4, 4]);
    const after = window(out);
    const now = worn(after);
    const n = 8;
    expect(now.strips.map((s) => s.length)).toEqual([n, n - goesOn(n).filter((j) => j === 1).length, n, n]);
    expect([now.boards.length, now.cap.length, now.foot.length]).toEqual([4, 0, 1]);
    // The hole is at the height it was at.
    const at = (doc: MapDocument): number[] => {
      const north = roofed(doc).filter((e) => sloped(e) && !e.yaw && sideOf(e) === 1).map((e) => e.position[2] - 0).sort((a, b) => b - a);
      const steps = north.map((z, i) => (i ? north[i - 1]! - z : 0));
      const i = steps.indexOf(Math.max(...steps));
      return [north[i - 1]!, north[i]!];
    };
    const [from, to] = at(out);
    const [f2, t2] = at(after);
    expect(f2).toBeLessThan(from! + 0.3);
    expect(t2).toBeGreaterThan(to! - 0.3);
    // The lowest strip of every side left out: they stay out, and the foot, which wasn't there, comes all the same.
    const low = window(saved(3, 2, { hide: strips.filter((_, i) => i % 4 === 0).sort() }));
    expect([worn(low).strips.map((s) => s.length), worn(low).foot]).toEqual([[1, 1, 1, 1].map(() => n - goesOn(n).filter((j) => j === 0).length), [null]]);
    const { into, free } = met(low, 3, 2);
    expect(Math.max(...into(0.1))).toBeLessThan(0.02);
    free();
  });
});
