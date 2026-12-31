import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { GLASS, destructibleBox, glassBlocks, glassCracks, rayOBox, windowPanes, type GlassKind, type MapDocument, type OBox, type Vec3 } from '@tiletrigger/shared';
import { cloudReady } from './cloudShadows.ts';
import { perfOn } from './perfSwitches.ts';
import { skyReflection } from './reflections.ts';
import { hidesShading } from './shadingVeil.ts';

/**
 * How glass is drawn. Every pane in a map (glass in windows, glass blocks and
 * the older Window pane destructibles) is a thin instance of one unit box in a
 * shared material per tint:
 *
 * - see-through with a slight tint, nearly clear face on (one sees who stands
 *   behind it: owner, 2026-12-28) and more opaque towards
 *   grazing angles (Fresnel opacity), a little darker and greener at its edges
 *   (a small edge texture, like the thickness of float glass seen at the rim);
 * - a Fresnel reflection of the map's sky picture (no render target: it shares
 *   the backdrop's texture) and a sharp specular glint from the lights.
 *
 * Panes are grouped in 32 m squares, one mesh per square and tint, so the
 * transparent pass sorts them by distance against water and effects, and
 * squares out of view are culled. A building full of windows is a handful of
 * draw calls. Bulletproof glass frosts as it cracks (per-instance colour) and
 * keeps a star crack where each round struck (one thin-instanced decal mesh);
 * broken panes drop out (zero scale) and shatter into shards (the game view).
 */

/** Edge length of the squares panes are grouped in (m). */
const CHUNK = 32;
/** The glass's chunks are squares this wide (m; view.ts glassForView reads their keys). */
export const GLASS_CHUNK = CHUNK;
/** The sash bars cast their shadow by squares this wide (m): a broken window changes its own square's alone. */
const BAR_SHADOW_SQUARE = 64;
/** Crack decals kept (oldest reused first). */
const MAX_CRACKS = 192;
/** The glass material's opacity, and the share of it a pane has at its rim (the edge texture): about 30 %. */
export const GLASS_ALPHA = 0.32;
const GLASS_RIM = 0.92;
/**
 * What a pane adds to what is behind it: the share of GLASS_ALPHA in its middle, and seen along it, at a flat slant, how
 * opaque it gets and how much of the sky it mirrors. High mixes the pane in before the picture is toned (`linear`), Low
 * and Medium after (`toned`: the middle covers about 5 %, owner, 2026-12-28): there the same little share of sunlit glass
 * or bright sky all but hides dark leaves. So High's are smaller (FROSTED-LEAVES, docs/LOOK.md).
 */
export const GLASS_LOOK = {
  toned: { middle: 0.17, opaque: 0.42, mirror: 0.55 },
  linear: { middle: 0.05, opaque: 0.05, mirror: 0.2 },
} as const;
/**
 * Bulletproof glass cracked all over: the share of GLASS_ALPHA its middle has then (`cover`), and how white it is, times its
 * own colour (`white`), by day and in dim light (dayLight). Low and Medium cover a third. High mixes the pane in before the
 * picture is toned, where white hides far more, so it covers a fifth and is as white as a white wall in the same light: it
 * leaves as much of what is behind it as Low does, at every step of cracking, and its rim, solid by then, doesn't glow. At
 * night the picture is lifted, and white outshone the lit walls: there it is duller than its own colour on every quality.
 */
export const CRACKED = {
  toned: { cover: { day: 1.02, dim: 1.02 }, white: { day: 1.5, dim: 0.75 } },
  linear: { cover: { day: 0.65, dim: 0.95 }, white: { day: 1, dim: 0.75 } },
} as const;
/** High doesn't bleach the pane's blue-green as Low does (GLASS.tint): red up a little, blue down. */
const BLEACH: readonly [number, number, number] = [1.05, 0.99, 0.98];
/** Sky light and sunlight together: at and under the first it is night to a cracked pane, from the second on day. */
const DIM_LIGHT = 0.85;
const DAY_LIGHT = 1.1;

/**
 * 0 in dim light (night, late dusk) to 1 by day, by the scene's own lights; 1 where there is no sky light. Under the moon,
 * the one blue light, always 0: in a room without lamps the sky light is raised (indoorFill.ts), and is still the night's.
 */
