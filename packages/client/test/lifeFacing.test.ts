/**
 * The view names the life whose facing it has taken (PlayerInput `lf`, from PrivateState `lf`), so the match doesn't
 * take the facing of inputs made before it saw a respawn or MapMaker's Play from here (Match.applyInputs; the e2e
 * editortools flake "Shift+F5 ... facing its way" with yaw 0, pitch 0).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_DEATHMATCH_RULES, PhysicsWorld, initPhysics, type MapDocument } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalPlayer } from '../src/game/prediction.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

function deck(): MapDocument {
  const tiles = [];
  for (let x = -1; x <= 3; x++) for (let y = -1; y <= 1; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 0]]);
}

describe("the view names the life whose facing it took", () => {
  it('-1 before it has seen a life; the life once a snapshot shows it alive; the match then takes its facing', () => {
    const match = new Match(deck(), DEFAULT_DEATHMATCH_RULES);
    const me = match.addHuman('me')!;
    match.step();
    const local = new LocalPlayer(new PhysicsWorld(match.geometry));
    const sample = { forward: 0, right: 0, buttons: 0 };
    // Before any snapshot: no life seen, and the match keeps the life's own facing.
    const first = local.tick(sample, 1.25, 0.1, 0, 0).input;
    expect(first.lf).toBe(-1);
    const facing = [me.yaw, me.pitch];
    match.queueInputs(me.slot, [first]);
    match.step();
    expect([me.yaw, me.pitch]).toEqual(facing);
    // A snapshot with the player alive: the view takes the life (the session copied its facing as it showed alive).
    const snap = match.playerSnapshots().find((p) => p.s === me.slot)!;
    const priv = match.privateState(me.slot)!;
    expect(snap.alive).toBe(1);
    local.reconcile(snap, me.lastSeq, priv);
    const next = local.tick(sample, 1.25, 0.1, 0, 0).input;
    expect(next.lf).toBe(priv.lf);
    match.queueInputs(me.slot, [next]);
    match.step();
    expect([me.yaw, me.pitch]).toEqual([1.25, 0.1]);
  });
});
