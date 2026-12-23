/**
 * The maps a player sees (owner, 2026-12-14: "mini map should be off by default for 4 player split and be a toggle the
 * user can press to bring it up"): the corner minimap, and the big map in the middle of their view (M; a tap of View on
 * a pad). In a quarter view (three or four players on one screen) the corner minimap starts hidden and the map button
 * steps through minimap, big map, nothing; with two each player's starts shown and the button steps the same way (owner,
 * 2026-12-23: "a round minimap each, on by default, own toggle"); alone the minimap stays up and the button shows and
 * hides the big map. docs/SPLIT_SCREEN.md, "The minimap in quarter views".
 */
export interface MapsShown {
  /** The corner minimap. */
  mini: boolean;
  /** The whole map, large, in the middle of the view. */
  big: boolean;
}

/** A quarter of the screen: three or four players. */
export function quarterView(players: number): boolean {
  return players >= 3;
}

/** What a player sees as their match starts. */
export function mapsAtStart(quarter: boolean): MapsShown {
  return { mini: !quarter, big: false };
}

/** What the map button shows next (`steps`: more than one player here, it steps through minimap, big map, nothing). */
export function nextMaps(now: MapsShown, steps: boolean): MapsShown {
  if (!steps) return { mini: now.mini, big: !now.big };
  if (now.big) return { mini: false, big: false };
  if (now.mini) return { mini: false, big: true };
  return { mini: true, big: false };
}

/** The line shown as the button brings a map up (null: it put one away). `key` names the button. */
export function mapsHint(shown: MapsShown, steps: boolean, key: string): string | null {
  if (shown.big) return `Map (${key} to put it away)`;
  if (shown.mini && steps) return `Minimap (${key} for the big map)`;
  return null;
}
