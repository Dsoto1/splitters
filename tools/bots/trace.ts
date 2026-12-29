/**
 * Bot review trace (docs/bots/2026-12-11-review.md): plays a headless match of Player Bots through the shared Match, as
 * `pnpm bench` does, and writes what each bot decided and when, what it cost, where bots stood, what the snipers did,
 * and (with --nav) the map's walkable floors by height. Read-only: it reads the bots' fields after each tick and wraps
 * nothing in the sim, so the match plays exactly as it would without it (same seed, same events). Analyse the output
 * with `node tools/bots/analyse.mjs <dir>` and draw it with `node tools/bots/pictures.mjs <dir>`.
 *
 *   packages/server/node_modules/.bin/tsx tools/bots/trace.ts <map id…> [--bots=16,32,64] [--seconds=300]
 *     [--mode=core.tdm] [--seed=42] [--out=dir] [--nav]
 *
 * One JSON file per map and bot count: <out>/<map>-<mode>-<bots>.json (and <out>/<map>-nav.json with --nav).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, ProfileDealer, TICK_RATE, initPhysics, isGameMode, loadMap, mapCanRun, rulesForMode, terrainHeightAt, type GameMode, type Vec3 } from '../../packages/shared/src/index.ts';
import { BOT_SWITCHES, Match, initNavigation, simProfile } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';

const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const opt = (k: string, d: string) => flags.find((f) => f.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const counts = opt('bots', '32').split(',').filter(Boolean).map(Number);
const seconds = Number(opt('seconds', '300'));
const seed = Number(opt('seed', '42'));
const modeArg = opt('mode', 'core.tdm');
if (!isGameMode(modeArg)) throw new Error(`unknown mode ${modeArg}`);
const mode = modeArg as GameMode;
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = resolve(process.env.INIT_CWD ?? process.cwd(), opt('out', 'bot-review-out'));
mkdirSync(out, { recursive: true });

/** Look-back for a cause (ticks): what happened to a bot in the last half second before it re-decided. */
const CAUSE_WINDOW = 30;
/** A turn: the body's heading swung this far (rad) within TURN_TICKS. */
const TURN = Math.PI / 3;
const TURN_TICKS = 12;
/** A new route counts as a new goal when its end moved this far (m). */
const NEW_GOAL = 4;

await Promise.all([initPhysics(), initNavigation()]);
// Ablations, as bot-report: BOT_OFF=pickupClaims,engageKeep plays with those bot changes off (brain.ts BOT_SWITCHES).
const off = (process.env.BOT_OFF ?? '').split(',').filter(Boolean);
for (const k of off) if (k in BOT_SWITCHES) (BOT_SWITCHES as Record<string, boolean>)[k] = false;

for (const id of ids) {
  const text = readFileSync(`${root}maps/${id}.json`, 'utf8');
  for (const bots of counts) run(id, text, bots);
  if (flags.includes('--nav')) navDump(id, text);
}

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * The job a bot's weapons give (as bots/weaponRole.ts carriedJob has it, worked out here from the combatant's weapons so
 * the same column comes out of code from before jobs existed): its newest main gun (slot 3+) with rounds that says one.
 * 'recon', 'support', 'assault' or 'close' (assault with an SMG or a shotgun).
 */
function carriedJob(c: Any): string {
  const ws = [...c.weapons.values()];
  for (let i = ws.length - 1; i >= 0; i--) {
    const d = ws[i].def;
    if (d.slot < 3 || d.kind === 'melee' || (d.magazine > 0 && ws[i].mag + ws[i].reserve <= 0)) continue;
    const cat = d.category;
    const fam = d.family;
    if (cat === 'sniper' || fam === 'marksman' || fam === 'precision') return 'recon';
    if (fam === 'lmg' || cat === 'explosive') return 'support';
    if (cat === 'shotgun' || cat === 'smg' || fam === 'smg' || fam === 'machine_pistol') return 'close';
    if (cat === 'rifle') return 'assault';
  }
  return 'assault';
}

