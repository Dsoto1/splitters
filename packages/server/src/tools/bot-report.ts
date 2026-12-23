import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { cpus, loadavg } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOT_DIFFICULTIES, CHARACTER_PROFILES, bodyClass, getLook, getMountDef, CORE_BOT_PROFILES, CORE_WEAPONS, THROWABLE_DEFS, TICK_RATE, WEAPON_SET_IDS, getItem, getWeaponSet, hasTag, initPhysics, isGameMode, isWeaponSetId, loadMap, mapCanRun, matchWeaponSet, rulesForMap, rulesForMode, setThrowables, setWeaponIds, throwableWeaponId, type BotProfile, type GameEvent, type GameMode, type MapDocument } from '@tiletrigger/shared';
import { BOT_SWITCHES, BotTrace, BreakthroughMode, CtfMode, FortsMode, KothMode, Match, ctfRoleOf, initNavigation, placeOn, simProfile } from '@tiletrigger/shared/match';
import { Behaviour, Trail } from './botMeasures.ts';
import { paceLines, type Pace } from './paceCompare.ts';
import { SquadMeter, squadScoreText, squadText, squadTotals, type SquadRow } from './squadMeasures.ts';
import { drawNavPictures } from './navPictures.ts';

// Ablations: BOT_OFF=sideCorridors,hulls plays with those bot changes switched off (brain.ts BOT_SWITCHES).
for (const k of (process.env.BOT_OFF ?? '').split(',')) if (k in BOT_SWITCHES) BOT_SWITCHES[k as keyof typeof BOT_SWITCHES] = false;

/**
 * Bot behaviour report and scorecard (docs/BOTS.md, "Measuring" and "Scorecard"): plays headless matches of Player
 * Bots and reports what they did, per map and per bot:
 * - where the time went: what each bot was doing (BotBrain.doing), moving or
 *   standing still; idle time (moved under 0.5 m in a second, alive, on foot)
 *   by its reason (holding a goal on purpose, a vantage spot, cover, squad
 *   waits, no route, lifts, corner checks... and "stuck": it meant to move and
 *   didn't), idle spells of 3 s and more with where they happened, and
 *   "frozen" time (standing still and not even turning, out of a fight: a
 *   statue);
 * - objective modes: time spent going to the mode's goal (BotBrain.doing
 *   'goal' while moving), at it, and per mode: CTF flag takes, captures,
 *   returns and drops (and each bot's role and every flag run); King of the
 *   Hill time held (one team alone on it) and contested; Bomb plants and
 *   defuses; Hostage rescues; Elimination round times; Fort Wars pieces built;
 * - route searches (and the share that found no way, with where they failed),
 *   stuck recoveries, map coverage, spawn deaths, kills, bot thinking and tick
 *   cost.
 *
 * Usage (from the repo root):
 *   pnpm bot-report diamond_park sunken_kingdom [--mode=core.ctf] [--seeds=1,2,3] [--seconds=240]
 *   pnpm bot-report --suite=ctf --seeds=1,2 --seconds=240 --json=after.json   (every map that offers CTF)
 *   pnpm bot-report --suite=all --seeds=1,2 --seconds=180 --shard=0/8 --json=s0.json (every scorecard mode, its maps)
 *   pnpm bot-report fernwood_moon --mode=core.tdm --players=32 --spells        (idle spells listed)
 *   pnpm bot-report --compare=before.json,after.json                          (before and after, per map)
 *   pnpm bot-report iron_maw --base=origin/main  (a changed map against the map at that ref: a short match of each,
 *                                                  kills a minute and the time to the first fight before and after,
 *                                                  a warning when the map got slower; never fails: paceCompare.ts)
 *   pnpm bot-report --check                       (the quick scorecard: a few maps, one seed, short matches, held to
 *                                                  bot-limits.json's checkLimits; exits 1 when bots got worse)
 *   pnpm bot-report --judge=s0.json+s1.json [--pictures=dir] [--summary=file.md]
 *                                                 (the nightly's results held to bot-limits.json's limits; the nav
 *                                                  pictures with each map's failed searches)
 *   pnpm bot-report iron_coast --mode=core.breakthrough --players=48 --seeds=1,2 --seconds=900
 *   pnpm bot-report riot_junction --mode=core.tdm --fireteams=5 --orders   (Fireteams on, squads of 5, scripted
 *     orders every 30 s; every report measures squads: cohesion, survival, orders carried out: squadMeasures.ts)
 *                                                 (Breakthrough: sectors taken, when each fell, how the round ended and
 *                                                  the attackers' reinforcements left; a match stops when its last round
 *                                                  is over)
 *   pnpm bot-report sandgate citadel canyon --mode=core.roulette --seconds=300 [--roulette=lunar,rerolls,swap,variety]
 *                                                 (Roulette: kills by character and by body size against the lives
 *                                                  dealt, picks earned and taken, rerolls, jackpots, Giant Slayer and
 *                                                  air kills, the awards; --roulette switches its variants on)
 *   pnpm bot-report shingle_point halcyon_station --mode=core.tdm --set=military,scifi,chaos  (each match in each
 *                                                 weapon set: kills by weapon per set)
 *   --shard=k/n plays every n-th match of the list from the k-th (run n processes; --compare and --judge take
 *   several files joined with +). --suite=<mode> plays the maps that list that mode (ctf, koth, bomb, hostage, elim,
 *   forts, tdm). --pictures=dir after a run draws the maps it played, with their failed searches. --set=a,b plays
 *   every match once in each weapon set (absent: the map's own default); every report lists kills by weapon per set.
 * Bots are added as the server adds them (as their characters, normal skill,
 * the match's bot style); --players=N overrides the map's team sizes.
 */

interface Spell {
  start: number;
  seconds: number;
  reason: string;
  at: [number, number, number];
}

interface BotRow {
  slot: number;
  name: string;
  team: string | null;
  look: string;
  role: string;
  alive: number;
  /** Seconds by what it was doing: [moving, standing]. */
  doing: Record<string, [number, number]>;
  idle: number;
  /** Idle out of a fight (no target, not in cover or retreating). */
  idleCalm: number;
  frozen: number;
  /** Idle by reason (s). */
  why: Record<string, number>;
  goalTime: number;
  towardGoal: number;
  atGoal: number;
  takes: number;
  captures: number;
  returns: number;
  drops: number;
  /** Route searches for where it was going, and those that found no way. */
  searches: number;
  pathFailures: number;
  stuck: number;
  loops: number;
  kills: number;
  deaths: number;
  spells: Spell[];
  /** The director's role (squad, camper, sniper, lone wolf; '' without one). */
  job?: string;
  /** Seconds in a fight (a target in sight, or fighting, in cover or retreating from one), and of those in cover. */
  fight?: number;
  coverFight?: number;
  /** Kills with a scoped gun (sniper, marksman, railgun), and of those from a vantage spot it held. */
  scopedKills?: number;
  postKills?: number;
  /** Vantage spots it got to (campers, snipers), and rounds it fired from one. */
  posts?: number;
  /** Of them, spots only parkour reaches (roofs, ledges: nav/parkour.ts). */
  parkourPosts?: number;
  postShots?: number;
  /** Snipers: spots left after a shot or two or for being spotted, and seconds a shot was held for a better one. */
  moves?: number;
  held?: number;
  /** Parkour moves made (nav/parkour.ts): drops, gap jumps, jumps up; and links it gave up on. */
  parkour?: [number, number, number];
  parkourGaveUp?: number;
  parkourMissed?: number;
  /** Route searches that kept to its group's corridor all the way (NavWorld.pathAlong). */
  along?: number;
  /** Still hulls (parked vehicles, wrecks, turrets) it walked round (bots/hulls.ts). */
  hulls?: number;
  /** Side-lane trips that took a corridor of the side's trip by its vias (brain.ts sideCorridor). */
  laneCorridors?: number;
  /** Its body size class (BODY_SIZES), and seconds it spent ducking under a low roof (brain.ts lowRoute, mustDuck). */
  size?: string;
  ducked?: number;
  /** Its style: Arena, Tactical, or neither ('mixed': the character's own way between them). */
  style?: BotStyleName;
}

type BotStyleName = 'arena' | 'tactical' | 'mixed';
const STYLES: readonly BotStyleName[] = ['tactical', 'mixed', 'arena'];

function styleOf(p: BotProfile): BotStyleName {
  return hasTag(p, 'ARENA') ? 'arena' : hasTag(p, 'TACTICAL') ? 'tactical' : 'mixed';
}

/** A row's style (rows from before it was kept: by its character, as a match without a style setting plays it). */
function rowStyle(r: BotRow): BotStyleName {
  return r.style ?? (CHARACTER_PROFILES[r.look] ? styleOf(CHARACTER_PROFILES[r.look]!) : 'mixed');
}

/** A failed route search: from (x, y, z) toward (x, y, z). */
export type FailSpot = [number, number, number, number, number, number];

export interface MatchRow {
  map: string;
  /** The map's parkour links (nav/parkour.ts): drops, gap jumps, jumps up. */
  parkourLinks?: [number, number, number];
  /** Route searches the per-tick budget put off a tick, and teammates passed on the right (crowds), in the match. */
  searchesPutOff?: number;
  keptRight?: number;
  /** Stuck recoveries within a metre of a hull standing still (a parked vehicle, a wreck, a turret: off the navmesh). */
  stuckByHull?: number;
  /** Samples of living bots on foot, and of those within 0.8 m of a teammate on foot (crowds: overlapping). */
  onFoot?: number;
  overlapping?: number;
  /** Tall bodies' routes (NavWorld.findPath `tall`) on a map with low headroom, and those that went under it (no way round). */
  tallRoutes?: number;
  lowRoutes?: number;
  mode: string;
  seed: number;
  seconds: number;
  players: number;
  takes: number;
  captures: number;
  returns: number;
  drops: number;
  firstTake: number | null;
  firstCapture: number | null;
  /**
   * CTF (Fireteams follow-ups): flags defended (a kill of an enemy within DEFENDED_RANGE m of the killer's own flag
   * base, or of the carrier of the killer's flag), flag returns by a bot defending, and squad-seconds of squads on the
   * defend role (squads with the variant on).
   */
  defends?: number;
  defendReturns?: number;
  defendSquadSeconds?: number;
  /** Each flag run: when taken, how long it lasted, how it ended, by whom. */
  runs: { t: number; seconds: number; end: 'capture' | 'drop' | 'open'; slot: number; from: number }[];
  kills: number;
  /** Other modes' objective events by kind and action ("hill hold", "bomb plant", "elim win"...). */
  objective: Record<string, number>;
  /** Team modes: each team's score at the end (kills, hill seconds, captures: what a score limit counts). */
  teams?: Record<string, number>;
  /** The most kills any one bot made (free-for-all: the leader's score). */
  top?: number;
  tickMs: number;
  tickP95: number;
  /** Bot thinking a tick (ms, the match's bot pipeline, wall clock). */
  thinkMs?: number;
  /** Navmesh path queries in the match (every caller), and those that found no way. */
  navQueries?: number;
  navFails?: number;
  /** Map coverage a minute (share of 21 m regions some bot stood in), spread (0..1), deaths within 3 s of spawning. */
  coverage?: number;
  spread?: number;
  spawnDeaths?: number;
  deaths?: number;
  /**
   * The pace of play (botMeasures.ts Behaviour.pace): seconds between fights (a spawn or a fight's end to the next
   * fight; a fight's hits no more than 3 s apart) and of them from a spawn, gaps counted, the average distance of hits
   * on enemies (m) and hits counted, how evenly kills spread over the map's 21 m regions (0..1) and the busiest tenth
   * of regions' share of kills.
   */
  /** The end-of-match awards as they stood at the end (sim/awards.ts): kind -> "who value". */
  awards?: Record<string, string>;
  pace?: { betweenFights: number; firstFight: number; fights: number; engagement: number; hits: number; killSpread: number; killTop10: number };
  /** Bots' rounds by weapon (botMeasures.ts Behaviour.weaponUse): [rounds, hits on enemies, mean hit distance m]. */
  weaponUse?: Record<string, [number, number, number]>;
  /** Projectiles launched by weapon, by anyone, and the match's fingerprint (botMeasures.ts Trail). */
  launched?: Record<string, number>;
  print?: string;
  /** King of the Hill: seconds the hill was held by one team alone, contested, empty. */
  hill?: { held: number; contested: number; empty: number };
  /** Rounds (Elimination, Bomb, Hostage): how long each finished one lasted (s). */
  rounds?: number[];
  /** Fort Wars: pieces built. */
  pieces?: number;
  /**
   * Breakthrough (its first round, or both with the sides swapped): sectors taken of the map's, the second each fell,
   * how the round ended (`attack`: the attackers broke through; `defence`: the line held; `open`: still playing when
   * the report's time ran out), when, and the attackers' reinforcements at the start and left.
   */
  breakthrough?: { sectors: number; of: number; fell: number[]; outcome: 'attack' | 'defence' | 'open'; ended: number | null; poolStart: number; poolLeft: number };
  /** Failed route searches, where (at most FAIL_SPOTS a match, spread over it). */
  fails?: FailSpot[];
  /** Where stuck recoveries happened most: "x,y,z doing" (4 m cells) and how many. */
  stuckAt?: [string, number][];
  /**
   * Route variety (docs/BOTS.md, "Route variety"): per team and trip (match.botTrips, its corridors), bot-seconds of
   * its bots between a fifth and four fifths of the way along it, by the corridor they were on (within ROUTE_NEAR m of
   * it), and off them all.
   */
  routes?: { team: string; to: [number, number, number]; corridors: number; use: number[]; other: number; cross?: number[]; crossOther?: number; follow?: [number, number, number] }[];
  /** Group pushes per team (the team brain, bots/teamBrain.ts PushStats): waves set out, got there, lost half first, metres gained and seconds. */
  pushes?: Record<string, { started: number; reached: number; lostHalf: number; metres: number; seconds: number }>;
  /** Fireteams' measures (squadMeasures.ts): cohesion, survival, orders; with the variant off, the same squads measured. */
  squads?: SquadRow;
  /** The weapon set it played (sim/weaponSets.ts: --set, else the map's default), and the bots' kills by weapon id (not suicides). */
  set?: string;
  weaponKills?: Record<string, number>;
  /**
   * Getting into turrets and vehicles (BotBrain.boarding): use pressed beside a planned mount, the presses that didn't
   * get the bot in, mounts given up on (couldn't reach, couldn't get in, stuck in it), and plans for one it had given
   * up on before (a bot going back and forth to a vehicle it can't use is many of these).
   */
  boarding?: { tries: number; failed: number; gaveUp: number; back: number };
  /**
   * Vehicles wedged (Match's MountRt.wedged: driven with the throttle open and going nowhere for 3 s): how many times
   * and the ticks one spent wedged with someone aboard; stalls (a driver on the throttle, under 1 cm a tick for 1 s or
   * more: bot drivers back out long before 3 s) and their ticks; by vehicle id, and where stalls began most (4 m cells);
   * vehicle-seconds inside the level (the top of the hull's middle in something solid: pushed up into a ceiling) and
   * where; and where each vehicle was at the end.
   */
  wedges?: { times: number; ticks: number; stalls: number; stallTicks: number; inside?: number; insideAt?: [string, number][]; parked?: string[]; byVehicle: Record<string, [times: number, ticks: number, stalls: number]>; at: [string, number][] };
  /**
   * Tanks (sealed vehicles, MountArmour.sealed): bot-seconds at the wheel, in the gun seats and with it moving; metres
   * driven; shells fired; kills from aboard by weapon; the bots' drives (BotBrain.tankLog: taken, back-outs, given up
   * stuck, bail-outs about to blow, trips to an ammo pickup); tanks destroyed and crew who died with them; and the
   * health a tank lost by what hit it is not measured (the sim keeps no tally).
   */
  tanks?: { stuckAt: [number, number, number][]; count: number; driving: number; gunning: number; moving: number; metres: number; shells: number; kills: Record<string, number>; drives: number; backOuts: number; stuck: number; bails: number; resupply: number; destroyed: number; crewKilled: number; refills: number; launchers?: number };
  /**
   * Roulette (sim/roulette.ts): lives dealt and kills by character (the killer's look) and by body size, characters
   * played, picks earned (3 kills in a life) and taken, reroll tokens spent, jackpot lives, Giant Slayer and air kills,
   * the bonus points, and the awards (kind: the winner's name).
   */
  roulette?: { lives: Record<string, number>; kills: Record<string, number>; bySize: Record<string, [lives: number, kills: number]>; earned: number; picks: number; rerolls: number; jackpots: number; giant: number; air: number; bonus: number; awards: Record<string, string> };
  bots: BotRow[];
}

