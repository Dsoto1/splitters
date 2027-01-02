// The marks rounds and blasts leave, by surface (docs/LOOK.md, "Bullet marks", "Blasts"): the bullet cells of GPT's impact sheet and the plain hole
// of every other surface on one picture, and the table the game reads (content/impact-marks.json says which surface takes which).
//
//   node tools/content/impact-marks.mjs <folder>   make the pictures from the sheet in it (impact-atlas.png)
//   node tools/content/impact-marks.mjs            write the table again (from the manifest and the lock)
//   node tools/content/impact-marks.mjs --check    fail when a surface, a picture or the table isn't right (content:check)
//
// Writes  packages/client/public/marks/bullets.webp        8 x 6 cells of 128 px: five a surface row (three straight hits, two grazes), then the plain hole
//         packages/client/public/marks/bullets.low.webp    the same at half the size, for Low
//         packages/client/public/marks/blast_<row>_<kind>.webp   what a blast leaves there, a picture each (they spread in, so each is sampled past its edge)
//         content/impact-marks.lock.json                   what was made from what; content:build puts it on the provenance ledger
//         packages/client/src/game/impactMarks.generated.ts
//
// The sheet never ships; it is in the repository's history:
//   git fetch origin f91d63055 && git show f91d630557:docs/handoffs/gpt-stj-art/impacts/impact-atlas.png > <a folder>/impact-atlas.png
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { readLock, writeLock } from './lockfile.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const MANIFEST = join(ROOT, 'content/impact-marks.json');
const LOCK = join(ROOT, 'content/impact-marks.lock.json');
const TABLE = 'packages/client/src/game/impactMarks.generated.ts';
const PUBLIC = join(ROOT, 'packages/client/public');
/** The sheet made here: cells across and down, and how many of them a surface has (three straight hits, then two grazes). */
export const COLUMNS = 8;
export const ROWS = 6;
export const PER_SURFACE = 5;
/** GPT's sheet has its bullet marks in the first five of a row's eight cells; a graze's contact is this far left of the middle (of half a cell). */
const SHEET_COLUMNS = 8;
/** A row's blast cells, after its bullet marks: a burst of fragments, a rocket, a fire. */
export const BLASTS = ['burst', 'rocket', 'burn'];
export const GRAZE_PIVOT = (64 - 51) / 64;
const sha = (data) => createHash('sha256').update(data).digest('hex');

/**
 * The colour of a cell's clear texels taken from the painted ones nearest (a pyramid of averages weighted by cover, read
 * back down): the smaller sizes the card makes of a picture average colour and cover apart, and a clear texel's black
 * would darken every rim seen from a few metres.
 */
export function spreadColour(px, size) {
  const levels = [{ size, c: Float64Array.from({ length: size * size * 4 }, (_, i) => (i % 4 === 3 ? px[i] / 255 : (px[i] * px[i - (i % 4) + 3]) / 255)) }];
  for (let s = size >> 1; s >= 1; s >>= 1) {
    const from = levels.at(-1).c;
    const c = new Float64Array(s * s * 4);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) for (let k = 0; k < 4; k++) c[(y * s + x) * 4 + k] = (from[(y * 2 * s * 2 + x * 2) * 4 + k] + from[(y * 2 * s * 2 + x * 2 + 1) * 4 + k] + from[((y * 2 + 1) * s * 2 + x * 2) * 4 + k] + from[((y * 2 + 1) * s * 2 + x * 2 + 1) * 4 + k]) / 4;
    levels.push({ size: s, c });
  }
  const out = Uint8Array.from(px);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      if (px[i + 3] > 8) continue;
      for (let l = 1; l < levels.length; l++) {
        const { size: s, c } = levels[l];
        const j = ((y >> l) * s + (x >> l)) * 4;
        if (c[j + 3] < 1e-3) continue;
        for (let k = 0; k < 3; k++) out[i + k] = Math.round(Math.min(255, c[j + k] / c[j + 3]));
        break;
      }
    }
  }
  return out;
}

/** The plain hole as the game drew it on a canvas (a dark middle, a pale rim fading out, six cracks), for surfaces with no row. */
export function plainHole(size) {
  const at = (k) => (4 + 28 * k) / 32;
  const cracks = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + i * 0.7;
    const far = 14 + (i % 3) * 5;
    return `<path d="M${32 + Math.cos(a) * 7} ${32 + Math.sin(a) * 7}L${32 + Math.cos(a) * far} ${32 + Math.sin(a) * far}"/>`;
  }).join('');
  const stop = (k, rgb, a) => `<stop offset="${at(k)}" stop-color="rgb(${rgb})" stop-opacity="${a}"/>`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64"><defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="32" cy="32" r="32">${stop(0, '20,18,16', 1)}${stop(0.3, '35,32,28', 0.95)}${stop(0.55, '120,112,100', 0.55)}${stop(1, '120,112,100', 0)}</radialGradient></defs><circle cx="32" cy="32" r="32" fill="url(#g)"/><g stroke="rgb(30,27,24)" stroke-opacity="0.6" stroke-width="1.5">${cracks}</g></svg>`);
}

