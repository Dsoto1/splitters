import { describe, expect, it } from 'vitest';
import { Observable } from '@babylonjs/core/Misc/observable';
// @ts-expect-error a plain .mjs tool
import { cameraAccount } from '../../../tools/perf/cameraAccount.mjs';

/**
 * GPT audit T03 (docs/audits/gpt/PERFORMANCE-CALIBRATION.md at 189b3adc9): the bench's per-camera triangles read
 * Babylon's active-index counter at each camera's end, and it runs on through the frame. A scene here fires Babylon's
 * own observables in Babylon's order (scene.render: before-render, the scene's targets, then each camera with its
 * own targets and post-processes, after-render) while the test counts draws and indices.
 */
interface Cam {
  name: string;
  _postProcesses?: unknown[];
}
function scene() {
  const s = {
    onBeforeRenderObservable: new Observable(),
    onAfterRenderObservable: new Observable(),
    onBeforeRenderTargetsRenderObservable: new Observable(),
    onAfterRenderTargetsRenderObservable: new Observable(),
    onBeforeCameraRenderObservable: new Observable<Cam>(),
    onAfterCameraRenderObservable: new Observable<Cam>(),
    draws: 0,
    indices: 0,
    getActiveIndices: () => s.indices,
  };
  const draw = (tris: number, n = 1) => {
    s.draws += n;
    s.indices += tris * 3;
  };
  /** One frame: `shared` (a scene target's draws, tris), then each camera with its own targets, main draws and quads. */
  const frame = (cams: { c: Cam; targets?: [number, number]; main?: [number, number][]; quads?: number }[], shared?: [number, number], stray = 0) => {
    s.draws = 0;
    s.indices = 0;
    s.onBeforeRenderObservable.notifyObservers(s);
    if (shared) {
      s.onBeforeRenderTargetsRenderObservable.notifyObservers(s);
      draw(shared[1], shared[0]);
      s.onAfterRenderTargetsRenderObservable.notifyObservers(s);
    }
    for (const { c, targets, main = [], quads = 0 } of cams) {
      s.onBeforeCameraRenderObservable.notifyObservers(c);
      s.onBeforeRenderTargetsRenderObservable.notifyObservers(s);
      if (targets) draw(targets[1], targets[0]);
      s.onAfterRenderTargetsRenderObservable.notifyObservers(s);
      for (const [n, tris] of main) draw(tris, n);
      s.draws += quads;
      s.onAfterCameraRenderObservable.notifyObservers(c);
    }
    s.draws += stray;
    s.onAfterRenderObservable.notifyObservers(s);
  };
  return { s, frame };
}
const A: Cam = { name: 'A' };
const B: Cam = { name: 'B' };
const by = (r: { cameras: { name: string }[] }, n: string) => r.cameras.find((c) => c.name === n) as unknown as { main: number; mainTris: number; targets: number; targetTris: number; post: number; legacyTris: number; total: number };

describe("the bench's per-camera accounting (GPT audit T03)", () => {
  it("reproduces the audit's rows with the old reading, and gives each view its own triangles", () => {
    const cases: [string, Parameters<ReturnType<typeof scene>['frame']>[0], [number, number], [number, number]][] = [
      // [case, cameras in render order, legacy A/B (the old reading), own A/B]
      ['A then B', [{ c: A, main: [[1, 12]] }, { c: B, main: [[2, 4]] }], [12, 16], [12, 4]],
      ['B then A', [{ c: B, main: [[2, 4]] }, { c: A, main: [[1, 12]] }], [16, 4], [12, 4]],
      ['A then empty B', [{ c: A, main: [[1, 12]] }, { c: B }], [12, 12], [12, 0]],
      ['empty B then A', [{ c: B }, { c: A, main: [[1, 12]] }], [12, 0], [12, 0]],
    ];
    for (const [name, cams, legacy, own] of cases) {
      const { s, frame } = scene();
      const acc = cameraAccount(s, () => s.draws);
      for (let i = 0; i < 3; i++) frame(cams);
      const r = acc.result();
      expect([by(r, 'A').legacyTris, by(r, 'B').legacyTris], name).toEqual(legacy);
      expect([by(r, 'A').mainTris, by(r, 'B').mainTris], name).toEqual(own);
      expect(r.unassigned, name).toBe(0);
      acc.stop();
    }
  });

  it('keeps a shadow map, a scene target and post-process quads out of the main view, in both orders, with nothing unexplained', () => {
    for (const order of [
      [A, B],
      [B, A],
    ]) {
      const { s, frame } = scene();
      const acc = cameraAccount(s, () => s.draws);
      const A2: Cam = { ...A, _postProcesses: [{}] };
      const cams = order.map((c, i) => ({ c: c === A ? A2 : B, ...(i === 0 ? { targets: [1, 12] as [number, number] } : {}), main: c === A ? ([[1, 12]] as [number, number][]) : ([[2, 4]] as [number, number][]), quads: c === A ? 1 : 0 }));
      frame(cams, [3, 16]);
      const r = acc.result();
      const a = by(r, 'A');
      const b = by(r, 'B');
      // Main views: 12 and 4 triangles whichever draws first.
      expect([a.mainTris, b.mainTris]).toEqual([12, 4]);
      expect([a.main, b.main]).toEqual([1, 2]);
      // The shadow map on the first camera, as its own target, not its view.
      expect((order[0] === A ? a : b).targets).toBe(1);
      expect((order[0] === A ? a : b).targetTris).toBe(12);
      expect(a.post).toBe(1);
      expect(r.sharedTargets).toBe(3);
      expect(r.unassigned).toBe(0);
      expect(r.drawsPerFrame).toBe(3 + 1 + 1 + 2 + 1);
      expect(Object.keys(r.orders)).toEqual([order.map((c) => c.name).join(' > ')]);
      acc.stop();
    }
  });

  it('counts a draw outside every pass as unassigned', () => {
    const { s, frame } = scene();
    const acc = cameraAccount(s, () => s.draws);
    frame([{ c: A, main: [[1, 12]] }], undefined, 2);
    expect(acc.result().unassigned).toBe(2);
    acc.stop();
  });
});
