// bot-report with fixed Proximity Mines on the floor; nothing of this is in the game. From packages/server:
//   ARM=main LAYOUT=l.json SWAP=0 OUT=c.json npx tsx run.ts <bot-report's arguments>
// FF=on: team damage on. ff: hurt and killed by mines, by whose they are (self, mate, enemy), and by how each went off (shot or stepped on).
// ARM: none | main (stop at every mine) | own | shoot | round | both | ignore (no mine a hazard: a bound only)
import { readFileSync, writeFileSync } from 'node:fs';
const T = new URL('../../../packages/shared/src/', import.meta.url).href;
const { Match }: any = await import(`${T}match.ts`), { BOT_SWITCHES }: any = await import(`${T}bots/brain.ts`), { THROWABLE_DEFS, throwableWeaponId }: any = await import(`${T}sim/weapons.ts`);
const { ARM = 'none', LAYOUT, SWAP, OUT, FF } = process.env, P = Match.prototype, D3 = (a: any, b: any) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
BOT_SWITCHES.minePass = ARM !== 'main'; BOT_SWITCHES.mineRound = ARM === 'round' || ARM === 'both'; BOT_SWITCHES.minePop = ARM === 'shoot' || ARM === 'both';
if (ARM === 'ignore') P.armedMines = () => [];
// Who shot each mine and whether it meant to (its popPlan), who set it off by walking in, and each hurt player's distance.
const popper = new WeakMap(), shootMines = P.shootMines; let going: any = null, firing: any = null;
for (const [k, of] of [['fireNow', (c: any) => c], ['meleeTrace', (c: any) => c], ['bulletSegment', (b: any) => b.by], ['runSentry', (m: any) => m.owner ?? null]] as [string, (x: any) => any][]) {
  const was = P[k]; if (!was) throw new Error(k);
  P[k] = function (this: any, x: any, ...r: any[]) { const f = firing; firing = { who: of(x), via: k }; try { return was.call(this, x, ...r); } finally { firing = f; } };
}
P.shootMines = function (this: any, o: any, d: any, n: number) {
  const was = this.projectiles.filter((p: any) => p.stuck && p.spec.shootable && !p.popped); shootMines.call(this, o, d, n);
  for (const p of was) if (p.popped) {
    const fly = this.projectiles.find((q: any) => q.pos === o), who = firing?.who ?? fly?.by ?? null;
    popper.set(p, { who, via: firing?.via ?? (fly ? 'thrown' : '?'), meant: who?.bot?.popPlan?.id === p.id, from: who?.move ? +D3(chest(who), p.pos).toFixed(1) : null });
  }
};
const chest = (c: any) => ({ x: c.move.pos.x, y: c.move.pos.y + 0.9, z: c.move.pos.z });
const damage = P.damage, explode = P.explode, MINE = throwableWeaponId('mine'), bangs = new WeakMap(); let how = 'other';
const ffOf = (m: any) => bangs.get(m) ?? (bangs.set(m, { hits: {}, dmg: {}, kills: {}, bangs: {}, log: [] }), bangs.get(m)), up = (o: any, k: string, n = 1) => (o[k] = (o[k] ?? 0) + n);
P.explode = function (this: any, p: any, at: any) { if (p.weapon !== MINE) return explode.call(this, p, at); how = p.popped ? 'shot' : 'stepped'; going = p; up(ffOf(this).bangs, how); try { return explode.call(this, p, at); } finally { how = 'other'; going = null; } };
P.damage = function (this: any, v: any, n: number, by: any, w: string, ...rest: any[]) {
  if (w !== MINE) {
    const h = v.health, was = v.alive; damage.call(this, v, n, by, w, ...rest);
    // (Proof that team damage is on: what any other weapon does to a teammate.)
    if (FF && was && by && by !== v && !this.hostile(by, v) && v.health < h) { up(ffOf(this).dmg, 'mate:other', h - Math.max(0, v.health)); if (!v.alive) up(ffOf(this).kills, 'mate:other'); }
    return;
  }
  const h = v.health, was = v.alive; damage.call(this, v, n, by, w, ...rest); const lost = h - Math.max(0, v.health); if (!was || (lost <= 0 && v.alive)) return;
  const k = `${by === v ? 'self' : by && !this.hostile(by, v) ? 'mate' : 'enemy'}:${how}`, f = ffOf(this); up(f.hits, k); up(f.dmg, k, lost); if (!v.alive) up(f.kills, k);
  // side: whose mine, seen from the one hurt; shooter: seen from the one hurt too.
  const q = popper.get(going), rel = (c: any) => (!c ? '?' : c === v ? 'self' : this.hostile(c, v) ? 'enemy' : 'mate'), foe = how === 'stepped' ? this.actors().filter((c: any) => c.alive && this.hostile(by, c)).sort((a: any, b: any) => D3(chest(a), going.pos) - D3(chest(b), going.pos))[0] : null;
  f.log.push({ tick: this.tick, side: rel(by), how, by: how === 'shot' ? rel(q?.who) : rel(foe), meant: q?.meant ?? null, from: q?.from ?? null, via: q?.via ?? null, dist: +D3(chest(v), going.pos).toFixed(1), lost: Math.round(lost), died: !v.alive });
};
const spots0 = LAYOUT ? JSON.parse(readFileSync(LAYOUT, 'utf8')) : [], all: any[] = [], step = P.step;
P.step = function (this: any) {
  if (FF && this.rules.friendlyFire !== FF) this.rules = { ...this.rules, friendlyFire: FF };
  if (spots0.length && this.phase === 'playing') {
    if (!this.fx) all.push([this, (this.fx = { s: spots0.map((l: any) => ({ pos: l.pos, side: SWAP === '1' ? 1 - l.side : l.side, id: -1, gone: -1e9, near: new Map() })), ticks: 0, standing: 0, gone: 0, alive: 0, inBlast: 0, walked: spots0.map(() => 0) })]);
    const f = this.fx, live = new Map(this.projectiles.map((p: any) => [p.id, p])), who = this.actors(), sides = [...new Set(who.map((c: any) => c.faction))].filter((x) => x !== null).sort(); f.ticks++;
    const armed = f.s.map((s: any) => live.get(s.id)).filter((p: any) => p && this.tick >= p.armAt);
    for (const c of who) if (c.alive && !c.mount && c.bot) { f.alive++; if (armed.some((p: any) => D3({ x: c.move.pos.x, y: c.move.pos.y + 0.9, z: c.move.pos.z }, p.pos) < 4 && this.hostile(this.firedBy(p), c))) f.inBlast++; }
    f.s.forEach((s: any, i: number) => {
      // Visits: a bot of the side the mine is against coming within 6 m of the place (once each 5 s), mine standing or not.
      for (const c of who) if (c.alive && !c.mount && c.faction !== sides[s.side] && D3(c.move.pos, s.pos) < 6) { if (this.tick - (s.near.get(c.slot) ?? -1e9) > 300) f.walked[i]++; s.near.set(c.slot, this.tick); }
      if (ARM === 'none') return;
      if (s.id >= 0 && live.has(s.id)) return void f.standing++;
      if (s.id >= 0) { s.id = -1; s.gone = this.tick; f.gone++; }
      if (this.tick - s.gone < 1800 || who.some((c: any) => c.alive && D3(c.move.pos, s.pos) < 6)) return;
      const by = who.find((c: any) => c.faction === sides[s.side]); if (!by) return;
      s.id = this.nextProjectileId++;
      this.projectiles.push({ id: s.id, owner: by.slot, by, side: by.faction, spec: THROWABLE_DEFS.mine.projectile, weapon: throwableWeaponId('mine'), pos: { ...s.pos }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 1e9, age: 0, stuck: true, armAt: this.tick + 72 });
    });
  }
  return step.call(this);
};
process.on('exit', () => OUT && writeFileSync(OUT, JSON.stringify(all.map(([m, f]) => { const b = m.combatants().map((c: any) => c.bot).filter(Boolean), sum = (k: string) => b.reduce((a: number, x: any) => a + (x[k] ?? 0), 0); return { standing: f.standing / f.ticks, gone: f.gone, alive: f.alive, inBlast: f.inBlast, walked: f.walked, rounds: sum('minesRounded'), ff: ffOf(m), vias: 0, pops: sum('proxPopped') }; }))));
await import('../../../packages/server/src/tools/bot-report.ts');