const FAIL_SPOTS = 600;
/** On a corridor: within this of its route (m). */
const ROUTE_NEAR = 15;
/** A trip's route choice is judged with this many votes or more (bots past its middle). */
const WAY_VOTES = 6;
/** A corridor carries this share of a team's way or more: it is one of the routes the team uses. */
const ROUTE_USED = 0.15;
/** Weapons with a scope (a sniper's kill). */
const SCOPED = new Set(['core.sniper', 'core.marksman', 'core.railgun']);
/** The modes the scorecard plays (docs/BOTS.md, "Scorecard"), each on the maps that list it. */
export const SCORECARD_MODES: readonly GameMode[] = ['core.ctf', 'core.koth', 'core.bomb', 'core.hostage', 'core.elim', 'core.forts', 'core.tdm'];

// (`--base origin/main` is taken as `--base=origin/main`.)
const argv = process.argv.slice(2).flatMap((a, i, all) => (a === '--base' && all[i + 1] ? [`--base=${all[i + 1]}`] : all[i - 1] === '--base' ? [] : [a]));
const flags = argv.filter((a) => a.startsWith('--'));
const args = argv.filter((a) => !a.startsWith('--'));
const opt = (k: string) => flags.find((f) => f.startsWith(`--${k}=`))?.slice(k.length + 3);
const here = (p: string) => resolve(process.env.INIT_CWD ?? process.cwd(), p);
const mapsDir = fileURLToPath(new URL('../../../../maps/', import.meta.url));
const limitsPath = opt('limits') ? here(opt('limits')!) : fileURLToPath(new URL('./bot-limits.json', import.meta.url));

const modeArg = opt('mode') ?? 'core.ctf';
if (!isGameMode(modeArg)) throw new Error(`unknown mode ${modeArg}`);
const mode = modeArg as GameMode;
const seeds = (opt('seeds') ?? '1').split(',').map(Number);
/** --roulette=lunar,rerolls,swap,variety: Roulette's variants on (Lunar: its gravity and extras). */
const rouletteArg = new Set(opt('roulette')?.split(',').filter(Boolean) ?? []);
const seconds = Number(opt('seconds') ?? 240);
const players = opt('players') ? Number(opt('players')) : null;
const style = opt('style') as 'mixed' | 'arena' | 'tactical' | undefined;
const showSpells = flags.includes('--spells');
/** --fireteams=N: the Fireteams variant on, squads of N (4-6); --orders: each squad given an order every 30 s. */
const fireteamsArg = opt('fireteams') ? Number(opt('fireteams')) : null;
/** CTF: a kill of an enemy this near (m) the killer's own flag base counts as a flag defended. */
const DEFENDED_RANGE = 20;
const scriptOrders = flags.includes('--orders');
const showBots = flags.includes('--bots');
const quiet = flags.includes('--quiet');
const jsonOut = opt('json');
const suite = opt('suite');
/** --set=a,b: every match once in each weapon set (absent: the map's own default). */
const setArg = opt('set')?.split(',').filter(Boolean);
for (const s of setArg ?? []) if (!isWeaponSetId(s)) throw new Error(`unknown weapon set ${s} (${WEAPON_SET_IDS.join(', ')})`);

/** The (map, mode) pairs a suite plays: `ctf` (or any mode's short name) the maps that list the mode; `all` every scorecard mode. */
function suitePairs(name: string): [string, GameMode][] {
  const modes = name === 'all' ? SCORECARD_MODES : [(name.startsWith('core.') ? name : `core.${name}`) as GameMode];
  for (const m of modes) if (!isGameMode(m)) throw new Error(`unknown suite ${name}`);
  const out: [string, GameMode][] = [];
  for (const m of modes) {
    for (const f of readdirSync(mapsDir).sort()) {
      if (!f.endsWith('.json')) continue;
      const r = loadMap(readFileSync(mapsDir + f, 'utf8'));
      if (!r.ok || r.map.metadata.testOnly) continue;
      if (r.map.metadata.supportedModes.includes(m) && mapCanRun(r.map, m)) out.push([f.slice(0, -5), m]);
    }
  }
  return out;
}

interface Limits {
  about?: string;
  check: { seconds: number; seed: number; matches: [string, string][] };
  checkLimits: Record<string, Record<string, number>>;
  limits: Record<string, Record<string, number>>;
}

async function main(): Promise<void> {
  const compare = opt('compare');
  if (compare) {
    // (Several files a side, joined with +: a later one's match of the same map and seed replaces an earlier one's.)
    const [a, b] = compare.split(',').map((ps) => readRows(ps));
    printCompare(a!, b!);
    return;
  }
  const judge = opt('judge');
  if (judge) {
    const rows = readRows(judge);
    const limits = JSON.parse(readFileSync(limitsPath, 'utf8')) as Limits;
    const ok = printScorecard(rows, limits.limits, 'nightly');
    // Per map, too (the job's log is where a run's numbers can be read back without its artifacts).
    printMaps(rows);
    const pictures = opt('pictures');
    if (pictures) {
      // (The pictures build each map's navmesh and level physics: both need their WASM first.)
      await Promise.all([initPhysics(), initNavigation()]);
      await drawNavPictures(here(pictures), mapsDir, rows);
    }
    process.exitCode = ok ? 0 : 1;
    return;
  }
  const base = opt('base');
  if (base) {
    await comparePace(base);
    return;
  }
  const check = flags.includes('--check');
  const limits = check ? (JSON.parse(readFileSync(limitsPath, 'utf8')) as Limits) : null;
  // --shard=k/n: every n-th match from the k-th (several processes share a suite).
  const [k, n] = (opt('shard') ?? '0/1').split('/').map(Number) as [number, number];
  const pairs: [string, GameMode][] = limits ? limits.check.matches.map(([id, m]) => [id, m as GameMode]) : suite ? suitePairs(suite) : args.map((id) => [id, mode]);
  const runSeeds = limits ? [limits.check.seed] : seeds;
  const runSeconds = limits ? limits.check.seconds : seconds;
  const sets: (string | undefined)[] = limits || !setArg?.length ? [undefined] : setArg;
  const jobs = pairs.flatMap(([id, m]) => runSeeds.flatMap((seed) => sets.map((set) => ({ id, mode: m, seed, set })))).filter((_, i) => i % n === k);
  await Promise.all([initPhysics(), initNavigation()]);
  const rows: MatchRow[] = [];
  const maps = new Map<string, MapDocument>();
  for (const job of jobs) {
    const path = job.id.endsWith('.json') ? here(job.id) : `${mapsDir}${job.id}.json`;
    let map = maps.get(path);
    if (!map) {
      const loaded = loadMap(readFileSync(path, 'utf8'));
      if (!loaded.ok) throw new Error(`${job.id} failed validation`);
      maps.set(path, (map = loaded.map));
    }
    if (!mapCanRun(map, job.mode)) {
      console.log(`${job.id}: can't run ${job.mode}`);
      continue;
    }
    const row = play(map, job.mode, job.seed, runSeconds, job.set);
    rows.push(row);
    if (!quiet) printMatch(row);
    if (jsonOut) writeFileSync(here(jsonOut), JSON.stringify(rows));
  }
  if (rows.length > 1 && !quiet) printSummary(rows);
  console.log(`load average ${loadavg().map((l) => l.toFixed(2)).join(' ')} (${cpus().length} cores)`);
  const pictures = opt('pictures');
  if (pictures) await drawNavPictures(here(pictures), mapsDir, rows);
  if (limits) process.exitCode = printScorecard(rows, limits.checkLimits, 'check') ? 0 : 1;
}

/**
 * --base=<git ref>: each map named, as it is here and as it was at the ref (`git show <ref>:maps/<id>.json`), in a
 * short match each (the same seeds; --mode, or the map's own first mode; 120 s unless --seconds says), then kills a
 * minute and the time to the first fight before and after, with a warning when the map got slower (paceCompare.ts).
 * Never fails: a warning for whoever changed the map, not a gate.
 */