/** The job the bot plays (BotBrain.jobs, after its delay), or null on code without jobs or where none are in play. */
function playedJob(b: Any, plan: Any): string | null {
  if (!b?.jobs || !plan?.arms) return null;
  const j = b.jobs.job;
  return j.close ? 'close' : j.job;
}

function makeMatch(text: string, bots: number): Match {
  const loaded = loadMap(text);
  if (!loaded.ok) throw new Error('map failed validation');
  const map = loaded.map;
  if (!mapCanRun(map, mode)) throw new Error(`${map.metadata.id} can't run ${mode}`);
  const rules = { ...rulesForMode(map, mode), scoreLimit: 0, timeLimitSeconds: 0 };
  if (rules.teamSizes?.length === 2) rules.teamSizes = [Math.ceil(bots / 2), Math.floor(bots / 2)];
  const match = new Match(map, rules, seed, { propMeshes: readPropMesh });
  // As a server adds them (bot-report too): as their characters, each with its character's personality (profileFor),
  // the base profile dealt per side as the bot filler deals it (ProfileDealer; before 2026-12-11's fix 1, one cycle);
  // --raw-profiles: the four core profiles in turn, as `pnpm bench` does (which puts every Marksman on one side).
  const asCharacter = !flags.includes('--raw-profiles');
  const dealer = new ProfileDealer(seed);
  for (let i = 0; i < bots; i++) match.addBot(`bot${i}`, asCharacter ? dealer.deal(match.nextBotTeam()) : CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, asCharacter);
  return match;
}