async function make(manifest, folder) {
  const src = join(folder, manifest.sheet.file);
  const data = readFileSync(src);
  if (sha(data) !== manifest.sheet.sha256) throw new Error(`${src} isn't the sheet the owner approved (its sha256 is another: content/impact-marks.json)`);
  const cell = manifest.sheet.cell;
  const sheet = await sharp(data).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const width = cell * COLUMNS;
  const out = new Uint8Array(width * cell * ROWS * 4);
  const put = (n, px) => {
    const full = spreadColour(px, cell);
    const ox = (n % COLUMNS) * cell;
    const oy = Math.floor(n / COLUMNS) * cell;
    for (let y = 0; y < cell; y++) out.set(full.subarray(y * cell * 4, (y + 1) * cell * 4), ((oy + y) * width + ox) * 4);
  };
  if (sheet.info.width !== cell * SHEET_COLUMNS) throw new Error(`the sheet is ${sheet.info.width} px wide, not ${cell * SHEET_COLUMNS}`);
  const take = (row, column) => {
    const px = new Uint8Array(cell * cell * 4);
    for (let y = 0; y < cell; y++) {
      const from = ((row * cell + y) * sheet.info.width + column * cell) * 4;
      px.set(sheet.data.subarray(from, from + cell * 4), y * cell * 4);
    }
    return px;
  };
  for (let n = 0; n < manifest.rows.length * PER_SURFACE; n++) put(n, take(Math.floor(n / PER_SURFACE), n % PER_SURFACE));
  put(manifest.rows.length * PER_SURFACE, await sharp(plainHole(cell)).ensureAlpha().raw().toBuffer());
  // Half the size: averages weighted by cover (as the picture is seen), the clear texels' colour kept.
  const w2 = width / 2;
  const h2 = (cell * ROWS) / 2;
  const half = new Uint8Array(w2 * h2 * 4);
  for (let y = 0; y < h2; y++) {
    for (let x = 0; x < w2; x++) {
      const four = [0, 1, width, width + 1].map((d) => ((y * 2 * width + x * 2 + d) * 4));
      const a = four.reduce((s, i) => s + out[i + 3], 0);
      const i2 = (y * w2 + x) * 4;
      for (let k = 0; k < 3; k++) half[i2 + k] = Math.round(four.reduce((s, i) => s + out[i + k] * (a ? out[i + 3] / a : 0.25), 0));
      half[i2 + 3] = Math.round(a / 4);
    }
  }
  mkdirSync(join(PUBLIC, 'marks'), { recursive: true });
  const files = [];
  const blasts = manifest.rows.flatMap((r, row) => BLASTS.map((kind, k) => [`blast_${r.id}_${kind}.webp`, spreadColour(take(row, PER_SURFACE + k), cell), cell, cell]));
  for (const [name, px, w, h] of [['bullets.webp', out, width, cell * ROWS], ['bullets.low.webp', half, w2, h2], ...blasts]) {
    const webp = await sharp(px, { raw: { width: w, height: h, channels: 4 } }).webp({ lossless: true, exact: true, effort: 6 }).toBuffer();
    const back = await sharp(webp).raw().toBuffer();
    if (Buffer.compare(back, Buffer.from(px)) !== 0) throw new Error(`${name}: the file doesn't hold the picture as made (the clear texels' colour?)`);
    writeFileSync(join(PUBLIC, 'marks', name), webp);
    files.push({ file: `marks/${name}`, source: manifest.pack.id, src: manifest.sheet.file, sourceSha256: manifest.sheet.sha256, width: w, height: h, bytes: webp.length, sha256: sha(webp).slice(0, 16) });
  }
  writeLock(LOCK, { $comment: 'Generated by tools/content/impact-marks.mjs. Do not edit by hand.', files });
}

