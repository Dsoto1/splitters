import { Color4, CreateLineSystem, Vector3, type LinesMesh } from '@babylonjs/core';
import {
  anyRoomAt,
  builtFloorAt,
  clearDressingCommand,
  DRESS_DENSITIES,
  dressBuiltRoomCommand,
  dressedAs,
  dressedIn,
  dressSpace,
  drawnRoom,
  floorOutline,
  guessRoomType,
  levelName,
  readRoom,
  ROOM_TYPE_LABELS,
  ROOM_TYPES,
  roomCells,
  roomKey,
  roomTypeWords,
  seededRandom,
  surfaceHit,
  type AnyRoom,
  type DressDensity,
  type DressRect,
  type DressSpace,
  type RoomType,
  type Vec3,
} from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { button, h2, plural, row, small, text } from './editorDom.ts';

/** A drag shorter than this (metres, both ways) is a click. */
const CLICK = 0.75;
const PICKED = new Color4(0.24, 0.88, 0.54, 1);
const DRAWN = new Color4(1, 0.82, 0.3, 1);
const REFUSED = new Color4(1, 0.42, 0.32, 1);

/** A room as the map has it now (`space`: worked out when it is first asked for), or why there is none there. */
type Read = { room: AnyRoom; readonly space: DressSpace } | { why: string };

/**
 * Dress room (docs/MAPMAKER_BLOCKS.md section 5, landing 7; the commands: shared editor/dressRooms.ts): its card, the same for a tile's
 * room, a building's bay and a room picked with the tool; and the tool, Dress a room…: a click picks the room there, a drag draws one on
 * any floor. What it puts down are ordinary props, one undo step.
 */
export class DressTool {
  /** What each room was last dressed as here (by roomKey), for its card and Re-roll where the map doesn't say (`dressedAs`). */
  readonly choices = new Map<string, { type: RoomType; density: DressDensity; roll: number }>();
  /** The room in hand: where it was clicked, or the rectangle drawn. */
  private picked: { at: Vec3 } | { rect: DressRect; y: number } | null = null;
  /** A drag in progress, from this place on a floor. */
  drag: Vec3 | null = null;
  private active = false;
  private lines?: LinesMesh;
  private drawnKey = '';

  constructor(readonly app: EditorApp) {}

  // ---------------------------------------------------------------- dressing

  /** Furnish a room, or furnish it again, in one undo step. */
  dress(room: AnyRoom, type: RoomType, density: DressDensity, roll: number): void {
    this.choices.set(roomKey(room), { type, density, roll });
    const r = dressBuiltRoomCommand(this.app.doc, room, type, { density, roll, library: this.app.placeLib });
    if ('error' in r) return this.app.toast(`${r.error[0]!.toUpperCase()}${r.error.slice(1)}`, true);
    if (this.app.run(`Dress room: ${ROOM_TYPE_LABELS[type]}`, r.command)) this.app.toast(`Dressed as ${roomTypeWords(type)}: ${plural(r.count, 'prop')}`);
  }

  clear(room: AnyRoom): void {
    const r = clearDressingCommand(this.app.doc, room);
    if ('error' in r) return this.app.toast(`${r.error[0]!.toUpperCase()}${r.error.slice(1)}`, true);
    this.app.run('Clear room dressing', r);
  }

  /** A room's shape, as Dress room sees it now. */
  private spaceOf(room: AnyRoom): DressSpace {
    const { doc } = this.app;
    return 'tile' in room ? dressSpace(doc, roomCells(doc, room.tile.x, room.tile.y, room.tile.z + room.level)) : readRoom(this.app.viewDoc, room.rects, room.y, this.app.mapBoxes(), room.drawn);
  }

