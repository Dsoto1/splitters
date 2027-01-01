// The painted characters of the Characters page (../character-art.mjs): what ships of each painting, and that nothing else does.
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { CHARACTER_ART } from '../../../packages/client/src/frontend/design/characterArt.generated.ts';
import { HOME_ART } from '../../../packages/client/src/frontend/design/homeArt.generated.ts';
import { SHIPPED_PORTRAITS } from '../../../packages/client/src/frontend/portraitIndex.ts';
import { BOXES, QUALITY, artProblems, cropOf, fileOf, makePictures, renderTables, shown } from '../character-art.mjs';
import { readManifests } from '../character-manifests.mjs';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const PUBLIC = join(ROOT, 'packages/client/public');
const read = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
const manifest = read('content/character-art.json');
const lock = read('content/character-art.lock.json');
const looks = Object.keys(shown(manifest).looks);
const held = Object.entries(manifest.looks).filter(([, art]) => art.held);
const hash = (data) => createHash('sha256').update(data).digest('hex');

describe('the painted characters', () => {
  it('are characters in play, each with a backdrop and a tile of the painting the owner chose', () => {
    // (By hand-off: Balam, left of the first five; Ziggy and his ten variants; everyone else, the other four's second versions among them.)
    expect(Object.keys(manifest.packs).map((pack) => looks.filter((l) => manifest.looks[l].pack === pack).length)).toEqual([1, 10, 213, 7, 1, 1, 3, 5]);
    expect(artProblems(manifest, lock, readManifests())).toEqual([]);
    for (const table of [HOME_ART, CHARACTER_ART]) expect(Object.keys(table).sort()).toEqual([...looks].sort());
    for (const [file, text] of Object.entries(renderTables(manifest, lock))) expect(readFileSync(join(ROOT, 'packages/client/src/frontend/design', file), 'utf8'), file).toBe(text);
  });

  it('that are held back say why, and keep their portrait', () => {
    for (const [look, art] of held) {
      expect(art.held, look).toMatch(/\w{3,} \w+/);
      expect(SHIPPED_PORTRAITS[look], look).toBeDefined();
      expect([CHARACTER_ART[look], ...['backdrop', 'tile'].map((kind) => existsSync(join(PUBLIC, fileOf(look, kind))))], look).toEqual([undefined, false, false]);
    }
  });

  it('ship as small pictures under the names the page asks for', async () => {
    for (const look of looks) {
      for (const kind of ['backdrop', 'tile']) {
        const data = readFileSync(join(PUBLIC, fileOf(look, kind)));
        const { format, width, height } = await sharp(data).metadata();
        // (Three of the paintings are a line lower than the rest.)
        expect([format, width, height], look).toEqual(kind === 'tile' ? ['webp', 256, 256] : ['webp', 1672, height === 940 ? 940 : 941]);
        // (A painting that takes more has the least quality there is.)
        const { maxBytes, atMost = maxBytes } = manifest.pictures[kind];
        const { quality } = lock.files.find((f) => f.file === fileOf(look, kind));
        expect(data.length, `${look}, ${kind}`).toBeLessThanOrEqual(quality > QUALITY.tight ? maxBytes : atMost);
        expect(CHARACTER_ART[look][kind]).toBe(`${look}${kind === 'tile' ? '.tile' : ''}.webp?v=${hash(data).slice(0, 10)}`);
      }
    }
    expect(manifest.pictures).toEqual({ backdrop: { width: 1672, maxBytes: 150000, atMost: 180000 }, tile: { width: 256, maxBytes: 20000 } });
  });

  it('leave the paintings themselves out: nothing else lies in the folders the site is made from', () => {
    const under = (dir) => (existsSync(dir) ? readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)) : []);
    const ours = new Set(lock.files.map((f) => join(PUBLIC, f.file)));
    expect(under(join(PUBLIC, 'art')).filter((f) => !ours.has(f))).toEqual([]);
    // (No picture beside the page's code either: the bundle would take it along.)
    expect(under(join(ROOT, 'packages/client/src/frontend')).filter((f) => /\.(png|jpe?g|webp|avif)$/.test(f))).toEqual([]);
    const paintings = new Set(looks.map((l) => manifest.looks[l].sha256));
    for (const f of [...Object.keys(manifest.packs).flatMap((p) => under(join(ROOT, 'assets-src', p))), ...under(join(ROOT, 'packages/client/dist/art'))]) expect(paintings.has(hash(readFileSync(f))), f).toBe(false);
  });

  it('are on the provenance ledger: whose they are, from which painting', () => {
    const ledger = new Map(read('content/provenance.json').assets.map((a) => [a.file, a]));
    for (const look of looks)
      for (const kind of ['backdrop', 'tile']) {
        const a = ledger.get(fileOf(look, kind));
        const { pack, sha256 } = manifest.looks[look];
        const [said, commit] = { 'astra-character-art': ['chosen by the owner, 2026-12-23', '266e8541860514ef26d56ae08dc5eadcc38b3431'], 'astra-ziggy': ['approved by the owner, 2026-12-27', 'd959f46593ddbe86fdcd32f62c0c6b4079a045a3'], 'astra-paintings': ['approved by the owner, 2026-12-27', '0c160b04086a3229ad09b2ea7608e6234bc5b1a1'], 'astra-historical': ['approved by the owner, 2026-12-28', '100e749739ccc2c5d9fe8ca930f719a072f1290d'], 'astra-historical-trio': ['approved by the owner, 2026-12-29', 'c6cce1b06558266e946f654b6f1e885ba6510abe'], 'astra-toys-animalia': ['approved by the owner, 2026-12-30', 'ef74d1611f8454d140d7ce6af7b43383d8f1f3bc'], 'astra-ziggy-eye': ['approved by the owner, 2026-12-28', 'c7de5269ea6b7d38a51ea5aac7e8c77650544ac0'], 'astra-einstein-eye': ['approved by the owner, 2026-12-28', 'f6999b948ed049c3e7ba584f85b5dc502561f6e2'] }[pack];
        expect(a?.creator, look).toBe(`Astra (GPT), for the owner, with OpenAI image generation (${said})`);
        expect([a.license, a.source, a.sourceSha256]).toEqual(['Owned', `${pack}/${look}.${['astra-paintings', 'astra-historical', 'astra-ziggy-eye'].includes(pack) ? 'webp' : 'png'}`, sha256]);
        expect(a.url).toContain(`/tree/${commit}/`);
        // (How to get the painting again stands with its licence.)
        const licence = readFileSync(join(ROOT, manifest.packs[pack].licenseFile), 'utf8');
        expect(licence, pack).toContain(commit);
      }
  });
});

