// MapMaker's outlines round the map (buildAreaVisuals.ts): the build limit, the playable boundary with its band, and the
// bays' names lie on the ground where it rises over the level. They are made again only when their own rectangle, the
// level or the ground under them changes (docs/perf/2026-12-22-mapmaker-save.md), and are what a fresh one draws.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { newMapDocument, newTerrain, type MapDocument } from '@tiletrigger/shared';

// The names are drawn on canvases: do-nothing ones under Node.
const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : k === 'measureText' ? () => ({ width: 100 }) : noop2d()), set: () => true });
class NoCanvas {
  width = 1;
  height = 1;
  getContext(): unknown {
    return noop2d();
  }
}
vi.stubGlobal('OffscreenCanvas', NoCanvas);
vi.stubGlobal('document', { createElement: () => new NoCanvas(), addEventListener: () => undefined, removeEventListener: () => undefined });
const { BuildAreaVisuals } = await import('../src/editor/buildAreaVisuals.ts');

const engines: NullEngine[] = [];
afterEach(() => engines.splice(0).forEach((e) => e.dispose()));
const area = () => {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  return { scene, area: new BuildAreaVisuals(scene) };
};
const drawn = (scene: Scene) => scene.meshes.map((m) => `${m.name}:${Array.from(m.getVerticesData('position') ?? []).map((v) => v.toFixed(3)).join(',')}`).sort();
/** Which meshes stand there now, by the part they are of. */
const PARTS = { limit: /^(buildLimit|edLabel_limit)/, boundary: /^(bounds|sceneryBand|edLabel_scenery)/, bays: /^edBayNames/ } as const;
const ids = (scene: Scene, re: RegExp) => scene.meshes.filter((m) => re.test(m.name)).map((m) => m.uniqueId).join();
const made = (scene: Scene, step: () => void): string[] => {
  const was = Object.values(PARTS).map((re) => ids(scene, re));
  step();
  return Object.keys(PARTS).filter((_, i) => ids(scene, Object.values(PARTS)[i]!) !== was[i]);
};

/** A 160 m square of hills with the boundary 10 m inside it. */
function hills(): MapDocument {
  const t = newTerrain(160, 2);
  t.heights = t.heights.map((_, i) => Math.round(80 * Math.sin((i % t.cols) * 0.3) + 60 * Math.cos(Math.floor(i / t.cols) * 0.2)));
  return { ...newMapDocument('Area'), terrain: t, bounds: { min: [-70, -70], max: [70, 70], style: 'invisible', height: 8 } };
}
const raised = (d: MapDocument, x: number, z: number, by = 300): MapDocument => {
  const t = d.terrain!;
  const heights = t.heights.slice();
  const [c, r] = [Math.round((x - t.origin[0]) / t.spacing), Math.round((z - t.origin[1]) / t.spacing)];
  for (let i = r - 1; i <= r + 1; i++) for (let j = c - 1; j <= c + 1; j++) heights[i * t.cols + j]! += by;
  return { ...d, terrain: { ...t, heights } };
};

describe('the outlines round the map after an edit', () => {
  it('stay when the ground changes inside the map, follow it where they lie, and are what a fresh one draws', () => {
    const { scene, area: a } = area();
    let d = hills();
    a.setMap(d, 0, d.terrain);
    const steps: [string, () => MapDocument, string[]][] = [
      ['a pad in the middle', () => raised(d, 6, -10), []],
      ['a floor moved: a new ground, nothing changed in it', () => ({ ...d, terrain: { ...d.terrain! } }), []],
      ['the ground at the boundary, east', () => raised(d, 70, 10), ['boundary', 'bays']],
      ['the ground outside it, south', () => raised(d, 10, -76), ['boundary', 'bays']],
      ['the boundary itself', () => ({ ...d, bounds: { ...d.bounds!, max: [62, 70] } }), ['boundary', 'bays']],
    ];
    for (const [name, step, want] of steps) {
      d = step();
      expect(made(scene, () => a.setMap(d, 0, d.terrain)), name).toEqual(want);
      const fresh = area();
      fresh.area.setMap(d, 0, d.terrain);
      expect(drawn(scene), name).toEqual(drawn(fresh.scene));
    }
  });

  it('on a level below ground lie on its own floor, whatever the ground over it does; back at Ground they follow it', () => {
    const { scene, area: a } = area();
    let d = hills();
    a.setMap(d, -1, d.terrain);
    d = raised(d, 70, 10);
    expect(made(scene, () => a.setMap(d, -1, d.terrain))).toEqual([]);
    expect(made(scene, () => a.setMap(d, 0, d.terrain))).toEqual(['limit', 'boundary', 'bays']);
    const fresh = area();
    fresh.area.setMap(d, 0, d.terrain);
    expect(drawn(scene)).toEqual(drawn(fresh.scene));
  });
});
