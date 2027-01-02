import type { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Effect } from '@babylonjs/core/Materials/effect';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Constants } from '@babylonjs/core/Engines/constants';
import { BAY, BUILD_LEVELS, LEVEL_GRID_FADE, bayFrame, buildLimitRect, groundRegion, playableRect, rowLetters, terrainHeightAt, type AreaRect, type BayFrame, type EditRect, type MapDocument, type PlayRing, type TerrainData, type Vec3 } from '@tiletrigger/shared';

/**
 * The grid of the level being edited in green (owner, 2026-11-16: the working level reads at a glance; the level
 * list's highlight is the same green); the playable boundary's orange (as before), the build limit's white. One grid
 * only, on the level being edited, fading out a few bays from the pointer (the level view, docs/STRUCTURE_DESIGNER.md
 * section 17): the other levels have no grid of their own any more.
 */
export const GRID_ACTIVE = '#3ee08a';
const GRID = Color3.FromHexString(GRID_ACTIVE);
const BOUNDARY = new Color3(1, 0.55, 0.1);
const LIMIT = Color3.FromHexString('#eef3f8');
/** Every 4th line is a major one, drawn stronger. */
const MAJOR = 4;
/** The local grid moves in steps of this many cells (so it is rebuilt only when its centre moves that far). */
const STEP = 4;
/** The local grid's radius in cells: grows with the camera's distance from the level, within these. */
const MIN_RADIUS = 12;
const MAX_RADIUS = 40;
/** Round the pointer: the grid's radius in cells (past the fade and the step it moves by). */
const GRID_REACH = 8;
/** The scenery zone's band just outside the playable boundary (m): hatched, fading outwards. */
const BAND = 24;
/** The active level's tint round the pointer: its strongest alpha (a steady wash, nothing blinks). */
const TINT_ALPHA = 0.14;
/** Off the view: the fade's centre this far out, so the grid and tint vanish. */
const NOWHERE = 1e7;
/** The tint's square: this many steps a side (so it can lie on the ground). */
const TINT_STEPS = 10;

// The grid and the tint: vertex colours, faded by the distance from the pointer on the level (pointer: x, z, solid,
// gone; gone ≤ 0: no fade, the Full grid).
Effect.ShadersStore.ttLevelGridVertexShader = `
precision highp float;
attribute vec3 position;
attribute vec4 color;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec4 vColor;
varying vec2 vXZ;
void main(void) {
  vec4 w = world * vec4(position, 1.0);
  vXZ = w.xz;
  vColor = color;
  gl_Position = viewProjection * w;
}`;
Effect.ShadersStore.ttLevelGridFragmentShader = `
precision highp float;
uniform vec4 pointer;
varying vec4 vColor;
varying vec2 vXZ;
void main(void) {
  float k = 1.0;
  if (pointer.w > 0.0) {
    float t = clamp((distance(vXZ, pointer.xy) - pointer.z) / (pointer.w - pointer.z), 0.0, 1.0);
    k = 1.0 - t * t * (3.0 - 2.0 * t);
  }
  float a = vColor.a * k;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor.rgb, a);
}`;

type Rect = AreaRect;

/** What is drawn round the build area and stays there: the build limit, the playable boundary with its band, the bays' names. */
type AreaPart = 'limit' | 'boundary' | 'bays';

/**
 * MapMaker's build area (docs/BUILDING_KIT.md, "Where you can build"): one grid round the pointer, at the
 * level being edited (or the whole build area on demand: top bar Full grid), and two outlines that are always there:
 * the playable boundary (orange: the map's bounds, else its terrain's extent) and the build limit (white, dashed:
 * where placement stops), with a hatched "scenery zone" band just outside the boundary, since building there is
 * intended (owner, 2026-11-05). Cheap: the grid is one line system rebuilt only when its centre moves STEP cells, its
 * radius changes or the level does; the outlines and names only when their rectangle, the level or the ground they lie
 * on changes (an edit inside the map leaves them: docs/perf/2026-12-22-mapmaker-save.md).
 */
