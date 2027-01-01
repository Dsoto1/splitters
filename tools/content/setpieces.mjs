// Set pieces as data (docs/SET_PIECES_PLAN.md; how to add one: docs/CONTENT_PIPELINE.md, "Set pieces").
//
//   node tools/content/setpieces.mjs           check the content and write the generated file
//   node tools/content/setpieces.mjs --check   check the content, and that the generated file is up to date
//
// Reads content/setpieces/<family>.json (each a family of pieces: a footprint, ports and parts in the piece's own
// frame) and content/styles/<id>.json (the role packs: what each material role is in one look, and the themes
// each is the default for). Checks the files' shape and references here (families, ids, packs, themes, materials,
// facades, door styles), then the pieces themselves in TypeScript with the game's own code
// (tools/content/setpieces-check.ts: the map schema, map/setPieceCheck.ts, and every piece expanded and validated in
// each turn, mirrored and not, in each of its packs), and writes packages/shared/src/content/setPieces.generated.ts
// (SET_PIECE_DEFS, SET_PIECE_PACKS), which only map loading reads (map/setPieceLibrary.ts: not the menu's bundle).
// Maps name a piece and a pack by id and a piece's parts by index (sp_<placement>_<index>): an id never changes,
// a piece only ever gains parts at the end, and a pack or piece a map names can't be removed (checked here).

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsList } from './materials.mjs';
import { check, comments, shape, tsInline } from './weapons.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = 'content/setpieces';
// (Map format v69, docs/MAPMAKER_DRESS.md section 5) The role packs are the styles: one file each, the same ids.
const STYLES = 'content/styles';
const ROLES = `${STYLES}/<id>.json`;
const ALIASES = `${DIR}/aliases.json`;
const GENERATED = 'packages/shared/src/content/setPieces.generated.ts';
const CHECKER = 'tools/content/setpieces-check.ts';

const { str, arr, obj, notes } = shape;
const readJson = (root, rel) => JSON.parse(readFileSync(join(root, rel), 'utf8'));

/** The family files (every .json in content/setpieces/ but aliases.json, sorted) and the role packs. */
export function load(root = ROOT) {
  const files = readdirSync(join(root, DIR)).filter((f) => f.endsWith('.json') && f !== 'aliases.json').sort();
  // The styles in their `order` (the first that lists a theme is the theme's), each as the pack it is (`order` left out).
  const styles = readdirSync(join(root, STYLES)).filter((f) => f.endsWith('.json')).sort().map((f) => ({ file: `${STYLES}/${f}`, json: readJson(root, `${STYLES}/${f}`) }));
  styles.sort((a, b) => (a.json.order ?? 1e9) - (b.json.order ?? 1e9) || a.file.localeCompare(b.file));
  const roles = { packs: styles.map(({ file, json }) => { const { order: _o, ...pack } = json; return Object.defineProperty(pack, 'file', { value: file, enumerable: false }); }), orders: styles.map((s) => [s.file, s.json.order]) };
  return { families: files.map((f) => ({ file: `${DIR}/${f}`, json: readJson(root, `${DIR}/${f}`) })), roles, aliases: existsSync(join(root, ALIASES)) ? readJson(root, ALIASES) : { tiles: [] } };
}

const MATERIAL_ROLES = ['stone', 'trim', 'floor', 'paving', 'roof', 'wood', 'metal'];
const ID = /^setpiece\.[a-z0-9_]{1,40}$/;
const PACK_ID = /^[a-z0-9_]{2,32}$/;
const COLOUR = /^#[0-9a-f]{6}$/;

/** Set-piece and role-pack ids the maps name: [kind, id, where]. */
function namedByMaps(root) {
  const out = [];
  const dir = join(root, 'maps');
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const m = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    for (const p of m.setPieces ?? []) {
      out.push(['piece', p.piece, `maps/${f}`]);
      if (p.pack) out.push(['pack', p.pack, `maps/${f}`]);
    }
  }
  return out;
}

