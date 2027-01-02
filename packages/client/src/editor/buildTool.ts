import {
  sectionsWith,
  BAY,
  BUILD_DECK_DEFAULT,
  BUILD_PART_LABELS,
  SIDE_DIRS,
  deckAt,
  deckCommand,
  stepsCommand,
  holeCommand,
  floorQuarterAt,
  EDGE_STYLE_LABELS,
  allCopies,
  applyCommand,
  buildMapGeometry,
  buildingAt,
  buildingSize,
  buildingPartAt,
  copyOnEdge,
  eraseOnCopy,
  needsAll,
  onlyThisCopy,
  partTargetName,
  buildingsToJoin,
  ceilingCommand,
  eraseCommand,
  expandSetPieces,
  LADDER_MAX_STOREYS,
  levelInTheEarth,
  levelName,
  mapBayAt,
  mapBayCornerAt,
  mapBayEdgeAt,
  POST_LOOK_LABELS,
  postAt,
  supportAt,
  postCommand,
  openingBuildsWall,
  openingCommand,
  ownEdge,
  stairOn,
  previewOutline,
  rectSize,
  bayName,
  bayRangeName,
  roomCommand,
  roomInside,
  isBuildNote,
  shortList,
  spawnsShutIn,
  wallGhostBoxes,
  wellAt,
  stairCommand,
  porchStepsCommand,
  porchStepsOutCommand,
  roofAccessCommand,
  stairOptionKinds,
  wallCommand,
  type BayRect,
  type BuildPart,
  type BuildingStair,
  type EditCommand,
  type EraseTarget,
  type MapDocument,
  type MapEdge,
  type Side,
  type WorldBox,
  STAIR_KIND_LABELS,
} from '@tiletrigger/shared';
import type { CopyChange } from './copyScope.ts';
import type { EditorApp } from './editorApp.ts';
import type { BuildToolState } from './editorParts.ts';

type Built = { command: EditCommand; placement: string; ownLevel?: true } | { error: string };
/** What the Build tool would do where the pointer is: its command (or why not), its label, and what it acts on. */
interface BuildAction {
  key: string;
  label: string;
  result: Built;
  /** The same on any map (on a linked copy cut loose first), and on one linked copy alone, where one can have it otherwise. */
  make: (doc: MapDocument) => Built;
  only?: (doc: MapDocument, id: string) => Built;
  /** The linked copy it changes, with what each answer would make (`result`: the one shown). */
  copy?: { id: string; all: Built; one?: Built };
  /** The bay or edge it acts on (the red ghost of a refusal or an erase). */
  at: { bay?: readonly [number, number]; edge?: MapEdge; edges?: readonly MapEdge[]; rect?: BayRect; corner?: readonly [number, number] };
  lines: string[];
}

const SIDE_NAMES: Record<Side, string> = { N: 'North', E: 'East', S: 'South', W: 'West' };
const SIDES: readonly Side[] = ['N', 'E', 'S', 'W'];
/** Within this many metres of a bay corner, an opening goes on the corner (spanning two bays). */
const CORNER_REACH = 1;

/**
 * MapMaker's Build tool (phase 1; docs/MAPMAKER_BUILD_TOOL.md sections 1 and 5): Room and Floor (drag a rectangle of
 * bays), Wall (drag along bay edges), Opening (click a wall: the bay edge's middle, or a bay corner within a metre of
 * one), Stair (click a bay; R turns it), Erase (click a part). The commands are the shared editor/buildTool.ts ones; the
 * ghost is the building as the click or drag would leave it (green), or what is refused or erased (red).
 */
export class BuildTool {
  /** A drag in progress (Room, Floor, Wall): where it started. */
  drag: { bay: [number, number]; edge: MapEdge; level: number; ladderY?: number } | null = null;
  /** A ladder's storeys, set by hand (tests): else from how far the pointer was dragged up. */
  ladderStoreys: number | null = null;
  /** Pixels of drag for each storey a ladder climbs. */
  static readonly LADDER_DRAG_PX = 40;
  /** How many storeys the ladder being dragged climbs: one, and one more for every 40 px the pointer is above the press. */
  private ladderRise(): number {
    if (this.ladderStoreys) return Math.max(1, Math.min(LADDER_MAX_STOREYS, this.ladderStoreys));
    const y0 = this.drag?.ladderY;
    const y = this.app.pointerAt?.y;
    if (y0 === undefined || y === undefined) return 1;
    return Math.max(1, Math.min(LADDER_MAX_STOREYS, 1 + Math.floor((y0 - y) / BuildTool.LADDER_DRAG_PX)));
  }
  /** The stair's turn (R): a map side, or undefined to let it point away from the nearest wall. */
  stairDir: Side | undefined;
  /** (v67) M with an L, U or spiral stair in hand: it turns left instead of right. */
  stairLeft = false;
  /** (Free building) the part Shift was held with: Erase takes out only that (a floor, a ceiling, a wall). */
  private eraseAs: BuildPart | null = null;
  /** What a click (or the drag's release) would do now. */
  action: BuildAction | null = null;

  constructor(readonly app: EditorApp) {}

  /** The last commands worked out, by their keys (for all copies, and for one): the pointer moving within a bay doesn't work them out again. */
  private memos: { key: string; result: Built }[] = [];
  private cached(key: string, make: () => Built): Built {
    const was = this.memos.find((m) => m.key === key);
    if (was) return was.result;
    const result = make();
    this.memos = [...this.memos, { key, result }].slice(-2);
    return result;
  }

  private get tool(): BuildToolState | null {
    return this.app.tool.kind === 'build' ? this.app.tool : null;
  }

  /** The point on the level being edited under the pointer. */
  private point(): { x: number; z: number } | null {
    const p = this.app.hoverPoint;
    return p ? { x: p.x, z: p.z } : null;
  }

  /** The pointer moved (or the tool, level or map changed): work out the action and show its ghost. */
  update(): void {
    const t = this.tool;
    // (Asked whom the last click is for: what it builds stays shown until the answer.)
    if (t && this.action?.copy && this.app.copyScope.open) return;
    this.action = t ? this.forCopy(this.compute(t)) : null;
    // Over a stairwell: whose stair rises through it (designing a floor, 1d).
    const p = this.action && this.point();
    if (p && this.action) {
      const [bx, by] = mapBayAt(p.x, p.z);
      const well = wellAt(this.app.view.guides.links, bx, by, this.app.level);
      if (well) this.action.lines.splice(this.action.lines.length - 1, 0, `Stairwell: the stair from ${levelName(well.from)} arrives here (open, no floor)`);
    }
    this.showGhost();
  }

