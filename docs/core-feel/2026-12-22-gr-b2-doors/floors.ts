// GR-B2: floors that can give way (Scenario.surfaces) on the maps where the openings take every place: how many have
// ground a route can use, and how often a bot's route crosses one, standing or gone. Measuring only.
import { writeFileSync } from 'node:fs';
const T = new URL('../../../packages/shared/src/', import.meta.url).href;
const { Match }: any = await import(`${T}sim/match.ts`), { BotBrain }: any = await import(`${T}bots/brain.ts`);
const all: any[] = [], byNav = new WeakMap(), P = Match.prototype, step = P.step, B = BotBrain.prototype, blocked = B.pathBlocked;
const up = (o: any, k: string, n = 1) => (o[k] = (o[k] ?? 0) + n);
P.step = function (this: any) {
  if (this.phase === 'playing' && !this.dd) {
    const s = this.scenario, list = s.surfaceList(), nav = this.nav, keep = [nav.goneFlag, nav.surfacePolys, nav.goneNow];
    // (NavWorld's own rule for which ground is a surface's, asked with every place free; then put back as it was.)
    nav.markOpenings(list.map((x: any) => x.box), 0); const polys = nav.surfacePolys.map((p: any[]) => p.length); [nav.goneFlag, nav.surfacePolys, nav.goneNow] = keep;
    const kind = (x: any) => x.mover !== undefined ? 'moving block' : x.d.block ? `block: ${x.d.block.e.behaviour}` : `prop: ${s.map.entities[x.d.i]?.kind ?? '?'} ${s.map.entities[x.d.i]?.type ?? s.map.entities[x.d.i]?.asset ?? s.map.entities[x.d.i]?.variant ?? ''}`;
    this.dd = { map: s.map.metadata.id, tracked: !!keep[0], n: list.length, plans: 0, cross: {}, crossGone: {}, kinds: {}, ground: {}, sc: s, f: list.map((x: any, i: number) => ({ b: x.box, kind: kind(x), on: polys[i] > 0, i })) };
    for (const x of this.dd.f) { up(this.dd.kinds, x.kind); if (x.on) up(this.dd.ground, x.kind); }
    this.dd.f = this.dd.f.filter((x: any) => x.on); byNav.set(nav, this.dd); all.push(this.dd);
  }
  if (this.dd && this.tick % 10 === 0) this.dd.gone = this.scenario.surfacesGone();
  return step.call(this);
};
B.pathBlocked = function (this: any, view: any) {
  const f = byNav.get(view.nav); if (f?.f.length) {
    f.plans++; let a = view.self.pos; const seen = new Set<number>();
    for (const c of this.path) { const n = Math.max(1, Math.ceil(Math.hypot(c.x - a.x, c.z - a.z) / 0.4)); for (let i = 0; i <= n; i++) { const x = a.x + ((c.x - a.x) * i) / n, y = a.y + ((c.y - a.y) * i) / n, z = a.z + ((c.z - a.z) * i) / n; for (const s of f.f) if (!seen.has(s.i) && x > s.b.min.x && x < s.b.max.x && z > s.b.min.z && z < s.b.max.z && Math.abs(y - s.b.max.y) < 0.4) { seen.add(s.i); up(f.gone?.[s.i] ? f.crossGone : f.cross, s.kind); } } a = c; }
  }
  return blocked.call(this, view);
};
process.on('exit', () => process.env.OUT && writeFileSync(process.env.OUT, JSON.stringify(all.map(({ f, sc, gone, ...r }) => r))));
await import('../../../packages/server/src/tools/bot-report.ts');
