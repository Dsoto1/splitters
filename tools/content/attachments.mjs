// Weapon attachments (QUEUE Features "Weapon attachments", rounds 1 and 2; owner 2026-11-28): content/attachments.json
// says what each attachment is and which gun takes which; this tool checks it against the weapons and the built models
// and writes the table the game reads (packages/shared/src/content/attachments.generated.ts):
//   - every kind names a slot, a built model and its untextured copy, and mods that are multiples (`muffled` a flag);
//   - every gun named takes a slot it can: a muzzle slot needs the weapon's `view.muzzleAt` (the attachment's rear end
//     goes there); an underbarrel slot needs a long gun's `hold.support`: the tool measures the bottom of the handguard
//     over the support hand from the gun's model (the attachment's top goes there, the support hand onto it);
//   - each kind's half size is read from its built model (the client places it by its rear end or its top).
//
//   node tools/content/attachments.mjs            write the table
//   node tools/content/attachments.mjs --check    fail when it is out of date or the data is wrong
//   node tools/content/attachments.mjs --report   per gun: its slots, anchors and allowed kinds
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boundsOf, modelTriangles, readWeapons } from './sight-fit.mjs';
import { heightmap, magazineCut, muzzleCentre } from './gun-top.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const MODELS = join(ROOT, 'packages/client/public/models');
export const ATTACHMENTS_FILE = join(ROOT, 'content/attachments.json');
export const ATTACHMENTS_TS = join(ROOT, 'packages/shared/src/content/attachments.generated.ts');
const MODS = ['climb', 'sway', 'ads', 'range', 'heard', 'flash', 'loud', 'hip', 'braced', 'mag', 'reload'];
const SLOTS = ['muzzle', 'underbarrel', 'side', 'magazine'];

const r4 = (v) => Math.round(v * 10000) / 10000;
const tuple = (a) => `[${a.map(r4).join(', ')}]`;

/** The bottom of a long gun's handguard over its support hand (model space): the lowest surface within a few cm of the hand. */
function underAt(tris, support) {
  const [, sy, sz] = support;
  let low = Infinity;
  for (const t of tris) {
    for (const p of t) {
      if (Math.abs(p[0]) > 0.03 || Math.abs(p[2] - sz) > 0.015 || p[1] < sy - 0.06 || p[1] > sy + 0.08) continue;
      // The lowest point of the part the hand holds: the first surface under the barrel line, not a magazine below it.
      low = Math.min(low, p[1]);
    }
  }
  return Number.isFinite(low) ? [0, low, sz] : null;
}

/**
 * The left side of a long gun's handguard (model space): 3 cm ahead of the support hand (on the handguard, never past
 * its end: it stops 8 cm short of the muzzle), at the barrel's height, on the outside of the handguard there (the
 * attachment's right side goes there). A narrow band (8 mm along, 12 mm up and down), so a wider part ahead or behind
 * doesn't hold it off the handguard (owner, 2026-12-10: the rail light stood clear of the Desert Carbine's handguard).
 */
function sideAt(tris, support, muzzle) {
  const z = Math.min(support[2] + 0.03, muzzle[2] - 0.08);
  const y = muzzle[1] - 0.015;
  let lo = 0;
  for (const t of tris) for (const p of t) if (Math.abs(p[2] - z) < 0.008 && Math.abs(p[1] - y) < 0.012 && p[0] > -0.06) lo = Math.min(lo, p[0]);
  return [lo, y, z];
}

