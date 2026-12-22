// HEAT-NEVER (measurement only). From the repo root: tsx study.ts <held|scene|match> <today|proposed> <seeds> [map mode]
import { readFileSync } from 'node:fs';
const root = process.cwd(), T = `${root}/packages/shared`;
const X: any = await import(`${T}/src/index.ts`), M: any = await import(`${T}/src/match.ts`), H: any = await import(`${T}/test/kit20.ts`), { makeMap }: any = await import(`${T}/test/helpers.ts`);
await Promise.all([X.initPhysics(), M.initNavigation()]);
const [what, arm, seedList, mapId, mode] = process.argv.slice(2) as string[]; const seeds = seedList!.split(',').map(Number);
const PROPOSED: Record<string, number> = { 'core.mount_mg': 0.032, 'core.speeder_guns': 0.078 };
if (arm === 'proposed') for (const [k, v] of Object.entries(PROPOSED)) X.getWeapon(k).heat.perShot = v;
const log = (o: object) => console.log(JSON.stringify({ what, arm, ...o }));
const yard = (w: number, d: number, ents: any[] = [], spawns = [[0, 0, 0]]) => { const t = []; for (let x = 0; x < w; x++) for (let y = 0; y < d; y++) t.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 }); const m = makeMap(t, spawns); m.entities.push(...ents); return H.loaded(m); };
const mountE = (model: string, position: number[], yaw = 0) => ({ id: 'mount_a', kind: 'mount', model, position, yaw, faction: null, respawnSeconds: null });
const free = { scoreLimit: 0, timeLimitSeconds: 0 };