export class BuildAreaVisuals {
  /** Everything here (photo mode hides it). */
  readonly root: TransformNode;
  /** The grid alone (top bar Grid). */
  private readonly gridRoot: TransformNode;
  private grid?: LinesMesh;
  private gridKey = '';
  private gridMat?: ShaderMaterial;
  /** The active level's tint round the pointer (a square the shader fades to a disc). */
  private tint?: Mesh;
  private tintMat?: ShaderMaterial;
  private tintKey = '';
  /** Bumped when the ground under the grid changes (the grid and tint lie on it where it rises over the level). */
  private groundRev = 0;
  /** Where the pointer meets the level being edited (null: off the view). */
  private pointer: { x: number; z: number } | null = null;
  /** The meshes of the part being built (`outline`, `sideLabels` and the rest add to it). */
  private outlines: Mesh[] = [];
  /** Each part's meshes and what they were made for. */
  private readonly parts = new Map<AreaPart, { key: string; meshes: Mesh[] }>();
  /** Parts made since MapMaker opened (tests, tools/perf). */
  readonly redraws: Record<AreaPart, number> = { limit: 0, boundary: 0, bays: 0 };
  private full = false;
  private cellSize = 8;
  private levelHeight = 4;
  private level = 0;
  private limit: Rect = { min: [-2052, -2052], max: [2052, 2052] };
  /** The ground as drawn: outlines, band and labels lie on it where it rises above the level. */
  private ground: TerrainData | null = null;
  private builtGround: TerrainData | null | undefined = undefined;
  /** That ground's grid (its place, size and spacing), as text. */
  private groundGrid = '';
  private hatchMat?: StandardMaterial;
  private labelMats = new Map<string, { mat: StandardMaterial; aspect: number }>();

  constructor(private readonly scene: Scene) {
    this.root = new TransformNode('edBuildArea', scene);
    this.gridRoot = new TransformNode('edGridRoot', scene);
    this.gridRoot.parent = this.root;
  }

  /** How far the camera may roam: the build limit and a little more. */
  get reach(): number {
    return this.limit.max[0] + 120;
  }

  /** The map, its ground or the level changed: outlines now, the grid on the next update. */
  setMap(doc: MapDocument, level: number, ground: TerrainData | null): void {
    const { cellSize, levelHeight } = doc.classicStructure;
    this.cellSize = cellSize;
    this.levelHeight = levelHeight;
    this.level = level;
    this.limit = buildLimitRect(doc);
    const play = playableRect(doc);
    const frame = bayFrame(doc);
    const y = level * levelHeight;
    // Where the ground changed (null: all of it, or none before). A level below ground lies on its own floor, whatever
    // the ground over it does (`lift`): there only the ground's grid counts.
    const grid = ground ? `${ground.origin},${ground.cols},${ground.rows},${ground.spacing}` : '';
    const moved = ground === this.builtGround || (y < 0 && this.builtGround !== undefined) ? [] : groundRegion(this.builtGround ?? null, ground, 0);
    if (ground !== this.builtGround && (y >= 0 || grid !== this.groundGrid)) this.groundRev++;
    this.groundGrid = grid;
    this.builtGround = ground;
    this.ground = ground;
    const at = [cellSize, levelHeight, level, grid];
    const names = Math.max(6, cellSize);
    this.part('limit', JSON.stringify([at, this.limit]), moved, this.limit, names, () => this.buildLimitOutline(y));
    this.part('boundary', play ? JSON.stringify([at, play, doc.playArea?.outline]) : '', moved, play, 0, () => play && this.boundaryOutline(play, y, doc.playArea?.outline));
    const bays: Rect = { min: [(frame.west - 1) * BAY, (frame.north - frame.rows) * BAY], max: [(frame.west - 1 + frame.cols) * BAY, frame.north * BAY] };
    this.part('bays', JSON.stringify([at, frame]), moved, bays, 0, () => this.bayLabels(frame, y));
  }

  /**
   * One part, made again only when what it is made for (`key`) changed, or the ground did where it lies: on the edges of
   * `r` and outside them, `inset` m inside them too. (An edit's ground change is nearly always well inside the map: a
   * structure's Save used to make the outlines, their names and the names' picture again each time.)
   */
  private part(name: AreaPart, key: string, moved: readonly EditRect[] | null, r: Rect | null, inset: number, build: () => void): void {
    const had = this.parts.get(name);
    const under = moved === null || (!!r && moved.some((m) => m[0] <= r.min[0] + inset || m[1] <= r.min[1] + inset || m[2] >= r.max[0] - inset || m[3] >= r.max[1] - inset));
    if (had?.key === key && !under) return;
    for (const m of had?.meshes ?? []) m.dispose();
    this.outlines = [];
    build();
    this.parts.set(name, { key, meshes: this.outlines });
    this.redraws[name]++;
  }

  /** The bay names drawn now (for tests): every second row's letter and column's number, outside the north and west edges. */
  bayNames: { rows: string[]; cols: string[] } = { rows: [], cols: [] };