function run(id: string, text: string, bots: number): void {
  const match = makeMatch(text, bots);
  const m = match as Any;
  const map = match.map;
  const terrain = map.terrain ?? null;
  const ground = (x: number, z: number) => (terrain ? (terrainHeightAt(terrain, x, z) ?? null) : null);
  const sky = (p: Vec3) => match.physics.raycastWorld({ x: p.x, y: p.y + 1.9, z: p.z }, { x: 0, y: 1, z: 0 }, 80) === null;
  const teams: { id: string }[] = m.teams ?? [];

  // Per bot: what we last saw of it.
  interface Seen {
    searches: number;
    dest: Vec3 | null;
    state: string;
    target: number | null;
    heardTick: number;
    lk: { pos: Vec3; tick: number } | null;
    underFire: number;
    hurt: number;
    afterKill: boolean;
    stuck: number;
    squadGoal: Vec3 | null;
    post: Any;
    jobStage: Vec3 | null;
    yaws: number[];
    lastTurn: number;
    alive: boolean;
    triggers: [number, string][];
  }
  const seen = new Map<number, Seen>();
  const events: [number, number, string, string[], string][] = [];
  const ticks = { ai: [] as number[], think: [] as number[], thinks: [] as number[], decide: [] as number[], path: [] as number[], perceive: [] as number[], navQ: [] as number[], searches: [] as number[], steer: [] as number[], deferred: [] as number[], step: [] as number[] };
  const clusterGoals: [number, string, number, number[]][] = [];
  const clusterSeen = new Map<number, Vec3 | null>();
  const dirTicks: [number, string][] = [];
  const waves: [number, string][] = [];
  const wavesSeen = new Map<string, number>();
  const samples: Any[] = [];
  const kills: [number, number | null, number][] = [];
  const posts: Any[] = [];
  const openPost = new Map<number, Any>();
  const pathEnds: [number, number, number, number, number][] = [];
  const stuckAt: [number, number, number, number][] = [];
  const fireAt: [number, number, number][] = [];
  const roles = new Map<number, string | null>();

  simProfile.reset();
  simProfile.on = true;
  const prev = new Map<string, number>();
  const pn = new Map<string, number>();
  const delta = (k: string) => {
    const v = simProfile.ms.get(k) ?? 0;
    const d = v - (prev.get(k) ?? 0);
    prev.set(k, v);
    return d;
  };
  const dn = (k: string) => {
    const v = simProfile.n.get(k) ?? 0;
    const d = v - (pn.get(k) ?? 0);
    pn.set(k, v);
    return d;
  };
  // --spikes: time the brain's heavier steps one call at a time (its prototype's methods wrapped by a timer that calls
  // the original and returns what it returns: the same behaviour, only measured), keeping every call over 2 ms.
  const slow: [number, number, string, number][] = [];
  const unwrap: (() => void)[] = [];
  if (flags.includes('--spikes')) {
    const proto = Object.getPrototypeOf(match.combatants().find((c) => c.bot)!.bot) as Any;
    for (const name of ['decideNow', 'considerPost', 'considerGrenade', 'considerSmoke', 'considerMount', 'watchTraffic', 'watchArmour', 'fetchLauncher', 'choose', 'takeKillIn', 'pickAdvanceGoal', 'bestPickup', 'perceive', 'recall', 'keepWatch', 'followPathNow', 'act']) {
      const orig = proto[name];
      if (typeof orig !== 'function') continue;
      proto[name] = function (this: Any, ...a: unknown[]) {
        const s0 = performance.now();
        const r = orig.apply(this, a);
        const ms = performance.now() - s0;
        if (ms > 2) slow.push([match.tick, this.slot, name, +ms.toFixed(2)]);
        return r;
      };
      unwrap.push(() => (proto[name] = orig));
    }
  }
  const t0 = performance.now();
  const total = seconds * TICK_RATE;
  for (let i = 0; i < total; i++) {
    const a = performance.now();
    const evs = match.step();
    ticks.step.push(+(performance.now() - a).toFixed(3));
    const tick = match.tick;
    ticks.ai.push(+match.lastAiMs.toFixed(3));
    ticks.think.push(+delta('botThink').toFixed(3));
    ticks.decide.push(+delta('botDecide').toFixed(3));
    ticks.path.push(+delta('botPath').toFixed(3));
    ticks.perceive.push(+delta('botPerceive').toFixed(3));
    ticks.thinks.push(dn('botThink'));
    ticks.navQ.push(dn('nav'));
    ticks.steer.push(dn('botSteer'));
    ticks.deferred.push(dn('botDeferred'));
    teams.forEach((t, k) => {
      if ((tick + k * 29) % TICK_RATE === 0) dirTicks.push([tick, t.id]);
    });
    const spawned = new Set<number>();
    for (const e of evs) {
      if (e.e === 'spawn') spawned.add(e.s);
      if (e.e === 'kill') {
        const k = e.killer === null ? null : match.combatants().find((c) => c.slot === e.killer);
        const v = match.combatants().find((c) => c.slot === e.victim);
        kills.push([tick, e.killer, e.victim, k && k.kind === 'bot' ? carriedJob(k) : null, v && v.kind === 'bot' ? carriedJob(v) : null]);
      }
    }
    // Squads' goals (director.ts ClusterView, shared by the members) and the team brain's waves.
    const director = m.director;
    if (director) {
      for (const [side, list] of director.clusters as Map<string, Any[]>) {
        for (const c of list) {
          const v = c.view;
          const was = clusterSeen.get(v.id);
          if (v.goal && (!was || Math.hypot(was.x - v.goal.x, was.z - v.goal.z) > 3)) clusterGoals.push([tick, side, v.id, [...c.members]]);
          clusterSeen.set(v.id, v.goal ? { ...v.goal } : null);
        }
      }
      for (const t of teams) {
        const b = match.teamBrain(t.id);
        if (!b) continue;
        const s = b.stats.started;
        if (s > (wavesSeen.get(t.id) ?? 0)) waves.push([tick, t.id]);
        wavesSeen.set(t.id, s);
      }
    }
    let searches = 0;
    const sample = tick % (TICK_RATE / 2) === 0;
    const rows: Any[] = [];
    for (const c of match.combatants()) {
      const b = c.bot as Any;
      if (!b || c.kind !== 'bot') continue;
      if (!roles.has(c.slot)) roles.set(c.slot, match.botRole(c.slot));
      let s = seen.get(c.slot);
      if (!s) {
        s = { searches: b.pathSearches, dest: null, state: b.state, target: null, heardTick: -1, lk: null, underFire: b.underFireTick, hurt: b.hurtTick, afterKill: false, stuck: b.stuckCount, squadGoal: null, post: null, jobStage: null, yaws: [], lastTurn: -999, alive: c.alive, triggers: [] };
        seen.set(c.slot, s);
      }
      const trig = (what: string) => s!.triggers.push([tick, what]);
      // What happened to it (possible causes of what it does next).
      if (spawned.has(c.slot)) trig('spawn');
      if (b.targetSlot !== s.target) {
        if (b.targetSlot !== null) trig(s.target === null ? 'target' : 'retarget');
        else trig('lostTarget');
        s.target = b.targetSlot;
      }
      if (b.heard && b.heard.tick !== s.heardTick) {
        trig('noise');
        s.heardTick = b.heard.tick;
      }
      const lk = b.lastKnown;
      if (lk && (!s.lk || lk.tick !== s.lk.tick) && b.lastKnownSlot === -1) trig('told');
      s.lk = lk;
      if (b.underFireTick !== s.underFire) {
        trig('shotAt');
        s.underFire = b.underFireTick;
      }
      if (b.hurtTick !== s.hurt) {
        trig('hurt');
        s.hurt = b.hurtTick;
      }
      if (!!b.afterKill !== s.afterKill) {
        if (b.afterKill) trig('targetDied');
        s.afterKill = !!b.afterKill;
      }
      if (b.stuckCount !== s.stuck) {
        trig('stuck');
        stuckAt.push([tick, c.slot, +c.move.pos.x.toFixed(1), +c.move.pos.z.toFixed(1)]);
        s.stuck = b.stuckCount;
      }
      const sg = b.squadGoal as Vec3 | null;
      if (sg && (!s.squadGoal || Math.hypot(sg.x - s.squadGoal.x, sg.z - s.squadGoal.z) > 3)) trig('squadGoal');
      s.squadGoal = sg ? { ...sg } : null;
      const job = b.lastPlan?.job ?? null;
      void job;
      const plan = m.director?.planFor(c.slot);
      const st = plan?.job?.stage ?? null;
      if (st !== s.jobStage) {
        if (st || s.jobStage) trig('teamJob');
        s.jobStage = st;
      }
      if (b.post !== s.post) {
        trig(b.post ? 'post' : 'postEnd');
        s.post = b.post;
      }
      // What it did: a new route (and whether its end moved: a new goal), a new state, a sharp turn.
      const dSearch = b.pathSearches - s.searches;
      s.searches = b.pathSearches;
      searches += dSearch;
      const recent = () => {
        const why: string[] = [];
        while (s!.triggers.length && tick - s!.triggers[0]![0] > CAUSE_WINDOW) s!.triggers.shift();
        for (let k = s!.triggers.length - 1; k >= 0; k--) why.push(s!.triggers[k]![1]);
        return why;
      };
      if (c.alive && dSearch > 0 && b.path.length) {
        const end = b.path[b.path.length - 1] as Vec3;
        const moved = !s.dest || Math.hypot(end.x - s.dest.x, end.z - s.dest.z, (end.y - s.dest.y) * 2) > NEW_GOAL;
        events.push([tick, c.slot, moved ? 'goal' : 'route', recent(), b.doing]);
        if (moved) pathEnds.push([tick, c.slot, +end.x.toFixed(1), +end.y.toFixed(1), +end.z.toFixed(1)]);
        s.dest = { ...end };
      }
      if (b.state !== s.state) {
        if (c.alive && s.alive) events.push([tick, c.slot, `state:${s.state}>${b.state}`, recent(), b.doing]);
        s.state = b.state;
      }
      if (c.alive) {
        s.yaws.push(c.yaw);
        if (s.yaws.length > TURN_TICKS) s.yaws.shift();
        if (s.yaws.length === TURN_TICKS && tick - s.lastTurn > 30) {
          let d = c.yaw - s.yaws[0]!;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          if (Math.abs(d) > TURN) {
            events.push([tick, c.slot, 'turn', recent(), b.doing]);
            s.lastTurn = tick;
          }
        }
      } else s.yaws.length = 0;
      s.alive = c.alive;
      // Snipers' and campers' posts: each spell held (arrived to left), where, how long, shots.
      const p = b.post;
      const open = openPost.get(c.slot);
      if (open && (p !== open.ref || !c.alive)) {
        open.to = tick;
        // (Time up: the hold it drew ran out, or 40 s without getting there; flushed: hurt there, or shot at by someone unseen.)
        open.why = !c.alive ? 'died' : open.ref.moving ? 'relocate' : tick >= open.ref.until ? 'timeUp' : 'flushed';
        open.shots = open.ref.shots;
        delete open.ref;
        posts.push(open);
        openPost.delete(c.slot);
      }
      if (p && p.arrived >= 0 && !openPost.has(c.slot) && c.alive) {
        const sp = p.board.spots[p.spot];
        openPost.set(c.slot, { ref: p, slot: c.slot, kind: p.support ? 'support' : p.kind, job: carriedJob(c), spot: p.spot, side: c.faction, from: p.arrived, x: +sp.pos.x.toFixed(1), y: +sp.pos.y.toFixed(1), z: +sp.pos.z.toFixed(1), height: +sp.height.toFixed(1), reach: +sp.reach.toFixed(0) });
      }
      if (b.targetSlot !== null && c.alive) fireAt.push([tick, c.slot, b.targetSlot]);
      if (sample) {
        const pos = c.move.pos;
        const g = ground(pos.x, pos.z);
        // (12-14: the job its weapons give, the job it plays, and the role it plays: jobs by weapon, 2026-12-11.)
        rows.push([c.slot, c.alive ? 1 : 0, +pos.x.toFixed(1), +pos.y.toFixed(1), +pos.z.toFixed(1), g === null ? null : +(pos.y - g).toFixed(1), c.alive && sky(pos) ? 1 : 0, b.doing, b.state, b.targetSlot, c.faction, c.mount ? 1 : 0, carriedJob(c), playedJob(b, plan), typeof b.roleIn === 'function' ? (b.roleIn(plan) ?? null) : (plan?.role ?? null)]);
      }
    }
    ticks.searches.push(searches);
    if (sample) samples.push([tick, rows]);
  }
  for (const open of openPost.values()) {
    open.to = total;
    open.why = 'end';
    open.shots = open.ref.shots;
    delete open.ref;
    posts.push(open);
  }
  simProfile.on = false;
  for (const u of unwrap) u();
  const wall = (performance.now() - t0) / 1000;
  const vantage = m.director?.vantage;
  const spots = vantage ? vantage.spots.map((s: Any, i: number) => ({ i, kind: s.kind, x: +s.pos.x.toFixed(1), y: +s.pos.y.toFixed(1), z: +s.pos.z.toFixed(1), height: +s.height.toFixed(1), reach: +s.reach.toFixed(0), score: +s.score.toFixed(2), bonus: +vantage.bonus[i].toFixed(2), parkour: !!s.parkour, hint: s.hint ?? null })) : [];
  const botsInfo = match.combatants().filter((c) => c.kind === 'bot').map((c) => ({ slot: c.slot, side: c.faction, role: roles.get(c.slot) ?? null, name: (c.bot as Any).profile.id, aggression: (c.bot as Any).profile.aggression, selfPreservation: (c.bot as Any).profile.selfPreservation, teamLoyalty: (c.bot as Any).profile.teamLoyalty, tags: (c.bot as Any).profile.tags ?? [] }));
  // The bot fixes' own counters (each bot's numeric field by name; absent on code from before them), summed over bots,
  // and the sides' pickup claims passed over (fix 4).
  const counters: Record<string, number> = {};
  for (const c of match.combatants()) {
    const b = c.bot as Any;
    if (!b || c.kind !== 'bot') continue;
    for (const k of ['engageKept', 'fightReads', 'fightBackOffs', 'fightStands', 'fightPeels', 'presses', 'ambushes', 'soloFlanks', 'gunWeighs', 'gunKept', 'postKept', 'relocations']) if (typeof b[k] === 'number') counters[k] = (counters[k] ?? 0) + b[k];
  }
  for (const t of teams) {
    const cl = m.director?.claims?.get?.(t.id);
    if (cl) counters.claimSkips = (counters.claimSkips ?? 0) + cl.skipped;
  }
  if (typeof m.director?.quietPicks === 'number') counters.quietPicks = m.director.quietPicks;
  const file = `${out}/${id}-${mode.replace('core.', '')}-${bots}${seed !== 42 ? `-s${seed}` : ''}.json`;
  writeFileSync(file, JSON.stringify({ meta: { map: id, mode, bots, seconds, seed, asCharacter: !flags.includes('--raw-profiles'), tickRate: TICK_RATE, wallSeconds: +wall.toFixed(1), terrain: !!terrain, off, counters }, bots: botsInfo, ticks, events, clusterGoals, dirTicks, waves, kills, samples, posts, spots, pathEnds, stuckAt, fireAt, slow }));
  console.log(`${id} ${mode} ${bots} bots ${seconds}s: ${wall.toFixed(1)} s wall, ${events.length} events → ${file}`);
}

