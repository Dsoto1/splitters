import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, DEFAULT_RULES, initPhysics } from '../src/index.ts';
import { BotFiller, Match, initNavigation } from '../src/match.ts';
import { TICK_RATE } from '../src/sim/constants.ts';
import { CORE_WEAPONS, getWeapon, weaponCode } from '../src/sim/weapons.ts';
import { ASSAULT, CLOSE, JOB_DELAY_S, JobClock, RECON, SUPPORT, carriedJob, classJob, fitsRecon, flavoured, roleForJob, weaponJob } from '../src/bots/weaponRole.ts';
import { CLASS_IDS } from '../src/sim/classes.ts';
import { VantageBoard } from '../src/bots/vantage.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const job = (id: string) => weaponJob(getWeapon(id));
const carried = (...ids: (string | [string, number])[]) =>
  ids.map((x) => {
    const [id, rounds] = typeof x === 'string' ? [x, -1] : x;
    const def = getWeapon(id);
    return { def, mag: rounds < 0 ? def.magazine : rounds, reserve: rounds < 0 ? def.reserveMax : 0 };
  });

describe('bot jobs by weapon (weaponRole.ts)', () => {
  it('maps guns to recon, support and assault by category and family', () => {
    for (const id of ['core.sniper', 'core.marksman', 'core.nova6', 'core.lever_action', 'core.railgun', 'core.crossbow']) expect(job(id), id).toBe(RECON);
    for (const id of ['core.lmg', 'core.rockets', 'core.launcher', 'core.heat_rpg']) expect(job(id), id).toBe(SUPPORT);
    for (const id of ['core.smg', 'core.p90', 'core.micro_uzi', 'core.shotgun', 'core.auto_shotgun', 'core.sawed_off']) expect(job(id), id).toBe(CLOSE);
    for (const id of ['core.rifle', 'core.battle_rifle', 'core.burst_rifle', 'core.m1_garand', 'core.plasma']) expect(job(id), id).toBe(ASSAULT);
    // Sidearms, melee, tools and specials say nothing about a job.
    for (const id of ['core.pistol', 'core.revolver', 'core.knife', 'core.medkit', 'core.grapple', 'core.flare_gun']) expect(job(id), id).toBeNull();
  });

  it('every main gun in a rifle, SMG, shotgun, sniper or explosive category has a job', () => {
    for (const def of Object.values(CORE_WEAPONS)) {
      if (!def.category || !['rifle', 'smg', 'shotgun', 'sniper', 'explosive'].includes(def.category)) continue;
      expect(weaponJob(def), def.id).not.toBeNull();
    }
  });

  it('what a bot carries: its newest main gun with rounds, else assault', () => {
    expect(carriedJob(carried('core.pistol', 'core.rifle'))).toBe(ASSAULT);
    // A picked-up gun is added after what it had: the newest one counts.
    expect(carriedJob(carried('core.pistol', 'core.rifle', 'core.sniper'))).toBe(RECON);
    expect(carriedJob(carried('core.pistol', 'core.sniper', 'core.lmg'))).toBe(SUPPORT);
    // An empty one doesn't: the one before it does.
    expect(carriedJob(carried('core.pistol', 'core.smg', ['core.sniper', 0]))).toBe(CLOSE);
    // Only a sidearm (or nothing): assault.
    expect(carriedJob(carried('core.pistol'))).toBe(ASSAULT);
    expect(carriedJob([])).toBe(ASSAULT);
  });

  it('personality on top: berserkers never hold back; lone wolves flank', () => {
    const [berserker, marksman, , wanderer] = CORE_BOT_PROFILES;
    expect(flavoured(RECON, berserker!)).toBe(CLOSE);
    expect(flavoured(SUPPORT, berserker!)).toBe(CLOSE);
    expect(flavoured(RECON, marksman!)).toBe(RECON);
    expect(flavoured(SUPPORT, wanderer!)).toBe(SUPPORT);
    // Overwatch only for the patient: a wanderer (range 50, no sniper's or tactician's bent) carries it forward.
    expect(fitsRecon(marksman!)).toBe(true);
    expect(fitsRecon(wanderer!)).toBe(false);
    expect(flavoured(RECON, wanderer!)).toBe(ASSAULT);
    expect(flavoured(RECON, { ...wanderer!, tags: ['TACTICAL'] })).toBe(RECON);
    expect(flavoured(RECON, { ...marksman!, aggression: 80 })).toBe(ASSAULT);
    expect(flavoured(ASSAULT, { ...wanderer!, tags: ['LONE_WOLF'] })).toBe(CLOSE);
  });

  it('roles from jobs: a recon gun plays the sniper, a sniper without one plays its gun, personality roles stay', () => {
    expect(roleForJob('squad', RECON)).toBe('sniper');
    expect(roleForJob('sniper', RECON)).toBe('sniper');
    expect(roleForJob('sniper', SUPPORT)).toBe('squad');
    expect(roleForJob('sniper', ASSAULT)).toBe('squad');
    expect(roleForJob('squad', CLOSE)).toBe('squad');
    expect(roleForJob('camper', RECON)).toBe('camper');
    expect(roleForJob('lone_wolf', RECON)).toBe('lone_wolf');
  });

  it('class bots play their class', () => {
    expect(classJob('marksman')).toBe(RECON);
    for (const id of ['breacher', 'bulwark', 'mechanic']) expect(classJob(id), id).toBe(SUPPORT);
    for (const id of ['runner', 'shade']) expect(classJob(id), id).toBe(CLOSE);
    for (const id of ['medic', 'rocketeer', 'torch']) expect(classJob(id), id).toBe(ASSAULT);
    for (const id of CLASS_IDS) expect(classJob(id), id).not.toBeNull();
    expect(classJob('nobody')).toBeNull();
  });
});

