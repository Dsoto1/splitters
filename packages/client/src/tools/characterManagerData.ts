import { BLOOD_KINDS, CHARACTER_BRANCHES, CHARACTER_COLLECTIONS, CHARACTER_GROUPS, EXPERIMENTAL_SECTION, NAME_THEME_INFO, RETIRED_LOOKS, characterSections } from '@tiletrigger/shared';
import npcs from '../../../../content/npcs.json';
import botNamesText from '../../../shared/src/content/botNames.ts?raw';
import {
  botNames,
  buildChangeSet,
  editedInfo,
  isEmptyEdit,
  movementOf,
  rowOf,
  validateChangeSet,
  type ChangeSet,
  type CharacterEdit,
  type CharacterInfo,
  type EditedInfo,
  type ValidationContext,
} from '../../../../tools/content/character-edits-format.mjs';
import { samePortrait, tidyPortrait, type PortraitFraming } from '../../../../tools/content/portrait-framing.mjs';

/**
 * The Character Manager's state and rules (tools/characterManager.ts draws them; docs/FEATURES.md, "Character
 * Manager"): every character as its manifest (content/characters/*.json) has it, the owner's edits and dragged rows,
 * kept in this browser until sent; the same checks the repo tool runs (tools/content/character-edits-format.mjs); and
 * the change set the page sends. Nothing here changes the game: `node tools/content/apply-character-edits.mjs` applies
 * the change set in the repo, and a session lands it.
 */

export type Edits = Record<string, CharacterEdit>;
export type Rows = Record<string, string[]>;
export const STORAGE_KEY = 'tt.characterManager.v1';

interface Manifest {
  id: string;
  look?: string;
  name: string;
  status?: string;
  use?: string;
  group?: string;
  branch?: string;
  collection?: string;
  tier?: string;
  size?: 'small' | 'large';
  blood: string;
  voice?: string;
  nameTheme?: string;
  seesInDark?: boolean;
  locomotion?: string;
  variant?: string;
  variantOf?: string;
  npcOnly?: boolean;
  sortAs?: string;
  bio?: string;
  body?: string;
  portrait?: PortraitFraming;
}

const FILES = import.meta.glob<Manifest>('../../../../content/characters/*.json', { eager: true, import: 'default' });
const RETIRED = new Set(Object.keys(RETIRED_LOOKS));

export type Character = CharacterInfo & { look: string; body: string; sortAs?: string };

/** Every built character by look, as its manifest has it. */
export const CHARACTERS: ReadonlyMap<string, Character> = new Map(
  Object.values(FILES)
    .filter((m) => m.status !== 'queued' && m.look)
    .map((m) => [
      m.look!,
      {
        look: m.look!,
        id: m.id,
        name: m.name,
        group: m.group ?? null,
        branch: m.branch ?? null,
        collection: m.collection ?? null,
        tier: m.tier ?? 'core',
        size: m.size ?? 'standard',
        blood: m.blood,
        voice: m.voice ?? null,
        nameTheme: m.nameTheme ?? null,
        seesInDark: typeof m.seesInDark === 'boolean' ? m.seesInDark : null,
        bio: m.bio ?? '',
        movement: movementOf(m.locomotion),
        variant: m.variant ?? null,
        variantOf: m.variantOf ?? null,
        portrait: m.portrait ?? null,
        npcOnly: !!m.npcOnly,
        playable: /(^|\+)player($|\+)/.test(m.use ?? 'player') && !RETIRED.has(m.look!),
        body: m.body ?? 'male',
        ...(m.sortAs ? { sortAs: m.sortAs } : {}),
      } satisfies Character,
    ]),
);

export const GROUPS = CHARACTER_GROUPS.map((g) => ({ id: g.id as string, label: g.label as string }));
export const BRANCHES = CHARACTER_BRANCHES.map((b) => ({ id: b.id as string, label: b.label as string }));
export const BLOODS: readonly string[] = BLOOD_KINDS;
/** Bot name themes (botThemes.ts), by id and label: what kind of creature its bots are named as. */
export const NAME_THEME_CHOICES: readonly { id: string; label: string }[] = NAME_THEME_INFO;
export const ROW_LABELS: Record<string, string> = { ...Object.fromEntries(GROUPS.map((g) => [g.id, g.label])), ...Object.fromEntries(CHARACTER_COLLECTIONS.map((c) => [c.id, c.label])), [EXPERIMENTAL_SECTION]: 'Experimental', mapmaker: 'MapMaker only', npc: 'NPC only' };

