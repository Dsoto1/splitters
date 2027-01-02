// The impact marks' pictures and table (tools/content/impact-marks.mjs).
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { expect, it } from 'vitest';
import { BLASTS, COLUMNS, PER_SURFACE, ROWS, markProblems, renderTable, spreadColour } from '../impact-marks.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (f) => JSON.parse(readFileSync(join(ROOT, f), 'utf8'));
const manifest = read('content/impact-marks.json');
const types = read('content/surface-types.json').types;
const materials = read('content/materials.json').materials;

it('the manifest, the lock and the table agree', () => {
  expect(markProblems(manifest, read('content/impact-marks.lock.json'), types, materials)).toEqual([]);
  expect(renderTable(manifest)).toBe(readFileSync(join(ROOT, 'packages/client/src/game/impactMarks.generated.ts'), 'utf8'));
  // (The plain hole has a cell too.)
  expect(manifest.rows.length * PER_SURFACE).toBeLessThan(COLUMNS * ROWS);
});

it('a surface that keeps no hole, a row or material that is not there, and a picture of another sheet are told', () => {
  const lock = read('content/impact-marks.lock.json');
  const bad = { ...manifest, surfaces: { water: 'glass', brick: 'nothing' }, materials: { 'core.nobody': 'brick' }, upright: ['core.marble'] };
  expect(markProblems(bad, lock, types, materials).length).toBe(4);
  const other = { ...manifest, sheet: { ...manifest.sheet, sha256: '0' } };
  expect(markProblems(other, lock, types, materials).length).toBe(2 + manifest.rows.length * BLASTS.length);
});

it("a clear texel takes the colour of the painted ones nearest; painted ones and every texel's cover stay", () => {
  const px = new Uint8Array(8 * 8 * 4);
  px.set([200, 100, 50, 255], (3 * 8 + 3) * 4);
  const out = spreadColour(px, 8);
  for (let i = 0; i < 64; i++) {
    expect([...out.subarray(i * 4, i * 4 + 3)]).toEqual([200, 100, 50]);
    expect(out[i * 4 + 3]).toBe(px[i * 4 + 3]);
  }
});

it('no mark reaches its cell\'s edge, so none shows beside another', async () => {
  const { data, info } = await sharp(join(ROOT, 'packages/client/public/marks/bullets.webp')).raw().toBuffer({ resolveWithObject: true });
  const cell = info.width / COLUMNS;
  const over = new Set();
  for (let n = 0; n < manifest.rows.length * PER_SURFACE; n++) {
    const ox = (n % COLUMNS) * cell;
    const oy = Math.floor(n / COLUMNS) * cell;
    for (let k = 0; k < cell; k++) for (const [x, y] of [[k, 0], [k, 7], [0, k], [7, k], [cell - 1, k], [k, cell - 1]]) if (data[((oy + y) * info.width + ox + x) * 4 + 3]) over.add(n);
  }
  expect([...over]).toEqual([]);
});
