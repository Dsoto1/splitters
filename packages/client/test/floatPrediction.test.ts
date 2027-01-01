/**
 * A Gravity Inverter's float (docs/weapons/2026-12-14-group1-plan.md, section 4): the prediction lifts you as the host
 * does, from the snapshot's `fl`, under latency, with jump and sprint held (both masked). The match's own rules are in
 * shared/test/mechanics.test.ts.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_JUMP, BUTTON_SPRINT, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, THROWABLE_DEFS, initPhysics, type MapDocument, type PlayerInput, type PlayerSnapshot, type PrivateState } from '@tiletrigger/shared';
import { Match, initNavigation, type Combatant } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalPlayer } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

function deck(): MapDocument {
  const tiles = [];
  for (let x = -1; x <= 13; x++) for (let y = -1; y <= 1; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 0]]);
}

describe('a Gravity Inverter in prediction', () => {
  it('floats you as the host does, up and down again, under latency', () => {
    const match = new Match(deck(), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
    const me = match.addHuman('me')!;
    const foe = match.addHuman('foe')!;
    match.step();
    me.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    match.step();
    const local = new LocalPlayer(new PhysicsWorld(match.geometry));
    const snap = () => match.playerSnapshots().find((p) => p.s === me.slot)!;
    local.reconcile(snap(), me.lastSeq, match.privateState(me.slot));
    const lag = 4;
    const up: { at: number; input: PlayerInput }[] = [];
    const down: { at: number; snap: PlayerSnapshot; ack: number; priv: PrivateState | undefined }[] = [];
    let top = 0;
    // Where the prediction has you after each input (the last word on it, once every snapshot before it is in), and
    // where the host put you for it.
    const predicted = new Map<number, number>();
    const host = new Map<number, number>();
    for (let t = 0; t < 5 * 60; t++) {
      // Lifted half a second in (as a mine under them would: Match.lift).
      if (t === 30) {
        me.shieldUntil = 0;
        (match as unknown as { lift(p: unknown, by: Combatant): void }).lift({ owner: foe.slot, by: foe, side: foe.faction, spec: THROWABLE_DEFS.inverter.projectile, pos: { ...me.move.pos } }, foe);
      }
      const { input } = local.tick({ forward: 0.5, right: 0, buttons: BUTTON_JUMP | BUTTON_SPRINT }, Math.PI / 2, 0, 0, 0);
      up.push({ at: t + lag, input });
      while (up.length && up[0]!.at <= t) match.queueInputs(me.slot, [up.shift()!.input as PlayerInput]);
      match.step();
      top = Math.max(top, me.move.pos.y);
      host.set(me.lastSeq, me.move.pos.y);
      down.push({ at: t + lag, snap: snap(), ack: me.lastSeq, priv: match.privateState(me.slot) });
      while (down.length && down[0]!.at <= t) {
        const d = down.shift()!;
        local.reconcile(d.snap, d.ack, d.priv);
      }
      predicted.set(input.seq, local.state.pos.y);
    }
    expect(top).toBeGreaterThan(3.5);
    // Every input the host has played: the prediction had you where the host did (inputs with the float running
    // included; the first few after it started were predicted without it, and are put right by the next snapshot).
    let worst = 0;
    let compared = 0;
    for (const [seq, y] of host) {
      const p = predicted.get(seq);
      if (p === undefined || seq < 45) continue;
      worst = Math.max(worst, Math.abs(p - y));
      compared++;
    }
    expect(compared).toBeGreaterThan(200);
    expect(worst).toBeLessThan(0.01);
    match.destroy();
  });
});
