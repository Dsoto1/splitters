/**
 * A river's own look (docs/MAPMAKER_TERRAIN.md, "A river's colour and bank"): its water's colour, and a bank that thins
 * out over the shallows. Neither set, a river is drawn exactly as before.
 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MapPath, layPathsIntoTerrain, newTerrain, riverLine, terrainHeightAt, type WorldBox } from '@tiletrigger/shared';
import { WaterVisuals } from '../src/game/waterVisuals.ts';
import { riverBedKey } from '../src/editor/riverBeds.ts';
import { plainRiverColor } from '../src/game/scenarioVisuals.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** A river 8 m wide and 1.5 m deep along x, as drawn at a graphics quality with this look. */
function drawn(quality: 'low' | 'medium' | 'high', look: Record<string, unknown> = {}) {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  new FreeCamera('cam', new Vector3(0, 5, -10), s);
  const path = MapPath.parse({ id: 'r', points: [[-30, 0, 0], [30, 0, 0]], uses: ['river'], width: 8, style: 'gravel', lay: true, river: { depth: 1.5, ...look } });
  const land = newTerrain(96, 2);
  const ground = layPathsIntoTerrain(land, [path]);
  const v = new WaterVisuals(s, quality);
  v.lakeGround = ground;
  const line = riverLine(land, path)!;
  const mesh = v.river('r', line, path.river?.tint ?? '#3f8fb0', quality === 'low' ? new StandardMaterial('flat', s) : undefined);
  const options = (mesh.material as unknown as { options?: { defines?: string[] } }).options;
  return { mesh, line, ground, defines: (options?.defines ?? []).join(' '), depth: mesh.getVerticesData('depth'), at: mesh.getVerticesData('position')! };
}

describe("a river's own look", () => {
  it('unset, it is drawn as before: five corners across, the same depths, no new shading', () => {
    const r = drawn('high');
    expect(r.defines).not.toContain('SOFT');
    expect([...r.depth!.slice(0, 5)]).toEqual([0, 1.5, 1.5, 1.5, 0]);
    expect(new Set(r.mesh.getVerticesData('shore')!)).toEqual(new Set([0]));
  });

  it('with a colour or a bank its depth is the bed under each point, on Medium and High alike', () => {
    for (const look of [{ tint: '#2a8f86' }, { bank: 'soft' }]) {
      const [m, h] = [drawn('medium', look), drawn('high', look)];
      expect(m.defines).toContain('SOFT');
      expect(h.defines).toContain('SOFT');
      expect([...m.depth!]).toEqual([...h.depth!]);
      for (let i = 0; i < m.depth!.length; i++) {
        const [x, y, z] = [m.at[i * 3]!, m.at[i * 3 + 1]!, m.at[i * 3 + 2]!];
        expect(m.depth![i]!).toBeCloseTo(Math.max(0, y - Math.min(y, terrainHeightAt(m.ground, x, z) ?? y)), 3);
      }
      expect(Math.max(...m.depth!)).toBeGreaterThan(1.2);
      expect(new Set([...m.depth!].map((d) => d.toFixed(2))).size).toBeGreaterThan(3);
    }
  });

  it('a soft bank thins out toward its sides on Low too; a colour alone does not', () => {
    const r = drawn('low', { bank: 'soft' });
    const a = [...r.mesh.getVerticesData('color')!].filter((_, i) => i % 4 === 3);
    expect(r.mesh.hasVertexAlpha).toBe(true);
    expect(a[0]).toBe(0);
    expect(Math.max(...a)).toBe(1);
    expect(drawn('low', { tint: '#2a8f86' }).mesh.getVerticesData('color')).toBeNull();
  });

  it("Low's plain water takes the same colour darker, hue kept", () => {
    const [was, now] = ['#2a8f86', plainRiverColor('#2a8f86')].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
    for (let i = 0; i < 3; i++) expect(Math.abs(now![i]! - was![i]! * 0.6)).toBeLessThanOrEqual(1);
  });
});

describe("a river's bed in MapMaker", () => {
  const river = MapPath.parse({ id: 'r', points: [[0, 0, 0], [40, 0, 0]], width: 8, river: { depth: 1.5, tint: '#2f8f86' } });
  const block = (min: [number, number, number], max: [number, number, number], kind = 'floor') => ({ min, max, kind }) as unknown as WorldBox;
  it('changes with a step moved in its water, not with a house far from it or a ledge', () => {
    const step = block([10, -1, -1], [12, 0, 1]);
    const key = riverBedKey([river], [step]);
    expect(riverBedKey([river], [step, block([10, 0, 60], [20, 4, 70]), block([10, 0, 0], [20, 0.1, 1], 'trim')])).toBe(key);
    expect(riverBedKey([river], [block([10, -1, -1], [12, 0.25, 1])])).not.toBe(key);
  });
  it('the water gets the ground just laid before the rivers are drawn from it', () => {
    const view = readFileSync(new URL('../src/editor/editorView.ts', import.meta.url), 'utf8');
    const [ground, paths, water] = ['liquids.lakeGround = this.shownTerrain', 'this.drawPaths(doc, shown', 'this.drawRivers(doc, all)'].map((t) => view.indexOf(t));
    expect(ground).toBeGreaterThan(0);
    expect(ground!).toBeLessThan(paths!);
    expect(paths!).toBeLessThan(water!);
  });
});
