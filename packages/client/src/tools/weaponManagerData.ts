import {
  CORE_ITEMS,
  CORE_WEAPONS,
  DEFAULT_RULES,
  FAMILY_DEFAULTS,
  WEAPON_CATEGORIES,
  WEAPON_SET_DEFS,
  WEAPON_SET_IDS,
  THROWABLE_DEFS,
  THROWABLES,
  gunplayOf,
  pickupWeapons,
  activeSoundOf,
  activeSoundUse,
  CORE_LOOKS,
  pickableLooks,
  ROUND_IMPACT_LOOKS,
  type RoundImpactLook,
  type ThrowableDefinition,
  type ThrowableKind,
  type WeaponDefinition,
} from '@tiletrigger/shared';
import { CHARACTER_LOADOUTS } from '@tiletrigger/shared/characterLoadouts';
import soundManifest from '../../../../content/sounds.json';
import soundLabels from 'virtual:sound-labels';
import {
  FAMILY_ROUND,
  HITSCAN,
  SURFACE_IMPACT,
  roundOf,
  NO_SOUND,
  SOUND_SLOTS,
  applicableStats,
  blowsUp,
  hasActive,
  isEmptyThrowableEdit,
  buildChangeSet,
  getPath,
  isEmptyEdit,
  validateChangeSet,
  weaponInfo,
  type ChangeSet,
  type SoundSlot,
  type StatValue,
  type ThrowableEdit,
  type ThrowableSoundSlot,
  type ValidationContext,
  type WeaponEdit,
  type WeaponInfo,
} from '../../../../tools/content/weapon-edits-format.mjs';

/**
 * The Weapon Manager's state and rules (tools/weaponManager.ts draws them; docs/FEATURES.md, "Weapon Manager"): the
 * owner's edits per weapon, kept in this browser until sent; an edited copy of a weapon's definition for the live
 * comparisons; the same checks the repo tool runs (tools/content/weapon-edits-format.mjs); and the change set the
 * page sends. Nothing here changes the game: the change set is applied in the repo by
 * `node tools/content/apply-weapon-edits.mjs`, and a session lands it.
 */

export type Edits = Record<string, WeaponEdit>;
export const STORAGE_KEY = 'tt.weaponManager.v1';

/** Each weapon's short description: `notes.description` in its content file (none yet for most). */
const FILES = import.meta.glob<{ notes?: Record<string, string> }>('../../../../content/weapons/*.json', { eager: true, import: 'default' });
const DESCRIPTIONS: Record<string, string> = {};
const DESIGN: Record<string, string> = {};
for (const [path, file] of Object.entries(FILES)) {
  const notes = file.notes;
  const id = `core.${path.replace(/^.*\//, '').replace(/\.json$/, '')}`;
  if (notes?.description) DESCRIPTIONS[id] = notes.description;
  if (notes?.design) DESIGN[id] = notes.design;
}
export const descriptionOf = (id: string): string => DESCRIPTIONS[id] ?? '';
/** The weapon's design note, shown as a hint where it has no description yet. */
export const designNoteOf = (id: string): string => DESIGN[id] ?? '';

/** Every weapon in the game, by slot then name (mounted guns, slot 0, last). */
export function weaponList(): WeaponDefinition[] {
  return Object.values(CORE_WEAPONS).sort((a, b) => (a.slot || 99) - (b.slot || 99) || a.displayName.localeCompare(b.displayName));
}

export const infoOf = (def: WeaponDefinition): WeaponInfo => weaponInfo(def, def.family ? FAMILY_DEFAULTS[def.family] : null);

// ---------------------------------------------------------------- ballistics (owner, 2026-11-27)

/** The round profiles a gun can take: the families with one (FAMILY_DEFAULTS; the shotgun's pellets have none). */
export const ROUND_PROFILES = (Object.keys(FAMILY_DEFAULTS) as (keyof typeof FAMILY_DEFAULTS)[]).filter((f) => FAMILY_DEFAULTS[f].ballistic);
const ACRONYMS: Record<string, string> = { smg: 'SMG', lmg: 'LMG' };
const familyLabel = (f: string) => ACRONYMS[f] ?? f.charAt(0).toUpperCase() + f.slice(1).replace(/_/g, ' ');

