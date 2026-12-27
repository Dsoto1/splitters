// A body breathes at its own eyes. Before, everyone's were counted at a standard body's: a large one drowned with its head out of the water, a small one breathed under it.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BREATH_SECONDS, BUTTON_CROUCH, ProfileDealer, TICK_RATE, initPhysics, loadMap, outOfAir, rulesForMode, stepBreath, type MapDocument } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { VantageBoard } from '../src/bots/vantage.ts';
import { makeMap } from './helpers.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** A match on a yard under water `deep` metres deep, nobody in it yet. */
function pool(deep: number): Any {
  const doc = makeMap([{ id: 'yard00', tile: 'core.yard', x: 0, y: 0, z: 0, rotation: 0 }], [
    [0, 0, 0],
    [2, 0, 2],
  ]);
  doc.entities.push({ id: 'pool', kind: 'water', position: [0, 0, 0], size: [40, deep, 40], liquid: 'water' } as MapDocument['entities'][number]);
  const r = loadMap(doc);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return new Match(r.map, { ...rulesForMode(r.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1);
}

/** Seconds of air used up by a body that stands for five seconds in water `deep` metres deep, holding `buttons`. */
function without(deep: number, scale: number, buttons = 0): number {
  const match = pool(deep);
  const c = match.addBot('bot', new ProfileDealer().deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  c.size = scale;
  const think = c.bot.think.bind(c.bot);
  c.bot.think = (v: Any) => ({ ...think(v), forward: 0, right: 0, buttons });
  for (let t = 0; t < 5 * TICK_RATE; t++) match.step();
  const s = c.breath / TICK_RATE;
  match.destroy();
  return s;
}

it('a body breathes once its own eyes are out of the water', () => {
  expect(BREATH_SECONDS).toBeGreaterThan(5);
  // Eyes at 1.6 m; a large body's at 1.89, a small one's at 1.25.
  expect(without(1.75, 1)).toBeGreaterThan(3);
  expect(without(1.75, 1.18)).toBe(0);
  expect(without(1.4, 1)).toBe(0);
  expect(without(1.4, 0.78)).toBeGreaterThan(3);
});

it('where it looks from: crouched, eyes at 1.04 m, it uses its air where it would breathe standing', () => {
  expect(without(1.4, 1, BUTTON_CROUCH)).toBeGreaterThan(3);
  expect(without(0.9, 1, BUTTON_CROUCH)).toBe(0);
});

describe('air comes back over a moment', () => {
  const full = BREATH_SECONDS * TICK_RATE;
  const spend = (used: number, seconds: number, under: boolean) => {
    for (let t = 0; t < seconds * TICK_RATE; t++) used = stepBreath(used, under);
    return used;
  };

  it('all of it in under four seconds, and never more than a whole breath to get back', () => {
    expect(spend(0, BREATH_SECONDS, true)).toBe(full);
    expect(outOfAir(full)).toBe(false);
    expect(outOfAir(spend(0, 60, true))).toBe(true);
    expect(spend(spend(0, 60, true), 3, false)).toBeGreaterThan(0);
    expect(spend(spend(0, 60, true), 4, false)).toBe(0);
  });

  it('one gulp gives a gulp: ten seconds under, half a second up, and the next dive is out of air after seven more', () => {
    const second = spend(spend(0, 10, true), 0.5, false);
    expect(second / TICK_RATE).toBeCloseTo(8, 1);
    expect(outOfAir(spend(second, 6.9, true))).toBe(false);
    expect(outOfAir(spend(second, 7.1, true))).toBe(true);
  });

  it('in a match: ten damage a second once it is gone, none at the surface with the lungs still empty, and a new life starts full', () => {
    const match = pool(3);
    const me = match.addHuman('diver');
    const other = match.addHuman('other');
    let seq = 0;
    const hold = (y: number, seconds: number) => {
      for (let t = 0; t < seconds * TICK_RATE; t++) {
        for (const c of [me, other]) match.queueInputs(c.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
        me.move = { pos: { x: 0, y, z: 0 }, velY: 0, grounded: false };
        match.step();
      }
    };
    hold(0, 1);
    me.shieldUntil = undefined;
    me.health = 100;
    hold(0, BREATH_SECONDS - 1.5);
    expect(me.health).toBe(100);
    hold(0, 2.5);
    expect(me.health).toBeLessThan(92);
    expect(me.health).toBeGreaterThan(70);
    const hurt = me.health;
    hold(2, 0.5);
    expect(me.breath).toBeGreaterThan(0);
    expect(me.health).toBeGreaterThanOrEqual(hurt);
    // Its own page is told, and a host that takes over.
    expect(match.privateState(me.slot).br).toBe(me.breath);
    expect(match.privateState(other.slot).br).toBeGreaterThan(0);
    match.destroy();
  });
});

it('a bot at its post does not kneel with its eyes under water it can stand in: it would drown there', () => {
  const at = (deep: number) => {
    const match = pool(deep);
    const c = match.addBot('bot', new ProfileDealer().deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
    c.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    match.director.setRole(c.slot, 'camper');
    let kneeling = 0;
    let most = 0;
    for (let t = 0; t < 22 * TICK_RATE; t++) {
      match.director.planFor(c.slot).vantage ??= new VantageBoard([{ kind: 'camp', pos: { x: 1, y: 0, z: 1 }, yaw: 0, reach: 30, height: 0, score: 9 }]);
      match.step();
      if ((c.move.stance ?? 0) > 0) kneeling++;
      most = Math.max(most, c.breath);
    }
    const r = { kneels: kneeling > 3 * TICK_RATE, most: most / TICK_RATE, alive: c.alive && c.health };
    match.destroy();
    return r;
  };
  // Water to its knees: it kneels at its post, its eyes over it. (Or this scene would prove nothing.)
  expect(at(0.5)).toEqual({ kneels: true, most: 0, alive: 100 });
  const deeper = at(1.3);
  expect(deeper.kneels).toBe(false);
  expect(deeper.most).toBeLessThan(1);
});
