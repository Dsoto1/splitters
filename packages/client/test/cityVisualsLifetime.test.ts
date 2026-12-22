import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { MapDocument } from '@tiletrigger/shared';
import type { ModelLibrary } from '../src/content/models.ts';

// The map's model-backed tiles come straight from the test's document (no facades): what CityVisuals does with them
// is under test, not the catalog.
type Tile = { id: string; file: string; at: [number, number, number]; yaw: number };
vi.mock('@tiletrigger/shared', async (orig) => ({
  ...((await orig()) as object),
  buildFacades: () => [],
  tileModels: (doc: { tiles: Tile[] }) => doc.tiles,
}));
const { CityVisuals } = await import('../src/game/cityVisuals.ts');

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

interface Deferred {
  promise: Promise<void>;
  resolve: () => void;
  reject: (e: unknown) => void;
}
const deferred = (): Deferred => {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
};
const turn = () => new Promise((r) => setTimeout(r, 0));

/**
 * A scene and a stand-in model library: each file's load is a deferred the test settles; a copy is made in the scene
 * (enabled, at the origin, under its own root) the moment its file is in, as ModelLibrary.instantiate does.
 */
function setup() {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const files = new Map<string, Deferred>();
  const file = (f: string) => files.get(f) ?? files.set(f, deferred()).get(f)!;
  const models = {
    load: async () => ({}),
    instantiate: async (path: string, name: string) => {
      await file(path).promise;
      const root = new TransformNode(name, scene);
      CreateBox(`${name}_box`, { size: 1 }, scene).parent = root;
      return root;
    },
  } as unknown as ModelLibrary;
  const city = new CityVisuals(models);
  const doc = (...tiles: [string, string][]) => ({ tiles: tiles.map(([id, f], i) => ({ id, file: f, at: [i * 8, 0, 0], yaw: 0 })) }) as unknown as MapDocument;
  /** The city's copies in the scene: every root it made, placed or not. */
  const roots = () => scene.transformNodes.filter((n) => !n.parent && n.name.startsWith('city_'));
  return { scene, city, file, files, doc, roots };
}

