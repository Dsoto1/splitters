/**
 * No dropped clicks (owner, 2026-12-11; GUNPLAY_SPEC §36, "A press kept while the gun cycles"): a press of a
 * semi-automatic or burst trigger made while the gun is still cycling, up to 8 ticks (133 ms) before it is ready, fires
 * the moment it is ready, held or not; one press, one round. The match and your prediction run the same step
 * (gunplay.ts triggerBuffer), so they fire on the same input.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, TICK_RATE, TRIGGER_BUFFER_TICKS, getWeapon, initPhysics, triggerBuffer, weaponCode, type GameEvent, type PlayerInput, type PlayerSnapshot, type PrivateState } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalPlayer } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** One player, the guns in `ids` (the first in hand), the trigger by `buttons(t)`; `lag` ticks each way. */
function run(ids: string[], o: { lag?: number; ticks: number; buttons: (t: number) => number; weapon?: (t: number) => string | null; mode?: number }) {
  const lag = o.lag ?? 0;
  const tiles = [];
  for (let x = -2; x <= 4; x++) for (let y = -2; y <= 2; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  const match = new Match(makeMap(tiles, [[0, 0, 0]]), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  const me = match.addHuman('me')!;
  match.step();
  me.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
  for (const id of ids) {
    const def = getWeapon(id);
    // (Rounds for the whole run: these tests are about the trigger, not the reload.)
    me.weapons.set(weaponCode(def), { def, mag: 10_000, reserve: def.reserveMax, alt: 0 });
  }
  me.current = weaponCode(getWeapon(ids[0]!));
  me.raiseTicks = 0;
  match.step();
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  const snap = () => match.playerSnapshots().find((p) => p.s === me.slot)!;
  local.reconcile(snap(), me.lastSeq, match.privateState(me.slot));
  if (o.mode) for (let i = 0; i < o.mode; i++) local.cycleFireMode();
  const up: { at: number; input: PlayerInput }[] = [];
  const down: { at: number; snap: PlayerSnapshot; ack: number; priv: PrivateState | undefined }[] = [];
  /** The input (its seq) each predicted round and each of the match's went off with, and the run's tick of each. */
  const predicted: number[] = [];
  const fired: number[] = [];
  const seqTick = new Map<number, number>();
  for (let t = 0; t < o.ticks; t++) {
    const w = o.weapon?.(t);
    const { input, shot } = local.tick({ forward: 0, right: 0, buttons: o.buttons(t) }, Math.PI / 2, 0, w ? weaponCode(getWeapon(w)) : 0, 0);
    seqTick.set(input.seq, t);
    if (shot) predicted.push(shot.seq!);
    up.push({ at: t + lag, input });
    while (up.length && up[0]!.at <= t) match.queueInputs(me.slot, [up.shift()!.input]);
    for (const e of match.step() as GameEvent[]) if (e.e === 'shot' && e.s === me.slot) fired.push(e.q!);
    down.push({ at: t + lag, snap: snap(), ack: me.lastSeq, priv: match.privateState(me.slot) });
    while (down.length && down[0]!.at <= t) {
      const d = down.shift()!;
      local.reconcile(d.snap, d.ack, d.priv);
    }
  }
  match.destroy();
  const last = Math.max(...fired, 0);
  return { predicted: predicted.filter((q) => q <= last), fired, at: fired.map((q) => seqTick.get(q)!) };
}

const PISTOL = getWeapon('core.pistol');
const CYCLE = PISTOL.fireIntervalTicks;
/** A press of `len` ticks starting at each of `starts`. */
const presses = (starts: number[], len: number) => (t: number) => (starts.some((s) => t >= s && t < s + len) ? BUTTON_FIRE : 0);

describe('the kept press (gunplay.ts triggerBuffer)', () => {
  it('keeps a fresh press on a cycling gun for 8 inputs after the one it came with, and nothing else', () => {
    expect(TRIGGER_BUFFER_TICKS).toBe(8);
    let left = triggerBuffer(0, true, true, true);
    for (let k = 1; k <= 8; k++) {
      left = triggerBuffer(left, false, true, true);
      expect(left, `input ${k} after the press`).toBeGreaterThan(0);
    }
    expect(triggerBuffer(left, false, true, true)).toBe(0);
    // Not a held trigger (no fresh press), not a gun that is ready (it fires at once instead), not an automatic.
    expect(triggerBuffer(0, false, true, true)).toBe(0);
    expect(triggerBuffer(0, true, true, false)).toBe(0);
    expect(triggerBuffer(0, true, false, true)).toBe(0);
    // A gun that stops taking it (a switch, a sprint's exit: not up) forgets the press.
    expect(triggerBuffer(5, false, false, true)).toBe(0);
  });
});

describe('no dropped clicks: a press while a semi-automatic cycles', () => {
  it('the Pistol is semi-automatic and cycles slower than the 133 ms kept', () => {
    expect(PISTOL.fireMode).toBe('semi');
    expect(CYCLE).toBeGreaterThan(TRIGGER_BUFFER_TICKS);
  });

  it('a click that comes and goes within 8 ticks of ready fires the moment the gun is ready', () => {
    for (const early of [1, 3, 8]) {
      // A first round at tick 5; a second, 2-tick click `early` ticks before the gun is ready again.
      const r = run(['core.pistol'], { ticks: 80, buttons: (t) => (t === 5 || (t >= 5 + CYCLE - early && t < 5 + CYCLE - early + Math.min(2, early)) ? BUTTON_FIRE : 0) });
      expect(r.at, `${early} ticks early`).toEqual([5, 5 + CYCLE]);
      expect(r.predicted).toEqual(r.fired);
    }
  });

  it('a click earlier than that is still dropped (a stray click long before ready fires nothing later)', () => {
    const r = run(['core.pistol'], { ticks: 80, buttons: presses([5, 5 + CYCLE - 9], 2) });
    expect(r.at).toEqual([5]);
    expect(r.predicted).toEqual(r.fired);
  });

  it('one press, one round: two clicks inside one cooldown fire once, and holding never fires a second', () => {
    const twice = run(['core.pistol'], { ticks: 80, buttons: presses([5, 5 + CYCLE - 7, 5 + CYCLE - 3], 2) });
    expect(twice.at).toEqual([5, 5 + CYCLE]);
    // Pressed during the cooldown and held for a second: the kept press and the held trigger are one round.
    const held = run(['core.pistol'], { ticks: 120, buttons: presses([5], 2) });
    const heldOn = run(['core.pistol'], { ticks: 120, buttons: (t) => ((t >= 5 && t < 7) || (t >= 5 + CYCLE - 4 && t < 100) ? BUTTON_FIRE : 0) });
    expect(held.at).toEqual([5]);
    expect(heldOn.at).toEqual([5, 5 + CYCLE]);
    // Held from the start: a semi-automatic fires once.
    expect(run(['core.pistol'], { ticks: 120, buttons: (t) => (t >= 5 ? BUTTON_FIRE : 0) }).at).toEqual([5]);
  });

  it('an automatic is untouched: a tap inside its cooldown fires nothing later', () => {
    const smg = getWeapon('core.smg');
    expect(smg.fireMode ?? 'auto').toBe('auto');
    const r = run(['core.smg'], { ticks: 60, buttons: presses([5, 5 + smg.fireIntervalTicks - 2], 1) });
    expect(r.at).toEqual([5]);
  });

  it('a kept press does not follow you to another gun', () => {
    // Fire the Pistol, click again 3 ticks before it is ready and switch to the Heavy Revolver on that tick.
    const at = 5 + CYCLE - 3;
    const r = run(['core.pistol', 'core.revolver'], { ticks: 120, buttons: presses([5, at], 2), weapon: (t) => (t === at ? 'core.revolver' : null) });
    expect(r.at).toEqual([5]);
    expect(r.predicted).toEqual(r.fired);
  });

  it('a burst trigger: a click during the burst or its cooldown starts the next burst when ready', () => {
    const br = getWeapon('core.burst_rifle');
    expect(br.fireMode).toBe('burst');
    const n = br.burst!.count;
    const r = run(['core.burst_rifle'], { ticks: 120, buttons: presses([5, 5 + br.fireIntervalTicks - 4], 2) });
    expect(r.fired).toHaveLength(n * 2);
    expect(r.at[0]).toBe(5);
    expect(r.at[n]).toBe(5 + br.fireIntervalTicks);
    expect(r.predicted).toEqual(r.fired);
  });

  /** Mashing: `rate` clicks a second, each held `holdMs`, for `seconds` (the review's model, G1). */
  const mash = (rate: number, holdMs: number) => (t: number) => {
    const period = TICK_RATE / rate;
    const k = Math.floor(t / period);
    return t - k * period < (holdMs / 1000) * TICK_RATE ? BUTTON_FIRE : 0;
  };

  it('mashing the Pistol at 8 clicks a second with 50 ms presses: all 60 rounds the gun can fire in 10 s, where 41 left before', () => {
    expect(TICK_RATE).toBe(60);
    const r = run(['core.pistol'], { ticks: 600, buttons: mash(8, 50) });
    // The gun's own best over 10 s is 60 rounds (one every 10 ticks); 80 clicks went in.
    // Before the kept press this run fired 41: every click that came and went inside the cooldown was forgotten.
    expect(r.fired.length).toBe(60);
    expect(r.predicted).toEqual(r.fired);
    // Never faster than the gun cycles.
    for (let i = 1; i < r.at.length; i++) expect(r.at[i]! - r.at[i - 1]!).toBeGreaterThanOrEqual(CYCLE);
  });

  for (const lag of [1, 3, 6]) {
    it(`prediction and match fire on the same inputs while mashing, ${lag} ticks of lag`, () => {
      for (const id of ['core.pistol', 'core.revolver', 'core.burst_rifle', 'core.marksman']) {
        const r = run([id], { lag, ticks: 400, buttons: mash(7, 50) });
        expect(r.fired.length, id).toBeGreaterThan(3);
        expect(r.predicted, id).toEqual(r.fired);
      }
      // Through a switch and back.
      const r = run(['core.pistol', 'core.revolver'], { lag, ticks: 400, buttons: mash(9, 34), weapon: (t) => (t % 90 === 30 ? 'core.revolver' : t % 90 === 75 ? 'core.pistol' : null) });
      expect(r.predicted).toEqual(r.fired);
    });
  }
});
