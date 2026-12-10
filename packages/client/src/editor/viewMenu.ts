import { TIME_PRESETS, formatTime, setTimeOfDayCommand } from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import type { GlassMode } from './editorView.ts';
import { $ } from './editorDom.ts';
import { menuHeading, menuItem, popupMenu, setChecked, type PopupMenu } from './popupMenu.ts';
import { keepViewPref, readViewPrefs } from './viewPrefs.ts';
import { WalkableOverlay } from './walkableOverlay.ts';

/** Map layers: editor-only view filters (EditorView.hiddenLayers), not saved with the map. */
export const VIEW_LAYERS: readonly [string, string][] = [
  ['tile', 'Tiles'],
  ['prop', 'Props'],
  ['pickup', 'Pickups'],
  ['logic', 'Logic & traps'],
  ['spawn', 'Spawn points'],
];

const GLASS_MODES: readonly [GlassMode, string, string][] = [
  ['auto', 'Automatic', 'The ground turns to glass on a level below it, and on a storey whose floor is under the ground where the pointer is (a hillside); [ and ] size the clear circle'],
  ['on', 'Always', 'The ground is glass on every level ([ and ] size the clear circle)'],
  ['off', 'Off', 'The ground is drawn solid, even below it'],
];

/**
 * The top bar's View menu (MapMaker UI spec Phase 1, the owner's answer 5): the grid, the full grid, overlaps, the breakable-wall mark
 * (top-bar toggles before), the plan view (K) and the map layers (Map properties before: they only change what
 * MapMaker shows, never the map). Each item is a checkbox; the ids are the old toggles', so their actions read the same.
 */
export class ViewMenu {
  private menu!: PopupMenu;

  constructor(readonly app: EditorApp) {}

