// The Character Manager's change set (docs/FEATURES.md, "Character Manager"): the one file the owner's page
// (`?mode=characters&view=manage`) sends and `node tools/content/apply-character-edits.mjs <file>` applies. Pure and
// browser-safe: the page imports it to check edits before they are sent, the repo tool to check them again before
// writing anything (and then runs every manifest check, tools/content/character-manifests.mjs, on the result).
//
// A change set (version 1):
//   {
//     "format": "tiletrigger.character-edits", "version": 1, "created": "<ISO time>", "from": "<what made it>",
//     "characters": {
//       "<look id>": {                                   core.<name>, as Character Select knows it
//         "name": "New name",                            1-24 characters; no other character's, bot's or NPC role's name
//         "group": "historical",                         its row (CHARACTER_GROUPS); Soldiers & Spies needs a branch
//         "branch": "army" | "agency",                   Soldiers & Spies only
//         "size": "small" | "standard" | "large",
//         "blood": "red",                                BLOOD_KINDS
//         "voice": "deep",                               VOICES below ("auto": by its body)
//         "nameTheme": "robot",                          the kind of creature its bots are named as (NAME_THEMES; "auto": its row's)
//         "seesInDark": "yes",                           night sight in the dark: yes, no, or auto (by its name theme)
//         "bio": "One or two lines.",                    Character Select's line about it, 1-200 characters
//         "movement": "walker" | "floater" | "glider",   walks; floats clear of the ground (hover); glides on what it has (roll)
//         "variant": "Label" | null,                     its label on a variant picker (null: none)
//         "variantOf": "core.<base>" | null,             a variant of that base look (null: a character of its own)
//         "remove": { "replacement": "core.<look>" },    removed; saved picks, setups and maps play the replacement (RETIRED_LOOKS)
//         "portrait": { "yaw": 15, ... } | null,        its Character Select portrait's framing (portrait-framing.mjs; null: automatic)
//         "note": "free text for the team",              becomes a QUEUE line ("Character notes from the owner")
//         "was": { ... }                                 what the page saw before the edit (for review; never applied)
//       }
//     },
//     "rows": { "<section id>": ["core.a", "core.b", ...] }   a row in the owner's order (dragged; CHARACTER_NEIGHBOURS)
//   }

import { portraitProblems, tidyPortrait } from './portrait-framing.mjs';

export const CHANGE_SET_FORMAT = 'tiletrigger.character-edits';
export const CHANGE_SET_VERSION = 1;
/** A character's night sight as the Character Manager offers it: by its name theme, or set. */
export const SEES_IN_DARK = ['auto', 'yes', 'no'];
export const TEXT_LIMITS = { name: 24, variant: 20, note: 1000, bio: 200 };
export const EDIT_KEYS = ['name', 'group', 'branch', 'size', 'blood', 'voice', 'nameTheme', 'seesInDark', 'bio', 'movement', 'variant', 'variantOf', 'portrait', 'remove', 'note', 'was'];
export const SIZES = ['small', 'standard', 'large'];
/** How a character gets about, by the page's names, and the manifest's `locomotion` for each (walker: none). */
export const MOVEMENTS = ['walker', 'floater', 'glider'];
export const MOVEMENT_LOCOMOTION = { walker: undefined, floater: 'hover', glider: 'roll' };
export const MOVEMENT_LABELS = { walker: 'Walker (walks on its legs)', floater: 'Floater (hovers clear of the ground)', glider: 'Glider (rolls or glides on what it has)' };
export const movementOf = (locomotion) => (locomotion === 'hover' ? 'floater' : locomotion === 'roll' ? 'glider' : 'walker');
/**
 * Character voices (`voice` in a manifest): the kind of voice its lines are spoken in when characters get voices
 * (none speak yet: the owner's choice is kept for that work). `auto` (or left out): by its body, a man's or a woman's.
 */
export const VOICES = ['auto', 'man', 'woman', 'deep', 'high', 'child', 'elder', 'robot', 'creature', 'spirit', 'silent'];
export const VOICE_LABELS = { auto: 'By its body', man: 'Man', woman: 'Woman', deep: 'Deep', high: 'High', child: 'Child', elder: 'Elder', robot: 'Robot', creature: 'Creature', spirit: 'Spirit (ghostly)', silent: 'Silent' };

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const LOOK = /^core\.[a-z0-9_]+$/;
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/;

