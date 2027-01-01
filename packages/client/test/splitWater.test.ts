/**
 * High's water in split screen (WS01, docs/perf/2026-12-20-split-mirror.md). The water mirror and the scene depth the
 * water reads are each drawn once a frame, for one camera: the first seat's. Seats 2-4 sampled them in their own
 * views, so their water reflected the first seat's surroundings and took the first seat's depth for its own: white
 * "shallows" across a deep harbour wherever the first seat's view said shallow. With two or more views the water
 * reads its baked depth and reflects the sky, as on Medium; one view keeps the mirror and the scene depth as before.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture';
import type { DepthRenderer } from '@babylonjs/core/Rendering/depthRenderer';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { MapEntity, WaterEntity } from '@tiletrigger/shared';
import { WaterVisuals } from '../src/game/waterVisuals.ts';
import { markWholeSceneDepth } from '../src/game/sceneDepth.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** A scene with two seats' cameras on the quay of a 40 × 30 m basin, both looking at it. */
function harbour(quality: 'high' | 'medium' = 'high') {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const one = new FreeCamera('camera', new Vector3(-10, 3, -6), scene);
  const two = new FreeCamera('camera2', new Vector3(10, 3, -6), scene);
  for (const c of [one, two]) c.setTarget(new Vector3(0, 0, 15));
  scene.activeCamera = one;
  const water = new WaterVisuals(scene, quality);
  const basin = { id: 'basin', kind: 'water', position: [0, -2, 15], size: [40, 2.5, 30], liquid: 'water' } as unknown as MapEntity;
  const surface = water.surface('basin', basin as WaterEntity, '#2e5a66');
  return { scene, one, two, water, surface };
}

/** Lay the views out as the game view does (laySeats): the cameras drawn, and the water told. */
function views(h: ReturnType<typeof harbour>, cameras: Camera[]): void {
  h.scene.activeCameras = cameras.length > 1 ? cameras : [];
  h.scene.activeCamera = cameras[0]!;
  (h.water as unknown as { setCameras?: (c: readonly Camera[]) => void }).setCameras?.(cameras);
  h.scene.render();
}

const mirrorOf = (s: Scene) => s.customRenderTargets.find((t) => t.name === 'waterMirror') as MirrorTexture | undefined;
const depthsOf = (s: Scene) => Object.values((s as unknown as { _depthRenderer?: Record<string, DepthRenderer> })._depthRenderer ?? {});
const eyeOf = (m: unknown) => (m as { _floats: Record<string, number> })._floats.oneEye;