  mount(): void {
    const btn = $<HTMLButtonElement>('ed-view-btn');
    const menu = document.createElement('div');
    menu.id = 'ed-view-menu';
    // The bay grid is always on (MapMaker 2a; the owner's answer 3 of the experience review): the item says so.
    const grid = menuItem('ed-grid', 'Grid: always', { checkbox: true, key: '4 m bays', title: 'The bay grid is always on, on the storey being edited: 4 m bays, every second line stronger (the 8 m tile), rows lettered from the north edge and columns numbered from the west', onClick: () => undefined });
    grid.disabled = true;
    const full = menuItem('ed-grid-full', 'Full grid', { checkbox: true, title: 'Full grid: the grid over the whole build area, out to the build limit (off: just round where you are looking)', onClick: () => this.setGridFull(!this.app.view.area.gridFull) });
    const overlaps = menuItem('ed-overlaps', 'Overlaps', { checkbox: true, title: "Highlight places where a block's face lies in the same plane as another piece's (only one look shows there)", onClick: () => this.setOverlaps(!this.app.checks.overlapsOn) });
    const breakWalls = menuItem('ed-breakwall-marks', 'Breakable walls', { checkbox: true, title: 'Mark the walls a blast breaks (orange hatching, dashed outline): MapMaker only, never in play, Test or the map picture', onClick: () => this.setBreakWallMarks(!this.app.view.breakMarks.shown) });
    const plan = menuItem('ed-plan', 'Plan view', { checkbox: true, key: 'K', title: 'Plan view: the level being edited from straight above, with spawns, objectives and pickups', onClick: () => this.app.plan.toggle() });
    setChecked(grid, true);
    setChecked(full, false);
    setChecked(overlaps, false);
    setChecked(breakWalls, true);
    setChecked(plan, false);
    const walkable = menuItem('ed-walkable', 'Walkable', { checkbox: true, title: "Where players and bots can walk, from the navigation check's navmesh: the main area green, ground cut off from it (no way there from the spawns, or no way back) orange", onClick: () => this.setWalkable(!this.walkable?.on) });
    setChecked(walkable, false);
    // Bot test (MapMaker 2a: the Test workspace went; its heatmaps are a view): the panel opens over the view.
    const botTest = menuItem('ed-view-bottest', 'Bot test', { checkbox: true, title: 'A bot match in the background: heatmaps of where bots went, got stuck and died, and how exposed each spawn is', onClick: () => this.app.mapTest.show(!this.app.mapTest.isShown) });
    setChecked(botTest, false);
    // Problems as pins (MapMaker 2a; problemPins.ts): numbered pins over the view, as the Problems list numbers them.
    const pins = menuItem('ed-view-pins', 'Problems as pins', { checkbox: true, title: "Each problem with a place on the map shows as a numbered pin there (the Problems list's number); click one to go to it", onClick: () => this.app.pins.setOn(!this.app.pins.on) });
    setChecked(pins, readViewPrefs().pins !== false);
    // Fights on the grid (MapMaker 2d; fightsOverlay.ts): lines of sight in bays by range band, cover heights, spawn exposure.
    const fights = menuItem('ed-view-fights', 'Fights', { checkbox: true, title: 'Fights on the grid: the long lines of sight in bays, coloured by the range they suit (close: shotguns and SMGs, mid: rifles and carbines, long: rifles and snipers), the heights of low cover and how much of the map sees each spawn. Measured in the background after each edit', onClick: () => this.setFights(!this.app.fights.on) });
    setChecked(fights, false);
    menu.append(grid, full, overlaps, breakWalls, plan, walkable, fights, botTest, pins);
    // See-through ground (MapMaker phase 0): automatic below ground and on a storey dug into a hillside; [ and ] size the circle.
    menu.append(menuHeading('See-through ground'));
    for (const [mode, label, title] of GLASS_MODES) {
      const item = menuItem(`ed-glass-${mode}`, label, { checkbox: true, title, onClick: () => this.setGlassMode(mode) });
      setChecked(item, mode === 'auto');
      menu.append(item);
    }
    // Time of day (MapMaker phase 0: here, not the top bar): the map's own time, as Map settings sets it (one undo step).
    menu.append(menuHeading('Time of day (the map\'s)'));
    const sky = menuItem('ed-view-tod-sky', "Sky's own look", { checkbox: true, title: "No time of day: the sky's own look (Map card → Look)", onClick: () => this.setTime(null) });
    menu.append(sky);
    for (const [label, h] of TIME_PRESETS) {
      const item = menuItem(`ed-view-tod-${label.toLowerCase()}`, label, { checkbox: true, key: formatTime(h), title: `The map's time of day: ${formatTime(h)} (the Map card's Look has the slider and the day cycle)`, onClick: () => this.setTime(h) });
      item.dataset.hours = String(h);
      menu.append(item);
    }
    menu.append(menuHeading('Map layers (MapMaker only)'));
    for (const [key, label] of VIEW_LAYERS) {
      const item = menuItem(`ed-layer-${key}`, label, { checkbox: true, title: `Show or hide ${label.toLowerCase()} in MapMaker (the map keeps them)`, onClick: () => this.setLayer(key, this.app.view.hiddenLayers.has(key)) });
      item.dataset.layer = key;
      setChecked(item, true);
      menu.append(item);
    }
    $('editor').append(menu);
    this.menu = popupMenu(btn, menu, { label: 'View', onOpen: () => this.sync() });
  }

  /** The items ticked as things stand (on opening: the plan view and layers can change from elsewhere). */
  sync(): void {
    setChecked($('ed-plan'), this.app.plan.on);
    setChecked($('ed-view-bottest'), this.app.mapTest.isShown);
    setChecked($('ed-view-pins'), this.app.pins.on);
    setChecked($('ed-view-fights'), this.app.fights.on);
    for (const [mode] of GLASS_MODES) setChecked($(`ed-glass-${mode}`), mode === this.app.view.glassMode);
    const hours = this.app.doc.timeOfDay;
    setChecked($('ed-view-tod-sky'), hours === undefined);
    for (const [label, h] of TIME_PRESETS) setChecked($(`ed-view-tod-${label.toLowerCase()}`), hours === h);
    for (const [key] of VIEW_LAYERS) setChecked($(`ed-layer-${key}`), !this.app.view.hiddenLayers.has(key));
  }

  /** View → Grid and Full grid as they were left (viewPrefs.ts), once the view exists. */
  applyKept(): void {
    const kept = readViewPrefs();
    // (A Grid turned off before MapMaker 2a is on again: the grid is always shown now.)
    if (kept.gridFull) this.setGridFull(true, false);
  }

