// Whole-body Meshy characters, one manifest each: content/characters/<id>.json (docs/CHARACTERS.md has
// the format and how to add one). The intake tools read them all, so a new character needs no code:
//   tools/content/fetch-meshy.mjs              downloads the owner's own Meshy models by task ID
//   tools/content/prepare-meshy-characters.mjs builds its game files (and the lock)
//   this file                                  the looks the game shows (characters.generated.ts)
//
//   node tools/content/character-manifests.mjs          write packages/shared/src/content/characters.generated.ts
//   node tools/content/character-manifests.mjs --check  fail if it is out of date (pnpm content:check does this too)
//   node tools/content/character-manifests.mjs --stubs [ids…]
//       a queued stub manifest for each character or creature in content/intake/meshy-queue.json that has none

import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VOICES } from './character-edits-format.mjs';
import { framingStamp, portraitProblems, tidyPortrait } from './portrait-framing.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const MANIFEST_DIR = join(ROOT, 'content/characters');
export const LOOKS_FILE = join(ROOT, 'packages/shared/src/content/characters.generated.ts');
/** What each character bleeds, apart from the looks (only the game reads it: it stays out of the menu's first JS). */
export const BLOOD_FILE = join(ROOT, 'packages/shared/src/content/characterBlood.generated.ts');
export const LOADOUT_FILE = join(ROOT, 'packages/shared/src/content/characterLoadouts.generated.ts');
/** The owner's portrait framings (`portrait` in a manifest; the Character Manager's Portrait tab), for the portrait renderer. */
export const PORTRAIT_FRAMING_FILE = join(ROOT, 'packages/client/src/frontend/portraitFraming.generated.ts');
/** The shipped portraits' index (tools/content/capture-portraits.mjs) and the pictures. */
export const PORTRAIT_INDEX_FILE = join(ROOT, 'packages/client/src/frontend/portraitIndex.ts');
export const PORTRAITS_DIR = join(ROOT, 'packages/client/public/portraits');
/** The stamp of the framing each shipped portrait was captured with (kept out of the index so the menu's first JS doesn't grow). */
export const PORTRAIT_STAMPS_FILE = join(ROOT, 'content/portrait-stamps.json');
/** The stamps file as the repo keeps it (looks sorted). */
export const stampsText = (stamps) => `${JSON.stringify(Object.fromEntries(Object.keys(stamps).sort().map((k) => [k, stamps[k]])), null, 2)}\n`;
/** The hand-held weapons a character's default loadout may name (content/weapons, slots 1-9: not mounted guns). */
const HAND_WEAPONS = new Set(
  readdirSync(join(ROOT, 'content/weapons'))
    .filter((f) => f.endsWith('.json') && f !== 'families.json')
    .map((f) => JSON.parse(readFileSync(join(ROOT, 'content/weapons', f), 'utf8')))
    .filter((w) => w.slot >= 1)
    .map((w) => w.id),
);
export const QUEUE_FILE = join(ROOT, 'content/intake/meshy-queue.json');
/** Shared clip sets (tools/content/clip-set.mjs --build): content/clip-sets/<id>.json, and what was built from them. */
export const CLIP_SETS_DIR = join(ROOT, 'content/clip-sets');
export const CLIP_SETS_LOCK = join(ROOT, 'content/clip-sets.lock.json');

/** Meshy task kinds a manifest may name, and the API each one's result comes from (fetch-meshy.mjs). */
export const MESHY_TASKS = {
  preview: 'openapi/v2/text-to-3d',
  refine: 'openapi/v2/text-to-3d',
  image: 'openapi/v1/image-to-3d',
  multiImage: 'openapi/v1/multi-image-to-3d',
  remesh: 'openapi/v1/remesh',
  retexture: 'openapi/v1/retexture',
  rig: 'openapi/v1/rigging',
};

/** The provenance pack (content/models.json) for each licence. */
const PACK = { owned: 'meshy-owned', CC0: 'meshy-community-characters' };
const KINDS = new Set(['character', 'creature']);
const USES = new Set(['player', 'npc', 'player+npc', 'npc+player']);
const FIXES = new Set(['triangles', 'surface', 'seamWeld', 'lean', 'cloth', 'tail', 'feet', 'centre', 'scrubBlue', 'recolor', 'hands', 'armCloth', 'skinClean', 'handsShare', 'headShare', 'face', 'plugs', 'lod', 'normalSize', 'hold', 'holdPistol', 'grip', 'skin', 'fingers', 'rejoint', 'seat', 'heels']);
/**
 * How a character gets about: left out, it walks on the rig's clips; `roll`, it has no legs (a ball, a wheel) and rolls;
 * `hover`, it floats clear of the ground as if flying (owner, 2026-11-27: The Veiled Vanguard, Mujina), `hover` metres up.
 */
const LOCOMOTION = new Set(['roll', 'hover']);
/** A hovering body's height over the ground (m at a 1.8 m body; its size class scales it) when the manifest leaves it out, and the most it may ask. */
export const HOVER_DEFAULT = 0.3;
const HOVER_MAX = 0.8;
/** How a hovering body's legs hang (`hoverPose`; CharacterAnimator's HOVER_POSES, owner 2026-11-28). */
const HOVER_POSES = ['dangle', 'thrusters', 'clips'];
/** The rig's body joints (no fingers): what a hard part can ride (`fixes.skin.rigid`). */
export const RIG_BODY_JOINTS = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', ...['l', 'r'].flatMap((s) => ['clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot', 'ball'].map((j) => `${j}_${s}`))];
/** The clips a clip set (`clipsFrom`, tools/content/clip-set.mjs) can hold, as the game asks for them (characterAnimator.ts). */
export const CLIP_SET_CLIPS = ['clip_walk', 'clip_run', 'clip_shoot_fwd', 'clip_shoot_run', 'clip_shoot_back'];
/** A shared clip set's optional ladder clips (CLIP_SET_CLIMB_CLIPS in packages/shared/src/content/characterGates.ts; a test keeps them equal). */
export const CLIP_SET_CLIMB_CLIPS = ['clip_climb_start', 'clip_climb_loop', 'clip_climb_slow', 'clip_climb_fast', 'clip_climb_finish'];
/** The clip set looks move with unless they name another or opt out: DEFAULT_CLIP_SET in packages/shared/src/content/looks.ts (a test keeps them equal). */
export const DEFAULT_CLIP_SET = 'shooter';
const LEAN_JOINTS = new Set(['Spine02', 'Spine01', 'Spine', 'neck', 'Head']);
const HEX = /^#[0-9a-f]{6}$/;
/** Character Select's groups (what a character is); the same list as CHARACTER_GROUPS in packages/shared/src/content/looks.ts (a test keeps them equal). */
/** A character's tier (CHARACTER_TIERS in packages/shared/src/content/looks.ts; a test keeps them equal): left out, core. */
export const TIERS = ['core', 'experimental'];
export const GROUPS = ['soldiers', 'folk', 'animals', 'toys', 'holiday', 'machines', 'historical', 'legends', 'space', 'horror'];
/** Character Select's collections (CHARACTER_COLLECTIONS in looks.ts, a test keeps them equal): a section of its own for a set of characters, whatever their tier; `collection` in a manifest. */
export const COLLECTIONS = ['chrono'];
/** Soldiers & Spies' sub-designators (`branch`; CHARACTER_BRANCHES in looks.ts, a test keeps them equal): every character in `soldiers` names one, no other does. */
export const BRANCHES = { army: 'soldiers', agency: 'soldiers' };
/** What a character bleeds (`blood`; BLOOD_KINDS in looks.ts, a test keeps them equal): every built manifest names one (docs/CHARACTERS.md, "Blood"). */
export const BLOOD = ['red', 'green', 'blue', 'oil', 'bone', 'spirit', 'stone'];
/** Bot name themes (what kind of creature: its bots' names); the same list as NAME_THEMES in packages/shared/src/content/botNames.ts (a test keeps them equal). */
export const NAME_THEMES = ['soldier', 'monkey', 'bear', 'wolf', 'dog', 'cat', 'raccoon', 'critter', 'frog', 'pirate', 'knight', 'ninja', 'wizard', 'barbarian', 'undead', 'spooky', 'robot', 'alien', 'goblin', 'cowboy', 'gangster', 'townsfolk', 'myth'];
/**
 * Character stats a manifest may set (`stats`): the same keys and ranges as STAT_SPECS in
 * packages/shared/src/sim/characterStats.ts (a test keeps them equal).
 */