  /**
   * The Dress room part of a card: what to dress it as, how full, Dress, Re-roll and Clear. `rooms`: one, or a tile's storeys, each by
   * its name; `space`: the one room's shape, where it is known; `ids`: what its fields' ids begin with.
   */
  section(rooms: readonly { label: string; room: AnyRoom }[], opts: { space?: DressSpace; ids?: string; note?: string } = {}): HTMLElement[] {
    const id = opts.ids ?? 'ed-dress';
    const out: HTMLElement[] = [];
    const head = document.createElement('h3');
    head.textContent = 'Dress room';
    out.push(head);
    let { room } = rooms[0]!;
    const choice = () => dressedAs(this.app.doc, room) ?? this.choices.get(roomKey(room));
    const type = document.createElement('select');
    type.id = `${id}-type`;
    for (const r of ROOM_TYPES) type.append(new Option(ROOM_TYPE_LABELS[r], r));
    const density = document.createElement('select');
    density.id = `${id}-density`;
    for (const d of DRESS_DENSITIES) density.append(new Option(d[0]!.toUpperCase() + d.slice(1), d));
    const clear = button('Clear', () => this.clear(room));
    clear.id = `${id}-clear`;
    const was = small('');
    was.id = `${id}-was`;
    const sync = () => {
      const now = choice();
      type.value = now?.type ?? guessRoomType(opts.space ?? this.spaceOf(room), this.app.doc.classicStructure.theme, seededRandom(roomKey(room))());
      density.value = now?.density ?? 'normal';
      clear.disabled = !dressedIn(this.app.doc, room).length;
      const is = dressedAs(this.app.doc, room);
      was.hidden = !is;
      was.textContent = !is ? '' : `Dressed as ${roomTypeWords(is.type)}, arrangement ${is.roll + 1}.${is.own ? ' Changed by hand since: Dress room and Re-roll put all of it down afresh.' : ''}`;
    };
    if (rooms.length > 1) {
      const storey = document.createElement('select');
      storey.id = `${id}-storey`;
      rooms.forEach((r, i) => storey.append(new Option(r.label, String(i))));
      storey.addEventListener('change', () => {
        room = rooms[Number(storey.value)]!.room;
        sync();
      });
      out.push(row('Storey', storey));
    }
    sync();
    out.push(row('Dress as', type), row('Density', density), was);
    const go = (roll: number) => this.dress(room, type.value as RoomType, density.value as DressDensity, roll);
    const dress = button('Dress room', () => go(choice()?.roll ?? 0));
    dress.id = id;
    dress.title = 'Furnish the room as this room type (replaces what it was dressed with before)';
    const reroll = button('Re-roll', () => go((choice()?.roll ?? 0) + 1));
    reroll.id = `${id}-reroll`;
    reroll.title = 'Dress it again with another arrangement';
    const buttons = document.createElement('div');
    buttons.className = 'buttons';
    buttons.append(dress, reroll, clear);
    out.push(buttons, small(`Furniture backs onto the walls, groups stand in the middle, plants and lamps in the corners; doorways, windows, spawns and pickups stay clear, with a lane between the doorways. The pieces are ordinary props, kept together as a group: Alt-click picks one to move or delete, Ungroup lets them all go.${opts.note ? ` ${opts.note}` : ''}`));
    return out;
  }

  /** The room at a place on a floor, for a card of its own (a building's bay), or why there is none. */
  roomAt(at: Vec3): Read {
    const { app } = this;
    return this.once(`at:${at.x}:${at.y}:${at.z}`, () => {
      const room = anyRoomAt(app.doc, at, { view: app.viewDoc, geometry: app.mapBoxes(), library: app.placeLib });
      if (!room) return { why: 'there is no floor there' };
      return 'error' in room ? { why: room.error } : this.found(room);
    });
  }

  private found(room: AnyRoom): Read {
    let space: DressSpace | undefined;
    const read = () => (space ??= this.spaceOf(room));
    return {
      room,
      get space() {
        return read();
      },
    };
  }

  private roomIn(rect: DressRect, y: number): Read {
    const { app } = this;
    return this.once(`in:${rect.x0}:${rect.z0}:${rect.x1}:${rect.z1}:${y}`, () => {
      const room = drawnRoom(app.viewDoc, rect, y, app.mapBoxes());
      return 'error' in room ? { why: room.error } : this.found(room);
    });
  }

