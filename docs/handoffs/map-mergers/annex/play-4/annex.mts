// tsx annex.mts <draft.json> <out.json>: the draft opened, its tiles and things taken out, the new parts put in as groups,
// through MapMaker's own commands (MapActions.run). Heights: tunnel 0, pump floor 4, galleries 8 12 16, control 20.
import { readFileSync, writeFileSync } from 'node:fs';
import { coplanarSpots } from '../../../../../packages/shared/src/map/zfight.ts';
import { MapActions, applyCommand, createRng, loadMap, setIdRandom, groupCommand } from '../../../../../packages/shared/src/index.ts';
const [draft, out] = process.argv.slice(2); setIdRandom(createRng(1229));
const l0: any = loadMap(readFileSync(draft!, 'utf8')); let doc: any = l0.map;
if (doc.setPieces?.length) { const m0: any = new MapActions(doc); m0.deletePieces(doc.setPieces.map((p: any) => p.id)); doc = m0.doc; }
doc = applyCommand(doc, { kind: 'removeTiles', tiles: doc.classicStructure.tiles } as any);
const keep = new Map<string, any[]>(); for (const e of doc.entities) keep.set(e.kind, [...(keep.get(e.kind) ?? []), e]);
doc = applyCommand(doc, { kind: 'removeEntities', entities: doc.entities } as any);
const m: any = new MapActions(doc); const run = (l: string, c: any) => m.run(l, c);
type S = [string, string | null];
// Big walls: Bunker Concrete, flat, with its form boards' seams and stains (its picture is dark, so the tints are light). Paint, frames and parapets: a flat
// coat that stops shots as stone does, tinted. Floors: Dark Concrete.
const B = 'core.pbr_bunker_panels', COAT = 'core.pbr_plaster_on_stone', PIER: S = [B, '#d8c8bc'], CON: S = [B, '#fff0e4'], WALL: S = [B, '#fff0e4'], EDGE: S = [COAT, '#6b6257'], FLOOR: S = ['core.pbr_concrete_dark', '#a89e96'], SLAB: S = [COAT, '#574e45'], STEP: S = [B, '#e6d8cc'],
  ORANGE: S = [COAT, '#5e3022'], BLUE: S = [COAT, '#2b425c'], GREEN: S = [COAT, '#3c4a34'], DOOR: S = ['core.pbr_steel', '#5a6044'], HAZ: S = ['core.hazard', null],
  STEEL: S = ['core.pbr_steel', '#4a4b4e'], WHITE: S = ['core.paint_matte', '#b8b0a0'], PIPES: S = ['core.paint_matte', process.env.PIPES ?? '#3f211b'], RED: S = ['core.paint_gloss', '#66291a'], PALE: S = [COAT, '#746a5e'], YEL: S = ['core.paint_gloss', '#a8741c'], CRATE = '#a39c90';
let things: any[] = []; let n = 0; const groups: [string, any[]][] = [];
const id = (k: string) => `${k}_a${(++n).toString(36).padStart(4, '0')}`; const r = (v: number) => Math.round(v * 1000) / 1000;
const group = (name: string, f: () => void) => { const old = things; things = []; f(); groups.push([name, things]); things = old; };
/** A block from its two corners. */
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, s: S, more: any = {}) => { if (s === FLOOR) { box(x0, x1, y1 - 0.1, y1, z0, z1, [FLOOR[0], FLOOR[1]], more); y1 -= 0.1; s = SLAB; } const [a, b] = x0 < x1 ? [x0, x1] : [x1, x0], [c, d] = z0 < z1 ? [z0, z1] : [z1, z0];
  things.push({ id: id('block'), kind: 'block', position: [r((a + b) / 2), r(y0), r((c + d) / 2)], size: [r(Math.max(b - a, 0.05)), r(Math.max(y1 - y0, 0.1)), r(Math.max(d - c, 0.05))], yaw: 0, material: s[0], tint: s[1], behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, ...more }); };
/** A free wall's top: a narrow steel cap, inside its height, 2 cm over its faces. */
const TRIM: S = ['core.pbr_steel', '#85878b']; const CAP = 0.1, LIP = 0.02;
const capped = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, s: S) => { box(x0, x1, y0, y1 - CAP, z0, z1, s); box(Math.min(x0, x1) - LIP, Math.max(x0, x1) + LIP, y1 - CAP, y1, Math.min(z0, z1) - LIP, Math.max(z0, z1) + LIP, TRIM); };
/** A block tilted along z (pitch) or x (roll): its middle, its size along / up / across. */
const tilted = (axis: 'x' | 'z', along: number, cy: number, across: number, len: number, h: number, w: number, ang: number, s: S) => things.push({ id: id('block'), kind: 'block', position: axis === 'z' ? [r(across), r(cy - h / 2), r(along)] : [r(along), r(cy - h / 2), r(across)], size: axis === 'z' ? [r(w), r(h), r(len)] : [r(len), r(h), r(w)], yaw: 0, material: s[0], tint: s[1], behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, ...(axis === 'z' ? { pitch: r(ang) } : { roll: r(ang) }) });
let ROOM = 0; const PIPE = '#5a140a'; const LAMP = '#ffc08e', DAY = 0.7;
// Lamps: a wall lamp is a caged bulkhead of three small blocks with its light 0.9 m out in the room; a ceiling lamp is a strip.
const GLOW = Number(process.env.GLOW ?? 1.1); // More than about this washes the colours out: light is capped before the picture is laid on.
const LI = 1.5, LR = Number(process.env.LR ?? 8); const light = (x: number, y: number, z: number, o: any = {}) => {
  const put = (px: number, py: number, pz: number, q: any) => things.push({ id: id('light'), kind: 'light', position: [r(px), r(py), r(pz)], yaw: 0, color: LAMP, range: 12, fixture: 'none', ...q, intensity: r((q.intensity ?? LI) * GLOW) });
  if (o.fixture === 'none') return put(x, y, z, o); if (o.fixture === 'ceiling') return put(x, y, z, { ...o, color: ROOM ? '#ffca9e' : LAMP, fixture: 'strip', range: ROOM > 1.5 ? 14 : LR + 2, intensity: ROOM || LI });
  const yaw = o.yaw ?? 0, dx = Math.round(Math.sin(yaw)), dz = Math.round(Math.cos(yaw)), x0 = x - dx * 0.12, z0 = z - dz * 0.12;
  const part = (w: number, d0: number, d1: number, y0: number, y1: number, m: S) => dz ? box(x0 - w / 2, x0 + w / 2, y0, y1, z0 + dz * d0, z0 + dz * d1, m) : box(x0 + dx * d0, x0 + dx * d1, y0, y1, z0 - w / 2, z0 + w / 2, m);
  part(0.86, 0, 0.16, y - 0.12, y + 0.12, ['core.lamp_glow', '#ffc080']); part(0.98, 0, 0.26, y + 0.12, y + 0.23, STEEL); part(0.98, 0.16, 0.22, y - 0.05, y + 0.05, STEEL);
  if (!o.off) put(x0 + dx * 1.15, y - 0.35, z0 + dz * 1.15, { range: o.reach ?? LR });
};
const prop = (model: string, x: number, y: number, z: number, yaw = 0, o: any = {}) => things.push({ id: id('prop'), kind: 'prop', position: [r(x), r(y), r(z)], model, yaw: r(yaw * Math.PI / 180), scale: 1, solid: true, tint: null, ...o });
/** A wall along x (at z..z+t) or z with openings [from, to, sill, head] cut out of it. */
const wallZ = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, s: S, holes: number[][] = []) => { let at = x0; for (const [a, b, lo, hi] of [...holes].sort((p, q) => p[0]! - q[0]!) as any) { if (a > at) box(at, a, y0, y1, z0, z1, s); if (lo > y0) box(a, b, y0, lo, z0, z1, s); if (hi < y1) box(a, b, hi, y1, z0, z1, s); at = b; } if (at < x1) box(at, x1, y0, y1, z0, z1, s); };
const wallX = (z0: number, z1: number, y0: number, y1: number, x0: number, x1: number, s: S, holes: number[][] = []) => { let at = z0; for (const [a, b, lo, hi] of [...holes].sort((p, q) => p[0]! - q[0]!) as any) { if (a > at) box(x0, x1, y0, y1, at, a, s); if (lo > y0) box(x0, x1, y0, lo, a, b, s); if (hi < y1) box(x0, x1, hi, y1, a, b, s); at = b; } if (at < z1) box(x0, x1, y0, y1, at, z1, s); };
const DIG: Record<string, number[][]> = { '0': [[0, 1.6, 0, .28], [0, 1.6, .72, 1], [.33, .67, 1.36, 1.6], [.33, .67, 0, .24], [.28, .33, 0, .2], [.67, .72, 0, .2]].slice(0, 4), '1': [[0, 1.6, .38, .66], [.22, .33, 1.2, 1.44]], '5': [[.9, 1.6, 0, .28], [.33, 1, 1.36, 1.6], [.33, 1, .7, .94], [0, .94, .72, 1], [0, .67, 0, .24]] };
/** A stencilled number on a wall facing +z (dir 1) or -z, left edge x, foot y, height h. */
const number = (t: string, x: number, y: number, z: number, h: number, dir = 1) => { [...t].forEach((c, i) => { for (const q of DIG[c]!) { const isY = c === '0' && q[0] === 0 || c === '1' && q[2] === .38 || c === '5' && (q[0] === .9 || q[1] === .94 && q[2] === .72); const [y0, y1, x0, x1] = isY ? q : [q[2], q[3], q[0], q[1]]; const k = h / 1.6, u = (v: number) => x - dir * (i * 1.3 + v!) * k; box(u(x0!), u(x1!), y + y0! * k, y + y1! * k, z, z + 0.05 * dir, WHITE); } }); };
/** A wide louvred vent on a wall, its foot well over the floor: no door. c its middle along the wall, face the wall's face, looking dir. */
const vent = (c: number, y: number, face: number, dir: number, along: 'x' | 'z', w: number, h: number) => { const b = (a0: number, a1: number, y0: number, y1: number, t0: number, t1: number, s: S) => along === 'x' ? box(a0, a1, y0, y1, face + dir * t0, face + dir * t1, s) : box(face + dir * t0, face + dir * t1, y0, y1, a0, a1, s);
  const F = 0.1; b(c - w / 2, c + w / 2, y, y + h, 0, 0.05, STEEL); b(c - w / 2 - F, c + w / 2 + F, y - F, y, 0, 0.16, STEEL); b(c - w / 2 - F, c + w / 2 + F, y + h, y + h + F, 0, 0.16, STEEL); for (const q of [-1, 1]) b(c + q * w / 2, c + q * (w / 2 + F), y, y + h, 0, 0.16, STEEL); b(c - 0.04, c + 0.04, y, y + h, 0.05, 0.14, STEEL);
  // The slats lie across the wall's own axis: they tilt towards the hall.
  const n = Math.round(h / 0.3); for (let k = 0; k < n; k++) { const cy = y + (k + 0.5) * h / n, at = face + dir * 0.1; const e: any = { id: id('block'), kind: 'block', position: along === 'x' ? [r(c), r(cy - 0.11), r(at)] : [r(at), r(cy - 0.11), r(c)], size: along === 'x' ? [r(w), 0.22, 0.05] : [0.05, 0.22, r(w)], yaw: 0, material: 'core.pbr_steel', tint: TRIM[1], behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 }; if (along === 'x') e.pitch = r(-dir * 0.6); else e.roll = r(dir * 0.6); things.push(e); } };