/** A round profile as the page names it: its family and what it does (speed, drop, punch). */
export function roundLabel(round: string, def?: WeaponDefinition): string {
  if (round === HITSCAN) return 'Hitscan (lands at once, no flight or drop)';
  if (round === FAMILY_ROUND) {
    const fam = def?.family;
    const b = fam ? FAMILY_DEFAULTS[fam].ballistic : null;
    return fam ? `Its family's (${familyLabel(fam)}${b ? `: ${b.velocity} m/s` : ', hitscan'})` : 'Its own default (hitscan)';
  }
  const b = FAMILY_DEFAULTS[round as keyof typeof FAMILY_DEFAULTS]?.ballistic;
  if (!b) return round;
  const drop = b.gravityScale > 1 ? `, ${b.gravityScale}× drop` : '';
  return `${familyLabel(round)} round: ${b.velocity} m/s${drop}, punch ${b.energy}`;
}

/** The round a weapon has as the choice names it (null: its own tuned numbers, none of the profiles). */
export const roundNow = (def: WeaponDefinition): string | null => roundOf(def, FAMILY_DEFAULTS);

/** The landing looks as the page names them (the projectiles' own looks: client game/projectileLand.ts). */
export const IMPACT_LOOK_LABELS: Record<RoundImpactLook, string> = {
  blasterBolt: 'Energy scorch, orange (the Blaster X-42\'s)',
  voltBolt: 'Energy spark, cyan (the Stormvolt\'s)',
  nail: 'Nail (a small hole)',
  shard: 'Shard (a small hole)',
  disc: 'Disc (sparks, no hole)',
  arrow: 'Arrow (a hole)',
  stinger: 'Stinger dart (a small hole, a yellow sting)',
  spear: 'Spear (a big hole)',
  slime: 'Slime splat (green)',
  frost: 'Frost puff',
};
export const IMPACT_LOOKS: readonly RoundImpactLook[] = ROUND_IMPACT_LOOKS;
export const impactLabel = (look: string | undefined): string => (look && look !== SURFACE_IMPACT ? (IMPACT_LOOK_LABELS[look as RoundImpactLook] ?? look) : "The surface's own (hole, sparks, dust)");


/** A stat's value in the game now: the weapon's own, else what its family gives it. */
export function currentStat(def: WeaponDefinition, path: string): StatValue | undefined {
  const gp = gunplayOf(def);
  const [head, leaf] = path.split('.') as [string, string | undefined];
  const from = (o: unknown) => getPath(o, leaf!) as StatValue | undefined;
  switch (head) {
    case 'falloff':
      return from(gp.falloff);
    case 'accuracy':
      return from(gp.accuracy);
    case 'kick':
      return from(gp.kick);
    case 'ballistic':
      return from(gp.ballistic ?? def.ballistic ?? (def.family ? FAMILY_DEFAULTS[def.family].ballistic : null));
    case 'handling':
      return from(gp.handling);
    case 'headshot':
      return gp.head;
    case 'reload':
      return from(def.reload);
    default:
      return getPath(def, path) as StatValue | undefined;
  }
}

/**
 * The sound a weapon plays in a slot now (fire: its own or `fire.<name>`; reload: its own or every weapon's;
 * explosion and impact: its own or none, NO_SOUND).
 */
export function currentSound(def: WeaponDefinition, slot: SoundSlot): string | null {
  if (slot === 'fire') return def.view.sound ?? `fire.${def.id.replace(/^core\./, '')}`;
  if (slot === 'alt') return def.view.altShot?.sound ?? null;
  if (slot === 'explosion') return def.view.explosionSound ?? NO_SOUND;
  if (slot === 'impact') return def.view.impactSound ?? NO_SOUND;
  if (slot === 'active') return activeSoundOf(def.view.activeSound, activeSoundUse(def.projectile, def.alt?.projectile)) ?? NO_SOUND;
  return def.view.reloadSound ?? 'reload.start';
}