/** The checks' view of the game (the same rules the repo tool applies). */
export function validationContext(): ValidationContext {
  const reserved = new Map<string, string>();
  for (const n of botNames(botNamesText)) reserved.set(n.toLowerCase(), "a bot's name (botNames.ts)");
  for (const r of npcs.roles as { label?: string }[]) if (r.label) reserved.set(r.label.toLowerCase(), "an NPC role's name (content/npcs.json)");
  return {
    characters: new Map([...CHARACTERS].map(([k, c]) => [k, c])),
    groups: GROUPS.map((g) => g.id),
    branches: Object.fromEntries(CHARACTER_BRANCHES.map((b) => [b.id, b.group])),
    bloods: BLOODS,
    nameThemes: NAME_THEME_CHOICES.map((t) => t.id),
    reserved,
    rows: [...GROUPS.map((g) => g.id), ...CHARACTER_COLLECTIONS.map((c) => c.id), EXPERIMENTAL_SECTION],
  };
}

/** Every character as the edits leave it. */
export function finals(edits: Edits): Map<string, EditedInfo & { look: string }> {
  return new Map([...CHARACTERS].map(([k, c]) => [k, { ...editedInfo(c, edits[k]), look: k }]));
}

export interface RowView {
  id: string;
  label: string;
  /** Tiles in order (draggable); each followed on the page by its variants. */
  looks: string[];
  /** Drag reorders it (a Character Select row); MapMaker-only and NPC-only aren't rows of the game. */
  sortable: boolean;
}

/** The rows as Character Select would show them with the edits: its sections (dragged order first), then MapMaker only, NPC only and removed. */
export function rowsView(edits: Edits, rows: Rows): RowView[] {
  const f = finals(edits);
  const roster = [...f.values()].filter((c) => rowOf(c)).map((c) => ({ id: c.look, name: c.name, group: rowOf(c)!, ...(CHARACTERS.get(c.look)!.sortAs ? { sortAs: CHARACTERS.get(c.look)!.sortAs } : {}) }));
  const out: RowView[] = characterSections(roster).map((s) => ({ id: s.id, label: ROW_LABELS[s.id] ?? s.label, looks: ordered(s.id, s.looks.map((l) => l.id!), rows), sortable: true }));
  const byName = (a: string, b: string) => f.get(a)!.name.localeCompare(f.get(b)!.name);
  const mapmaker = [...f.values()].filter((c) => !c.removed && c.npcOnly && !c.variantOf).map((c) => c.look).sort(byName);
  const npc = [...f.values()].filter((c) => !c.removed && !c.playable).map((c) => c.look).sort(byName);
  if (mapmaker.length) out.push({ id: 'mapmaker', label: ROW_LABELS.mapmaker!, looks: mapmaker, sortable: false });
  if (npc.length) out.push({ id: 'npc', label: ROW_LABELS.npc!, looks: npc, sortable: false });
  const removed = [...f.values()].filter((c) => c.removed && !c.variantOf).map((c) => c.look).sort(byName);
  if (removed.length) out.push({ id: 'removed', label: 'Marked for removal', looks: removed, sortable: false });
  return out;
}

/** A row's looks in the owner's dragged order (those not in it after, as Character Select has them). */
function ordered(sec: string, looks: string[], rows: Rows): string[] {
  const want = rows[sec];
  if (!want) return looks;
  return [...want.filter((l) => looks.includes(l)), ...looks.filter((l) => !want.includes(l))];
}

/** A character's variants as the edits leave them (picker order: by label). */
export function variantsOf(edits: Edits, look: string): string[] {
  return [...finals(edits).values()].filter((c) => c.variantOf === look).sort((a, b) => (a.variant ?? '').localeCompare(b.variant ?? '')).map((c) => c.look);
}

/** Rows tidied for sending: only the dragged rows, each with its current members in the shown order. */
export function cleanRows(edits: Edits, rows: Rows): Rows {
  const view = rowsView(edits, rows);
  return Object.fromEntries(Object.keys(rows).flatMap((sec) => {
    const r = view.find((v) => v.id === sec && v.sortable);
    return r ? [[sec, r.looks]] : [];
  }));
}