/** A round pipe along x of plain blocks: `sides` (8 or 16) flats, two to a block, each turned a step further round. Far cheaper than the kit's piece, for one seen only from across the hall. */
const barrel = (x0: number, x1: number, y: number, z: number, R: number, sides: number) => { const w = 2 * R * Math.tan(Math.PI / sides); for (let k = 0; k < sides / 2; k++) { let a = k * 2 * Math.PI / sides, turned = false; // (a block tilts 45 degrees at most: past that it is the same block lying down)
  if (a > Math.PI * 0.75 + 0.001) a -= Math.PI; else if (a > Math.PI / 4 + 0.001) { a -= Math.PI / 2; turned = true; }
  tilted('x', (x0 + x1) / 2, y, z, Math.abs(x1 - x0), turned ? w : 2 * R, turned ? 2 * R : w, 0, PIPES); const e = things.at(-1); delete e.roll; if (Math.abs(a) > 0.001) e.pitch = r(a); } };
/** A flight of 16 steps rising 4 m; axis 'z' or 'x', from a (foot) to b (head); across c0..c1. sides: slanted guards, 1.15 m over the steps (tall: 2 m), with a steel
 * cap, each ending in an upright newel on its landing. inset: that side's guard stands on the steps, in line with the gallery's parapet. under: a smooth underside. */
const flight = (axis: 'x' | 'z', a: number, b: number, c0: number, c1: number, y: number, solid: boolean, sides: (0 | 1)[] = [], sideStyle: S = EDGE, up = 4, tall: number[] = [], o: { inset?: number; under?: boolean; foot?: boolean } = {}) => { const N = Math.round(up / 0.25), d = (b - a) / N;
  for (let i = 0; i < N; i++) { const t = y + (i + 1) * 0.25, bot = solid ? y : t - 0.55, p0 = a + d * i, p1 = a + d * (i + 1); axis === 'z' ? box(c0, c1, bot, t, p0, p1, STEP) : box(p0, p1, bot, t, c0, c1, STEP); }
  const dir = Math.sign(b - a), L = Math.abs(b - a), k = up / L, ang = Math.atan2(up, L), cos = Math.cos(ang), sin = Math.sin(ang), P = (p: number) => a + dir * p;
  const put = (p0: number, p1: number, y0: number, y1: number, q0: number, q1: number, st: S, cap = false) => { const f = cap ? capped : box; axis === 'z' ? f(q0, q1, y0, y1, P(p0), P(p1), st) : f(P(p0), P(p1), y0, y1, q0, q1, st); };
  /** A slanted slab between p0 and p1 along the flight, its top `over` metres over the steps' line, `h` high measured upright. */
  const slant = (p0: number, p1: number, over: number, h: number, across: number, w: number, st: S) => { const pm = (p0 + p1) / 2; tilted(axis, P(pm), y + pm * k + over - h / 2, across, (p1 - p0) / cos, h * cos, w, dir * ang, st); };
  if (o.under) { slant(0.5, L - 0.05, -0.27, 0.3, (c0 + c1) / 2, c1 - c0 - 0.01, SLAB); const past = (q: 0 | 1) => !sides.includes(q) ? 0 : o.inset === q ? 0.1 : 0.4; put(L - 0.55, L + 0.5, y + up - 0.64, y + up - 0.3, c0 - past(0), c1 + past(1), SLAB); }
  for (const s of sides) { const top = tall.includes(s) ? 2 : 1.15, H = top + 0.6, off = (H * cos / 2) * sin, out = s ? 1 : -1, c = (s ? c1 : c0) + (o.inset === s ? 0 : out * 0.3) - out * 0.15;
    const p0 = 0.65 - off, foot = p0 + (p0 * k + (top - 0.6) / 2) * k, head = ((top - 0.6) / 2) * k;
    slant(p0, L, top - CAP / cos, H - CAP / cos, c, 0.3, sideStyle); slant(p0 - 0.1, L + 0.05, top, CAP / cos, c, 0.3 + 2 * LIP, TRIM);
    if (o.foot !== false) put(p0 - off - 0.05, foot + 0.04, y, y + top + 0.25, c - 0.23, c + 0.23, sideStyle, true);
    put(L - off - 0.05, L + head + 0.04, y + up - (solid ? 0.5 : 0.62), y + up + top + 0.05, c - 0.23, c + 0.23, sideStyle, true); } };
