// tools/maps/ways-out.ts finds the way out of a small walled yard with a gap in its wall, and none out of the same yard whole.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MapDocument } from '../src/index.ts';
import { makeMap } from './helpers.ts';

const ROOT = resolve(import.meta.dirname, '../../..');

/** A yard of 3 by 3 cells (x and z from -4 to 20) walled all round on flat ground that goes on 8 m past it; `gap`: one cell's wall left out. */
function yard(gap: boolean): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 3; x++)
    for (let y = 0; y < 3; y++) {
      const edges: Record<string, 'wall' | 'open'> = {};
      if (x === 0) edges['0,0,0:W'] = gap && y === 1 ? 'open' : 'wall';
      if (x === 2) edges['0,0,0:E'] = 'wall';
      if (y === 0) edges['0,0,0:S'] = 'wall';
      if (y === 2) edges['0,0,0:N'] = 'wall';
      tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0, edges });
    }
  const doc = makeMap(tiles, [[0, 0, 0], [16, 0, 16], [16, 0, 0], [0, 0, 16]]);
  const n = 17;
  doc.terrain = { origin: [-16, -16], spacing: 3, cols: n, rows: n, baseY: 0, heights: new Array(n * n).fill(0), materials: new Array((n - 1) * (n - 1)).fill(0), boundary: true, foliage: [] } as unknown as MapDocument['terrain'];
  doc.bounds = { min: [-12, -12], max: [28, 28], style: 'invisible', height: 8 };
  return doc;
}

/** The yard with the gap, closed by a slab that leans outwards between two cheeks: under it the room gets lower and lower, down to nothing. */
function leaning(): MapDocument {
  const doc = yard(true);
  const block = (id: string, position: [number, number, number], size: [number, number, number], roll?: number) =>
    doc.entities.push({ id, kind: 'block', position, size, yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, ...(roll ? { roll } : {}) } as MapDocument['entities'][number]);
  block('slab', [-4.3, 1.5, 8], [5, 0.3, 9], 0.785);
  block('cheek_s', [-5, 0, 3.6], [3.4, 4, 0.5]);
  block('cheek_n', [-5, 0, 12.4], [3.4, 4, 0.5]);
  return doc;
}

function search(gap: boolean, lean = false) {
  const dir = mkdtempSync(join(tmpdir(), 'ways-out-'));
  const map = join(dir, 'map.json');
  const area = join(dir, 'area.json');
  writeFileSync(map, JSON.stringify(lean ? leaning() : yard(gap)));
  writeFileSync(area, JSON.stringify({ outline: [[lean ? -6.4 : -4.5, -4.5], [20.5, -4.5], [20.5, 20.5], [lean ? -6.4 : -4.5, 20.5]] }));
  const r = spawnSync(process.execPath, ['--experimental-transform-types', '--no-warnings', 'tools/maps/ways-out.ts', map, `--area=${area}`, '--workers=1', '--ways=8', '--seconds=40'], { cwd: ROOT, encoding: 'utf8' });
  return { code: r.status, said: r.stdout + r.stderr };
}

describe('ways-out', () => {
  it('finds the gap in a wall', () => {
    const r = search(true);
    expect(r.code, r.said).toBe(1);
    expect(r.said).toMatch(/outside/);
  }, 90_000);
  it('finds none where the wall goes all round', () => {
    const r = search(false);
    expect(r.code, r.said).toBe(0);
  }, 90_000);
  it('sets off crouched from a place too low to stand in, and does not walk through a slab that leans over it', () => {
    const r = search(true, true);
    expect(r.code, r.said).toBe(0);
  }, 90_000);
});
