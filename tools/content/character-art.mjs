// The painted characters of the Characters page (docs/design/MENU_REDESIGN.md): from each painting named in
// content/character-art.json one backdrop for the stage and one square tile for the grid, cut and sized as it says.
//
//   node tools/content/character-art.mjs <folder>   make the pictures from the paintings in it (<look>.png, or .webp where the hand-off has copies); a look whose painting isn't there keeps the pictures it has
//   node tools/content/character-art.mjs            write the two tables again (from the manifest and the lock)
//   node tools/content/character-art.mjs --check    fail when a look, a crop, a picture or the table isn't right (content:check)
//
// Writes  packages/client/public/art/characters/<look>.webp        the whole painting, behind the live figure
//         packages/client/public/art/characters/<look>.tile.webp   its square in the grid
//         content/character-art.lock.json                          what was made from what; content:build puts it on the provenance ledger
//         packages/client/src/frontend/design/homeArt.generated.ts        whose painting Home can stand on: in the menu's first load, so no more than that
//         packages/client/src/frontend/design/characterArt.generated.ts   the files (with a hash, as portraitIndex.ts has them) and where they show, for the Characters page
//
// The paintings never ship and are in no folder here, only in the repository's history, one commit for each hand-off (`packs` in the manifest; each pack's License.txt):
//   git fetch origin 266e8541860514ef26d56ae08dc5eadcc38b3431     the first five
//   for l in aztecjaguar crewpilot flamingo t350 crystalalien; do git show 266e854186:docs/audits/gpt/menu-reference/portraits/core.$l.png > <a folder>/core.$l.png; done
//   git fetch origin d959f46593ddbe86fdcd32f62c0c6b4079a045a3     Ziggy's eleven
//   git archive d959f46593 docs/handoffs/ziggy | tar -x --strip-components=3 -C <a folder>
//   git fetch origin 0c160b04086a3229ad09b2ea7608e6234bc5b1a1     everyone else: full-size WebP copies (quality 94), read as they are; the sha256 is the copy's
//   git archive dce263d574 docs/handoffs/character-portraits | tar -x --strip-components=3 -C <a folder>
//   git fetch origin 100e749739ccc2c5d9fe8ca930f719a072f1290d     seven famous people, WebP copies too
//   git archive 100e749739 docs/handoffs/character-portraits/historical-seven | tar -x --strip-components=4 -C <a folder>
//   git fetch origin c7de5269ea6b7d38a51ea5aac7e8c77650544ac0     Cyber Commando Ziggy, his eye corrected: a WebP copy, in a folder of its own (in one with Ziggy's eleven the old .png would be read)
//   git archive c7de5269ea docs/handoffs/character-portraits/cyber-commando-ziggy | tar -x --strip-components=4 -C <a folder of its own>
//   git fetch origin f6999b948ed049c3e7ba584f85b5dc502561f6e2     Albert Einstein, his eyes straightened: a PNG
//   git archive f6999b948e docs/handoffs/einstein | tar -x --strip-components=3 -C <a folder of its own>
//   git fetch origin c6cce1b06558266e946f654b6f1e885ba6510abe     Wallace, Nobunaga and Mozart: PNGs
//   git archive c6cce1b065 docs/handoffs/historical-trio | tar -x --strip-components=3 -C <a folder>
//   git fetch origin ef74d1611f8454d140d7ce6af7b43383d8f1f3bc     The FunFun dolls, Harlow Barksdale, Dee Bellylaff and Tonkazan: PNGs
//   git archive ef74d1611f docs/handoffs/toys-animalia | tar -x --strip-components=3 -C <a folder>
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { isPlayable, isQueued, readManifests } from './character-manifests.mjs';
import { readLock, writeLock } from './lockfile.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const MANIFEST = join(ROOT, 'content/character-art.json');
const LOCK = join(ROOT, 'content/character-art.lock.json');
const TABLES = 'packages/client/src/frontend/design';
const PUBLIC = join(ROOT, 'packages/client/public');
const DIR = 'art/characters';
/** The boxes the crops are made for (width by height). */
export const BOXES = { grid: [1, 1], backdrop: [985, 750], phone: [390, 317] };
/** The figure stands on the right of every picture, clear of Home's list and the shade beside it (home.css): so far across (%) its face is at least. */
const LIST_END = 47;
/** The best quality a picture gets (the shipped portraits have it too), the least the usual way, and the least of all: a painting so full of detail that it doesn't fit its bytes at the usual least (a jungle, foliage) is packed tightly. */
export const QUALITY = { most: 84, least: 55, tight: 20 };

