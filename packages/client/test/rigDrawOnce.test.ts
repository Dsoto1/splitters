import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { MuzzleFlashRig } from '../src/game/muzzleFlash.ts';

/**
 * RIG-ONCE: the pack's muzzle flash (MuzzleFlashRig) shows each shot's pieces for 125 ms (an effect's 0.2 s at
 * SPEED 1.6). A frame longer than that (CI's software GPU, a phone or Safari under 8 FPS) skipped a shot's flash
 * altogether, as the far star skipped its 55 ms (starFlashOn). Now a shot never seen is drawn once, as it looks on a
 * 60 FPS frame after the shot, then hidden; at normal frame rates nothing changes.
 */

// Stand-in pieces (the effect's meshes and materials need the pack's settings and a GPU): what update() sets on them.
interface FakePiece {
  mesh: { on: boolean; setEnabled(v: boolean): void; isEnabled(): boolean; position: { set(): void }; rotation: { set(): void }; scaling: { set(): void; setAll(): void } };
  mat: { floats: Record<string, number>; setFloat(k: string, v: number): void };
  layer: unknown;
  delay: number;
  size: number;
  opacity: number;
}
const vec = () => ({ set() {}, setAll() {} });
function piece(layer: unknown, delay: number): FakePiece {
  const mesh = {
    on: false,
    setEnabled(v: boolean) {
      this.on = v;
    },
    isEnabled() {
      return this.on;
    },
    position: vec(),
    rotation: vec(),
    scaling: vec(),
  };
  const mat = {
    floats: {} as Record<string, number>,
    setFloat(k: string, v: number) {
      this.floats[k] = v;
    },
  };
  return { mesh, mat, layer, delay, size: 1, opacity: 1 };
}

const scene = new Scene(new NullEngine());
// An effect like every one in vfx/muzzle_flash.json: length 0.2, a glow and two front layers of life 0.2.
const layer = { type: 'front', life: 0.2, at: 0, w: 1, h: 1, mid: 0.5, scale: [1, 1], spin: false, alpha: null, size: null };
function rig(): { r: MuzzleFlashRig; pieces: FakePiece[]; fire: (opacity?: number) => number } {
  const r = new MuzzleFlashRig(scene, `rig${Math.random()}`);
  const pieces = [piece(null, 0), piece(layer, 0), piece(layer, 0.05)];
  const inner = r as unknown as { pieces: FakePiece[]; length: number; build: () => boolean; firedAt: number };
  inner.pieces = pieces;
  inner.length = 0.2;
  inner.build = () => true;
  return {
    r,
    pieces,
    fire: (opacity = 1) => {
      r.fire('fx', 1, opacity);
      return inner.firedAt;
    },
  };
}
const shown = (pieces: FakePiece[]) => pieces.map((p) => p.mesh.on);

afterEach(() => {
  MuzzleFlashRig.hold = undefined;
  vi.restoreAllMocks();
});

describe('the pack muzzle flash on slow frames (MuzzleFlashRig)', () => {
  it('a shot whose 125 ms falls between two frames is drawn once, on the next frame, then hidden', () => {
    const { r, pieces, fire } = rig();
    const t0 = fire();
    // The next frame 200 ms later (5 FPS): before, nothing was ever shown.
    expect(r.update(t0 + 200)).toBe(true);
    expect(shown(pieces).some(Boolean)).toBe(true);
    expect(r.update(t0 + 400)).toBe(false);
    expect(shown(pieces).some(Boolean)).toBe(false);
    expect(r.update(t0 + 600)).toBe(false);
  });

  it('the once frame shows no more than a 60 FPS frame does: the same pieces at the same strength', () => {
    // Both shots at one time on a fixed clock: the same age rounds differently at different times (either side of
    // 1,024 ms, CI run 50895310579: RIG-ONCE-CLOCK), and the frames are compared exactly.
    const clock = vi.spyOn(performance, 'now');
    for (const at of [1000, 1010]) {
      clock.mockReturnValue(at);
      const late = rig();
      expect(late.fire()).toBe(at);
      late.r.update(at + 300);
      const normal = rig();
      expect(normal.fire()).toBe(at);
      normal.r.update(at + 1000 / 60);
      expect(shown(late.pieces)).toEqual(shown(normal.pieces));
      expect(late.pieces.map((p) => p.mat.floats.life)).toEqual(normal.pieces.map((p) => p.mat.floats.life));
    }
  });

  it('at 60 and 30 FPS the frames are the same as before: on until the last piece ends, then off, never an extra one', () => {
    for (const fps of [60, 30]) {
      const { r, fire } = rig();
      const t0 = fire();
      const out: boolean[] = [];
      for (let t = 1000 / fps; t < 300; t += 1000 / fps) out.push(r.update(t0 + t));
      // On while some piece is: the last one starts 0.05 in and lives 0.2, so while (t / 1000) * 1.6 < 0.25 (156 ms).
      const expected: boolean[] = [];
      for (let t = 1000 / fps; t < 300; t += 1000 / fps) expected.push(t < 156.25);
      expect(out, `${fps} FPS`).toEqual(expected);
    }
  });

  it('a shot seen on a normal frame is not drawn again after its window', () => {
    const { r, fire } = rig();
    const t0 = fire();
    expect(r.update(t0 + 100)).toBe(true);
    expect(r.update(t0 + 400)).toBe(false);
  });

  it('the opacity it was fired at (Reduce flashing) is left as fired', () => {
    const { r, pieces, fire } = rig();
    const t0 = fire(0.5);
    const before = pieces.map((p) => p.mat.floats.opacity);
    r.update(t0 + 300);
    expect(pieces.map((p) => p.mat.floats.opacity)).toEqual(before);
    expect(before.every((o) => o === 0.5)).toBe(true);
  });

  it("tests' held flashes (__flashHold) are as before", () => {
    const { r, fire } = rig();
    const t0 = fire();
    MuzzleFlashRig.hold = 60;
    expect(r.update(t0 + 5000)).toBe(true);
    MuzzleFlashRig.hold = 500;
    expect(r.update(t0 + 5000)).toBe(false);
  });
});