/** What an active sound plays for, in words (the Manager's slot note): "while its fire burns", "while the flare lies burning". */
export function activeUseText(p: ThrowableDefinition['projectile'] | undefined, alt?: ThrowableDefinition['projectile']): string {
  const use = activeSoundUse(p, alt);
  if (!use) return '';
  if (use === 'lying') return 'while it lies burning, until the strike';
  return { fire: 'while its fire burns', toxic: 'while its gas cloud lasts', goo: 'while its goo lies', oil: 'while its oil lies (burning oil is a fire)', singularity: 'while its gravity field pulls', smoke: 'while its smoke pours out' }[use.zone];
}

/** Whether anything a weapon fires blows up (an explosion sound is for it). */
export const weaponBlowsUp = (def: WeaponDefinition): boolean => blowsUp(def.projectile) || blowsUp(def.alt?.projectile);

/** The sound slots a weapon has (alt only with a second-trigger shot, explosion only when something it fires blows up). */
export const soundSlots = (def: WeaponDefinition): SoundSlot[] =>
  SOUND_SLOTS.filter((s) => (s !== 'alt' || !!def.view.altShot) && (s !== 'explosion' || weaponBlowsUp(def)) && (s !== 'active' || hasActive(def.projectile, def.alt?.projectile)));

/** A slot's title on the page. */
export const SLOT_LABELS: Record<SoundSlot, string> = { fire: 'Fire', alt: 'Alt-fire', reload: 'Reload', explosion: 'Explosion', impact: 'Impact sound', active: 'Active' };

