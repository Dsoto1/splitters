// Types for character-edits-format.mjs (the Character Manager's change set), for the client page (tools/characterManager.ts).
import type { PortraitFraming } from './portrait-framing.mjs';

export const CHANGE_SET_FORMAT: 'tiletrigger.character-edits';
export const CHANGE_SET_VERSION: 1;
export const SEES_IN_DARK: readonly ('auto' | 'yes' | 'no')[];
export const TEXT_LIMITS: { name: number; variant: number; note: number; bio: number };
export const EDIT_KEYS: readonly string[];
export type Size = 'small' | 'standard' | 'large';
export type Movement = 'walker' | 'floater' | 'glider';
export const SIZES: readonly Size[];
export const MOVEMENTS: readonly Movement[];
export const MOVEMENT_LOCOMOTION: Record<Movement, 'hover' | 'roll' | undefined>;
export const MOVEMENT_LABELS: Record<Movement, string>;
export function movementOf(locomotion: string | undefined): Movement;
export const VOICES: readonly string[];
export const VOICE_LABELS: Record<string, string>;

export interface CharacterEdit {
  name?: string;
  group?: string;
  branch?: string | null;
  size?: Size;
  blood?: string;
  voice?: string;
  /** A bot name theme's id, or 'auto' (its row's). */
  nameTheme?: string;
  /** Night sight in the dark: 'yes', 'no', or 'auto' (by its name theme). */
  seesInDark?: 'auto' | 'yes' | 'no';
  bio?: string;
  movement?: Movement;
  variant?: string | null;
  variantOf?: string | null;
  /** Its Character Select portrait's framing (null: back to automatic). */
  portrait?: PortraitFraming | null;
  remove?: { replacement: string };
  note?: string;
  was?: Record<string, unknown>;
}

export interface CharacterInfo {
  id: string;
  name: string;
  group: string | null;
  branch: string | null;
  collection: string | null;
  tier: string;
  size: Size;
  blood: string;
  voice: string | null;
  nameTheme: string | null;
  /** Its own night sight setting (null: by its name theme). */
  seesInDark: boolean | null;
  bio: string;
  movement: Movement;
  variant: string | null;
  variantOf: string | null;
  /** Its own portrait framing (null or left out: automatic). */
  portrait?: PortraitFraming | null;
  npcOnly: boolean;
  playable: boolean;
}

export type EditedInfo = CharacterInfo & { removed: string | null };

export interface ChangeSet {
  format: 'tiletrigger.character-edits';
  version: 1;
  created: string;
  from: string;
  characters: Record<string, CharacterEdit>;
  rows?: Record<string, string[]>;
}

export interface ValidationContext {
  characters: Map<string, CharacterInfo>;
  groups: readonly string[];
  branches: Readonly<Record<string, string>>;
  bloods: readonly string[];
  nameThemes: readonly string[];
  reserved: Map<string, string>;
  rows: readonly string[];
}

export function isEmptyEdit(e: CharacterEdit | undefined): boolean;
export function buildChangeSet(edits: Record<string, CharacterEdit>, opts?: { created?: string; from?: string; rows?: Record<string, string[]> }): ChangeSet;
export function editedInfo(info: CharacterInfo, e: CharacterEdit | undefined): EditedInfo;
export function rowOf(c: EditedInfo): string | null;
export function validateChangeSet(cs: unknown, ctx: ValidationContext): { problems: string[]; warnings: string[] };
export function botNames(text: string): Set<string>;