async function comparePace(base: string): Promise<void> {
  await Promise.all([initPhysics(), initNavigation()]);
  const root = fileURLToPath(new URL('../../../../', import.meta.url));
  const runSeconds = opt('seconds') ? seconds : 120;
  for (const id of args) {
    let now: string;
    let was: string;
    try {
      now = readFileSync(`${mapsDir}${id}.json`, 'utf8');
    } catch {
      console.log(`${id}: no such map in maps/: nothing to compare`);
      continue;
    }
    try {
      was = execFileSync('git', ['show', `${base}:maps/${id}.json`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
    } catch {
      console.log(`${id}: not in ${base} (a new map): nothing to compare`);
      continue;
    }
    if (was === now) {
      console.log(`${id}: the same as in ${base}: nothing to compare`);
      continue;
    }
    const before = loadMap(was);
    const after = loadMap(now);
    if (!before.ok || !after.ok) {
      console.log(`${id}: ${before.ok ? 'the map here' : `the map in ${base}`} failed validation: nothing to compare`);
      continue;
    }
    const m = opt('mode') ? mode : rulesForMap(after.map).mode;
    if (!mapCanRun(before.map, m) || !mapCanRun(after.map, m)) {
      console.log(`${id}: can't run ${m} both before and after: nothing to compare`);
      continue;
    }
    const paceOf = (map: MapDocument): Pace => {
      const p = measure(seeds.map((seed) => play(map, m, seed, runSeconds)));
      // (0: no life got to a fight, so there is no time to give.)
      return { killsMin: p.killsMin, firstFight: p.firstFight || undefined };
    };
    for (const line of paceLines(`${id} (${m.slice(5)}, ${seeds.length} × ${runSeconds} s)`, base, paceOf(before.map), paceOf(after.map))) console.log(line);
  }
}

function readRows(files: string): MatchRow[] {
  return [...new Map(files.split('+').flatMap((p) => JSON.parse(readFileSync(here(p), 'utf8')) as MatchRow[]).map((m) => [`${m.map}|${m.mode}|${m.seed}|${m.set ?? ''}`, m] as const)).values()];
}

/**
 * Idle spells held still on purpose, left out of the scorecard's spell measures (10 s+ spells, the longest): a camper's
 * or sniper's post at a vantage spot (Bot AI Phase B; 18-50 s each). They are still listed (--spells) and counted in
 * the per-map line, and idle out of a fight still counts their time.
 */
const ON_PURPOSE = new Set<string>(['post']);

/**
 * Reasons a bot may stand still in a fight (not "idle" in the owner's sense). An ambush (OPT_AMBUSH: waiting on the
 * angle for an enemy that slipped away, 2.5-6.5 s by the bot's caution) is the longer form of chaseHold, and counts
 * with it: it ends by its own clock, so it can't hide a bot that stands for good.
 */
const FIGHTING = new Set<string>(['fight', 'cover', 'retreat', 'chaseHold', 'ambush', 'throw', 'dodge']);

function play(map: MapDocument, mode: GameMode, seed: number, seconds: number, set?: string): MatchRow {
  const base = rulesForMode(map, mode);
  const rules = { ...base, scoreLimit: 0, timeLimitSeconds: 0, ...(style ? { botStyle: style } : {}), ...(set ? { weaponSet: set } : {}) };
  if (fireteamsArg) rules.fireteams = fireteamsArg;
  if (rouletteArg.has('lunar')) Object.assign(rules, { gravity: 0.4, fallDamage: false, lunar: true });
  if (rouletteArg.has('rerolls')) rules.rouletteRerolls = true;
  if (rouletteArg.has('swap')) rules.rouletteSwapOnKill = true;
  if (rouletteArg.has('variety')) rules.rouletteVariety = true;
  if (players && rules.teamSizes?.length) rules.teamSizes = rules.teamSizes.map((_, i, a) => Math.floor(players / a.length) + (i < players % a.length ? 1 : 0));
  const total = players ?? (rules.teamSizes?.length ? rules.teamSizes.reduce((a, b) => a + b, 0) : 16);
  const match = new Match(map, rules, seed);
  for (let i = 0; i < total; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
  const ctf = match.mode instanceof CtfMode ? match.mode : match.mode instanceof FortsMode ? match.mode.ctf : null;
  const koth = match.mode instanceof KothMode ? match.mode : null;
  const forts = match.mode instanceof FortsMode ? match.mode : null;
  const bt = match.mode instanceof BreakthroughMode ? match.mode : null;
  const btRow: MatchRow['breakthrough'] = bt ? { sectors: 0, of: bt.sectors.length, fell: [], outcome: 'open', ended: null, poolStart: bt.pool, poolLeft: bt.pool } : undefined;
  const bots = match.combatants().filter((c) => c.bot);
  const rec = new Map<number, BotRow>();
  for (const c of bots) {
    rec.set(c.slot, { slot: c.slot, name: c.name, team: c.faction, look: c.look, role: '', alive: 0, doing: {}, idle: 0, idleCalm: 0, frozen: 0, why: {}, goalTime: 0, towardGoal: 0, atGoal: 0, takes: 0, captures: 0, returns: 0, drops: 0, searches: 0, pathFailures: 0, stuck: 0, loops: 0, kills: 0, deaths: 0, spells: [], job: '', fight: 0, coverFight: 0, scopedKills: 0, postKills: 0, posts: 0, postShots: 0 });
  }
  // Route variety: each team's trips (to an objective) and the bot-seconds on each of their corridors.
  const trips = match.botTrips().filter((t) => t.kind !== 'carry' && t.trip.corridors.length > 0);
  const routeUse = trips.map((t) => ({ team: t.team, to: [Math.round(t.to.x), Math.round(t.to.y), Math.round(t.to.z)] as [number, number, number], corridors: t.trip.corridors.length, use: t.trip.corridors.map(() => 0), other: 0, cross: t.trip.corridors.map(() => 0), crossOther: 0, follow: [0, 0, 0] as [number, number, number] }));
  // Route choice: per bot and trip, its progress along the trip a second ago, and whether it has voted this life.
  const crossing = new Map<string, { along: number; voted: boolean }>();
  // Vantage spots: where each bot last held one (to count arrivals).
  const postAt = new Map<number, string>();
  const roles = new Map<number, Map<string, number>>();
  // Position and facing a second ago (ring of samples every SAMPLE ticks).
  const SAMPLE = 6;
  const RING = TICK_RATE / SAMPLE;
  const hist = new Map<number, { x: number; y: number; z: number; yaw: number }[]>();
  const open = new Map<number, Spell & { reasons: Map<string, number> }>();
  const runs: MatchRow['runs'] = [];
  const openRun = new Map<string, MatchRow['runs'][number]>();
  const hill = koth ? { held: 0, contested: 0, empty: 0 } : undefined;
  const rounds: number[] = [];
  let roundStart = 0;
  const pieceIds = new Set<number>();
  const fails: FailSpot[] = [];
  let failsSeen = 0;
  const trace = new BotTrace();
  const stuckAt = new Map<string, number>();
  const behaviour = new Behaviour(match);
  const trail = new Trail();
  const squads = match.teams ? new SquadMeter(match, scriptOrders, fireteamsArg ?? 5) : null;
  type WedgeMount = { def: { id: string; vehicle?: unknown; seats: { role: string }[]; half: [number, number, number] }; pos: { x: number; y: number; z: number }; seats: (number | null)[]; drive: { forward: number }; wedged?: unknown; alive: boolean; body: unknown };
  const wedgeMounts = ((match as unknown as { mounts: WedgeMount[] }).mounts ?? []).filter((m) => m.def.vehicle);
  const lastPos = new Map<WedgeMount, { x: number; z: number; run: number }>();
  const wasWedged = new Set<WedgeMount>();
  // Inside the level: the top of the hull's middle (its upper 40 %, the probe's width) overlapping something solid.
  const insideNow = (wm: WedgeMount): boolean => {
    const [hx, hy, hz] = wm.def.half;
    const r = Math.min(hx, hz) * 0.95 * 0.7;
    const h = hy * 2;
    return !match.physics.boxClear({ x: wm.pos.x, y: wm.pos.y + h * 0.8 - 0.025, z: wm.pos.z }, { x: r, y: h * 0.2 - 0.025, z: r }, wm.body as Parameters<typeof match.physics.boxClear>[2], true);
  };
  // Next to a hull standing still (bots/hulls.ts stillHull, the match's own mounts): within a metre of its sides.
  type HullMount = { def: { kind: string; vehicle?: unknown; half: [number, number, number] }; pos: { x: number; y: number; z: number }; yaw: number; speed: number; alive: boolean; wreckUntil: number };
  const hullMounts = (match as unknown as { mounts: HullMount[] }).mounts ?? [];
  const byStillHull = (p: { x: number; y: number; z: number }): boolean =>
    hullMounts.some((m) => {
      if (m.alive ? m.def.vehicle && Math.abs(m.speed) >= 1 : !(m.wreckUntil > match.tick)) return false;
      const [hx, hy, hz] = m.def.half;
      if (p.y > m.pos.y + hy * 2 - 0.4 || p.y < m.pos.y - 1.2) return false;
      const c = Math.cos(m.yaw);
      const s = Math.sin(m.yaw);
      const dx = p.x - m.pos.x;
      const dz = p.z - m.pos.z;
      return Math.abs(dx * c - dz * s) < hx + 1 && Math.abs(dx * s + dz * c) < hz + 1;
    });
  const insideAt = new Map<string, number>();
  let insideSeconds = 0;
  const wedges = { times: 0, ticks: 0, stalls: 0, stallTicks: 0, byVehicle: {} as Record<string, [number, number, number]>, at: new Map<string, number>() };
  const weaponKills: Record<string, number> = {};
  // Tanks: the sealed mounts, and who sat in which last tick (the crew killed with one are out of it by the kill event).
  const tankIds = new Set(match.mountStates().filter((m) => getMountDef(m.id)?.armour?.sealed).map((m) => m.index));
  const tanks: NonNullable<MatchRow['tanks']> = { stuckAt: [], count: tankIds.size, driving: 0, gunning: 0, moving: 0, metres: 0, shells: 0, kills: {}, drives: 0, backOuts: 0, stuck: 0, bails: 0, resupply: 0, destroyed: 0, crewKilled: 0, refills: 0, launchers: 0 };
  const tankCrew = new Map<number, number>();
  const tankLast = new Map<number, { shells: number; alive: boolean; x: number; z: number }>();
  const rl: MatchRow['roulette'] = match.roulette ? { lives: {}, kills: {}, bySize: { small: [0, 0], standard: [0, 0], large: [0, 0] }, earned: 0, picks: 0, rerolls: 0, jackpots: 0, giant: 0, air: 0, bonus: 0, awards: {} } : undefined;
  const out: MatchRow = { map: map.metadata.id, mode, seed, seconds, players: total, takes: 0, captures: 0, returns: 0, drops: 0, firstTake: null, firstCapture: null, runs, kills: 0, objective: {}, tickMs: 0, tickP95: 0, set: matchWeaponSet(rules, map), weaponKills, bots: [] };
  const tickMs: number[] = [];
  const closeSpell = (slot: number) => {
    const s = open.get(slot);
    if (!s) return;
    open.delete(slot);
    if (s.seconds < 3) return;
    let best = '';
    let n = -1;
    for (const [k, v] of s.reasons) if (v > n) [best, n] = [k, v];
    rec.get(slot)!.spells.push({ start: s.start, seconds: s.seconds, reason: best, at: s.at });
  };
  simProfile.reset();
  simProfile.on = true;
  // Seconds played: all of them, or (Breakthrough) until the last round is over.
  let played = seconds;
  for (let k = 1; k <= seconds * TICK_RATE; k++) {
    if (btRow?.ended != null) {
      played = btRow.ended;
      break;
    }
    const t0 = performance.now();
    const events = match.step();
    tickMs.push(performance.now() - t0);
    const t = k / TICK_RATE;
    if (bt && btRow && btRow.poolStart === 0 && bt.pool > 0) btRow.poolStart = bt.pool;
    if (bt && btRow) btRow.poolLeft = bt.pool;
    behaviour.events(match, events);
    trail.step(match);
    if (k % TICK_RATE === 0)
      for (const wm of wedgeMounts) {
        if (!wm.alive || !insideNow(wm)) continue;
        insideSeconds++;
        const key = `${Math.round(wm.pos.x / 4) * 4},${Math.round(wm.pos.y / 4) * 4},${Math.round(wm.pos.z / 4) * 4} ${wm.def.id}`;
        insideAt.set(key, (insideAt.get(key) ?? 0) + 1);
      }
    for (const wm of wedgeMounts) {
      const row = (wedges.byVehicle[wm.def.id] ??= [0, 0, 0]);
      const cell = `${Math.round(wm.pos.x / 4) * 4},${Math.round(wm.pos.y / 4) * 4},${Math.round(wm.pos.z / 4) * 4} ${wm.def.id}`;
      // Stalls: a driver on the throttle and the vehicle going nowhere (under 1 cm a tick) for a second or more.
      const was = lastPos.get(wm);
      const driven = wm.def.seats.some((s, i) => s.role === 'driver' && wm.seats[i] !== null) && Math.abs(wm.drive.forward) > 0.2;
      const still = !!was && Math.hypot(wm.pos.x - was.x, wm.pos.z - was.z) < 0.01;
      const run = driven && still ? (was?.run ?? 0) + 1 : 0;
      lastPos.set(wm, { x: wm.pos.x, z: wm.pos.z, run });
      if (run === TICK_RATE) {
        wedges.stalls++;
        row[2]++;
        wedges.at.set(cell, (wedges.at.get(cell) ?? 0) + 1);
      }
      if (run >= TICK_RATE) wedges.stallTicks += run === TICK_RATE ? TICK_RATE : 1;
      if (!wm.wedged) {
        wasWedged.delete(wm);
        continue;
      }
      if (!wasWedged.has(wm)) {
        wasWedged.add(wm);
        wedges.times++;
        row[0]++;
      }
      if (wm.seats.some((x) => x !== null)) {
        wedges.ticks++;
        row[1]++;
      }
    }
    if (k % TICK_RATE === 0) behaviour.sample(match);
    squads?.step(match.tick);
    if (k % TICK_RATE === 0) squads?.sample();
    if (tankIds.size) {
      // Crew killed with their tank: a wreck kill of someone aboard one last tick.
      for (const e of events as GameEvent[]) if (e.e === 'kill' && e.weapon === 'core.wreck' && tankCrew.has(e.victim)) tanks.crewKilled++;
      tankCrew.clear();
      for (const m of match.mountStates()) {
        if (!tankIds.has(m.index)) continue;
        const shells = m.shells.reduce<number>((a, b) => a + (b ?? 0), 0);
        const last = tankLast.get(m.index);
        if (last) {
          if (last.alive && !m.alive) tanks.destroyed++;
          if (m.alive && last.alive && shells < last.shells) tanks.shells += last.shells - shells;
          if (m.alive && last.alive && shells > last.shells + 1) tanks.refills++;
          if (m.alive && last.alive) tanks.metres += Math.hypot(m.pos.x - last.x, m.pos.z - last.z);
        }
        tankLast.set(m.index, { shells, alive: m.alive, x: m.pos.x, z: m.pos.z });
        if (!m.alive) continue;
        const def = getMountDef(m.id)!;
        m.seats.forEach((slot, i) => {
          if (slot === null || !rec.has(slot)) return;
          tankCrew.set(slot, m.index);
          if (def.seats[i]!.role === 'driver') {
            tanks.driving += 1 / TICK_RATE;
            if (Math.abs(m.speed) > 0.5) tanks.moving += 1 / TICK_RATE;
          } else if (def.seats[i]!.weapon) tanks.gunning += 1 / TICK_RATE;
        });
      }
      for (const e of events as GameEvent[]) {
        // Launchers picked up (anything that hurts vehicles: big splash, or a vehicle damage multiplier) on a map with a tank.
        if (e.e === 'pickup' && rec.has(e.s)) {
          const fx = getItem(e.item)?.effect;
          const w = fx?.kind === 'weapon' ? CORE_WEAPONS[fx.weapon] : undefined;
          if (w && ((w.projectile?.splashDamage ?? 0) >= 50 || ((w as { vehicleDamage?: number }).vehicleDamage ?? 1) > 1)) tanks.launchers = (tanks.launchers ?? 0) + 1;
        }
        if (e.e !== 'kill' || e.killer === null || e.killer === undefined || e.killer === e.victim) continue;
        const c = match.actor(e.killer);
        if (c?.mount && tankIds.has(match.mountStates()[c.mount.index]?.index ?? -1)) tanks.kills[e.weapon] = (tanks.kills[e.weapon] ?? 0) + 1;
      }
    }
    if (hill && koth) {
      if (koth.holder === 'contested') hill.contested += 1 / TICK_RATE;
      else if (koth.holder) hill.held += 1 / TICK_RATE;
      else hill.empty += 1 / TICK_RATE;
    }
    if (forts) for (const p of forts.pieces) pieceIds.add(p.id);
    // CTF: who dropped which side's flag this tick (a kill of our flag's carrier is a flag defended).
    const droppedBy = ctf ? new Map((events as GameEvent[]).flatMap((e) => (e.e === 'flag' && e.a === 'drop' && e.s !== null ? [[e.s, e.team] as const] : []))) : null;
    for (const e of events as GameEvent[]) {
      if (ctf && e.e === 'kill' && e.killer !== null && e.killer !== undefined && e.killer !== e.victim) {
        const k = match.actor(e.killer);
        const v = match.actor(e.victim);
        const own = k?.faction ? ctf.flags.find((f) => f.team === k.faction) : undefined;
        if (k && v && own && v.faction !== k.faction && (droppedBy!.get(e.victim) === own.team || Math.hypot(v.move.pos.x - own.base.x, v.move.pos.z - own.base.z) < DEFENDED_RANGE)) out.defends = (out.defends ?? 0) + 1;
      }
      if (e.e === 'kill') {
        out.kills++;
        const v = rec.get(e.victim);
        if (v) v.deaths++;
        const killer = e.killer === null || e.killer === undefined ? undefined : rec.get(e.killer);
        if (killer && e.killer !== e.victim) {
          killer.kills++;
          const look = match.actor(e.killer!)?.look;
          if (rl && look) {
            rl.kills[look] = (rl.kills[look] ?? 0) + 1;
            rl.bySize[bodyClass(look, match.rules)]![1]++;
          }
          weaponKills[e.weapon] = (weaponKills[e.weapon] ?? 0) + 1;
          if (SCOPED.has(e.weapon)) {
            killer.scopedKills!++;
            if (match.actor(e.killer!)?.bot?.vantage?.arrived) killer.postKills!++;
          }
        }
      }
      if (rl && e.e === 'spawn') {
        const look = match.actor(e.s)?.look;
        if (look) {
          rl.lives[look] = (rl.lives[look] ?? 0) + 1;
          rl.bySize[bodyClass(look, match.rules)]![0]++;
        }
      }
      if (rl && e.e === 'rl' && e.a === 'pick') rl.earned++;
      if (rl && e.e === 'awards') for (const a of e.aw) rl.awards[a[0]] = `${match.actor(a[1])?.name ?? a[1]} (${a[2]})`;
      // Rounds fired from a vantage spot it holds.
      if (e.e === 'shot') {
        const r = rec.get(e.s);
        if (r && match.actor(e.s)?.bot?.vantage?.arrived) r.postShots!++;
      }
      if (e.e === 'bt' && btRow && bt) {
        // The pool is dealt when play begins (after the countdown): its first value is the start.
        if (e.a === 'start' && e.n === 1) btRow.poolStart = bt.pool;
        if (e.a === 'sector') {
          btRow.sectors++;
          btRow.fell.push(Math.round(t));
        }
        if (e.a === 'round' && e.n === bt.rounds) {
          btRow.outcome = e.team === bt.attackers ? 'attack' : 'defence';
          btRow.ended = Math.round(t);
        }
      }
      if (e.e === 'hill' || e.e === 'bomb' || e.e === 'elim' || e.e === 'hostage' || e.e === 'bt') {
        const k = `${e.e} ${e.a}`;
        out.objective[k] = (out.objective[k] ?? 0) + 1;
      }
      if (e.e === 'elim') {
        if (e.a === 'start') roundStart = t;
        else rounds.push(Math.round((t - roundStart) * 10) / 10);
      }
      if (e.e !== 'flag') continue;
      const r = e.s === null ? undefined : rec.get(e.s);
      if (e.a === 'take') {
        out.takes++;
        out.firstTake ??= t;
        if (r) r.takes++;
        const c = e.s === null ? undefined : match.actor(e.s);
        const home = ctf?.flags.find((f) => f.team === c?.faction)?.base;
        const run = { t, seconds: 0, end: 'open' as const, slot: e.s ?? -1, from: c && home ? Math.round(Math.hypot(c.move.pos.x - home.x, c.move.pos.z - home.z)) : -1 };
        runs.push(run);
        openRun.set(e.team, run);
      } else if (e.a === 'capture') {
        out.captures++;
        out.firstCapture ??= t;
        if (r) r.captures++;
        const run = openRun.get(e.team);
        if (run) Object.assign(run, { seconds: Math.round(t - run.t), end: 'capture' });
        openRun.delete(e.team);
      } else if (e.a === 'return') {
        out.returns++;
        if (r) r.returns++;
        const c = e.s === null ? undefined : match.actor(e.s);
        if (ctf && c?.bot && ctf.botPlan.roles.get(c.slot) === 'defend') out.defendReturns = (out.defendReturns ?? 0) + 1;
      } else if (e.a === 'drop') {
        out.drops++;
        if (r) r.drops++;
        const run = openRun.get(e.team);
        if (run) Object.assign(run, { seconds: Math.round(t - run.t), end: 'drop' });
        openRun.delete(e.team);
      }
    }
    if (k % SAMPLE) continue;
    const dt = SAMPLE / TICK_RATE;
    // CTF with Fireteams: squad-seconds on the defend role (follow-ups: the smallest of 3+ squads a side).
    if (ctf && match.fireteams && match.phase === 'playing') for (const q of match.fireteams.squads) if (ctf.squadRole(q.id) === 'defend') out.defendSquadSeconds = (out.defendSquadSeconds ?? 0) + dt;
    // Crowds: living bots on foot, and those within 0.8 m of a teammate on foot (bodies pass through each other: a clump).
    for (const c of bots) {
      if (!c.alive || c.mount) continue;
      out.onFoot = (out.onFoot ?? 0) + 1;
      const p = c.move.pos;
      if (bots.some((o) => o !== c && o.alive && !o.mount && o.faction === c.faction && Math.abs(o.move.pos.y - p.y) < 1 && Math.hypot(o.move.pos.x - p.x, o.move.pos.z - p.z) < 0.8)) out.overlapping = (out.overlapping ?? 0) + 1;
    }
    for (const c of bots) {
      const r = rec.get(c.slot)!;
      const b = c.bot!;
      // Stuck recoveries since the last sample: where (and what the bot was doing).
      // (BotTrace: the same stuck and failed-search counts MapMaker's bot test run draws as heatmaps.)
      const tr = trace.look(c)!;
      if (tr.stuck > 0) {
        const key = `${Math.round(tr.at.x / 4) * 4},${Math.round(tr.at.y)},${Math.round(tr.at.z / 4) * 4} ${tr.doing}`;
        stuckAt.set(key, (stuckAt.get(key) ?? 0) + tr.stuck);
        if (byStillHull(tr.at)) out.stuckByHull = (out.stuckByHull ?? 0) + tr.stuck;
      }
      // Failed searches since the last sample: where the last of them was (from, toward). Past FAIL_SPOTS, every third
      // one overwrites an older one in turn (deterministic), so late ones show too.
      if (tr.failed > 0) {
        const f = tr.noRoute;
        if (f) {
          failsSeen++;
          const spot = [f.from.x, f.from.y, f.from.z, f.goal.x, f.goal.y, f.goal.z].map((v) => Math.round(v * 10) / 10) as FailSpot;
          if (fails.length < FAIL_SPOTS) fails.push(spot);
          else if (failsSeen % 3 === 0) fails[(failsSeen / 3) % FAIL_SPOTS] = spot;
        }
      }
      let h = hist.get(c.slot);
      if (!h) hist.set(c.slot, (h = []));
      if (!c.alive) {
        h.length = 0;
        closeSpell(c.slot);
        for (let i = 0; i < trips.length; i++) crossing.delete(`${c.slot}|${i}`);
        continue;
      }
      r.alive += dt;
      const p = c.move.pos;
      h.push({ x: p.x, y: p.y, z: p.z, yaw: c.yaw });
      if (h.length > RING + 1) h.shift();
      const doing: string = b.doing;
      // In a fight (a target in sight, or fighting, in cover or retreating from one), and in cover then.
      if (!c.mount && (b.target !== null || doing === 'fight' || doing === 'cover' || doing === 'retreat')) {
        r.fight! += dt;
        if (doing === 'cover' || (b.coverSpot && Math.hypot(c.move.pos.x - b.coverSpot.pos.x, c.move.pos.z - b.coverSpot.pos.z) < 1)) r.coverFight! += dt;
      }
      // A vantage spot it got to.
      const v = b.vantage;
      if (v?.arrived) {
        const key = `${Math.round(v.pos.x)},${Math.round(v.pos.z)}`;
        if (postAt.get(c.slot) !== key) {
          postAt.set(c.slot, key);
          r.posts!++;
          if (v.parkour) r.parkourPosts = (r.parkourPosts ?? 0) + 1;
        }
      } else postAt.delete(c.slot);
      // Route variety, once a second: between a fifth and four fifths of the way along a trip of its team's toward
      // the objective it is going for (any, without a goal: Team Deathmatch, Elimination before the hunt), on which
      // corridor.
      if (k % TICK_RATE === 0 && !c.mount && routeUse.length) {
        const goalNow = match.mode ? match.mode.botGoal(c, []) : null;
        for (let i = 0; i < trips.length; i++) {
          const t = trips[i]!;
          if (t.team !== c.faction) continue;
          if (goalNow && Math.hypot(goalNow.pos.x - t.to.x, goalNow.pos.z - t.to.z) > 10) continue;
          const dx = t.to.x - t.from.x;
          const dz = t.to.z - t.from.z;
          const along = ((p.x - t.from.x) * dx + (p.z - t.from.z) * dz) / Math.max(1, dx * dx + dz * dz);
          // Route choice: the first time this life it passes the middle of the trip, the corridor it is on.
          const key = `${c.slot}|${i}`;
          const cs = crossing.get(key);
          if (cs && !cs.voted && cs.along < 0.5 && along >= 0.5) {
            cs.voted = true;
            let pick = -1;
            let near = ROUTE_NEAR;
            t.trip.corridors.forEach((cor, j) => {
              const o = placeOn(cor, p).off;
              if (o < near) {
                near = o;
                pick = j;
              }
            });
            if (pick >= 0) routeUse[i]!.cross[pick]!++;
            else routeUse[i]!.crossOther++;
            // How it went: on the corridor it was following (the team brain's or its own pick), off it, or its own lane.
            const own = (b as unknown as { corridor: unknown }).corridor;
            const followed = own ? t.trip.corridors.indexOf(own as never) : -2;
            routeUse[i]!.follow[followed === -2 || followed === -1 ? 2 : followed === pick ? 0 : 1]++;
          }
          if (cs) cs.along = along;
          else crossing.set(key, { along, voted: false });
          if (along < 0.2 || along > 0.8) continue;
          let best = -1;
          let off = ROUTE_NEAR;
          t.trip.corridors.forEach((cor, j) => {
            const o = placeOn(cor, p).off;
            if (o < off) {
              off = o;
              best = j;
            }
          });
          if (best >= 0) routeUse[i]!.use[best]!++;
          else routeUse[i]!.other++;
        }
      }
      const role = ctf ? ctfRoleOf(c, ctf.flags, ctf.botPlan) : b.doing === 'mounted' ? 'mounted' : 'free';
      const rm = roles.get(c.slot) ?? roles.set(c.slot, new Map()).get(c.slot)!;
      rm.set(role, (rm.get(role) ?? 0) + dt);
      const full = h.length > RING;
      const a = h[0]!;
      const moved = full ? Math.hypot(p.x - a.x, p.z - a.z) : Infinity;
      const climbed = full ? Math.abs(p.y - a.y) : Infinity;
      const still = moved < 0.5 && climbed < 0.5;
      const slot = r.doing[doing] ?? (r.doing[doing] = [0, 0]);
      slot[still ? 1 : 0] += dt;
      // Objective goal: going there (following it and moving), at it.
      const goal = match.mode && !c.mount ? match.mode.botGoal(c, []) : null;
      if (goal) {
        r.goalTime += dt;
        const d = Math.hypot(p.x - goal.pos.x, p.z - goal.pos.z);
        if (d <= goal.radius + 1 && Math.abs(p.y - goal.pos.y) < 2) r.atGoal += dt;
        else if (doing === 'goal' && moved > 1.5) r.towardGoal += dt;
      }
      if (c.mount || !full) {
        closeSpell(c.slot);
        continue;
      }
      if (!still) {
        closeSpell(c.slot);
        continue;
      }
      const reason = c.move.climb ? 'ladder' : b.meantToMove && !FIGHTING.has(doing) ? `stuck(${doing})` : doing;
      r.idle += dt;
      r.why[reason] = (r.why[reason] ?? 0) + dt;
      const calm = !FIGHTING.has(doing) && b.target === null;
      if (calm) {
        r.idleCalm += dt;
        let turned = 0;
        for (let i = 1; i < h.length; i++) turned += Math.abs(angleDiff(h[i]!.yaw, h[i - 1]!.yaw));
        if (turned < 0.1) r.frozen += dt;
      }
      let s = open.get(c.slot);
      if (!s) open.set(c.slot, (s = { start: Math.round(t - 1), seconds: 1, reason, at: [Math.round(p.x), Math.round(p.y * 10) / 10, Math.round(p.z)], reasons: new Map() }));
      else s.seconds = Math.round((s.seconds + dt) * 10) / 10;
      s.reasons.set(reason, (s.reasons.get(reason) ?? 0) + 1);
    }
  }
  simProfile.on = false;
  for (const slot of open.keys()) closeSpell(slot);
  for (const c of bots) {
    const r = rec.get(c.slot)!;
    r.searches = c.bot!.pathSearches;
    r.pathFailures = c.bot!.pathFailures;
    r.stuck = c.bot!.stuckCount;
    r.loops = c.bot!.stuckLoops;
    let best = '';
    let n = -1;
    for (const [k, v] of roles.get(c.slot) ?? []) if (k !== 'carrier' && v > n) [best, n] = [k, v];
    r.role = best;
    r.job = match.botRole(c.slot) ?? '';
    r.style = styleOf(c.bot!.profile);
    r.moves = c.bot!.relocations;
    r.held = c.bot!.heldShots;
    const pk = c.bot!.parkourDone;
    r.parkour = [pk.drop, pk.gap, pk.up];
    r.parkourGaveUp = c.bot!.parkourGaveUp;
    r.parkourMissed = c.bot!.parkourMissed;
    r.along = c.bot!.alongRoutes;
    r.hulls = c.bot!.hullDetours;
    r.laneCorridors = c.bot!.laneCorridors;
    r.size = bodyClass(c.look, match.rules);
    r.ducked = Math.round((c.bot!.duckTicks / TICK_RATE) * 10) / 10;
    out.bots.push(r);
  }
  const links = match.nav.parkour;
  out.parkourLinks = [links.filter((l) => l.kind === 'drop').length, links.filter((l) => l.kind === 'gap').length, links.filter((l) => l.kind === 'up').length];
  out.routes = routeUse.filter((u) => u.other + u.use.reduce((a, b) => a + b, 0) > 0);
  const pushes: NonNullable<MatchRow['pushes']> = {};
  for (const team of new Set(bots.map((c) => c.faction).filter((t): t is string => !!t))) {
    const st = match.teamBrain(team)?.stats;
    if (st && st.started) pushes[team] = { ...st, metres: Math.round(st.metres), seconds: Math.round(st.seconds) };
  }
  if (Object.keys(pushes).length) out.pushes = pushes;
  if (squads) out.squads = squads.result();
  const sorted = [...tickMs].sort((x, y) => x - y);
  out.tickMs = tickMs.reduce((x, y) => x + y, 0) / tickMs.length;
  out.tickP95 = sorted[Math.floor(sorted.length * 0.95)]!;
  // What a score limit would count: the teams' scores, and free-for-all's leader (matchSetup.ts suggestedLimits is fitted to these).
  if (match.teams) out.teams = Object.fromEntries(match.teamScores());
  out.top = Math.max(0, ...bots.map((c) => c.kills));
  out.thinkMs = (simProfile.ms.get('bots') ?? 0) / tickMs.length;
  // Every navmesh path query (bots' routes, presses, sidesteps, lanes, modes...), and those that found no way.
  out.navQueries = simProfile.n.get('nav') ?? 0;
  out.navFails = simProfile.n.get('navFail') ?? 0;
  out.searchesPutOff = match.nav.searchesPutOff;
  out.keptRight = simProfile.n.get('botKeepRight') ?? 0;
  out.tallRoutes = match.nav.tallRoutes;
  out.lowRoutes = match.nav.lowRoutes;
  out.seconds = played;
  out.coverage = behaviour.coverage(played);
  if (btRow) out.breakthrough = btRow;
  out.spread = behaviour.spread();
  out.spawnDeaths = behaviour.spawnDeaths;
  out.deaths = behaviour.deaths;
  out.pace = behaviour.pace();
  out.weaponUse = behaviour.weaponUse();
  out.launched = trail.launched;
  out.print = trail.print;
  // The end-of-match awards as they stand (sim/awards.ts; these matches have no end of their own).
  const awardPlayers = match.combatants().filter((c) => c.kind !== 'npc');
  out.awards = Object.fromEntries([...match.awards.awards(awardPlayers.map((c) => c.slot)), ...(match.roulette ? match.roulette.awards(awardPlayers) : [])].map((a) => [a[0], `${match.actor(a[1])?.name ?? a[1]} ${a[2]}${a[0] === 'nemesis' && typeof a[3] === 'number' ? ` of ${match.actor(a[3])?.name ?? a[3]}` : a[0] === 'accurate' ? `% of ${a[3]}` : ''}`]));
  if (hill) out.hill = { held: Math.round(hill.held), contested: Math.round(hill.contested), empty: Math.round(hill.empty) };
  if (rounds.length || match.mode?.constructor.name.match(/Elim|Bomb|Hostage/)) out.rounds = rounds;
  if (forts) out.pieces = pieceIds.size;
  out.fails = fails;
  const boarding = { tries: 0, failed: 0, gaveUp: 0, back: 0 };
  for (const c of bots) {
    const b = (c.bot as unknown as { boarding?: typeof boarding } | undefined)?.boarding;
    if (b) for (const k of Object.keys(boarding) as (keyof typeof boarding)[]) boarding[k] += b[k];
  }
  if (boarding.tries || boarding.gaveUp) out.boarding = boarding;
  if (wedgeMounts.length) out.wedges = { times: wedges.times, ticks: wedges.ticks, stalls: wedges.stalls, stallTicks: wedges.stallTicks, inside: insideSeconds, insideAt: [...insideAt].sort((a, b) => b[1] - a[1]).slice(0, 8), parked: wedgeMounts.filter((wm) => wm.alive).map((wm) => `${wm.def.id} ${wm.pos.x.toFixed(0)},${wm.pos.y.toFixed(0)},${wm.pos.z.toFixed(0)}`), byVehicle: wedges.byVehicle, at: [...wedges.at].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12) };
  if (tankIds.size) {
    for (const c of bots) {
      const l = c.bot?.tankLog;
      if (!l) continue;
      tanks.drives += l.drives;
      tanks.backOuts += l.backOuts;
      tanks.stuck += l.stuck;
      tanks.bails += l.bails;
      tanks.resupply += l.resupply;
      tanks.stuckAt.push(...l.stuckAt);
    }
    tanks.driving = Math.round(tanks.driving);
    tanks.gunning = Math.round(tanks.gunning);
    tanks.moving = Math.round(tanks.moving);
    tanks.metres = Math.round(tanks.metres);
    out.tanks = tanks;
  }
  if (rl && match.roulette) {
    // The awards as the match would give them now (the report's matches have no end of their own).
    for (const a of match.roulette.awards(match.combatants())) rl.awards[a[0]] ??= `${match.actor(a[1])?.name ?? a[1]} (${a[2]})`;
    for (const c of bots) {
      const s = match.roulette.stats(c.slot);
      if (!s) continue;
      rl.picks += s.picks;
      rl.rerolls += s.rerolls;
      rl.jackpots += s.jackpots;
      rl.giant += s.giant;
      rl.air += s.air;
      rl.bonus += s.bonus;
    }
    out.roulette = rl;
  }
  // Where stuck recoveries happen most (4 m cells, with what the bots were doing): the top 12.
  out.stuckAt = [...stuckAt].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12);
  match.destroy();
  return out;
}

/**
 * A Roulette match (or several, summed) in lines: kills spread over the characters (how many scored, the top five's
 * share, kills per life by body size), and the picks, rerolls, jackpots, Giant Slayer and air kills.
 */
export function rouletteText(r: NonNullable<MatchRow['roulette']>): string[] {
  const kills = Object.values(r.kills).reduce((a, b) => a + b, 0);
  const lives = Object.values(r.lives).reduce((a, b) => a + b, 0);
  const top = Object.entries(r.kills).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const top5 = top.slice(0, 5).reduce((a, [, n]) => a + n, 0);
  const size = (['small', 'standard', 'large'] as const).map((k) => {
    const [l, n] = r.bySize[k] ?? [0, 0];
    return `${k} ${n} kills in ${l} lives (${(n / Math.max(1, l)).toFixed(2)} a life)`;
  });
  return [
    `roulette: ${Object.keys(r.lives).length} characters played in ${lives} lives; ${Object.keys(r.kills).length} scored ${kills} kills, the top five ${pct(top5, kills)} (${top.slice(0, 5).map(([l, n]) => `${getLook(l).name} ${n}`).join(', ')}) | ${size.join(', ')}`,
    `roulette: picks earned ${r.earned}, taken ${r.picks} | rerolls ${r.rerolls} | jackpot lives ${r.jackpots} | Giant Slayer ${r.giant} | air kills ${r.air} | bonus points ${r.bonus} | awards: ${Object.entries(r.awards).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`,
  ];
}

/** A Breakthrough match in a line: "2 of 3 sectors (A 76 s, B 190 s), the line held at 410 s; reinforcements 48, 3 left". */
export function breakthroughText(b: NonNullable<MatchRow['breakthrough']>): string {
  const fell = b.fell.map((t, i) => `${String.fromCharCode(65 + (i % Math.max(1, b.of)))} ${t} s`).join(', ');
  const end = b.outcome === 'attack' ? `the attack broke through at ${b.ended} s` : b.outcome === 'defence' ? `the line held at ${b.ended} s` : 'still playing';
  return `${b.sectors} of ${b.of} sectors${fell ? ` (${fell})` : ''}, ${end}; reinforcements ${b.poolStart}, ${b.poolLeft} left`;
}

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

const pct = (v: number, of: number) => `${((v / Math.max(1e-9, of)) * 100).toFixed(1)}%`;
const sum = <T>(rs: readonly T[], f: (r: T) => number) => rs.reduce((a, r) => a + f(r), 0);

/** A weapon's name in the report: a gun's, a grenade's (its kill credit is core.<kind>), else its id. */
function weaponName(id: string): string {
  const w = CORE_WEAPONS[id];
  if (w) return w.displayName;
  const t = (Object.keys(THROWABLE_DEFS) as (keyof typeof THROWABLE_DEFS)[]).find((k) => throwableWeaponId(k) === id);
  return t ? THROWABLE_DEFS[t].displayName : id.replace(/^core\./, '');
}

/** A grenade that hurts nobody: no blast, bomblets, airstrike or harmful zone (the smoke grenade, sandbags). */
function harmless(kind: keyof typeof THROWABLE_DEFS): boolean {
  const p = THROWABLE_DEFS[kind].projectile;
  return !p.splashDamage && !p.cluster && !p.airstrike && (!p.zone || p.zone.kind === 'smoke');
}

/** Kills by weapon, most first: "Assault Rifle 31, Pistol 12". */
const killsText = (kills: ReadonlyMap<string, number>): string => [...kills].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([w, n]) => `${weaponName(w)} ${n}`).join(', ') || 'none';

