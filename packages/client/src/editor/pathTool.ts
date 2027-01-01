import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { CreateDashedLines, CreateLineSystem, CreateLines } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import type { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import {
  DEFAULT_RACE,
  GROUND_FIT_BLEND,
  GROUND_FIT_BLEND_RANGE,
  fitGroundToPathCommand,
  settlePathOnGroundCommand,
  NEW_PATHS,
  PATH_GRAB_M,
  PATH_LOOKS,
  PATH_STYLES,
  RACE_VEHICLES,
  RETIRED_MOUNT_NAMES,
  isRetiredMount,
  liveMount,
  replaceRetiredMountCommand,
  newPath,
  pathEndJoin,
  pathGeometry,
  pathStretchAt,
  pathUses,
  riverCurrent,
  riverDepth,
  riverLine,
  riverUphill,
  pathWithLength,
  refusalWords,
  pathFollowers,
  setPathsCommand,
  withFollowers,
  withPathPoint,
  withPathPointAdded,
  withoutPathPoint,
  racePath,
  trackPointAt,
  type EditCommand,
  type MapDocument,
  type MapPath,
  type PathEndJoin,
  type PathFollower,
  type PathKind,
  type PathStyle,
  type PathUse,
  type RaceSettings,
  type TerrainData,
  type Vec3,
} from '@tiletrigger/shared';
import { pathArrows, pathLift, pathLine, pathSurfaceY } from '../pathMeshes.ts';
import { groundFitRebedNote } from './groundFitPanel.ts';
import { rebuildKeepingEdit } from './inspectorKeep.ts';

/** What the path tool needs from MapMaker. */
export interface PathToolHost {
  doc(): MapDocument;
  run(label: string, cmd: EditCommand): boolean;
  toast(text: string, bad?: boolean): void;
  scene: Scene;
  /** The ground as drawn (paths laid in), or null without terrain: handles and lines sit on the road drawn on it. */
  ground(): TerrainData | null;
  /** Screen position of a world point (null behind the camera) and of the pointer: handles are grabbed by how near they look. */
  screen(p: Vec3): { x: number; y: number } | null;
  pointer(): { x: number; y: number } | null;
  /** Held keys: `free` (Alt) keeps an end where the pointer has it, `adding` (Shift) puts a point in with a click on another path too. */
  free?(): boolean;
  adding?(): boolean;
  /** Fit ground to this: how far the ground is eased (the inspector's Blend; absent: the default), and setting it. */
  blend?(): number;
  setBlend?(v: number): void;
}

/** A handle is grabbed within this many pixels of where it is drawn, or this many metres of its point (close up). */
const GRAB_PX = 18;
const GRAB_M = PATH_GRAB_M;
/** Handle sizes (m): the edited path's, other paths'. */
const HANDLE = 1;
const HANDLE_OTHER = 0.7;
/** The ring where an end joins another path (m across): round the ball of the point put there. */
const RING = 2.6;

type PathPoint = MapPath['points'][number];

/** One path's markers (its line, arrows and balls) as drawn, and what they were drawn for: the path, the ground under it, and how it is lit. */
interface DrawnPath {
  as: string;
  path: MapPath | null;
  ground: TerrainData | null;
  meshes: Mesh[];
}

const KIND_LABELS: Record<PathKind, string> = { road: 'Road, street or trail', race: 'Track (NPC traffic)', route: 'Route (AI guide line)', river: 'River (carves its bed, carries water)' };
const USE_LABELS: Record<PathUse, [string, string]> = {
  road: ['Road (drawn)', 'Drawn in the game in its style; laid into the ground if you like'],
  race: ['Track (NPC traffic)', 'NPC cars lap it in every mode (set how many below), and wrecked ones come back from its pit lane. One track per map'],
  route: ['Route (AI guide)', 'An invisible line for the AI: bots driving vehicles follow it, and NPC squads told to patrol it walk it. Shown dashed here, never drawn in the game'],
  river: ['River', 'Carves its bed into the terrain along the path, level or downhill from its first point to its last, and carries water: shallow to wade unless made deeper. Worked out when the map loads'],
};
const VEHICLE_LABELS: Record<(typeof RACE_VEHICLES)[number], string> = { hover_bike: 'Hover Bike', speeder: 'Speeder', troop_buggy: 'Troop Buggy' };
/** A track made when the Go-Kart was a track vehicle still names it (it laps Hover Bikes: map/mountAliases.ts). */
const RETIRED_LABEL = (v: string): string | null => (isRetiredMount(v) ? `${RETIRED_MOUNT_NAMES[v]} (retired: drives as ${VEHICLE_LABELS[liveMount(v) as (typeof RACE_VEHICLES)[number]] ?? liveMount(v)})` : null);

/** A short name for a path (the pane's list, the encounter inspector's route picker). */
export function pathLabel(p: MapPath, i: number): string {
  const what = p.uses.map((u) => (u === 'road' ? PATH_LOOKS[p.style].label : u === 'race' ? 'Track' : u === 'river' ? 'River' : 'Route')).join(' + ');
  return `${i + 1}. ${what} · ${p.closed ? 'loop' : 'open'} · ${Math.round(pathGeometry(p).length)} m`;
}

/**
 * MapMaker's Paths tool: one tool for every path (schema.ts MapPath) a map
 * has: roads, streets, trails and walkways, the track (NPC traffic), and routes for
 * the AI. Click to add a point after the selected one (the first two clicks
 * start a path), drag a point to move it, Shift-click a path to put a point
 * in it, right-click or Delete removes one (a path's last two points remove
 * the path). Clicking another path's point or ribbon picks that path (not
 * with Shift: that always adds to the edited one).
 * Clicking the first point while the last is selected (or the last while
 * the first is) joins the ends into a loop; the pane's Close loop / Open and
 * Reverse direction do the same by button. An end dragged or put where the
 * map is drawn with it joined to another path goes right there, to that one's
 * end or its edge: a ring shows where (Alt: it stays where the pointer is). A point dragged takes the paths that end on its path along (Alt: that path alone). The pane lists the paths and sets
 * the selected one's uses (road, track, route) and their settings.
 * Every change is one undo step (`setPaths`). Lines show which way each
 * path runs (arrows); routes are dashed (they are never drawn in the game).
 */
export class PathTool {
  /** The path being edited (its id) and its selected point (-1 none). */
  current: string | null = null;
  selected = -1;
  /** What the next new path is, and its style and width (the pane's choice). */
  private kind: PathKind = 'road';
  private style: PathStyle = 'dirt';
  private width = 3;
  /** The first click of a new path. */
  private pending: [number, number, number] | null = null;
  private drag: { id: string; index: number; moved: boolean; from: PathPoint; at: PathPoint; join: boolean; followers: PathFollower[] | null; along: MapPath[] } | null = null;
  /** Where the end in hand, or the ones a click here would put, join other paths. */
  private joins: PathEndJoin[] = [];
  /** The pointer on the ground, as last told. */
  private at: Vec3 | null = null;
  /** The handle, or else the path, under the pointer (index -1: the path's ribbon; null: neither). */
  private hovered: { id: string; index: number } | null = null;
  private active = false;
  /** New points go in before the first one (the pane's "Add points at the start"), until a point is picked. */
  private prepend = false;
  /** With another tool (Select): the path under the pointer, drawn lit so a click on it is known to open it. */
  private previewId: string | null = null;
  /** The pane last rendered, redrawn when a click picks another path. */
  private pane: HTMLElement | null = null;
  private readonly mats: Record<'point' | 'other' | 'sel' | 'hover' | 'start' | 'ring', StandardMaterial>;

  constructor(private readonly host: PathToolHost) {
    const mat = (name: string, hex: string) => {
      const m = new StandardMaterial(name, host.scene);
      m.diffuseColor = Color3.FromHexString(hex);
      m.emissiveColor = Color3.FromHexString(hex).scale(0.6);
      m.specularColor = Color3.Black();
      return m;
    };
    this.mats = { point: mat('pathPoint', '#5fd0ff'), other: mat('pathOther', '#6f8797'), sel: mat('pathSel', '#ff7a2a'), hover: mat('pathHover', '#fff27a'), start: mat('pathStart', '#3fd26b'), ring: mat('pathRing', '#ffffff') };
  }

  private get paths(): MapPath[] {
    return this.host.doc().paths ?? [];
  }

  private get path(): MapPath | undefined {
    return this.paths.find((p) => p.id === this.current);
  }

  setActive(on: boolean): void {
    this.active = on;
    if (!on) {
      this.pending = null;
      this.drag = null;
      this.hovered = null;
      this.joins = [];
    }
    this.drawMarkers();
  }

  /** The next new path is a road, the track or a route (palette cards, Shift+G); edits the track if there is one. */
  preset(kind: PathKind): void {
    this.kind = kind;
    this.style = NEW_PATHS[kind].style;
    this.width = NEW_PATHS[kind].width;
    const race = kind === 'race' ? racePath(this.host.doc()) : null;
    if (race) {
      this.current = race.id;
      this.selected = -1;
    } else if (this.path && !this.path.uses.includes(kind)) this.startNew();
    this.pending = null;
    if (this.pane) this.renderPane(this.pane);
    this.drawMarkers();
  }

  get dragging(): boolean {
    return !!this.drag;
  }

  private commit(label: string, after: MapPath[]): boolean {
    const cmd = setPathsCommand(this.host.doc(), after);
    if ('error' in cmd) {
      this.host.toast(refusalWords(label, cmd.error), true);
      return false;
    }
    return this.host.run(label, cmd);
  }

  private replace(p: MapPath): MapPath[] {
    return this.paths.map((q) => (q.id === p.id ? p : q));
  }

  /** Where a path's point is drawn: a ball of `size` sitting on the road surface over it. */
  private handleAt(path: MapPath, q: readonly number[], size: number): Vec3 {
    const g = pathGeometry(path);
    const curveY = g.nearest(q[0]!, q[2]!, 4)?.sample.y ?? q[1]!;
    return { x: q[0]!, y: pathSurfaceY(this.host.ground(), curveY, q[0]!, q[2]!) + pathLift(path) + size * 0.3, z: q[2]! };
  }

  /**
   * The point under the pointer: its path and index. A handle counts within
   * a few pixels of where it is drawn (easy to grab at any zoom) or a metre
   * of its point; the nearest wins, the edited path's on a tie. `only`: that
   * path's points alone.
   */
  private pointAt(p: Vec3, only?: string): { id: string; index: number } | null {
    let best: { id: string; index: number } | null = null;
    let bestD = Infinity;
    const ptr = this.host.pointer();
    const order = [...this.paths].sort((a, b) => Number(b.id === this.current) - Number(a.id === this.current));
    for (const path of order) {
      if (only && path.id !== only) continue;
      const size = path.id === this.current ? HANDLE : HANDLE_OTHER;
      path.points.forEach((q, i) => {
        const world = Math.hypot(q[0] - p.x, q[2] - p.z);
        const at = ptr ? this.host.screen(this.handleAt(path, q, size)) : null;
        const px = at && ptr ? Math.hypot(at.x - ptr.x, at.y - ptr.y) : Infinity;
        if (px > GRAB_PX && world > GRAB_M) return;
        // Pixels decide between handles; a metre off counts as the full grab distance.
        const d = Math.min(px, (world / GRAB_M) * GRAB_PX);
        if (d < bestD) {
          bestD = d;
          best = { id: path.id, index: i };
        }
      });
    }
    return best;
  }

  /** The path whose ribbon is under (x, z) (the edited path first), or null. Routes are picked within a couple of metres of their line. */
  private pathAt(p: Vec3): string | null {
    let best: string | null = null;
    let bestD = Infinity;
    for (const path of this.paths) {
      if (path.points.length < 2) continue;
      const half = pathUses(path, 'road') ? path.width / 2 : 1.5;
      const near = pathGeometry(path).nearest(p.x, p.z, half + 2);
      const d = near ? Math.abs(near.lateral) - half : Infinity;
      if (d > 0.5) continue;
      const score = d - (path.id === this.current ? 0.25 : 0);
      if (score < bestD) {
        bestD = score;
        best = path.id;
      }
    }
    return best;
  }

  /** The pointer moved. With a point in hand that goes along; else light the handle, or else the path, under it, and ring where an end put here joins another path. */
  hover(p: Vec3 | null): void {
    if (this.drag) return this.pointerMove(p);
    this.at = p;
    if (!this.active) return;
    const point = p ? this.pointAt(p) : null;
    const path = !point && p ? this.pathAt(p) : null;
    // Another path's ribbon lights up (a click picks it); the edited one's needs no telling.
    const next = point ?? (path && path !== this.current ? { id: path, index: -1 } : null);
    // (As pointerDown has it: with Shift a click on another path, or on a point of it, puts a point in all the same.)
    const shift = !!this.host.adding?.();
    // (A new path is only shown here: its id is taken with the click, so that hovering uses none up.)
    const adds = p && !(shift ? this.pointAt(p, this.path?.id) : next) ? this.added(p, shift, 'path_shown') : null;
    const joins = adds ? this.joined(adds.path, adds.ends).joins : [];
    if (next?.id === this.hovered?.id && next?.index === this.hovered?.index && `${joins.map((j) => j.at)}` === `${this.joins.map((j) => j.at)}`) return;
    this.hovered = next;
    this.joins = joins;
    this.drawMarkers();
  }

  /** Alt or Shift pressed or let go, the pointer where it was: an end goes elsewhere now. */
  keysChanged(): void {
    this.hover(this.at);
  }

  /** What the pointer is over: a point, a path's ribbon, or nothing. */
  get hovering(): 'point' | 'path' | null {
    return !this.hovered ? null : this.hovered.index >= 0 ? 'point' : 'path';
  }

  /** Would a click on the hovered point join the edited path's ends (its first point with the last selected, or the other way)? */
  get joining(): boolean {
    const path = this.path;
    const h = this.hovered;
    return !!path && !!h && h.id === path.id && this.canJoin(path, h.index);
  }

  private canJoin(path: MapPath, index: number): boolean {
    const last = path.points.length - 1;
    return !path.closed && path.points.length >= 3 && ((index === 0 && this.selected === last) || (index === last && this.selected === 0));
  }

  /**
   * A path with its open ends among these points (`ends`) put where the map is drawn with them joined to other paths
   * (pathEndJoin), and those places. With Alt held the ends stay where they are; the places are told all the same: the map
   * is drawn so wherever within reach they lie.
   */
  private joined(path: MapPath, ends: readonly number[], paths: readonly MapPath[] = this.paths): { path: MapPath; joins: PathEndJoin[] } {
    const ground = this.host.ground() ?? this.host.doc().terrain;
    const joins: PathEndJoin[] = [];
    for (const i of ends) {
      const to = pathEndJoin(paths, path, i, ground);
      if (!to) continue;
      joins.push(to);
      if (!this.host.free?.()) path = to.path;
    }
    return { path, joins };
  }

  /** Where the end in hand (or one a click here puts) joins another path, or else how many come along with the point in hand, in words; null: neither. */
  get joinNote(): string | null {
    const to = this.joins[this.joins.length - 1];
    const what = to && this.describe(to.on.id)?.title;
    if (!what) {
      const n = this.drag?.along.length ?? 0;
      return n ? `${n} joined path${n === 1 ? ' comes' : 's come'} along · Alt: this one alone` : null;
    }
    const free = !!this.host.free?.();
    if (this.drag) return free ? `Stays here (Alt) · drawn joined to ${what} all the same: go further off for a gap` : `Joins ${to.end ? 'the end of ' : ''}${what} · Alt: stays under the pointer`;
    return `Click: the end joins ${to.end ? 'the end of ' : ''}${what}${free ? '' : ' · Alt: stays under the pointer'}`;
  }

  /** Edit path `id` (its point `index` selected, -1 none) and show it in the pane. */
  private pick(id: string, index: number): void {
    const changed = id !== this.current;
    this.current = id;
    this.selected = index;
    this.pending = null;
    this.prepend = false;
    if (changed && this.pane) this.renderPane(this.pane);
  }

  /** Start the next path with the next click (the pane's "New path"). */
  startNew(): void {
    this.current = null;
    this.selected = -1;
    this.pending = null;
    this.prepend = false;
    this.drawMarkers();
  }

  /** Edit this path (the encounter inspector's "Edit route"). */
  edit(id: string): void {
    if (!this.paths.some((p) => p.id === id)) return;
    this.pick(id, -1);
    if (this.pane) this.renderPane(this.pane);
    this.drawMarkers();
  }

  /** The path whose ribbon (or a route's line) is at this point of the ground, for the Select tool: a click there opens it. */
  pathUnder(p: Vec3 | null): string | null {
    return p ? this.pathAt(p) : null;
  }

  /** A path by name, for the hover card and the toast: what it is, and how long. */
  describe(id: string): { title: string; lines: string[] } | null {
    const i = this.paths.findIndex((q) => q.id === id);
    const p = this.paths[i];
    if (!p) return null;
    const what = p.uses.map((u) => (u === 'road' ? PATH_LOOKS[p.style].label : u === 'race' ? 'Track' : u === 'river' ? 'River' : 'Route')).join(' + ');
    return { title: `Path ${i + 1}: ${what}`, lines: [`${Math.round(pathGeometry(p).length)} m · ${p.points.length} points · ${p.closed ? 'a loop' : 'open'}${pathUses(p, 'road') ? ` · ${p.width} m wide` : ''}`] };
  }

  /** Light this path while another tool is in hand (null: none). */
  preview(id: string | null): void {
    if (id === this.previewId) return;
    this.previewId = id;
    if (!this.active) this.drawMarkers();
  }

  /** The point of the ground under the pointer, as a path's (as shown: a tunnel mouth's cutting is dug there, and a point on a buried tunnel's floor stays on it). */
  private spot(p: Vec3): PathPoint {
    return trackPointAt(this.host.ground() ?? this.host.doc().terrain, p.x, p.y, p.z);
  }

  /** The path with the point a click here puts in, that point's index, and which of its points are new `ends`: of a new path both (`id`: its id; absent: a new one). Null: this is a new path's first click. */
  private added(p: Vec3, shift: boolean, id?: string): { path: MapPath; index: number; ends: number[] } | null {
    const path = this.path;
    if (!path) return this.pending && { path: newPath(this.kind, [this.pending, this.spot(p)], { style: this.style, width: this.width }, id), index: 1, ends: [0, 1] };
    let index = this.prepend ? 0 : this.selected >= 0 && this.selected < path.points.length ? this.selected + 1 : path.points.length;
    // Shift-click on the path: a point in the stretch under the pointer.
    if (shift) index = pathStretchAt(path, p.x, p.z) ?? index;
    return { path: withPathPointAdded(path, index, this.spot(p)), index, ends: [index] };
  }

  pointerDown(p: Vec3 | null, shift: boolean): void {
    if (!p) return;
    this.joins = [];
    // (Shift-click puts a point in the edited path, also beside another path's point: only its own points are taken hold of then.)
    const hit = this.pointAt(p, shift ? this.path?.id : undefined);
    if (hit) {
      // Its first point with the last selected (or the reverse): a click (no drag) joins the ends.
      const mine = this.path;
      const join = !!mine && hit.id === mine.id && this.canJoin(mine, hit.index);
      this.pick(hit.id, hit.index);
      this.drag = { ...hit, moved: false, from: this.path!.points[hit.index]!, at: this.path!.points[hit.index]!, join, followers: null, along: [] };
      this.hovered = hit;
      this.drawMarkers();
      return;
    }
    // A click on another path's ribbon picks that path (Shift-click still puts a point in the edited one).
    const other = shift ? null : this.pathAt(p);
    if (other && other !== this.current) {
      this.pick(other, -1);
      this.drawMarkers();
      return;
    }
    const add = this.added(p, shift);
    if (!add) {
      this.pending = this.spot(p);
      this.drawMarkers();
      return;
    }
    const made = this.joined(add.path, add.ends).path;
    if (!this.path) {
      this.pending = null;
      // One track per map: a new one takes over from the old.
      const rest = made.uses.includes('race') ? this.paths.map((q) => (pathUses(q, 'race') ? { ...q, uses: q.uses.filter((u) => u !== 'race') } : q)).filter((q) => q.uses.length) : this.paths;
      if (this.commit(made.uses.includes('race') ? 'Lay track' : made.uses.includes('route') ? 'Draw route' : 'Draw path', [...rest, made])) {
        this.current = made.id;
        this.selected = 1;
        if (this.pane) this.renderPane(this.pane);
      }
      return;
    }
    const before = this.prepend;
    if (this.commit('Add path point', this.replace(made))) this.selected = add.index;
    // (Still adding at the start: the next click goes in before this one.)
    this.prepend = before && !shift;
  }

  pointerMove(p: Vec3 | null): void {
    const d = this.drag;
    if (!d || !p) return;
    this.at = p;
    const at = this.spot(p);
    if (Math.hypot(at[0] - d.from[0], at[2] - d.from[2]) > 0.1) d.moved = true;
    const path = this.paths.find((q) => q.id === d.id);
    // PATH-FOLLOW: the paths that end on it come along (Alt: it goes alone). Which, is seen once, before it goes anywhere.
    if (d.moved && path) d.followers ??= pathFollowers(this.paths, d.id);
    const follow = d.followers && !this.host.free?.() ? d.followers : [];
    // (Its own end joins none of those: they go where it goes.)
    const others = follow.length ? this.paths.filter((q) => !follow.some((f) => f.id === q.id)) : this.paths;
    const put = d.moved && path ? this.joined(withPathPoint(path, d.index, at), [d.index], others) : null;
    this.joins = put?.joins ?? [];
    d.at = put?.path.points[d.index] ?? at;
    d.along = put && follow.length ? withFollowers(this.paths, withPathPoint(path!, d.index, d.at), follow, this.host.ground() ?? this.host.doc().terrain).filter((q) => q.id !== d.id && !this.paths.includes(q)) : [];
    this.drawMarkers();
  }

  pointerUp(): void {
    const d = this.drag;
    this.drag = null;
    this.joins = [];
    const path = this.paths.find((q) => q.id === d?.id);
    if (!d || !path) return this.drawMarkers();
    if (!d.moved) {
      if (d.join && this.setClosed(path, true)) this.host.toast('Ends joined: the path is a loop');
      return this.drawMarkers();
    }
    this.commit('Move path point', this.replace(withPathPoint(path, d.index, d.at)).map((q) => d.along.find((a) => a.id === q.id) ?? q));
  }

  /**
   * Join the ends (a loop), or open the loop: between the selected point and
   * the next one when a point is selected (the selected point becomes the
   * last), else between the last point and the first.
   */
  private setClosed(path: MapPath, closed: boolean): boolean {
    if (closed) {
      if (path.points.length < 3) {
        this.host.toast('A loop needs at least 3 points', true);
        return false;
      }
      return this.commit('Join path ends', this.replace({ ...path, closed: true }));
    }
    const i = this.selected;
    const points = i >= 0 && i < path.points.length - 1 ? [...path.points.slice(i + 1), ...path.points.slice(0, i + 1)] : path.points;
    if (!this.commit('Open path loop', this.replace({ ...path, closed: false, points }))) return false;
    if (i >= 0) this.selected = points.length - 1;
    return true;
  }

  /** Run the other way: a loop keeps its first point (the start line) and goes round the other way. */
  private reverse(path: MapPath): boolean {
    const points = path.closed ? [path.points[0]!, ...path.points.slice(1).reverse()] : [...path.points].reverse();
    return this.commit('Reverse path direction', this.replace({ ...path, points }));
  }

  /** Right-click: remove the point under the pointer. */
  erase(p: Vec3 | null): void {
    if (!p) return;
    const hit = this.pointAt(p);
    if (hit) {
      this.pick(hit.id, hit.index);
      this.remove(hit.index);
    }
  }

  deleteSelected(): boolean {
    if (this.selected < 0 || !this.path) return false;
    this.remove(this.selected);
    return true;
  }

  private remove(i: number): void {
    const path = this.path;
    if (!path) return;
    const rest = withoutPathPoint(path, i);
    if (!rest) {
      if (this.commit('Remove path', this.paths.filter((q) => q.id !== path.id))) this.startNew();
      return;
    }
    if (this.commit('Delete path point', this.replace(rest))) this.selected = Math.min(i, path.points.length - 2);
  }

  /** After every document change: keep the selection valid, redraw. */
  refresh(): void {
    this.joins = [];
    const path = this.path;
    if (!path) {
      if (this.current) this.startNew();
    } else if (this.selected >= path.points.length) this.selected = path.points.length - 1;
    this.drawMarkers();
  }

  /**
   * Handles and centre lines, drawn over everything (rendering group 1) so a
   * bump in the ground never hides them: each point a ball sitting on the
   * road over it, the edited path's bigger, its selected point orange, its
   * first point green (where it starts: where a track's NPC cars line up) and the one
   * under the pointer yellow; each path's line follows its curve (the middle
   * of the ribbon), the edited path's bright, a hovered one lighter, dashed
   * for a path that isn't drawn in the game (a route), with arrows the way
   * the path runs. While a point is dragged the line shows where it will go. A white ring where an end joins another path.
   *
   * Only what changed is drawn again: each path's line, arrows and balls are kept with what they were drawn for
   * (`shownAs`), so a pointer step redraws the one path it lights or drags, not all of them (on a big map every
   * redraw of every path took over a tenth of a second).
   */
  private drawMarkers(): void {
    const ground = this.host.ground();
    const scene = this.host.scene;
    const kept = this.drawn;
    const next = new Map<string, DrawnPath>();
    /** The meshes in the order they were always made in (path by path: line, arrows, balls; then the pending point). */
    const order: Mesh[][] = [];
    /** The first set drawn again: every set after it goes back behind it in the scene's list (see below). */
    let redrawnFrom = -1;
    const show = (id: string, as: string, path: MapPath | null, build: (meshes: Mesh[]) => void) => {
      const had = kept.get(id);
      let meshes: Mesh[];
      if (had && had.as === as && had.path === path && had.ground === ground) {
        meshes = had.meshes;
        kept.delete(id);
      } else {
        meshes = [];
        build(meshes);
        if (redrawnFrom < 0) redrawnFrom = order.length;
      }
      next.set(id, { as, path, ground, meshes });
      order.push(meshes);
    };
    const ball = (into: Mesh[], name: string, at: Vec3, size: number, mat: StandardMaterial) => {
      const s = new Mesh(name, scene);
      this.ballShape(size).geometry!.applyToMesh(s);
      s.position.set(at.x, at.y, at.z);
      s.material = mat;
      s.isPickable = false;
      s.renderingGroupId = 1;
      into.push(s);
    };
    if (this.active || this.previewId) {
      for (const path of this.paths) {
        // With another tool in hand, only the path under the pointer shows, as one about to be picked.
        if (!this.active && path.id !== this.previewId) continue;
        const mine = this.active && path.id === this.current;
        const dragged = this.drag && this.drag.id === path.id && this.drag.moved ? this.drag : null;
        const comes = this.drag?.along.find((q) => q.id === path.id);
        const hoverPath = !this.active || (this.hovered?.id === path.id && this.hovered.index < 0);
        const hotIndex = this.hovered?.id === path.id ? this.hovered.index : -1;
        const as = `${mine ? `mine:${this.selected}` : ''}|${hoverPath ? 'lit' : ''}|${hotIndex}|${dragged ? `${dragged.index}:${dragged.at.join(',')}` : ''}${comes ? `|${comes.points[0]!.join(',')}:${comes.points.at(-1)!.join(',')}` : ''}`;
        // (Two paths with one id, should a map ever hold them: each its own set.)
        show(next.has(`path:${path.id}`) ? `path:${path.id}#${order.length}` : `path:${path.id}`, as, path, (meshes) => {
          // The path as it will be once the drag ends.
          const shown = comes ?? (dragged ? { ...path, points: path.points.map((q, i) => (i === dragged.index ? dragged.at : q)) } : path);
          const line = pathLine(shown, ground, 0.05);
          const hex = mine ? '#5fd0ff' : hoverPath ? '#d6f4ff' : '#8aa2b2';
          const color = Color3.FromHexString(hex);
          const material = this.lineMaterial(hex);
          const l = pathUses(path, 'road')
            ? CreateLines(`pathPoly_${path.id}`, { points: line, material }, scene)
            : CreateDashedLines(`pathPoly_${path.id}`, { points: line, dashSize: 3, gapSize: 2, dashNb: Math.max(8, Math.round(pathGeometry(shown).length / 2)), material }, scene);
          const arrows = CreateLineSystem(`pathArrows_${path.id}`, { lines: pathArrows(shown, ground, 0.06, mine ? 1.4 : 1), material }, scene);
          for (const m of [l, arrows]) {
            m.color = color;
            m.isPickable = false;
            m.renderingGroupId = 1;
            meshes.push(m);
          }
          const size = mine ? HANDLE : HANDLE_OTHER;
          shown.points.forEach((q, i) => {
            const hot = hotIndex === i;
            const sel = mine && i === this.selected;
            const mat = hot ? this.mats.hover : sel ? this.mats.sel : mine && i === 0 ? this.mats.start : mine ? this.mats.point : this.mats.other;
            const d = hot || sel ? size * 1.25 : size;
            ball(meshes, `pathPt${i}`, this.handleAt(shown, q, d), d, mat);
          });
        });
      }
      if (this.active && this.pending) {
        const q = this.pending;
        show('pending', q.join(','), null, (meshes) => {
          const y = pathSurfaceY(ground, q[1], q[0], q[2]) + 0.05 + HANDLE * 0.3;
          ball(meshes, 'pathPending', { x: q[0], y, z: q[2] }, HANDLE * 1.25, this.mats.sel);
        });
      }
      if (this.active) this.joins.forEach(({ at: [x, h, z] }, i) => show(`ring${i}`, `${x},${z}`, null, (meshes) => {
        const ring = CreateTorus('pathRing', { diameter: RING, thickness: 0.2, tessellation: 32 }, scene);
        ring.position.set(x, pathSurfaceY(ground, h, x, z) + 0.15, z);
        ring.material = this.mats.ring;
        ring.isPickable = false;
        ring.renderingGroupId = 1;
        meshes.push(ring);
      }));
    }
    for (const gone of kept.values()) for (const m of gone.meshes) m.dispose();
    this.drawn = next;
    // The scene lists the markers as it always did, path by path in the map's order (what is found by name, and
    // drawn first, is the first path's): the sets kept from before that come after one drawn again go back behind it.
    if (redrawnFrom >= 0 && redrawnFrom < order.length - 1) {
      const tail = order.slice(redrawnFrom).flat();
      const moved = new Set<unknown>(tail);
      const all = scene.meshes;
      let n = 0;
      for (const m of all) if (!moved.has(m)) all[n++] = m;
      all.length = n;
      for (const m of tail) all.push(m);
    }
  }

  /** What is drawn now, by path (and the pending point), with what each was drawn for. */
  private drawn = new Map<string, DrawnPath>();

  /**
   * One line material per colour, shared by every line and arrow drawn in it. A line mesh left to itself makes a
   * material of its own, and every new material has Babylon look through every mesh in the scene (`markAsDirty`):
   * three quarters of a redraw on a big map. Each is the material of a line mesh kept (unseen) for it, so it is the
   * very material Babylon gives a line; the colour is still each mesh's own `color`.
   */
  private readonly lineMats = new Map<string, LinesMesh>();

  private lineMaterial(hex: string): Material {
    let holder = this.lineMats.get(hex);
    if (!holder) {
      holder = CreateLines(`pathLineMat_${hex}`, { points: [Vector3.Zero(), Vector3.Zero()] }, this.host.scene);
      holder.color = Color3.FromHexString(hex);
      holder.isPickable = false;
      holder.setEnabled(false);
      this.lineMats.set(hex, holder);
    }
    return holder.material!;
  }

  /**
   * One ball per size, whose shape every handle of that size shares: after an edit that lays the ground again all paths'
   * handles are drawn again (St. Jasper's has 306), and a ball made from nothing each time took a quarter of the edit.
   */
  private readonly balls = new Map<number, Mesh>();

  private ballShape(size: number): Mesh {
    let holder = this.balls.get(size);
    if (!holder) {
      holder = CreateSphere(`pathBall_${size}`, { diameter: size, segments: 8 }, this.host.scene);
      holder.isPickable = false;
      holder.setEnabled(false);
      this.balls.set(size, holder);
    }
    return holder;
  }

  /** The Paths pane: the list, a new path, and the selected one's uses and settings. */
  renderPane(el: HTMLElement): void {
    this.pane = el;
    rebuildKeepingEdit(el, () => this.buildPane(el));
  }

  private buildPane(el: HTMLElement): void {
    el.replaceChildren();
    const path = this.path;
    const note = document.createElement('p');
    note.className = 'ed-note';
    note.textContent = path
      ? 'Click to add a point after the selected one (orange) · drag a point to move it · Shift-click the path to add a point there · right-click or Del removes one · click the first point (green) with the last selected to join the ends · click another path to edit it. An end by another path joins it (a ring shows where; Alt: it stays under the pointer).'
      : 'Click the ground twice to start a path, then keep clicking to draw it: roads, streets and trails, the track for NPC traffic, and routes for the AI (vehicles follow them, patrols walk them).';
    el.append(note);
    const row = (label: string, control: HTMLElement) => {
      const l = document.createElement('label');
      l.className = 'stack';
      l.append(label, control);
      el.append(l);
      return l;
    };
    const select = (id: string, options: readonly (readonly [string, string])[], value: string, onChange: (v: string) => void) => {
      const s = document.createElement('select');
      s.id = id;
      for (const [v, label] of options) s.append(new Option(label, v, v === value, v === value));
      s.addEventListener('change', () => onChange(s.value));
      return s;
    };
    const styles = PATH_STYLES.map((st) => [st, PATH_LOOKS[st].label] as const);
    const num = (id: string, value: number | undefined, min: number, max: number, step: number, onChange: (v: number | undefined) => void, blank = false) => {
      const i = document.createElement('input');
      i.type = 'number';
      i.id = id;
      i.min = String(min);
      i.max = String(max);
      i.step = String(step);
      i.value = value === undefined ? '' : String(value);
      if (blank) i.placeholder = 'none';
      i.addEventListener('change', () => {
        if (blank && i.value.trim() === '') return onChange(undefined);
        const v = Math.round(Number(i.value) / step) * step;
        if (Number.isFinite(v)) onChange(Math.max(min, Math.min(max, v)));
      });
      return i;
    };
    const check = (id: string, label: string, title: string, value: boolean, onChange: (v: boolean) => void) => {
      const l = document.createElement('label');
      l.className = 'check';
      l.title = title;
      const i = document.createElement('input');
      i.type = 'checkbox';
      i.id = id;
      i.checked = value;
      i.addEventListener('change', () => onChange(i.checked));
      l.append(i, ` ${label}`);
      el.append(l);
    };
    const heading = (text: string) => {
      const h = document.createElement('div');
      h.className = 'ed-note';
      h.style.fontWeight = '600';
      h.textContent = text;
      el.append(h);
    };
    const buttons = (list: [string, string, string, () => void][]) => {
      const box = document.createElement('div');
      box.className = 'ed-row-buttons';
      for (const [id, label, title, onClick] of list) {
        const b = document.createElement('button');
        b.id = id;
        b.textContent = label;
        b.title = title;
        b.addEventListener('click', onClick);
        box.append(b);
      }
      el.append(box);
    };
    if (this.paths.length) {
      const list = document.createElement('select');
      list.id = 'ed-path-list';
      list.size = Math.min(6, this.paths.length + 1);
      list.append(new Option('＋ New path (click the ground)', '', !path, !path));
      this.paths.forEach((p, i) => list.append(new Option(pathLabel(p, i), p.id, p.id === this.current, p.id === this.current)));
      list.addEventListener('change', () => {
        if (!list.value) this.startNew();
        else {
          this.current = list.value;
          this.selected = -1;
          this.drawMarkers();
        }
        this.renderPane(el);
      });
      row('Paths', list);
    }
    if (!path) {
      // Settings for the next new path.
      row('New path is a', select('ed-path-kind', (Object.keys(KIND_LABELS) as PathKind[]).map((k) => [k, KIND_LABELS[k]] as const), this.kind, (v) => this.preset(v as PathKind)));
      if (this.kind !== 'route') row('Style', select('ed-path-style', styles, this.style, (v) => (this.style = v as PathStyle)));
      row('Width (m)', num('ed-path-width', this.width, 0.5, 30, 0.5, (v) => (this.width = v ?? this.width)));
      return;
    }
    const set = (label: string, patch: Partial<MapPath>) => this.commit(label, this.replace({ ...path, ...patch }));
    const g = pathGeometry(path);
    const race = pathUses(path, 'race');
    const info = document.createElement('div');
    info.className = 'ed-note';
    info.id = 'ed-path-info';
    info.textContent = `${path.points.length} points · ${Math.round(g.length)} m · ${path.closed ? 'a loop' : 'open (two ends)'}${path.oneWay ? ' · one-way' : ''}`;
    el.append(info);
    // Its length by number, and which end the next clicks add to.
    if (!path.closed) {
      const length = num('ed-path-length', Math.round(g.length * 10) / 10, 2, 5000, 0.1, (v) => {
        if (v === undefined) return;
        const next = pathWithLength(path, v, this.host.doc().terrain ?? null);
        if ('error' in next) {
          this.host.toast(`Can't set the length: ${next.error}`, true);
          return this.renderPane(el);
        }
        if (next !== path && this.commit('Path length', this.replace(next))) this.selected = next.points.length - 1;
      });
      row('Length (m)', length).title = 'Type a length: longer runs straight on from the last point, shorter ends where the path was that far along (Reverse direction works on the other end)';
      buttons([
        ['ed-path-extend-end', 'Add points at the end', 'The next clicks carry the path on from its last point', () => {
          this.prepend = false;
          this.selected = path.points.length - 1;
          this.drawMarkers();
          this.host.toast('Click the ground to carry the path on from its end');
        }],
        ['ed-path-extend-start', 'Add points at the start', 'The next clicks carry the path on backwards from its first point (green)', () => {
          this.selected = 0;
          this.prepend = true;
          this.drawMarkers();
          this.host.toast('Click the ground to carry the path on from its start');
        }],
      ]);
    }
    // Uses: one path can be several things at once.
    heading('Used as');
    for (const use of ['road', 'race', 'route'] as const) {
      const [label, title] = USE_LABELS[use];
      check(`ed-path-use-${use}`, label, title, pathUses(path, use), (on) => {
        const uses = on ? [...path.uses, use] : path.uses.filter((u) => u !== use);
        if (!uses.length) {
          this.host.toast('A path needs at least one use: remove it instead', true);
          return this.renderPane(el);
        }
        const patch: Partial<MapPath> = { uses: PATH_USE_ORDER.filter((u) => uses.includes(u)) };
        // A track is at least 5 m wide; a new one starts with the default settings.
        if (on && use === 'race') {
          if (path.width < 5) patch.width = 8;
          patch.race = path.race ?? { ...DEFAULT_RACE };
        }
        const what = on ? `Use path as ${use === 'race' ? 'the track' : `a ${use}`}` : `Path no longer ${use === 'race' ? 'the track' : `a ${use}`}`;
        // One track per map: this one takes over.
        const others = on && use === 'race' ? this.paths.filter((q) => q.id !== path.id && pathUses(q, 'race')) : [];
        const after = this.paths.map((q) => (q.id === path.id ? { ...q, ...patch } : others.includes(q) ? { ...q, uses: q.uses.filter((u) => u !== 'race') } : q)).filter((q) => q.uses.length);
        if (this.commit(what, after) && others.length) this.host.toast('This path is the track now (one per map)');
      });
    }
    buttons([
      [
        'ed-path-close',
        path.closed ? 'Open' : 'Close loop',
        path.closed ? 'Open the loop after the selected point (or between the last point and the first)' : 'Join the last point back to the first (or click the first point with the last selected)',
        () => this.setClosed(path, !path.closed),
      ],
      ['ed-path-reverse', 'Reverse direction', 'Run the path the other way: the way NPC cars lap it, one-way traffic and the order new points go in (a loop keeps its start)', () => this.reverse(path)],
      ['ed-path-remove', 'Remove path', 'Delete this path (undo brings it back)', () => {
        if (this.commit('Remove path', this.paths.filter((q) => q.id !== path.id))) this.startNew();
      }],
    ]);
    // The ground and the path (groundFit.ts): the ground brought to the path, or the path's points onto the ground.
    if (this.host.doc().terrain) {
      heading('Ground');
      const blend = () => this.host.blend?.() ?? GROUND_FIT_BLEND;
      buttons([
        ['ed-path-fit-ground', 'Fit ground to this path', 'Raise or lower the ground under and beside the path to meet its line, eased into the ground about (the ground changes; the path stays; props on the moved ground are re-bedded). One undo step', () => {
          const r = fitGroundToPathCommand(this.host.doc(), path.id, blend());
          if ('error' in r) return this.host.toast(`Can't fit the ground: ${r.error}`, true);
          if (this.host.run('Fit ground to path', r.command)) this.host.toast(`The ground fitted to the path: ${r.raised} point${r.raised === 1 ? '' : 's'} raised, ${r.lowered} lowered, up to ${r.most} m${groundFitRebedNote(r.rebedded)} · Ctrl+Z to undo`);
        }],
        ['ed-path-on-ground', 'Settle onto the ground', 'Put each of the path\'s points at the height of the ground there (the path moves; the ground stays). One undo step', () => {
          const r = settlePathOnGroundCommand(this.host.doc(), path.id);
          if ('error' in r) return this.host.toast(`Can't settle the path: ${r.error}`, true);
          if (this.host.run('Settle path onto the ground', r.command)) this.host.toast(`${r.moved} point${r.moved === 1 ? '' : 's'} put on the ground, up to ${r.most} m · Ctrl+Z to undo`);
        }],
      ]);
      row('Blend (m)', num('ed-path-fit-blend', blend(), GROUND_FIT_BLEND_RANGE.min, GROUND_FIT_BLEND_RANGE.max, 1, (v) => v !== undefined && this.host.setBlend?.(v))).title = 'How far from the path the ground is eased back into the ground about (0: only under it)';
    }
    row('Width (m)', num('ed-path-width', path.width, 0.5, 30, 0.5, (v) => v !== undefined && ((this.width = v), set('Path width', { width: v }))));
    check('ed-path-oneway', 'One-way (in the arrows’ direction)', 'Traffic only the way the arrows point: driving bots never take it the other way, and patrols never turn back on it', !!path.oneWay, (v) => set(v ? 'Make path one-way' : 'Make path two-way', { oneWay: v || undefined }));
    row('Speed limit (m/s, for driving bots)', num('ed-path-speed', path.speed, 2, 80, 1, (v) => set('Path speed limit', { speed: v }), true));
    if (pathUses(path, 'road')) {
      heading('Road');
      row('Style', select('ed-path-style', styles, path.style, (v) => ((this.style = v as PathStyle), set('Path style', { style: v as PathStyle }))));
      check('ed-path-lay', 'Lay into the ground', 'Level the ground under the path, blend its edges and paint it (worked out when the map loads, so the ground follows the path when you move it). Off: the path keeps its own height, like a raised track', path.lay, (v) => set(v ? 'Lay path into the ground' : 'Lay path on top', { lay: v }));
    }
    if (pathUses(path, 'river')) {
      heading('River');
      row('Water depth (m)', num('ed-path-river-depth', riverDepth(path), 0.2, 6, 0.1, (v) => v !== undefined && set('River depth', { river: { ...path.river, depth: v } }))).title = 'How deep the water stands over the bed. Up to 1 m players wade (slowed a little); deeper they swim';
      row('Current (m/s)', num('ed-path-river-current', riverCurrent(path), 0, 4, 0.5, (v) => v !== undefined && set('River current', { river: { ...path.river, current: v || undefined } }))).title = 'How hard the water pushes whoever wades or swims in it downstream. 0: none. Players wade at about 4 m/s, so 2 is a river you can still cross and 4 sweeps you along; down a waterfall it pushes twice as hard';
      row('Bed', select('ed-path-style', styles, path.style, (v) => ((this.style = v as PathStyle), set('River bed', { style: v as PathStyle })))).title = 'The ground the bed is painted (its style\'s ground: gravel, sand, dirt, stone)';
      const t = this.host.doc().terrain ?? null;
      const up = t ? riverUphill(t, path) : [];
      const falls = t ? (riverLine(t, path)?.falls ?? []) : [];
      const note = document.createElement('p');
      note.className = 'ed-note';
      note.id = 'ed-path-river-note';
      note.textContent = !t
        ? 'A river needs a terrain to carve its bed into.'
        : up.length
          ? `Runs uphill ${up.map((u) => `from ${Math.round(u.from)} m to ${Math.round(u.to)} m (up ${u.rise} m)`).join(', ')}: water does not climb, so the bed is dug through the rise there, a cutting that deep. Move those points lower, or draw it from its other end.`
          : `Runs level or downhill from its first point to its last (the arrows). Its bed is carved when the map loads; a river that ends in a lake joins it.${falls.length ? ` ${falls.length === 1 ? 'A waterfall' : `${falls.length} waterfalls`} on its way (${falls.map((f) => `${Math.round(f.drop * 10) / 10} m`).join(', ')}): where the ground drops 1.5 m or more at 35° or steeper.` : ''}`;
      el.append(note);
    }
    if (race) this.racePane(el, path, set, row, num, check, select, buttons);
    if (pathUses(path, 'route')) {
      heading('Route');
      const patrol = path.patrol ?? '';
      row(
        'NPC patrols walk it',
        select('ed-path-patrol', [['', path.closed ? 'Round and round (a loop)' : 'There and back (open)'], ['loop', 'Round and round'], ['back_and_forth', 'There and back']], patrol, (v) => set('Patrol style', { patrol: v ? (v as MapPath['patrol']) : undefined })),
      );
      const note2 = document.createElement('p');
      note2.className = 'ed-note';
      note2.textContent = 'Give an NPC squad the patrol order and pick this route in its inspector. Bots driving vehicles follow routes and roads heading their way.';
      el.append(note2);
    }
  }

  /**
   * The track's settings (the path's `race`): its NPC cars, their vehicle, the curbs, where the cars start and the
   * pit lane. Race mode is gone (2026-11-09): its laps, start grid, race vehicle and combat switch went from the
   * format too (v39).
   */
  private racePane(
    el: HTMLElement,
    path: MapPath,
    set: (label: string, patch: Partial<MapPath>) => boolean,
    row: (label: string, control: HTMLElement) => HTMLElement,
    num: (id: string, value: number | undefined, min: number, max: number, step: number, onChange: (v: number | undefined) => void) => HTMLInputElement,
    check: (id: string, label: string, title: string, value: boolean, onChange: (v: boolean) => void) => void,
    select: (id: string, options: readonly (readonly [string, string])[], value: string, onChange: (v: string) => void) => HTMLSelectElement,
    buttons: (list: [string, string, string, () => void][]) => void,
  ): void {
    const r: RaceSettings = { ...DEFAULT_RACE, ...path.race };
    const setRace = (label: string, patch: Partial<RaceSettings>) => set(label, { race: { ...r, ...patch } });
    const h = document.createElement('div');
    h.className = 'ed-note';
    h.style.fontWeight = '600';
    h.textContent = racePath(this.host.doc())?.id === path.id ? 'Track: NPC traffic (the green point is where the cars start)' : 'Track (no traffic: another path is the track)';
    el.append(h);
    const kept = RETIRED_LABEL(r.ambientVehicle);
    const vehicles = [...(kept ? [[r.ambientVehicle, kept] as const] : []), ...RACE_VEHICLES.map((v) => [v, VEHICLE_LABELS[v]] as const)];
    check('ed-path-curbs', 'Red and white curbs', 'Curbs along both edges of the track', r.curbs, (v) => setRace('Curbs', { curbs: v }));
    row('NPC cars (lap the track in every mode)', num('ed-path-ambient', r.ambient, 0, 12, 1, (v) => v !== undefined && setRace('NPC cars', { ambient: v })));
    if (r.ambient) row('NPC car', select('ed-path-ambient-vehicle', vehicles, r.ambientVehicle, (v) => setRace('NPC car', { ambientVehicle: v as RaceSettings['ambientVehicle'] })));
    // The track's cars are a retired vehicle: one button puts the vehicle they drive as in the map, with every one
    // of them placed on it.
    const old = isRetiredMount(r.ambientVehicle) ? r.ambientVehicle : undefined;
    if (old) {
      const to = VEHICLE_LABELS[liveMount(old) as (typeof RACE_VEHICLES)[number]] ?? liveMount(old);
      buttons([
        ['ed-path-replace-retired', `Replace the ${RETIRED_MOUNT_NAMES[old]} with ${to}`, `The ${RETIRED_MOUNT_NAMES[old]} is retired: this track's cars drive as ${to}. Puts that in the map (and every ${RETIRED_MOUNT_NAMES[old]} placed on it), one undo step`, () => {
          const c = replaceRetiredMountCommand(this.host.doc(), old);
          if (this.host.run(`Replace all ${RETIRED_MOUNT_NAMES[old]}`, c.command)) this.host.toast(`The track's cars are ${to}${c.placed ? `, and ${c.placed} placed on the map` : ''}`);
        }],
      ]);
    }
    buttons([
      ['ed-path-start', 'Start here', 'Move where the NPC cars start (and the default pit lane) to the selected point', () => {
        const i = this.selected;
        if (i <= 0) return this.host.toast('Select a point first (click it)');
        if (!path.closed) return this.host.toast('A point-to-point track starts at its first point: reverse it to start from the other end', true);
        if (set('Move the start', { points: [...path.points.slice(i), ...path.points.slice(0, i)] })) this.selected = 0;
      }],
      ['ed-path-pit', 'Pit lane here', 'Wrecked NPC cars come back just off the road beside the selected point (lined up behind it)', () => {
        const p = path.points[this.selected];
        const near = p && pathGeometry(path).nearest(p[0], p[2], 20);
        if (!p || !near) return this.host.toast('Select a point first (click it)');
        const off = path.width / 2 + 8;
        const rd = (v: number) => Math.round(v * 100) / 100;
        setRace('Pit lane', { pit: [rd(near.sample.x + near.sample.dz * off), rd(near.sample.y), rd(near.sample.z - near.sample.dx * off)] });
      }],
    ]);
  }
}

/** Uses in their usual order (so a path's list reads the same however it was ticked). */
const PATH_USE_ORDER: readonly PathUse[] = ['road', 'race', 'route', 'river'];
