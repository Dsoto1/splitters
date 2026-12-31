import {
  DOOR_WORDS,
  buildingDoorTargets,
  BAY,
  BUILD_OPENINGS,
  DOOR_STYLE_LABELS,
  EDGE_STYLES,
  EDGE_STYLE_LABELS,
  GLASS_EDGES,
  GLASS_KINDS,
  GLASS_KIND_LABELS,
  WALL_CARD_OPENINGS,
  applyCommand,
  coreCatalog,
  doorCommand,
  doorHeight,
  doorOpener,
  doorwayOf,
  doorWidth,
  edgeChoiceAt,
  edgeGlassAt,
  edgeStyleAt,
  entityLabel,
  fitDoor,
  isRoomDoor,
  levelName,
  mirroredWords,
  newScenarioEntity,
  oneSize,
  onlyThisCopy,
  openerFields,
  openerLogicCommand,
  openingCommand,
  OPENING_BITS,
  ownEdge,
  ROOM_LEAF,
  routesKnowDoor,
  bayName,
  sideWords,
  sizedToWall,
  styleFits,
  tileSideDoor,
  tileSideMiddle,
  tileSideStyle,
  TILE_DOORWAYS,
  wallAt,
  wallCommand,
  type BuildingDoor,
  type BuildingEdgeStyle,
  type DoorOpener,
  type DoorStyle,
  type DoorwayStyle,
  type EdgeStyle,
  type EdgeTarget,
  type EditCommand,
  type GlassKind,
  type MapDocument,
  type MapEdge,
  type MapEntity,
} from '@tiletrigger/shared';
import { keyFor } from '../game/keyBindings.ts';
import type { CopyControl } from './copyScope.ts';
import type { EditorApp } from './editorApp.ts';
import { doorKinds, kindChosen, kindShown, doorPartsRows, doorPictures, partsKept } from './doorCard.ts';
import { button, row, small, text } from './editorDom.ts';
import { openingRepeatRow } from './repeatRows.ts';

/**
 * The wall picked with Select (MapMaker 2c, "Openings on the wall": docs/MAPMAKER_SHELL.md "MapMaker 2c"): a building's
 * bay edge (its placement, the map level and the map edge clicked) or a tile's cell side. The selection's card shows it
 * first while the building or tile it is on is what is selected.
 */
export type WallPick = { kind: 'building'; placement: string; level: number; edge: MapEdge } | { kind: 'tile'; tile: string; target: EdgeTarget };

type Door = Extract<MapEntity, { kind: 'door' }>;

/** What a wall is as cover, in a word or two (the review's "as cover: full, bullets stop"). */
function coverWords(style: string): string {
  if (style === 'none' || style === 'open') return 'none: open';
  if (style === 'wall' || style === 'high' || style === 'tower') return 'full: bullets stop';
  if (style === 'half' || style === 'railing' || style === 'fence') return 'half: crouch behind it';
  if (GLASS_EDGES.has(style as never) || style === 'embrasure' || style === 'bars' || style === 'shutter') return 'full, with a window to shoot through';
  return 'none in the opening: a way through';
}

/** A map edge's two ends (metres, x z x z) on the ground plane: for its mark in the view. */
export function mapEdgeSegment(e: MapEdge): [number, number, number, number] {
  const [bx, by] = e.bay;
  const [x0, x1, z0, z1] = [(bx - 1) * BAY, bx * BAY, (by - 1) * BAY, by * BAY];
  if (e.side === 'N') return [x0, z1, x1, z1];
  if (e.side === 'S') return [x0, z0, x1, z0];
  if (e.side === 'E') return [x1, z0, x1, z1];
  return [x0, z0, x0, z1];
}

/** A tile side's two ends (metres). */
function tileSideSegment(doc: MapDocument, t: EdgeTarget): [number, number, number, number] {
  const m = tileSideMiddle(doc, t);
  const h = doc.classicStructure.cellSize / 2;
  return t.side === 'N' || t.side === 'S' ? [m.x - h, m.z, m.x + h, m.z] : [m.x, m.z - h, m.x, m.z + h];
}

