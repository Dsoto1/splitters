// Weapons as data (docs/CONTENT_SCALABILITY.md, "Weapons as data"; how to add one: docs/CONTENT_PIPELINE.md).
//
//   node tools/content/weapons.mjs           check the content and write the generated file and the codes lock
//   node tools/content/weapons.mjs --check   check the content, and that the generated file and the lock are up to date
//
// Reads content/weapons/families.json (the default block, the gunplay families and the dual-wielding trade), content/weapons/<name>.json (one
// weapon each: only the values that differ from the defaults, its network code and its design notes),
// content/throwables.json, content/classes.json and content/abilities.json. Checks the schema and the references
// (ammo types, models and sounds exist; slots 0-9; codes unique and never reused; classes name real weapons), then
// writes packages/shared/src/content/weapons.generated.ts (and equipment.generated.ts, weaponFamilies.generated.ts). Behaviour stays in code
// (gunplayOf, the projectile kinds, the ability handlers): the data names a behaviour and gives its numbers.

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const GENERATED = 'packages/shared/src/content/weapons.generated.ts';
/** The families on their own: gunplay.ts reads them, and it loads with a match, not with the menu (docs/LOADING.md). */
const GENERATED_FAMILIES = 'packages/shared/src/content/weaponFamilies.generated.ts';
/**
 * Throwables, abilities and classes on their own: the menu reads them (class cards, grenade names) while the weapon
 * table loads with a match, the Armory or MapMaker (docs/LOADING.md, "The weapon table").
 */
const GENERATED_EQUIPMENT = 'packages/shared/src/content/equipment.generated.ts';
const LOCK = 'content/codes.lock.json';

// ---------------------------------------------------------------- schema

const num = { t: 'num' };
const int = { t: 'int' };
const str = { t: 'str' };
const bool = { t: 'bool' };
const en = (values) => ({ t: 'enum', values });
const tup = (n, of = num) => ({ t: 'tuple', n, of });
const arr = (of, min = 0) => ({ t: 'arr', of, min });
const obj = (shape) => ({ t: 'obj', shape });
const nullable = (of) => ({ t: 'null|', of });
const oneOf = (key, cases) => ({ t: 'oneOf', key, cases });
const map = (of) => ({ t: 'map', of });
const lazy = (f) => ({ t: 'lazy', f });
/** `true`, or an object of the given shape (a flag that can also carry its own numbers). */
const trueOr = (of) => ({ t: 'true|', of });
const vec3 = tup(3);
const vec2 = tup(2);
const notes = map(str);
/** Schema building blocks, for the other data generators (vehicles.mjs, npcs.mjs, pickups.mjs). */
export const shape = { num, int, str, bool, en, tup, arr, obj, nullable, oneOf, map, lazy, vec3, notes };