export const STAT_RANGES = { health: [50, 200], speed: [0.8, 1.25], size: [0.7, 1.3], damage: [0.75, 1.3], stamina: [0.5, 2], jump: [0.8, 1.3], melee: [0.5, 2], armor: [0, 0.4] };
const STAT_ORDER = Object.keys(STAT_RANGES);
/** Problems with a manifest's `stats` (empty when fine). */
export function statsProblems(stats) {
  if (stats === undefined) return [];
  if (!stats || typeof stats !== 'object' || Array.isArray(stats)) return [`stats: { ${STAT_ORDER.join(', ')} }`];
  const out = [];
  for (const [k, v] of Object.entries(stats)) {
    const r = STAT_RANGES[k];
    if (!r) out.push(`stats.${k}: unknown (${STAT_ORDER.join(', ')})`);
    else if (typeof v !== 'number' || !Number.isFinite(v) || v < r[0] || v > r[1]) out.push(`stats.${k}: ${r[0]}–${r[1]}`);
  }
  return out;
}

/** Problems with a manifest's `hitbox` overrides (tools/content/hitboxes.mjs; empty when fine). */
export function hitboxOverrideProblems(o) {
  const out = [];
  if (o === undefined) return out;
  if (!o || typeof o !== 'object') return ['hitbox: { head, torso, legs, arms }'];
  const num = (v, lo, hi) => v === undefined || (typeof v === 'number' && v >= lo && v <= hi);
  for (const k of Object.keys(o)) if (!['head', 'torso', 'legs', 'arms'].includes(k)) out.push(`hitbox.${k}: unknown (head, torso, legs, arms)`);
  if (o.head && (!num(o.head.r, 0.05, 0.35) || !num(o.head.dy, -0.3, 0.3) || !num(o.head.dz, -0.3, 0.3) || Object.keys(o.head).some((k) => !['r', 'dy', 'dz'].includes(k)))) out.push('hitbox.head: { r 0.05–0.35, dy, dz −0.3–0.3 } (m at 1.8 m)');
  if (o.torso && (!num(o.torso.w, 0.04, 0.6) || !num(o.torso.r, 0.03, 0.5) || Object.keys(o.torso).some((k) => !['w', 'r'].includes(k)))) out.push('hitbox.torso: { w 0.04–0.6, r 0.03–0.5 } (m at 1.8 m)');
  if (o.legs && (!num(o.legs.r, 0.03, 0.3) || Object.keys(o.legs).some((k) => k !== 'r'))) out.push('hitbox.legs: { r 0.03–0.3 } (m at 1.8 m)');
  if (o.arms !== undefined && typeof o.arms !== 'boolean') out.push('hitbox.arms: true or false');
  return out;
}

const rejointShare = (v) => typeof v === 'number' && v >= 0.3 && v <= 1.6;
const isPoint = (p) => Array.isArray(p) && p.length === 3 && p.every((x) => typeof x === 'number' && Number.isFinite(x));

/** Whether a manifest is waiting for its download and landmarks (a stub from the queue): not built, no look. */
export const isQueued = (m) => m.status === 'queued';
/** Whether a manifest becomes a player look (an NPC-only body gets one too, kept off the roster). */
export const isPlayable = (m) => /(^|\+)player($|\+)/.test(m.use ?? 'player');