/** The middle of a map edge (metres), a little inside its bay: for the bay name the card gives it. */
function edgeMiddle(e: MapEdge): [number, number] {
  const [ax, az, bx, bz] = mapEdgeSegment(e);
  const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
  const [cx, cz] = [e.bay[0] * BAY - BAY / 2, e.bay[1] * BAY - BAY / 2];
  return [mx + (cx - mx) * 0.2, mz + (cz - mz) * 0.2];
}

/** The picked wall's mark on the level (the Build tool's preview outline, steady: nothing blinks). */
export function markWallPick(app: EditorApp, pick: WallPick | null): void {
  const marks = app.view.levelMarks;
  if (!pick) {
    if (marks.previewKey?.startsWith('wall|')) marks.setPreview(null, [], 0, true, null);
    return;
  }
  const doc = app.doc;
  if (pick.kind === 'building') {
    const w = wallAt(doc, pick.edge, pick.level, app.placeLib);
    const segs = w ? [mapEdgeSegment(w.edge), ...(w.span ? [mapEdgeSegment(w.span)] : [])] : [mapEdgeSegment(pick.edge)];
    marks.setPreview(`wall|${pick.placement}|${pick.level}|${segs.flat().join(',')}`, segs, pick.level * doc.classicStructure.levelHeight, true, null);
  } else {
    const seg = tileSideSegment(doc, pick.target);
    marks.setPreview(`wall|${pick.tile}|${seg.join(',')}|${pick.target.cell[2]}`, [seg], pick.target.cell[2] * doc.classicStructure.levelHeight, true, null);
  }
}

/** Whether the pick is on what is selected (the one building or tile). */
export function pickMatches(app: EditorApp, pick: WallPick | null): pick is WallPick {
  if (!pick) return false;
  const { tiles, entities } = app.selection;
  const pieces = app.selPieces();
  if (pick.kind === 'building') return pieces.length === 1 && pieces[0] === pick.placement && !tiles.length && !entities.length;
  return tiles.length === 1 && tiles[0] === pick.tile && !entities.length && !pieces.length;
}

/**
 * The copy a change to a wall is for: `mine`, the one picked, also where the wall one sees there is drawn by another copy of
 * the same structure standing against it; a building of another kind there has its own.
 */
export function copyOfWall(app: EditorApp, wall: { placement: string }, mine: string): string {
  return app.placementOf(wall.placement)?.piece === app.placementOf(mine)?.piece ? mine : wall.placement;
}

/** A door's two sizes, the Doorway's and the Room doorway's (the Arched door and those made of parts have one: greyed). */
export function sizeRow(door: Pick<Door, 'style' | 'size'>, id: string, set: (size: 'room' | undefined) => void): HTMLElement {
  const sel = document.createElement('select');
  sel.id = id;
  if (oneSize(door.style)) {
    sel.append(new Option(`${doorWidth(door)} × ${doorHeight(door)} m`));
    sel.disabled = true;
    sel.title = `The ${DOOR_STYLE_LABELS[door.style!]} has one size, its doorway’s`;
    return row('Size', sel);
  }
  sel.append(new Option('3 × 3 m', ''), new Option('Room door, 2 × 2.6 m', 'room'));
  sel.value = isRoomDoor(door) ? 'room' : '';
  sel.addEventListener('change', () => set(sel.value === 'room' ? 'room' : undefined));
  return row('Size', sel);
}

/** For a locked door past those the bots' routes tell apart: said on its card (routesKnowDoor). */
export function botsMiss(app: EditorApp, id: string): HTMLElement[] {
  if (routesKnowDoor(app.viewDoc, id)) return [];
  const line = document.createElement('div');
  line.className = 'ed-note warn ed-door-bots';
  line.textContent = `Bots keep out of the first ${OPENING_BITS} doors of a map while they are locked. This one is past those: they may walk up to it as if it were open.`;
  return [line];
}

