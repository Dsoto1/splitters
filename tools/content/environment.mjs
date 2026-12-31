// The procedural environment (docs/PROCEDURAL_ENVIRONMENT_AUDIT.md §9.2, §10): species generated from seeds.
//
//   node tools/content/environment.mjs           build: GLBs and pictures in packages/client/public/env/, the lock, the generated tables
//   node tools/content/environment.mjs --check   rebuild in memory and check every output is byte-identical to what is shipped
//
// Reads content/environment.json (generator version, pack, picture seeds, budgets) and content/environment/<family>.json
// (species). For each species: its structure from its seed, each level of detail and a crossed-card stand-in, once per
// material variant, as env/<family>.<species>.<variant>.glb; its collision shapes and size (shared by the variants).
// Writes content/environment.lock.json (sha, bytes, triangles per level, generator and asset versions),
// packages/shared/src/content/environment.generated.ts (gameplay data only: no files, no pictures) and
// packages/client/src/content/environment.generated.ts (files, levels of detail, pictures).
// Deterministic: only seeded random numbers (tools/content/env/rng.mjs), vertex data rounded before writing.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, shape, sq, tsInline } from './weapons.mjs';
import { formatLock, readLock } from './lockfile.mjs';
import { surfaceTypeIds } from './surface-types.mjs';
import { barkTextures, leafAtlas, png, rockTextures } from './env/textures.mjs';
import { writeModel } from './env/mesh.mjs';
import { crossedImpostor } from './env/impostor.mjs';
import { farKeys, packFar, viewAtlas } from './env/farViews.mjs';
import { broadleafMesh, broadleafShapes, broadleafSkeleton } from './env/tree.mjs';
import { coniferMesh, coniferShapes, coniferSkeleton } from './env/conifer.mjs';
import { eelgrassMesh, fernMesh, flowerMesh, grassMesh, leafPlantMesh, rosetteMesh, shrubMesh, shrubSkeleton } from './env/plants.mjs';
import { palmMesh, palmShapes, palmSkeleton } from './env/palm.mjs';
import { bananaMesh, bananaShapes, bananaSkeleton } from './env/banana.mjs';
import { cactusMesh, cactusShapes, cactusSkeleton } from './env/cactus.mjs';
import { hedgeMesh, hedgeShapes, hedgeSkeleton } from './env/hedge.mjs';
import { boulderHull, boulderMesh, boulderSurface, cliffMesh, cliffShapes, outcropMesh, outcropShapes, outcropStructure, pebblesMesh, rockShapes, slabHull } from './env/rock.mjs';
import { logMesh, logShapes, logSkeleton } from './env/deadwood.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const MANIFEST = 'content/environment.json';
const FAMILIES = 'content/environment';
const LOCK = 'content/environment.lock.json';
const OUT = 'packages/client/public/env';
const SHARED = 'packages/shared/src/content/environment.generated.ts';
const CLIENT = 'packages/client/src/content/environment.generated.ts';

/** The far trees' views: a view's side and the empty rim round it (px), how many round the tree, and how far up from level each row looks (degrees). */
const VIEWS = { cell: 192, rim: 4, yaws: 8, pitches: [0, 30, 65] };

export const CATEGORIES = ['tree', 'plant', 'groundcover', 'rock', 'boulder', 'cliff', 'deadwood'];
const KINDS = { broadleaf: 'tree', conifer: 'tree', palm: 'tree', banana: 'tree', cactus: 'tree', shrub: 'plant', hedge: 'plant', grass: 'groundcover', flower: 'groundcover', fern: 'groundcover', eelgrass: 'groundcover', rosette: 'groundcover', leafplant: 'plant', pebbles: 'rock', boulder: 'boulder', slab: 'boulder', outcrop: 'boulder', cliff: 'cliff', log: 'deadwood' };
const { num, int, str, bool, en, tup, arr, obj, map } = shape;
const ID = /^env\.[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/;
// (+ 0 turns -0 into 0: a table entry must read back from JSON, which has no -0.)
const mm = (v) => Math.round(v * 1000) / 1000 + 0;
const sha = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);

const readJson = (root, rel) => JSON.parse(readFileSync(join(root, rel), 'utf8'));

