/**
 * Mode review (docs/bots/2026-12-12-mode-review.md): plays whole headless matches of Player Bots in one mode on its
 * maps, as a host would set them up (Match Setup's suggested score and time for the size: normalizeSetup +
 * rulesFromSetup, the map's own team sizes), and measures each match from outside the sim: how long it ran and how it
 * ended (score, time or the mode itself), comebacks (lead changes, the winner's largest deficit), spawn kills and the
 * walk from spawn to first contact, the lulls between fights, and whether the bots play the objective (flag carries
 * and escorts, standing on the hill, bomb plants, hostages, Breakthrough sectors). Read-only: it reads the match's
 * state and events after each tick and wraps nothing, so the match plays exactly as it would without it.
 *
 *   packages/server/node_modules/.bin/tsx tools/bots/modes.ts --mode=core.ctf <map id…> [--seeds=1,2,3]
 *     [--players=N (free-for-all and co-op; default: the middle of the map's size, 6 to 12)] [--cap=minutes] [--out=dir]
 *     [--quick (Quick Play's own maps for the mode when none are named, at its sizes: quickPlay.ts quickSetup, on a computer)]
 *     [--starts (one row per start given: starts.ts)]
 *     [--carrier-armour=0.35 (CTF: the flag carrier's armour instead of FLAG_CARRIER_ARMOUR; the one thing it changes)]
 *
 * One JSON file per map and seed: <out>/<mode>-<map>-<seed>.json. Tables: `node tools/bots/modeTables.mjs <out>`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, isGameMode, isTeamMode, loadMap, mapCanRun, normalizeSetup, playableModes, rulesFromSetup, type GameEvent, type GameMode, type Vec3 } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { QUICK_MAPS, QUICK_MODES, quickSetup, type QuickMode } from '../../packages/client/src/frontend/quickPlay.ts';
import { watchStarts } from './starts.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';

const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const opt = (k: string, d: string) => flags.find((f) => f.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const modeArg = opt('mode', 'core.tdm');
if (!isGameMode(modeArg)) throw new Error(`unknown mode ${modeArg}`);
const mode = modeArg as GameMode;
const quick = flags.includes('--quick');
if (quick && !(QUICK_MODES as readonly string[]).includes(mode)) throw new Error(`Quick Play doesn't offer ${mode}`);
if (quick && !ids.length) ids.push(...QUICK_MAPS[mode as QuickMode]);
/** The most players a computer runs (the client's touchDevice.ts deviceMaxPlayers). */
const DEVICE_MAX = 64;
const seeds = opt('seeds', '1,2,3').split(',').filter(Boolean).map(Number);
const playersArg = Number(opt('players', '0'));
const armourArg = opt('carrier-armour', '');
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = resolve(process.env.INIT_CWD ?? process.cwd(), opt('out', 'mode-review-out'));
mkdirSync(out, { recursive: true });

/** A death this soon after spawning (s) is a spawn kill; SPAWN_KILL_WIDE is the looser count. */
const SPAWN_KILL = 3;
const SPAWN_KILL_WIDE = 5;
/** Contacts (firing, being hurt) closer together than this (s) are one fight; a longer quiet while alive is a lull. */
const FIGHT_GAP = 5;
/** Near an objective (m): a flag base, the hill, a bomb site, a Breakthrough objective. */
const NEAR = 25;
/** A carrier's escort: a living teammate this close (m). */
const ESCORT = 15;

await Promise.all([initPhysics(), initNavigation()]);

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const r1 = (v: number) => Math.round(v * 10) / 10;
const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
const v3 = (p: number[]) => ({ x: p[0]!, y: p[1]!, z: p[2]! });

for (const id of ids) {
  const text = readFileSync(`${root}maps/${id}.json`, 'utf8');
  for (const seed of seeds) {
    const t0 = performance.now();
    const res = play(id, text, seed);
    if (!res) continue;
    const file = `${out}/${mode}-${id}-${seed}.json`;
    writeFileSync(file, JSON.stringify(res));
    console.log(`${mode} ${id} seed ${seed}: ${res.players} bots, ${r1(res.seconds / 60)} min, ended by ${res.endedBy}, ${JSON.stringify(res.final)} (${r1((performance.now() - t0) / 1000)} s) → ${file}`);
  }
}

