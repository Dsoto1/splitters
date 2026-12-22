// How often does a bot shoot a mine although a longer safe way exists, and how much longer is it? run.ts with each shot set out on
// checked against the whole-route search with the mines' ground closed (NavWorld.findPathClear) and the 16 places, no limit on length.
// COUNT=<file> and run.ts's own variables and arguments. Nothing the bots do is changed.
import { writeFileSync as wf } from 'node:fs';
const U = new URL('../../../packages/shared/src/', import.meta.url).href;
const { BotBrain }: any = await import(`${U}bots/brain.ts`); const B = BotBrain.prototype, way = B.proxWay, log: any[] = [], H = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z), R = 0.4;
// Inside a mine's blast with nothing left but to shoot it, and no way back out on any side: ticks by bot and mine.
const held: any = {}, BACK = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2];
function stuckIn(this: any, v: any) {
  const me = v.self.pos, no = this.noWayRound, m = no && v.tick - no.tick <= 120 && v.prox.find((q: any) => q.id === no.id); if (!m || this.sidestep) return;
  const d = H(me, m.pos); if (d >= m.blast + R + 0.2 || Math.abs(me.y - m.pos.y) > 1.5 || !this.canPop(v, m.pos) || !v.physics.lineOfSight({ x: me.x, y: me.y + 1.6, z: me.z }, { x: m.pos.x, y: m.pos.y + 0.15, z: m.pos.z })) return;
  const a = Math.atan2(me.x - m.pos.x, me.z - m.pos.z); if (BACK.some((o) => { const t = { x: me.x + Math.sin(a + o) * 1.5, y: me.y, z: me.z + Math.cos(a + o) * 1.5 }; return H(t, m.pos) > d + 0.3 && v.nav.walkable(me, t); })) return;
  const k = `${m.id}:${v.self.slot}`; (held[k] ??= { ticks: 0, at: [+me.x.toFixed(1), +me.y.toFixed(1), +me.z.toFixed(1)], from: v.tick }).ticks++;
}
B.proxWay = function (this: any, v: any, yaw: number, f: boolean) {
  const n = this.proxPopped, path = this.path, k = this.pathIndex, r = way.call(this, v, yaw, f); if (r === undefined && !f) stuckIn.call(this, v); if (this.proxPopped === n || !path.length) return r;
  const me = v.self.pos, goal = path[path.length - 1], len = (p: any[]) => p.reduce((a, q, i) => (i ? a + H(p[i - 1], q) : 0), 0);
  const clear = (p: any[]) => p.every((q, i) => !i || !this.proxOn(v.prox, p[i - 1], q, (o: any) => (i === 1 && H(p[0], o.pos) < o.blast + R ? o.reach : o.blast) + R));
  let best = Infinity, by = null; const put = (l: number, w: string) => { if (l < best) { best = l; by = w; } };
  const c = v.nav.findPathClear(me, goal, v.prox.map((m: any) => ({ pos: m.pos, r: m.blast + R })), v.shut ?? 0, this.coverRoutes, this.agile(v), this.tall(v)); if (c && clear(c)) put(len(c), 'whole route');
  for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 4, d = i < 8 ? 7 : 13, p = v.nav.closestPoint({ x: me.x + Math.sin(a) * d, y: me.y, z: me.z + Math.cos(a) * d }, { x: 1.5, y: 2, z: 1.5 }); if (!p) continue; const t = v.nav.findPath(me, p), o = t && v.nav.findPath(p, goal); if (t && o && clear(t) && clear(o)) put(len(t) + len(o), 'place'); }
  const rest = len([me, ...path.slice(k)]); log.push({ tick: v.tick, bot: v.self.slot, mine: this.popPlan?.id, rest: +rest.toFixed(1), way: best === Infinity ? null : +best.toFixed(1), limit: +(rest * 2.5 + 12).toFixed(1), by }); return r;
};
process.on('exit', () => wf(process.env.COUNT!, JSON.stringify({ shots: log, held: Object.values(held) })));
await import('./run.ts');