export function load(root = ROOT) {
  const manifest = readJson(root, MANIFEST);
  const families = readdirSync(join(root, FAMILIES)).filter((f) => f.endsWith('.json')).sort().map((f) => ({ file: `${FAMILIES}/${f}`, data: readJson(root, `${FAMILIES}/${f}`) }));
  return { manifest, families };
}

/** Check the content's shape and references: { problems, species }. */
export function validate(content, root = ROOT) {
  const problems = [];
  const surfaces = new Set(surfaceTypeIds(root));
  const m = content.manifest;
  problems.push(...check(m, obj({ $comment: str, generatorVersion: int, pack: obj({ id: str, title: str, creator: str, url: str, license: str, licenseFile: str }), textures: obj({ seed: int, barkSeed: int, rockSeed: int, leavesSeed: int, minCoverage: num }), budgets: obj({ maxBytes: int, textureMaxBytes: int, triangles: map(arr(int, 1)) }) }), MANIFEST));
  for (const k of Object.keys(m.budgets?.triangles ?? {})) if (!CATEGORIES.includes(k)) problems.push(`${MANIFEST}: budgets.triangles.${k}: not a category (${CATEGORIES.join(', ')})`);
  const species = [];
  const ids = new Set();
  for (const { file, data } of content.families) {
    for (const k of Object.keys(data)) if (!['$comment', 'family', 'species'].includes(k)) problems.push(`${file}: unknown field "${k}"`);
    const spec = obj({
      id: str, displayName: str, category: en(CATEGORIES), assetVersion: int, notes: map(str), nominalHeight: num,
      nav: en(['none', 'obstacle', 'boundary']), role: en(['decorative', 'cover', 'blocking']), 'conceals?': bool, 'surface?': str,
      placement: obj({ maxSlopeDegrees: num, minSpacing: num, scale: tup(2) }),
      generator: obj({ kind: en(Object.keys(KINDS)), seed: int }),
      lods: arr(obj({ distance: num }), 1),
      'impostor?': obj({ distance: num, size: int, 'views?': bool }),
      'budget?': arr(int, 1),
      variants: arr(obj({ index: int, name: str, look: map(num) }), 1),
    });
    for (const [i, s] of (data.species ?? []).entries()) {
      const where = `${file}: species[${i}] (${s?.id})`;
      // Generator and level parameters are the generator's own (checked by what it reads); the rest is strict.
      const bad = check({ ...s, generator: { kind: s?.generator?.kind, seed: s?.generator?.seed }, lods: (s?.lods ?? []).map((l) => ({ distance: l?.distance })), variants: (s?.variants ?? []).map((v) => ({ index: v?.index, name: v?.name, look: {} })) }, spec, where);
      problems.push(...bad);
      if (bad.length) continue;
      if (!ID.test(s.id) || s.id.split('.')[1] !== data.family) problems.push(`${where}: id must be env.${data.family}.<species> (lower case, digits, _)`);
      if (ids.has(s.id)) problems.push(`${where}: id listed twice`);
      ids.add(s.id);
      if (KINDS[s.generator.kind] !== s.category) problems.push(`${where}: a ${s.generator.kind} generator makes a ${KINDS[s.generator.kind]}, not a ${s.category}`);
      if (!s.notes[String(s.assetVersion)]) problems.push(`${where}: notes has no entry for assetVersion ${s.assetVersion} (say what changed)`);
      const idx = s.variants.map((v) => v.index);
      if (new Set(idx).size !== idx.length || idx.some((v) => v < 0 || v > 255)) problems.push(`${where}: variant indices must be distinct, 0–255`);
      if (s.variants[0]?.index !== 0) problems.push(`${where}: the first variant must be index 0 (the default)`);
      const names = s.variants.map((v) => v.name);
      if (new Set(names).size !== names.length || names.some((n) => !/^[a-z][a-z0-9_]*$/.test(n))) problems.push(`${where}: variant names must be distinct lower-case words`);
      if (s.lods[0].distance !== 0 || s.lods.some((l, j) => j && l.distance <= s.lods[j - 1].distance)) problems.push(`${where}: lods must start at 0 m and increase`);
      if (s.impostor && s.impostor.distance <= s.lods[s.lods.length - 1].distance) problems.push(`${where}: impostor must start beyond the last level`);
      // Ground cover and small rocks never collide or steer bots; ground cover that hides a player (a fern) is cover, the rest decoration.
      if ((s.category === 'groundcover' || s.category === 'rock') && (s.nav !== 'none' || s.role !== (s.conceals ? 'cover' : 'decorative'))) problems.push(`${where}: ${s.category === 'rock' ? 'small rocks' : 'ground cover'} have nav none and role ${s.conceals ? 'cover (it conceals)' : 'decorative'}`);
      if (s.category === 'rock' && s.conceals) problems.push(`${where}: small rocks do not conceal`);
      if (s.surface !== undefined && !surfaces.has(s.surface)) problems.push(`${where}: surface ${s.surface} is not a surface type (content/surface-types.json)`);
      species.push({ ...s, family: data.family, file });
    }
  }
  for (const sv of ['bark', 'rock', 'foliage']) if (!surfaces.has(sv)) problems.push(`content/surface-types.json: the environment needs surface type ${sv}`);
  return { problems, species };
}