describe('CityVisuals: every copy a build makes is owned by it', () => {
  it('a failed tile leaves no untracked copies, redraw after redraw (one more a redraw before)', async () => {
    const { city, file, files, doc, roots } = setup();
    const counts: number[] = [];
    for (let i = 0; i < 10; i++) {
      files.delete('broken');
      const ready = city.setMap(doc(['a', 'ok'], ['b', 'broken']));
      file('ok').resolve();
      file('broken').reject(new Error('404'));
      await ready;
      counts.push(roots().length);
    }
    // (Before: 1, 2, 3 … 10: the successful sibling of each redraw stayed at the origin, owned by nobody.)
    expect(counts).toEqual(Array(10).fill(0));
    expect(city.error).toBeInstanceOf(Error);
    city.dispose();
    expect(roots()).toHaveLength(0);
  });

  for (const order of ['failure first', 'success first'] as const) {
    it(`a failed replacement keeps the previous map and releases its sibling (${order})`, async () => {
      const { city, file, doc, roots } = setup();
      file('old').resolve();
      await city.setMap(doc(['o', 'old']));
      expect(city.error).toBeNull();
      const [previous] = roots();
      expect(previous?.name).toBe('city_o');
      expect(previous!.position.x).toBe(0);

      const ready = city.setMap(doc(['a', 'ok'], ['b', 'broken']));
      if (order === 'failure first') {
        file('broken').reject(new Error('404'));
        await turn();
        file('ok').resolve();
      } else {
        file('ok').resolve();
        await turn();
        // Staged, not shown: an early copy waits disabled for its siblings.
        const early = roots().find((n) => n.name === 'city_a');
        expect(early?.isEnabled()).toBe(false);
        file('broken').reject(new Error('404'));
      }
      await ready;
      expect(roots()).toEqual([previous]);
      expect(previous!.isDisposed()).toBe(false);
      expect(city.error).toBeInstanceOf(Error);
      city.dispose();
      expect(roots()).toHaveLength(0);
    });
  }

  for (const late of ['succeeds', 'fails'] as const) {
    it(`a superseded build's late copy never touches the newer map (it ${late})`, async () => {
      const { city, file, doc, roots } = setup();
      const first = city.setMap(doc(['a', 'ok'], ['b', 'slow']));
      file('ok').resolve();
      await turn();
      file('new').resolve();
      const second = city.setMap(doc(['n', 'new']));
      await second;
      expect(roots().map((n) => n.name)).toEqual(['city_n']);
      expect(roots()[0]!.isEnabled()).toBe(true);
      if (late === 'succeeds') file('slow').resolve();
      else file('slow').reject(new Error('404'));
      // The stale build settles (never pending), and leaves the newer map and its state alone.
      await first;
      expect(roots().map((n) => n.name)).toEqual(['city_n']);
      expect(roots()[0]!.isDisposed()).toBe(false);
      expect(city.error).toBeNull();
      city.dispose();
      expect(roots()).toHaveLength(0);
    });

    it(`a copy that comes in after the city is disposed goes at once (it ${late})`, async () => {
      const { city, file, doc, roots } = setup();
      const ready = city.setMap(doc(['a', 'ok'], ['b', 'slow']));
      file('ok').resolve();
      await turn();
      city.dispose();
      expect(roots()).toHaveLength(0);
      if (late === 'succeeds') file('slow').resolve();
      else file('slow').reject(new Error('404'));
      await ready;
      expect(roots()).toHaveLength(0);
    });
  }

  // (MapMaker sets the map after every edit: docs/perf/2026-12-22-mapmaker-save.md.)
  it('the same map set again, or one with another change in it, keeps the copies it has; a copy moved, or the map back, builds again', async () => {
    const { city, file, doc, roots } = setup();
    for (const f of ['a', 'b']) file(f).resolve();
    await city.setMap(doc(['x', 'a'], ['y', 'b']));
    const first = roots();
    /** Which of the first copies stand (-1: another). */
    const standing = () => roots().map((n) => first.indexOf(n));
    expect(standing()).toEqual([0, 1]);
    await city.setMap(doc(['x', 'a'], ['y', 'b']));
    expect(standing()).toEqual([0, 1]);
    expect(first.every((n) => !n.isDisposed())).toBe(true);
    // A newer map still loading, and then this one again: the late copy goes, these stay.
    const late = city.setMap(doc(['x', 'a'], ['z', 'slow']));
    await city.setMap(doc(['x', 'a'], ['y', 'b']));
    file('slow').resolve();
    await late;
    expect(standing()).toEqual([0, 1]);
    // The other way round: both copies stand elsewhere.
    await city.setMap(doc(['y', 'b'], ['x', 'a']));
    expect(roots().map((n) => [n.name, n.position.x, n.isEnabled()]).sort()).toEqual([
      ['city_x', 8, true],
      ['city_y', 0, true],
    ]);
    expect(first.every((n) => n.isDisposed())).toBe(true);
    city.dispose();
    expect(roots()).toHaveLength(0);
    await city.setMap(doc(['x', 'a'], ['y', 'b']));
    expect(roots()).toHaveLength(2);
  });

  it('a build that succeeds places every copy, shown, and replaces the previous map', async () => {
    const { city, file, doc, roots } = setup();
    file('old').resolve();
    await city.setMap(doc(['o', 'old']));
    const ready = city.setMap(doc(['a', 'ok'], ['b', 'ok2']));
    file('ok2').resolve();
    await turn();
    file('ok').resolve();
    await ready;
    const placed = roots().map((n) => [n.name, n.position.x, n.isEnabled()]).sort((x, y) => String(x[0]).localeCompare(String(y[0])));
    expect(placed).toEqual([
      ['city_a', 0, true],
      ['city_b', 8, true],
    ]);
    expect(city.error).toBeNull();
  });
});
