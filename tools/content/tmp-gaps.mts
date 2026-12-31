/**
 * An old piece against the one that is to take its place, by the game's own rules: the ground it takes, the bots' ground round it, what bots see
 * past, what shots strike and what stops a round. Reads only; nothing in the game uses it. Run it for every pair before an old id points at a new
 * piece (docs/CONTENT_PIPELINE.md, "Aliases"); the first 77 pairs are in docs/coordination/2026-12-23-replaced-pieces.md.
 *
 *   node --experimental-transform-types --no-warnings tools/content/compare-pieces.mts prop.bench kit.seat.bench [another pair …]
 *   … kit.table.dining#1       a variant (from 0); kit.table.dining#1@0.9 the same at 0.9 of its size
 *   … --pairs <file.json>      pairs from a file, written as an alias is: [{ "from": "prop.table", "model": "kit.table.dining", "variant": 1, "scale": 1 }]
 *   … --replaced               every piece of the two old packs that ours takes the place of already (about 3 minutes)
 *   … --table                  print the table for a page (Markdown) as well
 *   … --out <file.json>        write every number, to compare two runs
 *
 * How it measures. People: where somebody standing can't be (0.4 m round, 1.8 m tall, steps up to 0.3 m) and how high they stand, on a 5 cm grid.
 * Bots' ground: the navmesh of a bare floor with the piece in the middle, on a 20 cm grid. Rays come from 16 sides, level and 12 degrees down, 4 cm
 * apart, through the match's own physics: bots' sight (bars and mesh let it through), and shots, which strike the drawn triangles inside a piece's
 * boxes and go on behind it when the material lets them. (The grids lie a millimetre off round numbers: a ray that runs exactly along the top of a
 * box 0.9 m high would be a matter of rounding.)
 *
 * LIMITS are flags for whoever approves a swap, not a verdict (GPT, December 2026): a piece over one needs a word of reason beside it, and the ways
 * round it, its material and its cover are looked at all the same.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  KIT_ALIASES, LEGACY_PACK_PROPS, MAX_PENETRATIONS, PLAYER, PhysicsWorld, PropShotShapes, SURFACE_TYPES, buildMapGeometry, builtInSetPieces, envHalfSize, environmentNavTriangles, environmentShapes, getKitFamily, getProp,
  initPhysics, newMapDocument, penetrate, propMaterial,
} from '../../packages/shared/src/index.ts';
import { NavWorld, initNavigation } from '../../packages/shared/src/nav/index.ts';
import type { BallisticMaterial, EnvWorldShape, MapDocument, PropEntity, Vec3, WorldBox } from '../../packages/shared/src/index.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** A piece as it would stand on a map: its id, which variant (none: its first), at which scale. */
export interface Piece {
  id: string;
  variant?: number;
  scale?: number;
}
export interface Pair {
  from: Piece;
  to: Piece;
}

/** Above these a pair needs a word of reason (docs/coordination/2026-12-23-replaced-pieces.md, "What it means for the next families"). */
export const LIMITS = {
  /** m² of ground freed or taken, for people and for bots. */
  ground: 0.1,
  /** % of the shots that struck the old piece and fly past the new one: over all sides, and from the worst side. */
  shotsLost: 10,
  shotsLostWorst: 25,
  /** m² of openings 12 cm across or more that weren't there. */
  gaps: 0,
  /** % more or less of the area that stops a rifle's round (0.01 m² and less is rounding). */
  rifle: 15,
} as const;

/** The strength of a round (energy): a submachine gun, a rifle, a precision rifle (content/weaponFamilies.generated.ts). */
export const ROUNDS = [400, 1200, 3000] as const;
/** A piece longer than this on a side can open or close a way: its maps are looked at too. */
const WIDER_THAN_A_CRATE = 1.2;
const STEP = 0.04;
/** What keeps rays and probes off the very faces of boxes, which lie at round numbers. */
const OFF = 0.0011;
const SIDES = 16;
const DOWN = -0.21;

