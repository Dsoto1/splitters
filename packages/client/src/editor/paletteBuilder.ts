import {
  paletteItems,
  coreCatalog,
  coreMaterials,
  coreThemes,
  EDGE_STYLE_LABELS,
  BUILD_OPENINGS,
  BUILD_DECK_HEIGHTS,
  BUILD_PART_LABELS,
  ENV_SPECIES,
  envModelFile,
  kitModelFile,
  FACADE_LABELS,
  getKitFamily,
  getProp,
  isPropGroup,
  getStylePack,
  isCoveredTile,
  isListedTile,
  presetTiles,
  MOUNT_DEFS,
  MOUNT_MODELS,
  newMapDocument,
  NPC_PALETTE,
  picturedFromBehind,
  SCENARIO_PALETTE,
  setPieceParts,
  isMyLook,
  styleSampleBuilding,
  type SetPieceLibrary,
  STYLE_PACKS,
  stylePackHas,
  GROUND_MATERIALS,
  terrainGroundTheme,
  TILE_CATEGORIES,
  TINT_SWATCHES,
  type MapDocument,
  type MountModel,
  type PaintScope,
  type PathKind,
  type PieceScope,
  type PropDefinition,
  type ScenarioPaletteKey,
  type SetPieceDefinition,
  type SetPiecePlacement,
  type StylePack,
  type TileDefinition
} from '@tiletrigger/shared';
import { materialThumbnail } from '../materials/patterns.ts';
import type { EditorApp } from './editorApp.ts';
import { paneMode } from './editorModes.ts';
import { $, escapeHtml, listsSayAll, small, button } from './editorDom.ts';
import { edgeIcon, itemIcon, npcIcon, SCENARIO_ICONS, type BuildToolState } from './editorParts.ts';
import { DEFAULT_HEIGHT_GRID_SMOOTHING, HEIGHT_GRID_SMOOTHING, MAX_HEIGHT_GRID_BYTES, parseAsciiGrid, terrainFromHeightGrid } from './heightGrid.ts';
import { Palette } from './palette.ts';
import {
  NATURE_PROP_CATEGORIES,
  PROP_GROUPS,
  offeredProps,
  propGroup,
  VEHICLE_PROP_CATEGORIES,
  isDoorLeaf,
  scenarioGroup,
  setPieceSuitsStylePack,
  stylePackRoles,
  THEMES_VIEW,
  themePaintList,
  themeRank,
  themeGroundOrder,
  themeStylePacks
} from './paletteCatalog.ts';
import { isRetiredTile } from './retiredTiles.ts';
import { changeStructureTheme } from './themeChangeDialog.ts';
import { tileIcon } from './tileIcon.ts';
import { lockBadge } from '../frontend/lockBadge.ts';
import { keyFor } from '../game/keyBindings.ts';
import { myLock, myUnlockProgress } from '../careerStats.ts';
import { unlockHint } from '@tiletrigger/shared';

/** The palette's contents: every tab's cards (tiles, walls, gameplay, pickups, props, vehicles, paint, NPCs, paths, real places), the Style Pack picker and the palette's pictures (split out of editorApp.ts, MapMaker overhaul Phase 2 item 5). */
/** The climbing and lifting objects the Build palette's Ways up group shows beside the stairs (operations.ts SCENARIO_PALETTE keys). */
const WAYS_UP_OBJECTS = ['ladder', 'ladder:vines', 'mover:lift', 'mover:elevator', 'mover:cage', 'pad', 'zipline'] as const;

export class PaletteBuilder {
  constructor(readonly app: EditorApp) {}

  /** NPCs tab: lone soldiers and squads, each a preconfigured encounter. */
  buildNpcPalette(): void {
    const box = this.app.palette.group($('ed-npcs'), 'npcs:squads', 'Soldiers & Squads', {
      note: 'Click one, then click the map to drop it there. Each is an NPC squad marker: change its soldiers, faction, orders and skill in the inspector.',
    });
    for (const entry of NPC_PALETTE) {
      const b = document.createElement('button');
      b.className = 'tile-btn';
      b.dataset.tool = `npc:${entry.key}`;
      b.title = `${entry.label}: ${entry.blurb}`;
      b.innerHTML = `${npcIcon(entry.key)}${escapeHtml(entry.label)}`;
      b.addEventListener('click', () => this.app.setTool({ kind: 'npc', key: entry.key }));
      box.append(b);
      this.app.palette.register(b, { key: b.dataset.tool, name: entry.label, tags: `${entry.search} npc enemy ai` });
    }
  }