export function dayLight(scene: Scene): number {
  const sky = scene.getLightByName('hemi');
  const sun = scene.getLightByName('sun');
  if (!sky) return 1;
  const c = sun?.diffuse;
  const all = sky.intensity + (c ? sun.intensity * (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) : 0);
  const moon = c ? clamp01((c.b - c.r - 0.1) / 0.2) : 0;
  return clamp01((all - DIM_LIGHT) / (DAY_LIGHT - DIM_LIGHT)) * (1 - moon);
}
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/** A bulletproof pane's colour and cover, times a whole one's, cracked `c` of the way (0 whole, 1 all over) in this light. */
export function crackedLook(kind: 'toned' | 'linear', c: number, day: number): [r: number, g: number, b: number, cover: number] {
  const { cover, white } = CRACKED[kind];
  const lit = (k: 0 | 1 | 2) => 1 + c * ((white.dim + (white.day - white.dim) * day) * (kind === 'linear' ? BLEACH[k] : 1) - 1);
  return [lit(0), lit(1), lit(2), 1 + c * ((cover.dim + (cover.day - cover.dim) * day) / GLASS_LOOK[kind].middle - 1)];
}

/** A pane's colour and cover, times a whole one's: only bulletproof glass that stands cracks. */
const paneLook = (scene: Scene, kind: PaneLook['kind'], health: number, day: number): [r: number, g: number, b: number, cover: number] =>
  crackedLook(mixing(scene), health <= 0 || kind !== 'reinforced' ? 0 : glassCracks(health), day);

/** Whether the light changed enough for the cracked panes to be drawn anew: steps too small to see, and the ends. */
const lightTurned = (day: number, drawn: number): boolean => Math.abs(day - drawn) > 0.02 || (day !== drawn && (day === 0 || day === 1));

/**
 * A pane drawn as a box of its own (a block a mover carries, or in MapMaker) instead of an instance: the same material, and
 * the same look on its corners as an instance has. Returns what follows its health, for every picture.
 */
export function glassBox(body: Mesh, kind: PaneLook['kind'], tint: string = GLASS.tint): (health: number) => void {
  const scene = body.getScene();
  body.material = glassMaterial(scene, tint);
  body.hasVertexAlpha = true;
  const corners = body.getTotalVertices();
  const colors = new Float32Array(corners * 4).fill(1);
  body.setVerticesData(VertexBuffer.ColorKind, colors, true);
  let shown = 100;
  let drawn = 1;
  return (health) => {
    const day = kind === 'reinforced' && health > 0 && health < 100 ? dayLight(scene) : drawn;
    if (health === shown && !lightTurned(day, drawn)) return;
    shown = health;
    drawn = day;
    body.setEnabled(health > 0);
    const look = paneLook(scene, kind, health, day);
    for (let i = 0; i < corners; i++) colors.set(look, i * 4);
    body.updateVerticesData(VertexBuffer.ColorKind, colors);
  };
}

/** GLASS_LOOK's for a scene (High tones its picture as a pass of its own). */
export const glassLook = (scene: Scene): (typeof GLASS_LOOK)['toned' | 'linear'] => GLASS_LOOK[mixing(scene)];
const mixing = (scene: Scene): 'toned' | 'linear' => (scene.imageProcessingConfiguration.applyByPostProcess ? 'linear' : 'toned');

/** The shared glass material for a tint (one per tint per scene). */
export function glassMaterial(scene: Scene, tint: string = GLASS.tint): StandardMaterial {
  const name = `glassMat_${tint}`;
  const have = scene.getMaterialByName(name) as StandardMaterial | null;
  if (have) return have;
  const m = new StandardMaterial(name, scene);
  const c = Color3.FromHexString(tint);
  m.diffuseColor = c;
  m.specularColor = new Color3(0.9, 0.9, 0.9);
  m.specularPower = 256;
  m.emissiveColor = c.scale(0.05);
  // The edge texture: alpha (and a slightly darker, greener colour) rises at the rim of each pane.
  m.diffuseTexture = edgeTexture(scene);
  m.diffuseTexture.hasAlpha = true;
  m.useAlphaFromDiffuseTexture = true;
  m.alpha = GLASS_ALPHA;
  m.useSpecularOverAlpha = true;
  m.useReflectionOverAlpha = true;
  m.backFaceCulling = false;
  // See-through, so it writes no depth: panes are drawn chunk by chunk, sorted by the chunk's distance, and with depth
  // writes a nearer chunk drawn first hid the panes behind it until the order flipped as you moved (windows behind
  // windows popping in and out: Flatpack Depot's showroom over the warehouse). Without, every pane blends, in any
  // order (one tint: the same result), and what is behind glass still shows through it.
  m.disableDepthWrite = true;
  // Babylon adds the Fresnel opacity on top: about nothing face on ("right"), most of the way to opaque edge on ("left").
  const look = glassLook(scene);
  m.opacityFresnelParameters = new FresnelParameters({ leftColor: new Color3(look.opaque, look.opaque, look.opaque), rightColor: new Color3(0.0, 0.0, 0.0), bias: 0, power: 3 });
  const sky = skyReflection(scene);
  if (sky) {
    m.reflectionTexture = sky;
    // About 3 % face on (real glass is ~4 %), up to half a mirror at grazing angles (GLASS_LOOK): the sky shows in a window without hiding the room.
    m.reflectionFresnelParameters = new FresnelParameters({ leftColor: new Color3(look.mirror, look.mirror, look.mirror), rightColor: new Color3(0.03, 0.03, 0.03), bias: 0, power: 3.6 });
  }
  // High's corner shading is worked out from what stands behind the pane: laid over the pane's own light too, it drew
  // the gaps between leaves into the mirrored sky, and trees looked snowed on. What a pane covers takes none.
  return hidesShading(m);
}