/** Build every output in memory (`bake` false: far trees' pictures that would have to be made anew are an error instead): { files: Map(path → Buffer), lock, shared, client, report }. */
export async function build(content, species, { bake = true } = {}) {
  const m = content.manifest;
  const files = new Map();
  const lockFiles = [];
  const report = [];
  const t = m.textures;
  const bark = await barkTextures(t.barkSeed);
  const rock = await rockTextures(t.rockSeed);
  const atlas = await leafAtlas(t.leavesSeed);
  const pics = { 'env/bark.webp': bark.color, 'env/bark_n.webp': bark.normal, 'env/rock.webp': rock.color, 'env/rock_n.webp': rock.normal, 'env/leaves.webp': atlas.webp };
  for (const [file, buf] of Object.entries(pics)) {
    files.set(file, buf);
    lockFiles.push({ file, sha256: sha(buf), bytes: buf.length, source: m.pack.id, src: file.slice(4).replace(/\.webp$/, ''), generatorVersion: m.generatorVersion });
  }
  const materials = {
    'env.bark': { roughness: 0.92 },
    'env.leaf': { alpha: 'MASK', cutoff: 0.5, doubleSided: true, roughness: 0.8 },
    'env.rock': { roughness: 0.88 },
    'env.grass': { doubleSided: true, roughness: 0.85 },
  };
  const far = [];
  const shapesMade = new Map();
  const locked = new Map(readLock(join(ROOT, LOCK)).files.map((f) => [f.file, f]));
  const sharedSpecies = [];
  const clientSpecies = [];
  for (const s of species) {
    const g = s.generator;
    let structure;
    let shapes = [];
    // Each variant: its levels as [{ distance, parts: [{ material, mesh }] }].
    const levelsFor = (look) => {
      switch (g.kind) {
        case 'broadleaf':
          return s.lods.map((l) => {
            const mesh = broadleafMesh(g.seed, structure, g, l, look, atlas);
            return { distance: l.distance, parts: [{ material: 'env.bark', mesh: mesh.bark }, { material: 'env.leaf', mesh: mesh.leaf }] };
          });
        case 'conifer':
          return s.lods.map((l) => {
            const mesh = coniferMesh(g.seed, structure, g, l, look, atlas);
            return { distance: l.distance, parts: [{ material: 'env.bark', mesh: mesh.bark }, { material: 'env.leaf', mesh: mesh.leaf }] };
          });
        case 'palm':
          return s.lods.map((l) => {
            const mesh = palmMesh(g.seed, structure, g, l, look, atlas);
            return { distance: l.distance, parts: [{ material: 'env.bark', mesh: mesh.bark }, { material: 'env.leaf', mesh: mesh.leaf }] };
          });
        case 'banana':
          return s.lods.map((l) => ({ distance: l.distance, parts: [{ material: 'env.grass', mesh: bananaMesh(g.seed, structure, g, l, look).plant }] }));
        case 'cactus':
          return s.lods.map((l) => ({ distance: l.distance, parts: [{ material: 'env.bark', mesh: cactusMesh(g.seed, structure, g, l, look).bark }] }));
        case 'hedge':
          return s.lods.map((l) => ({ distance: l.distance, parts: [{ material: 'env.leaf', mesh: hedgeMesh(g.seed, structure, g, l, look, atlas).leaf }] }));
        case 'shrub':
          return s.lods.map((l) => {
            const mesh = shrubMesh(g.seed, structure, g, l, look, atlas);
            return { distance: l.distance, parts: [{ material: 'env.bark', mesh: mesh.bark }, { material: 'env.leaf', mesh: mesh.leaf }] };
          });
        case 'grass':
          return [{ distance: 0, parts: [{ material: 'env.grass', mesh: grassMesh(g.seed, g, look).grass }] }];
        case 'flower': {
          const f = flowerMesh(g.seed, g, look, atlas);
          return [{ distance: 0, parts: [{ material: 'env.grass', mesh: f.stems }, { material: 'env.leaf', mesh: f.heads }] }];
        }
        case 'fern':
          return [{ distance: 0, parts: [{ material: 'env.leaf', mesh: fernMesh(g.seed, g, look, atlas).fronds }] }];
        case 'eelgrass':
          return [{ distance: 0, parts: [{ material: 'env.grass', mesh: eelgrassMesh(g.seed, g, look).grass }] }];
        case 'rosette':
          return [{ distance: 0, parts: [{ material: 'env.grass', mesh: rosetteMesh(g.seed, g, look).leaves }] }];
        case 'leafplant':
          return s.lods.map((l) => ({ distance: l.distance, parts: [{ material: 'env.grass', mesh: leafPlantMesh(g.seed, g, look, l).leaves }] }));
        case 'pebbles':
          return [{ distance: 0, parts: [{ material: 'env.rock', mesh: pebblesMesh(g.seed, g, look).rock }] }];
        case 'outcrop':
          return s.lods.map((l) => ({ distance: l.distance, parts: [{ material: 'env.rock', mesh: outcropMesh(g.seed, g, structure, l.triangles, look).rock }] }));
        case 'log':
          return s.lods.map((l) => {
            const mesh = logMesh(g.seed, structure, g, l, look);
            return { distance: l.distance, parts: [{ material: 'env.bark', mesh: mesh.bark }, { material: 'env.grass', mesh: mesh.wood }] };
          });
        case 'boulder':
        case 'slab':
          return s.lods.map((l) => ({ distance: l.distance, parts: [{ material: 'env.rock', mesh: boulderMesh(g.seed, g, structure.surface, l.triangles, look).rock }] }));
        case 'cliff':
          return s.lods.map((l) => ({ distance: l.distance, parts: [{ material: 'env.rock', mesh: cliffMesh(g.familySeed, g.seed, g, l, look).rock }] }));
        default:
          throw new Error(`unknown generator ${g.kind}`);
      }
    };
    if (g.kind === 'broadleaf') {
      structure = broadleafSkeleton(g.seed, g);
      shapes = broadleafShapes(structure, g);
    } else if (g.kind === 'conifer') {
      structure = coniferSkeleton(g.seed, g);
      shapes = coniferShapes(structure, g);
    } else if (g.kind === 'palm') {
      structure = palmSkeleton(g.seed, g);
      shapes = palmShapes(structure, g);
    } else if (g.kind === 'banana') {
      structure = bananaSkeleton(g.seed, g);
      shapes = bananaShapes(structure, g);
    } else if (g.kind === 'cactus') {
      structure = cactusSkeleton(g.seed, g);
      shapes = cactusShapes(structure, { ...g, surface: s.surface ?? 'bark' });
    } else if (g.kind === 'hedge') {
      structure = hedgeSkeleton(g.seed, g);
      shapes = hedgeShapes(structure).map((sh) => ({ ...sh, surface: s.surface ?? sh.surface }));
    } else if (g.kind === 'shrub') structure = shrubSkeleton(g.seed, g);
    else if (g.kind === 'boulder' || g.kind === 'slab') {
      const hull = g.kind === 'slab' ? slabHull(g.seed, g) : boulderHull(g.seed, g);
      structure = { hull, surface: boulderSurface(g.seed, g, hull) };
      shapes = rockShapes(hull, structure.surface);
    } else if (g.kind === 'outcrop') {
      structure = outcropStructure(g.seed, g);
      shapes = outcropShapes(structure);
    } else if (g.kind === 'log') {
      structure = logSkeleton(g.seed, g);
      shapes = logShapes(structure, s.surface ?? 'bark');
    }
    const [, family, name] = s.id.split('.');
    const variants = [];
    let size = null;
    let lodTris = null;
    for (const v of s.variants) {
      const levels = levelsFor(v.look);
      if (g.kind === 'cliff' && !shapes.length) shapes = cliffShapes(levels[levels.length - 1].parts[0].mesh);
      if (s.impostor) {
        // The far stand-in: two crossed cards with pictures of the middle level (light, the same outline).
        const src = levels[Math.min(1, levels.length - 1)].parts.map(({ material, mesh }) => ({ mesh, texture: material === 'env.leaf' ? atlas.raw : material === 'env.rock' ? rock.raw : material === 'env.grass' ? null : bark.raw, alphaTest: material === 'env.leaf' }));
        const imp = crossedImpostor(src, s.impostor.size);
        // The trial of far trees seen from many sides (`?fartrees=1`): pictures of their own, of the level they take over from.
        if (s.impostor.views) {
          const last = levels[levels.length - 1].parts.map(({ material, mesh }) => ({ mesh, texture: material === 'env.leaf' ? atlas.raw : bark.raw, alphaTest: material === 'env.leaf' }));
          const keys = farKeys(last, VIEWS);
          const colour = `env/far.${family}.${name}.${v.name}.ktx2`;
          // One picture of the directions for every look of a shape.
          const normal = shapesMade.get(keys.shape) ?? `env/far.${family}.${name}.${v.name}_n.ktx2`;
          const had = (path, key) => {
            const e = locked.get(path);
            if (e?.made !== key || !existsSync(join(ROOT, OUT, '..', path))) return null;
            const buf = readFileSync(join(ROOT, OUT, '..', path));
            return sha(buf) === e.sha256 ? { buf, box: e.box } : null;
          };
          let views = null;
          const make = async (path, key, kind) => {
            const old = had(path, key);
            if (old) return old;
            if (!bake) throw new Error(`${path}: made from something older (run node tools/content/environment.mjs)`);
            views ??= viewAtlas(last, VIEWS);
            return { buf: await packFar(views[kind], kind), box: views.box };
          };
          const pics = [[colour, await make(colour, keys.look, 'colour'), keys.look]];
          if (!shapesMade.has(keys.shape)) pics.push([normal, await make(normal, keys.shape, 'normal'), keys.shape]);
          shapesMade.set(keys.shape, normal);
          for (const [path, { buf, box }, made] of pics) {
            files.set(path, buf);
            lockFiles.push({ file: path, sha256: sha(buf), bytes: buf.length, source: m.pack.id, src: `${s.id}#${v.name}`, generatorVersion: m.generatorVersion, assetVersion: s.assetVersion, made, box });
          }
          far.push({ file: `env/${family}.${name}.${v.name}.glb`, colour, normal, ...pics[0][1].box });
        }
        materials[`env.impostor.${family}.${name}.${v.name}`] = { alpha: 'MASK', cutoff: 0.5, doubleSided: true, roughness: 1, texture: png(imp.picture.data, imp.picture.width, imp.picture.height) };
        levels.push({ distance: s.impostor.distance, billboard: true, parts: [{ material: `env.impostor.${family}.${name}.${v.name}`, mesh: imp.mesh }] });
      }
      const tris = levels.map((l) => l.parts.reduce((n, p) => n + p.mesh.triangles, 0));
      if (!lodTris) lodTris = tris;
      if (!size) {
        // Bounds at scale 1 from level 0, as a footprint centred on the placement: [width x, height, depth z].
        let ax = 0;
        let az = 0;
        let top = 0;
        for (const { mesh } of levels[0].parts)
          for (let i = 0; i < mesh.P.length; i += 3) {
            ax = Math.max(ax, Math.abs(mesh.P[i]));
            top = Math.max(top, mesh.P[i + 1]);
            az = Math.max(az, Math.abs(mesh.P[i + 2]));
          }
        size = [mm(ax * 2), mm(top), mm(az * 2)];
      }
      const file = `env/${family}.${name}.${v.name}.glb`;
      const glb = await writeModel(`${family}_${name}_${v.name}`, levels, materials);
      files.set(file, glb);
      lockFiles.push({ file, sha256: sha(glb), bytes: glb.length, triangles: tris[0], lodTriangles: tris, source: m.pack.id, src: `${s.id}#${v.name}`, generatorVersion: m.generatorVersion, assetVersion: s.assetVersion });
      variants.push({ index: v.index, name: v.name, file });
      report.push(`${s.id}#${v.name}: ${tris.join(' / ')} triangles, ${glb.length} B`);
    }
    const round = (sh) => {
      if (sh.kind === 'capsule') return { kind: 'capsule', a: sh.a.map(mm), b: sh.b.map(mm), r: mm(sh.r), blocks: sh.blocks, surface: sh.surface };
      if (sh.kind === 'hull') return { kind: 'hull', points: sh.points.map((p) => p.map(mm)), blocks: sh.blocks, surface: sh.surface };
      return sh;
    };
    const conceals = s.conceals ? { radius: mm(Math.min(size[0], size[2]) / 2), height: size[1] } : null;
    sharedSpecies.push({
      id: s.id, assetVersion: s.assetVersion, family, category: s.category, displayName: s.displayName, nominalHeight: s.nominalHeight,
      surface: s.surface ?? (s.category === 'tree' || s.category === 'deadwood' ? 'bark' : s.category === 'plant' || s.category === 'groundcover' ? 'foliage' : 'rock'),
      nav: s.nav, role: s.role, conceals,
      placement: s.placement,
      variants: s.variants.map((v) => ({ index: v.index, name: v.name, seed: g.seed, size, shapes: shapes.map(round) })),
    });
    clientSpecies.push({ id: s.id, category: s.category, role: s.role, lods: [...s.lods.map((l) => l.distance), ...(s.impostor ? [s.impostor.distance] : [])], triangles: lodTris, variants });
  }
  lockFiles.sort((a, b) => (a.file < b.file ? -1 : 1));
  const lock = formatLock({ $comment: 'Generated by tools/content/environment.mjs from content/environment.json and content/environment/*.json. Do not edit by hand.', generatorVersion: m.generatorVersion, coverage: Object.fromEntries(Object.entries(atlas.cards).map(([k, c]) => [k, c.coverage])), files: lockFiles });
  return { files, lock, lockFiles, shared: renderShared(m, sharedSpecies), client: renderClient(clientSpecies, far), sharedSpecies, clientSpecies, atlas, report };
}