/** Problems with one manifest (empty when it is fine). `file` is its file name. */
export function manifestProblems(m, file = `${m?.id}.json`) {
  const out = [];
  const need = (ok, what) => {
    if (!ok) out.push(`${file}: ${what}`);
  };
  need(typeof m.id === 'string' && /^[a-z0-9_]+$/.test(m.id), 'id must be lower case letters, digits and _');
  need(`${m.id}.json` === file, `id ${m.id} does not match the file name`);
  need(KINDS.has(m.kind ?? 'character'), 'kind: character or creature');
  need(USES.has(m.use ?? 'player'), 'use: player, npc or player+npc');
  need(m.status === undefined || m.status === 'queued', 'status: queued (a stub not ready to build) or left out');
  need(typeof m.name === 'string' && m.name.length > 0 && m.name.length <= 24, 'name: 1–24 characters');
  const s = m.source ?? {};
  need(s.license === 'owned' || s.license === 'CC0', 'source.license: owned (made on the owner\'s Meshy account) or CC0 (a Meshy community model)');
  need(s.url === undefined || s.url === null || (typeof s.url === 'string' && /^https:\/\//.test(s.url)), 'source.url: the community post or the owner\'s share link (https://…), or null');
  if (s.meshy) {
    for (const [k, v] of Object.entries(s.meshy)) {
      need(k in MESHY_TASKS, `source.meshy.${k}: not a task kind (${Object.keys(MESHY_TASKS).join(', ')})`);
      need(typeof v === 'string' && /^[0-9a-f-]{20,}$/i.test(v), `source.meshy.${k}: a Meshy task ID`);
    }
    // A community model can carry a rigging task the owner ran on it (rigByUrl), but no other task.
    need(s.license === 'owned' || Object.keys(s.meshy).every((k) => k === 'rig'), 'source.meshy: task IDs only fetch the owner\'s own models (a community model is downloaded by hand; only a "rig" task of the owner\'s may be named)');
  }
  need(s.modelUrl === undefined || s.modelUrl === 'upload' || (typeof s.modelUrl === 'string' && /^https:\/\//.test(s.modelUrl)), 'source.modelUrl: a public https download link of the unrigged model, or "upload" (the download itself, for Meshy\'s rigging API)');
  if (s.joints !== undefined) {
    // A rigged download whose joints carry no names we know (Bone_000, Bone_001, ...): each named onto Meshy's.
    const known = new Set([...SPINE_JOINTS, ...SIDE_JOINTS.flatMap((n) => [`Left${n}`, `Right${n}`])]);
    const to = Object.values(s.joints ?? {});
    need(s.joints && typeof s.joints === 'object' && to.every((n) => known.has(n)), `source.joints: { "<download's joint>": "<Meshy joint>" } (${[...known].join(', ')})`);
    need(new Set(to).size === to.length, 'source.joints: each Meshy joint once');
  }
  if (s.file !== undefined) {
    let ok = typeof s.file === 'string';
    try {
      new RegExp(s.file);
    } catch {
      ok = false;
    }
    need(ok, 'source.file: a regular expression for the download\'s file name (.glb or .fbx)');
  }
  // A queued stub only needs what the queue gives; everything below is for building it.
  if (isQueued(m)) return out;
  need(Number.isInteger(m.order) && m.order > 0, 'order must be a whole number from 1 (the roster position among these characters)');
  need(typeof m.look === 'string' && /^core\.[a-z0-9_]+$/.test(m.look), 'look must be core.<name>');
  need(typeof m.bio === 'string' && m.bio.length > 0, 'bio: one line for character select');
  need(GROUPS.includes(m.group) || (m.group === undefined && !isPlayable(m)), `group: what the character is, for Character Select's tabs (${GROUPS.join(', ')}); a player look needs one`);
  need(m.tier === undefined || TIERS.includes(m.tier), `tier: ${TIERS.join(' or ')} (experimental: under its own heading in Character Select, never a bot's or a random pick; docs/CHARACTERS.md, "Tier"), or left out (core)`);
  if (GROUPS.includes(m.group)) {
    const wants = Object.entries(BRANCHES).filter(([, g]) => g === m.group).map(([b]) => b);
    need(wants.length ? wants.includes(m.branch) : m.branch === undefined, wants.length ? `branch: ${wants.join(' or ')} (${m.group} names one)` : `branch: only for ${[...new Set(Object.values(BRANCHES))].join(', ')}`);
  }
  need(m.loadout === undefined || (Array.isArray(m.loadout) && m.loadout.length >= 1 && m.loadout.length <= 4 && m.loadout.every((id) => HAND_WEAPONS.has(id)) && new Set(m.loadout).size === m.loadout.length), 'loadout: the character\'s thematic default (1-4 hand-held weapon ids from content/weapons, the last one held; docs/CHARACTERS.md, "Thematic loadouts"), or left out');
  need(BLOOD.includes(m.blood), `blood: what it bleeds when hit (${BLOOD.join(', ')}): red for people, green or blue for aliens, oil for robots and machines, bone for skeletons, stone for statues, spirit for ghosts`);
  need(m.collection === undefined || (COLLECTIONS.includes(m.collection) && isPlayable(m)), `collection: a Character Select collection it is listed in (${COLLECTIONS.join(', ')}), or left out (its group's section)`);
  // Variants (owner, 2026-11-26: the chimp's 10 looks): one character on Character Select, its other looks picked on
  // its variant picker. The base names its own variant's label (`variant`); each other look names the base (`variantOf`).
  need(m.variant === undefined || (typeof m.variant === 'string' && m.variant.length > 0 && m.variant.length <= 20), 'variant: the look\'s label on the variant picker (1–20 characters), or left out');
  need(m.variantOf === undefined || (typeof m.variantOf === 'string' && /^core\.[a-z0-9_]+$/.test(m.variantOf) && m.variantOf !== m.look && m.variant !== undefined && isPlayable(m)), 'variantOf: the base look (core.<name>) this is a variant of, with its own `variant` label');
  need(m.npcOnly === undefined || (m.npcOnly === true && isPlayable(m) && m.variant === undefined && m.variantOf === undefined), 'npcOnly: true for a look only MapMaker places (figures, a map\'s own bots), off Character Select and automatic picks; never a variant');
  need(m.sortAs === undefined || (typeof m.sortAs === 'string' && m.sortAs.length > 0 && m.sortAs.length <= 24), 'sortAs: the name Character Select lists it as (1–24 characters), or left out');
  need(m.nameTheme === undefined || NAME_THEMES.includes(m.nameTheme), `nameTheme: the kind of creature, for its bots' names (${NAME_THEMES.join(', ')}); left out: its group's (soldiers: soldier)`);
  need(m.seesInDark === undefined || typeof m.seesInDark === 'boolean', 'seesInDark: true or false (night sight when the day cycle brings the dark: machines, futuristic, night eyes), or left out (by its name theme: robots, aliens and cats see in the dark)');
  need(m.body === 'male' || m.body === 'female', 'body: male or female');
  need(m.voice === undefined || (VOICES.includes(m.voice) && m.voice !== 'auto'), `voice: the kind of voice its lines are spoken in (${VOICES.filter((v) => v !== 'auto').join(', ')}), or left out (by its body); kept for the character voices to come (the Character Manager)`);
  need(m.size === undefined || m.size === 'small' || m.size === 'large', 'size: small, large or left out');
  need(m.locomotion === undefined || LOCOMOTION.has(m.locomotion), `locomotion: ${[...LOCOMOTION].join(' or ')} (no legs to walk on: it rolls or glides on what it has, or floats), or left out (walks)`);
  need(m.hover === undefined || (m.locomotion === 'hover' && typeof m.hover === 'number' && m.hover > 0 && m.hover <= HOVER_MAX), `hover: with locomotion hover, how high it floats (m at a 1.8 m body, up to ${HOVER_MAX}; left out ${HOVER_DEFAULT})`);
  need(m.hoverPose === undefined || (HOVER_POSES.includes(m.hoverPose) && m.locomotion === 'hover'), `hoverPose: with locomotion hover, how its legs hang off the ground (${HOVER_POSES.join(', ')}; left out dangle: toes down, knees a little bent; thrusters: legs straight and together, soles flat to the ground; clips: as the clips pose them)`);
  if (m.clipsFrom !== undefined) {
    const e = Object.entries(m.clipsFrom ?? {});
    need(m.clipsFrom && typeof m.clipsFrom === 'object' && e.length > 0 && e.every(([k, v]) => CLIP_SET_CLIPS.includes(k) && typeof v === 'string' && v.length > 0), `clipsFrom: { "<clip>": "<the download's clip name>" } for clips ${CLIP_SET_CLIPS.join(', ')} (its download's authored clips, retargeted onto the rig as <id>_clips.glb)`);
    need(['clip_walk', 'clip_run'].every((k) => m.clipsFrom?.[k]), 'clipsFrom: clip_walk and clip_run at least (the legs the set walks and runs with)');
  }
  need(m.clips === undefined || m.clips === false || (typeof m.clips === 'string' && /^[a-z0-9_]+$/.test(m.clips)), `clips: the clip set this body moves with (a shared set in content/clip-sets, or a character manifest's own with clipsFrom), false (the rig's own gait), or left out (the default set, ${DEFAULT_CLIP_SET})`);
  need((m.clips === false) === (typeof m.clipsWhy === 'string' && m.clipsWhy.length > 0), 'clipsWhy: why the body keeps the rig\'s own gait, with clips: false (and only then)');
  need((m.kind ?? 'character') === 'character', 'kind creature: creatures have their own rigs (prepare-creatures.mjs) and are not built here; keep it queued');
  need(typeof s.author === 'string' && s.author.length > 0, 'source.author');
  need(typeof s.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.date), 'source.date: YYYY-MM-DD');
  if (s.license === 'CC0') need(typeof s.community?.model === 'string', 'source.community.model: the community model\'s name as on its page');
  const f = m.finish ?? {};
  need([f.metallic, f.roughness].every((x) => typeof x === 'number' && x >= 0 && x <= 1), 'finish: metallic and roughness, 0–1');
  need(f.maps === undefined || typeof f.maps === 'boolean', 'finish.maps: true to keep the download\'s metal-roughness map');
  const fp = m.firstPerson ?? {};
  // Grips auto-fit (owner, 2026-11-18): universal arms unless a manifest says `own`; their colours are read off the
  // model (content/grip-fit.json), and a manifest may set any of them itself.
  if (fp.arms === 'own') need(fp.skin === undefined && fp.cloth === undefined && fp.trim === undefined, 'firstPerson: dyes only go with universal arms');
  else {
    need(fp.arms === undefined || (typeof fp.arms === 'string' && /^(ranger|peasant)_arms_[mf]$/.test(fp.arms)), 'firstPerson.arms: left out (universal arms tinted from the model), own (the character\'s own forearms and hands) or a universal arms part (ranger_arms_m, peasant_arms_f, …)');
    need([fp.skin, fp.cloth, fp.trim].every((c) => c === undefined || (typeof c === 'string' && HEX.test(c))), 'firstPerson: skin, cloth and trim are #rrggbb (each left out: read off the model)');
  }
  need(fp.body === undefined || fp.body === false, 'firstPerson.body: false (arms only in first person: the model fills the view from its own eyes) or left out');
  const x = m.fixes ?? {};
  for (const k of Object.keys(x)) need(FIXES.has(k), `fixes.${k}: unknown (${[...FIXES].join(', ')})`);
  need(x.triangles === undefined || (Number.isInteger(x.triangles) && x.triangles >= 2000 && x.triangles <= 18000), 'fixes.triangles: 2000–18000');
  if (x.lean) for (const [k, v] of Object.entries(x.lean)) need(LEAN_JOINTS.has(k) && typeof v === 'number' && Math.abs(v) <= 45, `fixes.lean.${k}: degrees (−45–45) on ${[...LEAN_JOINTS].join(', ')}`);
  need(x.tail === undefined || (Array.isArray(x.tail) && x.tail.length >= 2 && x.tail.every(isPoint)), 'fixes.tail: two or more points');
  // `scrubBlue`: blue badges repainted, every one (#rrggbb) or only inside boxes of the download's colour map
  // ({ color, within: [[u0, v0, u1, v1], …] }, shares of its width and height: the download's layout, so not with a rebake).
  const scrubBox = (b) => Array.isArray(b) && b.length === 4 && b.every((v) => typeof v === 'number' && v >= 0 && v <= 1) && b[0] < b[2] && b[1] < b[3];
  const sb = x.scrubBlue;
  need(sb === undefined || (typeof sb === 'string' && HEX.test(sb)) || (sb && typeof sb === 'object' && Object.keys(sb).every((k) => k === 'color' || k === 'within') && HEX.test(sb.color ?? '') && Array.isArray(sb.within) && sb.within.length > 0 && sb.within.every(scrubBox) && x.surface !== 'rebake'), 'fixes.scrubBlue: #rrggbb, or { color: #rrggbb, within: [[u0, v0, u1, v1], …] } (boxes in the download\'s colour map, 0–1; not with surface rebake)');
  // `recolor`: colour shifts on the colour map by rule (prepare-meshy-characters.mjs recolorPixels).
  const range = (r, hi) => Array.isArray(r) && r.length === 2 && r.every((v) => typeof v === 'number' && v >= 0 && v <= hi);
  const RECOLOR = new Set(['hue', 'sat', 'light', 'feather', 'toHue', 'toSat', 'satScale', 'lightScale', 'amount']);
  const rule = (q) => q && typeof q === 'object' && Object.keys(q).every((k) => RECOLOR.has(k)) && (q.hue === undefined || range(q.hue, 360)) && (q.sat === undefined || (range(q.sat, 1) && q.sat[0] <= q.sat[1])) && (q.light === undefined || (range(q.light, 1) && q.light[0] <= q.light[1])) && ['feather', 'toSat', 'amount'].every((k) => q[k] === undefined || (typeof q[k] === 'number' && q[k] >= 0 && q[k] <= 1)) && (q.toHue === undefined || (typeof q.toHue === 'number' && q.toHue >= 0 && q.toHue < 360)) && ['satScale', 'lightScale'].every((k) => q[k] === undefined || (typeof q[k] === 'number' && q[k] > 0 && q[k] <= 3));
  need(x.recolor === undefined || (Array.isArray(x.recolor) && x.recolor.length > 0 && x.recolor.every(rule)), 'fixes.recolor: [{ hue: [deg, deg], sat: [0–1, 0–1], light: [0–1, 0–1], feather, toHue: deg, toSat, satScale, lightScale, amount }, …]');
  // The face's own share of a rebaked cut (prepare-meshy-characters.mjs: a box in the download's frame, its eyes kept).
  if (x.face !== undefined) {
    const f = x.face;
    need(typeof f === 'object' && f !== null && Array.isArray(f.box) && f.box.length === 6 && f.box.every((v) => typeof v === 'number' && Math.abs(v) <= 1.2) && f.box[0] < f.box[3] && f.box[1] < f.box[4] && f.box[2] < f.box[5], 'fixes.face.box: [x0, y0, z0, x1, y1, z1] in shares of the download\'s height (feet at 0, +z its front)');
    need(typeof f?.share === 'number' && f.share > 0 && f.share <= 0.2, 'fixes.face.share: 0–0.2 (the share of the triangle budget the face keeps, out of the head\'s)');
    need(x.surface === 'rebake', "fixes.face: with surface 'rebake' only");
  }
  // Closed shapes inside an unrigged download where its surface is open (plugs.mjs).
  if (x.plugs !== undefined) {
    const p = x.plugs;
    need(p && typeof p === 'object' && Array.isArray(p.at) && p.at.length > 0 && p.at.length <= 8 && p.at.every((q) => Array.isArray(q) && q.length === 4 && q.every((v) => typeof v === 'number' && Math.abs(v) <= 1.2) && q[3] > 0 && q[3] <= 0.2), 'fixes.plugs.at: [[x, y, z, reach], …] (1–8; shares of the download\'s height in its own pose, the landmarks frame; reach 0–0.2)');
    need(p?.shrink === undefined || (typeof p.shrink === 'number' && p.shrink > 0.3 && p.shrink <= 1), 'fixes.plugs.shrink: 0.3–1 (each radius against the points\' spread; 0.85 unless set)');
  }
  need(x.headShare === undefined || (typeof x.headShare === 'number' && x.headShare > 0 && x.headShare <= 0.3), 'fixes.headShare: 0–0.3 (the share of the triangle budget the head keeps; 0.12 unless set)');
  need(x.handsShare === undefined || (typeof x.handsShare === 'number' && x.handsShare > 0 && x.handsShare <= 0.2), 'fixes.handsShare: 0–0.2 (the share of the triangle budget the hands keep)');
  need(x.surface === undefined || x.surface === 'rebake', 'fixes.surface: rebake (the cut mesh laid out afresh and its colour painted from the download) or left out');
  need(!(x.surface && x.seamWeld), 'fixes: surface rebake closes every seam itself; leave seamWeld out');
  need(x.lod === undefined || (typeof x.lod === 'number' && x.lod >= 0.15 && x.lod <= 0.6), 'fixes.lod: 0.15–0.6 (the share of the body\'s triangles its low-detail copy keeps; 0.3 unless set)');
  need(x.normalSize === undefined || x.normalSize === 512 || x.normalSize === 1024, 'fixes.normalSize: 512 or 1024 (the baked normal map, px)');
  need(x.fingers === undefined || x.fingers === 'own' || x.fingers === 'fit', "fixes.fingers: 'own' (a rigged download's own finger joints and weights, where its finger chains are whole; the default) or 'fit' (re-fitted from the mesh, hands.mjs)");
  // `seat`: the hip and ankle joints re-seated from the skin (legseat.mjs), on unless false; `{ hips: false }` / `{ ankles: false }` skip one.
  need(x.seat === undefined || x.seat === false || (x.seat && typeof x.seat === 'object' && Object.keys(x.seat).length > 0 && Object.entries(x.seat).every(([k, v]) => (k === 'hips' || k === 'ankles') && v === false)), 'fixes.seat: false (the leg joints kept where the download has them), or { hips: false } / { ankles: false }');
  // `rejoint`: rig joints moved along their bone toward their parent (skinfix.mjs moveJoints): { <rig joint>: share }.
  need(x.rejoint === undefined || (x.rejoint && typeof x.rejoint === 'object' && Object.keys(x.rejoint).length > 0 && Object.entries(x.rejoint).every(([k, v]) => /^[a-z]+(_[lr])?$/.test(k) && (rejointShare(v) || (v && typeof v === 'object' && Object.keys(v).every((q) => q === 'share' || q === 'radius') && rejointShare(v.share) && (v.radius === undefined || (typeof v.radius === 'number' && v.radius >= 0.03 && v.radius <= 0.3)))))), 'fixes.rejoint: { <rig joint, or one without its side for both>: the share of the way from its parent it sits at (0.3–1, or 1–1.6 out past its place), or { share, radius } with the limb\'s radius (0.03–0.3 m at 1.8 m) set }');
  if (x.hold !== undefined) {
    const h = x.hold;
    need(h && typeof h === 'object' && Object.keys(h).every((k) => k === 'forward' || k === 'down' || k === 'out'), 'fixes.hold: { forward, down, out } (metres at a 1.8 m body)');
    for (const k of ['forward', 'down', 'out']) need(h?.[k] === undefined || (typeof h[k] === 'number' && Math.abs(h[k]) <= 0.15), `fixes.hold.${k}: metres (−0.15–0.15)`);
  }
  if (x.holdPistol !== undefined) {
    // This body's own pistol hold: its shooting hand moved from where the clips put it (characterAnimator placeWeapon).
    const h = x.holdPistol;
    need(h && typeof h === 'object' && Object.keys(h).length > 0 && Object.keys(h).every((k) => k === 'forward' || k === 'down' || k === 'out'), 'fixes.holdPistol: { forward, down, out } (metres at a 1.8 m body; out negative: in toward the middle)');
    for (const k of ['forward', 'down', 'out']) need(h?.[k] === undefined || (typeof h[k] === 'number' && Math.abs(h[k]) <= 0.3), `fixes.holdPistol.${k}: metres (−0.3–0.3)`);
  }
  if (x.grip !== undefined) {
    // This look's own hands and arms on a gun (GripTune in packages/shared/src/content/looks.ts).
    const g = x.grip;
    const NUM = { elbowOut: 0.4, elbowDown: 0.4, curlR: 1.6, curlL: 1.6, rollR: 1.6, rollL: 1.6, forearmL: 1 };
    const PTS = ['supportPistol', 'supportLong', 'gripLong', 'gripPistol'];
    need(g && typeof g === 'object' && Object.keys(g).every((k) => k in NUM || PTS.includes(k)), `fixes.grip: { ${[...Object.keys(NUM), ...PTS].join(', ')} }`);
    for (const k of ['elbowOut', 'elbowDown']) need(g?.[k] === undefined || (typeof g[k] === 'number' && Math.abs(g[k]) <= NUM[k]), `fixes.grip.${k}: metres (−${NUM[k]}–${NUM[k]})`);
    for (const k of ['rollR', 'rollL']) need(g?.[k] === undefined || (typeof g[k] === 'number' && Math.abs(g[k]) <= NUM[k]), `fixes.grip.${k}: radians (−${NUM[k]}–${NUM[k]})`);
    for (const k of ['curlR', 'curlL']) need(g?.[k] === undefined || (typeof g[k] === 'number' && g[k] >= 0 && g[k] <= NUM[k]), `fixes.grip.${k}: 0–${NUM[k]} (a share of the hand's measured curl)`);
    need(g?.forearmL === undefined || (typeof g.forearmL === 'number' && g.forearmL >= 0 && g.forearmL <= 1), 'fixes.grip.forearmL: 0–1 (the share of the support hand\'s turn its forearm takes)');
    for (const k of PTS) need(g?.[k] === undefined || (isPoint(g[k]) && g[k].every((v) => Math.abs(v) <= 0.15)), `fixes.grip.${k}: [right, up, ahead] in the gun's frame (m, each −0.15–0.15)`);
  }
  for (const k of ['seamWeld', 'cloth', 'feet', 'centre', 'armCloth', 'skinClean']) need(x[k] === undefined || typeof x[k] === 'boolean', `fixes.${k}: true or false`);
  // `heels` (owner, 2026-12-10, Cleo Groovestone): a heeled shoe keeps the download's foot pitch (no flat-foot repose, its
  // ankle joints left where the download has them), then `feet` stands its sole on the heel tip and the toe pad.
  need(x.heels === undefined || x.heels === true, 'fixes.heels: true (a heeled shoe: the download\'s foot pitch and ankle joints kept), or left out');
  need(!x.heels || x.feet === true, 'fixes.heels: wants fixes.feet true too (the sole stood on its heel tip and toe pad)');
  if (x.hands !== undefined) {
    const h = x.hands;
    need(typeof h === 'object' && h !== null, 'fixes.hands: { palm, curl, scale }');
    for (const k of Object.keys(h ?? {})) need(['palm', 'curl', 'scale', 'wrist', 'mitten', 'together', 'graft', 'l', 'r'].includes(k), `fixes.hands.${k}: unknown (palm, curl, scale, wrist, mitten, together, graft; or l / r for one side)`);
    // New hand geometry (handgraft.mjs): both hands, or one.
    need(h?.graft === undefined || h.graft === true || h.graft === 'l' || h.graft === 'r', "fixes.hands.graft: true (both hands get new geometry: the rig's own hand, fitted) or 'l' / 'r'");
    for (const side of [h, h?.l, h?.r].filter(Boolean)) {
      need(side.palm === undefined || isPoint(side.palm), 'fixes.hands.palm: [x, y, z] in the hand joint\'s space (m)');
      need(side.curl === undefined || (typeof side.curl === 'number' && side.curl >= 0 && side.curl <= 1.5), 'fixes.hands.curl: 0–1.5 (how far the fingers close)');
      need(side.mitten === undefined || typeof side.mitten === 'boolean', 'fixes.hands.mitten: true (the fingers bend together, as one) or left out');
      need(side.scale === undefined || (typeof side.scale === 'number' && side.scale > 0.3 && side.scale < 3), 'fixes.hands.scale: 0.3–3');
      need(side.wrist === undefined || typeof side.wrist === 'boolean', 'fixes.hands.wrist: true (the skin past the wrist rides the hand alone)');
      need(side.together === undefined || (typeof side.together === 'number' && side.together > 0 && side.together <= 1), 'fixes.hands.together: 0–1 (the share of the fingers\' spread closed as the hand closes)');
    }
  }
  if (x.skin !== undefined) {
    // This look's own skin weights (tools/content/skinfix.mjs; docs/CHARACTERS.md, "A look's own skin weights").
    const k = x.skin;
    const FINGER = ['tips', 'knuckle', 'joints', 'lanes', 'fingers'];
    need(typeof k === 'object' && k !== null && Object.keys(k).every((q) => [...FINGER, 'hops', 'clamp', 'smooth', 'wrist', 'rigid', 'near', 'hinge', 'l', 'r'].includes(q)), `fixes.skin: { ${FINGER.join(', ')}, hops, clamp, smooth, wrist, rigid, near, hinge; or l / r for one hand's fingers }`);
    // A mechanical look's limbs skinned rigid, each plate on one bone (skinfix.mjs `hingeLimbs`; owner 2026-11-28, Botboy's shins).
    need(k?.hinge === undefined || (Array.isArray(k.hinge) && k.hinge.length > 0 && new Set(k.hinge).size === k.hinge.length && k.hinge.every((l) => l === 'legs' || l === 'arms')), "fixes.skin.hinge: ['legs'] or ['legs', 'arms'] (a mechanical look's limbs skinned rigid: each vertex on one bone, cut at the knee, ankle, toes and elbow; no blend across them)");
    const box = (b) => Array.isArray(b) && b.length === 6 && b.every((v) => typeof v === 'number' && Math.abs(v) <= 1.5) && b[0] < b[3] && b[1] < b[4] && b[2] < b[5];
    if (k?.near !== undefined) {
      // Layers of cloth lying on each other made to move together, in the download's own pose (skinfix.mjs `evenNear`).
      const ok = Array.isArray(k.near) && k.near.length >= 1 && k.near.length <= 4 && k.near.every((r) =>
        r && typeof r === 'object' && Object.keys(r).every((q) => ['box', 'reach', 'cover'].includes(q)) &&
        (box(r.box) || (Array.isArray(r.box) && r.box.length >= 1 && r.box.length <= 8 && r.box.every(box))) &&
        (r.reach === undefined || (typeof r.reach === 'number' && r.reach >= 0.01 && r.reach <= 0.1)) &&
        (r.cover === undefined || (typeof r.cover === 'number' && r.cover > 0 && r.cover <= 0.2)));
      need(ok, "fixes.skin.near: [{ box: [x0, y0, z0, x1, y1, z1] or a list of up to 8 (shares of the download's height in its own pose, as in rigid); reach: 0.01–0.1 (a share of the height); cover: 0–0.2 (the layer hidden by one behind it this close is cut) }] (1–4 regions)");
    }
    if (k?.rigid !== undefined) {
      // Hard parts bound whole to one joint in the download's own pose (skinfix.mjs `bindRigid`).
      const regex = (s) => {
        try {
          return typeof s === 'string' && !!new RegExp(s);
        } catch {
          return false;
        }
      };
      const ok = Array.isArray(k.rigid) && k.rigid.length >= 1 && k.rigid.length <= 4 && k.rigid.every((r) =>
        r && typeof r === 'object' && Object.keys(r).every((q) => ['joint', 'box', 'blend', 'except'].includes(q)) &&
        RIG_BODY_JOINTS.includes(r.joint) &&
        (box(r.box) || (Array.isArray(r.box) && r.box.length >= 1 && r.box.length <= 8 && r.box.every(box))) &&
        (r.blend === undefined || (typeof r.blend === 'number' && r.blend >= 0 && r.blend <= 0.1)) &&
        (r.except === undefined || regex(r.except)));
      need(ok, `fixes.skin.rigid: [{ joint: one of ${RIG_BODY_JOINTS.join(', ')}; box: [x0, y0, z0, x1, y1, z1] or a list of up to 8 (shares of the download's height in its own pose, feet at 0, +x its left, +z its front; each low < high); blend: 0–0.1 (a share of the height); except: "<regex of joint names>" }] (1–4 regions)`);
    }
    for (const side of [k, k?.l, k?.r].filter(Boolean)) {
      if (side !== k) need(Object.keys(side).every((q) => FINGER.includes(q)), `fixes.skin.l / r: { ${FINGER.join(', ')} }`);
      need(side.tips === undefined || (typeof side.tips === 'number' && side.tips > 0 && side.tips <= 0.5), 'fixes.skin.tips: 0–0.5 (strays past the knuckles up to this share of the hand past its tips are fingers)');
      need(side.knuckle === undefined || (typeof side.knuckle === 'number' && side.knuckle >= 0.02 && side.knuckle <= 0.3), 'fixes.skin.knuckle: 0.02–0.3 (the knuckle blend, a share of the hand)');
      need(side.joints === undefined || (typeof side.joints === 'number' && side.joints >= 0.02 && side.joints <= 0.3), 'fixes.skin.joints: 0.02–0.3 (the finger-joint blend, a share of the finger)');
      need(side.lanes === undefined || (typeof side.lanes === 'number' && side.lanes > 0 && side.lanes <= 1), 'fixes.skin.lanes: 0–1 (neighbouring fingers blended within this share of a finger\'s width of their boundary)');
      need(side.fingers === undefined || ['lanes', 'three', 'mitten'].includes(side.fingers), "fixes.skin.fingers: 'lanes' (fused fingers split evenly into four), 'three' (a three-fingered paw) or 'mitten' (the fingers bend together, as one)");
    }
    need(k?.hops === undefined || (Number.isInteger(k.hops) && k.hops >= 1 && k.hops <= 4), 'fixes.skin.hops: 1–4 (joints further along the skeleton from a vertex\'s own are dropped)');
    need(k?.clamp === undefined || (typeof k.clamp === 'number' && k.clamp > 0 && k.clamp <= 0.3), 'fixes.skin.clamp: 0–0.3 (influences under it are dropped)');
    need(k?.wrist === undefined || (typeof k.wrist === 'object' && k.wrist !== null && Object.keys(k.wrist).every((q) => ['until', 'band'].includes(q)) && Object.values(k.wrist).every((x) => typeof x === 'number' && x >= 0 && x <= 0.4)), 'fixes.skin.wrist: { until, band } (shares of the hand\'s length past the wrist joint, 0–0.4)');
    if (k?.smooth !== undefined) {
      let ok = false;
      try {
        ok = typeof k.smooth.joints === 'string' && !!new RegExp(k.smooth.joints) && (k.smooth.passes === undefined || (Number.isInteger(k.smooth.passes) && k.smooth.passes >= 1 && k.smooth.passes <= 8));
      } catch {
        ok = false;
      }
      need(ok, 'fixes.skin.smooth: { joints: "<regex of joint names>", passes: 1–8 }');
    }
  }
  // The owner's portrait framing (the Character Manager's Portrait tab; tools/content/portrait-framing.mjs).
  if (m.portrait !== undefined) for (const p of portraitProblems(m.portrait)) need(false, `${p} (the Character Manager's Portrait tab; left out: automatic)`);
  // Hit-shape overrides (tools/content/hitboxes.mjs) and character stats (packages/shared/src/sim/characterStats.ts).
  for (const p of hitboxOverrideProblems(m.hitbox)) need(false, p);
  for (const p of statsProblems(m.stats)) need(false, p);
  // Landmarks are needed only to rig an unrigged (FBX) download; a rigged GLB brings its own joints.
  if (m.landmarks !== undefined) {
    const l = m.landmarks;
    need(Array.isArray(l.spine) && l.spine.length === 7 && l.spine.every(isPoint), 'landmarks.spine: 7 points (hips, three spine joints, neck, head, top of the head)');
    for (const k of ['L', 'R']) need(Array.isArray(l[k]) && l[k].length === 10 && l[k].every(isPoint), `landmarks.${k}: 10 points (clavicle, shoulder, elbow, wrist, hand tip, hip, knee, ankle, ball, toe tip)`);
  }
  return out;
}

/** Problems across the manifests (clip sets named, unique looks, names and orders, variants and their bases); readManifests and the Character Manager's apply-character-edits.mjs both run it. */
export function listProblems(list) {
  const problems = [];
  const built = list.filter((m) => !isQueued(m));
  const sets = new Set(readClipSets().map((c) => c.id));
  if (!sets.has(DEFAULT_CLIP_SET)) problems.push(`content/clip-sets/${DEFAULT_CLIP_SET}.json: the default clip set (DEFAULT_CLIP_SET) is not defined`);
  for (const m of built) if (m.clips && !sets.has(m.clips) && !built.some((o) => o.id === m.clips && o.clipsFrom)) problems.push(`${m.id}.json: clips ${m.clips} names no clip set in content/clip-sets and no built character manifest with clipsFrom`);
  for (const m of built) if (m.clipsFrom && sets.has(m.id)) problems.push(`${m.id}.json: its clip set (clipsFrom) has the same id as content/clip-sets/${m.id}.json`);
  for (const key of ['look', 'name', 'order']) {
    const seen = new Map();
    for (const m of built) {
      if (seen.has(m[key])) problems.push(`${m.id}.json: ${key} ${m[key]} is also ${seen.get(m[key])}'s`);
      seen.set(m[key], m.id);
    }
  }
  for (const m of built.filter((x) => x.variantOf)) {
    const base = built.find((o) => o.look === m.variantOf);
    if (!base || base.variantOf || base.variant === undefined) problems.push(`${m.id}.json: variantOf ${m.variantOf} names no base look with a variant label of its own`);
    // A variant may have a body of its own (owner, 2026-11-26: Dez's zombies, two of them women; Teddy's rag doll).
    else if (['group', 'collection', 'tier'].some((k) => base[k] !== m[k])) problems.push(`${m.id}.json: a variant keeps its base's group, collection and tier`);
  }
  return problems;
}

/** Every manifest, validated, in roster order (queued stubs too, unless `ready`). */
export function readManifests({ ready = false } = {}) {
  const files = existsSync(MANIFEST_DIR) ? readdirSync(MANIFEST_DIR).filter((f) => f.endsWith('.json')) : [];
  const list = [];
  const problems = [];
  for (const file of files) {
    let m;
    try {
      m = JSON.parse(readFileSync(join(MANIFEST_DIR, file), 'utf8'));
    } catch (e) {
      problems.push(`${file}: ${e.message}`);
      continue;
    }
    problems.push(...manifestProblems(m, file));
    list.push(m);
  }
  problems.push(...listProblems(list));
  if (problems.length) throw new Error(`character manifests:\n  ${problems.join('\n  ')}`);
  return (ready ? list.filter((m) => !isQueued(m)) : list).sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || a.id.localeCompare(b.id));
}

/** Problems with one shared clip set definition (content/clip-sets/<id>.json; empty when it is fine). */
export function clipSetProblems(c, file = `${c?.id}.json`) {
  const out = [];
  const need = (ok, what) => {
    if (!ok) out.push(`clip-sets/${file}: ${what}`);
  };
  need(typeof c.id === 'string' && /^[a-z0-9_]+$/.test(c.id) && `${c.id}.json` === file, 'id: lower case letters, digits and _, the file name');
  const sources = c.sources && typeof c.sources === 'object' ? c.sources : {};
  need(Object.keys(sources).length > 0, 'sources: { "<key>": { license, author, community.model, date, file, rig } } (the downloads the clips come from)');
  for (const [k, s] of Object.entries(sources)) {
    need(s.license === 'CC0' || s.license === 'owned', `sources.${k}.license: CC0 (a Meshy community model) or owned`);
    need(typeof s.author === 'string' && s.author.length > 0, `sources.${k}.author`);
    need(typeof s.community?.model === 'string' && s.community.model.length > 0, `sources.${k}.community.model: the model's name as on the download`);
    need(typeof s.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.date), `sources.${k}.date: YYYY-MM-DD`);
    need(s.rig === 'owner' || s.rig === 'meshy', `sources.${k}.rig: owner (rigged and animated on the owner's Meshy account) or meshy`);
    let ok = typeof s.file === 'string';
    try {
      new RegExp(s.file);
    } catch {
      ok = false;
    }
    need(ok, `sources.${k}.file: a regular expression for the download's file name`);
  }
  const clips = c.clips && typeof c.clips === 'object' ? c.clips : {};
  for (const [as, v] of Object.entries(clips)) {
    need(CLIP_SET_CLIPS.includes(as) || CLIP_SET_CLIMB_CLIPS.includes(as), `clips.${as}: not a clip set clip (${[...CLIP_SET_CLIPS, ...CLIP_SET_CLIMB_CLIPS].join(', ')})`);
    need(v && v.from in sources && typeof v.clip === 'string' && v.clip.length > 0, `clips.${as}: { from: "<a source key>", clip: "<the download's clip name>" }`);
    const cut = v?.cut;
    need(cut === undefined || (Array.isArray(cut?.use) && cut.use.length === 2 && cut.use[0] >= 0 && cut.use[0] < cut.use[1] && cut.use[1] <= 1 && cut.fps > 0 && cut.fps <= 30), `clips.${as}.cut: { use: [from, to] (shares of the clip, 0 to 1), fps: keys a second, 30 at most }`);
  }
  need(['clip_walk', 'clip_run'].every((k) => clips[k]), 'clips: clip_walk and clip_run at least (the legs the set walks and runs with)');
  return out;
}

/** Every shared clip set definition (content/clip-sets/*.json), validated. */
export function readClipSets() {
  const files = existsSync(CLIP_SETS_DIR) ? readdirSync(CLIP_SETS_DIR).filter((f) => f.endsWith('.json')) : [];
  const problems = [];
  const list = files.map((file) => {
    const c = JSON.parse(readFileSync(join(CLIP_SETS_DIR, file), 'utf8'));
    problems.push(...clipSetProblems(c, file));
    return c;
  });
  if (problems.length) throw new Error(`clip sets:\n  ${problems.join('\n  ')}`);
  return list.sort((a, b) => a.id.localeCompare(b.id));
}

/** The provenance pack a character's files are recorded under. */
export const packOf = (m) => PACK[m.source.license];
/** The part a look wears in first person: a universal arms part (the default), or its own forearms (<id>_fparms, `arms: own`). */
export const armsOf = (m) => (m.firstPerson?.arms === 'own' ? `${m.id}_fparms` : (m.firstPerson?.arms ?? universalArms(m)));

const SIDE_JOINTS = ['Shoulder', 'Arm', 'ForeArm', 'Hand', 'HandTip', 'UpLeg', 'Leg', 'Foot', 'ToeBase', 'ToeTip'];
const SPINE_JOINTS = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'head_end'];

