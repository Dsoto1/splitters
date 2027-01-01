// The environment generator (tools/content/environment.mjs, docs/PROCEDURAL_ENVIRONMENT_AUDIT.md §10): it matches
// what is shipped and builds byte-identical output twice; every level of detail is within its budget; collision
// shapes sit inside the visual bounds; the cliff's seam vertices line up across panels and variants; the leaf cards
// cover enough of their rectangles; and nothing in it draws from Math.random.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { ROOT, budgetProblems, build, load, validate } from '../environment.mjs';
import { coniferMesh, coniferSkeleton } from '../env/conifer.mjs';
import { broadleafMesh, broadleafSkeleton } from '../env/tree.mjs';
import { coverage } from '../env/leafFill.mjs';
import { crossedImpostor } from '../env/impostor.mjs';
import { Mesh } from '../env/mesh.mjs';
import { cliffMesh } from '../env/rock.mjs';
import { BARK_STRIPS, barkTextures, leafAtlas } from '../env/textures.mjs';
import { logMesh, logSkeleton } from '../env/deadwood.mjs';

/** Environment Phase 4, more variety (2026-11-17): species added through the existing generators. */
const PHASE4 = [
  'env.broadleaf.birch', 'env.broadleaf.olive', 'env.conifer.mountain_pine', 'env.conifer.larch', 'env.conifer.cypress',
  'env.shrub.juniper', 'env.shrub.sagebrush', 'env.grass.tall', 'env.grass.tussock', 'env.flower.alpine', 'env.flower.desert',
  'env.cactus.barrel', 'env.succulent.agave', 'env.rock.boulder_shard', 'env.rock.sandstone', 'env.cliff.sandstone', 'env.cliff.crag',
];
/** Environment Phase 5, the jungle set. */
const PHASE5 = ['env.broadleaf.jungle', 'env.fern.tree_fern', 'env.shrub.elephant_ear'];
/** The nature swap (2026-11-18): the dead tree, the Quaternius dead trees' replacement. */
const NATURE_SWAP = ['env.broadleaf.dead', 'env.rock.sandstone_spires'];
/** The Meshy banana plant's replacement (owner, 2026-12-13: "make in house banana plant"). */
const BANANA = ['env.palm.banana'];
const sha = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);