type Was<T> = readonly [was: T, now: T];
export interface Row {
  from: string;
  to: string;
  variant: number;
  scale: number;
  size: Was<readonly number[]>;
  /** Boxes and shapes it collides as, and triangles a shot can strike. */
  boxes: Was<number>;
  tris: Was<number>;
  mat: Was<string>;
  /** Bots see through it (bars, mesh). */
  lattice: Was<boolean>;
  /** Nothing collides with either: nothing to measure. */
  none?: true;
  body?: { was: number; now: number; freed: number; taken: number; topCells: number; topMax: number };
  nav?: { lost: number; gain: number };
  sight?: { lost: number; gain: number };
  shot?: { lost: number; gain: number; worst: number; worstDir: number; gaps: number; areaWas: number; areaNow: number };
  stop?: { round: number; was: number; now: number }[];
}

const V = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const to3 = (v: number) => Math.round(v * 1000) / 1000;

/** One piece alone in the match's physics, standing at the middle of nothing. */
class Placed {
  readonly boxes: readonly WorldBox[];
  readonly shapes: readonly EnvWorldShape[];
  readonly size: readonly number[];
  readonly tris: number;
  readonly mat: string;
  readonly lattice: boolean;
  private readonly physics: PhysicsWorld;
  private readonly shots: PropShotShapes;

  constructor(readonly piece: Piece) {
    const def = getProp(piece.id);
    if (!def) throw new Error(`there is no piece "${piece.id}" (an id as a map has it: prop.bench, kit.seat.bench, env.rock.outcrop)`);
    const scale = piece.scale ?? 1;
    const e: PropEntity = { id: 'piece', kind: 'prop', model: piece.id, position: [0, 0, 0], yaw: 0, scale, solid: true, tint: null, unbreakable: true, ...(piece.variant === undefined ? {} : { variant: piece.variant }) };
    const bare = newMapDocument('One piece');
    const map: MapDocument = { ...bare, classicStructure: { ...bare.classicStructure, tiles: [] }, entities: [e], terrain: null };
    this.boxes = buildMapGeometry(map).filter((b) => b.sourceId === 'piece');
    this.shapes = environmentShapes(map);
    this.physics = new PhysicsWorld(this.boxes, null, this.shapes);
    this.shots = PropShotShapes.build(map, (file) => new Uint8Array(readFileSync(join(ROOT, 'packages/client/public', file))));
    if (this.shots.missing.length) throw new Error(`the model of ${piece.id} can't be read: ${this.shots.missing.join(', ')}`);
    this.physics.usePropShots(this.shots, map);
    this.size = envHalfSize(e)?.map((v) => v * 2) ?? def.size.map((v) => v * scale);
    this.tris = this.shots.triangles;
    this.mat = this.shapes.length ? [...new Set(this.shapes.map((s) => SURFACE_TYPES[s.surface].ballistic))].join(', ') : propMaterial(piece.id);
    this.lattice = this.boxes.length > 0 && this.boxes.every((b) => b.lattice);
  }

  get collides(): boolean {
    return this.boxes.length + this.shapes.length > 0;
  }