/**
 * Kills by weapon per weapon set (docs/WEAPON_SETS_PLAN.md, "Proof"; sim/weaponSets.ts): a table row per set the
 * matches played, its matches and kills, the bots' kills by weapon (most first), and the set's weapons and grenades
 * that got none (Standard has no list of its own: as placed on each map).
 */
export function weaponSetRows(rows: readonly MatchRow[]): string[] {
  const bySet = new Map<string, MatchRow[]>();
  for (const r of rows) {
    if (!r.weaponKills) continue;
    const id = r.set ?? 'standard';
    (bySet.get(id) ?? bySet.set(id, []).get(id)!).push(r);
  }
  const order = (id: string) => (WEAPON_SET_IDS as readonly string[]).indexOf(id);
  const out: string[] = [];
  for (const [id, ms] of [...bySet].sort((a, b) => order(a[0]) - order(b[0]))) {
    const kills = new Map<string, number>();
    for (const m of ms) for (const [w, n] of Object.entries(m.weaponKills ?? {})) kills.set(w, (kills.get(w) ?? 0) + n);
    const set = getWeaponSet(id);
    const own = setWeaponIds(set);
    // Grenades that can't kill (smoke, sandbags) aren't missed for having no kills.
    const grenades = (setThrowables(set) ?? []).filter((k) => !harmless(k)).map((k) => throwableWeaponId(k));
    const none = own ? [...own, ...grenades].filter((w) => !kills.get(w)) : null;
    const total = [...kills.values()].reduce((a, b) => a + b, 0);
    out.push(`| ${set.name} | ${ms.length} | ${total} | ${killsText(kills)} | ${none === null ? 'as placed' : none.length ? none.map(weaponName).join(', ') : 'every one got kills'} |`);
  }
  return out;
}