/** The "Opened by" choices: walking up, pressing the Use key, locked (a rule opens it), and each button on the map. */
function openerSelect(doc: MapDocument, now: DoorOpener, onChange: (o: DoorOpener, from: CopyControl) => void): HTMLSelectElement {
  const sel = document.createElement('select');
  sel.id = 'ed-wall-door-opens';
  sel.append(new Option('Walking up to it', 'near'), new Option(`Pressing ${keyFor('use')}`, 'press'), new Option('Locked (a rule opens it)', 'locked'));
  for (const b of doc.entities) if (b.kind === 'button') sel.append(new Option(`A button: ${entityLabel(doc, b)}`, `button:${b.id}`));
  sel.value = now.kind === 'button' ? `button:${now.button}` : now.kind;
  if (!sel.value) sel.value = 'locked';
  const from: CopyControl = { el: sel, was: sel.value };
  sel.title = 'What opens it. A button: the card writes the rule (when the button is pressed, the door opens or closes) and locks the door so only that rule opens it';
  sel.addEventListener('change', () => {
    const v = sel.value;
    onChange(v.startsWith('button:') ? { kind: 'button', button: v.slice(7) } : ({ kind: v } as DoorOpener), from);
  });
  return sel;
}

/** The section heading and the wall's place in words. */
function head(where: string, cover: string): HTMLElement[] {
  const h = document.createElement('h3');
  h.id = 'ed-wall-card';
  h.textContent = 'Wall';
  const w = text(where);
  w.id = 'ed-wall-where';
  const c = text(cover);
  c.id = 'ed-wall-cover';
  return [h, w, row('As cover', c)];
}

/** The quick buttons: an opening at the place clicked. */
function quickRow(onPick: (o: (typeof WALL_CARD_OPENINGS)[number]) => void): HTMLElement {
  const box = document.createElement('div');
  box.className = 'buttons ed-wall-quick';
  box.id = 'ed-wall-quick';
  for (const o of WALL_CARD_OPENINGS) {
    const b = button(o.label, () => onPick(o));
    b.dataset.opening = o.id;
    b.title = o.id === 'gap' ? 'Take the wall out here (an outer wall is left open)' : `Put a ${o.label.toLowerCase()} here`;
    box.append(b);
  }
  return box;
}

/**
 * The wall's card (MapMaker 2c): the picked wall's place, what it is as cover, what it is built as (its opening), the
 * quick buttons (Door, Double door, Window, Arch, Firing slit, Gap) and, in a doorway, its door: kind, what opens it and
 * whether it starts open. Every change is one undo step made with the commands the Build tool and the Walls tool used.
 */
export function wallCardSection(app: EditorApp, pick: WallPick): HTMLElement | null {
  const box = document.createElement('div');
  box.className = 'ed-wall-card';
  if (pick.kind === 'building') {
    if (!buildingCard(app, box, pick)) return null;
  } else if (!tileCard(app, box, pick)) return null;
  return box;
}

/** A mirrored building's wall: its place, its cover and what it is built as, and why nothing here changes it (the bay inspector says the same of its bays). */
function mirroredCard(app: EditorApp, box: HTMLElement, pick: Extract<WallPick, { kind: 'building' }>): boolean {
  const p = app.placementOf(pick.placement);
  const style = p?.mirror ? edgeStyleAt(app.doc, pick.edge, pick.level, app.placeLib) : null;
  if (!p || !style) return false;
  const name = app.pieceDef(p.piece)?.displayName ?? p.piece;
  const [mx, mz] = edgeMiddle(pick.edge);
  const why = small(`${mirroredWords(app.doc, name).replace('the', 'The')}.`);
  why.id = 'ed-wall-mirrored';
  const where = `${sideWords(app.doc, mx, mz, pick.edge.side)} · ${levelName(pick.level)} · ${name}`;
  box.append(...head(where, coverWords(style)), row('Built as', text(style === 'wall' ? 'Wall' : (EDGE_STYLE_LABELS[style as EdgeStyle] ?? style))), why);
  return true;
}

