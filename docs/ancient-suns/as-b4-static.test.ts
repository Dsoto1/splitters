// AS-B4 static spawn measures (read only).
import { beforeAll, it } from 'vitest';
import { readFileSync, appendFileSync } from 'node:fs';
import { initPhysics, loadMap, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const OUT = process.env.ASB4_OUT ?? '/tmp/asb4.log';
const log = (...a: unknown[]) => appendFileSync(OUT, a.map(String).join(' ') + '\n');
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
const f = (n: number, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '-');
const eye = (p: Vec3, h = 1.6) => ({ x: p.x, y: p.y + h, z: p.z });
const plen = (p: Vec3[] | null) => { if (!p) return Infinity; let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i]!.x - p[i - 1]!.x, p[i]!.y - p[i - 1]!.y, p[i]!.z - p[i - 1]!.z); return l; };
const RUN = 5.2; // m/s, measured walking speed in AS-B1 rows (5.16 m in 1 s)

it('static', () => {
  for (const id of ['qasr_medina', 'sunken_kingdom', 'sunstone_crag']) {
    const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
    if (!r.ok) throw new Error(id);
    const m = new Match(r.map, undefined, 1);
    const nav = (m as Any).nav;
    const phys = m.physics as Any;
    const sp = r.map.entities.filter((e) => e.kind === 'spawn') as Any[];
    const P = (e: Any): Vec3 => ({ x: e.position[0], y: e.position[1], z: e.position[2] });
    const side = (fa: string | null) => sp.filter((e) => (e.faction ?? null) === fa).map(P);
    const E = side('embers'), T = side('tide'), F = side(null);
    const los = (a: Vec3, b: Vec3) => phys.lineOfSight(eye(a), eye(b));
    const path = (a: Vec3, b: Vec3) => plen(nav.findPath(a, b, 0));
    log(`\n## ${id}\n`);
    // Enemy sightlines into starts.
    let pairs = 0, seen = 0, nearSeen = Infinity, nearest = Infinity;
    for (const a of E) for (const b of T) { pairs++; const d = Math.hypot(a.x - b.x, a.z - b.z); nearest = Math.min(nearest, d); if (los(a, b)) { seen++; nearSeen = Math.min(nearSeen, d); } }
    // Route between starts: shortest and median of spawn-to-spawn.
    const routes: number[] = [];
    for (let i = 0; i < E.length; i++) routes.push(path(E[i]!, T[i % T.length]!));
    routes.sort((a, b) => a - b);
    const unreach = routes.filter((x) => !Number.isFinite(x)).length;
    log(`| team starts | embers ${E.length}, tide ${T.length} | enemy start pairs in sight (eye to eye) ${seen} of ${pairs}, nearest in sight ${f(nearSeen)} m, nearest at all ${f(nearest)} m | start-to-start route shortest ${f(routes[0]!)} m, median ${f(routes[Math.floor(routes.length / 2)]!)} m (no route ${unreach}) | first contact if both run at each other: ${f(routes[0]! / RUN / 2)} s |`);
    // Objectives: flags and hills.
    for (const o of r.map.entities.filter((e) => e.kind === 'flag' || e.kind === 'hill') as Any[]) {
      const at = P(o);
      const de = Math.min(...E.map((p) => path(p, at))), dt = Math.min(...T.map((p) => path(p, at)));
      const seeE = E.filter((p) => los(p, at)).length, seeT = T.filter((p) => los(p, at)).length;
      log(`| ${o.kind} ${o.id}${o.faction ? ` (${o.faction})` : ''} at (${at.x}, ${at.y}, ${at.z}) | route from nearest embers start ${f(de)} m (${f(de / RUN)} s), tide ${f(dt)} m (${f(dt / RUN)} s), difference ${f(Math.abs(de - dt))} m | starts that see it: embers ${seeE}, tide ${seeT} |`);
    }
    // FFA shared starts.
    if (F.length) {
      const nn = F.map((a, i) => Math.min(...F.filter((_, j) => j !== i).map((b) => Math.hypot(a.x - b.x, a.z - b.z)))).sort((a, b) => a - b);
      let lp = 0, ls = 0;
      for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) { lp++; if (los(F[i]!, F[j]!)) ls++; }
      log(`| shared (FFA) starts | ${F.length} | nearest neighbour min ${f(nn[0]!)} m, median ${f(nn[Math.floor(nn.length / 2)]!)} m | pairs in sight ${ls} of ${lp} |`);
    }
  }
}, 600000);