describe("High's water in split screen (WS01)", () => {
  it('one view: the mirror is drawn while the water is in view and the scene depth is read, as before', () => {
    const h = harbour();
    views(h, [h.one]);
    expect(mirrorOf(h.scene)?.refreshRate).toBe(1);
    expect(depthsOf(h.scene).map((d) => d.enabled)).toEqual([true]);
    expect(eyeOf(h.surface.material)).toBe(1);
  });

  it("two views: no mirror pass, no scene depth pass, and the water reads neither (the first seat's are wrong for the others)", () => {
    const h = harbour();
    views(h, [h.one, h.two]);
    expect(mirrorOf(h.scene)?.refreshRate).toBe(0);
    expect(depthsOf(h.scene).map((d) => d.enabled)).toEqual([false]);
    expect(eyeOf(h.surface.material)).toBe(0);
  });

  it('the warm-up draws the mirror with no water in view (its programs are built then, not when the water first shows), and only while it runs', () => {
    const h = harbour();
    // (Well behind the quay, its back to the basin.)
    h.one.position.set(-10, 3, -60);
    h.one.setTarget(new Vector3(-20, 3, -120));
    views(h, [h.one]);
    expect(mirrorOf(h.scene)?.refreshRate).toBe(0);
    const end = h.water.warmDraw();
    views(h, [h.one]);
    expect(mirrorOf(h.scene)?.refreshRate).toBe(1);
    end();
    views(h, [h.one]);
    expect(mirrorOf(h.scene)?.refreshRate).toBe(0);
  });

  it('the warm-up with two views draws no mirror (none of the views shows it), and on Medium there is none', () => {
    const h = harbour();
    h.water.warmDraw();
    views(h, [h.one, h.two]);
    expect(mirrorOf(h.scene)?.refreshRate).toBe(0);
    const m = harbour('medium');
    m.water.warmDraw();
    views(m, [m.one]);
    expect(mirrorOf(m.scene)).toBeUndefined();
  });

  it('back to one view: the mirror and the scene depth come back', () => {
    const h = harbour();
    views(h, [h.one, h.two]);
    views(h, [h.one]);
    expect(mirrorOf(h.scene)?.refreshRate).toBe(1);
    expect(depthsOf(h.scene).map((d) => d.enabled)).toEqual([true]);
    expect(eyeOf(h.surface.material)).toBe(1);
  });

  it('water made while two views are drawn starts without them too', () => {
    const h = harbour();
    views(h, [h.one, h.two]);
    const pond = { id: 'pond', kind: 'water', position: [60, -1, 0], size: [12, 2, 12], liquid: 'water' } as unknown as MapEntity;
    const late = h.water.surface('pond', pond as WaterEntity, '#2e5a66');
    expect(eyeOf(late.material)).toBe(0);
  });

  it("a depth map the height fog reads whole (a misty map) is left on: it isn't the water's to switch off", () => {
    const h = harbour();
    const depth = depthsOf(h.scene)[0]!;
    markWholeSceneDepth(depth);
    views(h, [h.one, h.two]);
    expect(depth.enabled).toBe(true);
    expect(eyeOf(h.surface.material)).toBe(0);
  });

  it('the same camera drawn several times (the views measuring switch, viewsProbe.ts) counts as one view', () => {
    const h = harbour();
    views(h, [h.one, h.one]);
    expect(mirrorOf(h.scene)?.refreshRate).toBe(1);
    expect(eyeOf(h.surface.material)).toBe(1);
  });

  it("the shader skips the mirror and the scene depth when they aren't this view's, and is otherwise unchanged", () => {
    const src = Effect.ShadersStore.ttLiquidFragmentShader!;
    expect(src).toContain('if (oneEye > 0.5 && behind && sceneZ < 3000.0) depthHere = min(depthHere * 4.0 + 0.5, max(0.0, sceneZ - vViewZ));');
    expect(src).toMatch(/if \(oneEye > 0\.5\) \{\s*\n\s*vec4 m = texture2D\(mirrorSampler, screen \+ n\.xz \* 0\.035\);\s*\n\s*refl = mix\(refl \* \(1\.0 - hidden\), m\.rgb, m\.a \* mirrorShown\);\s*\n\s*\}/);
  });

  it('a depth read from something in front of the water is not used: neither its depth nor its foam (WATER-EDGE-DOTS)', () => {
    const src = Effect.ShadersStore.ttLiquidFragmentShader!;
    // (0 is no depth at all: a swimmer's eye is nearer than 0.3 m to the water, which would take itself for a shore.)
    expect(src).toContain('bool behind = sceneZ > 0.0 && sceneZ > vViewZ - 0.3;');
    // (Every place that measures the water by the scene's depth asks first.)
    const uses = src.split('\n').filter((l) => /^\s*if \(oneEye > 0\.5/.test(l) && !/oneEye > 0\.5\) \{/.test(l));
    expect(uses).toHaveLength(2);
    for (const l of uses) expect(l).toContain('&& behind');
  });

  it('at Medium nothing changes: no mirror, no scene depth', () => {
    const h = harbour('medium');
    views(h, [h.one, h.two]);
    expect(mirrorOf(h.scene)).toBeUndefined();
    expect(depthsOf(h.scene)).toEqual([]);
  });
});
