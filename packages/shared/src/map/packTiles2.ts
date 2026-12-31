/**
 * Style Pack tiles (Sprint 7, Set 1): the box-built pieces of 05 Gothic
 * Estate, 06 Jungle Ruins and 08 Suburban Chaos. Like the 01 and 02 pieces in
 * packTiles.ts, walls take the theme's wall paint and furniture its solid
 * paint; the parts that should look the part in any theme (stone, hedges,
 * rock, slate, pool tiles, asphalt) carry a library material of their own
 * (`LocalBox.surface`). Pitched roofs are tilted boxes (`LocalBox.pitch`/`roll`).
 *
 * Only types come from catalog.ts (which lists these tiles), so there is no
 * runtime import cycle; the few box helpers are repeated here.
 */
import type { LocalBox, Side, TileDefinition, TilePort } from './catalog.ts';

// ---------------------------------------------------------------- helpers

type Box = LocalBox;
const b = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, kind?: LocalBox['kind']): Box => ({ min: [x0, y0, z0], max: [x1, y1, z1], ...(kind ? { kind } : {}) });
/** A box in a library material (any theme). */
const paint = (box: Box, material: string, tint?: string): Box => ({ ...box, surface: { material: `core.${material}`, ...(tint ? { tint } : {}) } });
/** Visual only (never collides). */
const trim = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, material?: string, tint?: string): Box => {
  const t = b(x0, y0, z0, x1, y1, z1, 'trim');
  return material ? paint(t, material, tint) : t;
};
/** A box `size` centred on (cx, cy, cz), turned and tilted (radians). */
const tilted = (cx: number, cy: number, cz: number, size: readonly [number, number, number], o: { yaw?: number; pitch?: number; roll?: number; kind?: LocalBox['kind'] } = {}): Box => ({
  min: [cx - size[0] / 2, cy - size[1] / 2, cz - size[2] / 2],
  max: [cx + size[0] / 2, cy + size[1] / 2, cz + size[2] / 2],
  ...(o.yaw ? { yaw: o.yaw } : {}),
  ...(o.pitch ? { pitch: o.pitch } : {}),
  ...(o.roll ? { roll: o.roll } : {}),
  ...(o.kind ? { kind: o.kind } : {}),
});
const SIDES_ALL: Side[] = ['N', 'E', 'S', 'W'];
const ALL: TilePort[] = SIDES_ALL.map((side) => ({ side, level: 0 }));

function footprint(w: number, d: number, h = 1): [number, number, number][] {
  const cells: [number, number, number][] = [];
  for (let z = 0; z < h; z++) for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) cells.push([x, y, z]);
  return cells;
}

function perimeter(w: number, d: number, level = 0): TilePort[] {
  const ports: TilePort[] = [];
  for (let x = 0; x < w; x++) ports.push({ side: 'S', level, cell: [x, 0] }, { side: 'N', level, cell: [x, d - 1] });
  for (let y = 0; y < d; y++) ports.push({ side: 'W', level, cell: [0, y] }, { side: 'E', level, cell: [w - 1, y] });
  return ports;
}

/**
 * A straight flight of steps (0.25 m each) climbing along +x/+z (dir 1) or -x/-z (dir -1) from `from`,
 * between a0 and a1 across, from `base`. Each step is a block down to `floor` (default: the ground).
 */
function flight(axis: 'x' | 'z', dir: 1 | -1, from: number, a0: number, a1: number, n: number, base = 0, run = 0.5, floor = 0): Box[] {
  return Array.from({ length: n }, (_, i) => {
    const u0 = from + dir * i * run;
    const u1 = from + dir * (i + 1) * run;
    const top = base + (i + 1) * 0.25;
    const [lo, hi] = [Math.min(u0, u1), Math.max(u0, u1)];
    return axis === 'x' ? b(lo, floor, a0, hi, top, a1) : b(a0, floor, lo, a1, top, hi);
  });
}

/** A thin 1 m rail along an axis-aligned line at height y. */
function rail(x0: number, z0: number, x1: number, z1: number, y = 0, material = 'pbr_walnut', tint?: string): Box {
  const t = 0.06;
  const r = x0 === x1 ? b(x0 - t, y, Math.min(z0, z1), x0 + t, y + 1, Math.max(z0, z1)) : b(Math.min(x0, x1), y, z0 - t, Math.max(x0, x1), y + 1, z0 + t);
  return paint(r, material, tint);
}

/** An opening in a wall run: [from, to] along the wall, [bottom, top] in height. */
type Opening = readonly [number, number, number, number];
const door = (c: number, w = 3, h = 3): Opening => [c - w / 2, c + w / 2, 0, h];
const win = (c: number, w = 1.5, y0 = 1.0, y1 = 2.3): Opening => [c - w / 2, c + w / 2, y0, y1];

/**
 * A wall (theme wall paint, or `material`) along x at z = `at` or along z at x = `at`, from a0 to a1
 * and y0 to y1, `t` thick, with openings cut out. Opening heights are above y0.
 */
function wall(axis: 'x' | 'z', at: number, a0: number, a1: number, openings: readonly Opening[] = [], y0 = 0, y1 = 4, t = 0.3, material?: string, tint?: string): Box[] {
  const out: Box[] = [];
  const piece = (u0: number, u1: number, v0: number, v1: number) => {
    if (u1 - u0 < 0.01 || v1 - v0 < 0.01) return;
    const box = axis === 'x' ? b(u0, v0, at - t / 2, u1, v1, at + t / 2, 'wall') : b(at - t / 2, v0, u0, at + t / 2, v1, u1, 'wall');
    out.push(material ? paint(box, material, tint) : box);
  };
  const cuts = [...new Set([a0, a1, ...openings.flatMap((o) => [o[0], o[1]])])].filter((u) => u >= a0 && u <= a1).sort((p, q) => p - q);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [u0, u1] = [cuts[i]!, cuts[i + 1]!];
    const holes = openings.filter((o) => o[0] <= u0 + 1e-6 && o[1] >= u1 - 1e-6).map((o) => [y0 + o[2], Math.min(y1, y0 + o[3])] as const).sort((p, q) => p[0] - q[0]);
    let v = y0;
    for (const [h0, h1] of holes) {
      piece(u0, u1, v, h0);
      v = Math.max(v, h1);
    }
    piece(u0, u1, v, y1);
  }
  return out;
}

/** A building's outer walls round x0..x1, z0..z1 with openings per side (coordinates along each wall). */
function shell(x0: number, z0: number, x1: number, z1: number, open: Partial<Record<Side, readonly Opening[]>>, y0 = 0, y1 = 4, t = 0.3, material?: string, tint?: string): Box[] {
  return [
    ...wall('x', z0 + t / 2, x0, x1, open.S, y0, y1, t, material, tint),
    ...wall('x', z1 - t / 2, x0, x1, open.N, y0, y1, t, material, tint),
    ...wall('z', x0 + t / 2, z0 + t, z1 - t, open.W, y0, y1, t, material, tint),
    ...wall('z', x1 - t / 2, z0 + t, z1 - t, open.E, y0, y1, t, material, tint),
  ];
}

/** A ring of short turned boxes (centre cx, cz; radius r; angles a0..a1 from +x toward +z). */
function arc(cx: number, cz: number, r: number, a0: number, a1: number, n: number, y0: number, y1: number, t: number, kind: LocalBox['kind'] = 'solid'): Box[] {
  const out: Box[] = [];
  const step = (a1 - a0) / n;
  const len = 2 * r * Math.sin(Math.abs(step) / 2) + Math.min(0.08, t * 0.3);
  for (let i = 0; i < n; i++) {
    const a = a0 + (i + 0.5) * step;
    out.push({ min: [cx + r * Math.cos(a) - len / 2, y0, cz + r * Math.sin(a) - t / 2], max: [cx + r * Math.cos(a) + len / 2, y1, cz + r * Math.sin(a) + t / 2], yaw: -(a + Math.PI / 2), kind });
  }
  return out;
}

/**
 * A gable roof over x0..x1, z0..z1 (ridge along x, or along z with `ridge: 'z'`): two tilted slabs from
 * the eaves at `y` up to the ridge, `pitch` radians, overhanging by `over`; gable ends filled in stepped
 * wall courses. Returns the solid slabs and the gables.
 */
function gable(x0: number, z0: number, x1: number, z1: number, y: number, pitch: number, material: string, o: { ridge?: 'x' | 'z'; over?: number; tint?: string; gableMaterial?: string } = {}): Box[] {
  const over = o.over ?? 0.4;
  const alongX = (o.ridge ?? 'x') === 'x';
  const span = alongX ? z1 - z0 : x1 - x0;
  const half = span / 2 + over;
  const rise = Math.tan(pitch) * (span / 2);
  const slope = half / Math.cos(pitch);
  const midY = y + (Math.tan(pitch) * (span / 2 - over)) / 2 + 0.1;
  const out: Box[] = [];
  const len = (alongX ? x1 - x0 : z1 - z0) + over * 2;
  if (alongX) {
    const cx = (x0 + x1) / 2;
    out.push(paint(tilted(cx, midY, z0 - over + half / 2, [len, 0.22, slope], { pitch }), material, o.tint));
    out.push(paint(tilted(cx, midY, z1 + over - half / 2, [len, 0.22, slope], { pitch: -pitch }), material, o.tint));
  } else {
    const cz = (z0 + z1) / 2;
    out.push(paint(tilted(x0 - over + half / 2, midY, cz, [slope, 0.22, len], { roll: pitch }), material, o.tint));
    out.push(paint(tilted(x1 + over - half / 2, midY, cz, [slope, 0.22, len], { roll: -pitch }), material, o.tint));
  }
  // Gable ends: courses stepping in toward the ridge.
  const courses = Math.max(1, Math.round(rise / 0.4));
  for (let i = 0; i < courses; i++) {
    const h0 = y + (i * rise) / courses;
    const h1 = y + ((i + 1) * rise) / courses;
    const inset = ((i + 0.5) / courses) * (span / 2);
    if (alongX) {
      for (const x of [x0, x1 - 0.3]) out.push(o.gableMaterial ? paint(b(x, h0, z0 + inset, x + 0.3, h1, z1 - inset, 'wall'), o.gableMaterial) : b(x, h0, z0 + inset, x + 0.3, h1, z1 - inset, 'wall'));
    } else {
      for (const z of [z0, z1 - 0.3]) out.push(o.gableMaterial ? paint(b(x0 + inset, h0, z, x1 - inset, h1, z + 0.3, 'wall'), o.gableMaterial) : b(x0 + inset, h0, z, x1 - inset, h1, z + 0.3, 'wall'));
    }
  }
  return out;
}

// ---------------------------------------------------------------- 05 Gothic Estate