  buildPalette(): void {
    this.app.topBar.buildToolbar();
    this.app.palette = new Palette($('ed-palette'), $<HTMLInputElement>('ed-search'), this.app.paletteAtlas, (key) => this.thumbFor(key));
    this.buildNpcPalette();
    this.buildPaintPalette();

    // Structure: tiles by kind of piece.
    const tilePack = (id: string) => STYLE_PACKS.find((p) => id.startsWith(`${p.id}.`) || p.tiles.includes(id));
    // Ways up (MapMaker phase 0): stairs, ramps, ladders and lifts together, first in Tiles; filled once the Objects
    // tab's cards exist (each card picks the piece itself; it stays in its own group too).
    const waysUp = this.app.palette.group($('ed-tiles'), 'tiles:waysup', 'Ways up', { note: 'Stairs, ramps, ladders and lifts together (each also in its own group).' });
    for (const category of TILE_CATEGORIES) {
      const grid = this.app.palette.group($('ed-tiles'), `tiles:${category}`, category);
      // Retired tiles (a set piece replaced them) stay out of the palette: maps that place one still load. So do the
      // tiles the Build tool covers: the Parts tab's Presets place them as parts (editor/presets.ts).
      for (const def of coreCatalog.all().filter((d) => d.category === category && !isRetiredTile(d.id) && isListedTile(d) && !isCoveredTile(d))) this.paletteButton(grid, def, tilePack(def.id));
    }
    this.app.pieces.buildSetPiecePalette();
    // (MapMaker 3.2) Dress → Styles: the style cards over Paint's materials.
    this.app.styles.mount();
    this.buildPartsPalette();
    // (MapMaker 2c) The Walls tab and the Walls tool retired: a wall's openings and doors are on its card (Select a wall).

    // Gameplay: spawns and game-mode objectives, then pickups by kind.
    const objectives = this.app.palette.group($('ed-entities'), 'gameplay:objectives', 'Spawns & Objectives');
    const spawnBtn = document.createElement('button');
    spawnBtn.className = 'tile-btn';
    spawnBtn.dataset.tool = 'spawn';
    spawnBtn.innerHTML = `<svg viewBox="0 0 56 56"><circle cx="28" cy="30" r="12" fill="#4fb3ff"/><rect x="22" y="14" width="12" height="6" rx="2" fill="#1c1f26"/></svg>Player Spawn`;
    spawnBtn.title = 'Player Spawn: where players start and come back in';
    spawnBtn.addEventListener('click', () => this.app.setTool({ kind: 'spawn' }));
    objectives.append(spawnBtn);
    this.app.palette.register(spawnBtn, { key: 'spawn', name: 'Player Spawn', tags: 'spawn player start respawn team' });
    const scenarioGrids = new Map<string, HTMLElement>();
    const scenarioGrid = (pane: string, group: string) => {
      const id = `${pane}:${group}`;
      let grid = scenarioGrids.get(id);
      if (!grid) {
        const box = ({ entities: 'ed-entities', scenario: 'ed-scenario', lights: 'ed-lights', npcs: 'ed-npcs' } as Record<string, string>)[pane]!;
        grid = pane === 'entities' ? objectives : this.app.palette.group($(box), id, group);
        scenarioGrids.set(id, grid);
      }
      return grid;
    };
    // Objects tab order: doors first, then logic, movers, platforms, destructibles, traps.
    for (const g of ['Gates & Force Fields', 'Logic & Triggers', 'Lifts & Movers', 'Platforms & Climbing', 'Destructibles', 'Practice', 'Traps & Hazards']) scenarioGrid('scenario', g);
    for (const g of ['Lights', 'Liquids']) scenarioGrid('lights', g);
    const pickups = new Map<string, HTMLElement>();
    const pickupGroup = (kind: string) => (kind === 'weapon' ? 'Weapons' : kind === 'ammo' || kind === 'throwable' ? 'Ammo & Grenades' : kind === 'health' || kind === 'armor' ? 'Health & Armour' : 'Power-ups & Gear');
    for (const g of ['Health & Armour', 'Weapons', 'Ammo & Grenades', 'Power-ups & Gear']) pickups.set(g, this.app.palette.group($('ed-entities'), `gameplay:${g}`, g));
    for (const entry of SCENARIO_PALETTE) {
      // (MapMaker 2c) A door is the opening's option on the wall's card, not a palette piece.
      if (isDoorLeaf(entry.key)) continue;
      const b = document.createElement('button');
      b.className = 'tile-btn';
      b.dataset.tool = `scenario:${entry.key}`;
      b.innerHTML = `<svg viewBox="0 0 56 56">${SCENARIO_ICONS[entry.key]}</svg>${escapeHtml(entry.label)}`;
      b.addEventListener('click', () => this.app.setTool({ kind: 'scenario', key: entry.key }));
      const { pane, group } = scenarioGroup(entry.key);
      scenarioGrid(pane, group).append(b);
      this.app.palette.register(b, { key: b.dataset.tool, name: entry.label, tags: entry.search });
    }
    // Ways up, first in Tiles: the Vertical tiles (as their parts presets where the Stair part draws them: phase 4),
    // then the climbing and lifting objects.
    // (In the palette's own order, as every grid is: the tiles, then the presets, then the objects.)
    const vertical = coreCatalog.all().filter((d) => d.category === 'Vertical' && !isRetiredTile(d.id) && isListedTile(d));
    for (const def of vertical) if (!isCoveredTile(def)) this.app.palette.alias(waysUp, `tile:${def.id}`);
    for (const def of vertical) if (isCoveredTile(def)) this.app.palette.alias(waysUp, `preset:${def.id}`);
    for (const entry of SCENARIO_PALETTE) if ((WAYS_UP_OBJECTS as readonly string[]).includes(entry.key)) this.app.palette.alias(waysUp, `scenario:${entry.key}`);
    // Bot hints (MapMaker overhaul Phase 4 item 3; botHintTool.ts), last in the Entities tab.
    const hintGrid = this.app.palette.group($('ed-entities'), 'gameplay:bothints', 'Bot hints', { note: 'Spots for bots on top of what they work out: chokepoints, sniper, camp and staging spots, jump links (Y). Shown in MapMaker only.' });
    this.app.hints.fillPalette(hintGrid, (el, key, name, tags) => this.app.palette.register(el, { key, name, tags }));
    // A weapon the owner hid (the Weapon Manager) leaves the palette; maps that place it still have it (Hidden in the inspector).
    for (const item of paletteItems()) {
      const b = document.createElement('button');
      b.className = 'tile-btn';
      b.dataset.tool = `pickup:${item.id}`;
      b.innerHTML = `${itemIcon(item.id)}${escapeHtml(item.displayName)}`;
      b.addEventListener('click', () => this.app.setTool({ kind: 'pickup', item: item.id }));
      pickups.get(pickupGroup(item.effect.kind))!.append(b);
      this.app.palette.register(b, { key: b.dataset.tool, name: item.displayName, tags: `${item.id} pickup item ${item.effect.kind}` });
    }

    this.buildPropPalette();
    this.buildMountPalette();
    this.app.terrain.buildTerrainPalette();
    // Paths: one tool for roads, streets, trails and walkways, the track (NPC traffic) and AI routes, in the Paths mode's
    // pane, with the drop routes and the track. The track and route cards open it on that kind of path.
    const pathGroup = this.app.palette.group($('ed-terrain-paths'), 'terrain:paths', 'Paths, Roads & Routes');
    const pathCard = (tool: string, kind: PathKind, svg: string, label: string, title: string, tags: string) => {
      const b = document.createElement('button');
      b.className = 'tile-btn';
      b.dataset.tool = tool;
      b.innerHTML = `<svg viewBox="0 0 56 56">${svg}</svg>${label}`;
      b.title = title;
      b.addEventListener('click', () => {
        this.app.paths.preset(kind);
        this.app.setTool({ kind: 'path' });
      });
      this.app.palette.register(b, { key: tool, name: label, tags });
      return b;
    };
    const dropCard = (tool: string, key: ScenarioPaletteKey, svg: string, label: string, title: string, tags: string) => {
      const b = document.createElement('button');
      b.className = 'tile-btn';
      b.dataset.tool = tool;
      b.innerHTML = `<svg viewBox="0 0 56 56">${svg}</svg>${label}`;
      b.title = title;
      b.addEventListener('click', () => this.app.setTool({ kind: 'scenario', key }));
      this.app.palette.register(b, { key: tool, name: label, tags });
      return b;
    };
    pathGroup.append(
      pathCard('path', 'road', '<rect x="4" y="4" width="48" height="48" rx="4" fill="#5c7a3a"/><path d="M6 46 C18 40 20 18 34 16 S50 10 52 6" stroke="#c9a36b" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M6 46 C18 40 20 18 34 16 S50 10 52 6" stroke="#e3c48f" stroke-width="2" stroke-dasharray="3 4" fill="none"/>', 'Paths', 'Paths (G): roads, streets, trails and walkways, the race track and AI routes: click points; join the ends for a loop; uses and settings in the pane', 'path road street trail walkway sidewalk pavement asphalt cobble dirt gravel boardwalk loop'),
      pathCard('path-route', 'route', '<rect x="4" y="4" width="48" height="48" rx="4" fill="#4a5a3a"/><path d="M8 46 C20 40 18 18 32 18 S48 12 50 8" stroke="#c58bff" stroke-width="3" stroke-dasharray="5 4" fill="none"/><path d="M44 6l6 2-3 6" stroke="#c58bff" stroke-width="3" fill="none"/>', 'Route', 'A route for the AI (never drawn in the game): bots driving vehicles follow it, NPC squads patrol it', 'route patrol waypoint npc guide ai vehicle follow'),
      // Drop routes (air drop): the transport plane's or a dropship's flight path. They are entities with a route
      // (placed like any marker, then "Draw route on the map"), drawn in and out of the map's boundary as you like.
      dropCard('path-drop-plane', 'airplane', '<rect x="4" y="4" width="48" height="48" rx="4" fill="#3a4a5a"/><path d="M4 40 C20 34 30 22 52 14" stroke="#e2703a" stroke-width="2.5" stroke-dasharray="5 4" fill="none"/><path d="M30 14l3 7v6l11 6v3l-11-3v7l4 3v2l-7-1-7 1v-2l4-3v-7l-11 3v-3l11-6v-6z" fill="#e2703a"/>', 'Carrier Drop Route', 'A Drop Carrier flying a route (battle-royale drop): place it, then Draw route; riders jump out over the map and parachute down', 'path route drop carrier plane airplane drop air drop parachute battle royale fly'),
      dropCard('path-drop-dropship', 'airplane:dropship', '<rect x="4" y="4" width="48" height="48" rx="4" fill="#3a4a5a"/><path d="M4 40 C20 34 30 22 52 14" stroke="#e2703a" stroke-width="2.5" stroke-dasharray="5 4" fill="none"/><path d="M18 22h22l6 6-6 6H18l-5-6z" fill="#9fb3c4"/><rect x="22" y="25" width="12" height="6" fill="#5a6b7a"/>', 'Dropship Drop Route', 'A dropship flying a route in from off the map (drop ship): place it, then Draw route in and out of bounds; riders can only jump out over the map', 'path route dropship drop ship air drop parachute battle royale fly gunship'),
    );
    const pathPane = document.createElement('div');
    pathPane.id = 'ed-paths';
    pathGroup.after(pathPane);
    this.app.paths.renderPane(pathPane);
    const track = this.app.palette.group($('ed-terrain-paths'), 'vehicles:track', 'Track (NPC traffic)');
    track.append(
      pathCard('path-race', 'race', '<path d="M8 50 C8 20 48 36 48 6" stroke="#3a3f48" stroke-width="12" fill="none"/><path d="M8 50 C8 20 48 36 48 6" stroke="#f2f2f2" stroke-width="1.5" stroke-dasharray="4 4" fill="none"/><path d="M40 4h12v4H40zM40 8h4v4h-4zM48 8h4v4h-4z" fill="#f2f2f2"/>', 'Track', 'Track for NPC traffic (Shift+G): a path NPC cars lap in every mode: click its points (a circuit at once), then set how many cars, their vehicle and the pit lane in the Paths pane', 'road track circuit traffic npc cars race lap'),
    );

    // Palette (after the reference board): the top bar's workspace picks a row of sub-tabs, a sub-tab one pane;
    // search shows ranked matches from all of them instead.
    const tabs = $('ed-pal-tabs');
    const showPane = (pane: string) => {
      // Stay in the current workspace if it has this pane, else move to the first one that does.
      const all = [...tabs.querySelectorAll<HTMLElement>('.tab')];
      const btn = all.find((b) => b.dataset.pane === pane && b.dataset.ws === this.app.paletteWs) ?? all.find((b) => b.dataset.pane === pane);
      if (!btn) return;
      // Remembered panes: the pane being left keeps its scroll (not while searching: that scroll is the results').
      const palette = $('ed-palette');
      const leaving = this.app.palettePane;
      if (leaving !== pane && !palette.classList.contains('searching')) this.app.paneMemory.leave(leaving, palette.scrollTop);
      this.app.paletteWs = btn.dataset.ws!;
      this.app.palettePane = pane;
      this.app.paneMemory.shown(this.app.paletteWs, pane);
      for (const b of all) {
        b.hidden = b.dataset.ws !== this.app.paletteWs;
        b.classList.toggle('on', b === btn);
        b.setAttribute('aria-selected', String(b === btn));
      }
      for (const p of document.querySelectorAll<HTMLElement>('#ed-palette .ed-pane')) p.hidden = p.dataset.pane !== pane;
      this.app.propOpts.mount(document.querySelector('#ed-palette .ed-pane:not([hidden])'));
      palette.dataset.cat = btn.dataset.cat ?? '';
      if (leaving !== pane && !palette.classList.contains('searching')) palette.scrollTop = this.app.paneMemory.scrollOf(pane);
      // Structure paint's This map's themes list shows what was painted lately (built as the tab opens, never under the pointer).
      if (pane === 'paint') this.renderPaintView();
      // The quick row puts this mode's favourites and recent pieces first (palette.ts quickOrder).
      this.app.palette.setMode(paneMode(pane)?.panes ?? [pane]);
      this.app.topBar.syncWorkspaceTabs();
    };
    this.app.showPane = showPane;
    tabs.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('.tab');
      if (!b?.dataset.pane) return;
      this.app.paletteWs = b.dataset.ws!;
      // Picking a tab while searching goes back to browsing.
      const search = $<HTMLInputElement>('ed-search');
      if (search.value) {
        search.value = '';
        search.dispatchEvent(new Event('input'));
      }
      showPane(b.dataset.pane);
    });
    $('ed-modes').addEventListener('click', (e) => {
      const ws = (e.target as HTMLElement).closest<HTMLElement>('.tab')?.dataset.ws;
      if (ws) this.app.topBar.setWorkspace(ws);
    });
    this.buildPackPicker();
    this.markLockedTiles();
    // Build opens on Parts (MapMaker 2a).
    showPane('parts');
    this.app.palette.refresh();
    this.app.setTool({ kind: 'select' });
  }

  // ---------------------------------------------------------------- style packs

  /** The Style Pack the palette is narrowed to (null: This map's themes or All). */
  stylePack: StylePack | null = null;
  /** The picker's view: This map's themes (the default: the theme's packs first), All (the catalogue's order) or one pack. */
  view: string = THEMES_VIEW;
  /** The theme the palette was last put in order for (it follows a theme change at once: syncTheme). */
  private viewTheme = '';
  private viewTerrain: unknown = undefined;

  /** The Style Packs that use the map's Structure theme (its own pack first). */
  themePacks(): StylePack[] {
    return themeStylePacks(this.app.doc.classicStructure.theme);
  }

  /**
   * The palette's Style Pack picker (painting Phase 3: the palette follows the map's themes). Its first choice, This
   * map's themes, is the default: the pieces of the packs that use the map's Structure theme come first in each group
   * (marked), the rest after them. All is one click away (the catalogue's order); a pack narrows to its own pieces.
   */
  buildPackPicker(): void {
    const sel = $<HTMLSelectElement>('ed-pack');
    // A Style Pack still to unlock (net/unlocks.ts): listed with how to earn it, not pickable.
    for (const p of STYLE_PACKS) {
      const lock = packLockHint(p.id);
      const o = new Option(lock ? `${p.number} ${p.displayName}: locked (${lock})` : `${p.number} ${p.displayName} (${p.style})`, p.id);
      o.disabled = !!lock;
      sel.append(o);
    }
    sel.value = this.view;
    listsSayAll($('ed-pack-row'));
    const themeBtn = $<HTMLButtonElement>('ed-pack-theme');
    sel.addEventListener('change', () => {
      this.view = sel.value;
      this.stylePack = getStylePack(sel.value) ?? null;
      themeBtn.hidden = !this.stylePack;
      const pack = this.stylePack;
      themeBtn.textContent = pack ? `Use theme (${coreThemes.get(pack.themes[0]!)?.displayName ?? pack.themes[0]})` : 'Use theme';
      // Gameplay pieces say what they are for in this pack.
      for (const b of document.querySelectorAll<HTMLElement>('#ed-palette .tile-btn[data-tool^="scenario:"]')) {
        if (b.dataset.baseTip === undefined) b.dataset.baseTip = this.app.palette.tipOf(b);
        const why = pack?.gameplayNotes?.[b.dataset.tool!.slice('scenario:'.length) as ScenarioPaletteKey];
        this.app.palette.setTip(b, why ?? b.dataset.baseTip);
      }
      // Set pieces take the pack's look (its role pack), so their ghost re-themes; otherwise the map theme's.
      this.app.pieces.pieceLook = pack ? (stylePackRoles(pack.id, this.app.setPieceLib.packs) ?? '') : '';
      this.app.pieces.renderPieceInfo();
      this.app.hover.updateHover();
      this.filterPalette();
    });
    themeBtn.addEventListener('click', () => {
      const theme = this.stylePack?.themes[0];
      if (!theme || theme === this.app.doc.classicStructure.theme) return;
      // Through the same warning as Map settings (painting Phase 2): counts, then Change, Keep current look or Cancel.
      changeStructureTheme(this.app, theme);
    });
  }

  /**
   * Tiles only a locked Style Pack has (net/unlocks.ts): their cards show a padlock and how to earn the pack, and
   * picking one says so (editorApp.ts setTool). A tile another pack shares stays open; tiles already on a map stay
   * as they are.
   */
  markLockedTiles(): void {
    const locked = lockedTiles();
    for (const [tile, hint] of locked) {
      const b = document.querySelector<HTMLElement>(`#ed-palette [data-tool="tile:${CSS.escape(tile)}"]`);
      if (!b) continue;
      b.classList.add('locked');
      b.append(lockBadge(hint));
      this.app.palette.setTip(b, `Locked: ${hint}`);
    }
  }

  /** The pack's note shows its whole text (its More), whichever pack is picked, until the page is closed. */
  private packNoteWhole = false;

  /** The note under the picker: the pack's look (two lines of it, the rest behind More: the cards stay in reach), or which packs This map's themes puts first. */
  private renderPackNote(): void {
    const note = $('ed-pack-note');
    const pack = this.stylePack;
    if (pack) {
      note.hidden = false;
      const text = document.createElement('div');
      text.className = 'ed-pack-text';
      text.textContent = `${pack.style}. ${pack.blurb} Dress rooms with the ${pack.facades.map((f) => FACADE_LABELS[f]).join(' or ')} facade in the tile inspector${pack.demo ? `; demo map: ${pack.demo}` : ''}.`;
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'ed-link';
      const say = () => {
        text.classList.toggle('whole', this.packNoteWhole);
        more.textContent = this.packNoteWhole ? 'Less' : 'More';
        more.setAttribute('aria-expanded', String(this.packNoteWhole));
      };
      more.addEventListener('click', () => {
        this.packNoteWhole = !this.packNoteWhole;
        say();
      });
      say();
      note.replaceChildren(text, more);
      return;
    }
    note.hidden = this.view !== THEMES_VIEW;
    if (note.hidden) return;
    const theme = coreThemes.get(this.app.doc.classicStructure.theme)?.displayName ?? this.app.doc.classicStructure.theme;
    const packs = this.themePacks();
    note.textContent = packs.length
      ? `First (marked with a dot): the packs for the ${theme} theme, ${packs.map((p) => `${p.number} ${p.displayName}`).join(', ')}. Then everything else; All is the catalogue's order.`
      : `No Style Pack uses the ${theme} theme yet: every piece in the catalogue's order.`;
  }

  /**
   * Show the palette's view: one pack narrows to its pieces (search, favourites and recent follow it); This map's
   * themes puts the theme's packs' pieces first in each group and marks them; All is the catalogue's order. Structure
   * and Ground paint keep lists of their own (renderPaintView, renderGroundOrder).
   */
  filterPalette(): void {
    const pack = this.stylePack;
    const pieceSuits = (tool: string, p: StylePack) => {
      // Set pieces go with a pack when one of the looks they suit is the pack's (content/styles); the rest by stylePackHas.
      const def = this.app.pieceDef(tool.slice('setpiece:'.length));
      return !def || setPieceSuitsStylePack(def, p.id, this.app.setPieceLib.packs);
    };
    const suits = (tool: string) => (tool.startsWith('setpiece:') ? pieceSuits(tool, pack!) : stylePackHas(pack!, tool));
    const own = (key: string) => key.startsWith('material:') || key.startsWith('ground:');
    this.viewTheme = this.app.doc.classicStructure.theme;
    const packs = !pack && this.view === THEMES_VIEW ? this.themePacks() : [];
    const rank = (key: string) => themeRank(key, packs, (p) => pieceSuits(key, p));
    this.app.palette.order(packs.length ? rank : null, own);
    this.app.palette.mark(packs.length ? (key) => !own(key) && rank(key) === 0 : null);
    // Cross-pack search names the packs a match outside this one comes from (the first two; more as "+N").
    const from = (tool: string) => {
      const names = STYLE_PACKS.filter((p) => p !== pack && (tool.startsWith('setpiece:') ? pieceSuits(tool, p) : stylePackHas(p, tool))).map((p) => p.displayName);
      return names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ');
    };
    this.app.palette.filter(pack ? (b) => !b.dataset.tool || suits(b.dataset.tool) : null, pack?.displayName, (b) => (b.dataset.tool ? from(b.dataset.tool) : ''));
    this.renderPackNote();
    this.renderPaintView();
    this.renderGroundOrder();
  }

  /** After an edit (the top bar's refresh): the palette and the paint lists follow a theme change at once, Ground paint the terrain. */
  syncTheme(): void {
    if (this.app.doc.classicStructure.theme !== this.viewTheme) this.filterPalette();
    else if (this.app.doc.terrain !== this.viewTerrain) this.renderGroundOrder();
  }

  /** Structure paint's list: This map's themes (the theme's slot materials, its packs' materials, Recent) or All. */
  paintView: 'theme' | 'all' = 'theme';
  /** #ed-materials as built: the catalogue's order with its category headings (All). */
  private allMaterials: Element[] = [];

  /**
   * Structure paint's list (plan, "The palette follows the map's themes"): in This map's themes, the theme's own slot
   * materials first, then the materials of the packs that use it, then Recent; the rest wait under All, a tab away.
   * Same buttons either way (one card a material), moved and shown or hidden, so search, favourites and the lit
   * material are the same in both. Built when the Paint tab opens, the view is switched or the theme changes, never
   * as a material is clicked (the card stays under the pointer).
   */
  renderPaintView(): void {
    const box = document.getElementById('ed-materials');
    if (!box || !this.allMaterials.length) return;
    for (const b of document.querySelectorAll<HTMLElement>('#ed-mat-view [data-mv]')) {
      const on = b.dataset.mv === this.paintView;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    }
    box.dataset.view = this.paintView;
    for (const el of box.querySelectorAll('.mv-head')) el.remove();
    for (const el of this.allMaterials) el.classList.remove('mv-out');
    if (this.paintView === 'all') {
      box.append(...this.allMaterials);
      return;
    }
    const themeId = this.app.doc.classicStructure.theme;
    const theme = coreThemes.get(themeId);
    const packs = this.themePacks();
    const recent = this.app.palette.recentKeys().filter((k) => k.startsWith('material:')).map((k) => k.slice('material:'.length));
    const list = themePaintList(theme, packs, recent, (id) => !!coreMaterials.get(id));
    const btn = new Map<string, HTMLElement>();
    for (const el of this.allMaterials) if ((el as HTMLElement).dataset.material) btn.set((el as HTMLElement).dataset.material!, el as HTMLElement);
    const head = (text: string, id: string) => {
      const h = document.createElement('div');
      h.className = 'mat-cat mv-head';
      h.dataset.mv = id;
      h.textContent = text;
      return h;
    };
    const shown: Element[] = [];
    const section = (text: string, id: string, ids: string[]) => {
      const cards = ids.map((m) => btn.get(m)).filter((b): b is HTMLElement => !!b);
      if (cards.length) shown.push(head(text, id), ...cards);
    };
    const name = theme?.displayName ?? themeId;
    section(`Structure theme: ${name}`, 'theme', list.theme);
    section(packs.length === 1 ? `${packs[0]!.displayName} pack` : `${name}'s packs`, 'packs', list.packs);
    section('Recent', 'recent', list.recent);
    const rest = this.allMaterials.filter((el) => !shown.includes(el));
    for (const el of rest) el.classList.add('mv-out');
    box.replaceChildren(...shown, ...rest);
  }

  /**
   * Ground paint's list in order (painting Phase 4): the Base chip (back to following the Ground theme), then the
   * Ground theme's grounds and those this terrain has painted, under "Ground theme: …"; then "Other grounds".
   */
  renderGroundOrder(): void {
    const box = document.getElementById('ed-tr-materials');
    if (!box) return;
    const terrain = this.app.doc.terrain;
    this.viewTerrain = terrain;
    const cards = new Map([...box.querySelectorAll<HTMLElement>('[data-ground]')].map((b) => [b.dataset.ground!, b]));
    const { order, lead } = themeGroundOrder(GROUND_MATERIALS, terrain);
    const head = (text: string) => {
      const h = document.createElement('div');
      h.className = 'mat-cat';
      h.textContent = text;
      return h;
    };
    const els = order.map((g) => cards.get(g)).filter((b): b is HTMLElement => !!b);
    const base = cards.get('base');
    const theme = terrain ? terrainGroundTheme(terrain).displayName : '';
    const want = [...(base ? [base] : []), ...(lead > 0 && lead < els.length ? [head(`Ground theme: ${theme}`), ...els.slice(0, lead), head('Other grounds'), ...els.slice(lead)] : els)];
    const now = [...box.children];
    const same = now.length === want.length && want.every((el, i) => (el.classList.contains('mat-cat') ? now[i]!.classList.contains('mat-cat') && now[i]!.textContent === el.textContent : now[i] === el));
    if (!same) box.replaceChildren(...want);
  }

  /**
   * Terrain → Real places (owner only, like Publish: players never bring files into a map). Heights from a
   * height grid file (an ESRI ASCII grid in map metres: heightGrid.ts) become the terrain in one undo step; a
   * trace image (a plan or survey drawing of the place) lies over the ground to build on, and is never saved.
   */
  buildRealPlaceTools(): void {
    const pane = document.querySelector<HTMLElement>('.ed-pane[data-pane="terrain"]');
    if (!pane) return;
    const box = document.createElement('div');
    box.id = 'ed-tr-real';
    box.className = 'ed-owner-only';
    box.hidden = !this.app.owner;
    const num = (id: string, label: string, title: string) => {
      const l = document.createElement('label');
      l.className = 'stack';
      l.title = title;
      const i = document.createElement('input');
      i.id = id;
      i.type = 'number';
      i.step = 'any';
      l.append(label, i);
      return { l, i };
    };
    const file = (id: string, accept: string) => {
      const i = document.createElement('input');
      i.id = id;
      i.type = 'file';
      i.accept = accept;
      i.hidden = true;
      return i;
    };
    const button = (id: string, text: string, title: string) => {
      const b = document.createElement('button');
      b.id = id;
      b.textContent = text;
      b.title = title;
      return b;
    };
    const head = document.createElement('div');
    head.className = 'sub-h';
    head.textContent = 'Real places (owner)';
    const note = small('Build a real place to scale: its ground from a height grid file (ESRI ASCII .asc in metres, x east, y north, in map metres), and a plan or map of it laid over the ground to trace. Neither file is kept in the map.');
    const datum = num('ed-tr-datum', 'Ground level: file height at y 0 (m)', 'Blank: the height at the centre point (0, 0)');
    datum.i.placeholder = 'auto';
    const smoothing = document.createElement('select');
    smoothing.id = 'ed-tr-heights-smooth';
    for (const s of HEIGHT_GRID_SMOOTHING) smoothing.append(new Option(s.label, String(s.sigma), false, s.sigma === DEFAULT_HEIGHT_GRID_SMOOTHING));
    const smoothLabel = document.createElement('label');
    smoothLabel.className = 'stack';
    smoothLabel.title = 'Survey grids (lidar) carry small bumps: kerbs, hedges, cars, building edges. Smoothing averages them away over about this distance; banks, bluffs and knolls keep their shape. Off: the file as it is';
    smoothLabel.append('Smoothing', smoothing);
    const heightsFile = file('ed-tr-heights-file', '.asc,.txt');
    const heights = button('ed-tr-heights', 'Heights from a height grid file…', 'Replace the terrain with the heights in an ESRI ASCII grid (.asc); ground paint and plants are kept where the old terrain reached');
    heights.addEventListener('click', () => heightsFile.click());
    heightsFile.addEventListener('change', async () => {
      const f = heightsFile.files?.[0];
      heightsFile.value = '';
      if (!f) return;
      if (f.size > MAX_HEIGHT_GRID_BYTES) return this.app.toast('Height grid: the file is larger than 32 MB', true);
      const grid = parseAsciiGrid(await f.text());
      if ('error' in grid) return this.app.toast(`Height grid: ${grid.error}`, true);
      const typed = datum.i.value.trim() === '' ? null : Number(datum.i.value);
      const r = terrainFromHeightGrid(grid, { current: this.app.doc.terrain, datum: typed !== null && Number.isFinite(typed) ? typed : null, smoothing: Number(smoothing.value) });
      this.app.terrain.setTerrain(`Heights from ${f.name}`, r.terrain);
      if (typed === null) datum.i.value = String(Math.round(r.datum * 100) / 100);
      const t = r.terrain;
      this.app.toast(`Heights from ${f.name}: ${((t.cols - 1) * t.spacing).toFixed(0)} × ${((t.rows - 1) * t.spacing).toFixed(0)} m, ${t.spacing} m grid${r.resampled ? ' (averaged to fit)' : ''}${Number(smoothing.value) ? `, smoothed over ${smoothing.value} m` : ''}; y 0 is ${r.datum.toFixed(2)} m`);
    });
    const traceHead = document.createElement('div');
    traceHead.className = 'sub-h';
    traceHead.textContent = 'Trace image';
    // The picture is chosen through a file box that is never part of the page (MapMaker has no image upload:
    // the picture stays in this browser tab, is never saved into the map and never sent anywhere).
    const traceFile = document.createElement('input');
    traceFile.type = 'file';
    traceFile.accept = 'image/png,image/jpeg,image/webp';
    const trace = button('ed-trace', 'Trace image…', 'Lay a picture (a plan or map of the place, north up) over the ground to build on; editing only, never saved');
    trace.addEventListener('click', () => traceFile.click());
    const place = document.createElement('div');
    place.id = 'ed-trace-place';
    place.hidden = true;
    const west = num('ed-trace-x0', 'West edge x', 'Map x of the picture\'s left edge');
    const east = num('ed-trace-x1', 'East edge x', 'Map x of the picture\'s right edge');
    const south = num('ed-trace-z0', 'South edge z', 'Map z of the picture\'s bottom edge');
    const north = num('ed-trace-z1', 'North edge z', 'Map z of the picture\'s top edge');
    const opacity = document.createElement('input');
    opacity.id = 'ed-trace-opacity';
    opacity.type = 'range';
    opacity.min = '10';
    opacity.max = '100';
    opacity.value = '60';
    const opLabel = document.createElement('label');
    opLabel.className = 'stack';
    opLabel.append('Opacity', opacity);
    const clear = button('ed-trace-clear', 'Remove trace image', 'Take the picture away (it was never part of the map)');
    clear.addEventListener('click', () => this.app.terrain.setTrace(null));
    const apply = () => {
      if (!this.app.terrain.trace) return;
      const v = (i: HTMLInputElement, d: number) => (i.value.trim() !== '' && Number.isFinite(Number(i.value)) ? Number(i.value) : d);
      this.app.terrain.setTrace({ ...this.app.terrain.trace, x0: v(west.i, this.app.terrain.trace.x0), x1: v(east.i, this.app.terrain.trace.x1), z0: v(south.i, this.app.terrain.trace.z0), z1: v(north.i, this.app.terrain.trace.z1), opacity: Number(opacity.value) / 100 });
    };
    for (const i of [west.i, east.i, south.i, north.i, opacity]) i.addEventListener('input', apply);
    traceFile.addEventListener('change', () => {
      const f = traceFile.files?.[0];
      traceFile.value = '';
      if (!f) return;
      if (!f.type.startsWith('image/')) return this.app.toast('Trace image: choose a PNG, JPEG or WebP picture', true);
      // At first it covers the terrain (or 100 m round the centre); type the real edges in to place it.
      const t = this.app.doc.terrain;
      const rect = t ? { x0: t.origin[0], z0: t.origin[1], x1: t.origin[0] + (t.cols - 1) * t.spacing, z1: t.origin[1] + (t.rows - 1) * t.spacing } : { x0: -50, z0: -50, x1: 50, z1: 50 };
      const keep = this.app.terrain.trace;
      this.app.terrain.setTrace({ url: URL.createObjectURL(f), ...(keep ? { x0: keep.x0, z0: keep.z0, x1: keep.x1, z1: keep.z1 } : rect), opacity: Number(opacity.value) / 100 });
      const r = this.app.terrain.trace!;
      west.i.value = String(r.x0);
      east.i.value = String(r.x1);
      south.i.value = String(r.z0);
      north.i.value = String(r.z1);
      this.app.toast(`Trace image ${f.name}: type its edges in (map metres) to line it up; it is never saved`);
    });
    place.append(west.l, east.l, south.l, north.l, opLabel, clear);
    box.append(head, note, datum.l, smoothLabel, heights, heightsFile, traceHead, trace, place);
    pane.append(box);
  }

  /** Vehicles and turrets in the Entities tab (pictures from the atlas), then parked vehicles (props). */
  buildMountPalette(): void {
    const groups = {
      vehicle: this.app.palette.group($('ed-mounts'), 'vehicles:drive', 'Vehicles', { note: () => `Players get in and out with ${keyFor('use')}. Seats, team and paint in the inspector.` }),
      turret: this.app.palette.group($('ed-mounts'), 'vehicles:turrets', 'Turrets & Sentries'),
    };
    for (const id of MOUNT_MODELS) {
      const def = MOUNT_DEFS[id];
      const b = document.createElement('button');
      b.className = 'tile-btn prop-btn';
      b.dataset.tool = `mount:${id}`;
      b.title = `${def.displayName}: ${def.blurb}\n${def.seats.length} seat${def.seats.length === 1 ? '' : 's'}`;
      b.append(document.createTextNode(`${def.displayName}${def.seats.length ? ` · ${def.seats.length}` : ''}`));
      b.addEventListener('click', () => this.app.setTool({ kind: 'mount', model: id }));
      groups[def.kind === 'vehicle' ? 'vehicle' : 'turret'].append(b);
      this.app.palette.register(b, { key: b.dataset.tool, name: def.displayName, tags: `${def.kind} vehicle turret mount seats drive ${def.blurb}`, picture: true });
    }
    const parked = this.app.palette.group($('ed-mounts'), 'vehicles:parked', 'Parked Vehicles (scenery)', { open: false });
    for (const [cat, props] of offeredProps()) if (VEHICLE_PROP_CATEGORIES.includes(cat)) for (const def of props) this.propButton(parked, def, 'parked car vehicle wreck');
  }

  /** A prop card; its picture comes from the atlas as it scrolls into view. */
  propButton(grid: HTMLElement, def: PropDefinition, tags = '', picture = true): void {
    const b = document.createElement('button');
    b.className = 'tile-btn prop-btn';
    b.dataset.tool = `prop:${def.id}`;
    b.title = `${def.displayName}\n${def.size.map((v) => v.toFixed(1)).join(' × ')} m${def.collision ? '' : ' · walk-through'}${def.breakable ? ' · breakable' : ''}`;
    b.append(document.createTextNode(def.displayName));
    b.addEventListener('click', () => this.app.setTool({ kind: 'prop', model: def.id }));
    grid.append(b);
    const packs = STYLE_PACKS.filter((p) => p.props.includes(def.id)).map((p) => p.displayName);
    this.app.palette.register(b, {
      key: b.dataset.tool,
      name: def.displayName,
      tags: `${def.category} prop ${tags} ${packs.join(' ')} ${def.breakable ? 'breakable destructible' : ''} ${def.collision ? '' : 'walk-through decoration'}`,
      picture,
    });
  }

  /** Dress → Props, first: Dress a room… (dressTool.ts). */
  private dressRow(): HTMLElement {
    const b = button('Dress a room…', () => this.app.setTool({ kind: 'dressroom' }));
    b.id = 'ed-dress-tool';
    b.dataset.tool = 'dressroom';
    b.title = 'Furnish a room in one step: click a tile room or a building’s room, or drag a rectangle on any floor; then pick what it is in Properties';
    const el = document.createElement('div');
    el.className = 'ed-row ed-sp-actions';
    el.append(b);
    return el;
  }

  /** Props by theme group (each one atlas), then by their own category; Nature and parked vehicles have their own tabs. */
  buildPropPalette(): void {
    // Retired props (RETIRED_PROPS: the two old asset packs, and what our species and kit families replaced) have no card; maps placing them still load.
    const offered = new Map(offeredProps());
    $('ed-props').prepend(this.dressRow());
    this.app.propGroups.buildPalette($('ed-props'));
    PROP_GROUPS.forEach((g, i) => {
      const grid = this.app.palette.group($('ed-props'), `props:${g.id}`, g.label, { open: i === 0 });
      for (const cat of g.categories) {
        const list = offered.get(cat);
        if (!list) continue;
        this.app.palette.heading(grid, cat);
        for (const def of list) this.propButton(grid, def, g.label);
      }
    });
    // Props in a category no theme group lists yet still show, at the end.
    const other = [...offered.values()].flat().filter((d) => propGroup(d) === 'other');
    if (other.length) {
      const grid = this.app.palette.group($('ed-props'), 'props:other', 'More Props', { open: false });
      for (const def of other) this.propButton(grid, def);
    }
    for (const cat of NATURE_PROP_CATEGORIES) {
      const list = offered.get(cat);
      if (!list) continue;
      const grid = this.app.palette.group($('ed-nature'), `nature:${cat}`, cat);
      for (const def of list) this.propButton(grid, def, 'nature');
    }
    // Our species (Environment Phase 3): the Environment group, first in the tab, by category, with its brush.
    // Every species has a palette picture (pictureKeys lists them all, boulders and cliff faces included).
    this.app.env.buildPalette($('ed-nature'), ENV_SPECIES.map((s) => s.id));
  }

  buildPaintPalette(): void {
    const mats = $('ed-materials');
    let category = '';
    for (const def of coreMaterials.all()) {
      if (def.category !== category) {
        category = def.category;
        const h = document.createElement('div');
        h.className = 'mat-cat';
        // Ground materials go on floors and roofs only (the owner's answer 2a); the ground itself is Ground paint.
        h.textContent = category === 'Ground' ? 'Ground (floors and roofs only)' : category;
        mats.append(h);
      }
      const b = document.createElement('button');
      b.className = 'mat-btn';
      b.dataset.material = def.id;
      b.innerHTML = `<img alt="" src="${materialThumbnail(def)}"><span class="lbl">${escapeHtml(def.displayName)}</span>`;
      b.addEventListener('click', () => {
        this.app.paint.pickMaterial(def.id);
        this.app.setTool({ kind: 'paint' });
        this.syncPaintUi();
      });
      mats.append(b);
      this.app.palette.register(b, { key: `material:${def.id}`, name: def.displayName, tags: `${def.category} material paint surface ${def.id}` });
    }
    this.allMaterials = [...mats.children];
    // This map's themes or All (the plan's tab), a click apart.
    $('ed-mat-view').addEventListener('click', (e) => {
      const v = (e.target as HTMLElement).closest<HTMLElement>('[data-mv]')?.dataset.mv;
      if (v !== 'theme' && v !== 'all') return;
      this.paintView = v;
      this.renderPaintView();
    });
    const tints = $('ed-tints');
    const none = document.createElement('button');
    none.className = 'swatch none';
    none.title = 'No tint';
    none.dataset.tint = '';
    tints.append(none);
    for (const t of TINT_SWATCHES) {
      const b = document.createElement('button');
      b.className = 'swatch';
      b.style.background = t;
      b.title = t;
      b.dataset.tint = t;
      tints.append(b);
    }
    tints.addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).dataset.tint;
      if (t === undefined) return;
      this.app.paint.pickTint(t || null);
      this.app.setTool({ kind: 'paint' });
      this.syncPaintUi();
    });
    $<HTMLInputElement>('ed-tint-custom').addEventListener('input', (e) => {
      this.app.paint.pickTint((e.target as HTMLInputElement).value.toLowerCase());
      this.app.setTool({ kind: 'paint' });
      this.syncPaintUi();
    });
    $<HTMLInputElement>('ed-tint-only').addEventListener('change', (e) => {
      this.app.paint.colourOnly = (e.target as HTMLInputElement).checked;
      this.app.setTool({ kind: 'paint' });
      this.syncPaintUi();
    });
    $<HTMLSelectElement>('ed-scope').addEventListener('change', (e) => this.app.paint.setScope((e.target as HTMLSelectElement).value as PaintScope));
    $<HTMLSelectElement>('ed-piece-scope').addEventListener('change', (e) => {
      this.app.paint.pieceScope = (e.target as HTMLSelectElement).value as PieceScope;
      this.app.hover.updateHover();
    });
    this.syncPaintUi();
  }

  /** Reflect the current brush in the palette. */
  syncPaintUi(): void {
    const alone = this.app.paint.colourOnly;
    $<HTMLInputElement>('ed-tint-only').checked = alone;
    for (const b of document.querySelectorAll<HTMLElement>('.mat-btn')) b.classList.toggle('active', !alone && b.dataset.material === this.app.paint.paintStyle.material);
    for (const b of document.querySelectorAll<HTMLElement>('#ed-tints .swatch')) b.classList.toggle('active', (b.dataset.tint || null) === (this.app.paint.paintStyle.tint ?? null));
    const def = coreMaterials.get(this.app.paint.paintStyle.material);
    const brush = $<HTMLImageElement>('ed-brush');
    if (def) brush.src = materialThumbnail(def, this.app.paint.paintStyle.tint ?? null, 40);
    const tint = this.app.paint.paintStyle.tint;
    brush.hidden = alone;
    if (alone) $('ed-brush-label').textContent = `Colour only: ${tint ?? 'none'}, on the material that is there`;
    else $('ed-brush-label').textContent = `${def?.displayName ?? this.app.paint.paintStyle.material}${this.app.paint.paintStyle.tint ? ` · ${this.app.paint.paintStyle.tint}` : ''}`;
    if (this.app.paint.paintStyle.tint) $<HTMLInputElement>('ed-tint-custom').value = this.app.paint.paintStyle.tint;
  }

  /**
   * A palette picture rendered now from the real model (PNG data URL): for pieces the prebuilt atlas
   * hasn't got, and for tools/content/build-palette-atlas.mjs, which renders every piece through this.
   * Keys are the palette's: `tile:<id>`, `prop:<id>`, `mount:<id>`.
   */
  thumbFor(key: string, size?: number): Promise<string> | null {
    const at = key.indexOf(':');
    const kind = key.slice(0, at);
    const id = key.slice(at + 1);
    if (kind === 'tile' || kind === 'preset') {
      const def = coreCatalog.get(id);
      return def ? this.app.thumbs.getTile(def, size) : null;
    }
    if (kind === 'prop') {
      const def = getProp(id);
      // A part of a larger build (the dome kit's) is framed by its own outline, not the build's box.
      return def ? this.app.thumbs.get(def.file, def.pictured === 'back' ? 'back' : 'three-quarter', size, getKitFamily(id)?.within ? 'mesh' : 'box') : null;
    }
    if (kind === 'mount') {
      const def = MOUNT_DEFS[id as MountModel];
      // Drawn as the game draws it: a body without tires of its own gets its tire model on every hub.
      return def ? this.app.thumbs.getMount(def, size) : null;
    }
    if (kind === 'style') {
      // (MapMaker 3.2) A style card's picture: the sample house (shared styleSampleBuilding) in that style, from the
      // front corner; '@theme' the map theme's. A style of yours is keyed by its materials and trim, so a change redraws it.
      const style = id === '@theme' ? '' : id;
      const lib = this.app.pieces.pickLib;
      if (style && !lib.packs.has(style)) return null;
      const { def, placement } = styleSampleBuilding(style || undefined);
      const { doc, models } = this.setPieceThumbDoc(def, placement, style ? undefined : this.app.doc.classicStructure.theme, lib);
      const key = `style:${style ? `${style}:${isMyLook(style) ? JSON.stringify([lib.packs.get(style)?.roles, lib.packs.get(style)?.building]) : ''}` : `@${this.app.doc.classicStructure.theme}`}`;
      return this.app.thumbs.getMap(key, doc, models, size);
    }
    if (kind === 'setpiece' || kind === 'propgroup') {
      const def = kind === 'propgroup' ? this.app.propGroups.def(id) : this.app.pieceDef(id);
      if (!def) return null;
      const { doc, models } = this.setPieceThumbDoc(def);
      // A structure's saved thumbnail angle (Use this view for the thumbnail; docs/STRUCTURE_DESIGNER.md section 3):
      // the camera's direction from the structure, from the designer's yaw and pitch.
      const t = def.building?.thumb;
      const dir = t ? ([-Math.sin(t.yaw) * Math.cos(t.pitch), -Math.sin(t.pitch), -Math.cos(t.yaw) * Math.cos(t.pitch)] as const) : undefined;
      // The player's pieces change as they save over them, or edit this map's version: the picture is keyed by their content.
      const version = def.building ? `${JSON.stringify(def).length}:${def.building.rev ?? 0}:${this.app.pieces.myPiecesRev}` : this.app.pieces.versionOf(def);
      return this.app.thumbs.getMap(id.startsWith('setpiece.') ? id : `${id}:${version}`, doc, models, size, dir);
    }
    return null;
  }

  /**
   * The Parts tab (MapMaker phase 1, docs/MAPMAKER_BUILD_TOOL.md): the Build tool's parts on the 4 m bay grid. Room,
   * Floor and Wall drag; each opening is an edge style (a bay's middle, or a bay corner for two bays); Stair and Ladder
   * click a bay; Erase takes a part out.
   */
  private buildPartsPalette(): void {
    const icon = (body: string) => `<svg viewBox="0 0 56 56">${body}</svg>`;
    const PART_ICONS: Record<string, string> = {
      room: icon('<rect x="10" y="14" width="36" height="28" fill="#2f3644" stroke="#cfd6e4" stroke-width="4"/>'),
      floor: icon('<rect x="10" y="14" width="16" height="12" fill="#8fa0b8"/><rect x="28" y="14" width="16" height="12" fill="#8fa0b8"/><rect x="10" y="28" width="16" height="12" fill="#8fa0b8"/><rect x="28" y="28" width="16" height="12" fill="#8fa0b8"/>'),
      wall: icon('<rect x="8" y="24" width="40" height="8" fill="#cfd6e4"/><circle cx="8" cy="28" r="3" fill="#58d68d"/><circle cx="48" cy="28" r="3" fill="#58d68d"/>'),
      stair: icon('<path d="M10 44h8v-7h8v-7h8v-7h8v-7h6v28H10z" fill="#cfd6e4"/>'),
      ceiling: icon('<rect x="8" y="12" width="40" height="7" fill="#cfd6e4"/><path d="M12 19v26M44 19v26" stroke="#5f6b80" stroke-width="2" stroke-dasharray="3 3"/>'),
      roof: icon('<rect x="8" y="22" width="40" height="7" fill="#c9a27a"/><rect x="8" y="15" width="4" height="7" fill="#cfd6e4"/><rect x="44" y="15" width="4" height="7" fill="#cfd6e4"/><path d="M12 29v16M44 29v16" stroke="#5f6b80" stroke-width="2" stroke-dasharray="3 3"/>'),
      roofway: icon('<path d="M6 46h7v-6h7v-6h7v-6h7v18z" fill="#cfd6e4"/><path d="M24 24v-14h20v14" fill="none" stroke="#c9a27a" stroke-width="4"/><path d="M36 24h14" stroke="#c9a27a" stroke-width="4"/>'),
      ladder: icon('<path d="M18 8v40M38 8v40M18 16h20M18 26h20M18 36h20" stroke="#cfd6e4" stroke-width="4" fill="none"/>'),
      deck: icon('<rect x="8" y="20" width="40" height="6" fill="#c9a27a"/><path d="M12 26v20M44 26v20" stroke="#cfd6e4" stroke-width="3"/><path d="M8 12h40M8 12v8M48 12v8" stroke="#8fa0b8" stroke-width="2" fill="none"/>'),
      passage: icon('<path d="M8 46h6v-6h6v-6h6v-6h6v-6h6v-6h6v-6h12v36z" fill="#cfd6e4"/><path d="M36 46v-14a6 6 0 0 1 12 0v14z" fill="#2a3040"/>'),
      seats: icon('<path d="M8 46h10v-10h12v-10h12v-10h10v30z" fill="#cfd6e4"/><rect x="8" y="34" width="10" height="3" fill="#c9a27a"/><rect x="18" y="24" width="12" height="3" fill="#c9a27a"/><rect x="30" y="14" width="12" height="3" fill="#c9a27a"/>'),
      hole: icon('<rect x="8" y="10" width="40" height="36" fill="#cfd6e4"/><rect x="20" y="20" width="16" height="16" fill="#1b2130"/>'),
      steps: icon('<path d="M8 46h10v-8h10v-8h10v-8h10v24z" fill="#cfd6e4"/><rect x="38" y="18" width="12" height="4" fill="#c9a27a"/>'),
      erase: icon('<path d="M14 14l28 28M42 14L14 42" stroke="#ff7a6e" stroke-width="6"/>'),
      post: icon('<rect x="23" y="10" width="10" height="36" fill="#e3d3b4"/><path d="M8 46h40" stroke="#5f6b80" stroke-width="3"/>'),
      pillar: icon('<rect x="19" y="8" width="18" height="6" fill="#e3d3b4"/><rect x="23" y="14" width="10" height="26" fill="#cfd6e4"/><rect x="19" y="40" width="18" height="6" fill="#e3d3b4"/>'),
      column: icon('<rect x="19" y="8" width="18" height="6" fill="#e3d3b4"/><path d="M23 14h10v26H23z" fill="#cfd6e4"/><path d="M26 14v26M30 14v26" stroke="#8fa0b8" stroke-width="1.5"/><rect x="19" y="40" width="18" height="6" fill="#e3d3b4"/>'),
    };
    const card = (grid: HTMLElement, key: string, label: string, svg: string, title: string, tags: string, tool: () => BuildToolState) => {
      const b = document.createElement('button');
      b.className = 'tile-btn build-btn';
      b.dataset.tool = key;
      b.innerHTML = `${svg}${escapeHtml(label)}`;
      b.title = title;
      b.addEventListener('click', () => this.app.setTool(tool()));
      grid.append(b);
      this.app.palette.register(b, { key, name: label, tags });
    };
    const last = () => this.app.lastBuild;
    const parts = this.app.palette.group($('ed-parts'), 'parts', 'Parts', { note: 'The Build tool (Shift+O) on the 4 m bay grid: on open ground a part stands on its own, touching a building it joins it. Shift+click takes it out.' });
    // + New structure (docs/STRUCTURE_DESIGNER.md section 1): the Structure Designer on an empty structure.
    const design = document.createElement('button');
    design.id = 'ed-parts-new-structure';
    design.type = 'button';
    design.className = 'ed-parts-new-structure';
    design.textContent = '+ New structure';
    design.title = 'The Structure Designer: design a structure on its own ground (every level, basements too), Save it to My structures and place linked copies';
    design.addEventListener('click', () => this.app.designer.open(null));
    parts.before(design);
    card(parts, 'build:room', BUILD_PART_LABELS.room, PART_ICONS.room!, 'Room: drag a rectangle of bays: a floor, walls round it and a ceiling (the roof, or the storey above), each then changed on its own (no door yet: add an Opening)', 'room building parts bay', () => ({ ...last(), part: 'room' }));
    card(parts, 'build:floor', BUILD_PART_LABELS.floor, PART_ICONS.floor!, 'Floor: drag bays of floor (joining a building, open to it; elsewhere a terrace of its own). Shift+click takes out a floor only', 'floor building parts bay balcony', () => ({ ...last(), part: 'floor' }));
    card(parts, 'build:wall', BUILD_PART_LABELS.wall, PART_ICONS.wall!, 'Wall: drag along bay edges anywhere: in a building, or standing on open ground (a small structure of its own; touching a building it joins it)', 'wall inner partition free standing building parts', () => ({ ...last(), part: 'wall' }));
    card(parts, 'build:ceiling', BUILD_PART_LABELS.ceiling, PART_ICONS.ceiling!, 'Ceiling: drag bays: a ceiling over them at the storey’s top (over open ground it stands on its own). Shift+click takes out a ceiling only', 'ceiling slab canopy building parts', () => ({ ...last(), part: 'ceiling' }));
    card(parts, 'build:roof', BUILD_PART_LABELS.roof, PART_ICONS.roof!, 'Roof: drag bays: a flat roof with its parapet over them (a building whose roof is None gets one here only). A gable, hip or other shape: select the building, then Roof on its card', 'roof flat parapet canopy building parts', () => ({ ...last(), part: 'roof' }));
    card(parts, 'build:erase', BUILD_PART_LABELS.erase, PART_ICONS.erase!, 'Erase: click a bay, a stair or a wall of a building to take it out (an outer wall is left open; a wall standing alone goes). Shift+click with Floor or Ceiling takes out only that', 'erase delete building parts', () => ({ ...last(), part: 'erase' }));
    // The house walkthrough (2026-12-12): the openings were a screen down, under the stairs, posts and presets, while the
    // hint said "Opening: click a wall". The tab now reads in the order a building is made: its shell, its openings,
    // its ways up, its posts; the old tiles as parts last.
    const openings = this.app.palette.group($('ed-parts'), 'parts:openings', 'Openings', { note: 'Click a wall. Near a bay corner it spans two bays; on open ground its wall comes too.' });
    for (const style of BUILD_OPENINGS) {
      const label = style === 'open' ? 'Leave open' : EDGE_STYLE_LABELS[style];
      card(openings, `buildopen:${style}`, label, edgeIcon(style === 'open' ? 'open' : style), style === 'open' ? 'Leave open: an outer wall taken out (a railing comes in phase 2 where there is a drop)' : `Opening: ${label} in a wall (on open ground its wall stands with it)`, 'opening door window arch building parts', () => ({ ...last(), part: 'opening', style }));
    }
    const stairs = this.app.palette.group($('ed-parts'), 'parts:stairs', 'Stairs and ladders', { note: 'Click a bay: it climbs one storey and the floor above opens over it. R turns it. Porch steps: click a door.' });
    card(stairs, 'buildstair:straight', 'Stair', PART_ICONS.stair!, 'Stair: click a bay: a straight flight over it and the next bay up one storey (R turns it); the floor above opens over it', 'stair stairs flight building parts way up', () => ({ ...last(), part: 'stair', stair: 'straight' }));
    // (MapMaker 2b) Fitted stairs: each in its socket, arriving where its shape leads.
    card(stairs, 'buildstair:l', 'L stair', PART_ICONS.stair!, 'L stair: click a bay: up it and the next, a landing, then right across the bay beside (3 bays); arrives right of its top (R turns it)', 'l stair stairs quarter turn landing building parts way up', () => ({ ...last(), part: 'stair', stair: 'l' }));
    card(stairs, 'buildstair:u', 'U stair', PART_ICONS.stair!, 'U stair: click a bay: up it, a landing across the far end, back down the bay to its right (2 × 2 bays); arrives behind where it turned (R turns it)', 'u stair stairs half turn dogleg landing building parts way up', () => ({ ...last(), part: 'stair', stair: 'u' }));
    card(stairs, 'buildstair:spiral', 'Spiral stair', PART_ICONS.stair!, 'Spiral stair: click a bay: three quarters of a turn round a newel in 2 × 2 bays, stepped onto from the bay right of it and arriving over that bay (R turns it)', 'spiral stair stairs winding newel tower building parts way up', () => ({ ...last(), part: 'stair', stair: 'spiral' }));
    card(stairs, 'buildstair:ramp', 'Ramp', PART_ICONS.stair!, 'Ramp: click a bay: a slope up it and the next bay, one storey (R turns it); the floor above opens over it', 'ramp slope incline building parts way up', () => ({ ...last(), part: 'stair', stair: 'ramp' }));
    card(stairs, 'buildstair:ladder', 'Ladder', PART_ICONS.ladder!, 'Ladder: click a bay: a ladder up one storey (R turns it); the floor above opens over it', 'ladder building parts way up', () => ({ ...last(), part: 'stair', stair: 'ladder' }));
    // The two ways the owner's "more stair options" had left (12 December): out onto a flat roof, and up to one door from the ground.
    card(stairs, 'buildstair:roof', 'Roof access', PART_ICONS.roofway!, 'Roof access: click a bay on the top floor: a stair to the flat roof, its opening walled and roofed, with a door onto the roof (R turns it)', 'roof access stair stairs hatch bulkhead penthouse building parts way up', () => ({ ...last(), part: 'stair', stair: 'roof' }));
    card(stairs, 'buildstair:porch', 'Porch steps', PART_ICONS.steps!, 'Porch steps: click a door, an arch or an open side that stands above the ground: a few steps up to it, 2 m at most (Shift+click takes them out). A whole house raised: Plinth on its card', 'porch steps stoop doorstep door entrance ground building parts way up', () => ({ ...last(), part: 'stair', stair: 'porch' }));
    // (v75) Decks and steps: a bay's own floor raised to a height (a lookout, a stage, a scaffold's planks), and the
    // flights between heights.
    const decks = this.app.palette.group($('ed-parts'), 'parts:decks', 'Decks and steps', { note: 'A deck is a bay’s own floor raised over the level’s: drag bays. Steps climb to the deck beside them: click a bay, R turns them.' });
    for (const h of BUILD_DECK_HEIGHTS) card(decks, `builddeck:${h}`, `Deck ${h} m`, PART_ICONS.deck!, `Deck: drag bays: their own floor ${h} m over the level’s, on thin legs, railed where nobody passes (in a building or on open ground). Shift+click takes a deck out`, 'deck platform lookout stage scaffold raised floor building parts', () => ({ ...last(), part: 'deck', deck: h }));
    card(decks, 'build:steps', BUILD_PART_LABELS.steps, PART_ICONS.steps!, 'Steps: click a bay beside a deck: a flight across the bay up to it (R turns them). From a deck they climb on: to a higher deck, or to the level above. 2 m a flight at most. Shift+click takes them out', 'steps flight stairs deck platform building parts way up', () => ({ ...last(), part: 'steps' }));
    // (v76) Seats: a stand's rows, a flight of big risers; and a hole in part of a bay's floor.
    card(decks, 'buildseats:full', 'Seats', PART_ICONS.seats!, 'Seats: click a bay: four rows of seats climbing 2 m across it (R turns them), solid to the floor. Behind a deck or more rows they climb on from its height. Shift+click takes them out', 'seats seating rows tiers stand bleachers arena building parts', () => ({ ...last(), part: 'seats', seats: 'full' }));
    card(decks, 'buildseats:left', 'Seats (aisle left)', PART_ICONS.seats!, 'Seats with an aisle stair 1.2 m wide on the left of the climb: two bays side by side, aisles together, make a stand with a stair up its middle', 'seats seating rows tiers stand aisle stair arena building parts', () => ({ ...last(), part: 'seats', seats: 'left' }));
    card(decks, 'buildseats:right', 'Seats (aisle right)', PART_ICONS.seats!, 'Seats with an aisle stair 1.2 m wide on the right of the climb', 'seats seating rows tiers stand aisle stair arena building parts', () => ({ ...last(), part: 'seats', seats: 'right' }));
    card(decks, 'buildseats:passage_left', 'Passage under seats (left)', PART_ICONS.passage!, 'A way through a stand: a passage 1.6 m wide on the left of the climb, at the floor and 3 m high, roofed by the rows that rise over it (from 2 m up: build it behind a first bay); an aisle stair 2.4 m wide beside it. Two bays side by side, passages together, make a vomitorium 3.2 m wide', 'passage vomitorium seats seating stand tunnel way through aisle stair arena building parts', () => ({ ...last(), part: 'seats', seats: 'passage_left' }));
    card(decks, 'buildseats:passage_right', 'Passage under seats (right)', PART_ICONS.passage!, 'A passage 1.6 m wide on the right of the climb, roofed by the rows over it; an aisle stair 2.4 m wide beside it', 'passage vomitorium seats seating stand tunnel way through aisle stair arena building parts', () => ({ ...last(), part: 'seats', seats: 'passage_right' }));
    card(decks, 'build:hole', BUILD_PART_LABELS.hole, PART_ICONS.hole!, 'Floor hole: click a floor: a 2 × 2 m hole in it (a quarter of a bay): a pit, a drop to the level below. Four together take the bay’s floor out. Shift+click makes the bay’s floor whole again', 'hole pit drop shaft floor opening gap building parts', () => ({ ...last(), part: 'hole' }));
    const posts = this.app.palette.group($('ed-parts'), 'parts:posts', 'Posts', { note: 'Click a bay corner: where walls meet it is that corner’s post; on open ground it stands on its own.' });
    // (v63) The Post part: a post, pillar or column on a bay corner, anywhere (docs/STRUCTURE_DESIGNER.md section 18).
    card(posts, 'buildpost:square', 'Post', PART_ICONS.post!, 'Post: click a bay corner: a square post there (where walls meet, that corner’s post; on open ground it stands on its own). Shift+click takes a post out', 'post corner pole building parts', () => ({ ...last(), part: 'post', post: 'square' }));
    card(posts, 'buildpost:pillar', 'Pillar', PART_ICONS.pillar!, 'Pillar: click a bay corner: a pillar with a plinth and a capital (short, a square post). Shift+click takes a post out', 'pillar pier corner building parts', () => ({ ...last(), part: 'post', post: 'pillar' }));
    card(posts, 'buildpost:round', 'Column', PART_ICONS.column!, 'Column: click a bay corner: a round column (on a building’s outline, where it has no room, a square post). Shift+click takes a post out', 'column round pillar building parts', () => ({ ...last(), part: 'post', post: 'round' }));
    // Presets (MapMaker phase 1 step 3): the tiles the Build tool covers, placed as a building of parts (R turns it),
    // then edited with the Build tool like any building. They left the Tiles tab; maps that have them keep their tiles.
    const presets = this.app.palette.group($('ed-parts'), 'parts:presets', 'Presets', { note: 'Old tiles as parts: click a cell to place the room as a building (R turns it), then change it with the Build tool.' });
    for (const def of presetTiles()) this.paletteButton(presets, def, undefined, true);
  }

  paletteButton(grid: HTMLElement, def: TileDefinition, pack?: StylePack, preset = false): void {
    const b = document.createElement('button');
    b.className = 'tile-btn';
    b.dataset.tool = `${preset ? 'preset' : 'tile'}:${def.id}`;
    // The top-down icon stands in until the picture from the atlas has loaded.
    b.innerHTML = `<span class="thumb">${tileIcon(def)}</span><span class="lbl">${escapeHtml(def.displayName)}</span>`;
    const size = (() => {
      const span = (i: 0 | 1 | 2) => Math.max(...def.cells.map((c) => c[i])) - Math.min(...def.cells.map((c) => c[i])) + 1;
      return `${span(0)} × ${span(1)} × ${span(2)}`;
    })();
    b.title = preset ? `${def.displayName} (preset)\nPlaced as a building of parts: its floor, walls and openings on the 4 m bays, edited with the Build tool\nSize ${size} cells` : `${def.displayName}\n${def.blurb ?? ''}\nSize ${size} cells · ${def.ports.length} connectors`.trim();
    b.addEventListener('click', () => this.app.setTool({ kind: 'tile', tile: def.id, ...(preset ? { preset: true } : {}) }));
    grid.append(b);
    this.app.palette.register(b, {
      key: b.dataset.tool,
      name: def.displayName,
      tags: `${def.id} ${def.category} ${preset ? 'preset parts building' : 'tile'} structure ${def.blurb ?? ''} ${pack ? pack.style : ''}`,
      pack: pack?.displayName,
      picture: true,
    });
  }

  /**
   * What a set piece's palette picture is drawn from: the piece alone on an empty map, in its first look (the theme that
   * look is for), unturned, but half round for one known by the side behind, and for a prop group, whose front is there; its props as models (tools/content/palette-items.ts
   * hashes the same inputs).
   */
  setPieceThumbDoc(def: SetPieceDefinition, given?: SetPiecePlacement, givenTheme?: string, library: SetPieceLibrary = this.app.setPieceLib): { doc: MapDocument; models: { file: string; position: [number, number, number]; yaw: number; scale: number }[] } {
    // A style card (MapMaker 3.2) gives its placement (the sample house in the style) and the theme it is shown in.
    const pack = given ? (given.pack ? library.packs.get(given.pack) : undefined) : def.packs[0] ? library.packs.get(def.packs[0]) : undefined;
    const theme = givenTheme ?? pack?.themes[0] ?? this.app.doc.classicStructure.theme;
    const placement: SetPiecePlacement = given ?? { id: 'thumb', piece: def.id, x: 0, y: 0, z: 0, rotation: picturedFromBehind.has(def.id) || isPropGroup(def) ? 2 : 0, mirror: false, ...(pack ? { pack: pack.id } : {}) };
    const { tiles, entities } = setPieceParts(placement, def, theme, library);
    const base = newMapDocument('thumb');
    const doc: MapDocument = { ...base, terrain: null, classicStructure: { ...base.classicStructure, theme, tiles }, entities: entities.filter((e) => e.kind === 'block') };
    const models = entities.flatMap((e) => {
      if (e.kind !== 'prop') return [];
      const file = kitModelFile(e.model, e.variant) ?? envModelFile(e.model, e.variant) ?? getProp(e.model)?.file;
      return file ? [{ file, position: e.position, yaw: e.yaw, scale: e.scale }] : [];
    });
    return { doc, models };
  }
}

/** How to unlock a Style Pack (net/unlocks.ts), or null when it's open. */
export function packLockHint(id: string): string | null {
  const u = myLock('tileset', id);
  return u ? `${unlockHint(u, (k) => k, myUnlockProgress())} for ${u.name}` : null;
}

/** Tiles only locked Style Packs have, with how to unlock one of those packs. */
export function lockedTiles(): Map<string, string> {
  const out = new Map<string, string>();
  const open = new Set(STYLE_PACKS.filter((p) => !packLockHint(p.id)).flatMap((p) => p.tiles));
  for (const p of STYLE_PACKS) {
    const hint = packLockHint(p.id);
    if (!hint) continue;
    for (const t of p.tiles) if (!open.has(t) && !out.has(t)) out.set(t, hint);
  }
  return out;
}