  /** Somebody standing with their feet's middle at x, z is in its way (an upright cylinder from a step's height up). */
  blocks(x: number, z: number): boolean {
    for (const b of this.boxes) {
      if (b.max[1] <= PLAYER.maxStepHeight || b.min[1] >= PLAYER.height) continue;
      let dx = x - (b.min[0] + b.max[0]) / 2;
      let dz = z - (b.min[2] + b.max[2]) / 2;
      if (b.yaw) [dx, dz] = [dx * Math.cos(b.yaw) - dz * Math.sin(b.yaw), dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw)];
      const ex = Math.max(0, Math.abs(dx) - (b.max[0] - b.min[0]) / 2);
      const ez = Math.max(0, Math.abs(dz) - (b.max[2] - b.min[2]) / 2);
      if (ex * ex + ez * ez < PLAYER.radius ** 2 - 1e-6) return true;
    }
    // (A rock, a trunk or a log collides as its own rounded shapes. headroom takes 3 cm off the radius it is given.)
    return this.shapes.length > 0 && !this.physics.headroom(V(x, PLAYER.maxStepHeight, z), PLAYER.height - PLAYER.maxStepHeight, PLAYER.radius + 0.03);
  }

  /** How high somebody stands at x, z (0: on the floor). */
  top(x: number, z: number): number {
    const from = this.size[1]! + 1;
    const d = this.physics.moveRay(V(x, from, z), V(0, -1, 0), from);
    return d === null ? 0 : from - d;
  }

  hides(o: Vec3, u: Vec3, max: number): boolean {
    return !this.physics.lineOfSight(o, V(o.x + u.x * max, o.y + u.y * max, o.z + u.z * max));
  }

  /** A shot along `u`: null when it flies past, else which of ROUNDS the piece stops. A round goes through as the match lets it (Match.exitPoint, gunplay's penetrate). */
  stops(o: Vec3, u: Vec3, max: number): boolean[] | null {
    const back = V(-u.x, -u.y, -u.z);
    const energy: (number | null)[] = [...ROUNDS];
    const stopped = ROUNDS.map(() => false);
    let at = o;
    let left = max;
    for (let k = 0; k <= MAX_PENETRATIONS; k++) {
      const hit = this.physics.raycastHit(at, u, left);
      if (!hit) return k ? stopped : null;
      const env = this.physics.shapeAt(hit.handle);
      const mat: BallisticMaterial = env ? SURFACE_TYPES[env.surface].ballistic : propMaterial(this.piece.id);
      const p = V(at.x + u.x * hit.dist, at.y + u.y * hit.dist, at.z + u.z * hit.dist);
      const probe = V(p.x + u.x * 1.2, p.y + u.y * 1.2, p.z + u.z * 1.2);
      const out = k < MAX_PENETRATIONS ? this.physics.raycastHitFromInside(probe, back, 1.2 - 0.005) : null;
      const thick = out && out.dist > 0.001 ? 1.2 - out.dist : null;
      energy.forEach((e, i) => {
        if (e === null) return;
        energy[i] = thick === null ? null : penetrate(e, mat, thick);
        if (energy[i] === null) stopped[i] = true;
      });
      if (thick === null || energy.every((e) => e === null)) return stopped;
      at = V(p.x + u.x * (thick + 0.01), p.y + u.y * (thick + 0.01), p.z + u.z * (thick + 0.01));
      left -= hit.dist + thick + 0.01;
      if (left <= 0) return stopped;
    }
    return stopped;
  }

  /** The points of a 20 cm grid round it that bots can stand on, on a bare floor `half` metres to a side. */
  ground(w: number, d: number, half: number): Set<string> {
    const floor: WorldBox = { min: [-half, -0.5, -half], max: [half, 0, half], kind: 'floor', sourceId: 'floor' };
    const nav = NavWorld.build([floor, ...this.boxes], environmentNavTriangles(this.shapes));
    const on = new Set<string>();
    for (let x = -3.9 - w / 2; x <= 3.9 + w / 2; x += 0.2)
      for (let z = -3.9 - d / 2; z <= 3.9 + d / 2; z += 0.2) {
        const c = nav.closestPoint(V(x, 0, z), V(0.03, 0.25, 0.03));
        if (c && Math.hypot(c.x - x, c.z - z) < 0.04) on.add(`${x.toFixed(1)},${z.toFixed(1)}`);
      }
    nav.destroy();
    return on;
  }

  free(): void {
    this.physics.free();
    this.shots.free();
  }
}

let ready: Promise<unknown> | undefined;
/** Measure one pair. */
export async function comparePieces({ from, to }: Pair): Promise<Row> {
  await (ready ??= Promise.all([initPhysics(), initNavigation()]));
  const was = new Placed(from);
  const now = new Placed(to);
  try {
    const row: Row = {
      from: from.id,
      to: to.id,
      variant: to.variant ?? 0,
      scale: to.scale ?? 1,
      size: [was.size, now.size],
      boxes: [was.boxes.length + was.shapes.length, now.boxes.length + now.shapes.length],
      tris: [was.tris, now.tris],
      mat: [was.mat, now.mat],
      lattice: [was.lattice, now.lattice],
    };
    if (!was.collides && !now.collides) return { ...row, none: true };
    // Over the larger of the two, both ways.
    const [w, h, d] = [0, 1, 2].map((k) => Math.max(was.size[k]!, now.size[k]!)) as [number, number, number];
    return { ...row, body: people(was, now, w, d), nav: botsGround(was, now, w, d), ...rays(was, now, w, h, d) };
  } finally {
    was.free();
    now.free();
  }
}