/** An edit with what the page saw before it (`was`), for whoever reviews the change set. */
function withWas(c: Character, e: CharacterEdit): CharacterEdit {
  const was: Record<string, unknown> = {};
  for (const k of ['name', 'group', 'branch', 'size', 'blood', 'voice', 'nameTheme', 'seesInDark', 'bio', 'movement', 'variant', 'variantOf', 'portrait'] as const) if (e[k] !== undefined) was[k] = c[k] ?? null;
  const { was: _old, ...rest } = e;
  return Object.keys(was).length ? { ...rest, was } : rest;
}

/** The change set the page sends, and its problems (the repo tool would refuse it with any). */
export function changeSet(edits: Edits, rows: Rows, created = new Date().toISOString()): { set: ChangeSet; problems: string[]; warnings: string[] } {
  const withPrev: Edits = {};
  for (const [k, e] of Object.entries(edits)) if (CHARACTERS.has(k) && !isEmptyEdit(e)) withPrev[k] = withWas(CHARACTERS.get(k)!, e);
  const set = buildChangeSet(withPrev, { created, from: 'Character Manager (?mode=characters&view=manage)', rows: cleanRows(edits, rows) });
  return { set, ...validateChangeSet(set, validationContext()) };
}

/** Tidy an edit: values back at the game's own dropped (so "edited" means different). Undefined when nothing is left. */
export function tidy(c: Character, e: CharacterEdit): CharacterEdit | undefined {
  const out: CharacterEdit = {};
  if (e.name !== undefined && e.name.trim() !== c.name) out.name = e.name;
  if (e.group !== undefined && e.group !== c.group) out.group = e.group;
  const group = out.group ?? c.group;
  if (group === 'soldiers' && e.branch !== undefined && e.branch !== c.branch) out.branch = e.branch;
  if (e.size !== undefined && e.size !== c.size) out.size = e.size;
  if (e.blood !== undefined && e.blood !== c.blood) out.blood = e.blood;
  if (e.voice !== undefined && (e.voice === 'auto' ? null : e.voice) !== c.voice) out.voice = e.voice;
  if (e.nameTheme !== undefined && (e.nameTheme === 'auto' ? null : e.nameTheme) !== c.nameTheme) out.nameTheme = e.nameTheme;
  if (e.seesInDark !== undefined && (e.seesInDark === 'auto' ? null : e.seesInDark === 'yes') !== c.seesInDark) out.seesInDark = e.seesInDark;
  if (e.bio !== undefined && e.bio.trim() && e.bio.trim().replace(/\s+/g, ' ') !== c.bio) out.bio = e.bio;
  if (e.movement !== undefined && e.movement !== c.movement) out.movement = e.movement;
  if (e.variant !== undefined && (e.variant?.trim() || null) !== c.variant) out.variant = e.variant?.trim() ? e.variant : null;
  if (e.variantOf !== undefined && (e.variantOf || null) !== c.variantOf) out.variantOf = e.variantOf || null;
  if (e.portrait !== undefined && !samePortrait(e.portrait, c.portrait)) out.portrait = e.portrait ? tidyPortrait(e.portrait) : null;
  if (e.remove) out.remove = e.remove;
  if (e.note?.trim()) out.note = e.note;
  return isEmptyEdit(out) ? undefined : out;
}

// ---------------------------------------------------------------- kept in this browser until sent

export function loadState(storage: Pick<Storage, 'getItem'> | null = safeStorage()): { edits: Edits; rows: Rows } {
  try {
    const v = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null') as { edits?: Edits; rows?: Rows } | null;
    const edits = Object.fromEntries(Object.entries(v?.edits ?? {}).filter(([k, e]) => CHARACTERS.has(k) && e && typeof e === 'object'));
    const rows = Object.fromEntries(Object.entries(v?.rows ?? {}).filter(([, l]) => Array.isArray(l)));
    return { edits, rows };
  } catch {
    return { edits: {}, rows: {} };
  }
}

export function saveState(s: { edits: Edits; rows: Rows }, storage: Pick<Storage, 'setItem' | 'removeItem'> | null = safeStorage()): void {
  try {
    if (Object.keys(s.edits).length || Object.keys(s.rows).length) storage?.setItem(STORAGE_KEY, JSON.stringify(s));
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