/** The enum lists live in TypeScript (one source); read them from it. */
function tsList(file, name) {
  const src = readFileSync(join(ROOT, file), 'utf8');
  const m = src.match(new RegExp(`export const ${name}\\s*=\\s*\\[([^\\]]*)\\]\\s*as const`));
  if (!m) throw new Error(`${file}: ${name} not found`);
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

export function schemas(root = ROOT, families = []) {
  const W = 'packages/shared/src/sim/weapons.ts';
  const list = (name) => tsList(W, name);
  const status = obj({ kind: en(list('STATUS_KINDS')), seconds: num, 'amount?': num, 'solid?': bool });
  const projectile = obj({
    speed: num, gravity: num, fuseSeconds: num, splashRadius: num, splashDamage: num, splashEdgeDamage: num, selfDamageScale: num,
    visual: en(list('PROJECTILE_VISUALS')),
    'bounce?': num, 'mine?': obj({ armSeconds: num, triggerRadius: num }), 'float?': obj({ seconds: num, height: num, across: num, each: int, side: int, match: int }), 'rewind?': obj({ seconds: num, each: int }), 'shootable?': bool, 'impactDamage?': num, 'maxBounces?': int,
    'sticky?': en(['world', 'any']), 'homing?': obj({ turnRate: num, range: num }), 'drag?': num,
    'zone?': obj({ kind: en(list('ZONE_KINDS')), radius: num, seconds: num }), 'knockback?': num, 'pull?': bool, 'status?': status,
    'ignites?': bool, 'guided?': obj({ turnRate: num }),
    'cluster?': obj({ count: int, speed: num, spec: lazy(() => projectile) }),
    'walker?': obj({ speed: num }), 'retrievable?': bool, 'heal?': num,
    'airstrike?': obj({ count: int, spacing: num, height: num, bomb: lazy(() => projectile) }),
    'cover?': obj({ half: vec3, health: num, 'each?': num }), 'emp?': obj({ radius: num, vehicle: num, turret: num, mine: num, display: num, damage: num }), 'ammoBox?': bool, 'disc?': obj({ push: num, lift: num, 'split?': bool }),
  });
  const kick = { pitch: arr(num, 1), yaw: arr(num), variance: num, delay: int, settle: num, rate: num, visual: num };
  const accuracy = { base: num, move: num, air: num, perShot: num, tight: int, max: num, recovery: num, ads: num, adsTicks: int };
  const ballistic = { velocity: num, gravityScale: num, 'drag?': num, energy: num, tracerEvery: int, 'tracerFinal?': int };
  const partial = (shape) => obj(Object.fromEntries(Object.entries(shape).map(([k, v]) => [k.endsWith('?') ? k : `${k}?`, v])));
  const falloff = obj({ start: num, end: num, min: num, curve: en(['linear', 'smooth', 'steep']) });
  const handling = { move: num, sprintExit: int };
  // Dual wielding (docs/GUNPLAY_SPEC.md, "Akimbo / Dual Wield"): what holding a pair costs. Multipliers on the aim cone,
  // a shotgun's pellet pattern, the kick, the reload time and the raise time; `move` is added to handling.move.
  const akimbo = { cone: num, pattern: num, kick: num, reload: num, raise: num, move: num };
  const reload = oneOf('type', {
    magazine: obj({ type: str, tactical: int, empty: int, out: num, in: num }),
    shell: obj({ type: str, start: int, each: int, end: int }),
  });
  const hold = obj({ style: en(['pistol', 'long', 'melee']), grip: vec3, 'support?': vec3, 'shoulder?': vec3, 'rake?': num, 'trigger?': vec3, 'strap?': vec3, 'web?': vec3, 'haft?': bool, 'foregrip?': obj({ lean: num, half: vec2 }) });
  const flash = obj({ effect: str, 'scale?': num });
  const view = obj({
    model: str, 'fallback?': str, viewOffset: vec3, 'modelScale?': vec3, 'modelScale3p?': vec3, 'faceFlip?': bool, tracer: str, 'zoomFov?': num, hold, 'sound?': str, 'reloadSound?': str, 'explosionSound?': str, 'impactSound?': str, 'impact?': en(list('ROUND_IMPACT_LOOKS')), 'activeSound?': str, 'cycle?': obj({ sound: str, at: num }), 'wind?': obj({ sound: str, 'loop?': bool, 'rate?': arr(num), 'gain?': num }), 'beam?': bool,
    'muzzle?': flash, 'muzzleAt?': vec3, 'altShot?': obj({ sound: str, 'rate?': num, flash, 'smoke?': num }),
    'held?': obj({ medium: str, high: str }),
    'spent?': obj({ model: str, 'held?': obj({ medium: str, high: str }) }), 'hookModel?': str,
    'optic?': obj({ mag: num, eye: vec3, radius: num, 'relief?': num, 'reticle?': en(['duplex', 'chevron']) }),
  });
  const fireModeSpec = obj({ mode: en(['auto', 'semi', 'burst']), label: str, 'fireIntervalTicks?': int, 'burst?': obj({ count: int, intervalTicks: int }), 'kick?': partial(kick) });
  const alt = obj({
    label: str, ammo: en(['shared', 'own', 'heat']), cost: int, 'max?': int, 'pickup?': int, fireIntervalTicks: int, 'cooldownTicks?': int, kind: en(['hitscan', 'projectile']),
    'damage?': num, 'pellets?': int, 'spread?': num, 'range?': num, 'projectile?': projectile,
    'reload?': obj({ start: int, each: int, end: int }), 'kick?': obj(kick), 'falloff?': falloff, 'headshot?': num, 'first?': str,
  });
  const weapon = obj({
    id: str, code: int, displayName: str, 'category?': en(list('WEAPON_CATEGORIES')), 'hidden?': bool, kind: en(['hitscan', 'projectile', 'melee']), slot: int,
    'family?': en(families), 'fireMode?': en(['auto', 'semi', 'burst']),
    damage: num, pellets: int, spread: num, fireIntervalTicks: int, range: num, magazine: int, reserveMax: int, pickupAmmo: int,
    reloadTicks: int, raiseTicks: int, 'projectile?': projectile, 'ammo?': en(list('AMMO_TYPES')), 'heal?': num, 'guard?': obj({ block: num, arc: num, size: tup(2), 'health?': num, 'blast?': num }), 'offhand?': bool, 'withShield?': bool,
    'deploy?': obj({ boxes: arr(obj({ half: vec3, at: tup(2) }), 1), health: num, model: str }),
    'grapple?': obj({ speed: num }), 'alt?': alt, 'burst?': obj({ count: int, intervalTicks: int }), 'windupTicks?': int,
    'fireModes?': arr(fireModeSpec, 2), 'windupResets?': bool, 'charge?': obj({ maxTicks: int, minScale: num, 'reach?': num }), 'cone?': obj({ range: num, angle: num, push: num, lift: num }), 'recharge?': obj({ every: num }), 'heat?': obj({ perShot: num, coolPerTick: num }), 'pierce?': int, 'waterEnergy?': num,
    'chain?': obj({ jumps: int, range: num, falloff: num }), 'status?': status, 'knockback?': num, 'stoppingPower?': num, 'vehicleDamage?': num,
    'headshot?': num, 'legshot?': num, 'armshot?': num, 'recoil?': obj({ bloom: num, maxBloom: num, recover: num }),
    'ballistic?': nullable(partial(ballistic)), 'accuracy?': partial(accuracy), 'kick?': partial(kick), 'reload?': reload,
    'falloff?': falloff, 'handling?': partial(handling), 'heard?': num, 'akimbo?': trueOr(obj({ ...partial(akimbo).shape, 'as?': en(families) })), botDesirability: num, botRange: tup(2), view, 'notes?': notes,
  });
  const family = obj({ ballistic: nullable(obj(ballistic)), accuracy: obj(accuracy), kick: obj(kick), falloff, handling: obj(handling), 'akimbo?': partial(akimbo), head: num, legs: num, arms: num, 'notes?': notes });
  const throwableView = obj({ model: str, 'fallback?': str, 'cover?': str, 'fit?': num, 'handOnly?': bool, 'looks?': obj({ 'military?': str, 'scifi?': str }) });
  const throwable = obj({ kind: str, code: int, displayName: str, max: int, throwIntervalTicks: int, projectile, 'explosionSound?': str, 'activeSound?': str, 'view?': throwableView, 'notes?': notes });
  return { weapon, family, throwable, projectile, akimbo: obj(akimbo) };
}

/** Problems with `v` against schema `s`, as "path: message". */
export function check(v, s, path, out = []) {
  const bad = (m) => out.push(`${path}: ${m}`);
  switch (s.t) {
    case 'lazy':
      return check(v, s.f(), path, out);
    case 'num':
      if (typeof v !== 'number' || !Number.isFinite(v)) bad(`a number, not ${JSON.stringify(v)}`);
      break;
    case 'int':
      if (!Number.isInteger(v)) bad(`a whole number, not ${JSON.stringify(v)}`);
      break;
    case 'str':
      if (typeof v !== 'string' || !v) bad(`some text, not ${JSON.stringify(v)}`);
      break;
    case 'bool':
      if (typeof v !== 'boolean') bad(`true or false, not ${JSON.stringify(v)}`);
      break;
    case 'enum':
      if (!s.values.includes(v)) bad(`one of ${s.values.join(', ')}, not ${JSON.stringify(v)}`);
      break;
    case 'tuple':
      if (!Array.isArray(v) || v.length !== s.n) bad(`a list of ${s.n}`);
      else v.forEach((x, i) => check(x, s.of, `${path}[${i}]`, out));
      break;
    case 'arr':
      if (!Array.isArray(v) || v.length < s.min) bad(`a list${s.min ? ` of at least ${s.min}` : ''}`);
      else v.forEach((x, i) => check(x, s.of, `${path}[${i}]`, out));
      break;
    case 'map':
      if (!v || typeof v !== 'object' || Array.isArray(v)) bad('an object');
      else for (const [k, x] of Object.entries(v)) check(x, s.of, `${path}.${k}`, out);
      break;
    case 'null|':
      if (v !== null) check(v, s.of, path, out);
      break;
    case 'true|':
      if (v === false) bad('true or an object (leave it out for "no")');
      else if (v !== true) check(v, s.of, path, out);
      break;
    case 'oneOf': {
      const c = v && s.cases[v[s.key]];
      if (!c) bad(`${s.key} one of ${Object.keys(s.cases).join(', ')}`);
      else check(v, c, path, out);
      break;
    }
    case 'obj': {
      if (!v || typeof v !== 'object' || Array.isArray(v)) {
        bad('an object');
        break;
      }
      const keys = new Map(Object.keys(s.shape).map((k) => [k.replace(/\?$/, ''), k]));
      for (const k of Object.keys(v)) if (!keys.has(k) && k !== '$comment') bad(`unknown field "${k}"`);
      for (const [k, full] of keys) {
        if (v[k] === undefined) {
          if (!full.endsWith('?')) bad(`"${k}" is missing`);
        } else check(v[k], s.shape[full], `${path}.${k}`, out);
      }
      break;
    }
    default:
      throw new Error(`schema type ${s.t}`);
  }
  return out;
}

// ---------------------------------------------------------------- load

const readJson = (root, rel) => JSON.parse(readFileSync(join(root, rel), 'utf8'));
const optJson = (root, rel) => (existsSync(join(root, rel)) ? readJson(root, rel) : null);

/** Everything the generator reads. */
export function load(root = ROOT) {
  const dir = 'content/weapons';
  const files = readdirSync(join(root, dir)).filter((f) => f.endsWith('.json') && f !== 'families.json').sort();
  return {
    families: readJson(root, `${dir}/families.json`),
    weapons: files.map((f) => ({ file: `${dir}/${f}`, data: readJson(root, `${dir}/${f}`) })),
    throwables: optJson(root, 'content/throwables.json'),
    classes: optJson(root, 'content/classes.json'),
    abilities: optJson(root, 'content/abilities.json'),
    lock: optJson(root, LOCK) ?? { weapons: {}, throwables: {}, classes: {} },
  };
}

// ---------------------------------------------------------------- validate

/**
 * Why a weapon can't be hidden (the Weapon Manager's Hide, `hidden: true`), or none: everyone spawns with it in some
 * mode (sim/rules.ts `startingWeapons`) or weapon set (`spawn`), sniper bots carry it (a set's `sniper`), or it is
 * Roulette's last fallback (the rifle). Hidden weapons leave random pickups, sets' lists, class loadouts, Roulette's
 * signatures and MapMaker's palette; these places would be left with nothing.
 */
export function hideBlockers(id, root = ROOT) {
  const out = [];
  const rules = readFileSync(join(root, 'packages/shared/src/sim/rules.ts'), 'utf8');
  const starting = new Set([...rules.matchAll(/startingWeapons:\s*\[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1])));
  if (starting.has(id)) out.push('a mode\'s starting weapon (sim/rules.ts)');
  const sets = optJson(root, 'content/weapon-sets.json')?.sets ?? [];
  for (const s of sets) {
    if (s.spawn?.includes(id)) out.push(`weapon set ${s.id} spawns with it`);
    if (s.sniper === id) out.push(`weapon set ${s.id}'s sniper gun`);
  }
  if (id === 'core.rifle') out.push("Roulette's fallback signature");
  return [...new Set(out)];
}

const strip = ({ code: _c, notes: _n, $comment: _x, ...rest }) => rest;

/**
 * Check everything and build the tables. Returns { problems, out } where out holds the resolved tables (in code order)
 * and the new lock.
 */
export function build(content, root = ROOT) {
  const problems = [];
  const families = content.families;
  const familyIds = Object.keys(families.families ?? {});
  const S = schemas(root, familyIds);
  for (const [id, f] of Object.entries(families.families ?? {})) check(f, S.family, `families.json: families.${id}`, problems);
  /** Handling (spec §27, §35): mild on purpose (GUNPLAY_DIRECTION: no severe movement penalties, no slow sprint-to-fire). */
  const handlingProblems = (h, where) => {
    if (h?.move !== undefined && (h.move < 0.85 || h.move > 1.1)) problems.push(`${where}: handling.move is a share of running speed, 0.85-1.1`);
    if (h?.sprintExit !== undefined && (h.sprintExit < 0 || h.sprintExit > 18)) problems.push(`${where}: handling.sprintExit is 0-18 ticks (0.3 s at most)`);
  };
  for (const [id, f] of Object.entries(families.families ?? {})) handlingProblems(f.handling, `families.json: families.${id}`);
  // Dual wielding: the base block, then a family's, then the weapon's own. A pair is a trade, never a better gun.
  const akimboBase = families.akimbo;
  check(akimboBase, S.akimbo, 'families.json: akimbo', problems);
  const akimboProblems = (a, where) => {
    for (const k of ['cone', 'pattern', 'kick', 'reload', 'raise']) if (typeof a?.[k] === 'number' && (a[k] < 1 || a[k] > 3)) problems.push(`${where}: akimbo.${k} multiplies what one gun has, 1-3 (a pair is never better than one gun)`);
    if (typeof a?.move === 'number' && (a.move < -0.1 || a.move > 0)) problems.push(`${where}: akimbo.move is taken off handling.move, -0.1 to 0`);
  };
  akimboProblems(akimboBase, 'families.json');
  for (const [id, f] of Object.entries(families.families ?? {})) akimboProblems(f.akimbo, `families.json: families.${id}`);

  const sounds = new Set(Object.keys(readJson(root, 'content/sounds.json').sounds));
  const procedural = new Set([...readFileSync(join(root, 'packages/client/src/content/models.ts'), 'utf8').matchAll(/path === '(procedural\/[\w-]+)'/g)].map((m) => m[1]));
  // Models under public/models, or a prop under public/props (the Ammo Box Kit's crate: content/props, `props/…`).
  const modelExists = (p) => procedural.has(p) || existsSync(join(root, /^props\//.test(p) ? 'packages/client/public' : 'packages/client/public/models', p));

  // Other sections (npcRoles: tools/content/npcs.mjs) are kept as they are.
  const { $comment: _lc, ...others } = content.lock;
  const lock = { ...others, weapons: { ...content.lock.weapons }, throwables: { ...(content.lock.throwables ?? {}) }, classes: { ...(content.lock.classes ?? {}) } };
  /** Codes: unique, and a code once given always names the same thing (also after it is retired). */
  const codes = (what, items, min) => {
    const seen = new Map();
    const given = new Map(Object.entries(lock[what]).map(([id, c]) => [c, id]));
    for (const { id, code, where } of items) {
      if (!Number.isInteger(code) || code < min) {
        problems.push(`${where}: code must be a whole number from ${min}`);
        continue;
      }
      if (seen.has(code)) problems.push(`${where}: code ${code} is also ${seen.get(code)}'s`);
      seen.set(code, id);
      if (lock[what][id] !== undefined && lock[what][id] !== code) problems.push(`${where}: ${id} has code ${lock[what][id]} (${LOCK}); a code never changes`);
      else if (given.has(code) && given.get(code) !== id) problems.push(`${where}: code ${code} was ${given.get(code)}'s (${LOCK}); codes are never reused`);
      else lock[what][id] = code;
    }
  };

  // Weapons.
  const weapons = [];
  for (const { file, data } of content.weapons) {
    // The file's own order, with the defaults it leaves out just before its view.
    const def = {};
    const fill = () => Object.entries(families.defaults).forEach(([k, v]) => !(k in data) && (def[k] = v));
    for (const [k, v] of Object.entries(data)) {
      if (k === 'view') fill();
      def[k] = v;
    }
    if (!('view' in data)) fill();
    const p = check(def, S.weapon, file);
    problems.push(...p);
    if (!def.view || !Array.isArray(def.botRange)) continue;
    const name = file.replace(/^.*\//, '').replace(/\.json$/, '');
    if (def.id !== `core.${name}`) problems.push(`${file}: id must be core.${name}`);
    if (def.slot < 0 || def.slot > 9) problems.push(`${file}: slot ${def.slot} is not 0-9`);
    if (def.botRange[0] > def.botRange[1]) problems.push(`${file}: botRange runs backwards`);
    handlingProblems(def.handling, file);
    if (def.vehicleDamage !== undefined && (def.vehicleDamage <= 0 || def.vehicleDamage > 5)) problems.push(`${file}: vehicleDamage multiplies what it does to vehicles, above 0 and at most 5`);
    for (const m of [def.view.model, def.view.fallback, def.view.held?.medium, def.view.held?.high, def.view.spent?.model, def.view.spent?.held?.medium, def.view.spent?.held?.high, def.view.hookModel]) if (m && !modelExists(m)) problems.push(`${file}: model ${m} not found under packages/client/public/models`);
    const sound = def.view.sound ?? `fire.${name}`;
    if (!sounds.has(sound)) problems.push(`${file}: sound ${sound} is not in content/sounds.json`);
    if (def.view.altShot && !sounds.has(def.view.altShot.sound)) problems.push(`${file}: sound ${def.view.altShot.sound} is not in content/sounds.json`);
    if (def.view.reloadSound && !sounds.has(def.view.reloadSound)) problems.push(`${file}: sound ${def.view.reloadSound} is not in content/sounds.json`);
    for (const k of ['explosionSound', 'impactSound', 'activeSound']) if (def.view[k] && def.view[k] !== 'none' && !sounds.has(def.view[k])) problems.push(`${file}: view.${k} ${def.view[k]} is not in content/sounds.json`);
    if (def.view.wind && !sounds.has(def.view.wind.sound)) problems.push(`${file}: view.wind.sound ${def.view.wind.sound} is not in content/sounds.json`);
    if (def.view.wind && !def.windupTicks && !def.charge) problems.push(`${file}: view.wind is for a gun that winds up (windupTicks) or charges (charge)`);
    if (def.view.wind?.rate && def.view.wind.rate.length !== 2) problems.push(`${file}: view.wind.rate is [empty, full]`);
    if (def.view.cycle && !sounds.has(def.view.cycle.sound)) problems.push(`${file}: sound ${def.view.cycle.sound} is not in content/sounds.json`);
    // The pump or bolt is done before the next shot can come (60 ticks a second).
    if (def.view.cycle && (def.view.cycle.at < 0 || def.view.cycle.at >= def.fireIntervalTicks / 60)) problems.push(`${file}: view.cycle.at starts the pump within the fire interval (0 to ${(def.fireIntervalTicks / 60).toFixed(2)} s)`);
    // Hidden by the owner (the Weapon Manager): the game's base kit can't be, or players would spawn without it.
    if (def.hidden !== undefined && def.hidden !== true) problems.push(`${file}: hidden is true or left out`);
    if (def.hidden) for (const why of hideBlockers(def.id, root)) problems.push(`${file}: can't be hidden: ${why}`);
    // Fire modes (spec §36): the first is the weapon's own trigger (its top-level fireMode), so readers that don't know modes see it.
    if (def.fireModes) {
      if (def.fireModes[0]?.mode !== (def.fireMode ?? 'auto')) problems.push(`${file}: fireModes[0] is the weapon's own trigger: its mode must be the weapon's fireMode (${def.fireMode ?? 'auto'})`);
      def.fireModes.forEach((m, i) => {
        if (m.mode === 'burst' && !(m.burst ?? def.burst)) problems.push(`${file}: fireModes[${i}] is a burst without a burst count`);
        if (i === 0 && (m.fireIntervalTicks !== undefined || m.burst || m.kick)) problems.push(`${file}: fireModes[0] takes the weapon's own interval, burst and kick (set them on the weapon)`);
      });
    }
    // Dual wielding needs the second trigger and the fire-mode key for itself, and a pair can't aim.
    if (def.akimbo !== undefined) {
      const no = (what) => problems.push(`${file}: akimbo is refused on a weapon with ${what}`);
      if (def.alt) no('an alt-fire (`alt`): right mouse is the second gun\'s trigger');
      if (def.view.zoomFov !== undefined || def.view.optic) no('a zoom scope (`view.zoomFov` or `view.optic`): a pair can\'t aim');
      if (def.fireModes) no('fire modes (`fireModes`): the fire-mode key puts the second gun away');
      if (def.kind === 'melee') no('kind "melee": melee pairs come later');
      const own = def.akimbo === true ? {} : def.akimbo;
      const from = own?.as ?? def.family;
      const fam = from ? families.families?.[from] : null;
      if (!from) problems.push(`${file}: akimbo on a weapon without a family needs \`"akimbo": { "as": "<family>" }\` (the family whose akimbo numbers it takes)`);
      else if (fam && !fam.akimbo) problems.push(`${file}: family ${from} has no akimbo block in families.json (add one, or name another family with \`as\`)`);
      akimboProblems(own, file);
      const move = (def.handling?.move ?? families.families?.[def.family]?.handling?.move ?? 1) + (own?.move ?? fam?.akimbo?.move ?? akimboBase?.move ?? 0);
      if (move < 0.85) problems.push(`${file}: a pair would run at ${move.toFixed(2)} of running speed; handling.move with akimbo.move stays at 0.85 or more`);
    }
    if (def.magazine > 0 && def.kind !== 'melee' && !def.ammo && def.reserveMax > 0) problems.push(`${file}: a weapon with a reserve needs an ammo type`);
    if (!p.length) weapons.push({ code: def.code, id: def.id, notes: def.notes, def: strip(def), file });
  }
  codes('weapons', weapons.map((w) => ({ id: w.id, code: w.code, where: w.file })), 1);
  weapons.sort((a, b) => a.code - b.code);
  const weaponIds = new Set(weapons.map((w) => w.id));

  // Throwables.
  let throwables = null;
  if (content.throwables) {
    throwables = [];
    for (const [i, t] of (content.throwables.throwables ?? []).entries()) {
      const where = `content/throwables.json: throwables[${i}]`;
      problems.push(...check(t, S.throwable, where));
      for (const m of [t?.view?.model, t?.view?.fallback, t?.view?.cover, ...Object.values(t?.view?.looks ?? {})]) if (m && !modelExists(m)) problems.push(`${where}: model ${m} not found under packages/client/public/models`);
      if (t?.explosionSound && !sounds.has(t.explosionSound)) problems.push(`${where}: explosionSound ${t.explosionSound} is not in content/sounds.json`);
      if (t?.activeSound && t.activeSound !== 'none' && !sounds.has(t.activeSound)) problems.push(`${where}: activeSound ${t.activeSound} is not in content/sounds.json`);
      if (t && typeof t === 'object') throwables.push({ code: t.code, kind: t.kind, notes: t.notes, def: strip(t), where });
    }
    codes('throwables', throwables.map((t) => ({ id: t.kind, code: t.code, where: t.where })), 0);
    throwables.sort((a, b) => a.code - b.code);
    // Snapshots send a throwable as its code, read back by position: codes run 0, 1, 2... with no gaps.
    throwables.forEach((t, i) => t.code !== i && problems.push(`${t.where}: throwable codes must run 0-${throwables.length - 1} with no gaps`));
  }

  // Abilities (numbers per kind; their behaviour is in sim/classes.ts).
  const abilities = content.abilities?.abilities ?? null;
  if (content.abilities) {
    const shapes = {
      sentry: obj({ rebuildSeconds: num, dispenser: obj({ radius: num, hps: num, ammo: num }), 'notes?': notes }),
      cloak: obj({ seconds: num, rechargeSeconds: num, 'notes?': notes }),
      overcharge: obj({ seconds: num, healing: num, 'notes?': notes }),
    };
    for (const [k, a] of Object.entries(abilities ?? {})) {
      if (!shapes[k]) problems.push(`content/abilities.json: unknown ability "${k}" (its behaviour has to be written in sim/classes.ts first)`);
      else check(a, shapes[k], `content/abilities.json: abilities.${k}`, problems);
    }
    for (const k of Object.keys(shapes)) if (!abilities?.[k]) problems.push(`content/abilities.json: abilities.${k} is missing`);
  }

  // Classes.
  let classes = null;
  if (content.classes) {
    const kinds = new Set((throwables ?? []).map((t) => t.kind));
    const classShape = obj({
      id: str, code: int, name: str, role: en(['Offence', 'Defence', 'Support']), blurb: str, health: num, speed: num, 'airJumps?': int,
      weapons: arr(str, 1), 'throwable?': obj({ kind: str, count: int }), 'ability?': en(Object.keys(abilities ?? {})), 'backstab?': bool, 'notes?': notes,
    });
    classes = [];
    for (const [i, c] of (content.classes.classes ?? []).entries()) {
      const where = `content/classes.json: classes[${i}] (${c?.id})`;
      problems.push(...check(c, classShape, where));
      if (!c || typeof c !== 'object') continue;
      for (const w of Array.isArray(c.weapons) ? c.weapons : []) if (!weaponIds.has(w)) problems.push(`${where}: weapon ${w} doesn't exist`);
      if (c.throwable?.kind && throwables && !kinds.has(c.throwable.kind)) problems.push(`${where}: throwable ${c.throwable.kind} doesn't exist`);
      classes.push({ code: c.code, id: c.id, notes: c.notes, def: strip(c), where });
    }
    codes('classes', classes.map((c) => ({ id: c.id, code: c.code, where: c.where })), 0);
    classes.sort((a, b) => a.code - b.code);
    // The class screen and snapshots send a class as its code, read back by position: 0, 1, 2... with no gaps.
    classes.forEach((c, i) => c.code !== i && problems.push(`${c.where}: class codes must run 0-${classes.length - 1} with no gaps`));
  }

  // Nothing given a code may silently disappear: it stays in the lock (retired), so its code is never reused.
  return { problems, out: { families, familyIds, weapons, throwables, classes, abilities, lock } };
}

// ---------------------------------------------------------------- write

const IDENT = /^[A-Za-z_$][\w$]*$/;
export const sq = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
export const numTs = (n) => (Object.is(n, -0) ? '-0' : String(n));
export const key = (k) => (IDENT.test(k) ? k : sq(k));
export function tsInline(v) {
  if (v === null) return 'null';
  if (typeof v === 'number') return numTs(v);
  if (typeof v === 'string') return sq(v);
  if (typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return `[${v.map(tsInline).join(', ')}]`;
  return `{ ${Object.entries(v).map(([k, x]) => `${key(k)}: ${tsInline(x)}`).join(', ')} }`;
}
function ts(v, ind) {
  const one = tsInline(v);
  if (v === null || typeof v !== 'object' || Array.isArray(v) || one.length + ind.length <= 120) return one;
  const next = `${ind}  `;
  return `{\n${Object.entries(v).map(([k, x]) => `${next}${key(k)}: ${ts(x, next)},`).join('\n')}\n${ind}}`;
}
export const comments = (notes, ind) => Object.entries(notes ?? {}).map(([k, n]) => `${ind}// ${k}: ${n}\n`).join('');

export function render(out) {
  const L = [];
  L.push('// Generated by tools/content/weapons.mjs from content/weapons/*.json. Do not edit by hand: edit the JSON and run');
  L.push('// `node tools/content/weapons.mjs`. The table loads with a match, the Armory or MapMaker, not with the menu');
  L.push('// (docs/LOADING.md, "The weapon table"); throwables, abilities and classes are in equipment.generated.ts.');
  L.push("import type { WeaponDefinition } from '../sim/weapons.ts';");
  L.push('');
  L.push('/** Weapon families (spec §34): their defaults are in weaponFamilies.generated.ts (gunplay, not the menu). */');
  L.push(`export const WEAPON_FAMILIES = [${out.familyIds.map(sq).join(', ')}] as const;`);
  L.push('');
  L.push('/** Every weapon, in network-code order (content/weapons/<name>.json over families.json `defaults`). */');
  L.push('export const CORE_WEAPONS: Readonly<Record<string, WeaponDefinition>> = {');
  for (const w of out.weapons) L.push(`${comments(w.notes, '  ')}  ${sq(w.id)}: ${ts(w.def, '  ')},`);
  L.push('};');
  L.push('');
  L.push('/** Network codes (wire and inventory key): never changed, never reused (content/codes.lock.json). */');
  L.push(`export const WEAPON_CODES: Readonly<Record<string, number>> = { ${out.weapons.map((w) => `${sq(w.id)}: ${w.code}`).join(', ')} };`);
  return `${L.join('\n')}\n`;
}

/** Throwables, abilities and classes (equipment.generated.ts): the menu reads them, so they stay out of the weapon table. */
export function renderEquipment(out) {
  const L = [];
  L.push('// Generated by tools/content/weapons.mjs from content/throwables.json, content/classes.json and content/abilities.json.');
  L.push('// Do not edit by hand: edit the JSON and run `node tools/content/weapons.mjs`. The weapons are in weapons.generated.ts.');
  if (out.classes) L.push("import type { ClassDef } from '../sim/classes.ts';");
  if (out.throwables) L.push("import type { ThrowableDefinition } from '../sim/weapons.ts';");
  if (out.throwables) {
    L.push('');
    L.push('/** Thrown equipment (G), in code order: a snapshot sends the code (its index here). */');
    L.push(`export const THROWABLES = [${out.throwables.map((t) => sq(t.kind)).join(', ')}] as const;`);
    L.push('export const THROWABLE_DEFS: Readonly<Record<(typeof THROWABLES)[number], ThrowableDefinition>> = {');
    for (const t of out.throwables) {
      const { code: _c, ...def } = t.def;
      L.push(`${comments(t.notes, '  ')}  ${key(t.kind)}: ${ts(def, '  ')},`);
    }
    L.push('};');
  }
  if (out.abilities) {
    L.push('');
    L.push('/** Class abilities: their numbers (content/abilities.json); behaviour in sim/classes.ts. */');
    L.push(`export const CLASS_ABILITIES = [${Object.keys(out.abilities).map(sq).join(', ')}] as const;`);
    L.push('export const ABILITIES = {');
    for (const [k, a] of Object.entries(out.abilities)) {
      const { notes, ...rest } = a;
      L.push(`${comments(notes, '  ')}  ${key(k)}: ${ts(rest, '  ')},`);
    }
    L.push('} as const;');
  }
  if (out.classes) {
    L.push('');
    L.push('/** Classes in code order: the class screen and snapshots send the code (its index here). */');
    L.push(`export const CLASS_IDS = [${out.classes.map((c) => sq(c.id)).join(', ')}] as const;`);
    L.push('export const CLASS_DEFS: Readonly<Record<(typeof CLASS_IDS)[number], ClassDef>> = {');
    for (const c of out.classes) {
      const { code: _c, ...def } = c.def;
      L.push(`${comments(c.notes, '  ')}  ${key(c.id)}: ${ts(def, '  ')},`);
    }
    L.push('};');
  }
  return `${L.join('\n')}\n`;
}

/** The gunplay families (FAMILY_DEFAULTS), in their own file. */
export function renderFamilies(out) {
  const L = [];
  L.push('// Generated by tools/content/weapons.mjs from content/weapons/families.json. Do not edit by hand: edit the JSON and');
  L.push('// run `node tools/content/weapons.mjs`.');
  L.push("import type { AkimboSpec, FamilyDefaults } from '../sim/gunplay.ts';");
  L.push("import type { WEAPON_FAMILIES } from './weapons.generated.ts';");
  L.push('');
  L.push('/** Family baselines (spec §4 velocities, §11 body multipliers, §37 falloff). */');
  L.push('export const FAMILY_DEFAULTS: Readonly<Record<(typeof WEAPON_FAMILIES)[number], FamilyDefaults>> = {');
  for (const id of out.familyIds) {
    const { notes, ...f } = out.families.families[id];
    L.push(`${comments(notes, '  ')}  ${key(id)}: ${ts(f, '  ')},`);
  }
  L.push('};');
  L.push('');
  L.push('/** Dual wielding: what a pair costs before a family\'s and a weapon\'s own numbers (families.json `akimbo`). */');
  L.push(`export const AKIMBO_BASE: Readonly<AkimboSpec> = ${tsInline(out.families.akimbo)};`);
  return `${L.join('\n')}\n`;
}

const byCode = (m) => Object.fromEntries(Object.entries(m).sort((a, b) => a[1] - b[1]));
/** The whole register: weapons.mjs's sections, then the other generators' (npcRoles: npcs.mjs), by name. */
export const lockText = (lock) => {
  const { weapons, throwables, classes, ...others } = lock;
  return `${JSON.stringify(
    {
      $comment:
        'Every network code ever given (tools/content/weapons.mjs and npcs.mjs keep it): a code never changes and is never reused, also after its weapon, throwable, class or NPC role is gone.',
      weapons: byCode(weapons ?? {}),
      throwables: byCode(throwables ?? {}),
      classes: byCode(classes ?? {}),
      ...Object.fromEntries(Object.keys(others).sort().map((k) => [k, byCode(others[k])])),
    },
    null,
    2,
  )}\n`;
};

// ---------------------------------------------------------------- main

function main() {
  const checkOnly = process.argv.includes('--check');
  const { problems, out } = build(load());
  if (problems.length) {
    console.error(`weapons: ${problems.length} problem(s)\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  const files = [
    [GENERATED, render(out)],
    [GENERATED_EQUIPMENT, renderEquipment(out)],
    [GENERATED_FAMILIES, renderFamilies(out)],
    [LOCK, lockText(out.lock)],
  ];
  const stale = files.filter(([rel, text]) => !existsSync(join(ROOT, rel)) || readFileSync(join(ROOT, rel), 'utf8') !== text).map(([rel]) => rel);
  if (checkOnly) {
    if (stale.length) {
      console.error(`weapons: out of date: ${stale.join(', ')} (run node tools/content/weapons.mjs)`);
      process.exit(1);
    }
  } else for (const [rel, text] of files) if (stale.includes(rel)) writeFileSync(join(ROOT, rel), text);
  console.log(`weapons OK: ${out.weapons.length} weapons, ${out.throwables?.length ?? 0} throwables, ${out.classes?.length ?? 0} classes${checkOnly ? '' : stale.length ? `; wrote ${stale.join(', ')}` : '; up to date'}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
