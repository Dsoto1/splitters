/**
 * The gun's ready tick, the same on both sides (found by fix batch 2026-12-05g): under latency your prediction and the
 * match must agree on the input each round goes off with, through reloads and switches. Before the fix, reconciling
 * moved the host's reload on by the count of unacknowledged inputs only: a reload that ended within them never
 * chambered (an empty reload then waited a fresh chamber), one they started was dropped, and the rounds they spent came
 * back, so after a reload the SMG fired two inputs late, a pistol a round more or less.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, BUTTON_RELOAD, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, getWeapon, initPhysics, weaponCode, type GameEvent, type PlayerInput, type PlayerSnapshot, type PrivateState } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalPlayer } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

function run(ids: string[], o: { lag: number; ticks: number; buttons: (t: number) => number; weapon?: (t: number) => string | null; mag?: number }) {
  const tiles = [];
  for (let x = -2; x <= 4; x++) for (let y = -2; y <= 2; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  const match = new Match(makeMap(tiles, [[0, 0, 0]]), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  const me = match.addHuman('me')!;
  match.step();
  me.move = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
  for (const id of ids) {
    const def = getWeapon(id);
    me.weapons.set(weaponCode(def), { def, mag: o.mag ?? def.magazine, reserve: def.reserveMax, alt: 0 });
  }
  me.current = weaponCode(getWeapon(ids[0]!));
  me.raiseTicks = 0;
  match.step();
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  const snap = () => match.playerSnapshots().find((p) => p.s === me.slot)!;
  local.reconcile(snap(), me.lastSeq, match.privateState(me.slot));
  const up: { at: number; input: PlayerInput }[] = [];
  const down: { at: number; snap: PlayerSnapshot; ack: number; priv: PrivateState | undefined }[] = [];
  const predicted: number[] = [];
  const fired: number[] = [];
  for (let t = 0; t < o.ticks; t++) {
    const w = o.weapon?.(t);
    const { input, shot } = local.tick({ forward: 0, right: 0, buttons: o.buttons(t) }, Math.PI / 2, 0, w ? weaponCode(getWeapon(w)) : 0, 0);
    if (shot) predicted.push(shot.seq!);
    up.push({ at: t + o.lag, input });
    while (up.length && up[0]!.at <= t) match.queueInputs(me.slot, [up.shift()!.input]);
    for (const e of match.step() as GameEvent[]) if (e.e === 'shot' && e.s === me.slot) fired.push(e.q!);
    down.push({ at: t + o.lag, snap: snap(), ack: me.lastSeq, priv: match.privateState(me.slot) });
    while (down.length && down[0]!.at <= t) {
      const d = down.shift()!;
      local.reconcile(d.snap, d.ack, d.priv);
    }
  }
  match.destroy();
  const last = Math.max(...fired, 0);
  return { predicted: predicted.filter((q) => q <= last), fired };
}

describe('prediction and match agree on the input each round goes off with', () => {
  for (const id of ['core.smg', 'core.rifle', 'core.pistol', 'core.shotgun', 'core.revolver']) for (const lag of [0, 1, 3, 6]) {
    it(`${id}, ${lag} ticks of lag: through a reload (R, and an empty magazine)`, () => {
      const r = run([id], { lag, ticks: 400, buttons: (t) => (t % 7 < 5 ? BUTTON_FIRE : 0) | (t === 3 ? BUTTON_RELOAD : 0), mag: 5 });
      expect(r.predicted).toEqual(r.fired);
    });
    it(`${id}, ${lag} ticks of lag: switching to the pistol and back`, () => {
      const r = run([id, 'core.pistol'], { lag, ticks: 300, buttons: (t) => (t % 3 < 2 ? BUTTON_FIRE : 0), weapon: (t) => (t % 60 === 10 ? 'core.pistol' : t % 60 === 40 ? id : null) });
      expect(r.predicted).toEqual(r.fired);
    });
  }
});