function play(id: string, text: string, seed: number): Any {
  const loaded = loadMap(text);
  if (!loaded.ok) throw new Error(`${id}: map failed validation`);
  const map = loaded.map;
  if (!mapCanRun(map, mode) || !playableModes(map).includes(mode)) {
    console.log(`${id} doesn't offer ${mode}: skipped`);
    return null;
  }
  const size = (map.metadata as Any).size as { min: number; max: number } | undefined;
  const ffaPlayers = playersArg || Math.max(6, Math.min(12, Math.round(((size?.min ?? 4) + (size?.max ?? 8)) / 2)));
  // As Match Setup starts it: the suggested score and time for the size (scoreAuto, timeAuto), the map's teams.
  const setup = quick ? quickSetup(mode as QuickMode, map, id, DEVICE_MAX) : normalizeSetup({ map: id, mode, bots: ffaPlayers - 1, scoreAuto: true, timeAuto: true }, playableModes(map))!;
  const { rules, fill } = rulesFromSetup(setup, map);
  const match = new Match(map, rules, seed, { propMeshes: readPropMesh });
  const m = match as Any;
  const dealer = new ProfileDealer();
  for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const teams: string[] = (m.teams ?? []).map((t: Any) => t.id);
  // CTF: try another carrier armour (docs/bots/2026-12-13-mode-fixes6-ctf.md).
  if (armourArg !== '' && m.mode && 'carrierArmour' in m.mode) m.mode.carrierArmour = Number(armourArg);
  const team = isTeamMode(rules.mode) && teams.length > 0;
  const limitTicks = rules.timeLimitSeconds > 0 ? rules.timeLimitSeconds * TICK_RATE : Infinity;
  const capMin = Number(opt('cap', '0')) || (rules.timeLimitSeconds > 0 ? rules.timeLimitSeconds / 60 + 4 : mode === 'core.breakthrough' ? 45 : mode === 'core.forts' ? 15 : 20);
  const capTicks = Math.round(capMin * 60 * TICK_RATE);
  const start = match.tick;
  const startRows = flags.includes('--starts') ? watchStarts(match) : null;

  // --- per life: spawn, first contact, contacts
  const lifeStart = new Map<number, number>();
  const firstContact = new Map<number, number>();
  const lastContact = new Map<number, number>();
  const wasAlive = new Map<number, boolean>();
  const lastPos = new Map<number, Vec3>();
  const hp = new Map<number, number>();
  const walks: number[] = [];
  const noContactDeaths: number[] = [];
  const lulls: number[] = [];
  let aliveTicks = 0;
  let fightTicks = 0;
  const lifeLens: number[] = [];
  let spawnKills = 0;
  let spawnKillsWide = 0;
  let spawnKillsNoContact = 0;
  const kills: [number, number, number | null, string | null, string | null, number][] = []; // [t s, victim, killer, victim team, killer team, life s]
  let teamKills = 0;
  const roundEvents: [number, string, Any][] = [];
  let ended: Any = null;

  const contact = (slot: number, tick: number) => {
    if (!lifeStart.has(slot)) return;
    if (!firstContact.has(slot)) firstContact.set(slot, tick);
    const last = lastContact.get(slot);
    if (last !== undefined && tick - last > FIGHT_GAP * TICK_RATE) lulls.push((tick - last) / TICK_RATE);
    lastContact.set(slot, tick);
  };
  // Every life as it starts (MODE-01's regroup numbers): from a spawn point or beside a teammate, how near the nearest
  // teammate was then and 10 s on, the first contact and how it ended.
  const points = map.entities.filter((e) => e.kind === 'spawn').map((e) => v3(e.position as number[]));
  const lives: Any[] = [];
  const lifeRow = new Map<number, Any>();
  const beginLife = (slot: number, tick: number) => {
    const c = match.actor(slot)!;
    const near = (ps: Vec3[]) => ps.filter((p) => Math.abs(p.y - c.move.pos.y) < 2.5).reduce((d, p) => Math.min(d, dist(p, c.move.pos)), Infinity);
    const mate = nearestMate(match, slot);
    const point = near(points);
    // (match.ts besideMate: 1.4 m from the teammate, who has moved at most one tick since.)
    const from = mate !== null && Math.abs(mate - 1.4) < 0.35 && point > 0.3 ? 'mate' : point < 0.75 ? 'point' : point < 5 ? 'nearPoint' : 'other';
    const row = { slot, at: r1((tick - start) / TICK_RATE), first: !lives.some((l) => l.slot === slot && l.end === 'killed'), from, mate, mate10: null, contact: null, life: null, end: 'open' };
    lives.push(row);
    lifeRow.set(slot, row);
    lifeStart.set(slot, tick);
    firstContact.delete(slot);
    lastContact.delete(slot);
  };
  const endLife = (slot: number, tick: number, killed: boolean) => {
    const s = lifeStart.get(slot);
    if (s === undefined) return;
    const f = firstContact.get(slot);
    if (f !== undefined) walks.push((f - s) / TICK_RATE);
    else if (killed) noContactDeaths.push((tick - s) / TICK_RATE);
    lifeLens.push((tick - s) / TICK_RATE);
    const row = lifeRow.get(slot);
    if (row) {
      row.contact = f !== undefined ? r1((f - s) / TICK_RATE) : null;
      row.life = r1((tick - s) / TICK_RATE);
      row.end = killed ? 'killed' : 'moved';
    }
    lifeStart.delete(slot);
  };

  // --- score timeline (once a second)
  const scoreline: number[][] = [];
  const ffaTop: [number, number][] = [];
  const scoreNow = (): number[] => (team ? teams.map((t) => match.teamScores().get(t) ?? 0) : []);

  // --- objective samples
  const obj: Any = { samples: 0 };
  const add = (k: string, n = 1) => (obj[k] = (obj[k] ?? 0) + n);
  const push = (k: string, v: Any) => (obj[k] ??= []).push(v);
  const carries = new Map<number, { team: string; start: number; esc: number[] }>();
  let hillMovedAt = start;
  let hillReached = true;
  let roundStartTick = start;
  let roundInfo: Any = { plants: 0, defuses: 0, pickups: 0, drops: 0, follows: 0, rescues: 0, stops: 0, explode: false, defused: false };
  let btSector = { n: 0, at: start };

  let lastProjectile = m.nextProjectileId - 1;
  let tick = start;
  for (; tick - start < capTicks; ) {
    const evs: GameEvent[] = match.step();
    tick = match.tick;
    const sec = (tick - start) / TICK_RATE;
    for (const e of evs as Any[]) {
      switch (e.e) {
        case 'shot':
        case 'melee':
        case 'throw':
          contact(e.s, tick);
          if (Array.isArray(e.hit)) for (const h of e.hit) if (typeof h === 'number') contact(h, tick);
          else if (typeof e.hit === 'number') contact(e.hit, tick);
          break;
        case 'kill': {
          const life = lifeStart.has(e.victim) ? (tick - lifeStart.get(e.victim)!) / TICK_RATE : -1;
          const vt = match.actor?.(e.victim)?.faction ?? (m.slots[e.victim]?.faction ?? null);
          const kt = e.killer !== null ? (m.slots[e.killer]?.faction ?? null) : null;
          if (e.victim < m.slots.length) {
            kills.push([r1(sec), e.victim, e.killer, vt, kt, r1(life)]);
            if (e.tk) teamKills++;
            if (life >= 0 && life < SPAWN_KILL) spawnKills++;
            if (life >= 0 && life < SPAWN_KILL_WIDE) spawnKillsWide++;
            if (life >= 0 && life < SPAWN_KILL && !firstContact.has(e.victim)) spawnKillsNoContact++;
            endLife(e.victim, tick, true);
          }
          if (e.killer !== null && e.killer < m.slots.length) contact(e.killer, tick);
          if (e.victim >= m.slots.length) obj.npcKills = (obj.npcKills ?? 0) + 1;
          break;
        }
        case 'round_end':
          ended = { tick, ...e };
          break;
        case 'msg':
          // CTF overtime (docs/bots/2026-12-13-mode-fixes4-ctf.md): when it started.
          if (typeof e.text === 'string' && e.text.startsWith('Overtime!') && obj.overtimeAt === undefined) obj.overtimeAt = r1(sec);
          // How it ended if nobody captured (docs/bots/2026-12-13-mode-fixes6-ctf.md: flag time, then kills).
          if (typeof e.text === 'string' && e.text.startsWith('Overtime over')) obj.overtimeOver = e.text;
          break;
        case 'flag': {
          add(`flag_${e.a}`);
          if (e.a === 'take' && e.s !== null) {
            carries.set(e.s, { team: m.slots[e.s]?.faction, start: tick, esc: [] });
            if (obj.firstTake === undefined) obj.firstTake = r1(sec);
          }
          if ((e.a === 'capture' || e.a === 'drop') && e.s !== null) {
            const c = carries.get(e.s);
            if (c) {
              push('carries', [r1((tick - c.start) / TICK_RATE), e.a, c.esc.length ? r1(c.esc.reduce((a, b) => a + b, 0) / c.esc.length) : 0, c.esc.filter((n) => n > 0).length, c.esc.length]);
              carries.delete(e.s);
            }
          }
          if (e.a === 'capture') push('captures', r1(sec));
          break;
        }
        case 'hill':
          if (e.a === 'move') {
            if (!hillReached) push('hillUnreached', r1((tick - hillMovedAt) / TICK_RATE));
            hillMovedAt = tick;
            hillReached = false;
          }
          break;
        case 'elim':
          if (e.a === 'win') {
            const alive = teams.map((t) => match.combatants().filter((c) => c.faction === t && c.alive).length);
            const len = (tick - roundStartTick) / TICK_RATE;
            push('rounds', { len: r1(len), winner: e.team, alive, ...roundInfo });
          }
          if (e.a === 'start') {
            roundStartTick = tick;
            roundInfo = { plants: 0, defuses: 0, pickups: 0, drops: 0, follows: 0, rescues: 0, stops: 0, explode: false, defused: false };
          }
          break;
        case 'bomb':
          if (e.a === 'plant') {
            roundInfo.plants++;
            if (roundInfo.plantAt === undefined) roundInfo.plantAt = r1((tick - roundStartTick) / TICK_RATE);
          }
          if (e.a === 'defuse') (roundInfo.defuses++, (roundInfo.defused = true));
          if (e.a === 'explode') roundInfo.explode = true;
          if (e.a === 'pickup') roundInfo.pickups++;
          if (e.a === 'drop') roundInfo.drops++;
          break;
        case 'hostage':
          if (e.a === 'follow') {
            roundInfo.follows++;
            if (roundInfo.followAt === undefined) roundInfo.followAt = r1((tick - roundStartTick) / TICK_RATE);
          }
          if (e.a === 'rescue') roundInfo.rescues++;
          if (e.a === 'stop') roundInfo.stops++;
          break;
        case 'bt':
          push('bt', [r1(sec), e.a, e.n ?? e.i ?? null, e.team ?? null]);
          if (e.a === 'sector') {
            push('sectors', r1((tick - btSector.at) / TICK_RATE));
            btSector = { n: e.n, at: tick };
          }
          if (e.a === 'start') btSector = { n: 0, at: tick };
          break;
      }
    }
    // A projectile gun's fire is contact too, whether or not its `shot` event is sent (CQ01-PROJ-SHOT adds it): read from
    // what is newly in the air, so matches from before and after that change count alike.
    for (const f of m.projectiles as { id: number; owner: number }[]) if (f.id > lastProjectile) contact(f.owner, tick);
    lastProjectile = m.nextProjectileId - 1;
    // Lives: spawns (back alive, or put back at a spawn while alive: a new round), health lost, time alive.
    for (const c of match.combatants()) {
      const was = wasAlive.get(c.slot) ?? false;
      const p = c.move.pos;
      const lp = lastPos.get(c.slot);
      if (c.alive && (!was || (lp && Math.hypot(p.x - lp.x, p.z - lp.z) > 12 && !c.mount))) {
        if (was) endLife(c.slot, tick, false);
        beginLife(c.slot, tick);
      } else if (!c.alive && was && lifeStart.has(c.slot)) endLife(c.slot, tick, false);
      const h = c.health + c.armor;
      if (c.alive && was && h < (hp.get(c.slot) ?? h)) contact(c.slot, tick);
      hp.set(c.slot, h);
      wasAlive.set(c.slot, c.alive);
      lastPos.set(c.slot, { x: p.x, y: p.y, z: p.z });
      if (c.alive && tick - (lifeStart.get(c.slot) ?? tick) === 10 * TICK_RATE) lifeRow.get(c.slot)!.mate10 = nearestMate(match, c.slot);
      if (c.alive) {
        aliveTicks++;
        const lc = lastContact.get(c.slot);
        if (lc !== undefined && tick - lc <= 3 * TICK_RATE) fightTicks++;
      }
    }
    if (match.phase === 'playing' && (tick - start) % TICK_RATE === 0) {
      if (team) scoreline.push(scoreNow());
      else {
        const top = [...match.combatants()].sort((a, b) => b.kills - a.kills)[0];
        if (top) ffaTop.push([top.slot, top.kills]);
      }
      sampleObjective(match, teams, obj, add, carries, (r) => (hillReached ||= r));
    }
    if (ended) break;
  }
  // Lives still running at the end.
  for (const slot of [...lifeStart.keys()]) endLife(slot, tick, false);
  for (const [, c] of carries) push('carries', [r1((tick - c.start) / TICK_RATE), 'end', c.esc.length ? r1(c.esc.reduce((a, b) => a + b, 0) / c.esc.length) : 0, c.esc.filter((n) => n > 0).length, c.esc.length]);

  const seconds = (tick - start) / TICK_RATE;
  const final = team ? scoreNow() : [...match.combatants()].map((c) => c.kills).sort((a, b) => b - a).slice(0, 3);
  let endedBy = 'cap';
  if (ended) {
    if (ended.outcome || mode === 'core.breakthrough' || mode === 'core.forts' || mode === 'core.zombies' || mode === 'core.coop') endedBy = 'mode';
    else if (obj.overtimeAt !== undefined) endedBy = 'overtime';
    else if (tick - start >= limitTicks - 1) endedBy = 'time';
    else endedBy = 'score';
  }
  return {
    mode,
    map: id,
    seed,
    players: fill,
    teamSizes: rules.teamSizes ?? null,
    scoreLimit: rules.scoreLimit,
    timeLimit: rules.timeLimitSeconds,
    pool: rules.breakthroughPool ?? null,
    sectorSeconds: rules.breakthroughSectorSeconds ?? null,
    seconds: r1(seconds),
    endedBy,
    end: ended ? { team: ended.team ?? null, winner: ended.winner ?? null, outcome: ended.outcome ?? null, why: ended.why ?? null } : null,
    carrierArmour: m.mode?.carrierArmour ?? null,
    carryTicks: m.mode?.carryTicks ? Object.fromEntries(m.mode.carryTicks) : null,
    teams,
    final,
    scoreline,
    ffaTop,
    kills,
    teamKills,
    spawnKills,
    spawnKillsWide,
    spawnKillsNoContact,
    walks: walks.map(r1),
    noContactDeaths: noContactDeaths.map(r1),
    lulls: lulls.map(r1),
    lifeLens: lifeLens.map(r1),
    lives,
    ...(startRows ? { starts: startRows } : {}),
    fightShare: aliveTicks ? r1((100 * fightTicks) / aliveTicks) : 0,
    obj,
  };
}

