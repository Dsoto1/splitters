// PROJ-SHOT case B7 (lane B weapons; measurement only): what drops out of the match's list of 48 noises once projectile guns
// send a shot event. Four people hold a Nailgun's trigger down (or every bot carries one) among fighting bots, 60 s, the event off and on.
//   npx tsx noises.ts <packages/shared> <maps dir>
import { readFileSync } from 'node:fs';
const root = process.argv[2]!, maps = process.argv[3]!;
const S = await import(`${root}/src/index.ts`), M = await import(`${root}/src/match.ts`);
const { getWeapon, weaponCode } = await import(`${root}/src/sim/weapons.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]);
let extra = false; const fireNow = M.Match.prototype.fireNow;
M.Match.prototype.fireNow = function (s: any, def: any, v: number) { const r = fireNow.call(this, s, def, v); if (extra && def.kind === 'projectile' && !def.alt) { const e = this.eyeOf(s); this.pendingEvents.push({ e: 'shot', s: s.slot, w: def.id, from: [e.x, e.y, e.z], to: [], hit: [] }); } return r; };
const nail = getWeapon('core.nailgun'), code = weaponCode(nail);
const give = (c: any) => { c.weapons = new Map([[code, { def: nail, mag: nail.magazine, reserve: nail.reserveMax, alt: 0 }]]); c.current = code; };
function run(id: string, bots: number, people: number, all: boolean, on: boolean, seed: number) {
  extra = on; const map = S.loadMap(readFileSync(`${maps}/${id}.json`, 'utf8')).map;
  const m: any = new M.Match(map, { ...S.rulesForMode(map, 'core.tdm'), teamSizes: [(bots + people) / 2, (bots + people) / 2], scoreLimit: 0, timeLimitSeconds: 0 }, seed);
  const ps: any[] = []; for (let i = 0; i < people; i++) ps.push(m.addHuman(`p${i}`));
  for (let i = 0; i < bots; i++) m.addBot(`b${i}`, S.CORE_BOT_PROFILES[i % 4], undefined, true);
  let seq = 0, made = 0, dropped = 0, other = 0, otherHeard = 0, youngest = 99, most = 0; const ages: number[] = [];
  let live: any[] = [];
  for (let t = 0; t < 60 * S.TICK_RATE; t++) {
    seq++; for (const p of ps) { p.health = p.maxHealth; if (p.alive) { if (p.current !== code) give(p); const w = p.weapons.get(code); w.mag = nail.magazine; m.queueInputs(p.slot, [{ seq, forward: 0, right: 0, yaw: t / 40 + p.slot, pitch: 0, buttons: 2 }]); } }
    if (all) for (const c of m.combatants()) if (c.bot && c.alive) { if (c.current !== code) give(c); c.weapons.get(code).mag = nail.magazine; }
    const was = new Set(live); m.step(); const now = new Set(m.noises); most = Math.max(most, m.noises.length);
    // Gone before its second was up: pushed out by the 48.
    for (const n of live) if (!now.has(n) && m.tick - n.tick < S.TICK_RATE) { dropped++; const age = m.tick - n.tick; ages.push(age); youngest = Math.min(youngest, age);
      const gun = m.actor(n.by)?.current; if (!(n.shot && gun === code)) { other++; if (m.combatants().some((c: any) => c.bot && c.alive && c.slot !== n.by && Math.hypot(c.move.pos.x - n.pos.x, c.move.pos.z - n.pos.z) < n.range)) otherHeard++; } }
    for (const n of m.noises) if (!was.has(n)) made++;
    live = [...m.noises];
  }
  ages.sort((a, b) => a - b);
  return { map: id, bots, people, all, event: on, seed, noises: made, most, dropped, share: +(100 * dropped / made).toFixed(1), youngestTicks: dropped ? youngest : null, medianTicks: ages[ages.length >> 1] ?? null, notNailgun: other, inEarshot: otherHeard };
}
console.log(JSON.stringify({ tickRate: S.TICK_RATE }));
for (const [bots, people, all] of [[10, 4, false], [24, 0, true]] as const) for (const id of ['pantry_raid', 'silo_complex']) for (const seed of [1, 2]) for (const on of [false, true]) console.log(JSON.stringify(run(id, bots, people, all, on, seed)));
process.exit(0);