  /**
   * The bays' names (MapMaker 2a, shared editor/bayNames.ts): every second column's number outside the north edge and
   * every second row's letter outside the west edge, on the level being edited, as the mock draws them. One mesh and
   * one small texture for all of them (a big map has a hundred), steady (nothing blinks).
   */
  private bayLabels(f: BayFrame, y: number): void {
    const cols: [string, number, number][] = [];
    const rows: [string, number, number][] = [];
    const northZ = f.north * BAY;
    const westX = (f.west - 1) * BAY;
    for (let c = 0; c < f.cols; c += 2) cols.push([String(c + 1), (f.west + c) * BAY - BAY / 2, northZ + BAY * 0.55]);
    for (let r = 0; r < f.rows; r += 2) rows.push([rowLetters(r), westX - BAY * 0.55, (f.north - r) * BAY - BAY / 2]);
    this.bayNames = { rows: rows.map((r) => r[0]), cols: cols.map((c) => c[0]) };
    const all = [...cols, ...rows];
    if (!all.length || all.length > 600) return;
    const cw = 64;
    const ch = 40;
    const per = 16;
    const W = cw * per;
    const H = ch * Math.ceil(all.length / per);
    const tex = new DynamicTexture('edBayNamesTex', { width: W, height: H }, this.scene, true);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, W, H);
    ctx.font = `bold ${Math.round(ch * 0.72)}px sans-serif`;
    ctx.fillStyle = GRID_ACTIVE;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    all.forEach(([t], i) => ctx.fillText(t, (i % per) * cw + cw / 2, Math.floor(i / per) * ch + ch / 2));
    tex.update();
    tex.hasAlpha = true;
    const uvs: number[] = [];
    const indices: number[] = [];
    all.forEach((_, i) => {
      const k = i * 4;
      const u0 = ((i % per) * cw) / W;
      const u1 = u0 + cw / W;
      const v1 = 1 - (Math.floor(i / per) * ch) / H;
      const v0 = v1 - ch / H;
      uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
      indices.push(k, k + 2, k + 1, k, k + 3, k + 2);
    });
    // (MapMaker 2b, the 2a leftover: readable from the editor's usual distances.) Each name stands tilted up toward
    // the camera's usual side (the south), outside the edge it names, and grows with the camera's distance in steps
    // (no shimmer as it zooms): its near edge stays BAY_NAME_GAP off the build area, so it never covers a bay.
    const hh0 = BAY * 0.22;
    const hw0 = hh0 * (cw / ch);
    const cosT = Math.cos(BAY_NAME_TILT);
    const sinT = Math.sin(BAY_NAME_TILT);
    const layout = (k: number): number[] => {
      const out: number[] = [];
      const hh = hh0 * k;
      const hw = hw0 * k;
      all.forEach(([, x, z], i) => {
        // North names: from just past the north edge, outward. West names: right edge just past the west edge.
        const col = i < cols.length;
        const cx = col ? x : westX - BAY_NAME_GAP - hw;
        const zb = col ? northZ + BAY_NAME_GAP : z - hh * cosT;
        const ly = this.lift(cx, zb, y) + 0.15;
        const zt = zb + 2 * hh * cosT;
        const yt = ly + 2 * hh * sinT;
        out.push(cx - hw, ly, zb, cx + hw, ly, zb, cx + hw, yt, zt, cx - hw, yt, zt);
      });
      return out;
    };
    const positions = layout(1);
    const vd = new VertexData();
    vd.positions = positions;
    vd.uvs = uvs;
    vd.indices = indices;
    const mesh = new Mesh('edBayNames', this.scene);
    vd.applyToMesh(mesh, true);
    const mat = new StandardMaterial('edBayNamesMat', this.scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.useAlphaFromDiffuseTexture = true;
    mat.disableLighting = true;
    mat.specularColor = Color3.Black();
    mat.backFaceCulling = false;
    mat.alpha = 0.9;
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.applyFog = false;
    mesh.parent = this.gridRoot;
    let scale = 1;
    const cx = (f.west - 1 + f.cols / 2) * BAY;
    const cz = (f.north - f.rows / 2) * BAY;
    const fit = this.scene.onBeforeRenderObservable.add(() => {
      const cam = this.scene.activeCamera;
      if (!cam) return;
      const d = Math.hypot(cam.globalPosition.x - cx, cam.globalPosition.y - y, cam.globalPosition.z - cz);
      const k = bayNameScale(d);
      if (k === scale) return;
      scale = k;
      mesh.updateVerticesData(VertexBuffer.PositionKind, layout(k));
      mesh.refreshBoundingInfo();
      this.bayNameScale = k;
    });
    // Disposed with the outlines (its texture and material with it).
    mesh.onDisposeObservable.addOnce(() => {
      this.scene.onBeforeRenderObservable.remove(fit);
      mat.dispose();
      tex.dispose();
    });
    this.outlines.push(mesh);
  }

  /** The bay names' size now (for tests): 1 near, up to BAY_NAME_MAX far. */
  bayNameScale = 1;