/** The kills-by-weapon table (weaponSetRows) with its head, or nothing when no match recorded its kills. */
function weaponSetTable(rows: readonly MatchRow[]): string[] {
  const body = weaponSetRows(rows);
  return body.length ? ['| Weapon set | matches | kills | kills by weapon (bots, most first) | set weapons and grenades without a kill |', '|---|---|---|---|---|', ...body] : [];
}

function printMatch(m: MatchRow): void {
  const alive = sum(m.bots, (r) => r.alive);
  const goalT = sum(m.bots, (r) => r.goalTime);
  console.log(`\n== ${m.map} ${m.mode} seed ${m.seed} | ${m.players} bots, ${m.seconds} s | tick ${m.tickMs.toFixed(2)} ms (p95 ${m.tickP95.toFixed(2)}), bot thinking ${(m.thinkMs ?? 0).toFixed(2)} ms`);
  if (m.mode === 'core.ctf' || m.mode === 'core.forts' || m.takes || m.captures) {
    const runs = m.runs.map((r) => `${r.t.toFixed(0)}s:${r.end}${r.end === 'open' ? '' : `@${r.seconds}s`}(${r.from}m)`).join(' ');
    console.log(`flags: captures ${m.captures} | takes ${m.takes} | drops ${m.drops} | returns ${m.returns} (by defenders ${m.defendReturns ?? 0}) | defended ${m.defends ?? 0}${m.defendSquadSeconds ? ` | squads defending ${Math.round(m.defendSquadSeconds)} squad-s` : ''} | first take ${m.firstTake?.toFixed(0) ?? '-'} s, first capture ${m.firstCapture?.toFixed(0) ?? '-'} s | runs ${runs || 'none'}`);
  }
  if (m.objective && Object.keys(m.objective).length) console.log(`objective: ${Object.entries(m.objective).map(([k, v]) => `${k} ${v}`).join(' | ')}`);
  const perMin = (n: number) => ((n / m.seconds) * 60).toFixed(1);
  const teams = Object.entries(m.teams ?? {});
  const lead = Math.max(0, ...teams.map(([, v]) => v));
  console.log(`scores: ${teams.length ? `${teams.map(([k, v]) => `${k} ${v}`).join(' · ')} (leading team ${perMin(lead)}/min) | ` : ''}top bot ${m.top ?? 0} kills (${perMin(m.top ?? 0)}/min)`);
  if (m.hill) console.log(`hill: held ${m.hill.held} s, contested ${m.hill.contested} s, empty ${m.hill.empty} s`);
  if (m.rounds) console.log(`rounds: ${m.rounds.length} finished${m.rounds.length ? `, ${(sum(m.rounds, (r) => r) / m.rounds.length).toFixed(0)} s on average (${m.rounds.join(', ')})` : ''}`);
  if (m.pieces !== undefined) console.log(`forts: ${m.pieces} pieces built`);
  if (m.breakthrough) console.log(`breakthrough: ${breakthroughText(m.breakthrough)}`);
  if (m.squads) console.log(squadText(m.squads));
  if (m.squads?.scores) console.log(squadScoreText(m.squads.scores));
  if (m.roulette) for (const line of rouletteText(m.roulette)) console.log(line);
  if (m.wedges) console.log(`vehicles: stalled ${m.wedges.stalls} times (${m.wedges.stallTicks} ticks), wedged ${m.wedges.times} times (${m.wedges.ticks} ticks aboard)${Object.values(m.wedges.byVehicle).some((r) => r[0] || r[2]) ? ` | by vehicle (stalls/wedged): ${Object.entries(m.wedges.byVehicle).filter(([, r]) => r[0] || r[2]).map(([k, [n, , st]]) => `${k} ${st}/${n}`).join(', ')}` : ''}${m.wedges.at.length ? ` | stalls where: ${m.wedges.at.map(([k, v]) => `${k} ${v}`).join(', ')}` : ''}`);
  if (m.wedges?.inside !== undefined) console.log(`vehicles inside the level: ${m.wedges.inside} vehicle-seconds${m.wedges.insideAt?.length ? ` (${m.wedges.insideAt.map(([k, v]) => `${k} ${v} s`).join(', ')})` : ''} | at the end: ${m.wedges.parked?.join(', ')}`);
  if (m.boarding) console.log(`boarding: ${m.boarding.tries} tries, ${m.boarding.failed} failed, ${m.boarding.gaveUp} given up on, ${m.boarding.back} back to one given up on`);
  if (m.tanks) {
    const t = m.tanks;
    const kills = Object.entries(t.kills).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w.replace(/^core\./, '')} ${n}`).join(', ') || 'none';
    console.log(`tanks (${t.count}): driven ${t.driving} bot-s (moving ${t.moving} s, ${t.metres} m), guns manned ${t.gunning} bot-s | drives ${t.drives}, back-outs ${t.backOuts}, given up stuck ${t.stuck}, bailed about to blow ${t.bails}, to an ammo pickup ${t.resupply} (refills ${t.refills}) | shells fired ${t.shells}, kills from aboard: ${kills} | destroyed ${t.destroyed}, crew died with it ${t.crewKilled} | launchers picked up ${t.launchers ?? 0}${t.stuckAt?.length ? ` | given up at ${t.stuckAt.map((p) => `(${p.join(', ')})`).join(' ')}` : ''}`);
  }
  const searches = sum(m.bots, (r) => r.searches);
  const failures = sum(m.bots, (r) => r.pathFailures);
  console.log(`time: idle ${pct(sum(m.bots, (r) => r.idle), alive)} (out of a fight ${pct(sum(m.bots, (r) => r.idleCalm), alive)}, frozen ${pct(sum(m.bots, (r) => r.frozen), alive)}, no route ${pct(sum(m.bots, (r) => r.why.noPath ?? 0), alive)}) | going to the goal ${pct(sum(m.bots, (r) => r.towardGoal), goalT)} of goal time, at it ${pct(sum(m.bots, (r) => r.atGoal), goalT)} | kills ${m.kills} (${((m.kills / m.seconds) * 60).toFixed(1)}/min) | stuck recoveries ${sum(m.bots, (r) => r.stuck)} (loops ${sum(m.bots, (r) => r.loops)}) | route searches ${searches}, no route ${failures} (${pct(failures, searches)})`);
  if (m.coverage !== undefined) console.log(`map: coverage ${((m.coverage ?? 0) * 100).toFixed(1)}% a minute, spread ${(m.spread ?? 0).toFixed(3)} | spawn deaths ${m.spawnDeaths} of ${m.deaths} (${pct(m.spawnDeaths ?? 0, m.deaths ?? 0)})`);
  if (m.awards && Object.keys(m.awards).length) console.log(`awards: ${Object.entries(m.awards).map(([k, v]) => `${k} ${v}`).join(' | ')}`);
  if (m.pace) console.log(`pace: between fights ${m.pace.betweenFights.toFixed(1)} s (${m.pace.fights} gaps; from a spawn ${m.pace.firstFight.toFixed(1)} s) | engagement ${m.pace.engagement.toFixed(1)} m (${m.pace.hits} hits) | kills spread ${m.pace.killSpread.toFixed(3)}, busiest tenth of regions ${(m.pace.killTop10 * 100).toFixed(0)}% of kills`);
  if (m.routes?.length) {
    const ways = m.routes.map((u) => {
      const total = u.use.reduce((a, b) => a + b, 0) + u.other;
      return `${u.team} to (${u.to[0]}, ${u.to[2]}): ${u.corridors} way${u.corridors === 1 ? '' : 's'}, ${u.use.map((v) => pct(v, total)).join('/')} (off them ${pct(u.other, total)}; ${total} bot-s)`;
    });
    console.log(`routes: ${ways.join(' | ')}`);
  }
  const fightT = sum(m.bots, (r) => r.fight ?? 0);
  const snipers = m.bots.filter((r) => r.job === 'sniper');
  if (m.weaponKills) console.log(`weapons (${getWeaponSet(m.set).name}): ${killsText(new Map(Object.entries(m.weaponKills)))}`);
  if (m.weaponUse && Object.keys(m.weaponUse).length) console.log(`weapon use (bots' rounds, hits, mean hit distance; spread ${useSpread([m]).toFixed(3)}): ${Object.entries(m.weaponUse).sort((a, b) => b[1][0] - a[1][0]).map(([w, [n, h, d]]) => `${w.replace('core.', '')} ${n}/${h} ${d.toFixed(1)} m`).join(', ')}`);
  const made = [0, 1, 2].map((k) => sum(m.bots, (r) => r.parkour?.[k] ?? 0));
  if (m.parkourLinks) console.log(`parkour: links ${m.parkourLinks[0]} drops, ${m.parkourLinks[1]} gap jumps, ${m.parkourLinks[2]} jumps up | made ${made[0]} drops, ${made[1]} gap jumps, ${made[2]} jumps up (missed ${sum(m.bots, (r) => r.parkourMissed ?? 0)}, given up ${sum(m.bots, (r) => r.parkourGaveUp ?? 0)}) | routes along a group's corridor ${sum(m.bots, (r) => r.along ?? 0)} | searches put off a tick ${m.searchesPutOff ?? 0} | ticks keeping right of a teammate ${m.keptRight ?? 0} | still hulls walked round ${sum(m.bots, (r) => r.hulls ?? 0)}, stuck recoveries by one ${m.stuckByHull ?? 0} | overlapping a teammate ${(((m.overlapping ?? 0) / Math.max(1, m.onFoot ?? 0)) * 100).toFixed(1)} % of bot-time on foot | side lanes by a corridor ${sum(m.bots, (r) => r.laneCorridors ?? 0)}`);
  console.log(`fights: in cover ${pct(sum(m.bots, (r) => r.coverFight ?? 0), fightT)} of fight time | scoped kills ${sum(m.bots, (r) => r.scopedKills ?? 0)} (from a vantage spot ${sum(m.bots, (r) => r.postKills ?? 0)}) | snipers ${snipers.length}: spots ${sum(snipers, (r) => r.posts ?? 0)} (only parkour reaches ${sum(snipers, (r) => r.parkourPosts ?? 0)}), rounds from spots ${sum(snipers, (r) => r.postShots ?? 0)}, moved on after shots ${sum(snipers, (r) => r.moves ?? 0)}, shots held ${sum(snipers, (r) => r.held ?? 0)} s, kills ${sum(snipers, (r) => r.kills)} (scoped ${sum(snipers, (r) => r.scopedKills ?? 0)})`);
  const why = new Map<string, number>();
  for (const r of m.bots) for (const [k, v] of Object.entries(r.why)) why.set(k, (why.get(k) ?? 0) + v);
  console.log(`idle by reason (% of alive time): ${[...why].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ${pct(v, alive)}`).join(', ')}`);
  const doing = new Map<string, [number, number]>();
  for (const r of m.bots) for (const [k, [mv, st]] of Object.entries(r.doing)) {
    const d = doing.get(k) ?? doing.set(k, [0, 0]).get(k)!;
    d[0] += mv;
    d[1] += st;
  }
  console.log(`doing (% of alive time, moving/still): ${[...doing].sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]).slice(0, 14).map(([k, [mv, st]]) => `${k} ${pct(mv + st, alive)} (${pct(mv, alive)}/${pct(st, alive)})`).join(', ')}`);
  if (m.mode === 'core.ctf') {
    const byRole = new Map<string, BotRow[]>();
    for (const r of m.bots) (byRole.get(r.role) ?? byRole.set(r.role, []).get(r.role)!).push(r);
    console.log(`roles: ${[...byRole].map(([k, rs]) => `${k} ${rs.length} (idle out of a fight ${pct(sum(rs, (r) => r.idleCalm), sum(rs, (r) => r.alive))}, going to goal ${pct(sum(rs, (r) => r.towardGoal), sum(rs, (r) => r.goalTime))}, takes ${sum(rs, (r) => r.takes)}, caps ${sum(rs, (r) => r.captures)}, returns ${sum(rs, (r) => r.returns)}, kills ${sum(rs, (r) => r.kills)})`).join(' | ')}`);
  }
  const spells = m.bots.flatMap((r) => r.spells.map((s) => ({ ...s, bot: r })));
  const long = spells.filter((s) => s.seconds >= 10);
  const byWhy = new Map<string, number>();
  for (const s of long) byWhy.set(s.reason, (byWhy.get(s.reason) ?? 0) + 1);
  console.log(`idle spells: ${spells.length} of 3 s+, ${long.length} of 10 s+ (${[...byWhy].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}), longest ${Math.max(0, ...spells.map((s) => s.seconds)).toFixed(0)} s`);
  if (showSpells) {
    for (const s of spells.sort((a, b) => b.seconds - a.seconds).slice(0, 20)) console.log(`  ${s.bot.name} (${s.bot.look}, ${s.bot.role}) ${s.seconds.toFixed(0)} s from ${s.start} s: ${s.reason} at (${s.at.join(', ')})`);
    if (m.stuckAt?.length) console.log(`stuck recoveries, where (4 m cells) and doing what: ${m.stuckAt.map(([k, v]) => `${k} ${v}`).join(', ')}`);
  }
  if (showBots) {
    for (const r of m.bots) console.log(`  ${r.slot} ${r.name} ${r.look} ${r.team} ${r.role}: alive ${r.alive.toFixed(0)} s, idle ${pct(r.idle, r.alive)} (calm ${pct(r.idleCalm, r.alive)}, frozen ${pct(r.frozen, r.alive)}), to goal ${pct(r.towardGoal, r.goalTime)}, at goal ${pct(r.atGoal, r.goalTime)}, takes ${r.takes} caps ${r.captures} returns ${r.returns}, kills ${r.kills} deaths ${r.deaths}, stuck ${r.stuck}, searches ${r.searches}, no-route ${r.pathFailures} | ${Object.entries(r.why).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${v.toFixed(0)}s`).join(', ')}`);
  }
}