function gothicTiles(): TileDefinition[] {
  const walnut = (box: Box, tint?: string) => paint(box, 'pbr_walnut', tint);
  const stone = (box: Box, tint = '#a0a0a8') => paint(box, 'pbr_castle_stone', tint);
  const flag = (box: Box, tint?: string) => paint(box, 'pbr_flagstone', tint);
  const hedge = (box: Box) => paint(box, 'pbr_moss', '#5a7a48');
  const iron = (box: Box) => paint(box, 'pbr_steel', '#3a3c40');
  /** A bookcase against a wall: a walnut carcass with rows of book spines on its open face (facing +z, -z, +x or -x). */
  const bookcase = (x0: number, z0: number, x1: number, z1: number, y0: number, h: number, face: 'N' | 'S' | 'E' | 'W'): Box[] => {
    const out: Box[] = [walnut(b(x0, y0, z0, x1, y0 + h, z1))];
    const colours = ['#7a2020', '#24502e', '#22305a', '#9a7a4a'];
    for (let r = 0, y = y0 + 0.3; y < y0 + h - 0.4; y += 0.5, r++) {
      const tint = colours[r % colours.length]!;
      if (face === 'N') out.push(trim(x0 + 0.08, y, z1, x1 - 0.08, y + 0.34, z1 + 0.02, 'carpet', tint));
      else if (face === 'S') out.push(trim(x0 + 0.08, y, z0 - 0.02, x1 - 0.08, y + 0.34, z0, 'carpet', tint));
      else if (face === 'E') out.push(trim(x1, y, z0 + 0.08, x1 + 0.02, y + 0.34, z1 - 0.08, 'carpet', tint));
      else out.push(trim(x0 - 0.02, y, z0 + 0.08, x0, y + 0.34, z1 - 0.08, 'carpet', tint));
    }
    return out;
  };
  /** A wrought-iron railing along x at z (bars as trim, an invisible collider), on a stone plinth, from x0 to x1. */
  const railing = (x0: number, x1: number, z: number): Box[] => {
    const out: Box[] = [flag(b(x0, 0, z - 0.25, x1, 0.45, z + 0.25), '#b0b0b4'), b(x0, 0.45, z - 0.06, x1, 2.0, z + 0.06, 'prop')];
    for (let x = x0 + 0.1; x < x1 - 0.05; x += 0.2) out.push(paint(trim(x - 0.02, 0.45, z - 0.02, x + 0.02, 1.9, z + 0.02), 'pbr_steel', '#2a2c30'));
    for (const y of [0.65, 1.7]) out.push(paint(trim(x0, y, z - 0.03, x1, y + 0.05, z + 0.03), 'pbr_steel', '#2a2c30'));
    return out;
  };
  return [
    {
      id: 'gothic.library',
      category: 'Buildings',
      displayName: 'Manor Library',
      blurb: '2 × 2 cells, two storeys: walls of bookcases, reading tables, stairs up the east wall to a railed gallery round three sides',
      cells: footprint(2, 2, 2),
      floors: [0],
      ports: perimeter(2, 2),
      open: true,
      edgeDefault: 'open',
      extraFloors: [
        walnut(b(-3.5, 3.75, -3.5, -0.6, 4, 11.5)),
        walnut(b(-0.6, 3.75, 8.6, 11.5, 4, 11.5)),
        walnut(b(8.6, 3.75, 6.2, 11.5, 4, 8.6)),
      ],
      solids: [
        ...shell(-3.8, -3.8, 11.8, 11.8, { S: [door(4), win(0), win(8), win(0, 1.5, 5, 6.8), win(8, 1.5, 5, 6.8)], N: [door(0), win(4, 1.5, 5, 6.8), win(8, 1.5, 5, 6.8)], W: [win(0), win(8), win(4, 1.5, 5, 6.8)], E: [win(6.5, 1.5, 5, 6.8)] }, 0, 8),
        // Stairs up the east wall, south to north.
        ...flight('z', 1, -1.0, 9.1, 11.5, 16, 0, 0.45).map((s) => walnut(s, '#8a6a52')),
        rail(-0.6, -3.5, -0.6, 8.6, 4),
        rail(-0.6, 8.6, 8.6, 8.6, 4),
        rail(8.6, 7.4, 8.6, 8.6, 4),
        // Bookcases round the walls below the gallery and along its north side.
        ...bookcase(-3.5, -1.6, -3.0, 2.6, 0, 3.4, 'E'),
        ...bookcase(-3.5, 5.4, -3.0, 9.4, 0, 3.4, 'E'),
        ...bookcase(1.6, 11.0, 6.4, 11.5, 0, 3.4, 'S'),
        ...bookcase(1.6, 11.0, 6.4, 11.5, 4, 3.0, 'S'),
        // Free-standing cases (cover) and two long reading tables.
        ...bookcase(1.0, 3.6, 3.0, 4.2, 0, 2.4, 'S'),
        ...bookcase(4.6, 3.6, 6.6, 4.2, 0, 2.4, 'N'),
        walnut(b(0.4, 0, -0.6, 3.6, 0.8, 0.6), '#a07a5a'),
        walnut(b(4.4, 0, 6.4, 7.6, 0.8, 7.6), '#a07a5a'),
        trim(-3.8, 7.6, -3.8, 11.8, 8, 11.8, 'dark_wood'),
        b(-3.8, 8, -3.8, 11.8, 8.3, 11.8),
        trim(-0.4, 0.01, -2.6, 8.4, 0.03, 8.4, 'carpet', '#8a3040'),
      ],
    },
    {
      id: 'gothic.crypt',
      category: 'Rooms',
      displayName: 'Crypt',
      blurb: 'A vaulted stone burial chamber, north to south: niches stacked with coffins along the walls, a tomb in the middle (put it below ground under a mausoleum)',
      cells: [[0, 0, 0]],
      floors: [0],
      ports: [
        { side: 'N', level: 0 },
        { side: 'S', level: 0 },
      ],
      open: true,
      edgeDefault: 'open',
      solids: [
        ...shell(-4, -4, 4, 4, { N: [door(0, 3, 2.8)], S: [door(0, 3, 2.8)] }, 0, 4, 0.5, 'pbr_castle_stone', '#8a8a92'),
        // Burial niches: stone shelves with coffin ends showing, two tiers along the east and west walls.
        ...[-1, 1].flatMap((s) => [-2.4, 0, 2.4].flatMap((z) => [stone(b(s > 0 ? 2.9 : -3.5, 0, z - 1.0, s > 0 ? 3.5 : -2.9, 0.7, z + 1.0)), stone(b(s > 0 ? 3.0 : -3.5, 1.5, z - 1.0, s > 0 ? 3.5 : -3.0, 1.65, z + 1.0)), trim(s > 0 ? 2.85 : -2.95, 0.75, z - 0.35, s > 0 ? 2.95 : -2.85, 1.2, z + 0.35, 'pbr_walnut', '#5a3a2a'), trim(s > 0 ? 2.95 : -3.05, 1.7, z - 0.35, s > 0 ? 3.05 : -2.95, 2.1, z + 0.35, 'pbr_walnut', '#5a3a2a')])),
        // The tomb in the middle.
        stone(b(-0.6, 0, -1.2, 0.6, 1.0, 1.2), '#c0c0c8'),
        trim(-0.7, 1.0, -1.3, 0.7, 1.12, 1.3, 'pbr_marble_black'),
        // Ribbed vault (visual) and the ceiling.
        ...[-2.6, 0, 2.6].map((z) => stone(trim(-3.5, 3.4, z - 0.15, 3.5, 3.7, z + 0.15))),
        stone(b(-4, 3.6, -4, 4, 3.95, 4), '#707078'),
        flag(trim(-3.5, 0, -3.8, 3.5, 0.02, 3.8)),
      ],
    },
    {
      id: 'gothic.mausoleum',
      category: 'Open',
      displayName: 'Mausoleum',
      blurb: 'Open ground with a stone mausoleum: a columned porch and pediment, a slate roof, a 2.4 m doorway into its tomb chamber (south)',
      cells: [
        [0, 0, 0],
        [0, 0, 1],
      ],
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: [
        // Steps up to the porch, the chamber behind.
        stone(b(-2.6, 0, -2.6, 2.6, 0.25, 3.4), '#b0b0b8'),
        ...shell(-2.4, -0.6, 2.4, 3.2, { S: [door(0, 2.4, 2.8)] }, 0.25, 4.0, 0.4, 'pbr_castle_stone', '#a0a0a8'),
        ...[-1.9, 1.9].map((x) => stone(b(x - 0.25, 0.25, -2.5, x + 0.25, 4.0, -2.0), '#c8c8cc')),
        stone(b(-2.6, 4.0, -2.7, 2.6, 4.35, 3.4), '#b0b0b8'),
        ...gable(-2.6, -2.7, 2.6, 3.4, 4.35, 0.42, 'pbr_slate_roof', { ridge: 'z', over: 0.25, gableMaterial: 'pbr_castle_stone' }),
        // The tomb inside.
        stone(b(-0.5, 0.25, 1.7, 0.5, 1.1, 2.8), '#c0c0c8'),
        trim(-0.25, 4.6, -2.75, 0.25, 5.4, -2.6, 'pbr_castle_stone', '#c8c8cc'),
        trim(-0.6, 4.95, -2.75, 0.6, 5.1, -2.6, 'pbr_castle_stone', '#c8c8cc'),
      ],
    },
    {
      id: 'gothic.cemetery',
      category: 'Open',
      displayName: 'Cemetery Plot',
      blurb: 'Open ground: gravel paths crossing north to south and east to west between four kerbed graves and their headstones (low cover)',
      cells: [[0, 0, 0]],
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: [
        trim(-4, 0, -4, 4, 0.03, 4, 'pbr_grass', '#7a8a6a'),
        trim(-1.0, 0.03, -4, 1.0, 0.05, 4, 'pbr_gravel', '#a8a4a0'),
        trim(-4, 0.03, -1.0, 4, 0.05, 1.0, 'pbr_gravel', '#a8a4a0'),
        ...[-1, 1].flatMap((s) => [-2.6, 2.6].flatMap((z, i) => {
          const x0 = s > 0 ? 1.6 : -3.6;
          const x1 = s > 0 ? 3.6 : -1.6;
          const h = 0.8 + ((i + (s > 0 ? 1 : 0)) % 3) * 0.2;
          return [
            stone(b(x0, 0, z - 0.6, x1, 0.25, z + 0.6), '#b0b0b4'),
            trim(x0 + 0.15, 0.25, z - 0.45, x1 - 0.15, 0.3, z + 0.45, 'pbr_moss', '#6a7a5a'),
            stone(s > 0 ? b(x1 - 0.25, 0, z - 0.45, x1, h, z + 0.45) : b(x0, 0, z - 0.45, x0 + 0.25, h, z + 0.45), '#c0c0c4'),
          ];
        })),
      ],
    },
    {
      id: 'gothic.hedge_maze',
      category: 'Open',
      displayName: 'Hedge Maze',
      blurb: 'Open ground walled by 2.4 m box hedges: a way through on every side and a dog-leg inside (join several into a maze)',
      cells: [[0, 0, 0]],
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: [
        trim(-4, 0, -4, 4, 0.03, 4, 'pbr_gravel', '#b8b0a0'),
        // Corner blocks leave 2.6 m gaps in the middle of every side.
        hedge(b(-4, 0, -4, -1.3, 2.4, -3.2)),
        hedge(b(1.3, 0, -4, 4, 2.4, -3.2)),
        hedge(b(-4, 0, 3.2, -1.3, 2.4, 4)),
        hedge(b(1.3, 0, 3.2, 4, 2.4, 4)),
        hedge(b(-4, 0, -3.2, -3.2, 2.4, -1.3)),
        hedge(b(-4, 0, 1.3, -3.2, 2.4, 3.2)),
        hedge(b(3.2, 0, -3.2, 4, 2.4, -1.3)),
        hedge(b(3.2, 0, 1.3, 4, 2.4, 3.2)),
        // The dog-leg: a hedge across the middle, open at both ends.
        hedge(b(-0.8, 0, -0.4, 0.8, 2.4, 0.4)),
      ],
    },
    {
      id: 'gothic.hedge_garden',
      category: 'Open',
      displayName: 'Formal Garden',
      blurb: 'Open ground: four low box-hedge beds round a stone fountain, gravel paths between (waist-high cover)',
      cells: [[0, 0, 0]],
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: [
        trim(-4, 0, -4, 4, 0.03, 4, 'pbr_gravel', '#b8b0a0'),
        ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([sx, sz]) => {
          const [x0, x1] = sx! > 0 ? [1.6, 3.6] : [-3.6, -1.6];
          const [z0, z1] = sz! > 0 ? [1.6, 3.6] : [-3.6, -1.6];
          return [hedge(b(x0, 0, z0, x1, 1.0, z1)), trim(x0 + 0.3, 1.0, z0 + 0.3, x1 - 0.3, 1.05, z1 - 0.3, 'pbr_grass', '#8a6a7a')];
        }),
        ...arc(0, 0, 1.1, 0, Math.PI * 2, 12, 0, 0.6, 0.3).map((x) => stone(x, '#c8c8cc')),
        trim(-0.9, 0.3, -0.9, 0.9, 0.45, 0.9, 'light_strip', '#5a8aa8'),
        stone(b(-0.2, 0, -0.2, 0.2, 1.6, 0.2), '#c8c8cc'),
        stone(trim(-0.5, 1.6, -0.5, 0.5, 1.75, 0.5), '#c8c8cc'),
      ],
    },
    {
      id: 'gothic.iron_fence',
      category: 'Open',
      displayName: 'Iron Railings',
      blurb: 'Open ground with wrought-iron railings on a stone plinth along its north side (see and shoot through the gaps; nobody climbs them)',
      cells: [[0, 0, 0]],
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: railing(-4, 4, 3.6),
    },
    {
      id: 'gothic.iron_gate',
      category: 'Open',
      displayName: 'Railings Gateway',
      blurb: 'The iron railings with a 3 m gateway between stone piers (hang a door or a locked door in it)',
      cells: [[0, 0, 0]],
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: [
        ...railing(-4, -2.1, 3.6),
        ...railing(2.1, 4, 3.6),
        ...[-1, 1].flatMap((s) => [stone(b(s * 1.8 - 0.3, 0, 3.3, s * 1.8 + 0.3, 2.8, 3.9), '#b0b0b4'), stone(trim(s * 1.8 - 0.36, 2.8, 3.24, s * 1.8 + 0.36, 2.95, 3.96), '#c8c8cc')]),
        iron(trim(-1.5, 3.3, 3.57, 1.5, 3.36, 3.63)),
      ],
    },
    clockTower(),
    clockTower(true),
    clockTower(true, true),
    roofLookout(),
    roofLookout(true),
    roofTower(),
    roofStairCover(),
    roofStairCover(true),
    hallTowerFront(),
    windowHeads(),
    windowHeads('below'),
    windowHeads('above'),
  ];
}

/** Half the width of the Clock Tower's stone core (the stair's inner edge); the stair runs 2.2 m wide round it. */
export const CLOCK_TOWER_CORE = 1.2;
/** Steps in each of the Clock Tower's flights, one a side (east, north, west, south, …), each but the last ending on a corner landing. */
export const CLOCK_TOWER_FLIGHTS = [4, 4, 4, 3, 4, 3, 3, 4, 3, 4, 4, 3, 4, 4, 4] as const;

/**
 * The Clock Tower's stair (owner, 2026-11-19: the first build's switchback climbed 2.5 m a turn, leaving 2.2 m over
 * every step and the door: too low to use). It winds round the core on all four sides: a flight along each wall (0.6
 * or 0.8 m treads, 0.25 m risers, 2.2 m wide: the bots' navmesh keeps 0.8 m clear of walls, so narrower runs lose the
 * stair in some turns of the tower) and a landing in each corner, so a turn climbs 4.25 m or more and every step, and
 * the floor inside the door, has 3.7 m or more over it (a room's height). The last flight (west) ends on a landing
 * along the south wall to the core's east face (the south-east corner below keeps its headroom): the belfry's
 * gallery, 17.5 m up. Steps are 0.3 m slabs, as `switchback`'s.
 */
function clockTowerStair(): Box[] {
  const H = 3.4;
  const C = CLOCK_TOWER_CORE;
  const out: Box[] = [];
  let k = 0;
  const slab = (x0: number, z0: number, x1: number, z1: number) => {
    const top = ++k * 0.25;
    out.push(b(x0, top - 0.3, z0, x1, top, z1));
  };
  CLOCK_TOWER_FLIGHTS.forEach((n, q) => {
    const run = (2 * C) / n;
    for (let j = 0; j < n; j++) {
      const a = -C + j * run;
      // East: north along x C..H; north: west along z C..H; west: south; south: east.
      if (q % 4 === 0) slab(C, a, H, a + run);
      else if (q % 4 === 1) slab(-a - run, C, -a, H);
      else if (q % 4 === 2) slab(-H, -a - run, -C, -a);
      else slab(a, -H, a + run, -C);
    }
    if (q === CLOCK_TOWER_FLIGHTS.length - 1) slab(-H, -H, C, -C);
    else if (q % 4 === 0) slab(C, C, H, H);
    else if (q % 4 === 1) slab(-H, C, -C, H);
    else if (q % 4 === 2) slab(-H, -H, -C, -C);
    else slab(C, -H, H, -C);
  });
  return out;
}

/** The floors of the Clock Tower with floors (gothic.clock_tower_floors): its north-west landings, a building's 4 m levels. */
export const CLOCK_TOWER_GALLERIES = [4, 8] as const;
/** The perch of the Clock Tower with floors: a quarter metre over the plain tower's, so the stair under it keeps 3.7 m. */
export const CLOCK_TOWER_FLOORS_PERCH = 17.75;

/**
 * Steps in each of the Clock Tower with floors' flights, in order from its door: south, east, north (to the first
 * floor's landing), then west, south, east, north a turn (to the second floor's, then the third's), the last turn,
 * and the flight up the west wall to the perch.
 */
export const CLOCK_TOWER_FLOORS_FLIGHTS = [4, 4, 5, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 5] as const;

/**
 * The Clock Tower with floors' stair (St. Jasper's step 10: the tower stands in a hall's end and its stair is the
 * hall's own, owner 2026-11-22). In at the door in the south wall's west end (2.8 m: a narrower one leaves the
 * navmesh no way past the first step); the stair winds the other way from the plain tower's: east along the south
 * wall, north up the east, west along the north to the north-west corner's landing at 4 m, level with a building's
 * first floor (the hall's way in; a step there split the navmesh); then a turn of four 3-step flights to the same
 * corner at 8 m (the second floor's), one more to 12 m, and the last turn up the west wall onto the perch along the
 * south wall (the south-west corner to the core's east face, as the plain tower's) at 17.75 m, a quarter metre over
 * the plain tower's so 3.7 m stays over the last south flight (its sills 0.75 m). Treads 0.48 to 0.8 m (the
 * navmesh's cells are 0.2 m: shorter treads read as too steep), corners one step each, a turn 4 m: 3.7 m over every
 * step. The first turn stands on solid masonry down to the floor (stooping room under it split the navmesh's narrow
 * runs into pieces too small to keep); the turns over it are 0.3 m slabs.
 */
function clockTowerFloorsStair(): Box[] {
  const H = 3.4;
  const C = CLOCK_TOWER_CORE;
  const out: Box[] = [];
  let k = 0;
  const slab = (x0: number, z0: number, x1: number, z1: number) => {
    const top = ++k * 0.25;
    out.push(b(x0, top <= 4 ? 0 : top - 0.3, z0, x1, top, z1));
  };
  CLOCK_TOWER_FLOORS_FLIGHTS.forEach((n, q) => {
    const run = (2 * C) / n;
    // South (east along it), east (north up it), north (west), west (south): the first flight is the south one.
    for (let j = 0; j < n; j++) {
      const a = -C + j * run;
      if (q % 4 === 0) slab(a, -H, a + run, -C);
      else if (q % 4 === 1) slab(C, a, H, a + run);
      else if (q % 4 === 2) slab(-a - run, C, -a, H);
      else slab(-H, -a - run, -C, -a);
    }
    if (q === CLOCK_TOWER_FLOORS_FLIGHTS.length - 1) slab(-H, -H, C, -C);
    else if (q % 4 === 0) slab(C, -H, H, -C);
    else if (q % 4 === 1) slab(C, C, H, H);
    else if (q % 4 === 2) slab(-H, C, -C, H);
    else slab(-H, -H, -C, -C);
  });
  return out;
}

/**
 * The back hall of the Clock Tower, forward (St. Jasper's step 14, owner 2026-11-27): the half cell behind the tower moved
 * half a cell out, z 7.9 (the tower's back wall) to 12 (the back cell's north edge), the tile's width. Closed at the
 * ground (solid masonry to the 4 m floor, as a hall's closed ground floor), a floor at 8 m, a roof at 12 m; the west side
 * walled 4 to 12 m but for its last 1.2 m north (a Dorm Bay's hall, which straddles its cells' line, comes in there), the east walled 8 to 12 m (over a Carriageway's roof; its first
 * floor, 4 to 8 m, is left to the set piece: a wall, or open into a Carriageway's opened east side), the north open
 * (the hall's end it meets). The tower's landings at 4 and 8 m open onto it at the north-west corner.
 */
function backHall(): Box[] {
  const Z0 = 7.9;
  return [
    b(-4, 0, Z0, 4, 3.7, 12, 'wall'),
    b(-4, 3.7, Z0, 4, 4, 12, 'floor'),
    b(-4, 7.7, Z0, 4, 8, 12, 'floor'),
    b(-4, 12, Z0, 4, 12.3, 12, 'floor'),
    b(-4, 4, Z0, -3.7, 12, 10.8, 'wall'),
    b(3.7, 8, Z0, 4, 12, 12, 'wall'),
  ];
}

/**
 * Clock Tower (St. Jasper's step 6, docs/map-briefs/st_johns/PLAN_2026-11-12.md: "a climbable square tower with a belfry,
 * four clock faces, crenellated top"): 1 cell, 6 levels. A door 2.4 m wide in the south wall; a stair winding round a solid
 * stone core (clockTowerStair: a flight along each wall, a landing in each corner, 4 m or more over every step) up to
 * the belfry's floor 17.5 m up, the stair's last landing along the south wall (a perch behind the belfry's paired openings, its
 * sills a metre up, on all four sides). A plain stone stage under the belfry for the clock faces (props: the Clock
 * Tower set piece hangs four Clock Faces there, centred 15.3 m up), string courses, a roof at 21.8 m with a
 * crenellated parapet and corner pinnacles to 24 m. Lancet slits light the stair. Walls, trim, stair and floors
 * take the placement's surfaces (a set piece's stone, trim and paving), so it dresses as the hall it stands by.
 */
