/**
 * Edits to a map's own set piece definition (docs/BUILDING_KIT.md, "Edit the piece: every copy"): pure and
 * undoable like the rest of editor/operations.ts. They change the definition the map carries (`setPieceDefs`, a
 * `local.*` piece), so every copy follows; shipped pieces (content/setpieces/) are never edited, and neither is a
 * building (its parts are derived from it: the Build tool edits it).
 *
 * - "Use style role": parts that wear a literal material take a role (stone, trim, floor, …) instead, so the map's
 *   style (or the copy's own) paints them. Paint on one part of one copy (`overrides.paint`) still wins over it.
 *
 * No map format change: roles (v27) are fields a map could always carry.
 */
import { SET_PIECE_MATERIAL_ROLES, SetPieceDefinition, type MapDocument, type SetPieceMaterialRole, type SetPiecePart } from '../map/schema.ts';
import { checkSetPieceDefinition } from '../map/setPieceCheck.ts';
import type { EditCommand } from './commands.ts';

/** A material given as itself (not a role): a library material and its tint. */
export interface LiteralMaterial {
  material: string;
  tint: string | null;
}

/** A literal material a definition's parts wear, and those parts (by index). */
export interface DefinitionMaterial extends LiteralMaterial {
  parts: number[];
}

type TileSurfaces = NonNullable<Extract<SetPiecePart, { kind: 'tile' }>['surfaces']>;
const same = (a: LiteralMaterial, b: LiteralMaterial) => a.material === b.material && (a.tint ?? null) === (b.tint ?? null);
const key = (m: LiteralMaterial) => `${m.material}|${m.tint ?? ''}`;

/** The literal materials a part wears: a tile part's surfaces given as materials, a block's material. */
export function partLiteralMaterials(part: SetPiecePart): LiteralMaterial[] {
  const out: LiteralMaterial[] = [];
  const add = (m: LiteralMaterial) => {
    if (!out.some((x) => same(x, m))) out.push({ material: m.material, tint: m.tint ?? null });
  };
  if (part.kind === 'tile') {
    for (const v of Object.values(part.surfaces ?? {})) if (v && 'material' in v) add(v);
  } else if (part.kind === 'block' && typeof part.material === 'string') add({ material: part.material, tint: part.tint ?? null });
  return out;
}

/** Every literal material in a definition with the parts that wear it, most worn first (ties in the order met). */
export function definitionMaterials(def: Pick<SetPieceDefinition, 'parts'>): DefinitionMaterial[] {
  const out = new Map<string, DefinitionMaterial>();
  def.parts.forEach((part, i) => {
    for (const m of partLiteralMaterials(part)) {
      const k = key(m);
      const e = out.get(k) ?? { ...m, parts: [] };
      e.parts.push(i);
      out.set(k, e);
    }
  });
  return [...out.values()].sort((a, b) => b.parts.length - a.parts.length);
}

/**
 * Why a definition can't be edited here (shipped, a building, not carried by the map), or null when it can. The same
 * rule the inspector uses to offer these edits: a map's own (`local.*`) piece in its `setPieceDefs`, not a building.
 */
export function definitionEditRefusal(doc: Pick<MapDocument, 'setPieceDefs'>, defId: string): string | null {
  if (!defId.startsWith('local.')) return 'shipped set pieces are not edited: Save as set piece makes one of your own';
  const def = doc.setPieceDefs?.find((d) => d.id === defId);
  if (!def) return `the map carries no set piece ${defId}`;
  if (def.building || def.family === 'building') return 'a building is edited with the Build tool';
  return null;
}

/** The command that puts one changed definition in place of the map's copy (one undo step), checked first. */
function replaceDef(doc: MapDocument, def: SetPieceDefinition): EditCommand | { error: string } {
  const parsed = SetPieceDefinition.safeParse(def);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'the piece would not be valid' };
  const problems = checkSetPieceDefinition(parsed.data);
  if (problems.length) return { error: problems[0]! };
  const before = doc.setPieceDefs ?? null;
  return { kind: 'setSetPieceDefs', before, after: (before ?? []).map((d) => (d.id === def.id ? parsed.data : d)) };
}

/**
 * "Use style role": in the map's own piece `defId`, the literal material `from` (and its tint) becomes `role` on the
 * parts that wear it (only those of `parts`, when given): a tile part's surfaces in it, a block's material (its tint
 * left to the role). Every copy then takes that role from its style; paint on one part of one copy stays and wins.
 */
export function useStyleRoleCommand(doc: MapDocument, defId: string, from: LiteralMaterial, role: SetPieceMaterialRole, parts?: readonly number[]): EditCommand | { error: string } {
  const why = definitionEditRefusal(doc, defId);
  if (why) return { error: why };
  if (!(SET_PIECE_MATERIAL_ROLES as readonly string[]).includes(role)) return { error: `${role} is not a material role` };
  const def = doc.setPieceDefs!.find((d) => d.id === defId)!;
  const only = parts ? new Set(parts) : null;
  let changed = 0;
  const next = def.parts.map((part, i): SetPiecePart => {
    if (only && !only.has(i)) return part;
    if (part.kind === 'tile' && part.surfaces) {
      let hit = false;
      const surfaces: TileSurfaces = {};
      for (const [slot, v] of Object.entries(part.surfaces) as [keyof TileSurfaces, TileSurfaces[keyof TileSurfaces]][]) {
        if (v && 'material' in v && same(v, from)) {
          surfaces[slot] = { role };
          hit = true;
        } else if (v) surfaces[slot] = v;
      }
      if (!hit) return part;
      changed++;
      return { ...part, surfaces };
    }
    if (part.kind === 'block' && typeof part.material === 'string' && same({ material: part.material, tint: part.tint ?? null }, from)) {
      changed++;
      return { ...part, material: { role }, tint: null };
    }
    return part;
  });
  if (!changed) return { error: only ? 'none of the chosen parts wears that material' : 'no part wears that material' };
  return replaceDef(doc, { ...def, parts: next });
}