/** A parapet: 1.1 m, with full-cover teeth, a steel cap on both. axis z: at x0..x1 along z. down: how far it goes on under the floor as the slab's edge, with a steel lip below. */
const parapet = (axis: 'x' | 'z', a: number, b: number, c0: number, c1: number, y: number, teeth: [number, number][], s: S = EDGE, gaps: [number, number][] = [], down = 0) => { const q0 = Math.min(c0, c1), q1 = Math.max(c0, c1); const put = (p: number, q: number, y0: number, y1: number, st: S, e = 0, f = 0) => axis === 'z' ? box(q0 - e, q1 + e, y0, y1, p - f, q + f, st) : box(p - f, q + f, y0, y1, q0 - e, q1 + e, st);
  const cuts = [a, b, ...teeth.flat(), ...gaps.flat()].filter((v, i, l) => l.indexOf(v) === i).sort((p, q) => p - q); const within = (l: [number, number][], m: number) => l.some(([p, q]) => m > p && m < q);
  for (let i = 0; i + 1 < cuts.length; i++) { const p = cuts[i]!, q = cuts[i + 1]!, m = (p + q) / 2; if (within(gaps, m)) { if (down) put(p, q, y - down, y - 0.1, s); continue; } const tooth = within(teeth, m), h = tooth ? 1.95 : 1.1; put(p, q, y - down, y + h - CAP, s); put(p, q, y + h - CAP, y + h, TRIM, LIP, tooth ? LIP : 0); }
  if (down) put(a, b, y - down - 0.02, y - down + 0.1, TRIM, LIP); };
/** A steel rail: posts and a top bar. */
const rail = (axis: 'x' | 'z', a: number, b: number, c: number, y: number, every = 2) => { axis === 'x' ? (box(a, b, y + 1, y + 1.08, c - 0.04, c + 0.04, STEEL), box(a, b, y + 0.5, y + 0.6, c - 0.025, c + 0.025, STEEL)) : (box(c - 0.04, c + 0.04, y + 1, y + 1.08, a, b, STEEL), box(c - 0.025, c + 0.025, y + 0.5, y + 0.6, a, b, STEEL)); for (let p = a + 0.05; p <= b; p += (b - a - 0.1) / Math.max(1, Math.round((b - a) / every))) axis === 'x' ? box(p - 0.035, p + 0.035, y, y + 1, c - 0.035, c + 0.035, STEEL) : box(c - 0.035, c + 0.035, y, y + 1, p - 0.035, p + 0.035, STEEL); };
const QUICK = Number(process.env.QUICK ?? 2), NEAR = Number(process.env.NEAR ?? 2), HS = NEAR === 2 ? 16 : 20;
const G = 4, L1 = 8, L2 = 12, L3 = 16, C = 20, TOP = 27;

