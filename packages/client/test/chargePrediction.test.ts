/**
 * Charge on release on the client (the Hyper Lumen Rifle X; docs/weapons/2026-12-14-group1-plan.md): the prediction
 * charges while the trigger is held and fires when it is let go, on the same tick as the host, with the same charge
 * (the host's shot event `c`). The match's own rules are in shared/test/mechanics.test.ts.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, getWeapon, initPhysics, weaponCode, type MapDocument, type PlayerInput } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalPlayer } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const EAST = Math.PI / 2;

function deck(): MapDocument {
  const tiles = [];
  for (let x = -1; x <= 13; x++) for (let y = -1; y <= 1; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 0]]);
}

describe('a charge weapon in prediction', () => {
  it('charges while held and fires on release, on the tick the host does, with its charge', () => {
    const match = new Match(deck(), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
    const me = match.addHuman('me')!;
    match.step();
    me.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    const def = getWeapon('core.lumen');
    me.weapons.set(weaponCode(def), { def, mag: 0, reserve: 0, alt: 0, heat: 0 });
    me.current = weaponCode(def);
    me.raiseTicks = 0;
    match.step();
    const local = new LocalPlayer(new PhysicsWorld(match.geometry));
    const snap = () => match.playerSnapshots().find((p) => p.s === me.slot)!;
    local.reconcile(snap(), me.lastSeq, match.privateState(me.slot));
    const host: { t: number; c: number | undefined }[] = [];
    const predicted: { t: number; c: number | undefined }[] = [];
    const charges: (number | null)[] = [];
    // Hold 20 ticks, let go; hold 90 (past a full charge), let go.
    const plan = [...Array(20).fill(1), 0, 0, ...Array(30).fill(0), ...Array(90).fill(1), 0, 0];
    plan.forEach((down, t) => {
      const { input, shot } = local.tick({ forward: 0, right: 0, buttons: down ? BUTTON_FIRE : 0 }, EAST, 0, 0, 0);
      charges.push(local.chargeNow);
      if (shot) predicted.push({ t, c: shot.charge });
      match.queueInputs(me.slot, [input as PlayerInput]);
      for (const e of match.step()) if (e.e === 'shot' && e.s === me.slot) host.push({ t, c: e.c });
      local.reconcile(snap(), me.lastSeq, match.privateState(me.slot));
    });
    expect(host.map((s) => s.t)).toEqual([20, 142]);
    expect(predicted.map((s) => s.t)).toEqual(host.map((s) => s.t));
    expect(predicted[0]!.c).toBeCloseTo(host[0]!.c!, 2);
    expect(host[1]!.c).toBe(1);
    expect(predicted[1]!.c).toBe(1);
    expect(Math.max(...(charges.filter((c) => c !== null) as number[]))).toBe(1);
    match.destroy();
  });
});