function people(was: Placed, now: Placed, w: number, d: number): Row['body'] {
  const n = { was: 0, now: 0, freed: 0, taken: 0, topCells: 0 };
  let topMax = 0;
  for (let x = -w / 2 - 0.45; x <= w / 2 + 0.45; x += 0.05)
    for (let z = -d / 2 - 0.45; z <= d / 2 + 0.45; z += 0.05) {
      const [a, b] = [was.blocks(x, z), now.blocks(x, z)];
      if (a) n.was++;
      if (b) n.now++;
      if (a && !b) n.freed++;
      if (b && !a) n.taken++;
      const higher = Math.abs(was.top(x + OFF, z + OFF) - now.top(x + OFF, z + OFF));
      if (higher > 0.05) n.topCells++;
      topMax = Math.max(topMax, higher);
    }
  const m2 = (cells: number) => to3(cells * 0.05 * 0.05);
  return { was: m2(n.was), now: m2(n.now), freed: m2(n.freed), taken: m2(n.taken), topCells: m2(n.topCells), topMax: to3(topMax) };
}

function botsGround(was: Placed, now: Placed, w: number, d: number): Row['nav'] {
  const half = Math.max(8, Math.max(w, d) / 2 + 4.5);
  const [a, b] = [was.ground(w, d, half), now.ground(w, d, half)];
  const m2 = (cells: number) => to3(cells * 0.2 * 0.2);
  return { lost: m2([...a].filter((p) => !b.has(p)).length), gain: m2([...b].filter((p) => !a.has(p)).length) };
}

const RAY = new Map<string, number[]>(); const ALL: number[][] = [];
function rays(was: Placed, now: Placed, w: number, h: number, d: number): Pick<Row, 'sight' | 'shot' | 'stop'> {
  const reach = Math.hypot(w, d) / 2 + 0.3;
  const max = 2 * (reach + 1);
  const n = { sightWas: 0, sightLost: 0, sightGain: 0, hitWas: 0, hitNow: 0, hitLost: 0, hitGain: 0 };
  const stop = ROUNDS.map(() => [0, 0] as [number, number]);
  let worst = 0;
  let worstDir = 0;
  let gaps = 0;
  for (let k = 0; k < SIDES; k++)
    for (const pitch of [0, DOWN]) {
      const yaw = (k * 2 * Math.PI) / SIDES;
      const u = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      let hits = 0;
      const lost = new Set<string>();
      for (let i = 0, s = OFF - reach; s <= reach; s += STEP, i++)
        for (let j = 0, y = 0.02 + OFF; y <= h + 0.02; y += STEP, j++) {
          const o = V(Math.cos(yaw) * s - u.x * (reach + 1), y - u.y * (reach + 1), -Math.sin(yaw) * s - u.z * (reach + 1));
          const [a, b] = [was.hides(o, u, max), now.hides(o, u, max)];
          if (a) n.sightWas++;
          if (a && !b) n.sightLost++;
          if (b && !a) n.sightGain++;
          const [p, q] = [was.stops(o, u, max), now.stops(o, u, max)];
          if (p) (n.hitWas++, hits++);
          if (q) n.hitNow++;
          if (q && !p) n.hitGain++;
          if (p && !q) (n.hitLost++, lost.add(`${i},${j}`), RAY.set(`${i},${j}`, [o.x, o.y, o.z, u.x, u.y, u.z]));
          ROUNDS.forEach((_, r) => {
            if (p?.[r]) stop[r]![0]++;
            if (q?.[r]) stop[r]![1]++;
          });
        }
      if (hits && lost.size / hits > worst) [worst, worstDir] = [lost.size / hits, k * (360 / SIDES)];
      // An opening at least 12 cm across: a ray lost with all eight round it.
      let open = 0;
      for (const c of lost) {
        const [i, j] = c.split(',').map(Number) as [number, number];
        if ([-1, 0, 1].every((p) => [-1, 0, 1].every((q) => lost.has(`${i + p},${j + q}`)))) { open++; ALL.push(RAY.get(c)!); }
      }
      gaps = Math.max(gaps, open * STEP * STEP);
    }
  writeFileSync(process.env.GAPS!, JSON.stringify(ALL));
  const pc = (part: number, of: number) => (of ? Math.round((part / of) * 1000) / 10 : 0);
  /** The average over the sides, in m² of the piece's face. */
  const face = (cells: number) => to3((cells * STEP * STEP) / (SIDES * 2));
  return {
    sight: { lost: pc(n.sightLost, n.sightWas), gain: pc(n.sightGain, n.sightWas) },
    shot: { lost: pc(n.hitLost, n.hitWas), gain: pc(n.hitGain, n.hitWas), worst: pc(worst, 1), worstDir, gaps: to3(gaps), areaWas: face(n.hitWas), areaNow: face(n.hitNow) },
    stop: stop.map(([a, b], r) => ({ round: ROUNDS[r]!, was: face(a), now: face(b) })),
  };
}