/** Per map (and mode): averages over its seeds. */
function perMap(rs: readonly MatchRow[]) {
  const maps = new Map<string, MatchRow[]>();
  for (const r of rs) (maps.get(`${r.map}|${r.mode}`) ?? maps.set(`${r.map}|${r.mode}`, []).get(`${r.map}|${r.mode}`)!).push(r);
  const modes = new Set(rs.map((r) => r.mode));
  return [...maps].map(([key, ms]) => {
    const [map] = key.split('|');
    return { map: modes.size > 1 ? `${map} (${ms[0]!.mode.slice(5)})` : map!, key, ...measure(ms) };
  });
}

/** The scorecard's measures over a set of matches (docs/BOTS.md, "Scorecard"). Undefined: not measured there. */
export function measure(ms: readonly MatchRow[]) {
  const n = ms.length;
  const bots = ms.flatMap((m) => m.bots);
  const alive = sum(bots, (r) => r.alive);
  const minutes = sum(ms, (m) => m.seconds) / 60;
  const searches = sum(bots, (r) => r.searches ?? 0);
  const deaths = sum(ms, (m) => m.deaths ?? 0);
  const ctf = ms.some((m) => m.mode === 'core.ctf' || m.mode === 'core.forts');
  const hills = ms.filter((m) => m.hill);
  const roundRows = ms.filter((m) => m.rounds);
  const rounds = roundRows.flatMap((m) => m.rounds!);
  const has = (k: string) => ms.some((m) => m.mode === k);
  return {
    n,
    players: ms[0]!.players,
    captures: ctf ? sum(ms, (m) => m.captures) / n : undefined,
    capsMin: sum(ms, (m) => m.captures) / minutes,
    takes: ctf ? sum(ms, (m) => m.takes) / n : undefined,
    returns: ctf ? sum(ms, (m) => m.returns) / n : undefined,
    withCapture: ms.filter((m) => m.captures > 0).length,
    idle: sum(bots, (r) => r.idle) / alive,
    calm: sum(bots, (r) => r.idleCalm) / alive,
    frozen: sum(bots, (r) => r.frozen) / alive,
    noRouteIdle: sum(bots, (r) => r.why.noPath ?? 0) / alive,
    toward: sum(bots, (r) => r.towardGoal) / Math.max(1e-9, sum(bots, (r) => r.goalTime)),
    goalTime: sum(bots, (r) => r.goalTime),
    stuck: sum(bots, (r) => r.stuck) / n,
    stuckPerBotMin: sum(bots, (r) => r.stuck) / Math.max(1e-9, alive / 60),
    loops: sum(bots, (r) => r.loops) / n,
    searches: searches / n,
    noRoute: sum(bots, (r) => r.pathFailures) / n,
    failedSearches: searches ? sum(bots, (r) => r.pathFailures) / searches : undefined,
    // (Not a camper's or sniper's hold at its vantage spot: still on purpose, 18-50 s by design, BotBrain.considerPost.)
    spells10: bots.reduce((a, r) => a + r.spells.filter((s) => s.seconds >= 10 && !ON_PURPOSE.has(s.reason)).length, 0) / n,
    longest: Math.max(0, ...bots.flatMap((r) => r.spells.filter((s) => !ON_PURPOSE.has(s.reason)).map((s) => s.seconds))),
    killsMin: sum(ms, (m) => m.kills) / minutes,
    coverage: ms.every((m) => m.coverage !== undefined) ? sum(ms, (m) => m.coverage!) / n : undefined,
    spawnDeaths: deaths ? sum(ms, (m) => m.spawnDeaths ?? 0) / deaths : undefined,
    ...paceMeasures(ms),
    thinkMs: ms.every((m) => m.thinkMs !== undefined) ? sum(ms, (m) => m.thinkMs!) / n : undefined,
    tick: sum(ms, (m) => m.tickMs) / n,
    hillHeld: hills.length ? sum(hills, (m) => m.hill!.held) / sum(hills, (m) => m.seconds) : undefined,
    hillContested: hills.length ? sum(hills, (m) => m.hill!.contested) / sum(hills, (m) => m.seconds) : undefined,
    plants: has('core.bomb') ? sum(ms, (m) => m.objective['bomb plant'] ?? 0) / n : undefined,
    defuses: has('core.bomb') ? sum(ms, (m) => m.objective['bomb defuse'] ?? 0) / n : undefined,
    rescues: has('core.hostage') ? sum(ms, (m) => m.objective['hostage rescue'] ?? 0) / n : undefined,
    rounds: roundRows.length ? rounds.length / roundRows.length : undefined,
    roundSeconds: rounds.length ? sum(rounds, (r) => r) / rounds.length : undefined,
    pieces: has('core.forts') ? sum(ms, (m) => m.pieces ?? 0) / n : undefined,
    ...routeMeasures(ms),
    coverFight: sum(bots, (r) => r.fight ?? 0) > 0 ? sum(bots, (r) => r.coverFight ?? 0) / sum(bots, (r) => r.fight ?? 0) : undefined,
    /** Time in cover in a fight by style (Phase B item 6: Tactical most, Arena least). */
    coverByStyle: Object.fromEntries(
      STYLES.map((st) => {
        const of = bots.filter((r) => rowStyle(r) === st);
        const fight = sum(of, (r) => r.fight ?? 0);
        return [st, fight > 0 ? sum(of, (r) => r.coverFight ?? 0) / fight : undefined];
      }),
    ) as Record<BotStyleName, number | undefined>,
    scopedKills: sum(bots, (r) => r.scopedKills ?? 0) / n,
    postKills: sum(bots, (r) => r.postKills ?? 0) / n,
    sniperPosts: sum(bots.filter((r) => r.job === 'sniper'), (r) => r.posts ?? 0) / n,
    sniperMoves: sum(bots.filter((r) => r.job === 'sniper'), (r) => r.moves ?? 0) / n,
    snipers: bots.filter((r) => r.job === 'sniper').length / n,
  };
}

/**
 * Route variety over some matches (docs/BOTS.md, "Route variety"): of each team's trips with two or more corridors
 * (and 20 bot-seconds measured on it), the share where the team used two routes or more (a corridor carrying
 * ROUTE_USED of its bots or more; those off every corridor count as one more route when they do), and the busiest
 * route's share on average; trips with only one way (a single bridge) are counted apart, not judged.
 */
export function routeMeasures(ms: readonly MatchRow[]): { routes2?: number; busiest?: number; routesUsed?: number; oneWay: number; tripsMeasured: number; ways2?: number; waysBusiest?: number } {
  const choice = wayMeasures(ms);
  let multi = 0;
  let two = 0;
  let busy = 0;
  let used = 0;
  let oneWay = 0;
  for (const m of ms) {
    for (const u of m.routes ?? []) {
      const total = u.use.reduce((a, b) => a + b, 0) + u.other;
      if (total < 20) continue;
      if (u.corridors < 2) {
        oneWay++;
        continue;
      }
      const shares = [...u.use, u.other].map((v) => v / total);
      const n = shares.filter((v) => v >= ROUTE_USED).length;
      multi++;
      used += n;
      if (n >= 2) two++;
      busy += Math.max(...shares);
    }
  }
  return multi ? { routes2: two / multi, busiest: busy / multi, routesUsed: used / multi, oneWay, tripsMeasured: multi, ...choice } : { oneWay, tripsMeasured: 0, ...choice };
}

/**
 * Route choice (each bot's way past the middle of a trip, once a life: the `cross` votes): of each team's trips with two
 * or more corridors and WAY_VOTES votes, the share where two ways or more took ROUTE_USED of them, and the busiest way's
 * share on average. Unlike `routes` (bot-seconds by the corridor they were near), a long fight on one corridor counts
 * once per bot, not once a second.
 */
export function wayMeasures(ms: readonly MatchRow[]): { ways2?: number; waysBusiest?: number } {
  let multi = 0;
  let two = 0;
  let busy = 0;
  for (const m of ms) {
    for (const u of m.routes ?? []) {
      if (!u.cross || u.corridors < 2) continue;
      const total = u.cross.reduce((a, b) => a + b, 0) + (u.crossOther ?? 0);
      if (total < WAY_VOTES) continue;
      const shares = [...u.cross, u.crossOther ?? 0].map((v) => v / total);
      multi++;
      if (shares.filter((v) => v >= ROUTE_USED).length >= 2) two++;
      busy += Math.max(...shares);
    }
  }
  return multi ? { ways2: two / multi, waysBusiest: busy / multi } : {};
}

/** Bots' rounds by weapon over a set of matches: [rounds, hits, summed hit distance]. */
function weaponUseOf(ms: readonly MatchRow[]): Map<string, [number, number, number]> {
  const out = new Map<string, [number, number, number]>();
  for (const m of ms) {
    for (const [w, [n, h, d]] of Object.entries(m.weaponUse ?? {})) {
      const t = out.get(w) ?? [0, 0, 0];
      out.set(w, [t[0] + n, t[1] + h, t[2] + h * d]);
    }
  }
  return out;
}

/** How evenly bots' rounds spread over the weapons they fired: entropy over the most it could be, 0..1 (one gun only: 0). */
function useSpread(ms: readonly MatchRow[]): number {
  const counts = [...weaponUseOf(ms).values()].map((v) => v[0]).filter((n) => n > 0);
  const total = counts.reduce((a, b) => a + b, 0);
  if (counts.length < 2) return 0;
  let h = 0;
  for (const v of counts) h -= (v / total) * Math.log(v / total);
  return h / Math.log(counts.length);
}

/** The pace of play over a set of matches: gaps and hits weighted by their counts, kill spread by match. */
function paceMeasures(ms: readonly MatchRow[]): { betweenFights?: number; firstFight?: number; engagement?: number; killSpread?: number; killTop10?: number } {
  const p = ms.filter((m) => m.pace).map((m) => m.pace!);
  if (!p.length) return {};
  const fights = sum(p, (x) => x.fights);
  const hits = sum(p, (x) => x.hits);
  const firsts = p.length;
  return {
    betweenFights: fights ? sum(p, (x) => x.betweenFights * x.fights) / fights : undefined,
    firstFight: sum(p, (x) => x.firstFight) / firsts,
    engagement: hits ? sum(p, (x) => x.engagement * x.hits) / hits : undefined,
    killSpread: sum(p, (x) => x.killSpread) / p.length,
    killTop10: sum(p, (x) => x.killTop10) / p.length,
  };
}

type Measures = ReturnType<typeof measure>;

/**
 * What the limits hold (bot-limits.json): each measure and which way is worse. A limit on a "low" measure is the
 * most it may be; on a "high" one, the least.
 */
const METRICS: Record<string, { better: 'low' | 'high'; of: (m: Measures) => number | undefined; label: string; pct?: boolean }> = {
  failedSearches: { better: 'low', of: (m) => m.failedSearches, label: 'failed searches', pct: true },
  noRouteIdle: { better: 'low', of: (m) => m.noRouteIdle, label: 'no-route idle', pct: true },
  idleCalm: { better: 'low', of: (m) => m.calm, label: 'idle out of a fight', pct: true },
  frozen: { better: 'low', of: (m) => m.frozen, label: 'frozen', pct: true },
  stuckPerBotMin: { better: 'low', of: (m) => m.stuckPerBotMin, label: 'stuck recoveries a bot-minute' },
  spells10: { better: 'low', of: (m) => m.spells10, label: 'idle spells of 10 s+ a match (not posts held)' },
  longestIdle: { better: 'low', of: (m) => m.longest, label: 'longest idle spell, not a post held (s)' },
  towardGoal: { better: 'high', of: (m) => (m.goalTime > 0 ? m.toward : undefined), label: 'going to the goal', pct: true },
  coverage: { better: 'high', of: (m) => m.coverage, label: 'coverage a minute', pct: true },
  spawnDeaths: { better: 'low', of: (m) => m.spawnDeaths, label: 'spawn deaths', pct: true },
  betweenFights: { better: 'low', of: (m) => m.betweenFights, label: 'seconds between fights' },
  killsPerMin: { better: 'high', of: (m) => m.killsMin, label: 'kills a minute' },
  thinkMs: { better: 'low', of: (m) => m.thinkMs, label: 'bot thinking ms a tick' },
  captures: { better: 'high', of: (m) => m.captures, label: 'captures a match' },
  takes: { better: 'high', of: (m) => m.takes, label: 'flag takes a match' },
  returns: { better: 'high', of: (m) => m.returns, label: 'flag returns a match' },
  hillHeld: { better: 'high', of: (m) => m.hillHeld, label: 'hill held', pct: true },
  hillTaken: { better: 'high', of: (m) => (m.hillHeld === undefined ? undefined : m.hillHeld + (m.hillContested ?? 0)), label: 'hill held or contested', pct: true },
  plants: { better: 'high', of: (m) => m.plants, label: 'bomb plants a match' },
  defuses: { better: 'high', of: (m) => m.defuses, label: 'bomb defuses a match' },
  rescues: { better: 'high', of: (m) => m.rescues, label: 'hostage rescues a match' },
  rounds: { better: 'high', of: (m) => m.rounds, label: 'rounds finished a match' },
  roundSeconds: { better: 'low', of: (m) => m.roundSeconds, label: 'round time (s)' },
  pieces: { better: 'high', of: (m) => m.pieces, label: 'fort pieces built a match' },
  routes2: { better: 'high', of: (m) => m.routes2, label: 'team trips on two routes or more', pct: true },
  busiest: { better: 'low', of: (m) => m.busiest, label: "busiest route's share", pct: true },
  coverFight: { better: 'high', of: (m) => m.coverFight, label: 'time in cover in a fight', pct: true },
  postKills: { better: 'high', of: (m) => m.postKills, label: 'scoped kills from a vantage spot a match' },
};