/**
 * What prepare-meshy-characters.mjs builds from a manifest: the landmarks in
 * model space, in units of the model's height with the feet at y = 0 (+x is the
 * character's left, +z its front), keyed by Meshy's joint names (so its
 * JOINT_MAP and REPOSE apply), plus the ends of the head, hands and toes.
 */
/** Landmarks in the manifest's form ({ spine, L, R }) keyed by Meshy's joint names. */
export const jointsFromLandmarks = (l) => Object.fromEntries([...SPINE_JOINTS.map((n, i) => [n, l.spine[i]]), ...SIDE_JOINTS.flatMap((n, i) => [[`Left${n}`, l.L[i]], [`Right${n}`, l.R[i]]])]);

export function buildSpec(m) {
  const x = m.fixes ?? {};
  const joints = m.landmarks ? jointsFromLandmarks(m.landmarks) : undefined;
  return {
    id: m.id,
    meshy: m.source.meshy,
    pack: packOf(m),
    community: m.source.license === 'CC0' ? { model: m.source.community.model, date: m.source.date } : undefined,
    file: m.source.file ? new RegExp(m.source.file) : null,
    rigJoints: m.source.joints,
    locomotion: m.locomotion,
    hoverPose: m.hoverPose,
    clipsFrom: m.clipsFrom,
    metallic: m.finish.metallic,
    roughness: m.finish.roughness,
    finishMaps: m.finish.maps === true,
    triangles: x.triangles,
    surface: x.surface,
    seamWeld: x.seamWeld,
    lean: x.lean,
    cloth: x.cloth,
    armCloth: x.armCloth,
    skinClean: x.skinClean,
    tail: x.tail,
    feet: x.feet,
    heels: x.heels,
    centre: x.centre,
    scrubBlue: x.scrubBlue,
    recolor: x.recolor,
    hands: x.hands,
    skin: x.skin,
    handsShare: x.handsShare,
    headShare: x.headShare,
    plugs: x.plugs,
    face: x.face,
    lod: x.lod,
    normalSize: x.normalSize,
    fingers: x.fingers,
    rejoint: x.rejoint,
    seat: x.seat,
    joints,
  };
}