function clockTower(floors = false, forward = false): TileDefinition {
  const TOP = floors ? CLOCK_TOWER_FLOORS_PERCH : 17.5;
  const SILL = 18.5;
  const HEAD = 20.9;
  const ROOF = 21.5;
  const steps = floors ? clockTowerFloorsStair() : clockTowerStair();
  // Paired arched openings in each belfry wall (with the mullion between them), lancets lighting the stair.
  const belfry: Opening[] = [
    [-1.9, -0.45, SILL, HEAD],
    [0.45, 1.9, SILL, HEAD],
  ];
  const lancet = (y: number): Opening => win(0, 0.45, y, y + 1.4);
  const shaft = (axis: 'x' | 'z', at: number, a0: number, a1: number, open: Opening[]) => wall(axis, at, a0, a1, open, 0, ROOF, 0.5);
  // With floors (a hall's end on its north and west sides to 12 m, a building's side on the east to 8 m): the hall's
  // way in at the north-west corner on each landing (the corner itself open, from the north wall's west end round
  // to the hall's width on the west wall); the door at the south wall's west end, 2.8 m; lancets only where they
  // look out.
  // Forward (the back hall behind): the opening runs on over the stair's top step (3.75 and 7.75 m), so the way out
  // through the 0.5 m wall keeps room for bots between the tower's west wall and its jamb.
  const J = forward ? -0.72 : -1.2;
  const hall = (y: number): Opening[] => [[-3.9, J, y, y + 2.6]];
  const out: Box[] = [
    ...shaft('x', -3.65, -3.9, 3.9, [floors ? [-3.4, -0.6, 0, 2.9] : [-1.2, 1.2, 0, 2.9], lancet(6.0), lancet(11.0), ...belfry]),
    ...shaft('x', 3.65, -3.9, 3.9, floors ? [...CLOCK_TOWER_GALLERIES.flatMap(hall), lancet(12.25), ...belfry] : [lancet(7.25), lancet(12.25), ...belfry]),
    ...shaft('z', -3.65, -3.4, 3.4, forward ? belfry : floors ? [...CLOCK_TOWER_GALLERIES.map((y): Opening => [2.8, 3.4, y, y + 2.6]), ...belfry] : [lancet(9.0), ...belfry]),
    ...shaft('z', 3.65, -3.4, 3.4, floors ? [lancet(10.5), ...belfry] : [lancet(4.0), lancet(10.5), ...belfry]),
    // Thresholds over the walls' footing in the hall's way in, out to the cell's edge (the hall's floor meets them).
    ...(floors ? CLOCK_TOWER_GALLERIES.flatMap((y) => [b(-4, y - 0.3, 3.4, J, y, 4), ...(forward ? [] : [b(-4, y - 0.3, 2.8, -3.4, y, 3.4)])]) : []),
    // The stair round its core; the core's top is part of the belfry floor.
    ...steps,
    b(-CLOCK_TOWER_CORE, 0, -CLOCK_TOWER_CORE, CLOCK_TOWER_CORE, TOP, CLOCK_TOWER_CORE),
    // The roof over the belfry, and its parapet: a low wall all round with three merlons a side, coped.
    b(-3.9, ROOF, -3.9, 3.9, ROOF + 0.3, 3.9, 'floor'),
  ];
  const R = ROOF + 0.3;
  for (const [axis, at] of [['x', -3.75], ['x', 3.75], ['z', -3.75], ['z', 3.75]] as const) {
    const run = (u0: number, u1: number, y0: number, y1: number) => out.push(axis === 'x' ? b(u0, y0, at - 0.15, u1, y1, at + 0.15, 'wall') : b(at - 0.15, y0, u0, at + 0.15, y1, u1, 'wall'));
    run(-3.9, 3.9, R, R + 0.6);
    for (const u of [-2.3, 0, 2.3]) run(u - 0.55, u + 0.55, R + 0.6, R + 1.3);
    const cope = (u0: number, u1: number, y: number) => out.push(axis === 'x' ? trim(u0, y, at - 0.2, u1, y + 0.08, at + 0.2) : trim(at - 0.2, y, u0, at + 0.2, y + 0.08, u1));
    cope(-3.9, 3.9, R + 0.6);
    for (const u of [-2.3, 0, 2.3]) cope(u - 0.6, u + 0.6, R + 1.3);
  }
  // Corner pinnacles, stepped to a point.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const [cx, cz] = [sx * 3.62, sz * 3.62];
      out.push(b(cx - 0.3, R, cz - 0.3, cx + 0.3, R + 1.7, cz + 0.3, 'wall'));
      out.push(trim(cx - 0.34, R + 1.7, cz - 0.34, cx + 0.34, R + 1.82, cz + 0.34));
      out.push(trim(cx - 0.18, R + 1.82, cz - 0.18, cx + 0.18, R + 2.12, cz + 0.18));
      out.push(trim(cx - 0.07, R + 2.12, cz - 0.07, cx + 0.07, 24.0, cz + 0.07));
    }
  }
  // Dressing (no collision): a plinth, string courses under and over the clock stage and at the roof, a hood over
  // each belfry opening and its head stepped in towards an arch.
  const band = (y0: number, y1: number, out0: number) => {
    out.push(trim(-out0, y0, -out0, out0, y1, -3.9), trim(-out0, y0, 3.9, out0, y1, out0));
    out.push(trim(-out0, y0, -3.9, -3.9, y1, 3.9), trim(3.9, y0, -3.9, out0, y1, 3.9));
  };
  // The plinth, left open at the door.
  const [d0, d1] = floors ? [-3.4, -0.6] : [-1.2, 1.2];
  out.push(trim(-4.0, 0, -4.0, d0, 0.6, -3.9), trim(d1, 0, -4.0, 4.0, 0.6, -3.9), trim(-4.0, 0, 3.9, 4.0, 0.6, 4.0));
  out.push(trim(-4.0, 0, -3.9, -3.9, 0.6, 3.9), trim(3.9, 0, -3.9, 4.0, 0.6, 3.9));
  band(13.6, 13.8, 4.0);
  band(16.8, 17.0, 4.0);
  band(ROOF - 0.2, ROOF + 0.1, 4.0);
  for (const [axis, at, s] of [['x', -3.65, -1], ['x', 3.65, 1], ['z', -3.65, -1], ['z', 3.65, 1]] as const) {
    for (const [u0, u1] of belfry.map((o) => [o[0], o[1]] as const)) {
      const piece = (a0: number, a1: number, y0: number, y1: number, t0: number, t1: number) =>
        out.push(axis === 'x' ? trim(a0, y0, at + t0, a1, y1, at + t1) : trim(at + t0, y0, a0, at + t1, y1, a1));
      // The head: two steps in from each side, the full thickness of the wall.
      piece(u0, u0 + 0.22, HEAD - 0.55, HEAD, -0.25, 0.25);
      piece(u1 - 0.22, u1, HEAD - 0.55, HEAD, -0.25, 0.25);
      piece(u0, u0 + 0.45, HEAD - 0.25, HEAD, -0.25, 0.25);
      piece(u1 - 0.45, u1, HEAD - 0.25, HEAD, -0.25, 0.25);
      // The hood mould outside, and the sill.
      piece(u0 - 0.12, u1 + 0.12, HEAD, HEAD + 0.12, s > 0 ? 0.25 : -0.35, s > 0 ? 0.35 : -0.25);
      piece(u0 - 0.06, u1 + 0.06, SILL - 0.1, SILL, s > 0 ? 0.25 : -0.33, s > 0 ? 0.33 : -0.25);
    }
  }
  if (forward) {
    // The tower half a cell forward (south) over the cell in front, and the back hall behind it (z 7.9 to 12).
    const moved: Box[] = out.map((o) => ({ ...o, min: [o.min[0], o.min[1], o.min[2] + 4], max: [o.max[0], o.max[1], o.max[2] + 4] }));
    return {
      id: 'gothic.clock_tower_forward',
      category: 'Vertical',
      displayName: 'Clock Tower, forward',
      blurb: "The Clock Tower with floors half a cell forward, 1 × 2 cells: the tower over the front cell's back half and the back cell's front, a back hall behind it at 4 and 8 m (its landings open onto it), solid at the ground, roofed at 12 m, open north (a hall's end) and walled west",
      cells: footprint(1, 2, 6),
      floors: [0],
      ports: [{ side: 'S', level: 0 }, { side: 'N', level: 1, cell: [0, 1] }, { side: 'N', level: 2, cell: [0, 1] }, { side: 'E', level: 1, cell: [0, 1] }],
      open: true,
      edgeDefault: 'open',
      solids: [
        ...moved,
        ...backHall(),
      ],
    };
  }
  if (floors) {
    return {
      id: 'gothic.clock_tower_floors',
      category: 'Vertical',
      displayName: 'Clock Tower (with floors)',
      blurb: "The Clock Tower standing in a hall's end: its stair lands at the north-west corner at 4 and 8 m (a building's floors), the hall's way in there; the door at the south wall's west end; the perch along the south wall at 17.75 m",
      cells: footprint(1, 1, 6),
      floors: [0],
      ports: [{ side: 'S', level: 0 }, { side: 'N', level: 1 }, { side: 'W', level: 1 }, { side: 'N', level: 2 }, { side: 'W', level: 2 }],
      open: true,
      edgeDefault: 'open',
      solids: out,
    };
  }
  return {
    id: 'gothic.clock_tower',
    category: 'Vertical',
    displayName: 'Clock Tower',
    blurb: 'A square stone tower 24 m high: a door south, a stair round a stone core to a belfry 17.5 m up behind paired openings on all four sides (a perch), a stage for clock faces under it, a crenellated top',
    cells: footprint(1, 1, 6),
    floors: [0],
    ports: [{ side: 'S', level: 0 }],
    open: true,
    edgeDefault: 'open',
    solids: out,
  };
}

/**
 * The Roof Lookout's measures (metres; heights over the roof it stands on): its platform's height and front, the wall's front, the back of
 * its two side arches and of the middle one, the battlement's back, the wall's back (the cell's edge), half its width, and the highest
 * place to stand.
 */
export const ROOF_LOOKOUT = { riser: 0.2, deck: 0.6, front: 0.1, face: 3.05, niche: 3.4, deep: 3.65, back: 3.75, behind: 4, half: 3.12, top: 3.7 } as const;

/**
 * Roof Lookout (St. Jasper's, 2026-12-24: "a shallow lookout in three steps, pointed arches set into it, stepped buttresses, a crest in
 * the middle, weathered coping, low battlements"): a stone screen for the edge of a flat roof, with a tower behind it. Three steps
 * (0.2 m) round the front and both ends, paved like the platform and edged in stone, to a platform 0.6 m up and 2.95 m deep, 2.2 m of it
 * clear between the battlement and the buttresses, so bots walk it too. On it a wall 6.2 m wide: three blind pointed arches between four
 * stepped buttresses, 0.35 m deep and the middle one 0.6 m, their backs in the wall's own stone; a gable with a shield over the middle
 * one, a sloped coping and a low battlement on either side of it. A low battlement on the platform's two front corners, open 3 m wide
 * between them and at both ends: cover for someone who crouches, from the front only. No slits: behind the wall is the tower, and the
 * platform is as open to shots as it is to its own.
 *
 * It hangs down from the cell over the roof (cell y −4 m): in the roof's own cell it would take away the roof slab and the parapet of
 * the room below (geometry.ts: a tile over a room is its roof). So it has no floor, and what it stands on stays as it is.
 *
 * `court` is its sister for a lawn, the Honors Wall (2026-12-29, Heritage Court: "the crest between two plaques over two shallow steps"): the
 * same wall two steps up, on a footing, no battlement before it, a bronze plaque in either side arch. It hangs from the cell over the lawn the same way.
 *
 * It is low on purpose: a wall with buttresses can be climbed (sim/moves.ts MANTLE), so nothing to stand on is higher than 3.7 m, under
 * the roof of a stair head beside it and too low to reach the next ledge of the tower behind (a jump and a hand's reach). It ends with
 * its cell, over the inner half of a parapet; where a tower stands further back, a block closes the gap. `metal` is the shield's field;
 * its border and chevron keep a paler stone than the frames and copings, so it is what one sees first.
 */