// ---- Shaft: floor, pump wall, control front, south galleries, roof
group('Shaft', () => {
  // Ground slab, open over the two tunnel stairs (west x -45..-35, z -12..-8; east x 35..45, z 6..10).
  box(-26, 26, G - 0.4, G, -26, 16, FLOOR);
  // South wall and the corners behind the galleries.
  box(-26.4, 26.4, G, TOP, 16, 16.4, WALL);
  // Full-height piers on the shaft's edge.
  for (const x of [-16.2, 16.2]) for (const z of [-12.2, -5.2, 5.2, 12.2]) box(x - 0.6, x + 0.6, G, TOP, z - 0.6, z + 0.6, PIER);
  for (const x of [-5.4, 5.4]) { box(x - 0.6, x + 0.6, G, TOP, 11.6, 12.8, PIER); }
  // South galleries, two of them (8 and 16).
  for (const y of [L1, L3]) { box(-16.15, 16.15, y - 0.35, y, 12.1, 16, FLOOR); parapet('x', -15.6, 15.6, 12, 12.4, y, [[-15.6, -13], [-9.5, -7], [-1.5, 1.5], [7, 9.5], [13, 15.6]], EDGE, [], 0.75); for (const x of [-8, 8]) vent(x, y + 1.75, 16, -1, 'x', 4.4, 0.9); light(0, y + 3.15, 15.88, { yaw: Math.PI, range: 11, intensity: 1.7 }); }
  for (const x of [-10.5, 10.5]) { vent(x, G + 1.75, 16, -1, 'x', 4.4, 1.1); light(x * 0.62, G + 3.3, 15.88, { yaw: Math.PI }); } light(0, G + 3.3, 15.88, { yaw: Math.PI });
  // Hazard edge under the south galleries' front.
  box(-15.6, 15.6, G, G + 0.02 + 0.08, 12.02, 12.12, HAZ);
});
group('Pump room (Embers)', () => {
  // Front wall, orange; the 01 door in the middle, both big pipes before it.
  wallZ(-16, 16, G, 9.4, -12.4, -12, ORANGE, [[-1.8, 1.8, G, G + 3]]);
  box(-16, 16, 9, 9.4, -26, -12.4, CON); // ceiling
  number('01', 6.2, G + 1.5, -12, 1.7);
  // Canopy over the door, on two corbels, with a hazard edge.
  box(-16, 16, 9.4, 9.9, -12.6, -9.6, CON); for (const x of [-14.6, -5.9, 5.9, 14.6]) { box(x - 0.35, x + 0.35, 7.6, 9.4, -12, -11, EDGE); box(x - 0.35, x + 0.35, 8.5, 9.4, -11, -10.1, EDGE); }
  for (const x of [-3.2, 3.2]) capped(x - 0.45, x + 0.45, G, G + 1.25, -11.9, -9.3, EDGE); // wing walls at the door
  light(0, G + 3.7, -11.88); light(-7.2, 8.6, -11.88); light(7.2, 8.6, -11.88);
  // Back and side walls of the room; side doors to the two lobbies.
  box(-16.4, 16.4, G, 9.4, -26.4, -26, WALL);
  for (const s of [-1, 1]) wallX(-26, -12.4, G, 9.4, s * 16, s * 16.4, ORANGE, [[-23, -20, G, G + 3], ...(QUICK ? [[-16, -13, G, G + 3]] : [])]);
  // A screen inside the 01 door and stub walls, so nobody shoots into the room from the shaft.
  capped(-3, 3, G, 7.2, -16.4, -16, ORANGE); box(-3, 3, G + 3.2, G + 3.3, -16.5, -15.9, HAZ);
  for (const s of [-1, 1]) { capped(s * 13.2, s * 13.6, G, 7.2, -23.6, -19.4, ORANGE); prop('kit.machine.heavy', s * 9, G, -24.4, 0); prop('kit.machine.piston', s * 5.2, G, -24.6, 0); if (QUICK) capped(s * 12.4, s * 12.8, G, 7.2, -17, -14.2, ORANGE); prop('kit.crate.factory_long', s * 7.5, G, -14, 0, { tint: CRATE }); ROOM = 2.4; light(s * 8, 8.7, -19.5, { fixture: 'ceiling', range: 14 }); ROOM = 0; }
});
const wing = (s: -1 | 1) => { const X = (v: number) => s * v; const name = s < 0 ? 'West' : 'East';
  group(`${name} climb`, () => {
    // Outer wall to the hangar: doors at the ground (z 3..7) and north (z -15.6..-12.8), at 8 (z -1.4..1.4).
    const w = (y0: number, y1: number, holes: number[][]) => wallX(-26, 16, y0, y1, X(26), X(26.4), WALL, holes); w(G, L1, [[3, 7, G, G + 3], [-15.7, -12.7, G, G + 3]]); w(L1, L2, [[-1.5, 1.5, L1, L1 + 2.8]]); w(L2, TOP, []);
    // Lobby behind the pump room's side door.
    wallZ(Math.min(X(16.4), X(26)), Math.max(X(16.4), X(26)), G, 9.4, -26.4, -26, WALL); box(X(16.4), X(26), 9, 9.4, -26, -16, CON);
    wallZ(Math.min(X(14.8), X(26)), Math.max(X(14.8), X(26)), 9.4, C, -16.4, -16, WALL, NEAR === 2 ? (s < 0 ? [[-22.4, -19, L3, L3 + 3]] : [[19, 22.4, L3, L3 + 3]]) : []); ROOM = 2.4; light(X(21), 8.7, -21, { fixture: 'ceiling', range: 14, color: '#ffc898' }); ROOM = 0;
    if (NEAR) { wallZ(Math.min(X(16.4), X(26)), Math.max(X(16.4), X(26)), G, 9, -16.4, -16, ORANGE, [s < 0 ? [-25.6, -22.6, G, G + 3] : [22.6, 25.6, G, G + 3], s < 0 ? [-19.4, -16.6, G, G + 3] : [16.6, 19.4, G, G + 3]]); capped(X(20), X(22), G, G + 3.2, -19.6, -19.2, ORANGE); }
    else box(X(19.4), X(22.6), G, G + 1.3, -18.4, -18, EDGE);
    // High: a start room beside control, over the lobby, with its own door at the climb's head.
    if (NEAR) { const a = Math.min(X(14.8), X(26)), b = Math.max(X(14.8), X(26)), up = NEAR === 2 ? 3.6 : 4.4; box(a, b, HS - 0.4, HS, -26, -16.4, FLOOR); box(a, b, HS + up, HS + up + 0.4, -26, -16.4, CON); box(a, b, HS, HS + up, -26.4, -26, BLUE); box(X(25.94), X(26), HS, HS + up, -26, -16.4, BLUE); capped(X(16.4), X(18.4), HS, HS + 1.95, -19.6, -19.2, BLUE); capped(X(21), X(23), HS, HS + 1.95, -19.6, -19.2, BLUE);
      if (NEAR === 2) { box(X(14.4), X(14.8), HS, HS + up, -26.4, -16, BLUE); box(X(16), X(26), HS - 0.4, HS, -16, -12.4, FLOOR); box(X(19), X(22.4), HS - 0.1, HS, -16.4, -16, [FLOOR[0], FLOOR[1]]); box(X(16), X(16.4), HS, C - 0.4, -16, -12.4, BLUE); }
      ROOM = 2.4; light(X(20.4), HS + up - 0.4, -22, { fixture: 'ceiling', color: '#ffc898' }); ROOM = 0; }
    // Floors at 8, 12, 16: gallery along the shaft, lane behind it with the flights' holes.
    const slab = (y: number, x0: number, x1: number, z0: number, z1: number) => box(X(x0 === 16 ? 16.1 : x0), X(x1), y - 0.35, y, z0, z1, FLOOR);
    slab(L1, 16, 22.3, -12, 16); slab(L1, 22.3, 26, -2, 16);
    // At 12 and 16 the holes lie at the shaft's edge: the middle flights climb there.
    for (const y of [L2, L3]) { if (y === L3 && QUICK > 1) { slab(y, 16, 19.75, -12, -8.8); slab(y, 16, 19.75, -6.2, 2); slab(y, 16, 17, -8.8, -6.2); slab(y, 19.4, 19.75, -8.8, -6.2); for (const [a, b, c, d] of [[16.75, 19.65, -9.05, -8.8], [16.75, 19.65, -6.2, -5.95], [16.75, 17, -8.8, -6.2], [19.4, 19.65, -8.8, -6.2]] as const) box(X(a), X(b), y - 0.08, y + 0.02, c, d, HAZ); } else slab(y, 16, 19.75, -12, 2); if (y === L2 && QUICK === 4) { slab(y, 19.75, 26, -12, -8.8); slab(y, 19.75, 26, -6.2, 16); slab(y, 19.75, 20.1, -8.8, -6.2); slab(y, 22.3, 26, -8.8, -6.2); } else slab(y, 19.75, 26, -12, 16); slab(y, 16, 19.75, 12, 16); }
    // Edges and parapets on the shaft; at 12 the bridge comes in.
    for (const y of [L1, L2, L3]) { parapet('z', -11.6, y === L1 ? 11.6 : 2, X(16), X(16.4), y, y === L2 ? [[-11.6, -9], [-4.6, -2]] : y === L1 ? (QUICK > 4 ? [[-11.6, -9.4], [-6.6, -4.6], [2, 4], [6.4, 8.6]] : [[-11.6, -9.4], [-4.6, -2.4], [-1, 2], [5.8, 8]]) : [[-11.6, -9.4], [-4.6, -2.4], [-1, 2]], EDGE, y === L2 ? [[-1.4, 1.4]] : [], 0.75); }
    box(X(16), X(16.12), L2 - 0.37, L2 + 0.01, 13.6, 16, TRIM); // the open edge at 12, over the south gallery
    box(X(16), X(16.4), L2 - 0.1, L2 + 0.012, -1.32, 1.32, HAZ); // the bridge's end
    // North end of the galleries at 8, 12 and 16.
    for (const y of [L1, L2, L3]) { box(X(16.4), X(26), y - 0.35, y, -12.4, -12, FLOOR); if (y > L1) { if (y !== L3 || NEAR !== 2) capped(X(16.8), X(22.3), y, y + 1.1, -12.4, -12, EDGE); } else capped(X(16.8), X(22.3), y, y + 1.1, -12.4, -12, EDGE); }
    // Four flights in the lane against the outer wall, their open side walled.
    const c = s < 0 ? [-25.9, -22.6] : [22.6, 25.9], open: 0 | 1 = s < 0 ? 1 : 0;
    flight('z', -12, -2, c[0]!, c[1]!, G, false, [open], EDGE, 4, [], { under: true }); const e = s < 0 ? [-19.7, -16.05] : [16.05, 19.7]; // Each side has one flight behind a head-high wall, the other behind a low one; the two sides the other way about.
    for (const y of [L1, L2]) flight('z', 2, 12, e[0]!, e[1]!, y, false, [0, 1], EDGE, 4, [...((y === L1) === (s > 0) ? [open] : []), ...(y === L2 ? [1 - open] : [])], { inset: open, under: true });
    capped(X(19.75), X(20.05), L3, L3 + 1.95, 1.2, 11.4, EDGE); capped(X(19.75), X(20.05), L2, L2 + 1.95, 8.6, 11.4, EDGE); flight('z', -2, -12, c[0]!, c[1]!, L3, false, [open], EDGE, 4, [], { under: true });
    // Cover at heads and feet: a screen beside each landing, and one on the gallery's way between two flights.
    for (const [x, y, z] of [[21.3, L1, 1.4], [20.6, L2, 13.2], [19.3, L2, -2.2], [20.6, L3, 13.2], [19.3, L3, -3.4]] as const) capped(X(x - 0.8), X(x + 0.8), y, y + 1.3, z - 0.2, z + 0.2, EDGE);
    for (const y of [L2, L3]) capped(X(22), X(23.6), y, y + 1.95, 6.9, 7.3, EDGE);
    // A return wall at the head of each open flight breaks the line up and down it.
    for (const y of [L2, L3]) capped(X(16), X(16.4), y - 0.2, y + 2.3, 12, 13.6, EDGE); capped(X(18.6), X(20.2), L1, L1 + 1.95, -8.4, -8, EDGE);
    capped(X(18.4), X(20.8), G, G + 1.3, -9.4, -9, EDGE); capped(X(18.4), X(20.8), G, G + 1.95, 9, 9.4, EDGE);
    // Tall screens on the shaft's edge: beside the last flight, and at each level where the way turns.
    capped(X(15.97), X(16.43), L3 + 1.1, C + 3, -11.6, -3.2, CON);
    if (QUICK < 5) box(X(15.97), X(16.43), L1 + 1.1, L2 - 0.75, -4.62, -0.98, CON);
    // Lamps up the climb.
    for (const [y, z] of [[G, -7], [L1, 7], [L2, 7], [L3, -7], [G, 10], [L2, -7], [L1, -7], [L3, 14]] as const) light(X(25.88), y + (y === L1 && z === 7 || y === L2 && z === 7 || y === L3 && z === -7 || y === G && z === -7 ? 3.4 : 2.7), z, { reach: 12, yaw: s < 0 ? Math.PI / 2 : -Math.PI / 2 });
  });
  group(`${name} hangar`, () => { const F = (z: number) => s < 0 ? z : -2 - z; const bx = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, st: S, mo: any = {}) => box(X(x0), X(x1), y0, y1, F(z0), F(z1), st, mo); const wl = (z: number) => F(z);
    // Floor with the tunnel stair's hole (x 35..45, z -12..-8 in the west; turned over in the east).
    bx(26, 50, G - 0.4, G, -8, 16, FLOOR); bx(26, 50, G - 0.4, G, -18, -12, FLOOR); bx(26, 35, G - 0.4, G, -12, -8, FLOOR); bx(45, 50, G - 0.4, G, -12, -8, FLOOR);
    // Walls: pale above, green to 1.4 m.
    const HI = 13; bx(26.2, 50.4, G + 1.4, HI, -18.4, -18, PALE); bx(26.2, 50.4, G, G + 1.4, -18.4, -18, GREEN); bx(26.2, 50.4, G + 1.4, HI, 16, 16.4, PALE); bx(26.2, 50.4, G, G + 1.4, 16, 16.4, GREEN); bx(50, 50.4, G + 1.4, HI, -18, 16, PALE); bx(50, 50.4, G, G + 1.4, -18, 16, GREEN);
    // The inner face to the climb: pale skin 5 cm over the shared wall, round its doors.
    const skin = (z0: number, z1: number, y0: number, y1: number, st: S) => box(X(26.4), X(26.46), y0, y1, z0, z1, st);
    for (const [a, b] of [[-18, -15.7], [-12.7, 3], [7, 16]] as const) { skin(a, b, G, G + 1.4, GREEN); skin(a, b, G + 1.4, L1 - 0.4, PALE); } for (const [a, b] of [[-15.7, -12.7], [3, 7]] as const) skin(a, b, G + 3, L1 - 0.4, PALE); for (const [a, b] of [[-18, -1.5], [1.5, 16]] as const) skin(a, b, L1, HI, PALE); skin(-1.5, 1.5, L1 + 2.8, HI, PALE);
    
    // Roof with five skylights in a row and deep beams between them.
    const sk = [27.4, 31.6, 35.8, 40, 44.2]; bx(26, 50.4, HI, HI + 0.4, -18.4, -9, CON); bx(26, 50.4, HI, HI + 0.4, 7, 16.4, CON); let at = 26; for (const a of sk) { bx(at, a, HI, HI + 0.4, -9, 7, CON); at = a + 2.6; bx(a, a + 2.6, HI + 0.2, HI + 0.3, -9, 7, ['core.pbr_steel', '#9fb4c4'], { glass: 'reinforced' }); for (const z of [-5, -1, 3]) bx(a, a + 2.6, HI + 0.1, HI + 0.2, z - 0.05, z + 0.05, STEEL); bx(a + 1.27, a + 1.33, HI + 0.1, HI + 0.2, -9, 7, STEEL); } bx(at, 50.4, HI, HI + 0.4, -9, 7, CON);
    for (const x of [30.4, 34.6, 38.8, 43]) bx(x + 0.1, x + 0.9, HI - 1.1, HI, -18, 16, CON);
    // Gallery at 8 along the inner wall on two broad piers.
    bx(26.4, 30.6, L1 - 0.5, L1, -18, 16, CON); bx(30.6, 30.9, L1 - 0.8, L1 + 0.25, -18, 12.4, EDGE); bx(30.58, 30.92, L1 + 0.25, L1 + 0.35, -18, 12.42, TRIM);
    { const za = F(-18), zb = F(12.4), z0 = Math.min(za, zb), z1 = Math.max(za, zb); rail('z', z0, z1, X(30.75), L1 + 0.02, 2.6); }
    for (const z of [-7, 4.6]) { bx(28.6, 31, G, L1 - 0.5, z - 1.2, z + 1.2, CON); for (const f of [-1, 1]) { const cz = z + f * 1.42; things.push({ id: id('block'), kind: 'block', position: [X(29.8), r(G + 0.02), r(F(cz))], size: [2.4, 3.46, 0.9], yaw: 0, material: CON[0], tint: CON[1], behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, pitch: r((s < 0 ? f : -f) * 0.24) }); } for (const q of [-1.05, 1.05]) bx(31, 31.06, G, G + 1.8, z + q - 0.15, z + q + 0.15, HAZ); }
    for (const z of [-15, -9.6, 9]) capped(X(28.8), X(30.2), L1, L1 + 1.2, F(z - 0.2), F(z + 0.2), EDGE); 
    // The hall stair up to the gallery against the far wall, solid sides, green foot, striped post.
    { const a = X(41), b = X(31), zz = [F(12.8), F(15.9)].sort((p, q) => p - q); flight('x', a, b, zz[0]!, zz[1]!, G, true, [s < 0 ? 0 : 1], PALE, 4, [], { foot: false }); bx(41, 41.5, G, G + 1.3, 12.4, 12.85, HAZ); bx(33, 41, G, G + 0.9, 12.38, 12.5, GREEN); bx(30.6, 31, L1 - 0.5, L1, 12.4, 16, CON); }
    // Tunnel stair, going down towards the shaft, walled on three sides.
    bx(35, 45, G, G + 1.05 - CAP, -12.35, -12, EDGE); bx(35, 45, G + 1.05 - CAP, G + 1.05, -12.35, -12, TRIM); bx(35, 45, G, G + 1.05 - CAP, -8, -7.65, EDGE); bx(35, 45, G + 1.05 - CAP, G + 1.05, -8, -7.65, TRIM); bx(34.65, 35, G, G + 1.05 - CAP, -12.35, -7.65, EDGE); bx(34.65, 35, G + 1.05 - CAP, G + 1.05, -12.35, -7.65, TRIM); bx(45, 45.35, G, G + 1.05, -12.35, -12, HAZ); bx(45, 45.35, G, G + 1.05, -8, -7.65, HAZ); 
    { const zz = [F(-11.7), F(-8.3)].sort((p, q) => p - q); flight('x', X(35), X(45), zz[0]!, zz[1]!, 0, false); bx(35, 45.4, 0, G - 0.4, -12.4, -11.7, WALL); bx(35, 45.4, 0, G - 0.4, -8.3, -7.6, WALL); bx(45, 45.4, 0, G - 0.4, -11.7, -8.3, WALL); bx(35, 45, G - 0.4, G, -12, -11.7, WALL); bx(35, 45, G - 0.4, G, -8.3, -8, WALL); }
    // Crane on the wall, reels, crates, shutter doors.
    bx(33, 47, L1 + 2.6, L1 + 3.2, -17.6, -16.9, YEL); bx(33, 47, L1 + 3.2, L1 + 3.35, -17.8, -16.7, STEEL); for (const x of [34, 40, 46]) bx(x - 0.15, x + 0.15, L1 + 2.2, L1 + 2.6, -18, -16.9, STEEL); bx(41.4, 42.6, L1 + 1.9, L1 + 2.6, -17.8, -16.7, YEL); bx(41.95, 42.05, L1 + 0.2, L1 + 1.9, -17.3, -17.2, STEEL); bx(41.75, 42.25, L1 - 0.35, L1 + 0.2, -17.4, -17.1, YEL);
    for (const x of [38.4, 40.8]) prop('kit.spool.cable', X(x), G, F(-15.4), 90, { scale: 1.4, variant: 1, tint: '#2f5687' });
    for (const z of [-6.2, 3.2]) vent(F(z), G + 2.3, X(50), s < 0 ? 1 : -1, 'z', 4.4, 1.3); light(X(49.88), G + 4.15, wl(-1.5), { yaw: s < 0 ? Math.PI / 2 : -Math.PI / 2 });
    prop('kit.crate.factory_long', X(45.5), G, F(3.5), 90, { tint: CRATE }); prop('kit.crate.factory', X(37.4), G, F(2.4), 0, { tint: CRATE }); prop('kit.crate.factory', X(37.4), G, F(-3.4), 90, { tint: CRATE }); prop('kit.crate.cargo_stack', X(47.6), G, F(10.6), 0, { tint: CRATE }); if (process.env.BEND === '0') { prop('kit.drum.steel', X(48.8), G, F(-16.6), 0); prop('kit.drum.steel', X(48), G, F(-17), 0); } // (There the valve stands now.)
    prop('kit.crate.framed', X(33), G, F(9), 0);
    capped(X(41.6), X(44.6), G, G + 1.2, F(6.8), F(7.2), EDGE); 
    light(X(37), 10.8, wl(-1), { fixture: 'none', color: '#e4e6ea', intensity: 1.59, range: 20 });
    // Lamps.
    for (const z of [-14, -4, 9]) light(X(26.55), G + 3.35, wl(z), { yaw: s < 0 ? -Math.PI / 2 : Math.PI / 2 }); for (const z of [-10, 10]) light(X(28.6), L1 - 0.6, wl(z), { fixture: 'ceiling', range: 11, intensity: 1.7 }); for (const x of [32, 44]) { light(X(x), 9.6, F(-17.88), { off: x === 44, yaw: s < 0 ? 0 : Math.PI, range: 14 }); light(X(x), 10.4, F(15.88), { off: x === 32, yaw: s < 0 ? Math.PI : 0, range: 14 }); } for (const z of [-11, 8]) light(X(49.88), 8.6, wl(z), { yaw: s < 0 ? Math.PI / 2 : -Math.PI / 2, range: 14 }); light(X(26.55), L1 + 3.1, wl(-1), { yaw: s < 0 ? -Math.PI / 2 : Math.PI / 2 });
  }); };