/** What is wrong with the manifest and the lock (nothing: an empty list). */
export function markProblems(manifest, lock, surfaceTypes, materials) {
  const out = [];
  const rows = new Set(manifest.rows.map((r) => r.id));
  for (const [id, row] of Object.entries(manifest.surfaces)) {
    const type = surfaceTypes.find((t) => t.id === id);
    if (!type) out.push(`content/impact-marks.json: no surface type "${id}"`);
    else if (type.impact.decal !== 'hole') out.push(`content/impact-marks.json: ${id} keeps no hole (content/surface-types.json), so it takes no mark`);
    if (!rows.has(row)) out.push(`content/impact-marks.json: ${id}: no row "${row}"`);
  }
  for (const [id, row] of Object.entries(manifest.materials)) {
    if (!materials.some((m) => m.id === id)) out.push(`content/impact-marks.json: no library material "${id}"`);
    if (!rows.has(row)) out.push(`content/impact-marks.json: ${id}: no row "${row}"`);
  }
  for (const id of manifest.upright) if (manifest.surfaces[materials.find((m) => m.id === id)?.surface] !== 'wood') out.push(`content/impact-marks.json: upright: "${id}" is no wooden library material`);
  for (const r of manifest.rows) if (!(r.tone > 0 && r.tone <= 1)) out.push(`content/impact-marks.json: ${r.id}: its tone is over 0 and at most 1`);
  for (const name of ['bullets.webp', 'bullets.low.webp', ...manifest.rows.flatMap((r) => BLASTS.map((kind) => `blast_${r.id}_${kind}.webp`))]) {
    const f = lock.files.find((g) => g.file === `marks/${name}`);
    if (!f || f.sourceSha256 !== manifest.sheet.sha256) out.push(`marks/${name} isn't made from this sheet (run node tools/content/impact-marks.mjs <the sheet's folder>)`);
  }
  return out;
}

export function renderTable(manifest) {
  const n = Object.fromEntries(manifest.rows.map((r, i) => [r.id, i]));
  const table = (o) => Object.entries(o).map(([k, v]) => `  '${k}': ${n[v]},`).join('\n');
  return `// Generated by tools/content/impact-marks.mjs from content/impact-marks.json. Do not edit by hand.

/** The sheet of marks (public/marks/bullets.webp): cells across and down; each row of marks has so many, three straight hits, then two grazes. */
export const MARK_COLUMNS = ${COLUMNS};
export const MARK_LINES = ${ROWS};
export const MARKS_PER_ROW = ${PER_SURFACE};
/** The cell of the plain hole, for a surface with no row of its own. */
export const PLAIN_CELL = ${manifest.rows.length * PER_SURFACE};
/** Where a graze's contact is, of half a cell left of its middle. */
export const GRAZE_PIVOT = ${GRAZE_PIVOT};
/** What each row's picture is multiplied by. */
export const MARK_TONES: readonly number[] = [${manifest.rows.map((r) => r.tone).join(', ')}]; // ${manifest.rows.map((r) => r.id).join(', ')}
/** The rows by name, and what a blast leaves on each (public/marks/blast_<row>_<kind>.webp). */
export const MARK_ROWS: readonly string[] = [${manifest.rows.map((r) => `'${r.id}'`).join(', ')}];
export const BLAST_KINDS = [${BLASTS.map((k) => `'${k}'`).join(', ')}] as const;
/** The row of a surface type's marks. */
export const MARK_SURFACES: Readonly<Record<string, number>> = {
${table(manifest.surfaces)}
};
/** The row of a library material's marks where it isn't its surface type's. */
export const MARK_MATERIALS: Readonly<Record<string, number>> = {
${table(manifest.materials)}
};
/** Wooden materials whose boards run up a wall, and along a floor's z; the others' run across it. */
export const UPRIGHT_BOARDS: ReadonlySet<string> = new Set([${manifest.upright.map((id) => `'${id}'`).join(', ')}]);
`;
}

async function main() {
  const arg = process.argv[2];
  const check = arg === '--check';
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  if (arg && !check) await make(manifest, resolve(arg));
  const read = (f) => JSON.parse(readFileSync(join(ROOT, f), 'utf8'));
  const materials = read('content/materials.json');
  const problems = markProblems(manifest, existsSync(LOCK) ? readLock(LOCK) : { files: [] }, read('content/surface-types.json').types, materials.materials);
  const text = renderTable(manifest);
  const stale = !existsSync(join(ROOT, TABLE)) || readFileSync(join(ROOT, TABLE), 'utf8') !== text;
  if (check && stale) problems.push(`${TABLE} is out of date (run node tools/content/impact-marks.mjs)`);
  if (problems.length) {
    for (const p of problems) console.error(`ERROR ${p}`);
    process.exit(1);
  }
  if (stale) writeFileSync(join(ROOT, TABLE), text);
  console.log(`impact marks OK: ${manifest.rows.length} rows, ${Object.keys(manifest.surfaces).length} surface types, ${Object.keys(manifest.materials).length} materials${stale ? `; wrote ${TABLE}` : ''}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