  /** On a linked copy: whom the click is for, in words, and the change as that copy alone would have it where that is the answer (copyScope.ts). */
  private forCopy(a: BuildAction | null): BuildAction | null {
    if (!a || 'error' in a.result) return a;
    const { doc, copyScope: scope, placeLib: lib, level } = this.app;
    // (The bay pointed at is of the copy meant, also where a copy of the same structure beside it draws the wall.)
    const edge = a.at.edges?.[0] ?? a.at.edge;
    const on = edge && copyOnEdge(doc, edge, level, lib);
    const same = on && this.app.placementOf(on)?.piece === this.app.placementOf(a.result.placement)?.piece;
    const id = same ? on : a.result.placement;
    const n = scope.copies(id);
    if (!n) return a;
    const to = scope.to(id);
    const only = a.only;
    const copy: BuildAction['copy'] = { id, all: a.result };
    let line = to === 'all' ? `⛓ For ${allCopies(n)}` : `⛓ ${n} linked copies: the click asks which to change`;
    let key = a.key;
    let result: Built = a.result;
    if (to === 'one') {
      const one = only && this.cached(`${key}|only|${id}`, () => only(doc, id));
      if (one && !('error' in one && needsAll(one.error))) {
        copy.one = one;
        [key, result, line] = [`${key}|only|${id}`, one, '⛓ For this copy only'];
      } else line = `⛓ One copy alone can’t have this: the click asks (${n === 2 ? 'both' : `all ${n}`}, or Make unique)`;
    }
    return { ...a, key, result, copy, lines: [...a.lines.slice(0, -1), line, ...a.lines.slice(-1)] };
  }