const sha = (data) => createHash('sha256').update(data).digest('hex');
export const fileOf = (look, kind) => `${DIR}/${look}${kind === 'tile' ? '.tile' : ''}.webp`;

/** What a box shows of a painting (px of the painting): CSS's `x% y% / width%`, the height following the picture's own shape. */
export function cropOf([x, y, width], [boxW, boxH], paintW, paintH) {
  const scale = (boxW * width) / 100 / paintW; // px of the box per px of the painting
  const w = boxW / scale;
  const h = boxH / scale;
  // (x + 0: a −0 from a position of 0 % reads as 0.)
  return { left: ((paintW - w) * x) / 100 + 0, top: ((paintH - h) * y) / 100 + 0, width: w, height: h };
}

/** The best quality (whole steps) whose picture stays within `maxBytes`: the usual way, else packed as tightly as WebP can, which smooths the edges of its own blocks as it sees fit. One that doesn't fit even so gets the least quality there is and the bytes that takes, up to `atMost`. Null: more than that. */
async function encode(picture, maxBytes, atMost = maxBytes) {
  const best = async (low, high, how) => {
    let found = null;
    // (The best first: most tiles have room for it.)
    for (let quality = high; low <= high; quality = Math.floor((low + high + 1) / 2)) {
      const data = await picture.clone().webp({ quality, smartSubsample: true, ...how }).toBuffer();
      if (data.length <= maxBytes) {
        found = { data, quality };
        low = quality + 1;
      } else high = quality - 1;
    }
    return found;
  };
  const tight = { effort: 6, smartDeblock: true };
  const fits = (await best(QUALITY.least, QUALITY.most, {})) ?? (await best(QUALITY.tight, QUALITY.least, tight));
  if (fits) return fits;
  maxBytes = atMost;
  return best(QUALITY.tight, QUALITY.tight, tight);
}

/** The manifest without the looks `held` back: no picture of theirs is made, shipped or shown, and they keep their portrait. */
export const shown = (manifest) => ({ ...manifest, looks: Object.fromEntries(Object.entries(manifest.looks).filter(([, art]) => !art.held)) });

/** What is wrong with the manifest, the lock and the crops (nothing: an empty list). */
export function artProblems(all, lock, characters) {
  const manifest = shown(all);
  const out = [];
  const have = new Map(lock.files.map((f) => [f.file, f]));
  for (const [look, art] of Object.entries(manifest.looks)) {
    const at = `content/character-art.json: ${look}`;
    if (!manifest.packs[art.pack]) out.push(`${at}: no such pack, "${art.pack}"`);
    if (!characters.some((m) => m.look === look && !isQueued(m) && isPlayable(m))) out.push(`${at}: no character in play has this look`);
    for (const kind of ['backdrop', 'tile']) {
      const f = have.get(fileOf(look, kind));
      const crop = kind === 'tile' ? art.grid : undefined;
      if (!f || f.source !== art.pack || f.sourceSha256 !== art.sha256 || !f.mirror !== !art.mirror || JSON.stringify(f.crop) !== JSON.stringify(crop) || f.width !== manifest.pictures[kind].width) {
        out.push(`${at}: its ${kind} isn't made from this painting and crop (run node tools/content/character-art.mjs <the paintings' folder>)`);
        continue;
      }
      if (kind === 'tile') continue;
      // Home's list stands over the left of the picture: a painting with its face there (the middle of its tile) is turned round.
      const face = cropOf(art.grid, BOXES.grid, f.width, f.height);
      const across = (100 * (face.left + face.width / 2)) / f.width;
      if (across < LIST_END) out.push(`${at}: its face is ${Math.round(across)} % across, under Home's list: say "mirror": true if nothing is written on the painting, and give the crops for the turned picture (x becomes 100 - x)`);
      // Every box is filled by the painting: no edge of it shows.
      for (const [name, box] of Object.entries(BOXES)) {
        const c = cropOf(art[name] ?? art.backdrop, box, f.width, f.height);
        if (c.left < 0 || c.top < 0 || c.left + c.width > f.width + 0.01 || c.top + c.height > f.height + 0.01) out.push(`${at}: \`${name}\` reaches past the painting's edge`);
      }
    }
  }
  for (const f of have.keys()) if (!Object.keys(manifest.looks).some((look) => f === fileOf(look, 'backdrop') || f === fileOf(look, 'tile'))) out.push(`${f}: in content/character-art.lock.json, but content/character-art.json doesn't have it or holds it back`);
  return out;
}

/** Where a painting's face ends, in % across: a little inside the square of its tile (which has some air round the head). */
function faceEnd(manifest, lock, look) {
  const f = lock.files.find((g) => g.file === fileOf(look, 'backdrop'));
  if (!f) return 100;
  const c = cropOf(manifest.looks[look].grid, BOXES.grid, f.width, f.height);
  return Math.round((100 * (c.left + c.width * 0.92)) / f.width);
}

