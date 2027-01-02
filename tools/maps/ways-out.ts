// Ways out of a map, by trying (PLAYABLE-AREA, owner 2027-01-01: The Annex had a gap over its red doors). A body with the
// game's own movement sets off from every start in many directions: sprinting, sprinting with jumps and mantles, and
// sliding into jumps. Every new place it stands on is set off from in turn, until nothing new is found or time is up.
// Each place is then asked three things, and the odd ones are listed in groups, the largest first:
//   outside   past the map's boundary, or out of the drawn area given with --area
//   sent back inside it, but the match's out-of-play watch would fetch a player from there (a ledge with no way down)
//   cut off   a bot's routes know the ground and have no way back from it to the starts
//   bare      no bot's route within reach: a roof, a ledge, a prop's top. Most are fine; a large one may be a way out.
// --area is a file {"outline": [[x, z], ...], "closed": [{"points": [[x, z], ...], "from": y, "to": y}, ...]}, either part
// left out if not wanted (packages/shared/src/map/playArea.ts).
// It finds ways out; finding none proves nothing for movements it doesn't make (pads, grapples, vehicles, blasts).
//
//   node --experimental-transform-types --no-warnings tools/maps/ways-out.ts <map id | file.json> [--ways=12] [--seconds=60]
//        [--area=area.json] [--size=1] [--jump=1] [--workers=3] [--least=4] [--json=out.json]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { DEFAULT_DEATHMATCH_RULES, TICK_RATE, initPhysics, loadMap, type MapDocument, type PhysicsWorld, type Vec3 } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { BUTTON_CROUCH, BUTTON_JUMP, BUTTON_SPRINT, stepMovement, type MoveState } from '../../packages/shared/src/sim/movement.ts';
import { PlayAreaIndex, type ClosedArea, type PlayRing } from '../../packages/shared/src/map/playArea.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';

type Style = 'run' | 'jump' | 'slide';
type Place = { x: number; y: number; z: number; from: number; how: Style | 'start'; odd: '' | 'outside' | 'sent back' | 'cut off' | 'bare' };
type Setup = { file: string; area: string | null; ways: number; size: number; jump: number };

/** A place's square: a body's width or so across, half a metre high. */
const CELL = 1.25;
export const keyOf = (p: Vec3) => `${Math.round(p.x / CELL)},${Math.round(p.y / 0.5)},${Math.round(p.z / CELL)}`;
/** How long each try lasts (ticks): far enough to cross a gap and land. */
const TRY = Math.round(1.35 * TICK_RATE);

function open(file: string): MapDocument {
  const r = loadMap(readFileSync(file, 'utf8'));
  if (!r.ok) throw new Error(r.issues.map((i) => i.message).join('; '));
  return r.map;
}

/** A body that sets off from places, in its own match. */
class Walker {
  private readonly match: Match;
  private readonly physics: PhysicsWorld;
  private readonly body: ReturnType<PhysicsWorld['createPlayerCollider']>;
  private readonly low: number;
  private readonly area: PlayAreaIndex | null;

