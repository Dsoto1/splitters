// Running between fights (core-feel review 2026-12-11, B1: bots strolled between fights, sprinting 2-4 % of the time;
// docs/BOTS.md "Running between fights"): a bot on its way with nobody about runs the long open legs, keeps stamina
// back, walks after contact and to a noise, and bots differ in how keen they are.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, SPRINT, TICK_RATE, initPhysics, loadMap, type BotProfile, type MapDocument } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** An open yard 96 m long and 24 wide, a spawn at each end: a lone bot roams from end to end. */
function yard(): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 12; x++) for (let z = 0; z < 3; z++) tiles.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const r = loadMap(makeMap(tiles, [[2, 0, 8], [86, 0, 8], [44, 0, 4]]));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

interface Brain {
  runTicks: number;
  runKeen: number;
  lastTargetTick: number;
  state: string;
  heard: { pos: { x: number; y: number; z: number }; tick: number } | null;
}

const plain: BotProfile = { ...CORE_BOT_PROFILES[1]!, tags: [], aggression: 50, exploration: 90, itemGreed: 0 };

/** A lone bot on the yard for `seconds`: the share of ticks it sprinted, its lowest stamina, whether it was ever out of breath. */
function roam(profile: BotProfile, seed: number, seconds: number, each?: (brain: Brain, bot: Combatant, tick: number) => void, goal?: object) {
  const match = new Match(yard(), { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0 }, seed);
  // (An objective to go for, as a mode would give it.)
  if (goal) (match as unknown as { botGoal: () => object }).botGoal = () => goal;
  const bot = match.addBot('runner', profile, BOT_DIFFICULTIES.normal, false)! as Combatant;
  const brain = bot.bot! as unknown as Brain;
  let sprint = 0;
  let low = 1;
  let winded = false;
  let moved = 0;
  let last = { ...bot.move.pos };
  const total = seconds * TICK_RATE;
  for (let t = 0; t < total; t++) {
    each?.(brain, bot, match.tick);
    match.step();
    if (bot.move.sprint) sprint++;
    low = Math.min(low, bot.move.stamina ?? 1);
    if (bot.move.winded) winded = true;
    moved += Math.hypot(bot.move.pos.x - last.x, bot.move.pos.z - last.z);
    last = { ...bot.move.pos };
  }
  const out = { share: sprint / total, low, winded, runTicks: brain.runTicks, keen: brain.runKeen, speed: moved / seconds };
  match.destroy();
  return out;
}

describe('running between fights', () => {
  it('a bot alone on a long open yard runs a good share of the way, in spells, and never runs itself out of breath', () => {
    const r = roam(plain, 3, 40);
    console.log(`run: sprint ${(r.share * 100).toFixed(0)} %, ${r.speed.toFixed(1)} m/s, lowest stamina ${r.low.toFixed(2)}, keen ${r.keen.toFixed(2)}`);
    expect(r.runTicks).toBeGreaterThan(0);
    expect(r.share).toBeGreaterThan(0.2);
    // In spells: stamina comes back at a walk (the sim's SPRINT), so it can't run all the way.
    expect(r.share).toBeLessThan(0.75);
    // It keeps some back for a dash to cover: never dry, never under what a fresh sprint needs.
    expect(r.winded).toBe(false);
    expect(r.low).toBeGreaterThanOrEqual(SPRINT.restart);
  }, 60_000);

  it('walks for a while after contact, and to a noise it is looking into', () => {
    // (A target a moment ago, every tick: the quiet time never runs out.)
    const contact = roam(plain, 3, 20, (brain, _bot, tick) => {
      brain.lastTargetTick = tick;
    });
    expect(contact.runTicks).toBe(0);
    expect(contact.share).toBe(0);
    // A fresh noise at the far end: it goes to look (investigate), at a walk.
    let investigated = 0;
    const noise = roam(plain, 3, 12, (brain, bot, tick) => {
      const far = bot.move.pos.x < 44 ? 84 : 4;
      if (!brain.heard || tick % TICK_RATE === 0) brain.heard = { pos: { x: far, y: 0, z: 8 }, tick };
      if (brain.state === 'investigate') investigated++;
    });
    expect(investigated).toBeGreaterThan(TICK_RATE * 6);
    expect(noise.runTicks).toBe(0);
  }, 60_000);

  it('a bot going for an objective keeps its run for the push: no running between fights on top of it', () => {
    // (Objective runners that ran like everyone else took Bunker Cross's flags a fifth less often: docs/BOTS.md.)
    const far = { pos: { x: 86, y: 0, z: 8 }, radius: 0.5, push: true };
    const r = roam(plain, 3, 20, undefined, far);
    expect(r.speed).toBeGreaterThan(2);
    expect(r.runTicks).toBe(0);
  }, 60_000);

  it('bots differ: a berserker is keener to run than a methodical sniper, and two of one character differ by their own draw', () => {
    const keen = roam({ ...plain, aggression: 95, tags: ['BERSERKER'] }, 3, 1);
    const wary = roam({ ...plain, aggression: 30, tags: ['SNIPER', 'TACTICAL'] }, 3, 1);
    expect(keen.keen).toBeGreaterThan(wary.keen + 0.3);
    const draws = new Set([1, 2, 3, 4, 5, 6].map((seed) => roam(plain, seed, 1).keen.toFixed(3)));
    expect(draws.size).toBeGreaterThan(3);
  }, 60_000);
});
