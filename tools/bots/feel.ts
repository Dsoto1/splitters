/**
 * Core-feel measurement (docs/BOTS.md, "How bots feel"): plays a headless match of Player Bots and reads their fields
 * from outside (read-only: nothing in the sim is wrapped, so the match plays as it would without it). Out of fights
 * (no target): sprint share, speed, stops, stuck recoveries. In fights: how long a target is held, lose-and-refinds,
 * state flips, the first shot after sight, hit rate and rounds by range, kills a minute; and bot thinking a tick.
 *
 *   packages/server/node_modules/.bin/tsx tools/bots/feel.ts <map id...> [--bots=16] [--seconds=150] [--seed=1]
 *     [--skill=normal] [--mode=core.tdm] [--out=dir]
 *   BOT_OFF=travelRun,holdTarget,longShots (or any of brain.ts BOT_SWITCHES) plays with those switched off.
 *
 * Prints a summary line per map and writes <out>/feel-<map>-<mode>-<bots>-<skill>-s<seed>.json (everything).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, rulesForMode, getWeapon, type GameMode } from '../../packages/shared/src/index.ts';
import { BOT_SWITCHES, Match, initNavigation, simProfile } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';

// Ablations, as bot-report: BOT_OFF=holdTarget,engageKeep plays with those bot changes off (brain.ts BOT_SWITCHES).
for (const k of (process.env.BOT_OFF ?? '').split(',')) if (k in BOT_SWITCHES) (BOT_SWITCHES as Record<string, boolean>)[k] = false;
const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const opt = (k: string, d: string) => flags.find((f) => f.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const bots = Number(opt('bots', '16'));
const seconds = Number(opt('seconds', '150'));
const seed = Number(opt('seed', '1'));
const skill = opt('skill', 'normal') as 'easy' | 'normal' | 'hard';
const mode = opt('mode', 'core.tdm') as GameMode;
const root = fileURLToPath(new URL('../../', import.meta.url));
const outDir = resolve(process.env.INIT_CWD ?? process.cwd(), opt('out', 'bot-feel-out'));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
await Promise.all([initPhysics(), initNavigation()]);

const pct = (a: number[], p: number) => {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor((s.length * p) / 100))]!;
};
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const r2 = (n: number) => (Number.isFinite(n) ? +n.toFixed(2) : null);
const BANDS = [5, 10, 20, 35, 60, 1e9];
const bandOf = (d: number) => BANDS.findIndex((b) => d < b);
const BAND_NAMES = ['0-5', '5-10', '10-20', '20-35', '35-60', '60+'];

for (const id of ids) {
  const loaded = loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8'));
  if (!loaded.ok) throw new Error('map');
  const map = loaded.map;
  const rules: Any = { ...rulesForMode(map, mode), scoreLimit: 0, timeLimitSeconds: 0 };
  if (rules.teamSizes?.length === 2) rules.teamSizes = [Math.ceil(bots / 2), Math.floor(bots / 2)];
  const match = new Match(map, rules, seed, { propMeshes: readPropMesh });
  const dealer = new ProfileDealer(seed);
  for (let i = 0; i < bots; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES[skill], true);

  interface S {
    pos: { x: number; y: number; z: number } | null;
    yaw: number;
    target: number | null;
    acquired: number;
    firstShotDone: boolean;
    health: number;
    grounded: boolean;
    slide: boolean;
    reloading: boolean;
    stuck: number;
    alive: boolean;
    heading: number[];
    moving: boolean;
    yawHist: number[];
    hitNoTargetAt: number;
    lastSpeed: number;
    stillRun: number;
    /** The enemy whose real eye-to-eye line is watched (its target, or its last one for a second after), since when, the line now, since when clear, whether this is the first clear run, and whether it has fired in it. */
    watch: number | null;
    watchUntil: number;
    los: boolean;
    losSince: number;
    losFirst: boolean;
    losShot: boolean;
  }
  const st = new Map<number, S>();
  const react: number[] = [];
  // By the real eye-to-eye line (not the bot's own bookkeeping): the first shot after the line opened, on a first
  // sight of that enemy and on one seen again after a break; and rounds fired at a target with no line to them.
  const sightFresh: number[] = [];
  const sightAgain: number[] = [];
  let roundsAtTarget = 0;
  let roundsNoLine = 0;
  const seenToShot: number[] = [];
  const speedBins = [0, 0, 0, 0, 0];
  let jamTicks = 0;
  const travelDoingSpeed = new Map<string, [number, number]>();
  const firedThisSight = new Set<string>();
  const reactFresh: number[] = [];
  const shots = BANDS.map(() => ({ n: 0, hit: 0, head: 0 }));
  const shotsNoTarget = { n: 0, hit: 0 };
  const byWeapon = new Map<string, { n: number; hit: number; head: number; distSum: number }>();
  const firstHit = new Map<string, number>(); // attacker>victim -> tick of first hit this life
  const firstShot = new Map<string, number>();
  const lastShotAt = new Map<string, number>();
  const ttkHit: { w: string; s: number; d: number }[] = [];
  const ttkShot: { w: string; s: number }[] = [];
  let kills = 0;
  let hsKills = 0;
  const killW = new Map<string, number>();
  let throws = 0;
  let melees = 0;
  let meleeHits = 0;
  const fight = { ticks: 0, still: 0, stillOpen: 0, crouch: 0, prone: 0, air: 0, lean: 0, slide: 0, sprint: 0, cover: 0, speedSum: 0, strafeTicks: 0, byDoing: new Map<string, number>(), stillByBand: BANDS.map(() => [0, 0]) };
  const travel = { ticks: 0, still: 0, sprint: 0, speedSum: 0, movingTicks: 0, jumps: 0, slides: 0, stops: 0, reversals: 0, sharpTurns: 0, crouch: 0 };
  const reload = { starts: 0, withTarget: 0, withTargetNotCover: 0, watched: 0, ticks: 0, ticksStill: 0 };
  const hurtDoing = new Map<string, number>();
  let hurtTicks = 0;
  let aliveTicks = 0;
  let stuck = 0;
  const yawRates: number[] = [];
  let snap180 = 0;
  let switches = 0;
  const holds: number[] = [];
  const lossWhy = new Map<string, number>();
  const eyeOf = (a: Any) => ({ x: a.move.pos.x, y: a.move.pos.y + ((a.move.stance ?? 0) === 2 ? 0.42 : (a.move.stance ?? 0) === 1 ? 1.02 : 1.6) * (a.size ?? 1), z: a.move.pos.z });
  const gaps: number[] = [];
  const lostAt = new Map<number, { slot: number; tick: number; dist: number }>();
  const gapDist: number[] = [];
  const herd = { samples: 0, onPickup: 0, sharing: 0, max: 0 };
  const items = new Map<string, number>();
  const dither = new Map<string, number>();
  const ditherWay = new Map<string, number>();
  const stHist = new Map<number, { a: string; b: string; tick: number }>();
  let stateChanges = 0;
  let flipflops = 0;
  let yawJumps = 0;
  const stopDoing = new Map<string, number>();
  const prevT = new Map<number, { slot: number; tick: number }>();
  let acquisitions = 0;
  const respond: number[] = [];
  let noRespond = 0;
  let hitUnaware = 0;
  const fireSpeed: number[] = [];
  const burstLens: number[] = [];
  const lastFire = new Map<number, { tick: number; n: number }>();
  const stillSpells: number[] = [];
  const doingAll = new Map<string, number>();
  let jumpsFight = 0;
  const targetedBy = new Map<number, number>();
  const dmgShare: number[] = [];

  const total = seconds * TICK_RATE;
  simProfile.reset();
  simProfile.on = true;
  for (let i = 0; i < total; i++) {
    const evs = match.step() as Any[];
    const tick = match.tick;
    const actors = new Map<number, Any>();
    for (const c of match.combatants()) actors.set(c.slot, c);
    targetedBy.clear();
    for (const c of match.combatants()) {
      const b = c.bot as Any;
      if (!b || !c.alive) continue;
      const t = b.targetSlot;
      if (t !== null && t !== undefined) targetedBy.set(t, (targetedBy.get(t) ?? 0) + 1);
    }
    for (const e of evs) {
      // A shot with no rounds of its own (a gun or second trigger that launches, the Repulsion Cannon's wave) says nothing of
      // where they went: left out here, or each would count as a miss.
      if (e.e === 'shot' && !e.to.length) continue;
      if (e.e === 'shot' || e.e === 'impact') {
        const a = actors.get(e.s);
        if (!a?.bot) continue;
        const b = a.bot as Any;
        const tSlot = b.targetSlot as number | null;
        const hits: number[] = e.e === 'shot' ? (e.hit as (number | null)[]).filter((h) => h !== null) as number[] : e.hit !== null ? [e.hit] : [];
        const zs: number[] = e.e === 'shot' ? (e.z ?? []) : e.z !== undefined ? [e.z] : [];
        const enemyHit = hits.some((h) => actors.get(h) && actors.get(h).faction !== a.faction);
        const head = zs.includes(1);
        const tgt = tSlot !== null ? actors.get(tSlot) : null;
        const d = tgt ? Math.hypot(tgt.move.pos.x - a.move.pos.x, tgt.move.pos.z - a.move.pos.z) : -1;
        const w = byWeapon.get(e.w) ?? { n: 0, hit: 0, head: 0, distSum: 0 };
        byWeapon.set(e.w, w);
        if (e.e === 'shot') {
          w.n++;
          if (d >= 0) {
            shots[bandOf(d)]!.n++;
            w.distSum += d;
          } else shotsNoTarget.n++;
          const s = st.get(e.s);
          if (s) fireSpeed.push(s.lastSpeed);
          const lf = lastFire.get(e.s);
          const def = getWeapon(e.w) as Any;
          const gap = (def?.fireIntervalTicks ?? 6) + 3;
          if (lf && tick - lf.tick <= gap) {
            lf.tick = tick;
            lf.n++;
          } else {
            if (lf) burstLens.push(lf.n);
            lastFire.set(e.s, { tick, n: 1 });
          }
          if (tSlot !== null && s && s.watch === tSlot) {
            roundsAtTarget++;
            if (!s.los) roundsNoLine++;
            else if (!s.losShot) {
              s.losShot = true;
              (s.losFirst ? sightFresh : sightAgain).push((tick - s.losSince) / TICK_RATE);
            }
          }
          if (tSlot !== null) {
            const k = `${e.s}>${tSlot}`;
            const ls = lastShotAt.get(k) ?? -1e9;
            if (tick - ls > TICK_RATE * 4) firstShot.set(k, tick);
            lastShotAt.set(k, tick);
            const vs0 = b.visibleSince?.get?.(tSlot);
            if (vs0 !== undefined && !firedThisSight.has(`${e.s}>${tSlot}>${vs0}`)) {
              firedThisSight.add(`${e.s}>${tSlot}>${vs0}`);
              seenToShot.push((tick - vs0) / TICK_RATE);
            }
            if (s && !s.firstShotDone && s.target === tSlot) {
              s.firstShotDone = true;
              react.push((tick - s.acquired) / TICK_RATE);
            }
          }
        }
        if (enemyHit) {
          w.hit++;
          if (head) w.head++;
          if (d >= 0) {
            shots[bandOf(d)]!.hit++;
            if (head) shots[bandOf(d)]!.head++;
          } else shotsNoTarget.hit++;
          for (const h of hits) {
            const k = `${e.s}>${h}`;
            if (!firstHit.has(k)) firstHit.set(k, tick);
            const v = actors.get(h);
            const vs = st.get(h);
            if (v?.bot && vs && v.alive && (v.bot as Any).targetSlot === null && vs.hitNoTargetAt < 0) {
              vs.hitNoTargetAt = tick;
              hitUnaware++;
            }
          }
        }
      } else if (e.e === 'kill') {
        kills++;
        if (e.hs) hsKills++;
        killW.set(e.weapon, (killW.get(e.weapon) ?? 0) + 1);
        if (e.killer !== null && e.killer !== undefined) {
          const k = `${e.killer}>${e.victim}`;
          const fh = firstHit.get(k);
          const a = actors.get(e.killer);
          const v = actors.get(e.victim);
          const d = a && v ? Math.hypot(v.move.pos.x - a.move.pos.x, v.move.pos.z - a.move.pos.z) : -1;
          if (fh !== undefined) ttkHit.push({ w: e.weapon, s: (tick - fh) / TICK_RATE, d });
          const fs = firstShot.get(k);
          if (fs !== undefined) ttkShot.push({ w: e.weapon, s: (tick - fs) / TICK_RATE });
        }
        for (const k of [...firstHit.keys()]) if (k.endsWith(`>${e.victim}`)) firstHit.delete(k);
        const vs = st.get(e.victim);
        if (vs && vs.hitNoTargetAt >= 0) {
          noRespond++;
          vs.hitNoTargetAt = -1;
        }
      } else if (e.e === 'pickup') items.set(e.item, (items.get(e.item) ?? 0) + 1);
      else if (e.e === 'throw') throws++;
      else if (e.e === 'melee') {
        melees++;
        if (e.hit !== null) meleeHits++;
      }
    }
    if (tick % 30 === 0) {
      const groups = new Map<string, number>();
      let on = 0;
      for (const c of match.combatants()) {
        const b = c.bot as Any;
        if (!b || !c.alive || b.doing !== 'pickup' || !b.roamGoal) continue;
        on++;
        const k = `${c.faction}:${Math.round(b.roamGoal.x)}:${Math.round(b.roamGoal.z)}`;
        groups.set(k, (groups.get(k) ?? 0) + 1);
      }
      herd.samples++;
      herd.onPickup += on;
      for (const n of groups.values()) {
        if (n >= 3) herd.sharing += n;
        if (n > herd.max) herd.max = n;
      }
    }
    for (const c of match.combatants()) {
      const b = c.bot as Any;
      if (!b || c.kind !== 'bot') continue;
      {
        const h = stHist.get(c.slot);
        const now = String(b.state);
        if (!h) stHist.set(c.slot, { a: '', b: now, tick });
        else if (h.b !== now) {
          if (c.alive) {
            stateChanges++;
            if (h.a === now && tick - h.tick < TICK_RATE) {
              const k = [h.b, now].sort().join('<>');
              dither.set(k, (dither.get(k) ?? 0) + 1);
              // (Which way: a state left for under a second and come back to, as "there>away>there".)
              const k2 = `${now}>${h.b}>${now}`;
              ditherWay.set(k2, (ditherWay.get(k2) ?? 0) + 1);
            }
          }
          h.a = h.b;
          h.b = now;
          h.tick = tick;
        }
      }
      let s = st.get(c.slot);
      if (!s) {
        s = { pos: null, yaw: c.yaw, target: null, acquired: 0, firstShotDone: true, health: c.health, grounded: true, slide: false, reloading: false, stuck: b.stuckCount, alive: c.alive, heading: [], moving: false, yawHist: [], hitNoTargetAt: -1, lastSpeed: 0, stillRun: 0, watch: null, watchUntil: 0, los: false, losSince: 0, losFirst: true, losShot: false };
        st.set(c.slot, s);
      }
      if (!c.alive) {
        s.pos = null;
        s.target = null;
        s.alive = false;
        s.heading.length = 0;
        s.yawHist.length = 0;
        s.reloading = false;
        s.stillRun = 0;
        s.watch = null;
        continue;
      }
      const p = c.move.pos;
      const mounted = b.doing === 'mounted' || (c as Any).mount !== undefined && (c as Any).mount !== null && (c as Any).mount >= 0;
      const speed = s.pos ? Math.hypot(p.x - s.pos.x, p.z - s.pos.z) * TICK_RATE : 0;
      const teleport = speed > 40;
      s.lastSpeed = speed;
      aliveTicks++;
      const doing = String(b.doing);
      doingAll.set(doing, (doingAll.get(doing) ?? 0) + 1);
      if (b.stuckCount !== s.stuck) {
        stuck += b.stuckCount - s.stuck;
        s.stuck = b.stuckCount;
      }
      // Turn rate.
      let dy = c.yaw - s.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      if (s.alive && !mounted) {
        yawRates.push(Math.abs(dy) * TICK_RATE);
        if (Math.abs(dy) * TICK_RATE > 20) yawJumps++;
      }
      s.yawHist.push(c.yaw);
      if (s.yawHist.length > 15) s.yawHist.shift();
      if (s.yawHist.length === 15 && !mounted) {
        let d = c.yaw - s.yawHist[0]!;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(d) > 2.6) {
          snap180++;
          s.yawHist.length = 0;
        }
      }
      const t = b.targetSlot as number | null;
      if (t !== s.target) {
        if (s.target !== null) {
          holds.push((tick - s.acquired) / TICK_RATE);
          const tg0 = actors.get(s.target);
          if (t === null && tg0?.alive) {
            const dx = tg0.move.pos.x - p.x;
            const dz = tg0.move.pos.z - p.z;
            const d = Math.hypot(dx, dz) || 1;
            const ahead = (dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw)) / d;
            const los = match.physics.lineOfSight(eyeOf(c), eyeOf(tg0));
            const why = d > 60 ? 'range' : !los ? 'losBlocked' : ahead < Math.cos((55 * Math.PI) / 180) ? `outOfFov(${String(b.doing)})` : `clearAndInView(${String(b.doing)})`;
            lossWhy.set(why, (lossWhy.get(why) ?? 0) + 1);
          }
          if (t === null && tg0?.alive) lostAt.set(c.slot, { slot: s.target, tick, dist: Math.hypot(tg0.move.pos.x - p.x, tg0.move.pos.z - p.z) });
        }
        if (t !== null) {
          const la = lostAt.get(c.slot);
          if (la && la.slot === t && tick - la.tick < TICK_RATE * 3) {
            gaps.push((tick - la.tick) / TICK_RATE);
            gapDist.push(la.dist);
          }
          lostAt.delete(c.slot);
          acquisitions++;
          if (s.target !== null) {
            switches++;
            const pv = prevT.get(c.slot);
            if (pv && pv.slot === t && tick - pv.tick < TICK_RATE * 1.5) flipflops++;
            prevT.set(c.slot, { slot: s.target, tick });
          }
          s.acquired = tick;
          s.firstShotDone = false;
        }
        s.target = t;
      }
      if (s.hitNoTargetAt >= 0) {
        if (t !== null) {
          respond.push((tick - s.hitNoTargetAt) / TICK_RATE);
          s.hitNoTargetAt = -1;
        } else if (tick - s.hitNoTargetAt > TICK_RATE * 6) {
          respond.push(6);
          s.hitNoTargetAt = -1;
        }
      }
      // The real line to its target (or its last one, for a second after it let go).
      if (t !== null && t !== s.watch) {
        s.watch = t;
        s.los = false;
        s.losFirst = true;
        s.losShot = false;
        s.losSince = tick;
        const tg = actors.get(t);
        if (tg?.alive && match.physics.lineOfSight(eyeOf(c), eyeOf(tg))) s.los = true;
      } else if (s.watch !== null) {
        if (t !== null) s.watchUntil = tick + TICK_RATE;
        const tg = actors.get(s.watch);
        if (!tg?.alive || (t === null && tick > s.watchUntil)) s.watch = null;
        else {
          const clear = match.physics.lineOfSight(eyeOf(c), eyeOf(tg));
          if (clear && !s.los) {
            s.losSince = tick;
            s.losFirst = false;
            s.losShot = false;
          }
          s.los = clear;
        }
      }
      if (t !== null) s.watchUntil = tick + TICK_RATE;
      const stance = c.move.stance ?? 0;
      const air = !c.move.grounded && !c.move.climb;
      const jumped = s.grounded && air && c.move.velY > 3;
      const slideNow = c.move.slide !== undefined;
      if (!mounted && !teleport) {
        if (t !== null) {
          const tg = actors.get(t);
          const d = tg ? Math.hypot(tg.move.pos.x - p.x, tg.move.pos.z - p.z) : 0;
          fight.ticks++;
          fight.speedSum += speed;
          const still = speed < 0.5;
          if (still) fight.still++;
          const bd = bandOf(d);
          fight.stillByBand[bd]![1]!++;
          if (still) fight.stillByBand[bd]![0]!++;
          const covered = doing === 'cover' || doing === 'post' || !!b.cover;
          if (still && !covered) fight.stillOpen++;
          if (covered) fight.cover++;
          if (stance === 1) fight.crouch++;
          if (stance === 2) fight.prone++;
          if (air) fight.air++;
          if (c.move.lean) fight.lean++;
          if (slideNow) fight.slide++;
          if (c.move.sprint) fight.sprint++;
          if (jumped) jumpsFight++;
          fight.byDoing.set(doing, (fight.byDoing.get(doing) ?? 0) + 1);
          if (still) s.stillRun++;
          else {
            if (s.stillRun > TICK_RATE) stillSpells.push(s.stillRun / TICK_RATE);
            s.stillRun = 0;
          }
        } else {
          if (s.stillRun > TICK_RATE) stillSpells.push(s.stillRun / TICK_RATE);
          s.stillRun = 0;
          travel.ticks++;
          if (speed < 0.5) travel.still++;
          else {
            travel.movingTicks++;
            travel.speedSum += speed;
            speedBins[speed < 3 ? 0 : speed < 4.6 ? 1 : speed < 5.6 ? 2 : speed < 7 ? 3 : 4]!++;
          }
          const tds = travelDoingSpeed.get(doing) ?? [0, 0];
          tds[0] += speed;
          tds[1]++;
          travelDoingSpeed.set(doing, tds);
          if (speed < 1 && b.meantToMove) {
            let n = 0;
            for (const o of match.combatants()) if (o !== c && o.alive && o.faction === c.faction && Math.abs(o.move.pos.y - p.y) < 1.5 && Math.hypot(o.move.pos.x - p.x, o.move.pos.z - p.z) < 1.6) n++;
            if (n >= 2) jamTicks++;
          }
          if (c.move.sprint) travel.sprint++;
          if (stance) travel.crouch++;
          if (jumped) travel.jumps++;
          if (slideNow && !s.slide) travel.slides++;
          const nowMoving = speed > 1;
          if (s.moving && speed < 0.3) {
            travel.stops++;
            stopDoing.set(doing, (stopDoing.get(doing) ?? 0) + 1);
            s.moving = false;
          } else if (nowMoving) s.moving = true;
          if (speed > 1 && s.pos) {
            const h = Math.atan2(p.x - s.pos.x, p.z - s.pos.z);
            s.heading.push(h);
            if (s.heading.length > 30) s.heading.shift();
            if (s.heading.length === 30) {
              let d = h - s.heading[0]!;
              d = Math.atan2(Math.sin(d), Math.cos(d));
              let d2 = h - s.heading[15]!;
              d2 = Math.atan2(Math.sin(d2), Math.cos(d2));
              let d1 = s.heading[15]! - s.heading[0]!;
              d1 = Math.atan2(Math.sin(d1), Math.cos(d1));
              // zig-zag: turned >40 deg one way then >40 the other within 0.5 s
              if (Math.abs(d1) > 0.7 && Math.abs(d2) > 0.7 && Math.sign(d1) !== Math.sign(d2)) {
                travel.reversals++;
                s.heading.length = 0;
              } else if (Math.abs(d) > 1.57) {
                travel.sharpTurns++;
                s.heading.length = 0;
              }
            }
          } else s.heading.length = 0;
        }
        // Reload.
        const rl = c.reloadTicks > 0;
        if (rl) {
          reload.ticks++;
          if (speed < 0.5) reload.ticksStill++;
        }
        if (rl && !s.reloading) {
          reload.starts++;
          const covered = doing === 'cover' || !!b.cover;
          if (t !== null) reload.withTarget++;
          if (t !== null && !covered) reload.withTargetNotCover++;
          if ((targetedBy.get(c.slot) ?? 0) > 0 && !covered) reload.watched++;
        }
        s.reloading = rl;
        if (c.health < c.maxHealth * 0.35) {
          hurtTicks++;
          hurtDoing.set(doing, (hurtDoing.get(doing) ?? 0) + 1);
        }
      }
      s.pos = { x: p.x, y: p.y, z: p.z };
      s.yaw = c.yaw;
      s.grounded = !air;
      s.slide = slideNow;
      s.alive = true;
      s.health = c.health;
    }
  }
  simProfile.on = false;
  const botMin = aliveTicks / TICK_RATE / 60;
  const fightMin = fight.ticks / TICK_RATE / 60;
  const ttkBy = new Map<string, number[]>();
  for (const t of ttkHit) ttkBy.set(t.w, [...(ttkBy.get(t.w) ?? []), t.s]);
  const ttkShotBy = new Map<string, number[]>();
  for (const t of ttkShot) ttkShotBy.set(t.w, [...(ttkShotBy.get(t.w) ?? []), t.s]);
  const theo = (w: string) => {
    const d = getWeapon(w) as Any;
    if (!d || !d.damage) return null;
    const pel = d.pellets ?? 1;
    const n = Math.ceil(100 / (d.damage * pel));
    return r2(((n - 1) * d.fireIntervalTicks) / TICK_RATE);
  };
  const top = (m: Map<string, number>, tot: number, n = 8) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${((v / tot) * 100).toFixed(1)}%`).join(', ');
  const out = {
    run: { map: id, mode, bots, seconds, seed, skill, botMin: r2(botMin), fightMin: r2(fightMin), fightShare: r2(fight.ticks / aliveTicks) },
    kills: { n: kills, perMin: r2(kills / (seconds / 60)), headshotKills: hsKills, byWeapon: Object.fromEntries(killW) },
    firstShotAfterTarget_s: { n: react.length, p10: r2(pct(react, 10)), median: r2(pct(react, 50)), p90: r2(pct(react, 90)), under150ms: react.filter((x) => x < 0.15).length, under250ms: react.filter((x) => x < 0.25).length },
    accuracyByRange: Object.fromEntries(shots.map((s, i) => [BAND_NAMES[i], { rounds: s.n, hit: s.hit, pct: r2((s.hit / s.n) * 100), headPctOfHits: r2((s.head / s.hit) * 100) }])),
    shotsWithNoTarget: shotsNoTarget,
    byWeapon: Object.fromEntries([...byWeapon].sort((a, b) => b[1].n - a[1].n).slice(0, 8).map(([w, v]) => [w, { rounds: v.n, hitPct: r2((v.hit / v.n) * 100), headPct: r2((v.head / Math.max(1, v.hit)) * 100), meanDist: r2(v.distSum / v.n), theoTTK: theo(w), ttkFirstHitMedian: r2(pct(ttkBy.get(w) ?? [], 50)), ttkFirstShotMedian: r2(pct(ttkShotBy.get(w) ?? [], 50)), killsTimed: (ttkBy.get(w) ?? []).length }])),
    ttkAll: { firstHitToKill_median: r2(pct(ttkHit.map((t) => t.s), 50)), p25: r2(pct(ttkHit.map((t) => t.s), 25)), p75: r2(pct(ttkHit.map((t) => t.s), 75)), firstShotToKill_median: r2(pct(ttkShot.map((t) => t.s), 50)), n: ttkHit.length, killDistMedian: r2(pct(ttkHit.map((t) => t.d), 50)) },
    burst: { n: burstLens.length, median: pct(burstLens, 50), p90: pct(burstLens, 90), singles: r2(burstLens.filter((x) => x === 1).length / burstLens.length) },
    shooterSpeedWhenFiring: { mean: r2(mean(fireSpeed)), stillShare: r2(fireSpeed.filter((x) => x < 0.5).length / fireSpeed.length) },
    fight: {
      meanSpeed: r2(fight.speedSum / fight.ticks), still: r2(fight.still / fight.ticks), stillInOpen: r2(fight.stillOpen / fight.ticks), inCover: r2(fight.cover / fight.ticks), crouch: r2(fight.crouch / fight.ticks), prone: r2(fight.prone / fight.ticks), airborne: r2(fight.air / fight.ticks), lean: r2(fight.lean / fight.ticks), slide: r2(fight.slide / fight.ticks), sprint: r2(fight.sprint / fight.ticks),
      jumpsPerFightMin: r2(jumpsFight / fightMin), doing: top(fight.byDoing, fight.ticks),
      stillByRange: Object.fromEntries(fight.stillByBand.map((v, i) => [BAND_NAMES[i], `${((v[0]! / Math.max(1, v[1]!)) * 100).toFixed(0)}% of ${(v[1]! / TICK_RATE).toFixed(0)}s`])),
      stillSpells1sPlus: { n: stillSpells.length, perFightMin: r2(stillSpells.length / fightMin), median: r2(pct(stillSpells, 50)), p90: r2(pct(stillSpells, 90)), max: r2(Math.max(0, ...stillSpells)) },
      targetSwitchesPerFightMin: r2(switches / fightMin), flipFlopsBackWithin1_5s: flipflops, yawOver20radPerSecTicks: yawJumps, stopsByDoing: top(stopDoing, travel.stops), acquisitions,
    },
    reload: { starts: reload.starts, withTargetInSight: r2(reload.withTarget / reload.starts), withTargetNotInCover: r2(reload.withTargetNotCover / reload.starts), whileAnEnemyTargetsMeNotInCover: r2(reload.watched / reload.starts), stillWhileReloading: r2(reload.ticksStill / reload.ticks) },
    hitWhileUnaware: { n: hitUnaware, respondMedian_s: r2(pct(respond, 50)), p90: r2(pct(respond, 90)), over2s: respond.filter((x) => x > 2).length, noTargetIn6s: respond.filter((x) => x >= 6).length, diedWithoutTarget: noRespond },
    hurtUnder35pct: { share: r2(hurtTicks / aliveTicks), doing: top(hurtDoing, hurtTicks) },
    grenades: { throws, perBotMin: r2(throws / botMin) },
    melee: { swings: melees, hits: meleeHits },
    travel: {
      share: r2(travel.ticks / aliveTicks), still: r2(travel.still / travel.ticks), meanMovingSpeed: r2(travel.speedSum / travel.movingTicks), sprint: r2(travel.sprint / travel.ticks), crouchOrProne: r2(travel.crouch / travel.ticks),
      jumpsPerBotMin: r2(travel.jumps / botMin), slidesPerBotMin: r2(travel.slides / botMin), stopsPerBotMin: r2(travel.stops / botMin), zigzagsPerBotMin: r2(travel.reversals / botMin), sharpTurnsPerBotMin: r2(travel.sharpTurns / botMin),
    },
    seenToFirstShot_s: { n: seenToShot.length, p10: r2(pct(seenToShot, 10)), median: r2(pct(seenToShot, 50)), p90: r2(pct(seenToShot, 90)), under200ms: seenToShot.filter((x) => x < 0.2).length },
    travelSpeedBins: { 'under3': r2(speedBins[0]! / travel.movingTicks), '3-4.6': r2(speedBins[1]! / travel.movingTicks), '4.6-5.6': r2(speedBins[2]! / travel.movingTicks), '5.6-7': r2(speedBins[3]! / travel.movingTicks), 'over7': r2(speedBins[4]! / travel.movingTicks) },
    travelSpeedByDoing: Object.fromEntries([...travelDoingSpeed].sort((a, b) => b[1][1] - a[1][1]).slice(0, 9).map(([k, v]) => [k, `${(v[0] / v[1]).toFixed(1)} m/s over ${(v[1] / TICK_RATE).toFixed(0)}s`])),
    jam: { botSecondsHeldWith2PlusTeammatesWithin1_6m: r2(jamTicks / TICK_RATE), perBotMin_s: r2(jamTicks / TICK_RATE / botMin) },
    pickupHerd: { meanBotsOnPickup: r2(herd.onPickup / herd.samples), shareSharingWith2PlusTeammates: r2(herd.sharing / Math.max(1, herd.onPickup)), mostOfOneSideOnOnePickup: herd.max, itemsTaken: Object.fromEntries([...items].sort((a, b) => b[1] - a[1]).slice(0, 10)) },
    stateDither: { stateChangesPerBotMin: r2(stateChanges / botMin), backWithin1s: Object.fromEntries([...dither].sort((a, b) => b[1] - a[1]).slice(0, 8)), byWay: Object.fromEntries([...ditherWay].sort((a, b) => b[1] - a[1]).slice(0, 10)) },
    targetHold_s: { n: holds.length, median: r2(pct(holds, 50)), p25: r2(pct(holds, 25)), p75: r2(pct(holds, 75)), under0_3: r2(holds.filter((x) => x < 0.3).length / holds.length) },
    lostThenSameTargetAgain_s: { n: gaps.length, median: r2(pct(gaps, 50)), under0_3: gaps.filter((x) => x <= 0.3).length, under0_6: gaps.filter((x) => x <= 0.6).length, medianDist: r2(pct(gapDist, 50)) },
    targetLostWhy: Object.fromEntries([...lossWhy].sort((a, b) => b[1] - a[1]).slice(0, 12)),
    stuck: { recoveries: stuck, perBotMin: r2(stuck / botMin) },
    turn: { p50: r2(pct(yawRates, 50)), p99: r2(pct(yawRates, 99)), p999: r2(pct(yawRates, 99.9)), max: r2(pct(yawRates, 100)), swings150degIn250ms: snap180, perBotMin: r2(snap180 / botMin) },
    doingAll: top(doingAll, aliveTicks, 18),
    byRealLine: {
      firstShotAfterFirstSight_s: { n: sightFresh.length, p10: r2(pct(sightFresh, 10)), median: r2(pct(sightFresh, 50)), under150ms: sightFresh.filter((x) => x < 0.15).length },
      firstShotAfterSeenAgain_s: { n: sightAgain.length, p10: r2(pct(sightAgain, 10)), median: r2(pct(sightAgain, 50)), under150ms: sightAgain.filter((x) => x < 0.15).length },
      roundsAtTarget, roundsWithNoLine: roundsNoLine, noLineShare: r2(roundsNoLine / Math.max(1, roundsAtTarget)),
    },
    botThinkMsPerTick: r2((simProfile.ms.get('bots') ?? 0) / total),
  };
  const allRounds = shots.reduce((n, s) => n + s.n, 0);
  const flips = [...dither.values()].reduce((a, b) => a + b, 0);
  const summary = {
    sprintOutOfFight: out.travel.sprint, speedOutOfFight: out.travel.meanMovingSpeed, stopsPerBotMin: out.travel.stopsPerBotMin, stuckPerBotMin: out.stuck.perBotMin,
    holdMedian: out.targetHold_s.median, loseAndRefinds: gaps.length, flipsBackWithin1s: flips, engageHoldFlips: dither.get('engage<>hold') ?? 0,
    firstShotAfterTargetMedian: out.firstShotAfterTarget_s.median, seenToFirstShotMedian: out.seenToFirstShot_s.median,
    realLineFirstShot: { firstSight: out.byRealLine.firstShotAfterFirstSight_s.median, seenAgain: out.byRealLine.firstShotAfterSeenAgain_s.median, seenAgainN: sightAgain.length, noLineShare: out.byRealLine.noLineShare },
    hitPctByRange: Object.fromEntries(shots.map((s, i) => [BAND_NAMES[i], r2((s.hit / s.n) * 100)])),
    roundsPast35Share: r2((shots[4]!.n + shots[5]!.n) / Math.max(1, allRounds)), rounds: allRounds, killsPerMin: out.kills.perMin, botThinkMsPerTick: out.botThinkMsPerTick,
  };
  (out as Any).summary = summary;
  mkdirSync(outDir, { recursive: true });
  const file = `${outDir}/feel-${id}-${mode}-${bots}-${skill}-s${seed}.json`;
  writeFileSync(file, JSON.stringify(out, null, 1));
  console.log(`${id} ${mode} ${bots} bots ${seconds} s seed ${seed} ${skill}\n${JSON.stringify(summary, null, 1)}\n-> ${file}`);
}