  private compute(t: BuildToolState): BuildAction | null {
    // An opening goes in the wall the pointer is on, where it is on one (else, as every part, at the pointer's point
    // on the level's floor).
    const p = (t.part === 'opening' && !this.drag ? this.app.hover.wallPointUnderPointer() : null) ?? this.point();
    if (!p) return null;
    const doc = this.app.doc;
    const lib = this.app.placeLib;
    const level = this.app.level;
    const bay = mapBayAt(p.x, p.z);
    const e = mapBayEdgeAt(p.x, p.z);
    const edge: MapEdge = { bay: e.bay, side: e.side };
    const where = `${levelName(level)} · bay ${bayName(this.app.doc, bay[0], bay[1]) ?? `${bay[0]}, ${bay[1]} (outside the map)`}`;
    switch (t.part) {
      case 'room':
      case 'floor': {
        const start = this.drag?.bay ?? bay;
        const rect: BayRect = { x0: start[0], y0: start[1], x1: bay[0], y1: bay[1] };
        const key = `${t.part}|${level}|${rect.x0},${rect.y0},${rect.x1},${rect.y1}|${this.app.history.revision}|${this.app.inPlace}`;
        const inPlace = this.app.inPlace ?? undefined;
        const make = (d: MapDocument) => roomCommand(d, rect, level, t.part as 'room' | 'floor', lib, { inPlace });
        const result = this.cached(key, () => make(doc));
        // What it joins: every building it touches or is drawn over becomes one, one wall on each shared edge.
        const note = isBuildNote(result);
        const joins = 'error' in result && !note ? [] : this.joinsFor(key, rect, level);
        const over = joins.some((j) => j.overlaps);
        // Drawn inside a building's storey: part of its room, no walls added (owner, 2026-12-11); a floor taken out
        // there comes back. (Where the floor is all there, the result is a note and says so: no line of its own here.)
        const inside = (note || !('error' in result)) && t.part === 'room' && joins.length ? this.insideFor(key, rect, level) : null;
        // How a room on an upper level is carried. (In the Structure Designer everything drawn is one structure.)
        const carried =
          this.app.designer.on && doc.setPieces?.length ? 'part of the structure: supports carry it down'
          : !('error' in result) && result.ownLevel ? 'it stands at its own level, with no supports under it'
          : levelInTheEarth(doc.terrain, rect, level - 1) ? 'on the hill: it stands on the ground here'
          : 'no building under it: it stands on the ground level, supports carry it down';
        const join = note
          ? ''
          : inside
          ? ` · inside ${inside}: puts its floor back, no walls (draw them with Wall)`
          : joins.length === 1 && joins[0]!.onTop
            ? ` · a storey on ${joins[0]!.b.def.displayName}, over its roof`
            : !joins.length && level > 0 && !('error' in result)
              ? ` · ${carried}`
              : !joins.length ? '' : joins.length > 1 ? ` · joins ${joins.length} buildings into one` : over ? ' · takes in the building’s bays (one room)' : ' · joins the building here (one wall between)';
        // A structure's copy it touches stays as it is (question 5a), and so does a mirrored building: it is its own building beside it.
        const next = 'error' in result ? undefined : this.besideFor(key, rect, level)[0]?.b;
        const beside = next ? [`next to ${next.def.displayName} ${next.placement.mirror ? '(mirrored), not joined: turn it back (M) or Open in designer to change it' : '(linked): Edit in place to change it'}`] : [];
        return { key, label: BUILD_PART_LABELS[t.part], result, make, at: { rect }, lines: [this.sizeAt(rect), `${levelName(level)}${join}`, ...beside, this.drag ? 'Release to build' : 'Drag a rectangle (a click: one bay)'] };
      }
      case 'wall': {
        const edges = this.drag ? wallRun(this.drag.edge, edge) : [edge];
        const inPlace = this.app.inPlace ?? undefined;
        const key = `wall|${level}|${edges.map((x) => `${x.bay}:${x.side}`).join(';')}|${this.app.history.revision}|${inPlace}`;
        const make = (d: MapDocument) => wallCommand(d, edges, level, 'wall', lib, { inPlace });
        // (Of a run past the copy's own walls, those on it.)
        const only = (d: MapDocument, id: string) => {
          const mine = edges.filter((x) => copyOnEdge(d, x, level, lib) === id);
          return onlyThisCopy(d, id, (m) => wallCommand(m, mine, level, 'wall', lib), lib, { edges: mine, level });
        };
        const result = this.cached(key, () => make(doc));
        // (Free building) the edges on open ground: a wall standing on its own, on the pointer's side of the line.
        const free = 'error' in result ? [] : edges.filter((x) => !this.onBuilding(x, level));
        const alone = free.length ? [this.freeLine(key, free.map((x) => x.bay), level, free.length === edges.length ? 'A wall standing on its own' : `${free.length} of them standing on open ground`)] : [];
        return { key, label: 'Wall', result, make, only, at: { edge, edges }, lines: [`${edges.length} bay edge${edges.length === 1 ? '' : 's'} · ${where}`, ...alone, this.drag ? 'Release to build' : 'Drag along bay edges (in a building or on open ground)'] };
      }
      case 'ceiling':
      case 'roof': {
        const start = this.drag?.bay ?? bay;
        const rect: BayRect = { x0: start[0], y0: start[1], x1: bay[0], y1: bay[1] };
        const inPlace = this.app.inPlace ?? undefined;
        const key = `${t.part}|${level}|${rect.x0},${rect.y0},${rect.x1},${rect.y1}|${this.app.history.revision}|${inPlace}`;
        const part = t.part;
        const make = (d: MapDocument) => ceilingCommand(d, rect, level, part, lib, { inPlace });
        const result = this.cached(key, () => make(doc));
        const bays: [number, number][] = [];
        for (let y = Math.min(rect.y0, rect.y1); y <= Math.max(rect.y0, rect.y1); y++) for (let x = Math.min(rect.x0, rect.x1); x <= Math.max(rect.x0, rect.x1); x++) bays.push([x, y]);
        const free = 'error' in result ? [] : bays.filter(([x, y]) => !buildingAt(doc, x, y, level, lib));
        const what = part === 'roof' ? 'A roof' : 'A ceiling';
        const on = free.length ? [this.freeLine(key, free, level, free.length === bays.length ? `${what} standing on its own (no floor or walls)` : `${what}, ${free.length} bay${free.length === 1 ? '' : 's'} of it over open ground`)] : [`${what} over ${levelName(level)}’s bays (its slab at the storey’s top)`];
        return { key, label: BUILD_PART_LABELS[part], result, make, at: { rect }, lines: [this.sizeAt(rect), ...on, this.drag ? 'Release to build' : 'Drag a rectangle (a click: one bay) · Shift+click takes a ceiling out', ...(part === 'roof' && !this.drag ? ['A gable, hip or other shape: select the building, then Roof on its card'] : [])] };
      }
      case 'opening': {
        // Near a bay corner it goes on the corner (spanning this edge and the next one along), else the edge's middle.
        const corner = Math.abs(e.along) > BAY / 2 - CORNER_REACH;
        const at: MapEdge = corner && e.along < 0 ? { bay: e.side === 'N' || e.side === 'S' ? [e.bay[0] - 1, e.bay[1]] : [e.bay[0], e.bay[1] - 1], side: e.side } : edge;
        const inPlace = this.app.inPlace ?? undefined;
        const key = `opening|${level}|${at.bay}:${at.side}|${corner}|${t.style}|${this.app.history.revision}|${inPlace}`;
        const make = (d: MapDocument) => openingCommand(d, at, level, t.style, corner, lib, { inPlace });
        const only = (d: MapDocument, id: string) => onlyThisCopy(d, id, (m) => openingCommand(m, at, level, t.style, corner, lib), lib, { edges: [at], level });
        const result = this.cached(key, () => make(doc));
        // Inside a room where no wall stands, or on open ground, the opening brings its wall (one step): said in one line.
        const withWall = !('error' in result) && openingBuildsWall(doc, at, level, lib);
        // (Named from the building's own bay: a house's south wall is its bay's south wall, whichever side the pointer is.)
        const own = ownEdge(doc, at, level, lib);
        const alone = withWall && !this.onBuilding(at, level) ? [this.freeLine(key, [at.bay], level, 'Its wall stands on open ground with it')] : withWall ? ['No wall here yet: the click builds the wall with the opening in it'] : [];
        return { key, label: EDGE_STYLE_LABELS[t.style], result, make, only, at: { edge: at }, lines: [`${SIDE_NAMES[own.side]} wall · ${corner ? 'on the bay corner (two bays)' : 'the bay’s middle'} · ${levelName(level)} · bay ${bayName(this.app.doc, own.bay[0], own.bay[1]) ?? `${own.bay[0]}, ${own.bay[1]} (outside the map)`}`, ...alone, 'Click to build'] };
      }
      case 'stair': {
        const inPlace = this.app.inPlace ?? undefined;
        if (t.stair === 'porch') {
          // Steps from the ground up to the door under the pointer (named from the building's own bay, as an opening is).
          const at = ownEdge(doc, edge, level, lib);
          const key = `porch|${level}|${at.bay}:${at.side}|${this.app.history.revision}`;
          const make = (d: MapDocument) => porchStepsCommand(d, at, level, lib);
          const result = this.cached(key, () => make(doc));
          const high = 'error' in result ? null : (result as unknown as { height: number }).height;
          return { key, label: 'Porch steps', result, make, at: { edge: at }, lines: [`${SIDE_NAMES[at.side]} side · ${levelName(level)}${high ? ` · a flight ${high} m high, down to the ground before it` : ''}`, 'A small structure of its own: it stays where it is when the building is moved', 'Click to build · Shift+click takes them out'] };
        }
        if (t.stair === 'roof') {
          const bay = mapBayAt(p.x, p.z);
          const key = `roofaccess|${level}|${bay}|${this.stairDir ?? ''}|${this.app.history.revision}|${inPlace}`;
          const towards = this.stairDir;
          const make = (d: MapDocument) => roofAccessCommand(d, bay[0], bay[1], level, towards, lib, { inPlace });
          const result = this.cached(key, () => make(doc));
          const done = 'error' in result ? null : (result as unknown as { dir: Side; stair: BuildingStair['kind']; blocked?: boolean });
          const stuck = done?.blocked ? ['⚠ Nothing behind its first step to step on from (a wall, or the building’s edge): turn it (R) or start it a bay further in'] : [];
          return { key, label: 'Roof access', result, make, at: { bay }, lines: [`${done ? `${STAIR_KIND_LABELS[done.stair]} climbs ${SIDE_NAMES[done.dir].toLowerCase()}` : 'A stair'} from ${levelName(level)} to the flat roof`, 'Its opening is walled and roofed, with a door onto the roof', ...stuck, 'Click to build · R turns it'] };
        }
        const kind = t.stair;
        const left = this.stairLeft && stairOptionKinds(kind).turn;
        // (A ladder pressed and dragged up: it stays in the bay pressed, and climbs a storey more for every step up.)
        const ladder = t.stair === 'ladder';
        const bay = ladder && this.drag ? this.drag.bay : mapBayAt(p.x, p.z);
        const rise = ladder ? this.ladderRise() : 1;
        const where = `${levelName(level)} · bay ${bayName(this.app.doc, bay[0], bay[1]) ?? `${bay[0]}, ${bay[1]} (outside the map)`}`;
        const key = `stair|${level}|${bay}|${t.stair}|${this.stairDir ?? ''}|${left}|${this.app.history.revision}|${inPlace}|${rise}`;
        const towards = this.stairDir;
        const make = (d: MapDocument) => stairCommand(d, bay[0], bay[1], level, kind, towards, lib, { inPlace, options: left ? { turn: 'left' } : undefined, storeys: rise });
        const result = this.cached(key, () => make(doc));
        const done = 'error' in result ? null : (result as unknown as { dir: Side; landing: 'new' | 'joins'; free?: boolean; blocked?: boolean });
        // Its first step against a wall or the building's edge: said before the click, not only in the building's checks.
        const stuck = done?.blocked ? ['⚠ Nothing behind its first step to step on from (a wall, or the building’s edge): turn it (R) or start it a bay further in'] : [];
        const dir = done ? done.dir : this.stairDir;
        // What it brings above (owner, 2026-12-05 "Small landing"): a landing floor, or the storey already there.
        const above = !done ? [] : done.landing === 'new' ? [`A landing floor on ${levelName(level + rise)} (no walls or roof): draw the rest with Room or Floor`] : [`Arrives on ${levelName(level + rise)}’s floor (its stairwell opened)`];
        // (Free building) on open ground it stands on a small floor of its own.
        const alone = done?.free ? ['On open ground: it stands on a small floor of its own'] : [];
        return { key, label: STAIR_KIND_LABELS[t.stair].replace(/^An? /, '').replace(/^./, (c) => c.toUpperCase()), result, make, at: { bay }, lines: [`${dir ? `Climbs ${SIDE_NAMES[dir].toLowerCase()}` : 'Climbs'} to ${levelName(level + rise)}${rise > 1 ? ` (${rise} storeys, ${rise * 4} m: the floors it passes open over it)` : ''} · ${where}`, ...(stairOptionKinds(t.stair).turn ? [`Turns ${left ? 'left' : 'right'}`] : []), ...alone, ...above, ...stuck, ladder ? (this.drag ? `Release to build · drag up or down: 1 to ${LADDER_MAX_STOREYS} storeys` : `Click to build · press and drag up: through more storeys (to ${LADDER_MAX_STOREYS}) · R turns it`) : `Click to build · R turns it${stairOptionKinds(t.stair).turn ? ' · M turns it the other hand' : ''} · its look, treads and rails: the building’s card`] };
      }
      case 'deck': {
        // (v75) A deck: the bays' own floor raised to the card's height.
        const start = this.drag?.bay ?? bay;
        const rect: BayRect = { x0: start[0], y0: start[1], x1: bay[0], y1: bay[1] };
        const h = t.deck ?? BUILD_DECK_DEFAULT;
        const inPlace = this.app.inPlace ?? undefined;
        const key = `deck|${level}|${rect.x0},${rect.y0},${rect.x1},${rect.y1}|${h}|${this.app.history.revision}|${inPlace}`;
        const make = (d: MapDocument) => deckCommand(d, rect, level, h, lib, { inPlace });
        const result = this.cached(key, () => make(doc));
        const here = deckAt(doc, bay[0], bay[1], level, lib);
        const on = here && !here.steps ? [`A deck ${here.height} m up stands here: it takes this height`] : buildingAt(doc, bay[0], bay[1], level, lib) ? ['The floor under it stays'] : 'error' in result ? [] : [this.freeLine(key, [bay], level, 'On open ground: it stands by itself')];
        return { key, label: `Deck ${h} m`, result, make, at: { rect }, lines: [this.sizeAt(rect), `${h} m over ${levelName(level)}’s floor · on legs, railed where nobody passes`, ...on, this.drag ? 'Release to build' : 'Drag a rectangle (a click: one bay) · Shift+click takes a deck out'] };
      }
      case 'steps': {
        // (v75) Steps: up to the deck ahead (or 1.5 m), from the deck behind (or the floor); R turns them.
        const near = SIDES.filter((q) => {
          const d = deckAt(doc, bay[0] + SIDE_DIRS[q][0], bay[1] + SIDE_DIRS[q][1], level, lib);
          return !!d && !d.steps;
        });
        const dir: Side = this.stairDir ?? near[0] ?? 'N';
        const ahead = deckAt(doc, bay[0] + SIDE_DIRS[dir][0], bay[1] + SIDE_DIRS[dir][1], level, lib);
        const behind = deckAt(doc, bay[0] - SIDE_DIRS[dir][0], bay[1] - SIDE_DIRS[dir][1], level, lib);
        const low = behind && !behind.steps ? behind.height : 0;
        const to = ahead && !ahead.steps && ahead.height > low ? ahead.height : low ? Math.min(4, low + 2) : (ahead && !ahead.steps ? ahead.height : BUILD_DECK_DEFAULT);
        const from = low < to ? low : 0;
        const inPlace = this.app.inPlace ?? undefined;
        const key = `steps|${level}|${bay}|${dir}|${from}|${to}|${this.app.history.revision}|${inPlace}`;
        const make = (d: MapDocument) => stepsCommand(d, bay[0], bay[1], level, dir, to, from, lib, { inPlace });
        const result = this.cached(key, () => make(doc));
        const arrives = to === 4 ? `${levelName(level + 1)}’s floor` : ahead && !ahead.steps && ahead.height === to ? `the deck ${to} m up` : `${to} m up (no deck there yet: draw one with Deck)`;
        return { key, label: 'Steps', result, make, at: { bay }, lines: [`Climb ${SIDE_NAMES[dir].toLowerCase()} from ${from ? `the deck ${from} m up` : 'the floor'} to ${arrives} · ${where}`, 'Click to build · R turns them · Shift+click takes them out'] };
      }
      case 'seats': {
        // (v76) Seats: rows climbing 2 m across the bay, on from whatever stands behind them (a deck, or more rows).
        const dir: Side = this.stairDir ?? 'N';
        const behind = deckAt(doc, bay[0] - SIDE_DIRS[dir][0], bay[1] - SIDE_DIRS[dir][1], level, lib);
        const from = behind && (!behind.steps || behind.steps.dir === dir) && behind.height <= 2 ? behind.height : 0;
        const to = from + 2;
        const seats = t.seats ?? 'full';
        const inPlace = this.app.inPlace ?? undefined;
        const key = `seats|${level}|${bay}|${dir}|${from}|${seats}|${this.app.history.revision}|${inPlace}`;
        const make = (d: MapDocument) => stepsCommand(d, bay[0], bay[1], level, dir, to, from, lib, { inPlace, seats });
        const result = this.cached(key, () => make(doc));
        const passage = seats === 'passage_left' || seats === 'passage_right';
        const aisle = seats === 'full' ? 'no aisle' : passage ? `a passage 1.6 m wide on the ${seats === 'passage_left' ? 'left' : 'right'}, a stair beside it` : `an aisle stair on their ${seats}`;
        return { key, label: 'Seats', result, make, at: { bay }, lines: [`${passage ? 'A stair' : 'Four rows'} climbing ${SIDE_NAMES[dir].toLowerCase()} from ${from ? `${from} m up` : 'the floor'} to ${to === 4 ? `${levelName(level + 1)}’s floor` : `${to} m up`} · ${aisle} · ${where}`, 'Click to build · R turns them · Shift+click takes them out'] };
      }
      case 'hole': {
        // (v76) A hole in a floor: the 2 m quarter of the bay under the pointer.
        const [hx, hy] = [Math.floor(p.x / 2), Math.floor(p.z / 2)];
        const key = `hole|${level}|${hx},${hy}|${this.app.history.revision}`;
        const make = (d: MapDocument) => holeCommand(d, hx, hy, level, lib);
        const result = this.cached(key, () => make(doc));
        const q = floorQuarterAt(hx, hy).quarter;
        const corner = `${q[0] === 'N' ? 'north' : 'south'}-${q[1] === 'E' ? 'east' : 'west'}`;
        return { key, label: 'Floor hole', result, make, at: { bay }, lines: [`A 2 × 2 m hole in ${levelName(level)}’s floor: this bay’s ${corner} quarter · ${where}`, 'Click to cut · Shift+click makes the bay’s floor whole again'] };
      }
      case 'post': {
        // (v63) On the bay corner nearest the pointer; on open ground in the bay the pointer is in.
        const [X, Y] = mapBayCornerAt(p.x, p.z);
        const look = t.post ?? 'square';
        const inPlace = this.app.inPlace ?? undefined;
        const key = `post|${level}|${X},${Y}|${look}|${bay}|${this.app.history.revision}|${inPlace}`;
        const make = (d: MapDocument) => postCommand(d, X, Y, level, look, lib, { bay, inPlace });
        const result = this.cached(key, () => make(doc));
        const here = this.postHere(key, X, Y, level);
        const name = POST_LOOK_LABELS[look];
        const what = !here
          ? 'error' in result ? '' : this.freeLine(key, [bay], level, `${name} standing on open ground`)
          : here.joint
            ? here.look ? `Walls meet here: its post is a ${POST_LOOK_LABELS[here.look].toLowerCase()}${here.auto ? '' : ' (put by hand)'}` : 'Walls meet here: no post now'
            : here.look ? `A ${POST_LOOK_LABELS[here.look].toLowerCase()} stands here in ${here.name}` : `In ${here.name}: a ${name.toLowerCase()} standing on its own`;
        return { key, label: name, result, make, at: { corner: [X, Y], bay }, lines: [`Bay corner ${X}, ${Y} · ${levelName(level)}`, ...(what ? [what] : []), 'Click to put it · Shift+click takes a post out'] };
      }
      case 'erase': {
        if (this.eraseAs === 'stair' && t.stair === 'porch') {
          const at = ownEdge(doc, edge, level, lib);
          const key = `porchout|${level}|${at.bay}:${at.side}|${this.app.history.revision}`;
          const make = (d: MapDocument) => porchStepsOutCommand(d, at, lib);
          return { key, label: 'Erase: Porch steps', result: this.cached(key, () => make(doc)), make, at: { edge: at }, lines: ['Takes the steps out'] };
        }
        const target = this.eraseTarget(bay, e, this.eraseAs);
        const key = `erase|${level}|${JSON.stringify(target)}|${this.app.history.revision}`;
        const make = (d: MapDocument) => eraseCommand(d, target, level, lib);
        const only = (d: MapDocument, id: string) => eraseOnCopy(d, id, target, level, lib);
        const result = this.cached(key, () => make(doc));
        // (A bay with a stair on it: the click takes out the stair, and is named so.)
        const stair = target.kind === 'bay' && stairOn(doc, target.bay[0], target.bay[1], level, lib);
        const what = stair ? 'Stair' : partTargetName(target);
        const how = stair ? 'Click takes out the stair (its stairwell above is floored again)' : target.kind === 'floor' ? 'Click takes out the floor only (its walls and ceiling stay)' : target.kind === 'ceiling' ? 'Click takes out the ceiling only' : target.kind === 'post' ? 'Click takes the post out (where walls meet, that corner has none)' : target.kind === 'support' ? 'Click turns supports off for the bays this post carries (a post another bay still needs stays) · the bay’s card turns them on again' : 'Click takes it out (an outer wall is left open) · Shift+click with Floor or Ceiling: only that';
        return { key, label: `Erase: ${what}`, result, make, only, at: target.kind === 'edge' ? { edge: target.edge } : target.kind === 'post' || target.kind === 'support' ? { corner: target.corner, bay } : { bay: target.bay }, lines: [where, how] };
      }
    }
  }