/** A pane's rim: a soft frame of more opaque, darker glass (64 px, made in code once per scene). */
function edgeTexture(scene: Scene): Texture {
  const have = scene.getTextureByName('glassEdgeTex') as Texture | null;
  if (have) return have;
  const { middle } = glassLook(scene);
  const n = 64;
  const px = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n;
      const v = (y + 0.5) / n;
      const d = Math.min(u, 1 - u, v, 1 - v);
      // 1 at the rim, easing to 0 a few percent in.
      const t = Math.min(1, d / 0.045);
      const rim = 1 - t * t * (3 - 2 * t);
      const i = (y * n + x) * 4;
      px[i] = Math.round(255 * (1 - rim * 0.45));
      px[i + 1] = Math.round(255 * (1 - rim * 0.3));
      px[i + 2] = Math.round(255 * (1 - rim * 0.38));
      px[i + 3] = Math.round(255 * (middle + rim * (GLASS_RIM - middle)));
    }
  }
  const tex = RawTexture.CreateRGBATexture(px, n, n, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  tex.name = 'glassEdgeTex';
  tex.wrapU = tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  return tex;
}

/**
 * A star crack round a punched hole (white cracks on clear, 128 px): jagged
 * radial cracks that thin out, broken rings of the spider web between them,
 * and a crushed, dark spot where the round struck. Drawn in code once per
 * scene (anti-aliased lines into a pixel buffer).
 */
function crackTexture(scene: Scene): Texture {
  const have = scene.getTextureByName('glassCrackTex') as Texture | null;
  if (have) return have;
  const n = 128;
  const alpha = new Float32Array(n * n);
  const c = n / 2;
  let seed = 917;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const line = (x0: number, y0: number, x1: number, y1: number, width: number, a: number) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len2 = dx * dx + dy * dy || 1;
    const r = width / 2 + 1;
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - r)); y <= Math.min(n - 1, Math.ceil(Math.max(y0, y1) + r)); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - r)); x <= Math.min(n - 1, Math.ceil(Math.max(x0, x1) + r)); x++) {
        const t = Math.max(0, Math.min(1, ((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / len2));
        const d = Math.hypot(x + 0.5 - (x0 + dx * t), y + 0.5 - (y0 + dy * t));
        const cover = Math.max(0, Math.min(1, width / 2 + 0.5 - d)) * a;
        const i = y * n + x;
        if (cover > alpha[i]!) alpha[i] = cover;
      }
    }
  };
  // Radial cracks, each a jagged line that thins out.
  const rays = 11;
  for (let k = 0; k < rays; k++) {
    const len = c * (0.55 + rnd() * 0.42);
    let x = c;
    let y = c;
    let ang = (k / rays) * Math.PI * 2 + rnd() * 0.4;
    const steps = 6;
    for (let st = 1; st <= steps; st++) {
      ang += (rnd() - 0.5) * 0.35;
      const r = (len * st) / steps;
      const nx = c + Math.cos(ang) * r;
      const ny = c + Math.sin(ang) * r;
      line(x, y, nx, ny, Math.max(0.7, 2.2 - st * 0.28), 0.95 - st * 0.1);
      x = nx;
      y = ny;
    }
  }
  // Broken rings between neighbouring rays (the spider web).
  for (const ring of [0.22, 0.4]) {
    for (let k = 0; k < rays; k++) {
      if (rnd() < 0.3) continue;
      const a0 = (k / rays) * Math.PI * 2 + rnd() * 0.2;
      const a1 = a0 + ((Math.PI * 2) / rays) * (0.7 + rnd() * 0.3);
      const r = c * ring * (0.85 + rnd() * 0.3);
      line(c + Math.cos(a0) * r, c + Math.sin(a0) * r, c + Math.cos(a1) * r * (0.9 + rnd() * 0.2), c + Math.sin(a1) * r * (0.9 + rnd() * 0.2), 1, 0.75 - ring * 0.6);
    }
  }
  const px = new Uint8Array(n * n * 4);
  const hole = c * 0.16;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c) / hole;
      // The crushed spot: a dark hole inside a frosted ring that fades out.
      const dark = d < 0.4 ? 1 : d < 0.55 ? (0.55 - d) / 0.15 : 0;
      const frost = d < 1 ? Math.min(1, (1 - d) / 0.5) * 0.9 : 0;
      const a = Math.max(alpha[i]!, frost, dark);
      const v = Math.round(255 * (0.93 - dark * 0.77));
      px[i * 4] = v;
      px[i * 4 + 1] = Math.min(255, v + 4);
      px[i * 4 + 2] = Math.min(255, v + 6);
      px[i * 4 + 3] = Math.round(255 * a);
    }
  }
  const tex = RawTexture.CreateRGBATexture(px, n, n, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  tex.name = 'glassCrackTex';
  tex.hasAlpha = true;
  tex.wrapU = tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  return tex;
}