const FLAGS = ['ground', "bots' ground", 'shots', 'worst side', 'gap', 'rifle', 'material'] as const;
export interface Flag {
  /** Which limit, in a word or two (a table's cell). */
  short: (typeof FLAGS)[number];
  /** The number behind it. */
  long: string;
}

/** The limits a pair is over, and a changed material: each needs a word of reason. None where nothing collides with either. */
export function flagsOf(r: Row): Flag[] {
  const out: Flag[] = [];
  if (r.none) return out;
  const add = (short: Flag['short'], long: string) => void out.push({ short, long });
  if (r.body && Math.max(r.body.freed, r.body.taken) > LIMITS.ground) add('ground', `people's ground: ${change(r.body.freed, r.body.taken)} m²`);
  if (r.nav && Math.max(r.nav.lost, r.nav.gain) > LIMITS.ground) add("bots' ground", `bots' ground: ${change(r.nav.lost, r.nav.gain)} m²`);
  if (r.shot) {
    if (r.shot.lost > LIMITS.shotsLost) add('shots', `${n2(r.shot.lost)} % of the shots that struck it fly past`);
    if (r.shot.worst > LIMITS.shotsLostWorst) add('worst side', `${n2(r.shot.worst)} % from its worst side (${r.shot.worstDir}°)`);
    if (r.shot.gaps > LIMITS.gaps) add('gap', `openings of 12 cm and more that weren't there: ${gap(r.shot.gaps)} m²`);
  }
  const rifle = r.stop?.[1];
  if (rifle && Math.abs(rifle.now - rifle.was) > 0.01 && Math.abs(rifle.now - rifle.was) > (LIMITS.rifle / 100) * rifle.was)
    add('rifle', `stops a rifle's round on ${n2(rifle.was)} → ${n2(rifle.now)} m²${rifle.was ? ` (${rifle.now > rifle.was ? '+' : '−'}${Math.round((100 * Math.abs(rifle.now - rifle.was)) / rifle.was)} %)` : ''}`);
  if (r.mat[0] !== r.mat[1]) add('material', `material: ${words(r.mat[0])} → ${words(r.mat[1])}`);
  return out;
}

const n2 = (v: number): string => String(Math.round(v * 100) / 100);
const gap = (v: number): string => (v > 0 && n2(v) === '0' ? 'under 0.01' : n2(v));
const words = (id: string): string => id.replaceAll('_', ' ');
const change = (less: number, more: number): string => `−${n2(less)} +${n2(more)}`;
const orSame = (less: number, more: number): string => (n2(less) === '0' && n2(more) === '0' ? 'same' : change(less, more));
const named = (p: { id: string; variant?: number; scale?: number }): string => `${p.id}${p.variant ? `#${p.variant}` : ''}${(p.scale ?? 1) === 1 ? '' : `@${p.scale}`}`;