/** How far the nearest living teammate is (m, to 1 cm); null: free-for-all, or nobody left. */
function nearestMate(match: Match, slot: number): number | null {
  const me = match.actor(slot)!;
  if (!me.faction) return null;
  const d = match.combatants().filter((o) => o.slot !== slot && o.alive && o.faction === me.faction).reduce((n, o) => Math.min(n, Math.hypot(o.move.pos.x - me.move.pos.x, o.move.pos.y - me.move.pos.y, o.move.pos.z - me.move.pos.z)), Infinity);
  return Number.isFinite(d) ? Math.round(d * 100) / 100 : null;
}

/** Once a second: where the bots are against the mode's objectives. */
function sampleObjective(match: Match, teams: string[], obj: Any, add: (k: string, n?: number) => void, carries: Map<number, { team: string; esc: number[] }>, reached: (r: boolean) => void): void {
  const mode = (match as Any).mode;
  const zs = (match as Any).zombies;
  if (zs) obj.wave = Math.max(obj.wave ?? 0, zs.best ?? 0, zs.wave ?? 0);
  if (!mode) return;
  const all = match.combatants().filter((c) => c.alive && c.faction);
  obj.samples++;
  const ctf = mode.flags ? mode : mode.ctf;
  if (ctf?.flags && (!mode.ctf || mode.phase === 1)) {
    add('ctfSamples');
    // Where each side stands: by its own flag's base, by the enemy's, or in between.
    for (const c of all) {
      const own = ctf.flags.find((f: Any) => f.team === c.faction);
      const foe = ctf.flags.find((f: Any) => f.team !== c.faction);
      if (!own || !foe) continue;
      add('botSamples');
      if (dist(c.move.pos, own.base) < NEAR) add('atHome');
      else if (dist(c.move.pos, foe.base) < NEAR) add('atEnemyBase');
      else add('between');
    }
    for (const f of ctf.flags) {
      if (f.state === 1 && f.carrier !== null) {
        const carrier = match.combatants().find((c) => c.slot === f.carrier);
        if (!carrier) continue;
        const esc = all.filter((c) => c !== carrier && c.faction === carrier.faction && dist(c.move.pos, carrier.move.pos) < ESCORT).length;
        const chasers = all.filter((c) => c.faction === f.team && dist(c.move.pos, carrier.move.pos) < 30).length;
        carries.get(carrier.slot)?.esc.push(esc);
        add('carrySeconds');
        add('chaserSum', chasers);
        if (chasers > 0) add('chasedSeconds');
      }
      if (f.state === 2) add('droppedSeconds');
      if (f.state === 1) add('carriedSeconds');
    }
  }
  if (mode.hills && mode.hill) {
    const h = mode.hill;
    const on = (p: Vec3) => dist(h.pos, p) <= h.radius && p.y > h.pos.y - 1 && p.y < h.pos.y + 3.5;
    const counts = teams.map((t) => all.filter((c) => c.faction === t && on(c.move.pos)).length);
    const near = all.filter((c) => dist(c.move.pos, h.pos) < NEAR).length;
    add('hillSamples');
    add('hillBotSum', counts.reduce((a, b) => a + b, 0));
    add('hillNearSum', near);
    add('aliveSum', all.length);
    const holders = counts.filter((n) => n > 0).length;
    add(holders === 0 ? 'hillEmpty' : holders === 1 ? 'hillHeld' : 'hillContested');
    if (holders > 0) reached(true);
  }
  const snap = mode.snapshot?.();
  if (snap?.bm) {
    const sites = match.map.entities.filter((e) => e.kind === 'bombsite').map((e) => v3(e.position as number[]));
    // (The attackers this round: the second team once the sides have swapped at half, `sd`.)
    const att = teams[snap.sd ?? 0];
    const a = all.filter((c) => c.faction === att);
    const d = all.filter((c) => c.faction !== att);
    add('bombSamples');
    add('attNearSite', a.filter((c) => sites.some((s) => dist(s, c.move.pos) < NEAR)).length);
    add('attAlive', a.length);
    add('defNearSite', d.filter((c) => sites.some((s) => dist(s, c.move.pos) < NEAR)).length);
    add('defAlive', d.length);
    if (snap.bm[4] >= 0) add('bombCarried');
  }
  if (snap?.hg) {
    const resc = teams[snap.sd ?? 0];
    const hs = snap.hg.map((h: number[]) => v3(h));
    const a = all.filter((c) => c.faction === resc);
    add('hostSamples');
    add('rescNearHostage', a.filter((c) => hs.some((h: Vec3) => dist(h, c.move.pos) < NEAR)).length);
    add('rescAlive', a.length);
    add('hostagesFollowing', snap.hg.filter((h: number[]) => h[5]! >= 0).length);
  }
  if (snap?.bt && mode.objectives) {
    const att = mode.attackers as string;
    const live = mode.objectives.filter((o: Any) => o.sector === mode.active && (o.state === 1 || o.state === 2));
    if (live.length) {
      const a = all.filter((c) => c.faction === att);
      const d = all.filter((c) => c.faction !== att);
      add('btSamples');
      add('btAttNear', a.filter((c) => live.some((o: Any) => dist(o.pos, c.move.pos) < NEAR)).length);
      add('btAttAlive', a.length);
      add('btDefNear', d.filter((c) => live.some((o: Any) => dist(o.pos, c.move.pos) < NEAR)).length);
      add('btDefAlive', d.length);
      if (live.some((o: Any) => o.presence === 1 || o.presence === 3)) add('btAttInZone');
      if (live.some((o: Any) => o.presence === 3)) add('btContested');
    }
  }

  if (snap?.fo) obj.forts = snap.fo;
}