  /** (Asked by the lines, the status line and the card alike: worked out once for the map as it is.) */
  private once(key: string, read: () => Read): Read {
    const doc = this.app.viewDoc;
    if (this.known?.doc !== doc) this.known = { doc, of: new Map() };
    const { of } = this.known;
    if (!of.has(key)) {
      if (of.size > 32) of.clear();
      of.set(key, read());
    }
    return of.get(key)!;
  }
  private known: { doc: unknown; of: Map<string, Read> } | null = null;

  // ---------------------------------------------------------------- the tool

  /** The tool was picked or put down: with it in hand and nothing selected, Properties is its card. */
  setActive(on: boolean): void {
    if (on === this.active) return;
    this.active = on;
    this.letGo();
    if (on && this.app.selCount()) return this.app.setSelection({ tiles: [], entities: [] });
    this.app.inspector.renderInspector();
  }

  /** Esc: a drag, then the room, is let go. False: neither was in hand. */
  cancel(): boolean {
    if (!this.active || (!this.drag && !this.picked)) return false;
    if (this.drag) this.drag = null;
    else this.pick(null);
    this.redraw();
    return true;
  }

  /** Another map is opened: a room of this one is none of its. */
  letGo(): void {
    this.drag = this.picked = null;
    this.redraw();
  }

  /** Where the pointer is on a floor: the level's own, else whatever flat top it is over; in a drag, at the height that began at. */
  private point(): Vec3 | null {
    const { app } = this;
    const { ray, hoverPoint: p } = app;
    const step = app.snapStep(0.25);
    const snap = (v: number) => (app.freePlacing() ? v : Math.round(v / step) * step);
    if (this.drag) {
      if (!ray || Math.abs(ray.dir.y) < 1e-6) return null;
      const t = (this.drag.y - ray.origin.y) / ray.dir.y;
      return t > 0 ? { x: snap(ray.origin.x + ray.dir.x * t), y: this.drag.y, z: snap(ray.origin.z + ray.dir.z * t) } : null;
    }
    if (p && builtFloorAt(app.viewDoc, p, app.mapBoxes()) !== null) return { x: p.x, y: p.y, z: p.z };
    const hit = ray && surfaceHit(ray.origin, ray.dir, app.placing.surfaceBoxes(), app.shownGround);
    return hit && hit.on === 'top' ? { ...hit.point } : p && { x: p.x, y: p.y, z: p.z };
  }

  /** The rectangle drawn so far; null: no drag, or one so short that it is a click. */
  private rect(): DressRect | null {
    const [a, b] = [this.drag, this.drag && this.point()];
    if (!a || !b || (Math.abs(a.x - b.x) < CLICK && Math.abs(a.z - b.z) < CLICK)) return null;
    const step = this.app.snapStep(0.25);
    const snap = (v: number) => (this.app.freePlacing() ? v : Math.round(v / step) * step);
    return { x0: Math.min(snap(a.x), b.x), z0: Math.min(snap(a.z), b.z), x1: Math.max(snap(a.x), b.x), z1: Math.max(snap(a.z), b.z) };
  }

  pointerDown(): void {
    this.drag = this.point();
    this.redraw();
  }

  pointerUp(): void {
    const { drag } = this;
    if (!drag) return;
    const rect = this.rect();
    this.drag = null;
    this.pick(rect ? { rect, y: drag.y } : { at: drag });
  }

  /** Right-click: what the tool does there, taken back. */
  clearAtHover(): void {
    const at = this.point();
    const r = at && this.now()?.room && this.within(at) ? this.now()! : at ? this.roomAt(at) : null;
    if (r && 'room' in r) this.clear(r.room);
    else this.app.toast('No room to clear here', true);
  }

  private within(p: Vec3): boolean {
    const r = this.now();
    return !!r && Math.abs(r.space.y - p.y) < 0.7 && r.space.rects.some((q) => p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1);
  }

  private pick(what: DressTool['picked']): void {
    this.picked = what;
    if (what) this.app.mapSettings.close();
    if (this.app.selCount()) this.app.setSelection({ tiles: [], entities: [] });
    else this.app.inspector.renderInspector();
    const r = this.read();
    if (r && 'why' in r) this.app.toast(`Can't dress it: ${r.why}`, true);
    this.redraw();
  }