function buildingCard(app: EditorApp, box: HTMLElement, pick: Extract<WallPick, { kind: 'building' }>): boolean {
  const doc = app.doc;
  const lib = app.placeLib;
  const w = wallAt(doc, pick.edge, pick.level, lib);
  if (!w) return mirroredCard(app, box, pick);
  const [mx, mz] = edgeMiddle(w.edge);
  const copy = copyOfWall(app, w, pick.placement);
  const says = app.copyScope.says(copy);
  const copies = says ? ` · ${says}` : '';
  // (Named from the building's own bay: its south wall is the south side of its bay, not the north side of the bay outside.)
  const own = ownEdge(doc, w.edge, pick.level, lib);
  const side = `${{ N: 'north', E: 'east', S: 'south', W: 'west' }[own.side]} side of ${bayName(doc, own.bay[0], own.bay[1]) ?? sideWords(doc, mx, mz, w.edge.side).replace(/^\w+ side of /, '')}`;
  box.append(...head(`${side}${w.span ? ' (on the bay corner, two bays)' : ''} · ${levelName(pick.level)} · ${w.building}${copies}`, coverWords(w.style)));
  // (MapMaker 2d) Its fight line: the longest line of sight from the bays either side of it.
  {
    const [ax, az, bx, bz] = mapEdgeSegment(w.edge);
    box.append(app.fights.wallRow((ax + bx) / 2, (az + bz) / 2, w.edge.side, pick.level));
  }
  // What it is built as: the bay inspector's choices for one side.
  const sel = document.createElement('select');
  sel.id = 'ed-wall-style';
  sel.append(new Option('Wall', 'wall'), new Option(w.outline ? 'Left open' : 'No wall', 'none'));
  for (const style of BUILD_OPENINGS) {
    if (style === 'open') continue;
    const o = new Option(EDGE_STYLE_LABELS[style], style);
    o.disabled = !w.corner && !styleFits(style, BAY / 2) && !styleFits(style, BAY);
    sel.append(o);
  }
  sel.value = w.style;
  sel.addEventListener('change', () => setStyle(sel.value as BuildingEdgeStyle | 'none', sel.selectedOptions[0]?.text ?? sel.value));
  const wall = { edges: [w.edge], level: pick.level };
  const setStyle = (v: BuildingEdgeStyle | 'none' | 'open', label: string) => {
    const make = (d: MapDocument) => {
      if (v === 'wall' || v === 'none' || (v === 'open' && !w.outline)) return wallCommand(d, [w.edge], pick.level, v === 'wall' ? 'wall' : 'none', lib);
      // Too wide for one bay: on the bay corner (two bays), as the Build tool's Opening near a corner.
      return openingCommand(d, w.edge, pick.level, v, w.corner || (v !== 'open' && !styleFits(v, BAY / 2)), lib);
    };
    app.copyScope.change(copy, { label: `Wall: ${label}`, all: make, one: (d) => onlyThisCopy(d, copy, make, lib, wall), wall }, { el: sel, was: w.style });
  };
  box.append(row('Built as', sel), quickRow((o) => setStyle(o.style, o.label)));
  const again = openingRepeatRow(app, w.edge, pick.level, w.style, copy);
  if (again) box.append(again);
  const roomy = w.style === 'door_room';
  if (roomy || w.style === 'door' || w.style === 'door_arched' || w.style === 'door_gothic' || w.style === 'door_round') {
    const d = w.door ?? {};
    const sub = document.createElement('h4');
    sub.textContent = 'Its door';
    box.append(sub);
    const kind = document.createElement('select');
    kind.id = 'ed-wall-door-kind';
    // (A Room doorway is an opening without a door until one is chosen here.)
    kind.append(new Option(roomy ? 'No door' : `From the building’s look`, ''));
    doorKinds(kind, (s) => !roomy || s !== 'arched');
    // (A Room doorway without a door: the one chosen here is opened by hand, as every new door.)
    const opener = doorOpener(doc.logic, w.doorId, { auto: !d.press && !(roomy && !w.door), locked: !!d.locked });
    const near = opener.kind === 'near';
    kind.value = roomy && !w.door ? '' : (kindShown(d.kind ?? (roomy ? ROOM_LEAF : undefined), near) ?? '');
    const opens = openerSelect(doc, opener, (o, from) => apply(from, {}, o));
    const startOpen = document.createElement('input');
    startOpen.type = 'checkbox';
    startOpen.id = 'ed-wall-door-open';
    startOpen.checked = !!d.startOpen;
    const apply = (from: CopyControl, change: Partial<BuildingDoor>, o: DoorOpener = opener) => {
      const f = openerFields(o);
      const next: BuildingDoor = { ...d, ...(roomy && w.door ? { kind: d.kind ?? ROOM_LEAF } : {}), ...change, press: !f.auto || undefined, locked: f.locked || undefined };
      delete next.ref;
      const make = (map: MapDocument) => {
        const r = doorCommand(map, w.edge, pick.level, roomy && !next.kind ? null : next, lib);
        if ('error' in r) return r;
        const logic = r.doorId ? openerLogicCommand(applyCommand(map, r.command), r.doorId, o.kind === 'button' ? o.button : null) : null;
        return { command: logic ? ({ kind: 'batch', commands: [r.command, logic] } as EditCommand) : r.command };
      };
      app.copyScope.change(copy, { label: 'Door', all: make, one: () => ({ error: DOOR_WORDS }), wall }, from);
    };
    const was = kind.value;
    const hang = (from: CopyControl, value: string) => {
      const { kind: k, opener: o } = kindChosen(value, was, near);
      apply(from, { kind: k, parts: partsKept(d.parts, k) }, o ?? opener);
    };
    kind.addEventListener('change', () => hang({ el: kind, was }, kind.value));
    box.append(doorPictures(app, d.kind, w.style as DoorwayStyle, (s) => hang({ el: kind, was }, s)));
    startOpen.addEventListener('change', () => apply({ el: startOpen, was: !!d.startOpen }, { startOpen: startOpen.checked || undefined }));
    box.append(row('Kind', kind));
    if (roomy && !w.door) {
      box.append(small('An empty doorway, 2 × 2.6 m. Choose a kind to hang a door of that size in it.'));
      return true;
    }
    box.append(row('Opened by', opens), row('Starts open', startOpen));
    const [ax, , bx] = mapEdgeSegment(w.edge);
    const parts = doorPartsRows({ style: d.kind ?? (w.style === 'door_gothic' || w.style === 'door_round' ? 'chapel' : undefined), parts: w.style === 'door_gothic' ? { ...d.parts, top: 'pointed' } : d.parts }, ax === bx ? Math.PI / 2 : 0, (next, el, before) => apply({ el, was: before }, { parts: next }));
    if (parts) box.append(parts);
    if (d.locked && w.doorId) box.append(...botsMiss(app, w.doorId));
    if (w.doorId) {
      const label = buildingDoorTargets(doc, lib).find((t) => t.id === w.doorId)?.label ?? w.doorId;
      const id = small(`Logic names it: ${label}`);
      id.title = w.doorId;
      id.id = 'ed-wall-door-id';
      box.append(id);
    } else box.append(small(d.press ? 'The look’s own door, opened and shut by hand. Set its kind or what opens it here.' : 'As derived: a sliding door that opens as you walk up. Set its kind or what opens it here.'));
  }
  return true;
}

