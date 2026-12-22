// How much longer are the ways round a mine that bots set out on in a match? Each way taken (circle, place, whole route) against the
// rest of the route it had. WAYS=<file> and run.ts's own variables and arguments. Nothing the bots do is changed.
import { writeFileSync as wf } from 'node:fs';
const U = new URL('../../../packages/shared/src/', import.meta.url).href, { BotBrain }: any = await import(`${U}bots/brain.ts`), { Match }: any = await import(`${U}match.ts`);
const B = BotBrain.prototype, way = B.proxWay, via = B.proxVia, log: any[] = [], H = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z), len = (p: any[]) => p.reduce((a, q, i) => (i ? a + H(p[i - 1], q) : 0), 0), r1 = (p: any) => [p.x, p.y, p.z].map((x) => +x.toFixed(1));
let n = -1, got: any = null; const step = Match.prototype.step, seen = new WeakSet(); Match.prototype.step = function () { if (!seen.has(this)) { seen.add(this); n++; } return step.call(this); };
B.proxVia = function (this: any, v: any, goal: any, id: number) { const g = via.call(this, v, goal, id); if (g) got = g; return g; };
B.proxWay = function (this: any, v: any, yaw: number, f: boolean) {
  const c = this.minesRounded, old = [v.self.pos, ...this.path.slice(this.pathIndex)]; got = null; const r = way.call(this, v, yaw, f); if (this.minesRounded === c || old.length < 2) return r;
  let kind = 'circle', now = this.path; if (got) { kind = got.route ? 'whole route' : 'place'; if (!got.route) now = null; } else if (this.mineDetour) kind = 'whole route';
  const goal = old.at(-1), l = now ? len(now) : got.there + len(v.nav.findPath(got.pos, goal, 0, false, this.coverRoutes, this.agile(v), this.tall(v)) ?? [got.pos, goal]);
  log.push({ match: n, tick: v.tick, bot: v.self.slot, kind, plain: +len(old).toFixed(1), way: +l.toFixed(1), at: r1(v.self.pos), goal: r1(goal), mines: v.prox.filter((m: any) => H(m.pos, v.self.pos) < 9).map((m: any) => m.id) }); return r;
};
process.on('exit', () => wf(process.env.WAYS!, JSON.stringify(log)));
await import('./run.ts');
