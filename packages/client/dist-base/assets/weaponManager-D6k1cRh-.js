import { ao as THROWABLE_DEFS, c2 as CHARACTER_LOADOUTS, c3 as pickableLooks, aW as WEAPON_SET_IDS, aX as WEAPON_SET_DEFS, bg as activeSoundOf, bf as activeSoundUse, am as THROWABLES, an as WEAPON_CATEGORIES, c4 as soundManifest, c5 as DEFAULT_RULES, C as CORE_LOOKS, bu as weaponIcon, c6 as throwableIcon, c7 as WEAPON_CATEGORY_LABELS, aH as TICK_RATE, c8 as AudioSystem } from "./index-C8O3weNP.js";
import { f as fmt, S as SERIES, b as barsSection, r as recoilSection, c as conesSection, l as lineSection, e as drawCharts } from "./weaponCompare-C9CIgbW5.js";
import { _ as __vite_glob_0_81, a as __vite_glob_0_80, b as __vite_glob_0_79, c as __vite_glob_0_78, d as __vite_glob_0_77, e as __vite_glob_0_76, f as __vite_glob_0_75, g as __vite_glob_0_74, h as __vite_glob_0_73, i as __vite_glob_0_72, j as __vite_glob_0_71, k as __vite_glob_0_70, l as __vite_glob_0_69, m as __vite_glob_0_68, n as __vite_glob_0_67, o as __vite_glob_0_66, p as __vite_glob_0_65, q as __vite_glob_0_64, r as __vite_glob_0_63, s as __vite_glob_0_62, t as __vite_glob_0_61, u as __vite_glob_0_60, v as __vite_glob_0_59, w as __vite_glob_0_58, x as __vite_glob_0_57, y as __vite_glob_0_56, z as __vite_glob_0_55, A as __vite_glob_0_54, B as __vite_glob_0_53, C as __vite_glob_0_52, D as __vite_glob_0_51, E as __vite_glob_0_50, F as __vite_glob_0_49, G as __vite_glob_0_48, H as __vite_glob_0_47, I as __vite_glob_0_46, J as __vite_glob_0_45, K as __vite_glob_0_44, L as __vite_glob_0_43, M as __vite_glob_0_42, N as __vite_glob_0_41, O as __vite_glob_0_40, P as __vite_glob_0_39, Q as __vite_glob_0_38, R as __vite_glob_0_37, S as __vite_glob_0_36, T as __vite_glob_0_35, U as __vite_glob_0_34, V as __vite_glob_0_33, W as __vite_glob_0_32, X as __vite_glob_0_31, Y as __vite_glob_0_30, Z as __vite_glob_0_29, $ as __vite_glob_0_28, a0 as __vite_glob_0_27, a1 as __vite_glob_0_26, a2 as __vite_glob_0_25, a3 as __vite_glob_0_24, a4 as __vite_glob_0_23, a5 as __vite_glob_0_22, a6 as __vite_glob_0_21, a7 as __vite_glob_0_20, a8 as __vite_glob_0_19, a9 as __vite_glob_0_18, aa as __vite_glob_0_17, ab as __vite_glob_0_16, ac as __vite_glob_0_15, ad as __vite_glob_0_14, ae as __vite_glob_0_13, af as __vite_glob_0_12, ag as __vite_glob_0_11, ah as __vite_glob_0_10, ai as __vite_glob_0_9, aj as __vite_glob_0_8, ak as __vite_glob_0_7, al as __vite_glob_0_6, am as __vite_glob_0_5, an as __vite_glob_0_4, ao as __vite_glob_0_3, ap as __vite_glob_0_2, aq as __vite_glob_0_1, ar as __vite_glob_0_0 } from "./zulu_shield-BnmU57iT.js";
import { C as CORE_WEAPONS } from "./weaponTable-BN90-wto.js";
import { F as FAMILY_DEFAULTS, g as gunplayOf } from "./gunplay-Bd7fzsnJ.js";
import { C as CORE_ITEMS } from "./items-zjTK-y8B.js";
import { a as firingOf } from "./fireModes-B6e4mGa_.js";
import "./babylon-ovio-Tqh.js";
import "./vendor-BdnktCrm.js";
import "./kitProps-Dq_L4wNd.js";
const CHANGE_SET_FORMAT = "tiletrigger.weapon-edits";
const CHANGE_SET_VERSION = 1;
const TEXT_LIMITS = { name: 40, description: 300, note: 1e3 };
const SOUND_SLOTS = ["fire", "alt", "reload", "explosion", "impact", "active"];
const OPTIONAL_SOUND_SLOTS = ["explosion", "impact", "active"];
const NO_SOUND = "none";
const THROWABLE_SOUND_SLOTS = ["explosion", "active"];
const THROWABLE_EDIT_KEYS = ["sounds", "note", "was"];
const LOADOUT_MAX = 4;
const EDIT_KEYS = ["name", "hidden", "category", "description", "sounds", "sets", "stats", "note", "was"];
const STAT_FIELDS = [
  { path: "damage", label: "Damage", unit: "a hit", min: 0, max: 1e3, when: () => true },
  { path: "pellets", label: "Pellets", unit: "a shot", min: 1, max: 32, int: true, when: (w) => w.pellets > 1 },
  { path: "fireIntervalTicks", label: "Fire interval", unit: "ticks", min: 1, max: 240, int: true, when: () => true },
  { path: "magazine", label: "Magazine", unit: "rounds", min: 1, max: 500, int: true, when: (w) => w.magazine > 0 },
  { path: "reserveMax", label: "Reserve", unit: "rounds", min: 0, max: 2e3, int: true, when: (w) => w.magazine > 0 },
  { path: "reloadTicks", label: "Reload", unit: "ticks", min: 0, max: 600, int: true, when: (w) => w.magazine > 0 && !w.reloadType },
  { path: "reload.tactical", label: "Reload (rounds left)", unit: "ticks", min: 1, max: 600, int: true, when: (w) => w.reloadType === "magazine" },
  { path: "reload.empty", label: "Reload (empty)", unit: "ticks", min: 1, max: 600, int: true, when: (w) => w.reloadType === "magazine" },
  { path: "reload.start", label: "Reload start", unit: "ticks", min: 0, max: 300, int: true, when: (w) => w.reloadType === "shell" },
  { path: "reload.each", label: "Reload a shell", unit: "ticks", min: 1, max: 300, int: true, when: (w) => w.reloadType === "shell" },
  { path: "reload.end", label: "Reload end", unit: "ticks", min: 0, max: 300, int: true, when: (w) => w.reloadType === "shell" },
  { path: "raiseTicks", label: "Draw", unit: "ticks", min: 0, max: 120, int: true, when: () => true },
  { path: "range", label: "Range", unit: "m", min: 0, max: 2e3, when: (w) => w.kind !== "projectile" },
  { path: "falloff.start", label: "Falloff starts", unit: "m", min: 0, max: 2e3, when: (w) => w.hasFalloff },
  { path: "falloff.end", label: "Falloff ends", unit: "m", min: 0, max: 2e3, when: (w) => w.hasFalloff },
  { path: "falloff.min", label: "Damage at the end", unit: "%", scale: 100, min: 0, max: 1, when: (w) => w.hasFalloff },
  { path: "headshot", label: "Headshot", unit: "×", min: 1, max: 5, when: (w) => w.kind !== "melee" },
  { path: "spread", label: "Spread", unit: "mrad", scale: 1e3, min: 0, max: 0.2, when: (w) => w.kind === "hitscan" && !w.hasAccuracy },
  { path: "accuracy.base", label: "Hip spread", unit: "mrad", scale: 1e3, min: 0, max: 0.2, when: (w) => w.hasAccuracy },
  { path: "accuracy.ads", label: "Sights spread", unit: "× hip", min: 0.05, max: 1, when: (w) => w.hasAccuracy },
  { path: "kick.pitch", label: "Recoil up", unit: "mrad", scale: 1e3, min: 0, max: 0.2, list: true, when: (w) => w.hasKick },
  { path: "kick.yaw", label: "Recoil sideways", unit: "mrad", scale: 1e3, min: -0.2, max: 0.2, list: true, when: (w) => w.hasKick },
  { path: "ballistic.velocity", label: "Bullet speed", unit: "m/s", min: 50, max: 2e3, when: (w) => w.hasBallistic },
  { path: "projectile.speed", label: "Projectile speed", unit: "m/s", min: 1, max: 500, when: (w) => w.hasProjectile },
  { path: "projectile.splashDamage", label: "Splash damage", unit: "", min: 0, max: 1e3, when: (w) => w.hasProjectile },
  { path: "projectile.splashRadius", label: "Splash radius", unit: "m", min: 0, max: 20, when: (w) => w.hasProjectile },
  { path: "handling.move", label: "Move speed", unit: "%", scale: 100, min: 0.85, max: 1.1, when: () => true },
  { path: "handling.sprintExit", label: "Sprint to fire", unit: "ticks", min: 0, max: 18, int: true, when: () => true },
  // A shield (docs/GUNPLAY_SPEC.md, "Shields wear down and break"): how much it stops, how much it takes, a blast's wear.
  { path: "guard.block", label: "Shield blocks", unit: "%", scale: 100, min: 0.3, max: 0.95, when: (w) => w.hasGuard },
  { path: "guard.health", label: "Shield health", unit: "", min: 50, max: 5e3, int: true, when: (w) => w.hasGuard },
  { path: "guard.blast", label: "Blast wear", unit: "× a round", min: 1, max: 5, when: (w) => w.hasGuard }
];
const statField = (path) => STAT_FIELDS.find((f) => f.path === path);
function weaponInfo(def, family) {
  return {
    kind: def.kind,
    pellets: def.pellets ?? 1,
    magazine: def.magazine ?? 0,
    reloadType: def.reload?.type ?? null,
    hasFalloff: !!(def.falloff ?? family?.falloff),
    hasAccuracy: !!(def.accuracy ?? family?.accuracy),
    hasKick: !!(def.kick ?? family?.kick),
    hasBallistic: def.kind === "hitscan" && !def.view?.beam && def.ballistic !== null && !!(def.ballistic ?? family?.ballistic),
    hasProjectile: !!def.projectile,
    hasAlt: !!def.view?.altShot,
    blowsUp: blowsUp(def.projectile) || blowsUp(def.alt?.projectile),
    hasActive: hasActive(def.projectile, def.alt?.projectile),
    category: def.category ?? null,
    hasGuard: !!def.guard
  };
}
const blowsUp = (p) => !!p && ((p.splashRadius ?? 0) > 0 || blowsUp(p.cluster?.spec) || blowsUp(p.airstrike?.bomb));
const hasActive = (p, alt) => !!(p?.zone || alt?.zone || p?.airstrike);
const applicableStats = (info) => STAT_FIELDS.filter((f) => f.when(info));
const getPath = (o, path) => path.split(".").reduce((v, k) => v && typeof v === "object" ? v[k] : void 0, o);
function isEmptyEdit(e) {
  if (!e) return true;
  return e.name === void 0 && e.hidden === void 0 && e.category === void 0 && e.description === void 0 && !e.note?.trim() && !Object.keys(e.sounds ?? {}).length && !Object.keys(e.sets ?? {}).length && !Object.keys(e.stats ?? {}).length;
}
const isEmptyThrowableEdit = (e) => !e || !Object.keys(e.sounds ?? {}).length && !e.note?.trim();
function buildChangeSet(edits, { created = (/* @__PURE__ */ new Date()).toISOString(), from = "Weapon Manager", throwables = {}, characters = {} } = {}) {
  const weapons = {};
  for (const id of Object.keys(edits).sort()) {
    const e = edits[id];
    if (isEmptyEdit(e)) continue;
    const out = {};
    for (const k of EDIT_KEYS) {
      const v = e[k];
      if (v === void 0 || v === null) continue;
      if (typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length) continue;
      if (k === "note" && !String(v).trim()) continue;
      out[k] = v;
    }
    weapons[id] = out;
  }
  const thrown = {};
  for (const kind of Object.keys(throwables).sort()) {
    const e = throwables[kind];
    if (isEmptyThrowableEdit(e)) continue;
    thrown[kind] = Object.fromEntries(THROWABLE_EDIT_KEYS.filter((k) => e[k] !== void 0 && !(k === "note" && !String(e[k]).trim()) && !(typeof e[k] === "object" && !Object.keys(e[k]).length)).map((k) => [k, e[k]]));
  }
  const chars = {};
  for (const look of Object.keys(characters).sort()) if (Array.isArray(characters[look]?.loadout)) chars[look] = { loadout: characters[look].loadout, ...characters[look].was ? { was: characters[look].was } : {} };
  return { format: CHANGE_SET_FORMAT, version: CHANGE_SET_VERSION, created, from, weapons, ...Object.keys(thrown).length ? { throwables: thrown } : {}, ...Object.keys(chars).length ? { characters: chars } : {} };
}
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const CONTROL = /[\u0000-\u001f\u007f]/;
function statProblems(path, value, info) {
  const f = statField(path);
  if (!f) return [`${path} is not a stat the manager edits (${STAT_FIELDS.map((x) => x.path).join(", ")})`];
  if (info && !f.when(info)) return [`${path} doesn't apply to this weapon`];
  const one = (v, where) => {
    if (typeof v !== "number" || !Number.isFinite(v)) return [`${where} must be a number, not ${JSON.stringify(v)}`];
    if (f.int && !Number.isInteger(v)) return [`${where} must be a whole number, not ${v}`];
    if (v < f.min || v > f.max) return [`${where} is ${v}, outside ${f.min}-${f.max}`];
    return [];
  };
  if (f.list) {
    if (!Array.isArray(value) || value.length < 1 || value.length > 30) return [`${path} must be a list of 1-30 numbers`];
    return value.flatMap((v, i) => one(v, `${path}[${i}]`));
  }
  return one(value, path);
}
function validateChangeSet(cs, ctx) {
  const problems = [];
  const warnings = [];
  if (!isObj(cs)) return { problems: ["the change set must be a JSON object"], warnings };
  if (cs.format !== CHANGE_SET_FORMAT) problems.push(`"format" must be "${CHANGE_SET_FORMAT}"`);
  if (cs.version !== CHANGE_SET_VERSION) {
    problems.push(
      typeof cs.version === "number" && cs.version > CHANGE_SET_VERSION ? `version ${cs.version} is newer than this tool reads (${CHANGE_SET_VERSION}): update the repo first` : `"version" must be ${CHANGE_SET_VERSION}`
    );
  }
  if (!isObj(cs.weapons)) {
    problems.push('"weapons" must be an object of weapon id -> edit');
    return { problems, warnings };
  }
  const finalName = new Map([...ctx.weapons].map(([id, w]) => [id, w.name]));
  for (const [id, e] of Object.entries(cs.weapons)) if (ctx.weapons.has(id) && isObj(e) && typeof e.name === "string") finalName.set(id, e.name.trim());
  const nameKey = (n) => n.toLowerCase().replace(/\s+/g, " ");
  const byName = /* @__PURE__ */ new Map();
  for (const [id, n] of finalName) byName.set(nameKey(n), [...byName.get(nameKey(n)) ?? [], id]);
  for (const [id, e] of Object.entries(cs.weapons)) {
    const at = (m) => problems.push(`${id}: ${m}`);
    const w = ctx.weapons.get(id);
    if (!w) {
      at("no weapon has this id");
      continue;
    }
    if (!isObj(e)) {
      at("the edit must be an object");
      continue;
    }
    for (const k of Object.keys(e)) if (!EDIT_KEYS.includes(k)) at(`unknown field "${k}" (${EDIT_KEYS.join(", ")})`);
    if (e.name !== void 0) {
      if (typeof e.name !== "string" || !e.name.trim()) at("name must be some text");
      else if (e.name.trim().length > TEXT_LIMITS.name) at(`name is longer than ${TEXT_LIMITS.name} characters`);
      else if (CONTROL.test(e.name)) at("name has a control character");
      else {
        const same = (byName.get(nameKey(e.name.trim())) ?? []).filter((x) => x !== id);
        if (same.length) at(`name "${e.name.trim()}" is also ${same.join(", ")}'s`);
      }
    }
    if (e.hidden !== void 0) {
      if (typeof e.hidden !== "boolean") at("hidden must be true or false");
      else if (e.hidden) for (const why of ctx.blockers(id)) at(`can't be hidden: ${why}`);
    }
    if (e.category !== void 0) {
      if (!ctx.categories.includes(e.category)) at(`category must be one of ${ctx.categories.join(", ")}`);
      else if (!w.info.category) at("has no category to change (tools, mode-only weapons and mounted guns never roll)");
    }
    if (e.description !== void 0) {
      if (typeof e.description !== "string") at("description must be text");
      else if (e.description.length > TEXT_LIMITS.description) at(`description is longer than ${TEXT_LIMITS.description} characters`);
    }
    if (e.note !== void 0) {
      if (typeof e.note !== "string") at("note must be text");
      else if (e.note.length > TEXT_LIMITS.note) at(`note is longer than ${TEXT_LIMITS.note} characters`);
    }
    if (e.was !== void 0 && !isObj(e.was)) at("was must be an object");
    if (e.sounds !== void 0) {
      if (!isObj(e.sounds)) at("sounds must be an object of slot -> sound id");
      else
        for (const [slot, sid] of Object.entries(e.sounds)) {
          if (!SOUND_SLOTS.includes(slot)) at(`sounds.${slot}: the slots are ${SOUND_SLOTS.join(", ")}`);
          else if (slot === "alt" && !w.info.hasAlt) at("sounds.alt: this weapon has no second-trigger shot");
          else if (slot === "explosion" && !w.info.blowsUp) at("sounds.explosion: nothing this weapon fires blows up");
          else if (slot === "active" && !w.info.hasActive) at("sounds.active: nothing this weapon fires leaves a fire, a cloud, a field or a burning flare");
          else if (sid === NO_SOUND && OPTIONAL_SOUND_SLOTS.includes(slot)) continue;
          else if (typeof sid !== "string" || !ctx.sounds.has(sid)) at(`sounds.${slot}: ${JSON.stringify(sid)} is not a sound in the game (content/sounds.json)`);
        }
    }
    if (e.sets !== void 0) {
      if (!isObj(e.sets)) at("sets must be an object of set id -> true or false");
      else
        for (const [sid, inSet] of Object.entries(e.sets)) {
          const set = ctx.sets.find((s) => s.id === sid);
          if (!set) at(`sets.${sid}: no weapon set has this id`);
          else if (typeof inSet !== "boolean") at(`sets.${sid} must be true or false`);
          else if (!Array.isArray(set.weapons)) at(`sets.${sid}: this set ${set.weapons === "all" ? "holds every weapon a pickup can" : "leaves weapons as placed"}; it has no list to edit`);
          else if (!inSet && (set.spawn?.includes(id) || set.sniper === id)) at(`sets.${sid}: the set ${set.sniper === id ? "gives it to sniper bots" : "spawns with it"}; it can't leave`);
          else if (inSet) {
            const why = ctx.canJoinSet(id);
            if (why) at(`sets.${sid}: ${why}`);
          }
        }
    }
    if (e.stats !== void 0) {
      if (!isObj(e.stats)) at("stats must be an object of path -> value");
      else {
        for (const [path, v] of Object.entries(e.stats)) for (const p of statProblems(path, v, w.info)) at(`stats: ${p}`);
        const start = e.stats["falloff.start"] ?? w.current?.("falloff.start");
        const end = e.stats["falloff.end"] ?? w.current?.("falloff.end");
        if (typeof start === "number" && typeof end === "number" && end < start) at(`stats: falloff ends (${end} m) before it starts (${start} m)`);
      }
    }
    if (isObj(e.was)) {
      if (typeof e.was.name === "string" && e.was.name !== w.name) warnings.push(`${id}: its name is "${w.name}" in the repo now, not "${e.was.name}" as the page saw`);
      if (isObj(e.was.stats))
        for (const [path, v] of Object.entries(e.was.stats)) {
          const now = w.current?.(path);
          if (now !== void 0 && JSON.stringify(now) !== JSON.stringify(v)) warnings.push(`${id}: ${path} is ${JSON.stringify(now)} in the repo now, not ${JSON.stringify(v)} as the page saw`);
        }
    }
  }
  if (cs.throwables !== void 0) {
    if (!isObj(cs.throwables)) problems.push('"throwables" must be an object of throwable kind -> edit');
    else
      for (const [kind, e] of Object.entries(cs.throwables)) {
        const at = (m) => problems.push(`throwable ${kind}: ${m}`);
        const t = ctx.throwables?.get(kind);
        if (!t) {
          at("no throwable has this kind");
          continue;
        }
        if (!isObj(e)) {
          at("the edit must be an object");
          continue;
        }
        for (const k of Object.keys(e)) if (!THROWABLE_EDIT_KEYS.includes(k)) at(`unknown field "${k}" (${THROWABLE_EDIT_KEYS.join(", ")})`);
        if (e.note !== void 0 && (typeof e.note !== "string" || e.note.length > TEXT_LIMITS.note)) at(`note must be text of at most ${TEXT_LIMITS.note} characters`);
        if (e.sounds !== void 0) {
          if (!isObj(e.sounds)) at("sounds must be an object of slot -> sound id");
          else
            for (const [slot, sid] of Object.entries(e.sounds)) {
              if (!THROWABLE_SOUND_SLOTS.includes(slot)) at(`sounds.${slot}: a throwable's slots are ${THROWABLE_SOUND_SLOTS.join(", ")}`);
              else if (slot === "explosion" && !t.blowsUp) at("sounds.explosion: it doesn't blow up");
              else if (slot === "active" && !t.hasActive) at("sounds.active: it leaves no fire, cloud, field or burning flare");
              else if (sid !== NO_SOUND && (typeof sid !== "string" || !ctx.sounds.has(sid))) at(`sounds.${slot}: ${JSON.stringify(sid)} is not a sound in the game (content/sounds.json)`);
            }
        }
      }
  }
  if (cs.characters !== void 0) {
    if (!isObj(cs.characters)) problems.push('"characters" must be an object of look id -> { loadout }');
    else
      for (const [look, e] of Object.entries(cs.characters)) {
        const at = (m) => problems.push(`character ${look}: ${m}`);
        if (!ctx.characters?.has(look)) {
          at("no character has this look");
          continue;
        }
        if (!isObj(e) || !Array.isArray(e.loadout)) {
          at('the edit must be { "loadout": [weapon ids] }');
          continue;
        }
        for (const k of Object.keys(e)) if (k !== "loadout" && k !== "was") at(`unknown field "${k}" (loadout, was)`);
        if (e.loadout.length > LOADOUT_MAX) at(`a loadout names at most ${LOADOUT_MAX} weapons`);
        if (new Set(e.loadout).size !== e.loadout.length) at("a loadout names each weapon once");
        for (const id of e.loadout) if (typeof id !== "string" || !ctx.weapons.has(id) || !ctx.handHeld?.(id)) at(`${JSON.stringify(id)} is not a hand-held weapon`);
      }
  }
  return { problems, warnings };
}
const soundLabels = { "fire.pistol": "Pistol: Glock 18 close", "fire.rifle": "Rifle: HK416 close", "fire.shotgun": "Shotgun: 12 gauge slug", "fire.sniper": "Sniper: Barrett M98B .338", "fire.launcher": "Launcher: MK44 autocannon, one shot", "fire.knife": "Melee: swing whoosh", "dryfire": "Handling: M1911 dry fire", "reload.start": "Handling: G36C magazine out", "reload.end": "Handling: G36C magazine in", "weapon.raise": "Handling: assault rifle pick-up", "fire.smg": "SMG: HK MP7 close", "fire.rockets": "Rockets: tank artillery cannon", "fire.plasma": "Plasma: SmartSound plasma cannon", "fire.pulse": "Pulse: PMSFX abstract gun 20", "fire.revolver": "Revolver: hand gun 6", "fire.heavy": "Heavy: HK G3 close", "fire.flare": "Flare: synthesised launcher, high", "fire.laser": "Laser: synthesised (the Laser Rifle)", "fire.flak": "Flak: synthesised shotgun, low", "fire.railgun": "Railgun: electric tonal impact", "fire.disc": "Disc: cut sweep", "fire.bubble": "Bubble: synthesised", "fire.goo": "Goo: deep water impact", "fire.nail": "Nail: metallic auto gun, one shot", "fire.swarm": "Swarm: synthesised launcher, high", "fire.vortex": "Vortex: PMSFX warped low swell", "fire.arc": "Arc: electricity cast, short", "fire.flame": "Flame: synthesised", "fire.freeze": "Freeze: synthesised", "impact.energy": "Impact: an energy bolt's short crackle (synthesised)", "fire.pistol.b": "Pistol: Beretta 93R close", "fire.pistol.c": "Pistol: HK VP70 close", "fire.rifle.b": "Rifle: G36C close", "fire.rifle.c": "Rifle: AKM close", "fire.smg.b": "SMG: HK MP5 (2 m)", "fire.smg.c": "SMG: FN P90 close", "fire.shotgun.b": "Shotgun: 12 gauge with eject", "fire.shotgun.c": "Shotgun: Browning BAR, close", "fire.shotgun.pump": "Shotgun: quick pump", "fire.sniper.b": "Sniper: Mauser K98k", "fire.sniper.c": "Sniper: Mosin M38", "fire.heavy.b": "Heavy: FN FAL", "fire.heavy.c": "Heavy: Browning BAR, close", "fire.revolver.b": "Revolver: Walther P38", "fire.revolver.c": "Revolver: TT-33 in a car", "reload.start.b": "Handling: P38 magazine out", "reload.start.c": "Handling: MP 40 cocking", "reload.end.b": "Handling: semi-auto rifle cock", "reload.end.c": "Handling: K98k bolt", "fire.plasma.synth": "Plasma: synthesised (the old default)", "fire.pulse.synth": "Pulse: synthesised (the old default)", "fire.railgun.synth": "Railgun: synthesised (the old default)", "fire.arc.synth": "Arc: synthesised (the old default)", "fire.vortex.synth": "Vortex: synthesised (the old default)", "fire.disc.synth": "Disc: synthesised (the old default)", "fire.goo.synth": "Goo: synthesised (the old default)", "fire.nail.synth": "Nail: synthesised (the old default)", "fire.launcher.synth": "Launcher: synthesised (the old default)", "fire.rockets.synth": "Rockets: synthesised (the old default)", "fire.rifle.famas": "Rifle: FAMAS G2 close", "fire.rifle.m4": "Rifle: M4 burst, last shot", "fire.rifle.ak74": "Rifle: AK-74 close", "fire.rifle.suppressed": "Rifle: De Lisle carbine, suppressed", "fire.smg.mac10": "SMG: Ingram MAC-10 close", "fire.smg.tommy": "SMG: Thompson burst", "fire.smg.mp40": "SMG: MP 40 burst, last shot", "fire.smg.ppsh": "SMG: PPSh-41 close", "fire.heavy.l86": "Heavy: L86 light support weapon", "fire.heavy.fast": "Heavy: HK G3 close, short (fast fire)", "fire.heavy.l86.fast": "Heavy: L86 light support weapon, short (fast fire)", "reload.saiga": "Handling: Saiga-12 shotgun cocking", "reload.revolver": "Handling: .44 Magnum cylinder", "reload.shell": "Handling: shotgun shell load", "reload.ak": "Handling: AK-74 assembly", "reload.bolt": "Handling: Mosin M38 bolt", "reload.tt33": "Handling: TT-33 slide", "reload.scifi": "Handling: sci-fi bio gun reload", "reload.charge": "Handling: futuristic gun cocking", "reload.vent": "Handling: overheat vent", "fire.plasma.b": "Plasma: PMSFX futuristic gun 8", "fire.plasma.c": "Plasma: sci-fi assault rifle (Alliance)", "fire.plasma.d": "Plasma: futuristic rifle 4", "fire.pulse.b": "Pulse: sci-fi assault rifle (Resistance)", "fire.pulse.c": "Pulse: PMSFX abstract gun 33", "fire.railgun.b": "Railgun: experimental heavy gun", "fire.railgun.c": "Railgun: PMSFX futuristic gun 15", "fire.railgun.c.fast": "Railgun: PMSFX futuristic gun 15, short (fast fire)", "fire.railgun.d": "Railgun: synth cinematic impact", "fire.railgun.e": "Railgun: big laser blast", "fire.arc.b": "Arc: electric fuse", "fire.arc.c": "Arc: electricity impact", "fire.arc.d": "Arc: large electric cast", "fire.vortex.b": "Vortex: subspace transition", "fire.vortex.c": "Vortex: lunar low impact", "fire.vortex.d": "Vortex: vacuum suck and hit", "fire.vortex.d.loop": "Vortex: vacuum suck (loop)", "fire.disc.b": "Disc: future blade layer", "fire.disc.c": "Disc: arrow shot and flight", "fire.goo.b": "Goo: web shot", "fire.goo.c": "Goo: acid sizzle", "fire.goo.c.loop": "Goo: acid sizzle (loop)", "fire.nail.b": "Nail: nanotech servo click", "fire.nail.c": "Nail: shaker snap", "fire.launcher.b": "Launcher: sci-fi big blast", "fire.launcher.c": "Launcher: short magic blast", "fire.rockets.b": "Rockets: tank battle cannon", "fire.rockets.c": "Rockets: shell in flight", "fire.laser.b": "Laser: laser blast (the Laser Blaster)", "fire.laser.c": "Laser: recoil blast", "fire.freeze.b": "Freeze: ice cast, short", "fire.freeze.c": "Freeze: ice impact", "fire.freeze.d": "Freeze: frost cast, long", "fire.flame.b": "Flame: fire whoosh", "fire.flame.c": "Flame: deep fire growl", "fire.bubble.b": "Bubble: water drop", "fire.flare.b": "Flare: mine placing thunk", "fire.swarm.b": "Swarm: PMSFX abstract gun 2", "fire.swarm.c": "Swarm: PMSFX abstract gun 9", "fire.swarm.d": "Swarm: PMSFX futuristic gun 4", "fire.swarm.e": "Swarm: PMSFX futuristic gun 41", "loop.fire": "Fire burning (loop)", "loop.gas": "Gas hissing (loop)", "loop.smoke": "Smoke canister hiss (loop)", "loop.pull": "Gravity pull (loop)", "loop.pull.b": "Gravity pull: generator hum (loop)", "loop.flare": "Flare burning (loop)", "loop.flare.b": "Fuse sparkling (loop)", "bounce.hard": "Grenade bounce: hard ground", "bounce.metal": "Grenade bounce: metal", "bounce.wood": "Grenade bounce: wood", "bounce.soft": "Grenade bounce: soft ground", "vehicle.engine.car": "Engine: car (loop)", "vehicle.engine.heavy": "Engine: tank and trucks (loop)", "vehicle.engine.hover": "Engine: hover craft (loop)", "vehicle.engine.flyer": "Engine: flyers (loop)", "ambience.city": "Ambience: City (bed)", "ambience.nature": "Ambience: Woods (bed)", "ambience.campus": "Ambience: Campus (bed)", "ambience.indoor.hum": "Ambience indoors: Office hum (bed)", "ambience.indoor.hall": "Ambience indoors: Hall (bed)", "ambience.indoor.cellar": "Ambience indoors: Cellar drips (bed)", "ambience.indoor.hangar": "Ambience indoors: Hangar (bed)", "ambience.night": "Ambience: Night (bed)", "ambience.industrial": "Ambience: Industrial (bed)", "ambience.station": "Ambience: Station (bed)", "ambience.desert": "Ambience: Desert (bed)", "ambience.cold": "Ambience: Arctic (bed)", "ambience.coast": "Ambience: Coast (bed)", "ambience.jungle": "Ambience: Jungle (bed)", "ambience.cave": "Ambience: Cave (bed)", "door.alt.1": "Door: door SpaceShip hatchway 04 (doors)", "vehicle.engine.ship.1": "Engine: ship: amb SpaceShip rumble low pulse (enginesounds)", "break.alt.1": "Break: Glass Break WineBottle 702T Fienup 004 (glass)", "impact.flesh.1": "Impact (flesh): gore - large metal blade wet stab slash and remove from flesh… (knife)", "impact.flesh.2": "Impact (flesh): gore - large metal blade wet stab slash and remove from flesh… (knife)", "loop.alarm.1": "Loop: alarm: alarm loops 08 (machines)", "ui.alt.1": "UI: calculations n text spaced 02 (machines)", "ui.alt.2": "UI: confirm beepy 02 (machines)", "ui.alt.3": "UI: glitch interface crunchanator 12 (machines)", "loop.machine.1": "Loop: machine: hologram screens 01 (machines)", "fx.1": "Sci-fi and magic: servo ice lense 04 (machines)", "ui.alt.4": "UI: StartSelect,UI,set3,pure,warm,simple,quick,tonal,deaction (Menus)", "ui.alt.5": "UI: StartSelect… (Menus)", "ui.alt.6": "UI: StartSelect,UI,set57,camera mechanics,servo,clicks… (Menus)", "ui.alt.7": "UI: TheLibrarybyMTC UI GlassTicks 25 (Menus)", "ui.alt.8": "UI: ui SoundPack04 - Back Version4 (Menus)", "ui.alt.9": "UI: UI SoundPack8 Back v3 (Menus)", "ui.alt.10": "UI: UI SoundPack8 Error v1 (Menus)", "fire.pulse.1": "Pulse: Blaster Machine Gun-01-Burst-03 (sci-fi weapons)", "fx.2": "Sci-fi and magic: Utilities-Mine or System activation-13 (sci-fi weapons)", "ui.alt.11": "UI: Utilities-Sensor-02 (sci-fi weapons)", "ambience.jungle.1": "Ambience: jungle: 0457 - amazon jungle night (Ambiance)", "vehicle.engine.chainsaw.1": "Engine: chainsaw: chainsaw gas big engine idle mono (chainsaw)", "vehicle.engine.chainsaw.2": "Engine: chainsaw: chainsaw gas big engine turn on and off mono (chainsaw)", "door.alt.2": "Door: door close 003 (Doors)", "door.alt.3": "Door: door open 004 (Doors)", "foley.1": "Foley: FS Concrete Soldier Crouch N02 (Levan Nadashvili)", "foley.2": "Foley: FS Concrete Soldier Crouch N05 (Levan Nadashvili)", "foley.3": "Foley: FS Metal Soldier Walk N01 (Levan Nadashvili)", "foley.4": "Foley: FS Metal Soldier Walk N05 (Levan Nadashvili)", "fire.smg.1": "SMG: HK MP5 9mm 75m behind Schoeps A clean Double shots x 1 (Pole Position Production)", "fire.smg.2": "SMG: HK MP7 4.6mm on gun DPA4062 clean Four shots x 1 (Pole Position Production)", "fire.pistol.1": "Pistol: HK VP70 9mm on gun DPA4062 clean Double shots x 1 (Pole Position Production)", "fire.rifle.1": "Rifle: AKM 7.62x39mm 55m in front off axis clean Triple shots x 1 (Pole Position Production)", "fire.rifle.2": "Rifle: De Lisle Carbine .45ACP suppressed 55m in front off axis… (Pole Position Production)", "fire.rifle.3": "Rifle: Enfield L85 rifle 5.56mm on gun DPA4062 clean Five shots x 1 (Pole Position Production)", "fire.heavy.1": "Heavy: Enfield L86 LSW 5.56mm on gun DPA4062 clean Triple shots x 1 (Pole Position Production)", "fire.pistol.2": "Pistol: FN Five-seveN 5.7x28mm 35m behind 788 DPA4021 L clean Four… (Pole Position Production)", "fire.smg.3": "SMG: Ingram M10 9mm 50m behind RSM191 R clean Double shots x 1 (Pole Position Production)", "fire.heavy.2": "Heavy: M1918 Browning Automatic Rifle .30cal 300m in front Double… (Pole Position Production)", "fire.heavy.3": "Heavy: M1919A4 Browning Machine Gun .30cal 200m left behind blanks… (Pole Position Production)", "fire.heavy.4": "Heavy: M1919A4 Browning Machine Gun .30cal 5m behind ORTF blanks… (Pole Position Production)", "fire.heavy.5": "Heavy: M1919A4 Browning Machine Gun .30cal on turret 300m in front… (Pole Position Production)", "fire.heavy.5.fast": "Heavy: M1919A4 Browning Machine Gun .30cal on turret 300m, short (fast fire) (Pole Position Production)", "fire.smg.4": "SMG: M1928A1 Thompson Submachine Gun .45cal 0.3m to side ORTF… (Pole Position Production)", "fire.smg.5": "SMG: M1928A1 Thompson Submachine Gun .45cal 300m in front Burst of… (Pole Position Production)", "fire.smg.6": "SMG: M3 Submachine Grease Gun .45cal 0.3m to side Triple shots x 1 (Pole Position Production)", "fire.smg.7": "SMG: M3 Submachine Grease Gun .45cal 300m in front Burst of… (Pole Position Production)", "reload.handling.1": "Handling: Steyr TMP 9mm foley distant MKH418S S cocking & dry fire (Pole Position Production)", "fire.pulse.2": "Pulse: Future Weapons 2 - Energy Gun - shot single 2 (SoundMorph)", "fire.pulse.2.fast": "Pulse: Future Weapons 2 - Energy Gun - shot single 2, short (fast fire) (SoundMorph)", "reload.handling.2": "Handling: Future Weapons 2 - Source - ammunition elements 13 (SoundMorph)", "fire.laser.1": "Laser: Future Weapons 2 - Source - Laser Source 3 (SoundMorph)", "fire.laser.1.fast": "Laser: Future Weapons 2 - Source - Laser Source 3, short (fast fire) (SoundMorph)", "bounce.casing.1": "Bounce: casing: Bullet Drop Leaves 03 (Stuart Duffield)", "bounce.casing.2": "Bounce: casing: Bullet Drop Wood 04 (Stuart Duffield)", "bounce.casing.3": "Bounce: casing: ShotgunShell Land Concrete 02 (Stuart Duffield)", "bounce.casing.4": "Bounce: casing: ShotgunShell Land Lino 03 (Stuart Duffield)", "foley.5": "Foley: SW002 Stethoscope Chest Lungs Breathing Slow Low (heartbeat and breathing)", "voice.1": "Voice: Male Shout-of-Pain 132 (pain)", "fx.3": "Sci-fi and magic: Bluezone-BC0223-modulation-long-signal-tuning-016 (radio)", "fx.4": "Sci-fi and magic: Bluezone-BC0223-noise-cracke-014 (radio)", "fx.5": "Sci-fi and magic: Bluezone-BC0223-noise-radio-signal-025 (radio)", "fx.6": "Sci-fi and magic: Bluezone-BC0223-noise-radio-signal-029 (radio)", "loop.alarm.2": "Loop: alarm: Bluezone-BC0226-alarm-effect-009 (radio)", "ambience.scifi.1": "Ambience: scifi: Interior Tones 05 (Digital Rain Lab)", "ambience.scifi.2": "Ambience: scifi: Interior Tones 12 (Digital Rain Lab)", "ambience.scifi.3": "Ambience: scifi: Interior Tones 31 (Digital Rain Lab)", "ambience.scifi.4": "Ambience: scifi: Interior Tones 66 (Digital Rain Lab)", "vehicle.engine.car.1": "Engine: car: Essential 13 high rpm (Digital Rain Lab)", "loop.fire.1": "Loop: fire: Gas Burner Stereo 4 (Digital Rain Lab)", "vehicle.engine.ship.2": "Engine: ship: Mothership 5 (Digital Rain Lab)", "loop.energy.1": "Loop: energy: Power Core 3 (Digital Rain Lab)", "ambience.water.1": "Ambience: water: FLWA 07 - Creek, water, flowing, splashing (Double Trouble Audio)", "ambience.water.2": "Ambience: water: FLWA 110 - Dam, water, flowing, close, small, steady flow (Double Trouble Audio)", "ambience.water.3": "Ambience: water: FLWA 74 - Dam, water, flowing, splashing, waves, clucking… (Double Trouble Audio)", "ambience.water.4": "Ambience: water: FLWA 92 - Dam, water, flowing, steady flow, close, rumble (Double Trouble Audio)", "loop.machine.2": "Loop: machine: Close Up - Machine, Air Compressor, Crackling, Servo 01 (Double Trouble Audio)", "loop.machine.3": "Loop: machine: Distant - Machine Hall, Ambiance, Big Motors 01 (Double Trouble Audio)", "loop.machine.4": "Loop: machine: Medium Distance - Machine Hall, Ambiance, Air Compressor… (Double Trouble Audio)", "loop.machine.5": "Loop: machine: Medium Distance - Machine, Clicking, Air Compressor 01 (Double Trouble Audio)", "ambience.rain.1": "Ambience: rain: RATH - Rain and Distant Thunder Loop 01 (Double Trouble Audio)", "ambience.rain.2": "Ambience: rain: RATH - Rain Hard Loop 08 (Double Trouble Audio)", "ambience.rain.3": "Ambience: rain: RATH - Rain on Plastic Outside Loop (Double Trouble Audio)", "ambience.rain.4": "Ambience: rain: RATH - Rain, Distant Thunder and Bird Loop (Double Trouble Audio)", "ambience.wind.1": "Ambience: wind: SPDR - Jupiter - Massive, Heavy Wind, Big (Double Trouble Audio)", "ambience.wind.2": "Ambience: wind: SPDR - Mercury - Solar Wind, Eruption, Pulsating (Double Trouble Audio)", "ambience.scifi.5": "Ambience: scifi: SPDR - Space Chatter 4 - Radio, Mission Control (Double Trouble Audio)", "ambience.wind.3": "Ambience: wind: SPDR - Venus - Evil, Harsh Winds, Extreme Weather (Double Trouble Audio)", "vehicle.engine.jet.1": "Engine: jet: TAJ - Jas Gripen Repeated Flyover [XY Stereo]-005 (Double Trouble Audio)", "vehicle.engine.tank.1": "Engine: tank: TAJ - Tank Driving and Stopping, Revving, Close To Far [MS… (Double Trouble Audio)", "impact.wood.1": "Impact (wood): Drop Soft - Single Plank, Drop 02 (Double Trouble Audio)", "impact.wood.2": "Impact (wood): Rustles - Pile, Debris 22 (Double Trouble Audio)", "explosion.alt.1": "Explosion: Bluezone-BC0214-beep-mine-explosion-002 (explosions&impacts)", "explosion.alt.2": "Explosion: Bluezone-BC0214-beep-mine-explosion-007 (explosions&impacts)", "voice.2": "Voice: voice female a attack 02 (Gamemaster Audio)", "voice.3": "Voice: voice female a cough 03 (Gamemaster Audio)", "voice.4": "Voice: voice male b battle shout short 09 (Gamemaster Audio)", "voice.5": "Voice: voice male b death low 09 (Gamemaster Audio)", "ambience.eerie.1": "Ambience: eerie: GHOSTS Atmosphere Pishacha Turmoil.LR (ghosts)", "voice.6": "Voice: GHOSTS Pass-By Witchery Shiver.LR (ghosts)", "voice.7": "Voice: GHOSTS Spell Hocus Pocus 2.LR (ghosts)", "ambience.eerie.2": "Ambience: eerie: GHOSTS Tremor Disturbed Aura.LR (ghosts)", "ambience.wind.4": "Ambience: wind: Wind,Ext,Alley,Whoosh,Fluctuating slightly,Wire flapping (Hzandbits)", "ambience.wind.5": "Ambience: wind: Wind,Ext,Marina,Masts,Wires,Whistle,Clank (Hzandbits)", "ambience.wind.6": "Ambience: wind: Wind,Ext,Whoosh,Whistle,Howl,Ringing (Hzandbits)", "ambience.wind.7": "Ambience: wind: Wind,Ext,Breeze,Grass,Tall,Rustle,Buffeting (Hzandbits)", "ambience.wind.8": "Ambience: wind: Wind,Ext,Breeze,Reeds,Rustle,Howl,Whip,Whistle (Hzandbits)", "ambience.wind.9": "Ambience: wind: Wind,Ext,Gust,Grasslands,Rustle,Buffeting (Hzandbits)", "fx.7": "Sci-fi and magic: Articulations - Reverses - Energy 01 (Sergey Eybog)", "fx.8": "Sci-fi and magic: Impacts and Hits - Sub Zero 02 (Sergey Eybog)", "ui.alt.12": "UI: Interface - Beeps - Deny (Sergey Eybog)", "ambience.scifi.6": "Ambience: scifi: Textures and Drones - High - Mecha Insects Swarm 01 (Sergey Eybog)", "loop.machine.6": "Loop: machine: SW016 Big Machines Coal-Dispatcher Start Speed Up Stop Side… (Shapingwaves)", "loop.machine.7": "Loop: machine: SW016 Big Machines Exciter Machine Siemens 1945… (Shapingwaves)", "ambience.scifi.7": "Ambience: scifi: AbstractAmbiences-MIX ST 13 (SoundBits)", "ambience.scifi.8": "Ambience: scifi: AbstractAmbiences-MIX ST 15 (SoundBits)", "ambience.scifi.9": "Ambience: scifi: AbstractAmbiences-MIX ST 26 (SoundBits)", "ambience.scifi.10": "Ambience: scifi: AbstractAmbiences-Mix ST 37 (SoundBits)", "ambience.city.1": "Ambience: city: CA1 Ambience BerlinCity AlexanderPlatz Loop (SoundBits)", "ambience.city.2": "Ambience: city: CA4 Ambience FunFair Day PeopleScreaming On FunRide (SoundBits)", "ambience.city.3": "Ambience: city: CA4 Ambience SmallTrainstation PeopleTalking… (SoundBits)", "ambience.city.4": "Ambience: city: CA8 Ambience Indoor Swimming Pool 01 (SoundBits)", "impact.metal.1": "Impact (metal): Metal Hit Crash 199 (SoundBits)", "impact.metal.2": "Impact (metal): Metal Jolt Rattle Scrape 52 (SoundBits)", "impact.melee.1": "Impact (melee): Misc Hits 118 (SoundBits)", "loop.energy.2": "Loop: energy: Energy - defense barrier activation idle&stop (SoundMorph)", "loop.energy.3": "Loop: energy: Energy - force field 5 loop (SoundMorph)", "loop.energy.4": "Loop: energy: Energy - handheld generators 6 (SoundMorph)", "foley.6": "Foley: Mechanism - Designed Mega Steam Lever-001 (SoundMorph)", "foley.7": "Foley: Mechanism - WindUp 003 (SoundMorph)", "door.alt.4": "Door: Door - Medieval Open 16 (SoundMorph)", "door.alt.5": "Door: Door - SpaceShip hatchway 06 (SoundMorph)", "door.alt.6": "Door: Door - Stone Long 02 (SoundMorph)", "door.alt.7": "Door: door-household creaks squeaks 06 (The Sound Keeper)", "door.alt.8": "Door: door-household open close sliding 02 (The Sound Keeper)", "door.alt.9": "Door: door-industrial open close large 03 (The Sound Keeper)", "door.alt.10": "Door: door-industrial open close office 03 (The Sound Keeper)", "door.alt.11": "Door: 5302 - Electric Starship Door 02 (The Sound Pack Tree)", "door.alt.12": "Door: 5343 - Rusty Starship Door 05 (The Sound Pack Tree)", "door.alt.13": "Door: 5366 - Space Lift Door 02 (The Sound Pack Tree)", "door.alt.14": "Door: 5382 - Starship Door Access 04 (The Sound Pack Tree)", "ui.alt.13": "UI: Accent,Interface,UI,Alert,Clean,Metallic,Double,Fast (Airborne Sound)", "ui.alt.14": "UI: Accent,Interface,UI,Alert,Resonant,Waver (Airborne Sound)", "ui.alt.15": "UI: Accent,Interface,UI,Data,Chatter,Clean,Crystal,Low (Airborne Sound)", "ui.alt.16": "UI: Accent… (Airborne Sound)", "impact.stone.1": "Impact (stone): Rock Impact Slide Various Garbage MONO 09 (Antisample)", "impact.stone.2": "Impact (stone): Rock Impact Slide Wood Cave MONO 04 (Antisample)", "impact.stone.3": "Impact (stone): Rock Impact Snowy Ground Roll Foliage Debris MONO 72 (Antisample)", "impact.flesh.3": "Impact (flesh): GORE Crack bones crush and break with tension (Articulated Sounds)", "impact.flesh.4": "Impact (flesh): GORE Impact stab dagger in bodyparts flesh (Articulated Sounds)", "impact.flesh.5": "Impact (flesh): GORE Squeeze flesh with squealing air pressure (Articulated Sounds)", "impact.flesh.6": "Impact (flesh): GORE Wriggle tortured squishy slime (Articulated Sounds)", "vehicle.engine.tank.2": "Engine: tank: M18 t1 onboard startup slow driving turning stopping rear… (Pole Position)", "vehicle.engine.tank.3": "Engine: tank: M18 t3 onboard medium driving reversing stopping tracks right… (Pole Position)", "reload.handling.3": "Handling: M18 t9 foley cannon elevating manually slow from inside CMC6 (Pole Position)", "vehicle.engine.tank.4": "Engine: tank: sherman m4a3 t3 onbrd start attempt medium drive decelerate… (Pole Position)", "vehicle.engine.tank.5": "Engine: tank: sherman m4a3 t4 onbrd medium drive steady slow short tracks… (Pole Position)", "vehicle.engine.tank.6": "Engine: tank: sherman m4a3 t9 onbrd fast drive stop off interior DPA4021 (Pole Position)", "loop.fire.2": "Loop: fire: Burning House t2 Fire high intensity with sizzling and some… (Pole Position)", "loop.fire.3": "Loop: fire: Burning House t4 Fire low intensity with crackling MKH8060 (Pole Position)", "fire.rifle.4": "Rifle: AK47 catacombs burst blanks in front of gun MKH8020 wide stereo (Pole Position)", "fire.rifle.5": "Rifle: AK4 long corridor single shots blanks behind gun in corner M10 (Pole Position)", "fire.pistol.3": "Pistol: PPK cafeteria suppressor double shots blanks small stoneroom… (Pole Position)", "voice.8": "Voice: Stinger-Breath2 (Sir Bedlam Productions)", "voice.9": "Voice: Stinger-High10 (Sir Bedlam Productions)", "voice.10": "Voice: Stinger-Low13 (Sir Bedlam Productions)", "voice.11": "Voice: Stinger-String5 (Sir Bedlam Productions)", "fire.plasma.1": "Plasma: Blasts Synth Delayed Oneshot 11 (Sound Spark LLC)", "fx.9": "Sci-fi and magic: BlipsandClicks Synth Click 26 (Sound Spark LLC)", "fx.10": "Sci-fi and magic: Feedback Synth Delayed Evolving Tones 19 (Sound Spark LLC)", "fire.laser.2": "Laser: Laser-Like Synth Basic Laser4 08 (Sound Spark LLC)", "foley.8": "Foley: Bag-Handbag-Clasp 01 01 (SoundBits)", "foley.9": "Foley: Blanket-Lift 06 (SoundBits)", "door.alt.15": "Door: Cupboard-Door-Liquor 02 04 (SoundBits)", "foley.10": "Foley: Plastic-Bottle 03 (SoundBits)", "fire.pulse.3": "Pulse: Future Weapons 3 - Assault Rifle - Shot Single 4 (SoundMorph)", "impact.hard.1": "Impact (hard): Future Weapons 3 - Crossbow -Arrow Hit 2 (SoundMorph)", "explosion.alt.3": "Explosion: Future Weapons 3 - Grenade Launcher 2 - Hit 2 (SoundMorph)", "fx.11": "Sci-fi and magic: Future Weapons 3 - Shield 03 (SoundMorph)", "explosion.thunder.1": "Thunder: thunder clap 04 (Soundrangers)", "explosion.thunder.2": "Thunder: thunder mountainous big crack 02 (Soundrangers)", "explosion.thunder.3": "Thunder: thunder mountainous distant 03 (Soundrangers)", "explosion.thunder.4": "Thunder: thunder strike 03 (Soundrangers)", "foley.11": "Foley: FX3280 Walking Faster Leaves Foley Foosteps (Sounds Visual)", "foley.12": "Foley: FX3282 Running Leaves Foley Foosteps (Sounds Visual)", "foley.13": "Foley: FX3300 Slow Shuffling 2 Leaves Foley Footsteps (Sounds Visual)", "foley.14": "Foley: FX3309 Falling Leaf onto ground 1 (Sounds Visual)", "impact.melee.2": "Impact (melee): Hand-to-Hand Combat - Body Hits - Body Slam Floor 08 (The Chris Alan)", "impact.melee.3": "Impact (melee): Hand-to-Hand Combat - Body Hits - Deep Punch 02 (The Chris Alan)", "impact.melee.4": "Impact (melee): Hand-to-Hand Combat - Body Hits - Face Slap Hard 04 (The Chris Alan)", "voice.12": "Voice: Hand-to-Hand Combat - Vocal Excursion - Male - Powering Up 14 (The Chris Alan)", "impact.body.1": "Impact (body): Little Fighter Guy - Vocalizations - Crash Bump Fall 01 (The Chris Alan)", "impact.body.2": "Impact (body): Little Fighter Guy - Vocalizations - Crash Bump Fall 10 (The Chris Alan)", "voice.13": "Voice: Little Fighter Guy - Vocalizations - Jump Lift Push 09 (The Chris Alan)", "impact.melee.5": "Impact (melee): Little Fighter Guy - Vocalizations - Punch Kick Chop 19 (The Chris Alan)", "ambience.scifi.11": "Ambience: scifi: 1071 - Dimension Glitches Ambience 02 - Loop (The Sound Pack Tree)", "ambience.scifi.12": "Ambience: scifi: 1115 - Chaotic Sci-Fi Noise - Loop (The Sound Pack Tree)", "ambience.scifi.13": "Ambience: scifi: 1117 - Dark Pulse Ambience - Loop (The Sound Pack Tree)", "ambience.scifi.14": "Ambience: scifi: 1146 - Washy Whistle Ambience - Loop (The Sound Pack Tree)", "door.alt.16": "Door: TM MTDOORS Door, plastic, close perspective, slow (Tone Manufacture)", "door.alt.17": "Door: TM MTDOORS Door, wood, close perspective, side angle, medium (Tone Manufacture)", "ambience.scifi.15": "Ambience: scifi: Ambience-Scifi-Alien-02 (Wakerone)", "ambience.scifi.16": "Ambience: scifi: Ambience-Scifi-Circuits (Wakerone)", "loop.machine.8": "Loop: machine: Ambience-Scifi-Machine-03 (Wakerone)", "ambience.wind.10": "Ambience: wind: Ambience-Scifi-Wind-03 (Wakerone)", "loop.energy.5": "Loop: energy: 15-Electric Arc-Transformer-Static (Wakerone)", "loop.energy.6": "Loop: energy: 30-Electric-Ground-Woosh-Flow (Wakerone)", "loop.energy.7": "Loop: energy: 53-Ground-Electric-Arc-Machine2 (Wakerone)", "loop.energy.8": "Loop: energy: 70-Welding-Electric-Micro1 (Wakerone)", "fire.rifle.6": "Rifle: BR AK47 Burst With Tail (Watson Wu)", "fire.rifle.7": "Rifle: BR XM8 Auto Distant Exterior (Watson Wu)", "bounce.casing.5": "Bounce: casing: Casing 50BMG Dirt (Watson Wu)", "fire.smg.8": "SMG: SMG MP7A1 Auto Tail Extra (Watson Wu)", "creature.1": "Creature: FUN MONSTER Cheeky sneaky find object 04 (Articulated Sounds)", "creature.2": "Creature: FUN MONSTER Jaja silly talk gibberish 10 (Articulated Sounds)", "creature.3": "Creature: FUN MONSTER Piggy bestial sad groan 02 (Articulated Sounds)", "creature.4": "Creature: FUN MONSTER Wooly cartoony laugh talk gibberish (Articulated Sounds)", "explosion.alt.4": "Explosion: GORE - Head Explode 6 (Articulated Sounds)", "impact.flesh.7": "Impact (flesh): GORE - WEAP - Shovel Whoosh Impact Gore 1 (Articulated Sounds)", "voice.14": "Voice: EMOTE Ashley, Woman, Anger Fight Grunt Big 02, Mic B (Articulated Sounds)", "voice.15": "Voice: EMOTE Liam, Child, Anger Fight Grunt Big 04, Mic A (Articulated Sounds)", "voice.16": "Voice: EMOTE Lily, Child, Trust Admiration 02, Mic B (Articulated Sounds)", "voice.17": "Voice: EMOTE Robert, Man, Curiosity 09, Mic A (Articulated Sounds)", "ambience.cold.1": "Ambience: cold: WINTER Forest day raven calls reverberating and other birds… (Articulated Sounds)", "ambience.cold.2": "Ambience: cold: WINTER Forest morning crow calls echoing and various birds… (Articulated Sounds)", "ambience.cold.3": "Ambience: cold: WINTER Forest night dark moon with distant wolves howls… (Articulated Sounds)", "ambience.cold.4": "Ambience: cold: WINTER Forest windy whistling blizzard snow with raven bird… (Articulated Sounds)", "ambience.scifi.17": "Ambience: scifi: Bluezone BC0233 ambience energy drone 020 (Bluezone Corporation)", "fx.12": "Sci-fi and magic: Bluezone BC0233 sound effect 014 (Bluezone Corporation)", "fx.13": "Sci-fi and magic: Bluezone BC0233 synth texture 001 (Bluezone Corporation)", "ambience.scifi.18": "Ambience: scifi: Bluezone BC0240 background command center ambience 002 (Bluezone Corporation)", "ambience.scifi.19": "Ambience: scifi: Bluezone BC0240 background exterior ambience 003 (Bluezone Corporation)", "ui.alt.17": "UI: Bluezone BC0240 interface 048 (Bluezone Corporation)", "vehicle.engine.ship.3": "Engine: ship: Bluezone BC0240 spaceship passby 017 (Bluezone Corporation)", "impact.metal.3": "Impact (metal): Bluezone BC0236 metal debris 055 (Bluezone Corporation)", "impact.metal.4": "Impact (metal): Bluezone BC0236 metal debris 097 (Bluezone Corporation)", "weapon.swing.1": "Swing: Bluezone BC0236 metal whoosh 021 (Bluezone Corporation)", "weapon.swing.2": "Swing: Bluezone BC0236 metal whoosh 037 (Bluezone Corporation)", "ambience.scifi.20": "Ambience: scifi: Bluezone BC0237 ambience 014 (Bluezone Corporation)", "explosion.alt.5": "Explosion: Bluezone BC0237 impact 017 (Bluezone Corporation)", "fx.14": "Sci-fi and magic: Bluezone BC0237 sound effect 001 (Bluezone Corporation)", "explosion.alt.6": "Explosion: Bluezone BC0237 transition whoosh hit 006 (Bluezone Corporation)", "ambience.rain.5": "Ambience: rain: Rain INT Car C4, Front seat, Moderate rain (Borg Sound)", "ambience.rain.6": "Ambience: rain: Rain INT Glass greenhouse 10m2 (Borg Sound)", "ambience.rain.7": "Ambience: rain: Rain INT Shed, Metal roof, Heavy rain increase (Borg Sound)", "door.alt.18": "Door: door lock 007 (3maze)", "door.alt.19": "Door: microwave door open 001 (3maze)", "door.alt.20": "Door: small fridge open 001 (3maze)", "break.alt.2": "Break: glass bottle smash 005 (3maze)", "impact.hard.2": "Impact (hard): layered material hit 035 (3maze)", "impact.melee.6": "Impact (melee): toon hit 022 (3maze)", "loop.machine.9": "Loop: machine: machine 004 (3maze)", "fx.15": "Sci-fi and magic: scifi glit fx 007 (3maze)", "fx.16": "Sci-fi and magic: spacecraft pad 006 (3maze)", "fx.17": "Sci-fi and magic: tape fx 001 (3maze)", "creature.5": "Creature: Alien Beast Deep - Medium 5 (Gage Freeman)", "creature.6": "Creature: Alien Beast Small - Short 7 (Gage Freeman)", "voice.18": "Voice: Deep Alien Robot - Long 2 (Gage Freeman)", "voice.19": "Voice: Female Alien Robot - Long 3 (Gage Freeman)", "creature.7": "Creature: Zombie Groan Pitched Down (6) (Glitchedtones)", "creature.8": "Creature: Zombie Subject B Groan (8) (Glitchedtones)", "creature.9": "Creature: Zombie Subject B Hiss (1) (Glitchedtones)", "creature.10": "Creature: Zombie Subject C Zombie Brat Groan (9) (Glitchedtones)", "impact.stone.4": "Impact (stone): Brick bricks shuffle impact several many moving laying cement… (Matt Script)", "impact.wood.3": "Impact (wood): impact wood debris fall hit 02 (Matt Script)", "ambience.wind.11": "Ambience: wind: Desert Soundscape - Wind - Loop (Olivier Girardot)", "impact.hard.3": "Impact (hard): Guns & Explosions Album - Bullet Impacts - Multiple 1 (Olivier Girardot)", "impact.stone.5": "Impact (stone): Rocks Falling from the Sky (Olivier Girardot)", "impact.flesh.8": "Impact (flesh): PM BB CLEAN STABS 20 (PMSFX)", "impact.flesh.9": "Impact (flesh): PM BB DESIGNED CINEMATIC CHOPS 19 (PMSFX)", "impact.flesh.10": "Impact (flesh): PM BB DESIGNED CINEMATIC CHOPS 25 (PMSFX)", "impact.flesh.11": "Impact (flesh): PM BB DESIGNED CINEMATIC TEXTURE FLESH GUSH 1 (PMSFX)", "ambience.rain.8": "Ambience: rain: PM ECR 1 Rain, City, Light, Thunder, Peel (PMSFX)", "ambience.rain.9": "Ambience: rain: PM ECR 6 Rain, City, Medium, Drippy, Distant Rumble, AC Hum (PMSFX)", "door.alt.21": "Door: PM HD Designed 01 Doors, Old, Wooden, Scary, Horror, Open… (PMSFX)", "door.alt.22": "Door: PM HD Designed 45 Doors, Old, Wooden, Scary, Horror, Close… (PMSFX)", "door.alt.23": "Door: PM HD Source 39 Door, Close, Long Creak, Creaking (PMSFX)", "door.alt.24": "Door: PM HD Source 99 Door, Knob, Twist, Turn (PMSFX)", "foley.vehicle.1": "Vehicle foley: Dodge A100 t14 Var SFX Door Open Classic Interior Mix (Pole Position)", "vehicle.engine.car.2": "Engine: car: Dodge A100 t6 Onbrd Medium Drive Decelerate Stop Off Exhaust Mix (Pole Position)", "vehicle.engine.car.3": "Engine: car: Dodge A100 t7 Ext Fast Up Reverse Stop Away By x2 ORTF MKH8040 (Pole Position)", "vehicle.engine.car.4": "Engine: car: Jeep SRT8 t10 Ext Fast By Distant LS5 (Pole Position)", "vehicle.engine.car.5": "Engine: car: Jeep SRT8 t11 Onbrd Start Drive Gearshifts Exhaust Center… (Pole Position)", "vehicle.engine.car.6": "Engine: car: Jeep SRT8 t9 Onbrd Fast Drive Short Stop Engine Right DPA4061 (Pole Position)", "impact.body.3": "Impact (body): RL bodyfall Dirt M4 Close Stereo Hard Impact 10 (Red Libraries)", "impact.body.4": "Impact (body): RL bodyfall Metal Grid M3 Close Stereo Hard Impact 07 (Red Libraries)", "impact.body.5": "Impact (body): RL bodyfall Wood Rustic M2 Distant Mono Soft Impact 07 (Red Libraries)", "impact.stone.6": "Impact (stone): BROKEN - CK - BEAM Wood Ceiling Drop On Concrete (Rock The Speakerbox)", "explosion.alt.7": "Explosion: BROKEN - CK - EXPLOSION Boomy Crack (Rock The Speakerbox)", "break.alt.3": "Break: BROKEN - DESIGNED - MINE SHAFT Wood Metal Stress Very Long 06 (Rock The Speakerbox)", "impact.wood.4": "Impact (wood): BROKEN - DESIGNED - WOOD Break Small (Rock The Speakerbox)", "foley.15": "Foley: HERO - CK - ARMOR Leather Walk (Rock The Speakerbox)", "ambience.crowd.1": "Ambience: crowd: HERO - CK - CROWD Fight 02 (Rock The Speakerbox)", "reload.handling.4": "Handling: HERO - DESIGNED - SWORD Unsheathe (Rock The Speakerbox)", "door.alt.25": "Door: HERO - DESIGNED - TOMB Slide Open (Rock The Speakerbox)", "impact.melee.7": "Impact (melee): MELEE - CK - FLOG Leather Hit Smack 01 (Rock The Speakerbox)", "weapon.swing.3": "Swing: MELEE - CK - ROPE WHOOSH Fast Light 01 (Rock The Speakerbox)", "impact.melee.8": "Impact (melee): MELEE - DESIGNED - BASEBALL BAT Aluminum Hit Head (Rock The Speakerbox)", "impact.melee.9": "Impact (melee): MELEE - DESIGNED - HEADBUTT Crack (Rock The Speakerbox)", "explosion.alt.8": "Explosion: SORCERY - CK - EFFECT Reverse Explosion 02 (Rock The Speakerbox)", "loop.fire.4": "Loop: fire: SORCERY - CK - SIZZLE Water On Pan Medium 02 (Rock The Speakerbox)", "fx.18": "Sci-fi and magic: SORCERY - DESIGNED - MAGIC BLACK Summon Necromancer (Rock The Speakerbox)", "ui.alt.18": "UI: Calculation digital processing 06 (Sound Ex Machina)", "loop.alarm.3": "Loop: alarm: Notification alarm subtle signal periodic loop 01 (Sound Ex Machina)", "ui.alt.19": "UI: Notification futuristic beep 05 (Sound Ex Machina)", "ui.alt.20": "UI: Select heavy complex hi-tech tone 01 (Sound Ex Machina)", "impact.flesh.12": "Impact (flesh): Attack Gore Flesh Rip 01", "impact.flesh.13": "Impact (flesh): Melee Deep Wound 05", "voice.20": "Voice: VO 001 Female Laugh 03", "voice.21": "Voice: VO 001 Female Pain 20", "impact.hard.4": "Impact (hard): The Captain's Shield Metal Hit 5 (2496SoundEffects)", "voice.22": "Voice: Cover Me I'm Reloading (344 Audio)", "voice.23": "Voice: Don't Give Up (344 Audio)", "voice.24": "Voice: Grunts 16 (344 Audio)", "voice.25": "Voice: Tango Spotted (344 Audio)", "ambience.crowd.2": "Ambience: crowd: Battle Cry, Charge, Screams, Army Attacking, Running 1 (344 Audio)", "voice.26": "Voice: Female Warrior 3 Scream, Battle, War, Cry, Fight, Shout 3 (344 Audio)", "voice.27": "Voice: Male Warrior 2 Scream, Battle, War, Cry, Fight, Shout 3 (344 Audio)", "weapon.swing.4": "Swing: Sword Scrapes Multiple, Battle, Metal, Slash, Draw (344 Audio)", "door.alt.26": "Door: Dungeon Door Open, Close, Locked (344 Audio)", "door.alt.27": "Door: Exterior Metal Door Gate Bolt Latch 7 (344 Audio)", "door.alt.28": "Door: Exterior Metal Door Gate Close, Rattle 2 (344 Audio)", "door.alt.29": "Door: Knocking On Heavy Door 1 (344 Audio)", "voice.28": "Voice: Activate Laser (344 Audio)", "voice.29": "Voice: Code Authorised (344 Audio)", "voice.30": "Voice: Humans Are All The Same (344 Audio)", "voice.31": "Voice: Incoming Fire (344 Audio)", "voice.32": "Voice: Female Ghostly Breath, Reverse, Exhale, Air, Spirit… (344 Audio)", "voice.33": "Voice: Ghostly Presence, Angelic, Vocal, Layer, Creepy, Horror 4 (344 Audio)", "voice.34": "Voice: Male Ghostly Voice, Hide, Creepy, Air, Spirit, Ethereal, Wet (344 Audio)", "voice.35": "Voice: Piercing Riser, Harsh, Metallic, Layer, Creepy, Horror 7 (344 Audio)", "water.splash.alt.1": "Splash: LIQUID HIT Lake, Branch, Splash, Lake, Seaweed in Water… (Articulated Sounds)", "fx.19": "Sci-fi and magic: MAGIC ENERGY Texture, Complex, Particles, Zap, Sparks… (Articulated Sounds)", "fx.20": "Sci-fi and magic: MAGIC GENERIC Texture, Shimmer, Processed Glass, Reversed… (Articulated Sounds)", "fx.21": "Sci-fi and magic: FMW Weapon Foley SciFi Texture 05 (Audio Summoners)", "impact.hard.5": "Impact (hard): FMW Weapon Hit10C (Audio Summoners)", "ui.alt.21": "UI: FMW Weapon Layer Interface 40 (Audio Summoners)", "creature.11": "Creature: Corroded Thorat Mono (Audiomeals)", "creature.12": "Creature: Creature Snarl 2 Mono (Audiomeals)", "creature.13": "Creature: Dinosaur Growl 3 Mono (Audiomeals)", "creature.14": "Creature: Talking Mutant 1 Mono (Audiomeals)", "vehicle.engine.jet.2": "Engine: jet: Planes - 10 - Takeoff - AB (aXLsound)", "explosion.alt.9": "Explosion: Planes - 10 - Takeoff - BOOM (aXLsound)", "vehicle.engine.jet.3": "Engine: jet: Planes - 10 - Takeoff - C (aXLsound)", "vehicle.engine.jet.4": "Engine: jet: Planes - 10 - Takeoff - LR (aXLsound)", "ambience.wind.12": "Ambience: wind: Scotch - air tone quiet nature airy wind presence deserted… (aXLsound)", "ambience.water.5": "Ambience: water: Scotch - loch lochy small quiet waves wavelets ripple lake… (aXLsound)", "ambience.water.6": "Ambience: water: Scotch - loch lochy small quiet waves wavelets ripple lake… (aXLsound)", "ambience.water.7": "Ambience: water: Scotch - loch lochy small quiet waves wavelets ripple lake… (aXLsound)", "ui.alt.22": "UI: Button Press-007 (Bart Kamski)", "ui.alt.23": "UI: Camera Flash Open-001 (Bart Kamski)", "ui.alt.24": "UI: Electronic Knob Multi Turns Slow-016 (Bart Kamski)", "ui.alt.25": "UI: Wall Light Double Switch Off-004 (Bart Kamski)", "ambience.scifi.21": "Ambience: scifi: Bluezone BC0257 ambience 011 (Bluezone)", "fx.22": "Sci-fi and magic: Bluezone BC0257 texture 013 (Bluezone)", "fx.23": "Sci-fi and magic: Bluezone BC0257 texture sonar (Bluezone)", "foley.16": "Foley: Bluezone BC0261 mountain dweller creature orc footstep mud… (Bluezone)", "creature.15": "Creature: Bluezone BC0261 mountain dweller creature orc grunt 003 (Bluezone)", "impact.melee.10": "Impact (melee): Bluezone BC0261 mountain dweller tool axe whoosh impact 003 (Bluezone)", "water.splash.alt.2": "Splash: Bluezone BC0256 water splash 008 (Bluezone)", "water.splash.alt.3": "Splash: Bluezone BC0256 water splash distant 007 (Bluezone)", "ambience.water.8": "Ambience: water: Bluezone BC0259 wilderness flowing water river 002 (Bluezone)", "ambience.water.9": "Ambience: water: Bluezone BC0259 wilderness flowing water stream 001 01 (Bluezone)", "ambience.water.10": "Ambience: water: Bluezone BC0259 wilderness flowing water waterfall small 002 (Bluezone)", "vehicle.engine.bike.1": "Engine: bike: 04 Royal Enfield,Bullet,Kick,Single (Bombay Sonic)", "vehicle.engine.bike.2": "Engine: bike: 19 Royal Enfield,Bullet,Kick,Start,Rev,Idle,Stop (Bombay Sonic)", "vehicle.engine.bike.3": "Engine: bike: 38 Royal Enfield,Bullet,Pass By,Slow (Bombay Sonic)", "vehicle.engine.bike.4": "Engine: bike: 56 Royal Enfield,Bullet,Very Slow,Approach,Squeak,Idle,Stop (Bombay Sonic)", "loop.energy.9": "Loop: energy: Magic Ambience Electricity01 (David Dumais Audio)", "fire.arc.1": "Arc: Magic Spells CastLong Electricity11 (David Dumais Audio)", "fire.arc.1.fast": "Arc: Magic Spells CastLong Electricity11, short (fast fire) (David Dumais Audio)", "loop.magic.1": "Loop: magic: Magic Ambience Ice05 (David Dumais Audio)", "loop.magic.2": "Loop: magic: Magic Ambience Ice09 (David Dumais Audio)", "loop.energy.10": "Loop: energy: Magic Bonus ElectricityLoop33 (David Dumais Audio)", "fx.24": "Sci-fi and magic: Magic Transformation03 (David Dumais Audio)", "creature.16": "Creature: Monster11 Mouth2 (David Dumais Audio)", "creature.17": "Creature: Monster1 Breathing3 (David Dumais Audio)", "creature.18": "Creature: Monster4 Call2 (David Dumais Audio)", "creature.19": "Creature: Monster9 Death10 (David Dumais Audio)", "fx.25": "Sci-fi and magic: Computers DDM4 (David Dumais Audio)", "fx.26": "Sci-fi and magic: Data Processing DDM6 (David Dumais Audio)", "fx.27": "Sci-fi and magic: PowerDown DDM19 (David Dumais Audio)", "fx.28": "Sci-fi and magic: Scanning DDM3 (David Dumais Audio)", "loop.magic.3": "Loop: magic: Magic Ambience Spells Menacing05 (David Dumais Audio)", "fx.29": "Sci-fi and magic: Magic Spells CastLong Combo Dark02 (David Dumais Audio)", "fx.30": "Sci-fi and magic: Magic Spells Impact Creation20 (David Dumais Audio)", "ui.alt.26": "UI: Access Denied High DDM16 (David Dumais Audio)", "ui.alt.27": "UI: Bleeps Blops Clicks DDM29 (David Dumais Audio)", "ui.alt.28": "UI: Transitions Low DDM16 (David Dumais Audio)", "ui.alt.29": "UI: Various UI DDM13 (David Dumais Audio)", "fx.31": "Sci-fi and magic: Computer Device Power Up Activation Conformation Lo-Fi 06 (Effectsworks)", "fx.32": "Sci-fi and magic: Computer Processing Electronic Long 06 (Effectsworks)", "ui.alt.30": "UI: Deny Access Signal Lo-fi 12 (Effectsworks)", "ui.alt.31": "UI: Micro UI Readout Sound Mechanical 10 (Effectsworks)", "fire.rifle.8": "Rifle: AK0405 AK-74 rear long distance burst 05 rounds (FLYSOUND)", "fire.rifle.9": "Rifle: AKSD0854 AK-74 spot D far burst 03 rounds (FLYSOUND)", "vehicle.engine.tank.7": "Engine: tank: TFF0202 TANK T-44 Exhaust Pipe Start Idle Stop (FLYSOUND)", "vehicle.engine.tank.8": "Engine: tank: TFF0503 TANK T-44 SPOT A LR Start Medium Drive and Approach Stop (FLYSOUND)", "vehicle.engine.tank.9": "Engine: tank: TFF0905 TANK T-44 Track Medium Revs Accelerated Fast Drive… (FLYSOUND)", "vehicle.engine.truck.1": "Engine: truck: URL0104 Truck Ural Spot A Start Idle Stop Front Perspective (FLYSOUND)", "vehicle.engine.truck.2": "Engine: truck: URL1205 Truck Ural Start Idle Fast Drive Away Approach Stop… (FLYSOUND)", "vehicle.engine.truck.3": "Engine: truck: URL1409A Truck Ural Spot A Driveby Close Perspective (FLYSOUND)", "vehicle.engine.truck.4": "Engine: truck: URL1711A Truck Ural Spot A Details Air Exterior (FLYSOUND)", "fx.33": "Sci-fi and magic: 07 Driving downhill first gear distance 10m 5m driving behind… (Ivo Vicic)", "foley.vehicle.2": "Vehicle foley: 108 Interior traffic light stop urban rain (Ivo Vicic)", "foley.vehicle.3": "Vehicle foley: 119 Exterior vipers on fast LOOP (Ivo Vicic)", "foley.vehicle.4": "Vehicle foley: 56 Interior Front door lock button lock unlock mono position 02 (Ivo Vicic)", "ambience.rain.10": "Ambience: rain: 01 Rain urban gentle 1 MS STEREO (Ivo Vicic)", "ambience.rain.11": "Ambience: rain: 102 Rain cave entrance waterdrops MS STEREO (Ivo Vicic)", "ambience.rain.12": "Ambience: rain: 22 Rain drainage pit MS STEREO (Ivo Vicic)", "ambience.rain.13": "Ambience: rain: 92 Rain mountain cabin porch MS STEREO (Ivo Vicic)", "foley.17": "Foley: Hoof 2 Rocks Gallop-4-Step (Joshua Reinhardt)", "foley.18": "Foley: Paw 1 Wood Trot-Walk (Joshua Reinhardt)", "foley.19": "Foley: TackleHeavy 3 Movement Scrape-Long (Joshua Reinhardt)", "foley.20": "Foley: Tallons Concrete Gallop-3-Step (Joshua Reinhardt)", "weapon.swing.5": "Swing: Whip sound 21 (Olivier Girardot)", "creature.20": "Creature: MR - Banshee Damage VO 07 (Phase 4 Libraries)", "creature.21": "Creature: MR - Insect Creature Attack VO 02 (Phase 4 Libraries)", "creature.22": "Creature: MR - Orc Attack VO 04 (Phase 4 Libraries)", "creature.23": "Creature: MR - Swamp Fish Creature Damage VO 08 (Phase 4 Libraries)", "impact.flesh.14": "Impact (flesh): PM BBI Bullet Impact Hit Body Flesh 25 (PMSFX)", "impact.melee.11": "Impact (melee): PM LB DESIGNED GRAB BLOCK THROW 7 (PMSFX)", "impact.melee.12": "Impact (melee): PM LB DESIGNED PUNCH SIMPLE CLEAN DEEP 48 (PMSFX)", "impact.flesh.15": "Impact (flesh): PM LB SOURCE FLESH DROPS ORANGES MKH8060 6 (PMSFX)", "impact.flesh.16": "Impact (flesh): PM LB SOURCE PUNCH SMACK LETTUCE WITHCONTACTMIC ENHANCED… (PMSFX)", "fx.34": "Sci-fi and magic: PM NANOTECH COMPLEX 5 Robotic, Robot, Cyber, Tech, Nano… (PMSFX)", "fx.35": "Sci-fi and magic: PM NANOTECH COMPLEX SHORT REVERSED 23 Robotic, Robot, Cyber… (PMSFX)", "fx.36": "Sci-fi and magic: PM NANOTECH ONESHOT 56 Robotic, Robot, Cyber, Tech, Nano… (PMSFX)", "impact.stone.7": "Impact (stone): PM SB DESIGNED IMPACT 116 Impact brick rock dirt gravel… (PMSFX)", "foley.21": "Foley: PM SDGS 113 Footstep Step Dry Grass Shrubs Pine Needles Meadow (PMSFX)", "foley.22": "Foley: PM SDGS 14 Footstep Step Dry Grass Shrubs Pine Needles Meadow (PMSFX)", "foley.23": "Foley: PM SDGS 186 Footstep Step Dry Grass Shrubs Pine Needles Meadow (PMSFX)", "foley.24": "Foley: PM SDGS 213 Footstep Step Dry Grass Skid Drag (PMSFX)", "vehicle.engine.bike.5": "Engine: bike: Arctic Cat, SVX450, t3, Onbrd, Start, Fast, Drive, Stop, Off… (Pole Position)", "vehicle.engine.bike.6": "Engine: bike: Arctic Cat, SVX450, t7, Ext, Medium, Various, MS Decoded, RSM191 (Pole Position)", "fire.pistol.4": "Pistol: M1911A1, Firing, t2, 200m, Front, Target, M10 (Pole Position)", "vehicle.engine.tank.10": "Engine: tank: M10, Tank, t1, Ext, Slow, By, x2, DPA4021 (Pole Position)", "vehicle.engine.tank.11": "Engine: tank: M10, Tank, t12, Onbrd, Idle, Various, Tracks, 1, Left, E935 (Pole Position)", "vehicle.engine.tank.12": "Engine: tank: M10, Tank, t5, Onbrd, Start, Fast, Drive, Stop, Off, Tracks… (Pole Position)", "reload.handling.5": "Handling: MG 42, Handling, Top Cover Up, 1m, Right, MKH8060 (Pole Position)", "fire.smg.9": "SMG: MP 40, Firing, t1, 250m, Holophone (Pole Position)", "voice.36": "Voice: VOXMale Boxer Level Up 1 (344 Audio)", "voice.37": "Voice: VOXMale Male Adventurer, Active Yell 19 (344 Audio)", "voice.38": "Voice: VOXMale Warrior Opponent Attack, 'Ai yah' 2 (344 Audio)", "voice.39": "Voice: VOXFem Anime, Adult Warrior Breaths 40 (344 Audio)", "voice.40": "Voice: VOXFem Anime, Schoolgirl Fight Exhale 15 (344 Audio)", "voice.41": "Voice: VOXFem Anime, Warrior Elf Princess Aggressive Yell (344 Audio)", "impact.melee.13": "Impact (melee): FGHTGrab Choking, Tension 03 (344 Audio)", "impact.melee.14": "Impact (melee): FGHTImpt 4 x Punch, Body 02 (344 Audio)", "creature.24": "Creature: ANMLRept Hatchling Calling Out (344 Audio)", "creature.25": "Creature: ANMLRept Raptor Flair (344 Audio)", "creature.26": "Creature: ANMLRept T Rex (344 Audio)", "creature.27": "Creature: ANMLRept Dinosaur Eating Meat 01 (344 Audio)", "creature.28": "Creature: ANMLRept Dinosaur Egg Hatching 02 (344 Audio)", "creature.29": "Creature: ANMLRept Large Herbivore Roar 01 (344 Audio)", "creature.30": "Creature: ANMLDog Dog Barks, Multiple, Indoors, Perspective, (344 Audio)", "creature.31": "Creature: ANMLDog Dog Shuffle, Grunt, Movement, Lying Down (344 Audio)", "impact.metal.5": "Impact (metal): WEAPArmr Metal Shield Spin On Floor, Buckler MKH (344 Audio)", "impact.melee.15": "Impact (melee): WEAPBlnt Spear And Stick Impact, Wooden MKH 2 (344 Audio)", "impact.melee.16": "Impact (melee): WEAPSwrd Sword Slide Cuts, Metallic, Impact CM4 2 (344 Audio)", "explosion.alt.10": "Explosion: Woosh Debris (Cinematic Sound Design)", "weapon.swing.6": "Swing: METLFric SWING SCRAPE Swift Melee Weapon Swing With A Long… (David Dumais Audio)", "impact.melee.17": "Impact (melee): METLImpt METAL SWING HIT Weapon Swing To Metallic Body Impact… (David Dumais Audio)", "impact.melee.18": "Impact (melee): SWSH SWING IMPACTS Quick Heavy Weapon Swing To Thud Impact… (David Dumais Audio)", "weapon.swing.7": "Swing: WEAPWhip WHIP Snap Crack 05 (David Dumais Audio)", "break.alt.4": "Break: GLASMvmt Whoosh Glass Crystal Fragments Sharp Shards Dry 05… (Epic Stock Media)", "reload.handling.6": "Handling: PPSh41, Handling, Pulling Back Bolt, MKH416 (Pole Position)", "vehicle.engine.car.7": "Engine: car: Toyota Land Cruiser t14 Var SFX Hood Various Engine Center… (Pole Position)", "vehicle.engine.car.8": "Engine: car: Toyota Land Cruiser t1 Ext Start Slow Away Up Reverse Stop… (Pole Position)", "vehicle.engine.car.9": "Engine: car: Toyota Land Cruiser t3 Onbrd Start Fast Drive Stop Reverse… (Pole Position)", "bounce.casing.6": "Bounce: casing: 6 35 GFL - Casings Shell & Cartridges - Drop bounce and roll… (SculpTunes)", "bounce.casing.7": "Bounce: casing: 7 62 x 39 PPU - Casings Shell & Cartdridges - Impact and Roll… (SculpTunes)", "bounce.casing.8": "Bounce: casing: 9 mm x 21 - Casings Shell & Cartdridges - Roll on Concrete… (SculpTunes)", "bounce.casing.9": "Bounce: casing: Cartridges and Casings Shell - drop on Carpeted Floor… (SculpTunes)", "foley.25": "Foley: CLOTHING MATERIAL MOVEMENT 08 (Shapeforms)", "impact.melee.19": "Impact (melee): IMPACT LOW THUD 10 (Shapeforms)", "impact.melee.20": "Impact (melee): PUNCH DESIGNED LIGHT 78 (Shapeforms)", "impact.melee.21": "Impact (melee): PUNCH PERCUSSIVE HEAVY 06 (Shapeforms)", "loop.machine.10": "Loop: machine: AMBIENCE Engine Room 03 (SmartSoundFX)", "vehicle.engine.ship.4": "Engine: ship: SPACESHIP Fly By Big Long Rumble 01 (SmartSoundFX)", "impact.melee.22": "Impact (melee): IMPACT DARK Epic Punch 01 (SmartSoundFX)", "weapon.swing.8": "Swing: WHOOSH AIR Steady Smooth 02 (SmartSoundFX)" };
const STORAGE_KEY = "tt.weaponManager.v1";
const FILES = /* @__PURE__ */ Object.assign({ "../../../../content/weapons/amarillo.json": __vite_glob_0_0, "../../../../content/weapons/apc9.json": __vite_glob_0_1, "../../../../content/weapons/arc_caster.json": __vite_glob_0_2, "../../../../content/weapons/arena_disc.json": __vite_glob_0_3, "../../../../content/weapons/auto_shotgun.json": __vite_glob_0_4, "../../../../content/weapons/baseball_bat.json": __vite_glob_0_5, "../../../../content/weapons/battle_axe.json": __vite_glob_0_6, "../../../../content/weapons/battle_rifle.json": __vite_glob_0_7, "../../../../content/weapons/blast_rockets.json": __vite_glob_0_8, "../../../../content/weapons/blaster_x42.json": __vite_glob_0_9, "../../../../content/weapons/bubble_blaster.json": __vite_glob_0_10, "../../../../content/weapons/builder.json": __vite_glob_0_11, "../../../../content/weapons/burst_rifle.json": __vite_glob_0_12, "../../../../content/weapons/compact_carbine.json": __vite_glob_0_13, "../../../../content/weapons/covert_pistol.json": __vite_glob_0_14, "../../../../content/weapons/crossbow.json": __vite_glob_0_15, "../../../../content/weapons/desert_carbine.json": __vite_glob_0_16, "../../../../content/weapons/disc_launcher.json": __vite_glob_0_17, "../../../../content/weapons/duty_pistol.json": __vite_glob_0_18, "../../../../content/weapons/families.json": __vite_glob_0_19, "../../../../content/weapons/flak.json": __vite_glob_0_20, "../../../../content/weapons/flamethrower.json": __vite_glob_0_21, "../../../../content/weapons/flare_gun.json": __vite_glob_0_22, "../../../../content/weapons/flintlock_pistol.json": __vite_glob_0_23, "../../../../content/weapons/freeze_ray.json": __vite_glob_0_24, "../../../../content/weapons/gilded_pistol.json": __vite_glob_0_25, "../../../../content/weapons/gladiator_shield.json": __vite_glob_0_26, "../../../../content/weapons/gladius.json": __vite_glob_0_27, "../../../../content/weapons/goo_gun.json": __vite_glob_0_28, "../../../../content/weapons/grapple.json": __vite_glob_0_29, "../../../../content/weapons/guided.json": __vite_glob_0_30, "../../../../content/weapons/hand_cannon.json": __vite_glob_0_31, "../../../../content/weapons/heart_taser.json": __vite_glob_0_32, "../../../../content/weapons/heat_rpg.json": __vite_glob_0_33, "../../../../content/weapons/hornet.json": __vite_glob_0_34, "../../../../content/weapons/jungle_carbine.json": __vite_glob_0_35, "../../../../content/weapons/katana.json": __vite_glob_0_36, "../../../../content/weapons/knife.json": __vite_glob_0_37, "../../../../content/weapons/laser_blaster.json": __vite_glob_0_38, "../../../../content/weapons/laser_rifle.json": __vite_glob_0_39, "../../../../content/weapons/launcher.json": __vite_glob_0_40, "../../../../content/weapons/lever_action.json": __vite_glob_0_41, "../../../../content/weapons/lmg.json": __vite_glob_0_42, "../../../../content/weapons/m1_garand.json": __vite_glob_0_43, "../../../../content/weapons/machine_pistol.json": __vite_glob_0_44, "../../../../content/weapons/marksman.json": __vite_glob_0_45, "../../../../content/weapons/medi_beam.json": __vite_glob_0_46, "../../../../content/weapons/medkit.json": __vite_glob_0_47, "../../../../content/weapons/micro_uzi.json": __vite_glob_0_48, "../../../../content/weapons/mount_mg.json": __vite_glob_0_49, "../../../../content/weapons/mount_rockets.json": __vite_glob_0_50, "../../../../content/weapons/nailgun.json": __vite_glob_0_51, "../../../../content/weapons/nova6.json": __vite_glob_0_52, "../../../../content/weapons/oil_slicker.json": __vite_glob_0_53, "../../../../content/weapons/p90.json": __vite_glob_0_54, "../../../../content/weapons/pistol.json": __vite_glob_0_55, "../../../../content/weapons/plasma.json": __vite_glob_0_56, "../../../../content/weapons/pulse_pistol.json": __vite_glob_0_57, "../../../../content/weapons/railgun.json": __vite_glob_0_58, "../../../../content/weapons/revolver.json": __vite_glob_0_59, "../../../../content/weapons/rifle.json": __vite_glob_0_60, "../../../../content/weapons/riot_shield.json": __vite_glob_0_61, "../../../../content/weapons/rockets.json": __vite_glob_0_62, "../../../../content/weapons/runebreaker.json": __vite_glob_0_63, "../../../../content/weapons/sawed_off.json": __vite_glob_0_64, "../../../../content/weapons/scimitar.json": __vite_glob_0_65, "../../../../content/weapons/scorpion_evo.json": __vite_glob_0_66, "../../../../content/weapons/sentry_arc.json": __vite_glob_0_67, "../../../../content/weapons/sentry_gun.json": __vite_glob_0_68, "../../../../content/weapons/shotgun.json": __vite_glob_0_69, "../../../../content/weapons/singularity.json": __vite_glob_0_70, "../../../../content/weapons/smg.json": __vite_glob_0_71, "../../../../content/weapons/sniper.json": __vite_glob_0_72, "../../../../content/weapons/space_shield.json": __vite_glob_0_73, "../../../../content/weapons/spear.json": __vite_glob_0_74, "../../../../content/weapons/speeder_guns.json": __vite_glob_0_75, "../../../../content/weapons/squad_rifle.json": __vite_glob_0_76, "../../../../content/weapons/swarm.json": __vite_glob_0_77, "../../../../content/weapons/tank_cannon.json": __vite_glob_0_78, "../../../../content/weapons/twin_rifle.json": __vite_glob_0_79, "../../../../content/weapons/woodland_smg.json": __vite_glob_0_80, "../../../../content/weapons/zulu_shield.json": __vite_glob_0_81 });
const DESCRIPTIONS = {};
const DESIGN = {};
for (const [path, file] of Object.entries(FILES)) {
  const notes = file.notes;
  const id = `core.${path.replace(/^.*\//, "").replace(/\.json$/, "")}`;
  if (notes?.description) DESCRIPTIONS[id] = notes.description;
  if (notes?.design) DESIGN[id] = notes.design;
}
const descriptionOf = (id) => DESCRIPTIONS[id] ?? "";
const designNoteOf = (id) => DESIGN[id] ?? "";
function weaponList() {
  return Object.values(CORE_WEAPONS).sort((a, b) => (a.slot || 99) - (b.slot || 99) || a.displayName.localeCompare(b.displayName));
}
const infoOf = (def) => weaponInfo(def, def.family ? FAMILY_DEFAULTS[def.family] : null);
function currentStat(def, path) {
  const gp = gunplayOf(def);
  const [head, leaf] = path.split(".");
  const from = (o) => getPath(o, leaf);
  switch (head) {
    case "falloff":
      return from(gp.falloff);
    case "accuracy":
      return from(gp.accuracy);
    case "kick":
      return from(gp.kick);
    case "ballistic":
      return from(gp.ballistic ?? def.ballistic ?? (def.family ? FAMILY_DEFAULTS[def.family].ballistic : null));
    case "handling":
      return from(gp.handling);
    case "headshot":
      return gp.head;
    case "reload":
      return from(def.reload);
    default:
      return getPath(def, path);
  }
}
function currentSound(def, slot) {
  if (slot === "fire") return def.view.sound ?? `fire.${def.id.replace(/^core\./, "")}`;
  if (slot === "alt") return def.view.altShot?.sound ?? null;
  if (slot === "explosion") return def.view.explosionSound ?? NO_SOUND;
  if (slot === "impact") return def.view.impactSound ?? NO_SOUND;
  if (slot === "active") return activeSoundOf(def.view.activeSound, activeSoundUse(def.projectile, def.alt?.projectile)) ?? NO_SOUND;
  return def.view.reloadSound ?? "reload.start";
}
function activeUseText(p, alt) {
  const use = activeSoundUse(p, alt);
  if (!use) return "";
  if (use === "lying") return "while it lies burning, until the strike";
  return { fire: "while its fire burns", toxic: "while its gas cloud lasts", goo: "while its goo lies", oil: "while its oil lies (burning oil is a fire)", singularity: "while its gravity field pulls", smoke: "while its smoke pours out" }[use.zone];
}
const weaponBlowsUp = (def) => blowsUp(def.projectile) || blowsUp(def.alt?.projectile);
const soundSlots = (def) => SOUND_SLOTS.filter((s) => (s !== "alt" || !!def.view.altShot) && (s !== "explosion" || weaponBlowsUp(def)) && (s !== "active" || hasActive(def.projectile, def.alt?.projectile)));
const SLOT_LABELS = { fire: "Fire", alt: "Alt-fire", reload: "Reload", explosion: "Explosion", impact: "Impact", active: "Active" };
function slotSoundLabel(slot, id) {
  if (id !== NO_SOUND) return soundLabel(id);
  return slot === "explosion" ? "None (the shared explosion)" : slot === "impact" ? "None (the surface's own)" : slot === "active" ? "None (silent)" : "None";
}
const clone = (v) => JSON.parse(JSON.stringify(v));
function editedDef(def, e) {
  if (isEmptyEdit(e)) return def;
  const d = clone(def);
  if (e.name !== void 0) d.displayName = e.name.trim() || def.displayName;
  if (e.category !== void 0) d.category = e.category;
  if (e.hidden !== void 0) d.hidden = e.hidden || void 0;
  const s = e.sounds ?? {};
  if (s.fire) d.view.sound = s.fire;
  if (s.alt && d.view.altShot) d.view.altShot.sound = s.alt;
  if (s.reload) d.view.reloadSound = s.reload;
  if (s.explosion) d.view.explosionSound = s.explosion === NO_SOUND ? void 0 : s.explosion;
  if (s.impact) d.view.impactSound = s.impact === NO_SOUND ? void 0 : s.impact;
  if (s.active) d.view.activeSound = s.active;
  for (const [path, v] of Object.entries(e.stats ?? {})) {
    const [head, leaf] = path.split(".");
    if (!leaf) {
      d[head] = v;
      continue;
    }
    const famFalloff = def.family ? FAMILY_DEFAULTS[def.family].falloff : null;
    const base = d[head] ?? (head === "falloff" ? { ...famFalloff } : {});
    d[head] = { ...base, [leaf]: v };
  }
  return d;
}
function canJoinSet(id) {
  const w = CORE_WEAPONS[id];
  if (!w?.category) return "it has no category (tools, mode-only weapons and mounted guns are never in a set)";
  if (!(w.slot >= 1)) return "a mounted gun (slot 0) is never in a set";
  if (!CORE_ITEMS.some((i) => i.effect.kind === "weapon" && i.effect.weapon === id)) return "it has no pickup, so a set's pickups couldn't hold it";
  return null;
}
function setsOf(def, e) {
  return WEAPON_SET_IDS.map((sid) => {
    const set = WEAPON_SET_DEFS[sid];
    if (set.weapons === void 0) return { id: sid, name: set.name, editable: false, member: true, note: "leaves weapons as placed" };
    if (set.weapons === "all") return { id: sid, name: set.name, editable: false, member: !!def.category && def.slot >= 1 && !canJoinSet(def.id), note: "every weapon a pickup can hold" };
    const listed = set.weapons.includes(def.id);
    const locked = set.spawn?.includes(def.id) ? "everyone spawns with it" : set.sniper === def.id ? "sniper bots carry it" : void 0;
    const member = e?.sets?.[sid] ?? listed;
    return { id: sid, name: set.name, editable: !locked && (listed || !canJoinSet(def.id)), member, ...locked ? { locked } : {} };
  });
}
const STARTING = new Set(Object.values(DEFAULT_RULES).flatMap((r) => r.startingWeapons));
function hideBlockers(id) {
  const out = [];
  if (STARTING.has(id)) out.push("a mode's starting weapon");
  for (const sid of WEAPON_SET_IDS) {
    const s = WEAPON_SET_DEFS[sid];
    if (s.spawn?.includes(id)) out.push(`the ${s.name} set spawns with it`);
    if (s.sniper === id) out.push(`the ${s.name} set's sniper gun`);
  }
  if (id === "core.rifle") out.push("Roulette's fallback signature");
  return [...new Set(out)];
}
const SOUND_IDS = Object.keys(soundManifest.sounds).sort();
const SOUND_DEFS = soundManifest.sounds;
const SCIFI = /^fire\.(plasma|pulse|laser|railgun|arc|freeze|vortex|disc|bubble|goo|flame|nail)(\.|$)/;
const LAUNCH = /^fire\.(launcher|rockets|swarm|flare|flak)(\.|$)/;
const soundLabel = (id) => soundLabels[id] ?? id;
function soundGroups() {
  const groups = [
    ["Guns", (id) => id.startsWith("fire.") && !SCIFI.test(id) && !LAUNCH.test(id) && !SOUND_DEFS[id]?.synth],
    ["Sci-fi and energy", (id) => SCIFI.test(id) && !SOUND_DEFS[id]?.synth],
    ["Launchers and rockets", (id) => LAUNCH.test(id) && !SOUND_DEFS[id]?.synth],
    ["Synthesised weapon sounds", (id) => id.startsWith("fire.") && !!SOUND_DEFS[id]?.synth],
    ["Reload and handling", (id) => /^(reload\.|weapon\.|dryfire$|throw$|knife\.)/.test(id)],
    ["Impacts and explosions", (id) => /^(impact\.|explosion|break\.|glass\.|blood\.|bounce\.)/.test(id)],
    ["Loops: fires, hisses, fields, engines, ambience", (id) => /^(loop\.|vehicle\.engine|ambience\.)/.test(id)],
    // Sonniss pass 4 (2026-11-29): the rest of the owner's bundle files, all picker-only (docs/AUDIO.md).
    ["Doors, foley and water", (id) => /^(door\.|foley\b|footstep|water\.)/.test(id)],
    ["Voices and creatures", (id) => /^(voice|creature)\./.test(id)],
    ["Sci-fi, magic and UI", (id) => /^(fx|ui)\./.test(id)],
    ["Everything else", () => true]
  ];
  const left = new Set(SOUND_IDS);
  return groups.map(([label, test]) => {
    const ids = [...left].filter(test).sort((a, b) => soundLabel(a).localeCompare(soundLabel(b)) || a.localeCompare(b));
    for (const id of ids) left.delete(id);
    return { label, ids };
  });
}
function validationContext() {
  const weapons = /* @__PURE__ */ new Map();
  for (const def of Object.values(CORE_WEAPONS)) weapons.set(def.id, { name: def.displayName, info: infoOf(def), current: (path) => currentStat(def, path) });
  return {
    weapons,
    sounds: new Set(SOUND_IDS),
    sets: WEAPON_SET_IDS.map((sid) => WEAPON_SET_DEFS[sid]),
    categories: WEAPON_CATEGORIES,
    blockers: hideBlockers,
    canJoinSet,
    throwables: new Map(throwableList().map((t) => [t.kind, { name: t.displayName, blowsUp: blowsUp(t.projectile), hasActive: hasActive(t.projectile) }])),
    characters: new Set(loadoutCharacters().map((c) => c.id)),
    handHeld: (id) => (CORE_WEAPONS[id]?.slot ?? 0) >= 1
  };
}
const LOADOUT_STORAGE_KEY = "tiletrigger.weaponManager.loadouts";
function loadoutCharacters() {
  return pickableLooks(CORE_LOOKS).filter((l) => l.parts.length === 1).map((l) => ({ id: l.id, name: l.name, group: l.group ?? "", loadout: CHARACTER_LOADOUTS[l.id] ?? [] })).sort((a, b) => a.name.localeCompare(b.name));
}
const loadoutWeapons = () => Object.values(CORE_WEAPONS).filter((d) => d.slot >= 1).sort((a, b) => a.displayName.localeCompare(b.displayName));
function loadLoadoutEdits(storage = safeStorage()) {
  try {
    const v = JSON.parse(storage?.getItem(LOADOUT_STORAGE_KEY) ?? "null");
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter(([, l]) => Array.isArray(l) && l.every((id) => CORE_WEAPONS[id])));
  } catch {
    return {};
  }
}
function saveLoadoutEdits(edits, storage = safeStorage()) {
  try {
    if (Object.keys(edits).length) storage?.setItem(LOADOUT_STORAGE_KEY, JSON.stringify(edits));
    else storage?.removeItem(LOADOUT_STORAGE_KEY);
  } catch {
  }
}
function withWas(def, e) {
  const was = {};
  if (e.name !== void 0) was.name = def.displayName;
  if (e.hidden !== void 0) was.hidden = !!def.hidden;
  if (e.category !== void 0) was.category = def.category ?? null;
  if (e.description !== void 0) was.description = descriptionOf(def.id);
  if (e.sounds && Object.keys(e.sounds).length) was.sounds = Object.fromEntries(Object.keys(e.sounds).map((k) => [k, currentSound(def, k)]));
  if (e.stats && Object.keys(e.stats).length) was.stats = Object.fromEntries(Object.keys(e.stats).map((k) => [k, currentStat(def, k)]));
  if (e.sets && Object.keys(e.sets).length) was.sets = Object.fromEntries(Object.keys(e.sets).map((sid) => [sid, setsOf(def, void 0).find((m) => m.id === sid)?.member ?? false]));
  const { was: _old, ...rest } = e;
  return Object.keys(was).length ? { ...rest, was } : rest;
}
function changeSet(edits, created = (/* @__PURE__ */ new Date()).toISOString(), thrown = {}, loadouts = {}) {
  const withPrev = {};
  for (const [id, e] of Object.entries(edits)) if (CORE_WEAPONS[id] && !isEmptyEdit(e)) withPrev[id] = withWas(CORE_WEAPONS[id], e);
  const throwables = {};
  for (const [kind, e] of Object.entries(thrown)) {
    const t = THROWABLE_DEFS[kind];
    if (!t || isEmptyThrowableEdit(e)) continue;
    const { was: _w, ...rest } = e;
    throwables[kind] = e.sounds && Object.keys(e.sounds).length ? { ...rest, was: { sounds: Object.fromEntries(Object.keys(e.sounds).map((k) => [k, throwableSound(t)])) } } : rest;
  }
  const characters = Object.fromEntries(Object.entries(loadouts).map(([look, loadout]) => [look, { loadout, was: [...CHARACTER_LOADOUTS[look] ?? []] }]));
  const set = buildChangeSet(withPrev, { created, from: "Weapon Manager (?mode=weapons, Manage)", throwables, characters });
  return { set, problems: validateChangeSet(set, validationContext()).problems };
}
function tidy(def, e) {
  const out = {};
  if (e.name !== void 0 && e.name.trim() !== def.displayName) out.name = e.name;
  if (e.hidden !== void 0 && e.hidden !== !!def.hidden) out.hidden = e.hidden;
  if (e.category !== void 0 && e.category !== def.category) out.category = e.category;
  if (e.description !== void 0 && e.description.trim() !== descriptionOf(def.id)) out.description = e.description;
  const sounds = Object.fromEntries(Object.entries(e.sounds ?? {}).filter(([k, v]) => v !== currentSound(def, k)));
  if (Object.keys(sounds).length) out.sounds = sounds;
  const base = setsOf(def, void 0);
  const sets = Object.fromEntries(Object.entries(e.sets ?? {}).filter(([sid, v]) => base.find((m) => m.id === sid)?.member !== v));
  if (Object.keys(sets).length) out.sets = sets;
  const stats = Object.fromEntries(Object.entries(e.stats ?? {}).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(currentStat(def, k))));
  if (Object.keys(stats).length) out.stats = stats;
  if (e.note?.trim()) out.note = e.note;
  return isEmptyEdit(out) ? void 0 : out;
}
const THROW_STORAGE_KEY = "tt.weaponManager.throwables.v1";
const throwableList = () => THROWABLES.map((k) => THROWABLE_DEFS[k]);
const throwableSound = (t, slot = "explosion") => slot === "active" ? activeSoundOf(t.activeSound, activeSoundUse(t.projectile)) ?? NO_SOUND : t.explosionSound ?? NO_SOUND;
const throwableSlots = (t) => [...blowsUp(t.projectile) ? ["explosion"] : [], ...hasActive(t.projectile) ? ["active"] : []];
function tidyThrowable(t, e) {
  const out = {};
  const slots = throwableSlots(t);
  const sounds = Object.fromEntries(Object.entries(e.sounds ?? {}).filter(([k, v]) => slots.includes(k) && v !== throwableSound(t, k)));
  if (Object.keys(sounds).length) out.sounds = sounds;
  if (e.note?.trim()) out.note = e.note;
  return isEmptyThrowableEdit(out) ? void 0 : out;
}
function loadThrowEdits(storage = safeStorage()) {
  try {
    const v = JSON.parse(storage?.getItem(THROW_STORAGE_KEY) ?? "null");
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter(([k, e]) => THROWABLE_DEFS[k] && e && typeof e === "object"));
  } catch {
    return {};
  }
}
function saveThrowEdits(edits, storage = safeStorage()) {
  try {
    if (Object.keys(edits).length) storage?.setItem(THROW_STORAGE_KEY, JSON.stringify(edits));
    else storage?.removeItem(THROW_STORAGE_KEY);
  } catch {
  }
}
function loadEdits(storage = safeStorage()) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    const v = raw ? JSON.parse(raw) : null;
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter(([id, e]) => CORE_WEAPONS[id] && e && typeof e === "object"));
  } catch {
    return {};
  }
}
function saveEdits(edits, storage = safeStorage()) {
  try {
    if (Object.keys(edits).length) storage?.setItem(STORAGE_KEY, JSON.stringify(edits));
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
#wm-root { padding: 12px 16px 60px; max-width: 1280px; margin: 0 auto; }
#wm-root .wm-bar { display: flex; flex-wrap: wrap; gap: 8px 10px; align-items: center; margin: 4px 0 6px; }
#wm-root .wm-bar input[type=search] { flex: 1 1 200px; min-width: 0; }
#wm-root .wm-spacer { flex: 1 1 0; }
#weapon-tuning .wm-btn { background: var(--wt-surface); color: var(--wt-ink); border: 1px solid var(--wt-line); border-radius: 8px; padding: 7px 12px; font: 600 13px Barlow, sans-serif; cursor: pointer; white-space: nowrap; }
#weapon-tuning .wm-btn:hover:not(:disabled) { border-color: #4b5763; }
#weapon-tuning .wm-btn:disabled { opacity: 0.45; cursor: default; }
#weapon-tuning .wm-btn.wm-primary { background: #2f6fb8; border-color: #3987e5; }
#weapon-tuning .wm-btn.wm-small { padding: 3px 8px; font-size: 12px; }
#weapon-tuning .wm-btn[aria-pressed=true] { background: #2a3540; }
#wm-root .wm-filter { display: inline-flex; gap: 4px; }
#wm-root .wm-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 10px; }
#wm-root .wm-card { text-transform: none; font-style: normal; letter-spacing: normal; display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 4px 12px; background: var(--wt-surface); border: 1px solid var(--wt-line); border-radius: 10px; padding: 10px 12px; cursor: pointer; text-align: left; color: inherit; font: inherit; }
#wm-root .wm-card:hover, #wm-root .wm-card:focus-visible { border-color: #4b5763; outline: none; }
#wm-root .wm-card.is-hidden { opacity: 0.7; border-style: dashed; }
#weapon-tuning .wm-pic { width: 96px; height: 42px; display: grid; place-items: center; background: #14181b; border-radius: 6px; overflow: hidden; color: var(--wt-muted); font-size: 11px; }
#weapon-tuning .wm-pic img { max-width: 100%; max-height: 100%; }
#wm-root .wm-card h3 { margin: 0; font: 600 15px Barlow, sans-serif; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
#weapon-tuning .wm-badge { font: 600 11px Barlow, sans-serif; letter-spacing: 0.04em; text-transform: uppercase; padding: 1px 6px; border-radius: 4px; background: #2a3540; color: var(--wt-ink2); }
#weapon-tuning .wm-badge.edited { background: #3a3220; color: #e8c872; }
#weapon-tuning .wm-badge.hidden { background: #3a2626; color: #e89a9a; }
#wm-root .wm-sub, #wm-root .wm-line { color: var(--wt-ink2); font-size: 12.5px; }
#wm-root .wm-desc { margin: 2px 0; color: var(--wt-ink2); font-size: 12.5px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
#wm-root .wm-desc.muted { color: var(--wt-muted); font-style: italic; }
#wm-root .wm-card .wm-body { grid-column: 1 / -1; display: grid; gap: 2px; }
#weapon-tuning .wm-chip { display: inline-block; margin: 2px 4px 0 0; padding: 0 6px; border-radius: 4px; border: 1px solid var(--wt-line); color: var(--wt-ink2); font-size: 11.5px; }
#weapon-tuning .wm-overlay { position: fixed; inset: 0; z-index: 60; background: rgba(0, 0, 0, 0.55); display: flex; justify-content: flex-end; }
#weapon-tuning .wm-sheet { width: min(860px, 100%); height: 100%; overflow-y: auto; background: var(--wt-bg); border-left: 1px solid var(--wt-line); padding: 0 16px 40px; }
#weapon-tuning .wm-dialog { margin: auto; width: min(720px, calc(100% - 24px)); max-height: calc(100% - 24px); overflow-y: auto; background: var(--wt-bg); border: 1px solid var(--wt-line); border-radius: 12px; padding: 0 16px 16px; }
#weapon-tuning .wm-head { position: sticky; top: 0; z-index: 1; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 12px 0; background: var(--wt-bg); border-bottom: 1px solid var(--wt-line); }
#weapon-tuning .wm-head h2 { margin: 0; flex: 1 1 auto; font: italic 700 18px 'Chakra Petch', sans-serif; text-transform: none; letter-spacing: 0.01em; }
#weapon-tuning .wm-sheet section, #weapon-tuning .wm-dialog section { margin: 16px 0; }
#weapon-tuning .wm-field { display: grid; grid-template-columns: 130px minmax(0, 1fr); gap: 6px 12px; align-items: center; margin: 6px 0; }
#weapon-tuning .wm-field > span { color: var(--wt-ink2); font-size: 13px; }
#weapon-tuning .wm-field input[type=text], #weapon-tuning textarea, #weapon-tuning .wm-field select { width: 100%; }
#weapon-tuning textarea { background: var(--wt-surface); color: var(--wt-ink); border: 1px solid var(--wt-line); border-radius: 6px; padding: 6px 8px; font: inherit; resize: vertical; min-height: 56px; }
#weapon-tuning .wm-stats { display: grid; gap: 6px; font-size: 13px; }
#weapon-tuning .wm-stat { display: grid; grid-template-columns: minmax(110px, 1.2fr) 96px minmax(40px, 0.5fr) minmax(90px, 1fr) 28px; gap: 2px 10px; align-items: center; }
#weapon-tuning .wm-stat .k { color: var(--wt-ink2); }
#weapon-tuning .wm-stat input { width: 96px; }
#weapon-tuning .wm-stat .u { color: var(--wt-muted); font-size: 12px; }
#weapon-tuning .wm-stat .was { color: var(--wt-muted); font-size: 12px; font-variant-numeric: tabular-nums; }
#weapon-tuning .wm-stat .was.changed { color: #e8c872; }
#weapon-tuning .wm-x { background: none; border: 0; color: var(--wt-muted); cursor: pointer; font-size: 15px; padding: 0; }
#weapon-tuning .wm-x:hover { color: var(--wt-ink); }
#weapon-tuning .wm-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; padding: 6px 0; border-bottom: 1px solid var(--wt-grid); }
#weapon-tuning .wm-row .grow { flex: 1 1 160px; min-width: 0; }
#weapon-tuning .wm-row .id { color: var(--wt-muted); font-size: 12px; }
#weapon-tuning .wm-play { width: 30px; height: 30px; border-radius: 50%; border: 1px solid var(--wt-line); background: var(--wt-surface); color: var(--wt-ink); cursor: pointer; font-size: 12px; }
#weapon-tuning .wm-play:hover { border-color: #3987e5; }
#weapon-tuning .wm-play-none { width: 30px; height: 30px; }
#wm-root .wm-group { grid-column: 1 / -1; margin: 14px 0 0; font: italic 700 16px 'Chakra Petch', sans-serif; text-transform: none; }
#wm-root .wm-wide { grid-column: 1 / -1; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
#wm-root .wm-wide .note { flex: 1 1 320px; margin: 0; }
#weapon-tuning .wm-warn { color: #e8c872; font-size: 12.5px; }
#weapon-tuning .wm-bad { color: #f08a8a; font-size: 12.5px; }
#weapon-tuning .wm-ok { color: #7fd1a8; font-size: 12.5px; }
#weapon-tuning .wm-json { width: 100%; min-height: 220px; font: 12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace; white-space: pre; }
#weapon-tuning .wm-steps { margin: 6px 0 0; padding-left: 20px; color: var(--wt-ink2); font-size: 13px; }
#weapon-tuning .wm-sets label { display: flex; align-items: center; gap: 8px; padding: 3px 0; color: var(--wt-ink); font-size: 13.5px; }
#weapon-tuning .wm-sets small { color: var(--wt-muted); }
#weapon-tuning .wm-compare .cols { grid-template-columns: repeat(2, minmax(0, 1fr)); }
@media (max-width: 720px) {
  #wm-root .wm-list { grid-template-columns: minmax(0, 1fr); }
  #weapon-tuning .wm-field { grid-template-columns: minmax(0, 1fr); gap: 2px; }
  #weapon-tuning .wm-stat { grid-template-columns: minmax(0, 1fr) 84px 24px; }
  #weapon-tuning .wm-stat input { width: 84px; grid-column: 2; grid-row: 1; }
  #weapon-tuning .wm-stat .k { grid-column: 1; grid-row: 1; }
  #weapon-tuning .wm-stat > :last-child { grid-column: 3; grid-row: 1; }
  #weapon-tuning .wm-stat .u { display: none; }
  #weapon-tuning .wm-stat .was { grid-column: 1 / -1; grid-row: 2; }
  #weapon-tuning .wm-head .wm-pic { display: none; }
  #weapon-tuning .wm-compare .cols { grid-template-columns: minmax(0, 1fr); }
  #weapon-tuning .wm-sheet { padding: 0 12px 40px; border-left: 0; }
}
`;
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const famName = (def) => (gunplayOf(def).family ?? "").replace(/_/g, " ");
const catName = (c) => c ? WEAPON_CATEGORY_LABELS[c] : "No category";
function shown(f, v) {
  if (v === void 0 || v === null) return "–";
  if (Array.isArray(v)) return `${v.map((x) => fmt(x * (f.scale ?? 1), 1)).join(", ")}`;
  const n = v * (f.scale ?? 1);
  return n.toLocaleString("en", { maximumFractionDigits: f.int ? 0 : Math.abs(n) < 10 ? 3 : 1 });
}
function statLine(def) {
  const f = firingOf(def, 0);
  const rpm = 60 * TICK_RATE / Math.max(1, f.interval);
  const parts = [`${fmt(def.damage)}${def.pellets > 1 ? ` × ${def.pellets}` : ""} damage`, `${fmt(rpm)} rpm`];
  if (def.magazine > 0) parts.push(`${def.magazine} rounds`);
  const gp = gunplayOf(def);
  if (def.magazine > 0) parts.push(`${fmt((gp.reload.type === "magazine" ? gp.reload.empty : gp.reload.start + gp.reload.each * def.magazine + gp.reload.end) / TICK_RATE, 1)} s reload`);
  parts.push(`${fmt(def.range)} m`);
  return parts.join(" · ");
}
function openWeaponManager(host, opts) {
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.append(style);
  const page = host.closest("#weapon-tuning") ?? document.body;
  let edits = loadEdits();
  let thrown = loadThrowEdits();
  let loadouts = loadLoadoutEdits();
  const ui = { filter: "all", search: "" };
  let audio = null;
  let copied = 0;
  const save = () => {
    saveEdits(edits);
    saveThrowEdits(thrown);
    saveLoadoutEdits(loadouts);
  };
  const edit = (id) => edits[id] ?? {};
  function change(id, f, redraw = true) {
    const def = CORE_WEAPONS[id];
    const next = tidy(def, f(structuredClone(edit(id))));
    if (next) edits[id] = next;
    else delete edits[id];
    save();
    if (redraw) renderList();
  }
  async function play(id) {
    audio ??= new AudioSystem();
    audio.unlock();
    await audio.ensure(id);
    audio.play(id);
  }
  host.innerHTML = `
    <div class="wm-bar">
      <input type="search" id="wm-search" placeholder="Find a weapon" aria-label="Find a weapon">
      <div class="wm-filter" role="group" aria-label="Show">
        <button type="button" class="wm-btn" data-filter="all">All</button>
        <button type="button" class="wm-btn" data-filter="edited">Edited</button>
        <button type="button" class="wm-btn" data-filter="hidden">Hidden</button>
      </div>
      <span class="wm-spacer"></span>
      <button type="button" class="wm-btn" id="wm-reset-all">Reset everything</button>
      <button type="button" class="wm-btn wm-primary" id="wm-send">Send changes</button>
    </div>
    <p class="note">Your edits stay in this browser until you send them. Nothing changes in the game until a session applies the file in the repo and lands it.</p>
    <div class="wm-list" id="wm-list"></div>`;
  const list = host.querySelector("#wm-list");
  function changeThrow(kind, f) {
    const next = tidyThrowable(THROWABLE_DEFS[kind], f(structuredClone(thrown[kind] ?? {})));
    if (next) thrown[kind] = next;
    else delete thrown[kind];
    save();
    renderList();
  }
  function renderList() {
    const n = Object.keys(edits).length + Object.keys(thrown).length + Object.keys(loadouts).length;
    const send = host.querySelector("#wm-send");
    send.textContent = n ? `Send changes (${n})` : "Send changes";
    send.disabled = !n;
    host.querySelector("#wm-reset-all").disabled = !n;
    for (const b of host.querySelectorAll("[data-filter]")) {
      b.setAttribute("aria-pressed", String(b.dataset.filter === ui.filter));
      const count = b.dataset.filter === "edited" ? n : b.dataset.filter === "hidden" ? weaponList().filter((d) => editedDef(d, edits[d.id]).hidden).length : 0;
      b.textContent = `${b.dataset.filter === "all" ? "All" : b.dataset.filter === "edited" ? "Edited" : "Hidden"}${count ? ` (${count})` : ""}`;
    }
    const q = ui.search.trim().toLowerCase();
    list.innerHTML = "";
    for (const base of weaponList()) {
      const e = edits[base.id];
      const def = editedDef(base, e);
      if (ui.filter === "edited" && !e) continue;
      if (ui.filter === "hidden" && !def.hidden) continue;
      if (q && !`${def.displayName} ${base.displayName} ${base.id} ${def.category ?? ""} ${famName(base)}`.toLowerCase().includes(q)) continue;
      const card = document.createElement("button");
      card.type = "button";
      card.className = `wm-card${def.hidden ? " is-hidden" : ""}`;
      card.dataset.id = base.id;
      const desc = e?.description ?? descriptionOf(base.id);
      const sets = setsOf(base, e).filter((m) => m.member && m.editable !== false && !m.note);
      card.innerHTML = `
        <div class="wm-pic"></div>
        <div><h3>${esc(def.displayName)}${e ? '<span class="wm-badge edited">Edited</span>' : ""}${def.hidden ? '<span class="wm-badge hidden">Hidden</span>' : ""}</h3>
          <div class="wm-sub">${esc(catName(def.category))}${famName(base) ? ` · ${esc(famName(base))}` : ""} · ${base.slot ? `slot ${base.slot}` : "mounted"}${def.displayName !== base.displayName ? ` · was ${esc(base.displayName)}` : ""}</div></div>
        <div class="wm-body">
          <p class="wm-desc${desc ? "" : " muted"}">${esc(desc || designNoteOf(base.id) || "No description yet.")}</p>
          <div class="wm-line">${esc(statLine(def))}</div>
          <div class="wm-line">Sounds: ${soundSlots(def).filter((s) => currentSound(def, s) !== NO_SOUND).map((s) => esc(soundLabel(currentSound(def, s) ?? ""))).join(", ")}</div>
          <div>${sets.map((m) => `<span class="wm-chip">${esc(m.name)}</span>`).join("") || '<span class="wm-line">In no weapon set list</span>'}${e?.note ? '<span class="wm-chip">Note</span>' : ""}</div>
        </div>`;
      const icon = weaponIcon(base.id, "");
      const pic = card.querySelector(".wm-pic");
      if (icon) pic.append(icon);
      else pic.textContent = "no picture";
      card.addEventListener("click", () => openEditor(base.id));
      list.append(card);
    }
    if (!list.childElementCount) list.innerHTML = '<p class="note">No weapon matches.</p>';
    const throws = throwableList().filter((t) => {
      if (ui.filter === "hidden") return false;
      if (ui.filter === "edited" && !thrown[t.kind]) return false;
      return !q || `${t.displayName} ${t.kind} throwable grenade`.toLowerCase().includes(q);
    });
    if (throws.length) {
      const head = document.createElement("h2");
      head.className = "wm-group";
      head.textContent = "Throwables";
      list.append(head);
    }
    for (const t of throws) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "wm-card";
      card.dataset.throwable = t.kind;
      const lines = throwableSlots(t).map((slot) => `${SLOT_LABELS[slot]}: ${esc(slotSoundLabel(slot, thrown[t.kind]?.sounds?.[slot] ?? throwableSound(t, slot)))}`);
      card.innerHTML = `
        <div class="wm-pic"></div>
        <div><h3>${esc(t.displayName)}${thrown[t.kind] ? '<span class="wm-badge edited">Edited</span>' : ""}</h3><div class="wm-sub">Throwable (G) · up to ${t.max}</div></div>
        <div class="wm-body"><div class="wm-line">${lines.join(" · ") || "No sounds to pick"}</div></div>`;
      const pic = card.querySelector(".wm-pic");
      const icon = throwableIcon(t.kind, "");
      if (icon) pic.append(icon);
      else pic.textContent = t.kind;
      card.addEventListener("click", () => openThrowable(t.kind));
      list.append(card);
    }
    renderLoadouts(q);
  }
  function renderLoadouts(q) {
    if (ui.filter === "hidden") return;
    const chars = loadoutCharacters().filter((c) => (c.loadout.length || loadouts[c.id]) && (ui.filter !== "edited" || loadouts[c.id]) && (!q || `${c.name} ${c.id} ${c.group} loadout character`.toLowerCase().includes(q)));
    const head = document.createElement("h2");
    head.className = "wm-group";
    head.textContent = "Character loadouts";
    const note = document.createElement("p");
    note.className = "note";
    note.textContent = "What a character starts with in place of the spawn weapons in the same slots, the last one in hand. A player's own class, Try it or Roulette pick still wins; bots use it too.";
    const add = document.createElement("select");
    add.id = "wm-loadout-add";
    add.append(Object.assign(document.createElement("option"), { value: "", textContent: "Add a character…" }), ...loadoutCharacters().filter((c) => !c.loadout.length && !loadouts[c.id]).map((c) => Object.assign(document.createElement("option"), { value: c.id, textContent: c.name })));
    add.addEventListener("change", () => add.value && openLoadout(add.value));
    const row = document.createElement("div");
    row.className = "wm-wide";
    row.append(note, add);
    list.append(head, row);
    for (const c of chars) {
      const now = loadouts[c.id] ?? c.loadout;
      const card = document.createElement("button");
      card.type = "button";
      card.className = "wm-card";
      card.dataset.loadout = c.id;
      card.innerHTML = `
        <div class="wm-pic"></div>
        <div><h3>${esc(c.name)}${loadouts[c.id] ? '<span class="wm-badge edited">Edited</span>' : ""}</h3><div class="wm-sub">Character${c.group ? ` · ${esc(c.group)}` : ""}</div></div>
        <div class="wm-body"><div class="wm-line">${now.length ? `Loadout: ${now.map((id) => esc(CORE_WEAPONS[id]?.displayName ?? id)).join(", ")} (the last in hand)` : "No loadout: the spawn weapons"}</div></div>`;
      const last = now[now.length - 1];
      const icon = last ? weaponIcon(last, "") : null;
      if (icon) card.querySelector(".wm-pic").append(icon);
      card.addEventListener("click", () => openLoadout(c.id));
      list.append(card);
    }
  }
  function openLoadout(look) {
    const c = loadoutCharacters().find((x) => x.id === look);
    if (!c) return;
    const { box, close } = overlay("dialog", "wm-loadout", `Loadout for ${c.name}`, () => renderList());
    const weapons = loadoutWeapons();
    const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
    function draw() {
      const now = loadouts[look] ?? [...c.loadout];
      const pick = (i) => `<label class="wm-line">${i + 1}. <select data-slot="${i}"><option value="">None</option>${weapons.map((d) => `<option value="${esc(d.id)}"${now[i] === d.id ? " selected" : ""}>${esc(d.displayName)}</option>`).join("")}</select></label>`;
      box.innerHTML = `
        <div class="wm-head"><h2>${esc(c.name)}</h2><button type="button" class="wm-btn" id="wm-reset-one"${loadouts[look] ? "" : " disabled"}>Reset</button><button type="button" class="wm-btn wm-primary" id="wm-done">Done</button></div>
        <section><h2>Thematic loadout</h2><p class="note">Up to ${LOADOUT_MAX} weapons; each takes the place of the spawn weapon in its slot, the last one in hand. None: the spawn weapons.</p>
          ${Array.from({ length: LOADOUT_MAX }, (_, i) => pick(i)).join("")}</section>`;
    }
    box.addEventListener("change", () => {
      const picked = [...box.querySelectorAll("select[data-slot]")].map((sel) => sel.value).filter(Boolean);
      const unique = [...new Set(picked)];
      if (same(unique, c.loadout)) delete loadouts[look];
      else loadouts[look] = unique;
      save();
      draw();
    });
    box.addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      if (b.id === "wm-done") return close();
      if (b.id === "wm-reset-one") {
        delete loadouts[look];
        save();
        draw();
      }
    });
    draw();
  }
  host.querySelector("#wm-search").addEventListener("input", (ev) => {
    ui.search = ev.target.value;
    renderList();
  });
  host.querySelector(".wm-filter").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-filter]");
    if (!b) return;
    ui.filter = b.dataset.filter;
    renderList();
  });
  host.querySelector("#wm-reset-all").addEventListener("click", () => {
    if (!confirm("Reset every weapon to how it is in the game? Your edits and notes on this page are cleared.")) return;
    edits = {};
    thrown = {};
    loadouts = {};
    save();
    renderList();
  });
  host.querySelector("#wm-send").addEventListener("click", openSend);
  function overlay(kind, id, label, onClose) {
    const root = document.createElement("div");
    root.className = "wm-overlay";
    root.id = id;
    const box = document.createElement("div");
    box.className = kind === "sheet" ? "wm-sheet" : "wm-dialog";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", label);
    root.append(box);
    page.append(root);
    const close = () => {
      root.remove();
      document.removeEventListener("keydown", onKey);
      onClose?.();
    };
    const onKey = (ev) => {
      if (ev.key === "Escape" && page.lastElementChild === root) close();
    };
    document.addEventListener("keydown", onKey);
    root.addEventListener("click", (ev) => ev.target === root && close());
    return { root, box, close };
  }
  function soundRow(slot, now, was) {
    const play2 = now === NO_SOUND ? '<span class="wm-play-none" aria-hidden="true"></span>' : `<button type="button" class="wm-play" data-play="${esc(now)}" aria-label="Play ${esc(now)}">▶</button>`;
    return `<div class="wm-row" data-slot="${slot}"><strong style="width:90px">${SLOT_LABELS[slot]}</strong>${play2}<span class="grow" title="${esc(now)}">${esc(slotSoundLabel(slot, now))}${now !== was ? ` <span class="was changed">(in the game: ${esc(slotSoundLabel(slot, was))})</span>` : ""}</span><button type="button" class="wm-btn wm-small" data-pick="${slot}">Change…</button>${now !== was ? `<button type="button" class="wm-x" data-unsound="${slot}" title="Back to the game's" aria-label="Back to the game's sound">↺</button>` : ""}</div>`;
  }
  function openThrowable(kind) {
    const t = THROWABLE_DEFS[kind];
    const { box, close } = overlay("dialog", "wm-throwable", `Sounds for ${t.displayName}`, () => renderList());
    const slots = throwableSlots(t);
    function draw() {
      const e = thrown[kind] ?? {};
      const rows = slots.map((slot) => soundRow(slot, e.sounds?.[slot] ?? throwableSound(t, slot), throwableSound(t, slot))).join("");
      box.innerHTML = `
        <div class="wm-head"><div class="wm-pic wm-pic-head"></div><h2>${esc(t.displayName)}</h2><button type="button" class="wm-btn" id="wm-reset-one"${thrown[kind] ? "" : " disabled"}>Reset</button><button type="button" class="wm-btn wm-primary" id="wm-done">Done</button></div>
        <section><h2>Sounds</h2><p class="note">From the game's own sound library (content/sounds.json); press ▶ to hear one.${slots.includes("explosion") ? " Explosion plays in place of the shared one, the debris under it." : ""}${slots.includes("active") ? ` Active plays as a loop ${esc(activeUseText(t.projectile))}, from where it is.` : ""}</p>
          ${rows || `<p class="note">${esc(t.displayName)} neither blows up nor leaves anything burning: it has no sounds to pick.</p>`}</section>
        <section><h2>Note for the team</h2><textarea id="wm-note" maxlength="${TEXT_LIMITS.note}" placeholder="A note or suggestion">${esc(e.note ?? "")}</textarea></section>`;
      const icon = throwableIcon(t.kind, "");
      if (icon) box.querySelector(".wm-pic-head").append(icon);
    }
    box.addEventListener("input", (ev) => {
      const el = ev.target;
      if (el.id !== "wm-note") return;
      changeThrow(kind, (e) => ({ ...e, note: el.value }));
      box.querySelector("#wm-reset-one").disabled = !thrown[kind];
    });
    box.addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      if (b.id === "wm-done") return close();
      if (b.id === "wm-reset-one") {
        delete thrown[kind];
        save();
        return draw();
      }
      if (b.dataset.play) return void play(b.dataset.play);
      if (b.dataset.pick) {
        const slot = b.dataset.pick;
        return pickSound(t.displayName, slot, thrown[kind]?.sounds?.[slot] ?? throwableSound(t, slot), (sid) => {
          changeThrow(kind, (e) => ({ ...e, sounds: { ...e.sounds, [slot]: sid } }));
          draw();
        });
      }
      if (b.dataset.unsound) {
        const slot = b.dataset.unsound;
        changeThrow(kind, (e) => ({ ...e, sounds: Object.fromEntries(Object.entries(e.sounds ?? {}).filter(([k]) => k !== slot)) }));
        draw();
      }
    });
    draw();
  }
  function openEditor(id) {
    const base = CORE_WEAPONS[id];
    const { box, close } = overlay("sheet", "wm-editor", `Edit ${base.displayName}`, () => renderList());
    const info = infoOf(base);
    const fields = applicableStats(info).filter((f) => !f.list);
    const hasKick = applicableStats(info).some((f) => f.path === "kick.pitch");
    let compareTimer = 0;
    function draw() {
      const e = edit(id);
      const def = editedDef(base, e);
      const blockers = hideBlockers(id);
      const scale = kickScale(e);
      box.innerHTML = `
        <div class="wm-head"><div class="wm-pic"></div><h2>${esc(def.displayName)}${def.hidden ? ' <span class="wm-badge hidden">Hidden</span>' : ""}</h2>
          <button type="button" class="wm-btn" id="wm-reset-one"${edits[id] ? "" : " disabled"} title="Back to how it is in the game">Reset</button>
          <button type="button" class="wm-btn wm-primary" id="wm-done">Done</button></div>
        <section><h2>Name and role</h2>
          <label class="wm-field"><span>Name</span><input type="text" id="wm-name" maxlength="${TEXT_LIMITS.name}" value="${esc(def.displayName)}"></label>
          ${def.displayName !== base.displayName ? `<p class="note">In the game: ${esc(base.displayName)}</p>` : ""}
          <label class="wm-field"><span>Category</span>${base.category ? `<select id="wm-category">${WEAPON_CATEGORIES.map((c) => `<option value="${c}"${c === def.category ? " selected" : ""}>${esc(catName(c))}</option>`).join("")}</select>` : '<em class="note">None: a tool, mode-only weapon or mounted gun (never in random pickups)</em>'}</label>
          ${base.category && def.category !== base.category ? `<p class="note">In the game: ${esc(catName(base.category))}. A random pickup of a category rolls the weapons of it.</p>` : ""}
          <div class="wm-field"><span>Family</span><span>${esc(famName(base) || "none")} <small class="note">(its handling defaults; not edited here)</small></span></div>
          <label class="wm-field"><span>Description</span><textarea id="wm-desc" maxlength="${TEXT_LIMITS.description}" placeholder="${esc(designNoteOf(id) || "One or two lines for the team")}">${esc(e.description ?? descriptionOf(id))}</textarea></label>
        </section>
        <section><h2>Visibility</h2>
          <p class="note">${def.hidden ? "Hidden: random pickups, weapon sets, class loadouts, Roulette and MapMaker's palette leave it out. Maps that place it still spawn it there, and MapMaker marks it Hidden." : "In the game: random pickups, its weapon sets and MapMaker's palette offer it."}</p>
          ${def.hidden ? '<button type="button" class="wm-btn" id="wm-hide">Unhide</button>' : `<button type="button" class="wm-btn" id="wm-hide"${blockers.length ? " disabled" : ""}>Hide</button>${blockers.length ? `<p class="wm-warn">Can't be hidden: ${esc(blockers.join("; "))}.</p>` : ""}`}
        </section>
        <section><h2>Sounds</h2><p class="note">From the game's own sound library (content/sounds.json); press ▶ to hear one.${soundSlots(base).includes("active") ? ` Active plays as a loop ${esc(activeUseText(base.projectile, base.alt?.projectile))}, from where it is.` : ""}</p>
          ${soundSlots(base).map((slot) => soundRow(slot, currentSound(def, slot), currentSound(base, slot))).join("")}
        </section>
        <section class="wm-sets"><h2>Weapon sets</h2>
          ${setsOf(base, e).map((m) => `<label><input type="checkbox" data-set="${m.id}"${m.member ? " checked" : ""}${m.editable ? "" : " disabled"}> ${esc(m.name)} ${m.locked ? `<small>(${esc(m.locked)}: stays)</small>` : m.note ? `<small>(${esc(m.note)})</small>` : !m.editable ? "<small>(can't join: no pickup or category)</small>" : ""}</label>`).join("")}
          ${def.hidden ? '<p class="note">While hidden it plays in no set, whatever is ticked; unhide it and these apply.</p>' : ""}
        </section>
        <section><h2>Stats</h2><p class="note">Kept within each value's range; the game's value is beside each one you change. 60 ticks = 1 second.</p>
          <div class="wm-stats">
            ${fields.map((f) => {
        const was = currentStat(base, f.path);
        const now = e.stats?.[f.path] ?? was;
        const changed = e.stats?.[f.path] !== void 0;
        const step = f.int ? 1 : f.scale === 1e3 ? 0.1 : (f.max - f.min) * (f.scale ?? 1) > 50 ? 1 : 0.01;
        return `<div class="wm-stat"><span class="k">${esc(f.label)}</span><input type="number" data-stat="${f.path}" aria-label="${esc(f.label)}" min="${+(f.min * (f.scale ?? 1)).toFixed(4)}" max="${+(f.max * (f.scale ?? 1)).toFixed(4)}" step="${step}" value="${now === void 0 ? "" : +(now * (f.scale ?? 1)).toFixed(4)}"><span class="u">${esc(f.unit)}</span><span class="was${changed ? " changed" : ""}">${changed ? `in the game: ${shown(f, was)}` : `range ${shown(f, f.min)}–${shown(f, f.max)}`}</span>${changed ? `<button type="button" class="wm-x" data-unstat="${f.path}" title="Back to the game's" aria-label="Back to the game's ${esc(f.label)}">↺</button>` : "<span></span>"}</div>`;
      }).join("")}
            ${hasKick ? `<div class="wm-stat"><span class="k">Recoil (kick ×)</span><input type="number" data-kick aria-label="Recoil multiplier" min="0.25" max="${maxKickScale().toFixed(2)}" step="0.05" value="${scale.toFixed(2)}"><span class="u">×</span><span class="was${scale !== 1 ? " changed" : ""}">${scale !== 1 ? `in the game: ×1.00 (first round up ${fmt(currentStat(base, "kick.pitch")[0] * 1e3, 1)} mrad)` : "scales every round's kick, up and sideways"}</span>${scale !== 1 ? `<button type="button" class="wm-x" data-unkick title="Back to the game's" aria-label="Back to the game's recoil">↺</button>` : "<span></span>"}</div>` : ""}
          </div>
          <p class="wm-warn" id="wm-clamped" hidden></p>
        </section>
        <section class="wm-compare" id="wm-compare"></section>
        <section><h2>Note for the team</h2><p class="note">Anything to suggest: "make this louder", "needs a scope". It goes on the team's list with the change file.</p>
          <textarea id="wm-note" maxlength="${TEXT_LIMITS.note}" placeholder="A note or suggestion">${esc(e.note ?? "")}</textarea>
        </section>`;
      const icon = weaponIcon(id, "");
      const pic = box.querySelector(".wm-head .wm-pic");
      if (icon) pic.append(icon);
      else pic.textContent = "no picture";
      drawCompare();
    }
    function drawCompare() {
      const host2 = box.querySelector("#wm-compare");
      if (!host2) return;
      const e = edits[id];
      const def = editedDef(base, e);
      const ps = [{ def: base, mode: 0, color: SERIES[0], label: `${base.displayName} (in the game)` }];
      if (e && def !== base) ps.push({ def, mode: 0, color: SERIES[1], label: `${def.displayName} (your edit)` });
      const ctx = { ballistics: opts.ballistics(), hp: opts.hp(), maxes: opts.maxes };
      host2.innerHTML = `<h2>Live comparison</h2><p class="note">${ps.length > 1 ? "The game's weapon and your edit, as a match runs them." : "Change a stat to see your edit beside the game's weapon."}</p>`;
      host2.style.setProperty("--n", String(ps.length));
      host2.append(barsSection(ps, ctx), recoilSection(ps), conesSection(ps), lineSection(ps, "damage", ctx), lineSection(ps, "ttk", ctx));
      drawCharts(host2);
    }
    function kickScale(e) {
      const now = e.stats?.["kick.pitch"];
      const was = currentStat(base, "kick.pitch");
      if (!now || !was?.length) return 1;
      const sum = (a) => a.reduce((s, x) => s + Math.abs(x), 0);
      return sum(was) > 0 ? Math.round(sum(now) / sum(was) * 100) / 100 : 1;
    }
    function maxKickScale() {
      const pitch = currentStat(base, "kick.pitch") ?? [];
      const yaw = currentStat(base, "kick.yaw") ?? [];
      const big = Math.max(1e-9, ...pitch.map(Math.abs), ...yaw.map(Math.abs));
      return Math.max(1, Math.min(3, Math.floor(statField("kick.pitch").max / big * 100) / 100));
    }
    function setStat(path, raw) {
      const f = statField(path);
      const typed = Number(raw);
      if (raw.trim() === "" || !Number.isFinite(typed)) return;
      let v = typed / (f.scale ?? 1);
      const clamped = Math.min(f.max, Math.max(f.min, v));
      const note = box.querySelector("#wm-clamped");
      note.hidden = clamped === v;
      if (clamped !== v) note.textContent = `${f.label} kept within ${shown(f, f.min)}–${shown(f, f.max)} ${f.unit}.`;
      v = f.int ? Math.round(clamped) : +clamped.toPrecision(6);
      change(id, (e) => ({ ...e, stats: { ...e.stats, [path]: v } }), false);
    }
    box.addEventListener("input", (ev) => {
      const t = ev.target;
      if (t.id === "wm-name") change(id, (e) => ({ ...e, name: t.value }), false);
      else if (t.id === "wm-desc") change(id, (e) => ({ ...e, description: t.value }), false);
      else if (t.id === "wm-note") change(id, (e) => ({ ...e, note: t.value }), false);
      else return;
      box.querySelector("#wm-reset-one").disabled = !edits[id];
    });
    box.addEventListener("change", (ev) => {
      const t = ev.target;
      if (t.id === "wm-category") change(id, (e) => ({ ...e, category: t.value }), false);
      else if (t.dataset.set) change(id, (e) => ({ ...e, sets: { ...e.sets, [t.dataset.set]: t.checked } }), false);
      else if (t.dataset.stat) setStat(t.dataset.stat, t.value);
      else if (t.dataset.kick !== void 0) {
        const s = Math.min(maxKickScale(), Math.max(0.25, Number(t.value) || 1));
        const round = (a) => a.map((x) => +(x * s).toPrecision(5));
        change(id, (e) => ({ ...e, stats: { ...e.stats, "kick.pitch": round(currentStat(base, "kick.pitch")), "kick.yaw": round(currentStat(base, "kick.yaw") ?? [0]) } }), false);
      } else return;
      clearTimeout(compareTimer);
      compareTimer = window.setTimeout(() => {
        const y = box.scrollTop;
        const focus = document.activeElement?.dataset;
        const key = focus?.stat ? `[data-stat="${focus.stat}"]` : null;
        draw();
        box.scrollTop = y;
        if (key) box.querySelector(key)?.focus();
      }, 60);
    });
    box.addEventListener("click", (ev) => {
      const t = ev.target.closest("button");
      if (!t) return;
      if (t.id === "wm-done") return close();
      if (t.id === "wm-reset-one") {
        delete edits[id];
        save();
        return draw();
      }
      if (t.id === "wm-hide") {
        const def = editedDef(base, edits[id]);
        change(id, (e) => ({ ...e, hidden: !def.hidden }), false);
        return draw();
      }
      if (t.dataset.play) return void play(t.dataset.play);
      if (t.dataset.pick) return pickSound(editedDef(base, edits[id]).displayName, t.dataset.pick, currentSound(editedDef(base, edits[id]), t.dataset.pick), (sid) => {
        change(id, (e) => ({ ...e, sounds: { ...e.sounds, [t.dataset.pick]: sid } }), false);
        draw();
      });
      const unset = (k, key) => change(id, (e) => {
        const part = { ...e[k] };
        delete part[key];
        if (k === "stats" && key === "kick.pitch") delete part["kick.yaw"];
        return { ...e, [k]: part };
      }, false);
      if (t.dataset.unstat) unset("stats", t.dataset.unstat);
      else if (t.dataset.unsound) unset("sounds", t.dataset.unsound);
      else if (t.dataset.unkick !== void 0) unset("stats", "kick.pitch");
      else return;
      draw();
    });
    draw();
  }
  function pickSound(name, slot, current, use) {
    const { box, close } = overlay("dialog", "wm-picker", "Pick a sound");
    box.innerHTML = `
      <div class="wm-head"><h2>${SLOT_LABELS[slot]} sound for ${esc(name)}</h2><button type="button" class="wm-btn" id="wm-picker-close">Close</button></div>
      <p class="note">Only sounds already in the game (content/sounds.json, recorded in content/provenance.json). No uploads.</p>
      <input type="search" id="wm-picker-search" placeholder="Find a sound" aria-label="Find a sound" style="width:100%">
      <div id="wm-picker-list"></div>`;
    const listEl = box.querySelector("#wm-picker-list");
    const fill = (q) => {
      const none = OPTIONAL_SOUND_SLOTS.includes(slot) ? `<div class="wm-row" data-sound="${NO_SOUND}"><span class="grow">${esc(slotSoundLabel(slot, NO_SOUND))}${current === NO_SOUND ? ' <span class="wm-ok">(now)</span>' : ""}</span><button type="button" class="wm-btn wm-small" data-use="${NO_SOUND}"${current === NO_SOUND ? " disabled" : ""}>Use</button></div>` : "";
      listEl.innerHTML = none + soundGroups().map((g) => {
        const ids = g.ids.filter((sid) => !q || sid.includes(q.toLowerCase()) || soundLabel(sid).toLowerCase().includes(q.toLowerCase()));
        if (!ids.length) return "";
        return `<section><h2>${esc(g.label)}</h2>${ids.map((sid) => `<div class="wm-row" data-sound="${esc(sid)}"><button type="button" class="wm-play" data-play="${esc(sid)}" aria-label="Play ${esc(soundLabel(sid))}">▶</button><span class="grow" title="${esc(sid)}">${esc(soundLabel(sid))}${sid === current ? ' <span class="wm-ok">(now)</span>' : ""}</span><button type="button" class="wm-btn wm-small" data-use="${esc(sid)}"${sid === current ? " disabled" : ""}>Use</button></div>`).join("")}</section>`;
      }).join("");
    };
    fill("");
    box.querySelector("#wm-picker-search").addEventListener("input", (ev) => fill(ev.target.value.trim()));
    box.addEventListener("click", (ev) => {
      const t = ev.target.closest("button");
      if (!t) return;
      if (t.id === "wm-picker-close") close();
      else if (t.dataset.play) void play(t.dataset.play);
      else if (t.dataset.use) {
        close();
        use(t.dataset.use);
      }
    });
  }
  function openSend() {
    const { set, problems } = changeSet(edits, void 0, thrown, loadouts);
    const json = `${JSON.stringify(set, null, 2)}
`;
    const n = Object.keys(set.weapons).length + Object.keys(set.throwables ?? {}).length + Object.keys(set.characters ?? {}).length;
    const { box, close } = overlay("dialog", "wm-send-dialog", "Send changes");
    const lines = Object.entries(set.weapons).map(([id, e]) => {
      const parts = [];
      if (e.name !== void 0) parts.push(`renamed "${e.name.trim()}"`);
      if (e.hidden !== void 0) parts.push(e.hidden ? "hidden" : "shown again");
      if (e.category !== void 0) parts.push(`category ${e.category}`);
      if (e.description !== void 0) parts.push("description");
      if (e.sounds) parts.push(`sounds (${Object.keys(e.sounds).join(", ")})`);
      if (e.sets) parts.push(`sets (${Object.entries(e.sets).map(([s, v]) => `${v ? "+" : "−"}${s}`).join(", ")})`);
      if (e.stats) parts.push(`${Object.keys(e.stats).length} stat${Object.keys(e.stats).length === 1 ? "" : "s"}`);
      if (e.note) parts.push("a note");
      return `<li><strong>${esc(CORE_WEAPONS[id].displayName)}</strong>: ${esc(parts.join(", "))}</li>`;
    });
    for (const [kind, e] of Object.entries(set.throwables ?? {})) {
      const parts = [...e.sounds ? [`sounds (${Object.keys(e.sounds).join(", ")})`] : [], ...e.note ? ["a note"] : []];
      lines.push(`<li><strong>${esc(THROWABLE_DEFS[kind].displayName)}</strong>: ${esc(parts.join(", "))}</li>`);
    }
    for (const [look, e] of Object.entries(set.characters ?? {})) {
      const name = loadoutCharacters().find((c) => c.id === look)?.name ?? look;
      lines.push(`<li><strong>${esc(name)}</strong>: loadout ${esc(e.loadout.length ? e.loadout.map((id) => CORE_WEAPONS[id]?.displayName ?? id).join(", ") : "none")}</li>`);
    }
    box.innerHTML = `
      <div class="wm-head"><h2>Send changes</h2><button type="button" class="wm-btn" id="wm-send-close">Close</button></div>
      <section><p>${n} changed:</p><ul class="wm-steps">${lines.join("")}</ul></section>
      ${problems.length ? `<section><p class="wm-bad">Fix these first (the repo would refuse the file):</p><ul class="wm-steps">${problems.map((p) => `<li class="wm-bad">${esc(p)}</li>`).join("")}</ul></section>` : ""}
      <section><h2>How it reaches the game</h2><ol class="wm-steps">
        <li>Download the file (put it in your Google Drive) or Copy it (paste it to a session in chat).</li>
        <li>The session runs <code>node tools/content/apply-weapon-edits.mjs &lt;file&gt;</code>: it checks the file, writes it into the weapon data and puts your notes on the team's list.</li>
        <li>The session checks and lands it like any change. Until then the game is unchanged; your edits stay here.</li></ol></section>
      <section><div class="wm-bar"><button type="button" class="wm-btn wm-primary" id="wm-download"${problems.length ? " disabled" : ""}>Download</button><button type="button" class="wm-btn" id="wm-copy"${problems.length ? " disabled" : ""}>Copy</button><span class="wm-ok" id="wm-copied" role="status"></span></div>
        <textarea class="wm-json" id="wm-json" readonly spellcheck="false" aria-label="The change set">${esc(json)}</textarea></section>`;
    const status = box.querySelector("#wm-copied");
    box.addEventListener("click", async (ev) => {
      const t = ev.target.closest("button");
      if (!t) return;
      if (t.id === "wm-send-close") close();
      else if (t.id === "wm-download") {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
        a.download = `weapon-edits-${set.created.slice(0, 16).replace(/[:T]/g, "-")}.json`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1e3);
        status.textContent = "Downloaded.";
      } else if (t.id === "wm-copy") {
        let ok = false;
        try {
          await navigator.clipboard.writeText(json);
          ok = true;
        } catch {
          const ta = box.querySelector("#wm-json");
          ta.select();
          ok = document.execCommand("copy");
        }
        copied++;
        status.textContent = ok ? "Copied: paste it to a session." : "Select the text below and copy it.";
      }
    });
  }
  window.__weaponManager = {
    edits: () => structuredClone(edits),
    changeSet: () => changeSet(edits, "test", thrown, loadouts).set,
    thrown: () => structuredClone(thrown),
    played: () => audio?.stats.played ?? 0,
    /** Whether a sound is loaded (the picker's alternates load on their first press). */
    loaded: (id) => audio?.isLoaded(id) ?? false,
    copied: () => copied
  };
  renderList();
}
export {
  openWeaponManager
};