  setGridVisible(on: boolean): void {
    this.gridRoot.setEnabled(on);
  }

  get gridFull(): boolean {
    return this.full;
  }

  /** The 4 m bay lines: in the one grid through the cells' middles, always (MapMaker 2a; the Build tool's alone before). */
  private bays = true;
  setBayGrid(on: boolean): void {
    if (this.bays === on) return;
    this.bays = on;
    this.gridKey = '';
  }
  get bayGrid(): boolean {
    return this.bays;
  }

  /** Top bar Full grid: the grid over the whole build area (no fade), or back to the one round the pointer. */
  setGridFull(on: boolean): void {
    this.full = on;
    this.gridKey = '';
  }

  /** Where the pointer meets the level being edited (hover.ts), or null off the view: the grid fades out from here. */
  setPointer(p: { x: number; z: number } | null): boolean {
    const was = this.pointer;
    if (was === p || (was && p && Math.abs(was.x - p.x) < 1e-3 && Math.abs(was.z - p.z) < 1e-3)) return false;
    this.pointer = p ? { x: p.x, z: p.z } : null;
    return true;
  }

  /** The whole grid without a fade: top bar Full grid, and always on a level below ground. */
  private get fullNow(): boolean {
    return this.full || this.level < 0;
  }

  /** What the grid shows now, for tests: the working level's colour, its height, the pointer it fades from, full or not. */
  gridState(): { active: string; y: number; pointer: { x: number; z: number } | null; full: boolean; fade: { solid: number; gone: number } } {
    return { active: GRID_ACTIVE, y: this.level * this.levelHeight, pointer: this.pointer && { ...this.pointer }, full: this.fullNow, fade: { ...LEVEL_GRID_FADE } };
  }

  /** The grid's and the tint's material (made once). */
  private shader(name: string, lines: boolean): ShaderMaterial {
    const m = new ShaderMaterial(name, this.scene, { vertex: 'ttLevelGrid', fragment: 'ttLevelGrid' }, { attributes: ['position', 'color'], uniforms: ['world', 'viewProjection', 'pointer'], needAlphaBlending: true });
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    m.alphaMode = Constants.ALPHA_COMBINE;
    if (lines) m.fillMode = Constants.MATERIAL_LineListDrawMode;
    return m;
  }