  /** The building a room drawn on `rect` lies inside (its name), kept with the command's key. */
  private insideMemo: { key: string; name: string | null } | null = null;
  private insideFor(key: string, rect: BayRect, level: number): string | null {
    if (this.insideMemo?.key !== key) this.insideMemo = { key, name: roomInside(this.app.doc, rect, level, this.app.placeLib)?.def.displayName ?? null };
    return this.insideMemo.name;
  }

  /** The buildings a room or floor drawn on `rect` joins (kept with the command's key). */
  private joinsMemo: { key: string; joins: ReturnType<typeof buildingsToJoin> } | null = null;
  private joinsFor(key: string, rect: BayRect, level: number): ReturnType<typeof buildingsToJoin> {
    if (this.joinsMemo?.key !== key) {
      const bays: [number, number][] = [];
      for (let y = Math.min(rect.y0, rect.y1); y <= Math.max(rect.y0, rect.y1); y++) for (let x = Math.min(rect.x0, rect.x1); x <= Math.max(rect.x0, rect.x1); x++) bays.push([x, y]);
      this.joinsMemo = { key, joins: buildingsToJoin(this.app.doc, bays, level, this.app.placeLib, new Set(), this.app.inPlace ?? undefined) };
    }
    return this.joinsMemo.joins;
  }