/** One row of a page's table; the pieces nothing collides with have none. */
export function tableOf(rows: readonly Row[]): string {
  const head = ['old piece', 'ours', 'boxes', 'ground it takes', 'people', "bots' ground", 'sight', 'shots', 'worst side', 'gaps', 'material', 'submachine gun', 'rifle', 'precision rifle', 'over a limit'];
  const line = (cells: readonly string[]) => `| ${cells.join(' | ')} |`;
  const body = rows.filter((r) => !r.none).map((r) => {
    const { body, nav, sight, shot, stop } = r as Required<Row>;
    return line([
      words(r.from.replace(/^prop\./, '')),
      `\`${r.to}\`${r.variant ? ` ${r.variant}` : ''}${r.scale === 1 ? '' : ` ×${r.scale}`}`,
      `${r.boxes[0]} → ${r.boxes[1]}`,
      n2(body.was),
      orSame(body.freed, body.taken),
      orSame(nav.lost, nav.gain),
      r.lattice[1] && !r.lattice[0] ? 'seen through' : orSame(sight.lost, sight.gain),
      change(shot.lost, shot.gain),
      n2(shot.worst),
      gap(shot.gaps),
      r.mat[0] === r.mat[1] ? words(r.mat[0]) : `${words(r.mat[0])} → **${words(r.mat[1])}**`,
      ...stop.map((s) => `${n2(s.was)} → ${n2(s.now)}`),
      flagsOf(r).map((f) => f.short).join(', ') || '–',
    ]);
  });
  return [line(head), `|${head.map(() => '---').join('|')}|`, ...body].join('\n');
}

/** Where the old piece stands today: the map files and the stock set pieces that name it. */
function standsOn(ids: ReadonlySet<string>): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const add = (id: string, where: string) => void (out.get(id) ?? out.set(id, []).get(id)!).push(where);
  for (const f of readdirSync(join(ROOT, 'maps')).filter((n) => n.endsWith('.json')).sort()) {
    const doc = JSON.parse(readFileSync(join(ROOT, 'maps', f), 'utf8')) as { entities?: { kind: string; model?: string }[] };
    const n = new Map<string, number>();
    for (const e of doc.entities ?? []) if (e.kind === 'prop' && e.model && ids.has(e.model)) n.set(e.model, (n.get(e.model) ?? 0) + 1);
    for (const [id, times] of n) add(id, `${f.replace('.json', '')} (${times})`);
  }
  for (const [id, def] of builtInSetPieces().pieces) for (const m of new Set(def.parts.flatMap((p) => (p.kind === 'prop' && ids.has(p.model) ? [p.model] : [])))) add(m, `the set piece ${id}`);
  return out;
}