function roofLookout(court = false): TileDefinition {
  const { riser, front: F, face: Z, niche: N, deep: DEEP, back: BACK, behind, half: W, top: APEX } = ROOF_LOOKOUT;
  const last = court ? 1 : 2;
  const D = (last + 1) * riser;
  const out: Box[] = [];
  const both = (make: (s: 1 | -1) => Box[]) => out.push(...make(1), ...make(-1));
  /** A box from |x| = a to c on side `s`. */
  const at = (s: 1 | -1, a: number, y0: number, z0: number, c: number, y1: number, z1: number, kind?: LocalBox['kind']): Box => b(Math.min(s * a, s * c), y0, z0, Math.max(s * a, s * c), y1, z1, kind);
  /** A drawn-only box in the walls' stone. */
  const stone = (box: Box): Box => ({ ...box, kind: 'trim', paint: 'walls' });
  /** A sloped slab across x0 to x1 whose upper face runs from (z0, y0) up to (z1, y1), `t` thick. */
  const slab = (x0: number, x1: number, z0: number, y0: number, z1: number, y1: number, t: number, kind: LocalBox['kind']): Box => {
    const [dz, dy] = [z1 - z0, y1 - y0];
    const len = Math.hypot(dz, dy);
    const up = Math.sign(dz) || 1;
    return tilted((x0 + x1) / 2, (y0 + y1) / 2 - (t / 2) * (Math.abs(dz) / len), (z0 + z1) / 2 + (t / 2) * ((dy * up) / len), [x1 - x0, t, len], { pitch: up * Math.atan2(dy, Math.abs(dz)), kind });
  };
  /** A saddle: two slabs that meet over the middle of z0 to z1 (their feet `over` past it), and what closes its ends. Under 45°: a steeper slab's end would stand out of the other's face. */
  const saddle = (x0: number, x1: number, y: number, z0: number, z1: number, over: number, rise: number, t: number, kind: LocalBox['kind']): Box[] => {
    const mid = (z0 + z1) / 2;
    const half = (z1 - z0) / 2 + over;
    return [slab(x0, x1, mid - half, y, mid, y + rise, t, kind), slab(x0, x1, mid + half, y, mid, y + rise, t, kind), trim(x0 + 0.02, y, mid - half * 0.35, x1 - 0.02, y + rise * 0.4, mid + half * 0.35)];
  };
  // Two steps round the front and both ends, and the platform: paved on top (a floor's face), each with a stone edge. They end where a
  // parapet's foot may run.
  const [TREAD, SIDE, DECK, END, LIP] = [0.4, 0.35, 3.3, 3.5, 0.08];
  for (let k = 0; k <= last; k++) {
    const [y, x, z] = [(k + 1) * riser, DECK + (last - k) * SIDE, F - (last - k) * TREAD];
    if (k === last) out.push(b(-x, 0, z, x, y, END, 'floor'));
    else {
      out.push({ ...b(-x, 0, z, x, y, z + TREAD, 'floor'), step: true });
      both((s) => [{ ...at(s, x - SIDE, 0, z + TREAD, x, y, END, 'floor'), step: true }]);
    }
    out.push(trim(-x - 0.012, y - 0.06, z - 0.012, x + 0.012, y + 0.012, z + LIP));
    both((s) => [at(s, x - LIP, y - 0.06, z + LIP, x + 0.012, y + 0.012, END + 0.012, 'trim')]);
  }
  // The wall: a back slab, and a front layer with the arches cut out of it.
  const [EAVES, CREST, FOOT, GABLE] = [2.55, 3.05, 2.72, 1.2];
  /** An arch: its middle, half width, springing and rise, and how far back it goes. Two arcs that meet in a point. */
  const MID = { x: 0, w: 0.56, y: D + 1.15, h: 0.82, z: DEEP } as const;
  const SIDES = { x: 2.02, w: 0.46, y: D + 1.05, h: 0.68, z: N } as const;
  both((s) => [at(s, MID.w, 0, N, W, CREST, behind, 'wall')]);
  out.push(b(-MID.w, MID.y + MID.h, N, MID.w, CREST, behind, 'wall'), b(-MID.w, 0, MID.z, MID.w, MID.y + MID.h, behind, 'wall'), b(-MID.w, 0, END, MID.w, D, MID.z, 'floor'));
  both((s) => [
    at(s, MID.w, D, Z, SIDES.x - SIDES.w, EAVES, N, 'wall'),
    at(s, SIDES.x - SIDES.w, SIDES.y + SIDES.h, Z, SIDES.x + SIDES.w, EAVES, N, 'wall'),
    at(s, SIDES.x + SIDES.w, D, Z, W, EAVES, N, 'wall'),
    at(s, MID.w, EAVES, Z, GABLE, FOOT, N, 'wall'),
  ]);
  out.push(b(-MID.w, MID.y + MID.h, Z, MID.w, FOOT, N, 'wall'));
  for (const a of [MID, SIDES, { ...SIDES, x: -SIDES.x }]) {
    const c = (a.h * a.h - a.w * a.w) / (2 * a.w);
    const r = a.w + c;
    const span = (y: number) => -c + Math.sqrt(r * r - y * y);
    // The stone between the arch and the square opening it is cut from, in thin courses behind the ring.
    const courses = 8;
    for (let i = 1; i < courses; i++) {
      const [y0, y1] = [(i * a.h) / courses, ((i + 1) * a.h) / courses];
      if (a.w - span(y0) < 0.015) continue; // (Behind the ring anyway.)
      for (const s of [1, -1] as const) out.push(stone(b(Math.min(a.x + s * span(y0), a.x + s * a.w), a.y + y0, Z, Math.max(a.x + s * span(y0), a.x + s * a.w), a.y + y1, N)));
    }
    // The ring: dressed stones along both arcs, proud of the wall, a keystone where they meet; jambs with a small capital.
    const T = 0.13;
    const n = 5;
    const turn = Math.atan2(a.h, c);
    for (let i = 0; i < n; i++) {
      const q = ((i + 0.5) * turn) / n;
      const long = (r + T) * (turn / n) + 0.02;
      for (const s of [1, -1] as const) out.push(tilted(a.x + s * (-c + (r + T / 2) * Math.cos(q)), a.y + (r + T / 2) * Math.sin(q), (Z - 0.06 + N - 0.02) / 2, [T, long, N - Z + 0.04], { roll: s * q, kind: 'trim' }));
    }
    out.push(trim(a.x - 0.08, a.y + a.h - 0.02, Z - 0.09, a.x + 0.08, a.y + a.h + 0.18, Z + 0.1));
    for (const s of [1, -1] as const) {
      const jamb = (o: number, y0: number, y1: number, z0: number) => trim(Math.min(a.x + s * (a.w - o), a.x + s * (a.w + T + o)), y0, z0, Math.max(a.x + s * (a.w - o), a.x + s * (a.w + T + o)), y1, N - 0.02);
      out.push(jamb(0, D, a.y, Z - 0.06), jamb(0.025, a.y - 0.09, a.y + 0.03, Z - 0.09));
    }
    // A deeper arch: a second, narrower order behind the ring, in the wall's stone.
    if (a.z > N) {
      const [IN, z0, z1] = [0.05, N - 0.02, a.z];
      for (let i = 0; i < n; i++) {
        const q = ((i + 0.5) * turn) / n;
        for (const s of [1, -1] as const) out.push(stone(tilted(a.x + s * (-c + (r - IN + T / 2) * Math.cos(q)), a.y + (r - IN + T / 2) * Math.sin(q), (z0 + z1) / 2, [T, (r + T) * (turn / n) + 0.02, z1 - z0], { roll: s * q, kind: 'trim' })));
      }
      for (const s of [1, -1] as const) out.push(stone(b(Math.min(a.x + s * (a.w - IN), a.x + s * (a.w + IN)), D, z0, Math.max(a.x + s * (a.w - IN), a.x + s * (a.w + IN)), a.y, z1)));
    }
    // Its back a thin panel of pale dressed stone (a paint of its own, like the crest's), so that the recess stays light when the wall lies
    // in shade. The courses and the ring before it hide its square corners.
    out.push(paint(b(a.x - a.w, D, a.z - 0.012, a.x + a.w, a.y + a.h, a.z, 'trim'), 'collegiate_trim', '#c9bda2'));
    // The recess: a sill, and a slim bar that forks at the springing, each branch an arc like the arch's own, before the wall's stone.
    const BAR = 0.035;
    out.push(trim(a.x - a.w, D, a.z - 0.16, a.x + a.w, D + 0.1, a.z), trim(a.x - BAR, D + 0.1, a.z - 0.1, a.x + BAR, a.y + 0.02, a.z));
    const fork = Math.acos((c + a.w / 2) / r);
    for (let i = 0; i < 3; i++) {
      const q = ((i + 0.5) * fork) / 3;
      for (const s of [1, -1] as const) out.push(tilted(a.x + s * (r * Math.cos(q) - c - a.w), a.y + r * Math.sin(q), a.z - 0.05, [2 * BAR, r * (fork / 3) + 0.03, 0.096], { roll: s * q, kind: 'trim' }));
    }
  }
  // Four buttresses, each in two stages with a steep sloped head; the inner pair stands under the gable's feet.
  for (const [x, w, y1, y2] of [[1.02, 0.2, 1.4, 2.0], [2.94, 0.24, 1.3, 1.85]] as const) {
    for (const s of [1, -1] as const) {
      const [x0, x1] = [s * x - w, s * x + w];
      const [z1, z2] = [Z - 0.48, Z - 0.24];
      out.push(b(x0, D, z1, x1, y1, Z, 'wall'), b(x0, y1, z2, x1, y2, Z, 'wall'));
      out.push(slab(x0 - 0.04, x1 + 0.04, z1 - 0.04, y1 - 0.02, z2, y1 + 0.38, 0.14, 'solid'), slab(x0 - 0.04, x1 + 0.04, z2 - 0.04, y2 - 0.02, Z, y2 + 0.38, 0.14, 'solid'));
      out.push(stone(b(x0, y1, z2 - 0.12, x1, y1 + 0.13, z2)), stone(b(x0, y2, Z - 0.12, x1, y2 + 0.13, Z)), trim(x0 - 0.05, D, z1 - 0.05, x1 + 0.05, D + 0.2, Z));
    }
  }
  // Either side of the gable: a steep sloped coping up to the low battlement on the back slab.
  both((s) => {
    const [x0, x1] = [Math.min(s * GABLE, s * W), Math.max(s * GABLE, s * W)];
    const parts: Box[] = [slab(x0, x1, Z - 0.05, EAVES - 0.04, N, CREST + 0.01, 0.18, 'solid'), stone(b(x0, EAVES, N - 0.16, x1, EAVES + 0.18, N))];
    for (const [a, c] of [[1.46, 1.96], [2.6, W]] as const) {
      parts.push(at(s, a, CREST, N, c, CREST + 0.32, BACK, 'wall'));
      parts.push(...saddle(Math.min(s * (a - 0.03), s * (c + 0.03)), Math.max(s * (a - 0.03), s * (c + 0.03)), CREST + 0.32, N, BACK, 0.05, 0.14, 0.07, 'trim'));
    }
    parts.push(at(s, GABLE, CREST, N - 0.02, 1.46, CREST + 0.05, BACK + 0.03, 'trim'), at(s, 1.96, CREST, N - 0.02, 2.6, CREST + 0.05, BACK + 0.03, 'trim'));
    return parts;
  });
  // The gable: courses that narrow, under raking copings that rest on a kneeler and meet in a small finial.
  const rows = 8;
  const row = (APEX - FOOT) / rows;
  for (let i = 0; i < rows - 1; i++) out.push(b(-GABLE * (1 - (i + 1) / rows), FOOT + i * row, Z, GABLE * (1 - (i + 1) / rows), FOOT + (i + 1) * row, i * row + FOOT < CREST ? N : BACK, 'wall'));
  const rake = Math.atan2(APEX - FOOT, GABLE);
  const along = Math.hypot(APEX - FOOT, GABLE);
  for (const s of [1, -1] as const) {
    // (0.11 m of it under the line the courses' corners lie on, so none of them shows; 0.05 m over it.)
    const shift = -0.03;
    out.push(tilted(s * (GABLE / 2 + shift * Math.sin(rake)), (FOOT + APEX) / 2 + shift * Math.cos(rake), (Z + BACK) / 2 - 0.01, [along + 0.06, 0.16, BACK - Z + 0.12], { roll: -s * rake, kind: 'trim' }));
    out.push(trim(Math.min(s * 1.06, s * 1.34), FOOT - 0.13, Z - 0.09, Math.max(s * 1.06, s * 1.34), FOOT + 0.06, BACK + 0.04));
  }
  out.push(trim(-0.12, APEX - 0.12, Z - 0.04, 0.12, APEX + 0.12, Z + 0.22), trim(-0.16, APEX + 0.12, Z - 0.08, 0.16, APEX + 0.18, Z + 0.26));
  // The shield on the point of the middle arch: a pale border, a painted field, a pale chevron.
  const cy = 2.93;
  const pale = (box: Box): Box => paint(box, 'stone_trim', '#e2ddd0');
  const shield = (w: number, h: number, z0: number, z1: number, paint?: 'metal'): Box[] =>
    [
      trim(-w, cy - h * 0.15, z0, w, cy + h * 0.5, z1),
      // Its point: two halves that meet below, each a mirror image of the other (so the tile is its own).
      ...([1, -1] as const).map((s) => tilted((s * w) / 4, cy - h * 0.15 - w / 4, (z0 + z1) / 2, [w * Math.SQRT2, w * Math.SQRT1_2, z1 - z0 - 0.004], { roll: (s * Math.PI) / 4, kind: 'trim' })),
    ].map((box) => (paint ? { ...box, paint } : box));
  out.push(...shield(0.31, 0.6, Z - 0.12, Z).map(pale), ...shield(0.25, 0.5, Z - 0.15, Z - 0.1, 'metal'));
  for (const s of [1, -1] as const) out.push(pale(tilted(s * 0.108, cy - 0.02, Z - 0.155, [0.28, 0.09, 0.05], { roll: -s * 0.66, kind: 'trim' })));
  // The low battlement on the platform's front corners, each with a post beside the steps; steep caps.
  if (!court) both((s) => {
    const [P0, P1] = [1.5, DECK];
    const cap = (a: number, c: number, y: number, z0: number, z1: number, rise: number) => saddle(Math.min(s * (a - 0.03), s * (c + 0.03)), Math.max(s * (a - 0.03), s * (c + 0.03)), y, z0, z1, 0.04, rise, 0.1, 'solid');
    const parts: Box[] = [at(s, P0 + 0.36, D, F, P1, D + 0.45, F + 0.28, 'wall'), at(s, P0 + 0.36, D + 0.45, F - 0.03, P1 + 0.03, D + 0.5, F + 0.31, 'trim')];
    for (const x of [P0 + 0.78, P1 - 0.42]) parts.push(at(s, x, D + 0.45, F, x + 0.42, D + 0.97, F + 0.28, 'wall'), ...cap(x, x + 0.42, D + 0.97, F, F + 0.28, 0.15));
    parts.push(at(s, P0, D, F - 0.04, P0 + 0.36, D + 1.09, F + 0.32, 'wall'), ...cap(P0, P0 + 0.36, D + 1.09, F - 0.04, F + 0.32, 0.18));
    return parts;
  });
  if (court) {
    // On a lawn: a footing under it all, for ground that isn't quite level; the wall's back with a base course and a coping of its own.
    out.push(b(-DECK - SIDE, -0.45, F - TREAD, DECK + SIDE, 0, behind, 'wall'), trim(-W - 0.04, 0, behind, W + 0.04, 0.3, behind + 0.05));
    // In the two side arches a bronze plaque each: a raised rim, lines of names too worn to read.
    const bronze = (box: Box, tint: string): Box => paint(box, 'collegiate_trim', tint);
    both((s) => {
      const [x, y] = [s * SIDES.x, SIDES.y - 0.02];
      const plate = [bronze(trim(x - 0.33, y - 0.5, N - 0.05, x + 0.33, y + 0.36, N - 0.012), '#3d3020'), bronze(trim(x - 0.29, y - 0.46, N - 0.058, x + 0.29, y + 0.32, N - 0.05), '#5b4830')];
      for (let i = 0; i < 6; i++) plate.push(bronze(trim(x - (i ? 0.22 : 0.14), y + 0.2 - i * 0.1, N - 0.064, x + (i ? 0.22 : 0.14), y + (i ? 0.225 : 0.25) - i * 0.1, N - 0.058), '#87714c'));
      return plate;
    });
  }
  const down = (v: readonly [number, number, number]) => [v[0], v[1] - 4, v[2]] as const;
  return {
    id: court ? 'gothic.honors_wall' : 'gothic.roof_lookout',
    category: 'Vertical',
    displayName: court ? 'Honors Wall' : 'Roof Lookout',
    blurb: court ? 'A stone wall on a lawn: two shallow steps, three pointed arches between stepped buttresses, a shield over the middle one, a bronze plaque in either side one' : 'A stone screen on the roof below, at its edge with a tower behind it: three steps up, three pointed arches between stepped buttresses, a gable with a shield, a low battlement at the two front corners',
    cells: footprint(1, 1, 1),
    floors: [],
    ports: [],
    open: true,
    edgeDefault: 'open',
    unlisted: true,
    solids: out.map((box) => ({ ...box, min: down(box.min), max: down(box.max) })),
  };
}

/**
 * The Roof Tower's measures (metres; heights over the roof it stands on): half the room's width and half the tower's, the roof-side
 * wall's two faces, how far back the side walls run (past the cell, to the tower's face behind), the band's foot and head, the
 * battlement's foot and head, and its two doorways (half width, springing, rise).
 */
export const ROOF_TOWER = { room: 3.1, half: 3.8, face: -2, inner: -1.3, back: 4.62, band: 6.3, parapet: 6.6, crenel: 8.2, merlon: 8.8, roof: 7.3, door: { w: 1.5, y: 2.05, h: 1.75 }, side: { at: 0.75, w: 1, y: 2, h: 1.2 } } as const;

/**
 * Roof Tower (St. Jasper's, 2026-12-29: "a tower that extends onto the roof"): what a gate tower's front needs to be a tower when it is
 * seen from the roof behind it. Two side walls and a roof-side wall round a room at roof level, 6.2 m wide and 4.7 m deep, the pale band
 * and the battlement of the Gate Tower Front (setpiece.gate_tower_front) carried round them at the same heights. A broad pointed arch
 * opens onto the roof, 3 m wide; a second one, 2 m wide, through the side at +x: a way through for players and bots, without a step.
 * Under the ceiling three dark beams, along the tower's wall a stone bench over the hall's own parapet. The slits are blind and the
 * battlement is out of reach: whoever stands in the room sees the roof through two doorways and can be seen through both.
 *
 * Like the Roof Lookout it hangs down from the cell over the roof (cell y -4 m), so the roof slab and the parapet below stay. The wall
 * of the tower behind stands 0.6 m past the cell's +z edge, and the side walls run on to it.
 */