describe('recon spacing', () => {
  it('a side’s snipers never take spots within 30 m of each other; another side’s don’t count, nor camp spots', () => {
    const at = (x: number, score = 2) => ({ kind: 'sniper' as const, pos: { x, y: 0, z: 0 }, yaw: 0, reach: 90, height: 6, score });
    // The best spot 20 m from a teammate's; a worse one 40 m off.
    const board = new VantageBoard([at(0), at(20, 5), at(40)]);
    board.claim(0, 1, 1000, 'red');
    const rng = () => 0.5;
    expect(board.pick('sniper', { x: 20, y: 0, z: 0 }, 0, 110, rng, undefined, -1, 'red')).toBe(2);
    // The other side takes the best one.
    expect(board.pick('sniper', { x: 20, y: 0, z: 0 }, 0, 110, rng, undefined, -1, 'blue')).toBe(1);
  });
});

describe('the pickup delay (JobClock)', () => {
  it('a new life takes its job at once; a picked-up gun changes it only after the bot’s delay', () => {
    const clock = new JobClock(0.5);
    expect(clock.delay).toBeGreaterThanOrEqual(Math.round(TICK_RATE * JOB_DELAY_S[0]));
    expect(clock.delay).toBeLessThanOrEqual(Math.round(TICK_RATE * JOB_DELAY_S[1]));
    clock.reset(ASSAULT);
    expect(clock.job).toBe(ASSAULT);
    // Picked up a sniper's rifle at tick 100.
    let changedAt = -1;
    for (let t = 100; t < 100 + TICK_RATE * 10; t += 6) {
      if (clock.update(RECON, t)) {
        changedAt = t;
        break;
      }
      expect(clock.job).toBe(ASSAULT);
    }
    expect(changedAt - 100).toBeGreaterThanOrEqual(clock.delay);
    expect(changedAt - 100).toBeLessThan(clock.delay + 6);
    expect(clock.job).toBe(RECON);
    expect(clock.changes).toBe(1);
    // A fresh life: its loadout's job now.
    clock.reset(CLOSE);
    expect(clock.job).toBe(CLOSE);
  });

  it('walking over guns one after another never flips the job (no dithering)', () => {
    const clock = new JobClock(0);
    clock.reset(ASSAULT);
    const alternating = [RECON, SUPPORT, CLOSE, RECON, SUPPORT];
    let t = 0;
    for (const j of alternating) {
      // Each carried for under the shortest delay.
      for (let k = 0; k < TICK_RATE * JOB_DELAY_S[0] - 12; k += 6, t += 6) expect(clock.update(j, t)).toBe(false);
    }
    expect(clock.job).toBe(ASSAULT);
    expect(clock.changes).toBe(0);
    // Back to what it had: nothing pending, nothing changes.
    expect(clock.update(ASSAULT, t)).toBe(false);
  });

  it('bots differ in their delay (a share fixed per bot), within the range', () => {
    const delays = [0, 0.25, 0.5, 0.75, 1].map((s) => new JobClock(s).delay);
    expect(new Set(delays).size).toBe(5);
    expect(Math.min(...delays)).toBe(Math.round(TICK_RATE * JOB_DELAY_S[0]));
    expect(Math.max(...delays)).toBe(Math.round(TICK_RATE * JOB_DELAY_S[1]));
  });
});