/** `kit.table.dining#1@0.9` → the piece. */
export function readPiece(text: string): Piece {
  const m = /^([a-z][\w.]*)(?:#(\d+))?(?:@(\d*\.?\d+))?$/i.exec(text);
  if (!m) throw new Error(`"${text}" is no piece: write an id, with #<variant> and @<scale> if it needs them (kit.table.dining#1@0.9)`);
  return { id: m[1]!, ...(m[2] ? { variant: Number(m[2]) } : {}), ...(m[3] ? { scale: Number(m[3]) } : {}) };
}

/** The pieces of the two old packs that ours takes the place of already, as played (KIT_ALIASES). */
export const replacedPairs = (): Pair[] => {
  const old = new Set<string>(LEGACY_PACK_PROPS);
  return KIT_ALIASES.filter((a) => old.has(a.from)).map((a) => ({ from: { id: a.from }, to: { id: a.model, variant: a.variant, scale: a.scale } }));
};

async function main(args: string[]): Promise<void> {
  const take = (name: string): string | undefined => {
    const i = args.indexOf(name);
    return i < 0 ? undefined : args.splice(i, 2)[1];
  };
  const has = (name: string): boolean => args.includes(name) && !!args.splice(args.indexOf(name), 1);
  const out = take('--out');
  const file = take('--pairs');
  const [table, replaced] = [has('--table'), has('--replaced')];
  const pairs: Pair[] = [...(replaced ? replacedPairs() : [])];
  if (file) for (const a of JSON.parse(readFileSync(file, 'utf8')) as { from: string; model: string; variant?: number; scale?: number }[]) pairs.push({ from: { id: a.from }, to: { id: a.model, variant: a.variant, scale: a.scale } });
  if (args.length % 2 || args.some((a) => a.startsWith('--'))) throw new Error('give pairs: the old piece, then the new one (the head of tools/content/compare-pieces.mts says how)');
  for (let i = 0; i < args.length; i += 2) pairs.push({ from: readPiece(args[i]!), to: readPiece(args[i + 1]!) });
  if (!pairs.length) throw new Error('no pair to compare (the head of tools/content/compare-pieces.mts says how)');

  const places = standsOn(new Set(pairs.map((p) => p.from.id)));
  const rows: Row[] = [];
  for (const p of pairs) {
    const r = await comparePieces(p);
    rows.push(r);
    console.log(`\n${named(p.from)} → ${named(p.to)}`);
    if (r.none) {
      console.log('  nothing collides with either');
      continue;
    }
    const { body, nav, sight, shot, stop } = r as Required<Row>;
    if (r.size[0].some((v, k) => Math.abs(v - r.size[1][k]!) > 0.005)) console.log(`  size            ${r.size.map((s) => s.map(n2).join(' × ')).join(' → ')} m`);
    console.log(`  collides as     ${r.boxes[0]} → ${r.boxes[1]} boxes, ${words(r.mat[0])} → ${words(r.mat[1])}`);
    console.log(`  people          ${n2(body.was)} m² of ground; ${orSame(body.freed, body.taken)}${body.topCells ? `; stand up to ${n2(body.topMax)} m higher or lower on ${n2(body.topCells)} m²` : ''}`);
    console.log(`  bots            ground ${orSame(nav.lost, nav.gain)}${orSame(nav.lost, nav.gain) === 'same' ? '' : ' m²'}; sight ${r.lattice[1] && !r.lattice[0] ? 'goes through it now' : orSame(sight.lost, sight.gain)}${orSame(sight.lost, sight.gain) === 'same' || r.lattice[1] ? '' : ' %'}`);
    console.log(`  shots           ${change(shot.lost, shot.gain)} %, worst side −${n2(shot.worst)} %, openings ${gap(shot.gaps)} m²`);
    console.log(`  stops a round   ${stop.map((s, i) => `${['submachine gun', 'rifle', 'precision rifle'][i]} ${n2(s.was)} → ${n2(s.now)}`).join(', ')} m²`);
    const flags = flagsOf(r);
    console.log(flags.length ? `  OVER A LIMIT (write the reason beside the swap)\n${flags.map((f) => `    ${f.long}`).join('\n')}` : '  within every limit');
    const on = places.get(p.from.id) ?? [];
    if (Math.max(r.size[0][0]!, r.size[0][2]!, r.size[1][0]!, r.size[1][2]!) > WIDER_THAN_A_CRATE && on.length) console.log(`  look at the bots' ways where it stands: ${on.join(', ')}`);
  }

  const measured = rows.filter((r) => !r.none);
  const over = FLAGS.map((f) => [f, measured.filter((r) => flagsOf(r).some((x) => x.short === f)).length] as const).filter(([, n]) => n);
  console.log(`\n${rows.length} ${rows.length === 1 ? 'pair' : 'pairs'}${measured.length < rows.length ? `, nothing collides with ${rows.length - measured.length}` : ''}; within every limit ${measured.filter((r) => !flagsOf(r).length).length}${over.length ? `; over: ${over.map(([k, n]) => `${k} ${n}`).join(', ')}` : ''}.`);
  console.log('A limit is a flag, not a verdict: write the reason beside the swap, and look at the ways round the piece, its material and its cover all the same.');
  if (table) console.log(`\n${tableOf(rows)}`);
  if (out) writeFileSync(out, `${JSON.stringify(rows, null, 1)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  await main(process.argv.slice(2)).catch((e: Error) => {
    console.error(`compare-pieces: ${e.message}`);
    process.exit(1);
  });
