// maps.mts: on the shipped maps, what does a player reach only by climbing a side too steep to walk (over 50 deg)?
// git apply docs/verify/2026-12-30-slope-jump/trial.patch; packages/server/node_modules/.bin/tsx docs/verify/2026-12-30-slope-jump/maps.mts [id ...]
// 1. Every 1 m over the map: each surface with room for a body, standable (50 deg or less) or steep.
// 2. Ordinary ground: where bots' routes go, and from there every walk, 2.1 m mantle, 4 m running jump and drop (generous).
// 3. Standable ground joined to it only over steep ground: each place's climbs are then PLAYED with the game's own step, first
//    with all three mends on (up there: ordinary after all), then with today's rule. Only a played climb counts, so the
//    numbers are at least, not at most. The same the other way for places one falls into and gets out of only so.
// 4. Take-offs: a jump and a mantle from random standing places, today and mended.
import { readFileSync, readdirSync, appendFileSync } from 'node:fs';
import { firm, use } from './firm.mts';
const root = new URL('../../../', import.meta.url);
const S: any = await import('../../../packages/shared/src/index.ts'), M: any = await import('../../../packages/shared/src/match.ts'), V: any = await import('../../../packages/shared/src/sim/movement.ts'), { TRIAL, mantleLedge }: any = await import('../../../packages/shared/src/sim/moves.ts');
const { borderRect } = await import('../../../packages/shared/src/map/border.ts');
await Promise.all([S.initPhysics(), M.initNavigation()]);
const ALL = 'jump+mantle+creep', FLAT = Math.cos((50 * Math.PI) / 180), SHEER = Math.cos((88 * Math.PI) / 180), MOVE = (0xffff << 16) | 0xffff;
const ids = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(new URL('maps/', root)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
type N = { x: number; y: number; z: number; flat: boolean; wet: number | null; i: number; j: number };
for (const id of ids) {
  const t0 = Date.now(), loaded = S.loadMap(readFileSync(new URL(`maps/${id}.json`, root), 'utf8')); if (!loaded.ok) { console.log(id, 'not loaded'); continue; }
  const map = loaded.map, m = new M.Match(map, S.rulesForMap(map), 7) as any, h = m.addHuman('p'); m.step();
  const ph = m.physics, nav = m.nav, rect = borderRect(map), DOWN = { x: 0, y: -1, z: 0 };
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const e of map.entities) if (e.kind === 'spawn' || e.kind === 'pickup') { x0 = Math.min(x0, e.position[0] - 40); x1 = Math.max(x1, e.position[0] + 40); z0 = Math.min(z0, e.position[2] - 40); z1 = Math.max(z1, e.position[2] + 40); }
  if (rect) { x0 = rect.min[0] - 6; z0 = rect.min[1] - 6; x1 = rect.max[0] + 6; z1 = rect.max[1] + 6; }
  const nx = Math.ceil(x1 - x0), nz = Math.ceil(z1 - z0), cols: N[][] = Array.from({ length: nx * nz }, () => []), nodes: N[] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = x0 + i + 0.5, z = z0 + j + 0.5, inside = new Set<number>(); let y = 260;
    for (let k = 0; k < 24; k++) {
      // (Its own query, as physics.dropGround: solids the ray starts in are left out.)
      const hit = ph.world.castRayAndGetNormal(ph.rayFrom({ x, y, z }, DOWN), 400, true, 8, undefined, undefined, undefined, (c: any) => !inside.has(c.handle) && c.handle !== h.collider.handle);
      if (!hit) break;
      if (hit.timeOfImpact < 1e-4) { inside.add(hit.collider.handle); continue; }
      y -= hit.timeOfImpact; const up = hit.normal.y;
      // (A round-footed body rests on a slope this much above the point under its middle.)
      if (up > SHEER && ph.headroom({ x, y: y + 0.4 * (1 / up - 1) + 0.06, z }, 1.8, 0.4)) {
        const l = m.liquids.find((q: any) => x >= q.min.x && x <= q.max.x && z >= q.min.z && z <= q.max.z && y + 0.3 >= q.min.y && y + 0.3 <= q.max.y);
        if (!l || l.liquid === 'water' || l.liquid === 'swamp') { const n = { x, y, z, flat: up >= FLAT, wet: l && l.max.y - y > 1 ? l.max.y - 1 : null, i, j }; nodes.push(n); cols[i * nz + j]!.push(n); }
      }
      y -= 0.02;
    }
  }
  const top = (n: N) => n.wet ?? n.y, stand = (n: N) => n.flat || n.wet !== null;
  const clear = (a: N, b: N, y: number) => { const d = Math.hypot(b.x - a.x, b.z - a.z); const dir = { x: (b.x - a.x) / d, y: 0, z: (b.z - a.z) / d }; return ph.moveRay({ x: a.x, y, z: a.z }, dir, d) === null; };
  const ordinary = (a: N, b: N): boolean => {
    const d = Math.hypot(b.x - a.x, b.z - a.z), rise = top(b) - top(a); if (rise > 2.1 || (d > 1.5 && rise > 1)) return false;
    const y = Math.max(top(a), top(b)); if (rise > 0.35 && !ph.headroom({ x: a.x, y: y + 0.1, z: a.z }, 0.9, 0.35)) return false;
    return (clear(a, b, y + 0.6) && clear(a, b, y + 1.3));
  };
  const near = (n: N, r: number): N[] => { const out: N[] = []; for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) { if ((!di && !dj) || di * di + dj * dj > r * r + 1) continue; const i = n.i + di, j = n.j + dj; if (i >= 0 && j >= 0 && i < nx && j < nz) out.push(...cols[i * nz + j]!); } return out; };
  const flood = (R: Set<N>, seeds: Iterable<N>) => { let q = [...seeds]; for (const n of q) R.add(n); for (const r of [1, 4]) { let list = r === 1 ? q : [...R]; while (list.length) { const next: N[] = []; for (const a of list) for (const b of near(a, r)) if (!R.has(b) && stand(b) && ordinary(a, b)) { R.add(b); next.push(b); } list = next; } } };
  // The way back: from whom can home be reached? (the same edges, backwards)
  const back = (H: Set<N>, among: Set<N>) => { for (const r of [1, 4]) { let list = [...H]; while (list.length) { const next: N[] = []; for (const b of list) for (const a of near(b, r)) if (!H.has(a) && among.has(a) && ordinary(a, b)) { H.add(a); next.push(a); } list = next; } } };
  const steepWay = (a: N, b: N) => { const d = Math.hypot(b.x - a.x, b.z - a.z), r = b.y - top(a); if (r < -0.5) return false; if (r <= 1.2) return true; if (r > 12 * d) return false; const mid = ph.moveRay({ x: (a.x + b.x) / 2, y: Math.max(a.y, b.y) + 1.5, z: (a.z + b.z) / 2 }, DOWN, r + 1.5); return mid !== null && Math.abs(Math.max(a.y, b.y) + 1.5 - mid - (a.y + b.y) / 2) < 0.35 * r + 0.3; };
  const play = (way: N[], rule: string): boolean => {
    use(TRIAL, rule); const from = way[0]!, goal = way[way.length - 1]!;
    for (const mode of ['hold', 'land', 'tap']) {
      let s: any = { pos: { x: from.x, y: top(from) + 0.02, z: from.z }, velY: 0, grounded: true }, k = 1, since = 0;
      for (let t = 1; t <= 600; t++) {
        const g = way[k]!, dx = g.x - s.pos.x, dz = g.z - s.pos.z;
        if (Math.hypot(dx, dz) < 0.45 && s.pos.y > g.y - 0.6 && k < way.length - 1) { k++; since = t; }
        if (s.grounded && Math.hypot(goal.x - s.pos.x, goal.z - s.pos.z) < 0.9 && Math.abs(s.pos.y - top(goal)) < 0.5 && firm(ph, s.pos, 0.4)) return true;
        if (t - since > 300) break;
        const press = mode === 'hold' ? 1 : mode === 'land' ? (s.grounded ? 1 : 0) : t % 12 < 3 ? 1 : 0;
        s = V.stepMovement(ph, h.collider, s, { seq: t, forward: 1, right: 0, yaw: Math.atan2(dx, dz), pitch: 0, buttons: press }, 1, undefined, 1, { liquids: m.liquids, ladders: m.ladders });
        if (s.pos.y < from.y - 8) break;
      }
    }
    return false;
  };
  /** Places joined to `R` only over steep ground, each climb played. `up` false: out of a pit, into `home`. */
  const O = new Set<N>(), main = nodes.filter((n) => stand(n) && nav.inMain({ x: n.x, y: n.y, z: n.z }) && Math.abs((nav.closestPoint({ x: n.x, y: n.y, z: n.z })?.y ?? 1e9) - n.y) < 0.6);
  flood(O, main); const home = new Set(main); back(home, O);
  const climbs = (R: Set<N>, goalOk: (n: N) => boolean, tries: number): { way: N[]; }[] => {
    const from = new Map<N, N | null>(); let list = [...R]; for (const n of list) from.set(n, null); const got: { way: N[] }[] = [], per = new Map<string, number>();
    while (list.length) { const next: N[] = []; for (const a of list) for (const b of near(a, 1)) { if (from.has(b)) continue; const edge = b.flat ? !a.flat && b.y - a.y < 12 && b.y - a.y > -0.5 && steepWay(a, b) : steepWay(a, b); if (!edge) continue; if (!b.flat) { from.set(b, a); next.push(b); continue; } if (!goalOk(b)) continue; const key = `${b.i >> 1},${b.j >> 1},${Math.round(b.y / 3)}`, c = per.get(key) ?? 0; if (c >= tries) continue; per.set(key, c + 1); const way = [b]; for (let q: N | null = a; q; q = from.get(q) ?? null) way.unshift(q); got.push({ way }); } list = next; }
    return got;
  };
  const T = new Set<N>(O), only = new Set<N>(); let played = 0, places = 0; const sizes: number[] = [], ways: N[][] = []; const stop = Date.now() + 150_000; let cut = false;
  for (let round = 0; round < 6; round++) {
    let any = false; const found = climbs(T, (b) => !T.has(b), 2); found.sort((a, b) => a.way.length - b.way.length);
    for (const { way } of found) {
      const goal = way[way.length - 1]!; if (T.has(goal)) continue; if (Date.now() > stop) { cut = true; break; }
      played++; const was = new Set(T);
      if (!only.has(way[0]!) && play(way, ALL)) { flood(T, [goal]); flood(O, [goal]); any = true; continue; }
      if (!play(way, 'today')) continue;
      flood(T, [goal]); let n = 0; for (const p of T) if (!was.has(p) && !O.has(p)) { only.add(p); n++; } places++; ways.push(way); any = true;
    }
    if (!any || cut) break;
  }
  for (const p of [...only]) if (O.has(p)) only.delete(p);
  const left = new Set(only); while (left.size) { const l: N[] = [left.values().next().value!]; left.delete(l[0]!); for (let q = 0; q < l.length; q++) for (const b of near(l[q]!, 1)) if (left.has(b) && Math.abs(b.y - l[q]!.y) < 1.3) { left.delete(b); l.push(b); } sizes.push(l.length); }
  // Notches: a low point between steep sides with nothing to stand on. Let a body settle in it: who gets out, today and mended?
  let notches = 0, notchHeld = 0; const notchAt: string[] = [];
  for (const n of nodes) { if (n.flat || n.wet !== null || notches >= 300) continue; const r = near(n, 1).filter((b) => Math.abs(b.y - n.y) < 6); if (r.length < 6 || r.some((b) => b.y < n.y || b.flat)) continue;
    const e = { liquids: m.liquids, ladders: m.ladders }; const run = (s0: any, yaw: number, f: number, b: number, ticks: number) => { let s = s0; for (let t = 0; t < ticks; t++) s = V.stepMovement(ph, h.collider, s, { seq: t, forward: f, right: 0, yaw, pitch: 0, buttons: b }, 1, undefined, 1, e); return s; };
    use(TRIAL, ALL); const s0 = run({ pos: { x: n.x, y: n.y + 0.4, z: n.z }, velY: 0, grounded: false }, 0, 0, 0, 90); if (firm(ph, s0.pos, 0.4)) continue; notches++;
    const free = (rule: string) => { use(TRIAL, rule); return [0, 1, 2, 3, 4, 5, 6, 7].some((d) => [0, 1].some((b) => { const s = run(s0, (d * Math.PI) / 4, 1, b, 360); return Math.hypot(s.pos.x - s0.pos.x, s.pos.z - s0.pos.z) > 2 && firm(ph, s.pos, 0.4); })); };
    if (!free(ALL) && free('today')) { notchHeld++; if (notchAt.length < 3) notchAt.push(`${n.x},${n.y.toFixed(1)},${n.z}`); } }
  // Pits: ordinary ground one drops onto with no ordinary way back.
  const pit = new Set([...O].filter((n) => !home.has(n))); let pitOut = 0, pitNever = 0; const pitSizes: number[] = [], pitAt: string[] = []; const seen = new Set<N>();
  for (const s of pit) { if (seen.has(s)) continue; const part = new Set<N>([s]); let l = [s]; while (l.length) { const nx2: N[] = []; for (const a of l) for (const b of near(a, 1)) if (pit.has(b) && !part.has(b) && (ordinary(a, b) || ordinary(b, a))) { part.add(b); nx2.push(b); } l = nx2; } for (const p of part) seen.add(p); if (part.size < 3 || Date.now() > stop + 60_000) continue; const outs = climbs(part, (b) => home.has(b), 1).slice(0, 12); if (outs.some((o) => play(o.way, ALL))) continue; if (outs.some((o) => play(o.way, 'today'))) { pitOut++; pitSizes.push(part.size); let into = 0; for (const a of home) { if (into > 0) break; for (const b of near(a, 1)) if (part.has(b) && ordinary(a, b) && play([a, b], ALL)) { into++; break; } } pitAt.push(`${s.x},${s.y.toFixed(1)},${s.z}${into ? ' walked into' : ' (no way in played)'}`); } else pitNever++; }
  const out = [...only].filter((n) => rect && (n.x < rect.min[0] || n.x > rect.max[0] || n.z < rect.min[1] || n.z > rect.max[1])).length;
  const atEdge = [...only].filter((n) => rect && (n.x < rect.min[0] + 2 || n.x > rect.max[0] - 2 || n.z < rect.min[1] + 2 || n.z > rect.max[1] - 2)).length;
  const by = (R: Set<N>, p: number[]) => { const i = Math.floor(p[0]! - x0), j = Math.floor(p[2]! - z0); return [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => (cols[(i + a) * nz + j + b] ?? []).some((n) => R.has(n) && Math.abs(n.y - p[1]!) < 1.6))); };
  const lost: string[] = []; for (const e of map.entities) if (['pickup', 'flag', 'hill', 'bombsite', 'hostage', 'spawn', 'mount', 'button', 'prize', 'objective', 'rescue'].includes(e.kind) && by(only, e.position) && !by(O, e.position)) lost.push(e.kind);
  // Take-offs: standing still at a random spot, jump; and a mantle in eight directions.
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; const O2 = [...home].filter((n) => n.flat && n.wet === null); let jumps = 0, refused = 0, refusedSteep = 0, mant = 0, mantRef = 0, mantUse = 0; const where: string[] = [];
  for (let q = 0; q < 1500 && O2.length; q++) {
    const n = O2[Math.floor(rnd() * O2.length)]!; use(TRIAL, 'today'); const a = rnd() * 6.283, e = { liquids: m.liquids, ladders: m.ladders }; let s: any = { pos: { x: n.x, y: n.y + 0.05, z: n.z }, velY: 0, grounded: true };
    const steps = Math.floor(rnd() * 25); for (let t = 0; t < steps + 6; t++) s = V.stepMovement(ph, h.collider, s, { seq: t, forward: t < steps ? 1 : 0, right: 0, yaw: a, pitch: 0, buttons: 0 }, 1, undefined, 1, e);
    if (!s.grounded || s.swim || s.climb) continue; const go = (rule: string, f: number, yaw: number, ticks: number) => { use(TRIAL, rule); let r = s, kind = ''; TRIAL.saw = (w: string) => { kind ||= w; }; for (let t = 0; t < ticks; t++) r = V.stepMovement(ph, h.collider, r, { seq: t, forward: f, right: 0, yaw, pitch: 0, buttons: t < 3 ? 1 : 0 }, 1, undefined, 1, e); TRIAL.saw = null; return { r, kind }; };
    if (go('today', 0, a, 1).kind === 'jump') { jumps++; if (go(ALL, 0, a, 1).kind !== 'jump') { refused++; const hit = ph.raycastNormal({ x: s.pos.x, y: s.pos.y + 0.35, z: s.pos.z }, DOWN, 0.9); if (hit && hit.normal.y < FLAT) refusedSteep++; else if (where.length < 4) where.push(`${s.pos.x.toFixed(1)},${s.pos.y.toFixed(1)},${s.pos.z.toFixed(1)}`); } }
    for (let d = 0; d < 8; d++) { const yaw = (d * Math.PI) / 4 + 0.1; use(TRIAL, 'today'); if (!mantleLedge(ph, s.pos, yaw, true, 0.4, 1.8)) continue; mant++; use(TRIAL, ALL); if (mantleLedge(ph, s.pos, yaw, true, 0.4, 1.8)) continue; mantRef++; const w = go('today', 1, yaw, 50), v = go(ALL, 1, yaw, 50); if (w.r.pos.y > s.pos.y + 0.5 && firm(ph, w.r.pos, 0.4) && v.r.pos.y < w.r.pos.y - 0.4) mantUse++; }
  }
  use(TRIAL, 'today');
  const line = { id, secs: Math.round((Date.now() - t0) / 1000), cut, ground: O.size, steep: nodes.filter((n) => !n.flat).length, played, places, sizes: sizes.filter((n) => n > 0).sort((a, b) => b - a).slice(0, 8), only: only.size, outside: rect ? out : null, atEdge, lost, notches, notchHeld, notchAt, pits: pitOut, pitSizes, pitAt, pitNever, jumps, refused, refusedSteep, where, mant, mantRef, mantUse, ex: ways.slice(0, 3).map((w) => [w[0], w[w.length - 1]].map((n) => [n!.x, +n!.y.toFixed(1), n!.z])) };
  console.log(JSON.stringify(line)); if (process.env.OUT) appendFileSync(process.env.OUT, JSON.stringify(line) + '\n');
  m.destroy?.();
}
process.exit(0);