/** The bots' names (every theme's list and the general list) from botNames.ts's text (the page reads it raw, the repo tool from the file). */
export function botNames(text) {
  const out = new Set();
  const general = text.match(/export const BOT_NAMES[^=]*=\s*\[([\s\S]*?)\];/)?.[1] ?? '';
  for (const m of general.matchAll(/'((?:[^'\\]|\\.)*)'/g)) out.add(m[1].replace(/\\'/g, "'"));
  for (const m of text.matchAll(/names:\s*list\(`([^`]*)`\)/g)) for (const n of m[1].split(',').map((x) => x.trim()).filter(Boolean)) out.add(n);
  return out;
}

/** Whether an edit changes nothing (a `was` alone, an empty note). */
export function isEmptyEdit(e) {
  if (!isObj(e)) return true;
  return !EDIT_KEYS.some((k) => k !== 'was' && e[k] !== undefined && !(k === 'note' && !String(e[k]).trim()));
}

/** The change set the page sends: edits in look order, empty ones left out; rows as given. */
export function buildChangeSet(edits, { created = new Date().toISOString(), from = 'Character Manager', rows = {} } = {}) {
  const characters = {};
  for (const id of Object.keys(edits).sort()) {
    const e = edits[id];
    if (isEmptyEdit(e)) continue;
    const out = {};
    for (const k of EDIT_KEYS) {
      if (e[k] === undefined) continue;
      if (k === 'note' && !String(e[k]).trim()) continue;
      out[k] = k === 'portrait' && isObj(e[k]) && !portraitProblems(e[k]).length ? tidyPortrait(e[k]) : e[k];
    }
    characters[id] = out;
  }
  const r = Object.fromEntries(Object.keys(rows).sort().filter((s) => Array.isArray(rows[s]) && rows[s].length).map((s) => [s, rows[s]]));
  return { format: CHANGE_SET_FORMAT, version: CHANGE_SET_VERSION, created, from, characters, ...(Object.keys(r).length ? { rows: r } : {}) };
}

/** A character as the edit would leave it (fields as CharacterInfo has them; `removed` the replacement, or null). */
export function editedInfo(info, e) {
  const out = { ...info, removed: null };
  if (!isObj(e)) return out;
  if (typeof e.name === 'string' && e.name.trim()) out.name = e.name.trim();
  if (e.group !== undefined) out.group = e.group;
  if (e.branch !== undefined) out.branch = e.branch;
  if (out.group !== 'soldiers') out.branch = null;
  if (e.size !== undefined) out.size = e.size;
  if (e.blood !== undefined) out.blood = e.blood;
  if (e.voice !== undefined) out.voice = e.voice === 'auto' ? null : e.voice;
  if (e.nameTheme !== undefined) out.nameTheme = e.nameTheme === 'auto' ? null : e.nameTheme;
  if (e.seesInDark !== undefined) out.seesInDark = e.seesInDark === 'auto' ? null : e.seesInDark === 'yes';
  if (typeof e.bio === 'string' && e.bio.trim()) out.bio = e.bio.trim().replace(/\s+/g, ' ');
  if (e.movement !== undefined) out.movement = e.movement;
  if (e.variant !== undefined) out.variant = e.variant === null ? null : String(e.variant).trim();
  if (e.variantOf !== undefined) out.variantOf = e.variantOf;
  if (e.portrait !== undefined) out.portrait = isObj(e.portrait) ? tidyPortrait(e.portrait) : null;
  if (isObj(e.remove)) out.removed = e.remove.replacement ?? null;
  return out;
}

/**
 * The Character Select row (section) a character sits in: its collection's, else Experimental for an experimental
 * one, else its group (looks.ts characterSectionOf). Variants, MapMaker-only and NPC-only bodies sit in none.
 */
export function rowOf(c) {
  if (c.removed || c.variantOf || c.npcOnly || !c.playable) return null;
  return c.collection ?? (c.tier === 'experimental' ? 'experimental' : c.group);
}

/**
 * Check a change set against the game as it is (`ctx`):
 *   characters  Map<look id, CharacterInfo>: { id, name, group, branch, collection, tier, size, blood, voice, nameTheme, seesInDark,
 *               bio, movement, variant, variantOf, npcOnly, playable }
 *   groups, branches (group of each: { army: 'soldiers' }), bloods, nameThemes: the lists the manifests may name
 *   reserved    Map<lower-case name, what has it> (bots' and NPC roles' names; a character's own current name is fine)
 *   rows        string[]: the section ids a row may name
 * Returns { problems, warnings }; any problem and the repo tool writes nothing.
 */
export function validateChangeSet(cs, ctx) {
  const problems = [];
  const warnings = [];
  if (!isObj(cs)) return { problems: ['not a change set (a JSON object)'], warnings };
  if (cs.format !== CHANGE_SET_FORMAT) problems.push(`format: "${CHANGE_SET_FORMAT}" (the Character Manager's file)`);
  if (cs.version !== CHANGE_SET_VERSION) problems.push(typeof cs.version === 'number' && cs.version > CHANGE_SET_VERSION ? `version ${cs.version} is newer than this tool reads (${CHANGE_SET_VERSION}): update the repo first` : `version: ${CHANGE_SET_VERSION}`);
  if (!isObj(cs.characters)) problems.push('characters: { "<look id>": { ... } }');
  if (cs.rows !== undefined && !isObj(cs.rows)) problems.push('rows: { "<row id>": ["<look id>", ...] }');
  if (problems.length) return { problems, warnings };
  const edits = cs.characters;
  const final = new Map();
  for (const [id, info] of ctx.characters) final.set(id, editedInfo(info, edits[id]));
  const label = (id) => `${id} (${ctx.characters.get(id)?.name ?? '?'})`;

  for (const [id, e] of Object.entries(edits)) {
    const at = `characters.${id}`;
    const was = ctx.characters.get(id);
    if (!was) {
      problems.push(`${at}: no such character`);
      continue;
    }
    if (!isObj(e)) {
      problems.push(`${at}: an object`);
      continue;
    }
    for (const k of Object.keys(e)) if (!EDIT_KEYS.includes(k)) problems.push(`${at}.${k}: unknown (${EDIT_KEYS.join(', ')})`);
    const c = final.get(id);
    if (e.name !== undefined) {
      const n = typeof e.name === 'string' ? e.name.trim() : '';
      if (!n || n.length > TEXT_LIMITS.name || CONTROL.test(n)) problems.push(`${at}.name: 1-${TEXT_LIMITS.name} characters`);
      else if (n.toLowerCase() !== was.name.toLowerCase()) {
        const other = [...final].find(([o, x]) => o !== id && !x.removed && x.name.toLowerCase() === n.toLowerCase());
        if (other) problems.push(`${at}.name: "${n}" is ${label(other[0])}'s name`);
        const r = ctx.reserved.get(n.toLowerCase());
        if (r) problems.push(`${at}.name: "${n}" is ${r}`);
      }
    }
    if (e.group !== undefined && !ctx.groups.includes(e.group)) problems.push(`${at}.group: one of ${ctx.groups.join(', ')}`);
    if (e.branch !== undefined && e.branch !== null && !(e.branch in ctx.branches)) problems.push(`${at}.branch: ${Object.keys(ctx.branches).join(' or ')}`);
    if (!c.removed && c.playable) {
      const wants = Object.entries(ctx.branches).filter(([, g]) => g === c.group).map(([b]) => b);
      if (wants.length && !wants.includes(c.branch)) problems.push(`${at}: ${c.group} needs a branch (${wants.join(' or ')})`);
    }
    if (e.size !== undefined && !SIZES.includes(e.size)) problems.push(`${at}.size: ${SIZES.join(', ')}`);
    if (e.blood !== undefined && !ctx.bloods.includes(e.blood)) problems.push(`${at}.blood: one of ${ctx.bloods.join(', ')}`);
    if (e.voice !== undefined && !VOICES.includes(e.voice)) problems.push(`${at}.voice: one of ${VOICES.join(', ')}`);
    if (e.nameTheme !== undefined && e.nameTheme !== 'auto' && !(ctx.nameThemes ?? []).includes(e.nameTheme)) problems.push(`${at}.nameTheme: one of auto, ${(ctx.nameThemes ?? []).join(', ')}`);
    if (e.seesInDark !== undefined && !SEES_IN_DARK.includes(e.seesInDark)) problems.push(`${at}.seesInDark: one of ${SEES_IN_DARK.join(', ')}`);
    if (e.bio !== undefined && (typeof e.bio !== 'string' || !e.bio.trim() || e.bio.trim().length > TEXT_LIMITS.bio || CONTROL.test(e.bio.replace(/\s/g, ' ')))) problems.push(`${at}.bio: 1-${TEXT_LIMITS.bio} characters`);
    if (e.movement !== undefined && !MOVEMENTS.includes(e.movement)) problems.push(`${at}.movement: ${MOVEMENTS.join(', ')}`);
    if (e.variant !== undefined && e.variant !== null && (typeof e.variant !== 'string' || !e.variant.trim() || e.variant.trim().length > TEXT_LIMITS.variant || CONTROL.test(e.variant))) problems.push(`${at}.variant: a label of 1-${TEXT_LIMITS.variant} characters, or null (none)`);
    if (e.variantOf !== undefined && e.variantOf !== null && (typeof e.variantOf !== 'string' || !LOOK.test(e.variantOf))) problems.push(`${at}.variantOf: a base look (core.<name>), or null`);
    if (e.portrait !== undefined && e.portrait !== null) problems.push(...portraitProblems(e.portrait, `${at}.portrait`));
    if (e.note !== undefined && (typeof e.note !== 'string' || e.note.length > TEXT_LIMITS.note)) problems.push(`${at}.note: text, at most ${TEXT_LIMITS.note} characters`);
    if (e.remove !== undefined) {
      const rep = isObj(e.remove) ? e.remove.replacement : undefined;
      const r = typeof rep === 'string' ? final.get(rep) : undefined;
      if (!r) problems.push(`${at}.remove: { "replacement": "<a current look>" } (who saved picks, setups and maps play instead)`);
      else if (rep === id || r.removed || r.variantOf || r.npcOnly || !r.playable) problems.push(`${at}.remove.replacement: ${label(rep)} is not a character on the roster${r.removed ? ' (it is removed too)' : ''}`);
    }
  }

  // Variants: each names a base of its own row with a label, every variant has a label, a base isn't a variant itself.
  for (const [id, c] of final) {
    if (c.removed) continue;
    const touched = id in edits || (c.variantOf && c.variantOf in edits);
    if (!touched) continue;
    if (c.variantOf) {
      const base = final.get(c.variantOf);
      if (!c.variant) problems.push(`${label(id)}: a variant needs its own label (variant)`);
      if (!base || base.removed) problems.push(`${label(id)}: variantOf ${c.variantOf} is no current character${base?.removed ? ' (it is removed)' : ''}`);
      else if (base.variantOf) problems.push(`${label(id)}: ${label(c.variantOf)} is itself a variant (name its base)`);
      else if (base.variant === null || base.variant === undefined) problems.push(`${label(id)}: its base ${label(c.variantOf)} needs a variant label of its own`);
      else if (['group', 'collection', 'tier'].some((k) => (base[k] ?? null) !== (c[k] ?? null))) problems.push(`${label(id)}: a variant keeps its base's row (${base.group})`);
      if (c.npcOnly || !c.playable) problems.push(`${label(id)}: a MapMaker-only or NPC-only body can't be a variant`);
    }
  }
  for (const [id, c] of final) {
    const kids = [...final].filter(([, x]) => !x.removed && x.variantOf === id);
    if (!kids.length || !(id in edits || kids.some(([k]) => k in edits))) continue;
    if (c.removed) problems.push(`${label(id)}: removed, but ${kids.map(([k]) => label(k)).join(', ')} ${kids.length === 1 ? 'is a variant' : 'are variants'} of it (remove or move them too)`);
    else if (c.variant === null || c.variant === undefined) problems.push(`${label(id)}: has variants (${kids.map(([k]) => label(k)).join(', ')}), so it keeps a variant label`);
  }

  for (const [sec, list] of Object.entries(cs.rows ?? {})) {
    const at = `rows.${sec}`;
    if (!ctx.rows.includes(sec)) {
      problems.push(`${at}: no such row (${ctx.rows.join(', ')})`);
      continue;
    }
    if (!Array.isArray(list) || !list.every((x) => typeof x === 'string')) {
      problems.push(`${at}: a list of look ids`);
      continue;
    }
    if (new Set(list).size !== list.length) problems.push(`${at}: a look listed twice`);
    for (const id of list) {
      const c = final.get(id);
      if (!c) problems.push(`${at}: ${id} is no character`);
      else if (rowOf(c) !== sec) problems.push(`${at}: ${label(id)} is not in this row${c.removed ? ' (it is removed)' : rowOf(c) ? ` (it is in ${rowOf(c)})` : ''}`);
    }
    const missing = [...final].filter(([id, c]) => rowOf(c) === sec && !list.includes(id)).map(([id]) => label(id));
    if (missing.length) warnings.push(`${at}: ${missing.join(', ')} not in the list: they go at the row's end`);
  }
  return { problems, warnings };
}