export interface PaneLook {
  /** Scenario index (state and events). */
  index: number;
  box: OBox;
  kind: GlassKind | 'pane';
  tint: string;
  /** A Window pane destructible: drawn with its cross frame. */
  framed: boolean;
  /** Health % it starts at (0 for glass blocks hidden at the start). */
  start: number;
  /** A window pane's sash bars (sim/glass.ts GlassPane `bars`): drawn here, gone with the glass, back with it. */
  bars?: { box: OBox; tint: string | null }[];
}

/** A tint's sash bars, one thin-instanced mesh; or a square's, one no camera draws, for their shadow. */
interface BarSet {
  mesh: Mesh;
  matrices: Float32Array;
}

interface Chunk {
  mesh: Mesh;
  matrices: Float32Array;
  colors: Float32Array;
  count: number;
}

interface Pane extends PaneLook {
  chunk: Chunk;
  slot: number;
  /** Frame instances (mullion, transom) in the frame mesh, for framed panes. */
  frame: number;
  shown: number;
  /** Where its sash bars are drawn: [the tint's set, instance] for each. */
  barSlots: [BarSet, number][];
  /** Where they cast their shadow: [the square's set, instance] for each (none: the drawn ones cast). */
  shadeSlots: [BarSet, number][];
}

interface Crack {
  pane: number;
  matrix: Float32Array;
}

/** The cracks showing: one mesh, an instance (a matrix) each, in the list's order. */
interface CrackSheet {
  mesh: Mesh;
  matrices: Float32Array;
  list: Crack[];
}

/**
 * Every pane of glass in a map, instanced. Built with the map; `apply`
 * follows the replicated health of each pane, `strike` puts a crack where a
 * round stopped on a pane.
 */
export class GlassVisuals {
  /** Chunks a frame's apply changed (reused across frames). */
  private readonly dirty = new Set<Chunk>();
  private panes: Pane[] = [];
  private readonly byIndex = new Map<number, Pane>();
  private chunks: Chunk[] = [];
  private frames: { mesh: Mesh; matrices: Float32Array } | null = null;
  private bars = new Map<string, BarSet>();
  /**
   * The bars' shadow, a mesh a square that no camera draws. As one mesh for the map the bars were drawn into all three of High's shadow
   * maps in every picture (2,726 bars, 92k triangles on St. Jasper's), because the shadow cache keeps a thin-instanced mesh
   * only when it says when its copies change (`thinVersion`: stillCasters.ts). These say so, and a window that breaks has only the
   * maps drawn again that its square is in: about 14 a minute in a match of 64 (docs/perf/2026-12-28-lying-about).
   * `?perfoff=barshadows`: the drawn bars cast, as before.
   */
  private barShade: BarSet[] = [];
  private readonly barsDirty = new Set<BarSet>();
  private cracks: CrackSheet | null = null;
  /** The light the cracked panes are drawn for (dayLight), and whether any pane here can crack. */
  private day = 1;
  private cracking = false;