/**
 * The scorecard: per mode (and all modes together), then the matches held to `limits` (keys `all`, a mode such as
 * `core.ctf`, or `core.ctf/diamond_park` for one map in one mode). Returns false when anything is worse than its
 * limit.
 */
function printScorecard(rows: readonly MatchRow[], limits: Record<string, Record<string, number>>, what: string): boolean {
  const groups = new Map<string, MatchRow[]>([['all', [...rows]]]);
  for (const r of rows) {
    (groups.get(r.mode) ?? groups.set(r.mode, []).get(r.mode)!).push(r);
    const k = `${r.mode}/${r.map}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(r);
  }
  const f = (v: number | undefined, p = false, d = 1) => (v === undefined ? '-' : p ? `${(v * 100).toFixed(d)}%` : v.toFixed(d));
  const lines: string[] = [];
  lines.push(`### Bot scorecard (${what}): ${rows.length} matches, ${new Set(rows.map((r) => r.map)).size} maps`);
  lines.push('');
  lines.push('| Mode | matches | failed searches | no-route idle | idle out of a fight | frozen | stuck a bot-min | going to the goal | coverage /min | spawn deaths | kills /min | two routes | busiest route | two ways | busiest way | cover in fights | scoped kills (from spots) | think ms | objective |');
  lines.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const [k, ms] of groups) {
    if (k.includes('/')) continue;
    const m = measure(ms);
    const obj = [
      m.captures !== undefined ? `captures ${f(m.captures)}, takes ${f(m.takes)}, returns ${f(m.returns)} a match` : '',
      m.hillHeld !== undefined ? `hill held ${f(m.hillHeld, true)}, contested ${f(m.hillContested, true)}` : '',
      m.plants !== undefined ? `plants ${f(m.plants)}, defuses ${f(m.defuses)} a match` : '',
      m.rescues !== undefined ? `rescues ${f(m.rescues)} a match` : '',
      m.roundSeconds !== undefined && k !== 'all' ? `rounds ${f(m.rounds)} a match, ${f(m.roundSeconds, false, 0)} s each` : '',
      m.pieces !== undefined ? `pieces built ${f(m.pieces, false, 0)} a match` : '',
    ].filter(Boolean).join('; ');
    lines.push(`| ${k} | ${m.n} | ${f(m.failedSearches, true, 2)} | ${f(m.noRouteIdle, true, 2)} | ${f(m.calm, true)} | ${f(m.frozen, true)} | ${f(m.stuckPerBotMin, false, 2)} | ${f(m.goalTime > 0 ? m.toward : undefined, true)} | ${f(m.coverage, true)} | ${f(m.spawnDeaths, true)} | ${f(m.killsMin)} | ${f(m.routes2, true, 0)} | ${f(m.busiest, true, 0)} | ${f(m.ways2, true, 0)} | ${f(m.waysBusiest, true, 0)} | ${f(m.coverFight, true)} | ${f(m.scopedKills)} (${f(m.postKills)}) | ${f(m.thinkMs, false, 2)} | ${obj || '-'} |`);
  }
  const sets = weaponSetTable(rows);
  if (sets.length) lines.push('', '#### Kills by weapon, per weapon set', '', ...sets);
  const broken: string[] = [];
  let held = 0;
  for (const [key, ls] of Object.entries(limits)) {
    const ms = groups.get(key);
    if (!ms?.length) continue;
    const m = measure(ms);
    for (const [name, limit] of Object.entries(ls)) {
      const def = METRICS[name];
      if (!def) {
        broken.push(`${key}: unknown measure ${name} in the limits`);
        continue;
      }
      const v = def.of(m);
      if (v === undefined) continue;
      held++;
      const worse = def.better === 'low' ? v > limit + 1e-9 : v < limit - 1e-9;
      if (worse) broken.push(`${key}: ${def.label} ${f(v, def.pct, 2)} is ${def.better === 'low' ? 'over' : 'under'} its limit ${f(limit, def.pct, 2)}`);
    }
  }
  lines.push('');
  lines.push(broken.length ? `**Worse than the limits** (${broken.length} of ${held} held):` : `Every limit held (${held} measures, bot-limits.json).`);
  for (const b of broken) lines.push(`- ${b}`);
  const text = lines.join('\n');
  console.log(`\n${text}`);
  const summary = opt('summary');
  if (summary) writeFileSync(here(summary), `${text}\n`, { flag: 'a' });
  return broken.length === 0;
}