  /** The structure copies and mirrored buildings a room drawn on `rect` touches and stays beside (question 5a), kept with the command's key. */
  private besideMemo: { key: string; joins: ReturnType<typeof buildingsToJoin> } | null = null;
  private besideFor(key: string, rect: BayRect, level: number): ReturnType<typeof buildingsToJoin> {
    if (this.besideMemo?.key !== key) {
      const bays: [number, number][] = [];
      for (let y = Math.min(rect.y0, rect.y1); y <= Math.max(rect.y0, rect.y1); y++) for (let x = Math.min(rect.x0, rect.x1); x <= Math.max(rect.x0, rect.x1); x++) bays.push([x, y]);
      this.besideMemo = { key, joins: buildingsToJoin(this.app.doc, bays, level, this.app.placeLib, new Set(), this.app.inPlace ?? undefined, true) };
    }
    return this.besideMemo.joins;
  }

  /** (v63) The joint or post at a map corner (kept with the command's key). */
  private postMemo: { key: string; here: { look: string | null; auto: boolean; joint: boolean; name: string } | null } | null = null;
  private postHere(key: string, X: number, Y: number, level: number): { look: keyof typeof POST_LOOK_LABELS | null; auto: boolean; joint: boolean; name: string } | null {
    if (this.postMemo?.key !== key) {
      const hit = postAt(this.app.doc, X, Y, level, this.app.placeLib);
      this.postMemo = { key, here: hit ? { look: hit.look, auto: hit.auto, joint: hit.joint, name: hit.b.def.displayName } : null };
    }
    return this.postMemo.here as ReturnType<BuildTool['postHere']>;
  }

