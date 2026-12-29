/**
 * The shipped set pieces and role packs (content/setpieces/, built into content/setPieces.generated.ts by
 * tools/content/setpieces.mjs), parsed once when a map first needs them. Only map loading and checking read this
 * (validate.ts), so it loads with the map content, never with the menu (docs/LOADING.md; tools/ci/bundle-budget.mjs).
 */
import { SET_PIECE_DEFS, SET_PIECE_PACKS, SET_PIECES_FROM_BEHIND } from '../content/setPieces.generated.ts';
import { SetPieceDefinition, SetPieceRoleValues } from './schema.ts';
import type { SetPieceLibrary, SetPieceRolePack } from './setPieces.ts';

let library: SetPieceLibrary | undefined;

/** The shipped pieces MapMaker's palette pictures from behind: the side one knows them by lies there. */
export const picturedFromBehind: ReadonlySet<string> = /* @__PURE__ */ new Set(SET_PIECES_FROM_BEHIND);

/** The shipped set pieces (by id) and role packs (by id). */
export function builtInSetPieces(): SetPieceLibrary {
  return (library ??= {
    pieces: new Map(SET_PIECE_DEFS.map((d) => {
      const def = SetPieceDefinition.parse(d);
      return [def.id, def] as const;
    })),
    packs: new Map(
      SET_PIECE_PACKS.map((p): [string, SetPieceRolePack] => {
        const { building, ...rest } = p;
        // (MapMaker 3.3) A style's upper rule, its tints filled in as its roles' are.
        const { upper, ...b } = building ?? {};
        return [p.id, { ...rest, roles: SetPieceRoleValues.parse(p.roles), ...(building ? { building: { ...b, ...(upper ? { upper: SetPieceRoleValues.parse(upper) } : {}) } } : {}) }];
      }),
    ),
  });
}