  /** What is picked, as the map is now. */
  private read(): Read | null {
    const p = this.picked;
    return !p ? null : 'at' in p ? this.roomAt(p.at) : this.roomIn(p.rect, p.y);
  }
  private now(): { room: AnyRoom; space: DressSpace } | null {
    const r = this.read();
    return r && 'room' in r ? r : null;
  }

  /** The status line. */
  says(): string {
    const rect = this.rect();
    if (!rect) return this.drag ? 'Drag a rectangle inside a room, or let go to pick the room here' : 'Click a room, or drag a rectangle on a floor';
    const r = this.roomIn(rect, this.drag!.y);
    return `${sizeOf([rect])} · ${'why' in r ? `can't dress it: ${r.why}` : 'release to pick it'}`;
  }

  /** Properties with the tool in hand: the room picked and Dress room for it. */
  card(): HTMLElement {
    const box = document.createElement('div');
    box.id = 'ed-dress-card';
    box.append(h2('Dress a room'));
    const r = this.read();
    if (!r) box.append(small('Click a room to pick it: a tile room, or one of a building’s. Or drag a rectangle on any floor: half a hall, a room of a kit piece.'));
    else if ('why' in r) {
      const why = document.createElement('div');
      why.id = 'ed-dress-why';
      why.className = 'ed-note warn';
      why.textContent = `Can't dress it: ${r.why}.`;
      box.append(why);
    } else {
      const { levelHeight } = this.app.doc.classicStructure;
      const where = text(`${sizeOf(r.space.rects)} · ${levelName(Math.floor((r.space.y + 0.6) / levelHeight))}${'tile' in r.room ? '' : r.room.drawn ? ' · as drawn' : ' · in a building'}`);
      where.id = 'ed-dress-room';
      box.append(where, ...this.section([{ label: '', room: r.room }], { space: r.space }));
    }
    return box;
  }

  /** The outline on the floor: the drag (red where it is no room), else the room picked. */
  redraw(): void {
    let [shape, y, color]: [readonly DressRect[], number, Color4] = [[], 0, PICKED];
    const rect = this.active ? this.rect() : null;
    if (rect) [shape, y, color] = [[rect], this.drag!.y, 'why' in this.roomIn(rect, this.drag!.y) ? REFUSED : DRAWN];
    else if (this.active && !this.drag) {
      // (Once picked, the floor as it was read; refused, the rectangle as it was drawn.)
      const r = this.read();
      if (r && 'room' in r) [shape, y] = [r.space.rects, r.space.y];
      else if (this.picked && 'rect' in this.picked) [shape, y, color] = [[this.picked.rect], this.picked.y, REFUSED];
    }
    const key = shape.length ? JSON.stringify([shape, y, color.r]) : '';
    if (key === this.drawnKey) return;
    this.drawnKey = key;
    this.lines?.dispose();
    this.lines = undefined;
    if (!shape.length) return;
    // Two lines a hand apart, so that it shows from high up.
    const sides = [0.05, 0.12].flatMap((up) => floorOutline(shape).map(([x0, z0, x1, z1]) => [new Vector3(x0, y + up, z0), new Vector3(x1, y + up, z1)]));
    this.lines = CreateLineSystem('dressLines', { lines: sides, colors: sides.map(() => [color, color]) }, this.app.view.scene);
    this.lines.isPickable = false;
    this.lines.renderingGroupId = 1;
  }
}

/** "7.0 × 7.0 m", or an L's or a row's floor area. */
function sizeOf(rects: readonly DressRect[]): string {
  const [x0, x1] = [Math.min(...rects.map((r) => r.x0)), Math.max(...rects.map((r) => r.x1))];
  const [z0, z1] = [Math.min(...rects.map((r) => r.z0)), Math.max(...rects.map((r) => r.z1))];
  const area = rects.reduce((sum, r) => sum + (r.x1 - r.x0) * (r.z1 - r.z0), 0);
  return area < (x1 - x0) * (z1 - z0) * 0.97 ? `${Math.round(area)} m² in ${(x1 - x0).toFixed(1)} × ${(z1 - z0).toFixed(1)} m` : `${(x1 - x0).toFixed(1)} × ${(z1 - z0).toFixed(1)} m`;
}