  /** Whether a bay edge is on a building on a level (either bay of it is one of the building's). */
  private onBuilding(e: MapEdge, level: number): boolean {
    const doc = this.app.doc;
    const lib = this.app.placeLib;
    const [dx, dy] = e.side === 'N' ? [0, 1] : e.side === 'S' ? [0, -1] : e.side === 'E' ? [1, 0] : [-1, 0];
    return !!buildingAt(doc, e.bay[0], e.bay[1], level, lib) || !!buildingAt(doc, e.bay[0] + dx, e.bay[1] + dy, level, lib);
  }

  /** (Free building) the hover line for a part on open ground: what it joins, or that it stands on its own. */
  private freeMemo: { key: string; line: string } | null = null;
  private freeLine(key: string, bays: readonly (readonly [number, number])[], level: number, what: string): string {
    if (this.freeMemo?.key !== key) {
      const joins = buildingsToJoin(this.app.doc, bays, level, this.app.placeLib, new Set(), this.app.inPlace ?? undefined);
      this.freeMemo = { key, line: `${what} · ${joins.length ? `joins ${joins[0]!.b.def.displayName}${joins.length > 1 ? ` and ${joins.length - 1} more` : ''}` : 'a small structure of its own'}` };
    }
    return this.freeMemo.line;
  }

  /** What Erase acts on: a wall within a metre of the pointer, else the stair or bay under it; with Shift on a part, that part. */
  private eraseTarget(bay: [number, number], e: ReturnType<typeof mapBayEdgeAt>, as: BuildPart | null = null): EraseTarget {
    if (as === 'floor') return { kind: 'floor', bay };
    if (as === 'deck' || as === 'steps' || as === 'seats') return { kind: 'deck', bay };
    if (as === 'hole') return { kind: 'hole', bay };
    if (as === 'ceiling' || as === 'roof') return { kind: 'ceiling', bay };
    if (as === 'wall' || as === 'opening') return { kind: 'edge', edge: { bay: e.bay, side: e.side } };
    const p = this.point()!;
    if (as === 'post') return { kind: 'post', corner: mapBayCornerAt(p.x, p.z) };
    // (v70) A support post under a floor that hangs over this level: within a step of its corner, where no post of
    // this level's own stands.
    const [cx, cy] = mapBayCornerAt(p.x, p.z);
    if (Math.hypot(p.x - (cx - 1) * BAY, p.z - (cy - 1) * BAY) < 1 && !postAt(this.app.doc, cx, cy, this.app.level, this.app.placeLib) && supportAt(this.app.doc, cx, cy, this.app.level, this.app.placeLib)) return { kind: 'support', corner: [cx, cy] };
    // (The same rule as Alt-click with Select, editor/partPick.ts: a post near a corner, a wall near an edge, else the bay.)
    return buildingPartAt(this.app.doc, p.x, p.z, this.app.level, this.app.placeLib, { inner: 'bay', anyEdge: true });
  }

  /** The ghost: the changed building as it would be (green), or the bay or edge refused or erased (red). */
  private showGhost(): void {
    const a = this.action;
    const marks = this.app.view.levelMarks;
    if (!a || !this.tool) {
      // (Select) A part of a building picked with Alt-click: marked red, as Erase marks what it takes out, and outlined
      // on its level (dashed where hidden) as the level view outlines a Build tool part.
      const pick = this.app.partPick;
      if (pick) {
        const t = pick.target;
        const at: BuildAction['at'] = t.kind === 'edge' ? { edge: t.edge } : t.kind === 'post' || t.kind === 'support' ? { corner: t.corner } : { bay: t.bay };
        const key = `part|${JSON.stringify(pick)}`;
        const h = this.app.doc.classicStructure.levelHeight;
        marks.setPreview(key, previewOutline(at), (pick.level + (t.kind === 'ceiling' ? 1 : 0)) * h, false, this.app.view.ground ?? null);
        return this.app.view.setBuildGhost(key, () => markBoxes(at, pick.level, t.kind === 'ceiling'), false, true);
      }
      // (Select) Floors a selection box took from a building partly in it: each marked the same way.
      const boxed = this.app.boxParts;
      if (boxed.length) {
        const key = `box|${JSON.stringify(boxed)}`;
        const bays = boxed.flatMap((p) => (p.target.kind === 'floor' ? [p.target.bay] : []));
        const level = boxed[0]!.level;
        marks.setPreview(key, bays.flatMap((bay) => previewOutline({ bay })), level * this.app.doc.classicStructure.levelHeight, false, this.app.view.ground ?? null);
        return this.app.view.setBuildGhost(key, () => bays.flatMap((bay) => markBoxes({ bay }, level)), false, true);
      }
      marks.setPreview(null, [], 0, true, null);
      return this.app.view.setBuildGhost(null, () => [], true);
    }
    // (A note, nothing to do: the rectangle marked as for a part that goes, not in red.)
    const note = isBuildNote(a.result);
    const ok = (note || !('error' in a.result)) && this.tool.part !== 'erase';
    const level = this.app.level;
    this.app.view.setBuildGhost(a.key + ok, () => (ok && !note ? this.previewBoxes(a) : markBoxes(a.at, level)), ok);
    // The level view (docs/STRUCTURE_DESIGNER.md section 17): its outline on the active floor, hidden parts dashed, and
    // a drop line to the ground from an upper level.
    marks.setPreview(`${a.key}|${ok}`, previewOutline(a.at), level * this.app.doc.classicStructure.levelHeight, ok, this.app.view.ground ?? null);
  }