/** Check everything and build the tables: { problems, out: { pieces, packs } }. */
export function build(content, root = ROOT, opts = {}) {
  const problems = [];
  const materials = new Set(readJson(root, 'content/materials.json').materials.map((m) => m.id));
  const themes = new Set(readJson(root, 'content/materials.json').themes.map((t) => t.id));
  const facades = tsList(root, 'packages/shared/src/map/tileOptions.ts', 'FACADES');
  const doors = tsList(root, 'packages/shared/src/map/schema.ts', 'DOOR_STYLES');
  const stylePacks = new Set([...readFileSync(join(root, 'packages/shared/src/editor/stylePacks.ts'), 'utf8').matchAll(/^\s{4}id: '([a-z]+)',$/gm)].map((m) => m[1]));

  // Role packs.
  const roles = content.roles;
  const posts = tsList(root, 'packages/shared/src/map/schema.ts', 'POST_LOOKS');
  const orders = new Map();
  for (const [file, order] of roles?.orders ?? []) {
    if (!Number.isInteger(order) || order < 1) problems.push(`${file}: order is a whole number from 1 (its place in the list of styles)`);
    else if (orders.has(order)) problems.push(`${file}: order ${order} is ${orders.get(order)}'s`);
    else orders.set(order, file);
  }
  const surface = obj({ material: str, 'tint?': str });
  // (MapMaker 3b) A style's trim: each kind it gives, in a material role (`role`) or a material of its own (`material`, `tint`).
  const trimKinds = tsList(root, 'packages/shared/src/editor/buildingTrim.ts', 'TRIM_KINDS');
  const trimLook = obj({ 'role?': str, 'material?': str, 'tint?': str, 'shade?': str });
  const packShape = obj({
    id: str, displayName: str, 'stylePack?': str, themes: arr(str),
    roles: obj({ ...Object.fromEntries(MATERIAL_ROLES.map((r) => [`${r}?`, surface])), 'facade?': str, 'door?': str, 'glass?': str }),
    'building?': obj({ 'posts?': str, 'upper?': obj(Object.fromEntries(MATERIAL_ROLES.map((r) => [`${r}?`, surface]))), 'trim?': obj(Object.fromEntries(trimKinds.map((k) => [`${k}?`, trimLook]))) }),
    'notes?': notes,
  });
  const packs = [];
  const packIds = new Set();
  const themeOf = new Map();
  for (const [i, p] of (Array.isArray(roles?.packs) ? roles.packs : []).entries()) {
    const where = `${p?.file ?? ROLES} (${p?.id}, style ${i + 1})`;
    if (p?.file && p.file !== `${STYLES}/${p.id}.json`) problems.push(`${where}: a style's file is named after its id (${STYLES}/${p.id}.json)`);
    if (p?.building?.posts !== undefined && !posts.includes(p.building.posts)) problems.push(`${where}: building.posts: ${p.building.posts} is not a post look (map/schema.ts POST_LOOKS)`);
    const bad = check(p, packShape, where);
    problems.push(...bad);
    if (bad.length) continue;
    if (!PACK_ID.test(p.id)) problems.push(`${where}: id is 2-32 lower case letters, digits and _`);
    if (String(p.id).startsWith('my_')) problems.push(`${where}: id ${p.id}: my_ ids are players' own looks (map format v47)`);
    if (packIds.has(p.id)) problems.push(`${where}: id ${p.id} is listed twice`);
    packIds.add(p.id);
    if (p.stylePack && !stylePacks.has(p.stylePack)) problems.push(`${where}: stylePack ${p.stylePack} is not a Style Pack (editor/stylePacks.ts)`);
    for (const t of p.themes) {
      if (!themes.has(t)) problems.push(`${where}: theme ${t} is not a theme (content/materials.json)`);
      if (themeOf.has(t)) problems.push(`${where}: theme ${t} is already ${themeOf.get(t)}'s (a theme has one pack at most)`);
      themeOf.set(t, p.id);
    }
    for (const [role, v] of Object.entries(p.roles)) {
      if (MATERIAL_ROLES.includes(role)) {
        if (!materials.has(v.material)) problems.push(`${where}: roles.${role}: ${v.material} is not a material (content/materials.json)`);
        if (v.tint !== undefined && !COLOUR.test(v.tint)) problems.push(`${where}: roles.${role}.tint is a #rrggbb colour (lower case)`);
      } else if (role === 'facade' && !facades.includes(v)) problems.push(`${where}: roles.facade: ${v} is not a facade (map/tileOptions.ts FACADES)`);
      else if (role === 'door' && !doors.includes(v)) problems.push(`${where}: roles.door: ${v} is not a door style (map/schema.ts DOOR_STYLES)`);
      else if (role === 'glass' && !['breakable', 'reinforced', 'none'].includes(v)) problems.push(`${where}: roles.glass is breakable, reinforced or none`);
    }
    // (MapMaker 3.3) The upper rule: materials for the storeys above the ground storey.
    for (const [role, v] of Object.entries(p.building?.upper ?? {})) {
      if (!materials.has(v.material)) problems.push(`${where}: building.upper.${role}: ${v.material} is not a material (content/materials.json)`);
      if (v.tint !== undefined && !COLOUR.test(v.tint)) problems.push(`${where}: building.upper.${role}.tint is a #rrggbb colour (lower case)`);
    }
    // (MapMaker 3b) The trim: a role, or a material and an optional tint, never both (and an optional shade).
    for (const [kind, v] of Object.entries(p.building?.trim ?? {})) {
      const at = `${where}: building.trim.${kind}`;
      if ((v.role === undefined) === (v.material === undefined)) problems.push(`${at}: give a role or a material (one of them)`);
      if (v.role !== undefined && !MATERIAL_ROLES.includes(v.role)) problems.push(`${at}: role ${v.role} is not a material role (${MATERIAL_ROLES.join(', ')})`);
      if (v.material !== undefined && !materials.has(v.material)) problems.push(`${at}: ${v.material} is not a material (content/materials.json)`);
      if (v.tint !== undefined && (v.role !== undefined || !COLOUR.test(v.tint))) problems.push(`${at}.tint is a #rrggbb colour (lower case), with a material`);
      // (ART03-G1) A shade darkens the look (multiplied onto its tint), with a role or a material.
      if (v.shade !== undefined && !COLOUR.test(v.shade)) problems.push(`${at}.shade is a #rrggbb colour (lower case)`);
    }
    const { notes: n, $comment: _c, ...pack } = p;
    packs.push({ pack: { ...pack, themes: [...pack.themes] }, notes: n });
  }
  if (!packs.length) problems.push(`${ROLES}: "packs" must be a list of at least 1`);

  // Families.
  const pieces = [];
  const ids = new Set();
  for (const { file, json } of content.families) {
    for (const k of Object.keys(json ?? {})) if (!['$comment', 'family', 'pieces'].includes(k)) problems.push(`${file}: unknown field "${k}"`);
    const family = file.slice(DIR.length + 1, -'.json'.length);
    if (json?.family !== family) problems.push(`${file}: "family" is ${family} (the file's name)`);
    if (!Array.isArray(json?.pieces) || !json.pieces.length) problems.push(`${file}: "pieces" must be a list of at least 1`);
    for (const [i, p] of (json?.pieces ?? []).entries()) {
      const where = `${file}: pieces[${i}] (${p?.id})`;
      if (!p || typeof p !== 'object') {
        problems.push(`${where}: a piece is an object`);
        continue;
      }
      if (!ID.test(p.id)) problems.push(`${where}: id is setpiece.<name> (lower case letters, digits and _)`);
      if (ids.has(p.id)) problems.push(`${where}: id ${p.id} is listed twice`);
      ids.add(p.id);
      if (p.family !== undefined && p.family !== family) problems.push(`${where}: family is ${family} (its file; leave it out)`);
      for (const pack of p.packs ?? []) if (!packIds.has(pack)) problems.push(`${where}: packs: ${pack} is not a role pack (${ROLES})`);
      if (p.pictured !== undefined && p.pictured !== 'back') problems.push(`${where}: pictured is "back" (its best side lies at +z, behind), or left out`);
      // The family is the file's: given after the identity, before the rest, in the generated table.
      // (`pictured` is the palette's business, and stays out of the definition: maps carry definitions of their own.)
      const { $comment: _c, notes: n, id, displayName, family: _f, pictured, ...rest } = p;
      pieces.push({ where, def: { id, displayName, family, ...rest }, notes: n, pictured });
    }
  }

  // Retired tiles and their set pieces (the load-time alias table).
  for (const k of Object.keys(content.aliases ?? {})) if (!['$comment', 'tiles'].includes(k)) problems.push(`${ALIASES}: unknown field "${k}"`);
  const aliasShape = obj({ tile: str, piece: str, since: str, 'notes?': str });
  const aliases = [];
  const aliased = new Set();
  for (const [i, a] of (Array.isArray(content.aliases?.tiles) ? content.aliases.tiles : []).entries()) {
    const where = `${ALIASES}: tiles[${i}] (${a?.tile})`;
    const bad = check(a, aliasShape, where);
    problems.push(...bad);
    if (bad.length) continue;
    if (aliased.has(a.tile)) problems.push(`${where}: ${a.tile} is listed twice`);
    aliased.add(a.tile);
    if (!ids.has(a.piece)) problems.push(`${where}: ${a.piece} is not a set piece in ${DIR}/`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.since)) problems.push(`${where}: since is a date (YYYY-MM-DD)`);
    const { notes: n, ...alias } = a;
    aliases.push({ alias, notes: n ? { design: n } : undefined });
  }

  // Maps name pieces and packs by id: one they use can't be renamed or removed.
  for (const [kind, id, where] of namedByMaps(root)) {
    if (kind === 'piece' && id.startsWith('setpiece.') && !ids.has(id)) problems.push(`${where}: places set piece ${id}, which isn't in ${DIR}/ (an id never changes)`);
    // (A look of the map's own, `my_*` in its lookDefs, travels in the map: map format v47.)
    if (kind === 'pack' && !id.startsWith('my_') && !packIds.has(id)) problems.push(`${where}: names role pack ${id}, which isn't in ${ROLES} (an id never changes)`);
  }

  // The pieces themselves, with the game's code (schema, references, footprints, ports, mirror, every expansion).
  if (!opts.skipDeep && pieces.length && !problems.length) problems.push(...deepCheck(root, pieces, packs, aliases));
  return { problems, out: { pieces, packs, aliases } };
}