describe('jobs in a match', () => {
  const yard = () => {
    const tiles = [];
    for (let x = 0; x < 6; x++) for (let y = 0; y < 4; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
    return makeMap(tiles, [[0, 0, 4], [40, 0, 4], [10, 0, 30], [30, 0, 30]]);
  };

  it('a bot given a sniper’s rifle becomes recon (and plays the sniper) only after a few seconds', () => {
    const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [4, 4] }, 5);
    new BotFiller(match).rebalance(8);
    for (let i = 0; i < 30; i++) match.step();
    const plan = (slot: number) => (match as unknown as { director: { planFor(s: number): { arms?: boolean } } }).director.planFor(slot);
    const bot = match.combatants().find((c) => c.kind === 'bot' && c.alive && c.bot && fitsRecon(c.bot.profile) && !c.bot.profile.tags.includes('RECKLESS') && c.bot.jobIn(plan(c.slot))?.job !== 'recon' && c.bot.roleIn(plan(c.slot)) === 'squad')!;
    expect(bot).toBeTruthy();
    expect(plan(bot.slot).arms).toBe(true);
    const def = getWeapon('core.sniper');
    bot.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
    for (let i = 0; i < TICK_RATE * 2; i++) match.step();
    // (Alive all along on a quiet yard: no respawn's fresh job.)
    if (bot.alive) expect(bot.bot!.jobIn(plan(bot.slot))?.job).not.toBe('recon');
    for (let i = 0; i < TICK_RATE * 4; i++) match.step();
    if (bot.alive && bot.weapons.has(weaponCode(def))) {
      expect(bot.bot!.jobIn(plan(bot.slot))).toBe(RECON);
      expect(bot.bot!.roleIn(plan(bot.slot) as never)).toBe('sniper');
    }
  });

  it('with Classes on, class bots play their class at once (the Marksman snipes, the rest in the squads)', () => {
    const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], classes: true, teamSizes: [5, 5] }, 3);
    new BotFiller(match).rebalance(10);
    for (let i = 0; i < 20; i++) match.step();
    const plan = (slot: number) => (match as unknown as { director: { planFor(s: number): { arms?: boolean; cls?: string | null } } }).director.planFor(slot);
    const bots = match.combatants().filter((c) => c.kind === 'bot' && c.alive && c.cls);
    expect(bots.length).toBeGreaterThan(5);
    for (const c of bots) {
      expect(plan(c.slot).cls).toBe(c.cls!.id);
      expect(c.bot!.jobIn(plan(c.slot) as never), c.cls!.id).toBe(classJob(c.cls!.id));
      const role = c.bot!.roleIn(plan(c.slot) as never);
      if (c.cls!.id === 'marksman') expect(role).toBe('sniper');
      else expect(['squad', 'lone_wolf']).toContain(role);
    }
  });

  it('small matches hand out no jobs (they play as before)', () => {
    const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2] }, 5);
    new BotFiller(match).rebalance(4);
    match.step();
    for (const c of match.combatants().filter((x) => x.kind === 'bot')) {
      const plan = (match as unknown as { director: { planFor(s: number): { arms?: boolean } } }).director.planFor(c.slot);
      expect(plan.arms).toBe(false);
      expect(c.bot!.jobIn(plan as never)).toBeNull();
    }
  });
});
