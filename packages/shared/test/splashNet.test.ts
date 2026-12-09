import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_DEATHMATCH_RULES, SMALL_SPLASH_MERGE, initPhysics, smallSplash, type GameEvent, type MapDocument, type ProjectileSpec } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { CORE_WEAPONS } from '../src/content/weapons.generated.ts';
import { makeMap } from './helpers.ts';

/**
 * The match sends a stream's small splashes merged (shared sim/smallSplash.ts, Match.explode; docs/LOOK.md "Small
 * splashes"): one `explode` event per shooter stands for the splashes within 120 ms and 1.2 m of it, the ones the client
 * draws. Every splash still hurts, burns and slows; blasts are each sent; the bots still hear the stream.
 */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

function yard(): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 });
  return makeMap(tiles, [[4, 0, 4], [12, 0, 12]]);
}

interface Internals {
  explode(p: { spec: ProjectileSpec; owner: number; weapon: string; pos: { x: number; y: number; z: number }; vel: { x: number; y: number; z: number } }, at: { x: number; y: number; z: number }): void;
  noises: { pos: { x: number; y: number; z: number }; tick: number; by: number }[];
}

function ready(opts: { splashNet?: boolean } = {}): { match: Match; me: Combatant; them: Combatant; land: (weapon: string, at: { x: number; y: number; z: number }, alt?: boolean) => void } {
  const match = new Match(yard(), { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0 }, 3, opts);
  const me = match.addHuman('me')!;
  const them = match.addHuman('them')!;
  for (let i = 0; i < 5; i++) match.step();
  const land = (weapon: string, at: { x: number; y: number; z: number }, alt = false) => {
    const def = CORE_WEAPONS[weapon]!;
    const spec = (alt ? def.alt!.projectile : def.projectile)!;
    (match as unknown as Internals).explode({ spec, owner: me.slot, weapon, pos: { ...at }, vel: { x: 0, y: 0, z: 0 } }, at);
  };
  return { match, me, them, land };
}

/** Runs `ticks` ticks, landing `each(t)` before each, and returns the explode events sent. */
function run(match: Match, ticks: number, each: (t: number) => void): Extract<GameEvent, { e: 'explode' }>[] {
  const out: Extract<GameEvent, { e: 'explode' }>[] = [];
  for (let t = 0; t < ticks; t++) {
    each(t);
    for (const ev of match.step()) if (ev.e === 'explode') out.push(ev);
  }
  return out;
}

describe('a stream\'s small splashes on the wire', () => {
  it('are the same splashes the client draws as small (flamethrower and goo gun yes, rockets no)', () => {
    const lookup = (id: string) => CORE_WEAPONS[id];
    expect(smallSplash('core.flamethrower', CORE_WEAPONS['core.flamethrower']!.projectile!.splashRadius, lookup)).toBe(true);
    expect(smallSplash('core.goo_gun', CORE_WEAPONS['core.goo_gun']!.projectile!.splashRadius, lookup)).toBe(true);
    expect(smallSplash('core.launcher', CORE_WEAPONS['core.launcher']!.projectile!.splashRadius, lookup)).toBe(false);
  });

  it('a flamethrower held on a spot: its puffs within 120 ms go out as one event, every puff still hurting', () => {
    const { match, them, land } = ready();
    const spot = { x: them.move.pos.x, y: them.move.pos.y + 0.9, z: them.move.pos.z };
    them.health = 100;
    // A puff every 3 ticks (20 a second), wobbling a few centimetres: ticks 0, 3 and 6 are within 120 ms (7.2 ticks).
    const sent = run(match, 7, (t) => {
      if (t % 3 === 0) land('core.flamethrower', { x: spot.x + t * 0.02, y: spot.y, z: spot.z });
    });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.w).toBe('core.flamethrower');
    expect(sent[0]!.p[0]).toBeCloseTo(spot.x, 5);
    expect(them.health).toBeLessThan(100);
    // The same three puffs sent one by one hurt exactly as much.
    const one = ready({ splashNet: false });
    const spot2 = { x: one.them.move.pos.x, y: one.them.move.pos.y + 0.9, z: one.them.move.pos.z };
    one.them.health = 100;
    const all = run(one.match, 7, (t) => {
      if (t % 3 === 0) one.land('core.flamethrower', { x: spot2.x + t * 0.02, y: spot2.y, z: spot2.z });
    });
    expect(all).toHaveLength(3);
    expect(them.health).toBe(one.them.health);
  });

  it('held for a second: about 7 events instead of 20; swept past 1.2 m, each new spot is sent', () => {
    const held = ready();
    const at = { x: 6, y: 1, z: 6 };
    const heldSent = run(held.match, 60, (t) => {
      if (t % 3 === 0) held.land('core.flamethrower', at);
    });
    expect(heldSent.length).toBeGreaterThanOrEqual(6);
    expect(heldSent.length).toBeLessThanOrEqual(7);
    // Never two within 120 ms for one shooter.
    expect(held.match.splashThin.merged).toBe(20 - heldSent.length);
    const swept = ready();
    const sweptSent = run(swept.match, 12, (t) => {
      if (t % 3 === 0) swept.land('core.flamethrower', { x: 2 + t * 0.5, y: 1, z: 6 });
    });
    // 1.5 m apart each: every one is its own spot.
    expect(sweptSent).toHaveLength(4);
  });

  it('a goo gun\'s blobs merge the same way; another weapon of the same shooter is its own', () => {
    const { match, land } = ready();
    const at = { x: 6, y: 1, z: 6 };
    const sent = run(match, 6, (t) => {
      if (t === 0 || t === 2) land('core.goo_gun', at);
      if (t === 4) land('core.flamethrower', at);
    });
    expect(sent.map((e) => e.w)).toEqual(['core.goo_gun', 'core.flamethrower']);
  });

  it('real blasts are never merged', () => {
    const { match, land } = ready();
    const at = { x: 6, y: 1, z: 6 };
    const sent = run(match, 4, () => land('core.launcher', at));
    expect(sent).toHaveLength(4);
  });

  it('every splash sent with `splashNet: false` (?perfoff=splashnet)', () => {
    const { match, land } = ready({ splashNet: false });
    const sent = run(match, 7, (t) => {
      if (t % 3 === 0) land('core.flamethrower', { x: 6, y: 1, z: 6 });
    });
    expect(sent).toHaveLength(3);
  });

  it('the bots still hear a stream: a noise by its shooter is never older than the merge window', () => {
    const { match, me, land } = ready();
    const internals = match as unknown as Internals;
    for (let t = 0; t < 90; t++) {
      if (t % 3 === 0) land('core.flamethrower', { x: 6, y: 1, z: 6 });
      match.step();
      if (t < 1) continue;
      const newest = Math.max(...internals.noises.filter((n) => n.by === me.slot).map((n) => n.tick));
      expect(match.tick - newest).toBeLessThanOrEqual(Math.ceil((SMALL_SPLASH_MERGE.ms / 1000) * 60) + 3);
    }
  });
});