  constructor(
    map: MapDocument,
    private readonly s: Setup,
  ) {
    this.match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES }, 2, { propMeshes: readPropMesh });
    this.match.step();
    this.physics = (this.match as unknown as { physics: PhysicsWorld }).physics;
    this.body = this.physics.createPlayerCollider();
    const floors = map.entities.filter((e) => e.kind === 'spawn').map((e) => e.position[1]);
    this.low = Math.min(...floors) - 30;
    const a = s.area ? (JSON.parse(readFileSync(s.area, 'utf8')) as { outline?: PlayRing; closed?: ClosedArea[] }) : null;
    const far = 5000;
    this.area = a && new PlayAreaIndex({ outline: a.outline ?? [[-far, -far], [far, -far], [far, far], [-far, far]], closed: a.closed });
  }

  /** What is odd about a place somebody stands on. */
  odd(p: Vec3): Place['odd'] {
    const m = this.match as unknown as { insideBounds(p: Vec3): boolean; standsInPlay(p: Vec3, gap: number): boolean | null; inOpenWater(p: Vec3): boolean; nav: { stranded(p: Vec3, strict?: boolean): boolean; nearestPoly(p: Vec3, half: Vec3): unknown } };
    if (!m.insideBounds(p) || (this.area && !this.area.inside(p.x, p.y, p.z))) return 'outside';
    let stands = m.standsInPlay(p, 1);
    for (let i = 0; stands === null && i < 30; i++) {
      this.match.step();
      stands = m.standsInPlay(p, 1);
    }
    if (stands === false && !m.inOpenWater(p)) return 'sent back';
    if (m.nav.stranded(p, true)) return 'cut off';
    return m.nav.nearestPoly(p, { x: 1.2, y: 0.6, z: 1.2 }) ? '' : 'bare';
  }

  /** Whether level ground that bots walk on goes on for 2.5 m all round `a`. */
  private amid(a: Vec3): boolean {
    const nav = (this.match as unknown as { nav: { nearestPoly(p: Vec3, half: Vec3): { point: Vec3 } | null } }).nav;
    for (let i = 0; i < 8; i++) {
      const p = { x: a.x + 2.5 * Math.cos((i * Math.PI) / 4), y: a.y, z: a.z + 2.5 * Math.sin((i * Math.PI) / 4) };
      const q = nav.nearestPoly(p, { x: 0.3, y: 0.4, z: 0.3 })?.point;
      if (!q || Math.hypot(q.x - p.x, q.z - p.z) > 0.3 || Math.abs(q.y - a.y) > 0.3) return false;
    }
    return true;
  }

  /** Every new place one try after another from `a` comes to stand on (in squares not in `known`, and not in one of its own before). */
  from(a: Vec3, index: number, known: ReadonlySet<string>): Place[] {
    const found = new Map<string, Place>();
    const env = { jump: this.s.jump, scale: this.s.size, stamina: 1 } as Parameters<typeof stepMovement>[6];
    // (Amid open floor there is nothing to jump onto or over: a few ways on are enough.)
    const amid = this.amid(a);
    // (A place found crouched, with no room to stand: set off from it crouched, or the body starts inside what is over it and walks through.)
    const stands = this.physics.headroom({ x: a.x, y: a.y + 0.02, z: a.z }, 1.8 * this.s.size, 0.4 * this.s.size);
    for (let d = 0; d < this.s.ways; d++) {
      if (amid && (d + index) % 3) continue;
      const yaw = ((d + (index % 2) / 2) * 2 * Math.PI) / this.s.ways;
      for (const how of ['run', 'jump', 'slide'] as const) {
        // (Every other direction for the two that find less.)
        if (stands && (amid ? how !== 'run' : how !== 'jump' && (d + index) % 2)) continue;
        if (!stands && how !== 'slide') continue;
        let b: MoveState = { pos: { x: a.x, y: a.y + 0.02, z: a.z }, velY: 0, grounded: true, ...(stands ? {} : { stance: 1 as const }) };
        for (let i = 0; i < TRY; i++) {
          const buttons = how === 'run' ? BUTTON_SPRINT : how === 'jump' ? BUTTON_SPRINT | (i % 14 > 3 ? BUTTON_JUMP : 0) : i < 14 && stands ? BUTTON_SPRINT : i < 26 ? BUTTON_CROUCH : i % 20 < 12 ? BUTTON_JUMP | BUTTON_CROUCH : BUTTON_CROUCH;
          b = stepMovement(this.physics, this.body, b, { seq: i, forward: 1, right: 0, yaw, pitch: 0, buttons }, 1, 1 / TICK_RATE, 1, env);
          if (b.pos.y < this.low) break;
          if (!b.grounded) continue;
          const k = keyOf(b.pos);
          if (known.has(k) || found.has(k)) continue;
          found.set(k, { x: b.pos.x, y: b.pos.y, z: b.pos.z, from: index, how, odd: this.odd(b.pos) });
        }
      }
    }
    return [...found.values()];
  }
}

export interface Group {
  odd: Place['odd'];
  squares: number;
  at: [number, number, number];
  /** The first way in: from where, and how. */
  from: [number, number, number];
  how: string;
}

/** The odd places, those side by side as one. */
export function groupsOf(places: readonly Place[], least: number): Group[] {
  const left = new Map(places.map((p, i) => [keyOf(p), i] as const).filter(([, i]) => places[i]!.odd));
  const out: Group[] = [];
  for (const [start, first] of left) {
    if (!left.delete(start)) continue;
    const all = [first];
    for (let n = 0; n < all.length; n++) {
      const [x, y, z] = keyOf(places[all[n]!]!).split(',').map(Number) as [number, number, number];
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = -2; dy <= 2; dy++) {
        const k = `${x + dx},${y + dy},${z + dz}`;
        const i = left.get(k);
        if (i === undefined || places[i]!.odd !== places[first]!.odd) continue;
        left.delete(k);
        all.push(i);
      }
    }
    if (all.length < least && places[first]!.odd !== 'outside') continue;
    const way = all.map((i) => places[i]!).sort((p, q) => Number(!!places[p.from]?.odd) - Number(!!places[q.from]?.odd))[0]!;
    const f = places[way.from] ?? way;
    const mean = (k: 'x' | 'y' | 'z') => Math.round((all.reduce((s, i) => s + places[i]![k], 0) / all.length) * 10) / 10;
    const r = (v: number) => Math.round(v * 10) / 10;
    out.push({ odd: places[first]!.odd, squares: all.length, at: [mean('x'), mean('y'), mean('z')], from: [r(f.x), r(f.y), r(f.z)], how: way.how });
  }
  const order = { outside: 0, 'sent back': 1, 'cut off': 2, bare: 3, '': 4 };
  return out.sort((p, q) => order[p.odd] - order[q.odd] || q.squares - p.squares);
}

