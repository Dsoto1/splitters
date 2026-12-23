/**
 * A burst in your own prediction (STORMVOLT-BURST, 2026-12-23): every round of it on the tick the match fires it. The
 * Stormvolt Blaster has no magazine, it runs on heat, and its burst ended after the first bolt on its owner's page: one
 * flash, one sound and one kick for three bolts.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, BUTTON_RELOAD, CORE_WEAPONS, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, WEAPONS_BY_SLOT, initPhysics, weaponCode, type PlayerInput } from '@tiletrigger/shared';
import { Match, initNavigation, type Combatant } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalPlayer } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

interface Run {
  ticks: number;
  buttons: (t: number) => number;
  /** Heat to start with (0..1). */
  heat?: number;
  mag?: number;
  /** What happens to the player before the match's tick. */
  before?: (me: Combatant, t: number) => void;
  /** The match's word comes this many ticks late. */
  lag?: number;
}

/** The gun fired by your prediction beside the real match: the ticks of each round, by both. */
function fire(id: string, run: Run) {
  const def = CORE_WEAPONS[id]!;
  const match = new Match(makeMap([{ id: 'p', tile: 'core.platform', x: 0, y: 0, z: 0, rotation: 0 as const }], [[0, 0, 0]]), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  const me = match.addHuman('me')!;
  match.step();
  const w = { def, mag: run.mag ?? def.magazine, reserve: def.reserveMax, alt: 0, heat: run.heat ?? 0 };
  me.weapons.set(weaponCode(def), w);
  me.current = weaponCode(def);
  me.raiseTicks = 0;
  match.step();
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  const word = () => ({ snap: structuredClone(match.playerSnapshots()[0]!), seq: me.lastSeq, own: structuredClone(match.privateState(me.slot)) });
  const words = [word()];
  const take = () => {
    const k = words.shift()!;
    local.reconcile(k.snap, k.seq, k.own);
  };
  take();
  const yours: number[] = [];
  const theirs: number[] = [];
  for (let t = 0; t < run.ticks; t++) {
    run.before?.(me, t);
    const { input, shot } = local.tick({ forward: 0, right: 0, buttons: run.buttons(t) }, 0, 0.6, 0, 0);
    if (shot) yours.push(t);
    match.queueInputs(me.slot, [input as PlayerInput]);
    for (const e of match.step()) if (e.e === 'shot' && e.s === me.slot) theirs.push(t);
    words.push(word());
    if (words.length > (run.lag ?? 0)) take();
  }
  match.destroy();
  return { yours, theirs, spray: (local as unknown as { gun: { spray: number } }).gun.spray, theirSpray: me.gun.spray, overheated: !!(w as { overheated?: boolean }).overheated };
}

const press = (t: number) => (t < 2 ? BUTTON_FIRE : 0);

describe('a burst on your own page', () => {
  for (const lag of [0, 6, 12])
    it(`the Stormvolt: all three bolts, when the match launches them, with the same spray (the word ${lag} ticks late)`, () => {
      const r = fire('core.stormvolt', { ticks: 40, buttons: press, lag });
      expect(r.theirs).toEqual([0, 4, 8]);
      expect(r.yours).toEqual(r.theirs);
      if (!lag) expect(r.spray).toBeCloseTo(r.theirSpray, 5);
    });

  it('burst after burst till it is full of heat: the same bolts, stopped at the same one in the middle of a burst, and not again until it has cooled', () => {
    let cut = 0;
    for (const heat of [0, 0.02, 0.04, 0.8, 0.9, 0.96]) {
      const r = fire('core.stormvolt', { ticks: 1100, buttons: (t) => (t % 4 < 2 ? BUTTON_FIRE : 0), heat });
      expect(r.yours, `from ${heat}`).toEqual(r.theirs);
      // (It did overheat: a gap of the whole cooling, after a burst cut short or not.)
      const gap = r.theirs.findIndex((t, i) => i > 0 && t - r.theirs[i - 1]! > 100);
      expect(gap, `from ${heat}`).toBeGreaterThan(0);
      if (gap % 3) cut++;
    }
    expect(cut).toBeGreaterThan(0);
  });

  it('frozen, or a reload begun, in the middle of a burst: it ends there, as before', () => {
    for (const id of ['core.stormvolt', 'core.burst_rifle']) {
      const r = fire(id, { ticks: 60, buttons: press, before: (me, t) => void (t >= 3 && t < 30 && (me.frozenTicks = 5)) });
      expect(r.theirs, id).toEqual([0]);
      expect(r.yours, id).toEqual([0]);
    }
    const r = fire('core.burst_rifle', { ticks: 60, buttons: (t) => press(t) | (t === 6 ? BUTTON_RELOAD : 0) });
    expect(r.theirs).toEqual([0, 4]);
    expect(r.yours).toEqual([0, 4]);
  });

  it('the Burst Rifle and the Twin-Shot Rifle: shot for shot as before, to the last round too', () => {
    expect(fire('core.burst_rifle', { ticks: 40, buttons: press, lag: 6 })).toMatchObject({ yours: [0, 4, 8], theirs: [0, 4, 8] });
    expect(fire('core.twin_rifle', { ticks: 40, buttons: press, lag: 6 })).toMatchObject({ yours: [0, 3], theirs: [0, 3] });
    expect(fire('core.burst_rifle', { ticks: 30, buttons: press, mag: 2 })).toMatchObject({ yours: [0, 4], theirs: [0, 4] });
  });

  it('no gun on a mount has a burst (one that got it would have to spend its seat\'s shells for every round: prediction.ts, as Match.spendRound does)', () => {
    const slots = new Set(WEAPONS_BY_SLOT.map((w) => w.id));
    expect(Object.values(CORE_WEAPONS).filter((w) => !slots.has(w.id) && w.burst).map((w) => w.id)).toEqual([]);
    expect(WEAPONS_BY_SLOT.filter((w) => w.burst).map((w) => w.id).sort()).toEqual(['core.burst_rifle', 'core.stormvolt', 'core.twin_rifle']);
  });
});
