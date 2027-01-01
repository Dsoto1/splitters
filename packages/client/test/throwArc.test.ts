import { afterEach, describe, expect, it } from 'vitest';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { THROWABLES, THROWABLE_DEFS, type RaycastFn, type ThrowableKind, type Vec3 } from '@tiletrigger/shared';
import { DIAMONDS, LINE_POINTS, ThrowArc, aimThrow, throwReach } from '../src/game/throwArc.ts';
import { cameraMask, drawnBy } from '../src/game/viewSeats.ts';

// What the figures are drawn on, without a page.
const pen = new Proxy({}, { get: (_, k) => (k === 'canvas' ? { width: 1, height: 1 } : () => ({ data: new Uint8ClampedArray(4) })), set: () => true });
(globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas ??= class {
  constructor(public width: number, public height: number) {}
  getContext() {
    return pen;
  }
};

/** A flat floor at 0 (or a slope along x) and a wall at x = `wall`, open past z = `open`. */
function level(slope = 0, wall = Infinity, open = Infinity): { ray: RaycastFn; asked: () => number } {
  let n = 0;
  const up = Math.hypot(1, slope);
  const ray: RaycastFn = (o, d, len) => {
    n++;
    let best: ReturnType<RaycastFn> = null;
    const fall = d.y - slope * d.x;
    const high = o.y - slope * o.x;
    if (fall < 0 && high >= 0 && -high / fall <= len) best = { dist: -high / fall, normal: { x: -slope / up, y: 1 / up, z: 0 } };
    if (d.x > 0 && o.x <= wall && !(o.z > open) && (wall - o.x) / d.x <= Math.min(len, best?.dist ?? len)) best = { dist: (wall - o.x) / d.x, normal: { x: -1, y: 0, z: 0 } };
    return best;
  };
  return { ray, asked: () => n };
}

describe('the guide for a held throw', () => {
  const engines: NullEngine[] = [];
  afterEach(() => void engines.splice(0).forEach((e) => e.dispose()));
  const FEET: Vec3 = { x: 0, y: 0, z: 0 };
  /** Along +x. */
  const EAST = Math.PI / 2;
  function hold(world = level(), seats = 1, seat = 0) {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    new FreeCamera('eye', new Vector3(0, 1.6, 0), scene);
    const throwArc = new ThrowArc(scene, seat);
    const view = { throwArc, seatCount: seats, raycastLevel: world.ray };
    const aim = (kind: ThrowableKind | null, yaw = EAST, pitch = 0.2) => {
      aimThrow(view, kind, FEET, yaw, pitch);
      return throwArc.shown;
    };
    const mesh = () => scene.getMeshByName('throwGuide')!;
    /** Corners in the level: the mesh's own place added. */
    const corners = () => {
      const p = mesh().getVerticesData('position')!;
      const kind = mesh().getVerticesData('what')!;
      return Array.from({ length: p.length / 3 }, (_, i) => ({ kind: kind[i * 4]!, x: p[i * 3]! + mesh().position.x, y: p[i * 3 + 1]! + mesh().position.y, z: p[i * 3 + 2]! + mesh().position.z }));
    };
    return { scene, throwArc, aim, mesh, corners, asked: world.asked };
  }

  it('marks a blast, a cloud and a mine by what reaches, with the radius each has', () => {
    expect(throwReach(THROWABLE_DEFS.frag.projectile)).toEqual({ radius: 4.5, mark: 'blast' });
    expect(throwReach(THROWABLE_DEFS.smoke.projectile)).toEqual({ radius: 5, mark: 'cloud' });
    // (Its trigger, not its larger blast.)
    expect(throwReach(THROWABLE_DEFS.mine.projectile)).toEqual({ radius: 2.2, mark: 'mine' });
    expect(throwReach(THROWABLE_DEFS.sandbag.projectile).radius).toBe(0);
  });

  it('shows every kind there is, as one thing to draw', () => {
    const h = hold();
    for (const kind of THROWABLES) {
      const shown = h.aim(kind)!;
      const { radius, mark } = throwReach(THROWABLE_DEFS[kind].projectile);
      expect(shown.mark, kind).toBe(radius ? mark : null);
      expect(shown.metres, kind).toBe(Math.round(Math.hypot(shown.end.x, shown.end.y, shown.end.z)));
      expect(h.corners().every((c) => Number.isFinite(c.x + c.y + c.z)), kind).toBe(true);
    }
    expect(h.scene.meshes.length).toBe(1);
  });

  it('is solid to the first bounce and dashed after it, with a diamond at each bounce apart from the next', () => {
    const h = hold();
    expect(h.aim('sticky')).toMatchObject({ dashed: false, diamonds: 0 });
    const frag = h.aim('frag')!;
    expect(frag.dashed).toBe(true);
    expect(frag.diamonds).toBeGreaterThan(0);
    expect(frag.diamonds).toBeLessThanOrEqual(DIAMONDS);
    const line = h.corners().filter((c) => c.kind === 1);
    expect(line.length).toBe(LINE_POINTS * 2);
    expect(line.at(-1)!.x).toBeCloseTo(frag.end.x, 3);
  });

  it('lays the area on a slope, and flat on the wall a sticky grenade hits', () => {
    const slope = hold(level(0.3));
    slope.aim('sticky');
    for (const c of slope.corners().filter((k) => k.kind === 0)) expect(c.y - 0.3 * c.x).toBeCloseTo(0.05 * Math.hypot(1, 0.3), 1);
    const wall = hold(level(0, 6));
    wall.aim('sticky');
    const flat = wall.corners().filter((k) => k.kind === 0);
    for (const c of flat) expect(c.x).toBeCloseTo(flat[0]!.x, 4);
    expect(Math.max(...flat.map((c) => c.y)) - Math.min(...flat.map((c) => c.y))).toBeGreaterThan(7);
  });

  it("leaves out of the area what lies over a wall's opening", () => {
    const bare = (w: ReturnType<typeof level>) => {
      const h = hold(w);
      h.aim('sticky');
      const way = h.mesh().getVerticesData('way')!;
      return h.corners().flatMap((c, i) => (c.kind === 0 && way[i * 4 + 3] ? [c.z] : []));
    };
    expect(bare(level(0, 6))).toEqual([]);
    const over = bare(level(0, 6, 1));
    expect(over.length).toBeGreaterThan(10);
    expect(Math.min(...over)).toBeGreaterThan(1);
    // (On the ground none: a ledge's edge is part of what a blast reaches.)
    expect(bare(level(0.3))).toEqual([]);
  });

  it('shows of a burst in the air what it covers of the ground, or nothing on the ground out of its reach', () => {
    const h = hold();
    const high = h.aim('frag', EAST, 1.35)!;
    if (high.end.y > 0.5 && high.end.y < 4.5) expect(high.radius).toBeCloseTo(Math.sqrt(4.5 ** 2 - high.end.y ** 2), 1);
    expect(h.aim('vortex', EAST, 1.2)!.end.y).toBeGreaterThan(0.5);
  });

  it('asks nothing of the level while hidden, and little while the throw is held still', () => {
    const h = hold();
    h.aim('frag');
    const one = h.asked();
    for (let i = 0; i < 5; i++) h.aim('frag');
    expect(h.asked()).toBe(one);
    // (Looked at again after a while: a door may have closed.)
    h.aim('frag');
    expect(h.asked()).toBeGreaterThan(one);
    const before = h.asked();
    expect(h.aim(null)).toBeNull();
    h.aim(null);
    expect(h.asked()).toBe(before);
    expect(h.mesh().isEnabled()).toBe(false);
    // Held again, the same way: shown at once.
    expect(h.aim('frag')).not.toBeNull();
  });

  it("is drawn in its own seat's view alone, and by any camera with one player", () => {
    const second = hold(level(), 2, 1);
    second.aim('frag');
    expect([0, 1].map((i) => drawnBy(second.mesh().layerMask, cameraMask(i, 2)))).toEqual([false, true]);
    const one = hold();
    one.aim('frag');
    expect(drawnBy(one.mesh().layerMask, cameraMask(0, 1))).toBe(true);
  });

  it('leaves nothing behind when its seat goes', () => {
    const h = hold();
    h.aim('frag');
    h.throwArc.dispose();
    expect(h.scene.meshes.length + h.scene.materials.length).toBe(0);
    expect(h.throwArc.shown).toBeNull();
  });
});