const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/** The grip fit (tools/content/grip-fit.mjs): per character, fitted grip offsets, first-person arms colours, the audit. */
export const GRIP_FIT_FILE = join(ROOT, 'content/grip-fit.json');
let gripFit;
/** One character's entry in content/grip-fit.json (null: not fitted yet). */
export function gripFitOf(id) {
  gripFit ??= existsSync(GRIP_FIT_FILE) ? JSON.parse(readFileSync(GRIP_FIT_FILE, 'utf8')).characters ?? {} : {};
  return gripFit[id] ?? null;
}
/** Universal arms' colours for a character with none read yet (a neutral glove and sleeve). */
const ARMS_FALLBACK = { skin: '#3a3530', cloth: '#4a4d50', trim: '#2a2b2c' };
/** The universal arms part for a body. */
const universalArms = (m) => `ranger_arms_${m.body === 'female' ? 'f' : 'm'}`;

/** One generated look. */
function lookLine(m) {
  const fp = m.firstPerson ?? {};
  const own = fp.arms === 'own';
  const hold =
    (m.fixes?.hold ? `, hold: { ${Object.entries(m.fixes.hold).map(([k, v]) => `${k}: ${v}`).join(', ')} }` : '') +
    (m.fixes?.holdPistol ? `, holdPistol: { ${Object.entries(m.fixes.holdPistol).map(([k, v]) => `${k}: ${v}`).join(', ')} }` : '');
  // The manifest's own grip (hand-set offsets the audit kept, its curls and rolls); the fitted offsets and the arms'
  // colours are in gripFit.generated.ts, loaded with the first character (kept out of the menu's first script).
  const grip = m.fixes?.grip ? `, grip: { ${Object.entries(m.fixes.grip).map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.join(', ')}]` : v}`).join(', ')} }` : '';
  const body = (fp.body === false ? ', body: false' : '') + hold + grip;
  const dyes = ['skin', 'cloth', 'trim'].filter((k) => fp[k]).map((k) => `, ${k}: ${q(fp[k])}`).join('');
  const whole = own ? `whole: { arms: ${q(armsOf(m))}${body} }` : `whole: { arms: ${q(fp.arms ?? universalArms(m))}${dyes}${body} }`;
  // The common fields come from w() (looksSource): the menu's first script carries every look, so each line holds only
  // what is its own (the universal arms of its body are w()'s default).
  const plainWhole = whole === `whole: { arms: ${q(universalArms(m))} }`;
  const parts = [...(m.size ? [`size: ${q(m.size)}`] : []), ...(m.locomotion ? [`locomotion: ${q(m.locomotion)}`] : []), ...(m.locomotion === 'hover' ? [`hover: ${m.hover ?? HOVER_DEFAULT}`] : []), ...(m.hoverPose ? [`hoverPose: ${q(m.hoverPose)}`] : []), ...(m.clips ? [`clips: ${q(m.clips)}`] : m.clips === false ? ['clips: false'] : []), ...(plainWhole ? [] : [whole]), ...(m.group ? [`group: ${q(m.group)}`] : []), ...(m.branch ? [`branch: ${q(m.branch)}`] : []), ...(m.collection ? [`collection: ${q(m.collection)}`] : []), ...(m.sortAs ? [`sortAs: ${q(m.sortAs)}`] : []), ...(m.variant ? [`variant: ${q(m.variant)}`] : []), ...(m.variantOf ? [`variantOf: ${q(m.variantOf)}`] : []), ...(m.npcOnly ? ['npcOnly: true'] : []), ...(m.tier === 'experimental' ? [`tier: ${q(m.tier)}`] : []), ...(m.nameTheme ? [`nameTheme: ${q(m.nameTheme)}`] : []), ...(typeof m.seesInDark === 'boolean' ? [`seesInDark: ${m.seesInDark}`] : []), ...(m.stats ? [`stats: { ${STAT_ORDER.filter((k) => m.stats[k] !== undefined).map((k) => `${k}: ${m.stats[k]}`).join(', ')} }`] : [])];
  return `  w(${q(m.look)}, ${q(m.name)}, ${q(m.body)}, ${q(m.id)}${parts.length ? `, { ${parts.join(', ')} }` : ''}),`;
}

