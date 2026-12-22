// GR-B2: which openings past the 14th are ever shut to a bot, and what that costs in matches. Measuring only.
// From packages/server:  OUT=c.json npx tsx doors.ts <bot-report's arguments>
// Openings are Scenario.openings()' own list, in its order: routes know the first OPENING_BITS (14).
import { writeFileSync } from 'node:fs';
const T = new URL('../../../packages/shared/src/', import.meta.url).href;
const { Match }: any = await import(`${T}sim/match.ts`), { BotBrain }: any = await import(`${T}bots/brain.ts`);
const N = 14, all: any[] = [], byNav = new WeakMap(), P = Match.prototype, step = P.step, B = BotBrain.prototype, blocked = B.pathBlocked;
const up = (o: any, k: string, n = 1) => (o[k] = (o[k] ?? 0) + n);
/** Every opening: what it is, whether it can ever be shut to somebody, and whether a route can go through it at all. */
function census(m: any) {
  const s = m.scenario, rules = s.map.logic.rules, nav = m.nav, out: any[] = [], boxes = s.openings();
  const by = (id: string, t: string[]) => rules.some((r: any) => r.do.some((a: any) => a.target === id && t.includes(a.type)));
  for (const d of s.doors.values()) out.push({ kind: 'door', id: d.e.id, why: [d.e.locked && 'locked', !d.e.auto && 'not automatic', d.e.team && 'team', by(d.e.id, ['door_lock']) && 'locked by logic'].filter(Boolean) });
  for (const d of s.destructibles.values()) if (d.b.blocksPaths) out.push({ kind: d.b.glass ? 'window' : 'boards or wall', id: d.id, why: ['until broken'] });
  boxes.forEach((b: any, k: number) => {
    // (As NavWorld.markOpenings looks: ground of the navmesh under its footprint, at its foot.)
    let on = 0, n = 0; const o = b.obox, y = b.min.y + 0.3, h = o ? o.half : { x: (b.max.x - b.min.x) / 2, z: (b.max.z - b.min.z) / 2 }, c = o ? o.center : { x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2 }, cs = Math.cos(o?.yaw ?? 0), sn = Math.sin(o?.yaw ?? 0);
    for (let x = -h.x; x <= h.x + 1e-6; x += 0.25) for (let z = -h.z; z <= h.z + 1e-6; z += 0.25) { n++; const r = nav.query.findNearestPoly({ x: c.x + x * cs + z * sn, y, z: c.z - x * sn + z * cs }, { halfExtents: { x: 0.15, y: 0.9, z: 0.15 } }); if (r.success && r.nearestRef && r.isOverPoly) on++; }
    out[k].ground = on / n; out[k].at = [c.x, b.min.y, c.z].map((v) => Math.round(v * 10) / 10); out[k].k = k;
  });
  return out;
}
const same = (a: any, b: any) => a.min.x === b.min.x && a.min.y === b.min.y && a.min.z === b.min.z && a.max.x === b.max.x && a.max.z === b.max.z;
B.pathBlocked = function (this: any, view: any) {
  const hit = blocked.call(this, view), f = byNav.get(view.nav); if (!f) return hit;
  f.plans++;
  if (!hit) { this.shutBy = null; return hit; }
  let k = f.boxes.findIndex((b: any) => same(b, hit)); const side = k < 0 ? 'portal' : k < N ? 'known' : 'past';
  up(f.hits, side); if (!this.shutBy) up(f.spells, side); up(f.at, `${k}`); this.shutBy = { side, k };
  return hit;
};
P.step = function (this: any) {
  if (this.phase === 'playing' && !this.dd) { this.dd = { plans: 0, hits: {}, spells: {}, at: {}, held: {}, still: {}, long: {}, alive: 0, boxes: this.scenario.openings(), census: census(this), map: this.map.metadata?.id ?? this.map.id }; byNav.set(this.nav, this.dd); all.push(this.dd); }
  // PRESS=1, the worst case: every button that shuts or locks a door is pressed again and again (each at most once in 45 s), as players would.
  if (process.env.PRESS && this.phase === 'playing') {
    const sc = this.scenario; this.shutters ??= [...sc.buttons.values()].filter((b: any) => sc.map.logic.rules.some((r: any) => r.when.event === 'button_pressed' && r.when.target === b.e.id && r.do.some((a: any) => a.type === 'door_close' || a.type === 'door_lock'))).map((b: any, i: number) => ({ b, at: this.tick + 300 + i * 60 }));
    for (const x of this.shutters) if (this.tick >= x.at && x.b.enabled && this.tick >= x.b.readyAt) { x.at = this.tick + 2700; x.b.used = true; x.b.readyAt = this.tick + Math.round(x.b.e.cooldownSeconds * 60); this.dd.pressed = (this.dd.pressed ?? 0) + 1; sc.fire('button_pressed', x.b.e.id, null); }
  }
  const r = step.call(this), f = this.dd;
  if (f) for (const c of this.combatants()) if (c.bot) {
    if (!c.alive) { c.bot.shutBy = null; c.stillAt = null; continue; }
    f.alive++; const p = c.move.pos, q = c.wasAt ?? p, s = c.bot.shutBy; c.wasAt = { x: p.x, z: p.z }; if (!s) { c.shutRun = 0; continue; }
    up(f.held, s.side); if (Math.hypot(p.x - q.x, p.z - q.z) * 60 < 0.5) up(f.still, s.side);
    c.shutRun = (c.shutRun ?? 0) + 1; if (c.shutRun === 600) up(f.long, s.side);
  }
  return r;
};
process.on('exit', () => process.env.OUT && writeFileSync(process.env.OUT, JSON.stringify(all.map(({ boxes, ...f }) => f))));
await import('../../../packages/server/src/tools/bot-report.ts');