wing(-1); wing(1);
group('Bridge', () => { box(-16, 16, L2 - 0.18, L2, -1.4, 1.4, ['core.pbr_tread_plate', null]); for (const z of [-1.4, 1.4]) { box(-16, 16, L2 - 0.6, L2 - 0.1, z - 0.08, z + 0.08, STEEL); rail('x', -16, 16, z, L2, 2.7); } for (let x = -13.5; x < 16; x += 4.5) box(x - 0.08, x + 0.08, L2 - 0.5, L2 - 0.18, -1.3, 1.3, STEEL); });
group('Control (Tide)', () => {
  // Deck along the north side, blue parapet, and the climbs' heads.
  box(-22.3, 22.3, C - 0.4, C, -16, -12.1, FLOOR); for (const s of [-1, 1]) box(s * 22.3, s * 26, C - 0.4, C, -16, -12, FLOOR); box(-16, 16, C - 0.9, C - 0.4, -12.4, -12, EDGE); parapet('x', -22.3, 22.3, -12.4, -12, C, [[-22.3, -19.6], [-15.4, -12.4], [-7.4, -4.6], [4.6, 7.4], [12.4, 15.4], [19.6, 22.3]], BLUE, QUICK === 3 ? [[-19.4, -17], [17, 19.4]] : [], 0.4); 
  // Facade under it: bands, ribs, vents and pipes. (Nothing here that looks like a door: the wall is solid.)
  box(-16, 16, 9.4, C - 0.4, -12.9, -12.4, WALL); for (const y of [12.6, 16.4]) box(-15.6, 15.6, y, y + 0.7, -12.4, -11.9, EDGE); for (const x of [-10.4, 0, 10.4]) box(x - 0.5, x + 0.5, 9.9, C - 0.9, -12.4, -11.8, CON); for (const x of [-5.2, 5.2]) vent(x, 13.95, -12.4, 1, 'x', 6.4, 1.7); for (const x of [-10.4, 10.4]) light(x, 15, -11.68, { intensity: 1.35 });
  // Two red pipes, one over the other, from rib to rib (five lengths of 1.88 m each half).
  for (const s of [-1, 1]) for (const y of [10.55, 11.6]) { barrel(s * 0.5, s * 9.9, y, -12, 0.3, 16); for (const i of [0, 1, 2, 3]) { const x = s * (0.56 + 3.093 * i); barrel(x - 0.06, x + 0.06, y, -12, 0.375, 8); } }
  // Control room: front with a slanted window, two doors, the 05.
  wallZ(-26, 26, C, TOP, -16.4, -16, BLUE, [[-13.6, -10.8, C, C + 2.9], [10.8, 13.6, C, C + 2.9], ...(NEAR === 1 ? [[-22.6, -19.6, C, C + 2.9], [19.6, 22.6, C, C + 2.9]] : []), [-10.2, 6, C + 1, C + 4.1]]);
  const a = 0.26; for (let i = 0; i < 6; i++) things.push({ id: id('block'), kind: 'block', position: [r(-10.2 + 1.35 + i * 2.7), C + 1.02, -15.82], size: [2.6, 3.16, 0.08], yaw: 0, material: 'core.pbr_steel', tint: '#6e5430', behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, glass: 'reinforced', pitch: a });
  for (let i = 0; i <= 6; i++) things.push({ id: id('block'), kind: 'block', position: [r(-10.2 + i * 2.7), C + 1, -15.78], size: [0.14, 3.2, 0.16], yaw: 0, material: STEEL[0], tint: STEEL[1], behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, pitch: a });
  box(-10.4, 6.2, C + 0.8, C + 1.02, -16.1, -15.4, BLUE); box(-10.4, 6.2, C + 4.1, C + 4.3, -16.1, -15, BLUE); number('05', 10, C + 2.85, -16, 2.1); box(-10, 5.8, C + 2.3, C + 3.8, -25.95, -25.8, ['core.lamp_glow', '#d9a868']);
  box(-14.4, 14.4, C - 0.4, C, -26, -16, FLOOR); box(-14.4, 14.4, C + 4.4, C + 4.8, -26, -16.4, CON); box(-14.8, 14.8, C, C + 4.8, -26.4, -26, BLUE); for (const s of [-1, 1]) { wallX(-26, -16.4, C, C + 4.8, Math.min(s * 14.4, s * 14.8), Math.max(s * 14.4, s * 14.8), BLUE, NEAR === 1 ? [[-20.4, -17.6, C, C + 2.9]] : []); box(s * 9.6, s * 10, C, C + 3, -19.6, -16.4, BLUE); box(s * 10, s * 12, C, C + 3, -20, -19.6, BLUE); light(s * 12.2, C + 3.4, -15.88);
    // The real ways in, to be read from across the hall: a pale frame, a lit strip under its head.
    for (const [a, b, y0, y1] of [[10.5, 10.8, C, C + 3.15], [13.6, 13.9, C, C + 3.15], [10.8, 13.6, C + 2.9, C + 3.15]] as const) box(s * a, s * b, y0, y1, -16, -15.88, WHITE); box(s * 10.9, s * 13.5, C + 2.78, C + 2.9, -16.3, -16.1, ['core.lamp_glow', '#ffd9a0']); ROOM = 2.4; light(s * 8.5, C + 4, -21.4, { fixture: 'ceiling', range: 13, color: '#ffc898' }); }
  light(0, C + 4, -21, { fixture: 'ceiling', range: 13, color: '#ffc898' }); ROOM = 0;
  for (const x of [-7, -4.4, -1.8, 0.8]) prop('kit.console.panel', x, C, -17.4, 180); for (const x of [-8, -5.4, -2.8, -0.2, 2.4, 5, 7.6]) prop('kit.console.panel', x, C, -25.3, 0); prop('kit.table.desk', 2.6, C, -21.6, 0); prop('kit.seat.office', 2.6, C, -20.4, 180);
  
});
group('Roof', () => {
  // Daylight under the skylights: cool lamps without a fixture.
  /* one wide lamp each, not four and two: every lamp in the frustum costs each pixel it might reach */ light(0, 22.5, 0.5, { fixture: 'none', color: '#d6e2f4', intensity: 1.91, range: 30 }); light(0, 10, 2, { fixture: 'none', color: '#e6e8ea', intensity: 0.773, range: 24 }); for (const s of [-1, 1]) light(s * 20.5, 23.5, 0, { fixture: 'none', color: '#d6e2f4', intensity: DAY, range: 16 });
  // Six long skylights between deep beams, and walls round the top.
  const Z0 = -26.4, Z1 = 16.4; box(-26.4, 26.4, TOP, TOP + 0.4, Z0, -11, CON); box(-26.4, 26.4, TOP, TOP + 0.4, 11, Z1, CON); let at = -26.4; const a0 = [-22, -14.4, -6.8, 0.8, 8.4, 16]; for (const a of a0) { box(at, a, TOP, TOP + 0.4, -11, 11, CON); box(a, a + 6 - 0.4, TOP + 0.2, TOP + 0.3, -11, 11, ['core.pbr_steel', '#9fb4c4'], { glass: 'reinforced' }); at = a + 5.6; for (const z of [-7.4, -3.7, 0, 3.7, 7.4]) box(a, at, TOP + 0.08, TOP + 0.2, z - 0.06, z + 0.06, STEEL); for (const f of [1.87, 3.73]) box(a + f - 0.05, a + f + 0.05, TOP + 0.08, TOP + 0.2, -11, 11, STEEL); } box(at, 26.4, TOP, TOP + 0.4, -11, 11, CON);
  /* tunnel fills */ for (const [x, z] of [[-22, -10], [22, 8]] as const) light(x, 1, z, { fixture: 'none', color: '#ffe6cc', intensity: 0.955, range: 13 });
  for (const x of [-23.2, -15.4, -7.8, -0.2, 7.4, 15, 22.8]) box(x - 0.5, x + 0.5, TOP - 1.7, TOP, -16, 16, CON);
});
group('Floor joints', () => { const J: S = ['core.pbr_steel', '#5c5a56']; for (const x of [-10.4, -5.2, 0, 5.2, 10.4]) box(x - 0.025, x + 0.025, G - 0.08, G + 0.012, x ? -5.9 : -11.4, 15.9, J); for (const z of [-4, 1.5, 7, 12]) box(-15.4, 15.4, G - 0.08, G + 0.016, z - 0.025, z + 0.025, J);
  for (const s of [-1, 1]) { for (const x of [31.4, 37.6, 43.8]) box(s * x - 0.03, s * x + 0.03, G - 0.08, G + 0.012, s < 0 ? -7.5 : -17.9, s < 0 ? 15.9 : 5.5, J); for (const z of [-3, 3, 9]) box(s * 31.3, s * 49.9, G - 0.08, G + 0.016, (s < 0 ? z : -2 - z) - 0.03, (s < 0 ? z : -2 - z) + 0.03, J); } });