  constructor(private readonly scene: Scene) {}

  /**
   * (Re)build for this map. In play every kind of pane is drawn here; MapMaker
   * (`windowsOnly`) draws its entities itself, so only the window glass.
   */
  build(map: MapDocument, opts: { windowsOnly?: boolean; skip?: ReadonlySet<string> } = {}): void {
    this.dispose();
    if (this.scene.isDisposed) return;
    const looks: PaneLook[] = windowPanes(map).map((p, k) => ({ index: map.entities.length + k, box: p.box, kind: p.kind, tint: GLASS.tint, framed: false, start: 100, ...(p.bars ? { bars: p.bars } : {}) }));
    if (!opts.windowsOnly) {
      for (const p of glassBlocks(map)) {
        if (p.entity === undefined || opts.skip?.has(p.id)) continue;
        const e = map.entities[p.entity];
        looks.push({ index: p.entity, box: p.box, kind: p.kind, tint: p.tint ?? GLASS.tint, framed: false, start: e?.kind === 'block' && e.startHidden ? 0 : 100 });
      }
      map.entities.forEach((e, i) => {
        if (e.kind === 'destructible' && e.model === 'glass') looks.push({ index: i, box: destructibleBox(e), kind: 'pane', tint: GLASS.tint, framed: true, start: 100 });
      });
    }
    if (!looks.length) return;
    this.cracking = looks.some((l) => l.kind === 'reinforced');
    // Group by tint and 32 m square.
    const groups = new Map<string, PaneLook[]>();
    for (const l of looks) {
      const key = `${l.tint}|${Math.floor(l.box.center.x / CHUNK)}|${Math.floor(l.box.center.z / CHUNK)}`;
      let g = groups.get(key);
      if (!g) groups.set(key, (g = []));
      g.push(l);
    }
    for (const [key, list] of groups) {
      const mesh = CreateBox(`glass_panes_${this.chunks.length}`, { size: 1 }, this.scene);
      mesh.material = glassMaterial(this.scene, list[0]!.tint);
      mesh.isPickable = false;
      mesh.hasVertexAlpha = true;
      // Glass catches no shadow-map work (atmosphere leaves see-through things out of casting anyway).
      mesh.receiveShadows = false;
      mesh.metadata = { glassChunk: key };
      const chunk: Chunk = { mesh, matrices: new Float32Array(list.length * 16), colors: new Float32Array(list.length * 4), count: list.length };
      list.forEach((l, slot) => {
        const pane: Pane = { ...l, chunk, slot, frame: -1, shown: l.start, barSlots: [], shadeSlots: [] };
        this.panes.push(pane);
        this.byIndex.set(l.index, pane);
      });
      this.chunks.push(chunk);
    }
    const framed = this.panes.filter((p) => p.framed);
    if (framed.length) {
      const mesh = CreateBox('glass_frames', { size: 1 }, this.scene);
      const fm = new StandardMaterial('glassFrameMat', this.scene);
      fm.diffuseColor = Color3.FromHexString('#d9d6cf');
      fm.specularColor = new Color3(0.15, 0.15, 0.15);
      mesh.material = fm;
      mesh.isPickable = false;
      this.frames = { mesh, matrices: new Float32Array(framed.length * 2 * 16) };
      framed.forEach((p, k) => (p.frame = k * 2));
    }
    // Sash bars: one mesh per paint tint (painted wood: matte, a little sheen).
    const barCount = new Map<string, number>();
    for (const p of this.panes) for (const b of p.bars ?? []) barCount.set(b.tint ?? '#e6e1d3', (barCount.get(b.tint ?? '#e6e1d3') ?? 0) + 1);
    for (const [tint, n] of barCount) {
      const mesh = CreateBox(`glass_bars_${this.bars.size}`, { size: 1 }, this.scene);
      const m = new StandardMaterial(`glassBarMat_${tint}`, this.scene);
      m.diffuseColor = Color3.FromHexString(tint);
      m.specularColor = new Color3(0.08, 0.08, 0.08);
      mesh.material = m;
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      this.bars.set(tint, { mesh, matrices: new Float32Array(n * 16) });
    }
    const used = new Map<BarSet, number>();
    for (const p of this.panes) {
      for (const b of p.bars ?? []) {
        const set = this.bars.get(b.tint ?? '#e6e1d3')!;
        const k = used.get(set) ?? 0;
        used.set(set, k + 1);
        p.barSlots.push([set, k]);
      }
    }
    if (this.bars.size && perfOn('barshadows')) this.shadeBars();
    for (const p of this.panes) this.write(p, p.start);
    for (const c of this.chunks) {
      c.mesh.thinInstanceSetBuffer('matrix', c.matrices, 16, false);
      c.mesh.thinInstanceSetBuffer('color', c.colors, 4, false);
      c.mesh.thinInstanceRefreshBoundingInfo(false);
    }
    if (this.frames) {
      this.frames.mesh.thinInstanceSetBuffer('matrix', this.frames.matrices, 16, false);
      this.frames.mesh.thinInstanceRefreshBoundingInfo(false);
    }
    for (const set of this.bars.values()) {
      set.mesh.thinInstanceSetBuffer('matrix', set.matrices, 16, false);
      // Bounds from every bar standing (a broken one's zero scale would shrink them).
      set.mesh.thinInstanceRefreshBoundingInfo(false);
    }
    for (const set of this.barShade) {
      set.mesh.thinInstanceSetBuffer('matrix', set.matrices, 16, false);
      set.mesh.thinInstanceRefreshBoundingInfo(false);
    }
  }