/**
 * How a painting stands behind the live figure in every window but a phone's, in units of the stage (985 of them across): its width, how far its
 * right edge is from the window's, how much of its top is cut. One rule for all: as large as on Home (1600, a window's width), the face where the
 * room between the list and the figure is, and never so far left that it begins under the list where that is widest (`list`); the painting ends
 * behind the figure if it must, and is larger only where even so the face would meet it.
 */
export const STAGE = { width: 1600, face: 590, near: 435, end: [-60, 180], list: 802, head: 28, cut: 60 };
function stageOf(manifest, lock, look) {
  const f = lock.files.find((g) => g.file === fileOf(look, 'backdrop'));
  if (!f) return [STAGE.width, 0, 0];
  const c = cropOf(manifest.looks[look].grid, BOXES.grid, f.width, f.height);
  const beside = 1 - (c.left + c.width / 2) / f.width; // (from the face's middle to the painting's right edge)
  const width = Math.max(STAGE.width, (STAGE.near - STAGE.end[1]) / beside);
  const begins = 1 - (manifest.looks[look].from ?? 0) / 100;
  const right = Math.min(STAGE.end[1], Math.max(STAGE.end[0], STAGE.face - beside * width), STAGE.list - begins * width);
  const head = ((c.top + c.height * 0.05) / f.width) * width;
  return [width, right, Math.min(STAGE.cut, Math.max(0, head - STAGE.head))].map(Math.round);
}

/** The two tables, by file: Home's, and the Characters page's. */
export function renderTables(all, lock) {
  const manifest = shown(all);
  const css = ([x, y, w]) => `${x}% ${y}% / ${w}%`;
  const hash = (look, kind) => lock.files.find((g) => g.file === fileOf(look, kind))?.sha256.slice(0, 10);
  const name = (look, kind) => `${fileOf(look, kind).slice(DIR.length + 1)}?v=${hash(look, kind)}`;
  const looks = Object.keys(manifest.looks).sort();
  const homes = looks.map((look) => `  '${look}': { v: '${hash(look, 'backdrop')}', face: ${faceEnd(manifest, lock, look)}${manifest.looks[look].beside ? ', beside: true' : ''} },`);
  const lines = looks.map((look) => {
    const art = manifest.looks[look];
    return `  '${look}': { tile: '${name(look, 'tile')}', backdrop: '${name(look, 'backdrop')}', at: [${stageOf(manifest, lock, look).join(', ')}], side: '${css(art.backdrop)}', phone: '${css(art.phone ?? art.backdrop)}'${art.low ? ', low: true' : ''} },`;
  });
  const head = '// Generated by tools/content/character-art.mjs from content/character-art.json. Do not edit by hand.\n\n';
  const homeArt = `${head}/**
 * Whose painting Home can stand on (public/${DIR}/<look>.webp): \`v\` a hash of the file (so a new picture is fetched, not a
 * cached old one), \`face\` where their face ends, in % across: a narrow window shows the painting at least so far. \`beside\`:
 * on an upright phone the face would be under Home's title, so it stands beside it. The menu's first load has this table:
 * what only the Characters page needs is in characterArt.generated.ts, which comes with that page.
 */
export const HOME_ART: Readonly<Record<string, { v: string; face: number; beside?: boolean }>> = {
${homes.join('\n')}
};
`;
  const characterArt = `${head}/**
 * A painted character: its square for the grid's tile, the painting for the stage behind the live figure, and what the
 * stage shows of it: \`at\` in the stage's units (985 across) the painting's width, how far its right edge is from the window's
 * and how much of its top is cut; \`side\` and \`phone\` a CSS background's position and size, on a phone on its side and on an
 * upright one. \`low\`: it reaches down to where the words beside the figure begin, so they begin lower. (What Home needs of a
 * painting: homeArt.generated.ts.)
 */
export interface CharacterArt {
  tile: string;
  backdrop: string;
  at: readonly [width: number, right: number, cut: number];
  side: string;
  phone: string;
  low?: boolean;
}

/** By look, the files under public/${DIR}/, with a hash of each (so a new picture is fetched, not a cached old one). */
export const CHARACTER_ART: Readonly<Record<string, CharacterArt>> = {
${lines.join('\n')}
};
`;
  return { 'homeArt.generated.ts': homeArt, 'characterArt.generated.ts': characterArt };
}

