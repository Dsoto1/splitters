/**
 * How far ahead a bot looks for a mine before it slides into cover (bots/brain.ts SLIDE_FAR), in matches. It needs the
 * distance settable from outside: `(globalThis as any).__far ?? SLIDE_FAR` where mineOnSlide reads it.
 *   cd packages/server && FAR=8 GIVE=inverter npx tsx ../../docs/bots/2026-12-29-slide-far/slides.mts <map> <mode> <bots> <seconds> <seed,seed> [set]
 * GIVE: everybody holds two of it, filled up every second (no map does that). One line a match.
 */
import { readFileSync } from 'node:fs';
const [id, mode, bots, secs, seeds, set] = process.argv.slice(2);
const root = new URL('../../../', import.meta.url).pathname;
const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, rulesForMode }: any = await import(`${root}packages/shared/src/index.ts`);
const { Match, initNavigation }: any = await import(`${root}packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${root}packages/server/src/propMeshes.ts`);
await Promise.all([initPhysics(), initNavigation()]);
const G = globalThis as any;
const FAR = Number(process.env.FAR ?? 6);
G.__far = FAR;
const kindOf = (s: any) => (s?.float ? 'inverter' : s?.rewind ? 'rewind' : s?.mine ? 'mine' : null);
for (const seed of seeds!.split(',').map(Number)) {
  const map = loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8')).map;
  const m: any = new Match(map, { ...rulesForMode(map, mode), scoreLimit: 0, timeLimitSeconds: 0, ...(set ? { weaponSet: set } : {}) }, seed, { propMeshes: readPropMesh });
  const dealer = new ProfileDealer();
  for (let i = 0; i < Number(bots); i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const o: any = { looks: 0, no: 0, other: 0, slides: 0, onSlide: 0, within2s: 0, own: 0, enemy: 0, stuck: 0, still: 0, long: 0, mineKills: 0, kills: 0 };
  const laid: any = {}, seen = new Set<number>(), was = new Map<number, number>(), until = new Map<number, number>(), slid = new Map<number, number>(), at = new Map<number, any>();
  const proto = Object.getPrototypeOf(m.combatants()[0].bot);
  if (!proto.__real) {
    const real = (proto.__real = proto.mineOnSlide);
    proto.mineOnSlide = function (v: any, yaw: number) {
      const far = G.__far;
      G.__far = 6; const a = real.call(this, v, yaw);
      G.__far = 8; const b = real.call(this, v, yaw);
      G.__far = far;
      G.__o.looks++;
      if (a !== b) G.__o.other++;
      const r = far === 8 ? b : a;
      if (r) G.__o.no++;
      return r;
    };
  }
  G.__o = o;
  const side = (s: number) => m.combatants().find((c: any) => c.slot === s)?.faction;
  const ticks = Number(secs) * TICK_RATE, times: number[] = [];
  for (let t = 0; t < ticks; t++) {
    if (process.env.GIVE && t % TICK_RATE === 0) for (const c of m.combatants()) if (c.alive) c.throwable = { kind: process.env.GIVE, count: 2 };
    const live = m.projectiles.map((p: any) => ({ p, k: kindOf(p.spec) })).filter((x: any) => x.k);
    for (const { p, k } of live) if (!seen.has(p.id)) { seen.add(p.id); laid[k] = (laid[k] ?? 0) + 1; }
    const t0 = performance.now();
    const ev = m.step();
    times.push(performance.now() - t0);
    const caught = (v: number, by: number) => {
      if (by >= 0 && v !== by && side(v) !== side(by)) o.enemy++; else o.own++;
      if (m.tick <= (until.get(v) ?? -1)) o.onSlide++;
      else if (m.tick - (slid.get(v) ?? -1e9) < TICK_RATE * 2) o.within2s++;
    };
    for (const e of ev) {
      if (e.e === 'kill') { o.kills++; if (/mine|inverter|rewind/.test(e.weapon)) { o.mineKills++; if (e.weapon.includes('mine')) caught(e.victim, e.killer ?? -1); } }
      if (e.e === 'float' && !e.pop) for (const v of e.t) caught(v, e.s);
      if (e.e === 'rewind' && !e.pop) for (const x of e.t) caught(x[0], e.s);
    }
    for (const c of m.combatants()) {
      const b = c.bot;
      const n = b.stuckCount ?? 0;
      if (n > (was.get(c.slot) ?? 0)) o.stuck++;
      was.set(c.slot, n);
      if (c.move.slide || c.move.sl) { if (!until.has(c.slot) || until.get(c.slot)! < m.tick - 1) o.slides++; until.set(c.slot, m.tick); slid.set(c.slot, m.tick); }
      const l = at.get(c.slot);
      if (!c.alive || !l || Math.hypot(l.x - c.move.pos.x, l.z - c.move.pos.z) > 0.5) at.set(c.slot, { x: c.move.pos.x, z: c.move.pos.z, t: m.tick });
      else { if (m.tick - l.t > TICK_RATE) o.still++; if (m.tick - l.t === TICK_RATE * 10) o.long++; }
    }
  }
  times.sort((a, b) => a - b);
  o.still = +(o.still / ticks / Number(bots) * 100).toFixed(1);
  const kills = m.combatants().reduce((s: any, c: any) => ((s[c.faction] = (s[c.faction] ?? 0) + (c.kills ?? 0)), s), {});
  console.log(JSON.stringify({ far: FAR, give: process.env.GIVE ?? '', id, mode, set: set ?? '', bots: +bots!, seed, laid, ...o, score: m.teams ? Object.fromEntries(m.teamScores()) : null, by: kills, mean: +(times.reduce((a, b) => a + b, 0) / ticks).toFixed(3), p95: +times[Math.floor(ticks * 0.95)]!.toFixed(2), p99: +times[Math.floor(ticks * 0.99)]!.toFixed(2) }));
}
process.exit(0);