  /** The bars' shadow meshes, and each bar's place in them (`barShade`). */
  private shadeBars(): void {
    const squares = new Map<string, Pane[]>();
    for (const p of this.panes) {
      if (!p.bars?.length) continue;
      const key = `${Math.floor(p.box.center.x / BAR_SHADOW_SQUARE)}|${Math.floor(p.box.center.z / BAR_SHADOW_SQUARE)}`;
      const list = squares.get(key);
      if (list) list.push(p);
      else squares.set(key, [p]);
    }
    const [any] = this.bars.values();
    for (const list of squares.values()) {
      const mesh = CreateBox(`glass_bars_shadow_${this.barShade.length}`, { size: 1 }, this.scene);
      mesh.material = any!.mesh.material;
      mesh.isPickable = false;
      mesh.layerMask = 0;
      mesh.metadata = { barShadow: true, thinVersion: 0 };
      const set: BarSet = { mesh, matrices: new Float32Array(list.reduce((n, p) => n + p.bars!.length, 0) * 16) };
      let k = 0;
      for (const p of list) p.shadeSlots = p.bars!.map(() => [set, k++]);
      this.barShade.push(set);
    }
    for (const set of this.bars.values()) set.mesh.metadata = { ...(set.mesh.metadata as object | null), castsNoShadow: true };
  }

  /** The rotation of a pane's box. */
  private static turn(box: OBox): Quaternion {
    return box.rot ? new Quaternion(box.rot.x, box.rot.y, box.rot.z, box.rot.w) : Quaternion.RotationYawPitchRoll(box.yaw, 0, 0);
  }

  private write(p: Pane, health: number): void {
    const gone = health <= 0;
    const b = p.box;
    const q = GlassVisuals.turn(b);
    const at = new Vector3(b.center.x, b.center.y, b.center.z);
    Matrix.ComposeToRef(gone ? Vector3.ZeroReadOnly : new Vector3(b.half.x * 2, b.half.y * 2, b.half.z * 2), q, at, tmp);
    tmp.copyToArray(p.chunk.matrices, p.slot * 16);
    // Bulletproof glass frosts as it cracks.
    p.chunk.colors.set(paneLook(this.scene, p.kind, health, this.day), p.slot * 4);
    // Its sash bars go with the glass and come back with it.
    p.bars?.forEach((bar, i) => {
      const [set, k] = p.barSlots[i]!;
      const bb = bar.box;
      Matrix.ComposeToRef(gone ? Vector3.ZeroReadOnly : new Vector3(bb.half.x * 2, bb.half.y * 2, bb.half.z * 2), Quaternion.Identity(), new Vector3(bb.center.x, bb.center.y, bb.center.z), tmp);
      tmp.copyToArray(set.matrices, k * 16);
      const shade = p.shadeSlots[i];
      if (shade) tmp.copyToArray(shade[0].matrices, shade[1] * 16);
    });
    if (this.frames && p.frame >= 0) {
      // The cross frame of a Window pane: a mullion and a transom through its middle.
      const thick = b.half.z * 2 + 0.02;
      Matrix.ComposeToRef(gone ? Vector3.ZeroReadOnly : new Vector3(0.05, b.half.y * 2, thick), q, at, tmp);
      tmp.copyToArray(this.frames.matrices, p.frame * 16);
      Matrix.ComposeToRef(gone ? Vector3.ZeroReadOnly : new Vector3(b.half.x * 2, 0.05, thick), q, at, tmp);
      tmp.copyToArray(this.frames.matrices, (p.frame + 1) * 16);
    }
  }