/** The map's walkable ground by polygon: middle, area, height over the terrain, open sky above, reached from a spawn. */
function navDump(id: string, text: string): void {
  const match = makeMatch(text, 2);
  const m = match as Any;
  const nav = m.nav;
  const g = nav.graph();
  const terrain = match.map.terrain ?? null;
  const n = g.count;
  const reached = new Uint8Array(n);
  const queue: number[] = [];
  for (const e of match.map.entities) {
    if (e.kind !== 'spawn') continue;
    const hit = nav.nearestPoly({ x: e.position[0], y: e.position[1], z: e.position[2] }, { x: 1, y: 1, z: 1 });
    if (hit && !reached[hit.index]) {
      reached[hit.index] = 1;
      queue.push(hit.index);
    }
  }
  while (queue.length) {
    const a = queue.pop()!;
    for (let l = g.linkStart[a]; l < g.linkStart[a + 1]; l++) {
      const b = g.links[l];
      if (!reached[b]) {
        reached[b] = 1;
        queue.push(b);
      }
    }
  }
  const polys: Any[] = [];
  const links: Any[] = [];
  for (let i = 0; i < n; i++) {
    const a = g.vstart[i];
    const b = g.vstart[i + 1];
    const pts: number[] = [];
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let k = a; k < b; k++) {
      pts.push(+g.vxyz[k * 3].toFixed(2), +g.vxyz[k * 3 + 2].toFixed(2));
      cx += g.vxyz[k * 3];
      cy += g.vxyz[k * 3 + 1];
      cz += g.vxyz[k * 3 + 2];
    }
    const k = b - a;
    cx /= k;
    cy /= k;
    cz /= k;
    if (g.type[i] !== 0) {
      links.push({ a: [+g.vxyz[a * 3].toFixed(1), +g.vxyz[a * 3 + 1].toFixed(1), +g.vxyz[a * 3 + 2].toFixed(1)], b: [+g.vxyz[(a + 1) * 3].toFixed(1), +g.vxyz[(a + 1) * 3 + 1].toFixed(1), +g.vxyz[(a + 1) * 3 + 2].toFixed(1)], reached: reached[i] });
      continue;
    }
    let area = 0;
    for (let j = 0; j < k; j++) {
      const x1 = pts[j * 2]!;
      const z1 = pts[j * 2 + 1]!;
      const x2 = pts[((j + 1) % k) * 2]!;
      const z2 = pts[((j + 1) % k) * 2 + 1]!;
      area += x1 * z2 - x2 * z1;
    }
    const gy = terrain ? terrainHeightAt(terrain, cx, cz) : null;
    const open = match.physics.raycastWorld({ x: cx, y: cy + 1.9, z: cz }, { x: 0, y: 1, z: 0 }, 80) === null;
    polys.push({ pts, y: +cy.toFixed(2), h: gy === null ? null : +(cy - gy).toFixed(2), area: +Math.abs(area / 2).toFixed(2), sky: open ? 1 : 0, reached: reached[i] });
  }
  const spawns = match.map.entities.filter((e) => e.kind === 'spawn').map((e) => [e.position[0], e.position[1], e.position[2]]);
  const file = `${out}/${id}-nav.json`;
  writeFileSync(file, JSON.stringify({ map: id, polys, links, spawns, places: (nav.places() as Vec3[]).map((p) => [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)]) }));
  console.log(`${id}: nav ${polys.length} polygons, ${links.length} links → ${file}`);
}