async function work(): Promise<void> {
  await Promise.all([initPhysics(), initNavigation()]);
  const setup = workerData as Setup;
  const walker = new Walker(open(setup.file), setup);
  const known = new Set<string>();
  parentPort!.on('message', (m: { learnt: string[]; tries: { at: Vec3; index: number }[] }) => {
    for (const k of m.learnt) known.add(k);
    parentPort!.postMessage(m.tries.map((t) => walker.from(t.at, t.index, known)));
  });
  parentPort!.postMessage([]);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const name = args.find((a) => !a.startsWith('--'));
  const opt = (k: string, d: number) => Number(args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d);
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  const file = name && (existsSync(name) ? resolve(name) : join(root, 'maps', `${name}.json`));
  if (!file || !existsSync(file)) {
    console.error('usage: ways-out.ts <map id | file.json> [--ways=12] [--seconds=60] [--area=area.json] [--size=1] [--jump=1] [--workers=3] [--least=4] [--json=out.json]');
    process.exit(2);
  }
  const area = args.find((a) => a.startsWith('--area='))?.slice(7);
  const setup: Setup = { file, area: area ? resolve(area) : null, ways: opt('ways', 12), size: opt('size', 1), jump: opt('jump', 1) };
  const began = Date.now();
  const workers = Array.from({ length: opt('workers', 3) }, () => new Worker(new URL(import.meta.url), { workerData: setup }));
  const answer = <T>(w: Worker) => new Promise<T>((yes, no) => {
    w.once('message', yes);
    w.once('error', no);
  });
  await Promise.all(workers.map((w) => answer(w)));
  const places: Place[] = [];
  const known = new Set<string>();
  let learnt: string[] = [];
  const add = (p: Place) => {
    const k = keyOf(p);
    if (known.has(k)) return;
    known.add(k);
    learnt.push(k);
    places.push(p);
  };
  for (const e of open(file).entities) if (e.kind === 'spawn') add({ x: e.position[0], y: e.position[1] + 0.05, z: e.position[2], from: -1, how: 'start', odd: '' });
  const until = Date.now() + opt('seconds', 60) * 1000;
  let next = 0;
  // In rounds, so that the answer doesn't depend on which worker is quicker.
  while (next < places.length && Date.now() < until) {
    const batch = places.slice(next, next + workers.length * 8).map((at, i) => ({ at: { x: at.x, y: at.y, z: at.z }, index: next + i }));
    next += batch.length;
    const news = learnt;
    learnt = [];
    const found = await Promise.all(
      workers.map((w, n) => {
        const a = answer<Place[][]>(w);
        w.postMessage({ learnt: news, tries: batch.filter((_, i) => i % workers.length === n) });
        return a;
      }),
    );
    for (let i = 0; i < batch.length; i++) for (const p of found[i % workers.length]![Math.floor(i / workers.length)]!) add(p);
  }
  for (const w of workers) void w.terminate();
  const groups = groupsOf(places, opt('least', 4));
  const count = (o: Place['odd']) => places.filter((p) => p.odd === o).length;
  console.log(`${name}: ${places.length} places${next < places.length ? `, ${places.length - next} of them not set off from (time up)` : ', all set off from'}; outside ${count('outside')}, sent back ${count('sent back')}, cut off ${count('cut off')}, bare ${count('bare')}; ${Math.round((Date.now() - began) / 1000)} s`);
  for (const g of groups.slice(0, 30)) console.log(`  ${g.odd.padEnd(9)} ${String(g.squares).padStart(4)} squares round ${g.at.join(', ')}; in from ${g.from.join(', ')} (${g.how})`);
  const json = args.find((a) => a.startsWith('--json='))?.slice(7);
  if (json) writeFileSync(json, JSON.stringify({ map: name, places, groups }));
  process.exitCode = groups.some((g) => g.odd === 'outside') ? 1 : 0;
}

if (!isMainThread) void work();
else if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) void main();
