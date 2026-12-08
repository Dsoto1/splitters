const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/characterPortraitTab-Df02oLkx.js","assets/index-ooCRoUEi.js","assets/babylon-ovio-Tqh.js","assets/vendor-BdnktCrm.js","assets/vendor-BHvGX0dx.css","assets/index-Cd7OnNhM.css"])))=>i.map(i=>d[i]);
import { S as Scene, C as Color4, V as Vector3, H as HemisphericLight, D as DirectionalLight, a as CreateGround, b as StandardMaterial, c as Color3, _ as __vitePreload } from "./babylon-ovio-Tqh.js";
import { A as ArcRotateCamera } from "./arcRotateCamera-DFjfE_gP.js";
import "./groundBuilder-Dx20EJnR.js";
import { aQ as tidyPortrait, kd as portraitProblems, ex as NAME_THEME_INFO, ke as characterSections, kf as CHARACTER_GROUPS, kg as EXPERIMENTAL_SECTION, kh as CHARACTER_COLLECTIONS, ki as CHARACTER_BRANCHES, b2 as RETIRED_LOOKS, aO as samePortrait, a as CharacterLibrary, kj as seesInDarkByTheme, B as BODY_SIZES, P as PLAYER, b as CharacterAnimator, a0 as SHIPPED_PORTRAITS, M as ModelLibrary } from "./index-ooCRoUEi.js";
import { B as BLOOD_KINDS } from "./blood-BC7ILvJ9.js";
import { g as getWeapon } from "./weaponTable-qFRFmUA6.js";
import "./easing-Dsf7GgLT.js";
import "./vendor-BdnktCrm.js";
const CHANGE_SET_FORMAT = "tiletrigger.character-edits";
const CHANGE_SET_VERSION = 1;
const SEES_IN_DARK = ["auto", "yes", "no"];
const TEXT_LIMITS = { name: 24, variant: 20, note: 1e3, bio: 200 };
const EDIT_KEYS = ["name", "group", "branch", "size", "blood", "voice", "nameTheme", "seesInDark", "bio", "movement", "variant", "variantOf", "portrait", "remove", "note", "was"];
const SIZES = ["small", "standard", "large"];
const MOVEMENTS = ["walker", "floater", "glider"];
const MOVEMENT_LABELS = { walker: "Walker (walks on its legs)", floater: "Floater (hovers clear of the ground)", glider: "Glider (rolls or glides on what it has)" };
const movementOf = (locomotion2) => locomotion2 === "hover" ? "floater" : locomotion2 === "roll" ? "glider" : "walker";
const VOICES = ["auto", "man", "woman", "deep", "high", "child", "elder", "robot", "creature", "spirit", "silent"];
const VOICE_LABELS = { auto: "By its body", man: "Man", woman: "Woman", deep: "Deep", high: "High", child: "Child", elder: "Elder", robot: "Robot", creature: "Creature", spirit: "Spirit (ghostly)", silent: "Silent" };
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const LOOK = /^core\.[a-z0-9_]+$/;
const CONTROL = /[\u0000-\u001f\u007f]/;
function botNames(text) {
  const out = /* @__PURE__ */ new Set();
  const general = text.match(/export const BOT_NAMES[^=]*=\s*\[([\s\S]*?)\];/)?.[1] ?? "";
  for (const m of general.matchAll(/'((?:[^'\\]|\\.)*)'/g)) out.add(m[1].replace(/\\'/g, "'"));
  for (const m of text.matchAll(/names:\s*list\(`([^`]*)`\)/g)) for (const n of m[1].split(",").map((x) => x.trim()).filter(Boolean)) out.add(n);
  return out;
}
function isEmptyEdit(e) {
  if (!isObj(e)) return true;
  return !EDIT_KEYS.some((k) => k !== "was" && e[k] !== void 0 && !(k === "note" && !String(e[k]).trim()));
}
function buildChangeSet(edits, { created = (/* @__PURE__ */ new Date()).toISOString(), from = "Character Manager", rows = {} } = {}) {
  const characters = {};
  for (const id2 of Object.keys(edits).sort()) {
    const e = edits[id2];
    if (isEmptyEdit(e)) continue;
    const out = {};
    for (const k of EDIT_KEYS) {
      if (e[k] === void 0) continue;
      if (k === "note" && !String(e[k]).trim()) continue;
      out[k] = k === "portrait" && isObj(e[k]) && !portraitProblems(e[k]).length ? tidyPortrait(e[k]) : e[k];
    }
    characters[id2] = out;
  }
  const r = Object.fromEntries(Object.keys(rows).sort().filter((s) => Array.isArray(rows[s]) && rows[s].length).map((s) => [s, rows[s]]));
  return { format: CHANGE_SET_FORMAT, version: CHANGE_SET_VERSION, created, from, characters, ...Object.keys(r).length ? { rows: r } : {} };
}
function editedInfo(info, e) {
  const out = { ...info, removed: null };
  if (!isObj(e)) return out;
  if (typeof e.name === "string" && e.name.trim()) out.name = e.name.trim();
  if (e.group !== void 0) out.group = e.group;
  if (e.branch !== void 0) out.branch = e.branch;
  if (out.group !== "soldiers") out.branch = null;
  if (e.size !== void 0) out.size = e.size;
  if (e.blood !== void 0) out.blood = e.blood;
  if (e.voice !== void 0) out.voice = e.voice === "auto" ? null : e.voice;
  if (e.nameTheme !== void 0) out.nameTheme = e.nameTheme === "auto" ? null : e.nameTheme;
  if (e.seesInDark !== void 0) out.seesInDark = e.seesInDark === "auto" ? null : e.seesInDark === "yes";
  if (typeof e.bio === "string" && e.bio.trim()) out.bio = e.bio.trim().replace(/\s+/g, " ");
  if (e.movement !== void 0) out.movement = e.movement;
  if (e.variant !== void 0) out.variant = e.variant === null ? null : String(e.variant).trim();
  if (e.variantOf !== void 0) out.variantOf = e.variantOf;
  if (e.portrait !== void 0) out.portrait = isObj(e.portrait) ? tidyPortrait(e.portrait) : null;
  if (isObj(e.remove)) out.removed = e.remove.replacement ?? null;
  return out;
}
function rowOf(c) {
  if (c.removed || c.variantOf || c.npcOnly || !c.playable) return null;
  return c.collection ?? (c.tier === "experimental" ? "experimental" : c.group);
}
function validateChangeSet(cs, ctx) {
  const problems = [];
  const warnings = [];
  if (!isObj(cs)) return { problems: ["not a change set (a JSON object)"], warnings };
  if (cs.format !== CHANGE_SET_FORMAT) problems.push(`format: "${CHANGE_SET_FORMAT}" (the Character Manager's file)`);
  if (cs.version !== CHANGE_SET_VERSION) problems.push(typeof cs.version === "number" && cs.version > CHANGE_SET_VERSION ? `version ${cs.version} is newer than this tool reads (${CHANGE_SET_VERSION}): update the repo first` : `version: ${CHANGE_SET_VERSION}`);
  if (!isObj(cs.characters)) problems.push('characters: { "<look id>": { ... } }');
  if (cs.rows !== void 0 && !isObj(cs.rows)) problems.push('rows: { "<row id>": ["<look id>", ...] }');
  if (problems.length) return { problems, warnings };
  const edits = cs.characters;
  const final = /* @__PURE__ */ new Map();
  for (const [id2, info] of ctx.characters) final.set(id2, editedInfo(info, edits[id2]));
  const label = (id2) => `${id2} (${ctx.characters.get(id2)?.name ?? "?"})`;
  for (const [id2, e] of Object.entries(edits)) {
    const at = `characters.${id2}`;
    const was = ctx.characters.get(id2);
    if (!was) {
      problems.push(`${at}: no such character`);
      continue;
    }
    if (!isObj(e)) {
      problems.push(`${at}: an object`);
      continue;
    }
    for (const k of Object.keys(e)) if (!EDIT_KEYS.includes(k)) problems.push(`${at}.${k}: unknown (${EDIT_KEYS.join(", ")})`);
    const c = final.get(id2);
    if (e.name !== void 0) {
      const n = typeof e.name === "string" ? e.name.trim() : "";
      if (!n || n.length > TEXT_LIMITS.name || CONTROL.test(n)) problems.push(`${at}.name: 1-${TEXT_LIMITS.name} characters`);
      else if (n.toLowerCase() !== was.name.toLowerCase()) {
        const other = [...final].find(([o, x]) => o !== id2 && !x.removed && x.name.toLowerCase() === n.toLowerCase());
        if (other) problems.push(`${at}.name: "${n}" is ${label(other[0])}'s name`);
        const r = ctx.reserved.get(n.toLowerCase());
        if (r) problems.push(`${at}.name: "${n}" is ${r}`);
      }
    }
    if (e.group !== void 0 && !ctx.groups.includes(e.group)) problems.push(`${at}.group: one of ${ctx.groups.join(", ")}`);
    if (e.branch !== void 0 && e.branch !== null && !(e.branch in ctx.branches)) problems.push(`${at}.branch: ${Object.keys(ctx.branches).join(" or ")}`);
    if (!c.removed && c.playable) {
      const wants = Object.entries(ctx.branches).filter(([, g]) => g === c.group).map(([b]) => b);
      if (wants.length && !wants.includes(c.branch)) problems.push(`${at}: ${c.group} needs a branch (${wants.join(" or ")})`);
    }
    if (e.size !== void 0 && !SIZES.includes(e.size)) problems.push(`${at}.size: ${SIZES.join(", ")}`);
    if (e.blood !== void 0 && !ctx.bloods.includes(e.blood)) problems.push(`${at}.blood: one of ${ctx.bloods.join(", ")}`);
    if (e.voice !== void 0 && !VOICES.includes(e.voice)) problems.push(`${at}.voice: one of ${VOICES.join(", ")}`);
    if (e.nameTheme !== void 0 && e.nameTheme !== "auto" && !(ctx.nameThemes ?? []).includes(e.nameTheme)) problems.push(`${at}.nameTheme: one of auto, ${(ctx.nameThemes ?? []).join(", ")}`);
    if (e.seesInDark !== void 0 && !SEES_IN_DARK.includes(e.seesInDark)) problems.push(`${at}.seesInDark: one of ${SEES_IN_DARK.join(", ")}`);
    if (e.bio !== void 0 && (typeof e.bio !== "string" || !e.bio.trim() || e.bio.trim().length > TEXT_LIMITS.bio || CONTROL.test(e.bio.replace(/\s/g, " ")))) problems.push(`${at}.bio: 1-${TEXT_LIMITS.bio} characters`);
    if (e.movement !== void 0 && !MOVEMENTS.includes(e.movement)) problems.push(`${at}.movement: ${MOVEMENTS.join(", ")}`);
    if (e.variant !== void 0 && e.variant !== null && (typeof e.variant !== "string" || !e.variant.trim() || e.variant.trim().length > TEXT_LIMITS.variant || CONTROL.test(e.variant))) problems.push(`${at}.variant: a label of 1-${TEXT_LIMITS.variant} characters, or null (none)`);
    if (e.variantOf !== void 0 && e.variantOf !== null && (typeof e.variantOf !== "string" || !LOOK.test(e.variantOf))) problems.push(`${at}.variantOf: a base look (core.<name>), or null`);
    if (e.portrait !== void 0 && e.portrait !== null) problems.push(...portraitProblems(e.portrait, `${at}.portrait`));
    if (e.note !== void 0 && (typeof e.note !== "string" || e.note.length > TEXT_LIMITS.note)) problems.push(`${at}.note: text, at most ${TEXT_LIMITS.note} characters`);
    if (e.remove !== void 0) {
      const rep = isObj(e.remove) ? e.remove.replacement : void 0;
      const r = typeof rep === "string" ? final.get(rep) : void 0;
      if (!r) problems.push(`${at}.remove: { "replacement": "<a current look>" } (who saved picks, setups and maps play instead)`);
      else if (rep === id2 || r.removed || r.variantOf || r.npcOnly || !r.playable) problems.push(`${at}.remove.replacement: ${label(rep)} is not a character on the roster${r.removed ? " (it is removed too)" : ""}`);
    }
  }
  for (const [id2, c] of final) {
    if (c.removed) continue;
    const touched = id2 in edits || c.variantOf && c.variantOf in edits;
    if (!touched) continue;
    if (c.variantOf) {
      const base = final.get(c.variantOf);
      if (!c.variant) problems.push(`${label(id2)}: a variant needs its own label (variant)`);
      if (!base || base.removed) problems.push(`${label(id2)}: variantOf ${c.variantOf} is no current character${base?.removed ? " (it is removed)" : ""}`);
      else if (base.variantOf) problems.push(`${label(id2)}: ${label(c.variantOf)} is itself a variant (name its base)`);
      else if (base.variant === null || base.variant === void 0) problems.push(`${label(id2)}: its base ${label(c.variantOf)} needs a variant label of its own`);
      else if (["group", "collection", "tier"].some((k) => (base[k] ?? null) !== (c[k] ?? null))) problems.push(`${label(id2)}: a variant keeps its base's row (${base.group})`);
      if (c.npcOnly || !c.playable) problems.push(`${label(id2)}: a MapMaker-only or NPC-only body can't be a variant`);
    }
  }
  for (const [id2, c] of final) {
    const kids = [...final].filter(([, x]) => !x.removed && x.variantOf === id2);
    if (!kids.length || !(id2 in edits || kids.some(([k]) => k in edits))) continue;
    if (c.removed) problems.push(`${label(id2)}: removed, but ${kids.map(([k]) => label(k)).join(", ")} ${kids.length === 1 ? "is a variant" : "are variants"} of it (remove or move them too)`);
    else if (c.variant === null || c.variant === void 0) problems.push(`${label(id2)}: has variants (${kids.map(([k]) => label(k)).join(", ")}), so it keeps a variant label`);
  }
  for (const [sec, list] of Object.entries(cs.rows ?? {})) {
    const at = `rows.${sec}`;
    if (!ctx.rows.includes(sec)) {
      problems.push(`${at}: no such row (${ctx.rows.join(", ")})`);
      continue;
    }
    if (!Array.isArray(list) || !list.every((x) => typeof x === "string")) {
      problems.push(`${at}: a list of look ids`);
      continue;
    }
    if (new Set(list).size !== list.length) problems.push(`${at}: a look listed twice`);
    for (const id2 of list) {
      const c = final.get(id2);
      if (!c) problems.push(`${at}: ${id2} is no character`);
      else if (rowOf(c) !== sec) problems.push(`${at}: ${label(id2)} is not in this row${c.removed ? " (it is removed)" : rowOf(c) ? ` (it is in ${rowOf(c)})` : ""}`);
    }
    const missing = [...final].filter(([id2, c]) => rowOf(c) === sec && !list.includes(id2)).map(([id2]) => label(id2));
    if (missing.length) warnings.push(`${at}: ${missing.join(", ")} not in the list: they go at the row's end`);
  }
  return { problems, warnings };
}
const id$3E = "meshy_abe";
const kind$3E = "character";
const use$3E = "player";
const order$3E = 70;
const name$3E = "Abraham Lincoln";
const look$3E = "core.abe";
const group$3E = "historical";
const blood$3E = "red";
const loadout$z = ["core.revolver", "core.lever_action"];
const nameTheme$3E = "myth";
const bio$3E = "Four score and seven rounds ago. Has never told a lie about a headshot.";
const body$3E = "male";
const size$1f = "large";
const portrait$3E = { "yaw": 10.8, "pitch": -15.4, "distance": 1.259, "offset": [-6e-3, -0.046, 0], "pose": "idle" };
const notes$3E = `New model 2026-11-26 (owner's 11-26 batch: replaced in place, id, name and place kept). Honest Abe's model until 2026-11-26 (a Meshy Community CC0 model "Abraham Lincoln with All Animations") no longer ships (retired characters are removed, owner 2026-11-26). Drive intake of 2026-11-26 ("AbeLincolnRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$3E = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_AbeLincolnRigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$3E = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3E = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_0 = {
  id: id$3E,
  kind: kind$3E,
  use: use$3E,
  order: order$3E,
  name: name$3E,
  look: look$3E,
  group: group$3E,
  blood: blood$3E,
  loadout: loadout$z,
  nameTheme: nameTheme$3E,
  bio: bio$3E,
  body: body$3E,
  size: size$1f,
  portrait: portrait$3E,
  notes: notes$3E,
  source: source$3E,
  finish: finish$3E,
  fixes: fixes$3E
};
const id$3D = "meshy_abnormalalien";
const kind$3D = "character";
const use$3D = "player";
const order$3D = 286;
const name$3D = "Zorp Gleebix";
const look$3D = "core.abnormalalien";
const group$3D = "space";
const blood$3D = "green";
const loadout$y = ["core.laser_blaster"];
const nameTheme$3D = "alien";
const bio$3D = "Came to study humans. Stayed for the shooting.";
const body$3D = "male";
const portrait$3D = { "yaw": 6, "pitch": -5.5, "distance": 1.267, "offset": [0, -0.085, 0], "pose": "idle" };
const notes$3D = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("Abnormal Alien Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$3D = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Abnormal_Alien_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$3D = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3D = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_1 = {
  id: id$3D,
  kind: kind$3D,
  use: use$3D,
  order: order$3D,
  name: name$3D,
  look: look$3D,
  group: group$3D,
  blood: blood$3D,
  loadout: loadout$y,
  nameTheme: nameTheme$3D,
  bio: bio$3D,
  body: body$3D,
  portrait: portrait$3D,
  notes: notes$3D,
  source: source$3D,
  finish: finish$3D,
  fixes: fixes$3D
};
const id$3C = "meshy_abyssalhunter";
const kind$3C = "character";
const use$3C = "player";
const order$3C = 155;
const name$3C = "Dredge Marrow";
const look$3C = "core.abyssalhunter";
const group$3C = "legends";
const blood$3C = "spirit";
const nameTheme$3C = "spooky";
const bio$3C = "Came up from the deep with a grudge and a long gun.";
const body$3C = "male";
const size$1e = "large";
const portrait$3C = { "yaw": 9.2, "pitch": -7.9, "distance": 0.84, "offset": [4e-3, -0.075, 0], "pose": "idle" };
const notes$3C = `Drive intake of 2026-11-21/22 ("AbyssalHunterRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Abyssal Hunter" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$3C = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_AbyssalHunterRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$3C = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3C = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_2 = {
  id: id$3C,
  kind: kind$3C,
  use: use$3C,
  order: order$3C,
  name: name$3C,
  look: look$3C,
  group: group$3C,
  blood: blood$3C,
  nameTheme: nameTheme$3C,
  bio: bio$3C,
  body: body$3C,
  size: size$1e,
  portrait: portrait$3C,
  notes: notes$3C,
  source: source$3C,
  finish: finish$3C,
  fixes: fixes$3C
};
const id$3B = "meshy_acesquirrel";
const kind$3B = "character";
const use$3B = "player";
const order$3B = 160;
const name$3B = "Rocket Nutley";
const sortAs$a = "02 Rocket Nutley";
const look$3B = "core.acesquirrel";
const group$3B = "animals";
const blood$3B = "red";
const nameTheme$3B = "critter";
const bio$3B = "Flew forty missions on acorns alone.";
const body$3B = "male";
const size$1d = "small";
const portrait$3B = { "yaw": 14.6, "pitch": -11.5, "distance": 1.451, "offset": [-2e-3, -0.173, -3e-3], "pose": "idle" };
const notes$3B = `Drive intake of 2026-11-21/22 ("ace pilot squirrel 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Ace Squirrel" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$3B = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_ace_pilot_squirrel_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$3B = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3B = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_3 = {
  id: id$3B,
  kind: kind$3B,
  use: use$3B,
  order: order$3B,
  name: name$3B,
  sortAs: sortAs$a,
  look: look$3B,
  group: group$3B,
  blood: blood$3B,
  nameTheme: nameTheme$3B,
  bio: bio$3B,
  body: body$3B,
  size: size$1d,
  portrait: portrait$3B,
  notes: notes$3B,
  source: source$3B,
  finish: finish$3B,
  fixes: fixes$3B
};
const id$3A = "meshy_afropi";
const kind$3A = "character";
const use$3A = "player";
const order$3A = 88;
const name$3A = "Cleo Groovestone";
const look$3A = "core.afropi";
const group$3A = "folk";
const blood$3A = "red";
const nameTheme$3A = "gangster";
const bio$3A = "Private eye, public afro. Cracks the case before the record ends.";
const body$3A = "female";
const portrait$3A = { "yaw": 14, "pitch": -5.7, "distance": 1.162, "offset": [-0.012, -0.083, 2e-3], "pose": "idle" };
const notes$3A = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("afro pi rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22). Takes Coffee Brown's place in the row (2026-11-26, owner).`;
const source$3A = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_afro_pi_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$3A = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3A = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_4 = {
  id: id$3A,
  kind: kind$3A,
  use: use$3A,
  order: order$3A,
  name: name$3A,
  look: look$3A,
  group: group$3A,
  blood: blood$3A,
  nameTheme: nameTheme$3A,
  bio: bio$3A,
  body: body$3A,
  portrait: portrait$3A,
  notes: notes$3A,
  source: source$3A,
  finish: finish$3A,
  fixes: fixes$3A
};
const id$3z = "meshy_alien";
const kind$3z = "character";
const use$3z = "player+npc";
const order$3z = 10;
const name$3z = "The Visitor";
const look$3z = "core.visitor";
const group$3z = "space";
const blood$3z = "green";
const loadout$x = ["core.laser_blaster"];
const nameTheme$3z = "alien";
const bio$3z = "Came a very long way to study human culture. Stayed for the deathmatches.";
const body$3z = "male";
const size$1c = "small";
const portrait$3z = { "yaw": 7, "pitch": -10, "distance": 1.457, "offset": [0, -0.07, 0], "pose": "idle" };
const notes$3z = `New model 2026-11-26 (owner: the classic grey alien is The Visitor's replacement; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "T Pose Alien") no longer ships. Drive intake of 2026-11-26 ("Classic Grey Alien Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$3z = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Classic_Grey_Alien_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$3z = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3z = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_5 = {
  id: id$3z,
  kind: kind$3z,
  use: use$3z,
  order: order$3z,
  name: name$3z,
  look: look$3z,
  group: group$3z,
  blood: blood$3z,
  loadout: loadout$x,
  nameTheme: nameTheme$3z,
  bio: bio$3z,
  body: body$3z,
  size: size$1c,
  portrait: portrait$3z,
  notes: notes$3z,
  source: source$3z,
  finish: finish$3z,
  fixes: fixes$3z
};
const id$3y = "meshy_ankhmummy";
const kind$3y = "character";
const use$3y = "player";
const order$3y = 231;
const name$3y = "Nebka the Unwrapped";
const look$3y = "core.ankhmummy";
const group$3y = "horror";
const blood$3y = "bone";
const nameTheme$3y = "undead";
const bio$3y = "Three thousand years in a box and still the first one up.";
const body$3y = "male";
const portrait$3y = { "yaw": 1, "pitch": -12, "distance": 1.594, "offset": [3e-3, -0.038, 0], "pose": "idle" };
const notes$3y = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("Ancient Ankh Mummy", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$3y = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_Ancient_Ankh_Mummy_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$3y = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3y = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_6 = {
  id: id$3y,
  kind: kind$3y,
  use: use$3y,
  order: order$3y,
  name: name$3y,
  look: look$3y,
  group: group$3y,
  blood: blood$3y,
  nameTheme: nameTheme$3y,
  bio: bio$3y,
  body: body$3y,
  portrait: portrait$3y,
  notes: notes$3y,
  source: source$3y,
  finish: finish$3y,
  fixes: fixes$3y
};
const id$3x = "meshy_anubis";
const kind$3x = "character";
const use$3x = "player";
const order$3x = 39;
const name$3x = "Anoobys";
const look$3x = "core.anubis";
const group$3x = "horror";
const blood$3x = "red";
const nameTheme$3x = "myth";
const bio$3x = "Weighs every heart in the arena. Most come up light.";
const body$3x = "male";
const size$1b = "large";
const portrait$3x = { "yaw": -1, "pitch": -6.5, "distance": 1.442, "offset": [0, -0.098, 0], "pose": "idle" };
const notes$3x = `Anoobys's model since 2026-11-25 (owner: a replacement model; id, name and place kept; was "An ancient Egyptian Anubis", Meshy Community CC0, built 2026-10-29). Built from the Drive download "AnubisSentinelRigged" (rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22). Moved to horror (2026-11-26, owner).`;
const source$3x = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_AnubisSentinelRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$3x = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3x = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_7 = {
  id: id$3x,
  kind: kind$3x,
  use: use$3x,
  order: order$3x,
  name: name$3x,
  look: look$3x,
  group: group$3x,
  blood: blood$3x,
  nameTheme: nameTheme$3x,
  bio: bio$3x,
  body: body$3x,
  size: size$1b,
  portrait: portrait$3x,
  notes: notes$3x,
  source: source$3x,
  finish: finish$3x,
  fixes: fixes$3x
};
const id$3w = "meshy_apexscrapper";
const kind$3w = "character";
const use$3w = "player";
const order$3w = 309;
const name$3w = "Vex Scrapjaw";
const look$3w = "core.apexscrapper";
const group$3w = "space";
const blood$3w = "oil";
const nameTheme$3w = "robot";
const seesInDark = true;
const bio$3w = "A salvage-built bounty bot. Collects bounties, scrap and the occasional grudge, in that order.";
const body$3w = "male";
const portrait$3w = { "yaw": 14.6, "pitch": -4, "distance": 1.331, "offset": [0, -0.02, 0], "pose": "idle" };
const notes$3w = `New 2026-11-30 as Vex Scrapjaw (the download's label: "Apex Scrapper"; a made-up name, per the naming rule) (owner's character round (e), T-pose folder, 2026-11-28 15:28-15:53 UTC). Drive intake ("Apex Scrapper Bounty Hunter", as the owner named it; Drive 1a1qVWOd5eStW9jAnud3Rj_MbqGOa-JFo; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). In subfolder Meshy_AI_assets_20261128_152858 as \`Meshy_AI_Meshy_Merged_Animations.glb\` (one name for all: saved by its Drive id). Rebuilt 2026-12-01 from the owner's re-rig in Meshy (owner, 2026-12-01: the right leg's rig joints were wrong; the old rig's right ankle joint sat about 5 cm behind the drawn ankle): Drive 1vlmqVYmNb6F7wfomltkGWnlW95mbkus3, \`Meshy_AI_Apex_Scrapper_Bounty_Hunter_15K_20261201_animated_mixamo_All_animation.glb\` (55 MB, fetched by its direct download link); both ankle joints now sit within about 2 cm of their shins' centres, the right as the left (it was 5-6 cm behind). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$3w = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-12-01", "url": null, "file": "^Meshy_AI_Apex_Scrapper_Bounty_Hunter_15K_20261201_animated_mixamo_All_animation\\.glb$" };
const finish$3w = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3w = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_8 = {
  id: id$3w,
  kind: kind$3w,
  use: use$3w,
  order: order$3w,
  name: name$3w,
  look: look$3w,
  group: group$3w,
  blood: blood$3w,
  nameTheme: nameTheme$3w,
  seesInDark,
  bio: bio$3w,
  body: body$3w,
  portrait: portrait$3w,
  notes: notes$3w,
  source: source$3w,
  finish: finish$3w,
  fixes: fixes$3w
};
const id$3v = "meshy_astronaut";
const kind$3v = "character";
const use$3v = "player";
const order$3v = 114;
const name$3v = "Spacewalker";
const look$3v = "core.astronaut";
const group$3v = "space";
const blood$3v = "red";
const loadout$w = ["core.laser_rifle"];
const nameTheme$3v = "soldier";
const bio$3v = "Six hours outside the airlock without a scratch. Six seconds down here and somebody's shooting.";
const body$3v = "male";
const portrait$3v = { "yaw": 14.6, "pitch": -2, "distance": 1.428, "offset": [0, -0.03, 0], "pose": "idle" };
const notes$3v = `New model 2026-11-26 (owner: the two astronaut uploads replace the three astronauts; the classic one is Spacewalker's; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "Astronaut") no longer ships. Drive intake of 2026-11-26 ("Classic Astronaut Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$3v = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Classic_Astronaut_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$3v = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3v = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_9 = {
  id: id$3v,
  kind: kind$3v,
  use: use$3v,
  order: order$3v,
  name: name$3v,
  look: look$3v,
  group: group$3v,
  blood: blood$3v,
  loadout: loadout$w,
  nameTheme: nameTheme$3v,
  bio: bio$3v,
  body: body$3v,
  portrait: portrait$3v,
  notes: notes$3v,
  source: source$3v,
  finish: finish$3v,
  fixes: fixes$3v
};
const id$3u = "meshy_axolotl";
const kind$3u = "character";
const use$3u = "player";
const order$3u = 162;
const name$3u = "Axel Gainz";
const look$3u = "core.axolotl";
const group$3u = "animals";
const blood$3u = "red";
const nameTheme$3u = "frog";
const bio$3u = "Never skips leg day. Regrows them anyway.";
const body$3u = "male";
const size$1a = "small";
const portrait$3u = { "yaw": 16.4, "pitch": 3.7, "distance": 1.386, "offset": [-7e-3, -0.223, 3e-3], "pose": "idle" };
const notes$3u = `Drive intake of 2026-11-21/22 ("axolotl gym bro rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Gym Bro Axolotl" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$3u = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-21", "url": null, "file": "^Meshy_AI_axolotl_gym_bro_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$3u = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3u = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_10 = {
  id: id$3u,
  kind: kind$3u,
  use: use$3u,
  order: order$3u,
  name: name$3u,
  look: look$3u,
  group: group$3u,
  blood: blood$3u,
  nameTheme: nameTheme$3u,
  bio: bio$3u,
  body: body$3u,
  size: size$1a,
  portrait: portrait$3u,
  notes: notes$3u,
  source: source$3u,
  finish: finish$3u,
  fixes: fixes$3u
};
const id$3t = "meshy_aztecjaguar";
const kind$3t = "character";
const use$3t = "player";
const order$3t = 208;
const name$3t = "Balam Nightclaw";
const look$3t = "core.aztecjaguar";
const group$3t = "historical";
const blood$3t = "red";
const loadout$v = ["core.spear"];
const nameTheme$3t = "myth";
const bio$3t = "Hunts by night in the old temples, and the night is long.";
const body$3t = "male";
const size$19 = "large";
const portrait$3t = { "yaw": 16, "pitch": -3.3, "distance": 1.001, "offset": [-6e-3, -0.146, 7e-3], "pose": "idle" };
const notes$3t = `Drive intake of 2026-11-25 ("AztecJaguarRemesh15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$3t = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_AztecJaguarRemesh15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$3t = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3t = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_11 = {
  id: id$3t,
  kind: kind$3t,
  use: use$3t,
  order: order$3t,
  name: name$3t,
  look: look$3t,
  group: group$3t,
  blood: blood$3t,
  loadout: loadout$v,
  nameTheme: nameTheme$3t,
  bio: bio$3t,
  body: body$3t,
  size: size$19,
  portrait: portrait$3t,
  notes: notes$3t,
  source: source$3t,
  finish: finish$3t,
  fixes: fixes$3t
};
const id$3s = "meshy_azuresentinel";
const kind$3s = "character";
const use$3s = "player";
const order$3s = 146;
const name$3s = "Azure Sentinel";
const look$3s = "core.azuresentinel";
const group$3s = "soldiers";
const branch$b = "agency";
const blood$3s = "red";
const nameTheme$3s = "soldier";
const bio$3s = "Breathes through a filter, sees through blue lenses, never takes the mask off.";
const body$3s = "male";
const portrait$3s = { "yaw": 8.8, "pitch": -6.5, "distance": 1.289, "offset": [-7e-3, -0.014, -1e-3], "pose": "idle" };
const notes$3s = `New model 2026-11-27 (owner's character round (d), 2026-11-27/28: replaced in place, id, name, row and stats kept). Drive intake ("Meshy Merged Animations", as Meshy names the download; Drive 1qEXqlZWeLm3uYdjeOg5zvbw3VXQiXO4D, uploaded 2026-11-27, saved here as Meshy_AI_Meshy_Merged_Animations_<Drive id>.glb since all eleven share one name; matched to this character from a contact sheet beside its old model; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"). The model before it (Meshy Community CC0) no longer ships.`;
const source$3s = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-27", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1qEXqlZWeLm3uYdjeOg5zvbw3VXQiXO4D\\.glb$" };
const finish$3s = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3s = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_12 = {
  id: id$3s,
  kind: kind$3s,
  use: use$3s,
  order: order$3s,
  name: name$3s,
  look: look$3s,
  group: group$3s,
  branch: branch$b,
  blood: blood$3s,
  nameTheme: nameTheme$3s,
  bio: bio$3s,
  body: body$3s,
  portrait: portrait$3s,
  notes: notes$3s,
  source: source$3s,
  finish: finish$3s,
  fixes: fixes$3s
};
const id$3r = "meshy_baboon";
const kind$3r = "character";
const use$3r = "player";
const order$3r = 197;
const name$3r = "Rufus Baboom";
const sortAs$9 = "04 Rufus Boomtown";
const size$18 = "small";
const look$3r = "core.baboon";
const group$3r = "animals";
const blood$3r = "red";
const nameTheme$3r = "monkey";
const bio$3r = "Runs the troop, the loudest one in any room, and the last one standing.";
const body$3r = "male";
const portrait$3r = { "yaw": 14.6, "pitch": -11, "distance": 1.428, "offset": [-0.015, -0.064, 2e-3], "pose": "idle" };
const notes$3r = `Drive intake of 2026-11-22, third batch ("baboon 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations").`;
const source$3r = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_baboon_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$3r = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3r = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_13 = {
  id: id$3r,
  kind: kind$3r,
  use: use$3r,
  order: order$3r,
  name: name$3r,
  sortAs: sortAs$9,
  size: size$18,
  look: look$3r,
  group: group$3r,
  blood: blood$3r,
  nameTheme: nameTheme$3r,
  bio: bio$3r,
  body: body$3r,
  portrait: portrait$3r,
  notes: notes$3r,
  source: source$3r,
  finish: finish$3r,
  fixes: fixes$3r
};
const id$3q = "meshy_badgeragent";
const kind$3q = "character";
const use$3q = "player";
const order$3q = 163;
const name$3q = "Badge Burrows";
const sortAs$8 = "06 Barnaby Burrows";
const size$17 = "small";
const look$3q = "core.badgeragent";
const group$3q = "animals";
const blood$3q = "red";
const nameTheme$3q = "critter";
const bio$3q = "Licensed to dig.";
const body$3q = "male";
const portrait$3q = { "yaw": 14.6, "pitch": -7.5, "distance": 1.986, "offset": [-9e-3, -0.082, 4e-3], "pose": "idle" };
const notes$3q = `Drive intake of 2026-11-21/22 ("badger agent tpose rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Agent Badger" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$3q = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_badger_agent_tpose_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$3q = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3q = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_14 = {
  id: id$3q,
  kind: kind$3q,
  use: use$3q,
  order: order$3q,
  name: name$3q,
  sortAs: sortAs$8,
  size: size$17,
  look: look$3q,
  group: group$3q,
  blood: blood$3q,
  nameTheme: nameTheme$3q,
  bio: bio$3q,
  body: body$3q,
  portrait: portrait$3q,
  notes: notes$3q,
  source: source$3q,
  finish: finish$3q,
  fixes: fixes$3q
};
const id$3p = "meshy_bananaman";
const kind$3p = "character";
const use$3p = "player";
const order$3p = 307;
const name$3p = "George Michael";
const look$3p = "core.bananaman";
const group$3p = "folk";
const blood$3p = "red";
const nameTheme$3p = "townsfolk";
const bio$3p = "Dresses loud, plays loud, and never, ever slips up.";
const body$3p = "male";
const portrait$3p = { "yaw": 0.2, "pitch": -13.2, "distance": 1.551, "offset": [-4e-3, -0.043, 0], "pose": "idle" };
const notes$3p = `New 2026-11-30 as Lenny Peelington (the download's label: "Banana Man"; a made-up name, per the naming rule) (owner's character round (e), T-pose folder, 2026-11-28 15:28-15:53 UTC). Drive intake ("Banana Man", as the owner named it; Drive 1P92OGiIwcKq-wM3wgsDCp1bQBQ3pGkcI; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). In subfolder Meshy_AI_assets_20261128_152858 as \`Meshy_AI_Meshy_Merged_Animations.glb\` (one name for all: saved by its Drive id). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$3p = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-28", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1P92OGiIwcKq-wM3wgsDCp1bQBQ3pGkcI\\.glb$" };
const finish$3p = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3p = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_15 = {
  id: id$3p,
  kind: kind$3p,
  use: use$3p,
  order: order$3p,
  name: name$3p,
  look: look$3p,
  group: group$3p,
  blood: blood$3p,
  nameTheme: nameTheme$3p,
  bio: bio$3p,
  body: body$3p,
  portrait: portrait$3p,
  notes: notes$3p,
  source: source$3p,
  finish: finish$3p,
  fixes: fixes$3p
};
const id$3o = "meshy_bandit";
const kind$3o = "character";
const use$3o = "player";
const order$3o = 37;
const name$3o = "Bandit";
const sortAs$7 = "07 Rascal McGraw";
const look$3o = "core.bandit";
const group$3o = "animals";
const blood$3o = "red";
const nameTheme$3o = "raccoon";
const bio$3o = "Steals your ammo, your cover and, if you blink, your lunch.";
const body$3o = "male";
const size$16 = "small";
const portrait$3o = { "yaw": 14.6, "pitch": -13, "distance": 1.908, "offset": [-4e-3, -0.108, 1e-3], "pose": "idle" };
const notes$3o = `Owner, 2026-11-22: Zero Ringtail's model ("raccoon hacker game ready", built that afternoon as meshy_raccoonhacker) replaces Bandit's ("a raccoon warrior in T-pose", Meshy Community CC0, rigged by Meshy's rigging API, built 2026-10-29); Bandit keeps its name, look ID, roster place and tier, and the separate Zero Ringtail is gone (saved choices and bot sets that named it play this look: RETIRED_LOOKS). Its files are the ones built for Zero Ringtail, renamed (rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations").`;
const source$3o = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_raccoon_hacker_game_ready_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$3o = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3o = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_16 = {
  id: id$3o,
  kind: kind$3o,
  use: use$3o,
  order: order$3o,
  name: name$3o,
  sortAs: sortAs$7,
  look: look$3o,
  group: group$3o,
  blood: blood$3o,
  nameTheme: nameTheme$3o,
  bio: bio$3o,
  body: body$3o,
  size: size$16,
  portrait: portrait$3o,
  notes: notes$3o,
  source: source$3o,
  finish: finish$3o,
  fixes: fixes$3o
};
const id$3n = "meshy_baristaotter";
const kind$3n = "character";
const use$3n = "player";
const order$3n = 213;
const name$3n = "Ottis Crema";
const look$3n = "core.baristaotter";
const group$3n = "animals";
const blood$3n = "red";
const nameTheme$3n = "critter";
const bio$3n = "Pulls a perfect shot, either kind.";
const body$3n = "male";
const size$15 = "small";
const portrait$3n = { "yaw": 5, "pitch": -5, "distance": 1.603, "offset": [-7e-3, -0.08, 0], "pose": "idle" };
const notes$3n = `Drive intake of 2026-11-25 ("espresso barista otter 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$3n = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_espresso_barista_otter_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$3n = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3n = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_17 = {
  id: id$3n,
  kind: kind$3n,
  use: use$3n,
  order: order$3n,
  name: name$3n,
  look: look$3n,
  group: group$3n,
  blood: blood$3n,
  nameTheme: nameTheme$3n,
  bio: bio$3n,
  body: body$3n,
  size: size$15,
  portrait: portrait$3n,
  notes: notes$3n,
  source: source$3n,
  finish: finish$3n,
  fixes: fixes$3n
};
const id$3m = "meshy_barnaby";
const kind$3m = "character";
const use$3m = "player";
const order$3m = 63;
const name$3m = "Barnaby Bruin";
const look$3m = "core.barnaby";
const group$3m = "animals";
const blood$3m = "red";
const nameTheme$3m = "bear";
const bio$3m = "Top hat, red coat, impeccable manners. Apologises before every headshot, and means it.";
const body$3m = "male";
const size$14 = "large";
const portrait$3m = { "yaw": 14.6, "pitch": 3.6, "distance": 1.472, "offset": [0, -0.047, 2e-3], "pose": "idle" };
const notes$3m = `New model 2026-11-26 (owner: Barnaby Bruin's replacement; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "Bear Warrior") no longer ships. Drive intake of 2026-11-26 ("noble royal bear 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$3m = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_noble_royal_bear_15k_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$3m = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3m = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_18 = {
  id: id$3m,
  kind: kind$3m,
  use: use$3m,
  order: order$3m,
  name: name$3m,
  look: look$3m,
  group: group$3m,
  blood: blood$3m,
  nameTheme: nameTheme$3m,
  bio: bio$3m,
  body: body$3m,
  size: size$14,
  portrait: portrait$3m,
  notes: notes$3m,
  source: source$3m,
  finish: finish$3m,
  fixes: fixes$3m
};
const id$3l = "meshy_basaltguardian";
const kind$3l = "character";
const use$3l = "player";
const order$3l = 218;
const name$3l = "Tetl Stonewarden";
const look$3l = "core.basaltguardian";
const group$3l = "legends";
const blood$3l = "stone";
const nameTheme$3l = "myth";
const bio$3l = "Carved to guard the temple steps. Nobody told him when to stop.";
const body$3l = "male";
const size$13 = "large";
const portrait$3l = { "yaw": 13.3, "pitch": -2.4, "distance": 1.315, "offset": [0.01, -0.082, 0], "pose": "idle" };
const notes$3l = `Mesoamerica's (owner, 2026-11-25: "Basalt guardian is for mesoamerica"; docs/STORY_CAMPAIGN.md, "Characters by sector"). Drive intake of 2026-11-25 ("BasaltGuardianRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-25: "all are the owner's own Meshy creations"; standing rule since 2026-11-22).`;
const source$3l = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_BasaltGuardianRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$3l = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3l = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_19 = {
  id: id$3l,
  kind: kind$3l,
  use: use$3l,
  order: order$3l,
  name: name$3l,
  look: look$3l,
  group: group$3l,
  blood: blood$3l,
  nameTheme: nameTheme$3l,
  bio: bio$3l,
  body: body$3l,
  size: size$13,
  portrait: portrait$3l,
  notes: notes$3l,
  source: source$3l,
  finish: finish$3l,
  fixes: fixes$3l
};
const id$3k = "meshy_baseballbot";
const kind$3k = "character";
const use$3k = "player";
const order$3k = 296;
const name$3k = "Slugger Boltsworth";
const look$3k = "core.baseballbot";
const group$3k = "machines";
const blood$3k = "oil";
const nameTheme$3k = "robot";
const bio$3k = "Swings for the fences, then for you. His batting average is mostly headshots.";
const body$3k = "male";
const portrait$3k = { "yaw": 5.5, "pitch": -10, "distance": 1.386, "offset": [0, -0.03, 0], "pose": "idle" };
const notes$3k = `New 2026-11-27 (owner's character round (d): "a biped Baseball Robot (new; the rolling one stays)"; beside the rolling Baseball Robot in Machines). Drive intake ("robotic baseball player 10k", as Meshy names the download; Drive 1v4Dhj7G20f7GBSTmVveecg_PM3Y-0eaR; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$3k = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-27", "url": null, "file": "^Meshy_AI_robotic_baseball_player_10k_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$3k = { "metallic": 0.35, "roughness": 0.45 };
const fixes$3k = { "triangles": 12e3, "headShare": 0.16, "handsShare": 0.1, "lod": 0.6, "feet": true, "skin": { "hinge": ["legs", "arms"] } };
const __vite_glob_0_20 = {
  id: id$3k,
  kind: kind$3k,
  use: use$3k,
  order: order$3k,
  name: name$3k,
  look: look$3k,
  group: group$3k,
  blood: blood$3k,
  nameTheme: nameTheme$3k,
  bio: bio$3k,
  body: body$3k,
  portrait: portrait$3k,
  notes: notes$3k,
  source: source$3k,
  finish: finish$3k,
  fixes: fixes$3k
};
const id$3j = "meshy_bikergirl";
const kind$3j = "character";
const use$3j = "player";
const order$3j = 97;
const name$3j = "Biker Gang Girl";
const look$3j = "core.bikergirl";
const group$3j = "folk";
const blood$3j = "red";
const nameTheme$3j = "gangster";
const bio$3j = "Rides with the pack, shoots with the pack, and never once waited at a red light.";
const body$3j = "female";
const portrait$3j = { "yaw": 2.4, "pitch": -12.7, "distance": 1.365, "offset": [3e-3, -0.039, 0], "pose": "idle" };
const notes$3j = `New model 2026-11-26 (owner's 11-26 batch: replaced in place, id, name and place kept). Biker Gang Girl's model until 2026-11-26 (a Meshy Community CC0 model "Biker Gang Girl") no longer ships (retired characters are removed, owner 2026-11-26). Drive intake of 2026-11-26 ("biker girl rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$3j = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_biker_girl_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$3j = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3j = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_21 = {
  id: id$3j,
  kind: kind$3j,
  use: use$3j,
  order: order$3j,
  name: name$3j,
  look: look$3j,
  group: group$3j,
  blood: blood$3j,
  nameTheme: nameTheme$3j,
  bio: bio$3j,
  body: body$3j,
  portrait: portrait$3j,
  notes: notes$3j,
  source: source$3j,
  finish: finish$3j,
  fixes: fixes$3j
};
const id$3i = "meshy_blobfish";
const kind$3i = "character";
const use$3i = "player";
const order$3i = 212;
const name$3i = "Deuce Droopwell";
const look$3i = "core.blobfish";
const group$3i = "animals";
const blood$3i = "red";
const nameTheme$3i = "critter";
const bio$3i = "The house always wins. He is the house.";
const body$3i = "male";
const portrait$3i = { "yaw": 14.6, "pitch": -12.5, "distance": 1.595, "offset": [-3e-3, -0.039, 5e-3], "pose": "idle" };
const notes$3i = `Drive intake of 2026-11-25 ("vegas dealer blobfish 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$3i = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_vegas_dealer_blobfish_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$3i = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3i = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_22 = {
  id: id$3i,
  kind: kind$3i,
  use: use$3i,
  order: order$3i,
  name: name$3i,
  look: look$3i,
  group: group$3i,
  blood: blood$3i,
  nameTheme: nameTheme$3i,
  bio: bio$3i,
  body: body$3i,
  portrait: portrait$3i,
  notes: notes$3i,
  source: source$3i,
  finish: finish$3i,
  fixes: fixes$3i
};
const id$3h = "meshy_bonejack";
const kind$3h = "character";
const use$3h = "player+npc";
const order$3h = 55;
const name$3h = "Matey Doyle";
const look$3h = "core.bonejack";
const group$3h = "horror";
const blood$3h = "bone";
const nameTheme$3h = "undead";
const bio$3h = "Sailed off the edge of the map and came back lighter.";
const body$3h = "male";
const portrait$3h = { "yaw": 4.5, "pitch": -15.1, "distance": 1.281, "offset": [2e-3, -0.023, 0], "pose": "idle" };
const notes$3h = `New model 2026-11-26 (owner's 11-26 batch: replaced in place, id, name and place kept). Bonejack's model until 2026-11-26 (a Meshy Community CC0 model "The object is a reali") no longer ships (retired characters are removed, owner 2026-11-26). Drive intake of 2026-11-26 ("rigged bonejack", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22). A variant of Dog Tag Doyle since 2026-11-26 (owner: one character with variant looks, like the chimp's; this id kept, so a saved pick plays this look on Dog Tag Doyle's picker).`;
const source$3h = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_rigged_bonejack_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$3h = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3h = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const variant$A = "Pirate";
const variantOf$t = "core.undeadsoldier";
const __vite_glob_0_23 = {
  id: id$3h,
  kind: kind$3h,
  use: use$3h,
  order: order$3h,
  name: name$3h,
  look: look$3h,
  group: group$3h,
  blood: blood$3h,
  nameTheme: nameTheme$3h,
  bio: bio$3h,
  body: body$3h,
  portrait: portrait$3h,
  notes: notes$3h,
  source: source$3h,
  finish: finish$3h,
  fixes: fixes$3h,
  variant: variant$A,
  variantOf: variantOf$t
};
const id$3g = "meshy_bonesworth";
const kind$3g = "character";
const use$3g = "player";
const order$3g = 25;
const name$3g = "Count Bonesworth";
const look$3g = "core.bonesworth";
const group$3g = "horror";
const blood$3g = "bone";
const nameTheme$3g = "spooky";
const bio$3g = "Two hundred years dead and still dressed for dinner.";
const body$3g = "male";
const size$12 = "large";
const portrait$3g = { "yaw": 8.5, "pitch": -16.5, "distance": 1.372, "offset": [0, -0.01, 0], "pose": "idle" };
const notes$3g = `New model 2026-11-26 (owner: "count bonesworth" gets a replacement; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "Dapper Elegant Ghoul") no longer ships. Drive intake of 2026-11-26 ("crypt vampire rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$3g = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_crypt_vampire_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$3g = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3g = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_24 = {
  id: id$3g,
  kind: kind$3g,
  use: use$3g,
  order: order$3g,
  name: name$3g,
  look: look$3g,
  group: group$3g,
  blood: blood$3g,
  nameTheme: nameTheme$3g,
  bio: bio$3g,
  body: body$3g,
  size: size$12,
  portrait: portrait$3g,
  notes: notes$3g,
  source: source$3g,
  finish: finish$3g,
  fixes: fixes$3g
};
const id$3f = "meshy_bossinquisitor";
const kind$3f = "character";
const use$3f = "npc";
const order$3f = 203;
const name$3f = "Inquisitor Vesk Tockley";
const look$3f = "core.bossinquisitor";
const group$3f = "space";
const tier$2 = "experimental";
const blood$3f = "red";
const nameTheme$3f = "alien";
const bio$3f = "Hunts anyone who travels without a permit. Provisional name.";
const body$3f = "male";
const size$11 = "large";
const portrait$3f = { "yaw": 2, "pitch": -4.5, "distance": 1.279, "offset": [0, -0.03, 0], "pose": "idle" };
const notes$3f = `Drive intake of 2026-11-25 ("boss temporal inquisitor 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). A Chrono Crew story boss (owner, 2026-11-25): built but out of play for now (NPC-only, and no NPC role names it, so it is never a player's, a bot's, a random or a Roulette pick); the name is provisional (docs/STORY_CAMPAIGN.md, "Bosses"). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$3f = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_boss_temporal_inquisitor_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$3f = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3f = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_25 = {
  id: id$3f,
  kind: kind$3f,
  use: use$3f,
  order: order$3f,
  name: name$3f,
  look: look$3f,
  group: group$3f,
  tier: tier$2,
  blood: blood$3f,
  nameTheme: nameTheme$3f,
  bio: bio$3f,
  body: body$3f,
  size: size$11,
  portrait: portrait$3f,
  notes: notes$3f,
  source: source$3f,
  finish: finish$3f,
  fixes: fixes$3f
};
const id$3e = "meshy_bosstyrant";
const kind$3e = "character";
const use$3e = "npc";
const order$3e = 201;
const name$3e = "Emperor Kronax";
const look$3e = "core.bosstyrant";
const group$3e = "space";
const tier$1 = "experimental";
const blood$3e = "red";
const nameTheme$3e = "alien";
const bio$3e = "Wants every clock to tell his time. Provisional name.";
const body$3e = "male";
const size$10 = "large";
const portrait$3e = { "yaw": 7.5, "pitch": -6, "distance": 1.305, "offset": [0, -0.025, 0], "pose": "idle" };
const notes$3e = `Drive intake of 2026-11-25 ("boss chrono tyrant rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). A Chrono Crew story boss (owner, 2026-11-25): built but out of play for now (NPC-only, and no NPC role names it, so it is never a player's, a bot's, a random or a Roulette pick); the name is provisional (docs/STORY_CAMPAIGN.md, "Bosses"). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$3e = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_boss_chrono_tyrant_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$3e = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3e = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_26 = {
  id: id$3e,
  kind: kind$3e,
  use: use$3e,
  order: order$3e,
  name: name$3e,
  look: look$3e,
  group: group$3e,
  tier: tier$1,
  blood: blood$3e,
  nameTheme: nameTheme$3e,
  bio: bio$3e,
  body: body$3e,
  size: size$10,
  portrait: portrait$3e,
  notes: notes$3e,
  source: source$3e,
  finish: finish$3e,
  fixes: fixes$3e
};
const id$3d = "meshy_bossvoid";
const kind$3d = "character";
const use$3d = "npc";
const order$3d = 202;
const name$3d = "The Unhour";
const look$3d = "core.bossvoid";
const group$3d = "space";
const tier = "experimental";
const blood$3d = "spirit";
const nameTheme$3d = "alien";
const bio$3d = "What waits in the gap between seconds. Provisional name.";
const body$3d = "male";
const size$$ = "large";
const portrait$3d = { "yaw": 7, "pitch": -8.5, "distance": 1.428, "offset": [0, -0.03, 0], "pose": "idle" };
const notes$3d = `Drive intake of 2026-11-25 ("boss void rift entity rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). A Chrono Crew story boss (owner, 2026-11-25): built but out of play for now (NPC-only, and no NPC role names it, so it is never a player's, a bot's, a random or a Roulette pick); the name is provisional (docs/STORY_CAMPAIGN.md, "Bosses"). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$3d = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_boss_void_rift_entity_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$3d = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3d = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_27 = {
  id: id$3d,
  kind: kind$3d,
  use: use$3d,
  order: order$3d,
  name: name$3d,
  look: look$3d,
  group: group$3d,
  tier,
  blood: blood$3d,
  nameTheme: nameTheme$3d,
  bio: bio$3d,
  body: body$3d,
  size: size$$,
  portrait: portrait$3d,
  notes: notes$3d,
  source: source$3d,
  finish: finish$3d,
  fixes: fixes$3d
};
const id$3c = "meshy_botboy";
const kind$3c = "character";
const use$3c = "player";
const order$3c = 33;
const name$3c = "Botboy";
const look$3c = "core.botboy";
const group$3c = "machines";
const blood$3c = "oil";
const nameTheme$3c = "robot";
const bio$3c = "A robot raised by humans, with the dress sense to prove it.";
const body$3c = "male";
const size$_ = "small";
const locomotion$7 = "hover";
const hover$3 = 0.3;
const hoverPose = "thrusters";
const portrait$3c = { "yaw": 14.6, "pitch": -10.5, "distance": 1.643, "offset": [0, -0.07, 0], "pose": "idle" };
const notes$3c = `New model 2026-11-26 (owner: Botboy's replacement, "not really giant": a normal robot's size; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "Robot in T Pose") no longer ships. Drive intake of 2026-11-26 ("Astro Giant Boy Robot Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22). Owner, 2026-11-27 (character round (d)): he hovers too, like Vanguard and Mujina (\`locomotion: hover\`, 0.3 m up; the model not rebuilt). Owner, 2026-11-28: his legs hang "like an iron man", jets under his feet (\`hoverPose: thrusters\`: legs straight, soles flat). Owner, 2026-12-03: "his stance should technically be wider": the thrusters pose turns his thighs out a little, feet a little wider than his hips.`;
const source$3c = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Astro_Giant_Boy_Robot_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$3c = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3c = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "skin": { "hinge": ["legs", "arms"] } };
const __vite_glob_0_28 = {
  id: id$3c,
  kind: kind$3c,
  use: use$3c,
  order: order$3c,
  name: name$3c,
  look: look$3c,
  group: group$3c,
  blood: blood$3c,
  nameTheme: nameTheme$3c,
  bio: bio$3c,
  body: body$3c,
  size: size$_,
  locomotion: locomotion$7,
  hover: hover$3,
  hoverPose,
  portrait: portrait$3c,
  notes: notes$3c,
  source: source$3c,
  finish: finish$3c,
  fixes: fixes$3c
};
const id$3b = "meshy_boxduck";
const kind$3b = "character";
const use$3b = "player";
const order$3b = 174;
const name$3b = "Puddles McEnrow";
const look$3b = "core.boxduck";
const group$3b = "animals";
const blood$3b = "red";
const nameTheme$3b = "critter";
const bio$3b = "Small, scrappy and never lets a ball bounce twice.";
const body$3b = "male";
const size$Z = "small";
const portrait$3b = { "yaw": 20.1, "pitch": -12.3, "distance": 1.596, "offset": [-4e-3, -0.167, 0.018], "pose": "idle" };
const notes$3b = `New model 2026-11-26 (owner: "Puddles Ironbill gets the tennis duck"; id and place kept, the name and bio fitted to it). The model before no longer ships. Drive intake of 2026-11-26 ("petite scrappy tennis duck 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26; standing rule since 2026-11-22).`;
const source$3b = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_petite_scrappy_tennis_duck_15k_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$3b = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3b = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_29 = {
  id: id$3b,
  kind: kind$3b,
  use: use$3b,
  order: order$3b,
  name: name$3b,
  look: look$3b,
  group: group$3b,
  blood: blood$3b,
  nameTheme: nameTheme$3b,
  bio: bio$3b,
  body: body$3b,
  size: size$Z,
  portrait: portrait$3b,
  notes: notes$3b,
  source: source$3b,
  finish: finish$3b,
  fixes: fixes$3b
};
const id$3a = "meshy_boxerbunny";
const kind$3a = "character";
const use$3a = "player";
const order$3a = 192;
const name$3a = "Buster Haymaker";
const look$3a = "core.boxerbunny";
const group$3a = "animals";
const blood$3a = "red";
const nameTheme$3a = "critter";
const bio$3a = "Floats like a butterfly, hops like a bunny, hits like a truck.";
const body$3a = "male";
const size$Y = "large";
const portrait$3a = { "yaw": 14.6, "pitch": -13, "distance": 1.204, "offset": [2e-3, -0.14, 1e-3], "pose": "idle" };
const notes$3a = `Drive intake of 2026-11-22, afternoon ("brawler boxer bunny 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations").`;
const source$3a = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_brawler_boxer_bunny_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$3a = { "metallic": 0.1, "roughness": 0.6 };
const fixes$3a = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_30 = {
  id: id$3a,
  kind: kind$3a,
  use: use$3a,
  order: order$3a,
  name: name$3a,
  look: look$3a,
  group: group$3a,
  blood: blood$3a,
  nameTheme: nameTheme$3a,
  bio: bio$3a,
  body: body$3a,
  size: size$Y,
  portrait: portrait$3a,
  notes: notes$3a,
  source: source$3a,
  finish: finish$3a,
  fixes: fixes$3a
};
const id$39 = "meshy_brannock";
const kind$39 = "character";
const use$39 = "player";
const order$39 = 40;
const name$39 = "Ser Brannock";
const look$39 = "core.brannock";
const group$39 = "historical";
const blood$39 = "red";
const nameTheme$39 = "knight";
const bio$39 = "Swore an oath to defend the realm. The realm is now a deathmatch arena; the oath still holds.";
const body$39 = "male";
const portrait$39 = { "yaw": 10.5, "pitch": -10, "distance": 1.169, "offset": [0, -0.02, 0], "pose": "idle" };
const notes$39 = 'Downloaded by hand (owner, 2026-10-29) as an unrigged textured GLB; rigged by Meshy\'s rigging API (source.modelUrl "upload", the download sent as a data URI). Queue note: knight. MapMaker only since 2026-11-26 (owner: "npc options in map maker and not playable as characters"; `npcOnly`): placed as a figure or a map\'s own bot, off Character Select, automatic picks, bot types and Roulette.';
const source$39 = { "license": "CC0", "author": "Meshy community (author not recorded; CC0 per the owner)", "date": "2026-10-29", "url": "https://www.meshy.ai/posts/019cee3e-fd2f-7ebb-9d95-b12f1aee4046", "community": { "model": "Knight Stance" }, "modelUrl": "upload", "file": "^Meshy_AI_Knight_Stance_\\d+_(image-to-3d-)?texture\\.glb$", "meshy": { "rig": "01a18a02-443b-7442-ad18-a291c82dc28c" } };
const finish$39 = { "metallic": 0.3, "roughness": 0.6 };
const fixes$39 = { "triangles": 11e3, "feet": true };
const npcOnly$4 = true;
const __vite_glob_0_31 = {
  id: id$39,
  kind: kind$39,
  use: use$39,
  order: order$39,
  name: name$39,
  look: look$39,
  group: group$39,
  blood: blood$39,
  nameTheme: nameTheme$39,
  bio: bio$39,
  body: body$39,
  portrait: portrait$39,
  notes: notes$39,
  source: source$39,
  finish: finish$39,
  fixes: fixes$39,
  npcOnly: npcOnly$4
};
const id$38 = "meshy_brickman";
const kind$38 = "character";
const use$38 = "player";
const order$38 = 236;
const name$38 = "Bricksby";
const look$38 = "core.brickman";
const group$38 = "toys";
const blood$38 = "oil";
const nameTheme$38 = "robot";
const bio$38 = "Snaps back together. Hurts to step on.";
const body$38 = "male";
const portrait$38 = { "yaw": 14.6, "pitch": -4.5, "distance": 1.305, "offset": [0, -0.07, 0], "pose": "idle" };
const notes$38 = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("Rigged Brick Man", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$38 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_Rigged__Brick_Man_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$38 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$38 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_32 = {
  id: id$38,
  kind: kind$38,
  use: use$38,
  order: order$38,
  name: name$38,
  look: look$38,
  group: group$38,
  blood: blood$38,
  nameTheme: nameTheme$38,
  bio: bio$38,
  body: body$38,
  portrait: portrait$38,
  notes: notes$38,
  source: source$38,
  finish: finish$38,
  fixes: fixes$38
};
const id$37 = "meshy_bronzer";
const kind$37 = "character";
const use$37 = "player";
const order$37 = 151;
const name$37 = "Bronzer";
const look$37 = "core.bronzer";
const group$37 = "folk";
const blood$37 = "stone";
const nameTheme$37 = "myth";
const bio$37 = "Stood on a plinth for a century, got bored, and stepped down. Bullets just polish him.";
const body$37 = "male";
const portrait$37 = { "yaw": 4.8, "pitch": -9.7, "distance": 1.112, "offset": [-5e-3, -0.017, 0], "pose": "idle" };
const notes$37 = `Drive intake of 2026-11-14 ("Monumento del Estadista en T Pose", as Meshy names the download: a figure in a suit cast in bronze; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). A living bronze statue, not any real person. Name from the owner (2026-11-14: "Bronzer"); bio ours. Core: the owner approved it on 2026-11-14 ("mark all twelve as finished"). Licence: Meshy Community, CC0 per the owner (owner, 2026-11-14: all of this Drive batch are Meshy Community CC0). Moved to folk (2026-11-26, owner). Licence: Meshy, owned (owner, 2026-11-26: the owner's own model; recorded as Meshy Community CC0 until then).`;
const source$37 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-14", "url": null, "file": "^Meshy_AI_Monumento_del_Estadista_en_T_Pose_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$37 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$37 = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_33 = {
  id: id$37,
  kind: kind$37,
  use: use$37,
  order: order$37,
  name: name$37,
  look: look$37,
  group: group$37,
  blood: blood$37,
  nameTheme: nameTheme$37,
  bio: bio$37,
  body: body$37,
  portrait: portrait$37,
  notes: notes$37,
  source: source$37,
  finish: finish$37,
  fixes: fixes$37
};
const id$36 = "meshy_butcher";
const kind$36 = "character";
const use$36 = "player";
const order$36 = 107;
const name$36 = "The Butcher";
const look$36 = "core.butcher";
const group$36 = "folk";
const blood$36 = "red";
const nameTheme$36 = "townsfolk";
const bio$36 = "Forty years behind the counter. Knows exactly where to cut.";
const body$36 = "male";
const portrait$36 = { "yaw": 6.7, "pitch": -15, "distance": 1.358, "offset": [2e-3, -0.017, 0], "pose": "idle" };
const notes$36 = `New model 2026-11-26 (owner's 11-26 batch: replaced in place, id, name and place kept). The Butcher's model until 2026-11-26 (a Meshy Community CC0 model "Painter in a T Pose") no longer ships (retired characters are removed, owner 2026-11-26). Drive intake of 2026-11-26 ("fish butcher rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$36 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_fish_butcher_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$36 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$36 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_34 = {
  id: id$36,
  kind: kind$36,
  use: use$36,
  order: order$36,
  name: name$36,
  look: look$36,
  group: group$36,
  blood: blood$36,
  nameTheme: nameTheme$36,
  bio: bio$36,
  body: body$36,
  portrait: portrait$36,
  notes: notes$36,
  source: source$36,
  finish: finish$36,
  fixes: fixes$36
};
const id$35 = "meshy_caesar";
const kind$35 = "character";
const use$35 = "player";
const order$35 = 277;
const name$35 = "Julius Caesar";
const look$35 = "core.caesar";
const group$35 = "historical";
const blood$35 = "red";
const loadout$u = ["core.gladiator_shield", "core.gladius"];
const nameTheme$35 = "knight";
const bio$35 = "Came, saw, and stayed for the next round.";
const body$35 = "male";
const portrait$35 = { "yaw": 8.9, "pitch": -13.9, "distance": 1.586, "offset": [-4e-3, -0.03, 0], "pose": "idle" };
const notes$35 = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("CaesarRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$35 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_CaesarRigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$35 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$35 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_35 = {
  id: id$35,
  kind: kind$35,
  use: use$35,
  order: order$35,
  name: name$35,
  look: look$35,
  group: group$35,
  blood: blood$35,
  loadout: loadout$u,
  nameTheme: nameTheme$35,
  bio: bio$35,
  body: body$35,
  portrait: portrait$35,
  notes: notes$35,
  source: source$35,
  finish: finish$35,
  fixes: fixes$35
};
const id$34 = "meshy_cardinal";
const kind$34 = "character";
const use$34 = "player";
const order$34 = 297;
const name$34 = "Maestro Redcrest";
const look$34 = "core.cardinal";
const group$34 = "animals";
const blood$34 = "red";
const nameTheme$34 = "critter";
const bio$34 = "Conducts every firefight in three-round bursts. Encores are not optional.";
const body$34 = "male";
const portrait$34 = { "yaw": 11.1, "pitch": -2, "distance": 1.43, "offset": [-5e-3, -0.137, 3e-3], "pose": "idle" };
const notes$34 = `New 2026-11-27 (owner's character round (d): the Cardinal Maestro, a cardinal bird conductor; Animalia with the other dressed-up birds, Corvin Blackquill and Ace Featherstone). Drive intake ("cardinal maestro 15k", as Meshy names the download; Drive 1dI_us3WnIN6v6G2WTAZjdI9nICwsGrvq; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$34 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-27", "url": null, "file": "^Meshy_AI_cardinal_maestro_15k_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$34 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$34 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_36 = {
  id: id$34,
  kind: kind$34,
  use: use$34,
  order: order$34,
  name: name$34,
  look: look$34,
  group: group$34,
  blood: blood$34,
  nameTheme: nameTheme$34,
  bio: bio$34,
  body: body$34,
  portrait: portrait$34,
  notes: notes$34,
  source: source$34,
  finish: finish$34,
  fixes: fixes$34
};
const id$33 = "meshy_celestialknight";
const kind$33 = "character";
const use$33 = "player";
const order$33 = 156;
const name$33 = "Ser Castor Brightmoor";
const look$33 = "core.celestialknight";
const group$33 = "legends";
const blood$33 = "spirit";
const nameTheme$33 = "knight";
const bio$33 = "Armour forged from a fallen star.";
const body$33 = "male";
const size$X = "large";
const locomotion$6 = "hover";
const portrait$33 = { "yaw": 12.4, "pitch": -4.7, "distance": 0.859, "offset": [-8e-3, -0.113, 2e-3], "pose": "idle" };
const notes$33 = `Drive intake of 2026-11-21/22 ("CelestialKnightRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Celestial Knight" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$33 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_CelestialKnightRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$33 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$33 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_37 = {
  id: id$33,
  kind: kind$33,
  use: use$33,
  order: order$33,
  name: name$33,
  look: look$33,
  group: group$33,
  blood: blood$33,
  nameTheme: nameTheme$33,
  bio: bio$33,
  body: body$33,
  size: size$X,
  locomotion: locomotion$6,
  portrait: portrait$33,
  notes: notes$33,
  source: source$33,
  finish: finish$33,
  fixes: fixes$33
};
const id$32 = "meshy_chameleon";
const kind$32 = "character";
const use$32 = "player";
const order$32 = 176;
const name$32 = "Dr. Huego Boss";
const look$32 = "core.chameleon";
const group$32 = "animals";
const blood$32 = "red";
const nameTheme$32 = "critter";
const bio$32 = "Blends in until the experiment goes off.";
const body$32 = "male";
const portrait$32 = { "yaw": 14.2, "pitch": -11.7, "distance": 1.522, "offset": [-7e-3, -0.05, 2e-3], "pose": "idle" };
const notes$32 = `Drive intake of 2026-11-21/22 ("mad scientist chameleon 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Doc Chameleon" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$32 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_mad_scientist_chameleon_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$32 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$32 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_38 = {
  id: id$32,
  kind: kind$32,
  use: use$32,
  order: order$32,
  name: name$32,
  look: look$32,
  group: group$32,
  blood: blood$32,
  nameTheme: nameTheme$32,
  bio: bio$32,
  body: body$32,
  portrait: portrait$32,
  notes: notes$32,
  source: source$32,
  finish: finish$32,
  fixes: fixes$32
};
const id$31 = "meshy_cheetah";
const kind$31 = "character";
const use$31 = "player";
const order$31 = 193;
const name$31 = "Chesta";
const look$31 = "core.cheetah";
const group$31 = "animals";
const blood$31 = "red";
const nameTheme$31 = "cat";
const bio$31 = "The fastest kingpin in town: collects before you finish the excuse.";
const body$31 = "male";
const portrait$31 = { "yaw": 14.6, "pitch": -13, "distance": 1.09, "offset": [-5e-3, -0.106, 0], "pose": "idle" };
const notes$31 = `Drive intake of 2026-11-22, afternoon ("cheetah pimp 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it). The download is named "cheetah pimp"; the game calls him a kingpin (the lead, 2026-11-22). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations").`;
const source$31 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_cheetah_pimp_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$31 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$31 = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_39 = {
  id: id$31,
  kind: kind$31,
  use: use$31,
  order: order$31,
  name: name$31,
  look: look$31,
  group: group$31,
  blood: blood$31,
  nameTheme: nameTheme$31,
  bio: bio$31,
  body: body$31,
  portrait: portrait$31,
  notes: notes$31,
  source: source$31,
  finish: finish$31,
  fixes: fixes$31
};
const id$30 = "meshy_chef";
const kind$30 = "character";
const use$30 = "player";
const order$30 = 34;
const name$30 = "Chef Basile";
const look$30 = "core.basile";
const group$30 = "folk";
const blood$30 = "red";
const nameTheme$30 = "townsfolk";
const bio$30 = "Runs the hottest kitchen in the arena. Everything is served well done.";
const body$30 = "male";
const portrait$30 = { "yaw": 14.7, "pitch": 2.2, "distance": 1.131, "offset": [-5e-3, -0.123, 3e-3], "pose": "idle" };
const notes$30 = `New model 2026-11-26 (owner's 11-26 batch: replaced in place, id, name and place kept). Chef Basile's model until 2026-11-26 (a Meshy Community CC0 model "T Pose Chef") no longer ships (retired characters are removed, owner 2026-11-26). Drive intake of 2026-11-26 ("french chef rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$30 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_french_chef_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$30 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$30 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_40 = {
  id: id$30,
  kind: kind$30,
  use: use$30,
  order: order$30,
  name: name$30,
  look: look$30,
  group: group$30,
  blood: blood$30,
  nameTheme: nameTheme$30,
  bio: bio$30,
  body: body$30,
  portrait: portrait$30,
  notes: notes$30,
  source: source$30,
  finish: finish$30,
  fixes: fixes$30
};
const id$2$ = "meshy_chimp";
const kind$2$ = "character";
const use$2$ = "player";
const order$2$ = 254;
const name$2$ = "Ziggy Bananas";
const look$2$ = "core.chimp";
const group$2$ = "animals";
const blood$2$ = "red";
const nameTheme$2$ = "monkey";
const bio$2$ = "One chimp, every era. Never the same outfit twice.";
const body$2$ = "male";
const size$W = "small";
const variant$z = "Aviator";
const portrait$2$ = { "yaw": 14.6, "pitch": -10, "distance": 1.345, "offset": [0, -0.035, 0], "pose": "idle" };
const notes$2$ = `The chimp (owner, 2026-11-26: "a chimp character with 10 variants, unlocked through challenges"): the base look and its first variant, picked on Character Select's variant picker. Drive intake of 2026-11-26 ("ts chimp aviator rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2$ = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_ts_chimp_aviator_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2$ = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2$ = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_41 = {
  id: id$2$,
  kind: kind$2$,
  use: use$2$,
  order: order$2$,
  name: name$2$,
  look: look$2$,
  group: group$2$,
  blood: blood$2$,
  nameTheme: nameTheme$2$,
  bio: bio$2$,
  body: body$2$,
  size: size$W,
  variant: variant$z,
  portrait: portrait$2$,
  notes: notes$2$,
  source: source$2$,
  finish: finish$2$,
  fixes: fixes$2$
};
const id$2_ = "meshy_chimp_aztec";
const kind$2_ = "character";
const use$2_ = "player";
const order$2_ = 256;
const name$2_ = "Aztec Ziggy";
const look$2_ = "core.chimp_aztec";
const group$2_ = "animals";
const blood$2_ = "red";
const nameTheme$2_ = "monkey";
const bio$2_ = "One chimp, every era. Never the same outfit twice.";
const body$2_ = "male";
const size$V = "small";
const variant$y = "Aztec";
const variantOf$s = "core.chimp";
const portrait$2_ = { "yaw": 14.6, "pitch": -9.5, "distance": 0.784, "offset": [0, -0.12, 0], "pose": "idle" };
const notes$2_ = `The chimp (owner, 2026-11-26: "a chimp character with 10 variants, unlocked through challenges"): variant "Aztec" of Ziggy Bananas, picked on Character Select's variant picker. Drive intake of 2026-11-26 ("ts chimp aztec rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2_ = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_ts_chimp_aztec_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2_ = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2_ = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_42 = {
  id: id$2_,
  kind: kind$2_,
  use: use$2_,
  order: order$2_,
  name: name$2_,
  look: look$2_,
  group: group$2_,
  blood: blood$2_,
  nameTheme: nameTheme$2_,
  bio: bio$2_,
  body: body$2_,
  size: size$V,
  variant: variant$y,
  variantOf: variantOf$s,
  portrait: portrait$2_,
  notes: notes$2_,
  source: source$2_,
  finish: finish$2_,
  fixes: fixes$2_
};
const id$2Z = "meshy_chimp_cowboy";
const kind$2Z = "character";
const use$2Z = "player";
const order$2Z = 258;
const name$2Z = "Cowboy Ziggy";
const look$2Z = "core.chimp_cowboy";
const group$2Z = "animals";
const blood$2Z = "red";
const nameTheme$2Z = "monkey";
const bio$2Z = "One chimp, every era. Never the same outfit twice.";
const body$2Z = "male";
const size$U = "small";
const variant$x = "Cowboy";
const variantOf$r = "core.chimp";
const portrait$2Z = { "yaw": 9.5, "pitch": -10, "distance": 1.318, "offset": [0, -0.065, 0], "pose": "idle" };
const notes$2Z = `The chimp (owner, 2026-11-26: "a chimp character with 10 variants, unlocked through challenges"): variant "Cowboy" of Ziggy Bananas, picked on Character Select's variant picker. Drive intake of 2026-11-26 ("ts chimp cowboy rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2Z = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_ts_chimp_cowboy_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2Z = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2Z = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_43 = {
  id: id$2Z,
  kind: kind$2Z,
  use: use$2Z,
  order: order$2Z,
  name: name$2Z,
  look: look$2Z,
  group: group$2Z,
  blood: blood$2Z,
  nameTheme: nameTheme$2Z,
  bio: bio$2Z,
  body: body$2Z,
  size: size$U,
  variant: variant$x,
  variantOf: variantOf$r,
  portrait: portrait$2Z,
  notes: notes$2Z,
  source: source$2Z,
  finish: finish$2Z,
  fixes: fixes$2Z
};
const id$2Y = "meshy_chimp_cyber";
const kind$2Y = "character";
const use$2Y = "player";
const order$2Y = 262;
const name$2Y = "Cyber Commando Ziggy";
const look$2Y = "core.chimp_cyber";
const group$2Y = "animals";
const blood$2Y = "red";
const nameTheme$2Y = "monkey";
const bio$2Y = "One chimp, every era. Never the same outfit twice.";
const body$2Y = "male";
const size$T = "small";
const variant$w = "Cyber Commando";
const variantOf$q = "core.chimp";
const portrait$2Y = { "yaw": 14.6, "pitch": -5, "distance": 1.4, "offset": [0, -0.05, 0], "pose": "idle" };
const notes$2Y = `The chimp (owner, 2026-11-26: "a chimp character with 10 variants, unlocked through challenges"): variant "Cyber Commando" of Ziggy Bananas, picked on Character Select's variant picker. Drive intake of 2026-11-26 ("ts chimp cyber commando rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2Y = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_ts_chimp_cyber_commando_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2Y = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2Y = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_44 = {
  id: id$2Y,
  kind: kind$2Y,
  use: use$2Y,
  order: order$2Y,
  name: name$2Y,
  look: look$2Y,
  group: group$2Y,
  blood: blood$2Y,
  nameTheme: nameTheme$2Y,
  bio: bio$2Y,
  body: body$2Y,
  size: size$T,
  variant: variant$w,
  variantOf: variantOf$q,
  portrait: portrait$2Y,
  notes: notes$2Y,
  source: source$2Y,
  finish: finish$2Y,
  fixes: fixes$2Y
};
const id$2X = "meshy_chimp_disco";
const kind$2X = "character";
const use$2X = "player";
const order$2X = 261;
const name$2X = "Disco Operative Ziggy";
const look$2X = "core.chimp_disco";
const group$2X = "animals";
const blood$2X = "red";
const nameTheme$2X = "monkey";
const bio$2X = "One chimp, every era. Never the same outfit twice.";
const body$2X = "male";
const size$S = "small";
const variant$v = "Disco Operative";
const variantOf$p = "core.chimp";
const portrait$2X = { "yaw": 14.6, "pitch": -3.5, "distance": 1.345, "offset": [0, -0.04, 0], "pose": "idle" };
const notes$2X = `The chimp (owner, 2026-11-26: "a chimp character with 10 variants, unlocked through challenges"): variant "Disco Operative" of Ziggy Bananas, picked on Character Select's variant picker. Drive intake of 2026-11-26 ("ts chimp disco operative rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2X = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_ts_chimp_disco_operative_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2X = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2X = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_45 = {
  id: id$2X,
  kind: kind$2X,
  use: use$2X,
  order: order$2X,
  name: name$2X,
  look: look$2X,
  group: group$2X,
  blood: blood$2X,
  nameTheme: nameTheme$2X,
  bio: bio$2X,
  body: body$2X,
  size: size$S,
  variant: variant$v,
  variantOf: variantOf$p,
  portrait: portrait$2X,
  notes: notes$2X,
  source: source$2X,
  finish: finish$2X,
  fixes: fixes$2X
};
const id$2W = "meshy_chimp_egyptian";
const kind$2W = "character";
const use$2W = "player";
const order$2W = 255;
const name$2W = "Egyptian Ziggy";
const look$2W = "core.chimp_egyptian";
const group$2W = "animals";
const blood$2W = "red";
const nameTheme$2W = "monkey";
const bio$2W = "One chimp, every era. Never the same outfit twice.";
const body$2W = "male";
const size$R = "small";
const variant$u = "Egyptian";
const variantOf$o = "core.chimp";
const portrait$2W = { "yaw": 14.6, "pitch": -6, "distance": 1.254, "offset": [0, -0.055, 0], "pose": "idle" };
const notes$2W = `The chimp (owner, 2026-11-26: "a chimp character with 10 variants, unlocked through challenges"): variant "Egyptian" of Ziggy Bananas, picked on Character Select's variant picker. Drive intake of 2026-11-26 ("ts chimp egyptian rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2W = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_ts_chimp_egyptian_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2W = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2W = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_46 = {
  id: id$2W,
  kind: kind$2W,
  use: use$2W,
  order: order$2W,
  name: name$2W,
  look: look$2W,
  group: group$2W,
  blood: blood$2W,
  nameTheme: nameTheme$2W,
  bio: bio$2W,
  body: body$2W,
  size: size$R,
  variant: variant$u,
  variantOf: variantOf$o,
  portrait: portrait$2W,
  notes: notes$2W,
  source: source$2W,
  finish: finish$2W,
  fixes: fixes$2W
};
const id$2V = "meshy_chimp_ninja";
const kind$2V = "character";
const use$2V = "player";
const order$2V = 259;
const name$2V = "Ninja Ziggy";
const look$2V = "core.chimp_ninja";
const group$2V = "animals";
const blood$2V = "red";
const nameTheme$2V = "monkey";
const bio$2V = "One chimp, every era. Never the same outfit twice.";
const body$2V = "male";
const size$Q = "small";
const variant$t = "Ninja";
const variantOf$n = "core.chimp";
const portrait$2V = { "yaw": 14.6, "pitch": -8.5, "distance": 1.331, "offset": [0, -0.06, 0], "pose": "idle" };
const notes$2V = `The chimp (owner, 2026-11-26: "a chimp character with 10 variants, unlocked through challenges"): variant "Ninja" of Ziggy Bananas, picked on Character Select's variant picker. Drive intake of 2026-11-26 ("ts chimp ninja rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2V = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_ts_chimp_ninja_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2V = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2V = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_47 = {
  id: id$2V,
  kind: kind$2V,
  use: use$2V,
  order: order$2V,
  name: name$2V,
  look: look$2V,
  group: group$2V,
  blood: blood$2V,
  nameTheme: nameTheme$2V,
  bio: bio$2V,
  body: body$2V,
  size: size$Q,
  variant: variant$t,
  variantOf: variantOf$n,
  portrait: portrait$2V,
  notes: notes$2V,
  source: source$2V,
  finish: finish$2V,
  fixes: fixes$2V
};
const id$2U = "meshy_chimp_roman";
const kind$2U = "character";
const use$2U = "player";
const order$2U = 257;
const name$2U = "Roman Ziggy";
const look$2U = "core.chimp_roman";
const group$2U = "animals";
const blood$2U = "red";
const nameTheme$2U = "monkey";
const bio$2U = "One chimp, every era. Never the same outfit twice.";
const body$2U = "male";
const size$P = "small";
const variant$s = "Roman";
const variantOf$m = "core.chimp";
const portrait$2U = { "yaw": 14.6, "pitch": -7, "distance": 0.977, "offset": [0, -0.085, 0], "pose": "idle" };
const notes$2U = `The chimp (owner, 2026-11-26: "a chimp character with 10 variants, unlocked through challenges"): variant "Roman" of Ziggy Bananas, picked on Character Select's variant picker. Drive intake of 2026-11-26 ("ts chimp roman rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2U = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_ts_chimp_roman_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2U = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2U = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_48 = {
  id: id$2U,
  kind: kind$2U,
  use: use$2U,
  order: order$2U,
  name: name$2U,
  look: look$2U,
  group: group$2U,
  blood: blood$2U,
  nameTheme: nameTheme$2U,
  bio: bio$2U,
  body: body$2U,
  size: size$P,
  variant: variant$s,
  variantOf: variantOf$m,
  portrait: portrait$2U,
  notes: notes$2U,
  source: source$2U,
  finish: finish$2U,
  fixes: fixes$2U
};
const id$2T = "meshy_chimp_scrapper";
const kind$2T = "character";
const use$2T = "player";
const order$2T = 263;
const name$2T = "Scrapper Ziggy";
const look$2T = "core.chimp_scrapper";
const group$2T = "animals";
const blood$2T = "red";
const nameTheme$2T = "monkey";
const bio$2T = "One chimp, every era. Never the same outfit twice.";
const body$2T = "male";
const size$O = "small";
const variant$r = "Scrapper";
const variantOf$l = "core.chimp";
const portrait$2T = { "yaw": 14.6, "pitch": -5, "distance": 1.457, "offset": [0, -0.065, 0], "pose": "idle" };
const notes$2T = `The chimp (owner, 2026-11-26: "a chimp character with 10 variants, unlocked through challenges"): variant "Scrapper" of Ziggy Bananas, picked on Character Select's variant picker. Drive intake of 2026-11-26 ("ts chimp scrapper rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2T = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_ts_chimp_scrapper_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2T = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2T = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_49 = {
  id: id$2T,
  kind: kind$2T,
  use: use$2T,
  order: order$2T,
  name: name$2T,
  look: look$2T,
  group: group$2T,
  blood: blood$2T,
  nameTheme: nameTheme$2T,
  bio: bio$2T,
  body: body$2T,
  size: size$O,
  variant: variant$r,
  variantOf: variantOf$l,
  portrait: portrait$2T,
  notes: notes$2T,
  source: source$2T,
  finish: finish$2T,
  fixes: fixes$2T
};
const id$2S = "meshy_chimp_vietnam";
const kind$2S = "character";
const use$2S = "player";
const order$2S = 260;
const name$2S = "Vietnam Soldier Ziggy";
const look$2S = "core.chimp_vietnam";
const group$2S = "animals";
const blood$2S = "red";
const nameTheme$2S = "monkey";
const bio$2S = "One chimp, every era. Never the same outfit twice.";
const body$2S = "male";
const size$N = "small";
const variant$q = "Vietnam Soldier";
const variantOf$k = "core.chimp";
const portrait$2S = { "yaw": 14.6, "pitch": -13.5, "distance": 1.318, "offset": [0, -0.04, 0], "pose": "idle" };
const notes$2S = `The chimp (owner, 2026-11-26: "a chimp character with 10 variants, unlocked through challenges"): variant "Vietnam Soldier" of Ziggy Bananas, picked on Character Select's variant picker. Drive intake of 2026-11-26 ("ts chimp vietnam soldier rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2S = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_ts_chimp_vietnam_soldier_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2S = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2S = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_50 = {
  id: id$2S,
  kind: kind$2S,
  use: use$2S,
  order: order$2S,
  name: name$2S,
  look: look$2S,
  group: group$2S,
  blood: blood$2S,
  nameTheme: nameTheme$2S,
  bio: bio$2S,
  body: body$2S,
  size: size$N,
  variant: variant$q,
  variantOf: variantOf$k,
  portrait: portrait$2S,
  notes: notes$2S,
  source: source$2S,
  finish: finish$2S,
  fixes: fixes$2S
};
const id$2R = "meshy_chimpanzee";
const kind$2R = "character";
const use$2R = "player";
const order$2R = 198;
const name$2R = "Swat Team Ziggy";
const sortAs$6 = "08 Chester Knuckleby";
const look$2R = "core.chimpanzee";
const group$2R = "animals";
const blood$2R = "red";
const nameTheme$2R = "monkey";
const bio$2R = "Opened the ammo crate before anyone found the key.";
const body$2R = "male";
const size$M = "small";
const portrait$2R = { "yaw": 9, "pitch": -6.5, "distance": 1.331, "offset": [0, -0.035, 0], "pose": "idle" };
const notes$2R = `Drive intake of 2026-11-22, third batch ("chimpanzee 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"). A variant of Ziggy Bananas since 2026-11-26 (owner: one character with variant looks, like the chimp's; this id kept, so a saved pick plays this look on Ziggy Bananas's picker).`;
const source$2R = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_chimpanzee_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2R = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2R = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const variant$p = "Chester";
const variantOf$j = "core.chimp";
const __vite_glob_0_51 = {
  id: id$2R,
  kind: kind$2R,
  use: use$2R,
  order: order$2R,
  name: name$2R,
  sortAs: sortAs$6,
  look: look$2R,
  group: group$2R,
  blood: blood$2R,
  nameTheme: nameTheme$2R,
  bio: bio$2R,
  body: body$2R,
  size: size$M,
  portrait: portrait$2R,
  notes: notes$2R,
  source: source$2R,
  finish: finish$2R,
  fixes: fixes$2R,
  variant: variant$p,
  variantOf: variantOf$j
};
const id$2Q = "meshy_churchill";
const kind$2Q = "character";
const use$2Q = "player";
const order$2Q = 300;
const name$2Q = "Winston Churchill";
const look$2Q = "core.churchill";
const group$2Q = "historical";
const blood$2Q = "red";
const loadout$t = ["core.smg"];
const nameTheme$2Q = "townsfolk";
const bio$2Q = "Will fight on the beaches, in the fields and in the streets. Will not put out the cigar.";
const body$2Q = "male";
const portrait$2Q = { "yaw": 11.3, "pitch": -13.4, "distance": 1.476, "offset": [3e-3, -0.054, 1e-3], "pose": "idle" };
const notes$2Q = `New 2026-11-28 (owner, 2026-11-28: a real person in Historical's famous-people block, by his real name; after Theodore Roosevelt). Drive intake ("ChurchillRigged", as Meshy names the download; Drive 1NbDf3LRuxwYR1NkstnXI7_InVekWvBTO; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Bio is ours. Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$2Q = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-28", "url": null, "file": "^Meshy_AI_ChurchillRigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2Q = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2Q = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_52 = {
  id: id$2Q,
  kind: kind$2Q,
  use: use$2Q,
  order: order$2Q,
  name: name$2Q,
  look: look$2Q,
  group: group$2Q,
  blood: blood$2Q,
  loadout: loadout$t,
  nameTheme: nameTheme$2Q,
  bio: bio$2Q,
  body: body$2Q,
  portrait: portrait$2Q,
  notes: notes$2Q,
  source: source$2Q,
  finish: finish$2Q,
  fixes: fixes$2Q
};
const id$2P = "meshy_coachtortoise";
const kind$2P = "character";
const use$2P = "player";
const order$2P = 164;
const name$2P = "Coach Hank Shelton";
const look$2P = "core.coachtortoise";
const group$2P = "animals";
const blood$2P = "red";
const nameTheme$2P = "critter";
const bio$2P = "Slow and steady takes the objective.";
const body$2P = "male";
const portrait$2P = { "yaw": 14.6, "pitch": -5.5, "distance": 1.486, "offset": [0, 0, 0], "pose": "idle" };
const notes$2P = `Drive intake of 2026-11-21/22 ("coach tortoise 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Coach Tortoise" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$2P = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_coach_tortoise_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2P = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2P = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_53 = {
  id: id$2P,
  kind: kind$2P,
  use: use$2P,
  order: order$2P,
  name: name$2P,
  look: look$2P,
  group: group$2P,
  blood: blood$2P,
  nameTheme: nameTheme$2P,
  bio: bio$2P,
  body: body$2P,
  portrait: portrait$2P,
  notes: notes$2P,
  source: source$2P,
  finish: finish$2P,
  fixes: fixes$2P
};
const id$2O = "meshy_cowboy";
const kind$2O = "character";
const use$2O = "player";
const order$2O = 35;
const name$2O = "Dusty Ranger";
const look$2O = "core.dustycolt";
const group$2O = "historical";
const blood$2O = "red";
const loadout$s = ["core.revolver", "core.lever_action"];
const nameTheme$2O = "cowboy";
const bio$2O = "Rode into the arena on a horse that has since left without him.";
const body$2O = "male";
const portrait$2O = { "yaw": 12, "pitch": -13.3, "distance": 1.465, "offset": [2e-3, -0.046, 0], "pose": "idle" };
const notes$2O = `Owner, 2026-11-22: the Sunset Gunslinger model replaces Dusty Ranger's ("T Pose Cowboy", Meshy Community CC0, built 2026-10-29); Dusty Ranger keeps its name and roster place, and the separate Sunset Gunslinger is gone (saved choices and bot sets that named it play this look: RETIRED_LOOKS). Built from the Drive download "Gunslinger at Sunset" (rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$2O = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-21", "url": null, "file": "^Meshy_AI_Gunslinger_at_Sunset_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2O = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2O = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_54 = {
  id: id$2O,
  kind: kind$2O,
  use: use$2O,
  order: order$2O,
  name: name$2O,
  look: look$2O,
  group: group$2O,
  blood: blood$2O,
  loadout: loadout$s,
  nameTheme: nameTheme$2O,
  bio: bio$2O,
  body: body$2O,
  portrait: portrait$2O,
  notes: notes$2O,
  source: source$2O,
  finish: finish$2O,
  fixes: fixes$2O
};
const id$2N = "meshy_crewalchemist";
const kind$2N = "character";
const use$2N = "player";
const order$2N = 165;
const name$2N = "Vesper Quill";
const look$2N = "core.crewalchemist";
const group$2N = "space";
const collection$c = "chrono";
const blood$2N = "red";
const nameTheme$2N = "soldier";
const bio$2N = "Mixes something new for every round.";
const body$2N = "male";
const portrait$2N = { "yaw": 1.1, "pitch": -16.9, "distance": 1.427, "offset": [6e-3, -0.029, 1e-3], "pose": "idle" };
const notes$2N = `Drive intake of 2026-11-21/22 ("crew alchemist rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); "Crew Alchemist" until 2026-11-22, when the crew got its own names (owner, the lead's list). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$2N = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_crew_alchemist_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2N = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2N = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_55 = {
  id: id$2N,
  kind: kind$2N,
  use: use$2N,
  order: order$2N,
  name: name$2N,
  look: look$2N,
  group: group$2N,
  collection: collection$c,
  blood: blood$2N,
  nameTheme: nameTheme$2N,
  bio: bio$2N,
  body: body$2N,
  portrait: portrait$2N,
  notes: notes$2N,
  source: source$2N,
  finish: finish$2N,
  fixes: fixes$2N
};
const id$2M = "meshy_crewalien";
const kind$2M = "character";
const use$2M = "player";
const order$2M = 199;
const name$2M = "Blix Orrin";
const look$2M = "core.crewalien";
const group$2M = "space";
const blood$2M = "green";
const nameTheme$2M = "alien";
const bio$2M = "Signed up for one trip through time. That was four centuries ago.";
const body$2M = "female";
const portrait$2M = { "yaw": 1, "pitch": -7, "distance": 1.331, "offset": [0, -0.107, 0], "pose": "idle" };
const notes$2M = `Drive intake of 2026-11-25 ("crew alien recruit rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Chrono Crew (owner, 2026-11-25: one of the two new members that bring the team to 14). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22). Off the Chrono Crew to Outer Space (owner, 2026-11-25): with Rocco Tickwell the crew is 13 and its 14th place waits, shown as Unknown, for the Inquisitor the story unlocks.`;
const source$2M = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_crew_alien_recruit_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2M = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2M = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_56 = {
  id: id$2M,
  kind: kind$2M,
  use: use$2M,
  order: order$2M,
  name: name$2M,
  look: look$2M,
  group: group$2M,
  blood: blood$2M,
  nameTheme: nameTheme$2M,
  bio: bio$2M,
  body: body$2M,
  portrait: portrait$2M,
  notes: notes$2M,
  source: source$2M,
  finish: finish$2M,
  fixes: fixes$2M
};
const id$2L = "meshy_crewchronomage";
const kind$2L = "character";
const use$2L = "player";
const order$2L = 183;
const name$2L = "Lyra Vantis";
const look$2L = "core.crewchronomage";
const group$2L = "space";
const collection$b = "chrono";
const blood$2L = "red";
const nameTheme$2L = "wizard";
const bio$2L = "Rewinds a bad round. Never tells you how many times.";
const body$2L = "female";
const portrait$2L = { "yaw": 7, "pitch": -13.6, "distance": 1.405, "offset": [-6e-3, -0.032, 0], "pose": "idle" };
const notes$2L = `Drive intake of 2026-11-22, afternoon ("crew chrono mage rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations").`;
const source$2L = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_crew_chrono_mage_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2L = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2L = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_57 = {
  id: id$2L,
  kind: kind$2L,
  use: use$2L,
  order: order$2L,
  name: name$2L,
  look: look$2L,
  group: group$2L,
  collection: collection$b,
  blood: blood$2L,
  nameTheme: nameTheme$2L,
  bio: bio$2L,
  body: body$2L,
  portrait: portrait$2L,
  notes: notes$2L,
  source: source$2L,
  finish: finish$2L,
  fixes: fixes$2L
};
const id$2K = "meshy_crewcyborg";
const kind$2K = "character";
const use$2K = "player";
const order$2K = 166;
const name$2K = "Nova Kade";
const look$2K = "core.crewcyborg";
const group$2K = "space";
const collection$a = "chrono";
const blood$2K = "red";
const nameTheme$2K = "soldier";
const bio$2K = "Half circuitry, all attitude.";
const body$2K = "female";
const portrait$2K = { "yaw": 6.3, "pitch": -11.9, "distance": 1.396, "offset": [3e-3, -0.033, 0], "pose": "idle" };
const notes$2K = `Drive intake of 2026-11-21/22 ("crew blonde cyborg rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); "Crew Cyborg" until 2026-11-22, when the crew got its own names (owner, the lead's list). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$2K = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-21", "url": null, "file": "^Meshy_AI_crew_blonde_cyborg_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2K = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2K = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_58 = {
  id: id$2K,
  kind: kind$2K,
  use: use$2K,
  order: order$2K,
  name: name$2K,
  look: look$2K,
  group: group$2K,
  collection: collection$a,
  blood: blood$2K,
  nameTheme: nameTheme$2K,
  bio: bio$2K,
  body: body$2K,
  portrait: portrait$2K,
  notes: notes$2K,
  source: source$2K,
  finish: finish$2K,
  fixes: fixes$2K
};
const id$2J = "meshy_crewdemolitions";
const kind$2J = "character";
const use$2J = "player";
const order$2J = 167;
const name$2J = "Fuse Hollister";
const look$2J = "core.crewdemolitions";
const group$2J = "machines";
const blood$2J = "oil";
const nameTheme$2J = "robot";
const bio$2J = "If it stands, it can fall.";
const body$2J = "male";
const portrait$2J = { "yaw": 14.6, "pitch": -6.5, "distance": 1.345, "offset": [0, -0.03, 0], "pose": "idle" };
const notes$2J = `Drive intake of 2026-11-21/22 ("crew demolitions rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); "Crew Demolitions" until 2026-11-22, when the crew got its own names (owner, the lead's list). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then). Left the Chrono Crew for Machines (owner, 2026-11-25). In Machines it bleeds oil and its bots take the robot names, as every Machine (a sealed armour suit).`;
const source$2J = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_crew_demolitions_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2J = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2J = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_59 = {
  id: id$2J,
  kind: kind$2J,
  use: use$2J,
  order: order$2J,
  name: name$2J,
  look: look$2J,
  group: group$2J,
  blood: blood$2J,
  nameTheme: nameTheme$2J,
  bio: bio$2J,
  body: body$2J,
  portrait: portrait$2J,
  notes: notes$2J,
  source: source$2J,
  finish: finish$2J,
  fixes: fixes$2J
};
const id$2I = "meshy_crewgunslinger";
const kind$2I = "character";
const use$2I = "player";
const order$2I = 168;
const name$2I = "Dex Calloway";
const look$2I = "core.crewgunslinger";
const group$2I = "space";
const collection$9 = "chrono";
const blood$2I = "red";
const loadout$r = ["core.revolver"];
const nameTheme$2I = "cowboy";
const bio$2I = "Fastest draw in any century.";
const body$2I = "male";
const portrait$2I = { "yaw": 4.5, "pitch": -5, "distance": 1.375, "offset": [2e-3, -0.067, 9e-3], "pose": "idle" };
const notes$2I = `Drive intake of 2026-11-21/22 ("crew gunslinger rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); "Crew Gunslinger" until 2026-11-22, when the crew got its own names (owner, the lead's list). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$2I = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-21", "url": null, "file": "^Meshy_AI_crew_gunslinger_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2I = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2I = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_60 = {
  id: id$2I,
  kind: kind$2I,
  use: use$2I,
  order: order$2I,
  name: name$2I,
  look: look$2I,
  group: group$2I,
  collection: collection$9,
  blood: blood$2I,
  loadout: loadout$r,
  nameTheme: nameTheme$2I,
  bio: bio$2I,
  body: body$2I,
  portrait: portrait$2I,
  notes: notes$2I,
  source: source$2I,
  finish: finish$2I,
  fixes: fixes$2I
};
const id$2H = "meshy_crewk9";
const kind$2H = "character";
const use$2H = "player";
const order$2H = 219;
const name$2H = "Rocco Tickwell";
const look$2H = "core.crewk9";
const group$2H = "space";
const collection$8 = "chrono";
const blood$2H = "oil";
const nameTheme$2H = "dog";
const bio$2H = "Sniffs out a time leak a century away. Very good boy, every era.";
const body$2H = "male";
const size$L = "small";
const portrait$2H = { "yaw": 8.8, "pitch": -11.7, "distance": 1.572, "offset": [-0.013, -0.135, -3e-3], "pose": "idle" };
const notes$2H = `The Chrono Crew's K9 (owner, 2026-11-25: "the K9 is new chrono member"): 14 on the crew. Drive intake of 2026-11-25 ("crew k9 anthro rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-25: "all are the owner's own Meshy creations"; standing rule since 2026-11-22).`;
const source$2H = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_crew_k9_anthro_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2H = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2H = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_61 = {
  id: id$2H,
  kind: kind$2H,
  use: use$2H,
  order: order$2H,
  name: name$2H,
  look: look$2H,
  group: group$2H,
  collection: collection$8,
  blood: blood$2H,
  nameTheme: nameTheme$2H,
  bio: bio$2H,
  body: body$2H,
  size: size$L,
  portrait: portrait$2H,
  notes: notes$2H,
  source: source$2H,
  finish: finish$2H,
  fixes: fixes$2H
};
const id$2G = "meshy_crewmechanic";
const kind$2G = "character";
const use$2G = "player";
const order$2G = 169;
const name$2G = "Gears Okafor";
const look$2G = "core.crewmechanic";
const group$2G = "space";
const collection$7 = "chrono";
const blood$2G = "red";
const nameTheme$2G = "soldier";
const bio$2G = "Keeps the time machine running with a wrench and a prayer.";
const body$2G = "male";
const portrait$2G = { "yaw": 6.3, "pitch": -8.3, "distance": 1.605, "offset": [7e-3, -0.046, 0], "pose": "idle" };
const notes$2G = `Drive intake of 2026-11-21/22 ("crew mechanic rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); "Crew Mechanic" until 2026-11-22, when the crew got its own names (owner, the lead's list). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$2G = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-21", "url": null, "file": "^Meshy_AI_crew_mechanic_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2G = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2G = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_62 = {
  id: id$2G,
  kind: kind$2G,
  use: use$2G,
  order: order$2G,
  name: name$2G,
  look: look$2G,
  group: group$2G,
  collection: collection$7,
  blood: blood$2G,
  nameTheme: nameTheme$2G,
  bio: bio$2G,
  body: body$2G,
  portrait: portrait$2G,
  notes: notes$2G,
  source: source$2G,
  finish: finish$2G,
  fixes: fixes$2G
};
const id$2F = "meshy_crewmedic";
const kind$2F = "character";
const use$2F = "player";
const order$2F = 170;
const name$2F = "Doc Seraphine Vale";
const look$2F = "core.crewmedic";
const group$2F = "space";
const collection$6 = "chrono";
const blood$2F = "red";
const nameTheme$2F = "soldier";
const bio$2F = "Patches you up in any era.";
const body$2F = "female";
const portrait$2F = { "yaw": 8.1, "pitch": -12.5, "distance": 1.108, "offset": [1e-3, -0.064, 0], "pose": "idle" };
const notes$2F = `Drive intake of 2026-11-21/22 ("crew medic rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); "Crew Medic" until 2026-11-22, when the crew got its own names (owner, the lead's list). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$2F = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_crew_medic_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2F = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2F = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_63 = {
  id: id$2F,
  kind: kind$2F,
  use: use$2F,
  order: order$2F,
  name: name$2F,
  look: look$2F,
  group: group$2F,
  collection: collection$6,
  blood: blood$2F,
  nameTheme: nameTheme$2F,
  bio: bio$2F,
  body: body$2F,
  portrait: portrait$2F,
  notes: notes$2F,
  source: source$2F,
  finish: finish$2F,
  fixes: fixes$2F
};
const id$2E = "meshy_crewphase";
const kind$2E = "character";
const use$2E = "player";
const order$2E = 171;
const name$2E = "Flicker";
const look$2E = "core.crewphase";
const group$2E = "space";
const collection$5 = "chrono";
const blood$2E = "red";
const nameTheme$2E = "soldier";
const bio$2E = "Half here, half somewhen else.";
const body$2E = "male";
const portrait$2E = { "yaw": 7.4, "pitch": -17.2, "distance": 1.356, "offset": [1e-3, -0.033, 9e-3], "pose": "idle" };
const notes$2E = `Drive intake of 2026-11-21/22 ("crew phase shifted rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); "Crew Phase-Shifter" until 2026-11-22, when the crew got its own names (owner, the lead's list). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$2E = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-21", "url": null, "file": "^Meshy_AI_crew_phase_shifted_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2E = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2E = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_64 = {
  id: id$2E,
  kind: kind$2E,
  use: use$2E,
  order: order$2E,
  name: name$2E,
  look: look$2E,
  group: group$2E,
  collection: collection$5,
  blood: blood$2E,
  nameTheme: nameTheme$2E,
  bio: bio$2E,
  body: body$2E,
  portrait: portrait$2E,
  notes: notes$2E,
  source: source$2E,
  finish: finish$2E,
  fixes: fixes$2E
};
const id$2D = "meshy_crewpilot";
const kind$2D = "character";
const use$2D = "player";
const order$2D = 200;
const name$2D = "Juno Hartwell";
const look$2D = "core.crewpilot";
const group$2D = "space";
const collection$4 = "chrono";
const blood$2D = "red";
const nameTheme$2D = "soldier";
const bio$2D = "Can fly anything with wings, and a few things without.";
const body$2D = "female";
const portrait$2D = { "yaw": 5.7, "pitch": -14.9, "distance": 1.645, "offset": [2e-3, -0.047, 0], "pose": "idle" };
const notes$2D = `Drive intake of 2026-11-25 ("crew pilot v2 rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Chrono Crew (owner, 2026-11-25: one of the two new members that bring the team to 14). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$2D = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_crew_pilot_v2_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2D = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2D = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_65 = {
  id: id$2D,
  kind: kind$2D,
  use: use$2D,
  order: order$2D,
  name: name$2D,
  look: look$2D,
  group: group$2D,
  collection: collection$4,
  blood: blood$2D,
  nameTheme: nameTheme$2D,
  bio: bio$2D,
  body: body$2D,
  portrait: portrait$2D,
  notes: notes$2D,
  source: source$2D,
  finish: finish$2D,
  fixes: fixes$2D
};
const id$2C = "meshy_crewquartermaster";
const kind$2C = "character";
const use$2C = "player";
const order$2C = 182;
const name$2C = "Mags Petrov";
const look$2C = "core.crewquartermaster";
const group$2C = "space";
const collection$3 = "chrono";
const blood$2C = "oil";
const nameTheme$2C = "soldier";
const bio$2C = "Has a spare for everything, and a receipt for the spare.";
const body$2C = "female";
const portrait$2C = { "yaw": 7.8, "pitch": -14.3, "distance": 1.656, "offset": [-6e-3, -0.06, 0], "pose": "idle" };
const notes$2C = `Drive intake of 2026-11-22, afternoon ("crew quartermaster rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations").`;
const source$2C = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_crew_quartermaster_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2C = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2C = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_66 = {
  id: id$2C,
  kind: kind$2C,
  use: use$2C,
  order: order$2C,
  name: name$2C,
  look: look$2C,
  group: group$2C,
  collection: collection$3,
  blood: blood$2C,
  nameTheme: nameTheme$2C,
  bio: bio$2C,
  body: body$2C,
  portrait: portrait$2C,
  notes: notes$2C,
  source: source$2C,
  finish: finish$2C,
  fixes: fixes$2C
};
const id$2B = "meshy_crewrecon";
const kind$2B = "character";
const use$2B = "player";
const order$2B = 172;
const name$2B = "Wren Halloway";
const look$2B = "core.crewrecon";
const group$2B = "space";
const collection$2 = "chrono";
const blood$2B = "red";
const nameTheme$2B = "soldier";
const bio$2B = "Sees you before you see the map.";
const body$2B = "male";
const portrait$2B = { "yaw": 11.2, "pitch": -19.7, "distance": 1.139, "offset": [-3e-3, -0.011, 0], "pose": "idle" };
const notes$2B = `Drive intake of 2026-11-21/22 ("crew recon specialist rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); "Crew Recon" until 2026-11-22, when the crew got its own names (owner, the lead's list). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$2B = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-21", "url": null, "file": "^Meshy_AI_crew_recon_specialist_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2B = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2B = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_67 = {
  id: id$2B,
  kind: kind$2B,
  use: use$2B,
  order: order$2B,
  name: name$2B,
  look: look$2B,
  group: group$2B,
  collection: collection$2,
  blood: blood$2B,
  nameTheme: nameTheme$2B,
  bio: bio$2B,
  body: body$2B,
  portrait: portrait$2B,
  notes: notes$2B,
  source: source$2B,
  finish: finish$2B,
  fixes: fixes$2B
};
const id$2A = "meshy_croakley";
const kind$2A = "character";
const use$2A = "player";
const order$2A = 58;
const name$2A = "Croakley";
const look$2A = "core.croakley";
const group$2A = "animals";
const blood$2A = "red";
const nameTheme$2A = "frog";
const bio$2A = "Traded the bait shop for camo paint. The pond has never been safer, or louder.";
const body$2A = "male";
const size$K = "small";
const portrait$2A = { "yaw": 14.6, "pitch": -16, "distance": 1.871, "offset": [0, -0.08, 0], "pose": "idle" };
const notes$2A = `New model 2026-11-25 (owner: "many are replacements for what we currently have"; id, name and place kept, as Thornweaver's and Anoobys's swaps). Croakley's model until 2026-11-25 ("T Pose Frog in Suspenders", Meshy Community CC0) no longer ships (a community model, not the owner's: owner, 2026-11-25, only the owner's own retired models stay as MapMaker figures). Drive intake of 2026-11-25 ("jungle commando croakley 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-25: "all are the owner's own Meshy creations"; standing rule since 2026-11-22).`;
const source$2A = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_jungle_commando_croakley_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2A = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2A = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_68 = {
  id: id$2A,
  kind: kind$2A,
  use: use$2A,
  order: order$2A,
  name: name$2A,
  look: look$2A,
  group: group$2A,
  blood: blood$2A,
  nameTheme: nameTheme$2A,
  bio: bio$2A,
  body: body$2A,
  size: size$K,
  portrait: portrait$2A,
  notes: notes$2A,
  source: source$2A,
  finish: finish$2A,
  fixes: fixes$2A
};
const id$2z = "meshy_crtrobot";
const kind$2z = "character";
const use$2z = "player";
const order$2z = 82;
const name$2z = "CRT Robot";
const look$2z = "core.crtrobot";
const group$2z = "machines";
const blood$2z = "oil";
const nameTheme$2z = "robot";
const bio$2z = "Runs on vacuum tubes and spite. The screen shows what it thinks of you.";
const body$2z = "male";
const portrait$2z = { "yaw": 14.6, "pitch": -4, "distance": 1.442, "offset": [0, -0.03, 0], "pose": "idle" };
const notes$2z = `Drive batch of 2026-11-01 evening ("crt robot remeshed", textured, unrigged, 10k triangles): rigged here from T-pose landmarks found on the mesh. Name a placeholder from the Roster Board. Rebuilt 2026-11-05 (intake step 2b) from the re-rigged download "crt robot rigged" (Meshy rig, Mixamo skeleton; its clips not used). Licence: Meshy, owned (owner, 2026-11-26: the owner's own model; recorded as Meshy Community CC0 until then).`;
const source$2z = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-01", "url": null, "file": "^Meshy_AI_crt_robot_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2z = { "metallic": 0.4, "roughness": 0.55 };
const fixes$2z = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "lod": 0.35, "feet": true, "skin": { "hinge": ["legs", "arms"] } };
const __vite_glob_0_69 = {
  id: id$2z,
  kind: kind$2z,
  use: use$2z,
  order: order$2z,
  name: name$2z,
  look: look$2z,
  group: group$2z,
  blood: blood$2z,
  nameTheme: nameTheme$2z,
  bio: bio$2z,
  body: body$2z,
  portrait: portrait$2z,
  notes: notes$2z,
  source: source$2z,
  finish: finish$2z,
  fixes: fixes$2z
};
const id$2y = "meshy_crushinator";
const kind$2y = "character";
const use$2y = "player";
const order$2y = 311;
const name$2y = "Crushinator 4000";
const look$2y = "core.crushinator";
const group$2y = "machines";
const blood$2y = "oil";
const nameTheme$2y = "robot";
const bio$2y = "The 4000 is how many things it crushed before breakfast.";
const body$2y = "male";
const size$J = "large";
const portrait$2y = { "yaw": 11.5, "pitch": -5.5, "distance": 1.486, "offset": [0.014, -0.103, 0], "pose": "idle" };
const notes$2y = `New 2026-11-30 as Crushinator 4000 (the download's label: "Crushinator 4000"; a made-up name, per the naming rule) (owner's character round (e), T-pose folder, 2026-11-28 15:28-15:53 UTC). Drive intake ("Crushinator 4000", as the owner named it; Drive 1PYTlwCUneeFa3p7aEv4L3Xpn8jnZC9V_; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). In subfolder Meshy_AI_assets_20261128_152858 as \`Meshy_AI_Meshy_Merged_Animations.glb\` (one name for all: saved by its Drive id). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$2y = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-28", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1PYTlwCUneeFa3p7aEv4L3Xpn8jnZC9V_\\.glb$" };
const finish$2y = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2y = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "skin": { "hinge": ["legs", "arms"] } };
const __vite_glob_0_70 = {
  id: id$2y,
  kind: kind$2y,
  use: use$2y,
  order: order$2y,
  name: name$2y,
  look: look$2y,
  group: group$2y,
  blood: blood$2y,
  nameTheme: nameTheme$2y,
  bio: bio$2y,
  body: body$2y,
  size: size$J,
  portrait: portrait$2y,
  notes: notes$2y,
  source: source$2y,
  finish: finish$2y,
  fixes: fixes$2y
};
const id$2x = "meshy_crystalalien";
const kind$2x = "character";
const use$2x = "player";
const order$2x = 312;
const name$2x = "Quartzanox";
const look$2x = "core.crystalalien";
const group$2x = "space";
const blood$2x = "blue";
const nameTheme$2x = "alien";
const bio$2x = "Grows a new spike for every grudge. It has a lot of spikes.";
const body$2x = "male";
const size$I = "large";
const portrait$2x = { "yaw": 8.5, "pitch": -1.5, "distance": 1.069, "offset": [0, -0.1, 0], "pose": "idle" };
const notes$2x = `New 2026-11-30 as Quartzanox (the download's label: "Crystalline Rock Alien"; a made-up name, per the naming rule) (owner's character round (e), T-pose folder, 2026-11-28 15:28-15:53 UTC). Drive intake ("Crystalline Rock Alien", as the owner named it; Drive 1i6vBZlBaMAn_4jF5JSmK-XECU9FDxdhO; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). In subfolder Meshy_AI_assets_20261128_152858 as \`Meshy_AI_Meshy_Merged_Animations.glb\` (one name for all: saved by its Drive id). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$2x = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-28", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1i6vBZlBaMAn_4jF5JSmK-XECU9FDxdhO\\.glb$" };
const finish$2x = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2x = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_71 = {
  id: id$2x,
  kind: kind$2x,
  use: use$2x,
  order: order$2x,
  name: name$2x,
  look: look$2x,
  group: group$2x,
  blood: blood$2x,
  nameTheme: nameTheme$2x,
  bio: bio$2x,
  body: body$2x,
  size: size$I,
  portrait: portrait$2x,
  notes: notes$2x,
  source: source$2x,
  finish: finish$2x,
  fixes: fixes$2x
};
const id$2w = "meshy_cyberlion";
const kind$2w = "character";
const use$2w = "player";
const order$2w = 138;
const name$2w = "Cyber Lion";
const look$2w = "core.cyberlion";
const group$2w = "animals";
const blood$2w = "red";
const nameTheme$2w = "cat";
const bio$2w = "King of the jungle, version two. Now with fewer feelings.";
const body$2w = "male";
const size$H = "large";
const portrait$2w = { "yaw": 14.6, "pitch": -3.5, "distance": 1.292, "offset": [-8e-3, -0.09, 1e-3], "pose": "idle" };
const notes$2w = `New model 2026-11-25 (owner: "many are replacements for what we currently have"; id, name and place kept, as Thornweaver's and Anoobys's swaps). Cyber Lion's model until 2026-11-25 ("Cyber Lion", Meshy Community CC0) no longer ships (a community model, not the owner's: owner, 2026-11-25, only the owner's own retired models stay as MapMaker figures). Drive intake of 2026-11-25 ("futuristic cyber lion 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-25: "all are the owner's own Meshy creations"; standing rule since 2026-11-22).`;
const source$2w = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_futuristic_cyber_lion_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2w = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2w = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_72 = {
  id: id$2w,
  kind: kind$2w,
  use: use$2w,
  order: order$2w,
  name: name$2w,
  look: look$2w,
  group: group$2w,
  blood: blood$2w,
  nameTheme: nameTheme$2w,
  bio: bio$2w,
  body: body$2w,
  size: size$H,
  portrait: portrait$2w,
  notes: notes$2w,
  source: source$2w,
  finish: finish$2w,
  fixes: fixes$2w
};
const id$2v = "meshy_cymbalmonkey";
const kind$2v = "character";
const use$2v = "player";
const order$2v = 237;
const name$2v = "Clangers";
const look$2v = "core.cymbalmonkey";
const group$2v = "toys";
const blood$2v = "oil";
const nameTheme$2v = "monkey";
const bio$2v = "You will hear him coming. Then you will hear nothing else.";
const body$2v = "male";
const portrait$2v = { "yaw": 14.6, "pitch": -8, "distance": 1.146, "offset": [0, -0.09, 0], "pose": "idle" };
const notes$2v = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("Rigged Cymbal Monkey", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2v = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_Rigged__Cymbal_Monkey_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2v = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2v = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_73 = {
  id: id$2v,
  kind: kind$2v,
  use: use$2v,
  order: order$2v,
  name: name$2v,
  look: look$2v,
  group: group$2v,
  blood: blood$2v,
  nameTheme: nameTheme$2v,
  bio: bio$2v,
  body: body$2v,
  portrait: portrait$2v,
  notes: notes$2v,
  source: source$2v,
  finish: finish$2v,
  fixes: fixes$2v
};
const id$2u = "meshy_dale";
const kind$2u = "character";
const use$2u = "player";
const order$2u = 29;
const name$2u = "Cai";
const look$2u = "core.dale";
const group$2u = "folk";
const blood$2u = "red";
const nameTheme$2u = "townsfolk";
const bio$2u = "Came in to fix the vending machine. Has been winning ever since.";
const body$2u = "male";
const portrait$2u = { "yaw": 4.3, "pitch": -9.4, "distance": 1.225, "offset": [1e-3, -0.016, 0], "pose": "idle" };
const notes$2u = `New model 2026-11-26 (owner's 11-26 batch: replaced in place, id, name and place kept). Cal's model until 2026-11-26 (a Meshy Community CC0 model "t pose") no longer ships (retired characters are removed, owner 2026-11-26). Drive intake of 2026-11-26 ("cal rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2u = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_cal_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2u = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2u = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_74 = {
  id: id$2u,
  kind: kind$2u,
  use: use$2u,
  order: order$2u,
  name: name$2u,
  look: look$2u,
  group: group$2u,
  blood: blood$2u,
  nameTheme: nameTheme$2u,
  bio: bio$2u,
  body: body$2u,
  portrait: portrait$2u,
  notes: notes$2u,
  source: source$2u,
  finish: finish$2u,
  fixes: fixes$2u
};
const id$2t = "meshy_dapper";
const kind$2t = "character";
const use$2t = "player";
const order$2t = 3;
const name$2t = "Dapper Dan";
const look$2t = "core.dapper";
const group$2t = "folk";
const blood$2t = "red";
const nameTheme$2t = "gangster";
const bio$2t = "Chicago, 1927. Runs the numbers, the speakeasy and, lately, the leaderboard.";
const body$2t = "male";
const portrait$2t = { "yaw": 4.7, "pitch": -13.5, "distance": 1.374, "offset": [-3e-3, -3e-3, 0], "pose": "idle" };
const notes$2t = `The owner's own Meshy model. Rebuilt 2026-11-01 from the owner's new rigged download ("dapper man rigged", All Animations, 10.3k triangles, 4096 px maps; Mixamo joint names read as Meshy's): the first build's Meshy tasks (preview 01a17408-78ca-7473-b379-648d7e9aa349, rig 01a1740d-0845-7780-8c84-b7f26c5ea616) no longer fetch on this key. Model-quality settings: the whole download kept, 1024 px normal map, head and hands their larger shares. Rebuilt 2026-11-05 (intake step 2b) from the re-rigged download "dapper man rigged" (Meshy rig, Mixamo skeleton; its clips not used). Licence (the owner's rule, 2026-11-06: models from the owner's Drive are Meshy Community CC0 unless the owner says they made them): recorded as Meshy Community, CC0 per the owner; it was recorded as owned before, with no record of the owner saying they made it (provenance audit, HANDOFF.md "Intake of 2026-11-06"). Post URL pending; if the owner made it, it goes back to owned. Licence: Meshy, owned (owner, 2026-11-26: the owner's own model; recorded as Meshy Community CC0 until then).`;
const source$2t = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-01", "url": null, "file": "^Meshy_AI_dapper_man_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2t = { "metallic": 0.05, "roughness": 0.7 };
const fixes$2t = { "triangles": 16e3, "feet": true, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25 };
const __vite_glob_0_75 = {
  id: id$2t,
  kind: kind$2t,
  use: use$2t,
  order: order$2t,
  name: name$2t,
  look: look$2t,
  group: group$2t,
  blood: blood$2t,
  nameTheme: nameTheme$2t,
  bio: bio$2t,
  body: body$2t,
  portrait: portrait$2t,
  notes: notes$2t,
  source: source$2t,
  finish: finish$2t,
  fixes: fixes$2t
};
const id$2s = "meshy_darkastronaut";
const kind$2s = "character";
const use$2s = "player";
const order$2s = 115;
const name$2s = "Starfarer";
const look$2s = "core.darkastronaut";
const group$2s = "space";
const blood$2s = "red";
const loadout$q = ["core.laser_rifle"];
const nameTheme$2s = "soldier";
const bio$2s = "Came back from the far side of the Moon with a new suit, a purple glow and no explanation.";
const body$2s = "male";
const portrait$2s = { "yaw": 14.6, "pitch": 0.5, "distance": 1.428, "offset": [0, -0.035, 0], "pose": "idle" };
const notes$2s = `New model 2026-11-26 (owner: the two astronaut uploads replace the three astronauts; the future one is Starfarer's; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "a meticulously detailed astronaut with a") no longer ships. Drive intake of 2026-11-26 ("Future Astronaut Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2s = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Future_Astronaut_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2s = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2s = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_76 = {
  id: id$2s,
  kind: kind$2s,
  use: use$2s,
  order: order$2s,
  name: name$2s,
  look: look$2s,
  group: group$2s,
  blood: blood$2s,
  loadout: loadout$q,
  nameTheme: nameTheme$2s,
  bio: bio$2s,
  body: body$2s,
  portrait: portrait$2s,
  notes: notes$2s,
  source: source$2s,
  finish: finish$2s,
  fixes: fixes$2s
};
const id$2r = "meshy_detectiveduck";
const kind$2r = "character";
const use$2r = "player";
const order$2r = 215;
const name$2r = "Det. Drake Montego";
const look$2r = "core.detectiveduck";
const group$2r = "animals";
const blood$2r = "red";
const nameTheme$2r = "critter";
const bio$2r = "Pastel suit, cold case, hot lead.";
const body$2r = "male";
const portrait$2r = { "yaw": 14.6, "pitch": -8.5, "distance": 1.596, "offset": [7e-3, -0.026, 0], "pose": "idle" };
const notes$2r = `Drive intake of 2026-11-25 ("miami vice detective duck 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$2r = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_miami_vice_detective_duck_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2r = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2r = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_77 = {
  id: id$2r,
  kind: kind$2r,
  use: use$2r,
  order: order$2r,
  name: name$2r,
  look: look$2r,
  group: group$2r,
  blood: blood$2r,
  nameTheme: nameTheme$2r,
  bio: bio$2r,
  body: body$2r,
  portrait: portrait$2r,
  notes: notes$2r,
  source: source$2r,
  finish: finish$2r,
  fixes: fixes$2r
};
const id$2q = "meshy_eagleace";
const kind$2q = "character";
const use$2q = "player";
const order$2q = 252;
const name$2q = "Ace Featherstone";
const look$2q = "core.eagleace";
const group$2q = "animals";
const blood$2q = "red";
const nameTheme$2q = "critter";
const bio$2q = "Twelve kills painted on the cockpit and two on the hat.";
const body$2q = "male";
const portrait$2q = { "yaw": 14.6, "pitch": -2, "distance": 1.676, "offset": [-2e-3, -0.072, 0], "pose": "idle" };
const notes$2q = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("eagle ace rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2q = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_eagle_ace_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2q = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2q = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_78 = {
  id: id$2q,
  kind: kind$2q,
  use: use$2q,
  order: order$2q,
  name: name$2q,
  look: look$2q,
  group: group$2q,
  blood: blood$2q,
  nameTheme: nameTheme$2q,
  bio: bio$2q,
  body: body$2q,
  portrait: portrait$2q,
  notes: notes$2q,
  source: source$2q,
  finish: finish$2q,
  fixes: fixes$2q
};
const id$2p = "meshy_eagleclan";
const kind$2p = "character";
const use$2p = "player";
const order$2p = 207;
const name$2p = "Talon Skycrest";
const look$2p = "core.eagleclan";
const group$2p = "historical";
const blood$2p = "red";
const loadout$p = ["core.spear"];
const nameTheme$2p = "myth";
const bio$2p = "Strikes from above, then is above again.";
const body$2p = "male";
const portrait$2p = { "yaw": -2, "pitch": -20, "distance": 1.267, "offset": [0.023, -0.101, -1e-3], "pose": "idle" };
const notes$2p = `Drive intake of 2026-11-25 ("EagleClanRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$2p = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_EagleClanRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2p = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2p = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_79 = {
  id: id$2p,
  kind: kind$2p,
  use: use$2p,
  order: order$2p,
  name: name$2p,
  look: look$2p,
  group: group$2p,
  blood: blood$2p,
  loadout: loadout$p,
  nameTheme: nameTheme$2p,
  bio: bio$2p,
  body: body$2p,
  portrait: portrait$2p,
  notes: notes$2p,
  source: source$2p,
  finish: finish$2p,
  fixes: fixes$2p
};
const id$2o = "meshy_easterbunny";
const kind$2o = "character";
const use$2o = "player";
const order$2o = 293;
const name$2o = "Hopsworth Eggleton";
const look$2o = "core.easterbunny";
const group$2o = "holiday";
const blood$2o = "red";
const nameTheme$2o = "critter";
const bio$2o = "Hides the eggs. Finds the enemy.";
const body$2o = "male";
const size$G = "small";
const portrait$2o = { "yaw": 14.6, "pitch": 3.6, "distance": 1.158, "offset": [-0.01, -0.145, -3e-3], "pose": "idle" };
const notes$2o = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("Rigged TS2 Easter Bunny", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2o = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Rigged_TS2_Easter_Bunny_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2o = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2o = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_80 = {
  id: id$2o,
  kind: kind$2o,
  use: use$2o,
  order: order$2o,
  name: name$2o,
  look: look$2o,
  group: group$2o,
  blood: blood$2o,
  nameTheme: nameTheme$2o,
  bio: bio$2o,
  body: body$2o,
  size: size$G,
  portrait: portrait$2o,
  notes: notes$2o,
  source: source$2o,
  finish: finish$2o,
  fixes: fixes$2o
};
const id$2n = "meshy_einstein";
const kind$2n = "character";
const use$2n = "player";
const order$2n = 229;
const name$2n = "Albert Einstein";
const look$2n = "core.einstein";
const group$2n = "historical";
const blood$2n = "red";
const nameTheme$2n = "townsfolk";
const bio$2n = "Everything is relative, especially your chances.";
const body$2n = "male";
const portrait$2n = { "yaw": 12, "pitch": -15.6, "distance": 1.231, "offset": [-1e-3, -0.063, 0], "pose": "idle" };
const notes$2n = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("AlbertEinsteinRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2n = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_AlbertEinsteinRigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2n = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2n = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_81 = {
  id: id$2n,
  kind: kind$2n,
  use: use$2n,
  order: order$2n,
  name: name$2n,
  look: look$2n,
  group: group$2n,
  blood: blood$2n,
  nameTheme: nameTheme$2n,
  bio: bio$2n,
  body: body$2n,
  portrait: portrait$2n,
  notes: notes$2n,
  source: source$2n,
  finish: finish$2n,
  fixes: fixes$2n
};
const id$2m = "meshy_elder";
const kind$2m = "character";
const use$2m = "player";
const order$2m = 9;
const name$2m = "Elder Tomo";
const look$2m = "core.elder";
const group$2m = "folk";
const blood$2m = "red";
const loadout$o = ["core.katana"];
const nameTheme$2m = "ninja";
const bio$2m = "Has meditated on this map for forty years. Knows where you will peek before you do.";
const body$2m = "male";
const portrait$2m = { "yaw": 13.3, "pitch": -16.6, "distance": 1.079, "offset": [9e-3, -0.089, 0], "pose": "idle" };
const notes$2m = `Elder Tomo's model since 2026-11-25 (owner: "elder tomo rigged", uploaded 2026-11-25, replaces his model; id, name, size and place kept, as Pip Quickfoot's and Thornweaver's swaps were; was the Meshy community "Elder T-pose", CC0, rebuilt 2026-11-01 from its T-pose landmarks). Built from the Drive download "elder tomo rigged" (rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$2m = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_elder_tomo_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2m = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2m = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_82 = {
  id: id$2m,
  kind: kind$2m,
  use: use$2m,
  order: order$2m,
  name: name$2m,
  look: look$2m,
  group: group$2m,
  blood: blood$2m,
  loadout: loadout$o,
  nameTheme: nameTheme$2m,
  bio: bio$2m,
  body: body$2m,
  portrait: portrait$2m,
  notes: notes$2m,
  source: source$2m,
  finish: finish$2m,
  fixes: fixes$2m
};
const id$2l = "meshy_elephantwarrior";
const kind$2l = "character";
const use$2l = "player";
const order$2l = 128;
const name$2l = "Tusk";
const look$2l = "core.elephantwarrior";
const group$2l = "animals";
const blood$2l = "red";
const nameTheme$2l = "barbarian";
const bio$2l = "Never forgets a face, especially one that is not on the list.";
const body$2l = "male";
const size$F = "large";
const portrait$2l = { "yaw": 10.1, "pitch": -1, "distance": 1.292, "offset": [0, -0.032, 0], "pose": "idle" };
const notes$2l = `New model 2026-11-25 (owner: "many are replacements for what we currently have"; id, name and place kept, as Thornweaver's and Anoobys's swaps). Elephant Warrior's model until 2026-11-25 ("Elephant Warrior", Meshy Community CC0) no longer ships (a community model, not the owner's: owner, 2026-11-25, only the owner's own retired models stay as MapMaker figures). Drive intake of 2026-11-25 ("bouncer elephant 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-25: "all are the owner's own Meshy creations"; standing rule since 2026-11-22). Renamed Ellis Velvetrope (owner, 2026-11-25: Elephant Warrior renamed to a fun personal name that fits the new model, a bouncer; was Elephant Warrior). Pistol hold (2026-11-26): broad shoulders put the support hand 10 cm short of the pistol, so the shooting hand holds it 10 cm in toward the middle (\`fixes.holdPistol\`).`;
const source$2l = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_bouncer_elephant_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2l = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2l = { "holdPistol": { "out": -0.1 }, "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_83 = {
  id: id$2l,
  kind: kind$2l,
  use: use$2l,
  order: order$2l,
  name: name$2l,
  look: look$2l,
  group: group$2l,
  blood: blood$2l,
  nameTheme: nameTheme$2l,
  bio: bio$2l,
  body: body$2l,
  size: size$F,
  portrait: portrait$2l,
  notes: notes$2l,
  source: source$2l,
  finish: finish$2l,
  fixes: fixes$2l
};
const id$2k = "meshy_elf";
const kind$2k = "character";
const use$2k = "player";
const order$2k = 289;
const name$2k = "Jingle Tinsel";
const look$2k = "core.elf";
const group$2k = "holiday";
const blood$2k = "red";
const nameTheme$2k = "townsfolk";
const bio$2k = "Builds the toys, tests the toys, keeps the best ones.";
const body$2k = "male";
const size$E = "small";
const portrait$2k = { "yaw": 9.5, "pitch": -6.5, "distance": 1.659, "offset": [0, -0.09, 0], "pose": "idle" };
const notes$2k = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("Rigged TS2 Elf", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2k = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Rigged_TS2_Elf_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2k = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2k = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_84 = {
  id: id$2k,
  kind: kind$2k,
  use: use$2k,
  order: order$2k,
  name: name$2k,
  look: look$2k,
  group: group$2k,
  blood: blood$2k,
  nameTheme: nameTheme$2k,
  bio: bio$2k,
  body: body$2k,
  size: size$E,
  portrait: portrait$2k,
  notes: notes$2k,
  source: source$2k,
  finish: finish$2k,
  fixes: fixes$2k
};
const id$2j = "meshy_emeraldrobot";
const kind$2j = "character";
const use$2j = "player";
const order$2j = 100;
const name$2j = "Emerald Robot";
const look$2j = "core.emeraldrobot";
const group$2j = "machines";
const blood$2j = "oil";
const nameTheme$2j = "robot";
const bio$2j = "Polished to a mirror shine. Every scratch is a story, and it remembers every one of them.";
const body$2j = "male";
const portrait$2j = { "yaw": 14.6, "pitch": -5, "distance": 1.305, "offset": [0, -0.13, 0], "pose": "idle" };
const notes$2j = `New model 2026-11-26 (owner: Emerald Robot's replacement; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "Emerald Robot") no longer ships. Drive intake of 2026-11-26 ("Chappie Scout Robot Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2j = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Chappie_Scout_Robot_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2j = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2j = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "skin": { "hinge": ["legs", "arms"] } };
const __vite_glob_0_85 = {
  id: id$2j,
  kind: kind$2j,
  use: use$2j,
  order: order$2j,
  name: name$2j,
  look: look$2j,
  group: group$2j,
  blood: blood$2j,
  nameTheme: nameTheme$2j,
  bio: bio$2j,
  body: body$2j,
  portrait: portrait$2j,
  notes: notes$2j,
  source: source$2j,
  finish: finish$2j,
  fixes: fixes$2j
};
const id$2i = "meshy_emir";
const kind$2i = "character";
const use$2i = "player";
const order$2i = 247;
const name$2i = "Emir Tariq Falconsword";
const look$2i = "core.emir";
const group$2i = "historical";
const blood$2i = "red";
const loadout$n = ["core.scimitar"];
const nameTheme$2i = "knight";
const bio$2i = "Holds the walls, the wells and the high ground.";
const body$2i = "male";
const portrait$2i = { "yaw": 11.2, "pitch": -14.5, "distance": 1.236, "offset": [-5e-3, -0.081, 0], "pose": "idle" };
const notes$2i = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("Muslim Warlord Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2i = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_Muslim_Warlord_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2i = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2i = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_86 = {
  id: id$2i,
  kind: kind$2i,
  use: use$2i,
  order: order$2i,
  name: name$2i,
  look: look$2i,
  group: group$2i,
  blood: blood$2i,
  loadout: loadout$n,
  nameTheme: nameTheme$2i,
  bio: bio$2i,
  body: body$2i,
  portrait: portrait$2i,
  notes: notes$2i,
  source: source$2i,
  finish: finish$2i,
  fixes: fixes$2i
};
const id$2h = "meshy_facelessspirit";
const kind$2h = "character";
const use$2h = "player";
const order$2h = 271;
const name$2h = "Mujina";
const look$2h = "core.facelessspirit";
const group$2h = "horror";
const blood$2h = "spirit";
const nameTheme$2h = "myth";
const bio$2h = "Turns around to ask for directions. That is when you see there is no face.";
const body$2h = "female";
const locomotion$5 = "hover";
const hover$2 = 0.3;
const portrait$2h = { "yaw": 12.5, "pitch": -9, "distance": 1.472, "offset": [0, -0.035, 0], "pose": "idle" };
const notes$2h = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("japanese faceless spirit rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2h = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_japanese_faceless_spirit_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2h = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2h = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_87 = {
  id: id$2h,
  kind: kind$2h,
  use: use$2h,
  order: order$2h,
  name: name$2h,
  look: look$2h,
  group: group$2h,
  blood: blood$2h,
  nameTheme: nameTheme$2h,
  bio: bio$2h,
  body: body$2h,
  locomotion: locomotion$5,
  hover: hover$2,
  portrait: portrait$2h,
  notes: notes$2h,
  source: source$2h,
  finish: finish$2h,
  fixes: fixes$2h
};
const id$2g = "meshy_fearsomeundead";
const kind$2g = "character";
const use$2g = "player";
const order$2g = 99;
const name$2g = "Fearsome Undead";
const look$2g = "core.fearsomeundead";
const group$2g = "horror";
const blood$2g = "red";
const nameTheme$2g = "undead";
const bio$2g = "Dug himself out for one more round. He plans to stay for several.";
const body$2g = "male";
const portrait$2g = { "yaw": 3.8, "pitch": -12.4, "distance": 1.279, "offset": [1e-3, -9e-3, 0], "pose": "idle" };
const notes$2g = `Drive, 2026-11-02 ("Fearsome Undead", rigged; the owner's download "Meshy_AI_Fearsome_Undead_All_Animations.glb"). A rigged Meshy download ("All Animations": Mixamo joint names, read as Meshy's; its finger joints are not used: the hands are fitted by hands.mjs). A CC0 Meshy community model that the owner rigged and animated on their Meshy account (licence per the owner, 2 Nov), like the clip set's sources (content/clip-sets/shooter.json, where its clips were measured). It moves with the shared clip set. Hands: wide claws already bent in the download (mitten); curl 1 (measured 0.64 and 0.88: the support hand stayed splayed). Grip audit 0. Name a placeholder. MapMaker only since 2026-11-26 (owner: "npc options in map maker and not playable as characters"; \`npcOnly\`): placed as a figure or a map's own bot, off Character Select, automatic picks, bot types and Roulette.`;
const source$2g = { "license": "CC0", "author": "Meshy community (author not recorded; CC0 per the owner)", "community": { "model": "Fearsome Undead" }, "date": "2026-11-02", "url": null, "file": "^Meshy_AI_Fearsome_Undead_All_Animations(-\\d+)?\\.glb$" };
const finish$2g = { "metallic": 0.05, "roughness": 0.75 };
const fixes$2g = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "hands": { "curl": 1 } };
const npcOnly$3 = true;
const __vite_glob_0_88 = {
  id: id$2g,
  kind: kind$2g,
  use: use$2g,
  order: order$2g,
  name: name$2g,
  look: look$2g,
  group: group$2g,
  blood: blood$2g,
  nameTheme: nameTheme$2g,
  bio: bio$2g,
  body: body$2g,
  portrait: portrait$2g,
  notes: notes$2g,
  source: source$2g,
  finish: finish$2g,
  fixes: fixes$2g,
  npcOnly: npcOnly$3
};
const id$2f = "meshy_femalepirate";
const kind$2f = "character";
const use$2f = "player";
const order$2f = 232;
const name$2f = "Scarlet Brinewell";
const look$2f = "core.femalepirate";
const group$2f = "historical";
const blood$2f = "red";
const loadout$m = ["core.scimitar", "core.flintlock_pistol"];
const nameTheme$2f = "pirate";
const bio$2f = "Took the ship, kept the parrot, sank the rest.";
const body$2f = "female";
const portrait$2f = { "yaw": 11.2, "pitch": -16.9, "distance": 1.32, "offset": [5e-3, -0.083, 0], "pose": "idle" };
const notes$2f = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("rigged female pirate", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22). Moved to the Pirates row (2026-11-26 evening, owner).`;
const source$2f = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_rigged_female_pirate_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2f = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2f = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_89 = {
  id: id$2f,
  kind: kind$2f,
  use: use$2f,
  order: order$2f,
  name: name$2f,
  look: look$2f,
  group: group$2f,
  blood: blood$2f,
  loadout: loadout$m,
  nameTheme: nameTheme$2f,
  bio: bio$2f,
  body: body$2f,
  portrait: portrait$2f,
  notes: notes$2f,
  source: source$2f,
  finish: finish$2f,
  fixes: fixes$2f
};
const id$2e = "meshy_fennec";
const kind$2e = "character";
const use$2e = "player";
const order$2e = 210;
const name$2e = "Fenn";
const look$2e = "core.fennec";
const group$2e = "animals";
const blood$2e = "red";
const nameTheme$2e = "critter";
const bio$2e = "Wins every desert rally, and hears the others coming a mile off.";
const body$2e = "male";
const size$D = "small";
const portrait$2e = { "yaw": 10.2, "pitch": -9.9, "distance": 1.4, "offset": [-0.013, -0.158, 3e-3], "pose": "idle" };
const notes$2e = `Drive intake of 2026-11-25 ("desert rally fennec 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$2e = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_desert_rally_fennec_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2e = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2e = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_90 = {
  id: id$2e,
  kind: kind$2e,
  use: use$2e,
  order: order$2e,
  name: name$2e,
  look: look$2e,
  group: group$2e,
  blood: blood$2e,
  nameTheme: nameTheme$2e,
  bio: bio$2e,
  body: body$2e,
  size: size$D,
  portrait: portrait$2e,
  notes: notes$2e,
  source: source$2e,
  finish: finish$2e,
  fixes: fixes$2e
};
const id$2d = "meshy_firstmate";
const kind$2d = "character";
const use$2d = "player";
const order$2d = 295;
const name$2d = "Mr. Gideon Tarr";
const look$2d = "core.firstmate";
const group$2d = "historical";
const blood$2d = "red";
const loadout$l = ["core.scimitar", "core.flintlock_pistol"];
const nameTheme$2d = "pirate";
const bio$2d = "Does what the captain says, and remembers everything he forgot to say.";
const body$2d = "male";
const portrait$2d = { "yaw": 7.3, "pitch": -12.5, "distance": 1.425, "offset": [3e-3, 2e-3, -1e-3], "pose": "idle" };
const notes$2d = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("rigged first mate", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2d = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_rigged_first_mate_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2d = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2d = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_91 = {
  id: id$2d,
  kind: kind$2d,
  use: use$2d,
  order: order$2d,
  name: name$2d,
  look: look$2d,
  group: group$2d,
  blood: blood$2d,
  loadout: loadout$l,
  nameTheme: nameTheme$2d,
  bio: bio$2d,
  body: body$2d,
  portrait: portrait$2d,
  notes: notes$2d,
  source: source$2d,
  finish: finish$2d,
  fixes: fixes$2d
};
const id$2c = "meshy_fishbowlalien";
const kind$2c = "character";
const use$2c = "player";
const order$2c = 310;
const name$2c = "Orbo Glimmerfin";
const look$2c = "core.fishbowlalien";
const group$2c = "space";
const blood$2c = "blue";
const nameTheme$2c = "alien";
const bio$2c = "Three eyes, one fishbowl, zero idea what gravity is for.";
const body$2c = "male";
const portrait$2c = { "yaw": 28, "pitch": -4.5, "distance": 1.292, "offset": [0, -0.05, 0], "pose": "idle" };
const notes$2c = `New 2026-11-30 as Orbo Glimmerfin (the download's label: "Fishbowl Alien"; a made-up name, per the naming rule) (owner's character round (e), T-pose folder, 2026-11-28 15:28-15:53 UTC). Drive intake ("Fishbowl Alien Astronaut", as the owner named it; Drive 1O6Wr51SeHdm3u1oRqL0Ci9LTJEQQrKBb; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). In subfolder Meshy_AI_assets_20261128_152858 as \`Meshy_AI_Meshy_Merged_Animations.glb\` (one name for all: saved by its Drive id). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$2c = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-28", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1O6Wr51SeHdm3u1oRqL0Ci9LTJEQQrKBb\\.glb$" };
const finish$2c = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2c = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_92 = {
  id: id$2c,
  kind: kind$2c,
  use: use$2c,
  order: order$2c,
  name: name$2c,
  look: look$2c,
  group: group$2c,
  blood: blood$2c,
  nameTheme: nameTheme$2c,
  bio: bio$2c,
  body: body$2c,
  portrait: portrait$2c,
  notes: notes$2c,
  source: source$2c,
  finish: finish$2c,
  fixes: fixes$2c
};
const id$2b = "meshy_fishyfred";
const kind$2b = "character";
const use$2b = "player";
const order$2b = 118;
const name$2b = "Fred";
const look$2b = "core.fishyfred";
const group$2b = "animals";
const blood$2b = "red";
const nameTheme$2b = "critter";
const bio$2b = "Walked out of the river in a brass diving suit. Nobody has told him fish can breathe down there.";
const body$2b = "male";
const size$C = "large";
const portrait$2b = { "yaw": 5.5, "pitch": -8, "distance": 1.386, "offset": [0.012, -0.079, 0], "pose": "idle" };
const notes$2b = `New model 2026-11-26 (owner: "Fishy Fred gets the scuba fish"; id and place kept, the name and bio fitted to it). The model before no longer ships. Drive intake of 2026-11-26 ("bass diver 3d", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26; standing rule since 2026-11-22).`;
const source$2b = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_bass_diver_3d_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2b = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2b = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "holdPistol": { "out": -0.16 } };
const __vite_glob_0_93 = {
  id: id$2b,
  kind: kind$2b,
  use: use$2b,
  order: order$2b,
  name: name$2b,
  look: look$2b,
  group: group$2b,
  blood: blood$2b,
  nameTheme: nameTheme$2b,
  bio: bio$2b,
  body: body$2b,
  size: size$C,
  portrait: portrait$2b,
  notes: notes$2b,
  source: source$2b,
  finish: finish$2b,
  fixes: fixes$2b
};
const id$2a = "meshy_flamingo";
const kind$2a = "character";
const use$2a = "player";
const order$2a = 173;
const name$2a = "Rio Flyguy";
const look$2a = "core.flamingo";
const group$2a = "animals";
const blood$2a = "red";
const nameTheme$2a = "critter";
const bio$2a = "Neon pink, one leg up, never off balance.";
const body$2a = "male";
const portrait$2a = { "yaw": 20.5, "pitch": -4, "distance": 0.893, "offset": [5e-3, 0.038, 4e-3], "pose": "idle" };
const notes$2a = `Drive intake of 2026-11-21/22 ("cyberpunk flamingo 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Cyber Flamingo" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$2a = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_cyberpunk_flamingo_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$2a = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2a = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_94 = {
  id: id$2a,
  kind: kind$2a,
  use: use$2a,
  order: order$2a,
  name: name$2a,
  look: look$2a,
  group: group$2a,
  blood: blood$2a,
  nameTheme: nameTheme$2a,
  bio: bio$2a,
  body: body$2a,
  portrait: portrait$2a,
  notes: notes$2a,
  source: source$2a,
  finish: finish$2a,
  fixes: fixes$2a
};
const id$29 = "meshy_franklin";
const kind$29 = "character";
const use$29 = "player";
const order$29 = 226;
const name$29 = "Benjamin Franklin";
const look$29 = "core.franklin";
const group$29 = "historical";
const blood$29 = "red";
const loadout$k = ["core.flintlock_pistol"];
const nameTheme$29 = "townsfolk";
const bio$29 = "Flew a kite into a thunderstorm on purpose. Brings the same plan to every fight.";
const body$29 = "male";
const portrait$29 = { "yaw": 7.8, "pitch": -7.9, "distance": 1.828, "offset": [6e-3, -0.063, 0], "pose": "idle" };
const notes$29 = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("FranklinRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$29 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_FranklinRigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$29 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$29 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_95 = {
  id: id$29,
  kind: kind$29,
  use: use$29,
  order: order$29,
  name: name$29,
  look: look$29,
  group: group$29,
  blood: blood$29,
  loadout: loadout$k,
  nameTheme: nameTheme$29,
  bio: bio$29,
  body: body$29,
  portrait: portrait$29,
  notes: notes$29,
  source: source$29,
  finish: finish$29,
  fixes: fixes$29
};
const id$28 = "meshy_frida";
const kind$28 = "character";
const use$28 = "player";
const order$28 = 68;
const name$28 = "Freaky Frida";
const look$28 = "core.frida";
const group$28 = "horror";
const blood$28 = "red";
const nameTheme$28 = "spooky";
const bio$28 = "Smiles at everyone. Nobody has seen her blink.";
const body$28 = "female";
const portrait$28 = { "yaw": 4, "pitch": -1.5, "distance": 1.414, "offset": [0, -0.04, 0], "pose": "idle" };
const notes$28 = 'The owner\'s own Meshy model: the owner made her in Meshy (owner, 2026-11-18: "i created her with meshy") and rigged her there (the download "freaky frida rigged", 2026-11-01, Meshy\'s "All Animations" export: 10,760 triangles, a 24-joint Mixamo skeleton with its own skin weights, Running and Walking clips not used). A wide-eyed girl in pigtails, a tactical vest and camouflage shorts. Re-imported 2026-11-19 from that rigged download with its own weights (owner, 2026-11-18: her back shoulders still tore in the hold): until then she was built from the unrigged "freaky frida lowpoly" download, rigged here from hand-set T-pose landmarks, with `armCloth` and six `plugs` closing the see-through armholes; the shoulders still stretched and opened from behind in the hold. No finger chains in the rig, so hands.mjs re-fits the fingers.';
const source$28 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-01", "url": null, "file": "^Meshy_AI_freaky_frida_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$28 = { "metallic": 0, "roughness": 0.8 };
const fixes$28 = { "triangles": 12700, "feet": true, "rejoint": { "upperarm": 1.3 }, "plugs": { "at": [[0.085, 0.76, -0.015, 0.06], [-0.085, 0.76, -0.015, 0.06], [0.105, 0.73, -0.01, 0.07], [-0.105, 0.73, -0.01, 0.07], [0.065, 0.785, 0.01, 0.04], [-0.065, 0.785, 0.01, 0.04]], "shrink": 0.8 } };
const __vite_glob_0_96 = {
  id: id$28,
  kind: kind$28,
  use: use$28,
  order: order$28,
  name: name$28,
  look: look$28,
  group: group$28,
  blood: blood$28,
  nameTheme: nameTheme$28,
  bio: bio$28,
  body: body$28,
  portrait: portrait$28,
  notes: notes$28,
  source: source$28,
  finish: finish$28,
  fixes: fixes$28
};
const id$27 = "meshy_frostvalkyrie";
const kind$27 = "character";
const use$27 = "player";
const order$27 = 153;
const name$27 = "Sigrun Frostmane";
const look$27 = "core.frostvalkyrie";
const group$27 = "legends";
const blood$27 = "spirit";
const nameTheme$27 = "myth";
const bio$27 = "Rides the blizzard in and leaves nothing standing.";
const body$27 = "female";
const size$B = "large";
const portrait$27 = { "yaw": 22.3, "pitch": -6.7, "distance": 0.957, "offset": [-0.01, -0.112, 6e-3], "pose": "idle" };
const notes$27 = `Drive intake of 2026-11-21/22 ("FrostValkyrieRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Frost Valkyrie" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$27 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_FrostValkyrieRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$27 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$27 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_97 = {
  id: id$27,
  kind: kind$27,
  use: use$27,
  order: order$27,
  name: name$27,
  look: look$27,
  group: group$27,
  blood: blood$27,
  nameTheme: nameTheme$27,
  bio: bio$27,
  body: body$27,
  size: size$B,
  portrait: portrait$27,
  notes: notes$27,
  source: source$27,
  finish: finish$27,
  fixes: fixes$27
};
const id$26 = "meshy_galloway";
const kind$26 = "character";
const use$26 = "player";
const order$26 = 23;
const name$26 = "Sir Galloway";
const look$26 = "core.galloway";
const group$26 = "historical";
const blood$26 = "red";
const nameTheme$26 = "knight";
const bio$26 = "Swore an oath to protect the realm. The realm has since moved on; he has not.";
const body$26 = "male";
const portrait$26 = { "yaw": 16, "pitch": -19, "distance": 1.889, "offset": [0, -0.1, 0], "pose": "idle" };
const notes$26 = 'Downloaded by hand (owner, 2026-10-29) as an unrigged textured GLB; rigged here from landmarks found on the mesh. Queue note: T-pose knight. MapMaker only since 2026-11-26 (owner: "npc options in map maker and not playable as characters"; `npcOnly`): placed as a figure or a map\'s own bot, off Character Select, automatic picks, bot types and Roulette.';
const source$26 = { "license": "CC0", "author": "Meshy community (author not recorded; CC0 per the owner)", "date": "2026-10-29", "url": "https://www.meshy.ai/posts/019fb494-3125-767f-8d10-d78d88dcee73", "community": { "model": "Medieval Knight Character" }, "modelUrl": "https://drive.usercontent.google.com/download?id=1Yb5Sh7FP83RLdz1BWjG46dmO3HaDG-CG&export=download&confirm=t", "file": "^Meshy_AI_Medieval_Knight_Chara_\\d+_(image-to-3d-)?texture\\.glb$" };
const finish$26 = { "metallic": 0.35, "roughness": 0.5 };
const fixes$26 = { "triangles": 11e3, "feet": true, "cloth": true };
const npcOnly$2 = true;
const __vite_glob_0_98 = {
  id: id$26,
  kind: kind$26,
  use: use$26,
  order: order$26,
  name: name$26,
  look: look$26,
  group: group$26,
  blood: blood$26,
  nameTheme: nameTheme$26,
  bio: bio$26,
  body: body$26,
  portrait: portrait$26,
  notes: notes$26,
  source: source$26,
  finish: finish$26,
  fixes: fixes$26,
  npcOnly: npcOnly$2
};
const id$25 = "meshy_gargoyle";
const kind$25 = "character";
const use$25 = "player";
const order$25 = 272;
const name$25 = "Grimspire";
const look$25 = "core.gargoyle";
const group$25 = "horror";
const blood$25 = "stone";
const nameTheme$25 = "myth";
const bio$25 = "Sat on a cathedral for four hundred years. Got bored.";
const body$25 = "male";
const size$A = "large";
const portrait$25 = { "yaw": 7, "pitch": -8.5, "distance": 1.414, "offset": [0, -0.08, 0], "pose": "idle" };
const notes$25 = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("Rigged TS2 Gargoyle", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$25 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Rigged_TS2_Gargoyle_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$25 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$25 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_99 = {
  id: id$25,
  kind: kind$25,
  use: use$25,
  order: order$25,
  name: name$25,
  look: look$25,
  group: group$25,
  blood: blood$25,
  nameTheme: nameTheme$25,
  bio: bio$25,
  body: body$25,
  size: size$A,
  portrait: portrait$25,
  notes: notes$25,
  source: source$25,
  finish: finish$25,
  fixes: fixes$25
};
const id$24 = "meshy_germanpara";
const kind$24 = "character";
const use$24 = "player";
const order$24 = 249;
const name$24 = "Gefr. Otto Brandt";
const look$24 = "core.germanpara";
const group$24 = "soldiers";
const branch$a = "army";
const blood$24 = "red";
const nameTheme$24 = "soldier";
const bio$24 = "Dropped into the wrong decade. Kept his helmet on.";
const body$24 = "male";
const portrait$24 = { "yaw": 4.3, "pitch": -7.9, "distance": 1.22, "offset": [-4e-3, -0.028, 0], "pose": "idle" };
const notes$24 = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("GermanParatrooperRemesh15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$24 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_GermanParatrooperRemesh15k_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$24 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$24 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_100 = {
  id: id$24,
  kind: kind$24,
  use: use$24,
  order: order$24,
  name: name$24,
  look: look$24,
  group: group$24,
  branch: branch$a,
  blood: blood$24,
  nameTheme: nameTheme$24,
  bio: bio$24,
  body: body$24,
  portrait: portrait$24,
  notes: notes$24,
  source: source$24,
  finish: finish$24,
  fixes: fixes$24
};
const id$23 = "meshy_gladiator";
const kind$23 = "character";
const use$23 = "player";
const order$23 = 298;
const name$23 = "Decimus Stonejaw";
const look$23 = "core.gladiator";
const group$23 = "historical";
const blood$23 = "red";
const loadout$j = ["core.gladiator_shield", "core.gladius"];
const nameTheme$23 = "knight";
const bio$23 = "Fought lions for a living. You are a step down, and he is too polite to say so.";
const body$23 = "male";
const portrait$23 = { "yaw": 17.1, "pitch": -8, "distance": 1.222, "offset": [-2e-3, -0.088, 3e-3], "pose": "idle" };
const notes$23 = `New 2026-11-28 (owner, 2026-11-28: the male gladiator, missed by the 11-26 round, beside the gladiators: Rome's arena in Historical with Valeria Sandstorm). Drive intake ("rigged male gladiator", as Meshy names the download; Drive 1NAhPomFcHHA6znJwUvhkLbVwuqgY2k7L, uploaded 2026-11-26; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours, made up like his peers' (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$23 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_rigged_male_gladiator_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$23 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$23 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_101 = {
  id: id$23,
  kind: kind$23,
  use: use$23,
  order: order$23,
  name: name$23,
  look: look$23,
  group: group$23,
  blood: blood$23,
  loadout: loadout$j,
  nameTheme: nameTheme$23,
  bio: bio$23,
  body: body$23,
  portrait: portrait$23,
  notes: notes$23,
  source: source$23,
  finish: finish$23,
  fixes: fixes$23
};
const id$22 = "meshy_gladiatorrooster";
const kind$22 = "character";
const use$22 = "player";
const order$22 = 188;
const name$22 = "Maximus Clucksimus";
const look$22 = "core.gladiatorrooster";
const group$22 = "animals";
const blood$22 = "red";
const nameTheme$22 = "critter";
const bio$22 = "Wakes the whole arena at dawn, then wins it.";
const body$22 = "male";
const portrait$22 = { "yaw": 8.4, "pitch": -7.9, "distance": 1.292, "offset": [0, -0.07, 0], "pose": "idle" };
const notes$22 = `Drive intake of 2026-11-22, afternoon ("gladiator rooster 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations").`;
const source$22 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_gladiator_rooster_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$22 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$22 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_102 = {
  id: id$22,
  kind: kind$22,
  use: use$22,
  order: order$22,
  name: name$22,
  look: look$22,
  group: group$22,
  blood: blood$22,
  nameTheme: nameTheme$22,
  bio: bio$22,
  body: body$22,
  portrait: portrait$22,
  notes: notes$22,
  source: source$22,
  finish: finish$22,
  fixes: fixes$22
};
const id$21 = "meshy_gladiatrix";
const kind$21 = "character";
const use$21 = "player";
const order$21 = 276;
const name$21 = "Valeria Sandstorm";
const look$21 = "core.gladiatrix";
const group$21 = "historical";
const blood$21 = "red";
const loadout$i = ["core.gladiator_shield", "core.spear"];
const nameTheme$21 = "knight";
const bio$21 = "The crowd chants her name. She asks them to keep it down.";
const body$21 = "female";
const portrait$21 = { "yaw": 13.8, "pitch": -8.9, "distance": 1.43, "offset": [-5e-3, -0.077, 1e-3], "pose": "idle" };
const notes$21 = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("rigged female gladiator", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$21 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_rigged_female_gladiator_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$21 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$21 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_103 = {
  id: id$21,
  kind: kind$21,
  use: use$21,
  order: order$21,
  name: name$21,
  look: look$21,
  group: group$21,
  blood: blood$21,
  loadout: loadout$i,
  nameTheme: nameTheme$21,
  bio: bio$21,
  body: body$21,
  portrait: portrait$21,
  notes: notes$21,
  source: source$21,
  finish: finish$21,
  fixes: fixes$21
};
const id$20 = "meshy_goblinwarlord";
const kind$20 = "character";
const use$20 = "player";
const order$20 = 111;
const name$20 = "Goblin Warlord";
const look$20 = "core.goblinwarlord";
const group$20 = "horror";
const blood$20 = "red";
const nameTheme$20 = "goblin";
const bio$20 = "Rules the warren by fear, spite and a very large knife.";
const body$20 = "male";
const size$z = "small";
const portrait$20 = { "yaw": 8, "pitch": -11.5, "distance": 1.414, "offset": [0, -0.095, 0], "pose": "idle" };
const notes$20 = `Drive intake of 2026-11-05 ("Goblin Warlord villain", rigged and animated on Meshy (Mixamo joint names read as Meshy's; its own finger joints and weights kept (\`fixes.fingers\` default, intake step 2a: the grip audit scored them better than or level with the re-fit); its clips not used)). A green goblin in spiked leather armour and a tattered cloak hung with skulls (the owner's "fantasy": Knights & Legends). Small, as every goblin is (owner, 2026-11-05: "make every goblin character small"; it was standard at first, a warlord). Not Snikkit (Goblin Mischief replaces Snikkit). Display name a placeholder for the owner. Licence: Meshy Community, CC0 per the owner (2026-11-05: most of this intake is community, not owned); author and post URL pending from the owner (HANDOFF.md). A variant of Goblina since 2026-11-26 (owner: one character with variant looks, like the chimp's; this id kept, so a saved pick plays this look on Goblina's picker).`;
const source$20 = { "license": "CC0", "author": "Meshy Community (CC0 per the owner; author pending from the owner)", "community": { "model": "Goblin Warlord villain" }, "date": "2026-11-05", "url": null, "file": "^Meshy_AI_Goblin_Warlord_villain_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$20 = { "metallic": 0.05, "roughness": 0.7 };
const fixes$20 = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "hands": { "together": 1, "r": { "scale": 0.75 }, "l": { "scale": 0.85 } } };
const variant$o = "Warlord";
const variantOf$i = "core.grizzelda";
const __vite_glob_0_104 = {
  id: id$20,
  kind: kind$20,
  use: use$20,
  order: order$20,
  name: name$20,
  look: look$20,
  group: group$20,
  blood: blood$20,
  nameTheme: nameTheme$20,
  bio: bio$20,
  body: body$20,
  size: size$z,
  portrait: portrait$20,
  notes: notes$20,
  source: source$20,
  finish: finish$20,
  fixes: fixes$20,
  variant: variant$o,
  variantOf: variantOf$i
};
const id$1$ = "meshy_gorgle";
const kind$1$ = "character";
const use$1$ = "npc+player";
const order$1$ = 47;
const name$1$ = "Gorgle";
const look$1$ = "core.gorgle";
const group$1$ = "horror";
const blood$1$ = "green";
const nameTheme$1$ = "spooky";
const bio$1$ = "Crawled out of a lab vent. Nobody wants to know which lab.";
const body$1$ = "male";
const portrait$1$ = { "yaw": 8, "pitch": -9.5, "distance": 1.472, "offset": [0, -0.03, 0], "pose": "idle" };
const notes$1$ = `New model 2026-11-26 (owner: "gorgle gets a replacement"; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "A horrifying mutated creature") no longer ships. Drive intake of 2026-11-26 ("creature goblin rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1$ = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_creature_goblin_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1$ = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1$ = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_105 = {
  id: id$1$,
  kind: kind$1$,
  use: use$1$,
  order: order$1$,
  name: name$1$,
  look: look$1$,
  group: group$1$,
  blood: blood$1$,
  nameTheme: nameTheme$1$,
  bio: bio$1$,
  body: body$1$,
  portrait: portrait$1$,
  notes: notes$1$,
  source: source$1$,
  finish: finish$1$,
  fixes: fixes$1$
};
const id$1_ = "meshy_gorillag";
const kind$1_ = "character";
const use$1_ = "player";
const order$1_ = 140;
const name$1_ = "Gorilla G";
const look$1_ = "core.gorillag";
const group$1_ = "animals";
const blood$1_ = "red";
const nameTheme$1_ = "monkey";
const bio$1_ = "Lifts the big top, the ringmaster and you. Not necessarily in that order.";
const body$1_ = "male";
const size$y = "large";
const portrait$1_ = { "yaw": 13.4, "pitch": -5.1, "distance": 1.193, "offset": [0, -0.045, 0], "pose": "idle" };
const notes$1_ = `New model 2026-11-25 (owner: "many are replacements for what we currently have"; id, name and place kept, as Thornweaver's and Anoobys's swaps). Gorilla G's model until 2026-11-25 ("Gorilla G Style T Pose", Meshy Community CC0) no longer ships (a community model, not the owner's: owner, 2026-11-25, only the owner's own retired models stay as MapMaker figures). Drive intake of 2026-11-25 ("circus strongman gorilla 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-25: "all are the owner's own Meshy creations"; standing rule since 2026-11-22). Pistol hold (2026-11-26): broad shoulders put the support hand 10 cm short of the pistol, so the shooting hand holds it 10 cm in toward the middle (\`fixes.holdPistol\`), and the pistol sits 1 cm further into the shooting hand's fingers, out of its palm (\`fixes.grip.gripPistol\`).`;
const source$1_ = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_circus_strongman_gorilla_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1_ = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1_ = { "holdPistol": { "out": -0.1 }, "grip": { "gripPistol": [0.018, -6e-3, 1e-3], "supportPistol": [0.058, -1e-3, 0.043] }, "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_106 = {
  id: id$1_,
  kind: kind$1_,
  use: use$1_,
  order: order$1_,
  name: name$1_,
  look: look$1_,
  group: group$1_,
  blood: blood$1_,
  nameTheme: nameTheme$1_,
  bio: bio$1_,
  body: body$1_,
  size: size$y,
  portrait: portrait$1_,
  notes: notes$1_,
  source: source$1_,
  finish: finish$1_,
  fixes: fixes$1_
};
const id$1Z = "meshy_gothickaiser";
const kind$1Z = "character";
const use$1Z = "player";
const order$1Z = 245;
const name$1Z = "Kaiser Ironhelm";
const look$1Z = "core.gothickaiser";
const group$1Z = "historical";
const blood$1Z = "red";
const nameTheme$1Z = "knight";
const bio$1Z = "Fluted steel, head to toe, and a temper to match.";
const body$1Z = "male";
const size$x = "large";
const portrait$1Z = { "yaw": 10.6, "pitch": -11.4, "distance": 1.277, "offset": [-3e-3, -0.086, 0], "pose": "idle" };
const notes$1Z = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("Gothic Kaiser Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1Z = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_Gothic_Kaiser_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1Z = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1Z = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_107 = {
  id: id$1Z,
  kind: kind$1Z,
  use: use$1Z,
  order: order$1Z,
  name: name$1Z,
  look: look$1Z,
  group: group$1Z,
  blood: blood$1Z,
  nameTheme: nameTheme$1Z,
  bio: bio$1Z,
  body: body$1Z,
  size: size$x,
  portrait: portrait$1Z,
  notes: notes$1Z,
  source: source$1Z,
  finish: finish$1Z,
  fixes: fixes$1Z
};
const id$1Y = "meshy_graffitiraccoon";
const kind$1Y = "character";
const use$1Y = "player";
const order$1Y = 186;
const name$1Y = "Tag Malone";
const look$1Y = "core.graffitiraccoon";
const group$1Y = "animals";
const blood$1Y = "red";
const nameTheme$1Y = "raccoon";
const bio$1Y = "Signs every wall on the map before the match is over.";
const body$1Y = "male";
const size$w = "small";
const portrait$1Y = { "yaw": 14.6, "pitch": -5.5, "distance": 1.486, "offset": [-2e-3, -0.04, 0], "pose": "idle" };
const notes$1Y = `Drive intake of 2026-11-22, afternoon ("graffiti raccoon 3d", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations").`;
const source$1Y = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_graffiti_raccoon_3d_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1Y = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1Y = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_108 = {
  id: id$1Y,
  kind: kind$1Y,
  use: use$1Y,
  order: order$1Y,
  name: name$1Y,
  look: look$1Y,
  group: group$1Y,
  blood: blood$1Y,
  nameTheme: nameTheme$1Y,
  bio: bio$1Y,
  body: body$1Y,
  size: size$w,
  portrait: portrait$1Y,
  notes: notes$1Y,
  source: source$1Y,
  finish: finish$1Y,
  fixes: fixes$1Y
};
const id$1X = "meshy_grandpa_chains";
const kind$1X = "character";
const use$1X = "player";
const order$1X = 30;
const name$1X = "Grandpa Chains";
const look$1X = "core.grandpachains";
const group$1X = "folk";
const blood$1X = "red";
const nameTheme$1X = "townsfolk";
const bio$1X = "Slippers on, gold chain out, and a better aim than any of his grandchildren.";
const body$1X = "male";
const portrait$1X = { "yaw": 4.4, "pitch": -8.6, "distance": 1.454, "offset": [0, -0.037, 0], "pose": "idle" };
const notes$1X = `New model 2026-11-26 (owner's 11-26 batch: replaced in place, id, name and place kept). Grandpa Chains's model until 2026-11-26 (a Meshy Community CC0 model "Elderly Man with Outstretched arms") no longer ships (retired characters are removed, owner 2026-11-26). Drive intake of 2026-11-26 ("grandpa chains rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1X = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_grandpa_chains_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1X = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1X = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_109 = {
  id: id$1X,
  kind: kind$1X,
  use: use$1X,
  order: order$1X,
  name: name$1X,
  look: look$1X,
  group: group$1X,
  blood: blood$1X,
  nameTheme: nameTheme$1X,
  bio: bio$1X,
  body: body$1X,
  portrait: portrait$1X,
  notes: notes$1X,
  source: source$1X,
  finish: finish$1X,
  fixes: fixes$1X
};
const id$1W = "meshy_greenarmy";
const kind$1W = "character";
const use$1W = "player";
const order$1W = 205;
const name$1W = "Pvt. Plastic";
const look$1W = "core.greenarmy";
const group$1W = "toys";
const blood$1W = "green";
const nameTheme$1W = "soldier";
const bio$1W = "Came free in a bucket of a hundred. The only one left standing.";
const body$1W = "male";
const portrait$1W = { "yaw": 14.6, "pitch": -12.5, "distance": 1.292, "offset": [0, -0.04, 0], "pose": "idle" };
const notes$1W = `Drive intake of 2026-11-25 ("GreenArmySoldierRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$1W = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_GreenArmySoldierRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1W = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1W = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_110 = {
  id: id$1W,
  kind: kind$1W,
  use: use$1W,
  order: order$1W,
  name: name$1W,
  look: look$1W,
  group: group$1W,
  blood: blood$1W,
  nameTheme: nameTheme$1W,
  bio: bio$1W,
  body: body$1W,
  portrait: portrait$1W,
  notes: notes$1W,
  source: source$1W,
  finish: finish$1W,
  fixes: fixes$1W
};
const id$1V = "meshy_greyfang";
const kind$1V = "character";
const use$1V = "player";
const order$1V = 64;
const name$1V = "Toshiro Greyfang";
const look$1V = "core.greyfang";
const group$1V = "animals";
const blood$1V = "red";
const nameTheme$1V = "wolf";
const bio$1V = "A lone wolf with no master and one rule: the pack eats first.";
const body$1V = "male";
const portrait$1V = { "yaw": 14.6, "pitch": -14, "distance": 1.32, "offset": [-0.011, -0.027, 0], "pose": "idle" };
const notes$1V = `New model 2026-11-25 (owner: "many are replacements for what we currently have"; id, name and place kept, as Thornweaver's and Anoobys's swaps). Greyfang's model until 2026-11-25 ("Wolf T Pose", Meshy Community CC0) no longer ships (a community model, not the owner's: owner, 2026-11-25, only the owner's own retired models stay as MapMaker figures). Drive intake of 2026-11-25 ("wolf ronin rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-25: "all are the owner's own Meshy creations"; standing rule since 2026-11-22).`;
const source$1V = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_wolf_ronin_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1V = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1V = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_111 = {
  id: id$1V,
  kind: kind$1V,
  use: use$1V,
  order: order$1V,
  name: name$1V,
  look: look$1V,
  group: group$1V,
  blood: blood$1V,
  nameTheme: nameTheme$1V,
  bio: bio$1V,
  body: body$1V,
  portrait: portrait$1V,
  notes: notes$1V,
  source: source$1V,
  finish: finish$1V,
  fixes: fixes$1V
};
const id$1U = "meshy_grizzelda";
const kind$1U = "character";
const use$1U = "player";
const order$1U = 20;
const name$1U = "Goblina";
const look$1U = "core.grizzelda";
const group$1U = "horror";
const blood$1U = "green";
const nameTheme$1U = "goblin";
const bio$1U = "Goggles down, wrench out: whatever she fixes explodes later.";
const body$1U = "female";
const size$v = "small";
const portrait$1U = { "yaw": 11.3, "pitch": -8.5, "distance": 1.205, "offset": [0, -0.13, 0.03], "pose": "idle" };
const notes$1U = `Owner, 2026-11-22: the new GoblinaRigged model replaces the old Goblina's model ("5b"; owner, 2026-11-22), and Tinker Goblina, built from it the day before, is gone (saved choices and bot sets that named it play this look: RETIRED_LOOKS). Built from the Drive download "GoblinaRigged" (rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$1U = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-21", "url": null, "file": "^Meshy_AI_GoblinaRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1U = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1U = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const variant$n = "Goblina";
const __vite_glob_0_112 = {
  id: id$1U,
  kind: kind$1U,
  use: use$1U,
  order: order$1U,
  name: name$1U,
  look: look$1U,
  group: group$1U,
  blood: blood$1U,
  nameTheme: nameTheme$1U,
  bio: bio$1U,
  body: body$1U,
  size: size$v,
  portrait: portrait$1U,
  notes: notes$1U,
  source: source$1U,
  finish: finish$1U,
  fixes: fixes$1U,
  variant: variant$n
};
const id$1T = "meshy_gymfrog";
const kind$1T = "character";
const use$1T = "player";
const order$1T = 175;
const name$1T = "Chad Ribbington";
const look$1T = "core.gymfrog";
const group$1T = "animals";
const blood$1T = "red";
const nameTheme$1T = "frog";
const bio$1T = "Leaps over cover, then flexes about it.";
const body$1T = "male";
const size$u = "large";
const portrait$1T = { "yaw": 14.6, "pitch": -2.5, "distance": 1.626, "offset": [4e-3, -0.028, 0], "pose": "idle" };
const notes$1T = `Drive intake of 2026-11-21/22 ("gym bro frog rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Gym Bro Frog" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$1T = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-21", "url": null, "file": "^Meshy_AI_gym_bro_frog_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1T = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1T = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_113 = {
  id: id$1T,
  kind: kind$1T,
  use: use$1T,
  order: order$1T,
  name: name$1T,
  look: look$1T,
  group: group$1T,
  blood: blood$1T,
  nameTheme: nameTheme$1T,
  bio: bio$1T,
  body: body$1T,
  size: size$u,
  portrait: portrait$1T,
  notes: notes$1T,
  source: source$1T,
  finish: finish$1T,
  fixes: fixes$1T
};
const id$1S = "meshy_harecourier";
const kind$1S = "character";
const use$1S = "player";
const order$1S = 191;
const name$1S = "Pip Quickfoot";
const sortAs$5 = "01 Pip Quickfoot";
const look$1S = "core.harecourier";
const group$1S = "animals";
const blood$1S = "red";
const nameTheme$1S = "critter";
const bio$1S = "Delivers anything anywhere, usually before you ordered it.";
const body$1S = "female";
const size$t = "small";
const portrait$1S = { "yaw": 14.6, "pitch": -13, "distance": 1.241, "offset": [-0.01, -0.146, 2e-3], "pose": "idle" };
const notes$1S = `Pip Quickfoot's model since 2026-11-25 (owner: an updated model; id, name, place and small size kept). Pip is a her (owner, 2026-11-25): a female body (the women's first-person arms). Built from the Drive download "hare courier clean game ready" (rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$1S = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_hare_courier_clean_game_ready_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1S = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1S = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_114 = {
  id: id$1S,
  kind: kind$1S,
  use: use$1S,
  order: order$1S,
  name: name$1S,
  sortAs: sortAs$5,
  look: look$1S,
  group: group$1S,
  blood: blood$1S,
  nameTheme: nameTheme$1S,
  bio: bio$1S,
  body: body$1S,
  size: size$t,
  portrait: portrait$1S,
  notes: notes$1S,
  source: source$1S,
  finish: finish$1S,
  fixes: fixes$1S
};
const id$1R = "meshy_hazmat";
const kind$1R = "character";
const use$1R = "player+npc";
const order$1R = 31;
const name$1R = "Hazmat Joe";
const look$1R = "core.hazmat";
const group$1R = "folk";
const blood$1R = "red";
const nameTheme$1R = "soldier";
const bio$1R = "Rated for every spill on the map. Mostly the ones he causes.";
const body$1R = "male";
const portrait$1R = { "yaw": 6.6, "pitch": -10.5, "distance": 1.356, "offset": [1e-3, -0.024, 0], "pose": "idle" };
const notes$1R = `New model 2026-11-27 (owner's character round (d), 2026-11-27/28: replaced in place, id, name, row and stats kept). Drive intake ("Meshy Merged Animations", as Meshy names the download; Drive 1qxEnlWpyAyv1mGKVpAQyWE4aPp6IRSoR, uploaded 2026-11-27, saved here as Meshy_AI_Meshy_Merged_Animations_<Drive id>.glb since all eleven share one name; matched to this character from a contact sheet beside its old model; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"). The model before it (Meshy, owned) no longer ships.`;
const source$1R = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-27", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1qxEnlWpyAyv1mGKVpAQyWE4aPp6IRSoR\\.glb$" };
const finish$1R = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1R = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_115 = {
  id: id$1R,
  kind: kind$1R,
  use: use$1R,
  order: order$1R,
  name: name$1R,
  look: look$1R,
  group: group$1R,
  blood: blood$1R,
  nameTheme: nameTheme$1R,
  bio: bio$1R,
  body: body$1R,
  portrait: portrait$1R,
  notes: notes$1R,
  source: source$1R,
  finish: finish$1R,
  fixes: fixes$1R
};
const id$1Q = "meshy_hoboclown";
const kind$1Q = "character";
const use$1Q = "player";
const order$1Q = 103;
const name$1Q = "Patches";
const look$1Q = "core.hoboclown";
const group$1Q = "folk";
const blood$1Q = "red";
const nameTheme$1Q = "townsfolk";
const bio$1Q = "Twenty years of birthday parties, three of them paid. Today he is working for tips.";
const body$1Q = "male";
const portrait$1Q = { "yaw": 5.4, "pitch": -7.3, "distance": 1.452, "offset": [-3e-3, -0.089, 0], "pose": "idle" };
const notes$1Q = `Drive intake of 2026-11-05 ("hobo bozo clown tpose", 2026-11-04; rigged and animated on Meshy: an "All Animations" export with Mixamo joint names, read as Meshy's; its Walking and Running clips and finger joints are not used: the rig's clips and the shared clip set drive it, hands.mjs fits the hands). White gloves. Display name a placeholder for the owner ("Bozo" was suggested; Bozo the Clown is a trademark, so the roster says Patches until the owner picks). Licence: Meshy Community, CC0 per the owner (2026-11-05: most of this intake is community, not owned); author and post URL pending from the owner (HANDOFF.md).`;
const source$1Q = { "license": "CC0", "author": "Meshy Community (CC0 per the owner; author pending from the owner)", "community": { "model": "hobo bozo clown tpose" }, "date": "2026-11-04", "url": null, "file": "^Meshy_AI_hobo_bozo_clown_tpose_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1Q = { "metallic": 0.02, "roughness": 0.7 };
const fixes$1Q = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 512, "lod": 0.25, "feet": true };
const __vite_glob_0_116 = {
  id: id$1Q,
  kind: kind$1Q,
  use: use$1Q,
  order: order$1Q,
  name: name$1Q,
  look: look$1Q,
  group: group$1Q,
  blood: blood$1Q,
  nameTheme: nameTheme$1Q,
  bio: bio$1Q,
  body: body$1Q,
  portrait: portrait$1Q,
  notes: notes$1Q,
  source: source$1Q,
  finish: finish$1Q,
  fixes: fixes$1Q
};
const id$1P = "meshy_hoodieguy";
const kind$1P = "character";
const use$1P = "player";
const order$1P = 241;
const name$1P = "Dez Kickley";
const look$1P = "core.hoodieguy";
const group$1P = "horror";
const blood$1P = "red";
const nameTheme$1P = "undead";
const bio$1P = "Hood up, headphones in, three days dead and still skating.";
const body$1P = "male";
const portrait$1P = { "yaw": 14.6, "pitch": -5.5, "distance": 1.547, "offset": [-8e-3, -0.05, 0], "pose": "idle" };
const notes$1P = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("Hoodie Guy Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1P = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_Hoodie_Guy_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1P = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1P = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const variant$m = "Dez";
const __vite_glob_0_117 = {
  id: id$1P,
  kind: kind$1P,
  use: use$1P,
  order: order$1P,
  name: name$1P,
  look: look$1P,
  group: group$1P,
  blood: blood$1P,
  nameTheme: nameTheme$1P,
  bio: bio$1P,
  body: body$1P,
  portrait: portrait$1P,
  notes: notes$1P,
  source: source$1P,
  finish: finish$1P,
  fixes: fixes$1P,
  variant: variant$m
};
const id$1O = "meshy_hoopsafro";
const kind$1O = "character";
const use$1O = "player";
const order$1O = 313;
const name$1O = "Swisha Sweets";
const look$1O = "core.hoopsafro";
const group$1O = "folk";
const blood$1O = "red";
const nameTheme$1O = "townsfolk";
const bio$1O = "Nothing but net, on the court and through your cover.";
const body$1O = "male";
const size$s = "large";
const portrait$1O = { "yaw": 3, "pitch": -7.5, "distance": 1.354, "offset": [-5e-3, -0.08, -1e-3], "pose": "idle" };
const notes$1O = `New 2026-11-30 as Swish Holloway (the download's label: "Basketball Player"; a made-up name, per the naming rule) (owner's character round (e), T-pose folder, 2026-11-28 15:28-15:53 UTC). Drive intake ("Basketball Afro Player", as the owner named it; Drive 1AJ-bm9Ae6QP_uWAggYCQtVmGeNkvUrtw; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). In subfolder Meshy_AI_assets_20261128_152858 as \`Meshy_AI_Meshy_Merged_Animations.glb\` (one name for all: saved by its Drive id). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$1O = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-28", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1AJ-bm9Ae6QP_uWAggYCQtVmGeNkvUrtw\\.glb$" };
const finish$1O = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1O = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_118 = {
  id: id$1O,
  kind: kind$1O,
  use: use$1O,
  order: order$1O,
  name: name$1O,
  look: look$1O,
  group: group$1O,
  blood: blood$1O,
  nameTheme: nameTheme$1O,
  bio: bio$1O,
  body: body$1O,
  size: size$s,
  portrait: portrait$1O,
  notes: notes$1O,
  source: source$1O,
  finish: finish$1O,
  fixes: fixes$1O
};
const id$1N = "meshy_hyena";
const kind$1N = "character";
const use$1N = "player+npc";
const order$1N = 8;
const name$1N = "Rollo Splitworth";
const look$1N = "core.hyena";
const group$1N = "animals";
const blood$1N = "red";
const nameTheme$1N = "wolf";
const bio$1N = "Laughs at everything, especially a spare you missed.";
const body$1N = "male";
const portrait$1N = { "yaw": 14.6, "pitch": -13.5, "distance": 1.318, "offset": [-0.013, -0.036, 2e-3], "pose": "idle" };
const notes$1N = `New model 2026-11-25 (owner: "many are replacements for what we currently have"; id, name and place kept, as Thornweaver's and Anoobys's swaps). Hyena Warrior's model until 2026-11-25 ("Gnoll warrior", Meshy Community CC0) no longer ships (a community model, not the owner's: owner, 2026-11-25, only the owner's own retired models stay as MapMaker figures). Drive intake of 2026-11-25 ("bowling hyena 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-25: "all are the owner's own Meshy creations"; standing rule since 2026-11-22). Renamed Rollo Splitworth (owner, 2026-11-25: Hyena Warrior renamed to a fun personal name that fits the new model, a bowler; was Hyena Warrior).`;
const source$1N = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_bowling_hyena_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1N = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1N = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_119 = {
  id: id$1N,
  kind: kind$1N,
  use: use$1N,
  order: order$1N,
  name: name$1N,
  look: look$1N,
  group: group$1N,
  blood: blood$1N,
  nameTheme: nameTheme$1N,
  bio: bio$1N,
  body: body$1N,
  portrait: portrait$1N,
  notes: notes$1N,
  source: source$1N,
  finish: finish$1N,
  fixes: fixes$1N
};
const id$1M = "meshy_imperialguard";
const kind$1M = "character";
const use$1M = "player";
const order$1M = 109;
const name$1M = "Imperial Guard";
const look$1M = "core.imperialguard";
const group$1M = "historical";
const blood$1M = "red";
const loadout$h = ["core.spear"];
const nameTheme$1M = "knight";
const bio$1M = "Stood guard for a dynasty. Standing guard for you now.";
const body$1M = "male";
const portrait$1M = { "yaw": 13.1, "pitch": -13.3, "distance": 1.235, "offset": [-5e-3, -0.069, 1e-3], "pose": "idle" };
const notes$1M = `New model 2026-11-26 (owner: his new dynasty model, in Legends with the Asian dynasty; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "A fit ancient Chinese male soldier from") no longer ships. Drive intake of 2026-11-26 ("rigged male dynasty", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1M = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_rigged_male_dynasty_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1M = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1M = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_120 = {
  id: id$1M,
  kind: kind$1M,
  use: use$1M,
  order: order$1M,
  name: name$1M,
  look: look$1M,
  group: group$1M,
  blood: blood$1M,
  loadout: loadout$h,
  nameTheme: nameTheme$1M,
  bio: bio$1M,
  body: body$1M,
  portrait: portrait$1M,
  notes: notes$1M,
  source: source$1M,
  finish: finish$1M,
  fixes: fixes$1M
};
const id$1L = "meshy_insectoidhunter";
const kind$1L = "character";
const use$1L = "player";
const order$1L = 306;
const name$1L = "Kix Vantharr";
const look$1L = "core.insectoidhunter";
const group$1L = "space";
const blood$1L = "green";
const nameTheme$1L = "alien";
const bio$1L = "Hunts across six star systems with six legs' worth of patience.";
const body$1L = "male";
const size$r = "large";
const portrait$1L = { "yaw": 14.6, "pitch": -6.5, "distance": 1.345, "offset": [0, -0.04, 0], "pose": "idle" };
const notes$1L = `New 2026-11-30 as Kix Vantharr (the download's label: "Insectoid Alien Hunter"; a made-up name, per the naming rule) (owner's character round (e), T-pose folder, 2026-11-28 15:28-15:53 UTC). Drive intake ("Insectoid Alien Hunter", as the owner named it; Drive 1m-XwWKiJoe5aFh0f0l4G9nANv6JGc8oJ; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). In subfolder Meshy_AI_assets_20261128_152858 as \`Meshy_AI_Meshy_Merged_Animations.glb\` (one name for all: saved by its Drive id). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$1L = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-28", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1m-XwWKiJoe5aFh0f0l4G9nANv6JGc8oJ\\.glb$" };
const finish$1L = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1L = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_121 = {
  id: id$1L,
  kind: kind$1L,
  use: use$1L,
  order: order$1L,
  name: name$1L,
  look: look$1L,
  group: group$1L,
  blood: blood$1L,
  nameTheme: nameTheme$1L,
  bio: bio$1L,
  body: body$1L,
  size: size$r,
  portrait: portrait$1L,
  notes: notes$1L,
  source: source$1L,
  finish: finish$1L,
  fixes: fixes$1L
};
const id$1K = "meshy_inspector";
const kind$1K = "character";
const use$1K = "player";
const order$1K = 121;
const name$1K = "Inspector Bigotes";
const look$1K = "core.inspector";
const group$1K = "machines";
const blood$1K = "oil";
const nameTheme$1K = "townsfolk";
const bio$1K = "On the case since breakfast. The moustache does most of the detecting.";
const body$1K = "male";
const portrait$1K = { "yaw": 14.6, "pitch": -5, "distance": 1.486, "offset": [-8e-3, -0.07, 1e-3], "pose": "idle" };
const notes$1K = `New model 2026-11-27 (owner's character round (d), 2026-11-27/28: replaced in place, id, name, row and stats kept). Drive intake ("Meshy Merged Animations", as Meshy names the download; Drive 1yWb-2MjuOgFmCi6q_ZOCRgB1hMQYY06B, uploaded 2026-11-27, saved here as Meshy_AI_Meshy_Merged_Animations_<Drive id>.glb since all eleven share one name; matched to this character from a contact sheet beside its old model; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"). The model before it (Meshy Community CC0) no longer ships.`;
const source$1K = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-27", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1yWb-2MjuOgFmCi6q_ZOCRgB1hMQYY06B\\.glb$" };
const finish$1K = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1K = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_122 = {
  id: id$1K,
  kind: kind$1K,
  use: use$1K,
  order: order$1K,
  name: name$1K,
  look: look$1K,
  group: group$1K,
  blood: blood$1K,
  nameTheme: nameTheme$1K,
  bio: bio$1K,
  body: body$1K,
  portrait: portrait$1K,
  notes: notes$1K,
  source: source$1K,
  finish: finish$1K,
  fixes: fixes$1K
};
const id$1J = "meshy_jackinthebox";
const kind$1J = "character";
const use$1J = "player";
const order$1J = 238;
const name$1J = "Jolly Springjack";
const look$1J = "core.jackinthebox";
const group$1J = "toys";
const blood$1J = "oil";
const nameTheme$1J = "spooky";
const bio$1J = "Pop goes the weasel. Pop goes everyone else.";
const body$1J = "male";
const size$q = "large";
const portrait$1J = { "yaw": 14.6, "pitch": -8, "distance": 1.205, "offset": [0, -0.1, 0], "pose": "idle" };
const notes$1J = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("Rigged Jack In The Box", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1J = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_Rigged__Jack_In_The_Box_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1J = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1J = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_123 = {
  id: id$1J,
  kind: kind$1J,
  use: use$1J,
  order: order$1J,
  name: name$1J,
  look: look$1J,
  group: group$1J,
  blood: blood$1J,
  nameTheme: nameTheme$1J,
  bio: bio$1J,
  body: body$1J,
  size: size$q,
  portrait: portrait$1J,
  notes: notes$1J,
  source: source$1J,
  finish: finish$1J,
  fixes: fixes$1J
};
const id$1I = "meshy_karen";
const kind$1I = "character";
const use$1I = "player";
const order$1I = 242;
const name$1I = "Linda Refundsworth";
const look$1I = "core.karen";
const group$1I = "horror";
const blood$1I = "red";
const nameTheme$1I = "undead";
const bio$1I = "Death did not stop her asking for the manager.";
const body$1I = "female";
const portrait$1I = { "yaw": 7.7, "pitch": -11.6, "distance": 1.392, "offset": [-2e-3, -0.033, 0], "pose": "idle" };
const notes$1I = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("Karen Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22). A variant of Dez Kickley since 2026-11-26 (owner: one character with variant looks, like the chimp's; this id kept, so a saved pick plays this look on Dez Kickley's picker).`;
const source$1I = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_Karen_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1I = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1I = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const variant$l = "Linda";
const variantOf$h = "core.hoodieguy";
const __vite_glob_0_124 = {
  id: id$1I,
  kind: kind$1I,
  use: use$1I,
  order: order$1I,
  name: name$1I,
  look: look$1I,
  group: group$1I,
  blood: blood$1I,
  nameTheme: nameTheme$1I,
  bio: bio$1I,
  body: body$1I,
  portrait: portrait$1I,
  notes: notes$1I,
  source: source$1I,
  finish: finish$1I,
  fixes: fixes$1I,
  variant: variant$l,
  variantOf: variantOf$h
};
const id$1H = "meshy_kato";
const kind$1H = "character";
const use$1H = "player";
const order$1H = 56;
const name$1H = "Kato Emberline";
const look$1H = "core.kato";
const group$1H = "historical";
const blood$1H = "red";
const loadout$g = ["core.battle_axe"];
const nameTheme$1H = "barbarian";
const bio$1H = "Paints himself in the ash of the last arena he won.";
const body$1H = "male";
const portrait$1H = { "yaw": 11.4, "pitch": -6.2, "distance": 1.321, "offset": [0, -0.037, 0], "pose": "idle" };
const notes$1H = `Kato Emberline takes Ashwalker's place (owner, 2026-11-26: "Kato is Ashwalker's true replacement"; "Kato is fine"): the ash-painted look this id had before 2026-11-26, its new model. Built 2026-11-26 as core.ashtribal, then on core.ashwalker, then (owner, 2026-11-26 evening: ids that read like the others) on core.kato, both earlier ids retired to it (RETIRED_LOOKS); the red-beret upload that had this id is Shaka Mpande (core.shaka). Drive intake of 2026-11-26 ("ash tribal rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1H = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_ash_tribal_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1H = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1H = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_125 = {
  id: id$1H,
  kind: kind$1H,
  use: use$1H,
  order: order$1H,
  name: name$1H,
  look: look$1H,
  group: group$1H,
  blood: blood$1H,
  loadout: loadout$g,
  nameTheme: nameTheme$1H,
  bio: bio$1H,
  body: body$1H,
  portrait: portrait$1H,
  notes: notes$1H,
  source: source$1H,
  finish: finish$1H,
  fixes: fixes$1H
};
const id$1G = "meshy_khan";
const kind$1G = "character";
const use$1G = "player";
const order$1G = 275;
const name$1G = "Genghis Khan";
const look$1G = "core.khan";
const group$1G = "historical";
const blood$1G = "red";
const loadout$f = ["core.scimitar", "core.crossbow"];
const nameTheme$1G = "barbarian";
const bio$1G = "Rides further in a day than most armies march in a week.";
const body$1G = "male";
const size$p = "large";
const portrait$1G = { "yaw": 11.6, "pitch": -16, "distance": 1.015, "offset": [-0.017, -0.06, 0], "pose": "idle" };
const notes$1G = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("GenghisKhanRemesh15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1G = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_GenghisKhanRemesh15k_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1G = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1G = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_126 = {
  id: id$1G,
  kind: kind$1G,
  use: use$1G,
  order: order$1G,
  name: name$1G,
  look: look$1G,
  group: group$1G,
  blood: blood$1G,
  loadout: loadout$f,
  nameTheme: nameTheme$1G,
  bio: bio$1G,
  body: body$1G,
  size: size$p,
  portrait: portrait$1G,
  notes: notes$1G,
  source: source$1G,
  finish: finish$1G,
  fixes: fixes$1G
};
const id$1F = "meshy_knight";
const kind$1F = "character";
const use$1F = "player";
const order$1F = 1;
const name$1F = "Iron Knight";
const look$1F = "core.knight";
const group$1F = "space";
const blood$1F = "red";
const nameTheme$1F = "knight";
const bio$1F = "Rode out to a tournament in 1342 and took a very wrong turn. Still undefeated.";
const body$1F = "male";
const size$o = "large";
const portrait$1F = { "yaw": 14.6, "pitch": -5, "distance": 1.123, "offset": [0, -0.015, 0], "pose": "idle" };
const source$1F = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-27", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1u3Vsb-lGE4-2RrWPIw361epdh17CojPP\\.glb$" };
const finish$1F = { "metallic": 0.35, "roughness": 0.45 };
const fixes$1F = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const notes$1F = `New model 2026-11-27 (owner's character round (d), 2026-11-27/28: replaced in place, id, name, row and stats kept). Drive intake ("Meshy Merged Animations", as Meshy names the download; Drive 1u3Vsb-lGE4-2RrWPIw361epdh17CojPP, uploaded 2026-11-27, saved here as Meshy_AI_Meshy_Merged_Animations_<Drive id>.glb since all eleven share one name; matched to this character from a contact sheet beside its old model; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"). The model before it (Meshy Community CC0) no longer ships.`;
const __vite_glob_0_127 = {
  id: id$1F,
  kind: kind$1F,
  use: use$1F,
  order: order$1F,
  name: name$1F,
  look: look$1F,
  group: group$1F,
  blood: blood$1F,
  nameTheme: nameTheme$1F,
  bio: bio$1F,
  body: body$1F,
  size: size$o,
  portrait: portrait$1F,
  source: source$1F,
  finish: finish$1F,
  fixes: fixes$1F,
  notes: notes$1F
};
const id$1E = "meshy_koala";
const kind$1E = "character";
const use$1E = "player";
const order$1E = 216;
const name$1E = "Napster";
const look$1E = "core.koala";
const group$1E = "animals";
const blood$1E = "red";
const nameTheme$1E = "critter";
const bio$1E = "Wakes for the fight, then straight back to sleep.";
const body$1E = "male";
const size$n = "small";
const portrait$1E = { "yaw": 14.6, "pitch": 3.6, "distance": 1.547, "offset": [-0.022, -0.193, 6e-3], "pose": "idle" };
const notes$1E = "Drive intake of 2026-11-25 (\"sleepy koala 3d\", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22). Pistol hold (2026-11-26): the pistol's grip showed 3 cm through the shooting hand's palm, so it sits 5 cm further across into the fingers (`fixes.grip.gripPistol`, the support hand's point with it).";
const source$1E = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_sleepy_koala_3d_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1E = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1E = { "grip": { "gripPistol": [0.05, 0.011, -9e-3], "supportPistol": [0.025, -4e-3, -0.02] }, "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_128 = {
  id: id$1E,
  kind: kind$1E,
  use: use$1E,
  order: order$1E,
  name: name$1E,
  look: look$1E,
  group: group$1E,
  blood: blood$1E,
  nameTheme: nameTheme$1E,
  bio: bio$1E,
  body: body$1E,
  size: size$n,
  portrait: portrait$1E,
  notes: notes$1E,
  source: source$1E,
  finish: finish$1E,
  fixes: fixes$1E
};
const id$1D = "meshy_lancer";
const kind$1D = "character";
const use$1D = "player";
const order$1D = 19;
const name$1D = "Lancer Mei";
const look$1D = "core.mei";
const group$1D = "historical";
const blood$1D = "red";
const loadout$e = ["core.spear"];
const nameTheme$1D = "ninja";
const bio$1D = "Trained with the lance for twenty years. Took about twenty seconds to learn the rifle.";
const body$1D = "female";
const portrait$1D = { "yaw": 12.6, "pitch": -12.3, "distance": 1.308, "offset": [-0.01, -0.105, 1e-3], "pose": "idle" };
const notes$1D = `New model 2026-11-26 (owner: her new dynasty model, in Legends with the Asian dynasty; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "Female lancer") no longer ships. Drive intake of 2026-11-26 ("rigged female dynasty", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1D = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_rigged_female_dynasty_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1D = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1D = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_129 = {
  id: id$1D,
  kind: kind$1D,
  use: use$1D,
  order: order$1D,
  name: name$1D,
  look: look$1D,
  group: group$1D,
  blood: blood$1D,
  loadout: loadout$e,
  nameTheme: nameTheme$1D,
  bio: bio$1D,
  body: body$1D,
  portrait: portrait$1D,
  notes: notes$1D,
  source: source$1D,
  finish: finish$1D,
  fixes: fixes$1D
};
const id$1C = "meshy_larry";
const kind$1C = "character";
const use$1C = "player";
const order$1C = 69;
const name$1C = "Scary Larry";
const look$1C = "core.larry";
const group$1C = "horror";
const blood$1C = "red";
const nameTheme$1C = "spooky";
const bio$1C = "Lives under the stairs of every map. Comes out for the scoreboard.";
const body$1C = "male";
const portrait$1C = { "yaw": 6.5, "pitch": -2.5, "distance": 1.386, "offset": [0, -0.025, 0], "pose": "idle" };
const notes$1C = `The owner's own Meshy model, made and rigged in Meshy (Drive folder, 2026-11-01: "scary larry rigged", the All Animations GLB; its two clips are not used). Its rig names its joints the Mixamo way (mixamorig:Hips ...), read as Meshy's. A grinning man in a cap, tactical vest and camouflage shorts. Licence (the owner's rule, 2026-11-06: models from the owner's Drive are Meshy Community CC0 unless the owner says they made them): recorded as Meshy Community, CC0 per the owner; it was recorded as owned before, with no record of the owner saying they made it (provenance audit, HANDOFF.md "Intake of 2026-11-06"). Post URL pending; if the owner made it, it goes back to owned. A variant of Freaky Frida since 2026-11-26 (owner: one character with variant looks, like the chimp's; this id kept, so a saved pick plays this look on Freaky Frida's picker).`;
const source$1C = { "license": "CC0", "author": "Meshy Community (CC0 per the owner)", "community": { "model": "scary larry rigged" }, "date": "2026-11-01", "url": null, "file": "^Meshy_AI_scary_larry_rigged_All_Animations\\.glb$" };
const finish$1C = { "metallic": 0, "roughness": 0.8 };
const fixes$1C = { "triangles": 11e3, "feet": true };
const __vite_glob_0_130 = {
  id: id$1C,
  kind: kind$1C,
  use: use$1C,
  order: order$1C,
  name: name$1C,
  look: look$1C,
  group: group$1C,
  blood: blood$1C,
  nameTheme: nameTheme$1C,
  bio: bio$1C,
  body: body$1C,
  portrait: portrait$1C,
  notes: notes$1C,
  source: source$1C,
  finish: finish$1C,
  fixes: fixes$1C
};
const id$1B = "meshy_lionheart";
const kind$1B = "character";
const use$1B = "player";
const order$1B = 246;
const name$1B = "Ser Aldous Lionmane";
const look$1B = "core.lionheart";
const group$1B = "historical";
const blood$1B = "red";
const nameTheme$1B = "knight";
const bio$1B = "Crossed half the world for a fight and found this one.";
const body$1B = "male";
const portrait$1B = { "yaw": 10.9, "pitch": -9.4, "distance": 1.363, "offset": [-3e-3, -0.058, 0], "pose": "idle" };
const notes$1B = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("Lionheart Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1B = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_Lionheart_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1B = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1B = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_131 = {
  id: id$1B,
  kind: kind$1B,
  use: use$1B,
  order: order$1B,
  name: name$1B,
  look: look$1B,
  group: group$1B,
  blood: blood$1B,
  nameTheme: nameTheme$1B,
  bio: bio$1B,
  body: body$1B,
  portrait: portrait$1B,
  notes: notes$1B,
  source: source$1B,
  finish: finish$1B,
  fixes: fixes$1B
};
const id$1A = "meshy_lionsuit";
const kind$1A = "character";
const use$1A = "player";
const order$1A = 139;
const name$1A = "Kesi Tallgrass";
const look$1A = "core.lionsuit";
const group$1A = "animals";
const blood$1A = "red";
const nameTheme$1A = "cat";
const bio$1A = "Knows every trail on the savanna, and every trail you left.";
const body$1A = "female";
const portrait$1A = { "yaw": 14.6, "pitch": -14.5, "distance": 1.358, "offset": [3e-3, -0.026, 0], "pose": "idle" };
const notes$1A = `Lion in a Suit became Kesi Tallgrass (owner, 2026-11-25: "The lions are getting replaced respectively (one becomes lioness safari)"; name and bio ours, the owner can rename her). New model 2026-11-25 (owner: "many are replacements for what we currently have"; id and place kept, as Thornweaver's and Anoobys's swaps). Lion in a Suit's model until 2026-11-25 ("Lion in Suit T Pose", Meshy Community CC0) no longer ships (a community model, not the owner's: owner, 2026-11-25, only the owner's own retired models stay as MapMaker figures). Drive intake of 2026-11-25 ("safari scout lioness 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-25: "all are the owner's own Meshy creations"; standing rule since 2026-11-22).`;
const source$1A = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_safari_scout_lioness_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1A = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1A = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_132 = {
  id: id$1A,
  kind: kind$1A,
  use: use$1A,
  order: order$1A,
  name: name$1A,
  look: look$1A,
  group: group$1A,
  blood: blood$1A,
  nameTheme: nameTheme$1A,
  bio: bio$1A,
  body: body$1A,
  portrait: portrait$1A,
  notes: notes$1A,
  source: source$1A,
  finish: finish$1A,
  fixes: fixes$1A
};
const id$1z = "meshy_magmajuggernaut";
const kind$1z = "character";
const use$1z = "player";
const order$1z = 194;
const name$1z = "Ignatius Slagg";
const look$1z = "core.magmajuggernaut";
const group$1z = "legends";
const blood$1z = "spirit";
const nameTheme$1z = "myth";
const bio$1z = "Walked out of a volcano and kept the heat. Mind the floor.";
const body$1z = "male";
const size$m = "large";
const portrait$1z = { "yaw": 15.8, "pitch": 1, "distance": 0.878, "offset": [6e-3, -0.134, 0], "pose": "idle" };
const notes$1z = `Drive intake of 2026-11-22, third batch ("MagmaJuggernaut3D", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"). Moved from Horrors & Creatures to Legends (owner, 2026-11-25).`;
const source$1z = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_MagmaJuggernaut3D_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1z = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1z = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_133 = {
  id: id$1z,
  kind: kind$1z,
  use: use$1z,
  order: order$1z,
  name: name$1z,
  look: look$1z,
  group: group$1z,
  blood: blood$1z,
  nameTheme: nameTheme$1z,
  bio: bio$1z,
  body: body$1z,
  size: size$m,
  portrait: portrait$1z,
  notes: notes$1z,
  source: source$1z,
  finish: finish$1z,
  fixes: fixes$1z
};
const id$1y = "meshy_mantisshrimp";
const kind$1y = "character";
const use$1y = "player";
const order$1y = 187;
const name$1y = "Ryo Snapclaw";
const look$1y = "core.mantisshrimp";
const group$1y = "animals";
const blood$1y = "blue";
const nameTheme$1y = "critter";
const bio$1y = "Punches faster than a bullet. Brought a gun anyway.";
const body$1y = "male";
const portrait$1y = { "yaw": 6.5, "pitch": -11.5, "distance": 1.112, "offset": [-3e-3, -0.068, 2e-3], "pose": "idle" };
const notes$1y = `Drive intake of 2026-11-22, afternoon ("mantis shrimp samurai 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations").`;
const source$1y = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_mantis_shrimp_samurai_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1y = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1y = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_134 = {
  id: id$1y,
  kind: kind$1y,
  use: use$1y,
  order: order$1y,
  name: name$1y,
  look: look$1y,
  group: group$1y,
  blood: blood$1y,
  nameTheme: nameTheme$1y,
  bio: bio$1y,
  body: body$1y,
  portrait: portrait$1y,
  notes: notes$1y,
  source: source$1y,
  finish: finish$1y,
  fixes: fixes$1y
};
const id$1x = "meshy_mechanic";
const kind$1x = "character";
const use$1x = "player";
const order$1x = 132;
const name$1x = "The Mechanic";
const look$1x = "core.mechanic";
const group$1x = "folk";
const blood$1x = "red";
const nameTheme$1x = "townsfolk";
const bio$1x = "Fixes anything with a wrench. Breaks the rest with it too.";
const body$1x = "male";
const portrait$1x = { "yaw": 14.6, "pitch": -4, "distance": 1.925, "offset": [-0.013, -0.075, 0], "pose": "idle" };
const notes$1x = `New model 2026-11-27 (owner's character round (d), 2026-11-27/28: replaced in place, id, name, row and stats kept). Drive intake ("Meshy Merged Animations", as Meshy names the download; Drive 1DD3rUCuM32BYVJRzpgk2WjupW5mFJFp7, uploaded 2026-11-27, saved here as Meshy_AI_Meshy_Merged_Animations_<Drive id>.glb since all eleven share one name; matched to this character from a contact sheet beside its old model; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"). The model before it (Meshy Community CC0) no longer ships.`;
const source$1x = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-27", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1DD3rUCuM32BYVJRzpgk2WjupW5mFJFp7\\.glb$" };
const finish$1x = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1x = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_135 = {
  id: id$1x,
  kind: kind$1x,
  use: use$1x,
  order: order$1x,
  name: name$1x,
  look: look$1x,
  group: group$1x,
  blood: blood$1x,
  nameTheme: nameTheme$1x,
  bio: bio$1x,
  body: body$1x,
  portrait: portrait$1x,
  notes: notes$1x,
  source: source$1x,
  finish: finish$1x,
  fixes: fixes$1x
};
const id$1w = "meshy_medicautomaton";
const kind$1w = "character";
const use$1w = "player";
const order$1w = 89;
const name$1w = "Field Medic Automaton";
const look$1w = "core.medicautomaton";
const group$1w = "machines";
const blood$1w = "oil";
const nameTheme$1w = "robot";
const bio$1w = "Patches you up, then patches you out. Bedside manner not installed.";
const body$1w = "male";
const portrait$1w = { "yaw": 14.6, "pitch": -7, "distance": 1.762, "offset": [0, -0.045, 0], "pose": "idle" };
const notes$1w = `New model 2026-11-26 (owner: Field Medic Automaton's replacement; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "Field Medic Automaton") no longer ships. Drive intake of 2026-11-26 ("Sci Fi Medic Robot Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1w = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Sci_Fi_Medic_Robot_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1w = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1w = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "skin": { "hinge": ["legs", "arms"] } };
const __vite_glob_0_136 = {
  id: id$1w,
  kind: kind$1w,
  use: use$1w,
  order: order$1w,
  name: name$1w,
  look: look$1w,
  group: group$1w,
  blood: blood$1w,
  nameTheme: nameTheme$1w,
  bio: bio$1w,
  body: body$1w,
  portrait: portrait$1w,
  notes: notes$1w,
  source: source$1w,
  finish: finish$1w,
  fixes: fixes$1w
};
const id$1v = "meshy_merc";
const kind$1v = "character";
const use$1v = "player";
const order$1v = 280;
const name$1v = "Ryker Voss";
const look$1v = "core.merc";
const group$1v = "space";
const blood$1v = "red";
const nameTheme$1v = "soldier";
const bio$1v = "Broke out of three prison moons. Charges by the jump.";
const body$1v = "male";
const variant$k = "Prison";
const portrait$1v = { "yaw": 14.6, "pitch": -11, "distance": 1.331, "offset": [0, -0.02, 0], "pose": "idle" };
const notes$1v = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("merc base prison rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1v = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_merc_base_prison_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1v = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1v = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_137 = {
  id: id$1v,
  kind: kind$1v,
  use: use$1v,
  order: order$1v,
  name: name$1v,
  look: look$1v,
  group: group$1v,
  blood: blood$1v,
  nameTheme: nameTheme$1v,
  bio: bio$1v,
  body: body$1v,
  variant: variant$k,
  portrait: portrait$1v,
  notes: notes$1v,
  source: source$1v,
  finish: finish$1v,
  fixes: fixes$1v
};
const id$1u = "meshy_merc_gladiator";
const kind$1u = "character";
const use$1u = "player";
const order$1u = 282;
const name$1u = "Gladiator Ryker";
const look$1u = "core.merc_gladiator";
const group$1u = "space";
const blood$1u = "red";
const nameTheme$1u = "soldier";
const bio$1u = "Broke out of three prison moons. Charges by the jump.";
const body$1u = "male";
const variant$j = "Gladiator";
const variantOf$g = "core.merc";
const portrait$1u = { "yaw": 14.6, "pitch": -6.5, "distance": 1.594, "offset": [0, -0.035, 0], "pose": "idle" };
const notes$1u = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("merc gladiator rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1u = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_merc_gladiator_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1u = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1u = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_138 = {
  id: id$1u,
  kind: kind$1u,
  use: use$1u,
  order: order$1u,
  name: name$1u,
  look: look$1u,
  group: group$1u,
  blood: blood$1u,
  nameTheme: nameTheme$1u,
  bio: bio$1u,
  body: body$1u,
  variant: variant$j,
  variantOf: variantOf$g,
  portrait: portrait$1u,
  notes: notes$1u,
  source: source$1u,
  finish: finish$1u,
  fixes: fixes$1u
};
const id$1t = "meshy_merc_hunter";
const kind$1t = "character";
const use$1t = "player";
const order$1t = 281;
const name$1t = "Space Hunter Ryker";
const look$1t = "core.merc_hunter";
const group$1t = "space";
const blood$1t = "red";
const nameTheme$1t = "soldier";
const bio$1t = "Broke out of three prison moons. Charges by the jump.";
const body$1t = "male";
const variant$i = "Space Hunter";
const variantOf$f = "core.merc";
const portrait$1t = { "yaw": 14.6, "pitch": -17.5, "distance": 1.305, "offset": [0, 0, 0], "pose": "idle" };
const notes$1t = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("merc space hunter rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1t = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_merc_space_hunter_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1t = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1t = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_139 = {
  id: id$1t,
  kind: kind$1t,
  use: use$1t,
  order: order$1t,
  name: name$1t,
  look: look$1t,
  group: group$1t,
  blood: blood$1t,
  nameTheme: nameTheme$1t,
  bio: bio$1t,
  body: body$1t,
  variant: variant$i,
  variantOf: variantOf$f,
  portrait: portrait$1t,
  notes: notes$1t,
  source: source$1t,
  finish: finish$1t,
  fixes: fixes$1t
};
const id$1s = "meshy_merc_smuggler";
const kind$1s = "character";
const use$1s = "player";
const order$1s = 283;
const name$1s = "Smuggler Ryker";
const look$1s = "core.merc_smuggler";
const group$1s = "space";
const blood$1s = "red";
const nameTheme$1s = "soldier";
const bio$1s = "Broke out of three prison moons. Charges by the jump.";
const body$1s = "male";
const variant$h = "Smuggler";
const variantOf$e = "core.merc";
const portrait$1s = { "yaw": 14.6, "pitch": -10, "distance": 1.386, "offset": [0, 0, 0], "pose": "idle" };
const notes$1s = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("merc smuggler rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1s = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_merc_smuggler_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1s = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1s = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_140 = {
  id: id$1s,
  kind: kind$1s,
  use: use$1s,
  order: order$1s,
  name: name$1s,
  look: look$1s,
  group: group$1s,
  blood: blood$1s,
  nameTheme: nameTheme$1s,
  bio: bio$1s,
  body: body$1s,
  variant: variant$h,
  variantOf: variantOf$e,
  portrait: portrait$1s,
  notes: notes$1s,
  source: source$1s,
  finish: finish$1s,
  fixes: fixes$1s
};
const id$1r = "meshy_merc_wasteland";
const kind$1r = "character";
const use$1r = "player";
const order$1r = 284;
const name$1r = "Wasteland Ryker";
const look$1r = "core.merc_wasteland";
const group$1r = "space";
const blood$1r = "red";
const nameTheme$1r = "soldier";
const bio$1r = "Broke out of three prison moons. Charges by the jump.";
const body$1r = "male";
const variant$g = "Wasteland";
const variantOf$d = "core.merc";
const portrait$1r = { "yaw": 14.6, "pitch": -15.5, "distance": 1.279, "offset": [0, 0, 0], "pose": "idle" };
const notes$1r = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("merc wasteland rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1r = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_merc_wasteland_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1r = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1r = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_141 = {
  id: id$1r,
  kind: kind$1r,
  use: use$1r,
  order: order$1r,
  name: name$1r,
  look: look$1r,
  group: group$1r,
  blood: blood$1r,
  nameTheme: nameTheme$1r,
  bio: bio$1r,
  body: body$1r,
  variant: variant$g,
  variantOf: variantOf$d,
  portrait: portrait$1r,
  notes: notes$1r,
  source: source$1r,
  finish: finish$1r,
  fixes: fixes$1r
};
const id$1q = "meshy_monk";
const kind$1q = "character";
const use$1q = "player";
const order$1q = 41;
const name$1q = "Brother Silencio";
const look$1q = "core.ansel";
const group$1q = "folk";
const blood$1q = "red";
const nameTheme$1q = "knight";
const bio$1q = "Took a vow of silence. His shotgun did not.";
const body$1q = "male";
const portrait$1q = { "yaw": 8.1, "pitch": -10.5, "distance": 1.146, "offset": [-2e-3, 2e-3, 4e-3], "pose": "idle" };
const notes$1q = `New model 2026-11-26 (owner's 11-26 batch: replaced in place, id, name and place kept). Brother Silencio's model until 2026-11-26 (a Meshy Community CC0 model "Medieval Monk in Contemplation") no longer ships (retired characters are removed, owner 2026-11-26). Drive intake of 2026-11-26 ("Brother Silencio Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1q = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Brother_Silencio_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1q = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1q = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_142 = {
  id: id$1q,
  kind: kind$1q,
  use: use$1q,
  order: order$1q,
  name: name$1q,
  look: look$1q,
  group: group$1q,
  blood: blood$1q,
  nameTheme: nameTheme$1q,
  bio: bio$1q,
  body: body$1q,
  portrait: portrait$1q,
  notes: notes$1q,
  source: source$1q,
  finish: finish$1q,
  fixes: fixes$1q
};
const id$1p = "meshy_mummybot";
const kind$1p = "character";
const use$1p = "player";
const order$1p = 84;
const name$1p = "Mummy Bot";
const look$1p = "core.mummybot";
const group$1p = "machines";
const blood$1p = "oil";
const nameTheme$1p = "undead";
const bio$1p = "Wrapped for eternity, rebooted for Tuesday. Bandages are load-bearing.";
const body$1p = "male";
const portrait$1p = { "yaw": 14.6, "pitch": -10, "distance": 1.626, "offset": [-2e-3, -0.065, 5e-3], "pose": "idle" };
const notes$1p = `New model 2026-11-27 (owner's character round (d), 2026-11-27/28: replaced in place, id, name, row and stats kept). Drive intake ("Meshy Merged Animations", as Meshy names the download; Drive 1Nt_448qp1xV9bDmt39I7MS73v3RD-9Kv, uploaded 2026-11-27, saved here as Meshy_AI_Meshy_Merged_Animations_<Drive id>.glb since all eleven share one name; matched to this character from a contact sheet beside its old model; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"). The model before it (Meshy Community CC0) no longer ships.`;
const source$1p = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-27", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1Nt_448qp1xV9bDmt39I7MS73v3RD-9Kv\\.glb$" };
const finish$1p = { "metallic": 0.2, "roughness": 0.7 };
const fixes$1p = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_143 = {
  id: id$1p,
  kind: kind$1p,
  use: use$1p,
  order: order$1p,
  name: name$1p,
  look: look$1p,
  group: group$1p,
  blood: blood$1p,
  nameTheme: nameTheme$1p,
  bio: bio$1p,
  body: body$1p,
  portrait: portrait$1p,
  notes: notes$1p,
  source: source$1p,
  finish: finish$1p,
  fixes: fixes$1p
};
const id$1o = "meshy_mystic";
const kind$1o = "character";
const use$1o = "player";
const order$1o = 157;
const name$1o = "Madame Zephyrine";
const look$1o = "core.mystic";
const group$1o = "legends";
const blood$1o = "spirit";
const nameTheme$1o = "wizard";
const bio$1o = "Saw this match coming three days ago.";
const body$1o = "female";
const size$l = "large";
const portrait$1o = { "yaw": 11.2, "pitch": -6.9, "distance": 0.858, "offset": [-3e-3, -0.107, 0], "pose": "idle" };
const notes$1o = `Drive intake of 2026-11-21/22 ("MysticTPoseRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Mystic" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$1o = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_MysticTPoseRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1o = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1o = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_144 = {
  id: id$1o,
  kind: kind$1o,
  use: use$1o,
  order: order$1o,
  name: name$1o,
  look: look$1o,
  group: group$1o,
  blood: blood$1o,
  nameTheme: nameTheme$1o,
  bio: bio$1o,
  body: body$1o,
  size: size$l,
  portrait: portrait$1o,
  notes: notes$1o,
  source: source$1o,
  finish: finish$1o,
  fixes: fixes$1o
};
const id$1n = "meshy_octobuddy";
const kind$1n = "character";
const use$1n = "player";
const order$1n = 119;
const name$1n = "Octo Buddy";
const look$1n = "core.octobuddy";
const group$1n = "animals";
const blood$1n = "blue";
const nameTheme$1n = "critter";
const bio$1n = "Eight arms, one grudge. He only brought two of them to the fight.";
const body$1n = "male";
const portrait$1n = { "yaw": 1.5, "pitch": -7.5, "distance": 1.472, "offset": [0, -0.1, 0], "pose": "idle" };
const notes$1n = `New model 2026-11-26 (owner: Octo Buddy's replacement; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "Octo Buddy villain") no longer ships. Drive intake of 2026-11-26 ("funky streetwear octopus 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1n = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_funky_streetwear_octopus_15k_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1n = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1n = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_145 = {
  id: id$1n,
  kind: kind$1n,
  use: use$1n,
  order: order$1n,
  name: name$1n,
  look: look$1n,
  group: group$1n,
  blood: blood$1n,
  nameTheme: nameTheme$1n,
  bio: bio$1n,
  body: body$1n,
  portrait: portrait$1n,
  notes: notes$1n,
  source: source$1n,
  finish: finish$1n,
  fixes: fixes$1n
};
const id$1m = "meshy_officeworker";
const kind$1m = "character";
const use$1m = "player";
const order$1m = 240;
const name$1m = "Marla Quarterly";
const look$1m = "core.officeworker";
const group$1m = "horror";
const blood$1m = "red";
const nameTheme$1m = "undead";
const bio$1m = "Still closing the quarter. Has not noticed she is dead.";
const body$1m = "female";
const portrait$1m = { "yaw": 7.7, "pitch": -12.7, "distance": 1.298, "offset": [-5e-3, -0.019, 0], "pose": "idle" };
const notes$1m = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("Office Female Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22). A variant of Dez Kickley since 2026-11-26 (owner: one character with variant looks, like the chimp's; this id kept, so a saved pick plays this look on Dez Kickley's picker).`;
const source$1m = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_Office_Female_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1m = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1m = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const variant$f = "Marla";
const variantOf$c = "core.hoodieguy";
const __vite_glob_0_146 = {
  id: id$1m,
  kind: kind$1m,
  use: use$1m,
  order: order$1m,
  name: name$1m,
  look: look$1m,
  group: group$1m,
  blood: blood$1m,
  nameTheme: nameTheme$1m,
  bio: bio$1m,
  body: body$1m,
  portrait: portrait$1m,
  notes: notes$1m,
  source: source$1m,
  finish: finish$1m,
  fixes: fixes$1m,
  variant: variant$f,
  variantOf: variantOf$c
};
const id$1l = "meshy_oldtimer";
const kind$1l = "character";
const use$1l = "player";
const order$1l = 108;
const name$1l = "Old Timer";
const look$1l = "core.oldtimer";
const group$1l = "folk";
const blood$1l = "red";
const nameTheme$1l = "townsfolk";
const bio$1l = "Ninety-three, still drives, still wins.";
const body$1l = "male";
const portrait$1l = { "yaw": 7.3, "pitch": -8.3, "distance": 1.355, "offset": [-5e-3, -0.021, 0], "pose": "idle" };
const notes$1l = `New model 2026-11-27 (owner's character round (d), 2026-11-27/28: replaced in place, id, name, row and stats kept). Drive intake ("Meshy Merged Animations", as Meshy names the download; Drive 1PoyiB3eCSJ2aymjpYbTwluOwOhHUdn7_, uploaded 2026-11-27, saved here as Meshy_AI_Meshy_Merged_Animations_<Drive id>.glb since all eleven share one name; matched to this character from a contact sheet beside its old model; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"). The model before it (Meshy, owned) no longer ships.`;
const source$1l = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-27", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1PoyiB3eCSJ2aymjpYbTwluOwOhHUdn7_\\.glb$" };
const finish$1l = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1l = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_147 = {
  id: id$1l,
  kind: kind$1l,
  use: use$1l,
  order: order$1l,
  name: name$1l,
  look: look$1l,
  group: group$1l,
  blood: blood$1l,
  nameTheme: nameTheme$1l,
  bio: bio$1l,
  body: body$1l,
  portrait: portrait$1l,
  notes: notes$1l,
  source: source$1l,
  finish: finish$1l,
  fixes: fixes$1l
};
const id$1k = "meshy_orangeengineer";
const kind$1k = "character";
const use$1k = "player";
const order$1k = 80;
const name$1k = "Orange Suit Engineer";
const look$1k = "core.orangeengineer";
const group$1k = "folk";
const blood$1k = "red";
const nameTheme$1k = "townsfolk";
const bio$1k = "Fixes the generator mid-firefight. Bills you for the overtime.";
const body$1k = "male";
const portrait$1k = { "yaw": 9.6, "pitch": -11.4, "distance": 1.348, "offset": [-7e-3, -0.034, 0], "pose": "idle" };
const notes$1k = `New model 2026-11-26 (owner's 11-26 batch: replaced in place, id, name and place kept). Orange Suit Engineer's model until 2026-11-26 (a Meshy Community CC0 model "Engineer in Orange Suit") no longer ships (retired characters are removed, owner 2026-11-26). Drive intake of 2026-11-26 ("orange engineer rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1k = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_orange_engineer_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1k = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1k = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_148 = {
  id: id$1k,
  kind: kind$1k,
  use: use$1k,
  order: order$1k,
  name: name$1k,
  look: look$1k,
  group: group$1k,
  blood: blood$1k,
  nameTheme: nameTheme$1k,
  bio: bio$1k,
  body: body$1k,
  portrait: portrait$1k,
  notes: notes$1k,
  source: source$1k,
  finish: finish$1k,
  fixes: fixes$1k
};
const id$1j = "meshy_outlawranger";
const kind$1j = "character";
const use$1j = "player";
const order$1j = 209;
const name$1j = "Cutter McCrae";
const look$1j = "core.outlawranger";
const group$1j = "historical";
const blood$1j = "red";
const loadout$d = ["core.revolver", "core.sawed_off"];
const nameTheme$1j = "cowboy";
const bio$1j = "Rode in on a wanted poster. Rode out with the reward, and the horse.";
const body$1j = "female";
const portrait$1j = { "yaw": 11.8, "pitch": -13, "distance": 1.476, "offset": [-4e-3, -0.047, 2e-3], "pose": "idle" };
const notes$1j = `Drive intake of 2026-11-25 ("OutlawRangerRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$1j = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_OutlawRangerRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1j = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1j = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_149 = {
  id: id$1j,
  kind: kind$1j,
  use: use$1j,
  order: order$1j,
  name: name$1j,
  look: look$1j,
  group: group$1j,
  blood: blood$1j,
  loadout: loadout$d,
  nameTheme: nameTheme$1j,
  bio: bio$1j,
  body: body$1j,
  portrait: portrait$1j,
  notes: notes$1j,
  source: source$1j,
  finish: finish$1j,
  fixes: fixes$1j
};
const id$1i = "meshy_owlsniper";
const kind$1i = "character";
const use$1i = "player";
const order$1i = 177;
const name$1i = "Ollie Hooter";
const sortAs$4 = "05 Ollie Hootman";
const size$k = "small";
const look$1i = "core.owlsniper";
const group$1i = "animals";
const blood$1i = "red";
const nameTheme$1i = "critter";
const bio$1i = "Sees in the dark, never blinks at the scope.";
const body$1i = "male";
const portrait$1i = { "yaw": 14.6, "pitch": -17, "distance": 1.547, "offset": [-4e-3, -0.091, 3e-3], "pose": "idle" };
const notes$1i = `Drive intake of 2026-11-21/22 ("owl sniper game ready", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Owl Sniper" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$1i = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_owl_sniper_game_ready_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1i = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1i = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_150 = {
  id: id$1i,
  kind: kind$1i,
  use: use$1i,
  order: order$1i,
  name: name$1i,
  sortAs: sortAs$4,
  size: size$k,
  look: look$1i,
  group: group$1i,
  blood: blood$1i,
  nameTheme: nameTheme$1i,
  bio: bio$1i,
  body: body$1i,
  portrait: portrait$1i,
  notes: notes$1i,
  source: source$1i,
  finish: finish$1i,
  fixes: fixes$1i
};
const id$1h = "meshy_paladin";
const kind$1h = "character";
const use$1h = "player";
const order$1h = 278;
const name$1h = "Ser Aurelian Dawnshield";
const look$1h = "core.paladin";
const group$1h = "space";
const blood$1h = "red";
const nameTheme$1h = "knight";
const bio$1h = "The royal champion. Polishes his armour between rounds, and sometimes during.";
const body$1h = "male";
const portrait$1h = { "yaw": 9, "pitch": -7.5, "distance": 1.016, "offset": [0, -0.135, 0], "pose": "idle" };
const notes$1h = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("paladin royal champion rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1h = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_paladin_royal_champion_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1h = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1h = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_151 = {
  id: id$1h,
  kind: kind$1h,
  use: use$1h,
  order: order$1h,
  name: name$1h,
  look: look$1h,
  group: group$1h,
  blood: blood$1h,
  nameTheme: nameTheme$1h,
  bio: bio$1h,
  body: body$1h,
  portrait: portrait$1h,
  notes: notes$1h,
  source: source$1h,
  finish: finish$1h,
  fixes: fixes$1h
};
const id$1g = "meshy_paratrooper";
const kind$1g = "character";
const use$1g = "player";
const order$1g = 250;
const name$1g = "Sgt. Mickey Callahan";
const look$1g = "core.paratrooper";
const group$1g = "soldiers";
const branch$9 = "army";
const blood$1g = "red";
const nameTheme$1g = "soldier";
const bio$1g = "Jumped at midnight, landed in a cow field, still made the bridge.";
const body$1g = "male";
const portrait$1g = { "yaw": 6.5, "pitch": -7.6, "distance": 1.349, "offset": [-6e-3, -0.036, 0], "pose": "idle" };
const notes$1g = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("ParatrooperRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1g = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_ParatrooperRigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1g = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1g = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_152 = {
  id: id$1g,
  kind: kind$1g,
  use: use$1g,
  order: order$1g,
  name: name$1g,
  look: look$1g,
  group: group$1g,
  branch: branch$9,
  blood: blood$1g,
  nameTheme: nameTheme$1g,
  bio: bio$1g,
  body: body$1g,
  portrait: portrait$1g,
  notes: notes$1g,
  source: source$1g,
  finish: finish$1g,
  fixes: fixes$1g
};
const id$1f = "meshy_patton";
const kind$1f = "character";
const use$1f = "player";
const order$1f = 301;
const name$1f = "George S. Patton";
const look$1f = "core.patton";
const group$1f = "historical";
const blood$1f = "red";
const loadout$c = ["core.revolver"];
const nameTheme$1f = "soldier";
const bio$1f = "Ivory grips, a polished helmet and no interest in holding ground he could be taking.";
const body$1f = "male";
const portrait$1f = { "yaw": 12.1, "pitch": -5.4, "distance": 1.35, "offset": [1e-3, -0.051, 0], "pose": "idle" };
const notes$1f = `New 2026-11-28 (owner, 2026-11-28: a real person in Historical's famous-people block, by his real name; after Winston Churchill). Drive intake ("GeneralPattonRigged", as Meshy names the download; Drive 1a2i1oPBDLxK4pmd-AGdomkIq9n3bZW_7; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Bio is ours. Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$1f = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-28", "url": null, "file": "^Meshy_AI_GeneralPattonRigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1f = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1f = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_153 = {
  id: id$1f,
  kind: kind$1f,
  use: use$1f,
  order: order$1f,
  name: name$1f,
  look: look$1f,
  group: group$1f,
  blood: blood$1f,
  loadout: loadout$c,
  nameTheme: nameTheme$1f,
  bio: bio$1f,
  body: body$1f,
  portrait: portrait$1f,
  notes: notes$1f,
  source: source$1f,
  finish: finish$1f,
  fixes: fixes$1f
};
const id$1e = "meshy_penguinking";
const kind$1e = "character";
const use$1e = "player";
const order$1e = 161;
const name$1e = "King Guinz";
const look$1e = "core.penguinking";
const group$1e = "animals";
const blood$1e = "red";
const nameTheme$1e = "critter";
const bio$1e = "Rules the ice shelf with a short temper.";
const body$1e = "male";
const size$j = "small";
const portrait$1e = { "yaw": 18.8, "pitch": -12.1, "distance": 1.401, "offset": [-0.025, -0.174, 2e-3], "pose": "idle" };
const notes$1e = `Drive intake of 2026-11-21/22 ("angry penguin king rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Penguin King" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$1e = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-21", "url": null, "file": "^Meshy_AI_angry_penguin_king_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$1e = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1e = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_154 = {
  id: id$1e,
  kind: kind$1e,
  use: use$1e,
  order: order$1e,
  name: name$1e,
  look: look$1e,
  group: group$1e,
  blood: blood$1e,
  nameTheme: nameTheme$1e,
  bio: bio$1e,
  body: body$1e,
  size: size$j,
  portrait: portrait$1e,
  notes: notes$1e,
  source: source$1e,
  finish: finish$1e,
  fixes: fixes$1e
};
const id$1d = "meshy_pharaoh";
const kind$1d = "character";
const use$1d = "player";
const order$1d = 85;
const name$1d = "Pharaoh Mummy Warrior";
const look$1d = "core.pharaoh";
const group$1d = "horror";
const blood$1d = "bone";
const nameTheme$1d = "undead";
const bio$1d = "Ruled the Nile for forty years. Rules this lobby for the next five minutes.";
const body$1d = "male";
const portrait$1d = { "yaw": 7.5, "pitch": -7.5, "distance": 1.457, "offset": [-7e-3, -0.035, 0], "pose": "idle" };
const notes$1d = `New model 2026-11-27 (owner's character round (d), 2026-11-27/28: replaced in place, id, name, row and stats kept). Drive intake ("Meshy Merged Animations", as Meshy names the download; Drive 1DI-mq0cYGwCkEFlDv9HBHHTeJO5FU0rs, uploaded 2026-11-27, saved here as Meshy_AI_Meshy_Merged_Animations_<Drive id>.glb since all eleven share one name; matched to this character from a contact sheet beside its old model; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"). The model before it (Meshy Community CC0) no longer ships.`;
const source$1d = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-27", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1DI-mq0cYGwCkEFlDv9HBHHTeJO5FU0rs\\.glb$" };
const finish$1d = { "metallic": 0.15, "roughness": 0.7 };
const fixes$1d = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_155 = {
  id: id$1d,
  kind: kind$1d,
  use: use$1d,
  order: order$1d,
  name: name$1d,
  look: look$1d,
  group: group$1d,
  blood: blood$1d,
  nameTheme: nameTheme$1d,
  bio: bio$1d,
  body: body$1d,
  portrait: portrait$1d,
  notes: notes$1d,
  source: source$1d,
  finish: finish$1d,
  fixes: fixes$1d
};
const id$1c = "meshy_pilot";
const kind$1c = "character";
const use$1c = "player";
const order$1c = 12;
const name$1c = "Flt. Lt. Ember";
const look$1c = "core.ember";
const group$1c = "soldiers";
const branch$8 = "army";
const blood$1c = "red";
const nameTheme$1c = "soldier";
const bio$1c = "Ejected over the arena on a test flight and decided to stay. Still logs every kill as a sortie.";
const body$1c = "male";
const portrait$1c = { "yaw": 5.8, "pitch": -9.9, "distance": 1.545, "offset": [-3e-3, -0.036, 0], "pose": "idle" };
const notes$1c = `New model 2026-11-27 (owner's character round (d), 2026-11-27/28: replaced in place, id, name, row and stats kept). Drive intake ("Meshy Merged Animations", as Meshy names the download; Drive 1VoiKQgeOiAkk0lKz9UCtz8SiWtXcmxZ2, uploaded 2026-11-27, saved here as Meshy_AI_Meshy_Merged_Animations_<Drive id>.glb since all eleven share one name; matched to this character from a contact sheet beside its old model; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"). The model before it (Meshy Community CC0) no longer ships.`;
const source$1c = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-27", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1VoiKQgeOiAkk0lKz9UCtz8SiWtXcmxZ2\\.glb$" };
const finish$1c = { "metallic": 0.05, "roughness": 0.65 };
const fixes$1c = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_156 = {
  id: id$1c,
  kind: kind$1c,
  use: use$1c,
  order: order$1c,
  name: name$1c,
  look: look$1c,
  group: group$1c,
  branch: branch$8,
  blood: blood$1c,
  nameTheme: nameTheme$1c,
  bio: bio$1c,
  body: body$1c,
  portrait: portrait$1c,
  notes: notes$1c,
  source: source$1c,
  finish: finish$1c,
  fixes: fixes$1c
};
const id$1b = "meshy_pinkalien";
const kind$1b = "character";
const use$1b = "player";
const order$1b = 91;
const name$1b = "Pink Mantis";
const look$1b = "core.pinkalien";
const group$1b = "animals";
const blood$1b = "green";
const nameTheme$1b = "critter";
const bio$1b = "Folds his hands, bows politely, then eats the whole squad. Impeccable suit.";
const body$1b = "male";
const portrait$1b = { "yaw": 15.8, "pitch": -9.2, "distance": 1.386, "offset": [0, -0.09, 0], "pose": "idle" };
const notes$1b = `New model 2026-11-26 (owner: Pink Mantis's replacement (and to Animalia); id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "Pink Suited Alien Gen") no longer ships. Drive intake of 2026-11-26 ("pink suit mantis 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1b = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_pink_suit_mantis_15k_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1b = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1b = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_157 = {
  id: id$1b,
  kind: kind$1b,
  use: use$1b,
  order: order$1b,
  name: name$1b,
  look: look$1b,
  group: group$1b,
  blood: blood$1b,
  nameTheme: nameTheme$1b,
  bio: bio$1b,
  body: body$1b,
  portrait: portrait$1b,
  notes: notes$1b,
  source: source$1b,
  finish: finish$1b,
  fixes: fixes$1b
};
const id$1a = "meshy_piratecaptain";
const kind$1a = "character";
const use$1a = "player";
const order$1a = 294;
const name$1a = "Cap'n Ezra Blackwake";
const look$1a = "core.piratecaptain";
const group$1a = "historical";
const blood$1a = "red";
const loadout$b = ["core.scimitar", "core.flintlock_pistol"];
const nameTheme$1a = "pirate";
const bio$1a = "Lost his ship, kept the hat. Wants the ship back.";
const body$1a = "male";
const portrait$1a = { "yaw": 3, "pitch": -9, "distance": 1.229, "offset": [9e-3, -0.051, 0], "pose": "idle" };
const notes$1a = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("pirate remeshed 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1a = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_pirate_remeshed_15k_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1a = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1a = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_158 = {
  id: id$1a,
  kind: kind$1a,
  use: use$1a,
  order: order$1a,
  name: name$1a,
  look: look$1a,
  group: group$1a,
  blood: blood$1a,
  loadout: loadout$b,
  nameTheme: nameTheme$1a,
  bio: bio$1a,
  body: body$1a,
  portrait: portrait$1a,
  notes: notes$1a,
  source: source$1a,
  finish: finish$1a,
  fixes: fixes$1a
};
const id$19 = "meshy_pruitt";
const kind$19 = "character";
const use$19 = "player";
const order$19 = 62;
const name$19 = "Sgt. Mackie";
const look$19 = "core.pruitt";
const group$19 = "folk";
const blood$19 = "red";
const loadout$a = ["core.riot_shield", "core.pistol"];
const nameTheme$19 = "soldier";
const bio$19 = "Thirty years on the beat. Has heard every excuse, and believes none of them.";
const body$19 = "male";
const portrait$19 = { "yaw": 13.8, "pitch": -13.2, "distance": 1.594, "offset": [-0.011, -0.025, 2e-3], "pose": "idle" };
const notes$19 = `New model 2026-11-26 (owner's 11-26 batch: replaced in place, id, name and place kept). Sgt. Mackie's model until 2026-11-26 (a Meshy Community CC0 model "Officer T Pose") no longer ships (retired characters are removed, owner 2026-11-26). Drive intake of 2026-11-26 ("officer mackie rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$19 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_officer_mackie_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$19 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$19 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_159 = {
  id: id$19,
  kind: kind$19,
  use: use$19,
  order: order$19,
  name: name$19,
  look: look$19,
  group: group$19,
  blood: blood$19,
  loadout: loadout$a,
  nameTheme: nameTheme$19,
  bio: bio$19,
  body: body$19,
  portrait: portrait$19,
  notes: notes$19,
  source: source$19,
  finish: finish$19,
  fixes: fixes$19
};
const id$18 = "meshy_punkin";
const kind$18 = "character";
const use$18 = "player";
const order$18 = 51;
const name$18 = "Punkin";
const look$18 = "core.punkin";
const group$18 = "holiday";
const blood$18 = "red";
const nameTheme$18 = "spooky";
const bio$18 = "Carved once a year, angry all year round.";
const body$18 = "male";
const portrait$18 = { "yaw": 5.5, "pitch": -6, "distance": 1.079, "offset": [0, -0.095, 0], "pose": "idle" };
const notes$18 = `New model 2026-11-26 (owner: "punkin removed as the new scarecrow punkin is in": the scarecrow takes his id, name and place, in the Holiday row; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "Pumpkin head scarecrow") no longer ships. Drive intake of 2026-11-26 ("Rigged TS2 Pumpkin Scarecrow", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$18 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Rigged_TS2_Pumpkin_Scarecrow_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$18 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$18 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_160 = {
  id: id$18,
  kind: kind$18,
  use: use$18,
  order: order$18,
  name: name$18,
  look: look$18,
  group: group$18,
  blood: blood$18,
  nameTheme: nameTheme$18,
  bio: bio$18,
  body: body$18,
  portrait: portrait$18,
  notes: notes$18,
  source: source$18,
  finish: finish$18,
  fixes: fixes$18
};
const id$17 = "meshy_radishman";
const kind$17 = "character";
const use$17 = "player";
const order$17 = 149;
const name$17 = "Rad Rootley";
const look$17 = "core.radishman";
const group$17 = "folk";
const blood$17 = "red";
const nameTheme$17 = "townsfolk";
const bio$17 = "Lanky, bald and pointy, and sick of the vegetable jokes.";
const body$17 = "male";
const portrait$17 = { "yaw": 6.1, "pitch": 1.1, "distance": 0.817, "offset": [-9e-3, 0.034, 0], "pose": "idle" };
const notes$17 = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("radish man rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22). Takes Mister Lanky's place in the row (2026-11-26, owner).`;
const source$17 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_radish_man_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$17 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$17 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_161 = {
  id: id$17,
  kind: kind$17,
  use: use$17,
  order: order$17,
  name: name$17,
  look: look$17,
  group: group$17,
  blood: blood$17,
  nameTheme: nameTheme$17,
  bio: bio$17,
  body: body$17,
  portrait: portrait$17,
  notes: notes$17,
  source: source$17,
  finish: finish$17,
  fixes: fixes$17
};
const id$16 = "meshy_ragdoll";
const kind$16 = "character";
const use$16 = "player";
const order$16 = 239;
const name$16 = "Polly";
const look$16 = "core.ragdoll";
const group$16 = "toys";
const blood$16 = "spirit";
const nameTheme$16 = "spooky";
const bio$16 = "Stitched back together after every round. Smiles through all of it.";
const body$16 = "female";
const size$i = "small";
const portrait$16 = { "yaw": 14.6, "pitch": -9.5, "distance": 1.372, "offset": [0, -0.09, 0], "pose": "idle" };
const notes$16 = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("Rigged Rag Doll", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22). A variant of Teddy since 2026-11-26 (owner: one character with variant looks, like the chimp's; this id kept, so a saved pick plays this look on Teddy's picker).`;
const source$16 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_Rigged__Rag_Doll_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$16 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$16 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "grip": { "supportLong": [0.017, 0.018, 0.07] } };
const __vite_glob_0_162 = {
  id: id$16,
  kind: kind$16,
  use: use$16,
  order: order$16,
  name: name$16,
  look: look$16,
  group: group$16,
  blood: blood$16,
  nameTheme: nameTheme$16,
  bio: bio$16,
  body: body$16,
  size: size$i,
  portrait: portrait$16,
  notes: notes$16,
  source: source$16,
  finish: finish$16,
  fixes: fixes$16
};
const id$15 = "meshy_ravennoir";
const kind$15 = "character";
const use$15 = "player";
const order$15 = 253;
const name$15 = "Corvin Blackquill";
const look$15 = "core.ravennoir";
const group$15 = "animals";
const blood$15 = "red";
const nameTheme$15 = "critter";
const bio$15 = "It was raining. It is always raining. He was waiting.";
const body$15 = "male";
const portrait$15 = { "yaw": 11.8, "pitch": -8.8, "distance": 1.885, "offset": [4e-3, -0.039, 2e-3], "pose": "idle" };
const notes$15 = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("raven noir rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$15 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_raven_noir_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$15 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$15 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_163 = {
  id: id$15,
  kind: kind$15,
  use: use$15,
  order: order$15,
  name: name$15,
  look: look$15,
  group: group$15,
  blood: blood$15,
  nameTheme: nameTheme$15,
  bio: bio$15,
  body: body$15,
  portrait: portrait$15,
  notes: notes$15,
  source: source$15,
  finish: finish$15,
  fixes: fixes$15
};
const id$14 = "meshy_rebelcommander";
const kind$14 = "character";
const use$14 = "player";
const order$14 = 221;
const name$14 = "Col. Josiah Beaumont";
const look$14 = "core.rebelcommander";
const group$14 = "soldiers";
const branch$7 = "army";
const blood$14 = "red";
const loadout$9 = ["core.revolver", "core.lever_action"];
const nameTheme$14 = "soldier";
const bio$14 = "Rides at the front of every charge and the back of every retreat.";
const body$14 = "male";
const portrait$14 = { "yaw": 8.7, "pitch": -21, "distance": 1.09, "offset": [-7e-3, 0.01, 0], "pose": "idle" };
const notes$14 = `A historical addition (owner, 2026-11-25): Civil War, the Wars sector's first war (docs/STORY_CAMPAIGN.md). Drive intake of 2026-11-25 ("RebelCommanderRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-25: "all are the owner's own Meshy creations"; standing rule since 2026-11-22).`;
const source$14 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_RebelCommanderRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$14 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$14 = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_164 = {
  id: id$14,
  kind: kind$14,
  use: use$14,
  order: order$14,
  name: name$14,
  look: look$14,
  group: group$14,
  branch: branch$7,
  blood: blood$14,
  loadout: loadout$9,
  nameTheme: nameTheme$14,
  bio: bio$14,
  body: body$14,
  portrait: portrait$14,
  notes: notes$14,
  source: source$14,
  finish: finish$14,
  fixes: fixes$14
};
const id$13 = "meshy_repguard";
const kind$13 = "character";
const use$13 = "player";
const order$13 = 279;
const name$13 = "Sgt. Samir Haddad";
const look$13 = "core.repguard";
const group$13 = "soldiers";
const branch$6 = "army";
const blood$13 = "red";
const nameTheme$13 = "soldier";
const bio$13 = "Held the line in the desert in 1991. Still holds it.";
const body$13 = "male";
const portrait$13 = { "yaw": 5.4, "pitch": -10.8, "distance": 1.395, "offset": [-8e-3, -0.044, 0], "pose": "idle" };
const notes$13 = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("RepublicanGuardRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$13 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_RepublicanGuardRigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$13 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$13 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_165 = {
  id: id$13,
  kind: kind$13,
  use: use$13,
  order: order$13,
  name: name$13,
  look: look$13,
  group: group$13,
  branch: branch$6,
  blood: blood$13,
  nameTheme: nameTheme$13,
  bio: bio$13,
  body: body$13,
  portrait: portrait$13,
  notes: notes$13,
  source: source$13,
  finish: finish$13,
  fixes: fixes$13
};
const id$12 = "meshy_resolvesoldier";
const kind$12 = "character";
const use$12 = "player";
const order$12 = 75;
const name$12 = "Kenji";
const look$12 = "core.resolvesoldier";
const group$12 = "soldiers";
const branch$5 = "agency";
const blood$12 = "red";
const nameTheme$12 = "soldier";
const bio$12 = "Fresh out of basic with hair no regulation can tame. Swears this is his serious face.";
const body$12 = "male";
const portrait$12 = { "yaw": 6.8, "pitch": -9.9, "distance": 1.229, "offset": [-3e-3, -0.046, 0], "pose": "idle" };
const notes$12 = `New model 2026-11-27 (owner's character round (d), 2026-11-27/28: replaced in place, id, name, row and stats kept). Drive intake ("Meshy Merged Animations", as Meshy names the download; Drive 1K1bahVE0oQgvwgcYpsTZ__uB_i72_MDC, uploaded 2026-11-27, saved here as Meshy_AI_Meshy_Merged_Animations_<Drive id>.glb since all eleven share one name; matched to this character from a contact sheet beside its old model; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"). The model before it (Meshy Community CC0) no longer ships.`;
const source$12 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-27", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1K1bahVE0oQgvwgcYpsTZ__uB_i72_MDC\\.glb$" };
const finish$12 = { "metallic": 0, "roughness": 0.8 };
const fixes$12 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_166 = {
  id: id$12,
  kind: kind$12,
  use: use$12,
  order: order$12,
  name: name$12,
  look: look$12,
  group: group$12,
  branch: branch$5,
  blood: blood$12,
  nameTheme: nameTheme$12,
  bio: bio$12,
  body: body$12,
  portrait: portrait$12,
  notes: notes$12,
  source: source$12,
  finish: finish$12,
  fixes: fixes$12
};
const id$11 = "meshy_ricochet";
const kind$11 = "character";
const use$11 = "player";
const order$11 = 26;
const name$11 = "Ricochet";
const look$11 = "core.ricochet";
const group$11 = "space";
const blood$11 = "blue";
const nameTheme$11 = "alien";
const bio$11 = "Bounces off walls, ceilings and, given half a chance, you.";
const body$11 = "male";
const variant$e = "Male";
const portrait$11 = { "yaw": 14.6, "pitch": -6, "distance": 1.267, "offset": [0, -0.02, 0], "pose": "idle" };
const notes$11 = `Main look since 2026-11-30 (owner, 2026-11-28: the pearlescent Ricochet becomes a female variant, and the owner's male counterpart is the main look): Drive intake ("Male Ricochet Rigged", as Meshy names the download; Drive 1T6auSa7vcYSKZUrZtkD9zIVdTLxQRopM; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). The pearlescent model is meshy_ricochet_pearl. Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$11 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-28", "url": null, "file": "^Meshy_AI_Male_Ricochet_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$11 = { "metallic": 0.05, "roughness": 0.5 };
const fixes$11 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_167 = {
  id: id$11,
  kind: kind$11,
  use: use$11,
  order: order$11,
  name: name$11,
  look: look$11,
  group: group$11,
  blood: blood$11,
  nameTheme: nameTheme$11,
  bio: bio$11,
  body: body$11,
  variant: variant$e,
  portrait: portrait$11,
  notes: notes$11,
  source: source$11,
  finish: finish$11,
  fixes: fixes$11
};
const id$10 = "meshy_ricochet_pearl";
const kind$10 = "character";
const use$10 = "player";
const order$10 = 303;
const name$10 = "Pearl Ricochet";
const look$10 = "core.ricochet_pearl";
const group$10 = "space";
const blood$10 = "blue";
const nameTheme$10 = "alien";
const bio$10 = "Bounces off walls, ceilings and, given half a chance, you.";
const body$10 = "female";
const variant$d = "Female";
const variantOf$b = "core.ricochet";
const portrait$10 = { "yaw": 14.6, "pitch": -4, "distance": 1.254, "offset": [0, -5e-3, 0], "pose": "idle" };
const notes$10 = `Ricochet's female variant (owner, 2026-11-28: the pearlescent model is "a FEMALE VARIANT of Ricochet"), picked on Character Select's variant picker. Drive intake ("Ricochet Pearlescent 15k", as Meshy names the download; Drive 1gwOIuz3jlMavgyTY6bNbGp2rumXvRFhT; the model Ricochet's main look wore from 2026-11-27 to 11-30). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$10 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-27", "url": null, "file": "^Meshy_AI_Ricochet_Pearlescent_15k_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$10 = { "metallic": 0.05, "roughness": 0.5 };
const fixes$10 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_168 = {
  id: id$10,
  kind: kind$10,
  use: use$10,
  order: order$10,
  name: name$10,
  look: look$10,
  group: group$10,
  blood: blood$10,
  nameTheme: nameTheme$10,
  bio: bio$10,
  body: body$10,
  variant: variant$d,
  variantOf: variantOf$b,
  portrait: portrait$10,
  notes: notes$10,
  source: source$10,
  finish: finish$10,
  fixes: fixes$10
};
const id$$ = "meshy_rollerbot";
const kind$$ = "character";
const use$$ = "player";
const order$$ = 83;
const name$$ = "Baseball Robot";
const look$$ = "core.rollerbot";
const group$$ = "machines";
const blood$$ = "oil";
const nameTheme$$ = "robot";
const bio$$ = "Built to field grounders. Now he IS the grounder, and he brought a gun.";
const body$$ = "male";
const locomotion$4 = "roll";
const portrait$$ = { "yaw": 6.5, "pitch": -9, "distance": 1.158, "offset": [0, -0.08, 0], "pose": "idle" };
const notes$$ = "Drive batch of 2026-11-01 evening (\"Character output\": a baseball robot player on a ball, NO FEET: he rolls, owner). A rigged Meshy download whose joints are unnamed (Bone_000 ...): named onto Meshy's in source.joints (read off the joint tree: legs inside the ball). `locomotion: roll`: what the legs held (the ball) rides the pelvis, and the game glides him with no walk cycle, leaning into his motion and turns (CharacterAnimator). Name a placeholder from the Roster Board. Licence: Meshy, owned (owner, 2026-11-26: the owner's own model; recorded as Meshy Community CC0 until then).";
const source$$ = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-01", "url": null, "file": "^Meshy_AI_Character_output\\.glb$", "joints": { "Bone_001": "Hips", "Bone_005": "Spine02", "Bone_004": "Spine01", "Bone_002": "Spine", "Bone_016": "neck", "Bone_015": "Head", "Bone_014": "head_end", "Bone_026": "LeftShoulder", "Bone_025": "LeftArm", "Bone_024": "LeftForeArm", "Bone_023": "LeftHand", "Bone_021": "RightShoulder", "Bone_020": "RightArm", "Bone_019": "RightForeArm", "Bone_018": "RightHand", "Bone_013": "LeftUpLeg", "Bone_012": "LeftLeg", "Bone_011": "LeftFoot", "Bone_010": "LeftToeBase", "Bone_009": "RightUpLeg", "Bone_008": "RightLeg", "Bone_007": "RightFoot", "Bone_006": "RightToeBase" } };
const finish$$ = { "metallic": 0.3, "roughness": 0.6 };
const fixes$$ = { "triangles": 12e3, "headShare": 0.16, "handsShare": 0.1, "lod": 0.4, "normalSize": 1024 };
const __vite_glob_0_169 = {
  id: id$$,
  kind: kind$$,
  use: use$$,
  order: order$$,
  name: name$$,
  look: look$$,
  group: group$$,
  blood: blood$$,
  nameTheme: nameTheme$$,
  bio: bio$$,
  body: body$$,
  locomotion: locomotion$4,
  portrait: portrait$$,
  notes: notes$$,
  source: source$$,
  finish: finish$$,
  fixes: fixes$$
};
const id$_ = "meshy_romanforum";
const kind$_ = "character";
const use$_ = "player";
const order$_ = 304;
const name$_ = "Lucius Gravitas";
const look$_ = "core.romanforum";
const group$_ = "historical";
const blood$_ = "red";
const nameTheme$_ = "townsfolk";
const bio$_ = "Wins every debate in the Forum. The ones he loses, he settles outside.";
const body$_ = "male";
const portrait$_ = { "yaw": 13.1, "pitch": -4.3, "distance": 2.077, "offset": [-6e-3, -0.058, 2e-3], "pose": "idle" };
const notes$_ = `New 2026-11-30 as Lucius Gravitas (the download's label: "Roman Forum Member"; a made-up name, per the naming rule) (owner's character round (e), T-pose folder, 2026-11-28 15:28-15:53 UTC). Drive intake ("Roman Forum Member Rigged", as the owner named it; Drive 1OmaREZpafh1ecaUAsy22MV4rIcy3WtnI; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$_ = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-28", "url": null, "file": "^Meshy_AI_Roman_Forum_Member_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$_ = { "metallic": 0.1, "roughness": 0.6 };
const fixes$_ = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_170 = {
  id: id$_,
  kind: kind$_,
  use: use$_,
  order: order$_,
  name: name$_,
  look: look$_,
  group: group$_,
  blood: blood$_,
  nameTheme: nameTheme$_,
  bio: bio$_,
  body: body$_,
  portrait: portrait$_,
  notes: notes$_,
  source: source$_,
  finish: finish$_,
  fixes: fixes$_
};
const id$Z = "meshy_roosevelt";
const kind$Z = "character";
const use$Z = "player";
const order$Z = 228;
const name$Z = "Theodore Roosevelt";
const look$Z = "core.roosevelt";
const group$Z = "historical";
const blood$Z = "red";
const loadout$8 = ["core.revolver", "core.lever_action"];
const nameTheme$Z = "cowboy";
const bio$Z = "Speaks softly. The stick is a rifle.";
const body$Z = "male";
const portrait$Z = { "yaw": 12.8, "pitch": -6.8, "distance": 1.46, "offset": [-3e-3, -0.063, 0], "pose": "idle" };
const notes$Z = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("TeddyRooseveltRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$Z = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_TeddyRooseveltRigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$Z = { "metallic": 0.1, "roughness": 0.6 };
const fixes$Z = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_171 = {
  id: id$Z,
  kind: kind$Z,
  use: use$Z,
  order: order$Z,
  name: name$Z,
  look: look$Z,
  group: group$Z,
  blood: blood$Z,
  loadout: loadout$8,
  nameTheme: nameTheme$Z,
  bio: bio$Z,
  body: body$Z,
  portrait: portrait$Z,
  notes: notes$Z,
  source: source$Z,
  finish: finish$Z,
  fixes: fixes$Z
};
const id$Y = "meshy_rourke";
const kind$Y = "character";
const use$Y = "player";
const order$Y = 65;
const name$Y = "Rourke";
const look$Y = "core.rourke";
const group$Y = "folk";
const blood$Y = "red";
const nameTheme$Y = "townsfolk";
const bio$Y = "Hitched a ride into the war zone by mistake. Stayed because the pay beats his last job.";
const body$Y = "male";
const portrait$Y = { "yaw": 0.8, "pitch": -9.7, "distance": 1.348, "offset": [0.012, -0.029, -5e-3], "pose": "idle" };
const notes$Y = `New model 2026-11-28 (owner's character round (d), 2026-11-27/28: replaced in place, id, name, row and stats kept). Drive intake ("Rourke Hobo Commando 15K", as Meshy names the download; Drive 1yjQOp5-ZdswJfeauMcC4f7CGPo2CmsIU; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"). The model before it (Meshy, owned) no longer ships.`;
const source$Y = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-28", "url": null, "file": "^Meshy_AI_Rourke_Hobo_Commando_15K_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$Y = { "metallic": 0.1, "roughness": 0.6 };
const fixes$Y = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_172 = {
  id: id$Y,
  kind: kind$Y,
  use: use$Y,
  order: order$Y,
  name: name$Y,
  look: look$Y,
  group: group$Y,
  blood: blood$Y,
  nameTheme: nameTheme$Y,
  bio: bio$Y,
  body: body$Y,
  portrait: portrait$Y,
  notes: notes$Y,
  source: source$Y,
  finish: finish$Y,
  fixes: fixes$Y
};
const id$X = "meshy_royalengineer";
const kind$X = "character";
const use$X = "player";
const order$X = 305;
const name$X = "Lt. Percival Thornbury";
const look$X = "core.royalengineer";
const group$X = "historical";
const blood$X = "red";
const nameTheme$X = "soldier";
const bio$X = "Built the wall, held the wall, and will tell you about the wall at length.";
const body$X = "male";
const portrait$X = { "yaw": 9.8, "pitch": -14.2, "distance": 1.358, "offset": [-4e-3, -0.043, 0], "pose": "idle" };
const notes$X = `New 2026-11-30 as Lt. Percival Thornbury (the download's label: "Royal Engineers Officer"; a made-up name, per the naming rule) (owner's character round (e), T-pose folder, 2026-11-28 15:28-15:53 UTC). Drive intake ("Royal Engineers Officer Rigged", as the owner named it; Drive 1rWtCHzkbZBxAQMtcb0Y0ZWxTOLybmS2D; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$X = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-28", "url": null, "file": "^Meshy_AI_Royal_Engineers_Officer_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$X = { "metallic": 0.1, "roughness": 0.6 };
const fixes$X = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_173 = {
  id: id$X,
  kind: kind$X,
  use: use$X,
  order: order$X,
  name: name$X,
  look: look$X,
  group: group$X,
  blood: blood$X,
  nameTheme: nameTheme$X,
  bio: bio$X,
  body: body$X,
  portrait: portrait$X,
  notes: notes$X,
  source: source$X,
  finish: finish$X,
  fixes: fixes$X
};
const id$W = "meshy_rustyhustler";
const kind$W = "character";
const use$W = "player";
const order$W = 308;
const name$W = "Sully";
const look$W = "core.rustyhustler";
const group$W = "machines";
const blood$W = "oil";
const nameTheme$W = "robot";
const bio$W = "Every deal comes with a grin, a wink and a few loose screws.";
const body$W = "male";
const portrait$W = { "yaw": 7, "pitch": -12, "distance": 1.217, "offset": [0, -0.04, 0], "pose": "idle" };
const notes$W = `New 2026-11-30 as Sprocket Sully (the download's label: "Rusty Hustler Bot"; a made-up name, per the naming rule) (owner's character round (e), T-pose folder, 2026-11-28 15:28-15:53 UTC). Drive intake ("Rusty Hustler Bot", as the owner named it; Drive 1AtcC4aVoiJnvoFXGdA_vcacDkDusellv; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). In subfolder Meshy_AI_assets_20261128_152858 as \`Meshy_AI_Meshy_Merged_Animations.glb\` (one name for all: saved by its Drive id). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$W = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-28", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1AtcC4aVoiJnvoFXGdA_vcacDkDusellv\\.glb$" };
const finish$W = { "metallic": 0.1, "roughness": 0.6 };
const fixes$W = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "skin": { "hinge": ["legs", "arms"] } };
const __vite_glob_0_174 = {
  id: id$W,
  kind: kind$W,
  use: use$W,
  order: order$W,
  name: name$W,
  look: look$W,
  group: group$W,
  blood: blood$W,
  nameTheme: nameTheme$W,
  bio: bio$W,
  body: body$W,
  portrait: portrait$W,
  notes: notes$W,
  source: source$W,
  finish: finish$W,
  fixes: fixes$W
};
const id$V = "meshy_salamander";
const kind$V = "character";
const use$V = "player+npc";
const order$V = 7;
const name$V = "D-Newts";
const sortAs$3 = "09 Newt Calloway";
const look$V = "core.warlord";
const group$V = "animals";
const blood$V = "red";
const nameTheme$V = "frog";
const bio$V = "Kitted out, clipped in and impossible to hear coming. Has already flanked you.";
const body$V = "male";
const size$h = "small";
const portrait$V = { "yaw": 14.6, "pitch": -17.5, "distance": 1.889, "offset": [-2e-3, -0.022, 0], "pose": "idle" };
const notes$V = `Owner, 2026-11-22: the "salamander 15k" model replaces the Salamander Warlord's ("Salamander Warlord", a textured FBX recorded as Meshy Community CC0, rigged here from landmarks, built 2026-04-21); the Warlord keeps its name, look ID, roster place, tier, NPC roles and Roulette weapon. Built from the Drive download "salamander 15k" (rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations").`;
const source$V = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_salamander_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$V = { "metallic": 0.1, "roughness": 0.6 };
const fixes$V = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_175 = {
  id: id$V,
  kind: kind$V,
  use: use$V,
  order: order$V,
  name: name$V,
  sortAs: sortAs$3,
  look: look$V,
  group: group$V,
  blood: blood$V,
  nameTheme: nameTheme$V,
  bio: bio$V,
  body: body$V,
  size: size$h,
  portrait: portrait$V,
  notes: notes$V,
  source: source$V,
  finish: finish$V,
  fixes: fixes$V
};
const id$U = "meshy_salaryman";
const kind$U = "character";
const use$U = "player";
const order$U = 243;
const name$U = "Hiro Overtime";
const look$U = "core.salaryman";
const group$U = "horror";
const blood$U = "red";
const nameTheme$U = "undead";
const bio$U = "Missed the last train home. Kept working anyway.";
const body$U = "male";
const portrait$U = { "yaw": 10.7, "pitch": -11, "distance": 1.516, "offset": [4e-3, -0.034, 0], "pose": "idle" };
const notes$U = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("Salaryman Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22). A variant of Dez Kickley since 2026-11-26 (owner: one character with variant looks, like the chimp's; this id kept, so a saved pick plays this look on Dez Kickley's picker).`;
const source$U = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_Salaryman_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$U = { "metallic": 0.1, "roughness": 0.6 };
const fixes$U = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const variant$c = "Hiro";
const variantOf$a = "core.hoodieguy";
const __vite_glob_0_176 = {
  id: id$U,
  kind: kind$U,
  use: use$U,
  order: order$U,
  name: name$U,
  look: look$U,
  group: group$U,
  blood: blood$U,
  nameTheme: nameTheme$U,
  bio: bio$U,
  body: body$U,
  portrait: portrait$U,
  notes: notes$U,
  source: source$U,
  finish: finish$U,
  fixes: fixes$U,
  variant: variant$c,
  variantOf: variantOf$a
};
const id$T = "meshy_santa";
const kind$T = "character";
const use$T = "player";
const order$T = 287;
const name$T = "Kringleton";
const look$T = "core.santa";
const group$T = "holiday";
const blood$T = "red";
const nameTheme$T = "townsfolk";
const bio$T = "Checks his list twice, then checks his ammo.";
const body$T = "male";
const size$g = "large";
const portrait$T = { "yaw": 14.6, "pitch": -6.5, "distance": 1.181, "offset": [0, -0.03, 0], "pose": "idle" };
const notes$T = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("Rigged TS2 Santa", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$T = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Rigged_TS2_Santa_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$T = { "metallic": 0.1, "roughness": 0.6 };
const fixes$T = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_177 = {
  id: id$T,
  kind: kind$T,
  use: use$T,
  order: order$T,
  name: name$T,
  look: look$T,
  group: group$T,
  blood: blood$T,
  nameTheme: nameTheme$T,
  bio: bio$T,
  body: body$T,
  size: size$g,
  portrait: portrait$T,
  notes: notes$T,
  source: source$T,
  finish: finish$T,
  fixes: fixes$T
};
const id$S = "meshy_seetah";
const kind$S = "character";
const use$S = "player";
const order$S = 96;
const name$S = "Seetah J. Chloth";
const look$S = "core.seetah";
const group$S = "animals";
const blood$S = "red";
const nameTheme$S = "cat";
const bio$S = "Fastest cat alive, for about four seconds a day. The rest is a very long nap with excellent aim.";
const body$S = "male";
const portrait$S = { "yaw": 11.5, "pitch": -6.5, "distance": 1.532, "offset": [-0.012, -0.065, 1e-3], "pose": "idle" };
const notes$S = `Drive, 2026-11-01 ("rigged cheetah sloth", All Animations; via the lead). The owner's cheetah/sloth hybrid. A rigged Meshy download (10.4k triangles, 4096 px maps; Mixamo joint names read as Meshy's; its two clips are not used: the hands are fitted by hands.mjs). The owner's own model (owned). Licence (the owner's rule, 2026-11-06: models from the owner's Drive are Meshy Community CC0 unless the owner says they made them): recorded as Meshy Community, CC0 per the owner; it was recorded as owned before, with no record of the owner saying they made it (provenance audit, HANDOFF.md "Intake of 2026-11-06"). Post URL pending; if the owner made it, it goes back to owned. Licence: Meshy, owned (owner, 2026-11-26: the owner's own model; recorded as Meshy Community CC0 until then).`;
const source$S = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-01", "url": null, "file": "^Meshy_AI_rigged_cheetah_sloth_All_Animations\\.glb$" };
const finish$S = { "metallic": 0.05, "roughness": 0.75 };
const fixes$S = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "grip": { "curlL": 1.4 } };
const __vite_glob_0_178 = {
  id: id$S,
  kind: kind$S,
  use: use$S,
  order: order$S,
  name: name$S,
  look: look$S,
  group: group$S,
  blood: blood$S,
  nameTheme: nameTheme$S,
  bio: bio$S,
  body: body$S,
  portrait: portrait$S,
  notes: notes$S,
  source: source$S,
  finish: finish$S,
  fixes: fixes$S
};
const id$R = "meshy_shaka";
const kind$R = "character";
const use$R = "player";
const order$R = 224;
const name$R = "Shaka Mpande";
const look$R = "core.shaka";
const group$R = "historical";
const blood$R = "red";
const loadout$7 = ["core.zulu_shield", "core.spear"];
const nameTheme$R = "barbarian";
const bio$R = "Red beret, leopard sash, and the last word in every argument.";
const body$R = "male";
const portrait$R = { "yaw": 13.9, "pitch": -14, "distance": 1.651, "offset": [-3e-3, -0.037, -1e-3], "pose": "idle" };
const notes$R = `Shaka Mpande (owner, 2026-11-26: the red-beret upload stays as his own character with a new id): built 2026-11-26 on core.ashwalker, moved to an id of his own the same day (name and row kept). Drive intake of 2026-11-26 ("shaka mpande rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$R = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_shaka_mpande_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$R = { "metallic": 0.1, "roughness": 0.6 };
const fixes$R = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "holdPistol": { "out": -0.05 } };
const __vite_glob_0_179 = {
  id: id$R,
  kind: kind$R,
  use: use$R,
  order: order$R,
  name: name$R,
  look: look$R,
  group: group$R,
  blood: blood$R,
  loadout: loadout$7,
  nameTheme: nameTheme$R,
  bio: bio$R,
  body: body$R,
  portrait: portrait$R,
  notes: notes$R,
  source: source$R,
  finish: finish$R,
  fixes: fixes$R
};
const id$Q = "meshy_sheetghost";
const kind$Q = "character";
const use$Q = "player";
const order$Q = 302;
const name$Q = "Ghosted";
const look$Q = "core.sheetghost";
const group$Q = "horror";
const blood$Q = "spirit";
const nameTheme$Q = "spooky";
const bio$Q = "Just a sheet with two eyeholes. Nobody who laughed has come back to explain.";
const body$Q = "male";
const size$f = "small";
const locomotion$3 = "hover";
const hover$1 = 0.3;
const portrait$Q = { "yaw": 14.6, "pitch": -6.5, "distance": 1.486, "offset": [0, -0.045, 0], "pose": "idle" };
const notes$Q = 'New 2026-11-28 (owner\'s character round (d): the Gliding Sheet Ghost; Horrors & Creatures). Drive intake ("TS2 Gliding Sheet Ghost 3D", image-to-3d texture remesh, as Meshy names the download; Drive 12mKy6k-VWqm8XTc-HSWlqHh_GqG82Iyg). Unrigged: Meshy could not rig it (owner: "he is tposed half up, we can just try to apply him to meshy rigs that vanguard uses"), so it is rigged here onto the rig every Meshy character rides (the skeleton Vanguard\'s Mixamo joints map onto), fitted to its T-posed upper half by landmarks; the sheet below the waist rides the hips (`fixes.cloth`) and the legs ride the pelvis as a hovering body\'s do. It hovers like Vanguard and Mujina (`locomotion: hover`). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner\'s own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).';
const source$Q = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_TS2_Gliding_Sheet_Ghost_3D_\\d+_image-to-3d-texture_remesh_tri\\.glb$" };
const finish$Q = { "metallic": 0, "roughness": 0.8 };
const fixes$Q = { "triangles": 1e4, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "cloth": true };
const landmarks = { "spine": [[0, 0.49, 0], [0, 0.56, 0], [0, 0.64, 0], [0, 0.72, 0], [0, 0.82, 0], [0, 0.88, 0], [0, 1, 0]], "L": [[0.03, 0.8, 0], [0.12, 0.775, 0], [0.27, 0.752, 0], [0.415, 0.738, 5e-3], [0.525, 0.735, 5e-3], [0.06, 0.46, 0], [0.06, 0.26, 0], [0.06, 0.07, 0], [0.06, 0.02, 0.06], [0.06, 0.015, 0.12]], "R": [[-0.03, 0.8, 0], [-0.12, 0.775, 0], [-0.27, 0.752, 0], [-0.415, 0.738, 5e-3], [-0.525, 0.735, 5e-3], [-0.06, 0.46, 0], [-0.06, 0.26, 0], [-0.06, 0.07, 0], [-0.06, 0.02, 0.06], [-0.06, 0.015, 0.12]] };
const __vite_glob_0_180 = {
  id: id$Q,
  kind: kind$Q,
  use: use$Q,
  order: order$Q,
  name: name$Q,
  look: look$Q,
  group: group$Q,
  blood: blood$Q,
  nameTheme: nameTheme$Q,
  bio: bio$Q,
  body: body$Q,
  size: size$f,
  locomotion: locomotion$3,
  hover: hover$1,
  portrait: portrait$Q,
  notes: notes$Q,
  source: source$Q,
  finish: finish$Q,
  fixes: fixes$Q,
  landmarks
};
const id$P = "meshy_shiba";
const kind$P = "character";
const use$P = "player";
const order$P = 36;
const name$P = "Shiba";
const look$P = "core.shiba";
const group$P = "animals";
const blood$P = "red";
const nameTheme$P = "dog";
const bio$P = "Very fast. Much aim. Wow.";
const body$P = "male";
const size$e = "small";
const portrait$P = { "yaw": 14.6, "pitch": -8.5, "distance": 1.486, "offset": [-0.017, -0.069, 1e-3], "pose": "idle" };
const notes$P = `Owner, 2026-11-22: the "shiba inu 15k" model replaces Shiba's ("T Pose Shiba Inu", Meshy Community CC0, built 2026-10-29); Shiba keeps its name, look ID, roster place and tier. Built from the Drive download "shiba inu 15k" (rigged and animated on Meshy: Mixamo joint names read as Meshy's, no finger joints, so the fingers are fitted; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations").`;
const source$P = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_shiba_inu_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$P = { "metallic": 0.1, "roughness": 0.6 };
const fixes$P = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_181 = {
  id: id$P,
  kind: kind$P,
  use: use$P,
  order: order$P,
  name: name$P,
  look: look$P,
  group: group$P,
  blood: blood$P,
  nameTheme: nameTheme$P,
  bio: bio$P,
  body: body$P,
  size: size$e,
  portrait: portrait$P,
  notes: notes$P,
  source: source$P,
  finish: finish$P,
  fixes: fixes$P
};
const id$O = "meshy_skeleton_civilwar";
const kind$O = "character";
const use$O = "player";
const order$O = 269;
const name$O = "Bugler Doyle";
const look$O = "core.skeleton_civilwar";
const group$O = "horror";
const blood$O = "bone";
const nameTheme$O = "undead";
const bio$O = "Still blowing reveille, a hundred and sixty years late.";
const body$O = "male";
const variant$b = "Civil War";
const variantOf$9 = "core.undeadsoldier";
const portrait$O = { "yaw": 2, "pitch": -17.9, "distance": 1.373, "offset": [-5e-3, -0.035, 0], "pose": "idle" };
const notes$O = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("civil war skeleton rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$O = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_civil_war_skeleton_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$O = { "metallic": 0.1, "roughness": 0.6 };
const fixes$O = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_182 = {
  id: id$O,
  kind: kind$O,
  use: use$O,
  order: order$O,
  name: name$O,
  look: look$O,
  group: group$O,
  blood: blood$O,
  nameTheme: nameTheme$O,
  bio: bio$O,
  body: body$O,
  variant: variant$b,
  variantOf: variantOf$9,
  portrait: portrait$O,
  notes: notes$O,
  source: source$O,
  finish: finish$O,
  fixes: fixes$O
};
const id$N = "meshy_skeletonbiker";
const kind$N = "character";
const use$N = "player";
const order$N = 102;
const name$N = "Biker Doyle";
const look$N = "core.skeletonbiker";
const group$N = "horror";
const blood$N = "bone";
const nameTheme$N = "undead";
const bio$N = "Died in a wreck in 1979. Kept riding anyway.";
const body$N = "male";
const variant$a = "Biker";
const variantOf$8 = "core.undeadsoldier";
const portrait$N = { "yaw": 1.8, "pitch": -7.7, "distance": 1.472, "offset": [0.011, -0.025, 0], "pose": "idle" };
const notes$N = `New model 2026-11-26 (owner: the skeletons get replacements, one character with variants; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "Spiked Skeleton Biker") no longer ships. Drive intake of 2026-11-26 ("biker skeleton rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$N = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_biker_skeleton_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$N = { "metallic": 0.1, "roughness": 0.6 };
const fixes$N = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_183 = {
  id: id$N,
  kind: kind$N,
  use: use$N,
  order: order$N,
  name: name$N,
  look: look$N,
  group: group$N,
  blood: blood$N,
  nameTheme: nameTheme$N,
  bio: bio$N,
  body: body$N,
  variant: variant$a,
  variantOf: variantOf$8,
  portrait: portrait$N,
  notes: notes$N,
  source: source$N,
  finish: finish$N,
  fixes: fixes$N
};
const id$M = "meshy_snakeshaman";
const kind$M = "character";
const use$M = "player";
const order$M = 206;
const name$M = "Silas Coilwhisper";
const look$M = "core.snakeshaman";
const group$M = "historical";
const blood$M = "red";
const nameTheme$M = "myth";
const bio$M = "Reads the future in a snake's eyes, and the snake reads yours.";
const body$M = "male";
const portrait$M = { "yaw": 4.4, "pitch": -22.2, "distance": 1.182, "offset": [2e-3, -0.055, 0], "pose": "idle" };
const notes$M = `Drive intake of 2026-11-25 ("SnakeEyeShamanRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22). Moved to Everyday Folk with the Wild West characters (2026-11-26 evening, owner: "with the Western characters"; Legends has no Western group).`;
const source$M = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_SnakeEyeShamanRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$M = { "metallic": 0.1, "roughness": 0.6 };
const fixes$M = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_184 = {
  id: id$M,
  kind: kind$M,
  use: use$M,
  order: order$M,
  name: name$M,
  look: look$M,
  group: group$M,
  blood: blood$M,
  nameTheme: nameTheme$M,
  bio: bio$M,
  body: body$M,
  portrait: portrait$M,
  notes: notes$M,
  source: source$M,
  finish: finish$M,
  fixes: fixes$M
};
const id$L = "meshy_snikkit";
const kind$L = "character";
const use$L = "player";
const order$L = 59;
const name$L = "Snikkit";
const look$L = "core.snikkit";
const group$L = "horror";
const blood$L = "red";
const nameTheme$L = "goblin";
const bio$L = "All teeth, ears and loincloth. Giggles when he reloads, which is somehow worse.";
const body$L = "male";
const size$d = "small";
const portrait$L = { "yaw": 7.5, "pitch": -14.5, "distance": 1.428, "offset": [0, -0.055, 0], "pose": "idle" };
const notes$L = `From the owner's T-pose uploads (2026-11-01, "found some new ones"): an unrigged textured GLB, rigged here from T-pose landmarks (arms level; the manifest's landmarks, read off front and side views). Named here; the owner reviews it on the grip and portrait sheets. Not the shipped Goblin (meshy_goblin, rags and boots): a bare goblin in a loincloth. Replaced 2026-11-05 (intake step 2b, the owner's mapping) by "Goblin Mischief" (Meshy rig, Mixamo skeleton; its clips not used); it was built from T Pose Goblin. Licence: Meshy Community, CC0 per the owner; author and post URL pending from the owner. A variant of Goblina since 2026-11-26 (owner: one character with variant looks, like the chimp's; this id kept, so a saved pick plays this look on Goblina's picker).`;
const source$L = { "license": "CC0", "author": "Meshy Community (CC0 per the owner; author pending from the owner)", "community": { "model": "Goblin Mischief" }, "date": "2026-11-05", "url": null, "file": "^Meshy_AI_Goblin_Mischief_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$L = { "metallic": 0, "roughness": 0.7 };
const fixes$L = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "hands": { "scale": 0.75 }, "grip": { "curlR": 0.7, "curlL": 0.3 } };
const variant$9 = "Snikkit";
const variantOf$7 = "core.grizzelda";
const __vite_glob_0_185 = {
  id: id$L,
  kind: kind$L,
  use: use$L,
  order: order$L,
  name: name$L,
  look: look$L,
  group: group$L,
  blood: blood$L,
  nameTheme: nameTheme$L,
  bio: bio$L,
  body: body$L,
  size: size$d,
  portrait: portrait$L,
  notes: notes$L,
  source: source$L,
  finish: finish$L,
  fixes: fixes$L,
  variant: variant$9,
  variantOf: variantOf$7
};
const id$K = "meshy_snowman";
const kind$K = "character";
const use$K = "player";
const order$K = 290;
const name$K = "Chilly Flakes";
const look$K = "core.snowman";
const group$K = "holiday";
const blood$K = "spirit";
const nameTheme$K = "myth";
const bio$K = "No legs, no worries. Glides in on the first frost.";
const body$K = "male";
const locomotion$2 = "roll";
const portrait$K = { "yaw": 10.5, "pitch": -7.5, "distance": 1.254, "offset": [0, -0.075, 0], "pose": "idle" };
const notes$K = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("TS2 Froster Snowman 15k Remesh", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$K = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_TS2_Froster_Snowman_15k_Remesh_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$K = { "metallic": 0.1, "roughness": 0.6 };
const fixes$K = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_186 = {
  id: id$K,
  kind: kind$K,
  use: use$K,
  order: order$K,
  name: name$K,
  look: look$K,
  group: group$K,
  blood: blood$K,
  nameTheme: nameTheme$K,
  bio: bio$K,
  body: body$K,
  locomotion: locomotion$2,
  portrait: portrait$K,
  notes: notes$K,
  source: source$K,
  finish: finish$K,
  fixes: fixes$K
};
const id$J = "meshy_spacemarine";
const kind$J = "character";
const use$J = "player";
const order$J = 101;
const name$J = "Space Marine";
const look$J = "core.spacemarine";
const group$J = "space";
const blood$J = "blue";
const loadout$6 = ["core.plasma"];
const nameTheme$J = "soldier";
const bio$J = "Short, tusked and fully kitted out. Passed every fitness test by standing on a crate.";
const body$J = "male";
const size$c = "small";
const portrait$J = { "yaw": 2.5, "pitch": -5, "distance": 1.762, "offset": [0, -0.06, 0], "pose": "idle" };
const notes$J = `New model 2026-11-27 (owner's character round (d), 2026-11-27/28: replaced in place, id, name, row and stats kept). Drive intake ("Alien Space Marine 15k", as Meshy names the download; Drive 1Y_H86Teh3ZQ0GLthBf5AXyQpWIyA7L5_; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"). The model before it (Meshy Community CC0) no longer ships. Bio's "green" became "tusked" for the new model (a bulldog-faced alien in a purple coat). Its broad build kept the support hand from reaching across to a pistol (9.8 cm off): \`holdPistol out -0.1\`, as Gorilla G's.`;
const source$J = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-27", "url": null, "file": "^Meshy_AI_Alien_Space_Marine_15k_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$J = { "metallic": 0.05, "roughness": 0.75 };
const fixes$J = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "holdPistol": { "out": -0.1 } };
const __vite_glob_0_187 = {
  id: id$J,
  kind: kind$J,
  use: use$J,
  order: order$J,
  name: name$J,
  look: look$J,
  group: group$J,
  blood: blood$J,
  loadout: loadout$6,
  nameTheme: nameTheme$J,
  bio: bio$J,
  body: body$J,
  size: size$c,
  portrait: portrait$J,
  notes: notes$J,
  source: source$J,
  finish: finish$J,
  fixes: fixes$J
};
const id$I = "meshy_spaceminer";
const kind$I = "character";
const use$I = "player";
const order$I = 285;
const name$I = "Dusty Orebeck";
const look$I = "core.spaceminer";
const group$I = "space";
const blood$I = "red";
const nameTheme$I = "soldier";
const bio$I = "Mined the asteroid belt for thirty years. Found a better use for the drill.";
const body$I = "male";
const portrait$I = { "yaw": -9.5, "pitch": -0.1, "distance": 1.267, "offset": [0.018, -0.03, 0], "pose": "idle" };
const notes$I = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("Space Mining Engineer Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$I = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Space_Mining_Engineer_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$I = { "metallic": 0.1, "roughness": 0.6 };
const fixes$I = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_188 = {
  id: id$I,
  kind: kind$I,
  use: use$I,
  order: order$I,
  name: name$I,
  look: look$I,
  group: group$I,
  blood: blood$I,
  nameTheme: nameTheme$I,
  bio: bio$I,
  body: body$I,
  portrait: portrait$I,
  notes: notes$I,
  source: source$I,
  finish: finish$I,
  fixes: fixes$I
};
const id$H = "meshy_stealthop";
const kind$H = "character";
const use$H = "player";
const order$H = 86;
const name$H = "Stealth Operative";
const look$H = "core.stealthop";
const group$H = "soldiers";
const branch$4 = "agency";
const blood$H = "red";
const nameTheme$H = "soldier";
const bio$H = "You won't hear her coming. You'll hear the respawn timer.";
const body$H = "female";
const portrait$H = { "yaw": 4.1, "pitch": -16.8, "distance": 1.125, "offset": [0, -0.031, 0], "pose": "idle" };
const notes$H = `New model 2026-11-27 (owner's character round (d), 2026-11-27/28: replaced in place, id, name, row and stats kept). Drive intake ("Meshy Merged Animations", as Meshy names the download; Drive 1Mnirz5-gAoCfiF1YGdegjtuxPfmfBFYQ, uploaded 2026-11-27, saved here as Meshy_AI_Meshy_Merged_Animations_<Drive id>.glb since all eleven share one name; matched to this character from a contact sheet beside its old model; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"). The model before it (Meshy Community CC0) no longer ships.`;
const source$H = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-27", "url": null, "file": "^Meshy_AI_Meshy_Merged_Animations_1Mnirz5-gAoCfiF1YGdegjtuxPfmfBFYQ\\.glb$" };
const finish$H = { "metallic": 0.05, "roughness": 0.7 };
const fixes$H = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_189 = {
  id: id$H,
  kind: kind$H,
  use: use$H,
  order: order$H,
  name: name$H,
  look: look$H,
  group: group$H,
  branch: branch$4,
  blood: blood$H,
  nameTheme: nameTheme$H,
  bio: bio$H,
  body: body$H,
  portrait: portrait$H,
  notes: notes$H,
  source: source$H,
  finish: finish$H,
  fixes: fixes$H
};
const id$G = "meshy_stranger";
const kind$G = "character";
const use$G = "player";
const order$G = 270;
const name$G = "The Pale Stranger";
const look$G = "core.stranger";
const group$G = "horror";
const blood$G = "red";
const nameTheme$G = "spooky";
const bio$G = "Rode in from nowhere. Nobody saw him leave, because he never does.";
const body$G = "male";
const portrait$G = { "yaw": 8, "pitch": -9, "distance": 1.428, "offset": [0, -0.02, 0], "pose": "idle" };
const notes$G = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("the stranger rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$G = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_the_stranger_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$G = { "metallic": 0.1, "roughness": 0.6 };
const fixes$G = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_190 = {
  id: id$G,
  kind: kind$G,
  use: use$G,
  order: order$G,
  name: name$G,
  look: look$G,
  group: group$G,
  blood: blood$G,
  nameTheme: nameTheme$G,
  bio: bio$G,
  body: body$G,
  portrait: portrait$G,
  notes: notes$G,
  source: source$G,
  finish: finish$G,
  fixes: fixes$G
};
const id$F = "meshy_sunpriest";
const kind$F = "character";
const use$F = "player";
const order$F = 154;
const name$F = "Aurelio Dawnmantle";
const look$F = "core.sunpriest";
const group$F = "legends";
const blood$F = "spirit";
const nameTheme$F = "wizard";
const bio$F = "Prays at dawn, fires at noon.";
const body$F = "male";
const size$b = "large";
const locomotion$1 = "hover";
const portrait$F = { "yaw": 10.7, "pitch": -11.1, "distance": 0.918, "offset": [0, -0.11, 0], "pose": "idle" };
const notes$F = `Drive intake of 2026-11-21/22 ("SunPriestRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Sun Priest" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$F = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_SunPriestRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$F = { "metallic": 0.1, "roughness": 0.6 };
const fixes$F = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_191 = {
  id: id$F,
  kind: kind$F,
  use: use$F,
  order: order$F,
  name: name$F,
  look: look$F,
  group: group$F,
  blood: blood$F,
  nameTheme: nameTheme$F,
  bio: bio$F,
  body: body$F,
  size: size$b,
  locomotion: locomotion$1,
  portrait: portrait$F,
  notes: notes$F,
  source: source$F,
  finish: finish$F,
  fixes: fixes$F
};
const id$E = "meshy_synthwaveeel";
const kind$E = "character";
const use$E = "player";
const order$E = 189;
const name$E = "DJ L-Voltage";
const look$E = "core.synthwaveeel";
const group$E = "animals";
const blood$E = "red";
const nameTheme$E = "critter";
const bio$E = "Drops the beat and the lights. Mostly the lights.";
const body$E = "male";
const portrait$E = { "yaw": 9.3, "pitch": -9.5, "distance": 1.682, "offset": [-5e-3, -0.088, 0], "pose": "idle" };
const notes$E = `Drive intake of 2026-11-22, afternoon ("synthwave eel dj 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations").`;
const source$E = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_synthwave_eel_dj_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$E = { "metallic": 0.1, "roughness": 0.6 };
const fixes$E = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_192 = {
  id: id$E,
  kind: kind$E,
  use: use$E,
  order: order$E,
  name: name$E,
  look: look$E,
  group: group$E,
  blood: blood$E,
  nameTheme: nameTheme$E,
  bio: bio$E,
  body: body$E,
  portrait: portrait$E,
  notes: notes$E,
  source: source$E,
  finish: finish$E,
  fixes: fixes$E
};
const id$D = "meshy_t350";
const kind$D = "character";
const use$D = "player+npc";
const order$D = 16;
const name$D = "T-350";
const look$D = "core.t350";
const group$D = "machines";
const blood$D = "oil";
const nameTheme$D = "robot";
const bio$D = "Built to sweep floors for $3.50/hr. Upgraded itself to sweep arenas.";
const body$D = "male";
const variant$8 = "Original";
const portrait$D = { "yaw": 14.6, "pitch": -14.5, "distance": 1.358, "offset": [0, -0.01, 0], "pose": "idle" };
const notes$D = `New model 2026-11-26 (owner, 2026-11-26: "T-Treefitty gets a replacement model plus several variants"; id and place kept): the Skinny T1000 Base upload is the main look, Disco, Lifeguard, Tourist, Tutu and Suit its variants (like the chimp's: one character, a variant picker; unlocked until the unlock rules exist). T-TreeFitty's model until 2026-11-26 (a Meshy Community CC0 model "T Pose Automaton") no longer ships. Drive intake of 2026-11-26 ("Skinny T1000 Base Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$D = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Skinny_T1000_Base_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$D = { "metallic": 0.5, "roughness": 0.45 };
const fixes$D = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "skin": { "hinge": ["legs", "arms"] } };
const __vite_glob_0_193 = {
  id: id$D,
  kind: kind$D,
  use: use$D,
  order: order$D,
  name: name$D,
  look: look$D,
  group: group$D,
  blood: blood$D,
  nameTheme: nameTheme$D,
  bio: bio$D,
  body: body$D,
  variant: variant$8,
  portrait: portrait$D,
  notes: notes$D,
  source: source$D,
  finish: finish$D,
  fixes: fixes$D
};
const id$C = "meshy_t350_disco";
const kind$C = "character";
const use$C = "player";
const order$C = 264;
const name$C = "Disco T-350";
const look$C = "core.t350_disco";
const group$C = "machines";
const blood$C = "oil";
const nameTheme$C = "robot";
const bio$C = "Built to sweep floors for $3.50/hr. Upgraded itself to sweep arenas.";
const body$C = "male";
const variant$7 = "Disco";
const variantOf$6 = "core.t350";
const portrait$C = { "yaw": 14.6, "pitch": -14.5, "distance": 1.501, "offset": [-8e-3, 0.012, 0], "pose": "idle" };
const notes$C = `T-TreeFitty's Disco variant (owner, 2026-11-26: T-TreeFitty's replacement plus variants, like the chimp's). Drive intake of 2026-11-26 ("Skinny T1000 Disco Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$C = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Skinny_T1000_Disco_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$C = { "metallic": 0.5, "roughness": 0.45 };
const fixes$C = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_194 = {
  id: id$C,
  kind: kind$C,
  use: use$C,
  order: order$C,
  name: name$C,
  look: look$C,
  group: group$C,
  blood: blood$C,
  nameTheme: nameTheme$C,
  bio: bio$C,
  body: body$C,
  variant: variant$7,
  variantOf: variantOf$6,
  portrait: portrait$C,
  notes: notes$C,
  source: source$C,
  finish: finish$C,
  fixes: fixes$C
};
const id$B = "meshy_t350_lifeguard";
const kind$B = "character";
const use$B = "player";
const order$B = 265;
const name$B = "Lifeguard T-350";
const look$B = "core.t350_lifeguard";
const group$B = "machines";
const blood$B = "oil";
const nameTheme$B = "robot";
const bio$B = "Built to sweep floors for $3.50/hr. Upgraded itself to sweep arenas.";
const body$B = "male";
const variant$6 = "Lifeguard";
const variantOf$5 = "core.t350";
const portrait$B = { "yaw": 14.6, "pitch": -13.5, "distance": 1.442, "offset": [-3e-3, 0.012, 0], "pose": "idle" };
const notes$B = `T-TreeFitty's Lifeguard variant (owner, 2026-11-26: T-TreeFitty's replacement plus variants, like the chimp's). Drive intake of 2026-11-26 ("Skinny T1000 Lifeguard Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$B = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Skinny_T1000_Lifeguard_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$B = { "metallic": 0.5, "roughness": 0.45 };
const fixes$B = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_195 = {
  id: id$B,
  kind: kind$B,
  use: use$B,
  order: order$B,
  name: name$B,
  look: look$B,
  group: group$B,
  blood: blood$B,
  nameTheme: nameTheme$B,
  bio: bio$B,
  body: body$B,
  variant: variant$6,
  variantOf: variantOf$5,
  portrait: portrait$B,
  notes: notes$B,
  source: source$B,
  finish: finish$B,
  fixes: fixes$B
};
const id$A = "meshy_t350_suit";
const kind$A = "character";
const use$A = "player";
const order$A = 268;
const name$A = "Suit T-350";
const look$A = "core.t350_suit";
const group$A = "machines";
const blood$A = "oil";
const nameTheme$A = "robot";
const bio$A = "Built to sweep floors for $3.50/hr. Upgraded itself to sweep arenas.";
const body$A = "male";
const variant$5 = "Suit";
const variantOf$4 = "core.t350";
const portrait$A = { "yaw": 14.6, "pitch": -12.5, "distance": 1.358, "offset": [0, 0, 0], "pose": "idle" };
const notes$A = `T-TreeFitty's Suit variant (owner, 2026-11-26: T-TreeFitty's replacement plus variants, like the chimp's). Drive intake of 2026-11-26 ("Skinny T1000 Suit Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$A = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Skinny_T1000_Suit_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$A = { "metallic": 0.5, "roughness": 0.45 };
const fixes$A = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_196 = {
  id: id$A,
  kind: kind$A,
  use: use$A,
  order: order$A,
  name: name$A,
  look: look$A,
  group: group$A,
  blood: blood$A,
  nameTheme: nameTheme$A,
  bio: bio$A,
  body: body$A,
  variant: variant$5,
  variantOf: variantOf$4,
  portrait: portrait$A,
  notes: notes$A,
  source: source$A,
  finish: finish$A,
  fixes: fixes$A
};
const id$z = "meshy_t350_tourist";
const kind$z = "character";
const use$z = "player";
const order$z = 266;
const name$z = "Tourist T-350";
const look$z = "core.t350_tourist";
const group$z = "machines";
const blood$z = "oil";
const nameTheme$z = "robot";
const bio$z = "Built to sweep floors for $3.50/hr. Upgraded itself to sweep arenas.";
const body$z = "male";
const variant$4 = "Tourist";
const variantOf$3 = "core.t350";
const portrait$z = { "yaw": 14.6, "pitch": -17.5, "distance": 1.318, "offset": [0, 0, 0], "pose": "idle" };
const notes$z = `T-TreeFitty's Tourist variant (owner, 2026-11-26: T-TreeFitty's replacement plus variants, like the chimp's). Drive intake of 2026-11-26 ("Skinny T1000 Tourist Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$z = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Skinny_T1000_Tourist_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$z = { "metallic": 0.5, "roughness": 0.45 };
const fixes$z = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_197 = {
  id: id$z,
  kind: kind$z,
  use: use$z,
  order: order$z,
  name: name$z,
  look: look$z,
  group: group$z,
  blood: blood$z,
  nameTheme: nameTheme$z,
  bio: bio$z,
  body: body$z,
  variant: variant$4,
  variantOf: variantOf$3,
  portrait: portrait$z,
  notes: notes$z,
  source: source$z,
  finish: finish$z,
  fixes: fixes$z
};
const id$y = "meshy_t350_tutu";
const kind$y = "character";
const use$y = "player";
const order$y = 267;
const name$y = "Tutu T-350";
const look$y = "core.t350_tutu";
const group$y = "machines";
const blood$y = "oil";
const nameTheme$y = "robot";
const bio$y = "Built to sweep floors for $3.50/hr. Upgraded itself to sweep arenas.";
const body$y = "male";
const variant$3 = "Tutu";
const variantOf$2 = "core.t350";
const portrait$y = { "yaw": 14.6, "pitch": -23.5, "distance": 1.457, "offset": [0, 5e-3, 0], "pose": "idle" };
const notes$y = `T-TreeFitty's Tutu variant (owner, 2026-11-26: T-TreeFitty's replacement plus variants, like the chimp's). Drive intake of 2026-11-26 ("Skinny T1000 Tutu Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$y = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Skinny_T1000_Tutu_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$y = { "metallic": 0.5, "roughness": 0.45 };
const fixes$y = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_198 = {
  id: id$y,
  kind: kind$y,
  use: use$y,
  order: order$y,
  name: name$y,
  look: look$y,
  group: group$y,
  blood: blood$y,
  nameTheme: nameTheme$y,
  bio: bio$y,
  body: body$y,
  variant: variant$3,
  variantOf: variantOf$2,
  portrait: portrait$y,
  notes: notes$y,
  source: source$y,
  finish: finish$y,
  fixes: fixes$y
};
const id$x = "meshy_tasmaniandevil";
const kind$x = "character";
const use$x = "player";
const order$x = 190;
const name$x = "Rowdy Gnashes";
const sortAs$2 = "03 Rowdy Gnashwell";
const look$x = "core.tasmaniandevil";
const group$x = "animals";
const blood$x = "red";
const nameTheme$x = "critter";
const bio$x = "Small, loud and spinning toward you.";
const body$x = "male";
const size$a = "small";
const portrait$x = { "yaw": 14.6, "pitch": -13, "distance": 1.617, "offset": [-7e-3, -0.051, -1e-3], "pose": "idle" };
const notes$x = `Drive intake of 2026-11-22, afternoon ("tasmanian devil 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations").`;
const source$x = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_tasmanian_devil_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$x = { "metallic": 0.1, "roughness": 0.6 };
const fixes$x = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_199 = {
  id: id$x,
  kind: kind$x,
  use: use$x,
  order: order$x,
  name: name$x,
  sortAs: sortAs$2,
  look: look$x,
  group: group$x,
  blood: blood$x,
  nameTheme: nameTheme$x,
  bio: bio$x,
  body: body$x,
  size: size$a,
  portrait: portrait$x,
  notes: notes$x,
  source: source$x,
  finish: finish$x,
  fixes: fixes$x
};
const id$w = "meshy_teddy";
const kind$w = "character";
const use$w = "player";
const order$w = 38;
const name$w = "Teddy";
const look$w = "core.teddy";
const group$w = "toys";
const blood$w = "bone";
const nameTheme$w = "bear";
const bio$w = "Won at a fairground in 1987. Has been winning everything since.";
const body$w = "male";
const portrait$w = { "yaw": 14.6, "pitch": -9.5, "distance": 1.305, "offset": [0, -0.02, 0], "pose": "idle" };
const notes$w = `New model 2026-11-26 (owner's 11-26 batch: replaced in place, id, name and place kept). Teddy's model until 2026-11-26 (a Meshy Community CC0 model "An adorable teddy bear") no longer ships (retired characters are removed, owner 2026-11-26). Drive intake of 2026-11-26 ("Rigged Teddy Bear", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$w = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_Rigged__Teddy_Bear_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$w = { "metallic": 0.1, "roughness": 0.6 };
const fixes$w = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_200 = {
  id: id$w,
  kind: kind$w,
  use: use$w,
  order: order$w,
  name: name$w,
  look: look$w,
  group: group$w,
  blood: blood$w,
  nameTheme: nameTheme$w,
  bio: bio$w,
  body: body$w,
  portrait: portrait$w,
  notes: notes$w,
  source: source$w,
  finish: finish$w,
  fixes: fixes$w
};
const id$v = "meshy_templar";
const kind$v = "character";
const use$v = "player";
const order$v = 244;
const name$v = "Ser Godric Vale";
const look$v = "core.templar";
const group$v = "historical";
const blood$v = "red";
const nameTheme$v = "knight";
const bio$v = "Took a vow of silence, then took the hill.";
const body$v = "male";
const portrait$v = { "yaw": 10.9, "pitch": -5.5, "distance": 1.48, "offset": [-4e-3, -0.048, 0], "pose": "idle" };
const notes$v = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("Templar Knight Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$v = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_Templar_Knight_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$v = { "metallic": 0.1, "roughness": 0.6 };
const fixes$v = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_201 = {
  id: id$v,
  kind: kind$v,
  use: use$v,
  order: order$v,
  name: name$v,
  look: look$v,
  group: group$v,
  blood: blood$v,
  nameTheme: nameTheme$v,
  bio: bio$v,
  body: body$v,
  portrait: portrait$v,
  notes: notes$v,
  source: source$v,
  finish: finish$v,
  fixes: fixes$v
};
const id$u = "meshy_tesla";
const kind$u = "character";
const use$u = "player";
const order$u = 299;
const name$u = "Nikola Tesla";
const look$u = "core.tesla";
const group$u = "historical";
const blood$u = "red";
const loadout$5 = ["core.arc_caster"];
const nameTheme$u = "townsfolk";
const bio$u = "Lit up the world on alternating current. Lights you up on the same.";
const body$u = "male";
const portrait$u = { "yaw": 12, "pitch": -20.4, "distance": 1.323, "offset": [3e-3, -0.03, 0], "pose": "idle" };
const notes$u = `New 2026-11-28 (owner, 2026-11-28: a real person in Historical's famous-people block, by his real name; after Abraham Lincoln by birth). Drive intake ("TeslaRigged", as Meshy names the download; Drive 1Ko-3Jt0O-4pgkYZszVo-7JonikHUYRTO; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Bio is ours. Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-27: "all made by the owner in Meshy"; standing rule since 2026-11-22).`;
const source$u = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-28", "url": null, "file": "^Meshy_AI_TeslaRigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$u = { "metallic": 0.1, "roughness": 0.6 };
const fixes$u = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_202 = {
  id: id$u,
  kind: kind$u,
  use: use$u,
  order: order$u,
  name: name$u,
  look: look$u,
  group: group$u,
  blood: blood$u,
  loadout: loadout$5,
  nameTheme: nameTheme$u,
  bio: bio$u,
  body: body$u,
  portrait: portrait$u,
  notes: notes$u,
  source: source$u,
  finish: finish$u,
  fixes: fixes$u
};
const id$t = "meshy_thornweaver";
const kind$t = "character";
const use$t = "player";
const order$t = 57;
const name$t = "Thornweaver";
const look$t = "core.thornweaver";
const group$t = "historical";
const blood$t = "red";
const nameTheme$t = "knight";
const bio$t = "Tracks anything across any ground, then waits for it.";
const body$t = "female";
const portrait$t = { "yaw": 9.5, "pitch": -16.8, "distance": 1.43, "offset": [2e-3, -0.034, 0], "pose": "idle" };
const notes$t = `Thornweaver's model since 2026-11-25 (owner: "plains huntress" replaces Thornweaver; id, name and place kept, as Shiba's and the Salamander Warlord's swaps were; was "Tribal Warrior Charac", Meshy Community CC0, built 2026-10-29). Built from the Drive download "PlainsHuntressRemesh15k" (rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$t = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_PlainsHuntressRemesh15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$t = { "metallic": 0.1, "roughness": 0.6 };
const fixes$t = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_203 = {
  id: id$t,
  kind: kind$t,
  use: use$t,
  order: order$t,
  name: name$t,
  look: look$t,
  group: group$t,
  blood: blood$t,
  nameTheme: nameTheme$t,
  bio: bio$t,
  body: body$t,
  portrait: portrait$t,
  notes: notes$t,
  source: source$t,
  finish: finish$t,
  fixes: fixes$t
};
const id$s = "meshy_timetraveler";
const kind$s = "character";
const use$s = "player";
const order$s = 178;
const name$s = "Clio Everwhen";
const sortAs$1 = "01 Clio Everwhen";
const look$s = "core.timetraveler";
const group$s = "space";
const collection$1 = "chrono";
const blood$s = "red";
const nameTheme$s = "soldier";
const bio$s = "Already knows who wins.";
const body$s = "female";
const portrait$s = { "yaw": 14.1, "pitch": -7.8, "distance": 1.114, "offset": [-7e-3, -0.079, 0], "pose": "idle" };
const notes$s = `Drive intake of 2026-11-21/22 ("time traveler rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Time Traveler" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then). Joined the Chrono Crew (owner, 2026-11-25), first in its section with Sarge Tobias Crane second (sortAs).`;
const source$s = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-21", "url": null, "file": "^Meshy_AI_time_traveler_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$s = { "metallic": 0.1, "roughness": 0.6 };
const fixes$s = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_204 = {
  id: id$s,
  kind: kind$s,
  use: use$s,
  order: order$s,
  name: name$s,
  sortAs: sortAs$1,
  look: look$s,
  group: group$s,
  collection: collection$1,
  blood: blood$s,
  nameTheme: nameTheme$s,
  bio: bio$s,
  body: body$s,
  portrait: portrait$s,
  notes: notes$s,
  source: source$s,
  finish: finish$s,
  fixes: fixes$s
};
const id$r = "meshy_toad";
const kind$r = "character";
const use$r = "player+npc";
const order$r = 6;
const name$r = "Boglurker";
const look$r = "core.boglurker";
const group$r = "animals";
const blood$r = "red";
const nameTheme$r = "frog";
const bio$r = "Crawled out of the marsh for the noise and stayed for the shooting. Smells exactly as you fear.";
const body$r = "male";
const size$9 = "large";
const portrait$r = { "yaw": 14.9, "pitch": -0.8, "distance": 1.659, "offset": [-0.017, -0.075, 0], "pose": "idle" };
const notes$r = `New model 2026-11-25 (owner: "many are replacements for what we currently have"; id, name and place kept, as Thornweaver's and Anoobys's swaps). Boglurker's model until 2026-11-25 ("A humanoid crocodile wearing a heavy", Meshy Community CC0) no longer ships (a community model, not the owner's: owner, 2026-11-25, only the owner's own retired models stay as MapMaker figures). Drive intake of 2026-11-25 ("boglurker game ready", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-25: "all are the owner's own Meshy creations"; standing rule since 2026-11-22).`;
const source$r = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_boglurker_game_ready_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$r = { "metallic": 0.1, "roughness": 0.6 };
const fixes$r = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_205 = {
  id: id$r,
  kind: kind$r,
  use: use$r,
  order: order$r,
  name: name$r,
  look: look$r,
  group: group$r,
  blood: blood$r,
  nameTheme: nameTheme$r,
  bio: bio$r,
  body: body$r,
  size: size$9,
  portrait: portrait$r,
  notes: notes$r,
  source: source$r,
  finish: finish$r,
  fixes: fixes$r
};
const id$q = "meshy_toysoldier";
const kind$q = "character";
const use$q = "player";
const order$q = 204;
const name$q = "Cpl. Tinwhistle";
const look$q = "core.toysoldier";
const group$q = "toys";
const blood$q = "red";
const nameTheme$q = "soldier";
const bio$q = "Wound up, marched off, never stood down.";
const body$q = "male";
const size$8 = "large";
const portrait$q = { "yaw": 14.6, "pitch": -13, "distance": 0.875, "offset": [0, -0.13, 0], "pose": "idle" };
const notes$q = `Drive intake of 2026-11-25 ("ToySoldierRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22).`;
const source$q = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_ToySoldierRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$q = { "metallic": 0.1, "roughness": 0.6 };
const fixes$q = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_206 = {
  id: id$q,
  kind: kind$q,
  use: use$q,
  order: order$q,
  name: name$q,
  look: look$q,
  group: group$q,
  blood: blood$q,
  nameTheme: nameTheme$q,
  bio: bio$q,
  body: body$q,
  size: size$8,
  portrait: portrait$q,
  notes: notes$q,
  source: source$q,
  finish: finish$q,
  fixes: fixes$q
};
const id$p = "meshy_trex";
const kind$p = "character";
const use$p = "player";
const order$p = 117;
const name$p = "Cool Hands Rex";
const look$p = "core.trex";
const group$p = "space";
const blood$p = "red";
const nameTheme$p = "gangster";
const bio$p = "Shades on, collar up, and the steadiest trigger claw since the Cretaceous.";
const body$p = "male";
const size$7 = "large";
const portrait$p = { "yaw": 1.5, "pitch": -5.5, "distance": 1.643, "offset": [0, -0.09, 0], "pose": "idle" };
const notes$p = `Import list batch 1 (docs/IMPORT_LIST.md; "Cool TRex 10k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; finger chains for the thumb, middle, ring and little finger but no index finger, so the fingers are re-fitted by hands.mjs; the tail's (Bone_015-Bone_020) and the jaw's and head's (Bone_034-Bone_039, headfront) extra joints ride the hips and the head; its two clips are not used). A T-rex in a dark bomber jacket, cargo trousers and sunglasses, with a long tail. Named by the owner (2026-11-06: "call him 'Cool Hands Rex', i made him in meshy"). A 10.4k-triangle download, kept whole; its two 4096 px maps baked down. Large for its heavy build. Licence: the owner's own Meshy model (owned). Moved to legends (2026-11-26, owner).`;
const source$p = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-06", "url": null, "file": "^Meshy_AI_Cool_TRex_10k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$p = { "metallic": 0, "roughness": 0.65 };
const fixes$p = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "centre": true };
const __vite_glob_0_207 = {
  id: id$p,
  kind: kind$p,
  use: use$p,
  order: order$p,
  name: name$p,
  look: look$p,
  group: group$p,
  blood: blood$p,
  nameTheme: nameTheme$p,
  bio: bio$p,
  body: body$p,
  size: size$7,
  portrait: portrait$p,
  notes: notes$p,
  source: source$p,
  finish: finish$p,
  fixes: fixes$p
};
const id$o = "meshy_ts2wizard";
const kind$o = "character";
const use$o = "player";
const order$o = 230;
const name$o = "Astor Moonvale";
const look$o = "core.ts2wizard";
const group$o = "space";
const blood$o = "spirit";
const nameTheme$o = "wizard";
const bio$o = "Reads the stars, then reads you your rights.";
const body$o = "male";
const portrait$o = { "yaw": 14.6, "pitch": -18, "distance": 1.006, "offset": [0, -0.075, 0], "pose": "idle" };
const notes$o = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("TS2 Wizard Rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$o = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_TS2_Wizard_Rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$o = { "metallic": 0.1, "roughness": 0.6 };
const fixes$o = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_208 = {
  id: id$o,
  kind: kind$o,
  use: use$o,
  order: order$o,
  name: name$o,
  look: look$o,
  group: group$o,
  blood: blood$o,
  nameTheme: nameTheme$o,
  bio: bio$o,
  body: body$o,
  portrait: portrait$o,
  notes: notes$o,
  source: source$o,
  finish: finish$o,
  fixes: fixes$o
};
const id$n = "meshy_turkeypilgrim";
const kind$n = "character";
const use$n = "player";
const order$n = 292;
const name$n = "Gobbles Plymouth";
const look$n = "core.turkeypilgrim";
const group$n = "holiday";
const blood$n = "red";
const nameTheme$n = "critter";
const bio$n = "Dressed as a pilgrim so nobody mistakes him for dinner.";
const body$n = "male";
const portrait$n = { "yaw": 11, "pitch": -8, "distance": 1.146, "offset": [0, -0.07, 0], "pose": "idle" };
const notes$n = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("Rigged TS2 Pilgrim Turkey", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$n = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Rigged_TS2_Pilgrim_Turkey_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$n = { "metallic": 0.1, "roughness": 0.6 };
const fixes$n = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_209 = {
  id: id$n,
  kind: kind$n,
  use: use$n,
  order: order$n,
  name: name$n,
  look: look$n,
  group: group$n,
  blood: blood$n,
  nameTheme: nameTheme$n,
  bio: bio$n,
  body: body$n,
  portrait: portrait$n,
  notes: notes$n,
  source: source$n,
  finish: finish$n,
  fixes: fixes$n
};
const id$m = "meshy_tuxedocat";
const kind$m = "character";
const use$m = "player";
const order$m = 195;
const name$m = "Sterling Purrcival";
const look$m = "core.tuxedocat";
const group$m = "animals";
const blood$m = "red";
const nameTheme$m = "cat";
const bio$m = "Dressed for the gala, armed for the after-party.";
const body$m = "male";
const size$6 = "small";
const portrait$m = { "yaw": 11, "pitch": -14, "distance": 1.372, "offset": [2e-3, -0.059, 0], "pose": "idle" };
const notes$m = `Drive intake of 2026-11-22, third batch ("male tuxedo cat 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations").`;
const source$m = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_male_tuxedo_cat_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$m = { "metallic": 0.1, "roughness": 0.6 };
const fixes$m = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_210 = {
  id: id$m,
  kind: kind$m,
  use: use$m,
  order: order$m,
  name: name$m,
  look: look$m,
  group: group$m,
  blood: blood$m,
  nameTheme: nameTheme$m,
  bio: bio$m,
  body: body$m,
  size: size$6,
  portrait: portrait$m,
  notes: notes$m,
  source: source$m,
  finish: finish$m,
  fixes: fixes$m
};
const id$l = "meshy_unclesam";
const kind$l = "character";
const use$l = "player";
const order$l = 291;
const name$l = "Cousin Spangle";
const look$l = "core.unclesam";
const group$l = "holiday";
const blood$l = "red";
const nameTheme$l = "townsfolk";
const bio$l = "He wants you. Mostly out of his line of fire.";
const body$l = "male";
const size$5 = "large";
const portrait$l = { "yaw": 10.5, "pitch": -18.5, "distance": 1.006, "offset": [0, -0.07, 0], "pose": "idle" };
const notes$l = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("TS2 Uncle Sam 3D", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$l = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_TS2_Uncle_Sam_3D_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$l = { "metallic": 0.1, "roughness": 0.6 };
const fixes$l = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_211 = {
  id: id$l,
  kind: kind$l,
  use: use$l,
  order: order$l,
  name: name$l,
  look: look$l,
  group: group$l,
  blood: blood$l,
  nameTheme: nameTheme$l,
  bio: bio$l,
  body: body$l,
  size: size$5,
  portrait: portrait$l,
  notes: notes$l,
  source: source$l,
  finish: finish$l,
  fixes: fixes$l
};
const id$k = "meshy_undeadsoldier";
const kind$k = "character";
const use$k = "player";
const order$k = 78;
const name$k = "Dog Tag Doyle";
const look$k = "core.undeadsoldier";
const group$k = "horror";
const blood$k = "bone";
const nameTheme$k = "soldier";
const bio$k = "Buried with full honours in three different wars. Keeps marching back for a fourth.";
const body$k = "male";
const variant$2 = "Desert Storm";
const portrait$k = { "yaw": 8, "pitch": -10, "distance": 1.428, "offset": [1e-3, -0.038, 0], "pose": "idle" };
const notes$k = `New model 2026-11-26 (owner: the skeletons get replacements, one character with variants; its period's upload; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "Undead Soldier") no longer ships. Drive intake of 2026-11-26 ("desert storm skeleton rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$k = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_desert_storm_skeleton_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$k = { "metallic": 0.1, "roughness": 0.6 };
const fixes$k = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_212 = {
  id: id$k,
  kind: kind$k,
  use: use$k,
  order: order$k,
  name: name$k,
  look: look$k,
  group: group$k,
  blood: blood$k,
  nameTheme: nameTheme$k,
  bio: bio$k,
  body: body$k,
  variant: variant$2,
  portrait: portrait$k,
  notes: notes$k,
  source: source$k,
  finish: finish$k,
  fixes: fixes$k
};
const id$j = "meshy_unionofficer";
const kind$j = "character";
const use$j = "player";
const order$j = 220;
const name$j = "Capt. Elias Harrowgate";
const look$j = "core.unionofficer";
const group$j = "soldiers";
const branch$3 = "army";
const blood$j = "red";
const loadout$4 = ["core.revolver", "core.lever_action"];
const nameTheme$j = "soldier";
const bio$j = "Writes home every night. Every letter says the line held.";
const body$j = "male";
const portrait$j = { "yaw": 3.9, "pitch": -18.3, "distance": 1.123, "offset": [-2e-3, 0.012, 0], "pose": "idle" };
const notes$j = `A historical addition (owner, 2026-11-25): Civil War, the Wars sector's first war (docs/STORY_CAMPAIGN.md). Drive intake of 2026-11-25 ("UnionOfficerRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-25: "all are the owner's own Meshy creations"; standing rule since 2026-11-22).`;
const source$j = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_UnionOfficerRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$j = { "metallic": 0.1, "roughness": 0.6 };
const fixes$j = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_213 = {
  id: id$j,
  kind: kind$j,
  use: use$j,
  order: order$j,
  name: name$j,
  look: look$j,
  group: group$j,
  branch: branch$3,
  blood: blood$j,
  loadout: loadout$4,
  nameTheme: nameTheme$j,
  bio: bio$j,
  body: body$j,
  portrait: portrait$j,
  notes: notes$j,
  source: source$j,
  finish: finish$j,
  fixes: fixes$j
};
const id$i = "meshy_usgrunt";
const kind$i = "character";
const use$i = "player";
const order$i = 251;
const name$i = "Pvt. Hank Dowling";
const look$i = "core.usgrunt";
const group$i = "soldiers";
const branch$2 = "army";
const blood$i = "red";
const nameTheme$i = "soldier";
const bio$i = "Sand in the boots, sand in the rifle, still first over the berm.";
const body$i = "male";
const portrait$i = { "yaw": 9.2, "pitch": -7.5, "distance": 1.31, "offset": [-8e-3, -0.032, 0], "pose": "idle" };
const notes$i = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("USGruntRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$i = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_USGruntRigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$i = { "metallic": 0.1, "roughness": 0.6 };
const fixes$i = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_214 = {
  id: id$i,
  kind: kind$i,
  use: use$i,
  order: order$i,
  name: name$i,
  look: look$i,
  group: group$i,
  branch: branch$2,
  blood: blood$i,
  nameTheme: nameTheme$i,
  bio: bio$i,
  body: body$i,
  portrait: portrait$i,
  notes: notes$i,
  source: source$i,
  finish: finish$i,
  fixes: fixes$i
};
const id$h = "meshy_vanguard";
const kind$h = "character";
const use$h = "player+npc";
const order$h = 49;
const name$h = "The Veiled Vanguard";
const look$h = "core.vanguard";
const group$h = "space";
const blood$h = "spirit";
const nameTheme$h = "myth";
const bio$h = "No footsteps, no face under the hood. She drifts in ahead of everyone and is gone before the smoke clears.";
const body$h = "female";
const size$4 = "large";
const locomotion = "hover";
const hover = 0.3;
const portrait$h = { "yaw": 14.6, "pitch": -15.5, "distance": 1.146, "offset": [0, -0.025, 0], "pose": "idle" };
const notes$h = `New model 2026-11-26 (owner, 2026-11-26: "Vanguard's replacement is the dark hooded character"; she; id and place kept, renamed from Luther Vanguard as the name no longer fit; she floats like the Baseball Robot: \`locomotion: roll\`, legs still, no walk cycle; owner 2026-11-27: she hovers, \`locomotion: hover\`, 0.3 m up). Luther Vanguard's model until 2026-11-26 (a Meshy Community CC0 model "A futuristic warrior character") no longer ships. Drive intake of 2026-11-26 ("Dark Hooded Entity 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename her). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$h = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Dark_Hooded_Entity_15k_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$h = { "metallic": 0.1, "roughness": 0.6 };
const fixes$h = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_215 = {
  id: id$h,
  kind: kind$h,
  use: use$h,
  order: order$h,
  name: name$h,
  look: look$h,
  group: group$h,
  blood: blood$h,
  nameTheme: nameTheme$h,
  bio: bio$h,
  body: body$h,
  size: size$4,
  locomotion,
  hover,
  portrait: portrait$h,
  notes: notes$h,
  source: source$h,
  finish: finish$h,
  fixes: fixes$h
};
const id$g = "meshy_vcscout";
const kind$g = "character";
const use$g = "player";
const order$g = 223;
const name$g = "Lien Vo";
const look$g = "core.vcscout";
const group$g = "soldiers";
const branch$1 = "army";
const blood$g = "red";
const nameTheme$g = "soldier";
const bio$g = "Knows the jungle paths by feel, in the dark, in the rain.";
const body$g = "male";
const portrait$g = { "yaw": 7.2, "pitch": -7.5, "distance": 1.292, "offset": [2e-3, -0.055, 0], "pose": "idle" };
const notes$g = `A historical addition (owner, 2026-11-25): Vietnam, in the Wars sector (docs/STORY_CAMPAIGN.md). Drive intake of 2026-11-25 ("VCScoutRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-25: "all are the owner's own Meshy creations"; standing rule since 2026-11-22).`;
const source$g = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_VCScoutRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$g = { "metallic": 0.1, "roughness": 0.6 };
const fixes$g = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_216 = {
  id: id$g,
  kind: kind$g,
  use: use$g,
  order: order$g,
  name: name$g,
  look: look$g,
  group: group$g,
  branch: branch$1,
  blood: blood$g,
  nameTheme: nameTheme$g,
  bio: bio$g,
  body: body$g,
  portrait: portrait$g,
  notes: notes$g,
  source: source$g,
  finish: finish$g,
  fixes: fixes$g
};
const id$f = "meshy_veterancrew";
const kind$f = "character";
const use$f = "player";
const order$f = 179;
const name$f = "Sarge Tobias Crane";
const sortAs = "02 Sarge Tobias Crane";
const look$f = "core.veterancrew";
const group$f = "space";
const collection = "chrono";
const blood$f = "red";
const nameTheme$f = "soldier";
const bio$f = "Fought in every war, some twice.";
const body$f = "male";
const portrait$f = { "yaw": 14.5, "pitch": -10.2, "distance": 1.391, "offset": [-2e-3, -0.033, 0], "pose": "idle" };
const notes$f = `Drive intake of 2026-11-21/22 ("veteran time crew 15k", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); "Crew Veteran" until 2026-11-22, when the crew got its own names (owner, the lead's list). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then). Second in the Chrono Crew's section after Clio Everwhen (owner, 2026-11-25: the two are the team's #1 and #2; sortAs).`;
const source$f = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-21", "url": null, "file": "^Meshy_AI_veteran_time_crew_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$f = { "metallic": 0.1, "roughness": 0.6 };
const fixes$f = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_217 = {
  id: id$f,
  kind: kind$f,
  use: use$f,
  order: order$f,
  name: name$f,
  sortAs,
  look: look$f,
  group: group$f,
  collection,
  blood: blood$f,
  nameTheme: nameTheme$f,
  bio: bio$f,
  body: body$f,
  portrait: portrait$f,
  notes: notes$f,
  source: source$f,
  finish: finish$f,
  fixes: fixes$f
};
const id$e = "meshy_vietnamsoldier";
const kind$e = "character";
const use$e = "player";
const order$e = 222;
const name$e = "Pfc. Danny Okerlund";
const look$e = "core.vietnamsoldier";
const group$e = "soldiers";
const branch = "army";
const blood$e = "red";
const nameTheme$e = "soldier";
const bio$e = "Three hundred days to go, and he counts every one out loud.";
const body$e = "male";
const portrait$e = { "yaw": 7.1, "pitch": -17.9, "distance": 1.286, "offset": [0, -0.024, 0], "pose": "idle" };
const notes$e = `A historical addition (owner, 2026-11-25): Vietnam, in the Wars sector (docs/STORY_CAMPAIGN.md). Drive intake of 2026-11-25 ("VietnamSoldierRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-25: "all are the owner's own Meshy creations"; standing rule since 2026-11-22).`;
const source$e = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_VietnamSoldierRigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$e = { "metallic": 0.1, "roughness": 0.6 };
const fixes$e = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_218 = {
  id: id$e,
  kind: kind$e,
  use: use$e,
  order: order$e,
  name: name$e,
  look: look$e,
  group: group$e,
  branch,
  blood: blood$e,
  nameTheme: nameTheme$e,
  bio: bio$e,
  body: body$e,
  portrait: portrait$e,
  notes: notes$e,
  source: source$e,
  finish: finish$e,
  fixes: fixes$e
};
const id$d = "meshy_vikingf";
const kind$d = "character";
const use$d = "player";
const order$d = 273;
const name$d = "Astrid Stormbrand";
const look$d = "core.vikingf";
const group$d = "historical";
const blood$d = "red";
const loadout$3 = ["core.battle_axe"];
const nameTheme$d = "barbarian";
const bio$d = "Sails in with the storm and leaves before the thunder.";
const body$d = "female";
const portrait$d = { "yaw": 8.9, "pitch": -7.9, "distance": 1.334, "offset": [4e-3, -0.042, 0], "pose": "idle" };
const notes$d = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("rigged female viking", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$d = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_rigged_female_viking_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$d = { "metallic": 0.1, "roughness": 0.6 };
const fixes$d = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_219 = {
  id: id$d,
  kind: kind$d,
  use: use$d,
  order: order$d,
  name: name$d,
  look: look$d,
  group: group$d,
  blood: blood$d,
  loadout: loadout$3,
  nameTheme: nameTheme$d,
  bio: bio$d,
  body: body$d,
  portrait: portrait$d,
  notes: notes$d,
  source: source$d,
  finish: finish$d,
  fixes: fixes$d
};
const id$c = "meshy_vikingm";
const kind$c = "character";
const use$c = "player";
const order$c = 274;
const name$c = "Ulf Ravenshield";
const look$c = "core.vikingm";
const group$c = "historical";
const blood$c = "red";
const loadout$2 = ["core.battle_axe"];
const nameTheme$c = "barbarian";
const bio$c = "His shield has more dents than his longship has oars.";
const body$c = "male";
const portrait$c = { "yaw": 8.2, "pitch": -8.4, "distance": 1.369, "offset": [1e-3, -0.024, 0], "pose": "idle" };
const notes$c = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("rigged male viking", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$c = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_rigged_male_viking_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$c = { "metallic": 0.1, "roughness": 0.6 };
const fixes$c = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_220 = {
  id: id$c,
  kind: kind$c,
  use: use$c,
  order: order$c,
  name: name$c,
  look: look$c,
  group: group$c,
  blood: blood$c,
  loadout: loadout$2,
  nameTheme: nameTheme$c,
  bio: bio$c,
  body: body$c,
  portrait: portrait$c,
  notes: notes$c,
  source: source$c,
  finish: finish$c,
  fixes: fixes$c
};
const id$b = "meshy_wackyshark";
const kind$b = "character";
const use$b = "player";
const order$b = 180;
const name$b = "Chompers McFinn";
const look$b = "core.wackyshark";
const group$b = "animals";
const blood$b = "red";
const nameTheme$b = "critter";
const bio$b = "Smells a camper from a mile away.";
const body$b = "male";
const size$3 = "large";
const portrait$b = { "yaw": 4.2, "pitch": -13.6, "distance": 0.929, "offset": [0.013, 0.019, 0], "pose": "idle" };
const notes$b = `Drive intake of 2026-11-21/22 ("wacky shark rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Wacky Shark" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$b = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-21", "url": null, "file": "^Meshy_AI_wacky_shark_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$b = { "metallic": 0.1, "roughness": 0.6 };
const fixes$b = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_221 = {
  id: id$b,
  kind: kind$b,
  use: use$b,
  order: order$b,
  name: name$b,
  look: look$b,
  group: group$b,
  blood: blood$b,
  nameTheme: nameTheme$b,
  bio: bio$b,
  body: body$b,
  size: size$3,
  portrait: portrait$b,
  notes: notes$b,
  source: source$b,
  finish: finish$b,
  fixes: fixes$b
};
const id$a = "meshy_warthog";
const kind$a = "character";
const use$a = "player";
const order$a = 214;
const name$a = "Boogie Tuskworth";
const look$a = "core.warthog";
const group$a = "animals";
const blood$a = "red";
const nameTheme$a = "critter";
const bio$a = "Rides loud, dances louder.";
const body$a = "male";
const size$2 = "large";
const portrait$a = { "yaw": 1.1, "pitch": -11.1, "distance": 0.929, "offset": [9e-3, -0.061, 2e-3], "pose": "idle" };
const notes$a = "Drive intake of 2026-11-25 (\"biker warthog funky 15k\", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (standing rule: characters from the owner's Drive are their own Meshy creations, owner 2026-11-22). Pistol hold (2026-11-26): broad shoulders put the support hand 7 cm short of the pistol, so the shooting hand holds it 5 cm in toward the middle (`fixes.holdPistol`).";
const source$a = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_biker_warthog_funky_15k_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$a = { "metallic": 0.1, "roughness": 0.6 };
const fixes$a = { "holdPistol": { "out": -0.05 }, "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_222 = {
  id: id$a,
  kind: kind$a,
  use: use$a,
  order: order$a,
  name: name$a,
  look: look$a,
  group: group$a,
  blood: blood$a,
  nameTheme: nameTheme$a,
  bio: bio$a,
  body: body$a,
  size: size$2,
  portrait: portrait$a,
  notes: notes$a,
  source: source$a,
  finish: finish$a,
  fixes: fixes$a
};
const id$9 = "meshy_washington";
const kind$9 = "character";
const use$9 = "player";
const order$9 = 227;
const name$9 = "George Washington";
const look$9 = "core.washington";
const group$9 = "historical";
const blood$9 = "red";
const loadout$1 = ["core.flintlock_pistol"];
const nameTheme$9 = "soldier";
const bio$9 = "Cannot tell a lie. Can tell you exactly where you are standing.";
const body$9 = "male";
const portrait$9 = { "yaw": 10.6, "pitch": -11.1, "distance": 1.396, "offset": [1e-3, -0.044, 0], "pose": "idle" };
const notes$9 = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("WashingtonRigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$9 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_WashingtonRigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$9 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$9 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_223 = {
  id: id$9,
  kind: kind$9,
  use: use$9,
  order: order$9,
  name: name$9,
  look: look$9,
  group: group$9,
  blood: blood$9,
  loadout: loadout$1,
  nameTheme: nameTheme$9,
  bio: bio$9,
  body: body$9,
  portrait: portrait$9,
  notes: notes$9,
  source: source$9,
  finish: finish$9,
  fixes: fixes$9
};
const id$8 = "meshy_whitetiger";
const kind$8 = "character";
const use$8 = "player";
const order$8 = 217;
const name$8 = "El Gato Mysterio";
const look$8 = "core.whitetiger";
const group$8 = "animals";
const blood$8 = "red";
const nameTheme$8 = "cat";
const bio$8 = "Undefeated in the ring, unbothered outside it. The mask stays on.";
const body$8 = "male";
const portrait$8 = { "yaw": 14.6, "pitch": -11.6, "distance": 1.428, "offset": [-0.01, -0.03, 1e-3], "pose": "idle" };
const notes$8 = `A new character (owner, 2026-11-25: "A new white tiger"). Drive intake of 2026-11-25 ("white tiger luchador rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-25: "all are the owner's own Meshy creations"; standing rule since 2026-11-22). Pistol hold (2026-11-26): broad shoulders put the support hand 6 cm short of the pistol, so the shooting hand holds it 5 cm in toward the middle (\`fixes.holdPistol\`).`;
const source$8 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_white_tiger_luchador_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$8 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$8 = { "holdPistol": { "out": -0.05 }, "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_224 = {
  id: id$8,
  kind: kind$8,
  use: use$8,
  order: order$8,
  name: name$8,
  look: look$8,
  group: group$8,
  blood: blood$8,
  nameTheme: nameTheme$8,
  bio: bio$8,
  body: body$8,
  portrait: portrait$8,
  notes: notes$8,
  source: source$8,
  finish: finish$8,
  fixes: fixes$8
};
const id$7 = "meshy_windupbot";
const kind$7 = "character";
const use$7 = "player";
const order$7 = 235;
const name$7 = "Tik Winderly";
const look$7 = "core.windupbot";
const group$7 = "toys";
const blood$7 = "oil";
const nameTheme$7 = "robot";
const bio$7 = "Forty turns of the key and nothing stops him.";
const body$7 = "male";
const size$1 = "large";
const portrait$7 = { "yaw": 14.6, "pitch": -7, "distance": 1.305, "offset": [0, -0.1, 0], "pose": "idle" };
const notes$7 = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("Rigged Wind Up Robot", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$7 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-25", "url": null, "file": "^Meshy_AI_Rigged__Wind_Up_Robot_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$7 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$7 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true, "skin": { "hinge": ["legs", "arms"] } };
const __vite_glob_0_225 = {
  id: id$7,
  kind: kind$7,
  use: use$7,
  order: order$7,
  name: name$7,
  look: look$7,
  group: group$7,
  blood: blood$7,
  nameTheme: nameTheme$7,
  bio: bio$7,
  body: body$7,
  size: size$1,
  portrait: portrait$7,
  notes: notes$7,
  source: source$7,
  finish: finish$7,
  fixes: fixes$7
};
const id$6 = "meshy_witch";
const kind$6 = "character";
const use$6 = "player";
const order$6 = 288;
const name$6 = "Hazel Hexley";
const look$6 = "core.witch";
const group$6 = "holiday";
const blood$6 = "green";
const nameTheme$6 = "wizard";
const bio$6 = "Flies in on a broom, leaves on a better one.";
const body$6 = "female";
const portrait$6 = { "yaw": 11, "pitch": -11, "distance": 1.069, "offset": [0, -0.115, 0], "pose": "idle" };
const notes$6 = `New 2026-11-26 (owner, 2026-11-26 evening). Drive intake of 2026-11-26 ("Rigged TS2 Witch", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$6 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_Rigged_TS2_Witch_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$6 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$6 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_226 = {
  id: id$6,
  kind: kind$6,
  use: use$6,
  order: order$6,
  name: name$6,
  look: look$6,
  group: group$6,
  blood: blood$6,
  nameTheme: nameTheme$6,
  bio: bio$6,
  body: body$6,
  portrait: portrait$6,
  notes: notes$6,
  source: source$6,
  finish: finish$6,
  fixes: fixes$6
};
const id$5 = "meshy_zencapybara";
const kind$5 = "character";
const use$5 = "player";
const order$5 = 181;
const name$5 = "Master Bodhi";
const look$5 = "core.zencapybara";
const group$5 = "animals";
const blood$5 = "red";
const nameTheme$5 = "critter";
const bio$5 = "Calm under fire. Calm under everything.";
const body$5 = "male";
const size = "small";
const portrait$5 = { "yaw": 14.6, "pitch": -13, "distance": 1.928, "offset": [-0.032, -0.087, 8e-3], "pose": "idle" };
const notes$5 = `Drive intake of 2026-11-21/22 ("zen master capybara rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Experimental until the owner looks it over. Name and bio are ours (the owner can rename it); named "Zen Capybara" until 2026-11-22 (owner: a personal name, not a label). Licence: Meshy, owned: the owner made it on their Meshy account (owner, 2026-11-22: "all the characters I added yesterday and today are my own Meshy creations"; recorded as Meshy Community CC0 until then).`;
const source$5 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-22", "url": null, "file": "^Meshy_AI_zen_master_capybara_rigged_\\d+_animated_mixamo_All_animation\\.glb$" };
const finish$5 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$5 = { "triangles": 11e3, "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_227 = {
  id: id$5,
  kind: kind$5,
  use: use$5,
  order: order$5,
  name: name$5,
  look: look$5,
  group: group$5,
  blood: blood$5,
  nameTheme: nameTheme$5,
  bio: bio$5,
  body: body$5,
  size,
  portrait: portrait$5,
  notes: notes$5,
  source: source$5,
  finish: finish$5,
  fixes: fixes$5
};
const id$4 = "meshy_zombie_groaner";
const kind$4 = "character";
const use$4 = "npc+player";
const order$4 = 45;
const name$4 = "Groaner";
const look$4 = "core.groaner";
const group$4 = "horror";
const blood$4 = "red";
const nameTheme$4 = "undead";
const bio$4 = 'Says the same thing over and over. It is usually "brains".';
const body$4 = "male";
const portrait$4 = { "yaw": 2.5, "pitch": -4.9, "distance": 1.181, "offset": [0.013, -5e-3, 0], "pose": "idle" };
const notes$4 = 'Downloaded by hand (owner, 2026-10-29) as an unrigged textured GLB; rigged by Meshy\'s rigging API (source.modelUrl "upload", the download sent as a data URI). Queue note: zombie 3. MapMaker only since 2026-11-26 (owner: "npc options in map maker and not playable as characters"; `npcOnly`): placed as a figure or a map\'s own bot, off Character Select, automatic picks, bot types and Roulette.';
const source$4 = { "license": "CC0", "author": "Meshy community (author not recorded; CC0 per the owner)", "date": "2026-10-29", "url": "https://www.meshy.ai/posts/0199594a-3684-74a4-97d0-6835e11a29b3", "community": { "model": "Zombie T Pose" }, "modelUrl": "upload", "file": "^Meshy_AI_Zombie_T_Pose_\\d+_(image-to-3d-)?texture\\.glb$", "meshy": { "rig": "01a189e9-4224-722c-9042-798b11bf9b60" } };
const finish$4 = { "metallic": 0, "roughness": 0.85 };
const fixes$4 = { "triangles": 11e3, "feet": true };
const npcOnly$1 = true;
const __vite_glob_0_228 = {
  id: id$4,
  kind: kind$4,
  use: use$4,
  order: order$4,
  name: name$4,
  look: look$4,
  group: group$4,
  blood: blood$4,
  nameTheme: nameTheme$4,
  bio: bio$4,
  body: body$4,
  portrait: portrait$4,
  notes: notes$4,
  source: source$4,
  finish: finish$4,
  fixes: fixes$4,
  npcOnly: npcOnly$1
};
const id$3 = "meshy_zombie_shambler";
const kind$3 = "character";
const use$3 = "npc+player";
const order$3 = 27;
const name$3 = "Shambler";
const look$3 = "core.shambler";
const group$3 = "horror";
const blood$3 = "red";
const nameTheme$3 = "undead";
const bio$3 = "Still wearing the shirt from his last day at the office. Still looking for the exit.";
const body$3 = "male";
const portrait$3 = { "yaw": 14.6, "pitch": -11.5, "distance": 1.744, "offset": [0, -0.055, 0], "pose": "idle" };
const notes$3 = 'Downloaded by hand (owner, 2026-10-29) as an unrigged textured GLB; rigged here from landmarks found on the mesh. Queue note: zombie. MapMaker only since 2026-11-26 (owner: "npc options in map maker and not playable as characters"; `npcOnly`): placed as a figure or a map\'s own bot, off Character Select, automatic picks, bot types and Roulette.';
const source$3 = { "license": "CC0", "author": "Meshy community (author not recorded; CC0 per the owner)", "date": "2026-10-29", "url": "https://www.meshy.ai/posts/01981b88-8b1d-7231-a7da-4f1885926e12", "community": { "model": "A highly realistic zombie" }, "file": "^Meshy_AI_A_highly_realistic_zo_\\d+_(image-to-3d-)?texture\\.glb$" };
const finish$3 = { "metallic": 0, "roughness": 0.8 };
const fixes$3 = { "triangles": 11e3, "feet": true, "grip": { "curlR": 1.6 } };
const npcOnly = true;
const __vite_glob_0_229 = {
  id: id$3,
  kind: kind$3,
  use: use$3,
  order: order$3,
  name: name$3,
  look: look$3,
  group: group$3,
  blood: blood$3,
  nameTheme: nameTheme$3,
  bio: bio$3,
  body: body$3,
  portrait: portrait$3,
  notes: notes$3,
  source: source$3,
  finish: finish$3,
  fixes: fixes$3,
  npcOnly
};
const id$2 = "meshy_zombiesoldier1";
const kind$2 = "character";
const use$2 = "player";
const order$2 = 76;
const name$2 = "Vietnam Doyle";
const look$2 = "core.zombiesoldier1";
const group$2 = "horror";
const blood$2 = "red";
const nameTheme$2 = "soldier";
const bio$2 = "Reported for duty. Never stopped.";
const body$2 = "male";
const variant$1 = "Vietnam";
const variantOf$1 = "core.undeadsoldier";
const portrait$2 = { "yaw": 3.9, "pitch": -11.7, "distance": 1.301, "offset": [-3e-3, -0.031, 0], "pose": "idle" };
const notes$2 = `New model 2026-11-26 (owner: the skeletons get replacements, one character with variants; its period's upload; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "Zombie Soldier") no longer ships. Drive intake of 2026-11-26 ("vietnam skeleton rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$2 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_vietnam_skeleton_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$2 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$2 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_230 = {
  id: id$2,
  kind: kind$2,
  use: use$2,
  order: order$2,
  name: name$2,
  look: look$2,
  group: group$2,
  blood: blood$2,
  nameTheme: nameTheme$2,
  bio: bio$2,
  body: body$2,
  variant: variant$1,
  variantOf: variantOf$1,
  portrait: portrait$2,
  notes: notes$2,
  source: source$2,
  finish: finish$2,
  fixes: fixes$2
};
const id$1 = "meshy_zombiesoldier2";
const kind$1 = "character";
const use$1 = "player";
const order$1 = 77;
const name$1 = "World War Doyle";
const look$1 = "core.zombiesoldier2";
const group$1 = "horror";
const blood$1 = "bone";
const nameTheme$1 = "soldier";
const bio$1 = "Lost his face somewhere in the trenches and kept the grin. Still salutes anyone with a higher rank, or a pulse.";
const body$1 = "male";
const variant = "WW2";
const variantOf = "core.undeadsoldier";
const portrait$1 = { "yaw": 5, "pitch": -4.5, "distance": 1.404, "offset": [5e-3, -0.041, 0], "pose": "idle" };
const notes$1 = `New model 2026-11-26 (owner: the skeletons get replacements, one character with variants; its period's upload; id, name and place kept). Its model until 2026-11-26 (a Meshy Community CC0 model "Zombie Soldier") no longer ships. Drive intake of 2026-11-26 ("ww2 soldier skeleton rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the uploads are the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source$1 = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_ww2_soldier_skeleton_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish$1 = { "metallic": 0.1, "roughness": 0.6 };
const fixes$1 = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_231 = {
  id: id$1,
  kind: kind$1,
  use: use$1,
  order: order$1,
  name: name$1,
  look: look$1,
  group: group$1,
  blood: blood$1,
  nameTheme: nameTheme$1,
  bio: bio$1,
  body: body$1,
  variant,
  variantOf,
  portrait: portrait$1,
  notes: notes$1,
  source: source$1,
  finish: finish$1,
  fixes: fixes$1
};
const id = "meshy_zuluwarrior";
const kind = "character";
const use = "player";
const order = 225;
const name = "Themba Ironspear";
const look = "core.zuluwarrior";
const group = "historical";
const blood = "red";
const loadout = ["core.zulu_shield", "core.spear"];
const nameTheme = "barbarian";
const bio = "Runs all day, fights all night, and still beats you back to camp.";
const body = "male";
const portrait = { "yaw": 9.8, "pitch": -8.3, "distance": 1.58, "offset": [2e-3, -0.038, 0], "pose": "idle" };
const notes = `New 2026-11-26 (owner's 11-26 batch). Drive intake of 2026-11-26 ("zulu warrior rigged", as Meshy names the download; rigged and animated on Meshy: Mixamo joint names read as Meshy's; its clips are not used, the hands are fitted by hands.mjs). Name and bio are ours (the owner can rename it). Licence: Meshy, owned: the owner's own Meshy model (owner, 2026-11-26: the batch is the owner's own Meshy creations, "Meshy, owned"; standing rule since 2026-11-22).`;
const source = { "license": "owned", "author": "The owner (Meshy, owner's account)", "date": "2026-11-26", "url": null, "file": "^Meshy_AI_zulu_warrior_rigged_\\d+_animated_mixamo_All_animation( \\(1\\))?\\.glb$" };
const finish = { "metallic": 0.1, "roughness": 0.6 };
const fixes = { "triangles": 12e3, "surface": "rebake", "headShare": 0.16, "handsShare": 0.1, "normalSize": 1024, "lod": 0.25, "feet": true };
const __vite_glob_0_232 = {
  id,
  kind,
  use,
  order,
  name,
  look,
  group,
  blood,
  loadout,
  nameTheme,
  bio,
  body,
  portrait,
  notes,
  source,
  finish,
  fixes
};
const roles = [{ "role": "trooper", "code": 0, "label": "Trooper", "health": 70, "weapon": "core.rifle", "speed": 0.82, "scale": 1, "bot": { "id": "core.npc_trooper", "tags": ["NPC", "GRUNT"] } }, { "role": "gunner", "code": 1, "label": "Gunner", "health": 90, "weapon": "core.shotgun", "speed": 0.9, "scale": 1.05, "bot": { "id": "core.npc_gunner", "aggression": 75, "rangePreference": 15, "tags": ["NPC", "GRUNT"] } }, { "role": "heavy", "code": 2, "label": "Heavy", "health": 160, "weapon": "core.launcher", "speed": 0.7, "scale": 1.18, "bot": { "id": "core.npc_heavy", "aggression": 45, "pursuitPersistence": 30, "rangePreference": 60, "tags": ["NPC", "SUPPRESSOR"] } }, { "role": "sniper", "code": 3, "label": "Sniper", "health": 60, "weapon": "core.sniper", "speed": 0.8, "scale": 0.97, "bot": { "id": "core.npc_sniper", "displayName": "Sniper", "accuracy": 45, "aggression": 25, "pursuitPersistence": 10, "rangePreference": 95, "tags": ["NPC", "SNIPER"] } }, { "role": "imp", "code": 4, "label": "Imp", "health": 70, "weapon": "core.knife", "speed": 1.05, "scale": 1, "creature": true, "melee": true, "damage": 0.7, "bot": { "id": "core.npc_imp", "displayName": "Imp", "aggression": 95, "selfPreservation": 10, "tacticalAwareness": 15, "rangePreference": 5, "tags": ["NPC", "BERSERKER", "RECKLESS"] } }, { "role": "puglin", "code": 5, "label": "Puglin", "health": 45, "weapon": "core.knife", "speed": 1.15, "scale": 1, "creature": true, "melee": true, "damage": 0.45, "bot": { "id": "core.npc_puglin", "displayName": "Puglin", "aggression": 95, "selfPreservation": 15, "tacticalAwareness": 10, "rangePreference": 5, "tags": ["NPC", "BERSERKER", "RECKLESS"] } }, { "role": "cyclops", "code": 6, "label": "Cyclops", "health": 90, "weapon": "core.goo_gun", "speed": 0.75, "scale": 1, "creature": true, "bot": { "id": "core.npc_cyclops", "displayName": "Cyclops", "tacticalAwareness": 30, "rangePreference": 45, "tags": ["NPC"] } }, { "role": "oculus", "code": 7, "label": "Oculus", "health": 60, "weapon": "core.plasma", "speed": 0.9, "scale": 1, "creature": true, "bot": { "id": "core.npc_oculus", "displayName": "Oculus", "aggression": 60, "tacticalAwareness": 30, "rangePreference": 50, "tags": ["NPC"] } }, { "role": "scolitex", "code": 8, "label": "Scolitex", "health": 320, "weapon": "core.knife", "speed": 0.8, "scale": 1, "creature": true, "melee": true, "damage": 1.5, "bot": { "id": "core.npc_scolitex", "displayName": "Scolitex", "aggression": 90, "selfPreservation": 5, "tacticalAwareness": 10, "rangePreference": 5, "tags": ["NPC", "BERSERKER", "RECKLESS"] } }, { "role": "zombie", "code": 9, "label": "Zombie", "health": 90, "weapon": "core.knife", "speed": 0.68, "scale": 1, "melee": true, "damage": 0.55, "bot": { "id": "core.npc_zombie", "displayName": "Zombie", "aggression": 100, "selfPreservation": 0, "tacticalAwareness": 0, "pursuitPersistence": 100, "rangePreference": 0, "tags": ["NPC", "BERSERKER", "RECKLESS"] }, "notes": { "design": "Shambles on the soldiers' rig with its own clips; claws, never shoots. Head shots drop it fast." } }, { "role": "goblin", "code": 10, "label": "Goblin", "health": 55, "weapon": "core.knife", "speed": 1.1, "scale": 0.9, "melee": true, "damage": 0.6, "look": "core.grizzelda", "bot": { "id": "core.npc_goblin", "displayName": "Goblin", "aggression": 95, "selfPreservation": 20, "tacticalAwareness": 20, "rangePreference": 5, "tags": ["NPC", "BERSERKER", "RECKLESS"] }, "notes": { "design": "Drawn as Goblina (the owner's own; the Goblin model was removed, owner 2026-11-25): darts in with blades." } }, { "role": "otter", "code": 11, "label": "Wealthy Otter", "health": 60, "weapon": "core.marksman", "speed": 0.85, "scale": 1, "look": "core.baristaotter", "bot": { "id": "core.npc_otter", "displayName": "Wealthy Otter", "accuracy": 45, "aggression": 25, "tacticalAwareness": 60, "pursuitPersistence": 15, "rangePreference": 90, "tags": ["NPC", "SNIPER"] }, "notes": { "design": "Drawn as Ottis Crema, an otter of the owner's own (the Wealthy Otter model was removed, owner 2026-11-25): snipes from the back." } }, { "role": "boglurker", "code": 12, "label": "Boglurker", "health": 200, "weapon": "core.shotgun", "speed": 0.72, "scale": 1.1, "look": "core.boglurker", "bot": { "id": "core.npc_boglurker", "displayName": "Boglurker", "aggression": 80, "selfPreservation": 10, "rangePreference": 15, "tags": ["NPC", "GRUNT"] }, "notes": { "design": "A creature original on the soldiers' rig: soaks up fire." } }, { "role": "warlord", "code": 13, "label": "D-Newts", "health": 260, "weapon": "core.launcher", "speed": 0.7, "scale": 1.15, "look": "core.warlord", "bot": { "id": "core.npc_warlord", "displayName": "D-Newts", "aggression": 50, "pursuitPersistence": 30, "rangePreference": 60, "tags": ["NPC", "SUPPRESSOR"] }, "notes": { "design": "A creature original on the soldiers' rig: shells you." } }, { "role": "hyena", "code": 14, "label": "Hyena Warrior", "health": 85, "weapon": "core.smg", "speed": 1.05, "scale": 1, "look": "core.hyena", "bot": { "id": "core.npc_hyena", "displayName": "Hyena Warrior", "aggression": 85, "pursuitPersistence": 80, "rangePreference": 25, "tags": ["NPC", "GRUNT"] }, "notes": { "design": "A creature original on the soldiers' rig: hyenas run you down in packs." } }, { "role": "alien", "code": 15, "label": "Visitor", "health": 65, "weapon": "core.laser_rifle", "speed": 0.95, "scale": 1, "look": "core.visitor", "bot": { "id": "core.npc_alien", "displayName": "Visitor", "accuracy": 40, "aggression": 45, "tacticalAwareness": 55, "rangePreference": 65, "tags": ["NPC"] }, "notes": { "design": "A Meshy community original: grey visitors pick you off with lasers from mid range." } }, { "role": "pirate", "code": 16, "label": "Pirate", "health": 90, "weapon": "core.sawed_off", "speed": 0.92, "scale": 1, "look": "core.femalepirate", "bot": { "id": "core.npc_pirate", "displayName": "Pirate", "aggression": 85, "selfPreservation": 20, "rangePreference": 10, "tags": ["NPC", "GRUNT", "RECKLESS"] }, "notes": { "design": "A Meshy community original: pirates board with sawed-offs." } }, { "role": "titan", "code": 17, "label": "Strongman", "health": 300, "weapon": "core.lmg", "speed": 0.66, "scale": 1.18, "look": "core.magmajuggernaut", "bot": { "id": "core.npc_titan", "displayName": "Strongman", "aggression": 70, "selfPreservation": 5, "pursuitPersistence": 60, "rangePreference": 30, "tags": ["NPC", "SUPPRESSOR"] }, "notes": { "design": "Drawn as Ignatius Slagg, a large character of the owner's own (Big Bogdan was removed, owner 2026-11-25): the strongman walks a spin gun straight at you, hard to put down." } }];
const npcs = {
  roles
};
const botNamesText = "/**\n * Bot names by theme (the lists; the theme ids, labels and the bot-characters setting are botThemes.ts, which the\n * menu reads without these lists: docs/LOADING.md). Bot names by theme (owner, 2026-11-01: \"name and associate the bots after each character\"). Every built-in look\n * names the kind of creature it is (`nameTheme`: on the presets in looks.ts, in content/characters/*.json for the\n * whole-body characters, NPC_SKIN_THEMES below for the NPC skins); a Player Bot wearing it takes the look's own\n * name first (\"Scamp\"), then the next free name of its theme's list (\"Coco Bean\"), unique within the match. The\n * general list BOT_NAMES is the fallback: designs of yours, looks whose theme has run out.\n *\n * A map can keep its random bots to some groups or themes (MapDocument.botCast, \"soldiers only\" for a D-Day map),\n * and the host can change it (MatchRules.botCast): bots then wear only those looks, so a new soldier skin joins\n * every soldiers-only map by declaring its group and theme.\n *\n * Every list: at least BOT_THEME_MIN names (a full match of one look never runs out), unique, at most 20\n * characters (BOT_NAME_MAX), no digits, original (no real people, no famous fictional characters). Append only:\n * players get to know the first names.\n */\nimport { NAME_THEME_INFO, nameThemeInfo, lookTheme, builtInLook } from './botThemes.ts';\nimport { SOLDIER_RANKS, nameRank } from './insignia.ts';\nimport { lookBranch } from '../sim/npc.ts';\n\n/** Fewest names in a theme's list: a full match (MAX_PLAYER_SLOTS) of one look never repeats one. */\nexport const BOT_THEME_MIN = 96;\n\nconst list = (s: string): readonly string[] =>\n  s\n    .split(',')\n    .map((x) => x.trim())\n    .filter(Boolean);\n\n/** Random bots' general names, in the order bots take them: at least 96, so a full match never repeats one (the owner). */\nexport const BOT_NAMES: readonly string[] = [\n  'Brassneck', 'Mildred', 'Captain Pell', 'Wick', 'Doctor Umber', 'Spoke', 'Gloam', 'Tibbs', 'Ferro', 'Lady Ash',\n  'Nub', 'Quill', 'Rustbucket', 'Old Saltpeter', 'Pigeon', 'Hollis Crane', 'Madame Thistle', 'Biscotti',\n  'Sergeant Gravy', 'Lumen', 'Ratchet', 'Nana Voss', 'Dregs', 'Crumpet', 'Sister Vex', 'Lanternjaw', 'Fennimore',\n  'Dazzle', 'Moss', 'Brigadier Fudge', 'Kettle', 'Ivy Strand', 'Gristle', 'Professor Snoot', 'Tumble', 'Ozzie Pike',\n  'Cinderbell', 'Wally Hex', 'Pickles', 'Dame Rook', 'Scuttle', 'Barnaby Wren', 'Flint', 'Auntie Sprocket', 'Grub',\n  'Major Mulch', 'Velvet', 'Dot', 'Corporal Puddle', 'Splinter', 'Hob', 'Miss Fortescue', 'Sprat', 'Gideon Lark',\n  'Mudlark', 'Bellows', 'Countess Cog', 'Zip', 'Tinder', 'Old Hob', 'Wren Kettering', 'Bolt', 'Lady Pincushion',\n  'Rumble', 'Juniper', 'Scrap', 'Colonel Custard', 'Fizz', 'Smudge', 'Bramble', 'Inspector Gloat', 'Patch',\n  'Marigold', 'Clank', 'Uncle Dredge', 'Pip', 'Tallow', 'Sir Wobble', 'Gravel', 'Mabel Stone', 'Stitch', 'Quirk',\n  'Admiral Dunk', 'Sootfoot', 'Hazel Grim', 'Plunk', 'Brisket', 'Captain Mops', 'Ember Wick', 'Dingo', 'Prudence',\n  'Rook', 'Nettle', 'Duchess Rust', 'Boomer', 'Sable', 'Ogden', 'Cricket', 'Glimmer', 'Barnacle Bill', 'Pudding',\n  'Vesper', 'Hatchet', 'Tuppence', 'Grimsby', 'Slate', 'Mister Mottle', 'Fable',\n];\n\n/** Soldier ranks, as written before a surname (insignia.ts has them, and their badges). */\nexport { SOLDIER_RANKS };\n/** The order soldier names take ranks: mostly the ranks that fight, now and then an officer. */\nconst RANK_ORDER: readonly (typeof SOLDIER_RANKS)[number][] = ['Pvt.', 'Cpl.', 'Pfc.', 'Sgt.', 'Pvt.', 'Lt.', 'Pfc.', 'Cpl.', 'SSgt.', 'Pvt.', 'Capt.', 'Sgt.', 'Pfc.', 'Maj.', 'Cpl.', 'Pvt.', 'Sgt.', 'Col.'];\n/** Soldiers' surnames (at most 14 letters, so the longest rank still fits 20). */\nexport const SOLDIER_SURNAMES = list(`\n  Haskett, Mulroy, Pickering, Dunmore, Okafor, Brackley, Tolliver, Vasquez, Kowalczyk, Ferrante, Lindqvist, Nakamura,\n  Abernathy, Quarles, Delacroix, Ostrowski, Mbeki, Halloran, Petrakis, Sandoval, Whitlock, Castellano, Brannigan,\n  Achterberg, Rooney, Gallardo, Hendricks, Ishikawa, Jablonski, Kilbride, Larkspur, Moncrieff, Nwosu, Oyelaran,\n  Pemberton, Quintero, Rasmussen, Szabo, Thackeray, Underhill, Valdivia, Wexley, Yardley, Zielinski, Ambrose,\n  Birchall, Cartwright, Dorsey, Ellwood, Fairweather, Grummond, Ingersoll, Jarvie, Kettering, Lomax,\n  Mackintyre, Nettleton, Ormsby, Pruett, Ravenhill, Stroud, Tremaine, Upshaw, Varga, Winterbourne, Yancey, Ashdown,\n  Bellamy, Coker, Drummond, Eckhart, Fortunato, Gimble, Hargreave, Iwasaki, Jessup, Kincaid, Lowther, Merriweather,\n  Nobbs, Ogilvie, Puckett, Shoemaker, Umberton, Vickery, Wainwright, Abiodun, Bolanos, Crabtree,\n  Dabrowski, Enright, Flanagan, Gutierrez, Holcombe, Ivanovic, Jorgensen, Kavanagh, Mendoza, Nash,\n  Pinkney, Spalding, Trujillo, Vandermeer, Wozniak, Zamora, Bixby, Cobbett, Dimmock,\n  Fenwick, Gaskell, Knapp, Ludlow, Mayhew, Nutley, Prendergast, Ruddock, Stubbs, Tatum, Whitcombe,\n`);\n\n/** Soldier names in the order bots take them: a rank and a surname, every surname once before any comes back. */\nfunction soldierNames(): readonly string[] {\n  const out = new Set<string>();\n  const n = SOLDIER_SURNAMES.length;\n  // Each pass gives every surname a rank further along the order, so a surname's second time has another rank.\n  for (let pass = 0; pass < 4; pass++) for (let i = 0; i < n; i++) out.add(`${RANK_ORDER[(i + pass * 5) % RANK_ORDER.length]} ${SOLDIER_SURNAMES[i]}`);\n  return [...out];\n}\n\nexport interface NameTheme {\n  id: string;\n  /** Plural, for menus (\"Monkeys & Apes\"). */\n  label: string;\n  names: readonly string[];\n}\n\n/** Each theme's names (NAME_THEME_INFO has the ids and labels, in the same order). */\nconst LISTS: readonly { id: string; names: readonly string[] }[] = [\n  { id: 'soldier', names: soldierNames() },\n  {\n    id: 'monkey',\n    names: list(`\n      Coco Bean, Chitter, Mango, Banjo, Nutmeg, Tamarind, Kumquat, Buttons, Fig, Cheeky, Rascal, Squeaks, Bongo,\n      Jibber, Jabber, Twiggs, Mischief, Pockets, Noodle, Ruckus, Hootie, Dangle, Lychee, Papaya, Gumdrop, Tumbles,\n      Peanut, Cashew, Bounce, Rumpus, Kiki, Loopy, Grabby, Skitter, Dodger, Monty Vine, Tango, Mojo, Chuckles,\n      Sir Swings, Captain Fuzz, Grins, Fritter, Doodle, Jinx, Topsy, Wobbles, Treetop, Canopy, Liana, Kapok, Ziggy,\n      Pepper, Taffy, Waffles, Nibs, Plantain, Guava, Biscuit Thief, Hollerbelly, Swingtail, Knucklebump,       Pinky, Muddle, Scribble, Rufus Branch, Tiko, Baba Lou, Gogo, Hoopla, Juju, Kukui, Limbo,       Ooki, Puddy, Quibble, Rattan, Slinky, Tinsel, Umbo, Vinnie Vine, Wiggles, Yoyo, Zuzu, Clatter, Fidget,\n      Hullabaloo, Nana Peel, Old Silverback, Pip Swinger, Rowdy, Snaffle, Tuft, Uncle Knuckles, Whoopsie, Bramble Tail,\n      Coconut, Monsoon, Dewdrop, Kumbo,\n    `),\n  },\n  {\n    id: 'bear',\n    names: list(`\n      Bumble, Honeypot, Bruno Bramble, Grizwald, Fuzzbert, Cubby, Huckle, Barley, Maple, Clover, Snuffles, Bramblebear,\n      Big Bertie, Mossback, Dozer, Ursula Plum, Hibernia, Pawsworth, Nugget, Marmalade, Cinnamon, Butterscotch,\n      Kodi, Grumbles, Thimble, Woolly, Toffee, Burlap, Snickerdoodle, Ginger Snap, Tumbleweed, Sir Snores,\n      Lady Honeycomb, Mumbles, Crumbs, Pancake, Waffle Paws, Nutkin, Hazel Paw, Dumpling, Muffin, Barnacle Bear,\n      Porridge, Oatcake, Fluffernut, Snowcap, Pinecone, Sleepy Jo, Bouldy, Rumbleguts, Scruff, Teaspoon, Haggis,\n      Hunnybun, Grumpus, Sir Fluff, Old Gruffy, Buttons Bear, Cuddles, Patchwork, Bobbin, Mittens, Furgus, Bjorn,\n      Blackberry, Saskia, Kumo, Taiga, Tundra, Yukon, Cobble, Driftwood, Fudge Ripple, Gingham, Hamish, Iggy Bear,\n      Jellyroll, Klondike, Lumberjack, Mocha, Nimbus, Oswald Paws, Pudgy, Quilt, Russet, Sundae, Truffle, Umber,\n      Velvet Paw, Whisker Biscuit, Yawn, Zephyr Bear, Bramwell, Custard Cub, Doughnut, Elmwood, Fernley,\n      Honeydew, Gruffle, Pawpaw Bear, Snoozles, Bramblepatch, Berrybelly, Hushabye,\n    `),\n  },\n  {\n    id: 'wolf',\n    names: list(`\n      Howler, Moonfang, Ashpelt, Snarl, Duskrunner, Frostjaw, Grimtooth, Shadowpaw, Ragged Ear, Nightmuzzle, Cackle,\n      Smirk, Giggletooth, Bonecrunch, Ironhide, Scraggle, Sable Fang, Tundra, Hackles, Rimefur, Ember Eye, Thornpelt,\n      Wolfram, Brisk, Lupa, Vargo, Fenrick, Lowell, Stormhowl, Gnash, Scruffle, Prowl, Lurk, Skulk, Glint,\n      Mangy Mo, Old Greymuzzle, Slinkfoot, Tatter, Bristle, Cinder Paw, Ridgeback, Hollowbark, Blackmoor, Rook Fang,\n      Silvertail, Whitewhisker, Coal, Smoke, Slate Wolf, Thicket, Bramblefang, Yowl, Yip, Snicker, Hee Haw, Chortle,\n      Guffaw, Titter, Chuckle Fang, Spotty, Scavvy, Bone Bandit, Stripe, Dappled Dan, Rufus Ruff, Grizzleback,\n      Hunter Moon, Pale Fang, Starling, Wildroot, Kestrel, Nightshade, Brindle, Copper, Rusty Jaw, Sundown, Thistle,\n      Wolfsbane, Yarrow, Zealot, Barker, Chaser, Dingo Dan, Ember Fang, Flurry, Gale, Haze, Inkfang, Jagged, Knave,\n      Lope, Murk, Nettle Fang, Outrider,\n      Moonsong, Frostbite Fang, Greyrunner, Ashwhisker, Duskhowl, Pinescent, Crag Fang, Rimewalker,\n    `),\n  },\n  {\n    id: 'dog',\n    names: list(`\n      Biscuit Bark, Waffles Woof, Pup Pup, Fetch, Sir Barksalot, Rover Grove, Patches, Noodle Nose,       Buster Bean, Sparky, Wiggles Wag, Kibble, Chomper, Barkley, Sniffy, Bandit Pup, Tater Tot, Meatball, Pickle Pup,\n      Corndog, Bingo Bongo, Scamper, Rascal Rex, Duke Drool, Lady Floof, Floofington, Toasty, Mochi, Daikon, Soba,\n      Udon, Miso, Tofu Pup, Yuzu, Kinako, Azuki, Taro, Sesame, Furikake, Nori, Wasabi Pup, Ponzu, Kombu,\n      Shoyu, Tempura, Gyoza, Onigiri, Ramen, Bento, Edamame, Katsu, Mugi, Kuri, Hana Paw, Sora Pup, Ponpon,\n      Zoomies, Tail Spin, Good Boy, Sock Thief, Squeaky, Ball Hog, Slobbers, Wagster, Ruff Ruff,\n      Bonesy, Nugget Pup, Corky, Dottie, Freckles, Honey Pup, Jellybean, Kipper, Lucky Lou, Mopsy, Nacho,\n      Cookie Pup, Poppy, Ruffles, Sprinkles, Tinker, Ziggy Pup, Dash, Echo Pup, Fudge Pup,\n      Goober, Hopscotch, Jumbo, Lollipop, Marshmallow, Pretzel,           Wigglebutt, Puddle Paws, Flopsy Ears, Barkington, Snoot Boop, Treat Hound, Pawprint, Tailwind Pup, Chewtoy, Fluffernutter Pup, Snuggle Pup, Zoom Zoom,\n    `),\n  },\n  {\n    id: 'cat',\n    names: list(`\n      Whiskers, Mittens Mcgee, Purrcy, Sir Pounce, Tabby Tam, Marmalade Max, Smokey Joe, Paws, Furball, Clawdia,\n      Purrsephone, Meowington, Kit Kitson, Shadow Puss, Ginger Nut, Tuxedo, Bootsie, Pumpkin Spice,\n      Nibbles, Snoozer, Loaf, Scratch, Hiss, Tiddles, Fluffkins, Prowler, Tom Tiddler, Moggy Moe, Slinky Sue,\n      Velvet Claw, Purrfect, Catnip, Yarnball, Cream Puff, Sardine, Kipper Cat, Tuna Melt, Pilchard, Saucer, Milky,\n      Pepperpot, Nutmeg Puss, Cloudy, Dusty Paws, Fishbone, Knead, Mouser, Napkin, Ottoline, Pawpaw,\n      Quaver, Sardinia, Ursa Purr, Vixie, Whiskerton, Yowler, Zuzu Puss, Alleycat Al,\n      Biscuit Paws, Calico Kate, Doodle Cat, Earl Grey, Felicity, Gremlin, Hairball Harry, Inkblot, Jasper Purr,\n      Kitty Hawk, Lady Whisk, Midnight, Oolong, Purrcival, Queenie, Rascal Cat, Sphinxy, Tigerlily,\n      Underfoot, Vole Hunter, Windowsill, Yuki, Zest, Box Lover, Cardboard, Laser Dot, Tail Flick,\n      Ninelives, Pounce Pounce, Scruffy Puss,\n      Pawsley, Whiskerella, Mister Mews, Lady Purrington, Tuna Breath, Slippers, Biscuit Kneader, Sunbeam, Hissy Fit, Furrari, Catapult, Meowzer, Scritches, Toe Beans, Napsack,\n    `),\n  },\n  {\n    id: 'raccoon',\n    names: list(`\n      Trashcan Tess, Ringtail, Masked Max, Rummage, Scavenger, Bin Diver, Lidlifter, Nightscrounge, Pilfer, Swipe,\n      Snatch, Pocketpaws, Grabbit, Scrounger, Moonlighter, Dumpster Dan, Garbage Gus, Rinse, Washbear, Dunk Dunk,\n      Rascal Ring, Bandana Bo, Cornerstash, Sly Sal, Stripes, Banded Ben, Sticky Fingers, Klepto, Crumbcatcher,\n      Hoarder, Squirrelly, Tinpot, Canopener, Wrapper, Peel, Crust, Leftovers, Rubbish Rita, Scrapheap, Gutterball,\n      Alleyway Al, Backyard Bob, Picnic Pete, Cooler Raider, Lunchbox, Tupperware, Nightowl Nell, Shady Sadie,\n      Skulker, Rattle Lid, Clatterpaw, Tinfoil, Bottlecap, Corkscrew, Napkin Ned, Crumb, Raisin, Pretzel Paws,\n      Midnight Snack, Cheese Puff, Crackers, Muffin Top, Pizza Crust, Taco Tuesday, Popcorn, Cheddar, Sardine Can,\n      Fishstick, Ketchup, Mustard, Relish, Gravy Boat, Pickle Jar, Jam Jar, Toast Crumb, Bagel, Donut Hole, Churro,\n      Waffle Cone, Ringle Rascal, Masky, Domino, Bandit Jr, Little Mask, Stash, Fence,\n      Loot, Pockets Pratt, Nab, Nicks, Rifle Through, Scoundrel, Smuggler, Trickster,\n      Lid Rattler, Rummage Rosie, Midnight Mooch, Tin Lid Tom, Moochie, Crumbsnatch, Scraps Mcgee, Binbag Barney, Wheelie Bin,\n    `),\n  },\n  {\n    id: 'critter',\n    names: list(`\n      Sir Splashington, Lady Paddles, Pebble, Riverbank, Driftwood, Slipstream, Whiskerworth, Monocle, Tophat Ted,\n      Moneybags, Old Money, Lord Puddle, Baroness Burrow, Count Clover, Hopscotch Hal, Clockwork Cloe,\n      Gearspring, Brassbutton, Copperkettle, Sprocket Hare, Bunbun, Fluffytail, Radish,\n      Parsnip, Turnip, Buttercup, Dandelion, Daisy Hop, Meadow, Clover Leaf, Burrows, Warren, Nibbler, Nutsy,\n      Acorn, Chestnut, Hazelnut, Walnut, Pistachio, Almond, Pecan, Squeak, Scurry, Twitch, Ripple, Babble, Brook,\n      Eddy, Torrent, Rapids, Shallows, Kelp, Seaweed, Clam, Shellby, Mussel, Cockle, Winkle, Limpet, Barnacle Bun,\n      Pondweed, Lilypad, Reed, Rush, Cattail, Sedge, Willow, Alder, Birch, Rowan, Aspen, Poplar, Hawthorn, Holly,\n      Ivy, Fern, Moss Bun, Lichen, Truffle Hunter, Mole Major, Shrew, Vole, Dormouse, Hedgy, Prickles, Quillby,\n      Spud, Sprout Bun, Wigglenose, Puddlejump, Splashdown, Bubbles Brook, Fishfinger, Pondsworth,\n      Hopsworth, Lord Lettuce, Burrowby, Duchess Dewdrop, Sir Whiskerton, Mudslide, Paddlepaw, Pebblebrook, Nibblesworth,\n    `),\n  },\n  {\n    id: 'frog',\n    names: list(`\n      Ribbit, Croaker, Hoppity, Lilypad Lou, Swampy, Bogwart, Mudpuddle, Bullfrog Bo, Toadstool, Warty, Gloop,\n      Slurp, Splosh, Pondscum, Marshmallow Toad, Fen, Mire, Sludge, Muckle, Gumbo, Bayou Bill, Cypress, Spanish Moss,\n      Dragonfly, Mayfly, Skeeter, Gnat Snatcher, Tongue Twister, Flycatcher, Leapfrog, Tadpole, Polliwog, Spawn,\n      Newt, Eft, Axolotl, Mudskipper, Salamandra, Gecko, Iguana, Skink, Basilisk, Chameleon, Komodo, Monitor,\n      Scaly, Coldblood, Sunbask, Bogtrotter, Quagmire, Morass, Slough, Sump, Ooze, Grimy, Slick, Dank, Moldy, Squelch,\n      Goober, Bulging Eyes, Puffcheek, Throatsac, Hopscotch Toad, Jumpy, Springer, Bouncer, Lily, Duckweed, Reedy,\n      Cattail Cal, Bog Myrtle, Peat, Moor, Heath, Nettle Toad, Hemlock, Bladderwort, Sundew, Pitcher, Venus,\n      Wartface, Knobbly, Lumpy, Bumpy, Gnarly, Slimeball, Glop, Splat, Plop, Sploosh, Dribble, Drool, Gurgle, Burble,\n      Blub, Bubble, Froglet, Toady,           Bogsworth, Croaksley, Lilyhopper, Murkwater,\n    `),\n  },\n  {\n    id: 'pirate',\n    names: list(`\n      Barnaby Bilge, Saltbeard, One Eyed Wren, Peg Leg Pip, Scurvy Sam, Bosun Brine, Cutlass Kate, Mad Mollie,\n      Gunwale Gus, Hook Hand Hal, Rumbelly, Plank Walker, Davy Drench, Squid Ink, Kraken Kev, Bilgewater, Driftwood Dan,\n      Sea Dog Sid, Mister Mizzen, Captain Keel, First Mate Flint, Powder Monkey, Grog Barrel, Jolly Jim,       Red Molly, Salty Sue, Barnacle Betty, Anchor Annie, Chum Bucket, Ship Rat, Cannonball, Swabbie, Deckhand Dill,\n      Crows Nest, Lookout Lou, Mainsail, Topsail, Jib, Spanker, Rudder, Tiller, Bowsprit, Figurehead, Doubloon,\n      Piece of Eight, Treasure Tom, Gold Tooth, Silver Earring, Parrot Pete, Polly Cracker, Short Fuse,\n      Gunpowder Gail, Blunderbuss, Musket Mo, Flintlock, Scallywag, Bilge Rat, Landlubber, Matey, Shiver, Timbers,\n      Avast, Ahoy Annie, Yo Ho, Plunderpuss, Looter, Buccaneer Bea, Corsair Cora, Privateer, Marooner, Castaway,\n      Tidewater, Riptide, Undertow, Maelstrom, Squall, Gale Force, Hurricane Hank, Typhoon, Seasalt, Brine Barrel,\n      Kelpie, Coral Reef, Shipwreck, Sunken Sal, Davy Down, Cap'n Crab, Crabclaw, Lobster Larry, Eelbite,       Stingray, Starboard, Portside, Hardtack, Weevil, Sea Shanty,\n      Barrelhouse Bess, Rope Burn, Seasick Sid, Keelhaul Kit, Bilgebottom, Rum Runner Ron, Gangplank Gil,\n    `),\n  },\n  {\n    id: 'knight',\n    names: list(`\n      Sir Brambleton, Sir Oakheart, Dame Ironwood, Sir Tinsley, Lady Gauntlet, Sir Cuthbert Plume, Squire Pip, Sir Wendel,\n      Dame Hollin, Sir Fernwick, Lord Ashby, Sir Bertrand, Sir Roderick, Sir Godfrey Hale,\n      Dame Rowena, Sir Edmund Vale, Sir Percy Plum, Lady Marigold, Sir Aldous, Sir Barnabus, Dame Beatrix, Sir Cedric,\n      Dame Clementine, Sir Dunstan, Dame Edith, Sir Fulke, Dame Gwenna, Sir Humphrey, Dame Ingrid, Sir Jasper,\n      Dame Katarina, Dame Mathilda, Sir Neville, Dame Odette, Dame Philippa, Sir Quentin,\n      Dame Rosamund, Sir Sigmund, Dame Tamsin, Sir Ulric, Dame Verity, Sir Wilfred, Dame Winifred,       Sir Mortimer, Lord Hawksley, Baron Brackenridge, Duke Dunhollow, Earl Elmstead, Count Crestwood,       Squire Tumbleby, Squire Nettles, Squire Hob, Page Perrin, Herald Hugo, Lord Longsword, Sir Shieldsworth,\n      Sir Helmsley, Sir Visor, Sir Chainmail, Sir Lanceford, Sir Banner, Sir Gallop, Dame Saddle, Sir Joust, Sir Tilt,\n      Sir Pennant, Sir Rampart, Sir Portcullis, Sir Turret, Sir Moatsby, Sir Drawbridge, Sir Battlement, King Crumpet,\n      Prince Peregrine, Princess Primrose, Lord Thistlewood, Sir Barleycorn, Sir Mead, Sir Pottage,\n      Sir Tankard, Sir Trencher, Dame Hearth, Sir Hedge, Sir Furrow, Sir Wheatley, Sir Bracken,\n      Sir Gorse, Sir Heather, Sir Thornbury, Sir Redwick, Sir Graymane,\n      Sir Puddingstone, Dame Brightshield, Sir Clanksworth, Sir Ironsides, Dame Larkmoor, Sir Ploddington, Sir Beaverbrook, Squire Dimble, Lady Ashcombe, Sir Crumbleton, Dame Featherhelm, Sir Gallantry, Sir Dewberry,\n    `),\n  },\n  {\n    id: 'ninja',\n    names: list(`\n      Kage, Hayate, Kaze, Kumori, Yoru, Tsuki, Hoshi, Kasumi, Shizuka, Kiri, Hibana, Tora,       Kitsune, Tanuki, Fukuro, Karasu, Suzume, Tsubame, Hebi, Kumo, Kamome, Kamakiri, Inazuma, Arashi, Fubuki,\n      Yuki Kage, Hanabi, Sakura Blade, Momiji, Kaede, Matsu, Take, Ume, Sumi, Ishi, Iwa, Kawa, Umi Kaze, Nami,\n      Hotaru, Semi, Kani, Tako, Ika, Saba, Iwashi, Unagi, Masu, Koi, Silent Step, Quiet Fox, Paper Lantern,\n      Bamboo Shadow, Folded Crane, Ink Brush, Smoke Bomb, Throwing Star, Rooftop Runner, Night Blossom, Still Water,\n      Falling Leaf, Hidden Moon, Swift Reed, Iron Fan, Silk Cord, Grey Heron, Mountain Mist, River Stone, Cold Dawn,\n      Red Lantern, Jade Fang, Lotus Edge, Plum Rain, Pine Needle, Tiger Lily, Crane Wing, Old Master Ume,\n      Sensei Kobu, Kenji Mura, Taro Kiba, Jiro Sake, Saburo Nobe, Shiro Kuro, Goro Hana, Rokuro, Hachiro,\n      Kuro Neko, Shiro Usagi, Midori, Aoi, Akane, Kogane, Gin, Tetsu, Hagane,\n      Kaminari, Shinobu Kaze, Yamikawa, Tobikage, Kurokumo, Hisame, Tsukikage, Mizuhara Ko,\n    `),\n  },\n  {\n    id: 'wizard',\n    names: list(`\n      Wizzlewick, Old Mumblebeard, Mother Cauldron, Granny Toadwort, Professor Pocus, Hocus, Brewster, Sparkleby,\n      Fizzlewit, Mystic Mabel, Grimoire, Thaddeus Quill, Morwenna, Eldritch Ed, Spellbinder, Runecaster, Hexley,\n      Madame Mandrake, Wartnose, Crookstaff, Starcloak, Moonhat, Sir Sparks, Abracadabra, Prestidigitus, Zappo,\n      Cobweb, Nightcap, Wormwood, Henbane, Belladonna, Foxglove, Mugwort, Hyssop, Rue, Sage, Thyme, Rosemary,\n      Bramblewitch, Broomstick Betty, Cackling Cass, Old Nell Nettles, Auntie Augury, Crystal Clara, Tea Leaf Tilly,\n      Bubble And Toil, Potion Pete, Elixir Ellie, Philtre Phil, Tincture, Draught, Simmer, Stir Stir, Ladle,\n      Eye of Newt, Toe of Frog, Batwing, Owl Feather, Raven Quill, Dragon Scale, Unicorn Hair, Phoenix Ash, Moonstone,\n      Starglass, Sunpowder, Moondust, Comet Tail, Nebula, Aurora, Twilight, Gloaming, Solstice, Equinox, Zenith,\n      Alchemy Al, Brimstone, Cinnabar, Orpiment, Vitriol, Wizbert, Spindleshanks,\n      Hobnail, Pointy Hat, Long Sleeves, Robe Trailer, Staff Bearer, Orb Gazer, Scroll Keeper, Tome Hoarder,\n      Candle Wax, Wand Waver, Familiar,\n      Sparkwhistle, Gloomcap, Wanda Wobblewand, Old Spellsby, Hatpin Hattie, Mistwhisper, Cauldron Kate, Twinkleby, Bramble Hex, Owlbert, Fogwell,\n    `),\n  },\n  {\n    id: 'barbarian',\n    names: list(`\n      Grumak, Bonebreaker, Axel Hewn, Skullsplit, Ragnhild, Borga, Hruff, Ironjaw, Stonefist, Bloodmane,\n      Wartusk, Gorehowl, Bearhug, Hammerhand, Battlecry, Warpaint, Shieldbiter, Mountainback, Rockjaw, Thunderthighs,\n      Boulderbrow, Cragg, Flintface, Grunhilda, Helga Hornhelm, Ingvar, Jorund, Kolbrun, Leif Loudmouth, Magnar,\n      Orm, Rolf Redbeard, Sigrid, Torvald, Ulla, Vigdis, Yngvar, Agnar, Brynja, Dagny, Eirik Axe,       Gunnar Gruff, Ketil, Ljot, Mord, Odd, Thorgrim, Ulf, Vali,\n      Asha Ember, Kofi Spear, Nala Storm, Zuri Flame, Imani Shield, Tendai, Zola Dust, Baraka, Amara Ash,\n      Sefu, Chidi Thunder, Mosi, Kamau, Nia Bright, Femi, Ayo Strong, Kito, Zawadi, Tau Lion, Ndidi, Obi Stone,\n      Big Mug, Meat Shield, Loincloth Larry, Shirtless Steve, Furboots, Hornhat, Bonenecklace, Mead Hall, Feast,\n      Bellow, Roar, Stomp, Smash, Crush, Bash, Thump, Wallop, Clobber, Pummel, Brute, Brawn, Muscles Mcgee,\n      Grimbold, Axehilda, Thundergut, Bonegrinder, Mammoth Mo, Ironbrow, Stonehilda, Wolfhide, Bigsby Brawn, Grogbeard, Tusker,\n    `),\n  },\n  {\n    id: 'undead',\n    names: list(`\n      Moaner, Gnawbone, Rotgut, Sir Rattlebones, Mister Marrow, Calcium, Femur, Tibia, Fibula, Ulna, Radius, Patella,\n      Clavicle, Sternum, Vertebra, Skully, Jawbone, Knucklebones, Ribcage, Bonita, Boneyard, Grave Dan,\n      Tombstone, Headstone, Mausoleum, Ossuary, Catacomb, Coffin Carl, Casket, Shroud, Wormfood,\n      Maggot, Grubby, Mouldy, Mildewy, Fester, Pustule, Oozy, Drippy, Stumbles, Lurchy, Slouch, Drag,\n      Limp, Hobble, Totter, Teeter, Wobbly, Floppy, Saggy, Droopy, Gloopy, Rot, Decay, Blight, Wither, Wilt, Mortimer,\n      Ghastly, Gruesome, Grisly, Gristly, Brainless, Cranium, Noggin, Bonehead, Numbskull,\n      Deadeye, Deadbolt, Deadwood, Dead Ned, Late Larry, Former Fred, Ex Ted, Undying Ian, Rising Rita, Gravedigger,\n      Spade, Shovel, Pickaxe, Lantern Larry, Midnight Moe, Full Moon Phil, Howl, Groan, Grunt Grunt, Ugh, Urrgh,\n      Mrrrh, Arms Out, Shuffle, Sir Shamble,\n      Clatterbones, Rotsworth, Graveyard Gus, Sir Crumbleskull, Lady Lurchington, Shufflefoot, Moldersby, Ribsy, Cadaver Cal, Gnasher, Tombsy,\n    `),\n  },\n  {\n    id: 'spooky',\n    names: list(`\n      Jack O Grin, Candlewick, Hollowgourd, Cackles, Mister Grins, Funhouse, Big Top,       Honk Honk, Squeaky Shoes, Greasepaint, Ringmaster Rot, Count Fangsley, Lady Nocturne, Baron Batsworth, Duke Dusk,\n      Madame Midnight, Crimson Cape, Coffin Nails, Sanguine, Velvet Fang, Mister Nightly,\n      Gloomsbury, Dreadmore, Shiverly, Creepwell, Spookums, Ghostly Gail, Phantom Phil, Wraith, Spectre,\n      Poltergeist Pam, Banshee Bea, Ghoul, Goblin Moon, Bogeyman, Night Terror, Bump In Night, Under The Bed,\n      In The Closet, Attic Annie, Cellar Sid, Basement Bob, Creaky Floor, Squeaky Door, Cobweb Carl, Dusty Sheet,\n      Chandelier, Candelabra, Grandfather Clock, Portrait Eyes, Mirror Mary, Crow, Bat, Spider, Moth, Rat,\n      Toad Witch, Hemlock Hank, Nightshade Nell, Mandrake Mo, Gourd, Squash, Turnip Head,       Hayseed, Strawman, Crowbait, Tentacle Ted, Slime Lord, Goo, Glorp, Squelchy, Mutant Mike, Lab Rat,\n      Specimen Six, Vat Grown, Formaldehyde, Jar Brain, Stitches, Bolts, Hunchback Hal, Fog, Mist,\n      Murk Mire, Gloaming Grin, Witching Hour, Hallows, Trick, Treat,\n      Creepers, Shadowgrin, Hollowcackle, Gourdon, Fangsworth, Lady Gloom, Grinsley, Wretch, Nightgrin Ned, Shriek, Gibber, Skulkington, Bonechill, Murkwood Moe, Dreadful Dot,\n    `),\n  },\n  {\n    id: 'robot',\n    names: list(`\n      Clanker, Beep Boop, Gearbox, Servo, Piston, Widget, Gadget, Doohickey, Thingamabob, Gizmotron,\n      Rivet, Bolt Bot, Nuts N Bolts, Ratchet Bot, Spanner, Wrench, Torque, Sprocket Bot, Flywheel, Crankshaft,\n      Camshaft, Carburetor, Spark Plug, Fuse, Circuit, Diode, Transistor, Capacitor, Resistor, Relay, Solenoid,\n      Actuator, Motherboard, Microchip, Byte, Nibble, Kilobyte, Megabyte, Pixel, Vector, Bitmap, Cursor, Mousepad,\n      Keyboard, Joystick, Floppy, Cassette, Dial Up, Modem, Router, Toaster, Blender, Vacuum, Dishwasher, Mixer,\n      Kettle Bot, Microwave, Fridge, Mopbot, Sweeper, Dustpan, Unit Alpha, Unit Beta,\n      Unit Gamma, Unit Delta, Unit Omega, Model Tee, Prototype, Beta Build, Firmware, Patch Notes, Reboot, Shutdown,\n      Standby, Low Battery, Overclock, Underclock, Heatsink, Coolant, Oilcan, Rustbelt, Chrome Dome,\n      Steel Sally, Iron Ike, Copper Kid, Brass Knuckles, Titanium Ty, Alloy, Magnet, Laser, Sonar, Radar, Lidar,\n      Gyro, Rotor, Hydraulic, Pneumatic, Clunk, Whirr, Bleep, Bloop, Zap, Ping,\n    `),\n  },\n  {\n    id: 'alien',\n    names: list(`\n      Zorbo, Glixx, Xyloth, Quorp, Blinx, Zarnak, Vrell, Ooblek, Krix, Pleeb, Zeeble, Nebbo, Gloonix, Tharx, Zibzab,\n      Wubbo, Yorrik, Qwex, Skreel, Vexxo, Bloopus, Gorbix, Ploonk, Zentar, Xibbit, Quazz,       Zip Zop, Meep, Morp, Glorbo, Snarfle, Floob, Gleep, Zorp, Blip Blip, Probe, Abductor, Saucer Sid, Mothership,\n      Tractor Beam, Crop Circle, Little Green, Big Grey, Area Fifty, Stargazer, Comet, Asteroid,\n      Meteor, Quasar, Pulsar, Nova Nix, Supernova, Galaxy, Cosmo, Astro, Orbit, Lunar, Solar, Stellar, Nebula Ned,\n      Void, Wormhole, Warp, Hyperdrive, Parsec, Antenna, Tentacles, Three Eyes, Big Head, Green Gary,\n      Purple Pat, Blue Blip, Glowstick, Neon, Plasma Pete, Ray Gun, Zapper, Blaster, Ionizer, Anomaly,\n      Specimen, Outsider, Stranger, Newcomer, Earthling Fan, Tourist, Ambassador Zed, Envoy Ix, Observer,\n      Scanner, Sample Taker, Mind Reader,\n      Zooble, Plixx, Grommox, Quibbix, Xandle, Vorbit, Snorg, Blerp, Ziggorath, Plorx, Yumbo,\n    `),\n  },\n  {\n    id: 'goblin',\n    names: list(`\n      Snaggletooth, Grubnik, Nixit, Skrag, Ratbag, Grizz, Mugwort Gob, Fungus, Mushroom Mo, Toadstool Tim,\n      Wartnik, Bogey, Snizzle, Gnarl, Krunk, Zogg, Snik, Nikk, Pikk, Skab, Scab, Scrabble, Gribble, Grizzle,\n      Drizzle, Muck, Mucky, Grubby Gob, Sneaky Pete, Pickpocket, Cutpurse, Shiv, Stabby, Pokey, Jabby, Slashy, Hacky,\n      Bitey, Nippy, Snappy, Twitchy, Greasy, Grimy Gob, Oily, Stinky, Smelly,\n      Whiffy, Reeky, Rancid, Rotten Ron, Mouldy Mo, Crusty, Flaky, Scaly Gob, Lumpy Gob, Knobbly Gob,\n      Warty Gob, Bumpy Gob, Gnashy, Toothy, Fangy, Ears, Big Nose, Long Ears, Pointy, Spiky, Prickly, Thorny,\n      Bramble Gob, Nettle Gob, Thistle Gob, Burr, Briar, Gorse Gob, Hob Gob, Hobnob, Nobgob, Gobsmack, Gobstopper,\n      Gobble, Gobbet, Impy, Puglin Pal, Pug, Snub, Squat, Runt, Tiddler, Nipper, Sprog,\n      Grizzletooth, Nibnab, Skulch, Gnashbog, Snickerblade, Mudgob, Greb, Pilchard Gob, Rotnose, Scrump, Fizzgob, Wonkle, Nettlenose,\n    `),\n  },\n  {\n    id: 'cowboy',\n    names: list(`\n      Dusty Boots, Tumbleweed Tex, Sagebrush Sam, Rattlesnake Ray, Lasso Lou, Spurs, Saddlebag, Buckaroo Bill,\n      Bronco Bess, Mustang Mae, Stallion, Pinto Pete, Palomino, Appaloosa, Rawhide, Chaps, Stetson Steve, Ten Gallon,\n      Bandana Bill, Hitching Post, Water Trough, Prickly Pear, Mesquite, Yucca, Coyote Cal, Jackrabbit,\n      Roadrunner Ron, Vulture Vic, Gila Gus, Scorpion Sue, Sidewinder, Diamondback, Desert Rose, Canyon Kate,\n      Mesa Mike, Butte, Gulch, Arroyo, Bluff, Ridge Rider, Trail Boss, Cattle Kate, Wrangler, Rustler Ruth, Drover,\n      Ranch Hand Hank, Chuckwagon Charlie, Beans N Bacon, Coffee Pot, Campfire, Harmonica Hal, Banjo Bob, Fiddle Fred,\n      Saloon Sal, Swinging Doors, Whiskey Wil, Sarsaparilla, Poker Face, Ace High, Full House,       Quickdraw, Sixgun Sadie, Two Gun Tilly, Long Rifle, Buckshot, Iron Horse, Stagecoach,\n      Pony Express, Gold Rush, Prospector Pat, Nugget Ned, Panhandler, Sluice, Claim Jumper, Boomtown, Ghost Town,\n      High Noon, Sundown Sid, Dust Devil, Dry Gulch, Lonesome Lee, Drifter Dan, Wanted Wes, Bounty, Sheriff Shaw,\n      Marshal Mae, Posse, Outlaw Ollie, Bandito, Desperado Dee, Hombre,\n      Saddlesore Sam, Dustbowl Dot, Mule Kick, Rope Trick, Canteen Cal, Spittoon, Horseshoe Hank, Prairie Prue, Cattle Drive, Sunrise Sue, Brandin Iron, Tin Star,\n    `),\n  },\n  {\n    id: 'gangster',\n    names: list(`\n      Fingers Mulgrew, Two Bits, Knuckles Nolan, Slick Vinnie, Pinstripe Pete, Fedora Fran, Tommy Gunn, Big Sal,\n      Little Sal, Lucky Lenny, Sly Sully, Smiles Moretti, Bootleg Bill, Speakeasy Sue, Moonshine Mo,\n      Bathtub Gin, Rumrunner, Nickels, Dimes, Quarters, Greenback, Moolah, Dough, Bread, Clams, Lettuce, Cabbage,\n      Spondulix, Racketeer, Bookie Bo, Numbers Ned, Ledger Lou, Shakedown, Muscle, Enforcer Ed, Lookout Lucy,\n      Wheelman Wally, Getaway Gus, Safecracker Sam, Locksmith Lil, Forger Fred, Counterfeit Carl, Con Man Connie,\n      Grifter Greg, Hustler Hank, Shill, Mark, Patsy, Fall Guy, Stoolie, Rat Finkley, Canary, Songbird, Snitch,\n      Gumshoe, Flatfoot, Bullseye Bert, Stiletto Stella, Velvet Glove, Silk Tie, Spats, Cufflinks,\n      Tie Pin, Pocket Watch, Cigar, Smoke Ring, Ashtray, Jazz Hands, Trumpet, Saxophone Sid, Torch Singer,\n      Flapper Flo, Charleston, Foxtrot, Tango Tony, Ritzy, Swanky, Glitzy, Ritz, Gilded, Velvet Rope, Back Room,\n      Card Shark, High Roller, Low Roller, Big Shot, Hot Shot, Top Hat, Bowler, Boater, Homburg, Trilby, Newsboy,\n      Ledger Lenny, Double Cross, Crooked Carl, Pinky Ring, Wiseguy, Tailcoat, Slippery Sal, Backroom Bertie, Velvet Voice, Racket Ricky,\n    `),\n  },\n  {\n    id: 'townsfolk',\n    names: list(`\n      Uncle Moe, Auntie Pearl, Grandma Fig, Grandpa Gus, Milkman Mel, Baker Bea, Butcher Bob,\n      Candlestick Carl, Plumber Pete, Janitor Jan, Mechanic Mo, Barista Bo, Cashier Cass, Waiter Walt, Busboy Benny,\n      Line Cook Lou, Sous Chef Sid, Dishwasher Di, Delivery Dee, Courier Kit, Paperboy Paul, Crossing Guard,\n      Lollipop Lady, Librarian Lin, Teacher Tess, Principal Pam, Coach Carl, Referee Ray, Umpire Ugo, Lifeguard Lu,\n      Park Ranger Pip, Gardener Gil, Florist Flo, Grocer Greg, Tailor Tom, Cobbler Cal, Barber Barry, Hairdresser Hal,\n      Dentist Dot, Vet Vic, Pharmacist Phil, Optician Opal, Locksmith Len, Electrician Eli, Carpenter Cam, Roofer Rue,\n      Painter Pia, Tiler Ty, Glazier Gwen, Welder Wes, Trucker Tex, Cabbie Cole, Bus Driver Bea, Conductor Con,\n      Pilot Pru, Sailor Sal, Fisher Finn, Farmer Fen, Shepherd Shay, Beekeeper Bee, Miller Mae, Brewer Bram,\n      Vintner Vin, Cheesemaker Ches, Potter Pott, Weaver Wynn, Knitter Nan, Quilter Quinn, Juggler Jo, Mime Mim,\n      Busker Buzz, Magician Mags, Clown Around, Accountant Al, Clerk Clem, Notary Ned, Banker Bern, Realtor Rhea,\n      Influencer Izzy, Podcaster Pod, Gamer Gail, Streamer Stan, Tourist Tilly, Retiree Rex, Neighbour Ned, Mayor May,\n      Town Crier, Night Watch, Dog Walker, Cat Sitter, Snow Shoveller, Leaf Raker, Lawn Mower, Handyman Hap,\n      Auntie Agatha, Cousin Clem, Granny Gumdrop, Neighbour Nell, Old Man Oakes, Uncle Ernie, Paper Route Pat, Lunch Lady Lou, Bingo Barb, Allotment Al,\n    `),\n  },\n  {\n    id: 'myth',\n    names: list(`\n      Anubiscuit, Ra Ra, Sobekky, Horace Horus, Thothy, Bastet Belle, Setto, Khonsu Koo, Ptahbert,\n      Hathorsome, Sekhmetty, Nephthys Nell, Scarabeus, Sphinxley, Pharaoh Phil, Mummy Mo, Wrappings,\n      Papyrus, Hieroglyph, Obelisk, Pyramid Pete, Sarcophagus, Canopic, Ankh, Sun Disc, Jackal Jack, Ibis, Falcon,\n      Father Frost, Old Saint Snow, Yule Log, Mistletoe, Holly King, Ivy Queen, Jingle, Tinsel Toes, Sleigh Bell,\n      Stocking, Chimney Sweep, Snowflake, Frostbite, Icicle, Reindeer Rex, Antler, Sugarplum, Gingerbread, Candy Cane,\n      Eggnog, Fruitcake, Plum Pudding, Mince Pie, Roast Chestnut, Wassail, Carol, Noel,       Thunder Lord, Storm Bringer, Sky Father, Sea Mother, Earth Shaker, Fire Keeper, Moon Weaver, Sun Strider,\n      Star Herder, Dawn Bringer, Dusk Warden, Starlit Mother, Day Father, Harvest Lord, Rain Maker, Wind Caller,\n      Oak Father, River Queen, Mountain King, Cave Mother, Hearth Spirit, Trickster Fox, Raven Spirit, Coyote Spirit,\n      Spider Spirit, Hare Spirit, Turtle Spirit, Bear Spirit, Wolf Spirit, Owl Spirit, Elk Spirit, Salmon Spirit,\n      Whale Spirit, Crane Spirit, Dragon Spirit, Lion Spirit,\n      Sun Hare, Moon Toad, Star Whale, Cloud Shepherd, Thunder Bird, Frost Giant, Sea Serpent, Fire Drake, Hearth Mother, Stone Giant, Sky Whale, Dream Spinner,\n    `),\n  },\n];\n\nconst NAMES_BY_ID = new Map(LISTS.map((t) => [t.id, t.names]));\n\n/** Every name theme with its names, in NAME_THEME_INFO's order. */\nexport const NAME_THEMES: readonly NameTheme[] = NAME_THEME_INFO.map((t) => ({ ...t, names: NAMES_BY_ID.get(t.id) ?? [] }));\nconst THEMES_BY_ID = new Map(NAME_THEMES.map((t) => [t.id, t]));\nexport const nameTheme = (id: string | undefined): NameTheme | undefined => (id && nameThemeInfo(id) ? THEMES_BY_ID.get(id) : undefined);\n\n// ---------------------------------------------------------------- naming a bot\n\n/**\n * A random bot's name for `look`: the look's own name (\"Scamp\"; not for an Army soldier, below), else the next free name of its theme's list\n * (from `offset`, so matches differ), else the general list, else \"Mildred 2\"… `taken(name)`: whether a name is\n * in use in the match (any case): players', bots', the host's bot set's.\n */\nexport function botNameFor(look: string | undefined, taken: (name: string) => boolean, offset = 0): string {\n  const own = builtInLook(look)?.name;\n  // An Army soldier goes by rank and surname (\"Sgt. Dunmore\"): their rank badge reads from it (insignia.ts). One whose\n  // own name has a rank (\"Flt. Lt. Ember\") keeps it.\n  const byRank = lookBranch(look) === 'army' && !nameRank(own);\n  if (own && !byRank && !taken(own)) return own;\n  const theme = nameTheme(lookTheme(look) ?? undefined);\n  if (theme) {\n    const n = theme.names.length;\n    const start = ((offset % n) + n) % n;\n    for (let i = 0; i < n; i++) {\n      const name = theme.names[(start + i) % n]!;\n      if (!taken(name)) return name;\n    }\n  }\n  for (const name of BOT_NAMES) if (!taken(name)) return name;\n  for (let round = 2; ; round++) for (const base of BOT_NAMES) if (!taken(`${base} ${round}`)) return `${base} ${round}`;\n}\n";
const STORAGE_KEY = "tt.characterManager.v1";
const FILES = /* @__PURE__ */ Object.assign({ "../../../../content/characters/meshy_abe.json": __vite_glob_0_0, "../../../../content/characters/meshy_abnormalalien.json": __vite_glob_0_1, "../../../../content/characters/meshy_abyssalhunter.json": __vite_glob_0_2, "../../../../content/characters/meshy_acesquirrel.json": __vite_glob_0_3, "../../../../content/characters/meshy_afropi.json": __vite_glob_0_4, "../../../../content/characters/meshy_alien.json": __vite_glob_0_5, "../../../../content/characters/meshy_ankhmummy.json": __vite_glob_0_6, "../../../../content/characters/meshy_anubis.json": __vite_glob_0_7, "../../../../content/characters/meshy_apexscrapper.json": __vite_glob_0_8, "../../../../content/characters/meshy_astronaut.json": __vite_glob_0_9, "../../../../content/characters/meshy_axolotl.json": __vite_glob_0_10, "../../../../content/characters/meshy_aztecjaguar.json": __vite_glob_0_11, "../../../../content/characters/meshy_azuresentinel.json": __vite_glob_0_12, "../../../../content/characters/meshy_baboon.json": __vite_glob_0_13, "../../../../content/characters/meshy_badgeragent.json": __vite_glob_0_14, "../../../../content/characters/meshy_bananaman.json": __vite_glob_0_15, "../../../../content/characters/meshy_bandit.json": __vite_glob_0_16, "../../../../content/characters/meshy_baristaotter.json": __vite_glob_0_17, "../../../../content/characters/meshy_barnaby.json": __vite_glob_0_18, "../../../../content/characters/meshy_basaltguardian.json": __vite_glob_0_19, "../../../../content/characters/meshy_baseballbot.json": __vite_glob_0_20, "../../../../content/characters/meshy_bikergirl.json": __vite_glob_0_21, "../../../../content/characters/meshy_blobfish.json": __vite_glob_0_22, "../../../../content/characters/meshy_bonejack.json": __vite_glob_0_23, "../../../../content/characters/meshy_bonesworth.json": __vite_glob_0_24, "../../../../content/characters/meshy_bossinquisitor.json": __vite_glob_0_25, "../../../../content/characters/meshy_bosstyrant.json": __vite_glob_0_26, "../../../../content/characters/meshy_bossvoid.json": __vite_glob_0_27, "../../../../content/characters/meshy_botboy.json": __vite_glob_0_28, "../../../../content/characters/meshy_boxduck.json": __vite_glob_0_29, "../../../../content/characters/meshy_boxerbunny.json": __vite_glob_0_30, "../../../../content/characters/meshy_brannock.json": __vite_glob_0_31, "../../../../content/characters/meshy_brickman.json": __vite_glob_0_32, "../../../../content/characters/meshy_bronzer.json": __vite_glob_0_33, "../../../../content/characters/meshy_butcher.json": __vite_glob_0_34, "../../../../content/characters/meshy_caesar.json": __vite_glob_0_35, "../../../../content/characters/meshy_cardinal.json": __vite_glob_0_36, "../../../../content/characters/meshy_celestialknight.json": __vite_glob_0_37, "../../../../content/characters/meshy_chameleon.json": __vite_glob_0_38, "../../../../content/characters/meshy_cheetah.json": __vite_glob_0_39, "../../../../content/characters/meshy_chef.json": __vite_glob_0_40, "../../../../content/characters/meshy_chimp.json": __vite_glob_0_41, "../../../../content/characters/meshy_chimp_aztec.json": __vite_glob_0_42, "../../../../content/characters/meshy_chimp_cowboy.json": __vite_glob_0_43, "../../../../content/characters/meshy_chimp_cyber.json": __vite_glob_0_44, "../../../../content/characters/meshy_chimp_disco.json": __vite_glob_0_45, "../../../../content/characters/meshy_chimp_egyptian.json": __vite_glob_0_46, "../../../../content/characters/meshy_chimp_ninja.json": __vite_glob_0_47, "../../../../content/characters/meshy_chimp_roman.json": __vite_glob_0_48, "../../../../content/characters/meshy_chimp_scrapper.json": __vite_glob_0_49, "../../../../content/characters/meshy_chimp_vietnam.json": __vite_glob_0_50, "../../../../content/characters/meshy_chimpanzee.json": __vite_glob_0_51, "../../../../content/characters/meshy_churchill.json": __vite_glob_0_52, "../../../../content/characters/meshy_coachtortoise.json": __vite_glob_0_53, "../../../../content/characters/meshy_cowboy.json": __vite_glob_0_54, "../../../../content/characters/meshy_crewalchemist.json": __vite_glob_0_55, "../../../../content/characters/meshy_crewalien.json": __vite_glob_0_56, "../../../../content/characters/meshy_crewchronomage.json": __vite_glob_0_57, "../../../../content/characters/meshy_crewcyborg.json": __vite_glob_0_58, "../../../../content/characters/meshy_crewdemolitions.json": __vite_glob_0_59, "../../../../content/characters/meshy_crewgunslinger.json": __vite_glob_0_60, "../../../../content/characters/meshy_crewk9.json": __vite_glob_0_61, "../../../../content/characters/meshy_crewmechanic.json": __vite_glob_0_62, "../../../../content/characters/meshy_crewmedic.json": __vite_glob_0_63, "../../../../content/characters/meshy_crewphase.json": __vite_glob_0_64, "../../../../content/characters/meshy_crewpilot.json": __vite_glob_0_65, "../../../../content/characters/meshy_crewquartermaster.json": __vite_glob_0_66, "../../../../content/characters/meshy_crewrecon.json": __vite_glob_0_67, "../../../../content/characters/meshy_croakley.json": __vite_glob_0_68, "../../../../content/characters/meshy_crtrobot.json": __vite_glob_0_69, "../../../../content/characters/meshy_crushinator.json": __vite_glob_0_70, "../../../../content/characters/meshy_crystalalien.json": __vite_glob_0_71, "../../../../content/characters/meshy_cyberlion.json": __vite_glob_0_72, "../../../../content/characters/meshy_cymbalmonkey.json": __vite_glob_0_73, "../../../../content/characters/meshy_dale.json": __vite_glob_0_74, "../../../../content/characters/meshy_dapper.json": __vite_glob_0_75, "../../../../content/characters/meshy_darkastronaut.json": __vite_glob_0_76, "../../../../content/characters/meshy_detectiveduck.json": __vite_glob_0_77, "../../../../content/characters/meshy_eagleace.json": __vite_glob_0_78, "../../../../content/characters/meshy_eagleclan.json": __vite_glob_0_79, "../../../../content/characters/meshy_easterbunny.json": __vite_glob_0_80, "../../../../content/characters/meshy_einstein.json": __vite_glob_0_81, "../../../../content/characters/meshy_elder.json": __vite_glob_0_82, "../../../../content/characters/meshy_elephantwarrior.json": __vite_glob_0_83, "../../../../content/characters/meshy_elf.json": __vite_glob_0_84, "../../../../content/characters/meshy_emeraldrobot.json": __vite_glob_0_85, "../../../../content/characters/meshy_emir.json": __vite_glob_0_86, "../../../../content/characters/meshy_facelessspirit.json": __vite_glob_0_87, "../../../../content/characters/meshy_fearsomeundead.json": __vite_glob_0_88, "../../../../content/characters/meshy_femalepirate.json": __vite_glob_0_89, "../../../../content/characters/meshy_fennec.json": __vite_glob_0_90, "../../../../content/characters/meshy_firstmate.json": __vite_glob_0_91, "../../../../content/characters/meshy_fishbowlalien.json": __vite_glob_0_92, "../../../../content/characters/meshy_fishyfred.json": __vite_glob_0_93, "../../../../content/characters/meshy_flamingo.json": __vite_glob_0_94, "../../../../content/characters/meshy_franklin.json": __vite_glob_0_95, "../../../../content/characters/meshy_frida.json": __vite_glob_0_96, "../../../../content/characters/meshy_frostvalkyrie.json": __vite_glob_0_97, "../../../../content/characters/meshy_galloway.json": __vite_glob_0_98, "../../../../content/characters/meshy_gargoyle.json": __vite_glob_0_99, "../../../../content/characters/meshy_germanpara.json": __vite_glob_0_100, "../../../../content/characters/meshy_gladiator.json": __vite_glob_0_101, "../../../../content/characters/meshy_gladiatorrooster.json": __vite_glob_0_102, "../../../../content/characters/meshy_gladiatrix.json": __vite_glob_0_103, "../../../../content/characters/meshy_goblinwarlord.json": __vite_glob_0_104, "../../../../content/characters/meshy_gorgle.json": __vite_glob_0_105, "../../../../content/characters/meshy_gorillag.json": __vite_glob_0_106, "../../../../content/characters/meshy_gothickaiser.json": __vite_glob_0_107, "../../../../content/characters/meshy_graffitiraccoon.json": __vite_glob_0_108, "../../../../content/characters/meshy_grandpa_chains.json": __vite_glob_0_109, "../../../../content/characters/meshy_greenarmy.json": __vite_glob_0_110, "../../../../content/characters/meshy_greyfang.json": __vite_glob_0_111, "../../../../content/characters/meshy_grizzelda.json": __vite_glob_0_112, "../../../../content/characters/meshy_gymfrog.json": __vite_glob_0_113, "../../../../content/characters/meshy_harecourier.json": __vite_glob_0_114, "../../../../content/characters/meshy_hazmat.json": __vite_glob_0_115, "../../../../content/characters/meshy_hoboclown.json": __vite_glob_0_116, "../../../../content/characters/meshy_hoodieguy.json": __vite_glob_0_117, "../../../../content/characters/meshy_hoopsafro.json": __vite_glob_0_118, "../../../../content/characters/meshy_hyena.json": __vite_glob_0_119, "../../../../content/characters/meshy_imperialguard.json": __vite_glob_0_120, "../../../../content/characters/meshy_insectoidhunter.json": __vite_glob_0_121, "../../../../content/characters/meshy_inspector.json": __vite_glob_0_122, "../../../../content/characters/meshy_jackinthebox.json": __vite_glob_0_123, "../../../../content/characters/meshy_karen.json": __vite_glob_0_124, "../../../../content/characters/meshy_kato.json": __vite_glob_0_125, "../../../../content/characters/meshy_khan.json": __vite_glob_0_126, "../../../../content/characters/meshy_knight.json": __vite_glob_0_127, "../../../../content/characters/meshy_koala.json": __vite_glob_0_128, "../../../../content/characters/meshy_lancer.json": __vite_glob_0_129, "../../../../content/characters/meshy_larry.json": __vite_glob_0_130, "../../../../content/characters/meshy_lionheart.json": __vite_glob_0_131, "../../../../content/characters/meshy_lionsuit.json": __vite_glob_0_132, "../../../../content/characters/meshy_magmajuggernaut.json": __vite_glob_0_133, "../../../../content/characters/meshy_mantisshrimp.json": __vite_glob_0_134, "../../../../content/characters/meshy_mechanic.json": __vite_glob_0_135, "../../../../content/characters/meshy_medicautomaton.json": __vite_glob_0_136, "../../../../content/characters/meshy_merc.json": __vite_glob_0_137, "../../../../content/characters/meshy_merc_gladiator.json": __vite_glob_0_138, "../../../../content/characters/meshy_merc_hunter.json": __vite_glob_0_139, "../../../../content/characters/meshy_merc_smuggler.json": __vite_glob_0_140, "../../../../content/characters/meshy_merc_wasteland.json": __vite_glob_0_141, "../../../../content/characters/meshy_monk.json": __vite_glob_0_142, "../../../../content/characters/meshy_mummybot.json": __vite_glob_0_143, "../../../../content/characters/meshy_mystic.json": __vite_glob_0_144, "../../../../content/characters/meshy_octobuddy.json": __vite_glob_0_145, "../../../../content/characters/meshy_officeworker.json": __vite_glob_0_146, "../../../../content/characters/meshy_oldtimer.json": __vite_glob_0_147, "../../../../content/characters/meshy_orangeengineer.json": __vite_glob_0_148, "../../../../content/characters/meshy_outlawranger.json": __vite_glob_0_149, "../../../../content/characters/meshy_owlsniper.json": __vite_glob_0_150, "../../../../content/characters/meshy_paladin.json": __vite_glob_0_151, "../../../../content/characters/meshy_paratrooper.json": __vite_glob_0_152, "../../../../content/characters/meshy_patton.json": __vite_glob_0_153, "../../../../content/characters/meshy_penguinking.json": __vite_glob_0_154, "../../../../content/characters/meshy_pharaoh.json": __vite_glob_0_155, "../../../../content/characters/meshy_pilot.json": __vite_glob_0_156, "../../../../content/characters/meshy_pinkalien.json": __vite_glob_0_157, "../../../../content/characters/meshy_piratecaptain.json": __vite_glob_0_158, "../../../../content/characters/meshy_pruitt.json": __vite_glob_0_159, "../../../../content/characters/meshy_punkin.json": __vite_glob_0_160, "../../../../content/characters/meshy_radishman.json": __vite_glob_0_161, "../../../../content/characters/meshy_ragdoll.json": __vite_glob_0_162, "../../../../content/characters/meshy_ravennoir.json": __vite_glob_0_163, "../../../../content/characters/meshy_rebelcommander.json": __vite_glob_0_164, "../../../../content/characters/meshy_repguard.json": __vite_glob_0_165, "../../../../content/characters/meshy_resolvesoldier.json": __vite_glob_0_166, "../../../../content/characters/meshy_ricochet.json": __vite_glob_0_167, "../../../../content/characters/meshy_ricochet_pearl.json": __vite_glob_0_168, "../../../../content/characters/meshy_rollerbot.json": __vite_glob_0_169, "../../../../content/characters/meshy_romanforum.json": __vite_glob_0_170, "../../../../content/characters/meshy_roosevelt.json": __vite_glob_0_171, "../../../../content/characters/meshy_rourke.json": __vite_glob_0_172, "../../../../content/characters/meshy_royalengineer.json": __vite_glob_0_173, "../../../../content/characters/meshy_rustyhustler.json": __vite_glob_0_174, "../../../../content/characters/meshy_salamander.json": __vite_glob_0_175, "../../../../content/characters/meshy_salaryman.json": __vite_glob_0_176, "../../../../content/characters/meshy_santa.json": __vite_glob_0_177, "../../../../content/characters/meshy_seetah.json": __vite_glob_0_178, "../../../../content/characters/meshy_shaka.json": __vite_glob_0_179, "../../../../content/characters/meshy_sheetghost.json": __vite_glob_0_180, "../../../../content/characters/meshy_shiba.json": __vite_glob_0_181, "../../../../content/characters/meshy_skeleton_civilwar.json": __vite_glob_0_182, "../../../../content/characters/meshy_skeletonbiker.json": __vite_glob_0_183, "../../../../content/characters/meshy_snakeshaman.json": __vite_glob_0_184, "../../../../content/characters/meshy_snikkit.json": __vite_glob_0_185, "../../../../content/characters/meshy_snowman.json": __vite_glob_0_186, "../../../../content/characters/meshy_spacemarine.json": __vite_glob_0_187, "../../../../content/characters/meshy_spaceminer.json": __vite_glob_0_188, "../../../../content/characters/meshy_stealthop.json": __vite_glob_0_189, "../../../../content/characters/meshy_stranger.json": __vite_glob_0_190, "../../../../content/characters/meshy_sunpriest.json": __vite_glob_0_191, "../../../../content/characters/meshy_synthwaveeel.json": __vite_glob_0_192, "../../../../content/characters/meshy_t350.json": __vite_glob_0_193, "../../../../content/characters/meshy_t350_disco.json": __vite_glob_0_194, "../../../../content/characters/meshy_t350_lifeguard.json": __vite_glob_0_195, "../../../../content/characters/meshy_t350_suit.json": __vite_glob_0_196, "../../../../content/characters/meshy_t350_tourist.json": __vite_glob_0_197, "../../../../content/characters/meshy_t350_tutu.json": __vite_glob_0_198, "../../../../content/characters/meshy_tasmaniandevil.json": __vite_glob_0_199, "../../../../content/characters/meshy_teddy.json": __vite_glob_0_200, "../../../../content/characters/meshy_templar.json": __vite_glob_0_201, "../../../../content/characters/meshy_tesla.json": __vite_glob_0_202, "../../../../content/characters/meshy_thornweaver.json": __vite_glob_0_203, "../../../../content/characters/meshy_timetraveler.json": __vite_glob_0_204, "../../../../content/characters/meshy_toad.json": __vite_glob_0_205, "../../../../content/characters/meshy_toysoldier.json": __vite_glob_0_206, "../../../../content/characters/meshy_trex.json": __vite_glob_0_207, "../../../../content/characters/meshy_ts2wizard.json": __vite_glob_0_208, "../../../../content/characters/meshy_turkeypilgrim.json": __vite_glob_0_209, "../../../../content/characters/meshy_tuxedocat.json": __vite_glob_0_210, "../../../../content/characters/meshy_unclesam.json": __vite_glob_0_211, "../../../../content/characters/meshy_undeadsoldier.json": __vite_glob_0_212, "../../../../content/characters/meshy_unionofficer.json": __vite_glob_0_213, "../../../../content/characters/meshy_usgrunt.json": __vite_glob_0_214, "../../../../content/characters/meshy_vanguard.json": __vite_glob_0_215, "../../../../content/characters/meshy_vcscout.json": __vite_glob_0_216, "../../../../content/characters/meshy_veterancrew.json": __vite_glob_0_217, "../../../../content/characters/meshy_vietnamsoldier.json": __vite_glob_0_218, "../../../../content/characters/meshy_vikingf.json": __vite_glob_0_219, "../../../../content/characters/meshy_vikingm.json": __vite_glob_0_220, "../../../../content/characters/meshy_wackyshark.json": __vite_glob_0_221, "../../../../content/characters/meshy_warthog.json": __vite_glob_0_222, "../../../../content/characters/meshy_washington.json": __vite_glob_0_223, "../../../../content/characters/meshy_whitetiger.json": __vite_glob_0_224, "../../../../content/characters/meshy_windupbot.json": __vite_glob_0_225, "../../../../content/characters/meshy_witch.json": __vite_glob_0_226, "../../../../content/characters/meshy_zencapybara.json": __vite_glob_0_227, "../../../../content/characters/meshy_zombie_groaner.json": __vite_glob_0_228, "../../../../content/characters/meshy_zombie_shambler.json": __vite_glob_0_229, "../../../../content/characters/meshy_zombiesoldier1.json": __vite_glob_0_230, "../../../../content/characters/meshy_zombiesoldier2.json": __vite_glob_0_231, "../../../../content/characters/meshy_zuluwarrior.json": __vite_glob_0_232 });
const RETIRED = new Set(Object.keys(RETIRED_LOOKS));
const CHARACTERS = new Map(
  Object.values(FILES).filter((m) => m.status !== "queued" && m.look).map((m) => [
    m.look,
    {
      look: m.look,
      id: m.id,
      name: m.name,
      group: m.group ?? null,
      branch: m.branch ?? null,
      collection: m.collection ?? null,
      tier: m.tier ?? "core",
      size: m.size ?? "standard",
      blood: m.blood,
      voice: m.voice ?? null,
      nameTheme: m.nameTheme ?? null,
      seesInDark: typeof m.seesInDark === "boolean" ? m.seesInDark : null,
      bio: m.bio ?? "",
      movement: movementOf(m.locomotion),
      variant: m.variant ?? null,
      variantOf: m.variantOf ?? null,
      portrait: m.portrait ?? null,
      npcOnly: !!m.npcOnly,
      playable: /(^|\+)player($|\+)/.test(m.use ?? "player") && !RETIRED.has(m.look),
      body: m.body ?? "male",
      ...m.sortAs ? { sortAs: m.sortAs } : {}
    }
  ])
);
const GROUPS = CHARACTER_GROUPS.map((g) => ({ id: g.id, label: g.label }));
const BRANCHES = CHARACTER_BRANCHES.map((b) => ({ id: b.id, label: b.label }));
const BLOODS = BLOOD_KINDS;
const NAME_THEME_CHOICES = NAME_THEME_INFO;
const ROW_LABELS = { ...Object.fromEntries(GROUPS.map((g) => [g.id, g.label])), ...Object.fromEntries(CHARACTER_COLLECTIONS.map((c) => [c.id, c.label])), [EXPERIMENTAL_SECTION]: "Experimental", mapmaker: "MapMaker only", npc: "NPC only" };
function validationContext() {
  const reserved = /* @__PURE__ */ new Map();
  for (const n of botNames(botNamesText)) reserved.set(n.toLowerCase(), "a bot's name (botNames.ts)");
  for (const r of npcs.roles) if (r.label) reserved.set(r.label.toLowerCase(), "an NPC role's name (content/npcs.json)");
  return {
    characters: new Map([...CHARACTERS].map(([k, c]) => [k, c])),
    groups: GROUPS.map((g) => g.id),
    branches: Object.fromEntries(CHARACTER_BRANCHES.map((b) => [b.id, b.group])),
    bloods: BLOODS,
    nameThemes: NAME_THEME_CHOICES.map((t) => t.id),
    reserved,
    rows: [...GROUPS.map((g) => g.id), ...CHARACTER_COLLECTIONS.map((c) => c.id), EXPERIMENTAL_SECTION]
  };
}
function finals(edits) {
  return new Map([...CHARACTERS].map(([k, c]) => [k, { ...editedInfo(c, edits[k]), look: k }]));
}
function rowsView(edits, rows) {
  const f = finals(edits);
  const roster = [...f.values()].filter((c) => rowOf(c)).map((c) => ({ id: c.look, name: c.name, group: rowOf(c), ...CHARACTERS.get(c.look).sortAs ? { sortAs: CHARACTERS.get(c.look).sortAs } : {} }));
  const out = characterSections(roster).map((s) => ({ id: s.id, label: ROW_LABELS[s.id] ?? s.label, looks: ordered(s.id, s.looks.map((l) => l.id), rows), sortable: true }));
  const byName = (a, b) => f.get(a).name.localeCompare(f.get(b).name);
  const mapmaker = [...f.values()].filter((c) => !c.removed && c.npcOnly && !c.variantOf).map((c) => c.look).sort(byName);
  const npc = [...f.values()].filter((c) => !c.removed && !c.playable).map((c) => c.look).sort(byName);
  if (mapmaker.length) out.push({ id: "mapmaker", label: ROW_LABELS.mapmaker, looks: mapmaker, sortable: false });
  if (npc.length) out.push({ id: "npc", label: ROW_LABELS.npc, looks: npc, sortable: false });
  const removed = [...f.values()].filter((c) => c.removed && !c.variantOf).map((c) => c.look).sort(byName);
  if (removed.length) out.push({ id: "removed", label: "Marked for removal", looks: removed, sortable: false });
  return out;
}
function ordered(sec, looks, rows) {
  const want = rows[sec];
  if (!want) return looks;
  return [...want.filter((l) => looks.includes(l)), ...looks.filter((l) => !want.includes(l))];
}
function variantsOf(edits, look2) {
  return [...finals(edits).values()].filter((c) => c.variantOf === look2).sort((a, b) => (a.variant ?? "").localeCompare(b.variant ?? "")).map((c) => c.look);
}
function cleanRows(edits, rows) {
  const view = rowsView(edits, rows);
  return Object.fromEntries(Object.keys(rows).flatMap((sec) => {
    const r = view.find((v) => v.id === sec && v.sortable);
    return r ? [[sec, r.looks]] : [];
  }));
}
function withWas(c, e) {
  const was = {};
  for (const k of ["name", "group", "branch", "size", "blood", "voice", "nameTheme", "seesInDark", "bio", "movement", "variant", "variantOf", "portrait"]) if (e[k] !== void 0) was[k] = c[k] ?? null;
  const { was: _old, ...rest } = e;
  return Object.keys(was).length ? { ...rest, was } : rest;
}
function changeSet(edits, rows, created = (/* @__PURE__ */ new Date()).toISOString()) {
  const withPrev = {};
  for (const [k, e] of Object.entries(edits)) if (CHARACTERS.has(k) && !isEmptyEdit(e)) withPrev[k] = withWas(CHARACTERS.get(k), e);
  const set = buildChangeSet(withPrev, { created, from: "Character Manager (?mode=characters&view=manage)", rows: cleanRows(edits, rows) });
  return { set, ...validateChangeSet(set, validationContext()) };
}
function tidy(c, e) {
  const out = {};
  if (e.name !== void 0 && e.name.trim() !== c.name) out.name = e.name;
  if (e.group !== void 0 && e.group !== c.group) out.group = e.group;
  const group2 = out.group ?? c.group;
  if (group2 === "soldiers" && e.branch !== void 0 && e.branch !== c.branch) out.branch = e.branch;
  if (e.size !== void 0 && e.size !== c.size) out.size = e.size;
  if (e.blood !== void 0 && e.blood !== c.blood) out.blood = e.blood;
  if (e.voice !== void 0 && (e.voice === "auto" ? null : e.voice) !== c.voice) out.voice = e.voice;
  if (e.nameTheme !== void 0 && (e.nameTheme === "auto" ? null : e.nameTheme) !== c.nameTheme) out.nameTheme = e.nameTheme;
  if (e.seesInDark !== void 0 && (e.seesInDark === "auto" ? null : e.seesInDark === "yes") !== c.seesInDark) out.seesInDark = e.seesInDark;
  if (e.bio !== void 0 && e.bio.trim() && e.bio.trim().replace(/\s+/g, " ") !== c.bio) out.bio = e.bio;
  if (e.movement !== void 0 && e.movement !== c.movement) out.movement = e.movement;
  if (e.variant !== void 0 && (e.variant?.trim() || null) !== c.variant) out.variant = e.variant?.trim() ? e.variant : null;
  if (e.variantOf !== void 0 && (e.variantOf || null) !== c.variantOf) out.variantOf = e.variantOf || null;
  if (e.portrait !== void 0 && !samePortrait(e.portrait, c.portrait)) out.portrait = e.portrait ? tidyPortrait(e.portrait) : null;
  if (e.remove) out.remove = e.remove;
  if (e.note?.trim()) out.note = e.note;
  return isEmptyEdit(out) ? void 0 : out;
}
function loadState(storage = safeStorage()) {
  try {
    const v = JSON.parse(storage?.getItem(STORAGE_KEY) ?? "null");
    const edits = Object.fromEntries(Object.entries(v?.edits ?? {}).filter(([k, e]) => CHARACTERS.has(k) && e && typeof e === "object"));
    const rows = Object.fromEntries(Object.entries(v?.rows ?? {}).filter(([, l]) => Array.isArray(l)));
    return { edits, rows };
  } catch {
    return { edits: {}, rows: {} };
  }
}
function saveState(s, storage = safeStorage()) {
  try {
    if (Object.keys(s.edits).length || Object.keys(s.rows).length) storage?.setItem(STORAGE_KEY, JSON.stringify(s));
    else storage?.removeItem(STORAGE_KEY);
  } catch {
  }
}
function safeStorage() {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}
const CSS = `
:root { --cm-bg: #111417; --cm-surface: #1a1e22; --cm-line: #2b3137; --cm-ink: #e8ecef; --cm-ink2: #aab3bb; --cm-muted: #78828b; --cm-accent: #e0a040; --cm-bad: #ff7a6a; --cm-ok: #7ad08a; }
html, body { overflow: hidden !important; background: var(--cm-bg) !important; }
#cm-root { position: fixed; inset: 0; display: grid; grid-template-columns: minmax(0, 1fr) 420px; grid-template-rows: auto minmax(0, 1fr); color: var(--cm-ink); font: 14px/1.4 Barlow, system-ui, sans-serif; z-index: 50; pointer-events: none; }
#cm-root * { box-sizing: border-box; }
#cm-root > * { pointer-events: auto; }
#cm-root header { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; padding: 10px 16px; background: rgba(17, 20, 23, 0.97); border-bottom: 1px solid var(--cm-line); }
#cm-root h1 { margin: 0 8px 0 0; font: italic 700 20px 'Chakra Petch', sans-serif; }
#cm-root header .grow { flex: 1; }
#cm-root input, #cm-root select, #cm-root textarea { background: var(--cm-surface); color: var(--cm-ink); border: 1px solid var(--cm-line); border-radius: 6px; padding: 5px 8px; font: inherit; }
.cm-btn { background: #242a30; color: var(--cm-ink); border: 1px solid var(--cm-line); border-radius: 6px; padding: 6px 12px; font: 600 13px Barlow, sans-serif; cursor: pointer; }
.cm-btn:disabled { opacity: 0.45; cursor: default; }
.cm-primary { background: #3a5a2a; border-color: #4f7a3a; }
.cm-danger { background: #5a2a2a; border-color: #7a3a3a; }
.cm-filters button[aria-pressed=true] { background: #2a3540; }
#cm-list { overflow: auto; padding: 8px 16px 40px; background: var(--cm-bg); }
#cm-list h2 { margin: 18px 0 6px; font: 600 15px 'Chakra Petch', sans-serif; letter-spacing: 0.04em; text-transform: uppercase; }
#cm-list h2 small { color: var(--cm-muted); font: 500 12px Barlow, sans-serif; text-transform: none; letter-spacing: 0; margin-left: 6px; }
.cm-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; }
.cm-card { position: relative; background: var(--cm-surface); border: 1px solid var(--cm-line); border-radius: 8px; padding: 4px 4px 6px; text-align: center; cursor: pointer; user-select: none; }
.cm-card[aria-selected=true] { outline: 2px solid var(--cm-accent); }
.cm-card.cm-drop-before { box-shadow: -4px 0 0 var(--cm-accent); }
.cm-card.cm-variant { border-style: dashed; background: #161a1d; }
.cm-card.cm-removed { opacity: 0.45; }
.cm-card img, .cm-card .cm-nopic { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 6px; background: #0d1012; }
.cm-card .cm-name { font-size: 12px; line-height: 1.2; margin-top: 4px; overflow-wrap: anywhere; }
.cm-card .cm-sub { font-size: 11px; color: var(--cm-muted); }
.cm-badge { position: absolute; top: 6px; left: 6px; font: 700 10px Barlow, sans-serif; padding: 1px 5px; border-radius: 4px; background: var(--cm-accent); color: #111; }
.cm-badge.removed { background: var(--cm-bad); }
#cm-tabs { display: flex; gap: 4px; padding: 6px 12px 0; border-bottom: 1px solid var(--cm-line); }
#cm-tabs button { background: none; border: 1px solid transparent; border-bottom: 0; border-radius: 6px 6px 0 0; color: var(--cm-ink2); padding: 6px 14px; font: 600 13px Barlow, sans-serif; cursor: pointer; }
#cm-tabs button[aria-selected=true] { background: var(--cm-surface); border-color: var(--cm-line); color: var(--cm-ink); }
#cm-side.cm-on-portrait { grid-template-rows: auto minmax(0, 1fr); }
#cm-side.cm-on-portrait #cm-stage, #cm-side.cm-on-portrait #cm-view, #cm-side.cm-on-portrait #cm-editor { display: none; }
#cm-side:not(.cm-on-portrait) #cm-portrait { display: none; }
#cm-side { display: grid; grid-template-rows: auto 300px auto minmax(0, 1fr); background: #15191d; border-left: 1px solid var(--cm-line); min-height: 0; }
#cm-stage { position: relative; }
#cm-stage .cm-loading { position: absolute; inset: auto 0 8px; text-align: center; color: var(--cm-muted); font-size: 12px; }
#cm-view { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 8px 12px; border-bottom: 1px solid var(--cm-line); }
#cm-editor { overflow: auto; padding: 10px 14px 30px; }
#cm-editor h2 { margin: 0 0 2px; font: 600 17px 'Chakra Petch', sans-serif; }
#cm-editor .cm-bio { color: var(--cm-muted); font-size: 12.5px; margin: 0 0 10px; }
#cm-editor label { display: grid; grid-template-columns: 110px minmax(0, 1fr); gap: 8px; align-items: center; margin: 6px 0; color: var(--cm-ink2); font-size: 13px; }
#cm-editor label small { grid-column: 2; color: var(--cm-muted); font-size: 11.5px; }
#cm-editor .cm-was { grid-column: 2; color: var(--cm-accent); font-size: 11.5px; }
#cm-editor .cm-bar { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0; }
#cm-editor textarea { width: 100%; min-height: 60px; }
.cm-dialog { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.6); display: grid; place-items: center; z-index: 60; }
.cm-dialog > div { width: min(760px, 94vw); max-height: 90vh; overflow: auto; background: var(--cm-surface); border: 1px solid var(--cm-line); border-radius: 10px; padding: 14px 18px; color: var(--cm-ink); font: 14px/1.4 Barlow, system-ui, sans-serif; }
.cm-dialog textarea { width: 100%; min-height: 220px; font: 12px ui-monospace, monospace; background: #0d1012; color: var(--cm-ink); border: 1px solid var(--cm-line); border-radius: 6px; }
.cm-dialog .cm-bad { color: var(--cm-bad); }
.cm-dialog .cm-ok { color: var(--cm-ok); }
@media (max-width: 820px) {
  #cm-root { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto auto minmax(0, 1fr); }
  #cm-side { grid-row: 2; grid-template-rows: auto 220px auto auto; max-height: 62vh; overflow: auto; border-left: 0; border-bottom: 1px solid var(--cm-line); }
  #cm-list { grid-row: 3; }
}
`;
const HOLD = [
  ["", "Empty-handed"],
  ["core.pistol", "Pistol"],
  ["core.rifle", "Rifle"],
  ["core.shotgun", "Shotgun"],
  ["core.sniper", "Sniper"],
  ["core.lmg", "Spin Gun"],
  ["core.launcher", "Launcher"],
  ["core.knife", "Knife"]
];
const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const opt = (v, label, sel) => `<option value="${esc(v)}"${sel ? " selected" : ""}>${esc(label)}</option>`;
async function openCharacterManager(engine, canvas) {
  document.title = "Character Manager · Tile Trigger";
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.append(style);
  document.getElementById("hud")?.style.setProperty("display", "none");
  const root = document.createElement("div");
  root.id = "cm-root";
  root.innerHTML = `
    <header><h1>Characters</h1>
      <span class="cm-filters"><button type="button" class="cm-btn" data-filter="all" aria-pressed="true">All</button> <button type="button" class="cm-btn" data-filter="edited" aria-pressed="false">Edited</button></span>
      <input type="search" id="cm-search" placeholder="Search" aria-label="Search characters">
      <span class="grow"></span>
      <a class="cm-btn" href="?mode=characters" style="text-decoration:none">Viewer</a>
      <button type="button" class="cm-btn" id="cm-reset-all">Reset all</button>
      <button type="button" class="cm-btn cm-primary" id="cm-send">Send changes</button>
    </header>
    <div id="cm-list" role="list"></div>
    <aside id="cm-side"><div id="cm-tabs" role="tablist"><button type="button" role="tab" data-tab="details" aria-selected="true">Details</button><button type="button" role="tab" data-tab="portrait" aria-selected="false">Portrait</button></div><div id="cm-stage"><div class="cm-loading" id="cm-loading"></div></div>
      <div id="cm-view">
        <button type="button" class="cm-btn" id="cm-left" aria-label="Turn left">◀</button>
        <button type="button" class="cm-btn" id="cm-spin" aria-pressed="true">Turning</button>
        <button type="button" class="cm-btn" id="cm-right" aria-label="Turn right">▶</button>
        <select id="cm-hold" aria-label="Weapon held">${HOLD.map(([w, l]) => opt(w, l, w === "core.rifle")).join("")}</select>
      </div>
      <div id="cm-editor"><p class="cm-bio">Pick a character.</p></div>
      <div id="cm-portrait" role="tabpanel"></div>
    </aside>`;
  document.body.append(root);
  const list = root.querySelector("#cm-list");
  const editor = root.querySelector("#cm-editor");
  const stage = root.querySelector("#cm-stage");
  const loading = root.querySelector("#cm-loading");
  const state = loadState();
  let edits = state.edits;
  let rows = state.rows;
  let selected = new URLSearchParams(location.search).get("look");
  if (selected && !CHARACTERS.has(selected)) selected = null;
  let filter = "all";
  let search = "";
  let copied = 0;
  const save = () => saveState({ edits, rows });
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.12, 0.14, 0.16, 1);
  const camera = new ArcRotateCamera("cm-cam", Math.PI / 2, 1.42, 3.8, new Vector3(0, 1, 0), scene);
  camera.minZ = 0.05;
  camera.lowerRadiusLimit = 1.5;
  camera.upperRadiusLimit = 9;
  camera.wheelPrecision = 60;
  camera.attachControl(canvas, true);
  new HemisphericLight("cm-hemi", new Vector3(0.3, 1, 0.4), scene).intensity = 0.95;
  new DirectionalLight("cm-sun", new Vector3(-0.4, -1, 0.6), scene).intensity = 0.7;
  const ground = CreateGround("cm-ground", { width: 40, height: 40 }, scene);
  const gm = new StandardMaterial("cm-groundMat", scene);
  gm.diffuseColor = new Color3(0.26, 0.28, 0.31);
  ground.material = gm;
  const characters = new CharacterLibrary(scene, { atlas: true });
  const models = new ModelLibrary(scene);
  const motion = { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false };
  let shown = null;
  let loadingLook = null;
  let heading = 0;
  let spinning = true;
  let hold = "core.rifle";
  let holdToken = 0;
  let tab = "details";
  let portraitTab = null;
  let portraitLoading = null;
  const place = () => {
    if (tab === "portrait") return void (canvas.style.display = "none");
    const r = stage.getBoundingClientRect();
    Object.assign(canvas.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, zIndex: "51", display: "block" });
    engine.resize();
  };
  window.addEventListener("resize", place);
  place();
  async function holdWeapon() {
    const s = shown;
    if (!s) return;
    const token = ++holdToken;
    if (!hold) return s.animator.hold(null);
    const w = getWeapon(hold);
    const node = await models.instantiate(w.view.model, `cm-held-${token}`);
    if (token !== holdToken || shown !== s) return node?.dispose();
    s.animator.hold(node, w.view.hold);
  }
  async function show(look2) {
    const size2 = finals(edits).get(look2).size;
    if (shown?.look === look2 && shown.size === size2) return;
    if (loadingLook === look2) return;
    loadingLook = look2;
    loading.textContent = `Loading ${CHARACTERS.get(look2).name}…`;
    const ch = await characters.create({ look: look2 }, `cm-${look2}`);
    if (loadingLook !== look2) return ch.dispose();
    loadingLook = null;
    shown?.animator.dispose();
    const { min, max } = ch.root.getHierarchyBoundingVectors(true);
    const scale = BODY_SIZES[size2]?.scale ?? 1;
    ch.root.scaling.scaleInPlace(PLAYER.height * scale * ch.root.scaling.y / Math.max(0.5, max.y - min.y));
    ch.root.position.set(0, 0, 0);
    shown = { look: look2, animator: new CharacterAnimator(scene, ch), size: size2 };
    loading.textContent = "";
    await holdWeapon();
  }
  root.querySelector("#cm-view").addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.id === "cm-left") heading -= Math.PI / 4;
    else if (b.id === "cm-right") heading += Math.PI / 4;
    else if (b.id === "cm-spin") {
      spinning = !spinning;
      b.setAttribute("aria-pressed", String(spinning));
      b.textContent = spinning ? "Turning" : "Still";
    }
  });
  root.querySelector("#cm-hold").addEventListener("change", (ev) => {
    hold = ev.target.value;
    void holdWeapon();
  });
  let last = performance.now();
  engine.runRenderLoop(() => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1e3);
    last = now;
    if (spinning) heading += dt * 0.6;
    if (tab === "portrait") return;
    if (shown) {
      shown.animator.ch.root.rotation.y = heading;
      shown.animator.update(dt, motion);
    }
    scene.render();
  });
  const portrait2 = (look2) => {
    const f = SHIPPED_PORTRAITS[look2];
    return f ? `<img src="${"/"}portraits/${f}" alt="" loading="lazy" draggable="false">` : '<div class="cm-nopic"></div>';
  };
  function card(look2, sortable, variant2 = false) {
    const f = finals(edits).get(look2);
    const c = CHARACTERS.get(look2);
    const edited = !!edits[look2];
    const badge = f.removed ? '<span class="cm-badge removed">Removed</span>' : edited ? '<span class="cm-badge edited">Edited</span>' : "";
    const sub = variant2 ? `variant: ${esc(f.variant ?? "")}` : f.removed ? `plays ${esc(CHARACTERS.get(f.removed)?.name ?? "")}` : [f.size !== "standard" ? BODY_SIZES[f.size].label : "", f.movement !== "walker" ? f.movement : ""].filter(Boolean).join(" · ");
    return `<div class="cm-card${variant2 ? " cm-variant" : ""}${f.removed ? " cm-removed" : ""}" role="listitem" data-look="${look2}"${sortable && !variant2 ? ' draggable="true"' : ""} aria-selected="${look2 === selected}" title="${esc(c.name)} (${look2})">${badge}${portrait2(look2)}<div class="cm-name">${esc(f.name)}</div><div class="cm-sub">${sub}</div></div>`;
  }
  function renderList() {
    const n = Object.keys(edits).length + Object.keys(rows).length;
    const send = root.querySelector("#cm-send");
    send.textContent = n ? `Send changes (${n})` : "Send changes";
    send.disabled = !n;
    const q = search.trim().toLowerCase();
    const f = finals(edits);
    const keep = (look2) => (filter === "all" || !!edits[look2] || variantsOf(edits, look2).some((v) => !!edits[v])) && (!q || f.get(look2).name.toLowerCase().includes(q) || look2.includes(q));
    const html = rowsView(edits, rows).map((r) => {
      const looks = r.looks.filter(keep);
      if (!looks.length) return "";
      const cards = looks.map((l) => card(l, r.sortable && filter === "all" && !q) + variantsOf(edits, l).map((v) => card(v, false, true)).join("")).join("");
      return `<section data-row="${r.id}"><h2>${esc(r.label)}<small>${r.looks.length}${rows[r.id] ? " · your order" : ""}</small></h2><div class="cm-row" data-row="${r.id}">${cards}</div></section>`;
    }).join("");
    list.innerHTML = html || '<p style="color:var(--cm-muted)">Nothing matches.</p>';
  }
  list.addEventListener("click", (ev) => {
    const c = ev.target.closest(".cm-card[data-look]");
    if (c) select(c.dataset.look);
  });
  let dragging = null;
  list.addEventListener("dragstart", (ev) => {
    const c = ev.target.closest(".cm-card[draggable=true]");
    if (!c) return;
    dragging = c.dataset.look;
    ev.dataTransfer?.setData("text/plain", dragging);
    if (ev.dataTransfer) ev.dataTransfer.effectAllowed = "move";
  });
  const rowOfCard = (el) => el?.closest(".cm-row")?.dataset.row ?? null;
  list.addEventListener("dragover", (ev) => {
    if (!dragging) return;
    const over = ev.target.closest(".cm-card[draggable=true]");
    const from = list.querySelector(`.cm-card[data-look="${dragging}"]`);
    if (!over || rowOfCard(over) !== rowOfCard(from)) return;
    ev.preventDefault();
    for (const x of list.querySelectorAll(".cm-drop-before")) x.classList.remove("cm-drop-before");
    over.classList.add("cm-drop-before");
  });
  list.addEventListener("drop", (ev) => {
    const over = ev.target.closest(".cm-card[draggable=true]");
    const look2 = dragging ?? ev.dataTransfer?.getData("text/plain") ?? null;
    dragging = null;
    if (!over || !look2) return;
    ev.preventDefault();
    const sec = rowOfCard(over);
    if (!sec || rowOfCard(list.querySelector(`.cm-card[data-look="${look2}"]`)) !== sec) return;
    moveInRow(sec, look2, over.dataset.look);
  });
  list.addEventListener("dragend", () => {
    dragging = null;
    for (const x of list.querySelectorAll(".cm-drop-before")) x.classList.remove("cm-drop-before");
  });
  function moveInRow(sec, look2, before, step = 0) {
    const r = rowsView(edits, rows).find((v) => v.id === sec && v.sortable);
    if (!r) return;
    const order2 = r.looks.filter((l) => l !== look2);
    let at = before ? order2.indexOf(before) : r.looks.indexOf(look2) + step;
    if (before === look2) at = r.looks.indexOf(look2);
    at = Math.max(0, Math.min(order2.length, at));
    order2.splice(at, 0, look2);
    if (order2.join() === r.looks.join()) return;
    rows = { ...rows, [sec]: order2 };
    save();
    renderList();
    drawEditor();
  }
  function change(look2, f, redraw = true) {
    const next = tidy(CHARACTERS.get(look2), f({ ...edits[look2] ?? {} }));
    const out = { ...edits };
    if (next) out[look2] = next;
    else delete out[look2];
    const was = JSON.stringify(edits[look2] ?? null);
    edits = out;
    save();
    if (redraw || !!edits[look2] !== (was !== "null")) renderList();
    if (!redraw) return;
    drawEditor();
    void show(look2);
  }
  function select(look2) {
    selected = look2;
    const q = new URLSearchParams(location.search);
    q.set("look", look2);
    history.replaceState(null, "", `?${q}`);
    for (const c of list.querySelectorAll(".cm-card")) c.setAttribute("aria-selected", String(c.dataset.look === look2));
    drawEditor();
    if (tab === "portrait") portraitTab?.show(look2);
    else void show(look2);
  }
  const inGameFraming = (look2) => CHARACTERS.get(look2)?.portrait ?? null;
  const pageFraming = (look2) => edits[look2]?.portrait !== void 0 ? edits[look2].portrait : inGameFraming(look2);
  async function openTab(next) {
    tab = next;
    const side = root.querySelector("#cm-side");
    side.classList.toggle("cm-on-portrait", next === "portrait");
    for (const b of root.querySelectorAll("#cm-tabs button")) b.setAttribute("aria-selected", String(b.dataset.tab === next));
    const q = new URLSearchParams(location.search);
    if (next === "portrait") q.set("tab", "portrait");
    else q.delete("tab");
    history.replaceState(null, "", `?${q}`);
    if (next === "details") {
      portraitTab?.close();
      place();
      drawEditor();
      if (selected) void show(selected);
      return;
    }
    place();
    portraitLoading ??= __vitePreload(() => import("./characterPortraitTab-Df02oLkx.js"), true ? __vite__mapDeps([0,1,2,3,4,5]) : void 0).then(
      (m) => m.mountPortraitTab(engine, root.querySelector("#cm-portrait"), {
        framing: pageFraming,
        inGame: inGameFraming,
        name: (look2) => finals(edits).get(look2)?.name ?? look2,
        change: (look2, framing) => change(look2, (e) => ({ ...e, portrait: framing }), false)
      })
    );
    portraitTab = await portraitLoading;
    if (tab === "portrait" && selected) portraitTab.show(selected);
  }
  root.querySelector("#cm-tabs").addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-tab]");
    if (b) void openTab(b.dataset.tab);
  });
  function drawEditor() {
    if (!selected) return;
    const look2 = selected;
    const c = CHARACTERS.get(look2);
    const all = finals(edits);
    const f = all.get(look2);
    const e = edits[look2] ?? {};
    const was = (k, shownAs) => e[k] !== void 0 ? `<span class="cm-was">In the game: ${esc(shownAs ?? String(c[k] ?? "none"))}</span>` : "";
    const row = rowsView(edits, rows).find((r) => r.looks.includes(look2));
    const at = row?.looks.indexOf(look2) ?? -1;
    const bases = [...all.values()].filter((x) => x.look !== look2 && !x.removed && !x.variantOf && x.playable && !x.npcOnly && x.group === f.group && (x.collection ?? null) === (f.collection ?? null) && x.tier === f.tier).sort((a, b) => a.name.localeCompare(b.name));
    const replacements = [...all.values()].filter((x) => x.look !== look2 && !x.removed && !x.variantOf && x.playable && !x.npcOnly).sort((a, b) => a.name.localeCompare(b.name));
    const kids = variantsOf(edits, look2);
    editor.innerHTML = `
      <h2>${esc(f.name)}${f.removed ? ' <small style="color:var(--cm-bad)">marked for removal</small>' : ""}</h2>
      <p class="cm-bio">${esc(c.bio)} <span style="color:#5a646d">${look2} · ${c.id}.json</span></p>
      <label>Name <input id="cm-name" maxlength="${TEXT_LIMITS.name}" value="${esc(e.name ?? c.name)}">${was("name")}</label>
      <label>Row <select id="cm-group">${GROUPS.map((g) => opt(g.id, g.label, g.id === f.group)).join("")}</select>${was("group", ROW_LABELS[c.group ?? ""] ?? String(c.group))}${c.collection ? `<small>Listed in ${esc(ROW_LABELS[c.collection] ?? c.collection)}${c.tier === "experimental" ? " (experimental)" : ""}</small>` : c.tier === "experimental" ? "<small>Listed under Experimental</small>" : ""}</label>
      ${f.group === "soldiers" ? `<label>Branch <select id="cm-branch">${f.branch ? "" : opt("", "Pick one", true)}${BRANCHES.map((b) => opt(b.id, b.label, b.id === f.branch)).join("")}</select>${was("branch")}</label>` : ""}
      ${row?.sortable ? `<label>Order <span class="cm-bar" style="margin:0"><button type="button" class="cm-btn" id="cm-earlier"${at <= 0 ? " disabled" : ""}>◀ Earlier</button><button type="button" class="cm-btn" id="cm-later"${at >= row.looks.length - 1 ? " disabled" : ""}>Later ▶</button><span style="align-self:center">${at + 1} of ${row.looks.length}</span></span><small>Or drag its card within the row.</small></label>` : ""}
      <label>Size <select id="cm-size">${SIZES.map((s) => opt(s, s[0].toUpperCase() + s.slice(1), s === f.size)).join("")}</select>${was("size")}</label>
      <label>Blood <select id="cm-blood">${BLOODS.map((b) => opt(b, b[0].toUpperCase() + b.slice(1), b === f.blood)).join("")}</select>${was("blood")}</label>
      <label>Voice <select id="cm-voice">${VOICES.map((v) => opt(v, VOICE_LABELS[v] ?? v, v === (f.voice ?? "auto"))).join("")}</select>${was("voice", VOICE_LABELS[c.voice ?? "auto"])}<small>Kept for the character voices to come: nothing speaks yet.</small></label>
      <label>Bot names <select id="cm-name-theme">${opt("auto", "By its row", !f.nameTheme)}${NAME_THEME_CHOICES.map((t) => opt(t.id, t.label, t.id === f.nameTheme)).join("")}</select>${was("nameTheme", NAME_THEME_CHOICES.find((t) => t.id === c.nameTheme)?.label ?? "by its row")}<small>What kind of creature its bots are named as.</small></label>
      <label>Sees in the dark <select id="cm-sees-dark">${opt("auto", `By its type (${seesInDarkByTheme({ nameTheme: f.nameTheme ?? void 0, group: f.group ?? void 0 }) ? "yes" : "no"})`, f.seesInDark === null || f.seesInDark === void 0)}${opt("yes", "Yes", f.seesInDark === true)}${opt("no", "No", f.seesInDark === false)}</select>${was("seesInDark", c.seesInDark === null ? "by its type" : c.seesInDark ? "yes" : "no")}<small>Night sight when the day cycle brings the dark (machines, futuristic, night eyes). By its type: robots, aliens and cats.</small></label>
      <label>Bio <textarea id="cm-bio" maxlength="${TEXT_LIMITS.bio}">${esc(f.bio)}</textarea>${was("bio")}<small>Character Select's line about it.</small></label>
      <label>Movement <select id="cm-movement">${MOVEMENTS.map((m) => opt(m, MOVEMENT_LABELS[m], m === f.movement)).join("")}</select>${was("movement")}</label>
      <label>Variant of <select id="cm-variant-of">${opt("", "(a character of its own)", !f.variantOf)}${bases.map((b) => opt(b.look, b.name, b.look === f.variantOf)).join("")}${f.variantOf && !bases.some((b) => b.look === f.variantOf) ? opt(f.variantOf, all.get(f.variantOf)?.name ?? f.variantOf, true) : ""}</select>${was("variantOf")}</label>
      <label>Variant label <input id="cm-variant" maxlength="${TEXT_LIMITS.variant}" value="${esc(f.variant ?? "")}" placeholder="${f.variantOf || kids.length ? "needed" : "only with variants"}">${was("variant")}${kids.length ? `<small>Its variants: ${kids.map((k) => esc(all.get(k).name)).join(", ")}</small>` : ""}</label>
      <label>Note <textarea id="cm-note" maxlength="${TEXT_LIMITS.note}" placeholder="For the team: what to change, what's wrong">${esc(e.note ?? "")}</textarea></label>
      <div class="cm-bar">
        ${f.removed ? `<button type="button" class="cm-btn" id="cm-unremove">Keep it (undo removal)</button><span style="align-self:center">Plays: ${esc(all.get(f.removed)?.name ?? f.removed)}</span>` : `<select id="cm-replacement" aria-label="Who plays instead">${opt("", "Remove: who plays instead?", true)}${replacements.map((r) => opt(r.look, r.name, false)).join("")}</select><button type="button" class="cm-btn cm-danger" id="cm-remove" disabled>Mark for removal</button>`}
        <button type="button" class="cm-btn" id="cm-reset"${edits[look2] ? "" : " disabled"}>Reset</button>
      </div>`;
  }
  editor.addEventListener("change", (ev) => {
    const t = ev.target;
    const look2 = selected;
    if (!look2) return;
    const v = t.value;
    if (t.id === "cm-name") change(look2, (e) => ({ ...e, name: v }));
    else if (t.id === "cm-group") {
      for (const k of [look2, ...variantsOf(edits, look2)]) change(k, (e) => ({ ...e, group: v, ...v === "soldiers" ? {} : { branch: null } }));
    } else if (t.id === "cm-branch") change(look2, (e) => ({ ...e, branch: v || null }));
    else if (t.id === "cm-size") change(look2, (e) => ({ ...e, size: v }));
    else if (t.id === "cm-blood") change(look2, (e) => ({ ...e, blood: v }));
    else if (t.id === "cm-voice") change(look2, (e) => ({ ...e, voice: v }));
    else if (t.id === "cm-name-theme") change(look2, (e) => ({ ...e, nameTheme: v }));
    else if (t.id === "cm-sees-dark") change(look2, (e) => ({ ...e, seesInDark: v }));
    else if (t.id === "cm-bio") change(look2, (e) => ({ ...e, bio: v }));
    else if (t.id === "cm-movement") change(look2, (e) => ({ ...e, movement: v }));
    else if (t.id === "cm-variant-of") {
      change(look2, (e) => ({ ...e, variantOf: v || null, ...v && !finals(edits).get(look2).variant ? { variant: "Variant" } : {} }));
      if (v && !finals(edits).get(v).variant) change(v, (e) => ({ ...e, variant: "Classic" }));
    } else if (t.id === "cm-variant") change(look2, (e) => ({ ...e, variant: v.trim() ? v : null }));
    else if (t.id === "cm-note") change(look2, (e) => ({ ...e, note: v }));
    else if (t.id === "cm-replacement") editor.querySelector("#cm-remove").disabled = !v;
  });
  editor.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    const look2 = selected;
    if (!b || !look2) return;
    if (b.id === "cm-remove") {
      const rep = editor.querySelector("#cm-replacement").value;
      if (rep) change(look2, (e) => ({ ...e, remove: { replacement: rep } }));
    } else if (b.id === "cm-unremove") change(look2, ({ remove: _r, ...e }) => e);
    else if (b.id === "cm-reset") change(look2, () => ({}));
    else if (b.id === "cm-earlier" || b.id === "cm-later") {
      const row = rowsView(edits, rows).find((r) => r.looks.includes(look2));
      if (row) moveInRow(row.id, look2, null, b.id === "cm-earlier" ? -1 : 1);
    }
  });
  root.querySelector("header").addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.filter) {
      filter = b.dataset.filter;
      for (const x of root.querySelectorAll("[data-filter]")) x.setAttribute("aria-pressed", String(x === b));
      renderList();
    } else if (b.id === "cm-reset-all") {
      if (!Object.keys(edits).length && !Object.keys(rows).length) return;
      if (!confirm("Put every character back as it is in the game?")) return;
      edits = {};
      rows = {};
      save();
      renderList();
      drawEditor();
    } else if (b.id === "cm-send") {
      portraitTab?.flush();
      openSend();
    }
  });
  root.querySelector("#cm-search").addEventListener("input", (ev) => {
    search = ev.target.value;
    renderList();
  });
  function openSend() {
    const { set, problems, warnings } = changeSet(edits, rows);
    const json = `${JSON.stringify(set, null, 2)}
`;
    const name2 = (look2) => esc(CHARACTERS.get(look2)?.name ?? look2);
    const lines = Object.entries(set.characters).map(([look2, e]) => {
      const parts = [];
      if (e.remove) parts.push(`removed (plays ${CHARACTERS.get(e.remove.replacement)?.name ?? e.remove.replacement})`);
      if (e.name !== void 0) parts.push(`renamed "${e.name.trim()}"`);
      if (e.group !== void 0) parts.push(`row ${ROW_LABELS[e.group] ?? e.group}`);
      if (e.branch) parts.push(`branch ${e.branch}`);
      for (const k of ["size", "blood", "voice", "movement"]) if (e[k] !== void 0) parts.push(`${k} ${e[k]}`);
      if (e.nameTheme !== void 0) parts.push(`bot names ${e.nameTheme}`);
      if (e.seesInDark !== void 0) parts.push(`sees in the dark ${e.seesInDark === "auto" ? "by its type" : e.seesInDark}`);
      if (e.bio !== void 0) parts.push("a new bio");
      if (e.variantOf !== void 0) parts.push(e.variantOf ? `a variant of ${CHARACTERS.get(e.variantOf)?.name ?? e.variantOf}` : "its own character");
      if (e.variant !== void 0) parts.push(e.variant ? `variant label "${e.variant}"` : "no variant label");
      if (e.portrait !== void 0) parts.push(e.portrait ? `a portrait framing (${e.portrait.pose === "clip" ? `${e.portrait.clip} at ${e.portrait.time} s` : e.portrait.pose})` : "portrait back to automatic framing");
      if (e.note) parts.push("a note");
      return `<li><strong>${name2(look2)}</strong>: ${esc(parts.join(", "))}</li>`;
    });
    for (const sec of Object.keys(set.rows ?? {})) lines.push(`<li><strong>${esc(ROW_LABELS[sec] ?? sec)}</strong>: a new order</li>`);
    const box = document.createElement("div");
    box.className = "cm-dialog";
    box.id = "cm-send-dialog";
    box.innerHTML = `<div role="dialog" aria-label="Send changes">
      <div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">Send changes</h2><button type="button" class="cm-btn" id="cm-send-close">Close</button></div>
      <p>${lines.length} changed:</p><ul>${lines.join("")}</ul>
      ${problems.length ? `<p class="cm-bad">Fix these first (the repo would refuse the file):</p><ul>${problems.map((p) => `<li class="cm-bad">${esc(p)}</li>`).join("")}</ul>` : ""}
      ${warnings.length ? `<ul>${warnings.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
      <h3>How it reaches the game</h3><ol>
        <li>Download the file (put it in your Google Drive) or Copy it (paste it to a session in chat).</li>
        <li>The session runs <code>node tools/content/apply-character-edits.mjs &lt;file&gt;</code>: it checks the file, writes it into the character data (and, for a removal, takes the character's files away; saved picks play who you named) and rebuilds the character tables.</li>
        <li>The session checks and lands it like any change. Until then the game is unchanged; your edits stay here.</li></ol>
      <p><button type="button" class="cm-btn cm-primary" id="cm-download"${problems.length ? " disabled" : ""}>Download</button> <button type="button" class="cm-btn" id="cm-copy"${problems.length ? " disabled" : ""}>Copy</button> <span class="cm-ok" id="cm-copied" role="status"></span></p>
      <textarea id="cm-json" readonly spellcheck="false" aria-label="The change set">${esc(json)}</textarea></div>`;
    document.body.append(box);
    const status = box.querySelector("#cm-copied");
    box.addEventListener("click", async (ev) => {
      const t = ev.target.closest("button");
      if (ev.target === box || t?.id === "cm-send-close") return box.remove();
      if (t?.id === "cm-download") {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
        a.download = `character-edits-${set.created.slice(0, 16).replace(/[:T]/g, "-")}.json`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1e3);
        status.textContent = "Downloaded.";
      } else if (t?.id === "cm-copy") {
        let ok = false;
        try {
          await navigator.clipboard.writeText(json);
          ok = true;
        } catch {
          box.querySelector("#cm-json").select();
          ok = document.execCommand("copy");
        }
        copied++;
        status.textContent = ok ? "Copied: paste it to a session." : "Select the text below and copy it.";
      }
    });
  }
  window.__characterManager = {
    edits: () => structuredClone(edits),
    rows: () => structuredClone(rows),
    changeSet: () => changeSet(edits, rows, "test"),
    /** The look drawn in the 3D view, once loaded (null while loading). */
    shown: () => loadingLook ? null : shown?.look ?? null,
    holding: () => !!shown?.animator && hold !== "",
    select,
    copied: () => copied,
    tab: () => tab,
    openTab
  };
  renderList();
  select(selected ?? rowsView(edits, rows)[0].looks[0]);
  if (new URLSearchParams(location.search).get("tab") === "portrait") void openTab("portrait");
  list.querySelector(`.cm-card[data-look="${selected}"]`)?.scrollIntoView({ block: "center" });
}
export {
  openCharacterManager
};
