/**
 * Charges that come back by themselves (the Repulsion Cannon's `recharge`; docs/weapons/2026-12-14-group1-plan.md):
 * the prediction fires the blasts the host does, its rounds following the host's as they come back. The match's own
 * rules are in shared/test/mechanics.test.ts.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, getWeapon, initPhysics, weaponCode, type MapDocument, type PlayerInput, type PlayerSnapshot, type PrivateState } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalPlayer } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

function deck(): MapDocument {
  const tiles = [];
  for (let x = -1; x <= 13; x++) for (let y = -1; y <= 1; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 0]]);
}

describe('a recharging weapon in prediction', () => {
  it('fires the blasts the host does as its charges come back, under latency', () => {
    const match = new Match(deck(), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
    const me = match.addHuman('me')!;
    match.step();
    me.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    const def = getWeapon('core.repulsion');
    me.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: 0, alt: 0 });
    me.current = weaponCode(def);
    me.raiseTicks = 0;
    match.step();
    const local = new LocalPlayer(new PhysicsWorld(match.geometry));
    const snap = () => match.playerSnapshots().find((p) => p.s === me.slot)!;
    local.reconcile(snap(), me.lastSeq, match.privateState(me.slot));
    const lag = 4;
    const up: { at: number; input: PlayerInput }[] = [];
    const down: { at: number; snap: PlayerSnapshot; ack: number; priv: PrivateState | undefined }[] = [];
    let host = 0;
    let predicted = 0;
    // Trigger held for 14 s: three blasts, then one every 4 s.
    for (let t = 0; t < 14 * 60; t++) {
      const { input, shot } = local.tick({ forward: 0, right: 0, buttons: BUTTON_FIRE }, Math.PI / 2, 0, 0, 0);
      if (shot) predicted++;
      up.push({ at: t + lag, input });
      while (up.length && up[0]!.at <= t) match.queueInputs(me.slot, [up.shift()!.input as PlayerInput]);
      for (const e of match.step()) if (e.e === 'wave' && e.s === me.slot) host++;
      down.push({ at: t + lag, snap: snap(), ack: me.lastSeq, priv: match.privateState(me.slot) });
      while (down.length && down[0]!.at <= t) {
        const d = down.shift()!;
        local.reconcile(d.snap, d.ack, d.priv);
      }
    }
    expect(host).toBeGreaterThanOrEqual(5);
    expect(predicted).toBe(host);
    match.destroy();
  });
});