function roofTower(): TileDefinition {
  const { room: R, half: H, face: F, inner: I, back: B, band, parapet, crenel, merlon, roof, door: DOOR, side: SIDE } = ROOF_TOWER;
  const out: Box[] = [];
  /** A frame along a wall: `u` along it, `v` across it. The roof-side wall runs along x, a side wall along z. */
  type Put = (u0: number, y0: number, v0: number, u1: number, y1: number, v1: number, kind?: LocalBox['kind']) => Box;
  const along: Put = (u0, y0, v0, u1, y1, v1, kind) => b(Math.min(u0, u1), y0, Math.min(v0, v1), Math.max(u0, u1), y1, Math.max(v0, v1), kind);
  const across: Put = (u0, y0, v0, u1, y1, v1, kind) => b(Math.min(v0, v1), y0, Math.min(u0, u1), Math.max(v0, v1), y1, Math.max(u0, u1), kind);
  /** A wall from u0 to u1 with a pointed doorway through it (two arcs that meet in a point), dressed stones round it on both faces. */
  const doorway = (put: Put, turned: boolean, u0: number, u1: number, v0: number, v1: number, at: number, a: { w: number; y: number; h: number }): Box[] => {
    const parts: Box[] = [put(u0, 0, v0, at - a.w, band, v1, 'wall'), put(at + a.w, 0, v0, u1, band, v1, 'wall'), put(at - a.w, a.y + a.h, v0, at + a.w, band, v1, 'wall')];
    const c = (a.h * a.h - a.w * a.w) / (2 * a.w);
    const r = a.w + c;
    const span = (y: number) => -c + Math.sqrt(r * r - y * y);
    const courses = 14;
    for (let i = 1; i < courses; i++) {
      const [y0, y1] = [(i * a.h) / courses, ((i + 1) * a.h) / courses];
      for (const s of [1, -1] as const) parts.push(put(at + s * span(y0), a.y + y0, v0, at + s * a.w, a.y + y1, v1, 'wall'));
    }
    const [T, n, turn] = [0.24, 7, Math.atan2(a.h, c)];
    const lo = Math.min(v0, v1) - 0.05;
    const hi = Math.max(v0, v1) + 0.05;
    for (let i = 0; i < n; i++) {
      const q = ((i + 0.5) * turn) / n;
      const long = (r + T) * (turn / n) + 0.02;
      for (const s of [1, -1] as const) {
        const [u, y] = [at + s * (-c + (r + T / 2 - 0.03) * Math.cos(q)), a.y + (r + T / 2 - 0.03) * Math.sin(q)];
        parts.push(turned ? tilted((lo + hi) / 2, y, u, [hi - lo, long, T], { pitch: s * q, kind: 'trim' }) : tilted(u, y, (lo + hi) / 2, [T, long, hi - lo], { roll: s * q, kind: 'trim' }));
      }
    }
    parts.push(put(at - 0.13, a.y + a.h - 0.06, lo - 0.03, at + 0.13, a.y + a.h + 0.36, hi + 0.03, 'trim'));
    for (const s of [1, -1] as const) {
      parts.push(put(at + s * (a.w - 0.03), 0, lo, at + s * (a.w + T - 0.03), a.y, hi, 'trim'));
      parts.push(put(at + s * (a.w - 0.055), a.y - 0.14, lo - 0.03, at + s * (a.w + T), a.y + 0.04, hi + 0.03, 'trim'));
    }
    return parts;
  };
  // The walls: the side at +x with its doorway, the side at -x whole, the roof side between them.
  out.push(...doorway(across, true, F, B, R, H, SIDE.at, SIDE));
  out.push(b(-H, 0, F, -R, band, B, 'wall'));
  out.push(...doorway(along, false, -R, R, F, I, 0, DOOR));
  // The band and the battlement, as on the tower's front: merlons 0.9 m wide, 1.6 m apart.
  out.push(b(-H - 0.1, band, F - 0.1, H + 0.1, parapet, I + 0.1, 'trim'));
  out.push(b(-R, parapet, F, R, crenel, I, 'wall'));
  for (const s of [1, -1] as const) {
    out.push(b(Math.min(s * (R - 0.1), s * (H + 0.1)), band, I + 0.1, Math.max(s * (R - 0.1), s * (H + 0.1)), parapet, B - 0.02, 'trim'));
    out.push(b(Math.min(s * R, s * H), parapet, F, Math.max(s * R, s * H), crenel, B, 'wall'));
    out.push(b(Math.min(s * (H - 0.9), s * H), crenel, F, Math.max(s * (H - 0.9), s * H), merlon, I, 'wall'));
    out.push(b(Math.min(s * R, s * H), crenel, I, Math.max(s * R, s * H), merlon, F + 0.9, 'wall'));
    for (const z of [0.4, 2]) out.push(b(Math.min(s * R, s * H), crenel, z - 0.45, Math.max(s * R, s * H), merlon, z + 0.45, 'wall'));
  }
  for (const x of [-1.45, 0, 1.45]) out.push(b(x - 0.45, crenel, F, x + 0.45, merlon, I, 'wall'));
  // The ceiling, thick enough that nothing falls in behind the battlement, and its beams.
  out.push(b(-R, band - 0.4, I, R, roof, B, 'floor'));
  for (const z of [0, 1.6, 3.2]) out.push(paint(trim(-R, band - 0.68, z - 0.14, R, band - 0.4, z + 0.14), 'pbr_walnut', '#a07c56'));
  // A base course outside, the bench over the hall's parapet inside.
  for (const s of [1, -1] as const) out.push(trim(Math.min(s * (DOOR.w + 0.21), s * (H + 0.06)), 0, F - 0.06, Math.max(s * (DOOR.w + 0.21), s * (H + 0.06)), 0.3, F));
  out.push(trim(-H - 0.06, 0, F, -H, 0.3, B - 0.4), trim(H, 0, F, H + 0.06, 0.3, SIDE.at - SIDE.w - 0.21), trim(H, 0, SIDE.at + SIDE.w + 0.21, H + 0.06, 0.3, B - 0.4));
  out.push(b(-R, 0, 3.35, R, 0.8, B, 'wall'), trim(-R, 0.8, 3.3, R, 0.87, B));
  // Blind slits, as on the front, and the shield over the doorway: a pale border, a painted field, a pale chevron.
  const slit = (box: Box) => paint({ ...box, kind: 'trim' }, 'pbr_marble_black');
  for (const s of [1, -1] as const) out.push(slit(b(s * 2.45 - 0.1, 3.6, F - 0.04, s * 2.45 + 0.1, 4.7, F)), slit(b(Math.min(s * H, s * (H + 0.04)), 3.8, 0.65, Math.max(s * H, s * (H + 0.04)), 4.9, 0.85)));
  const cy = 5.25;
  const pale = (box: Box): Box => paint(box, 'stone_trim', '#e2ddd0');
  const shield = (w: number, h: number, z0: number, z1: number, field?: 'metal'): Box[] =>
    [trim(-w, cy - h * 0.15, z0, w, cy + h * 0.5, z1), ...([1, -1] as const).map((s) => tilted((s * w) / 4, cy - h * 0.15 - w / 4, (z0 + z1) / 2, [w * Math.SQRT2, w * Math.SQRT1_2, z1 - z0 - 0.004], { roll: (s * Math.PI) / 4, kind: 'trim' }))].map((box) => (field ? { ...box, paint: field } : box));
  out.push(...shield(0.56, 1.08, F - 0.12, F).map(pale), ...shield(0.45, 0.9, F - 0.15, F - 0.1, 'metal'));
  for (const s of [1, -1] as const) out.push(pale(tilted(s * 0.195, cy - 0.04, F - 0.155, [0.5, 0.16, 0.05], { roll: -s * 0.66, kind: 'trim' })));
  const down = (v: readonly [number, number, number]) => [v[0], v[1] - 4, v[2]] as const;
  return {
    id: 'gothic.roof_tower',
    category: 'Vertical',
    displayName: 'Roof Tower',
    blurb: 'A stone tower room on the roof below, against a tower front behind it: a broad pointed doorway onto the roof, a second one through its side, band and battlements round it',
    cells: footprint(1, 1, 1),
    floors: [],
    ports: [],
    open: true,
    edgeDefault: 'open',
    unlisted: true,
    solids: out.map((box) => ({ ...box, min: down(box.min), max: down(box.max) })),
  };
}

/**
 * The Hall Tower Front's measures (metres, in the Stair End Bay with Tower's own frame: outward is -x, the tower's middle z 0, the
 * lobby's z 8): the tower's face, the porch's face and its depth, the doorway's axis and round arch, the turret, the coping round the tower's top, the
 * broad stones on it, the metal cap's eaves and ridge.
 */
export const HALL_TOWER_FRONT = {
  tower: -4.4, porch: -4.04, back: -3.1, door: { z: 6.8, w: 1.5, y: 1.72 }, turret: { x: -3.45, z: 11.55, r: 1.3, top: 10.7 },
  coping: [9.8, 10], stone: { w: 1.2, top: 10.85 }, cap: [9.55, 9.9], parapet: 4.45,
} as const;

/**
 * Hall Tower Front (the Stair End Bay with Tower's front Porch between turret and tower; St. Jasper's Aldergrove Hall, 2026-12-29: "a slim
 * round turret and a square stair tower framing a low porch, red brick arch, straight out"): everything of that front but the bay's own
 * rooms, stair and window glass, in one tile. The tower stands 0.36 m before the porch, its three openings in deep reveals, one coping round all
 * four sides with four broad stones a side, 1 m and more apart, so that whoever lands on the shallow metal cap between them walks off again. The porch: a
 * wall 0.94 m deep with a round brick arch 3 m wide before a round-topped doorway, a low battlement that is open under the round window. The turret from the ground
 * up on the hall's corner, 2.6 m across, one narrow pair of arched lights at the first floor, a lead cap flush with its cornice.
 *
 * It hangs down 8 m from the two cells over the hall's roof, so the rooms under it keep their cells.
 */
function hallTowerFront(): TileDefinition {
  const { tower: F, porch: P, back: K, door: D, turret: U, coping: [c0, c1], stone: S, cap: [eaves, ridge], parapet } = HALL_TOWER_FRONT;
  const out: Box[] = [];
  const wall = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => out.push(b(x0, y0, z0, x1, y1, z1, 'wall'));
  const pale = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => out.push(trim(x0, y0, z0, x1, y1, z1));
  const dark = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => out.push(trim(x0, y0, z0, x1, y1, z1, 'pbr_marble_black'));
  // The inner 10 cm of the walls a room behind sees, in the `solids` paint: its stone can stay when the front's changes (`walls`).
  const inner = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => out.push(b(x0, y0, z0, x1, y1, z1, 'solid'));
  const LINING = 0.1;
  const I = -3.5;
  const J = I - LINING;
  // The tower's front to its coping: whole either side, a slit at the stair's foot, the window at the first floor.
  const [E, N] = [-4.16, 4];
  wall(F, -0.3, E, J, c0, -0.65);
  wall(F, -0.3, 0.65, J, c0, N);
  wall(F, -0.3, -0.65, J, 1, 0.65);
  for (const s of [1, -1] as const) wall(F, 1, Math.min(s * 0.13, s * 0.65), J, 2.7, Math.max(s * 0.13, s * 0.65));
  wall(F, 2.7, -0.65, J, 4.9, 0.65);
  wall(F, 6.5, -0.65, J, c0, 0.65);
  // (Its lining as far as the rooms go: not at the corners and over the roof, where the outside sees it.)
  wall(J, -0.3, E, I, c0, I);
  wall(J, 8, I, I, c0, N);
  wall(J, 4, 3.5, I, 8, N);
  inner(J, -0.3, I, I, 8, -0.65);
  inner(J, -0.3, 0.65, I, 4, N);
  inner(J, 4, 0.65, I, 8, 3.5);
  inner(J, -0.3, -0.65, I, 1, 0.65);
  for (const s of [1, -1] as const) inner(J, 1, Math.min(s * 0.13, s * 0.65), I, 2.7, Math.max(s * 0.13, s * 0.65));
  inner(J, 2.7, -0.65, I, 4.9, 0.65);
  inner(J, 6.5, -0.65, I, 8, 0.65);
  // Its other sides over the roofs beside them.
  wall(I, 8, E, 4, c0, -3.5);
  wall(3.5, 8, -3.5, 4, c0, 3.5);
  wall(I, 4, 3.5 + LINING, -1.22, c0, N);
  wall(-1.22, 8, 3.5 + LINING, -1.2, c0, N);
  wall(-1.22, 4, N - 0.02, -1.2, 8, N);
  wall(I, 8, 3.5, -1.2, c0, 3.5 + LINING);
  inner(I, 4, 3.5, -1.2, 8, 3.5 + LINING);
  inner(-1.22, 4, 3.5 + LINING, -1.2, 8, N - 0.02);
  wall(-1.2, 8, 3.5, 4, c0, N);
  // Base course, string courses, the dressings of the openings (6 cm proud), the high slit.
  const G = F - 0.06;
  pale(G, 0, E - 0.06, F, 0.6, N);
  pale(F, 0, E - 0.06, I, 0.6, E);
  for (const y of [3.38, 7.38]) {
    pale(G, y, E - 0.06, F, y + 0.12, N + 0.06);
    pale(F, y, N, P, y + 0.12, N + 0.06);
  }
  for (const s of [1, -1] as const) {
    pale(G, 4.9, Math.min(s * 0.65, s * 0.85), F, 6.5, Math.max(s * 0.65, s * 0.85));
    pale(G, 1, Math.min(s * 0.13, s * 0.25), F, 2.7, Math.max(s * 0.13, s * 0.25));
    pale(G, 8.35, Math.min(s * 0.12, s * 0.22), F, 9.35, Math.max(s * 0.12, s * 0.22));
  }
  pale(G, 6.5, -0.85, F, 6.72, 0.85);
  pale(G - 0.05, 4.76, -0.95, F, 4.9, 0.95);
  pale(G, 2.7, -0.25, F, 2.82, 0.25);
  pale(G, 0.88, -0.25, F, 1, 0.25);
  dark(F - 0.03, 8.35, -0.12, F, 9.35, 0.12);
  // One coping round all four sides (solid, the pale stone drawn round it) and the broad stones: a corner stone turns the corner.
  const [T, L] = [0.62, 0.1];
  const [X0, X1, Z0, Z1] = [F, 4, E, N];
  wall(X0, c0, Z0, X0 + T, c1, Z1);
  wall(X1 - T, c0, Z0, X1, c1, Z1);
  wall(X0 + T, c0, Z0, X1 - T, c1, Z0 + T);
  wall(X0 + T, c0, Z1 - T, X1 - T, c1, Z1);
  const over = 0.012;
  pale(X0 - L, c0, Z0 - L, X0 + T + 0.04, c1 + over, Z1 + L);
  pale(X1 - T - 0.04, c0, Z0 - L, X1 + L, c1 + over, Z1 + L);
  pale(X0 + T + 0.04, c0, Z0 - L, X1 - T - 0.04, c1 + over, Z0 + T + 0.04);
  pale(X0 + T + 0.04, c0, Z1 - T - 0.04, X1 - T - 0.04, c1 + over, Z1 + L);
  const D5 = 0.5;
  const stone = (x0: number, z0: number, x1: number, z1: number) => {
    wall(x0, c1, z0, x1, S.top, z1);
    pale(x0 - 0.05, S.top, z0 - 0.05, x1 + 0.05, S.top + 0.12, z1 + 0.05);
  };
  const steps = (a: number, z: number) => [1, 2].map((k) => a + (k * (z - a - S.w)) / 3);
  for (const x of [X0, X1 - D5]) for (const z of steps(Z0, Z1)) stone(x, z, x + D5, z + S.w);
  for (const z of [Z0, Z1 - D5]) for (const x of steps(X0, X1)) stone(x, z, x + S.w, z + D5);
  // (A corner stone: 1.2 m along either side.)
  for (const x of [0, 1]) for (const z of [0, 1]) {
    const [xa, za] = [x ? X1 - S.w : X0, z ? Z1 - D5 : Z0];
    wall(xa, c1, za, xa + S.w, S.top, za + D5);
    const [xb, zb] = [x ? X1 - D5 : X0, z ? Z1 - S.w : Z0 + D5];
    wall(xb, c1, zb, xb + D5, S.top, zb + S.w - D5);
    pale(xa - 0.05, S.top, za - 0.05, xa + S.w + 0.05, S.top + 0.12, za + D5 + 0.05);
    pale(xb - 0.05, S.top, z ? zb - 0.05 : zb + 0.05, xb + D5 + 0.05, S.top + 0.12, z ? zb + S.w - D5 - 0.05 : zb + S.w - D5 + 0.05);
  }
  // The metal cap: two shallow slopes to a ridge along z, from wall to wall; nothing open under them.
  const [half, rise] = [(X1 - X0) / 2 - 0.45, ridge - eaves];
  const mid = (X0 + X1) / 2;
  const pitch = Math.atan2(rise, half);
  const metal = (box: Box): Box => paint(box, 'pbr_steel', '#8b9a92');
  for (const s of [1, -1] as const) {
    out.push(metal(tilted(mid + (s * half) / 2, (eaves + ridge) / 2 - 0.05, (Z0 + Z1) / 2, [half / Math.cos(pitch), 0.1, Z1 - Z0 - 0.9], { roll: -s * pitch, kind: 'floor' })));
    // Standing seams.
    for (let k = -3; k <= 3; k++) out.push(metal(tilted(mid + (s * half) / 2, (eaves + ridge) / 2 + 0.014, (Z0 + Z1) / 2 + k * 1.02, [half / Math.cos(pitch), 0.03, 0.04], { roll: -s * pitch, kind: 'trim' })));
  }
  out.push(metal(trim(mid - 0.09, ridge - 0.03, Z0 + 0.45, mid + 0.09, ridge + 0.04, Z1 - 0.45)));

  // The porch: a deep wall between tower and turret, its round arch in courses.
  const [A, B1] = [N, U.z - U.r];
  const band = 3.82;
  // (Its end by the stair in the rooms' stone behind the tower's line.)
  wall(P, -0.3, A + 0.02, K, band, D.z - D.w);
  wall(P, -0.3, A, I, band, A + 0.02);
  inner(I, -0.3, A, K, band, A + 0.02);
  wall(P, -0.3, D.z + D.w, K, band, B1 + 0.5);
  const crown = D.y + D.w;
  wall(P, crown, D.z - D.w, K, band, D.z + D.w);
  const courses = 14;
  for (let i = 0; i < courses; i++) {
    const half2 = D.w * Math.sqrt(1 - (i / courses) ** 2);
    for (const s of [1, -1] as const) if (half2 < D.w) wall(P, D.y + (i / courses) * D.w, Math.min(D.z + s * half2, D.z + s * D.w), K, D.y + ((i + 1) / courses) * D.w, Math.max(D.z + s * half2, D.z + s * D.w));
  }
  const brick = (box: Box): Box => paint(box, 'pbr_brick_red', '#b8705c');
  /**
   * `n` bricks round a circle's part from angle `q0` on, `step` each: straight stones that meet on one inner and one outer curve (`r0`, `r1`:
   * where their corners lie), every other one 5 mm back, as the game's own brick rings are laid. `key`: the one of pale stone, a little taller.
   */
  const brickRing = (x0: number, x1: number, y: number, z: number, r0: number, r1: number, n: number, q0: number, step: number, key = -1) => {
    const flat = Math.cos(step / 2);
    for (let i = 0; i < n; i++) {
      const q = q0 + (i + 0.5) * step;
      const isKey = i === key;
      const [from, to, front] = [r0 * flat, r1 * flat + (isKey ? 0.07 : 0), x0 + (isKey ? -0.03 : i % 2 ? 0 : 0.005)];
      const at = (from + to) / 2;
      const box = tilted((front + x1) / 2, y + Math.sin(q) * at, z + Math.cos(q) * at, [x1 - front, 2 * r1 * Math.sin(step / 2), to - from], { pitch: q, kind: 'trim' });
      out.push(isKey ? box : brick(box));
    }
  };
  // The porch's ring stands on its side piers, inner and outer edge in line with theirs, right through the wall.
  const [i0, i1] = [D.w - 0.03, D.w + 0.29];
  brickRing(P - 0.06, K - 0.02, D.y, D.z, i0, i1, 15, 0, Math.PI / 15, 7);
  for (const s of [1, -1] as const) out.push(brick(trim(P - 0.06, 0, Math.min(D.z + s * i0, D.z + s * i1), K - 0.02, D.y, Math.max(D.z + s * i0, D.z + s * i1))));
  // Base course, band, the battlement: low, and open under the round window. One broad step before the door.
  for (const [z0, z1] of [[A + 0.06, D.z - i1], [D.z + i1, B1 + 0.02]] as const) pale(P - 0.06, 0, z0, P, 0.6, z1);
  pale(P - 0.1, band, A + 0.06, P, 4, B1 + 0.1);
  wall(P, band, A, K, parapet, B1 + 0.4);
  pale(P - 0.06, parapet, A + 0.06, K + 0.06, parapet + 0.1, B1 + 0.05);
  for (const z of [4.35, B1 - 1.0]) stoneLow(z);
  function stoneLow(z: number): void {
    wall(P, parapet, z, P + 0.5, parapet + 0.55, z + 0.75);
    pale(P - 0.05, parapet + 0.55, z - 0.05, P + 0.55, parapet + 0.65, z + 0.8);
  }
  out.push(b(P - 1.7, -0.3, D.z - 2.3, P, 0.004, D.z + 2.3, 'floor'));
  // The name board by the door; an iron lantern on a bracket at either side.
  out.push(trim(P - 0.05, 1.45, 8.75, P, 1.85, 9.75, 'dark_wood'), trim(P - 0.065, 1.6, 8.9, P - 0.045, 1.7, 9.6));
  const iron = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => out.push(trim(x0, y0, z0, x1, y1, z1, 'pbr_steel', '#1b1c1e'));
  for (const s of [1, -1] as const) {
    const [x, z] = [P - 0.36, D.z + s * 2.3];
    iron(P - 0.03, 2.9, z - 0.05, P, 3.3, z + 0.05);
    iron(x - 0.03, 3.14, z - 0.025, P, 3.19, z + 0.025);
    iron(x - 0.015, 2.86, z - 0.015, x + 0.015, 3.14, z + 0.015);
    // Its hat in two steps, its foot, four posts, the pale panes between them.
    iron(x - 0.08, 2.8, z - 0.08, x + 0.08, 2.87, z + 0.08);
    iron(x - 0.17, 2.74, z - 0.17, x + 0.17, 2.8, z + 0.17);
    iron(x - 0.14, 2.3, z - 0.14, x + 0.14, 2.35, z + 0.14);
    for (const u of [-0.13, 0.13]) for (const v of [-0.13, 0.13]) iron(x + u - 0.018, 2.35, z + v - 0.018, x + u + 0.018, 2.74, z + v + 0.018);
    out.push(trim(x - 0.115, 2.35, z - 0.115, x + 0.115, 2.74, z + 0.115, 'pbr_plaster_white', '#ffeec2'));
  }

  // The upper front behind the porch's roof, with its battlement.
  // A round recess in it for a Rose Window at 0.7 of its size (the set piece brings one): ring and bricks sit in the wall.
  const [oy, h] = [6.1, 1.3];
  const V = -0.7 - LINING;
  wall(-1.2, 4, A + 0.02, V, 8, D.z - h);
  wall(-1.2, 4, D.z + h, V, 8, 12);
  wall(-1.2, 4, D.z - h, V, oy - h, D.z + h);
  wall(-1.2, oy + h, D.z - h, V, 8, D.z + h);
  wall(-0.9, oy - h, D.z - h, V, oy + h, D.z + h);
  wall(-1.2, 4, A, -1.18, 8, A + 0.02);
  inner(-1.18, 4, A, V, 8, A + 0.02);
  inner(V, 4, A, -0.7, 8, 12);
  for (let i = 0; i < 8; i++) {
    const [y0, y1] = [oy - h + (i * h) / 4, oy - h + ((i + 1) * h) / 4];
    const w = Math.sqrt(1.44 - ((y0 + y1) / 2 - oy) ** 2);
    for (const s of [1, -1] as const) wall(-1.2, y0, Math.min(D.z + s * w, D.z + s * h), -0.9, y1, Math.max(D.z + s * w, D.z + s * h));
  }
  pale(-1.3, 7.38, A, -1.2, 7.5, 12);
  pale(-1.28, 8, A, -0.62, 8.2, 12);
  for (const z of [4.4, 6.0, 7.6, 9.2, 10.8]) wall(-1.2, 8.2, z, -0.7, 8.8, z + 0.8);
  // The brick ring round it, 6 cm proud of the wall and under the window's own stone ring.
  brickRing(-1.26, -1.1, oy, D.z, 1.09, 1.4, 20, 0, Math.PI / 10);

  // The turret on the hall's corner (it takes in the last stepped buttress of the side wall): sixteen sides of a ring; under the porch's roof only its outer half, behind that the porch's own wall.
  const ring = (r0: number, r1: number, y0: number, y1: number, kind: 'wall' | 'trim', keep: (x: number, z: number) => boolean = () => true) => {
    // (Each side as wide as its place, to the outer corner: any wider and its end stands out past the next one, a hairline that catches the sun. Behind the corner they overlap.)
    const [side, w, deep] = [Math.PI / 8, 2 * r1 * Math.tan(Math.PI / 16), r1 - r0];
    for (let i = 0; i < 16; i++) {
      const q = i * side;
      const [x, z] = [U.x + Math.cos(q) * (r1 - deep / 2), U.z + Math.sin(q) * (r1 - deep / 2)];
      if (keep(x, z)) out.push(tilted(x, (y0 + y1) / 2, z, [deep, y1 - y0, w], { yaw: -q, kind }));
    }
  };
  const front = (x: number, z: number) => x < K + 0.1 || z > 11.75;
  ring(U.r - 0.3, U.r, -0.3, 4, 'wall', front);
  ring(U.r - 0.3, U.r, 4, U.top, 'wall');
  wall(-2.5, 4, U.z - 0.9, -1.2, 8, 12);
  ring(U.r - 0.1, U.r + 0.06, 0, 0.6, 'trim', front);
  ring(U.r - 0.1, U.r + 0.06, 3.38, 3.5, 'trim', front);
  ring(U.r - 0.1, U.r + 0.06, 7.38, 7.5, 'trim');
  ring(U.r - 0.3, U.r + 0.12, U.top, U.top + 0.25, 'wall');
  ring(U.r - 0.32, U.r + 0.14, U.top - 0.02, U.top + 0.262, 'trim');
  // (The cap stands 0.25 m under the stones' heads: nobody is held between them.)
  for (const yaw of [0, Math.PI / 4]) out.push(metal(tilted(U.x, U.top + 0.3 + (yaw ? 0.004 : 0), U.z, [1.7, 0.6, 1.7], { yaw, kind: 'floor' })));
  for (let i = 0; i < 8; i++) {
    const q = (i * Math.PI) / 4;
    out.push(tilted(U.x + Math.cos(q) * (U.r - 0.12), U.top + 0.55, U.z + Math.sin(q) * (U.r - 0.12), [0.28, 0.6, 0.5], { yaw: -q, kind: 'wall' }));
  }
  // Its slits, and at the first floor two narrow arched lights in one pale surround.
  const X = U.x - U.r;
  for (const [y, h] of [[1.7, 1], [8.7, 1.1]] as const) dark(X - 0.03, y, U.z - 0.08, X + 0.05, y + h, U.z + 0.08);
  pale(X - 0.07, 4.95, U.z - 0.34, X + 0.05, 6.75, U.z + 0.34);
  pale(X - 0.13, 4.83, U.z - 0.42, X + 0.05, 4.95, U.z + 0.42);
  pale(X - 0.1, 6.75, U.z - 0.38, X + 0.05, 6.85, U.z + 0.38);
  for (const s of [1, -1] as const) {
    const z = U.z + s * 0.155;
    out.push(trim(X - 0.085, 5.05, z - 0.11, X - 0.06, 6.4, z + 0.11, 'pbr_marble_black', '#5c6c78'));
    for (const [w, y] of [[0.095, 6.4], [0.07, 6.45], [0.035, 6.5]] as const) out.push(trim(X - 0.085, y, z - w, X - 0.06, y + 0.05, z + w, 'pbr_marble_black', '#5c6c78'));
  }
  const down = (v: readonly [number, number, number]) => [v[0], v[1] - 8, v[2]] as const;
  return {
    id: 'gothic.hall_tower_front',
    category: 'Vertical',
    displayName: 'Hall Tower Front',
    blurb: 'The front of a two-floor hall with a stair tower: a square tower under one coping and a metal cap, a low porch with a round brick arch, a slim round turret',
    cells: footprint(1, 2, 1),
    floors: [],
    ports: [],
    open: true,
    edgeDefault: 'open',
    unlisted: true,
    solids: out.map((box) => ({ ...box, min: down(box.min), max: down(box.max) })),
  };
}