group('Tunnel', () => {
  box(-46, 0, -0.4, 0, -13, 11, FLOOR); box(0, 46, -0.4, 0, -13, 11, FLOOR); const H = G - 0.4;
  // West run (z -12..-8), middle room, east run (z 6..10); green to 1.4 m.
  const w = (x0: number, x1: number, z0: number, z1: number) => { box(x0, x1, 1.4, H, z0, z1, CON); box(x0, x1, 0, 1.4, z0, z1, GREEN); };
  w(-35, -9, -12.7, -12.3); w(-35, -9, -7.7, -7.3); w(9, 35, 5.3, 5.7); w(9, 35, 10.3, 10.7);
  w(-9, 9, -12.7, -12.3); w(-9, 9, 10.3, 10.7); w(-9.4, -9, -7.3, 10.7); w(9, 9.4, -12.7, 5.3); w(-35.4, -35, -12.7, -11.7); w(-35.4, -35, -8.3, -7.3); w(35, 35.4, 5.3, 6.3); w(35, 35.4, 9.7, 10.7);
  // Cover: two piers in the middle room, a buttress each way along the runs.
  for (const s of [-1, 1]) { box(s * 3.4 - 0.9, s * 3.4 + 0.9, 0, H, s * -3.2 - 1 - 1, s * -3.2 + 1 - 1, CON); }
  for (const x of [-28, -18]) box(x - 0.6, x + 0.6, 0, H, x === -28 ? -12.3 : -9, x === -28 ? -11 : -7.7, CON); for (const x of [28, 18]) box(x - 0.6, x + 0.6, 0, H, x === 28 ? 9 : 5.7, x === 28 ? 10.3 : 7, CON);
  for (const x of [-32, -18]) light(x, 2.7, -12.18, { range: 11, intensity: 1.7 }); for (const x of [32, 18]) light(x, 2.7, 10.18, { yaw: Math.PI, range: 11, intensity: 1.7 }); light(0, 3.4, 7, { fixture: 'ceiling', range: 12 }); light(0, 0.9, -5, { fixture: 'none', color: '#ffe6cc', intensity: 0.955, range: 13 }); 
});
const BEND = process.env.BEND !== '0';
if (BEND) group('Hangar pipes', () => { for (const s of [-1, 1]) { const z = (v: number) => (s < 0 ? v : -2 - v); prop('kit.pipe.valve', s * 49.2, G, s < 0 ? -16.8125 : 14.8125, s < 0 ? 0 : 180, { variant: 2, unbreakable: true }); prop('kit.pipebend.level', s * 47.4, G, z(-17), s < 0 ? -90 : 90, { variant: 4 }); } });
/** A round pipe from eight plain blocks through one another (sixteen sides), for a game without the pipe pieces: along y from its foot, or level along x or z. */
const round = (axis: 'x' | 'y' | 'z', x: number, y: number, z: number, a: number, b: number, rad: number, st: S = RED) => { const w = rad * Math.tan(Math.PI / 16), L = b - a; for (let k = 0; k < 8; k++) { const q = (k * Math.PI) / 8;
  const put = (px: number, cy: number, pz: number, size: number[], turn: any) => things.push({ id: id('block'), kind: 'block', position: [r(px), r(cy - size[1]! / 2), r(pz)], size: size.map((v) => r(v)), yaw: 0, material: st[0], tint: st[1], behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, ...turn });
  if (axis === 'y') { put(x, (a + b) / 2, z, [2 * rad, L, 2 * w], { yaw: r(q) }); continue; }
  // A block tilts 45 degrees at most: the steeper ones are the upright block tilted the rest of the way.
  const up = q > Math.PI / 4 + 0.01 && q < (3 * Math.PI) / 4 + 0.01, t = up ? q - Math.PI / 2 : q > Math.PI / 2 ? q - Math.PI : q, [h, d] = up ? [2 * rad, 2 * w] : [2 * w, 2 * rad];
  // Lying at 22.5 degrees and wide enough to walk on, MapMaker reads a slab as a ramp: only its two outer edges show, so it is two strips under 0.8 m.
  const lying = Math.abs(t) > 0.01 && Math.abs(t) < 0.7 && !up, n = lying ? Math.min(0.78, rad) : d, offs = lying ? [rad - n / 2, n / 2 - rad] : [0];
  for (const o of offs) { const dy = o * Math.sin(t), dh = o * Math.cos(t);
    if (axis === 'x') put((a + b) / 2, y + dy, z + dh, [L, h, n], { pitch: r(t) }); else put(x + dh, y + dy, (a + b) / 2, [n, h, L], { roll: r(t) }); } } };