function renderShared(m, list) {
  const L = [];
  L.push('// Generated by tools/content/environment.mjs from content/environment.json and content/environment/*.json. Do not edit by');
  L.push('// hand: edit the JSON and run `node tools/content/environment.mjs`. Gameplay data only (no files, no pictures).');
  L.push("import type { EnvSpeciesData } from './environment.ts';");
  L.push('');
  L.push(`export const ENV_GENERATOR_VERSION = ${m.generatorVersion};`);
  L.push('');
  L.push('/** Every environment species: sizes, collision shapes (game space, scale 1), surface, nav, concealment, placement. */');
  L.push('export const ENV_SPECIES: readonly EnvSpeciesData[] = [');
  for (const s of list) L.push(`  ${tsInline(s)},`);
  L.push('];');
  return `${L.join('\n')}\n`;
}

function renderClient(list, far) {
  const L = [];
  L.push('// Generated by tools/content/environment.mjs from content/environment.json and content/environment/*.json. Do not edit by');
  L.push('// hand: edit the JSON and run `node tools/content/environment.mjs`.');
  L.push('');
  L.push('/** The shared pictures, relative to the client\'s public folder. */');
  L.push(`export const ENV_TEXTURES = { bark: 'env/bark.webp', barkNormal: 'env/bark_n.webp', rock: 'env/rock.webp', rockNormal: 'env/rock_n.webp', leaves: 'env/leaves.webp' } as const;`);
  L.push('');
  L.push('/** Per species: where each level of detail starts (m, the last one the crossed-card stand-in when there is one), its triangles, and each variant\'s file. */');
  L.push('export const ENV_RENDER: readonly { id: string; category: string; role: string; lods: readonly number[]; triangles: readonly number[]; variants: readonly { index: number; name: string; file: string }[] }[] = [');
  for (const s of list) L.push(`  ${tsInline(s)},`);
  L.push('];');
  L.push('');
  L.push('/** Far trees seen from many sides (environment/farTrees.ts): how their pictures are laid out, and each look\'s pictures and size. */');
  L.push(`export const ENV_FAR_VIEWS = ${tsInline(VIEWS)} as const;`);
  L.push('export const ENV_FAR: readonly { file: string; colour: string; normal: string; radius: number; half: number; middle: number; facing: readonly [number, number, number, number] }[] = [');
  for (const f of far) L.push(`  ${tsInline(f)},`);
  L.push('];');
  return `${L.join('\n')}\n`;
}