/** The grip fit's generated table (content/grip-fit.json, by look): fitted offsets and the universal arms' colours. */
export const GRIP_FIT_TS = join(ROOT, 'packages/shared/src/content/gripFit.generated.ts');

/** The TypeScript of the grip fit's table: each built look's fitted third-person offsets and first-person arms colours. */
export function gripFitSource(list) {
  const lines = [];
  for (const m of list.filter((x) => !isQueued(x)).sort((a, b) => a.look.localeCompare(b.look))) {
    const fit = gripFitOf(m.id);
    const fp = m.firstPerson ?? {};
    const own = new Set(Object.keys(m.fixes?.grip ?? {}));
    const offsets = Object.entries(fit?.grip ?? {}).filter(([k]) => !own.has(k));
    const parts = [];
    if (offsets.length) parts.push(`grip: { ${offsets.map(([k, v]) => `${k}: [${v.join(', ')}]`).join(', ')} }`);
    if (fp.arms !== 'own') {
      const dye = { ...ARMS_FALLBACK, ...(fit?.arms ?? {}) };
      parts.push(`arms: { skin: ${q(dye.skin)}, cloth: ${q(dye.cloth)}, trim: ${q(dye.trim)} }`);
    }
    if (parts.length) lines.push(`  ${q(m.look)}: { ${parts.join(', ')} },`);
  }
  return `// Generated by tools/content/character-manifests.mjs from content/grip-fit.json (tools/content/grip-fit.mjs) and
// content/characters/*.json. Do not edit by hand. Loaded with the first character, not with the menu.
import type { GripTune } from './looks.ts';

/** Per look: the third-person grip offsets fitted from its drawn hands (under its manifest's own), and its universal first-person arms' colours. */
export const GRIP_FITS: Readonly<Record<string, { grip?: GripTune; arms?: { skin: string; cloth: string; trim: string } }>> = {
${lines.join('\n')}
};
`;
}