if (what === 'held') {
  for (const [model, weapon] of [['turret_mg', 'core.mount_mg'], ['gun_jeep', 'core.mount_mg'], ['speeder', 'core.speeder_guns'], ['skyfighter', 'core.speeder_guns'], ['tank', 'core.tank_cannon'], [null, 'core.stormvolt'], [null, 'core.freeze_ray']] as [string | null, string][]) for (const rapid of [false, true]) for (const style of weapon === 'core.stormvolt' ? ['held', 'clicked'] : ['held']) {
    const doc = yard(5, 5, model ? [mountE(model, [16, 0, 16])] : []), m: any = new M.Match(doc, { ...X.rulesForMode(doc, 'core.deathmatch'), ...free }, 1), me = m.addHuman('me'), d = new H.Driver(m, me); d.input();
    let gun: any;
    if (model) {
      const mt = m.mounts[0]; me.move = { pos: { x: mt.pos.x + 2, y: 0, z: mt.pos.z }, velY: 0, grounded: true }; if (!m.enterMount(me)) { log({ model, weapon, fail: 'no seat' }); continue; }
      const seat = mt.def.seats.findIndex((s: any) => s.weapon === weapon); if (me.mount.seat !== seat) { mt.seats[me.mount.seat] = null; mt.seats[seat] = me.slot; me.mount.seat = seat; } gun = mt.guns[seat];
    } else { const def = X.getWeapon(weapon); me.weapons.clear(); gun = { def, mag: 0, reserve: 0, alt: 0, heat: 0 }; me.weapons.set(X.weaponCode(def), gun); me.current = X.weaponCode(def); for (let i = 0; i < 90; i++) d.input(); }
    let shots = 0, peak = 0, first: number | null = null, shotsFirst: number | null = null, cooled: number | null = null, last = 0, locked = 0; if (gun.shells !== undefined) gun.shells = 999;
    for (let k = 0; k < 3600; k++) {
      me.health = 100; if (gun.shells !== undefined) gun.shells = 999; if (rapid) me.power.rapid = 600;
      d.input({ buttons: style === 'clicked' && k % 2 ? 0 : X.BUTTON_FIRE, yaw: me.yaw });
      const h = gun.heat ?? 0; if (h > last + 1e-9) shots++; last = h; peak = Math.max(peak, h);
      if (gun.overheated) { locked++; if (first === null) { first = k / 60; shotsFirst = shots; } } else if (first !== null && cooled === null) cooled = k / 60 - first;
    }
    log({ model, weapon, rapid, style, shots60s: shots, peak: +peak.toFixed(3), overheatsAt: first && +first.toFixed(2), shotsFirst, cool: cooled && +cooled.toFixed(2), lockedShare: +(locked / 3600).toFixed(3) });
  }
}
/** Damage, kills and trigger time of the mounted guns, with the heat each number would have given. */
function meter(m: any) {
  const by: any = {}, W = (k: string) => (by[k] ??= { damage: 0, kills: 0, shots: 0, manned: 0, locked: 0, overheats: 0, peak: 0, bursts: [], would: 0, wouldPeak: 0 }), st = new Map<any, any>(), damage = m.damage;
  m.damage = function (v: any, n: number, a: any, w: string, ...r: any[]) { const h = v.health + (v.armor ?? 0); damage.call(this, v, n, a, w, ...r); if (a && a !== v && w in PROPOSED) { W(w).damage += Math.max(0, h - Math.max(0, v.health) - (v.armor ?? 0)); if (!v.alive) W(w).kills++; } };
  return { by, tick() { for (const mt of m.mounts) mt.guns.forEach((g: any, i: number) => {
    if (!g || !(g.def.id in PROPOSED)) return; const r = W(g.def.id), s = st.get(g) ?? { start: -1, last: -99, heat: 0, hot: false, was: false }; st.set(g, s);
    const fired = g.firedTick === m.tick; if (mt.seats[i] !== null && mt.alive) r.manned++;
    if (fired) { r.shots++; if (m.tick - s.last > 30) { if (s.start >= 0) r.bursts.push((s.last - s.start) / 60); s.start = m.tick; } s.last = m.tick; s.heat = Math.min(1, s.heat + PROPOSED[g.def.id]!); if (s.heat >= 1 && !s.hot) { s.hot = true; r.would++; } }
    else { s.heat = Math.max(0, s.heat - g.def.heat.coolPerTick); if (s.heat === 0) s.hot = false; }
    r.wouldPeak = Math.max(r.wouldPeak, s.heat); r.peak = Math.max(r.peak, g.heat ?? 0); if (g.overheated) { r.locked++; if (!s.was) r.overheats++; } s.was = !!g.overheated;
  }); }, done() { for (const [g, s] of st) if (s.start >= 0) W(g.def.id).bursts.push((s.last - s.start) / 60); return by; } };
}
if (what === 'scene') for (const seed of seeds) for (const who of ['holder']) {
  const doc = yard(8, 5, [mountE('turret_mg', [8, 0, 16], Math.PI / 2)], [[4, 0, 16], [52, 0, 4], [52, 0, 28]]), rules = { ...X.rulesForMode(doc, 'core.tdm'), teamSizes: [1, 6], ...free, respawnDelayTicks: 60 }, m: any = new M.Match(doc, rules, seed);
  const g = who === 'bot' ? m.addBot('gunner', { ...X.CORE_BOT_PROFILES[3], tags: [] }, X.BOT_DIFFICULTIES.normal, true) : m.addHuman('gunner'); const other = m.teams.map((t: any) => t.id).find((t: string) => t !== g.faction);
  const foes = Array.from({ length: 6 }, (_, i) => m.addBot(`f${i}`, X.CORE_BOT_PROFILES[i % X.CORE_BOT_PROFILES.length], X.BOT_DIFFICULTIES.normal, true, { team: other })); m.step();
  const mt = m.mounts[0], me = meter(m); let seq = 0;
  for (let k = 0; k < 60 * 60; k++) {
    g.health = 100; mt.health = 400; if (!g.mount && g.alive) { g.move = { pos: { x: mt.pos.x - 1.5, y: 0, z: mt.pos.z }, velY: 0, grounded: true }; m.enterMount(g); }
    if (who === 'holder') { let t: any = null, best = 1e9; for (const f of foes) { const dd = Math.hypot(f.move.pos.x - g.move.pos.x, f.move.pos.z - g.move.pos.z); if (f.alive && dd < best && f.move.pos.x > mt.pos.x + 2) { best = dd; t = f; } } const p = g.move.pos, y = t ? Math.atan2(t.move.pos.x - p.x, t.move.pos.z - p.z) : g.yaw; m.queueInputs(g.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: y, pitch: t ? Math.atan2(t.move.pos.y + 1.1 - (p.y + 1.6), best) : 0, buttons: X.BUTTON_FIRE }]); }
    m.step(); me.tick();
  }
  log({ who, seed, ...me.done()['core.mount_mg'] });
}
if (what === 'match') for (const seed of seeds) {
  const doc = H.loaded(JSON.parse(readFileSync(`${root}/maps/${mapId}.json`, 'utf8'))), rules = { ...X.rulesForMode(doc, mode), ...free }, n = rules.teamSizes?.length ? rules.teamSizes.reduce((a: number, b: number) => a + b, 0) : 24, m: any = new M.Match(doc, rules, seed);
  for (let i = 0; i < n; i++) m.addBot(`bot${i}`, X.CORE_BOT_PROFILES[i % X.CORE_BOT_PROFILES.length], X.BOT_DIFFICULTIES.normal, true);
  const me = meter(m); let kills = 0; for (let k = 0; k < 180 * 60; k++) { for (const e of m.step()) if (e.e === 'kill') kills++; me.tick(); }
  log({ map: mapId, seed, players: n, kills, by: me.done() });
}