  /** Follow replicated pane states (scenario index -> [health %, …]). */
  apply(states: ReadonlyMap<number, readonly [number, number]>): void {
    if (!this.panes.length) return;
    // Reused: this runs every frame and almost never finds a pane changed.
    const dirty = this.dirty;
    dirty.clear();
    const barsDirty = this.barsDirty;
    barsDirty.clear();
    let frames = false;
    // Day turning into night: the cracked panes follow, in steps too small to see.
    const day = this.cracking ? dayLight(this.scene) : 1;
    const turned = lightTurned(day, this.day);
    if (turned) this.day = day;
    for (const p of this.panes) {
      const s = states.get(p.index);
      const health = s ? s[0] : p.start;
      if (health === p.shown) {
        if (turned && p.kind === 'reinforced' && health > 0 && health < 100) {
          this.write(p, health);
          dirty.add(p.chunk);
        }
        continue;
      }
      // Whole again (a new round, a respawn) or gone: its cracks go with it.
      if (health <= 0 || health >= 100) this.clearCracks(p.index);
      p.shown = health;
      this.write(p, health);
      dirty.add(p.chunk);
      frames ||= p.frame >= 0;
      for (const [set] of p.barSlots) barsDirty.add(set);
      for (const [set] of p.shadeSlots) barsDirty.add(set);
    }
    for (const set of barsDirty) {
      set.mesh.thinInstanceBufferUpdated('matrix');
      const meta = set.mesh.metadata as { thinVersion?: number } | null;
      if (meta?.thinVersion !== undefined) meta.thinVersion++;
    }
    for (const c of dirty) {
      c.mesh.thinInstanceBufferUpdated('matrix');
      c.mesh.thinInstanceBufferUpdated('color');
    }
    if (frames) this.frames!.mesh.thinInstanceBufferUpdated('matrix');
  }

  /** The pane at a scenario index (window glass, a glass block or a Window pane), if it is drawn here. */
  paneAt(index: number): PaneLook | null {
    return this.byIndex.get(index) ?? null;
  }

  /**
   * A round from `from` that stopped at `to`: if it stopped on a standing
   * pane, leave a star crack there and return the point and the pane's
   * normal (facing the shooter); null when it ended somewhere else.
   */
  strike(from: Vec3, to: Vec3): { point: Vec3; normal: Vec3 } | null {
    if (!this.panes.length) return null;
    const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    const len = Math.hypot(d.x, d.y, d.z);
    if (len < 0.05) return null;
    const dir = { x: d.x / len, y: d.y / len, z: d.z / len };
    let best: Pane | null = null;
    let bestT = Infinity;
    for (const p of this.panes) {
      if (p.shown <= 0) continue;
      const t = rayOBox(from, dir, len + 0.2, p.box);
      if (t === null || t < len - 0.25 || t >= bestT) continue;
      best = p;
      bestT = t;
    }
    if (!best) return null;
    const point = { x: from.x + dir.x * bestT, y: from.y + dir.y * bestT, z: from.z + dir.z * bestT };
    // The pane's thin axis, turned to face the shooter.
    const q = GlassVisuals.turn(best.box);
    const h = best.box.half;
    const axis = h.z <= h.x && h.z <= h.y ? new Vector3(0, 0, 1) : h.x <= h.y ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
    const n = axis.rotateByQuaternionToRef(q, new Vector3());
    if (n.x * dir.x + n.y * dir.y + n.z * dir.z > 0) n.scaleInPlace(-1);
    this.addCrack(best.index, point, n);
    return { point, normal: { x: n.x, y: n.y, z: n.z } };
  }