/** The generated TypeScript the shared looks read: one look and one bio per built manifest. */
export function looksSource(list) {
  const ready = list.filter((m) => !isQueued(m));
  const players = ready.filter(isPlayable);
  const npcs = ready.filter((m) => !isPlayable(m));
  const bios = players.map((m) => `  ${q(m.look)}: ${q(m.bio)},`);
  return `// Generated by tools/content/character-manifests.mjs from content/characters/*.json. Do not edit by hand:
// change a manifest and run \`node tools/content/character-manifests.mjs\` (pnpm content:check fails until you do).
import type { BodyType, CharacterLook } from './looks.ts';

/** One look: its id, name, body and model part; what every whole-body look shares; then its own fields. */
const w = (id: string, name: string, body: BodyType, part: string, more?: Partial<CharacterLook>): CharacterLook => ({ id, name, body, head: '', parts: [part], hair: [], colorways: [], skin: null, hairColor: null, whole: { arms: \`ranger_arms_\${body === 'female' ? 'f' : 'm'}\` }, ...more });

/** Whole-body characters (Meshy models rigged onto the game rig by tools/content/prepare-meshy-characters.mjs), in roster order. */
export const WHOLE_BODY_LOOKS: readonly CharacterLook[] = [
${players.map(lookLine).join('\n')}
];

/** Whole-body characters made for NPCs only (\`use: npc\`): not on the roster; NPC_ROLE_SPECS can name them. */
export const WHOLE_BODY_NPC_LOOKS: readonly CharacterLook[] = [${npcs.length ? `\n${npcs.map(lookLine).join('\n')}\n` : ''}];

/** Their one-line bios (character select). */
export const WHOLE_BODY_BIOS: Readonly<Record<string, string>> = {
${bios.join('\n')}
};
`;
}

/** The generated blood table (`blood` in each built manifest; lookBlood in content/blood.ts). */
export function bloodSource(list) {
  const rows = list.filter((m) => !isQueued(m) && m.blood).map((m) => `  ${q(m.look)}: ${q(m.blood)},`);
  return `// Generated by tools/content/character-manifests.mjs from content/characters/*.json. Do not edit by hand:
// change a manifest and run \`node tools/content/character-manifests.mjs\` (pnpm content:check fails until you do).
import type { BloodKind } from './looks.ts';

/** What each whole-body character bleeds when hit (\`blood\` in its manifest; docs/CHARACTERS.md, "Blood"). Apart from the looks: only the game reads it, so it stays out of the menu's first JS. */
export const WHOLE_BODY_BLOOD: Readonly<Record<string, BloodKind>> = {
${rows.join('\n')}
};
`;
}

