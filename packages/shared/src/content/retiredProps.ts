import { LEGACY_PACK_PROPS } from './legacyPacks.generated.ts';
import { KIT_ALIASES, KIT_PROPS } from './kitProps.generated.ts';

/**
 * Retired from MapMaker's palette, kept in the game: maps that place them still open, draw, play and save them, the
 * inspector names them and "Replace all" swaps them, but nothing offers one for a new placement. Their pictures stay in
 * the atlas. (A new version for an official map's place is told of the ones it adds: map/slot.ts.)
 *
 * - Every prop by Kenney and Quaternius (owner, 2026-12-22: "we dont want kenny or quaternius assets used"): the list is
 *   content/legacy-packs.json's, which can only shrink (docs/CONTENT_PIPELINE.md, "Who made it"). The plants, crates,
 *   barrels and boxes that our species and kit families replaced earlier are on it (owner, 2026-11-05: "lose Kenney grass").
 * - Others' pieces that one of ours replaced: the Meshy eelgrass (the plants brush grows ours), and the Meshy community
 *   trees and banana plant (owner, 2026-12-13), which play as the Oak, Silver Birch, Spruce and our Banana Plant already
 *   (map/natureAliases.ts NATURE_PLAYED_AS).
 * - Every piece a kit family replaces (content/kitprops.json `aliases`): as played it already draws the family.
 * - Not retired but never placed by itself: a door's hardware (kit.hardware.*), whose place is on a leaf's edge.
 */
export const RETIRED_PROPS: ReadonlySet<string> = /* @__PURE__ */ new Set([
  ...LEGACY_PACK_PROPS,
  'prop.mn_eelgrass',
  'prop.mn_oak',
  'prop.mn_birch',
  'prop.mn_fir',
  'prop.mn_banana',
  ...KIT_ALIASES.map((a) => a.from),
  ...KIT_PROPS.filter((p) => p.id.startsWith('kit.hardware.')).map((p) => p.id),
]);