  /** The one mesh every crack is an instance of, made with the first of them (or by the warm-up). */
  private crackSheet(): CrackSheet {
    if (this.cracks) return this.cracks;
    const mesh = CreatePlane('glass_cracks', { size: 1, sideOrientation: Mesh.DOUBLESIDE }, this.scene);
    const m = new StandardMaterial('glassCrackMat', this.scene);
    m.diffuseTexture = crackTexture(this.scene);
    m.useAlphaFromDiffuseTexture = true;
    m.diffuseColor = new Color3(0.95, 0.97, 0.98);
    m.emissiveColor = new Color3(0.25, 0.27, 0.28);
    m.specularColor = new Color3(0.6, 0.6, 0.6);
    m.specularPower = 128;
    m.zOffset = -2;
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    cloudReady(m);
    mesh.material = m;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    // Its bounds are a unit plane at the origin, so distance sorting would put it anywhere: draw the cracks after
    // the other see-through things (glass, water). Depth testing still hides them behind walls.
    mesh.alphaIndex = 1000;
    const matrices = new Float32Array(MAX_CRACKS * 16);
    mesh.thinInstanceSetBuffer('matrix', matrices, 16, false);
    this.cracks = { mesh, matrices, list: [] };
    this.drawCracks(0);
    return this.cracks;
  }

  /** The sheet draws `n` cracks. With none it is off: at a count of 0 Babylon draws the sheet itself, at the map's middle. */
  private drawCracks(n: number): void {
    const { mesh } = this.cracks!;
    mesh.thinInstanceCount = n;
    mesh.isVisible = n > 0;
  }

  /**
   * The loading gate's warm-up (GameView.prewarm): the cracks' program, which the first round stopped by a pane used to
   * build mid-fight (docs/perf/2026-12-18-r03-shaders-after-gate.md; e2e warmvariants). On a map with panes their sheet
   * draws one crack of zero size (an all-zero matrix: nothing on screen) until the returned end; without panes, nothing.
   */
  warmDraw(): () => void {
    if (!this.panes.length) return () => undefined;
    const c = this.crackSheet();
    if (!c.list.length) {
      c.matrices.fill(0, 0, 16);
      this.drawCracks(1);
      c.mesh.thinInstanceBufferUpdated('matrix');
    }
    return () => {
      if (this.cracks === c && !c.mesh.isDisposed() && !c.list.length) this.drawCracks(0);
    };
  }

  private addCrack(pane: number, at: Vec3, n: Vector3): void {
    const c = this.crackSheet();
    // The plane faces -z: turn it to the pane's normal, with a random twist.
    const q = new Quaternion();
    Quaternion.FromUnitVectorsToRef(new Vector3(0, 0, -1), n, q);
    q.multiplyInPlace(Quaternion.RotationAxis(new Vector3(0, 0, 1), Math.random() * Math.PI * 2));
    const s = 0.3 + Math.random() * 0.22;
    const matrix = new Float32Array(16);
    Matrix.ComposeToRef(new Vector3(s, s, s), q, new Vector3(at.x + n.x * 0.004, at.y + n.y * 0.004, at.z + n.z * 0.004), tmp);
    tmp.copyToArray(matrix);
    // Full: the oldest crack goes.
    if (c.list.length >= MAX_CRACKS) c.list.shift();
    c.list.push({ pane, matrix });
    this.packCracks();
  }

  /** Write the live cracks to the instance buffer, in order. */
  private packCracks(): void {
    const c = this.cracks!;
    c.list.forEach((k, i) => c.matrices.set(k.matrix, i * 16));
    this.drawCracks(c.list.length);
    c.mesh.thinInstanceBufferUpdated('matrix');
  }

  /** Remove a pane's cracks. */
  private clearCracks(pane: number): void {
    const c = this.cracks;
    if (!c) return;
    const before = c.list.length;
    c.list = c.list.filter((k) => k.pane !== pane);
    if (c.list.length !== before) this.packCracks();
  }

  /** How many panes are standing (automation). */
  standing(): number {
    return this.panes.filter((p) => p.shown > 0).length;
  }

  /** Panes drawn here, and crack decals showing (automation). */
  get counts(): { panes: number; chunks: number; cracks: number } {
    return { panes: this.panes.length, chunks: this.chunks.length, cracks: this.cracks?.list.length ?? 0 };
  }

  dispose(): void {
    for (const c of this.chunks) c.mesh.dispose(false, false);
    this.chunks = [];
    this.frames?.mesh.material?.dispose();
    this.frames?.mesh.dispose();
    this.frames = null;
    for (const set of this.bars.values()) {
      set.mesh.material?.dispose();
      set.mesh.dispose();
    }
    this.bars.clear();
    // (Their material went with the drawn ones'.)
    for (const set of this.barShade) set.mesh.dispose();
    this.barShade = [];
    this.cracks?.mesh.material?.dispose();
    this.cracks?.mesh.dispose();
    this.cracks = null;
    this.panes = [];
    this.byIndex.clear();
  }
}

const tmp = new Matrix();