async function build() {
  const data = JSON.parse(readFileSync(ATTACHMENTS_FILE, 'utf8'));
  const problems = [];
  const weapons = new Map(readWeapons().map((w) => [w.id, w]));
  const kinds = {};
  for (const [id, k] of Object.entries(data.kinds)) {
    if (!/^[a-z0-9]{1,12}$/.test(id)) problems.push(`${id}: a kind's id is 1-12 lowercase letters and digits (it rides the optic picks)`);
    if (!SLOTS.includes(k.slot)) problems.push(`${id}: slot ${k.slot} is not one of ${SLOTS.join(', ')}`);
    for (const [m, v] of Object.entries(k.mods ?? {})) {
      if (m === 'muffled' ? typeof v !== 'boolean' : !MODS.includes(m) || typeof v !== 'number' || v < 0 || v > 2) problems.push(`${id}: mod ${m} ${v}`);
    }
    if (k.beam && !['light', 'laser'].includes(k.beam)) problems.push(`${id}: beam ${k.beam} is not light or laser`);
    if (k.grow !== undefined) {
      // A magazine shown by the gun's own magazine drawn longer (owner, 2026-12-10): no model of its own.
      if (k.slot !== 'magazine' || !(k.grow > 0 && k.grow <= 0.6) || k.model || k.plain) problems.push(`${id}: \`grow\` (a magazine drawn longer by that share of its length, 0-0.6) is for a magazine without a model of its own`);
      if (problems.length) continue;
      kinds[id] = { slot: k.slot, name: k.name, grow: k.grow, mods: k.mods ?? {} };
      continue;
    }
    for (const f of [k.model, k.plain, ...(k.deployed ? [k.deployed] : [])]) if (!f || !existsSync(join(MODELS, f))) problems.push(`${id}: model ${f} is not built (content/guns.json, prepare-guns.mjs)`);
    if (problems.length) continue;
    const [min, max] = boundsOf(await modelTriangles(join(MODELS, k.model)));
    const half = [0, 1, 2].map((i) => (max[i] - min[i]) / 2);
    let deployedHalf;
    if (k.deployed) {
      const [dmin, dmax] = boundsOf(await modelTriangles(join(MODELS, k.deployed)));
      deployedHalf = [0, 1, 2].map((i) => (dmax[i] - dmin[i]) / 2);
    }
    kinds[id] = { slot: k.slot, name: k.name, model: k.model, plain: k.plain, half, ...(k.hand ? { hand: k.hand } : {}), ...(k.foregrip ? { foregrip: k.foregrip } : {}), ...(k.deployed ? { deployed: k.deployed, deployedHalf } : {}), ...(k.beam ? { beam: k.beam } : {}), ...(k.turn ? { turn: k.turn } : {}), mods: k.mods ?? {} };
  }
  const guns = {};
  const uncut = [];
  for (const slot of SLOTS) {
    for (const [wid, g] of Object.entries(data.guns[slot] ?? {})) {
      const w = weapons.get(wid);
      if (!w) {
        problems.push(`${slot} ${wid}: no such weapon`);
        continue;
      }
      const allowed = g.kinds ?? Object.keys(kinds).filter((k) => kinds[k].slot === slot);
      for (const k of allowed) if (kinds[k]?.slot !== slot) problems.push(`${slot} ${wid}: ${k} is not a ${slot} attachment`);
      let at;
      let stretch;
      let bore;
      if (slot === 'muzzle') {
        // On the barrel's middle as measured at the muzzle (owner, 2026-12-10: attachments "not properly aligned"):
        // several models' barrels stand off x = 0 or under the hand-set muzzle point (gun-top.mjs muzzleCentre).
        if (!w.view.muzzleAt) problems.push(`${slot} ${wid}: no view.muzzleAt to fit it to`);
        else {
          const c = muzzleCentre(await modelTriangles(join(MODELS, w.view.model)), w.view.muzzleAt);
          at = c.at;
          // A round barrel's width at the muzzle: a device narrower than it is drawn as wide (MUZZLE_FILL).
          if (c.round) bore = Math.round(Math.max(c.barrel.w, c.barrel.h) * 1e4) / 1e4;
        }
      } else if (slot === 'magazine') {
        at = g.at;
        if (!at) problems.push(`${slot} ${wid}: a magazine needs its hand-set \`at\` (the top of the gun's magazine well)`);
        else {
          // The gun's own magazine, cut out of its model where it hangs clear (gun-top.mjs magazineCut): drawn longer by
          // the kind's `grow` share of its length from the well down. A gun whose magazine can't be cut out cleanly
          // still takes the magazine (its rounds and reload), with nothing shown on the model (`uncut`).
          const cut = magazineCut(heightmap(await modelTriangles(join(MODELS, w.view.model))), at, w.view.hold?.grip);
          const grow = Math.max(0, ...allowed.map((k) => kinds[k]?.grow ?? 0));
          if (cut && grow) {
            const length = at[1] - cut.bottom;
            stretch = { y: cut.y, from: cut.from, to: cut.to, k: Math.round((1 + (grow * length) / (cut.y - cut.bottom)) * 1000) / 1000 };
          } else if (grow) uncut.push(wid);
        }
      } else if (slot === 'side') {
        const support = w.view.hold?.style === 'long' ? w.view.hold.support : null;
        if (!support || !w.view.muzzleAt) problems.push(`${slot} ${wid}: not a long gun with a support hand and a muzzle`);
        else at = sideAt(await modelTriangles(join(MODELS, w.view.model)), support, w.view.muzzleAt);
      } else {
        const support = w.view.hold?.style === 'long' ? w.view.hold.support : null;
        if (!support) problems.push(`${slot} ${wid}: not a long gun with a support hand`);
        else {
          at = underAt(await modelTriangles(join(MODELS, w.view.model)), support);
          if (!at) problems.push(`${slot} ${wid}: nothing of the model over its support hand`);
        }
      }
      if (!at) continue;
      (guns[wid] ??= {})[slot] = { allowed, at, scale: g.scale ?? 1, ...(bore ? { bore } : {}), ...(stretch ? { stretch } : {}) };
    }
  }
  return { data, kinds, guns, problems, uncut };
}

