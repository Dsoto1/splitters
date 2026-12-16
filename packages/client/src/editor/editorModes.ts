/**
 * MapMaker's mode tabs (MapMaker overhaul Phase 2 item 1): the top bar's Build, Dress, Gameplay, Logic and Ground
 * (terrain T6: Environment and Paths as one place for the ground; Test left the bar in MapMaker 2a: ▶ Play test and ▶ Here are on the top bar, Bot test in View, Measure
 * and Notes on the tool bar). Each mode has its own row of palette tabs (its panes, below) and its own part of the inspector with
 * nothing selected (modeInspector.ts). Every palette pane belongs to exactly one mode, so every tool stays reachable.
 * `ws` is the mode's id in the page (`data-ws`); Gameplay keeps the id `entities` it had as the Entities tab, Dress the id
 * `props` it had as the Props tab (MapMaker 3.2, docs/MAPMAKER_DRESS.md section 2).
 */
export interface EditorMode {
  ws: string;
  label: string;
  /** Its palette panes (`data-pane`), the first one shown when the mode is picked. Logic has none: its panel opens. */
  panes: readonly string[];
  /** What the tab's tooltip says. */
  title: string;
}

export const EDITOR_MODES: readonly EditorMode[] = [
  // Build opens on Parts (MapMaker 2a): new maps start with parts; Tiles stays until phase 4 retires it.
  { ws: 'build', label: 'Build', panes: ['parts', 'tiles', 'setpieces'], title: 'Build: parts, structures and tiles on the 4 m bay grid' },
  // Dress (MapMaker 3.2, docs/MAPMAKER_DRESS.md section 2): Props, Lights, and Styles and paint (the pane `paint`: the
  // style cards, Change style, then the materials and tints of Structure paint, which left Ground).
  { ws: 'props', label: 'Dress', panes: ['props', 'lights', 'paint'], title: 'Dress: props and lights; styles and paint (Change style, C; Paint, B)' },
  { ws: 'entities', label: 'Gameplay', panes: ['entities', 'npcs', 'vehicles', 'scenario'], title: 'Gameplay: spawns, objectives and pickups, NPCs, vehicles, doors, logic objects and traps' },
  { ws: 'logic', label: 'Logic', panes: [], title: 'Scenario logic: objectives, variables, timers, rules (L)' },
  // Ground (terrain T6, docs/MAPMAKER_TERRAIN.md): the terrain, plants, roads and rivers, the sky. Its id in the page
  // stays `environment`. Its tabs: Shape (the pane `terrain`: sculpting, ramps, plateaus, the terrain's size and grid),
  // Cover (ground paint and its rules, grass, trees and rocks, water), Roads, Sky. AI and drop routes stay until Gameplay takes them (structure Paint went to Dress in 3.2).
  { ws: 'environment', label: 'Ground', panes: ['terrain', 'cover', 'paths', 'sky'], title: 'Ground: the terrain\'s shape, its cover (ground paint, plants, water), roads and rivers; sky, backdrop and border' },
];

/** The mode a palette pane belongs to. */
export function paneMode(pane: string): EditorMode | undefined {
  return EDITOR_MODES.find((m) => m.panes.includes(pane));
}

/** The pane a mode opens on. */
export function firstPane(ws: string): string {
  return EDITOR_MODES.find((m) => m.ws === ws)?.panes[0] ?? 'parts';
}