function tileCard(app: EditorApp, box: HTMLElement, pick: Extract<WallPick, { kind: 'tile' }>): boolean {
  const doc = app.doc;
  const t = doc.classicStructure.tiles.find((x) => x.id === pick.tile);
  if (!t) return false;
  const target = pick.target;
  const style = tileSideStyle(doc, target);
  const m = tileSideMiddle(doc, target);
  const SIDE = { N: [0, -0.5], S: [0, 0.5], E: [-0.5, 0], W: [0.5, 0] } as const;
  const [ox, oz] = SIDE[target.side];
  box.append(...head(`${sideWords(doc, m.x + ox, m.z + oz, target.side)} · ${levelName(target.cell[2])} · ${coreCatalog.get(t.tile)?.displayName ?? t.tile}`, coverWords(style)));
  box.append(app.fights.wallRow(m.x, m.z, target.side, target.cell[2]));
  const sel = document.createElement('select');
  sel.id = 'ed-wall-style';
  for (const s of EDGE_STYLES) sel.append(new Option(s === 'auto' ? `As the tile has it (${style === 'none' ? 'open' : (EDGE_STYLE_LABELS[style as EdgeStyle] ?? style)})` : EDGE_STYLE_LABELS[s], s));
  // The stored choice (its own or the neighbour's), else auto.
  sel.value = edgeChoiceAt(doc, target);
  const glass = document.createElement('select');
  glass.id = 'ed-wall-glass';
  glass.title = 'Glass in this window';
  glass.append(new Option('No glass', ''), ...GLASS_KINDS.map((k) => new Option(GLASS_KIND_LABELS[k], k)));
  glass.value = edgeGlassAt(doc, target) ?? '';
  glass.hidden = !GLASS_EDGES.has(style as never);
  const apply = (s: EdgeStyle) => app.paint.setEdge(target, s, (glass.value || (GLASS_EDGES.has(s as never) ? app.paint.edgeGlass : null) || null) as GlassKind | null);
  sel.addEventListener('change', () => apply(sel.value as EdgeStyle));
  glass.addEventListener('change', () => apply(sel.value as EdgeStyle));
  const pair = document.createElement('span');
  pair.className = 'ed-wall-pick';
  pair.append(sel, glass);
  box.append(row('Built as', pair), quickRow((o) => apply(o.style as EdgeStyle)));
  if (!TILE_DOORWAYS.has(style)) return true;
  const sub = document.createElement('h4');
  sub.textContent = 'Its door';
  box.append(sub);
  const door = tileSideDoor(doc, target);
  if (!door) {
    const hang = button('Hang a door', () => {
      const e = sizedToWall(app.doc, newScenarioEntity('door', [m.x, m.y, m.z], m.yaw, app.doc) as Door);
      const fit = fitDoor(app.doc, e.size ? { ...e, style: ROOM_LEAF } : e);
      const add: EditCommand = { kind: 'addEntities', entities: [fit.door] };
      app.run('Hang a door', fit.commands.length ? { kind: 'batch', commands: [add, ...fit.commands] } : add);
    });
    hang.id = 'ed-wall-door-hang';
    box.append(row('Door', hang), small('An empty doorway. Hang a door to give it a kind, a lock and what opens it.'));
    return true;
  }
  const update = (label: string, next: Door, o: DoorOpener | null = null) => {
    const fit = fitDoor(app.doc, next);
    const commands: EditCommand[] = [{ kind: 'updateEntities', before: [door], after: [fit.door] }, ...fit.commands];
    if (o) {
      const logic = openerLogicCommand(app.doc, door.id, o.kind === 'button' ? o.button : null);
      if (logic) commands.push(logic);
    }
    app.run(label, commands.length === 1 ? commands[0]! : { kind: 'batch', commands });
  };
  const kind = document.createElement('select');
  kind.id = 'ed-wall-door-kind';
  doorKinds(kind);
  const opener = doorOpener(doc.logic, door.id, door);
  const near = opener.kind === 'near';
  const was = kindShown(door.style ?? 'sliding', near)!;
  kind.value = was;
  const hang = (value: string) => {
    const { kind: s = 'sliding', opener: o } = kindChosen(value, was, near);
    update('Door kind', { ...door, ...(o ? openerFields(o) : {}), style: s === 'sliding' ? undefined : s, size: oneSize(s) ? undefined : door.size, parts: partsKept(door.parts, s) });
  };
  kind.addEventListener('change', () => hang(kind.value));
  box.append(doorPictures(app, door.style, doorwayOf(door.style, door.size, door.parts), hang));
  const opens = openerSelect(doc, opener, (o) => update('Door opened by', { ...door, ...openerFields(o) }, o));
  const startOpen = document.createElement('input');
  startOpen.type = 'checkbox';
  startOpen.id = 'ed-wall-door-open';
  startOpen.checked = door.startOpen;
  startOpen.addEventListener('change', () => update('Door starts open', { ...door, startOpen: startOpen.checked }));
  box.append(row('Kind', kind), sizeRow(door, 'ed-wall-door-size', (size) => update('Door size', { ...door, size })), row('Opened by', opens), row('Starts open', startOpen));
  const parts = doorPartsRows(door, door.yaw, (next) => update('Door parts', { ...door, parts: next }));
  if (parts) box.append(parts);
  if (door.locked) box.append(...botsMiss(app, door.id));
  const id = small(`Logic names it: ${entityLabel(doc, door)}`);
  id.id = 'ed-wall-door-id';
  box.append(id);
  return true;
}