  /** Per frame: the grid round the pointer (rebuilt only when its centre moved far enough), its fade and the tint. */
  update(pos: Vec3, dir: Vec3): void {
    const cs = this.cellSize;
    const y = this.level * this.levelHeight;
    let cx = pos.x + dir.x * 60;
    let cz = pos.z + dir.z * 60;
    let dist = Math.abs(pos.y - y);
    if (Math.abs(dir.y) > 0.02) {
      const t = (y - pos.y) / dir.y;
      if (t > 0) {
        const tt = Math.min(t, 400);
        cx = pos.x + dir.x * tt;
        cz = pos.z + dir.z * tt;
        dist = tt;
      }
    }
    // (Round the pointer when it is on the view, so the grid is always there under it.)
    if (this.pointer) {
      cx = this.pointer.x;
      cz = this.pointer.z;
    }
    // (Round the pointer the grid only needs to reach past the fade, a few bays, and the step it moves by.)
    const radius = this.pointer ? GRID_REACH : Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, Math.ceil((dist * 1.1) / cs / STEP) * STEP));
    const lim = this.limit.max[0] / cs - 0.5;
    const snapC = (v: number) => Math.max(-lim, Math.min(lim, Math.round(v / cs / STEP) * STEP));
    const gx = snapC(cx);
    const gz = snapC(cz);
    // Below ground (owner, 2026-12-12: "hard to build in basement and below when unable to see ground floor structures
    // or the grid itself"): the whole grid, on the level's own floor, not a patch round the pointer.
    // (The working grid's own strong lines and bay lines, across the build area: the Full grid's are too faint under glass.)
    const full = this.fullNow;
    const under = full && !this.full;
    const key = `${full ? `full|${under}|${cs}|${y}|${lim}` : `${gx},${gz}|${radius}|${cs}|${y}|${lim}`}|${this.bays}|${this.groundRev}`;
    if (key !== this.gridKey) {
      this.gridKey = key;
      this.grid?.dispose(false, false);
      const lines: Vector3[][] = [];
      const colors: Color4[][] = [];
      if (under) this.underGrid(y, lines, colors);
      else if (full) this.fullGrid(y, lines, colors);
      else this.localGrid(gx, gz, radius, y, lines, colors);
      this.gridMat ??= this.shader('edGridMat', true);
      this.grid = CreateLineSystem('grid', { lines, colors, useVertexAlpha: true, material: this.gridMat }, this.scene);
      this.grid.isPickable = false;
      this.grid.parent = this.gridRoot;
    }
    // The fade: round the pointer (none with the Full grid); off the view the grid and tint go.
    const p = this.pointer;
    const { solid, gone } = LEVEL_GRID_FADE;
    this.gridMat?.setVector4('pointer', full ? new Vector4(0, 0, 0, 0) : p ? new Vector4(p.x, p.z, solid, gone) : new Vector4(NOWHERE, NOWHERE, solid, gone));
    this.updateTint(y);
  }

  /** The active level's tint: a faint green wash on its plane round the pointer, fading as the grid does. */
  private updateTint(y: number): void {
    const p = this.pointer;
    if (!p) {
      this.tint?.setEnabled(false);
      return;
    }
    if (!this.tint) {
      this.tintMat = this.shader('edLevelTintMat', false);
      const n = TINT_STEPS;
      const idx: number[] = [];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const k = j * (n + 1) + i;
        idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
      }
      const vd = new VertexData();
      vd.positions = new Array((n + 1) * (n + 1) * 3).fill(0);
      vd.indices = idx;
      vd.colors = Array.from({ length: (n + 1) * (n + 1) }, () => [GRID.r, GRID.g, GRID.b, TINT_ALPHA]).flat();
      const m = new Mesh('levelTint', this.scene);
      vd.applyToMesh(m, true);
      m.hasVertexAlpha = true;
      m.material = this.tintMat;
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = true;
      m.parent = this.gridRoot;
      this.tint = m;
    }
    const { solid, gone } = LEVEL_GRID_FADE;
    this.tintMat!.setVector4('pointer', new Vector4(p.x, p.z, solid, gone));
    this.tint.setEnabled(true);
    // A square round the pointer, lying on the level or on the ground where that rises above it (only when it moved).
    const key = `${p.x.toFixed(2)},${p.z.toFixed(2)},${y},${this.groundRev}`;
    if (key !== this.tintKey) {
      this.tintKey = key;
      const n = TINT_STEPS;
      const pos = new Float32Array((n + 1) * (n + 1) * 3);
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const x = p.x - gone + (2 * gone * i) / n;
        const z = p.z - gone + (2 * gone * j) / n;
        const k = (j * (n + 1) + i) * 3;
        pos[k] = x;
        pos[k + 1] = this.lift(x, z, y) + 0.02;
        pos[k + 2] = z;
      }
      this.tint.updateVerticesData(VertexBuffer.PositionKind, pos);
    }
  }

  /**
   * The one grid round (gx, gz): lines at cell edges ((i - 0.5) × cellSize), every 4th a major one, and with the Build
   * tool the bay lines through the cells' middles, fainter. The shader fades them out from the pointer.
   */
  private localGrid(gx: number, gz: number, radius: number, y: number, lines: Vector3[][], colors: Color4[][]): void {
    const cs = this.cellSize;
    const lim = this.limit.max[0] / cs + 0.5;
    const lo = (c: number) => Math.max(c - radius, -lim + 1);
    const hi = (c: number) => Math.min(c + radius + 1, lim);
    const line = (along: number, v: number, a: number) => {
      const [p0, p1] = along ? [(lo(gx) - 0.5) * cs, (hi(gx) - 0.5) * cs] : [(lo(gz) - 0.5) * cs, (hi(gz) - 0.5) * cs];
      const c = new Color4(GRID.r, GRID.g, GRID.b, a);
      // On the level, or on the ground where it rises above it (a hill, the bumps of a meadow): never under the grass.
      const pts = along ? this.drape(p0, v, p1, v, y, 0.04) : this.drape(v, p0, v, p1, y, 0.04);
      lines.push(pts);
      colors.push(pts.map(() => c));
    };
    for (const along of [0, 1]) {
      const a = along ? gz : gx;
      for (let i = lo(a); i <= hi(a); i++) {
        line(along, (i - 0.5) * cs, i % MAJOR === 0 ? 0.95 : 0.7);
        if (this.bays && i < hi(a)) line(along, i * cs, 0.45);
      }
    }
  }

  /**
   * A level below ground: the working grid's own lines (cell edges, every 4th a major one, and the bay lines through
   * the cells' middles) flat on the level's floor, across the ground's extent (the build area on a map with no ground).
   * In pieces a cell long: a line the length of the map, passing behind the camera, was dropped whole by some drivers.
   */
  private underGrid(y: number, lines: Vector3[][], colors: Color4[][]): void {
    const cs = this.cellSize;
    const g = this.ground;
    const lim = this.limit.max[0] / cs + 0.5;
    const cell = (m: number, up: boolean) => Math.max(-lim + 1, Math.min(lim, (up ? Math.ceil : Math.floor)(m / cs + 0.5) + (up ? 1 : -1)));
    const [x0, z0, x1, z1] = g
      ? [cell(g.origin[0], false), cell(g.origin[1], false), cell(g.origin[0] + (g.cols - 1) * g.spacing, true), cell(g.origin[1] + (g.rows - 1) * g.spacing, true)]
      : [-lim + 1, -lim + 1, lim, lim];
    const yy = y + 0.04;
    const PIECE = cs;
    const line = (along: boolean, v: number, from: number, to: number, a: number) => {
      const c = new Color4(GRID.r, GRID.g, GRID.b, a);
      for (let p = from; p < to - 1e-6; p += PIECE) {
        const q = Math.min(to, p + PIECE);
        lines.push(along ? [new Vector3(p, yy, v), new Vector3(q, yy, v)] : [new Vector3(v, yy, p), new Vector3(v, yy, q)]);
        colors.push([c, c]);
      }
    };
    const edge = (i: number) => (i - 0.5) * cs;
    for (const along of [false, true]) {
      const [lo, hi, from, to] = along ? [z0, z1, edge(x0), edge(x1)] : [x0, x1, edge(z0), edge(z1)];
      for (let i = lo; i <= hi; i++) {
        line(along, edge(i), from, to, i % MAJOR === 0 ? 0.95 : 0.7);
        if (this.bays && i < hi) line(along, i * cs, from, to, 0.45);
      }
    }
  }

  /** Every cell across the build area: minor lines faint, majors stronger (no fade). */
  private fullGrid(y: number, lines: Vector3[][], colors: Color4[][]): void {
    const cs = this.cellSize;
    const n = Math.round(this.limit.max[0] / cs - 0.5);
    const e = (n + 0.5) * cs;
    const yy = y + 0.03;
    for (let i = -n; i <= n + 1; i++) {
      const v = (i - 0.5) * cs;
      const c = new Color4(GRID.r, GRID.g, GRID.b, i % MAJOR === 0 ? 0.5 : 0.16);
      lines.push([new Vector3(v, yy, -e), new Vector3(v, yy, e)], [new Vector3(-e, yy, v), new Vector3(e, yy, v)]);
      colors.push([c, c], [c, c]);
    }
  }

  /** Height to draw at over (x, z): the level, or the ground where it rises above it. */
  private lift(x: number, z: number, y: number): number {
    // (A level below ground is drawn on its own floor, seen through the glass ground: not draped on the grass over it.)
    if (y < 0) return y;
    const g = this.ground ? terrainHeightAt(this.ground, x, z) : null;
    return g === null ? y : Math.max(y, g);
  }

  /** a → b on the level, following the ground where it rises above it, `up` m above that. */
  private drape(ax: number, az: number, bx: number, bz: number, y: number, up: number): Vector3[] {
    const len = Math.hypot(bx - ax, bz - az);
    // (Below ground the line lies flat on its level: two points.)
    const n = this.ground && y >= 0 ? Math.max(1, Math.ceil(len / Math.max(1, this.ground.spacing))) : 1;
    const pts: Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n;
      const z = az + ((bz - az) * i) / n;
      pts.push(new Vector3(x, this.lift(x, z, y) + up, z));
    }
    return pts;
  }

  /** A line system here, and a faint copy drawn over everything, so hills and buildings never hide it. */
  private outline(name: string, lines: Vector3[][], color: Color3, xray: number): void {
    const m = CreateLineSystem(name, { lines }, this.scene);
    m.color = color;
    m.isPickable = false;
    // Fog would hide the build limit, 2 km out.
    m.applyFog = false;
    m.parent = this.root;
    this.outlines.push(m);
    if (!xray) return;
    const over = CreateLineSystem(`${name}Over`, { lines }, this.scene);
    over.color = color;
    over.alpha = xray;
    over.isPickable = false;
    over.renderingGroupId = 1;
    over.applyFog = false;
    over.parent = this.root;
    this.outlines.push(over);
  }

  /** The build limit: a dashed white rectangle on the level, posts at its corners spanning the levels a tile may take. */
  private buildLimitOutline(y: number): void {
    const cs = this.cellSize;
    const [x0, z0] = this.limit.min;
    const [x1, z1] = this.limit.max;
    const dashes: Vector3[][] = [];
    // A dash per cell along each side, 5/8 of the cell long.
    const dash = cs * 0.625;
    for (let t = x0; t < x1 - 1e-6; t += cs) {
      const t1 = Math.min(t + dash, x1);
      dashes.push(this.drape(t, z0, t1, z0, y, 0.1), this.drape(t, z1, t1, z1, y, 0.1));
    }
    for (let t = z0; t < z1 - 1e-6; t += cs) {
      const t1 = Math.min(t + dash, z1);
      dashes.push(this.drape(x0, t, x0, t1, y, 0.1), this.drape(x1, t, x1, t1, y, 0.1));
    }
    const bottom = BUILD_LEVELS.min * this.levelHeight;
    const top = (BUILD_LEVELS.max + 1) * this.levelHeight;
    const posts: Vector3[][] = [];
    for (const [x, z, sx, sz] of [[x0, z0, 1, 1], [x1, z0, -1, 1], [x1, z1, -1, -1], [x0, z1, 1, -1]] as const) {
      posts.push([new Vector3(x, bottom, z), new Vector3(x, top, z)]);
      // Ticks at the lowest and highest level, pointing in along both sides.
      for (const h of [bottom, top]) posts.push([new Vector3(x + sx * cs, h, z), new Vector3(x, h, z), new Vector3(x, h, z + sz * cs)]);
    }
    this.outline('buildLimit', dashes, LIMIT, 0.4);
    this.outline('buildLimitPosts', posts, LIMIT, 0);
    // Its name, just inside each side.
    const size = Math.max(6, cs);
    this.sideLabels('BUILD LIMIT', 'limit', { min: [x0 + size, z0 + size], max: [x1 - size, z1 - size] }, y, size, '#eef3f8');
  }

  /** The playable boundary (`drawn`: its outline, else the rectangle): orange at the level and 6 m up with corner posts, and the scenery band outside it. */
  private boundaryOutline(r: Rect, y: number, drawn?: PlayRing): void {
    const [x0, z0] = r.min;
    const [x1, z1] = r.max;
    const corners: PlayRing = drawn ?? [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const loop = (up: number) => corners.map(([ax, az], i) => this.drape(ax, az, ...corners[(i + 1) % corners.length]!, y, up));
    const posts = corners.map(([x, z]) => [new Vector3(x, this.lift(x, z, y) + 0.05, z), new Vector3(x, this.lift(x, z, y) + 6, z)]);
    this.outline('bounds', loop(0.12), BOUNDARY, 0.45);
    this.outline('boundsTop', [...loop(6), ...posts], BOUNDARY, 0);
    this.sceneryBand(r, y);
    // Sized to the map, so it reads from a view of the whole of it.
    const size = Math.max(3, Math.min(8, Math.min(x1 - x0, z1 - z0) / 24));
    this.sideLabels('SCENERY ZONE · building here is fine', 'scenery', { min: [x0 - BAND / 2, z0 - BAND / 2], max: [x1 + BAND / 2, z1 + BAND / 2] }, y, size, '#ffc48a');
  }

  /** A hatched orange band round the boundary, fading out over BAND m: what lies outside is scenery, not an error. */
  private sceneryBand(r: Rect, y: number): void {
    const [x0, z0] = r.min;
    const [x1, z1] = r.max;
    const w = BAND;
    const inner = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const outer = [[x0 - w, z0 - w], [x1 + w, z0 - w], [x1 + w, z1 + w], [x0 - w, z1 + w]];
    const positions: number[] = [];
    const colors: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const step = Math.max(2, this.ground?.spacing ?? Infinity);
    for (let s = 0; s < 4; s++) {
      const e = (s + 1) % 4;
      const [ia, ib, oa, ob] = [inner[s]!, inner[e]!, outer[s]!, outer[e]!];
      // Strips across the band, so it lies on the ground where that rises above the level.
      const n = Number.isFinite(step) ? Math.max(1, Math.ceil(Math.hypot(ib[0]! - ia[0]!, ib[1]! - ia[1]!) / step)) : 1;
      const base = positions.length / 3;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        for (const [a, b, alpha] of [[ia, ib, 1], [oa, ob, 0]] as const) {
          const x = a[0]! + (b[0]! - a[0]!) * t;
          const z = a[1]! + (b[1]! - a[1]!) * t;
          positions.push(x, this.lift(x, z, y) + 0.08, z);
          colors.push(1, 1, 1, alpha);
          uvs.push(x / 6, z / 6);
        }
        if (i) {
          const k = base + (i - 1) * 2;
          indices.push(k, k + 2, k + 3, k, k + 3, k + 1);
        }
      }
    }
    const vd = new VertexData();
    vd.positions = positions;
    vd.indices = indices;
    vd.colors = colors;
    vd.uvs = uvs;
    const mesh = new Mesh('sceneryBand', this.scene);
    vd.applyToMesh(mesh);
    mesh.hasVertexAlpha = true;
    mesh.material = this.hatch();
    mesh.isPickable = false;
    mesh.parent = this.root;
    this.outlines.push(mesh);
  }

  private hatch(): StandardMaterial {
    if (this.hatchMat) return this.hatchMat;
    const tex = new DynamicTexture('edHatchTex', { width: 64, height: 64 }, this.scene, true);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, 64, 64);
    ctx.strokeStyle = 'rgba(255,255,255,1)';
    ctx.lineWidth = 10;
    // Diagonal stripes that tile.
    for (const o of [-64, 0, 64]) {
      ctx.beginPath();
      ctx.moveTo(o, 64);
      ctx.lineTo(o + 64, 0);
      ctx.stroke();
    }
    tex.update();
    tex.hasAlpha = true;
    tex.wrapU = Texture.WRAP_ADDRESSMODE;
    tex.wrapV = Texture.WRAP_ADDRESSMODE;
    const mat = new StandardMaterial('edHatchMat', this.scene);
    mat.diffuseTexture = tex;
    mat.useAlphaFromDiffuseTexture = true;
    mat.diffuseColor = Color3.Black();
    mat.emissiveColor = BOUNDARY;
    mat.specularColor = Color3.Black();
    mat.disableLighting = true;
    mat.backFaceCulling = false;
    mat.alpha = 0.5;
    this.hatchMat = mat;
    return mat;
  }

  /** A text material (made once per text). */
  private label(text: string, colour: string): { mat: StandardMaterial; aspect: number } {
    const have = this.labelMats.get(text);
    if (have) return have;
    const h = 64;
    const font = `bold ${h * 0.62}px sans-serif`;
    const probe = document.createElement('canvas').getContext('2d')!;
    probe.font = font;
    const w = Math.ceil(probe.measureText(text).width + h * 0.6);
    const tex = new DynamicTexture(`edLabel_${text}`, { width: w, height: h }, this.scene, true);
    const ctx = tex.getContext() as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, w, h);
    ctx.font = font;
    ctx.fillStyle = colour;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2);
    tex.update();
    tex.hasAlpha = true;
    const mat = new StandardMaterial(`edLabelMat_${text}`, this.scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.useAlphaFromDiffuseTexture = true;
    mat.disableLighting = true;
    mat.specularColor = Color3.Black();
    mat.backFaceCulling = false;
    mat.alpha = 0.85;
    const made = { mat, aspect: w / h };
    this.labelMats.set(text, made);
    return made;
  }

  /** `text` flat on the ground at the middle of each side of `r`, drawn over everything. */
  private sideLabels(text: string, name: string, r: Rect, y: number, height: number, colour: string): void {
    const { mat, aspect } = this.label(text, colour);
    const [x0, z0] = r.min;
    const [x1, z1] = r.max;
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    // Each label's middle and its "up": north on the north and south sides, west on the others, so all of them read
    // from MapMaker's usual view (from the south, looking north), the side ones bottom to top.
    const sides: [number, number, number, number][] = [[mx, z1, 0, 1], [x1, mz, -1, 0], [mx, z0, 0, 1], [x0, mz, -1, 0]];
    const width = height * aspect;
    for (const [cx, cz, ux, uz] of sides) {
      // Right of the text = up turned a quarter clockwise seen from above.
      const rx = uz;
      const rz = -ux;
      // Over the ground at its middle, and drawn over everything (hills and backdrops would hide it).
      const ly = this.lift(cx, cz, y) + 0.3;
      const corner = (s: number, t: number) => [cx + rx * s * width / 2 + ux * t * height / 2, ly, cz + rz * s * width / 2 + uz * t * height / 2];
      const positions = [...corner(-1, -1), ...corner(1, -1), ...corner(1, 1), ...corner(-1, 1)];
      const vd = new VertexData();
      vd.positions = positions;
      vd.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
      vd.indices = [0, 2, 1, 0, 3, 2];
      const mesh = new Mesh(`edLabel_${name}`, this.scene);
      vd.applyToMesh(mesh);
      mesh.material = mat;
      mesh.isPickable = false;
      mesh.renderingGroupId = 1;
      mesh.applyFog = false;
      mesh.parent = this.root;
      this.outlines.push(mesh);
    }
  }
}

/** How far the bay names stand off the build area's edge (m), and how far they lean back from upright toward the sky. */
const BAY_NAME_GAP = 0.4;
const BAY_NAME_TILT = (50 * Math.PI) / 180;
/** The most the bay names grow, far out. */
const BAY_NAME_MAX = 2.5;
/** The bay names' size for a camera `d` m from the map's middle: 1 up to 40 m, then with the distance, in quarter steps. */
export const bayNameScale = (d: number): number => Math.min(BAY_NAME_MAX, Math.max(1, Math.round((d / 40) * 4) / 4));
