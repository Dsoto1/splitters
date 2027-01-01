/**
 * Bots with the EMP Pulse Disruptor, measured (docs/BOTS.md, "The EMP"): whole bot team deathmatches in which one side
 * (`--side=1`, `2`; `0`: nobody, for comparison) is handed an EMP beside its guns at every spawn, in memory only: no map
 * places it and no set gives it out. Per match: the score, what was fired at, what each burst caught (enemy, own, the
 * shooter), charges put away unfired, shots with nothing in mind, how long a stopped seat was sat in, triggers held on a
 * dead gun, bots standing about with an enemy known, errors, and the time a tick takes.
 *
 *   packages/server/node_modules/.bin/tsx tools/bots/emp.ts <map id…> [--seeds=1,2,3] [--side=1] [--tier=normal] [--mode=core.tdm] [--out=file (one JSON line a match)]
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, getWeapon, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup, weaponCode } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const opt = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const seeds = opt('seeds', '1,2,3').split(',').map(Number);
const side = Number(opt('side', '1'));
const tier = opt('tier', 'normal') as keyof typeof BOT_DIFFICULTIES;
const out = opt('out', '');
await Promise.all([initPhysics(), initNavigation()]);
const EMP = getWeapon('core.emp');
const CODE = weaponCode(EMP);

for (const id of ids) for (const seed of seeds) {
  const loaded = loadMap(readFileSync(new URL(`../../maps/${id}.json`, import.meta.url), 'utf8')) as Any;
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.issues).slice(0, 400));
  const map = loaded.map;
  const { rules, fill } = rulesFromSetup(normalizeSetup({ map: id, mode: opt('mode', 'core.tdm'), bots: 11, scoreAuto: true, timeAuto: true } as Any, playableModes(map))!, map);
  const match = new Match(map, rules, seed, { propMeshes: readPropMesh });
  const m = match as Any;
  const dealer = new ProfileDealer(seed);
  for (let i = 0; i < Math.max(fill, 12); i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES[tier], true);
  const teams: string[] = m.teams.map((t: Any) => t.id);
  const own = side ? teams[side - 1] : null;
  const s = {
    map: id, seed, side, tier, bots: match.combatants().length, score: [0, 0], deaths: [0, 0], seconds: 0, fired: 0, blind: 0, at: { vehicle: 0, turret: 0, group: 0, dropped: 0 },
    bursts: 0, caughtEnemyMounts: 0, caughtOwnMounts: 0, caughtEmptyMounts: 0, hitEnemies: 0, hitSelf: 0, hitMates: 0, nothing: 0, held: 0, alive: 0, deadSeat: 0, deadTrigger: 0, standing: 0, errors: 0, tickMs: 0, tickP99: 0, tickMax: 0,
  };
  const mountOf = (i: number) => m.mounts.find((x: Any) => x.index === i);
  const pulse = m.pulse.bind(m);
  let blast: Any = null;
  const damage = m.damage.bind(m);
  m.damage = (c: Any, n: number, by: Any, w: string, ...rest: Any[]) => {
    if (blast && w === EMP.id) {
      if (c === by || c.faction !== blast.faction) blast.any = true;
      const had = c.health + (c.armor ?? 0);
      const done = damage(c, n, by, w, ...rest);
      // (Of its own side: only who is hurt. With friendly fire off a burst does nothing to a teammate in its reach.)
      if (c === by) s.hitSelf++;
      else if (c.faction !== blast.faction) s.hitEnemies++;
      else if (c.health + (c.armor ?? 0) < had) s.hitMates++;
      return done;
    }
    return damage(c, n, by, w, ...rest);
  };
  m.pulse = (p: Any, at: Any) => {
    const by = m.firedBy(p);
    const was = m.mounts.map((x: Any) => x.offUntil);
    blast = { faction: by?.faction, any: false };
    s.bursts++;
    pulse(p, at);
    m.mounts.forEach((x: Any, i: number) => {
      if (x.offUntil === was[i]) return;
      const crew = x.seats.filter((q: Any) => q !== null).map((q: number) => match.actor(q));
      blast.any = true;
      if (!crew.length) s.caughtEmptyMounts++;
      else if (crew.some((c: Any) => c?.faction === by?.faction)) s.caughtOwnMounts++;
      else s.caughtEnemyMounts++;
    });
    if (!blast.any) s.nothing++;
    blast = null;
  };
  const had = new Map<number, { mag: number; life: Any }>();
  const plans = new Map<number, number>();
  const ms: number[] = [];
  const last = new Map<number, Any>();
  const still = new Map<number, number>();
  const cap = 15 * 60 * TICK_RATE;
  for (let t = 0; t < cap && m.phase !== 'intermission'; t++) {
    const t0 = performance.now();
    try {
      match.step();
    } catch (e) {
      s.errors++;
      console.error(id, seed, t, e);
      break;
    }
    ms.push(performance.now() - t0);
    for (const c of match.combatants() as Any[]) {
      const h = had.get(c.slot);
      if (!c.alive) {
        if (h) had.delete(c.slot);
        continue;
      }
      s.alive++;
      if (c.faction === own && !c.weapons.has(CODE)) c.weapons.set(CODE, { def: EMP, mag: EMP.magazine, reserve: 0, alt: 0 });
      const w = c.weapons.get(CODE);
      const brain = c.bot;
      if (w) {
        if (h && w.mag < h.mag) {
          s.fired++;
          const n = brain.emp ? brain.emp.count.vehicle + brain.emp.count.turret + brain.emp.count.group : 0;
          if (n === (plans.get(c.slot) ?? 0)) s.blind++;
          plans.set(c.slot, n);
        }
        had.set(c.slot, { mag: w.mag, life: c });
        if (c.current === CODE) s.held++;
      }
      const seat = c.mount ? mountOf(m.mounts[c.mount.index].index) : null;
      if (seat && seat.offUntil !== undefined && m.tick <= seat.offUntil) {
        s.deadSeat++;
        if (c.prevButtons & 2 && seat.def.seats[c.mount.seat]?.weapon) s.deadTrigger++;
      }
      const p = c.move.pos;
      const q = last.get(c.slot);
      const moved = !q || Math.hypot(p.x - q.x, p.z - q.z) > 0.005;
      last.set(c.slot, { x: p.x, z: p.z });
      const n = moved || c.mount || !['chase', 'advance', 'investigate'].includes(brain.state) ? 0 : (still.get(c.slot) ?? 0) + 1;
      still.set(c.slot, n);
      // (Three seconds on one spot while its state says it is on its way.)
      if (n >= TICK_RATE * 3) s.standing++;
    }
  }
  s.seconds = Math.round(ms.length / TICK_RATE);
  for (const c of match.combatants() as Any[]) {
    const k = teams.indexOf(c.faction);
    if (k < 0) continue;
    s.score[k] += c.kills ?? 0;
    s.deaths[k] += c.deaths ?? 0;
    for (const w of ['vehicle', 'turret', 'group', 'dropped'] as const) s.at[w] += c.bot?.emp?.count[w] ?? 0;
  }
  s.tickMs = +(ms.reduce((a, b) => a + b, 0) / ms.length).toFixed(3);
  ms.sort((a, b) => a - b);
  s.tickP99 = +ms[Math.floor(ms.length * 0.99)]!.toFixed(2);
  s.tickMax = +ms[ms.length - 1]!.toFixed(1);
  for (const k of ['held', 'alive', 'deadSeat', 'deadTrigger', 'standing'] as const) s[k] = Math.round((s[k] / TICK_RATE) * 10) / 10;
  if (out) appendFileSync(out, JSON.stringify(s) + '\n');
  else console.log(JSON.stringify(s));
}