/** Budgets and coverage: problems. */
export function budgetProblems(content, out) {
  const problems = [];
  const b = content.manifest.budgets;
  for (const f of out.lockFiles) {
    const max = f.file.endsWith('.glb') ? b.maxBytes : b.textureMaxBytes;
    if (f.bytes > max) problems.push(`${f.file}: ${f.bytes} bytes, over the budget ${max}`);
  }
  for (const s of out.clientSpecies) {
    // A formation (several masses, metres across) may carry its own triangle budget per level; else its category's.
    const caps = content.families.flatMap((f) => f.data.species ?? []).find((x) => x.id === s.id)?.budget ?? b.triangles[s.category];
    if (!caps) {
      problems.push(`${s.id}: no triangle budget for category ${s.category} (content/environment.json budgets.triangles)`);
      continue;
    }
    if (caps.length !== s.triangles.length) problems.push(`${s.id}: ${s.triangles.length} levels of detail, the ${s.category} budget lists ${caps.length}`);
    s.triangles.forEach((n, i) => caps[i] !== undefined && n > caps[i] && problems.push(`${s.id}: level ${i} has ${n} triangles, over the budget ${caps[i]}`));
  }
  for (const [k, c] of Object.entries(out.atlas.cards)) if (c.coverage < content.manifest.textures.minCoverage) problems.push(`env/leaves.webp: card ${k} covers ${c.coverage} of its rectangle, under ${content.manifest.textures.minCoverage}`);
  return problems;
}