/** The generated thematic loadouts table (`loadout` in each built manifest; sim/characterLoadouts.ts). */
export function loadoutSource(list) {
  const rows = list.filter((m) => !isQueued(m) && m.loadout).map((m) => `  ${q(m.look)}: [${m.loadout.map(q).join(', ')}],`);
  return `// Generated by tools/content/character-manifests.mjs from content/characters/*.json. Do not edit by hand:
// change a manifest and run \`node tools/content/character-manifests.mjs\` (pnpm content:check fails until you do).

/** Each character's thematic default loadout (\`loadout\` in its manifest; docs/CHARACTERS.md, "Thematic loadouts"): weapon ids, the last held. Apart from the looks: only the match reads it. */
export const CHARACTER_LOADOUTS: Readonly<Record<string, readonly string[]>> = {
${rows.join('\n')}
};
`;
}

/** The generated portrait framing table (\`portrait\` in each built manifest; frontend/portraits.ts reads it). */
export function portraitFramingSource(list) {
  const rows = list.filter((m) => !isQueued(m) && m.portrait).map((m) => `  ${q(m.look)}: ${JSON.stringify(tidyPortrait(m.portrait))},`);
  return `// Generated by tools/content/character-manifests.mjs from content/characters/*.json. Do not edit by hand:
// change a manifest (the Character Manager's Portrait tab, applied by tools/content/apply-character-edits.mjs) and run
// \`node tools/content/character-manifests.mjs\` (pnpm content:check fails until you do).
import type { PortraitFraming } from '../../../../tools/content/portrait-framing.mjs';

/** The owner's own Character Select portrait framing by look (\`portrait\` in its manifest; docs/CHARACTERS.md, "Portrait framing"). A look not here is framed automatically. */
export const PORTRAIT_FRAMING: Readonly<Record<string, PortraitFraming>> = {${rows.length ? `\n${rows.join('\n')}\n` : ''}};
`;
}

/**
 * The shipped portraits' index without the pictures captured with another framing than the manifests' now (`stamps`,
 * content/portrait-stamps.json, keeps each one's framing stamp; one without is stale too):
 * { text, stale: [{ look, file }], stamps } (`stamps`: those of the pictures kept). Those looks render live in the menu,
 * with the saved framing, until the next capture puts them back.
 */
export function staleShippedPortraits(indexText, list, stamps = {}) {
  const framed = new Map(list.filter((m) => !isQueued(m) && m.portrait).map((m) => [m.look, m.portrait]));
  const stale = [];
  const kept = {};
  const text = String(indexText).replace(/^ {2}'([^']+)': '([^']+)',\n/gm, (line, look, entry) => {
    if (stamps[look] === framingStamp(framed.get(look) ?? null)) {
      kept[look] = stamps[look];
      return line;
    }
    stale.push({ look, file: entry.split('?')[0] });
    return '';
  });
  return { text, stale, stamps: kept };
}

/** The shipped index and stamps as the repo has them now (null without both: nothing to compare). */
function shippedNow() {
  if (!existsSync(PORTRAIT_INDEX_FILE) || !existsSync(PORTRAIT_STAMPS_FILE)) return null;
  return { index: readFileSync(PORTRAIT_INDEX_FILE, 'utf8'), stamps: JSON.parse(readFileSync(PORTRAIT_STAMPS_FILE, 'utf8')) };
}

/** Problems with the generated looks file (empty when it matches the manifests). */
export function looksProblems(list = readManifests()) {
  const out = [];
  if (!existsSync(LOOKS_FILE) || readFileSync(LOOKS_FILE, 'utf8') !== looksSource(list)) out.push('packages/shared/src/content/characters.generated.ts is out of date with content/characters (run node tools/content/character-manifests.mjs)');
  if (!existsSync(LOADOUT_FILE) || readFileSync(LOADOUT_FILE, 'utf8') !== loadoutSource(list)) out.push('packages/shared/src/content/characterLoadouts.generated.ts is out of date with content/characters (run node tools/content/character-manifests.mjs)');
  if (!existsSync(BLOOD_FILE) || readFileSync(BLOOD_FILE, 'utf8') !== bloodSource(list)) out.push('packages/shared/src/content/characterBlood.generated.ts is out of date with content/characters (run node tools/content/character-manifests.mjs)');
  if (!existsSync(GRIP_FIT_TS) || readFileSync(GRIP_FIT_TS, 'utf8') !== gripFitSource(list)) out.push('packages/shared/src/content/gripFit.generated.ts is out of date with content/grip-fit.json (run node tools/content/character-manifests.mjs)');
  if (!existsSync(PORTRAIT_FRAMING_FILE) || readFileSync(PORTRAIT_FRAMING_FILE, 'utf8') !== portraitFramingSource(list)) out.push('packages/client/src/frontend/portraitFraming.generated.ts is out of date with content/characters (run node tools/content/character-manifests.mjs)');
  const now = shippedNow();
  const stale = now ? staleShippedPortraits(now.index, list, now.stamps).stale : [];
  if (stale.length) out.push(`packages/client/src/frontend/portraitIndex.ts ships portraits captured with another framing than the manifests' (${stale.map((s) => s.look).join(', ')}): run node tools/content/character-manifests.mjs (they render live until the next capture)`);
  return out;
}

/** A queued stub manifest for one entry of content/intake/meshy-queue.json (a character or creature). */
export function stubFromQueue(e) {
  const owned = /^owned/i.test(e.license ?? '');
  return {
    id: e.id,
    kind: e.kind,
    use: e.use,
    status: 'queued',
    name: e.name,
    ...(e.note ? { notes: e.note } : {}),
    source: {
      license: owned ? 'owned' : 'CC0',
      url: e.url ?? null,
      ...(owned ? {} : { community: { model: e.name } }),
    },
  };
}

/** Manifest JSON as the repo keeps it (points on one line). */
export const formatManifest = (m) => `${JSON.stringify(m, null, 2).replace(/\[\s+(-?[\d.e-]+(?:,\s+-?[\d.e-]+)*)\s+\]/g, (_, xs) => `[${xs.split(/,\s+/).join(', ')}]`)}\n`;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const list = readManifests();
  if (process.argv.includes('--stubs')) {
    const ids = process.argv.slice(process.argv.indexOf('--stubs') + 1);
    const queue = JSON.parse(readFileSync(QUEUE_FILE, 'utf8')).queue.filter((e) => KINDS.has(e.kind) && (!ids.length || ids.includes(e.id)));
    let made = 0;
    for (const e of queue) {
      if (list.some((m) => m.id === e.id)) continue;
      writeFileSync(join(MANIFEST_DIR, `${e.id}.json`), formatManifest(stubFromQueue(e)));
      made++;
    }
    console.log(`wrote ${made} queued stub manifests to content/characters (fill in each one's look, body, finish and, for an FBX download, landmarks; then drop its "status")`);
  } else if (process.argv.includes('--check')) {
    const p = looksProblems(list);
    for (const x of p) console.error(`ERROR ${x}`);
    if (p.length) process.exit(1);
    console.log(`checked ${list.length} character manifests and their looks`);
  } else {
    writeFileSync(LOOKS_FILE, looksSource(list));
    writeFileSync(BLOOD_FILE, bloodSource(list));
    writeFileSync(LOADOUT_FILE, loadoutSource(list));
    writeFileSync(GRIP_FIT_TS, gripFitSource(list));
    writeFileSync(PORTRAIT_FRAMING_FILE, portraitFramingSource(list));
    // A framing saved since the last capture: that look's shipped picture is set aside, so the menu shows the saved
    // framing (rendered live) at once instead of the old picture.
    const now = shippedNow();
    const { text, stale, stamps } = now ? staleShippedPortraits(now.index, list, now.stamps) : { stale: [] };
    if (stale.length) {
      writeFileSync(PORTRAIT_INDEX_FILE, text);
      writeFileSync(PORTRAIT_STAMPS_FILE, stampsText(stamps));
      for (const s of stale) rmSync(join(PORTRAITS_DIR, s.file), { force: true });
      console.log(`set aside ${stale.length} shipped portrait(s) captured with an older framing (${stale.map((s) => s.look).join(', ')}): rendered live until the next capture (the Capture portraits workflow, or node tools/content/capture-portraits.mjs <url> ${stale.map((s) => s.look).join(' ')})`);
    }
    console.log(`wrote the looks of ${list.filter((m) => !isQueued(m)).length} characters to packages/shared/src/content/characters.generated.ts`);
  }
}