/** A sound's name on the page, "None" for NO_SOUND (with what plays instead). */
export function slotSoundLabel(slot: SoundSlot, id: string): string {
  if (id !== NO_SOUND) return soundLabel(id);
  return slot === 'explosion' ? 'None (the shared explosion)' : slot === 'impact' ? "None (the surface's own)" : slot === 'active' ? 'None (silent)' : 'None';
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/**
 * The weapon as the edit would make it, for the live comparisons and the list: a new object (the sim's caches key on
 * the definition, so the edited copy gets its own numbers).
 */
export function editedDef(def: WeaponDefinition, e: WeaponEdit | undefined): WeaponDefinition {
  if (isEmptyEdit(e)) return def;
  const d = clone(def) as WeaponDefinition & Record<string, unknown>;
  if (e!.name !== undefined) d.displayName = e!.name.trim() || def.displayName;
  if (e!.category !== undefined) d.category = e!.category as WeaponDefinition['category'];
  if (e!.hidden !== undefined) d.hidden = e!.hidden || undefined;
  const s = e!.sounds ?? {};
  if (s.fire) d.view.sound = s.fire;
  if (s.alt && d.view.altShot) d.view.altShot.sound = s.alt;
  if (s.reload) d.view.reloadSound = s.reload;
  if (s.explosion) d.view.explosionSound = s.explosion === NO_SOUND ? undefined : s.explosion;
  if (s.impact) d.view.impactSound = s.impact === NO_SOUND ? undefined : s.impact;
  if (s.active) d.view.activeSound = s.active;
  const b = e!.ballistics ?? {};
  if (b.round === FAMILY_ROUND) delete d.ballistic;
  else if (b.round === HITSCAN) d.ballistic = null;
  else if (b.round) d.ballistic = { ...FAMILY_DEFAULTS[b.round as keyof typeof FAMILY_DEFAULTS].ballistic! };
  if (b.impact) d.view.impact = b.impact === SURFACE_IMPACT ? undefined : (b.impact as RoundImpactLook);
  for (const [path, v] of Object.entries(e!.stats ?? {})) {
    const [head, leaf] = path.split('.') as [string, string | undefined];
    if (!leaf) {
      d[head] = v;
      continue;
    }
    const famFalloff = def.family ? FAMILY_DEFAULTS[def.family].falloff : null;
    const base = (d[head] as Record<string, unknown> | undefined) ?? (head === 'falloff' ? { ...famFalloff } : {});
    d[head] = { ...base, [leaf]: v };
  }
  return d;
}

// ---------------------------------------------------------------- sets

export type SetMembership = { id: string; name: string; editable: boolean; member: boolean; locked?: string; note?: string };

/** Whether a weapon can be in a set's list (a category, carried, a pickup to hold it), else why not. */
export function canJoinSet(id: string): string | null {
  const w = CORE_WEAPONS[id];
  if (!w?.category) return 'it has no category (tools, mode-only weapons and mounted guns are never in a set)';
  if (!(w.slot >= 1)) return 'a mounted gun (slot 0) is never in a set';
  if (!CORE_ITEMS.some((i) => i.effect.kind === 'weapon' && i.effect.weapon === id)) return 'it has no pickup, so a set\'s pickups couldn\'t hold it';
  return null;
}

/** A weapon's place in every set, with the edit's changes: lists can be edited; Mixed bag and Standard can't. */
export function setsOf(def: WeaponDefinition, e: WeaponEdit | undefined): SetMembership[] {
  return WEAPON_SET_IDS.map((sid) => {
    const set = WEAPON_SET_DEFS[sid];
    if (set.weapons === undefined) return { id: sid, name: set.name, editable: false, member: true, note: 'leaves weapons as placed' };
    if (set.weapons === 'all') return { id: sid, name: set.name, editable: false, member: !!def.category && def.slot >= 1 && !canJoinSet(def.id), note: 'every weapon a pickup can hold' };
    const listed = set.weapons.includes(def.id);
    const locked = set.spawn?.includes(def.id) ? 'everyone spawns with it' : set.sniper === def.id ? 'sniper bots carry it' : undefined;
    const member = e?.sets?.[sid] ?? listed;
    return { id: sid, name: set.name, editable: !locked && (listed || !canJoinSet(def.id)), member, ...(locked ? { locked } : {}) };
  });
}

// ---------------------------------------------------------------- hiding

const STARTING = new Set(Object.values(DEFAULT_RULES).flatMap((r) => r.startingWeapons));

/** Why a weapon can't be hidden (the repo tool's own rules: tools/content/weapons.mjs hideBlockers), or none. */
export function hideBlockers(id: string): string[] {
  const out: string[] = [];
  if (STARTING.has(id)) out.push("a mode's starting weapon");
  for (const sid of WEAPON_SET_IDS) {
    const s = WEAPON_SET_DEFS[sid];
    if (s.spawn?.includes(id)) out.push(`the ${s.name} set spawns with it`);
    if (s.sniper === id) out.push(`the ${s.name} set's sniper gun`);
  }
  if (id === 'core.rifle') out.push("Roulette's fallback signature");
  return [...new Set(out)];
}

// ---------------------------------------------------------------- sounds

export const SOUND_IDS = Object.keys(soundManifest.sounds).sort();

type SoundEntry = { synth?: string; lazy?: boolean };
const SOUND_DEFS = soundManifest.sounds as Record<string, SoundEntry>;

/** The sci-fi and energy guns' sounds (their ids' second part). */
const SCIFI = /^fire\.(plasma|pulse|laser|railgun|arc|freeze|vortex|disc|bubble|goo|flame|nail)(\.|$)/;
const LAUNCH = /^fire\.(launcher|rockets|swarm|flare|flak)(\.|$)/;

/** A sound's name in the picker: its manifest label ("Rifle: HK416 close"), else its id. */
export const soundLabel = (id: string): string => soundLabels[id] ?? id;

/** The sound library as the picker groups it (each group in label order). */
export function soundGroups(): { label: string; ids: string[] }[] {
  const groups: [string, (id: string) => boolean][] = [
    ['Guns', (id) => id.startsWith('fire.') && !SCIFI.test(id) && !LAUNCH.test(id) && !SOUND_DEFS[id]?.synth],
    ['Sci-fi and energy', (id) => SCIFI.test(id) && !SOUND_DEFS[id]?.synth],
    ['Launchers and rockets', (id) => LAUNCH.test(id) && !SOUND_DEFS[id]?.synth],
    ['Synthesised weapon sounds', (id) => id.startsWith('fire.') && !!SOUND_DEFS[id]?.synth],
    ['Reload and handling', (id) => /^(reload\.|weapon\.|dryfire$|throw$|knife\.)/.test(id)],
    ['Impacts and explosions', (id) => /^(impact\.|explosion|break\.|glass\.|blood\.|bounce\.)/.test(id)],
    ['Loops: fires, hisses, fields, engines, ambience', (id) => /^(loop\.|vehicle\.engine|ambience\.)/.test(id)],
    // Sonniss pass 4 (2026-11-29): the rest of the owner's bundle files, all picker-only (docs/AUDIO.md).
    ['Doors, foley and water', (id) => /^(door\.|foley\b|footstep|water\.)/.test(id)],
    ['Voices and creatures', (id) => /^(voice|creature)\./.test(id)],
    ['Sci-fi, magic and UI', (id) => /^(fx|ui)\./.test(id)],
    ['Everything else', () => true],
  ];
  const left = new Set(SOUND_IDS);
  return groups.map(([label, test]) => {
    const ids = [...left].filter(test).sort((a, b) => soundLabel(a).localeCompare(soundLabel(b)) || a.localeCompare(b));
    for (const id of ids) left.delete(id);
    return { label, ids };
  });
}

// ---------------------------------------------------------------- checking and sending

/** The checks' view of the game (the same rules the repo tool applies). */
export function validationContext(): ValidationContext {
  const weapons: ValidationContext['weapons'] = new Map();
  for (const def of Object.values(CORE_WEAPONS)) weapons.set(def.id, { name: def.displayName, info: infoOf(def), current: (path) => currentStat(def, path) });
  return {
    weapons,
    sounds: new Set(SOUND_IDS),
    sets: WEAPON_SET_IDS.map((sid) => WEAPON_SET_DEFS[sid]),
    categories: WEAPON_CATEGORIES,
    rounds: ROUND_PROFILES,
    impactLooks: ROUND_IMPACT_LOOKS,
    blockers: hideBlockers,
    canJoinSet,
    throwables: new Map(throwableList().map((t) => [t.kind, { name: t.displayName, blowsUp: blowsUp(t.projectile), hasActive: hasActive(t.projectile) }])),
    characters: new Set(loadoutCharacters().map((c) => c.id)),
    handHeld: (id: string) => (CORE_WEAPONS[id]?.slot ?? 0) >= 1,
  };
}

// ---------------------------------------------------------------- characters' thematic loadouts

/** A character's thematic default loadout edit: look id -> weapon ids (the last held; [] removes it). */
export type LoadoutEdits = Record<string, string[]>;
const LOADOUT_STORAGE_KEY = 'tiletrigger.weaponManager.loadouts';

/** The characters a thematic loadout can be set for (Character Select's own, by name), with the default each has now. */
export function loadoutCharacters(): { id: string; name: string; group: string; loadout: readonly string[] }[] {
  return pickableLooks(CORE_LOOKS)
    .filter((l) => l.parts.length === 1)
    .map((l) => ({ id: l.id, name: l.name, group: l.group ?? '', loadout: CHARACTER_LOADOUTS[l.id] ?? [] }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The hand-held weapons a loadout may name, by name. */
export const loadoutWeapons = (): WeaponDefinition[] => Object.values(CORE_WEAPONS).filter((d) => d.slot >= 1).sort((a, b) => a.displayName.localeCompare(b.displayName));

export function loadLoadoutEdits(storage: Pick<Storage, 'getItem'> | null = safeStorage()): LoadoutEdits {
  try {
    const v = JSON.parse(storage?.getItem(LOADOUT_STORAGE_KEY) ?? 'null') as unknown;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v as LoadoutEdits).filter(([, l]) => Array.isArray(l) && l.every((id) => CORE_WEAPONS[id])));
  } catch {
    return {};
  }
}

export function saveLoadoutEdits(edits: LoadoutEdits, storage: Pick<Storage, 'setItem' | 'removeItem'> | null = safeStorage()): void {
  try {
    if (Object.keys(edits).length) storage?.setItem(LOADOUT_STORAGE_KEY, JSON.stringify(edits));
    else storage?.removeItem(LOADOUT_STORAGE_KEY);
  } catch {
    // As saveEdits.
  }
}

/** An edit with what the page saw before it (`was`), for whoever reviews the change set. */
export function withWas(def: WeaponDefinition, e: WeaponEdit): WeaponEdit {
  const was: Record<string, unknown> = {};
  if (e.name !== undefined) was.name = def.displayName;
  if (e.hidden !== undefined) was.hidden = !!def.hidden;
  if (e.category !== undefined) was.category = def.category ?? null;
  if (e.description !== undefined) was.description = descriptionOf(def.id);
  if (e.sounds && Object.keys(e.sounds).length) was.sounds = Object.fromEntries(Object.keys(e.sounds).map((k) => [k, currentSound(def, k as SoundSlot)]));
  if (e.stats && Object.keys(e.stats).length) was.stats = Object.fromEntries(Object.keys(e.stats).map((k) => [k, currentStat(def, k)]));
  if (e.sets && Object.keys(e.sets).length) was.sets = Object.fromEntries(Object.keys(e.sets).map((sid) => [sid, setsOf(def, undefined).find((m) => m.id === sid)?.member ?? false]));
  const { was: _old, ...rest } = e;
  return Object.keys(was).length ? { ...rest, was } : rest;
}

/** The change set the page sends, and its problems (the repo tool would refuse it with any). */
export function changeSet(edits: Edits, created = new Date().toISOString(), thrown: ThrowEdits = {}, loadouts: LoadoutEdits = {}): { set: ChangeSet; problems: string[] } {
  const withPrev: Edits = {};
  for (const [id, e] of Object.entries(edits)) if (CORE_WEAPONS[id] && !isEmptyEdit(e)) withPrev[id] = withWas(CORE_WEAPONS[id]!, e);
  const throwables: ThrowEdits = {};
  for (const [kind, e] of Object.entries(thrown)) {
    const t = THROWABLE_DEFS[kind as ThrowableKind];
    if (!t || isEmptyThrowableEdit(e)) continue;
    const { was: _w, ...rest } = e;
    throwables[kind] = e.sounds && Object.keys(e.sounds).length ? { ...rest, was: { sounds: Object.fromEntries(Object.keys(e.sounds).map((k) => [k, throwableSound(t)])) } } : rest;
  }
  const characters = Object.fromEntries(Object.entries(loadouts).map(([look, loadout]) => [look, { loadout, was: [...(CHARACTER_LOADOUTS[look] ?? [])] }]));
  const set = buildChangeSet(withPrev, { created, from: 'Weapon Manager (?mode=weapons, Manage)', throwables, characters });
  return { set, problems: validateChangeSet(set, validationContext()).problems };
}

/**
 * Tidy an edit: values back at the game's own are dropped (so "edited" means different), empty parts removed.
 * Returns undefined when nothing is left.
 */
export function tidy(def: WeaponDefinition, e: WeaponEdit): WeaponEdit | undefined {
  const out: WeaponEdit = {};
  if (e.name !== undefined && e.name.trim() !== def.displayName) out.name = e.name;
  if (e.hidden !== undefined && e.hidden !== !!def.hidden) out.hidden = e.hidden;
  if (e.category !== undefined && e.category !== def.category) out.category = e.category;
  if (e.description !== undefined && e.description.trim() !== descriptionOf(def.id)) out.description = e.description;
  const sounds = Object.fromEntries(Object.entries(e.sounds ?? {}).filter(([k, v]) => v !== currentSound(def, k as SoundSlot)));
  if (Object.keys(sounds).length) out.sounds = sounds;
  const base = setsOf(def, undefined);
  const sets = Object.fromEntries(Object.entries(e.sets ?? {}).filter(([sid, v]) => base.find((m) => m.id === sid)?.member !== v));
  if (Object.keys(sets).length) out.sets = sets;
  const stats = Object.fromEntries(Object.entries(e.stats ?? {}).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(currentStat(def, k))));
  if (Object.keys(stats).length) out.stats = stats;
  const b: NonNullable<WeaponEdit['ballistics']> = {};
  if (e.ballistics?.round !== undefined && e.ballistics.round !== roundNow(def)) b.round = e.ballistics.round;
  if (e.ballistics?.impact !== undefined && e.ballistics.impact !== (def.view.impact ?? SURFACE_IMPACT)) b.impact = e.ballistics.impact;
  if (Object.keys(b).length) out.ballistics = b;
  if (e.note?.trim()) out.note = e.note;
  return isEmptyEdit(out) ? undefined : out;
}

export { applicableStats };

// ---------------------------------------------------------------- throwables (their sounds only)

export type ThrowEdits = Record<string, ThrowableEdit>;
export const THROW_STORAGE_KEY = 'tt.weaponManager.throwables.v1';

/** Every throwable, in code order. */
export const throwableList = (): ThrowableDefinition[] => THROWABLES.map((k) => THROWABLE_DEFS[k]);

/** A throwable's explosion sound now (its own or none, NO_SOUND), or with `slot` 'active' its active sound (its own, else its zone's; NO_SOUND: silent). */
export const throwableSound = (t: ThrowableDefinition, slot: ThrowableSoundSlot = 'explosion'): string =>
  slot === 'active' ? (activeSoundOf(t.activeSound, activeSoundUse(t.projectile)) ?? NO_SOUND) : (t.explosionSound ?? NO_SOUND);

/** The sound slots a throwable has: explosion when it blows up, active when it leaves a zone or lies burning. */
export const throwableSlots = (t: ThrowableDefinition): ThrowableSoundSlot[] => [...(blowsUp(t.projectile) ? (['explosion'] as const) : []), ...(hasActive(t.projectile) ? (['active'] as const) : [])];

/** A throwable's edit tidied (a sound back at the game's drops out); undefined when nothing is left. */
export function tidyThrowable(t: ThrowableDefinition, e: ThrowableEdit): ThrowableEdit | undefined {
  const out: ThrowableEdit = {};
  const slots = throwableSlots(t);
  const sounds = Object.fromEntries(Object.entries(e.sounds ?? {}).filter(([k, v]) => slots.includes(k as ThrowableSoundSlot) && v !== throwableSound(t, k as ThrowableSoundSlot)));
  if (Object.keys(sounds).length) out.sounds = sounds;
  if (e.note?.trim()) out.note = e.note;
  return isEmptyThrowableEdit(out) ? undefined : out;
}

export function loadThrowEdits(storage: Pick<Storage, 'getItem'> | null = safeStorage()): ThrowEdits {
  try {
    const v = JSON.parse(storage?.getItem(THROW_STORAGE_KEY) ?? 'null') as unknown;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v as ThrowEdits).filter(([k, e]) => THROWABLE_DEFS[k as ThrowableKind] && e && typeof e === 'object'));
  } catch {
    return {};
  }
}