// The tunnel's long pipe: down to the floor at its east end, on saddles along the wall, into a buttress in the west run.
group('Tunnel pipe', () => { const z = -11.45, lens = [4, 0, -4, -8, -12];
  if (BEND) { prop('kit.pipebend.floor', 7, 0, z, 180, { variant: 1, tint: PIPE }); for (const x of lens) prop('kit.pipebend.straight', x, 0.4, z, 0, { variant: 1, tint: PIPE }); prop('kit.pipebend.stand', 3.1, 0, -10.2, 0, { variant: 1, tint: PIPE }); }
  else { round('x', 0, 1.2, z, -14, 7.2, 0.64); round('y', 7.2, 0, z, 0.16, 1.84, 0.64); round('y', 7.2, 0, z, 0, 0.16, 0.8); for (const x of [6, 2, -2, -6, -10]) round('x', 0, 1.2, z, x - 0.16, x + 0.16, 0.8); }
  for (const x of [4, 0, -4, -8, -12]) box(x - 0.3, x + 0.3, 0, 0.55, z - 0.55, z + 0.55, PALE);
  box(-15.4, -14, 0, G - 0.4, -12.3, -10.45, CON); box(-15.45, -15.4, 0, 1.4, -10.65, -10.45, HAZ); box(-14, -13.95, 0, 1.4, -10.65, -10.45, HAZ);
  for (const x of [-5.5, 1.5]) light(x, 2.85, -12.18); });
group('Pump pipes', () => { for (const s of [-1, 1]) { if (BEND) { prop('kit.pipebend.floor', s * 11.5, G + 0.1, -9.4, 90, { scale: 2.6, variant: 1, tint: PIPE }); prop('kit.pipebend.stand', s * 8.2, G, -8.4, 0, { scale: 1.6, variant: 1, tint: PIPE }); }
  else { const x = s * 11.5, cy = G + 3.22; round('y', x, 0, -8.88, G + 0.52, cy + 1.66, 1.66); round('y', x, 0, -8.88, G + 0.1, G + 0.52, 2.08); round('y', x, 0, -8.88, cy + 1.66, cy + 1.86, 1.2); round('z', x, cy, 0, -11.6, -8.88, 1.66); round('z', x, cy, 0, -12, -11.58, 2); }
  box(s * 9.2, s * 13.8, G, G + 0.1, -12, -6.3, STEEL); for (const [a, b, c, d] of [[8.9, 14.1, -6.3, -6], [8.9, 9.2, -12, -6.3], [13.8, 14.1, -12, -6.3]] as const) box(s * a, s * b, G, G + 0.1, c, d, HAZ); } });
