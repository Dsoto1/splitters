// MapMaker's scene stays in memory while a Test plays beside it, and every Test left a little on each of its meshes for good
// (docs/perf/2026-12-27-mapmaker-memory.md): the engine numbers each render pass anew (a match's shadow maps make a dozen),
// never gives a number twice, and as a pass went it wrote an empty place under its number on every mesh of every scene, so
// their lists grew with every Test. Here ten matches' worth of passes come and go beside MapMaker's own view.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import '@babylonjs/core/Engines/AbstractEngine/abstractEngine.renderPass';
import { Scene } from '@babylonjs/core/scene';
import { newMapDocument } from '@tiletrigger/shared';

const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : k === 'measureText' ? () => ({ width: 100 }) : noop2d()), set: () => true });
class NoCanvas {
  width = 1;
  height = 1;
  getContext(): unknown {
    return noop2d();
  }
}
const quiet = { addEventListener: () => undefined, removeEventListener: () => undefined };
vi.stubGlobal('OffscreenCanvas', NoCanvas);
vi.stubGlobal('document', { createElement: () => new NoCanvas(), getElementById: () => null, hasFocus: () => true, ...quiet });
vi.stubGlobal('window', { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, location: { search: '', href: 'http://localhost/' }, matchMedia: () => ({ matches: false, ...quiet }), ...quiet });
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
const { EditorView } = await import('../src/editor/editorView.ts');

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** What this test looks at of the engine's SubMesh (private there). */
interface Lists {
  _drawWrappers: unknown[];
  _currentMaterials: unknown[];
  _getDrawWrapper(passId: number, create?: boolean): { dispose(now?: boolean): void };
}
/** MapMaker's view of a small map, and the sub-meshes it draws. */
function maker() {
  const engine = new NullEngine();
  engines.push(engine);
  const view = new EditorView(engine);
  view.setMap(newMapDocument('Passes'), 0, true);
  const parts = view.scene.meshes.flatMap((m) => (m.subMeshes ?? []) as unknown as Lists[]);
  expect(parts.length).toBeGreaterThan(5);
  return { engine, view, parts };
}

describe('MapMaker’s meshes beside a Test', () => {
  it('ten matches’ render passes leave nothing on them', () => {
    const { engine, parts } = maker();
    const long = () => Math.max(...parts.map((s) => Math.max(s._drawWrappers.length, s._currentMaterials.length)));
    const before = long();
    for (let match = 0; match < 10; match++) {
      const scene = new Scene(engine);
      const passes = Array.from({ length: 13 }, (_, i) => engine.createRenderPassId(`match ${match}, pass ${i}`));
      for (const id of passes) engine.releaseRenderPassId(id);
      scene.dispose();
    }
    expect(long()).toBe(before);
  });

  it('a pass they were drawn in is taken off them as before', () => {
    const { engine, parts } = maker();
    const id = engine.createRenderPassId('its own shadows');
    const own = parts[0]!;
    const drawn = own._getDrawWrapper(id, true);
    own._currentMaterials[id] = {};
    const gone = vi.spyOn(drawn, 'dispose');
    engine.releaseRenderPassId(id);
    expect([gone.mock.calls.length, own._drawWrappers[id], own._currentMaterials[id]]).toEqual([1, undefined, undefined]);
  });
});