describe('environment generator', () => {
  const content = load();
  const { problems, species } = validate(content);
  let first;

  it('the content is valid', () => {
    expect(problems).toEqual([]);
    expect(species.map((s) => s.id).sort()).toEqual(['env.broadleaf.acacia', 'env.broadleaf.maple', 'env.broadleaf.oak', 'env.cactus.saguaro', 'env.cliff.face', 'env.conifer.pine_tall', 'env.conifer.spruce', 'env.deadwood.log', 'env.fern.bracken', 'env.flower.meadow', 'env.grass.clump', 'env.hedge.privet', 'env.hedge.yew', 'env.palm.coconut', 'env.palm.leaning', 'env.rock.boulder_angular', 'env.rock.boulder_round', 'env.rock.outcrop', 'env.rock.pebbles', 'env.rock.slab', 'env.shrub.broadleaf', 'env.shrub.laurel', 'env.water.eelgrass', ...PHASE4, ...PHASE5, ...NATURE_SWAP, ...BANANA].sort());
  });

  // The two builds are two tests: one test under one budget for both, a busy machine took 64 s against its 60.
  it('builds the same as is shipped and locked', async () => {
    first = await build(content, species);
    for (const [file, buf] of first.files) expect(sha(readFileSync(join(ROOT, 'packages/client/public', file))), `${file} is out of date (run node tools/content/environment.mjs)`).toBe(sha(buf));
    expect(readFileSync(join(ROOT, 'content/environment.lock.json'), 'utf8')).toBe(first.lock);
    expect(readFileSync(join(ROOT, 'packages/shared/src/content/environment.generated.ts'), 'utf8')).toBe(first.shared);
    expect(readFileSync(join(ROOT, 'packages/client/src/content/environment.generated.ts'), 'utf8')).toBe(first.client);
  }, 60000);

  it('builds byte-identical output twice', async () => {
    first ??= await build(content, species);
    const second = await build(content, species);
    expect([...second.files.keys()]).toEqual([...first.files.keys()]);
    for (const [file, buf] of first.files) expect(sha(second.files.get(file)), file).toBe(sha(buf));
    expect(second.lock).toBe(first.lock);
    expect(second.shared).toBe(first.shared);
    expect(second.client).toBe(first.client);
  }, 60000);

  it('every level of detail is within its budget and every file within its byte budget', async () => {
    first ??= await build(content, species);
    expect(budgetProblems(content, first)).toEqual([]);
    // The plan's targets: oak 2,800 / 900 / 250, pine 2,400 / 800 / 220, shrub 400 / 120, grass 24–36, boulder 700 / 220 / 60, cliff 2,000 / 600 / 150.
    const tris = Object.fromEntries(first.clientSpecies.map((s) => [s.id, s.triangles]));
    expect(tris['env.grass.clump'][0]).toBeGreaterThanOrEqual(24);
    expect(tris['env.grass.clump'][0]).toBeLessThanOrEqual(36);
    expect(tris['env.broadleaf.oak'][0]).toBeLessThanOrEqual(2800);
    expect(tris['env.conifer.pine_tall'][0]).toBeLessThanOrEqual(2400);
    expect(tris['env.shrub.broadleaf'][0]).toBeLessThanOrEqual(400);
    expect(tris['env.rock.boulder_angular'][0]).toBeLessThanOrEqual(700);
    // The round boulder, the slab and the outcrop (three masses in one) keep to the boulder's targets; the fallen log is lighter.
    for (const id of ['env.rock.boulder_round', 'env.rock.slab', 'env.rock.outcrop']) expect(tris[id][0], id).toBeLessThanOrEqual(760);
    expect(tris['env.deadwood.log'][0]).toBeLessThanOrEqual(460);
    // The plants brush's flowers and fern: no heavier than the Kenney pieces they replace (76 and 32-44 triangles).
    expect(tris['env.flower.meadow'][0]).toBeLessThanOrEqual(40);
    expect(tris['env.fern.bracken'][0]).toBeLessThanOrEqual(64);
    // Pebbles and eelgrass: light enough to grow by the thousand (Kenney's stones 16, the Meshy eelgrass 751).
    expect(tris['env.rock.pebbles'][0]).toBeLessThanOrEqual(64);
    expect(tris['env.water.eelgrass'][0]).toBeLessThanOrEqual(64);
    // Phase 4: the new ground cover grows by the thousand like the clump (<= 64); the new bushes are no heavier than the
    // laurel, the new trees than the oak and the cypress (a packed column) within the tree budget.
    for (const id of ['env.grass.tall', 'env.grass.tussock', 'env.flower.alpine', 'env.flower.desert', 'env.succulent.agave']) expect(tris[id].length === 1 && tris[id][0] <= 64, id).toBe(true);
    for (const id of ['env.shrub.juniper', 'env.shrub.sagebrush']) expect(tris[id][0], id).toBeLessThanOrEqual(500);
    for (const id of ['env.broadleaf.birch', 'env.broadleaf.olive', 'env.conifer.mountain_pine', 'env.conifer.larch']) expect(tris[id][0], id).toBeLessThanOrEqual(2800);
    // Every new species has the levels of detail and far stand-in (the crossed cards) of its kind (a new kind: of its category).
    const render = Object.fromEntries(first.clientSpecies.map((s) => [s.id, s]));
    for (const id of PHASE4) {
      const s = species.find((x) => x.id === id);
      const kin = species.find((x) => x.generator.kind === s.generator.kind && !PHASE4.includes(x.id)) ?? species.find((x) => x.category === s.category && !PHASE4.includes(x.id));
      expect(!!s.impostor, id).toBe(!!kin.impostor);
      expect(render[id].lods.length, id).toBe(render[kin.id].lods.length);
    }
    // Every level is lighter than the one before.
    for (const s of first.clientSpecies) for (let i = 1; i < s.triangles.length; i++) expect(s.triangles[i], s.id).toBeLessThan(s.triangles[i - 1]);
  }, 60000);

  it('a conifer keeps its crown in the far model: as wide at every height as in the nearer one (its top was a bare pole with a tuft)', async () => {
    const atlas = await leafAtlas(content.manifest.textures.leavesSeed);
    const conifers = species.filter((s) => s.generator.kind === 'conifer');
    expect(conifers.length).toBeGreaterThanOrEqual(5);
    for (const { id, generator: g, lods, variants } of conifers) {
      const sk = coniferSkeleton(g.seed, g);
      const trunk = sk.trunk.map((i) => sk.nodes[i].p);
      const low = Math.min(...sk.branches.filter((b) => !b.dead).map((b) => sk.nodes[b.base].p[1]));
      /** How far the needles reach from the trunk (m), in each tenth of the crown's height from below. */
      const reach = (lod) => {
        const { P } = coniferMesh(g.seed, sk, g, lod, variants[0].look, atlas).leaf;
        const wide = Array(10).fill(0);
        // Unbent sprays: four corners each.
        for (let k = 0; k < P.length; k += 12) {
          const c = [0, 3, 6, 9].map((o) => P.slice(k + o, k + o + 3));
          const r = Math.max(...c.map((p) => { const t = trunk.reduce((a, b) => (Math.abs(b[1] - p[1]) < Math.abs(a[1] - p[1]) ? b : a)); return Math.hypot(p[0] - t[0], p[2] - t[2]); }));
          const [y0, y1] = [Math.min(...c.map((p) => p[1])), Math.max(...c.map((p) => p[1]))];
          for (let b = 0; b < 10; b++) if (y1 > low + ((sk.H - low) * b) / 10 && y0 < low + ((sk.H - low) * (b + 1)) / 10) wide[b] = Math.max(wide[b], r);
        }
        return wide;
      };
      const [near, far] = [reach(lods[1]), reach(lods[2])];
      far.forEach((w, b) => {
        expect(w / near[b], `${id}, tenth ${b + 1} from below`).toBeGreaterThan(0.8);
        expect(w / near[b], `${id}, tenth ${b + 1} from below`).toBeLessThan(1.4);
      });
    }
  });

  // (LEAF-FILL, 2026-12-27: from 30 m every broadleaf took 255 cards of 1.6 times the size, however many leaves it has close up; a birch cost twice as much to fill as at arm's length.)
  it('a broadleaf at middle distance costs no more to fill than close up, and covers as much of the picture at every height', async () => {
    const atlas = await leafAtlas(content.manifest.textures.leavesSeed);
    const trees = species.filter((s) => s.generator.kind === 'broadleaf' && s.lods[0].cards > 0);
    expect(trees.length).toBeGreaterThanOrEqual(6);
    for (const { id, generator: g, lods, variants } of trees) {
      const sk = broadleafSkeleton(g.seed, g);
      const [near, far] = [lods[0], lods[1]].map((lod) => coverage(broadleafMesh(g.seed, sk, g, lod, variants[0].look, atlas).leaf, atlas, { low: sk.crownBase * 0.8, high: sk.H * 1.05 }));
      expect(far.fill / near.fill, `${id}: to fill`).toBeLessThan(0.97);
      expect(far.area / near.area, `${id}: covered`).toBeGreaterThan(0.89);
      expect(far.area / near.area, `${id}: covered`).toBeLessThan(1.05);
      near.tenths.forEach((covered, b) => {
        // (Where the crown has next to nothing, at its foot and tip, a single card decides.)
        if (covered < near.area * 0.06) return;
        expect(far.tenths[b] / covered, `${id}, tenth ${b + 1} from below`).toBeGreaterThan(0.85);
        expect(far.tenths[b] / covered, `${id}, tenth ${b + 1} from below`).toBeLessThan(1.2);
      });
    }
  });

  it('Phase 5, the jungle set: the tree fern wears fern fronds, the jungle tree hangs lianas, the elephant ear is vertex colour only', async () => {
    first ??= await build(content, species);
    const tris = Object.fromEntries(first.clientSpecies.map((s) => [s.id, s.triangles]));
    const g = (id) => species.find((s) => s.id === id).generator;
    // The jungle tree without its lianas is lighter: they are drawn (bark ropes and leaf cards), at every level.
    const jungle = species.find((s) => s.id === 'env.broadleaf.jungle');
    const bare = await build(content, [{ ...jungle, generator: { ...jungle.generator, vines: undefined } }]);
    tris['env.broadleaf.jungle'].slice(0, 3).forEach((t, i) => expect(t, `level ${i}`).toBeGreaterThan(bare.clientSpecies[0].triangles[i]));
    expect(g('env.fern.tree_fern').frondCards).toEqual(['fern.0']);
    expect(first.files.has('env/shrub.elephant_ear.green.glb')).toBe(true);
    expect(tris['env.shrub.elephant_ear'].length).toBe(3);
  }, 120000);

  /** The rows and columns something is drawn in, as shares of one card of a far stand-in's picture (card 0 or 1), and how far up from the bottom the drawing starts. */
  const drawn = ({ data, width, height }, card) => {
    const w = width / 2;
    let [x0, x1, y0, y1] = [w, -1, height, -1];
    for (let y = 0; y < height; y++)
      for (let x = 0; x < w; x++) {
        if (data[(y * width + card * w + x) * 4 + 3] < 128) continue;
        [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
      }
    return { wide: (x1 + 1 - x0) / w, high: (y1 + 1 - y0) / height, lift: (height - 1 - y1) / height };
  };

  it('a far stand-in fills its card, whatever the shape of the model (a wide one was drawn squashed, off the ground)', () => {
    /** An upright box standing on the ground: `w` metres wide both ways, `h` high. */
    const box = (w, h) => {
      const m = new Mesh();
      const r = w / 2;
      const c = [[-r, -r], [r, -r], [r, r], [-r, r]];
      c.forEach((a, i) => {
        const b = c[(i + 1) % 4];
        const at = (p, y) => m.vertex([p[0], y, p[1]], [0, 0, 1]);
        m.quad(at(a, 0), at(b, 0), at(b, h), at(a, h));
      });
      return m;
    };
    for (const [w, h] of [[1, 3], [1, 1], [3, 1], [6, 1.5]]) {
      const { picture, mesh } = crossedImpostor([{ mesh: box(w, h), texture: null }], 64);
      // (A tall one's picture is a whole number of 4 pixels wide, drawn at one scale: a few pixels short.)
      for (const card of [0, 1]) {
        const { wide, high, lift } = drawn(picture, card);
        const at = `${w} m wide, ${h} m high, card ${card}`;
        expect(wide, at).toBeGreaterThanOrEqual(0.93);
        expect(high, at).toBeGreaterThanOrEqual(0.93);
        expect(lift, at).toBeLessThanOrEqual(0.035);
      }
      expect(Math.max(...mesh.P.filter((_, i) => i % 3 === 1)), 'the card is as high as the model').toBeCloseTo(h, 6);
    }
  });

  it('every plant is as high from afar as near by, and stands on the ground', async () => {
    first ??= await build(content, species);
    const io = new NodeIO();
    let seen = 0;
    for (const s of first.clientSpecies)
      for (const v of s.variants) {
        const doc = await io.readBinary(new Uint8Array(first.files.get(v.file)));
        const mat = doc.getRoot().listMaterials().find((m) => m.getName().startsWith('env.impostor.'));
        if (!mat) continue;
        const { data, info } = await sharp(Buffer.from(mat.getBaseColorTexture().getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const cards = [0, 1].map((card) => drawn({ data, width: info.width, height: info.height }, card));
        expect(Math.max(...cards.map((c) => c.high)), `${v.file}: its far picture's height`).toBeGreaterThanOrEqual(0.75);
        // (It is drawn from the middle level, whose lowest leaf cards end in clear corners: juniper's leaves start 0.14 up.)
        expect(Math.min(...cards.map((c) => c.lift)), `${v.file}: its far picture's foot`).toBeLessThanOrEqual(0.15);
        seen++;
      }
    expect(seen).toBeGreaterThanOrEqual(50);
  }, 60000);

  it('the leaf atlas cards cover at least 55 % of their rectangles (alpha-tested pixels, not empty overdraw)', async () => {
    first ??= await build(content, species);
    for (const [k, c] of Object.entries(first.atlas.cards)) expect(c.coverage, k).toBeGreaterThanOrEqual(0.55);
  }, 60000);

  it('oak bark reads as bark: narrow furrows, as many across the trunk as along it would need, no seam (it was a net of blurred black bands)', async () => {
    const { raw } = await barkTextures(content.manifest.textures.barkSeed);
    const at = (x, y) => raw.data[(y * raw.width + x) * 3];
    const [w, h] = [raw.width / 4, raw.height];
    // The longest dark stretch of each column: a furrow that runs across the trunk is no wider than one along it.
    const dark = (v) => v < 140;
    let blot = 0;
    let furrows = 0;
    let sum = 0;
    let seam = 0;
    let step = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        sum += (at(x, y) / 255) ** 2.2;
        if (dark(at(x, y)) && !dark(at((x + w - 1) % w, y))) furrows++;
        if (x) step += Math.abs(at(x, y) - at(x - 1, y)) / (w - 1);
        // Dark all round, eight pixels each way: the middle of a blurred band.
        if (y >= 8 && y < h - 8 && x >= 8 && x < w - 8 && [[8, 0], [-8, 0], [0, 8], [0, -8], [6, 6], [-6, 6], [6, -6], [-6, -6]].every(([i, j]) => dark(at(x + i, y + j)))) blot++;
      }
      seam += Math.abs(at(0, y) - at(w - 1, y));
    }
    expect(furrows / h).toBeGreaterThan(12);
    expect(blot / (w * h)).toBeLessThan(0.005);
    expect(seam).toBeLessThan(step * 1.5);
    // As bright on the whole as the trunks have always been: a tree looks the same from afar.
    expect(sum / (w * h)).toBeGreaterThan(0.42);
    expect(sum / (w * h)).toBeLessThan(0.5);
  });

  it("the fallen log wears its bark twice round, at one scale both ways, and no triangle runs across the strip's edge", () => {
    const s = species.find((x) => x.id === 'env.deadwood.log');
    const g = s.generator;
    const { u0, u1 } = BARK_STRIPS.oak;
    for (const lod of s.lods) {
      const { bark } = logMesh(g.seed, logSkeleton(g.seed, g), g, lod, s.variants[0].look);
      let round = 0;
      for (let i = 0; i < bark.I.length; i += 3) {
        const us = [0, 1, 2].map((k) => bark.UV[bark.I[i + k] * 2]);
        for (const u of us) expect(u >= u0 - 1e-6 && u <= u1 + 1e-6).toBe(true);
        expect(Math.max(...us) - Math.min(...us)).toBeLessThan((u1 - u0) * 0.5);
        round += 1;
      }
      expect(round).toBeGreaterThan(0);
      // Along: one metre of log takes as much of the picture as one metre round it (the strip is half as wide as high).
      const v = Math.max(...Array.from({ length: bark.UV.length / 2 }, (_, i) => bark.UV[i * 2 + 1]).slice(0, (lod.sides + 2) * (lod.segments + 1)));
      expect(v).toBeCloseTo((g.length * 2) / (2 * 2 * Math.PI * g.radius[0]), 5);
    }
  });

  it('cliff panels butt seamlessly: the left edge of one is the right edge of the next, in every family, variant and level', () => {
    const cliffs = species.filter((s) => s.category === 'cliff');
    expect(cliffs.map((s) => s.id).sort()).toEqual(['env.cliff.crag', 'env.cliff.face', 'env.cliff.sandstone']);
    // Each cliff species is its own family (its own edge profile and ledges).
    expect(new Set(cliffs.map((s) => s.generator.familySeed)).size).toBe(cliffs.length);
    for (const cliff of cliffs) {
    const g = cliff.generator;
    for (const lod of cliff.lods) {
      const edges = cliff.variants.map((v) => {
        const m = cliffMesh(g.familySeed, g.seed, g, lod, v.look).rock;
        const left = [];
        const right = [];
        for (let i = 0; i < m.vertexCount; i++) {
          const [x, y, z] = [m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]];
          // Front-face vertices on the two edges (the side walls have the same x but face sideways).
          if (Math.abs(m.N[i * 3]) > 0.99) continue;
          if (Math.abs(x + g.width / 2) < 1e-9) left.push([y, z, ...m.N.slice(i * 3, i * 3 + 3)]);
          if (Math.abs(x - g.width / 2) < 1e-9) right.push([y, z, ...m.N.slice(i * 3, i * 3 + 3)]);
        }
        const key = (l) => l.map((p) => p.map((v) => v.toFixed(5)).join(',')).sort();
        return { left: key(left), right: key(right) };
      });
      for (const e of edges) {
        expect(e.left.length, `lod ${lod.nx}`).toBeGreaterThan(lod.ny);
        expect(e.left, 'left edge = right edge (same height, depth and normal)').toEqual(e.right);
      }
      expect(edges[1].left).toEqual(edges[0].left);
    }
    }
  });

  it('never uses Math.random (only the seeded generator, tools/content/env/rng.mjs)', () => {
    const dir = join(ROOT, 'tools/content/env');
    for (const f of [...readdirSync(dir).map((n) => join(dir, n)), join(ROOT, 'tools/content/environment.mjs')]) {
      const code = readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '');
      expect(/Math\.random/.test(code), f).toBe(false);
    }
  });
});