// ---- The start rooms' things: lockers and a bench at the back, the level's number and a caged lamp by the doors
if (NEAR === 2) for (const s of [-1, 1]) group(`${s < 0 ? 'West' : 'East'} start rooms`, () => { for (const [y, t, nx, ny, lx] of [[G, '01', 21, G + 1.3, 24.1], [HS, '05', 16.9, HS + 2.2, 24.2]] as const) {
  box(s * 22.4, s * 25.4, y, y + 1.95, -26, -25.5, DOOR); for (let i = 1; i < 6; i++) box(s * (22.4 + i * 0.5) - 0.025, s * (22.4 + i * 0.5) + 0.025, y + 0.1, y + 1.85, -25.5, -25.45, STEEL); box(s * 22.4, s * 25.4, y + 1.95, y + 2.05, -26, -25.42, STEEL);
  prop('kit.seat.bench', s * 18, y, -25.4, 0); number(t, s * nx - 0.7, ny, t === '01' ? -19.6 : -16.4, 1, -1); light(s * lx, y + 3.25, -16.52, { yaw: Math.PI, off: true }); } });
// ---- Starts, pickups, hill
const spawns: any[] = []; const sp = (x: number, y: number, z: number, deg: number, faction: string | null = null) => spawns.push({ id: id('spawn'), position: [x, y, z], kind: 'spawn', yaw: r(deg * Math.PI / 180), faction });
const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z) * 180 / Math.PI;
if (NEAR) for (const s of [-1, 1]) for (const [x, z] of [[17.6, -23.4], [21, -24.2], [24.4, -23.4]] as const) { sp(s * x, G, z, face(s * x, z, s * 24.1, -16), 'embers'); sp(s * x, HS, z + 0.4, face(s * x, z + 0.4, s * (HS > 16 ? (x < 20 ? 18 : 24) : 20.7), -16), 'tide'); }
else for (const x of [-11, -6.5, -2, 2, 6.5, 11]) { const s = Math.sign(x), hx = x - s * 2.6; sp(x, G, -21.6, QUICK ? face(x, -21.6, s * 14.6, -14.5) : s * 90, 'embers'); sp(hx, C, -23.6, QUICK ? face(hx, -23.6, s * 12.2, -16) : s * 90, 'tide'); }
for (const [x, y, z, d] of [[-46, G, -4, 90], [-34, G, 6, 90], [-48, G, 13, 90], [46, G, 2, -90], [34, G, -8, -90], [48, G, -15, -90], [-28.4, L1, -12, 0], [28.4, L1, 10, 180], [-20, L1, -9.5, 0], [20, L1, 10.5, 180], [-23.4, L2, 9.5, 180], [20, L2, QUICK > 1 ? -4.4 : -8, 0], [-19.5, L3, -8, 0], [23.4, L3, 9.5, 180], [0, 0, -8, 0], [6, 0, 8, -90], [-20, 0, -10, 90], [22, 0, 8, -90], [-9, L1, 14, 90], [9, L3, 14, -90], [-14.6, C, -14, 90], [14.6, C, -14, -90], [-9, G, -20, -30], [9, G, -20, 30]] as const) sp(x, y, z, d);
const old = keep.get('pickup')!; const pick: any[] = []; const P = (item: string, x: number, y: number, z: number) => { const from = old.find((e) => e.item === `core.${item}`); if (!from) throw new Error(item); pick.push({ ...from, id: id('pickup'), position: [x, y, z] }); };
for (const [i, x, y, z] of [['weapon_smg', -21, G, 11.5], ['weapon_shotgun', 21, G, 11.5], ['weapon_rifle', -28.6, L1, 5], ['weapon_burst_rifle', 28.6, L1, -7], ['weapon_rockets', 0, 0, -1], ['weapon_auto_shotgun', 46, G, 5], ['weapon_marksman', 0, L3, 14.4], ['weapon_smg', -44, G, -6], ['health_large', -5, L3, 14.4], ['armor_large', 0, L1, 14.4], ['armor_small', -23.4, L3, 9.6], ['armor_small', 23.4, L3, 9.6], ['health_small', -20, L2, -9.6], ['health_small', 20, L2, -9.6], ['health_small', -46, G, 6], ['health_small', 46, G, -8], ['health_small', -22, 0, -10], ['health_small', 22, 0, 8], ['grenades', -20, L1, 13.6], ['grenades', 20, L1, 13.6], ['ammo_rifle', -43.5, G, -16], ['ammo_rifle', 43.5, G, 14], ['ammo_shells', 21, L1, -9.6], ['ammo_light', -21, L1, -9.6], ['ammo_explosive', 6, 0, 0], ['ammo', -10, L3, 13.7], ['ammo', 10, L1, 13.7], ['ammo_sniper', 12.2, L3, 14.4], ['ammo', 0, G, 14.2], ['ammo_rifle', -8, C, -14], ['ammo_light', 8, C, -14]] as const) P(i, x, y, z);
const h = keep.get('hill')!; const hills = ([[0, L2, 0], [28.4, L1, -4], [-28.4, L1, 2]] as const).map((p, i) => ({ ...h[i], id: id('hill'), position: [...p], radius: 5 }));
// Where two blocks' faces lie in one plane with different looks, the smaller block steps back 1 cm there (MapMaker's Overlaps check).
const flat = (e: any) => !e.pitch && !e.roll && !e.yaw, vol = (e: any) => e.size[0] * e.size[1] * e.size[2];
for (let round = 0; round < 12; round++) {
  const all = groups.flatMap(([, l]) => l), by = new Map(all.map((e: any) => [e.id, e])), spots = coplanarSpots({ ...m.doc, entities: structuredClone(all) } as any) /* (copies: it remembers what it found for an object) */, done = new Set<string>(); let moved = 0;
  for (const s of spots) {
    const k = s.normal.findIndex((v: number) => Math.abs(v) > 0.99); if (k < 0) continue; const sg = Math.sign(s.normal[k]!);
    const e = s.ids.map((i) => by.get(i)).filter((x: any) => x?.size && flat(x) && x.size[k] >= (k === 1 ? 0.11 : 0.06)).sort((p: any, q: any) => vol(p) - vol(q))[0]; if (!e || done.has(e.id + k + sg)) continue;
    done.add(e.id + k + sg); moved++;
    // (A foot goes 1 cm down into the floor: raised, it would leave a slit.)
    if (k === 1 && sg < 0) { e.size[1] = r(e.size[1] + 0.01); e.position[1] = r(e.position[1] - 0.01); continue; }
    e.size[k] = r(e.size[k] - 0.01); if (k !== 1) e.position[k] = r(e.position[k] - sg * 0.005);
  }
  console.log('overlaps', spots.length, 'moved', moved); if (!moved) break;
}
for (const [name, list] of groups) { run(name, { kind: 'addEntities', entities: list }); const g = groupCommand(m.doc, { tiles: [], setPieces: [], entities: list.map((e: any) => e.id) } as any, name); if ('error' in g) console.log('group', name, g.error); else run('Group', g.command); }
run('Starts', { kind: 'addEntities', entities: spawns }); run('Pickups', { kind: 'addEntities', entities: [...pick, ...hills] });
run('Bounds', { kind: 'setBounds', before: m.doc.bounds, after: { ...m.doc.bounds, min: [-54, -30], max: [54, 20] } }); m.setTimeOfDay(Number(process.env.HOUR ?? 9.25)); m.setDayCycle(0);
if (process.env.PLAY4) run('Map properties', { kind: 'setMetadata', before: { id: m.doc.metadata.id, name: m.doc.metadata.name }, after: { id: 'map_anx4pw7k2m', name: 'The Annex — Pump Works 4' } });
run('Change mode', { kind: 'setMetadata', before: { supportedModes: m.doc.metadata.supportedModes }, after: { supportedModes: ['core.tdm', 'core.deathmatch', 'core.koth'] } });
run('Backdrop', { kind: 'setBackdrop', before: m.doc.backdrop, after: { ...m.doc.backdrop, sky: process.env.SKY ?? 'clear' } });
const text = m.exportJson(); writeFileSync(out!, text); const l: any = loadMap(text); const c: any = {}; for (const e of m.doc.entities) c[e.kind] = (c[e.kind] ?? 0) + 1;
console.log(l.ok ? 'opens' : 'REFUSED', JSON.stringify(c), text.length, 'bytes'); for (const i of (l.issues ?? []).slice(0, 25)) console.log(i.severity, i.code, i.message.slice(0, 200));
