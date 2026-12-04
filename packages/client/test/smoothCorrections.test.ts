import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PhysicsWorld, initPhysics, loadMap, type PlayerSnapshot } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { LocalPlayer, SMOOTH_EASE_MS, SMOOTH_MAX_M, SMOOTH_MIN_M, smoothable } from '../src/game/prediction.ts';

const arenaPath = fileURLToPath(new URL('../../../maps/phase0_arena.json', import.meta.url));

beforeAll(async () => {
  await Promise.all([initPhysics(), initNavigation()]);
});

/**
 * Smooth small prediction corrections (owner, 2026-12-04; game/prediction.ts SMOOTH_MAX_M): a small correction while
 * alive on foot is drawn eased from where you were over SMOOTH_EASE_MS; the true position (aim, shots, the sim) moves
 * at once; big corrections, respawns, ladders, ziplines and vehicles snap.
 */
describe('small prediction corrections', () => {
  const setup = () => {
    const loaded = loadMap(readFileSync(arenaPath, 'utf8'));
    if (!loaded.ok) throw new Error('arena invalid');
    const match = new Match(loaded.map, undefined, 5);
    const me = match.addHuman('me')!;
    match.step();
    const local = new LocalPlayer(new PhysicsWorld(match.geometry));
    const snap = () => match.playerSnapshots().find((p) => p.s === me.slot)!;
    local.reconcile(snap(), 0, match.privateState(me.slot));
    local.reconcile(snap(), 0, match.privateState(me.slot));
    expect(local.alive).toBe(true);
    const moved = (dx: number, extra: Partial<PlayerSnapshot> = {}): PlayerSnapshot => {
      const s = snap();
      return { ...s, p: [s.p[0] + dx, s.p[1], s.p[2]], ...extra };
    };
    return { match, me, local, snap, moved };
  };

  it('eases a small one from where you were drawn, the true position at once', () => {
    const { match, me, local, moved } = setup();
    const was = { ...local.state.pos };
    const host = moved(0.3);
    local.reconcile(host, 0, match.privateState(me.slot));
    const p0 = performance.now();
    expect(local.smoothed).toBe(1);
    // The truth (and your eye: aim and shots) is the host's at once.
    expect(local.state.pos.x).toBeCloseTo(host.p[0], 5);
    expect(local.eye.x).toBeCloseTo(host.p[0], 5);
    // Drawn: from where you were, to the host's place over SMOOTH_EASE_MS.
    const start = local.renderPos(1, p0);
    expect(Math.abs(start.x - was.x)).toBeLessThan(0.05);
    const mid = local.renderPos(1, p0 + SMOOTH_EASE_MS / 2);
    expect(mid.x).toBeGreaterThan(start.x + 0.05);
    expect(mid.x).toBeLessThan(host.p[0] - 0.05);
    const end = local.renderPos(1, p0 + SMOOTH_EASE_MS + 1);
    expect(end.x).toBeCloseTo(host.p[0], 6);
    expect(local.drawnOffset(p0 + SMOOTH_EASE_MS + 1)).toBe(0);
    match.destroy();
  });

  it('snaps a big one, a respawn, and ends an ease under way', () => {
    const { match, me, local, snap, moved } = setup();
    local.reconcile(moved(0.2), 0, match.privateState(me.slot));
    expect(local.drawnOffset()).toBeGreaterThan(0.1);
    const far = moved(SMOOTH_MAX_M + 1);
    local.reconcile(far, 0, match.privateState(me.slot));
    expect(local.smoothed).toBe(1);
    expect(local.drawnOffset()).toBe(0);
    expect(local.renderPos(1).x).toBeCloseTo(far.p[0], 6);
    // Dead, then back a step away: a respawn snaps.
    local.reconcile({ ...snap(), alive: 0 }, 0, match.privateState(me.slot));
    local.reconcile(moved(0.3), 0, match.privateState(me.slot));
    expect(local.smoothed).toBe(1);
    expect(local.drawnOffset()).toBe(0);
    match.destroy();
  });

  it('takes a correction too small to see at once, and leaves an ease under way alone', () => {
    const { match, me, local, moved } = setup();
    const tiny = moved(SMOOTH_MIN_M / 2);
    local.reconcile(tiny, 0, match.privateState(me.slot));
    expect(local.smoothed).toBe(0);
    expect(local.renderPos(1).x).toBeCloseTo(tiny.p[0], 6);
    local.reconcile(moved(0.3), 0, match.privateState(me.slot));
    const off = local.drawnOffset();
    expect(off).toBeGreaterThan(0.2);
    // A steady train of tiny ones (standing pinned) doesn't restart or grow the ease.
    local.reconcile(moved(0.31), 0, match.privateState(me.slot));
    expect(local.smoothed).toBe(1);
    expect(local.drawnOffset()).toBeLessThanOrEqual(off + 1e-6);
    match.destroy();
  });

  it('only on foot: not on a ladder, a zipline, a canopy, a mount or in a vehicle', () => {
    const base = { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: true };
    const p = { alive: true, mounted: false, stopped: false, vehicle: null, state: base };
    expect(smoothable(p, base, 0.2, 0.2)).toBe(true);
    expect(smoothable(p, base, SMOOTH_MAX_M, 0.2)).toBe(false);
    expect(smoothable(p, base, 0.2, SMOOTH_MAX_M * 2)).toBe(false);
    expect(smoothable(p, { ...base, climb: true }, 0.2, 0.2)).toBe(false);
    expect(smoothable({ ...p, state: { ...base, zip: 0 } }, base, 0.2, 0.2)).toBe(false);
    expect(smoothable(p, { ...base, chute: 1 }, 0.2, 0.2)).toBe(false);
    expect(smoothable({ ...p, mounted: true }, base, 0.2, 0.2)).toBe(false);
    expect(smoothable({ ...p, vehicle: {} }, base, 0.2, 0.2)).toBe(false);
    expect(smoothable({ ...p, stopped: true }, base, 0.2, 0.2)).toBe(false);
    expect(smoothable({ ...p, alive: false }, base, 0.2, 0.2)).toBe(false);
  });
});