/**
 * Window Heads (the set piece Arched Window Heads; St. Jasper's Aldergrove Hall, 2026-12-29: "paired windows with arched heads down the
 * long wing"): over the two sash windows (4 m apart) in a cell's -z wall a low brick arch each with dark glass in it, so that the window
 * reads as an arched one. It hangs from the second cell over a two-floor hall (one right on the hall's roof would take its battlements away): on both
 * floors, or on one only (`below`, `above`). Looks only, a hand's breadth proud of a
 * built facade's brick frames.
 */
function windowHeads(only?: 'below' | 'above'): TileDefinition {
  const out: Box[] = [];
  const [WALL, foot] = [-4, 3.0];
  for (const floor of only === 'below' ? [-12] : only === 'above' ? [-8] : [-12, -8])
    for (const x of [-2, 2]) {
      // Steps of a low arch `w` to either side and `h` high, `d` before the wall.
      const arch = (w: number, h: number, n: number, d: number, material: string, tint: string) => {
        for (let i = 0; i < n; i++) {
          const half = w * Math.sqrt(1 - ((i + 0.35) / (n + 0.35)) ** 2);
          out.push(trim(x - half, floor + foot + (i * h) / n, WALL - d, x + half, floor + foot + ((i + 1) * h) / n, WALL, material, tint));
        }
      };
      arch(0.86, 0.52, 8, 0.25, 'pbr_brick_red', '#b8705c');
      arch(0.6, 0.32, 5, 0.262, 'pbr_marble_black', '#6c7c88');
      out.push(trim(x - 0.03, floor + foot, WALL - 0.275, x + 0.03, floor + foot + 0.31, WALL), trim(x - 0.62, floor + foot - 0.03, WALL - 0.275, x + 0.62, floor + foot + 0.04, WALL));
    }
  return {
    id: only ? `gothic.window_heads_${only}` : 'gothic.window_heads',
    category: 'Vertical',
    displayName: only === 'below' ? 'Window Heads, lower floor' : only === 'above' ? 'Window Heads, upper floor' : 'Window Heads',
    blurb: 'Low brick arches over a pair of sash windows, on the two floors 12 m and 8 m under it',
    cells: footprint(1, 1, 1),
    floors: [],
    ports: [],
    open: true,
    edgeDefault: 'open',
    unlisted: true,
    solids: out,
  };
}

/**
 * The Roof Stair Cover's measures (metres; heights over the roof it stands on): its outer half width, the walls' thickness, the archway side's two faces (outside the cell, so that the landing keeps its depth), the
 * height under its ceiling, the coping's foot and head, the merlons' head, and its archway (half width, springing, rise).
 */
export const ROOF_STAIR_COVER = { half: 4.16, wall: 0.78, inner: 3.95, front: 4.6, ceiling: 2.75, band: 2.98, coping: 3.16, merlon: 3.75, arch: { w: 1.9, y: 1.8, h: 0.78 } } as const;

/**
 * Roof Stair Cover (the Stair End Bay (roof)'s head Low, under battlements; St. Jasper's, 2026-12-29: "a low roofed stone enclosure over the last flight and landing, coping and crenellations
 * as on the hall, a wide arch to the roof"): for a Stair End Bay (roof) whose stair head is an open well. Four stone walls round the
 * bay's one cell, just outside the low walls that stand there, a roof 2.75 m over the landing, a pale coping and merlons; a low round
 * arch 3.8 m wide in the +z side, where the landing opens onto the roof. No window, no lamp, nothing to stand on: its top is 3.2 m over
 * the roof and has no way up. As low as a tall player's jump on the landing allows.
 *
 * Like the Roof Tower it hangs down from the cell over the roof (cell y -4 m), so the stair and its rail under it stay as they are.
 *
 * `slits`: on the bay's two outer walls below, west on the two floors under the roof, south on the top one, two narrow dark slits a
 * floor in pale surrounds, as tall as the sash windows beside them (0.9 to 3 m). Blind: 5 cm proud of a built facade (0.14 m), nothing opens.
 */
function roofStairCover(slits = false): TileDefinition {
  const { half: H, wall: T, inner: F, front: Z, ceiling, band, coping, merlon, arch: A } = ROOF_STAIR_COVER;
  const I = H - T;
  const out: Box[] = [];
  // Three plain walls; the fourth with its archway, in thin courses over the springing.
  out.push(b(-H, 0, -H, H, band, -I, 'wall'), b(-H, 0, -I, -I, band, Z, 'wall'), b(I, 0, -I, H, band, Z, 'wall'));
  const span = (y: number) => A.w * Math.sqrt(Math.max(0, 1 - (y / A.h) ** 2));
  const mirrored = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, kind: LocalBox['kind']) => out.push(b(x0, y0, z0, x1, y1, z1, kind), b(-x1, y0, z0, -x0, y1, z1, kind));
  mirrored(A.w, 0, F, I, band, Z, 'wall');
  out.push(b(-A.w, A.y + A.h, F, A.w, band, Z, 'wall'));
  const courses = 8;
  for (let i = 1; i < courses; i++) mirrored(span((i * A.h) / courses), A.y + (i * A.h) / courses, F, A.w, A.y + ((i + 1) * A.h) / courses, Z, 'wall');
  // Dressed stones round the arch, a keystone, jambs with a small capital.
  const [R, n] = [0.22, 11];
  for (let i = 0; i < n; i++) {
    const at = (k: number) => [Math.cos((k * Math.PI) / n) * (A.w + R / 2 - 0.03), A.y + Math.sin((k * Math.PI) / n) * (A.h + R / 2 - 0.03)] as const;
    const [[x0, y0], [x1, y1]] = [at(i), at(i + 1)];
    out.push(tilted((x0 + x1) / 2, (y0 + y1) / 2, (F + Z) / 2, [Math.hypot(x1 - x0, y1 - y0) + 0.035, R, Z - F + 0.1], { roll: Math.atan2(y0 - y1, x0 - x1), kind: 'trim' }));
  }
  out.push(trim(-0.12, A.y + A.h - 0.05, F - 0.07, 0.12, A.y + A.h + 0.3, Z + 0.07));
  mirrored(A.w - 0.03, 0, F - 0.05, A.w + R - 0.03, A.y, Z + 0.05, 'trim');
  mirrored(A.w - 0.055, A.y - 0.12, F - 0.075, A.w + R, A.y + 0.04, Z + 0.075, 'trim');
  // The roof, the coping round it, merlons at the corners and between them, a base course outside.
  out.push(b(-I, ceiling, -I, I, band, F, 'floor'), b(-I + 0.02, band, -I + 0.02, I - 0.02, band + 0.06, F + 0.02, 'floor'));
  out.push(trim(-H - 0.08, band, -H - 0.08, H + 0.08, coping, -I + 0.05), trim(-H - 0.08, band, F - 0.05, H + 0.08, coping, Z + 0.08));
  mirrored(I - 0.05, band, -I + 0.05, H + 0.08, coping, F - 0.05, 'trim');
  const M = 0.9;
  for (const x of [-H + M / 2, -1.22, 1.22, H - M / 2]) out.push(b(x - M / 2, coping, -H, x + M / 2, merlon, -H + 0.5, 'wall'), b(x - M / 2, coping, Z - 0.5, x + M / 2, merlon, Z, 'wall'));
  // (The corners' side faces reach round as far as their fronts do.)
  for (const [z0, z1] of [[-H + 0.5, -H + M], [-1.45, -0.55], [1.0, 1.9], [Z - M, Z - 0.5]] as const) mirrored(H - 0.5, coping, z0, H, merlon, z1, 'wall');
  if (slits)
    for (const floor of [-8, -4])
      for (const at of [-1.6, 1.6])
        for (const [w, y0, y1, face] of [[0.25, 0.9, 3, 4.19], [0.1, 1.05, 2.85, 4.215]] as const) {
          const dark = w < 0.2;
          const pair = [trim(-face, floor + y0, at - w, -3.7, floor + y1, at + w), trim(at - w, floor + y0, -face, at + w, floor + y1, -3.7)];
          // (The south wall's middle floor has the stair's sash window.)
          out.push(...(floor === -8 ? pair.slice(0, 1) : pair).map((box) => (dark ? paint(box, 'pbr_marble_black') : box)));
        }
  const down = (v: readonly [number, number, number]) => [v[0], v[1] - 4, v[2]] as const;
  return {
    id: slits ? 'gothic.roof_stair_cover_slits' : 'gothic.roof_stair_cover',
    category: 'Vertical',
    displayName: slits ? 'Roof Stair Cover, slits below' : 'Roof Stair Cover',
    blurb: 'A low stone enclosure over a stair that comes up through a flat roof: four walls, a roof, coping and merlons, a wide low arch on one side',
    cells: footprint(1, 1, 1),
    floors: [],
    ports: [],
    open: true,
    edgeDefault: 'open',
    unlisted: true,
    solids: out.map((box) => ({ ...box, min: down(box.min), max: down(box.max) })),
  };
}