describe('behind Home', () => {
  it('on a desktop the painting is 83 % of the window wide (owner, 28 Dec 2026), or as wide as the height over the footer allows', () => {
    const sheet = readFileSync(join(ROOT, 'packages/client/src/frontend/design/home.css'), 'utf8');
    const [, wide, high] = /\.h-art img \{\s+width: [\d.]+%; width: min\(([\d.]+)cqw, ([\d.]+)cqh\); height: auto;/.exec(sheet).map(Number);
    expect(sheet).toMatch(/\.h-art \{ --h-one: [\d.]+vw; container-type: size; \}/); // (what cqw and cqh are measured by)
    for (const f of lock.files.filter((g) => !g.file.includes('.tile.')))
      // The owner's own window, 2400 x 1197, and an ultrawide one: the room over the footer (64 units of 1.33 and 1.6 px) in px. Nothing of the painting's foot is cut off.
      for (const [w, h] of [[2400, 1112], [3440, 1338], [1920, 1003]]) {
        const width = Math.min((w * wide) / 100, (h * high) / 100);
        expect((width * f.height) / f.width, f.file).toBeLessThan(h + 1);
      }
    expect(wide).toBe(83);
    expect(high).toBeCloseTo((100 * 1672) / 941, 1);
  });
});

describe('behind the live figure', () => {
  // What the page does with the table's numbers, read off its sheet: a unit of the stage on a usual window (`--u`) and on a wide one, where the list has ten columns.
  const sheet = readFileSync(join(ROOT, 'packages/client/src/frontend/design/collection.css'), 'utf8');
  const number = (rule) => Number(rule.exec(sheet)[1]);
  const [, vw, off] = /--p: min\(var\(--s\), (\d+)vw \/ 985\); --c-sink: \d+; --c-off: (\d+); \}/.exec(sheet).map(Number);
  const WINDOWS = { '1366 x 768': { s: 1366 / 1600, p: 1366 / 1600, off: 0 }, '1920 x 1080': { s: 1920 / 1600, p: Math.min(1920 / 1600, (1920 * vw) / 100 / 985), off } };
  // The room of a standard body (`.c-stand`), feet to head, and how wide one is in it: head and shoulders.
  const middle = 985 * (1 - number(/\.c-stand \{ position: absolute; left: ([\d.]+)%/) / 100);
  const [foot, tall] = [100 - number(/\.c-stage \{ --c-floor: ([\d.]+)%/), number(/\.c-stand \{[^}]* height: ([\d.]+)%/)].map((v) => (750 * v) / 100);
  const top = 750 - foot - tall;
  const FIGURE = [{ half: 45, from: top, to: top + 60 }, { half: 90, from: top + 60, to: 750 - foot }];
  // Their face: the middle of their tile, whose square has air round the head. (Starfarer looks out of the upper left of his square: his visor.)
  const face = (look) => (look === 'core.darkastronaut' ? { x: [0.2, 0.66], y: [0.1, 0.45] } : { x: [0.25, 0.75], y: [0.2, 0.75] });

  /** What is wrong with a painting in a window. `of`: its width, how far its right edge is from the window's, how much of its top is cut, in units of the stage. */
  const wrong = (look, { s, p, off }, [width, right, cut]) => {
    const f = lock.files.find((g) => g.file === fileOf(look, 'backdrop'));
    const tile = cropOf(manifest.looks[look].grid, BOXES.grid, f.width, f.height);
    const scale = (width * p) / f.width;
    const fromRight = (x) => (f.width - tile.left - tile.width * x) * scale + (right + off) * p;
    const down = (y) => (tile.top + tile.height * y) * scale - cut * p;
    const { x, y } = face(look);
    const [far, near, high, low] = [fromRight(x[0]), fromRight(x[1]), down(y[0]), down(y[1])];
    const covered = FIGURE.some((b) => near < (middle + b.half) * s && far > (middle - b.half) * s && low > b.from * s && high < b.to * s);
    return [...(scale > 1 ? ['larger than its own pixels'] : []), ...(covered ? ['its face behind the figure'] : []), ...(down(0.05) < 0 ? ['its head behind the header'] : [])];
  };
  const all = (at, change = {}) => Object.entries(WINDOWS).map(([name, w]) => [name, looks.flatMap((look) => wrong(look, { ...w, ...change }, at(look)).map((what) => `${look}: ${what}`))]);

  it('every painting is drawn no larger than it is, the face clear of the figure and the head clear of the header', () => {
    expect(all((look) => CHARACTER_ART[look].at)).toEqual(Object.keys(WINDOWS).map((name) => [name, []]));
  });

  it('as the crops were that a phone on its side still has, they were not', () => {
    const before = all((look) => {
      const f = lock.files.find((g) => g.file === fileOf(look, 'backdrop'));
      const c = cropOf(manifest.looks[look].backdrop, BOXES.backdrop, f.width, f.height);
      const unit = 985 / c.width; // (The crop filled the stage.)
      return [f.width * unit, (c.left + c.width - f.width) * unit, c.top * unit];
    }, { off: 0 });
    for (const [, found] of before) for (const what of ['larger than its own pixels', 'its face behind the figure', 'its head behind the header']) expect(found.filter((line) => line.endsWith(what)).length, what).toBeGreaterThan(5);
  });
});

describe('a crop', () => {
  it("is what CSS shows of a background at `x% y% / width%`", () => {
    expect(cropOf([50, 50, 100], [1, 1], 100, 100)).toEqual({ left: 0, top: 0, width: 100, height: 100 });
    expect(cropOf([0, 100, 200], [1, 1], 100, 100)).toEqual({ left: 0, top: 50, width: 50, height: 50 });
    // (Balam's tile, measured in the approved picture: his head, 499 px square.)
    const c = cropOf(manifest.looks['core.aztecjaguar'].grid, BOXES.grid, 1672, 941);
    expect(Object.values(c).map(Math.round)).toEqual([751, 75, 499, 499]);
  });

  it('that changed, shows an edge, or belongs to nobody in play is named', () => {
    const who = [{ look: 'core.aztecjaguar', use: 'player' }];
    const one = { ...manifest, looks: { 'core.aztecjaguar': manifest.looks['core.aztecjaguar'] } };
    const its = { files: lock.files.filter((f) => f.title === 'Balam Nightclaw') };
    const say = (change, files = its, characters = who) => artProblems({ ...one, looks: { 'core.aztecjaguar': { ...one.looks['core.aztecjaguar'], ...change } } }, files, characters);
    expect(say({})).toEqual([]);
    expect(say({ grid: [60, 17, 335] })).toEqual([expect.stringMatching(/its tile isn't made from this painting and crop/)]);
    expect(say({ sha256: 'another' })).toHaveLength(2);
    // Too small for its box: the page would show past the painting.
    expect(say({ backdrop: [50, 50, 120] })).toEqual([expect.stringMatching(/`backdrop` reaches past the painting's edge/)]);
    expect(say({ phone: [50, 50, 99] })).toEqual([expect.stringMatching(/`phone` reaches past/)]);
    // A face at the left, where Home has its list: the painting is to be turned round.
    const left = { files: its.files.map((f) => (f.crop ? { ...f, crop: [10, 11.4, 335] } : f)) };
    expect(say({ grid: [10, 11.4, 335] }, left)).toEqual([expect.stringMatching(/its face is 22 % across, under Home's list: say "mirror": true/)]);
    // Its pictures are made anew for that, and only then right.
    expect(say({ mirror: true })).toEqual([expect.stringMatching(/its backdrop isn't made from this painting/), expect.stringMatching(/its tile isn't made from this painting/)]);
    expect(say({ mirror: true }, { files: its.files.map((f) => ({ ...f, mirror: true })) })).toEqual([]);
    expect(say({}, its, [])).toEqual([expect.stringMatching(/no character in play has this look/)]);
    expect(say({}, its, [{ ...who[0], status: 'queued' }])).toHaveLength(1);
    expect(say({}, lock).every((p) => /doesn't have it or holds it back/.test(p))).toBe(true);
    expect(say({ pack: 'nobody' })).toContainEqual(expect.stringMatching(/no such pack, "nobody"/));
  });
});

describe('a hand-off', () => {
  /** Two characters in two hand-offs, and a folder with the painting of the second only: noise, which packs badly. */
  const handOff = async (sigma, pictures, as = 'png') => {
    const folder = mkdtempSync(join(tmpdir(), 'art-'));
    const painting = await sharp({ create: { width: 640, height: 360, channels: 3, background: '#888', noise: { type: 'gaussian', mean: 128, sigma } } })[as]().toBuffer();
    writeFileSync(join(folder, `core.new.${as}`), painting);
    const art = { grid: [50, 50, 300], backdrop: [50, 50, 200], phone: [50, 50, 200] };
    const manifest = { packs: { one: {}, two: {} }, pictures, looks: { 'core.old': { pack: 'one', sha256: 'old', ...art }, 'core.new': { pack: 'two', sha256: hash(painting), ...art } } };
    const lock = { files: ['backdrop', 'tile'].map((kind) => ({ file: fileOf('core.old', kind), source: 'one', bytes: 1 })) };
    try {
      return { lock, files: await makePictures(manifest, lock, folder, folder, (look) => look), there: readdirSync(join(folder, 'art/characters')).sort() };
    } finally {
      rmSync(folder, { recursive: true });
    }
  };
  const tile = { width: 64, maxBytes: 20000 };

  it('brings its own paintings only: everyone else keeps the pictures they have', async () => {
    const { lock, files, there } = await handOff(4, { backdrop: { width: 640, maxBytes: 90000 }, tile });
    expect(files.slice(0, 2)).toEqual(lock.files);
    expect(files.slice(2).map((f) => [f.file, f.source, f.src])).toEqual(['backdrop', 'tile'].map((kind) => [fileOf('core.new', kind), 'two', 'core.new.png']));
    expect(there).toEqual(['core.new.tile.webp', 'core.new.webp']);
  });

  it("of full-size WebP copies is read as it is: the hash on the list is that file's", async () => {
    const { files } = await handOff(4, { backdrop: { width: 640, maxBytes: 90000 }, tile }, 'webp');
    expect(files.slice(2).map((f) => [f.src, f.width])).toEqual([['core.new.webp', 640], ['core.new.webp', 64]]);
  });

  it('leaves out who is held back, with their painting in the folder too', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'art-'));
    const painting = await sharp({ create: { width: 640, height: 360, channels: 3, background: '#888' } }).png().toBuffer();
    for (const look of ['core.new', 'core.later']) writeFileSync(join(folder, `${look}.png`), painting);
    const art = { pack: 'one', sha256: hash(painting), grid: [70, 50, 300], backdrop: [50, 50, 200] };
    const manifest = { packs: { one: {} }, pictures: { backdrop: { width: 640, maxBytes: 90000 }, tile }, looks: { 'core.new': art, 'core.later': { ...art, held: 'why it waits' } } };
    const files = await makePictures(manifest, { files: [] }, folder, folder, (look) => look);
    expect(files.map((f) => f.file)).toEqual([fileOf('core.new', 'backdrop'), fileOf('core.new', 'tile')]);
    expect(Object.values(renderTables(manifest, { files })).join()).not.toContain('core.later');
    const who = ['core.new', 'core.later'].map((look) => ({ look, use: 'player' }));
    expect(artProblems(manifest, { files }, who)).toEqual([]);
    // (Taken back after its pictures were made: they go.)
    expect(artProblems({ ...manifest, looks: { 'core.new': { ...art, held: 'why it waits' } } }, { files }, who)).toHaveLength(2);
    // The yes: the line goes, and the importer makes the pictures.
    const { held: _held, ...yes } = manifest.looks['core.later'];
    expect(await makePictures({ ...manifest, looks: { 'core.later': yes } }, { files }, folder, folder, (look) => look)).toHaveLength(2);
    rmSync(folder, { recursive: true });
  });

  it('a painting with its figure at the left comes the other way round, in both pictures; its crops are for the turned one', async () => {
    // Red at the left, blue at the right: turned round, a tile cut from the left edge is blue.
    const folder = mkdtempSync(join(tmpdir(), 'art-'));
    const half = (background) => sharp({ create: { width: 320, height: 360, channels: 3, background } }).png().toBuffer();
    const painting = await sharp({ create: { width: 640, height: 360, channels: 3, background: '#000' } }).composite([{ input: await half('#f00'), left: 0, top: 0 }, { input: await half('#00f'), left: 320, top: 0 }]).png().toBuffer();
    writeFileSync(join(folder, 'core.new.png'), painting);
    const manifest = { packs: { one: {} }, pictures: { backdrop: { width: 640, maxBytes: 90000 }, tile }, looks: { 'core.new': { pack: 'one', sha256: hash(painting), mirror: true, grid: [0, 50, 300], backdrop: [50, 50, 200] } } };
    const out = mkdtempSync(join(tmpdir(), 'art-out-'));
    const files = await makePictures(manifest, { files: [] }, folder, out, (look) => look);
    expect(files.map((f) => f.mirror)).toEqual([true, true]);
    const at = async (kind, x) => [...(await sharp(join(out, fileOf('core.new', kind))).extract({ left: x, top: 20, width: 1, height: 1 }).raw().toBuffer())].map((v) => (v > 128 ? 1 : 0));
    expect([await at('backdrop', 100), await at('backdrop', 540), await at('tile', 20)]).toEqual([[0, 0, 1], [1, 0, 0], [0, 0, 1]]);
  });

  it('a painting too full of detail for its bytes the usual way is packed tightly, as well as fits; one that fits in neither gets a few bytes more, or is said', async () => {
    // (Small, packing tightly is slow: at 640 wide this took 11 s by itself, and ran past its 20 s beside others.)
    const backdrop = async (maxBytes, atMost) => (await handOff(40, { backdrop: { width: 320, maxBytes, atMost }, tile })).files[2];
    const usual = await backdrop(1000000);
    expect(usual.quality).toBe(QUALITY.most);
    const tight = await backdrop(12500);
    expect(tight.bytes).toBeLessThanOrEqual(12500);
    expect(tight.quality).toBeLessThan(QUALITY.least);
    expect(tight.quality).toBeGreaterThan(QUALITY.tight);
    const over = await backdrop(3000, 12500);
    expect(over.quality).toBe(QUALITY.tight);
    expect(over.bytes).toBeGreaterThan(3000);
    expect(over.bytes).toBeLessThan(tight.bytes);
    await expect(backdrop(3000)).rejects.toThrow(/its backdrop doesn't fit 3000 bytes at quality 20/);
  });
});