  /** What the action adds, as played, worked out once for it: its ghost, and the spawn points it would shut in. */
  private addedMemo: { key: string; ghost: WorldBox[]; shut: string[] } | null = null;
  private added(a: BuildAction): { ghost: WorldBox[]; shut: string[] } {
    if ('error' in a.result) return { ghost: [], shut: [] };
    if (this.addedMemo?.key === a.key) return this.addedMemo;
    const doc = this.app.doc;
    const after = applyCommand(doc, a.result.command);
    const made = (a.result as { placement: string }).placement;
    if (!after.setPieces?.some((s) => s.id === made)) {
      this.addedMemo = { key: a.key, ghost: [], shut: [] };
      return this.addedMemo;
    }
    // The one building, alone, as played: its parts' boxes, a little above where they go so they show over the map's.
    // (A section with the rest of its building round it, which says what stands at the cuts and under what hangs.)
    const boxesOf = (d: MapDocument, ids: ReadonlySet<string>, round: ReadonlySet<string> = ids) => {
      const single: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, entities: [], setPieces: (d.setPieces ?? []).filter((s) => round.has(s.id)), terrain: null };
      const played = expandSetPieces(single, this.app.placeLib).map;
      const own = [...ids].map((id) => `sp_${id}_`);
      const map = round === ids ? played : { ...played, entities: played.entities.filter((e) => own.some((o) => e.id.startsWith(o))) };
      return buildMapGeometry(map).filter((b) => b.sourceId?.startsWith('sp_') && b.kind !== 'barrier' && (round === ids || own.some((o) => b.sourceId!.startsWith(o))));
    };
    // (Of a building in sections, the ones the click makes again.)
    const mine = sectionsWith(after, made, this.app.placeLib);
    const was = new Map((doc.setPieces ?? []).map((s) => [s.id, s] as const));
    const defs = new Map((doc.setPieceDefs ?? []).map((d) => [d.id, d] as const));
    const defsAfter = new Map((after.setPieceDefs ?? []).map((d) => [d.id, d] as const));
    const again = new Set(mine.length < 2 ? mine : after.setPieces.filter((s) => mine.includes(s.id) && (was.get(s.id) !== s || defs.get(s.piece) !== defsAfter.get(s.piece))).map((s) => s.id));
    const parted = mine.length > 1;
    const now = boxesOf(after, again, parted ? new Set(mine) : again);
    // Only what the click changes: a wall the map already draws there isn't drawn again over it (the buildings the
    // command touches, as they stand now; a merge takes in the others).
    const touched = new Set([...commandPlacements(a.result.command), ...(parted ? again : [])]);
    const key = (b: WorldBox) => `${b.min.map((v) => v.toFixed(2))}|${b.max.map((v) => v.toFixed(2))}`;
    const there = new Set(boxesOf(doc, touched, parted ? new Set([...touched].flatMap((id) => (was.has(id) ? sectionsWith(doc, id, this.app.placeLib) : []))) : touched).map(key));
    const added = now.filter((b) => !there.has(key(b)));
    // A Wall's ghost is the wall alone (and its posts), on its edges: not the building's parts it redraws elsewhere.
    const ghost = this.tool?.part === 'wall' && a.at.edges?.length ? wallGhostBoxes(added, a.at.edges, this.app.level, doc.classicStructure.levelHeight) : added;
    // A spawn point the new walls, posts or steps would stand in (said before the click, and after it: commit).
    const shut = spawnsShutIn(doc, added);
    this.addedMemo = { key: a.key, ghost, shut };
    return this.addedMemo;
  }

  private previewBoxes(a: BuildAction): WorldBox[] {
    return this.added(a).ghost;
  }

  /** The spawn points the action would shut inside what it builds: how many, and their outliner names ("Spawn 1 and Spawn 2"). */
  private shutIn(a: BuildAction): { n: number; names: string } {
    // (Erase adds nothing; a refusal builds nothing.)
    const ids = 'error' in a.result || this.tool?.part === 'erase' ? [] : this.added(a).shut;
    return { n: ids.length, names: shortList(ids.map((id) => this.app.checks.nameOf(id))) };
  }

  /** A rectangle's size in bays and metres and its bays by name ("4 × 3 bays · 16 × 12 m · C4 to E7"). */
  private sizeAt(rect: { x0: number; y0: number; x1: number; y1: number }): string {
    const names = bayRangeName(this.app.doc, rect.x0, rect.y0, rect.x1, rect.y1);
    return `${rectSize(rect)}${names ? ` · ${names}` : ''}`;
  }

  /** The hover card's lines. */
  card(): { title: string; lines: string[]; bad: string | null; warn?: string; tone: string } | null {
    const a = this.action;
    if (!a) return null;
    // A note (nothing to do here, not a refusal): an ℹ line in the card's own tone, not in red.
    if (isBuildNote(a.result) && 'error' in a.result) return { title: a.label, lines: [...a.lines.slice(0, -1), `ℹ ${a.result.error}`], bad: null, tone: 'place' };
    const bad = 'error' in a.result ? a.result.error : null;
    // A spawn point in what it builds: said in amber before the click (it still builds: the spawn can be moved after).
    const shut = this.shutIn(a);
    // Refused, it doesn't ask for the click (or the letting go) that would build nothing; how to turn the part stays.
    const lines = bad ? a.lines.map((l) => l.replace(/^(Release|Click) to build( · )?/, '')).filter(Boolean) : a.lines;
    return { title: a.label, lines, bad, ...(shut.n ? { warn: `${shut.names} would be inside it: whoever spawns there can’t move` } : {}), tone: bad ? 'bad' : this.tool?.part === 'erase' ? 'erase' : 'place' };
  }

  /** A press on the view with the Build tool: Room, Floor and Wall start a drag; the others act at once. */
  pointerDown(shift: boolean): void {
    const t = this.tool;
    const p = this.point();
    if (!t || !p) return;
    if (shift) {
      // Shift: Erase what this part puts down, under the pointer.
      const prev = t.part;
      this.eraseAs = prev;
      this.app.tool = { ...t, part: 'erase' };
      this.update();
      this.commit();
      this.eraseAs = null;
      this.app.tool = { ...t, part: prev };
      this.update();
      return;
    }
    if (t.part === 'room' || t.part === 'floor' || t.part === 'wall' || t.part === 'ceiling' || t.part === 'roof' || t.part === 'deck') {
      const e = mapBayEdgeAt(p.x, p.z);
      this.drag = { bay: mapBayAt(p.x, p.z), edge: { bay: e.bay, side: e.side }, level: this.app.level };
      this.update();
      return;
    }
    // (A ladder: pressed, then dragged up through more storeys; a plain click is the one-storey ladder.)
    if (t.part === 'stair' && t.stair === 'ladder') {
      const e = mapBayEdgeAt(p.x, p.z);
      this.drag = { bay: mapBayAt(p.x, p.z), edge: { bay: e.bay, side: e.side }, level: this.app.level, ladderY: this.app.pointerAt?.y };
      this.update();
      return;
    }
    this.commit();
  }

  pointerUp(): void {
    if (!this.drag) return;
    this.update();
    this.commit();
    this.drag = null;
    this.update();
  }

  /** Esc mid-drag: the drag is dropped. */
  cancel(): boolean {
    if (!this.drag) return false;
    this.drag = null;
    this.update();
    return true;
  }

  private commit(): void {
    const a = this.action;
    if (!a) return;
    // A note (a Room inside a building where the floor is all there): the click does nothing, no undo step.
    if (isBuildNote(a.result)) return;
    // (Worked out before the edit: afterwards the map already has what the action adds.)
    const shut = this.shutIn(a);
    const { doc } = this.app;
    const { copy, only } = a;
    const change: CopyChange = {
      label: a.label,
      all: (d) => (d === doc ? (copy?.all ?? a.result) : a.make(d)),
      ...(copy && only ? { one: (d) => copy.one ?? only(d, copy.id) } : {}),
      ...(a.at.edge ? { wall: { edges: a.at.edges ?? [a.at.edge], level: this.app.level } } : {}),
      done: () => {
        // A spawn point now stands in what was built (the house walkthrough: nothing said so until Validation did).
        if (shut.n) this.app.toast(`${shut.names} ${shut.n > 1 ? 'are' : 'is'} now inside something solid: whoever spawns there can’t move. Move ${shut.n > 1 ? 'them' : 'it'}, or undo (Ctrl+Z)`, true);
        // The new building selected? No: the Build tool stays in hand, the next part goes on.
        this.app.hover.updateHover();
      },
    };
    this.app.copyScope.change(copy?.id, change);
  }

  /** (v67) M with an L, U or spiral stair in hand: the other hand. False when no such stair is in hand (M mirrors the selection). */
  mirror(): boolean {
    const t = this.tool;
    if (!t || t.part !== 'stair' || t.stair === 'roof' || t.stair === 'porch' || !stairOptionKinds(t.stair).turn) return false;
    this.stairLeft = !this.stairLeft;
    this.app.toast(`Stair turns ${this.stairLeft ? 'left' : 'right'}`);
    this.update();
    this.app.hover.updateHover();
    return true;
  }

  /** R with a stair in hand: the next way round. */
  turn(): void {
    const t = this.tool;
    if (!t || (t.part !== 'stair' && t.part !== 'steps' && t.part !== 'seats')) return;
    if (t.part === 'steps' || t.part === 'seats') {
      this.stairDir = SIDES[(SIDES.indexOf(this.stairDir ?? 'N') + 1) % 4]!;
      this.app.toast(`${t.part === 'seats' ? 'Seats' : 'Steps'} climb ${SIDE_NAMES[this.stairDir].toLowerCase()}`);
      this.update();
      this.app.hover.updateHover();
      return;
    }
    // (Porch steps climb to their door: nothing to turn.)
    if (t.stair === 'porch') return;
    const r = this.action?.result;
    const now: Side = this.stairDir ?? (r && !('error' in r) ? (r as unknown as { dir: Side }).dir : 'N');
    this.stairDir = SIDES[(SIDES.indexOf(now) + 1) % 4]!;
    this.app.toast(`Stair climbs ${SIDE_NAMES[this.stairDir].toLowerCase()}`);
    this.update();
    this.app.hover.updateHover();
  }

  /** A building under the pointer on this level (the inspector and hover card name it). */
  buildingHere(): string | null {
    const p = this.point();
    if (!p) return null;
    const [bx, by] = mapBayAt(p.x, p.z);
    const hit = buildingAt(this.app.doc, bx, by, this.app.level, this.app.placeLib);
    if (!hit) return null;
    const s = buildingSize(hit.b.def.building);
    return `${hit.b.def.displayName} · ${s.width} × ${s.depth} bays · ${s.storeys} storey${s.storeys === 1 ? '' : 's'}`;
  }
}