  /** The grid is always on in MapMaker (2a); off only for tools that hide it themselves (photo mode, a card shot). */
  setGrid(on: boolean, keep = true): void {
    if (keep) keepViewPref({ grid: true, ...(on ? {} : { gridFull: false }) });
    setChecked($('ed-grid'), true);
    this.app.view.setGridVisible(on);
    if (!on && this.app.view.area.gridFull) this.setGridFull(false, keep);
  }

  /** Full grid: over the whole build area, out to the build limit (owner, 2026-11-05); turns Grid on. */
  setGridFull(on: boolean, keep = true): void {
    if (keep) keepViewPref({ gridFull: on, grid: true });
    this.app.view.setGridFull(on);
    setChecked($('ed-grid-full'), on);
  }

  /** Overlaps: highlight where two pieces' faces share a plane (the geometry.coplanar warning's places). */
  setOverlaps(on: boolean): void {
    this.app.checks.overlapsOn = on;
    setChecked($('ed-overlaps'), on);
    this.app.view.setOverlaps(on ? this.app.checks.zSpots : null);
  }

  /** Breakable walls: the editor-only mark on walls that break (editorView breakMarks), on unless switched off. */
  setBreakWallMarks(on: boolean): void {
    this.app.view.breakMarks.setOn(on);
    setChecked($('ed-breakwall-marks'), on);
  }

  private walkable: WalkableOverlay | null = null;
  private walkableSaid = false;

  /** View → Walkable (walkableOverlay.ts): the checks' navmesh over the map, the main area apart from what is cut off. */
  setWalkable(on: boolean): void {
    this.walkable ??= new WalkableOverlay(this.app.view.scene, () => this.app.checks.prebuilt, (c) => {
      // Said once each time it is turned on (it redraws after every edit's check).
      if (!this.walkable?.on || this.walkableSaid) return;
      this.walkableSaid = !!c;
      this.app.toast(c ? `Walkable: green is the main area${c.cut ? `; orange is cut off from it (${c.cut} of ${c.cut + c.main} navmesh pieces)` : ', nothing cut off'}` : 'Walkable: waiting for the navigation check');
    });
    this.walkableSaid = false;
    this.walkable.setOn(on);
    setChecked($('ed-walkable'), on);
  }

  /** View → Fights (MapMaker 2d): on in every workspace until turned off (not kept: it measures in the background). */
  setFights(on: boolean): void {
    this.app.fights.setOn(on);
    setChecked($('ed-view-fights'), on);
  }

  /** See-through ground: Automatic, Always or Off (EditorView.glassMode; MapMaker only, never the map). */
  setGlassMode(mode: GlassMode): void {
    this.app.view.setGlassMode(mode);
    for (const [m] of GLASS_MODES) setChecked($(`ed-glass-${m}`), m === mode);
  }

  /** The map's time of day from the View menu (null: the sky's own look): an edit, as in Map settings. */
  setTime(hours: number | null): void {
    if (this.app.doc.timeOfDay === (hours ?? undefined)) return;
    this.app.run(hours === null ? 'Clear time of day' : `Time of day ${formatTime(hours)}`, setTimeOfDayCommand(this.app.doc, hours));
    this.sync();
  }

  setLayer(key: string, shown: boolean): void {
    if (shown) this.app.view.hiddenLayers.delete(key);
    else this.app.view.hiddenLayers.add(key);
    setChecked($(`ed-layer-${key}`), shown);
    this.app.view.applyTileLayer();
    this.app.updateSelectionVisuals();
  }

  /** The plan view went on or off (K, the menu, the Test tab's Plan). */
  planChanged(on: boolean): void {
    setChecked($('ed-plan'), on);
    document.getElementById('ed-level-plan')?.setAttribute('aria-pressed', String(on));
    const tb = document.getElementById('ed-tb-plan');
    tb?.classList.toggle('active', on);
    tb?.setAttribute('aria-pressed', String(on));
  }

  close(): void {
    this.menu?.close();
  }
}