// ---------------------------------------------------------------- 06 Jungle Ruins

function jungleTiles(): TileDefinition[] {
  const temple = (box: Box, tint = '#d0d0b0') => paint(box, 'pbr_castle_stone', tint);
  const rock = (box: Box, tint?: string) => paint(box, 'pbr_jungle_rock', tint);
  const moss = (box: Box) => paint(box, 'pbr_moss');
  const bark = (box: Box) => paint(box, 'pbr_walnut', '#a08a70');
  const plank = (box: Box) => paint(box, 'pbr_weathered_planks', '#a89070');
  /** A tier of the stepped temple: a square x/z a..c (the stairs' corridor 6.5..9.5 left out in front of `notch`), `top` high. */
  const tier = (a: number, c: number, top: number, notch: number): Box[] => [
    temple(b(a, 0, a, 6.5, top, c)),
    temple(b(9.5, 0, a, c, top, c)),
    temple(b(6.5, 0, notch, 9.5, top, c)),
    moss(trim(a, top, a, c, top + 0.04, a + 0.5)),
  ];
  /** Rough rock fill: a box with a lumpy face of smaller boxes stepping out of it. */
  const crag = (x0: number, z0: number, x1: number, z1: number, h: number, seed: number): Box[] => {
    const out = [rock(b(x0, 0, z0, x1, h, z1))];
    let s = seed;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 4; i++) {
      const x = x0 + rnd() * (x1 - x0 - 1);
      const z = z0 + rnd() * (z1 - z0 - 1);
      out.push(rock(b(x, h, z, x + 1 + rnd(), h + 0.3 + rnd() * 0.8, z + 1 + rnd()), '#8a8a7a'));
    }
    return out;
  };
  return [
    {
      id: 'jungle.ziggurat',
      category: 'Large',
      displayName: 'Stepped Temple',
      blurb: '3 × 3 cells: three terraces 2, 4 and 6 m up and a shrine on top, a stair up the middle of the south face (the terraces ring the temple)',
      cells: footprint(3, 3, 3),
      floors: [0],
      ports: perimeter(3, 3),
      open: true,
      edgeDefault: 'open',
      solids: [
        // Terraces (each leaves the stair corridor open up to where the stair reaches its height).
        ...tier(-3, 19, 2, 0.0),
        ...tier(0, 16, 4, 3.6),
        ...tier(3, 13, 6, 7.2),
        // The stair: 24 steps of 0.25 m, 0.45 m deep, from the ground to the top terrace.
        ...flight('z', 1, -3.6, 6.5, 9.5, 24, 0, 0.45).map((s) => temple(s, '#c0c0a0')),
        // Stair cheeks (low stone balustrades, visual).
        ...[6.2, 9.5].map((x) => temple(trim(x, 0, -3.6, x + 0.3, 0.5, 7.2), '#a8a890')),
        // The shrine: walls round x 5..11, z 8..12.6 with a doorway south, a stepped roof.
        ...shell(5, 9.2, 11, 12.9, { S: [door(8, 2.6, 2.6)] }, 6, 9, 0.5, 'pbr_castle_stone', '#c8c8a8'),
        temple(b(4.6, 9, 8.8, 11.4, 9.5, 13), '#b8b8a0'),
        temple(trim(5.6, 9.5, 9.6, 10.4, 10.2, 12.2), '#b8b8a0'),
        temple(trim(6.8, 10.2, 10.4, 9.2, 10.7, 11.4), '#b8b8a0'),
        trim(6.6, 8.6, 8.9, 9.4, 8.9, 8.95, 'pbr_jungle_rock'),
        temple(b(7.0, 6, 11.6, 9.0, 7.0, 12.4), '#a8a890'),
      ],
    },
    {
      id: 'jungle.temple_gate',
      category: 'Open',
      displayName: 'Temple Gateway',
      blurb: 'A massive stone wall east to west across the middle with a 3.4 m gateway under a carved lintel',
      cells: [[0, 0, 0], [0, 0, 1]],
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: [
        temple(b(-4, 0, -0.8, -1.7, 5, 0.8)),
        temple(b(1.7, 0, -0.8, 4, 5, 0.8)),
        temple(b(-1.7, 3.6, -0.9, 1.7, 5, 0.9), '#c0c0a0'),
        ...[-1, 1].map((s) => temple(b(s * 2.05 - 0.45, 0, -1.1, s * 2.05 + 0.45, 5.6, 1.1), '#b8b8a0')),
        ...[-1.0, 0, 1.0].map((x) => paint(trim(x - 0.3, 3.95, -0.95, x + 0.3, 4.55, -0.9), 'pbr_jungle_rock')),
        moss(trim(-4, 5, -0.8, 4, 5.08, 0.8)),
      ],
    },
    {
      id: 'jungle.temple_wall',
      category: 'Open',
      displayName: 'Ruined Temple Wall',
      blurb: 'Open ground with a crumbling temple wall along its north side, broken down to waist height in the middle',
      cells: [[0, 0, 0]],
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: [
        temple(b(-4, 0, 3.0, -1.5, 4.2, 4)),
        temple(b(-1.5, 0, 3.0, 0.6, 1.1, 4)),
        temple(b(0.6, 0, 3.0, 2.2, 2.6, 4)),
        temple(b(2.2, 0, 3.0, 4, 3.6, 4)),
        temple(b(-1.0, 0, 1.6, 0.4, 0.6, 2.6), '#b8b8a0'),
        moss(trim(-4, 4.2, 3.0, -1.5, 4.26, 4)),
        moss(trim(2.2, 3.6, 3.0, 4, 3.66, 4)),
        paint(trim(-3.6, 1.6, 2.97, -2.0, 3.2, 3.0), 'pbr_jungle_rock'),
      ],
    },
    {
      id: 'jungle.cliff',
      category: 'Open',
      displayName: 'Cliff',
      blurb: 'An 8 m rock cliff filling the north half (its top is open ground two levels up: join Cliff tiles and open tiles up there)',
      cells: [[0, 0, 0], [0, 0, 1]],
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: [
        rock(b(-4, 0, 0.5, 4, 8, 4)),
        rock(b(-4, 0, -0.2, -2.4, 5.5, 0.5), '#8a8a7a'),
        rock(b(2.4, 0, -0.4, 4, 3.2, 0.5), '#8a8a7a'),
        moss(trim(-4, 8, 0.5, 4, 8.05, 1.5)),
        moss(trim(-4, 5.5, -0.2, -2.4, 5.55, 0.5)),
      ],
    },
    {
      id: 'jungle.cliff_corner',
      category: 'Open',
      displayName: 'Cliff Corner',
      blurb: 'The cliff turning a corner: rock filling the north and east',
      cells: [[0, 0, 0], [0, 0, 1]],
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: [rock(b(-4, 0, 0.5, 4, 8, 4)), rock(b(0.5, 0, -4, 4, 8, 0.5)), rock(b(-0.4, 0, -0.4, 0.5, 4.5, 0.5), '#8a8a7a'), rock(b(-4, 0, 0, -2.2, 2.4, 0.5), '#8a8a7a'), moss(trim(0.5, 8, -4, 1.4, 8.05, 4))],
    },
    {
      id: 'jungle.cliff_ramp',
      category: 'Vertical',
      displayName: 'Rock Stair',
      blurb: 'Rough rock steps climbing 4 m from west to east against a rock wall on the north (one level up)',
      cells: [[0, 0, 0], [0, 0, 1]],
      floors: [0],
      ports: [
        { side: 'W', level: 0 },
        { side: 'S', level: 0 },
        { side: 'E', level: 1 },
      ],
      open: true,
      edgeDefault: 'open',
      extraFloors: [rock(b(3.6, 3.5, -4, 4, 4, 4))],
      solids: [
        ...flight('x', 1, -4, -4, 2.5, 16, 0, 0.475).map((s) => rock(s, '#a09a88')),
        rock(b(-4, 0, 2.5, 4, 6.5, 4)),
        rock(b(3.6, 0, -4, 4, 3.5, 2.5)),
        moss(trim(-4, 6.5, 2.5, 4, 6.55, 4)),
      ],
    },
    {
      id: 'jungle.cave',
      category: 'Corridors',
      displayName: 'Cave Passage',
      blurb: 'A rough 4 m cave passage through rock, north to south',
      cells: [[0, 0, 0]],
      floors: [0],
      ports: [
        { side: 'S', level: 0 },
        { side: 'N', level: 0 },
      ],
      open: true,
      edgeDefault: 'open',
      solids: [
        rock(b(-4, 0, -4, -2.0, 5, 4)),
        rock(b(2.0, 0, -4, 4, 5, 4)),
        rock(b(-2.0, 3.6, -4, 2.0, 5, 4)),
        rock(b(-2.0, 0, -1.4, -1.4, 2.2, 1.2), '#7a7a6a'),
        rock(b(1.3, 0, 1.0, 2.0, 1.4, 3.2), '#7a7a6a'),
        rock(b(-2.0, 2.8, -4, -1.2, 3.6, -1.0), '#7a7a6a'),
        rock(b(1.0, 3.0, 0.5, 2.0, 3.6, 4), '#7a7a6a'),
        trim(-2, 0, -4, 2, 0.03, 4, 'pbr_forest', '#7a6a50'),
      ],
    },
    {
      id: 'jungle.cave_mouth',
      category: 'Corridors',
      displayName: 'Cave Mouth',
      blurb: 'A cave opening in a rocky hillside, the passage running north (join Cave Passages behind it)',
      cells: [[0, 0, 0], [0, 0, 1]],
      floors: [0],
      ports: [
        { side: 'S', level: 0 },
        { side: 'N', level: 0 },
      ],
      open: true,
      edgeDefault: 'open',
      solids: [
        rock(b(-4, 0, -1.2, -2.0, 6.5, 4)),
        rock(b(2.0, 0, -1.2, 4, 6.5, 4)),
        rock(b(-2.0, 3.6, -1.2, 2.0, 6.5, 4)),
        rock(b(-4, 0, -2.8, -2.4, 3.6, -1.2), '#8a8a7a'),
        rock(b(2.4, 0, -2.8, 4, 4.4, -1.2), '#8a8a7a'),
        rock(b(-4, 0, -4, -3.0, 1.4, -2.8), '#8a8a7a'),
        moss(trim(-3.6, 6.5, -1.2, 3.6, 6.56, 4)),
        paint(trim(-2.0, 3.0, -1.25, 2.0, 3.6, -1.2), 'pbr_moss', '#6a8a40'),
      ],
    },
    {
      id: 'jungle.waterfall_basin',
      category: 'Open',
      displayName: 'Waterfall Basin',
      blurb: 'A rock face on the north with a hidden recess behind where the falls come down, a ledge before it and a 4 m basin sunk 1.5 m, steps up its west side (add Water and the Waterfall prop)',
      cells: [[0, 0, 0], [0, 0, 1]],
      floors: [],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      extraFloors: [
        rock(b(-4, -0.5, -4, 4, 0, -2.5), '#9a9a88'),
        rock(b(-4, -0.5, -2.5, -2, 0, 0), '#9a9a88'),
        rock(b(2, -0.5, -2.5, 4, 0, 0), '#9a9a88'),
        rock(b(-4, -0.5, 0, 4, 0, 4), '#9a9a88'),
        rock(b(-2, -2.0, -2.5, 2, -1.5, 0), '#6a6a5a'),
      ],
      solids: [
        // The basin's sides, and steps up its west side.
        rock(b(-2.1, -2.0, -2.6, -2.0, 0, 0.1)),
        rock(b(2.0, -2.0, -2.6, 2.1, 0, 0.1)),
        rock(b(-2.0, -2.0, -2.6, 2.0, 0, -2.5)),
        rock(b(-2.0, -2.0, 0, 2.0, 0, 0.1)),
        ...[0, 1, 2, 3, 4].map((i) => rock(b(-2.0 + i * 0.5, -2.0, -2.5, -1.5 + i * 0.5, -0.25 * (i + 1), 0), '#8a8a7a')),
        // The rock face with the recess behind the falls (x -1.5..1.5), a ledge before it.
        rock(b(-4, 0, 3.5, 4, 8, 4)),
        rock(b(-4, 0, 2.2, -1.5, 8, 3.5)),
        rock(b(1.5, 0, 2.2, 4, 8, 3.5)),
        rock(b(-1.5, 3.0, 2.2, 1.5, 8, 3.5)),
        moss(trim(-4, 8, 2.2, 4, 8.05, 4)),
      ],
    },
    {
      id: 'jungle.river',
      category: 'Open',
      displayName: 'River Channel',
      blurb: 'A 4 m river bed sunk 1 m, north to south, with steps down its west bank at the south end and its east bank at the north end (add Water to fill it)',
      cells: [[0, 0, 0]],
      floors: [],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      extraFloors: [rock(b(-4, -0.5, -4, -2, 0, 4), '#9a9a88'), rock(b(2, -0.5, -4, 4, 0, 4), '#9a9a88'), rock(b(-2, -1.5, -4, 2, -1.0, 4), '#6a6a58')],
      solids: [
        rock(b(-2.1, -1.5, -4, -2.0, 0, 4)),
        rock(b(2.0, -1.5, -4, 2.1, 0, 4)),
        // Steps down the west bank: 0.25, 0.5, 0.75 m below the bank, then the bed.
        ...[0, 1, 2].map((i) => rock(b(-2.0 + i * 0.6, -1.5, -4, -1.4 + i * 0.6, -0.25 * (i + 1), -1), '#8a8a7a')),
        ...[0, 1, 2].map((i) => rock(b(1.4 - i * 0.6, -1.5, 1, 2.0 - i * 0.6, -0.25 * (i + 1), 4), '#8a8a7a')),
        moss(trim(-4, 0, -4, -2.1, 0.03, 4)),
        moss(trim(2.1, 0, -4, 4, 0.03, 4)),
      ],
    },
    {
      id: 'jungle.giant_tree',
      category: 'Vertical',
      displayName: 'Giant Tree',
      blurb: 'A giant jungle tree: plank stairs climb twice round its trunk (start at the south-west corner) to a lookout 7.5 m up on its north and west sides, under the canopy',
      cells: footprint(1, 1, 3),
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: (() => {
        const out: Box[] = [];
        // The trunk (inside 1.25 m of the middle), roots flaring at its foot (visual).
        out.push(...arc(0, 0, 1.0, 0, Math.PI * 2, 10, 0, 11.5, 0.5).map((x) => bark(x)), bark(b(-0.9, 0, -0.9, 0.9, 11.5, 0.9)));
        for (const a of [0.7, 2.3, 3.9, 5.5]) out.push(paint(tilted(Math.cos(a) * 1.5, 0.25, Math.sin(a) * 1.5, [1.2, 0.5, 0.4], { yaw: -a, kind: 'trim' }), 'pbr_walnut', '#a08a70'));
        // Plank flights (five 0.25 m steps, 0.5 m deep) along each side of a ring 1.3–3.9 m out, landings at the corners.
        const I = 1.3;
        const O = 3.9;
        const slab = (x0: number, z0: number, x1: number, z1: number, top: number) => plank(b(x0, top - 0.3, z0, x1, top, z1));
        let h = 0;
        const sides = ['S', 'E', 'N', 'W', 'S', 'E'] as const;
        for (const side of sides) {
          for (let i = 0; i < 5; i++) {
            h += 0.25;
            const u0 = -I + i * 0.52;
            const u1 = u0 + 0.52;
            if (side === 'S') out.push(slab(u0, -O, u1, -I, h));
            else if (side === 'E') out.push(slab(I, u0, O, u1, h));
            else if (side === 'N') out.push(slab(-u1, I, -u0, O, h));
            else out.push(slab(-O, -u1, -I, -u0, h));
          }
          // The landing at the corner the flight arrives at.
          if (side === 'S') out.push(slab(I, -O, O, -I, h));
          else if (side === 'E') out.push(slab(I, I, O, O, h));
          else if (side === 'N') out.push(slab(-O, I, -I, O, h));
          else out.push(slab(-O, -O, -I, -I, h));
        }
        // The lookout at 7.5 m: the north side, the north-west corner and the west side (the second lap arrives at the north-east corner).
        out.push(slab(-I, I, I, O, 7.5), slab(-O, I, -I, O, 7.5), slab(-O, -I, -I, I, 7.5));
        // The canopy (visual).
        for (const [x, y, z, r] of [[0, 12.5, 0, 3.6], [2.6, 11.8, 1.2, 2.4], [-2.4, 11.6, -1.4, 2.4], [0.8, 11.4, -2.6, 2.2], [-1.2, 12.0, 2.6, 2.2]] as const) out.push(paint(trim(x - r, y - 0.9, z - r, x + r, y + 0.9, z + r), 'pbr_moss', '#4a7a2a'));
        return out;
      })(),
    },
    {
      id: 'jungle.ruined_court',
      category: 'Open',
      displayName: 'Overgrown Court',
      blurb: 'Open paved ground with broken pillars, a fallen column drum and moss (scattered cover)',
      cells: [[0, 0, 0]],
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: [
        trim(-4, 0, -4, 4, 0.03, 4, 'pbr_mossy_cobble'),
        temple(b(-3.2, 0, -3.2, -2.2, 3.4, -2.2)),
        temple(b(2.2, 0, -3.2, 3.2, 1.6, -2.2)),
        temple(b(-3.2, 0, 2.2, -2.2, 0.9, 3.2)),
        temple(b(2.2, 0, 2.2, 3.2, 2.6, 3.2)),
        temple(tilted(1.2, 0.45, -1.0, [1.8, 0.9, 0.9], { yaw: 0.3 }), '#b8b8a0'),
        moss(trim(-3.3, 3.4, -3.3, -2.1, 3.46, -2.1)),
        moss(trim(-1.4, 0.03, 1.0, 0.6, 0.06, 2.6)),
      ],
    },
  ];
}