/** The bay edges along a straight drag from one edge to another (along its line: east-west for N/S sides, else north-south). */
export function wallRun(from: MapEdge, to: MapEdge): MapEdge[] {
  const horizontal = from.side === 'N' || from.side === 'S';
  const out: MapEdge[] = [];
  if (horizontal) {
    const [a, b] = [Math.min(from.bay[0], to.bay[0]), Math.max(from.bay[0], to.bay[0])];
    for (let x = a; x <= b; x++) out.push({ bay: [x, from.bay[1]], side: from.side });
  } else {
    const [a, b] = [Math.min(from.bay[1], to.bay[1]), Math.max(from.bay[1], to.bay[1])];
    for (let y = a; y <= b; y++) out.push({ bay: [from.bay[0], y], side: from.side });
  }
  return out;
}

/** A red box marking a bay, an edge or a rectangle of bays on a level (a refusal or an erase); `top`: at the storey's top (a ceiling). */
export function markBoxes(at: BuildAction['at'], level: number, top = false): WorldBox[] {
  const y = level * 4 + (top ? 4 - 0.2 : 0);
  const out: WorldBox[] = [];
  const bayBox = (bx: number, by: number, x0: number, x1: number, z0: number, z1: number, h: number) =>
    out.push({ min: [x0, y + 0.02, z0], max: [x1, y + h, z1], kind: 'floor', sourceId: 'buildGhost' } as WorldBox);
  if (at.corner) {
    // (v63) A post's corner: a post-sized mark there.
    const [px, pz] = [(at.corner[0] - 1) * BAY, (at.corner[1] - 1) * BAY];
    bayBox(0, 0, px - 0.35, px + 0.35, pz - 0.35, pz + 0.35, 3.5);
  } else if (at.rect) {
    const r = at.rect;
    const [x0, x1] = [Math.min(r.x0, r.x1), Math.max(r.x0, r.x1)];
    const [y0, y1] = [Math.min(r.y0, r.y1), Math.max(r.y0, r.y1)];
    bayBox(0, 0, (x0 - 1) * BAY, x1 * BAY, (y0 - 1) * BAY, y1 * BAY, 0.15);
  } else if (at.edge) {
    const { bay, side } = at.edge;
    const [cx, cz] = [bay[0] * BAY - BAY / 2, bay[1] * BAY - BAY / 2];
    const h = BAY / 2;
    if (side === 'N') bayBox(0, 0, cx - h, cx + h, cz + h - 0.3, cz + h + 0.05, 3.5);
    else if (side === 'S') bayBox(0, 0, cx - h, cx + h, cz - h - 0.05, cz - h + 0.3, 3.5);
    else if (side === 'E') bayBox(0, 0, cx + h - 0.3, cx + h + 0.05, cz - h, cz + h, 3.5);
    else bayBox(0, 0, cx - h - 0.05, cx - h + 0.3, cz - h, cz + h, 3.5);
  } else if (at.bay) {
    const [bx, by] = at.bay;
    bayBox(bx, by, (bx - 1) * BAY, bx * BAY, (by - 1) * BAY, by * BAY, 0.15);
  }
  return out;
}

/** The set piece placements a command changes or removes (their ids). */
function commandPlacements(c: EditCommand): string[] {
  if (c.kind === 'batch') return c.commands.flatMap(commandPlacements);
  if (c.kind === 'updateSetPieces') return c.before.map((p) => p.id);
  if (c.kind === 'removeSetPieces') return c.setPieces.map((p) => p.id);
  return [];
}