/** tools/content/setpieces-check.ts on the pieces and packs (the game's TypeScript, run by node). */
function deepCheck(root, pieces, packs, aliases = []) {
  try {
    const stdout = execFileSync(process.execPath, ['--experimental-transform-types', '--no-warnings', join(root, CHECKER)], {
      cwd: root,
      input: JSON.stringify({ pieces: pieces.map((p) => ({ where: p.where, def: p.def })), packs: packs.map((p) => p.pack), aliases: aliases.map((a) => a.alias) }),
      maxBuffer: 64 << 20,
    });
    return JSON.parse(stdout.toString()).problems;
  } catch (e) {
    return [`${CHECKER} failed: ${String(e.stderr || e.message).trim().split('\n').slice(0, 6).join(' / ')}`];
  }
}

// ---------------------------------------------------------------- render

export function render(out) {
  const L = [];
  L.push('// Generated by tools/content/setpieces.mjs from content/setpieces/. Do not edit by hand: edit the JSON and run');
  L.push('// `node tools/content/setpieces.mjs`.');
  L.push("import type { SetPieceDefinitionInput } from '../map/schema.ts';");
  L.push("import type { SetPieceRolePackInput } from '../map/setPieces.ts';");
  L.push('');
  L.push('/**');
  L.push(' * The shipped set pieces, family by family (content/setpieces/<family>.json): map/setPieceLibrary.ts parses them');
  L.push(" * when a map is first loaded. Loaded with the map content only, never the menu's bundle.");
  L.push(' */');
  L.push('export const SET_PIECE_DEFS: readonly SetPieceDefinitionInput[] = [');
  for (const p of out.pieces) {
    L.push(`${comments(p.notes, '  ')}  {`);
    for (const [k, v] of Object.entries(p.def)) {
      if (k === 'parts' || k === 'ports') {
        L.push(`    ${k}: [`);
        for (const x of v) L.push(`      ${tsInline(x)},`);
        L.push('    ],');
      } else L.push(`    ${k}: ${tsInline(v)},`);
    }
    L.push('  },');
  }
  L.push('];');
  L.push('');
  L.push('/**');
  L.push(' * The pieces known by their side at +z, away from where the palette pictures look at one from (`pictured: "back"` in their');
  L.push(" * file, as a tile's: map/catalog.ts): pictured turned half round.");
  L.push(' */');
  L.push(`export const SET_PIECES_FROM_BEHIND: readonly string[] = ${tsInline(out.pieces.filter((p) => p.pictured === 'back').map((p) => p.def.id))};`);
  L.push('');
  L.push('/** The role packs (content/styles/<id>.json): what each role is in one look, and the themes it is the default for. */');
  L.push('export const SET_PIECE_PACKS: readonly SetPieceRolePackInput[] = [');
  for (const p of out.packs) L.push(`${comments(p.notes, '  ')}  ${tsInline(p.pack)},`);
  L.push('];');
  L.push('');
  L.push('/**');
  L.push(' * Retired tiles and the set pieces that replace them (content/setpieces/aliases.json): a map placing one plays the');
  L.push(" * piece in the tile's place (map/setPieceAliases.ts), and MapMaker's Replace all writes it.");
  L.push(' */');
  L.push('export const SET_PIECE_TILE_ALIASES: readonly { tile: string; piece: string; since: string }[] = [');
  for (const a of out.aliases) L.push(`${comments(a.notes, '  ')}  ${tsInline(a.alias)},`);
  L.push('];');
  return `${L.join('\n')}\n`;
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const content = load();
  // The generated file first (from the JSON alone), so the TypeScript check can import the game's code even when the
  // file was missing or held merge conflict markers; then the check.
  const first = build(content, ROOT, { skipDeep: true });
  if (first.problems.length) return fail(first.problems);
  const text = render(first.out);
  const stale = !existsSync(join(ROOT, GENERATED)) || readFileSync(join(ROOT, GENERATED), 'utf8') !== text;
  if (!checkOnly && stale) writeFileSync(join(ROOT, GENERATED), text);
  const { problems } = build(content);
  if (problems.length) return fail(problems);
  if (checkOnly && stale) return fail([`out of date: ${GENERATED} (run node tools/content/setpieces.mjs)`]);
  console.log(`set pieces OK: ${first.out.pieces.length} pieces, ${first.out.packs.length} role packs, ${first.out.aliases.length} retired tile(s)${checkOnly ? '' : stale ? `; wrote ${GENERATED}` : '; up to date'}`);
}

function fail(problems) {
  console.error(`set pieces: ${problems.length} problem(s)\n  ${problems.join('\n  ')}`);
  process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