// ---------------------------------------------------------------- 08 Suburban Chaos

function suburbanTiles(): TileDefinition[] {
  const white = (box: Box) => paint(box, 'paint_matte', '#f2f0ea');
  const deck = (box: Box) => paint(box, 'pbr_concrete', '#d8d4cc');
  const asphalt = (x0: number, z0: number, x1: number, z1: number) => trim(x0, 0, z0, x1, 0.03, z1, 'pbr_asphalt', '#8a8a8a');
  const kitchen = (box: Box) => paint(box, 'pbr_white_panel', '#e8e4dc');
  const wood = (box: Box, tint?: string) => paint(box, 'pbr_walnut', tint);
  return [
    {
      id: 'suburban.house',
      category: 'Buildings',
      displayName: 'Family House',
      blurb: '2 × 1 cells, two storeys under a slate gable roof: living room and kitchen, stairs along the back wall to a landing, two bedrooms upstairs',
      cells: footprint(2, 1, 3),
      floors: [0],
      ports: perimeter(2, 1),
      open: true,
      edgeDefault: 'open',
      extraFloors: [wood(b(-3.5, 3.75, -3.5, 11.5, 4, 1.1), '#c8a888'), wood(b(-3.5, 3.75, 1.1, 2.6, 4, 3.5), '#c8a888'), wood(b(9.8, 3.75, 1.1, 11.5, 4, 3.5), '#c8a888')],
      solids: [
        ...shell(-3.8, -3.8, 11.8, 3.8, { S: [door(1), win(-2.2), win(6.5), win(9.8), win(-1.5, 1.5, 5, 6.3), win(2.5, 1.5, 5, 6.3), win(8, 1.5, 5, 6.3)], N: [door(0.6), win(-2.6, 1.2), win(-1, 1.5, 5, 6.3), win(2.4, 1.5, 5, 6.3)], W: [win(0), win(0, 1.5, 5, 6.3)], E: [win(-1.5), win(0, 1.5, 5, 6.3)] }, 0, 8),
        // Downstairs: living room (west) and kitchen (east) through a wide doorway.
        ...wall('z', 4.1, -3.5, 0.6, [[-2.6, -0.2, 0, 3]], 0, 3.75, 0.2),
        ...[kitchen(b(9.0, 0, -3.5, 11.5, 0.95, -2.9)), kitchen(b(10.9, 0, -2.9, 11.5, 0.95, 0.2)), kitchen(b(6.2, 0, -1.6, 8.2, 0.95, -0.7))],
        trim(9.0, 0.95, -3.5, 11.5, 1.0, -2.9, 'pbr_marble_black'),
        wood(b(-3.4, 0, 1.6, -1.0, 0.85, 3.5), '#6a5a8a'),
        wood(b(-2.4, 0, -1.4, -0.6, 0.45, -0.2), '#8a6a4a'),
        // The stairs along the back wall, west to east, railed along the landing.
        ...flight('x', 1, 2.6, 1.1, 3.5, 16, 0, 0.45).map((s) => wood(s, '#a07a5a')),
        rail(2.6, 1.1, 8.4, 1.1, 4, 'paint_matte', '#f2f0ea'),
        // Upstairs: two bedrooms either side of a partition.
        ...wall('z', 4.0, -3.5, 1.1, [[-2.2, 0.6, 0, 2.4]], 4, 7.75, 0.2),
        wood(b(-3.4, 4, -3.4, -1.4, 4.6, -0.6), '#e0d8c8'),
        wood(b(9.6, 4, -3.4, 11.4, 4.6, -1.2), '#e0d8c8'),
        // Ceiling, then the gable roof.
        b(-3.8, 7.75, -3.8, 11.8, 8, 3.8),
        ...gable(-3.8, -3.8, 11.8, 3.8, 8, 0.5, 'pbr_slate_roof', { over: 0.2 }),
        // Porch canopy over the front door (visual) and a chimney.
        white(trim(-0.6, 3.0, -5.0, 2.6, 3.15, -3.8)),
        paint(b(9.6, 8, 1.2, 10.6, 11.0, 2.2), 'pbr_brick_red'),
      ],
    },
    {
      id: 'suburban.garage',
      category: 'Buildings',
      displayName: 'Garage',
      blurb: 'A one-car garage: a 3.6 × 2.8 m door opening south (hang a Garage Door in it), a back door north, a workbench and shelves, a gable roof',
      cells: [[0, 0, 0], [0, 0, 1]],
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: [
        ...shell(-3.8, -3.8, 3.8, 3.8, { S: [door(0, 3.6, 2.8)], N: [door(1.3, 2.6, 2.4)] }, 0, 3.6),
        b(-3.8, 3.6, -3.8, 3.8, 3.8, 3.8),
        ...gable(-3.8, -3.8, 3.8, 3.8, 3.8, 0.5, 'pbr_slate_roof', { ridge: 'z', over: 0.1 }),
        wood(b(-3.5, 0, 2.7, -0.5, 0.95, 3.5), '#8a6a4a'),
        paint(b(-3.5, 0, -1.6, -3.0, 2.2, 1.6), 'pbr_steel', '#7a8088'),
        trim(-1.8, 2.8, -3.95, 1.8, 3.0, -3.8, 'paint_matte', '#f2f0ea'),
        trim(-1.4, 0.01, -3.5, 1.4, 0.03, 2.5, 'pbr_concrete_dark'),
      ],
    },
    {
      id: 'suburban.pool',
      category: 'Open',
      displayName: 'Swimming Pool',
      blurb: '1 × 2 cells: a 3.6 × 12 m pool sunk 1.8 m in a paved deck, steps down at the shallow (south) end, a diving board north (add Water to fill it)',
      cells: footprint(1, 2),
      floors: [],
      ports: perimeter(1, 2),
      open: true,
      edgeDefault: 'open',
      extraFloors: [deck(b(-4, -0.5, -4, 4, 0, -2)), deck(b(-4, -0.5, 10, 4, 0, 12)), deck(b(-4, -0.5, -2, -1.8, 0, 10)), deck(b(1.8, -0.5, -2, 4, 0, 10)), paint(b(-1.8, -2.3, -2, 1.8, -1.8, 10), 'pbr_pool_tiles')],
      solids: [
        paint(b(-1.9, -2.3, -2.1, -1.8, 0, 10.1), 'pbr_pool_tiles'),
        paint(b(1.8, -2.3, -2.1, 1.9, 0, 10.1), 'pbr_pool_tiles'),
        paint(b(-1.8, -2.3, -2.1, 1.8, 0, -2.0), 'pbr_pool_tiles'),
        paint(b(-1.8, -2.3, 10.0, 1.8, 0, 10.1), 'pbr_pool_tiles'),
        // Steps down into the shallow end (south), 0.25 m each.
        ...Array.from({ length: 7 }, (_, i) => paint(b(-1.8, -2.3, -2 + i * 0.5, 1.8, -0.25 * (i + 1), -1.5 + i * 0.5), 'pbr_pool_tiles', '#d8f0f8')),
        // Coping round the pool (visual), the diving board.
        ...[trim(-2.05, 0, -2.25, 2.05, 0.06, -2.0), trim(-2.05, 0, 10.0, 2.05, 0.06, 10.25), trim(-2.05, 0, -2.0, -1.8, 0.06, 10.0), trim(1.8, 0, -2.0, 2.05, 0.06, 10.0)].map((x) => paint(x, 'pbr_concrete', '#f0ece4')),
        deck(b(-0.4, 0, 10.4, 0.4, 0.5, 11.4)),
        white(b(-0.3, 0.5, 8.6, 0.3, 0.6, 11.4)),
      ],
    },
    {
      id: 'suburban.playground',
      category: 'Open',
      displayName: 'Playground',
      blurb: 'Open ground on a rubber surface: a climbing tower with steps up to a deck 1.5 m up and a slide down the east side, a sandpit',
      cells: [[0, 0, 0]],
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: [
        trim(-4, 0, -4, 4, 0.03, 4, 'pbr_tread_plate', '#c86a4a'),
        // Tower: a deck on four posts, steps up from the south, a slide east.
        paint(b(-2.0, 1.3, -0.2, 0.0, 1.5, 1.8), 'pbr_weathered_planks', '#e0c090'),
        ...[[-1.9, -0.1], [-0.1, -0.1], [-1.9, 1.7], [-0.1, 1.7]].map(([x, z]) => paint(b(x! - 0.08, 0, z! - 0.08, x! + 0.08, 2.6, z! + 0.08), 'paint_gloss', '#2a5aa8')),
        ...flight('z', 1, -3.2, -1.7, -0.3, 6, 0, 0.5).map((s) => paint(s, 'paint_gloss', '#e8c020')),
        paint(tilted(1.35, 0.78, 0.8, [2.9, 0.12, 1.0], { roll: -0.52 }), 'paint_gloss', '#e8c020'),
        paint(trim(-2.05, 2.5, -0.25, 0.05, 2.65, 1.85), 'paint_gloss', '#c0302a'),
        // Sandpit.
        paint(b(1.0, 0, -3.4, 3.6, 0.3, -3.2), 'pbr_weathered_planks'),
        paint(b(1.0, 0, -1.4, 3.6, 0.3, -1.2), 'pbr_weathered_planks'),
        paint(b(1.0, 0, -3.2, 1.2, 0.3, -1.4), 'pbr_weathered_planks'),
        paint(b(3.4, 0, -3.2, 3.6, 0.3, -1.4), 'pbr_weathered_planks'),
        trim(1.2, 0.03, -3.2, 3.4, 0.2, -1.4, 'pbr_sand'),
      ],
    },
    {
      id: 'suburban.store',
      category: 'Buildings',
      displayName: 'Corner Store',
      blurb: '2 × 1 cells: a convenience store with a glass front, aisles of shelves, a counter by the door and fridges along the back',
      cells: footprint(2, 1),
      floors: [0],
      ports: perimeter(2, 1),
      open: true,
      edgeDefault: 'open',
      solids: [
        ...shell(-3.8, -3.8, 11.8, 3.8, { S: [win(-0.8, 4.2, 0.8, 2.8), door(3.4, 2.6, 2.8), win(8.6, 4.8, 0.8, 2.8)], N: [door(10.2, 1.4, 2.4)], W: [win(0, 2.4)] }, 0, 4.2),
        b(-3.8, 4.2, -3.8, 11.8, 4.5, 3.8),
        // The counter by the door.
        wood(b(5.6, 0, -3.2, 6.4, 1.05, -1.9), '#b0a090'),
        // Three aisles of shelves (chest high: see over, duck behind).
        ...[-1.2, 2.2, 7.4].map((x) => paint(b(x - 0.45, 0, 0.2, x + 0.45, 1.5, 1.9), 'pbr_white_panel', '#e8e4dc')),
        // Fridges along the back, glowing.
        paint(b(-3.5, 0, 2.8, 8.6, 2.1, 3.5), 'pbr_steel', '#c8ccd0'),
        trim(-3.4, 0.3, 2.78, 8.5, 1.9, 2.8, 'light_strip', '#d8f0ff'),
        // Sign over the front.
        trim(-3.6, 3.0, -4.15, 11.6, 4.1, -3.8, 'paint_gloss', '#c0302a'),
        trim(-2.0, 3.2, -4.2, 10.0, 3.9, -4.15, 'light_strip', '#fff2c0'),
      ],
    },
    {
      id: 'suburban.gas_station',
      category: 'Large',
      displayName: 'Gas Station',
      blurb: '2 × 2 cells: a forecourt under a canopy on four columns, two pump islands (put Petrol Pumps on them), a kiosk at the back',
      cells: footprint(2, 2),
      floors: [0],
      ports: perimeter(2, 2),
      open: true,
      edgeDefault: 'open',
      solids: [
        asphalt(-4, -4, 12, 12),
        ...[[-0.5, -0.5], [8.5, -0.5], [-0.5, 5.5], [8.5, 5.5]].map(([x, z]) => white(b(x! - 0.3, 0, z! - 0.3, x! + 0.3, 5, z! + 0.3))),
        white(b(-1.4, 5, -1.4, 9.4, 5.5, 6.4)),
        trim(-1.45, 5.0, -1.45, 9.45, 5.5, -1.4, 'paint_gloss', '#c0302a'),
        trim(-1.45, 5.0, 6.4, 9.45, 5.5, 6.45, 'paint_gloss', '#c0302a'),
        trim(-1.2, 4.95, -1.2, 9.2, 5.0, 6.2, 'light_strip', '#f8f8ff'),
        ...[1.5, 6.5].map((x) => deck(b(x - 0.6, 0, 0.4, x + 0.6, 0.15, 4.6))),
        // The kiosk.
        ...shell(1.0, 8.4, 11.6, 11.8, { S: [door(4, 2.2, 2.6), win(8.6, 3, 0.9, 2.4), win(1.8, 1.4)] }, 0, 3.6),
        b(1.0, 3.6, 8.4, 11.6, 3.9, 11.8),
        wood(b(6.5, 0, 9.4, 9.0, 1.05, 10.0), '#b0a090'),
        paint(b(1.4, 0, 10.9, 4.8, 1.8, 11.4), 'pbr_white_panel', '#e8e4dc'),
      ],
    },
    {
      id: 'suburban.street',
      category: 'Open',
      displayName: 'Suburban Street',
      blurb: 'A two-lane road east to west with kerbs and pavements either side (join them up; drop houses along them)',
      cells: [[0, 0, 0]],
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: [
        asphalt(-4, -2.6, 4, 2.6),
        ...[-1.6, 1.4].map((x) => trim(x - 0.6, 0.03, -0.06, x + 0.6, 0.04, 0.06, 'paint_matte', '#f0d040')),
        deck(b(-4, 0, -4, 4, 0.15, -2.6)),
        deck(b(-4, 0, 2.6, 4, 0.15, 4)),
        trim(-4, 0.15, -2.75, 4, 0.16, -2.6, 'pbr_concrete', '#a8a4a0'),
        trim(-4, 0.15, 2.6, 4, 0.16, 2.75, 'pbr_concrete', '#a8a4a0'),
      ],
    },
    {
      id: 'suburban.backyard',
      category: 'Open',
      displayName: 'Back Yard',
      blurb: 'A lawn with a 1.8 m board fence along its north side, a gate gap in the middle',
      cells: [[0, 0, 0]],
      floors: [0],
      ports: ALL,
      open: true,
      edgeDefault: 'open',
      solids: [
        trim(-4, 0, -4, 4, 0.03, 4, 'pbr_grass'),
        paint(b(-4, 0, 3.6, -0.8, 1.8, 3.75), 'pbr_weathered_planks', '#c8a880'),
        paint(b(0.8, 0, 3.6, 4, 1.8, 3.75), 'pbr_weathered_planks', '#c8a880'),
        ...[-4, -2, -0.8, 0.8, 2, 4].map((x) => paint(b(Math.max(-4, x - 0.06), 0, 3.75, Math.min(4, x + 0.06), 1.9, 3.9), 'pbr_walnut')),
        trim(1.6, 0.03, -3.0, 3.4, 0.08, -1.4, 'pbr_flagstone'),
      ],
    },
  ];
}

/** The 05 Gothic Estate, 06 Jungle Ruins and 08 Suburban Chaos tiles, in palette order. */
export function boxPackTiles2(): TileDefinition[] {
  return [...gothicTiles(), ...jungleTiles(), ...suburbanTiles()];
}