function render({ data, kinds, guns }) {
  const L = [];
  L.push('// Generated by tools/content/attachments.mjs from content/attachments.json, the weapons and the built models. Do not');
  L.push('// edit by hand: run `node tools/content/attachments.mjs` (pnpm content:check fails until you do).');
  L.push('');
  L.push(`/** The attachment slots. */\nexport type AttachmentSlot = ${SLOTS.map((s) => `'${s}'`).join(' | ')};`);
  L.push(`/** Each slot's code in a pick's key (\`<weapon id>-<code>\`: the picks ride the optic picks, sim/attachments.ts). */`);
  L.push(`export const ATTACHMENT_SLOT_CODES: Readonly<Record<AttachmentSlot, string>> = { ${SLOTS.map((s) => `${s}: '${data.slots[s]}'`).join(', ')} };`);
  L.push(`/** The most attachments a gun carries beside its optic. */\nexport const ATTACHMENTS_PER_GUN = ${data.perGun};`);
  L.push('');
  L.push('/** What an attachment changes: multiples of the gun\'s own (1 when absent), and a muffled shot. */');
  L.push('export interface AttachmentMods {\n  climb?: number;\n  sway?: number;\n  ads?: number;\n  range?: number;\n  heard?: number;\n  flash?: number;\n  loud?: number;\n  muffled?: boolean;\n  /** The spread from the hip times it (a laser). */\n  hip?: number;\n  /** Crouched or prone, the kick times it (a bipod). */\n  braced?: number;\n  /** The magazine\'s rounds and the reload\'s time times these (an extended magazine). */\n  mag?: number;\n  reload?: number;\n}');
  L.push('export interface AttachmentKind {\n  slot: AttachmentSlot;\n  name: string;\n  /** Its model and its untextured copy (camo tints later; not drawn yet); none for a magazine drawn as the gun\'s own made longer (`grow`). */\n  model?: string;\n  plain?: string;\n  /** Half its size at scale 1 (m: x, y, z), read from the built model: it is placed by its rear end (muzzle), its top (underbarrel) or its right side (side rail). */\n  half?: readonly [number, number, number];\n  /** A magazine shown as the gun\'s own drawn longer: by this share of its length (the slot\'s `stretch`). */\n  grow?: number;\n  /** A bipod: the model shown crouched or prone, and its half size. */\n  deployed?: string;\n  deployedHalf?: readonly [number, number, number];\n  /** A side-rail light or laser: its steady beam (game/attachments.ts). */\n  beam?: \'light\' | \'laser\';\n  /** Turned about the vertical (degrees) on the gun. */\n  turn?: number;\n  /** An underbarrel attachment: where the support hand goes, from the middle of its top (m, scale 1). */\n  hand?: readonly [number, number, number];\n  /** ...and the handle the hand closes round there (sim/weapons.ts Foregrip): how far its foot stands back (degrees), half its thickness (m: across, along). */\n  foregrip?: { lean: number; half: readonly [number, number] };\n  mods: AttachmentMods;\n}');
  L.push('/** A slot on a gun: the kinds it takes, where (model space: the muzzle point, or the bottom of the handguard over the support hand) and how big. */');
  L.push('export interface GunAttachmentSlot {\n  allowed: readonly string[];\n  at: readonly [number, number, number];\n  scale: number;\n  /**\n   * The gun\'s own magazine, cut out of its model (tools/content/gun-top.mjs magazineCut): everything under `y` between\n   * z `from` and `to` is the magazine alone; an extended one is drawn by moving those points down, `y` + (point - `y`) x `k`.\n   * Absent: the gun\'s magazine can\'t be cut out cleanly, and the model shows nothing.\n   */\n  stretch?: { y: number; from: number; to: number; k: number };\n  /** A muzzle slot on a round barrel: its width at the muzzle (m); a device narrower than it is drawn as wide, its length kept. */\n  bore?: number;\n}');
  L.push('');
  L.push('export const ATTACHMENT_KINDS: Readonly<Record<string, AttachmentKind>> = {');
  for (const [id, k] of Object.entries(kinds)) {
    const mods = Object.entries(k.mods).map(([m, v]) => `${m}: ${v}`).join(', ');
    if (k.grow) {
      L.push(`  ${id}: { slot: '${k.slot}', name: ${JSON.stringify(k.name)}, grow: ${k.grow}, mods: { ${mods} } },`);
      continue;
    }
    L.push(`  ${id}: { slot: '${k.slot}', name: ${JSON.stringify(k.name)}, model: '${k.model}', plain: '${k.plain}', half: ${tuple(k.half)},${k.hand ? ` hand: ${tuple(k.hand)},` : ''}${k.foregrip ? ` foregrip: { lean: ${k.foregrip.lean}, half: ${tuple(k.foregrip.half)} },` : ''}${k.deployed ? ` deployed: '${k.deployed}', deployedHalf: ${tuple(k.deployedHalf)},` : ''}${k.beam ? ` beam: '${k.beam}',` : ''}${k.turn ? ` turn: ${k.turn},` : ''} mods: { ${mods} } },`);
  }
  L.push('};');
  L.push('');
  L.push('export const WEAPON_ATTACHMENTS: Readonly<Record<string, Partial<Record<AttachmentSlot, GunAttachmentSlot>>>> = {');
  for (const [wid, slots] of Object.entries(guns).sort(([a], [b]) => a.localeCompare(b))) {
    const parts = Object.entries(slots).map(([s, g]) => `${s}: { allowed: [${g.allowed.map((k) => `'${k}'`).join(', ')}], at: ${tuple(g.at)}, scale: ${g.scale}${g.bore ? `, bore: ${g.bore}` : ''}${g.stretch ? `, stretch: { y: ${g.stretch.y}, from: ${g.stretch.from}, to: ${g.stretch.to}, k: ${g.stretch.k} }` : ''} }`);
    L.push(`  '${wid}': { ${parts.join(', ')} },`);
  }
  L.push('};');
  return L.join('\n') + '\n';
}

