// The painted characters of the Characters page (../character-art.mjs): what ships of each painting, and that nothing else does.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { CHARACTER_ART } from '../../../packages/client/src/frontend/design/characterArt.generated.ts';
import { BOXES, artProblems, cropOf, fileOf, renderTable } from '../character-art.mjs';
import { readManifests } from '../character-manifests.mjs';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const PUBLIC = join(ROOT, 'packages/client/public');
const read = (path) => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
const manifest = read('content/character-art.json');
const lock = read('content/character-art.lock.json');
const looks = Object.keys(manifest.looks);
const hash = (data) => createHash('sha256').update(data).digest('hex');

describe('the painted characters', () => {
  it('are characters in play, each with a backdrop and a tile of the painting the owner chose', () => {
    expect(looks).toHaveLength(5);
    expect(artProblems(manifest, lock, readManifests())).toEqual([]);
    expect(Object.keys(CHARACTER_ART).sort()).toEqual([...looks].sort());
    expect(readFileSync(join(ROOT, 'packages/client/src/frontend/design/characterArt.generated.ts'), 'utf8')).toBe(renderTable(manifest, lock));
  });

  it('ship as small pictures under the names the page asks for', async () => {
    for (const look of looks) {
      for (const kind of ['backdrop', 'tile']) {
        const data = readFileSync(join(PUBLIC, fileOf(look, kind)));
        const { format, width, height } = await sharp(data).metadata();
        expect([format, width, height], look).toEqual(kind === 'tile' ? ['webp', 256, 256] : ['webp', 1672, 941]);
        expect(data.length, `${look}, ${kind}`).toBeLessThanOrEqual(manifest.pictures[kind].maxBytes);
        expect(CHARACTER_ART[look][kind]).toBe(`${look}${kind === 'tile' ? '.tile' : ''}.webp?v=${hash(data).slice(0, 10)}`);
      }
    }
    expect(manifest.pictures).toEqual({ backdrop: { width: 1672, maxBytes: 150000 }, tile: { width: 256, maxBytes: 20000 } });
  });

  it('leave the paintings themselves out: nothing else lies in the folders the site is made from', () => {
    const under = (dir) => (existsSync(dir) ? readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)) : []);
    const ours = new Set(lock.files.map((f) => join(PUBLIC, f.file)));
    expect(under(join(PUBLIC, 'art')).filter((f) => !ours.has(f))).toEqual([]);
    // (No picture beside the page's code either: the bundle would take it along.)
    expect(under(join(ROOT, 'packages/client/src/frontend')).filter((f) => /\.(png|jpe?g|webp|avif)$/.test(f))).toEqual([]);
    const paintings = new Set(looks.map((l) => manifest.looks[l].sha256));
    for (const f of [...under(join(ROOT, 'assets-src/astra-character-art')), ...under(join(ROOT, 'packages/client/dist/art'))]) expect(paintings.has(hash(readFileSync(f))), f).toBe(false);
  });

  it('are on the provenance ledger: whose they are, from which painting', () => {
    const ledger = new Map(read('content/provenance.json').assets.map((a) => [a.file, a]));
    for (const look of looks)
      for (const kind of ['backdrop', 'tile']) {
        const a = ledger.get(fileOf(look, kind));
        expect(a?.creator, look).toMatch(/^Astra \(GPT\), for the owner, with OpenAI image generation \(chosen by the owner, 2026-12-23\)$/);
        expect([a.license, a.sourceSha256]).toEqual(['Owned', manifest.looks[look].sha256]);
        expect(a.url).toContain('266e854186');
      }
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
    expect(say({}, its, [])).toEqual([expect.stringMatching(/no character in play has this look/)]);
    expect(say({}, its, [{ ...who[0], status: 'queued' }])).toHaveLength(1);
    expect(say({}, lock).every((p) => /but not in content\/character-art\.json/.test(p))).toBe(true);
  });
});
