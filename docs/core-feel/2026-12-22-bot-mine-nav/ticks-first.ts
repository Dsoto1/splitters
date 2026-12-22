// What the mine rules cost a tick. TREE=<checkout> ARM=none|main|both BOTS=24 SECONDS=120 SEEDS=1,2 npx tsx ticks.ts <map>   (from packages/server)
// ARM=rank: only the cost of a route search on the maps given. Eight mines at the busiest places (found by a first match without any).
const TREE = process.env.TREE!, T = `file://${TREE}/packages/shared/src/`, { readFileSync } = await import('node:fs');
const I: any = await import(`${T}index.ts`), { Match, initNavigation }: any = await import(`${T}match.ts`), { BOT_SWITCHES, BotBrain }: any = await import(`${T}bots/brain.ts`), { THROWABLE_DEFS, throwableWeaponId }: any = await import(`${T}sim/weapons.ts`), { NavWorld }: any = await import(`${T}nav/index.ts`);
await Promise.all([I.initPhysics(), initNavigation()]);
const { ARM = 'both' } = process.env, BOTS = +(process.env.BOTS ?? 24), SECONDS = +(process.env.SECONDS ?? 120), SEEDS = (process.env.SEEDS ?? '1').split(',').map(Number);
const load = (id: string) => { const r = I.loadMap(JSON.parse(readFileSync(`${TREE}/maps/${id}.json`, 'utf8'))); if (!r.ok) throw new Error(id); return r.map; };
const make = (map: any, seed: number) => { const m: any = new Match(map, { ...I.DEFAULT_RULES['core.tdm'], teamSizes: [BOTS / 2, BOTS / 2], scoreLimit: 0, timeLimitSeconds: 0 }, seed); for (let i = 0; i < BOTS; i++) m.addBot(`b${i}`, I.CORE_BOT_PROFILES[i % I.CORE_BOT_PROFILES.length], I.BOT_DIFFICULTIES.normal, true); return m; };
const q = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))]!, r2 = (x: number) => Math.round(x * 100) / 100;
if (ARM === 'rank') for (const id of process.argv.slice(2)) {
  const m = make(load(id), 1), s = m.spawnPoints.map((x: any) => x.pos), t: number[] = []; for (let i = 0; i < 60; i++) m.step();
  for (let i = 0; i < 400; i++) { const a = s[(i * 7) % s.length], b = s[(i * 13 + 5) % s.length]; m.nav.noRoute?.clear(); const t0 = performance.now(); m.nav.findPath(a, b); t.push(performance.now() - t0); }
  console.log(id.padEnd(22), 'search ms: mean', r2(t.reduce((x, y) => x + y) / t.length), '99th', r2(q(t, 0.99)));
} else for (const id of process.argv.slice(2)) {
  const map = load(id), heat = new Map<string, { n: number; pos: any }>(); let m = make(map, 99);
  for (let k = 0; k < 3600; k++) { m.step(); if (k % 15 === 0) for (const c of m.combatants()) if (c.alive && c.move.grounded) { const p = c.move.pos, key = [p.x, p.y, p.z].map((v: number) => Math.round(v / 3)).join(), h = heat.get(key) ?? heat.set(key, { n: 0, pos: { ...p } }).get(key)!; h.n++; } }
  const spots: any[] = []; for (const h of [...heat.values()].sort((a, b) => b.n - a.n)) if (spots.length < 8 && !m.spawnPoints.some((s: any) => Math.hypot(s.pos.x - h.pos.x, s.pos.z - h.pos.z) < 6) && spots.every((s) => Math.hypot(s.x - h.pos.x, s.z - h.pos.z) > 10)) spots.push(h.pos);
  for (const k of ['minePass', 'mineRound', 'minePop']) BOT_SWITCHES[k] = ARM === 'both';
  const all: number[] = [], own: number[] = [], searches: number[] = [], vias: number[] = []; let inVia = 0, n = 0, v = 0, ms = 0;
  const via = BotBrain.prototype.proxVia, fp = NavWorld.prototype.findPath, way = BotBrain.prototype.proxWay;
  BotBrain.prototype.proxVia = function (...a: any[]) { inVia++; v++; try { return via.apply(this, a); } finally { inVia--; } };
  BotBrain.prototype.proxWay = function (...a: any[]) { const t = performance.now(); try { return way.apply(this, a); } finally { ms += performance.now() - t; } };
  // The search between the blasts (NavWorld.wayBetween): how many a tick, how long each, found or none.
  const wb = NavWorld.prototype.wayBetween, WB: [number, boolean][] = [], perTick: number[] = []; let nw = 0; if (wb) NavWorld.prototype.wayBetween = function (...a: any[]) { const t = performance.now(), r = wb.apply(this, a); WB.push([performance.now() - t, !!r]); nw++; return r; };
  const W: any[] = []; let cur: any = null; const tm = (o: any, k: string, name: string) => { const f = o[k]; o[k] = function (...a: any[]) { if (!cur) return f.apply(this, a); const t = performance.now(); try { return f.apply(this, a); } finally { cur[name] = (cur[name] ?? 0) + performance.now() - t; cur[name + 'N'] = (cur[name + 'N'] ?? 0) + 1; } }; };
  const NP = NavWorld.prototype; tm(NP, 'polysNear', 'near'); tm(NP, 'graph', 'graph'); tm(NP, 'routable', 'routable'); tm(NP, 'findPathNow', 'detour'); { const f = NP.wayBetween; let c = 0; NP.wayBetween = function (...a: any[]) { const T: number[] = []; let r: any; for (let k = 0; k < (c < 6 ? 5 : 1); k++) { const t = performance.now(); r = f.apply(this, a); T.push(r2(performance.now() - t)); } c++; if (cur) { cur.between = T[0]; cur.again = T.slice(1).join(' '); } return r; }; }
  { const f = NP.findPathClear; NP.findPathClear = function (...a: any[]) { const t = performance.now(); cur = { k: m.tick }; try { const r = f.apply(this, a); cur.got = !!r; return r; } finally { cur.all = performance.now() - t; W.push(cur); cur = null; } }; }
  // (On a longer way: its route again, two whole-map searches at most; part of the rules' cost.)
  const keep = BotBrain.prototype.keepDetour; if (keep) BotBrain.prototype.keepDetour = function (...a: any[]) { const t = performance.now(); inVia++; try { return keep.apply(this, a); } finally { inVia--; ms += performance.now() - t; } };
  NavWorld.prototype.findPath = function (...a: any[]) { if (inVia) n++; return fp.apply(this, a); };
  for (const seed of SEEDS) {
    m = make(map, seed); const up = spots.map(() => ({ id: -1, gone: -1e9 })), sides = m.teams.map((t: any) => t.id);
    for (let k = 0; k < SECONDS * 60; k++) {
      if (ARM !== 'none' && k > 300) up.forEach((s, i) => { if (m.projectiles.some((p: any) => p.id === s.id)) return; if (s.id >= 0) { s.id = -1; s.gone = k; } if (k - s.gone < 600) return; const by = m.combatants().find((c: any) => c.faction === sides[i % 2]); if (m.combatants().some((c: any) => c.alive && Math.hypot(c.move.pos.x - spots[i].x, c.move.pos.z - spots[i].z) < 5)) return; s.id = m.nextProjectileId++; m.projectiles.push({ id: s.id, owner: by.slot, by, side: by.faction, spec: THROWABLE_DEFS.mine.projectile, weapon: throwableWeaponId('mine'), pos: { ...spots[i] }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 1e9, age: 0, stuck: true, armAt: m.tick }); });
      n = v = ms = nw = 0; const t = performance.now(); m.step(); const d = performance.now() - t; m.drainEvents?.();
      if (k > 600) { all.push(d); own.push(ms); searches.push(n); vias.push(v); perTick.push(nw); }
    }
  }
  const top = all.map((d, i) => [d, own[i]!, searches[i]!, vias[i]!]).sort((a, b) => b[0]! - a[0]!).slice(0, 5);
  // The ticks the rules took longest in: tick, rules ms, whole ms, route searches in it, bots looking.
  const topRules = own.map((o, i) => [i, o, all[i]!, searches[i]!, vias[i]!]).sort((a, b) => b[1]! - a[1]!).slice(0, 6);
  console.log('CLEAR', id, W.length, 'calls'); const rd = (o: any) => JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v]))); W.forEach((w, i) => (w.i = i)); for (const w of [...W].sort((a, b) => b.all - a.all).slice(0, 12)) console.log('  ', rd(w));
  console.log(JSON.stringify({ map: id, arm: ARM, topRules: topRules.map((x) => x.map(r2)), between: { calls: WB.length, none: WB.filter((x) => !x[1]).length, medMs: r2(q(WB.map((x) => x[0]), 0.5) ?? 0), p95Ms: r2(q(WB.map((x) => x[0]), 0.95) ?? 0), maxMs: r2(Math.max(0, ...WB.map((x) => x[0]))), over6: WB.filter((x) => x[0] > 6).length, mostATick: Math.max(0, ...perTick), ticksWith2: perTick.filter((x) => x > 1).length }, ticks: all.length, tick: { mean: r2(all.reduce((a, b) => a + b) / all.length), p99: r2(q(all, 0.99)), max: r2(Math.max(...all)) }, rules: { mean: r2(own.reduce((a, b) => a + b) / own.length), p99: r2(q(own, 0.99)), max: r2(Math.max(...own)) }, searches: { ticksWithAny: searches.filter(Boolean).length, max: Math.max(...searches), p999: q(searches, 0.999) }, mostBotsATick: Math.max(...vias), top: top.map((x) => x.map(r2)) }));
}
process.exit(0);