export function saveThrowEdits(edits: ThrowEdits, storage: Pick<Storage, 'setItem' | 'removeItem'> | null = safeStorage()): void {
  try {
    if (Object.keys(edits).length) storage?.setItem(THROW_STORAGE_KEY, JSON.stringify(edits));
    else storage?.removeItem(THROW_STORAGE_KEY);
  } catch {
    // As saveEdits.
  }
}

// ---------------------------------------------------------------- kept in this browser until sent

export function loadEdits(storage: Pick<Storage, 'getItem'> | null = safeStorage()): Edits {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    const v = raw ? (JSON.parse(raw) as unknown) : null;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v as Edits).filter(([id, e]) => CORE_WEAPONS[id] && e && typeof e === 'object'));
  } catch {
    return {};
  }
}

export function saveEdits(edits: Edits, storage: Pick<Storage, 'setItem' | 'removeItem'> | null = safeStorage()): void {
  try {
    if (Object.keys(edits).length) storage?.setItem(STORAGE_KEY, JSON.stringify(edits));
    else storage?.removeItem(STORAGE_KEY);
  } catch {
    // Private windows and blocked storage: the edits live as long as the page.
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** pickupWeapons, for the list's "in random pickups" line. */
export const inRandomPickups = (def: WeaponDefinition): boolean => !def.hidden && pickupWeapons().some((w) => w.id === def.id);