/** One line per map and mode: its objective and the measures every mode has (the judge's log: every map's numbers). */
function printMaps(rs: readonly MatchRow[]): void {
  const f = (v: number | undefined, d = 1, k = 1) => (v === undefined ? '-' : (v * k).toFixed(d));
  console.log('\n| Map | mode | matches | objective | idle out of a fight % | stuck a bot-min | kills/min | two routes % | busiest route % | busiest way % | cover in fights % | scoped kills (from spots) | pushes (reached, lost half) |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const byKey = new Map<string, MatchRow[]>();
  for (const r of rs) (byKey.get(`${r.map}|${r.mode}`) ?? byKey.set(`${r.map}|${r.mode}`, []).get(`${r.map}|${r.mode}`)!).push(r);
  for (const [key, ms] of [...byKey].sort((a, b) => a[0].localeCompare(b[0]))) {
    const [map, mode] = key.split('|');
    const m = measure(ms);
    const obj = [
      m.captures !== undefined ? `caps ${f(m.captures)} takes ${f(m.takes)}` : '',
      m.hillHeld !== undefined ? `held ${f(m.hillHeld, 1, 100)}% contested ${f(m.hillContested, 1, 100)}%` : '',
      m.plants !== undefined ? `plants ${f(m.plants)} defuses ${f(m.defuses)}` : '',
      m.rescues !== undefined ? `rescues ${f(m.rescues)}` : '',
      m.roundSeconds !== undefined ? `rounds ${f(m.rounds)} of ${f(m.roundSeconds, 0)} s` : '',
      m.pieces !== undefined ? `pieces ${f(m.pieces, 0)}` : '',
      breakthroughSummary(ms),
    ].filter(Boolean).join(', ') || '-';
    const s = ms.flatMap((r) => Object.values(r.pushes ?? {}));
    const pushes = s.length ? `${sum(s, (v) => v.started)} (${sum(s, (v) => v.reached)}, ${sum(s, (v) => v.lostHalf)})` : '-';
    console.log(`| ${map} | ${mode!.slice(5)} | ${m.n} | ${obj} | ${f(m.calm, 1, 100)} | ${f(m.stuckPerBotMin, 2)} | ${f(m.killsMin)} | ${m.routes2 === undefined ? (m.oneWay ? 'one way' : '-') : f(m.routes2, 0, 100)} | ${f(m.busiest, 0, 100)} | ${f(m.waysBusiest, 0, 100)} | ${f(m.coverFight, 1, 100)} | ${m.scopedKills.toFixed(1)} (${m.postKills.toFixed(1)}) | ${pushes} |`);
  }
}

function printSummary(rs: readonly MatchRow[]): void {
  console.log('\n| Map | matches | bots | captures/match | caps/min | flag takes/match | returns/match | matches with a capture | idle % | idle out of a fight % | frozen % | no-route idle % | going to goal % | stuck/match | searches/match | failed searches % | 10 s+ idle spells/match | coverage % | kills/min | two routes % | busiest route % | cover in fights % | scoped kills (from spots) | think ms | tick ms |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const f = (v: number | undefined, d = 1, k = 1) => (v === undefined ? '-' : (v * k).toFixed(d));
  for (const m of perMap(rs)) {
    console.log(`| ${m.map} | ${m.n} | ${m.players} | ${f(m.captures)} | ${m.capsMin.toFixed(2)} | ${f(m.takes)} | ${f(m.returns)} | ${m.withCapture}/${m.n} | ${f(m.idle, 1, 100)} | ${f(m.calm, 1, 100)} | ${f(m.frozen, 1, 100)} | ${f(m.noRouteIdle, 2, 100)} | ${f(m.toward, 1, 100)} | ${m.stuck.toFixed(0)} | ${m.searches.toFixed(0)} | ${f(m.failedSearches, 2, 100)} | ${m.spells10.toFixed(1)} | ${f(m.coverage, 1, 100)} | ${m.killsMin.toFixed(1)} | ${m.routes2 === undefined ? (m.oneWay ? 'one way' : '-') : f(m.routes2, 0, 100)} | ${f(m.busiest, 0, 100)} | ${f(m.coverFight, 1, 100)} | ${m.scopedKills.toFixed(1)} (${m.postKills.toFixed(1)}) | ${f(m.thinkMs, 2)} | ${m.tick.toFixed(2)} |`);
  }
  const sets = weaponSetTable(rs);
  if (sets.length) console.log(`\n${sets.join('\n')}`);
  printSquads(rs);
  printCtfDefence(rs);
  // Roulette over every match: kills spread over characters and sizes, picks taken.
  const rls = rs.filter((r) => r.roulette).map((r) => r.roulette!);
  if (rls.length > 1) {
    const all: NonNullable<MatchRow['roulette']> = { lives: {}, kills: {}, bySize: { small: [0, 0], standard: [0, 0], large: [0, 0] }, earned: 0, picks: 0, rerolls: 0, jackpots: 0, giant: 0, air: 0, bonus: 0, awards: {} };
    for (const r of rls) {
      for (const [k, n] of Object.entries(r.lives)) all.lives[k] = (all.lives[k] ?? 0) + n;
      for (const [k, n] of Object.entries(r.kills)) all.kills[k] = (all.kills[k] ?? 0) + n;
      for (const [k, [l, n]] of Object.entries(r.bySize)) {
        all.bySize[k]![0] += l;
        all.bySize[k]![1] += n;
      }
      for (const k of ['earned', 'picks', 'rerolls', 'jackpots', 'giant', 'air', 'bonus'] as const) all[k] += r[k];
    }
    console.log(`
roulette over ${rls.length} matches:`);
    for (const line of rouletteText(all)) console.log(`  ${line}`);
  }
  const bt = [...new Set(rs.filter((r) => r.breakthrough).map((r) => `${r.map}|${r.players}`))];
  for (const k of bt) {
    const ms = rs.filter((r) => r.breakthrough && `${r.map}|${r.players}` === k);
    console.log(`\nbreakthrough ${ms[0]!.map}, ${ms[0]!.players} bots: ${breakthroughSummary(ms)}`);
    for (const m of ms) console.log(`  seed ${m.seed}: ${breakthroughText(m.breakthrough!)}`);
  }
}

/** Breakthrough over several matches: sectors taken on average, matches broken through, each sector's average fall time. */
function breakthroughSummary(ms: readonly MatchRow[]): string {
  const bs = ms.map((m) => m.breakthrough).filter((b): b is NonNullable<MatchRow['breakthrough']> => !!b);
  if (!bs.length) return '';
  const of = Math.max(...bs.map((b) => b.of));
  const fell = Array.from({ length: of }, (_, i) => bs.map((b) => b.fell[i]).filter((t): t is number => t !== undefined));
  const times = fell.map((ts, i) => (ts.length ? `${String.fromCharCode(65 + i)} ${ts.length}/${bs.length} at ${(ts.reduce((a, b) => a + b, 0) / ts.length).toFixed(0)} s` : `${String.fromCharCode(65 + i)} 0/${bs.length}`));
  return `sectors ${(bs.reduce((a, b) => a + b.sectors, 0) / bs.length).toFixed(1)} of ${of}, broke through ${bs.filter((b) => b.outcome === 'attack').length}/${bs.length} (${times.join(', ')})`;
}

/**
 * Stuck recoveries a bot-minute by body size (rows from before sizes were written: by the look's class with sizes
 * on), the large bodies' ducking a match, and tall bodies' routes that went under a low roof (NavWorld.lowRoutes).
 */
export function sizeLine(ms: readonly MatchRow[]): string {
  const bots = ms.flatMap((m) => m.bots);
  const of = (r: BotRow) => r.size ?? bodyClass(r.look, {});
  const per = (['small', 'standard', 'large'] as const).map((k) => {
    const bs = bots.filter((r) => of(r) === k);
    const alive = bs.reduce((x, r) => x + r.alive, 0);
    return `${k} ${(bs.reduce((x, r) => x + r.stuck, 0) / Math.max(1e-9, alive / 60)).toFixed(2)}`;
  });
  const n = Math.max(1, ms.length);
  const ducked = bots.reduce((x, r) => x + (r.ducked ?? 0), 0) / n;
  const tall = ms.reduce((x, m) => x + (m.tallRoutes ?? 0), 0);
  const low = ms.reduce((x, m) => x + (m.lowRoutes ?? 0), 0);
  return `stuck a bot-minute ${per.join(', ')}; ducking ${ducked.toFixed(1)} s a match; tall routes under a low roof ${low} of ${tall}`;
}

function printCompare(before: readonly MatchRow[], after: readonly MatchRow[]): void {
  printSquads(after, before);
  printCtfDefence(after, before);
  const a = new Map(perMap(before).map((m) => [m.key, m]));
  const b = perMap(after);
  const f = (x: number | undefined, d = 1, k = 1) => (x === undefined ? '-' : (x * k).toFixed(d));
  console.log('| Map | captures/match | flag takes/match | matches with a capture | idle out of a fight % | frozen % | no-route idle % | going to goal % | stuck/match | failed searches % | 10 s+ idle spells/match | kills/min | two routes % | busiest route % | cover in fights % | scoped kills (from spots) | think ms | tick ms |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const m of b) {
    const o = a.get(m.key);
    console.log(`| ${m.map} | ${f(o?.captures)} → ${f(m.captures)} | ${f(o?.takes)} → ${f(m.takes)} | ${o ? `${o.withCapture}/${o.n}` : '-'} → ${m.withCapture}/${m.n} | ${f(o?.calm, 1, 100)} → ${f(m.calm, 1, 100)} | ${f(o?.frozen, 1, 100)} → ${f(m.frozen, 1, 100)} | ${f(o?.noRouteIdle, 2, 100)} → ${f(m.noRouteIdle, 2, 100)} | ${f(o?.toward, 1, 100)} → ${f(m.toward, 1, 100)} | ${f(o?.stuck, 0)} → ${f(m.stuck, 0)} | ${f(o?.failedSearches, 2, 100)} → ${f(m.failedSearches, 2, 100)} | ${f(o?.spells10)} → ${f(m.spells10)} | ${f(o?.killsMin)} → ${f(m.killsMin)} | ${f(o?.routes2, 0, 100)} → ${f(m.routes2, 0, 100)} | ${f(o?.busiest, 0, 100)} → ${f(m.busiest, 0, 100)} | ${f(o?.coverFight, 1, 100)} → ${f(m.coverFight, 1, 100)} | ${f(o?.scopedKills)} (${f(o?.postKills)}) → ${f(m.scopedKills)} (${f(m.postKills)}) | ${f(o?.thinkMs, 2)} → ${f(m.thinkMs, 2)} | ${f(o?.tick, 2)} → ${f(m.tick, 2)} |`);
  }
  // The pace of play (free-for-all and team fights): spawn deaths, time between fights, engagement distance, kill spread.
  if (b.some((m) => m.betweenFights !== undefined)) {
    console.log('\n| Map | mode | spawn deaths % | between fights (s) | from a spawn (s) | engagement (m) | kills spread | busiest tenth % of kills | kills/min |');
    console.log('|---|---|---|---|---|---|---|---|---|');
    for (const m of b) {
      const o = a.get(m.key);
      console.log(`| ${m.map} | ${m.key.split('|')[1]?.slice(5) ?? ''} | ${f(o?.spawnDeaths, 1, 100)} → ${f(m.spawnDeaths, 1, 100)} | ${f(o?.betweenFights)} → ${f(m.betweenFights)} | ${f(o?.firstFight)} → ${f(m.firstFight)} | ${f(o?.engagement)} → ${f(m.engagement)} | ${f(o?.killSpread, 3)} → ${f(m.killSpread, 3)} | ${f(o?.killTop10, 0, 100)} → ${f(m.killTop10, 0, 100)} | ${f(o?.killsMin)} → ${f(m.killsMin)} |`);
    }
    const pa = measure(before);
    const pb = measure(after);
    console.log(`all: spawn deaths ${f(pa.spawnDeaths, 1, 100)} → ${f(pb.spawnDeaths, 1, 100)} %; between fights ${f(pa.betweenFights)} → ${f(pb.betweenFights)} s (from a spawn ${f(pa.firstFight)} → ${f(pb.firstFight)} s); engagement ${f(pa.engagement)} → ${f(pb.engagement)} m; kills spread ${f(pa.killSpread, 3)} → ${f(pb.killSpread, 3)}; kills ${f(pa.killsMin)} → ${f(pb.killsMin)} a minute`);
    // Weapon use: how evenly bots' rounds spread over their guns, and each gun's rounds, hit rate and hit distance.
    const ua = weaponUseOf(before);
    const ub = weaponUseOf(after);
    if (ua.size || ub.size) {
      console.log(`weapon use spread ${useSpread(before).toFixed(3)} → ${useSpread(after).toFixed(3)} (bots' rounds by weapon, 0..1)`);
      console.log('\n| Weapon | rounds | hit % | mean hit distance (m) |');
      console.log('|---|---|---|---|');
      for (const w of [...new Set([...ua.keys(), ...ub.keys()])].sort((x, y) => (ub.get(y)?.[0] ?? 0) - (ub.get(x)?.[0] ?? 0))) {
        const a = ua.get(w) ?? [0, 0, 0];
        const b = ub.get(w) ?? [0, 0, 0];
        const hp = (v: [number, number, number]) => (v[0] ? ((v[1] / v[0]) * 100).toFixed(0) : '-');
        const hd = (v: [number, number, number]) => (v[1] ? (v[2] / v[1]).toFixed(1) : '-');
        console.log(`| ${w} | ${a[0]} → ${b[0]} | ${hp(a)} → ${hp(b)} | ${hd(a)} → ${hd(b)} |`);
      }
    }
  }
  const tot = (rs: readonly MatchRow[], k: (m: MatchRow) => number) => rs.reduce((x, m) => x + k(m), 0);
  console.log(`\nall maps: captures ${tot(before, (m) => m.captures)} → ${tot(after, (m) => m.captures)} in ${before.length} → ${after.length} matches; matches with a capture ${before.filter((m) => m.captures > 0).length} → ${after.filter((m) => m.captures > 0).length}`);
  const ma = measure(before);
  const mb = measure(after);
  const g = (v: number | undefined, d = 2, k = 100) => (v === undefined ? '-' : (v * k).toFixed(d));
  console.log(`failed searches ${g(ma.failedSearches)} → ${g(mb.failedSearches)} % (${ma.noRoute.toFixed(0)} → ${mb.noRoute.toFixed(0)} a match of ${ma.searches.toFixed(0)} → ${mb.searches.toFixed(0)}); no-route idle ${g(ma.noRouteIdle)} → ${g(mb.noRouteIdle)} %; idle out of a fight ${g(ma.calm, 1)} → ${g(mb.calm, 1)} %; frozen ${g(ma.frozen, 1)} → ${g(mb.frozen, 1)} %; stuck ${ma.stuck.toFixed(0)} → ${mb.stuck.toFixed(0)} a match (${ma.stuckPerBotMin.toFixed(2)} → ${mb.stuckPerBotMin.toFixed(2)} a bot-minute); 10 s+ idle spells ${ma.spells10.toFixed(1)} → ${mb.spells10.toFixed(1)} a match; kills ${ma.killsMin.toFixed(1)} → ${mb.killsMin.toFixed(1)} a minute; think ${g(ma.thinkMs, 2, 1)} → ${g(mb.thinkMs, 2, 1)} ms`);
  console.log(`route choice (bots past a trip's middle, once a life): two ways or more ${g(ma.ways2, 0)} → ${g(mb.ways2, 0)} % of team trips, busiest way ${g(ma.waysBusiest, 0)} → ${g(mb.waysBusiest, 0)} %`);
  console.log(`body sizes: ${sizeLine(before)} → ${sizeLine(after)}`);
  console.log(`routes: team trips on two routes or more ${g(ma.routes2, 0)} → ${g(mb.routes2, 0)} % (of ${ma.tripsMeasured} → ${mb.tripsMeasured} with two ways or more; ${ma.oneWay} → ${mb.oneWay} with one), busiest route ${g(ma.busiest, 0)} → ${g(mb.busiest, 0)} %; time in cover in a fight ${g(ma.coverFight, 1)} → ${g(mb.coverFight, 1)} %; scoped kills ${ma.scopedKills.toFixed(1)} → ${mb.scopedKills.toFixed(1)} a match (from a vantage spot ${ma.postKills.toFixed(1)} → ${mb.postKills.toFixed(1)}); sniper spots ${ma.sniperPosts.toFixed(1)} → ${mb.sniperPosts.toFixed(1)} a match (${ma.snipers.toFixed(1)} → ${mb.snipers.toFixed(1)} snipers), moved on after shots ${ma.sniperMoves.toFixed(1)} → ${mb.sniperMoves.toFixed(1)} a match`);
  console.log(`time in cover in a fight by style: ${STYLES.map((st) => `${st} ${g(ma.coverByStyle[st], 1)} → ${g(mb.coverByStyle[st], 1)} %`).join(', ')}`);
  const follow = (ms: readonly MatchRow[]) => {
    const f = [0, 0, 0];
    for (const m of ms) for (const u of m.routes ?? []) if (u.follow) for (let k = 0; k < 3; k++) f[k]! += u.follow[k]!;
    const t = f[0]! + f[1]! + f[2]!;
    return t ? f.map((v) => `${((v / t) * 100).toFixed(0)}`).join('/') : '-';
  };
  console.log(`route choice by how the bots went (on the corridor they followed / off it / their own lane, %): ${follow(before)} → ${follow(after)}`);
  // Retreating, of alive time (a hurt bot getting away from what it sees: BotBrain's 'retreat'), and parkour moves a
  // match (drops, gap jumps, jumps up; missed, given up).
  const doingShare = (ms: readonly MatchRow[], what: string) => {
    let t = 0;
    let all = 0;
    for (const m of ms) for (const r of m.bots) {
      for (const [k, [mv, st]] of Object.entries(r.doing)) {
        all += mv + st;
        if (k === what) t += mv + st;
      }
    }
    return all ? ((t / all) * 100).toFixed(1) : '-';
  };
  const moves = (ms: readonly MatchRow[]) => {
    const k = [0, 1, 2].map((i) => sum(ms, (m) => sum(m.bots, (r) => r.parkour?.[i] ?? 0)) / Math.max(1, ms.length));
    const gave = sum(ms, (m) => sum(m.bots, (r) => r.parkourGaveUp ?? 0)) / Math.max(1, ms.length);
    const missed = sum(ms, (m) => sum(m.bots, (r) => r.parkourMissed ?? 0)) / Math.max(1, ms.length);
    return `${k.map((v) => v.toFixed(1)).join('/')} (missed ${missed.toFixed(1)}, given up ${gave.toFixed(1)})`;
  };
  console.log(`retreating ${doingShare(before, 'retreat')} → ${doingShare(after, 'retreat')} % of alive time; parkour moves a match (drops/gap jumps/jumps up) ${moves(before)} → ${moves(after)}`);
  const perMatch = (ms: readonly MatchRow[], of: (m: MatchRow) => number) => (sum(ms, of) / Math.max(1, ms.length)).toFixed(1);
  const share = (ms: readonly MatchRow[]) => ((sum(ms, (m) => m.overlapping ?? 0) / Math.max(1, sum(ms, (m) => m.onFoot ?? 0))) * 100).toFixed(1);
  console.log(`still hulls walked round ${perMatch(before, (m) => sum(m.bots, (r) => r.hulls ?? 0))} → ${perMatch(after, (m) => sum(m.bots, (r) => r.hulls ?? 0))} a match, stuck recoveries by one ${perMatch(before, (m) => m.stuckByHull ?? 0)} → ${perMatch(after, (m) => m.stuckByHull ?? 0)}; overlapping a teammate ${share(before)} → ${share(after)} % of bot-time on foot; side lanes by a corridor ${perMatch(before, (m) => sum(m.bots, (r) => r.laneCorridors ?? 0))} → ${perMatch(after, (m) => sum(m.bots, (r) => r.laneCorridors ?? 0))} a match`);
  // Per mode: each mode's objective and the measures every mode has.
  const modes = [...new Set([...before, ...after].map((m) => m.mode))].sort();
  if (modes.length > 1 || !modes.includes('core.ctf')) {
    console.log('\n| Mode | matches | objective | idle out of a fight % | stuck a bot-min | kills/min | two routes % | busiest route % | two ways % | busiest way % | cover in fights % | pushes (reached, lost half) | think ms |');
    console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const mode of modes) {
      const x = before.filter((m) => m.mode === mode);
      const y = after.filter((m) => m.mode === mode);
      if (!x.length || !y.length) continue;
      const p = measure(x);
      const q = measure(y);
      const obj = (m: Measures) =>
        [
          m.captures !== undefined ? `caps ${f(m.captures)} takes ${f(m.takes)}` : '',
          m.hillHeld !== undefined ? `held ${f(m.hillHeld, 1, 100)} % contested ${f(m.hillContested, 1, 100)} %` : '',
          m.plants !== undefined ? `plants ${f(m.plants)} defuses ${f(m.defuses)}` : '',
          m.rescues !== undefined ? `rescues ${f(m.rescues)}` : '',
          m.roundSeconds !== undefined ? `rounds ${f(m.rounds)} of ${f(m.roundSeconds, 0)} s` : '',
          m.pieces !== undefined ? `pieces ${f(m.pieces, 0)}` : '',
        ].filter(Boolean).join(', ') || '-';
      const pushes = (rs: readonly MatchRow[]) => {
        const s = rs.flatMap((m) => Object.values(m.pushes ?? {}));
        return s.length ? `${sum(s, (v) => v.started)} (${sum(s, (v) => v.reached)}, ${sum(s, (v) => v.lostHalf)})` : '-';
      };
      console.log(`| ${mode.slice(5)} | ${x.length} → ${y.length} | ${obj(p)} → ${obj(q)} | ${f(p.calm, 1, 100)} → ${f(q.calm, 1, 100)} | ${f(p.stuckPerBotMin, 2)} → ${f(q.stuckPerBotMin, 2)} | ${f(p.killsMin)} → ${f(q.killsMin)} | ${f(p.routes2, 0, 100)} → ${f(q.routes2, 0, 100)} | ${f(p.busiest, 0, 100)} → ${f(q.busiest, 0, 100)} | ${f(p.ways2, 0, 100)} → ${f(q.ways2, 0, 100)} | ${f(p.waysBusiest, 0, 100)} → ${f(q.waysBusiest, 0, 100)} | ${f(p.coverFight, 1, 100)} → ${f(q.coverFight, 1, 100)} | ${pushes(x)} → ${pushes(y)} | ${f(p.thinkMs, 2)} → ${f(q.thinkMs, 2)} |`);
    }
  }
}

await main();

/**
 * CTF per map, a match on average (Fireteams follow-ups: squad roles): captures, flag returns (by defenders), flags
 * defended (kills by our flag or of its carrier), and squad-seconds on the defend role.
 */
function printCtfDefence(rs: readonly MatchRow[], before?: readonly MatchRow[]): void {
  const by = (list: readonly MatchRow[]) => {
    const out = new Map<string, MatchRow[]>();
    for (const r of list) if (r.mode === 'core.ctf') out.set(r.map, [...(out.get(r.map) ?? []), r]);
    return out;
  };
  const now = by(rs);
  if (!now.size) return;
  const was = before ? by(before) : null;
  const cell = (rows: MatchRow[] | undefined) => {
    if (!rows?.length) return ['-', '-', '-', '-', '-'];
    const n = rows.length;
    const avg = (f: (r: MatchRow) => number) => (rows.reduce((a, r) => a + f(r), 0) / n).toFixed(1);
    return [avg((r) => r.captures), avg((r) => r.returns), avg((r) => r.defendReturns ?? 0), avg((r) => r.defends ?? 0), avg((r) => r.defendSquadSeconds ?? 0)];
  };
  console.log('\n| Map (CTF) | matches | captures | flag returns | returns by defenders | flags defended | defend squad-s |');
  console.log('|---|---|---|---|---|---|---|');
  for (const [k, rows] of now) {
    const a = cell(rows);
    const b = was ? cell(was.get(k)) : null;
    console.log(`| ${k} | ${was ? `${was.get(k)?.length ?? 0} → ` : ''}${rows.length} | ${a.map((v, i) => (b ? `${b[i]} → ${v}` : v)).join(' | ')} |`);
  }
}

/** Squads per map (Fireteams' measures): cohesion, within 10 m, survival, and orders carried out (done/given, mean s). */
function printSquads(rs: readonly MatchRow[], before?: readonly MatchRow[]): void {
  const by = (list: readonly MatchRow[]) => {
    const out = new Map<string, SquadRow[]>();
    for (const r of list) if (r.squads) out.set(`${r.map} ${r.mode.slice(5)}`, [...(out.get(`${r.map} ${r.mode.slice(5)}`) ?? []), r.squads]);
    return out;
  };
  const now = by(rs);
  if (!now.size) return;
  const was = before ? by(before) : null;
  const cell = (rows: SquadRow[] | undefined) => {
    if (!rows?.length) return ['-', '-', '-', '-', '-', '-', '-'];
    const t = squadTotals(rows);
    const orders = Object.entries(t.orders).map(([k, [g, d, s]]) => `${k} ${d}/${g} ${d ? `${s.toFixed(1)} s` : ''}`.trim()).join(', ') || '-';
    // Squad scores (the variant on): the best squad's points and the MVP's, a match on average.
    const sc = rows.map((r) => r.scores).filter((x) => !!x);
    const avg = (f: (x: NonNullable<SquadRow['scores']>) => number) => (sc.length ? (sc.reduce((a, x) => a + f(x), 0) / sc.length).toFixed(0) : '-');
    return [`${rows[0]!.on ? 'on' : 'off'} (${rows[0]!.size})`, t.cohesion.toFixed(1), (t.within10 * 100).toFixed(0), (t.survival * 100).toFixed(0), orders, avg((x) => x.best?.[2] ?? 0), avg((x) => x.mvp?.[2] ?? 0)];
  };
  console.log(`\n| Map | Fireteams | to the leader m | within 10 m % | members alive % | orders carried out (done/given, mean) | best squad pts | MVP pts |`);
  console.log('|---|---|---|---|---|---|---|---|');
  for (const [k, rows] of now) {
    const a = cell(rows);
    const b = was ? cell(was.get(k)) : null;
    console.log(`| ${k} | ${a.map((v, i) => (b ? `${b[i]} → ${v}` : v)).join(' | ')} |`);
  }
}
