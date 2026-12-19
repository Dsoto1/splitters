// Types for weapon-edits-format.mjs (the Weapon Manager's change set), for the client page (tools/weaponManager.ts).

export const CHANGE_SET_FORMAT: 'tiletrigger.weapon-edits';
export const CHANGE_SET_VERSION: 1;
export const TEXT_LIMITS: { name: number; description: number; note: number };
export type SoundSlot = 'fire' | 'alt' | 'reload' | 'explosion' | 'impact' | 'active';
export const SOUND_SLOTS: readonly SoundSlot[];
export const EDIT_KEYS: readonly string[];
export const OPTIONAL_SOUND_SLOTS: readonly SoundSlot[];
export const NO_SOUND: 'none';
export type ThrowableSoundSlot = 'explosion' | 'active';
export const KEEPS_NONE: readonly SoundSlot[];
export const THROWABLE_SOUND_SLOTS: readonly ThrowableSoundSlot[];
export const LOADOUT_MAX: number;
export const THROWABLE_EDIT_KEYS: readonly string[];
export const SOUND_KEYS: { explosion: 'explosionSound'; impact: 'impactSound'; active: 'activeSound' };
export const BALLISTICS_KEYS: readonly ('round' | 'impact')[];
export const FAMILY_ROUND: 'family';
export const HITSCAN: 'hitscan';
export const SURFACE_IMPACT: 'round';
export function roundOf(def: { ballistic?: object | null }, families: Readonly<Record<string, { ballistic: object | null }>>): string | null;
export function hasActive(p: object | null | undefined, alt?: object | null): boolean;
export function blowsUp(p: { splashRadius?: number } | null | undefined): boolean;

export interface WeaponInfo {
  kind: string;
  pellets: number;
  magazine: number;
  reloadType: 'magazine' | 'shell' | null;
  hasFalloff: boolean;
  hasAccuracy: boolean;
  hasKick: boolean;
  hasBallistic: boolean;
  hasProjectile: boolean;
  hasAlt: boolean;
  blowsUp: boolean;
  hasActive: boolean;
  category: string | null;
  hasGuard: boolean;
  firesRounds: boolean;
  beam: boolean;
  familyRound: boolean;
}

export interface StatField {
  path: string;
  label: string;
  unit: string;
  scale?: number;
  min: number;
  max: number;
  int?: boolean;
  list?: boolean;
  when: (w: WeaponInfo) => boolean;
}
export const STAT_FIELDS: readonly StatField[];
export function statField(path: string): StatField | undefined;
export function weaponInfo(def: object, family: object | null | undefined): WeaponInfo;
export function applicableStats(info: WeaponInfo): StatField[];
export function getPath(o: unknown, path: string): unknown;

export type StatValue = number | number[];
export interface WeaponEdit {
  name?: string;
  hidden?: boolean;
  category?: string;
  description?: string;
  sounds?: Partial<Record<SoundSlot, string>>;
  sets?: Record<string, boolean>;
  stats?: Record<string, StatValue>;
  ballistics?: { round?: string; impact?: string };
  note?: string;
  was?: Record<string, unknown>;
}
export interface ChangeSet {
  format: typeof CHANGE_SET_FORMAT;
  version: typeof CHANGE_SET_VERSION;
  created: string;
  from: string;
  weapons: Record<string, WeaponEdit>;
  throwables?: Record<string, ThrowableEdit>;
  characters?: Record<string, { loadout: string[]; was?: readonly string[] }>;
}
export interface ThrowableEdit {
  sounds?: Partial<Record<ThrowableSoundSlot, string>>;
  note?: string;
  was?: Record<string, unknown>;
}
export function isEmptyThrowableEdit(e: ThrowableEdit | undefined): boolean;
export function isEmptyEdit(e: WeaponEdit | undefined): boolean;
export function buildChangeSet(edits: Record<string, WeaponEdit>, meta?: { created?: string; from?: string; throwables?: Record<string, ThrowableEdit>; characters?: Record<string, { loadout: string[]; was?: readonly string[] }> }): ChangeSet;
export function statProblems(path: string, value: unknown, info?: WeaponInfo): string[];

export interface ValidationContext {
  weapons: Map<string, { name: string; info: WeaponInfo; current?: (path: string) => unknown }>;
  sounds: Set<string>;
  sets: readonly { id: string; weapons?: readonly string[] | 'all'; spawn?: readonly string[]; sniper?: string }[];
  categories: readonly string[];
  rounds?: readonly string[];
  impactLooks?: readonly string[];
  blockers: (id: string) => string[];
  canJoinSet: (id: string) => string | null;
  throwables?: Map<string, { name: string; blowsUp: boolean; hasActive?: boolean }>;
  characters?: Set<string>;
  handHeld?: (id: string) => boolean;
}
export function validateChangeSet(cs: unknown, ctx: ValidationContext): { problems: string[]; warnings: string[] };