const mode = process.argv[2];
const built = await build();
if (built.problems.length) {
  console.error(built.problems.map((p) => `content/attachments.json: ${p}`).join('\n'));
  process.exit(1);
}
const ts = render(built);
if (mode === '--report') {
  for (const [wid, slots] of Object.entries(built.guns)) for (const [s, g] of Object.entries(slots)) console.log(`${wid} ${s} at ${tuple(g.at)} x${g.scale}${g.stretch ? ` magazine cut under y ${g.stretch.y}, z ${g.stretch.from}..${g.stretch.to}, drawn x${g.stretch.k}` : ''}: ${g.allowed.join(', ')}`);
  if (built.uncut.length) console.log(`magazine not cut out cleanly (nothing shown on the model): ${built.uncut.join(', ')}`);
} else if (mode === '--check') {
  if (!existsSync(ATTACHMENTS_TS) || readFileSync(ATTACHMENTS_TS, 'utf8') !== ts) {
    console.error('attachments.generated.ts is out of date: run node tools/content/attachments.mjs');
    process.exit(1);
  }
  console.log('attachments: up to date');
} else {
  writeFileSync(ATTACHMENTS_TS, ts);
  console.log(`attachments: ${Object.keys(built.kinds).length} kinds, ${Object.keys(built.guns).length} guns`);
}