/** A look's painting in a folder: the PNG, or the copy its hand-off has; none: undefined. */
const paintingIn = (folder, look) => [`${look}.png`, `${look}.webp`].find((f) => existsSync(join(folder, f)));

/** Make a painting's two pictures, under `out`; the lock's lines for them. */
async function make(look, src, art, manifest, folder, out, title) {
  const data = readFileSync(join(folder, src));
  if (sha(data) !== art.sha256) throw new Error(`${join(folder, src)} isn't the painting the owner chose (its sha256 is another: content/character-art.json)`);
  // (Turned round before anything else: sharp would cut the tile out first.)
  const painting = art.mirror ? sharp(await sharp(data).removeAlpha().flop().png({ compressionLevel: 1 }).toBuffer()) : sharp(data).removeAlpha();
  const { width: W, height: H } = await painting.metadata();
  const files = [];
  for (const kind of ['backdrop', 'tile']) {
    const { width, maxBytes, atMost } = manifest.pictures[kind];
    let picture = painting.clone();
    if (kind === 'tile') {
      const c = cropOf(art.grid, BOXES.grid, W, H);
      const size = Math.round(c.width);
      picture = picture.extract({ left: Math.min(W - size, Math.round(c.left)), top: Math.min(H - size, Math.round(c.top)), width: size, height: size });
    }
    if (W > width || kind === 'tile') picture = picture.resize({ width });
    const best = await encode(picture, maxBytes, atMost);
    if (!best) throw new Error(`${look}: its ${kind} doesn't fit ${atMost ?? maxBytes} bytes at quality ${QUALITY.tight}`);
    const size = await sharp(best.data).metadata();
    writeFileSync(join(out, fileOf(look, kind)), best.data);
    console.log(`${fileOf(look, kind)}: ${size.width} × ${size.height}, ${(best.data.length / 1000).toFixed(1)} kB (quality ${best.quality})`);
    files.push({ file: fileOf(look, kind), source: art.pack, src, title, sourceSha256: art.sha256, ...(art.mirror ? { mirror: true } : {}), ...(kind === 'tile' ? { budget: 'tile', crop: art.grid } : {}), width: size.width, height: size.height, quality: best.quality, bytes: best.data.length, sha256: sha(best.data).slice(0, 16) });
  }
  return files;
}

/** Make the pictures of every look whose painting is in `folder`, under `out`; the lock's lines for all of them: the others keep what they have (a hand-off brings its own paintings only). */
export async function makePictures(manifest, lock, folder, out, nameOf) {
  mkdirSync(join(out, DIR), { recursive: true });
  const files = [];
  for (const [look, art] of Object.entries(shown(manifest).looks)) {
    const src = paintingIn(folder, look);
    if (src) files.push(...(await make(look, src, art, manifest, folder, out, nameOf(look))));
    else files.push(...lock.files.filter((f) => f.file === fileOf(look, 'backdrop') || f.file === fileOf(look, 'tile')));
  }
  return files;
}

async function main() {
  const check = process.argv.includes('--check');
  const folder = process.argv.slice(2).find((a) => !a.startsWith('--'));
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  const characters = readManifests();
  let lock = existsSync(LOCK) ? readLock(LOCK) : { files: [] };
  if (folder && !check) {
    sharp.concurrency(1);
    const files = await makePictures(manifest, lock, folder, PUBLIC, (look) => characters.find((m) => m.look === look)?.name ?? look);
    lock = { $comment: 'Generated by tools/content/character-art.mjs. Do not edit by hand.', files };
    writeLock(LOCK, lock);
    // (A look taken off the list takes its pictures along.)
    for (const f of readdirSync(join(PUBLIC, DIR))) if (!files.some((g) => g.file === `${DIR}/${f}`)) rmSync(join(PUBLIC, DIR, f));
  }
  const problems = artProblems(manifest, lock, characters);
  const stale = Object.entries(renderTables(manifest, lock)).filter(([file, text]) => !existsSync(join(ROOT, TABLES, file)) || readFileSync(join(ROOT, TABLES, file), 'utf8') !== text);
  if (check) for (const [file] of stale) problems.push(`${TABLES}/${file} is out of date (run node tools/content/character-art.mjs)`);
  if (problems.length) {
    for (const p of problems) console.error(`ERROR ${p}`);
    process.exit(1);
  }
  for (const [file, text] of stale) writeFileSync(join(ROOT, TABLES, file), text);
  const held = Object.keys(manifest.looks).length - Object.keys(shown(manifest).looks).length;
  console.log(`character art OK: ${Object.keys(manifest.looks).length - held} painted characters${held ? ` (${held} held back)` : ''}${stale.length && !check ? `; wrote ${stale.map(([file]) => file).join(' and ')}` : ''}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