async function main() {
  const checkOnly = process.argv.includes('--check');
  const content = load();
  const { problems, species } = validate(content);
  if (problems.length) {
    console.error(`environment: ${problems.length} problem(s)\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  const out = await build(content, species, { bake: !checkOnly });
  const bad = budgetProblems(content, out);
  const stale = [];
  const disk = (rel) => (existsSync(join(ROOT, rel)) ? readFileSync(join(ROOT, rel)) : null);
  for (const [file, buf] of out.files) {
    const have = disk(join(OUT, '..', file));
    if (!have || !have.equals(buf)) stale.push(file);
  }
  const shipped = existsSync(join(ROOT, OUT)) ? readdirSync(join(ROOT, OUT)).map((f) => `env/${f}`) : [];
  const extra = shipped.filter((f) => !out.files.has(f));
  for (const [rel, text] of [[LOCK, out.lock], [SHARED, out.shared], [CLIENT, out.client]]) if (disk(rel)?.toString() !== text) stale.push(rel);
  if (checkOnly) {
    for (const f of extra) bad.push(`packages/client/public/${f}: not made by the generator (run node tools/content/environment.mjs)`);
    for (const f of stale) bad.push(`${f.startsWith('env/') ? `packages/client/public/${f}` : f}: out of date (run node tools/content/environment.mjs)`);
    if (bad.length) {
      console.error(`environment: ${bad.length} problem(s)\n  ${bad.join('\n  ')}`);
      process.exit(1);
    }
    console.log(`environment OK: ${species.length} species, ${out.files.size} files, byte-identical`);
    return;
  }
  mkdirSync(join(ROOT, OUT), { recursive: true });
  for (const [file, buf] of out.files) if (stale.includes(file)) writeFileSync(join(ROOT, 'packages/client/public', file), buf);
  for (const f of extra) rmSync(join(ROOT, 'packages/client/public', f));
  writeFileSync(join(ROOT, LOCK), out.lock);
  writeFileSync(join(ROOT, SHARED), out.shared);
  writeFileSync(join(ROOT, CLIENT), out.client);
  for (const line of out.report) console.log(`  ${line}`);
  if (bad.length) {
    console.error(`environment: built, but ${bad.length} problem(s)\n  ${bad.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`environment: ${species.length} species, ${out.files.size} files (${stale.length} changed${extra.length ? `, ${extra.length} removed` : ''})`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
export { sq };
