/**
 * The maps a player sees (owner, 2026-12-14: "mini map should be off by default for 4 player split and be a toggle the
 * user can press to bring it up"): the corner minimap, and the big map in the middle of their view (M; a tap of View on
 * a pad). In a quarter view (three or four players on one screen) the corner minimap starts hidden and the map button
 * steps through minimap, big map, nothing; with one or two players the minimap stays up and the button shows and hides
 * the big map, as before. docs/SPLIT_SCREEN.md, "The minimap in quarter views".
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

/** What the map button shows next. */
export function nextMaps(now: MapsShown, quarter: boolean): MapsShown {
  if (!quarter) return { mini: now.mini, big: !now.big };
  if (now.big) return { mini: false, big: false };
  if (now.mini) return { mini: false, big: true };
  return { mini: true, big: false };
}

/** The line shown as the button brings a map up (null: it put one away). `key` names the button. */
export function mapsHint(shown: MapsShown, quarter: boolean, key: string): string | null {
  if (shown.big) return `Map (${key} to put it away)`;
  if (shown.mini && quarter) return `Minimap (${key} for the big map)`;
  return null;
}
