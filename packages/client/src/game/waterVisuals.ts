import type { Scene } from '@babylonjs/core/scene';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { Observer } from '@babylonjs/core/Misc/observable';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import type { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { DepthRenderer } from '@babylonjs/core/Rendering/depthRenderer';
import { Effect } from '@babylonjs/core/Materials/effect';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import { Frustum } from '@babylonjs/core/Maths/math.frustum';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial as StdMat } from '@babylonjs/core/Materials/standardMaterial';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import '@babylonjs/core/Rendering/depthRendererSceneComponent';
import { reduceFlashing } from './reduceFlashing.ts';
import { inLake, lakeAsBox, lakeOf, pathGeometry, riverDepth, terrainCuts, terrainHeightAt, type RiverLine, type LakeFlood, type Liquid, type MapDocument, type PhysicsWorld, type TerrainData, type Vec3, type WaterEntity, worldBoxBounds, type WorldBox } from '@tiletrigger/shared';
import { loadGraphicsQuality, type GraphicsQuality } from './atmosphere.ts';
import { wholeSceneDepth } from './sceneDepth.ts';
import { shoreDistances } from './shoreDistance.ts';
import { copiesOf } from './sideCopies.ts';
import { wetGround, type Rect, type WetGround } from './wetGround.ts';
import { perfOn } from './perfSwitches.ts';
import { drawnWorld, viewSpan, WaterSight, type SightWorld, type WaterSheet } from './waterSight.ts';

/**
 * Better liquids. Water (and swamp, and tinted water) is one small shader:
 * two scrolling normal maps for waves, a Fresnel blend of reflection over the
 * see-through (refracted) water behind it, colour and opacity by depth so
 * shallows are clear and the deep is dark, soft foam where it meets the shore
 * or anything standing in it, and a sharp sun glint. Lava and acid get a
 * flowing emissive version of the same shader (no reflection).
 *
 * Graphics quality decides the reflection and where the depth comes from:
 *   high    a planar mirror of the sky and the big static meshes at reduced
 *           resolution (the largest body of water only) and the scene's
 *           depth (so players and props wading in it get foam too);
 *   medium  the sky picture as the reflection, depth baked per vertex from
 *           the terrain and level boxes under the water (no extra passes);
 *   low     the old scrolling-ripple material.
 *
 * Splashes and ripples (players, projectiles and shots entering or moving
 * through a liquid) are two thin-instanced meshes, a few dozen instances each.
 */

const PI = Math.PI;

/** How far from a shore its foam lies whole, and where it has gone (m). */
const SHORE_FOAM = [0.5, 2] as const;

Effect.ShadersStore.ttLiquidVertexShader = `
precision highp float;
attribute vec3 position;
attribute float depth;
attribute float shore;
#ifdef FALLS
attribute vec2 uv;
attribute vec2 fall;
varying vec2 vUv;
varying vec2 vFall;
#endif
uniform mat4 world;
uniform mat4 view;
uniform mat4 viewProjection;
varying vec3 vWorld;
varying float vDepth;
varying float vShore;
varying float vViewZ;
varying vec4 vClip;
void main(void) {
  vec4 w = world * vec4(position, 1.0);
  vWorld = w.xyz;
  vDepth = depth;
  vShore = shore;
#ifdef FALLS
  vUv = uv;
  vFall = fall;
#endif
  vViewZ = (view * w).z;
  gl_Position = viewProjection * w;
  vClip = gl_Position;
}`;

Effect.ShadersStore.ttLiquidFragmentShader = `
precision highp float;
varying vec3 vWorld;
varying float vDepth;
varying float vShore;
varying float vViewZ;
varying vec4 vClip;
uniform vec3 eye;
uniform float time;
uniform vec3 shallowColor;
uniform vec3 deepColor;
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform vec3 ambient;
uniform vec3 horizon;
uniform float clarity;
uniform float reflectivity;
uniform float flow;
uniform vec2 flowDir;
uniform float waveScale;
uniform float foamWidth;
uniform float alphaMax;
#ifdef SOFT
uniform float soft;
uniform float bankShade;
#endif
uniform float glow;
uniform vec4 fog;
uniform vec3 fogColor;
uniform float toneMap;
uniform float skyLevel;
uniform sampler2D waveSampler;
#ifdef FALLS
varying vec2 vUv;
varying vec2 vFall;
uniform vec3 falls;
#endif
#ifdef SKY
uniform sampler2D skySampler;
#endif
#ifdef MIRROR
uniform sampler2D mirrorSampler;
// 1 while the mirror is drawn, down to 0 where walls hide the water (WaterVisuals.mirrorShown).
uniform float mirrorShown;
// 1 for a water walls hide, 0 for every other: it reflects the dark (WaterVisuals.hidden).
uniform float hidden;
#endif
#ifdef SCENE_DEPTH
uniform sampler2D depthSampler;
#endif
#if defined(MIRROR) || defined(SCENE_DEPTH)
// 1 with one view; 0 with more (split screen): the mirror and the scene depth are drawn for the first seat's eye only,
// so the views read neither (the baked depth and the sky, as on Medium; WaterVisuals.setCameras).
uniform float oneEye;
#endif

vec3 aces(vec3 x) {
  x *= 1.15;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

vec3 fogged(vec3 col) {
  if (fog.x < 0.5) return col;
  float d = length(vWorld - eye);
  float f = fog.x < 1.5 ? exp(-fog.y * d) : exp(-pow(fog.y * d, 2.0));
  return mix(fogColor, col, clamp(f, 0.0, 1.0));
}

void main(void) {
  vec2 screen = vClip.xy / vClip.w * 0.5 + 0.5;
  // How much water lies behind this point along the view ray (scene depth), or under it (baked).
  float depthHere = vDepth;
#if defined(SCENE_DEPTH) && !defined(EMISSIVE)
  float sceneZ = texture2D(depthSampler, screen).r;
  // (At the edge of something in front, the depth read is that thing's, nearer than the water: it says nothing about the
  // water behind it, which took itself for a shore there and foamed in a dotted line, WATER-EDGE-DOTS.)
  // (0: nothing drawn there.)
  bool behind = sceneZ > 0.0 && sceneZ > vViewZ - 0.3;
  if (oneEye > 0.5 && behind && sceneZ < 3000.0) depthHere = min(depthHere * 4.0 + 0.5, max(0.0, sceneZ - vViewZ));
#endif
#ifdef EMISSIVE
  // Lava and acid: two layers of noise drifting against each other, a dark crust over glowing seams.
  vec2 p = vWorld.xz * waveScale;
  float n1 = texture2D(waveSampler, p * 0.35 + time * flow * vec2(flowDir.x, flowDir.y * 0.857142857)).a;
  float n2 = texture2D(waveSampler, p * 0.9 - vec2(time * flow * 0.7, -time * flow * 0.45)).a;
  float heat = smoothstep(0.3, 0.9, n1 * 0.65 + n2 * 0.55);
  float pulse = 0.85 + 0.15 * sin(time * 1.7 + n1 * 6.0);
  vec3 col = mix(deepColor, shallowColor * (1.0 + glow * 1.4), heat) * pulse;
  // Seams glow brighter where the crust meets the bank.
  float edge = 1.0 - smoothstep(0.0, foamWidth, depthHere);
  col += shallowColor * edge * 0.6;
  col = fogged(col);
  // Tone mapped here as on Medium. On High the frame's post-process does it, and the colour arrives in a pre-pass
  // target that clips each channel at 1: the hot seams (red 2.7, green 0.9) clipped to near-equal channels and came out
  // cream-white. So High gets what Medium shows, in linear light, a little under it (the world grade lifts it again).
  col = aces(col);
  if (toneMap < 0.5) col = pow(col, vec3(2.2)) * 0.7;
  gl_FragColor = vec4(col, alphaMax);
#else
  vec2 uvA = vWorld.xz * waveScale + time * flow * flowDir;
  vec2 uvB = vWorld.xz * waveScale * 2.3 + vec2(-time * flow * 1.3, time * flow * 0.4);
  vec3 nA = texture2D(waveSampler, uvA).xyz * 2.0 - 1.0;
  vec3 nB = texture2D(waveSampler, uvB).xyz * 2.0 - 1.0;
  vec3 n = normalize(vec3(nA.x + nB.x * 0.6, 3.2, nA.y + nB.y * 0.6));
  vec3 toEye = eye - vWorld;
  float dist = length(toEye);
  vec3 V = toEye / dist;
  bool under = eye.y < vWorld.y;
  if (under) n = -n;
  // Waves flatten out with distance (no shimmer far away).
  n = normalize(mix(n, under ? vec3(0.0, -1.0, 0.0) : vec3(0.0, 1.0, 0.0), clamp(dist / 140.0, 0.0, 0.8)));
  float cosV = max(dot(n, V), 0.0);
  float fres = 0.02 + 0.98 * pow(1.0 - cosV, 5.0);
  vec3 R = reflect(-V, n);
  vec3 refl = mix(horizon, horizon * 0.7, clamp(R.y, 0.0, 1.0));
#ifdef SKY
  float lon = atan(R.z, R.x);
  float lat = acos(clamp(R.y, -1.0, 1.0));
  refl = texture2D(skySampler, vec2(lon / ${(2 * PI).toFixed(6)} + 0.5, lat / ${PI.toFixed(6)})).rgb * skyLevel;
#endif
#ifdef SOFT
  // What a low ray meets across a river is its far bank, not the sky: the shade of its trees, in the water's own colour.
  refl = mix(deepColor * ambient * 0.7, refl, mix(1.0, smoothstep(0.15, 0.78, R.y), bankShade));
#endif
#ifdef MIRROR
  // Where the mirror drew nothing (alpha 0) the sky picture shows.
  if (oneEye > 0.5) {
    vec4 m = texture2D(mirrorSampler, screen + n.xz * 0.035);
    refl = mix(refl * (1.0 - hidden), m.rgb, m.a * mirrorShown);
  }
#endif
#ifdef SOFT
  // A river with a look of its own (its colour, its bank): the baked depth is the bed's under this point, so it is taken
  // along the view ray, as the scene depth is: Medium and High darken alike. And the depth straight down, for its bank.
  float slope = max(abs(V.y), 0.2);
#ifdef SCENE_DEPTH
  if (oneEye < 0.5 || !behind || sceneZ >= 3000.0) depthHere = vDepth / slope;
#else
  depthHere = vDepth / slope;
#endif
  float downHere = min(depthHere * slope, vDepth + 0.3);
#endif
  // Colour and opacity by depth: clear in the shallows, dark and opaque in the deep.
  float deep = 1.0 - exp(-depthHere / clarity);
  vec3 body = mix(shallowColor, deepColor, deep) * ambient;
#ifdef SOFT
  // With the sky mostly shaded off, its ripples show in the water's own colour: the waves' sides lighter and darker
  // (gentle: the current carries them past, and nothing here may flicker).
  body *= 1.0 + bankShade * clamp(dot(n.xz, normalize(V.xz + vec2(0.0001))) * 2.2, -0.3, 0.45);
#endif
  float alpha = mix(0.12, alphaMax, deep);
  vec3 col = body;
  if (under) {
    // From below: a rippling ceiling in the water's own colour (the underwater haze tints it like everything else),
    // brighter straight up where the sky shows through, the deep colour where it reflects the water below.
    col = mix(shallowColor * ambient * 1.35 + refl * 0.2, deepColor * ambient, fres);
    alpha = 0.9;
  } else {
    col = mix(body, refl, fres * reflectivity);
    alpha = mix(alpha, 1.0, fres * reflectivity);
  }
  // Sun glint: a sharp sparkle and a softer sheen.
  float sd = max(dot(R, -sunDir), 0.0);
  float spec = (pow(sd, 900.0) * 9.0 + pow(sd, 90.0) * 0.25) * reflectivity;
  col += sunColor * spec;
  alpha = max(alpha, clamp(spec, 0.0, 1.0));
  // Soft foam along the shore and round anything standing in the water.
  float shore = 1.0 - smoothstep(0.0, foamWidth, depthHere);
  float lace = texture2D(waveSampler, vWorld.xz * 0.45 + vec2(time * 0.03, -time * 0.02)).a;
  // Only near a shore: a wide sheet of shallow water was foam from edge to edge (SHALLOW-WHITE).
  float near = 1.0 - smoothstep(${SHORE_FOAM[0].toFixed(1)}, ${SHORE_FOAM[1].toFixed(1)}, vShore);
#ifdef SCENE_DEPTH
  // (Away from one, round what stands in it, a post or a wader: much less water behind this point than its bed is deep.)
  if (oneEye > 0.5 && near < 1.0 && behind) {
    float bed = vDepth * vViewZ / max(eye.y - vWorld.y, 0.05);
    near = max(near, 1.0 - smoothstep(0.2, 0.5, max(0.0, sceneZ - vViewZ) / max(bed, 0.01)));
  }
#endif
  shore *= near;
#ifdef SOFT
  shore *= 1.0 - soft;
#endif
  float foam = shore * smoothstep(0.55, 0.8, lace + shore * 0.45 + 0.1 * sin(time * 1.3 + vWorld.x * 0.7));
  col = mix(col, vec3(0.92, 0.95, 0.96) * ambient, foam);
  alpha = max(alpha, foam * 0.92);
#ifdef SOFT
  // A soft bank: the water thins to nothing over its last 20 cm of depth, its edge broken by the slow waves, with a
  // faint thread of foam lapping there.
  // (vShore: how far in from the ribbon's own side, where the ground beside it lies lower than the water.)
  float edge = min(downHere, vShore * 0.22) + (lace - 0.5) * 0.07;
  float lap = smoothstep(0.02, 0.06, edge) * (1.0 - smoothstep(0.06, 0.13, edge)) * smoothstep(0.45, 0.75, lace);
  col = mix(col, vec3(0.85, 0.9, 0.9) * ambient, lap * 0.35 * soft);
  alpha = mix(alpha, max(alpha * smoothstep(0.0, 0.22, edge), lap * 0.3), soft);
#endif
#ifdef FALLS
  // A waterfall (vFall.x: on its face) is white water, streaks of it running down; at its foot (vFall.y) the river
  // churns white and settles downstream. falls: streaks across the ribbon, how fast they run, how strong they show.
  float s1 = texture2D(waveSampler, vec2(vUv.x * falls.x, vWorld.y * 0.03 + time * falls.y)).a;
  float s2 = texture2D(waveSampler, vec2(vUv.x * falls.x * 2.3 + 0.37, vWorld.y * 0.05 + time * falls.y * 1.4)).a;
  // (Ragged at its two sides, so the fall is not a white plank.)
  float side = smoothstep(0.02, 0.16, min(vUv.x, 1.0 - vUv.x) + (s2 - 0.5) * 0.1);
  float face = vFall.x * side * clamp(0.62 + falls.z * (s1 * 1.2 + s2 * 1.0 - 1.1), 0.2, 1.0);
  float churn = vFall.y * smoothstep(0.3, 0.7, lace + vFall.y * 0.45);
  float white = clamp(max(face, churn * 0.9), 0.0, 1.0);
  col = mix(col, vec3(0.9, 0.94, 0.96) * ambient, white);
  alpha = mix(max(alpha, white * 0.96), max(white, 0.55) * side, vFall.x);
#endif
  col = fogged(col);
  if (toneMap > 0.5) col = aces(col);
  gl_FragColor = vec4(col, alpha);
#endif
}`;

/** How each liquid's surface looks: clarity (m to go dark), shine, wave size and speed, foam, max opacity, glow. */
const SURFACE: Record<Liquid, { deep: number; clarity: number; reflect: number; wave: number; flow: number; foam: number; alpha: number; glow: number }> = {
  water: { deep: 0.22, clarity: 2.4, reflect: 0.85, wave: 0.16, flow: 0.02, foam: 0.45, alpha: 0.94, glow: 0 },
  swamp: { deep: 0.35, clarity: 0.6, reflect: 0.35, wave: 0.07, flow: 0.006, foam: 0.25, alpha: 0.97, glow: 0 },
  acid: { deep: 0.25, clarity: 1, reflect: 0, wave: 0.18, flow: 0.03, foam: 0.6, alpha: 0.9, glow: 0.7 },
  lava: { deep: 0.08, clarity: 1, reflect: 0, wave: 0.14, flow: 0.012, foam: 0.9, alpha: 1, glow: 1.2 },
};

/** How fast a river's waves run downstream (the shader's `flow`): seen to move, calm enough for the flicker check. */
const RIVER_FLOW: Record<Liquid, number> = { water: 0.11, swamp: 0.04, acid: 0.08, lava: 0.03 };

/** The deep of a river with a colour of its own, of that colour: the maker's colour is what the deep shows (a liquid's own goes near black). */
const OWN_DEEP = 0.38;
const OWN_SHALLOW = 0.72;
const OWN_CLARITY = 1.7;

/** Where a river with a look of its own has corners across it (-1 to 1): finer toward its banks. */
const OWN_ACROSS = [-1, -0.92, -0.84, -0.76, -0.66, -0.52, -0.3, 0, 0.3, 0.52, 0.66, 0.76, 0.84, 0.92, 1];

/** Liquids drawn with the emissive (flowing) version of the shader. */
const EMISSIVE = new Set<Liquid>(['lava', 'acid']);

export interface LiquidSurface {
  mesh: Mesh;
  material: ShaderMaterial;
}

/** A body of water drawn with the scene depth: how far round it the depth matters (m), whether it is a sheet the ground may stand over, and where it is wet (wetOf). */
interface WaterBody {
  mesh: Mesh;
  below: number;
  above: number;
  side: number;
  sheet?: WaterSheet;
  sight?: WaterSight;
  sea?: boolean;
  /** Its bounds as `wet` was worked out for them and for how many frames they have been the same. */
  at?: { lo: Vector3; hi: Vector3 };
  still?: number;
  wet?: WetGround | null;
}

/** Frames a water's surface lies still before it is worked out where it is wet. */
const STILL_FRAMES = 30;

/** Whether the box reaches one of the waters: its own box, and where that is known, a place that is wet or beside one. */
function reaches(zones: readonly { min: Vector3; max: Vector3; wet: WetGround | null }[], x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
  for (const z of zones) if (x1 >= z.min.x && x0 <= z.max.x && y1 >= z.min.y && y0 <= z.max.y && z1 >= z.min.z && z0 <= z.max.z && (!z.wet || z.wet.touches(x0, z0, x1, z1))) return true;
  return false;
}

export class WaterVisuals {
  private waves: RawTexture | null = null;
  private readonly materials: ShaderMaterial[] = [];
  private mirror: MirrorTexture | null = null;
  private mirrorY = 0;
  /** The liquid materials that show the mirror (their bodies in view keep it drawn: mirrorFor). */
  private readonly mirrorMaterials = new WeakSet<ShaderMaterial>();
  /** The materials that read the mirror or the scene depth (their `oneEye`: setCameras). */
  private readonly eyeMaterials = new Set<ShaderMaterial>();
  /** One view drawn (false: split screen, setCameras). */
  private oneView = true;
  /** The loading gate's warm-up is running (warmDraw). */
  private warming = false;
  private depth: DepthRenderer | null = null;
  /** The bodies drawn with the scene depth, how far round each the depth matters (m), and for water that shows the mirror: its surface, and whether walls hide it. */
  private readonly bodies: WaterBody[] = [];
  /** The depth map asks each copy (sideCopies.ts; `?perfoff=sidecopies`). */
  private readonly askCopies = perfOn('sidecopies');
  /** What was found of each batch's copies, and for which state of it and of the waters. */
  private readonly inWater = new WeakMap<AbstractMesh, { version: number; round: number; yes: boolean }>();
  /** Counts the changes of the waters as `inWater` was asked of them. */
  private waters = 0;
  private readonly observers: Observer<unknown>[] = [];
  private readonly start = performance.now();
  readonly fx: WaterFx;
  /** Level boxes (static map geometry) the depth under the water is baked from; set by the game view. */
  levelBoxes: readonly WorldBox[] | null = null;
  /** The map (its terrain), for baking depth. */
  map: MapDocument | null = null;
  /** The walls that may hide water (waterSight.ts), or null: nothing is asked. */
  private walls: SightWorld | null = null;
  /** How much of its mirror the water shows: 1, and 0 while walls hide all of it. */
  private mirrorShown = 1;
  /**
   * The waters within the mirror's reach. While walls hide them they reflect the dark, not the sky: what shows of them
   * then shows through a hairline gap between two floor pieces, and was a bright dot there. (Water out of reach reflects
   * the sky as ever, whatever `mirrorShown` last was.)
   */
  private readonly inReach = new Set<unknown>();

  constructor(
    private readonly scene: Scene,
    readonly quality: GraphicsQuality = loadGraphicsQuality(),
    private readonly editor = false,
  ) {
    this.fx = new WaterFx(scene);
  }

  /** The page's collision world (GameSession): walls that hide all of the water keep its mirror from being drawn. */
  set world(physics: PhysicsWorld | null) {
    this.walls = physics && drawnWorld(physics);
  }

  /** Whether this liquid gets the shader (low quality keeps the old material). */
  shaded(_liquid: Liquid): boolean {
    return this.quality !== 'low';
  }

  /** The ground lakes fill (MapMaker: the ground as shown). Absent: the map's terrain. */
  lakeGround: TerrainData | null = null;

  /**
   * A lake as the box it fills and its flood on the ground (map/lakes.ts), or null for a dry lake (or no terrain).
   * The box is the flooded cells' bounds; `cells` is what of it is water.
   */
  lake(e: WaterEntity): { box: WaterEntity; flood: LakeFlood; terrain: TerrainData } | null {
    const terrain = this.lakeGround ?? this.map?.terrain ?? null;
    const flood = lakeOf(e, terrain);
    return flood && terrain ? { box: lakeAsBox(e, terrain, flood), flood, terrain } : null;
  }

  /**
   * A river's water (map/rivers.ts): a ribbon along its path at its surface, a little wider than the water so it meets
   * the banks, shallow at its edges (the foam) and its depth in the middle; its waves run downstream. World
   * coordinates. Low graphics: the same ribbon in `flat`, a plain material.
   */
  river(name: string, r: RiverLine, color: string, flat?: StandardMaterial): Mesh {
    const g = pathGeometry(r.path);
    const depth = riverDepth(r.path);
    const out = r.half + 0.8;
    const own = r.path.river?.tint !== undefined || r.path.river?.bank !== undefined;
    const soft = r.path.river?.bank === 'soft';
    const shores: number[] = [];
    const across = own ? OWN_ACROSS : [-1, -0.55, 0, 0.55, 1];
    const n = across.length;
    const bed = own ? this.riverBed(g.samples, out) : null;
    const positions: number[] = [];
    const depths: number[] = [];
    const indices: number[] = [];
    const uvs: number[] = [];
    // On a waterfall's face, and the churn at its foot dying away over some 8 m downstream.
    const falls: number[] = [];
    const fallAt = (i: number): [number, number] => {
      let face = 0, churn = 0;
      for (const f of r.falls) {
        if (i >= f.from && i <= f.to) face = 1;
        if (i >= f.to) churn = Math.max(churn, Math.exp(-(g.samples[i]!.s - g.samples[f.to]!.s) / 4) * Math.min(1, f.drop / 3 + 0.4));
      }
      return [face, churn];
    };
    g.samples.forEach((q, i) => {
      const y = r.surface[i]! - 0.03;
      const fall = fallAt(i);
      // Across: left bank, left edge of the deep water, the middle, right edge, right bank (with a look of its own: finer, over the ground as it lies).
      for (const k of across) {
        const x = q.x + q.dz * out * k, z = q.z - q.dx * out * k;
        positions.push(x, y, z);
        depths.push(bed ? Math.max(0, y - bed(x, z, y)) : Math.abs(k) === 1 ? 0 : depth);
        shores.push(out * (1 - Math.abs(k)));
        uvs.push((k + 1) / 2, q.s / 6);
        falls.push(fall[0], fall[1]);
      }
      if (i === 0) return;
      for (let k = 0; k < n - 1; k++) {
        const a = (i - 1) * n + k;
        indices.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
      }
    });
    if (g.loop && g.samples.length > 2) {
      for (let k = 0; k < n - 1; k++) {
        const a = (g.samples.length - 1) * n + k;
        indices.push(a, a + 1, k, a + 1, k + 1, k);
      }
    }
    const mesh = new Mesh(`${name}_surface`, this.scene);
    const vd = new VertexData();
    vd.positions = positions;
    vd.indices = indices;
    vd.uvs = uvs;
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    vd.normals = normals;
    vd.applyToMesh(mesh);
    mesh.isPickable = false;
    mesh.receiveShadows = false;
    if (flat || !this.shaded(r.liquid)) {
      if (flat) mesh.material = flat;
      if (soft) {
        // (Low: the plain surface thins out toward its banks too, by its corners.)
        mesh.setVerticesData(VertexBuffer.ColorKind, depths.flatMap((d, i) => [1, 1, 1, Math.min(1, d / 0.45, shores[i]! / 1.4)]), false, 4);
        mesh.hasVertexAlpha = true;
      }
      return mesh;
    }
    mesh.setVerticesData('depth', depths, false, 1);
    // (A river's banks are never far: its foam goes by its depth alone.)
    mesh.setVerticesData('shore', soft ? shores : depths.map(() => 0), false, 1);
    if (r.falls.length) mesh.setVerticesData('fall', falls, false, 2);
    // Downstream: from its first point to its last.
    const a = g.samples[0]!, b = g.samples[g.samples.length - 1]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const dir: [number, number] = g.loop ? [a.dx, a.dz] : [(b.x - a.x) / len, (b.z - a.z) / len];
    const material = this.material(r.liquid, color, r.surface[0]!, g.length * r.half * 2, { dir, ...(r.falls.length ? { falls: out * 2 } : {}), tint: r.path.river?.tint !== undefined, soft });
    mesh.material = material;
    mesh.onDisposeObservable.addOnce(() => {
      material.dispose();
      const k = this.materials.indexOf(material);
      if (k >= 0) this.materials.splice(k, 1);
    });
    const body: WaterBody = { mesh, below: depth + 1, above: 2.5, side: 2 };
    this.bodies.push(body);
    mesh.onDisposeObservable.addOnce(() => {
      const k = this.bodies.indexOf(body);
      if (k >= 0) this.bodies.splice(k, 1);
    });
    return mesh;
  }

  /** The ground under a river's water at a point, no higher than `top`: the ground as shown, and the level's boxes standing in it (steps, piers). */
  private riverBed(samples: readonly { x: number; z: number }[], out: number): ((x: number, z: number, top: number) => number) | null {
    const t = this.lakeGround ?? this.map?.terrain ?? null;
    if (!t) return null;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const s of samples) {
      x0 = Math.min(x0, s.x - out);
      x1 = Math.max(x1, s.x + out);
      z0 = Math.min(z0, s.z - out);
      z1 = Math.max(z1, s.z + out);
    }
    const boxes = (this.levelBoxes ?? []).filter((b) => b.max[0] > x0 && b.min[0] < x1 && b.max[2] > z0 && b.min[2] < z1 && b.kind !== 'trim');
    return (x, z, top) => {
      let g = terrainHeightAt(t, x, z) ?? top;
      for (const b of boxes) if (b.min[1] < top && x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2]) g = Math.max(g, b.max[1]);
      return Math.min(g, top);
    };
  }

  /** A lake's surface as plain geometry (for the low-quality material): one quad a flooded cell, flat at its level. */
  lakeGeometry(l: { box: WaterEntity; flood: LakeFlood; terrain: TerrainData }): VertexData {
    const { box, flood: f, terrain: t } = l;
    const [w, h, d] = box.size;
    const nx = f.c1 - f.c0 + 1, nz = f.r1 - f.r0 + 1;
    const positions: number[] = [];
    const indices: number[] = [];
    const uvs: number[] = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      positions.push(-w / 2 + i * t.spacing, h - 0.03, -d / 2 + j * t.spacing);
      uvs.push(i / nx, j / nz);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (!f.cells[(f.r0 + j) * (t.cols - 1) + f.c0 + i]) continue;
      const a = j * (nx + 1) + i;
      indices.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
    }
    const vd = new VertexData();
    vd.positions = positions;
    vd.indices = indices;
    vd.uvs = uvs;
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    vd.normals = normals;
    return vd;
  }

  /**
   * The surface of one body of liquid (its root sits at the entity's position). With `lake` (the flood of a lake whose
   * box `e` is): one quad a terrain cell, only the flooded cells, the depth from the lake's ground.
   */
  surface(name: string, e: WaterEntity, color: string, lake?: { flood: LakeFlood; terrain: TerrainData }): LiquidSurface {
    const [w, h, d] = e.size;
    const top = e.position[1] + h;
    // Grid fine enough to carry the baked depth: about 2 m, at most 128 × 128 cells (a lake: the terrain's own cells).
    const nx = lake ? lake.flood.c1 - lake.flood.c0 + 1 : Math.max(2, Math.min(128, Math.ceil(w / 2)));
    const nz = lake ? lake.flood.r1 - lake.flood.r0 + 1 : Math.max(2, Math.min(128, Math.ceil(d / 2)));
    const positions: number[] = [];
    const depths: number[] = [];
    const indices: number[] = [];
    const ground = this.groundSampler(e, lake?.terrain);
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) {
        const lx = -w / 2 + (w * i) / nx;
        const lz = -d / 2 + (d * j) / nz;
        positions.push(lx, h - 0.03, lz);
        depths.push(Math.max(0, top - ground(e.position[0] + lx, e.position[2] + lz)));
      }
    }
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        // (A lake: dry cells inside its bounds, another basin behind a ridge among them, get no water.)
        if (lake && !inLake(lake.terrain, lake.flood, e.position[0] - w / 2 + (w * (i + 0.5)) / nx, e.position[2] - d / 2 + (d * (j + 0.5)) / nz)) continue;
        const a = j * (nx + 1) + i;
        indices.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
      }
    }
    const mesh = new Mesh(`${name}_surface`, this.scene);
    const vd = new VertexData();
    vd.positions = positions;
    vd.indices = indices;
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    vd.normals = normals;
    vd.applyToMesh(mesh);
    mesh.setVerticesData('depth', depths, false, 1);
    mesh.setVerticesData('shore', shoreDistances(depths, nx + 1, nz + 1, w / nx, d / nz, SURFACE[e.liquid].foam), false, 1);
    mesh.isPickable = false;
    const material = this.material(e.liquid, color, top, w * d);
    mesh.material = material;
    mesh.onDisposeObservable.addOnce(() => {
      material.dispose();
      const k = this.materials.indexOf(material);
      if (k >= 0) this.materials.splice(k, 1);
    });
    // Transparent, sorted with the other see-through things; never in the shadow map.
    mesh.receiveShadows = false;
    // What the scene depth has to hold for it: from its floor (and the banks) to a wader's head over its top.
    const land = this.map?.terrain;
    const sheet: WaterSheet = { x0: 0, x1: 0, z0: 0, z1: 0, y: 0, ...(lake ? { wet: (x, z) => inLake(lake.terrain, lake.flood, x, z) } : land && { land: (x, z) => (terrainHeightAt(land, x, z) ?? -Infinity) > sheet.y }) };
    const body: WaterBody = { mesh, below: h + 1, above: 2.5, side: 2, sea: !lake, ...(this.mirrorMaterials.has(material) && { sheet, sight: new WaterSight() }) };
    this.bodies.push(body);
    mesh.onDisposeObservable.addOnce(() => {
      const k = this.bodies.indexOf(body);
      if (k >= 0) this.bodies.splice(k, 1);
    });
    return { mesh, material };
  }

  /** Height of whatever is under the water at (x, z): terrain, level boxes under the surface, else the pool's floor. */
  private groundSampler(e: WaterEntity, lakeGround?: TerrainData): (x: number, z: number) => number {
    const [px, py, pz] = e.position;
    const [w, h, d] = e.size;
    const top = py + h;
    const x0 = px - w / 2;
    const x1 = px + w / 2;
    const z0 = pz - d / 2;
    const z1 = pz + d / 2;
    // Boxes over the pool's footprint that reach up into the water (or through it: the shore).
    const boxes = (this.levelBoxes ?? []).filter((b) => b.max[1] > py - 0.01 && b.min[1] < top + 0.5 && b.max[0] > x0 && b.min[0] < x1 && b.max[2] > z0 && b.min[2] < z1 && b.kind !== 'trim');
    const terrain = lakeGround ?? this.map?.terrain ?? null;
    return (x, z) => {
      let g = py;
      if (terrain) {
        const t = terrainHeightAt(terrain, x, z);
        if (t !== null) g = Math.max(g, t);
      }
      // Strictly inside (a pool's rim vertices lie on the edge of the ground round it: that isn't under the water).
      for (const b of boxes) if (x > b.min[0] + 0.05 && x < b.max[0] - 0.05 && z > b.min[2] + 0.05 && z < b.max[2] - 0.05) g = Math.max(g, Math.min(top, b.max[1]));
      return Math.min(g, top);
    };
  }

  private material(liquid: Liquid, color: string, top: number, area: number, river?: { dir: [number, number]; falls?: number; tint?: boolean; soft?: boolean }): ShaderMaterial {
    const look = SURFACE[liquid];
    const emissive = EMISSIVE.has(liquid);
    const sky = emissive ? null : this.skyTexture();
    // (A river falls along its way: no one height to mirror the scene in; it reflects the sky.)
    const mirror = !emissive && !this.editor && !river && this.quality === 'high' ? this.mirrorFor(top, area) : null;
    // Lava and acid take their bank glow from the baked depth, as on Medium. (Lava is opaque, so the scene depth held its
    // own surface: no depth anywhere, the bank-seam glow over the whole pool, and tone mapping turned it near-white on
    // High; fix batch 2026-12-08, docs/LOOK.md "Lava and acid on High".)
    const sceneDepth = !emissive && !this.editor && this.quality === 'high' ? this.sceneDepth() : null;
    const own = !emissive && !!river && (!!river.tint || !!river.soft);
    const defines = [...(emissive ? ['#define EMISSIVE'] : []), ...(sky ? ['#define SKY'] : []), ...(mirror ? ['#define MIRROR'] : []), ...(sceneDepth ? ['#define SCENE_DEPTH'] : []), ...(river?.falls ? ['#define FALLS'] : []), ...(own ? ['#define SOFT'] : [])];
    const samplers = ['waveSampler', ...(sky ? ['skySampler'] : []), ...(mirror ? ['mirrorSampler'] : []), ...(sceneDepth ? ['depthSampler'] : [])];
    const m = new ShaderMaterial(`liquid_${liquid}_${this.materials.length}`, this.scene, { vertex: 'ttLiquid', fragment: 'ttLiquid' }, {
      attributes: ['position', 'depth', 'shore', ...(river?.falls ? ['uv', 'fall'] : [])],
      uniforms: ['world', 'view', 'viewProjection', 'eye', 'time', 'shallowColor', 'deepColor', 'sunDir', 'sunColor', 'ambient', 'horizon', 'clarity', 'reflectivity', 'flow', 'flowDir', 'waveScale', 'foamWidth', 'alphaMax', ...(own ? ['soft', 'bankShade'] : []), 'glow', 'fog', 'fogColor', 'toneMap', 'skyLevel', 'falls', ...(mirror || sceneDepth ? ['oneEye'] : []), ...(mirror ? ['mirrorShown', 'hidden'] : [])],
      samplers,
      defines,
      needAlphaBlending: look.alpha < 1 || !emissive,
    });
    if (mirror) this.mirrorMaterials.add(m);
    m.backFaceCulling = false;
    const base = Color3.FromHexString(color);
    // Shallow: the liquid's own colour, lifted; deep: much darker and a little bluer (water) or browner (swamp).
    const shallow = emissive ? base : river?.tint ? base.scale(OWN_SHALLOW) : Color3.Lerp(base, new Color3(0.75, 0.9, 0.92), 0.25);
    const deep = emissive ? base.scale(look.deep) : river?.tint ? base.scale(OWN_DEEP) : base.scale(look.deep).add(new Color3(0, 0.02, 0.05));
    m.setColor3('shallowColor', shallow);
    m.setColor3('deepColor', deep);
    m.setFloat('clarity', river?.tint ? OWN_CLARITY : look.clarity);
    if (own) {
      m.setFloat('soft', river.soft ? 1 : 0);
      m.setFloat('bankShade', river.tint ? 0.9 : 0);
    }
    m.setFloat('reflectivity', look.reflect);
    // The waves drift (1, 0.7) as they always did; a river's run downstream, faster (the pattern moves against its offset).
    m.setFloat('flow', river ? RIVER_FLOW[liquid] : look.flow * 1.5);
    m.setVector2('flowDir', river ? new Vector2(-river.dir[0], -river.dir[1]) : new Vector2(1, 0.7));
    m.setFloat('waveScale', look.wave);
    m.setFloat('foamWidth', look.foam);
    m.setFloat('alphaMax', look.alpha);
    m.setFloat('glow', look.glow);
    // A waterfall's streaks: some 0.25 m wide and 4 m long, falling 6 m/s; with Reduce flashing on, half as fast and fainter.
    if (river?.falls) {
      this.fallWidths.set(m, river.falls * 0.5);
      m.onDisposeObservable.addOnce(() => this.fallWidths.delete(m));
    }
    m.setTexture('waveSampler', this.waveTexture());
    if (sky) m.setTexture('skySampler', sky);
    // As bright as the sky looks (night skies are dimmed).
    m.setFloat('skyLevel', sky?.level ?? 1);
    if (sky) this.followSky(m, sky);
    if (mirror) m.setTexture('mirrorSampler', mirror);
    if (sceneDepth) m.setTexture('depthSampler', sceneDepth.getDepthMap());
    if (mirror || sceneDepth) {
      m.setFloat('oneEye', this.oneView ? 1 : 0);
      this.eyeMaterials.add(m);
      m.onDisposeObservable.addOnce(() => this.eyeMaterials.delete(m));
    }
    m.onBindObservable.add(() => this.bind(m));
    this.materials.push(m);
    return m;
  }

  /** Materials of rivers with a waterfall: how many streaks run across each one's ribbon. */
  private readonly fallWidths = new Map<ShaderMaterial, number>();

  /** Per-frame values: time, eye, sun, ambient light, fog (the underwater haze is scene fog too). */
  private bind(m: ShaderMaterial): void {
    const scene = this.scene;
    const effect = m.getEffect();
    if (!effect) return;
    const streaks = this.fallWidths.get(m);
    if (streaks !== undefined) effect.setFloat3('falls', streaks, reduceFlashing() ? 0.09 : 0.18, reduceFlashing() ? 0.25 : 0.6);
    const cam = scene.activeCamera;
    if (cam) effect.setVector3('eye', cam.globalPosition);
    if (this.mirrorMaterials.has(m)) {
      effect.setFloat('mirrorShown', this.mirrorShown);
      effect.setFloat('hidden', this.inReach.has(m) ? 1 - this.mirrorShown : 0);
    }
    effect.setFloat('time', (performance.now() - this.start) / 1000);
    const sun = scene.getLightByName('sun') as DirectionalLight | null;
    const hemi = scene.getLightByName('hemi') as HemisphericLight | null;
    const dir = sun ? sun.direction.normalizeToNew() : new Vector3(-0.4, -1, 0.3).normalize();
    effect.setVector3('sunDir', dir);
    const sunI = sun?.intensity ?? 0.6;
    effect.setColor3('sunColor', (sun?.diffuse ?? Color3.White()).scale(Math.min(1.5, sunI)));
    const light = Math.min(1.4, (hemi?.intensity ?? 0.8) * 0.75 + sunI * 0.35 * Math.max(0, -dir.y));
    effect.setColor3('ambient', new Color3(light, light, light));
    const c = scene.clearColor;
    effect.setColor3('horizon', new Color3(c.r, c.g, c.b));
    effect.setFloat4('fog', scene.fogEnabled ? scene.fogMode === 2 ? 2 : scene.fogMode === 1 ? 1 : 0 : 0, scene.fogDensity, 0, 0);
    effect.setColor3('fogColor', scene.fogColor);
    // Materials do their own tone mapping unless a post-process pipeline does it for the whole frame.
    effect.setFloat('toneMap', scene.imageProcessingConfiguration.applyByPostProcess ? 0 : 1);
  }

  /** The sky picture each material reflects, and the watch that keeps it the backdrop's current one. */
  private readonly skies = new Map<ShaderMaterial, BaseTexture>();
  private skyWatch = false;

  /**
   * The backdrop is rebuilt when the ground at the map's edge changes (MapMaker) or the sky does, with a new sky
   * picture; the old one is disposed, and a material still holding it is never ready again: its water isn't drawn. So
   * each frame the materials take the backdrop's picture of the moment (a river outlives a terrain edit elsewhere).
   */
  private followSky(m: ShaderMaterial, sky: BaseTexture): void {
    this.skies.set(m, sky);
    m.onDisposeObservable.addOnce(() => this.skies.delete(m));
    if (this.skyWatch) return;
    this.skyWatch = true;
    this.observers.push(
      this.scene.onBeforeRenderObservable.add(() => {
        if (!this.skies.size) return;
        const now = this.skyTexture();
        if (!now) return;
        for (const [mat, had] of this.skies) {
          if (had === now) continue;
          mat.setTexture('skySampler', now);
          mat.setFloat('skyLevel', now.level);
          this.skies.set(mat, now);
        }
      }) as Observer<unknown>,
    );
  }

  /** The backdrop's sky picture (equirectangular), sampled along the reflected ray. */
  private skyTexture(): BaseTexture | null {
    const sky = this.scene.getMaterialByName('backdrop_skyMat') as StandardMaterial | null;
    return sky?.reflectionTexture ?? null;
  }

  /**
   * High quality: one mirror for the biggest body of water (the others reflect
   * the sky), at reduced resolution, drawing only the sky and the big static
   * meshes (level, terrain, border, scenery past it).
   */
  private mirrorFor(top: number, area: number): MirrorTexture | null {
    if (this.mirror) return Math.abs(this.mirrorY - top) < 0.05 ? this.mirror : null;
    if (area < 64) return null;
    const mirror = new MirrorTexture('waterMirror', { ratio: 0.4 }, this.scene, false);
    mirror.mirrorPlane = new Plane(0, -1, 0, top);
    // Transparent where it draws nothing, so the sky picture shows there (the shader mixes by alpha).
    mirror.clearColor = new Color4(0, 0, 0, 0);
    mirror.refreshRate = 1;
    // A shader material doesn't hand its render targets to the scene: render it with the frame ourselves.
    this.scene.customRenderTargets.push(mirror);
    this.mirror = mirror;
    this.mirrorY = top;
    // The level and backdrop are built before the scenario; meshes added later (the border, scenery) join on the next frame.
    let dirty = true;
    this.observers.push(this.scene.onNewMeshAddedObservable.add(() => (dirty = true)) as Observer<unknown>);
    this.observers.push(
      this.scene.onBeforeRenderObservable.add(() => {
        if (!dirty) return;
        dirty = false;
        mirror.renderList = this.scene.meshes.filter((x) => mirrorable(x));
      }) as Observer<unknown>,
    );
    // Drawn only while water that shows it is in a camera's view (`mirrorview`): out of view nothing reads it, and it
    // was 43 draws of every High frame on St. Jasper's wherever you stood (docs/core-feel/2026-12-11-review.md). Back in
    // view it is drawn again in that same frame, before the cameras. Nor while walls hide all of it (MIRROR-UNSEEN).
    this.observers.push(
      this.scene.onBeforeRenderObservable.add(() => {
        const cams = this.scene.activeCameras?.length ? this.scene.activeCameras : this.scene.activeCamera ? [this.scene.activeCamera] : [];
        // (Two views or more read no mirror, and the warm-up draws it whatever shows: walls aren't asked, and are asked anew after.)
        const ask = this.oneView && !this.warming && cams.length > 0;
        if (!ask) for (const b of this.bodies) b.sight?.forget();
        const want = (ask ? waterInView(this.unhidden(cams[0]!), cams) : this.oneView && this.warming) ? 1 : 0;
        if (mirror.refreshRate !== want) mirror.refreshRate = want;
      }) as Observer<unknown>,
    );
    return mirror;
  }

  /**
   * The waters near enough to show the mirror to `cam` that walls don't hide (waterSight.ts), and `mirrorShown` with them.
   * Asked every frame, whichever way the camera looks: turning round finds the answer ready. Found ahead of the eye, as
   * round most corners, the mirror is whole from the start; met by the eye itself (a slit, a door coming open), it comes in
   * over a few frames, and it goes the same way.
   */
  private unhidden(cam: Camera): AbstractMesh[] {
    const { m } = cam.getViewMatrix();
    const p = cam.getProjectionMatrix().m;
    const view = viewSpan(m[2]!, m[6]!, m[10]!, 1 / Math.abs(p[0]!), 1 / Math.abs(p[5]!));
    const eye = cam.globalPosition;
    const near: Mesh[] = [];
    const seen: Mesh[] = [];
    let ahead = false;
    this.inReach.clear();
    for (const b of this.bodies) {
      if (!b.sight || !b.sheet || !this.mirrorMaterials.has(b.mesh.material as ShaderMaterial)) continue;
      if (!b.mesh.isEnabled() || !inMirrorReach(b.mesh, eye)) {
        b.sight.forget();
        continue;
      }
      near.push(b.mesh);
      this.inReach.add(b.mesh.material);
      const { minimumWorld: lo, maximumWorld: hi } = b.mesh.getBoundingInfo().boundingBox;
      const s = b.sheet;
      s.x0 = lo.x;
      s.x1 = hi.x;
      s.z0 = lo.z;
      s.z1 = hi.z;
      s.y = hi.y;
      if (this.walls && !b.sight.look(this.walls, eye, s, view)) continue;
      seen.push(b.mesh);
      if (!b.sight.sudden) ahead = true;
    }
    if (!near.length) return near;
    this.mirrorShown = ahead ? 1 : Math.min(1, Math.max(0, this.mirrorShown + (seen.length ? 1 : -1) / MIRROR_EASE));
    return seen.length || !this.mirrorShown ? seen : near;
  }

  /**
   * The loading gate's warm-up (GameView.prewarm): the mirror is drawn while it runs, whether its water is in view or
   * not. What it draws (the level, the backdrop) is drawn mirrored and clipped at the water, with programs of its own:
   * a match that started with no water in view built them all in the frame the water first showed. Only on High, with
   * still water big enough for a mirror (mirrorFor), and one view: with more, no view shows it and it isn't drawn.
   */
  warmDraw(): () => void {
    this.warming = true;
    return () => {
      this.warming = false;
    };
  }

  /** High quality: the camera-space depth the height fog uses (shared with it when the map has mist). */
  private sceneDepth(): DepthRenderer | null {
    if (this.depth) return this.depth;
    const cam = this.scene.activeCamera as Camera | null;
    if (!cam) return null;
    try {
      this.depth = this.scene.enableDepthRenderer(cam, false, true, Texture.NEAREST_SAMPLINGMODE, true);
    } catch {
      this.depth = null;
    }
    if (this.depth) this.depthNearWater(this.depth);
    if (this.depth && !this.oneView && !wholeSceneDepth(this.depth)) this.depth.enabled = false;
    return this.depth;
  }

  /**
   * The water only reads the scene depth where it is drawn: what lies under its surface (the bed, the banks, a pier,
   * someone wading). So the depth map draws only what is in or round a body of water (its bounds), not the whole view
   * again (a third of a high-quality frame's draws on a map with a stream: Market Town 300 of 950). When the height
   * fog shares the same depth map (a misty map, SkyEffects), it needs the whole view and gets it.
   */
  private depthNearWater(depth: DepthRenderer): void {
    const map = depth.getDepthMap();
    const kept: AbstractMesh[] = [];
    const zones: { min: Vector3; max: Vector3; wet: WetGround | null }[] = [];
    let frame = -1;
    map.getCustomRenderList = (_layer, list, length) => {
      if (!list || wholeSceneDepth(depth) || !this.bodies.length) return null;
      const f = this.scene.getFrameId();
      if (f === frame) return kept;
      frame = f;
      // The lowest eye: from under a water one looks up through its surface at what stands dry, so there its whole box
      // counts, as it does while the warm-up runs (every kind's program for this pass is built then).
      let eye = Infinity;
      for (const c of this.scene.activeCameras?.length ? this.scene.activeCameras : this.scene.activeCamera ? [this.scene.activeCamera] : []) eye = Math.min(eye, c.globalPosition.y);
      const ask = this.askCopies && !this.warming;
      // (The same boxes as in the last picture, set anew only where a water moved: they, and a print of them, were 1.8 % of
      // what a fight throws away.)
      let n = 0;
      let moved = false;
      for (const b of this.bodies) {
        if (b.mesh.isDisposed() || !b.mesh.isEnabled()) continue;
        const bb = b.mesh.getBoundingInfo().boundingBox;
        // (Worked out while the warm-up runs, behind the loading screen, though only used after it.)
        const known = this.askCopies ? this.wetOf(b) : null;
        const wet = ask && eye > bb.maximumWorld.y + 0.1 ? known : null;
        const { minimumWorld: lo, maximumWorld: hi } = bb;
        let z = zones[n++];
        if (!z) zones.push((z = { min: new Vector3(NaN), max: new Vector3(NaN), wet: null }));
        if (z.wet !== wet || z.min.x !== lo.x - b.side || z.min.y !== lo.y - b.below || z.min.z !== lo.z - b.side || z.max.x !== hi.x + b.side || z.max.y !== hi.y + b.above || z.max.z !== hi.z + b.side) {
          z.min.set(lo.x - b.side, lo.y - b.below, lo.z - b.side);
          z.max.set(hi.x + b.side, hi.y + b.above, hi.z + b.side);
          z.wet = wet;
          moved = true;
        }
      }
      if (moved || zones.length !== n) this.waters++;
      zones.length = n;
      kept.length = 0;
      for (let i = 0; i < length; i++) {
        const m = list[i]!;
        // The markers over heads (view.ts tagDisc) stand in no water.
        if ((m.metadata as { marker?: boolean } | null)?.marker) continue;
        const bb = m.getBoundingInfo().boundingBox;
        const lo = bb.minimumWorld;
        const hi = bb.maximumWorld;
        if (!reaches(zones, lo.x, lo.y, lo.z, hi.x, hi.y, hi.z)) continue;
        const copies = ask ? copiesOf(m) : undefined;
        if (copies) {
          let a = this.inWater.get(m);
          if (!a) this.inWater.set(m, (a = { version: -1, round: -1, yes: true }));
          if (a.version !== copies.version || a.round !== this.waters) {
            a.version = copies.version;
            a.round = this.waters;
            a.yes = false;
            const c = copies.now;
            for (let k = 0; k < c.length && !a.yes; k += 6) a.yes = reaches(zones, c[k]!, c[k + 1]!, c[k + 2]!, c[k + 3]!, c[k + 4]!, c[k + 5]!);
          }
          if (!a.yes) continue;
        }
        kept.push(m);
      }
      return kept;
    };
  }

  /**
   * Where `b` is really wet (wetGround.ts), or null while that isn't known: its surface moved a moment ago (it is worked out
   * once it has lain still). Ground over the water makes a place dry, unless the ground is cut away there or a floor lies
   * lower than the water: a room under the ground may show it.
   */
  private wetOf(b: WaterBody): WetGround | null {
    const bb = b.mesh.getBoundingInfo().boundingBox;
    const { minimumWorld: lo, maximumWorld: hi } = bb;
    const at = b.at;
    if (!at || at.lo.x !== lo.x || at.lo.y !== lo.y || at.lo.z !== lo.z || at.hi.x !== hi.x || at.hi.y !== hi.y || at.hi.z !== hi.z) {
      b.still = at ? 0 : STILL_FRAMES;
      b.at = { lo: lo.clone(), hi: hi.clone() };
      b.wet = null;
    }
    if (b.wet) return b.wet;
    if (b.still! < STILL_FRAMES) {
      b.still!++;
      return null;
    }
    const positions = b.mesh.getVerticesData('position');
    const indices = b.mesh.getIndices();
    if (!positions || !indices) return null;
    const world = b.mesh.getWorldMatrix();
    const placed = new Float32Array(positions.length);
    const p = new Vector3();
    for (let i = 0; i < positions.length; i += 3) Vector3.TransformCoordinatesFromFloatsToRef(positions[i]!, positions[i + 1]!, positions[i + 2]!, world, p).toArray(placed, i);
    const ground = b.sea ? this.map?.terrain : undefined;
    const top = hi.y;
    const open: Rect[] = [];
    if (ground) {
      for (const c of terrainCuts(ground)) open.push([c.min[0], c.min[2], c.max[0], c.max[2]]);
      for (const x of this.levelBoxes ?? []) {
        const w = worldBoxBounds(x);
        if (w.max[1] < top && w.max[1] > lo.y - b.below) open.push([w.min[0], w.min[2], w.max[0], w.max[2]]);
      }
    }
    const land = ground ? (x: number, z: number) => (terrainHeightAt(ground, x, z) ?? -Infinity) > top : undefined;
    return (b.wet = wetGround(placed, indices, b.side, land, open));
  }

  /**
   * A tileable 256² texture made once: RGB a wave normal map (a sum of waves
   * with whole-number frequencies, so it wraps), A a soft value noise (foam
   * lace, lava crust).
   */
  private waveTexture(): RawTexture {
    if (this.waves) return this.waves;
    const n = 256;
    const height = new Float32Array(n * n);
    const noise = new Float32Array(n * n);
    const waves: [number, number, number, number][] = [
      [3, 1, 1, 0.3],
      [-2, 3, 0.7, 1.1],
      [5, -4, 0.35, 2.3],
      [1, 6, 0.3, 0.7],
      [-7, -2, 0.2, 4.1],
      [9, 5, 0.12, 5.2],
      [-4, 11, 0.1, 1.9],
    ];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const u = (x / n) * PI * 2;
        const v = (y / n) * PI * 2;
        let h = 0;
        for (const [a, b, amp, ph] of waves) h += amp * Math.sin(a * u + b * v + ph);
        height[y * n + x] = h;
      }
    }
    // Value noise on a 16-cell lattice (wraps), two octaves.
    let seed = 1234567;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const lattice = (cells: number) => Array.from({ length: cells * cells }, rnd);
    const sample = (g: number[], cells: number, x: number, y: number) => {
      const fx = (x / n) * cells;
      const fy = (y / n) * cells;
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      const tx = fx - ix;
      const ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx);
      const sy = ty * ty * (3 - 2 * ty);
      const at = (i: number, j: number) => g[((j % cells) * cells + (i % cells)) % g.length]!;
      const a = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx;
      const b = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx;
      return a + (b - a) * sy;
    };
    const g8 = lattice(8);
    const g16 = lattice(16);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) noise[y * n + x] = sample(g8, 8, x, y) * 0.65 + sample(g16, 16, x, y) * 0.35;
    const px = new Uint8Array(n * n * 4);
    const hAt = (x: number, y: number) => height[((y + n) % n) * n + ((x + n) % n)]!;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const dx = (hAt(x + 1, y) - hAt(x - 1, y)) * 2.2;
        const dy = (hAt(x, y + 1) - hAt(x, y - 1)) * 2.2;
        const len = Math.hypot(dx, dy, 1);
        const i = (y * n + x) * 4;
        px[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
        px[i + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
        px[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
        px[i + 3] = Math.round(Math.max(0, Math.min(1, noise[y * n + x]!)) * 255);
      }
    }
    const tex = RawTexture.CreateRGBATexture(px, n, n, this.scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
    tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
    this.waves = tex;
    return tex;
  }

  /** Every liquid's mesh (automation and measurements). */
  /**
   * The cameras the world is drawn for (split screen: one a seat; the game view's laySeats). The mirror and the scene
   * depth are each drawn once a frame, for the first seat's eye: in the other views they showed the first seat's
   * surroundings and took its depth for theirs (white shallows across deep water; WS01,
   * docs/perf/2026-12-20-split-mirror.md). With more than one view the water reads its baked depth and reflects the
   * sky, as on Medium, and neither is drawn. One view again: as before. A depth map the height fog reads whole is the
   * fog's (SkyEffects folds the mist with more than one view) and is left as it is.
   */
  setCameras(cameras: readonly Camera[]): void {
    const one = new Set(cameras).size <= 1;
    if (one === this.oneView) return;
    this.oneView = one;
    for (const m of this.eyeMaterials) m.setFloat('oneEye', one ? 1 : 0);
    if (this.depth && !wholeSceneDepth(this.depth)) this.depth.enabled = one;
    // (The mirror's own watch, mirrorFor, stops and starts it from the next frame.)
  }

  surfaces(): Mesh[] {
    return this.scene.meshes.filter((m): m is Mesh => m instanceof Mesh && m.material instanceof ShaderMaterial && m.material.name.startsWith('liquid_'));
  }

  /** Whether the high-quality mirror is in use (automation). */
  get mirrored(): boolean {
    return !!this.mirror;
  }

  dispose(): void {
    for (const m of this.materials) m.dispose();
    this.materials.length = 0;
    if (this.mirror) {
      const k = this.scene.customRenderTargets.indexOf(this.mirror);
      if (k >= 0) this.scene.customRenderTargets.splice(k, 1);
      this.mirror.dispose();
    }
    this.mirror = null;
    for (const o of this.observers) o.remove();
    this.observers.length = 0;
    this.waves?.dispose();
    this.waves = null;
    this.fx.dispose();
  }
}

/** Big static meshes worth reflecting: the level, the terrain, the border and the backdrop (sky included). */
function mirrorable(m: AbstractMesh): boolean {
  if (!(m.name.startsWith('map_') || m.name.startsWith('backdrop_') || m.name.startsWith('border_'))) return false;
  if (m.isDisposed() || m.getTotalVertices() === 0) return false;
  // Foliage and other scattered thin instances stay out.
  if ((m as Mesh).thinInstanceCount > 0) return false;
  const mat = m.material as { alpha?: number } | null;
  return !(mat && mat.alpha !== undefined && mat.alpha < 0.99);
}

// ---------------------------------------------------------------- splashes and ripples

interface Ring {
  at: Vec3;
  born: number;
  life: number;
  size: number;
}
interface Drop {
  p: Vec3;
  v: Vec3;
  born: number;
  life: number;
  floor: number;
}

const MAX_RINGS = 48;
const MAX_DROPS = 160;

/**
 * Cheap splash particles: rings spreading on the surface and droplets thrown
 * up, each kind one thin-instanced mesh (one draw call), recycled.
 */
export class WaterFx {
  private rings: Ring[] = [];
  private drops: Drop[] = [];
  private ringMesh: Mesh | null = null;
  private dropMesh: Mesh | null = null;
  private ringBuf = new Float32Array(MAX_RINGS * 16);
  private dropBuf = new Float32Array(MAX_DROPS * 16);
  private observer: Observer<Scene> | null = null;
  /** Until then (ms) each kind draws one copy out of sight while it has none: the loading gate's warm-up (warm). */
  private warmUntil = 0;
  /** Bodies and projectiles last frame: where they were and whether they were in a liquid. */
  private readonly bodies = new Map<number, { y: number; x: number; z: number; ripple: number; inside: boolean }>();
  private readonly shells = new Map<number, { p: Vec3; inside: boolean }>();
  /** Liquids as boxes (top = max.y), set with the map. */
  liquids: readonly { min: Vec3; max: Vec3; liquid: Liquid }[] = [];
  /** A splash worth hearing (someone or something going in). */
  onSplash: ((at: Vec3, big: boolean) => void) | null = null;

  constructor(private readonly scene: Scene) {}

  private ensure(): void {
    if (this.ringMesh || this.scene.isDisposed) return;
    const ring = CreateDisc('waterfx_rings', { radius: 0.5, tessellation: 24 }, this.scene);
    ring.rotationQuaternion = Quaternion.RotationYawPitchRoll(0, PI / 2, 0);
    ring.bakeCurrentTransformIntoVertices();
    const rm = new StdMat('waterfx_ringMat', this.scene);
    rm.diffuseColor = new Color3(0.85, 0.93, 0.95);
    rm.emissiveColor = new Color3(0.35, 0.4, 0.42);
    rm.specularColor = Color3.Black();
    rm.opacityTexture = ringTexture(this.scene);
    rm.opacityTexture.getAlphaFromRGB = true;
    rm.alpha = 0.75;
    rm.backFaceCulling = false;
    rm.disableDepthWrite = true;
    ring.material = rm;
    ring.isPickable = false;
    ring.thinInstanceSetBuffer('matrix', this.ringBuf, 16, false);
    ring.thinInstanceCount = 0;
    // Hidden while it has nothing to draw: at a count of 0 Babylon draws the mesh's own disc, at the origin (WM01).
    ring.isVisible = false;
    ring.alwaysSelectAsActiveMesh = true;
    const drop = CreateBox('waterfx_drops', { size: 0.07 }, this.scene);
    const dm = new StdMat('waterfx_dropMat', this.scene);
    dm.diffuseColor = new Color3(0.8, 0.9, 0.95);
    dm.emissiveColor = new Color3(0.35, 0.4, 0.45);
    dm.specularColor = new Color3(0.9, 0.9, 0.9);
    dm.alpha = 0.8;
    drop.material = dm;
    drop.isPickable = false;
    drop.thinInstanceSetBuffer('matrix', this.dropBuf, 16, false);
    drop.thinInstanceCount = 0;
    drop.isVisible = false;
    drop.alwaysSelectAsActiveMesh = true;
    this.ringMesh = ring;
    this.dropMesh = drop;
    this.observer = this.scene.onBeforeRenderObservable.add(() => this.step());
  }

  private surfaceAt(p: Vec3): { top: number; liquid: Liquid } | null {
    for (const l of this.liquids) if (p.x >= l.min.x && p.x <= l.max.x && p.z >= l.min.z && p.z <= l.max.z && p.y <= l.max.y + 0.05 && p.y >= l.min.y - 0.5) return { top: l.max.y, liquid: l.liquid };
    return null;
  }

  /**
   * The loading gate's warm-up (GameView.prewarm): on a map with water, the rings and drops are made now and each
   * draws one copy out of sight for `ms`, so their thin-instanced shaders are built before play (the first splash
   * built the drops' mid-match: round 3 of docs/PERF_96.md).
   */
  warm(ms: number): void {
    if (!this.liquids.length) return;
    this.ensure();
    this.warmUntil = performance.now() + ms;
  }

  /** A splash at a point on a surface: a ring (or two) and droplets thrown up. */
  splash(at: Vec3, strength: number, liquid: Liquid = 'water'): void {
    this.ensure();
    const now = performance.now();
    if (liquid !== 'lava') {
      this.addRing({ at, born: now, life: 900 + strength * 500, size: 1.2 + strength * 2.4 });
      if (strength > 0.6) this.addRing({ at, born: now + 120, life: 1100, size: 0.8 + strength * 1.6 });
    }
    const count = Math.round(3 + strength * 12);
    for (let k = 0; k < count; k++) {
      const a = Math.random() * PI * 2;
      const s = (0.6 + Math.random() * 1.6) * (0.5 + strength);
      this.addDrop({ p: { ...at }, v: { x: Math.cos(a) * s * 0.6, y: 2 + Math.random() * 3 * (0.4 + strength), z: Math.sin(a) * s * 0.6 }, born: now, life: 900, floor: at.y });
    }
  }

  /** A small ring where something moves through the surface. */
  ripple(at: Vec3, size = 1.4): void {
    this.ensure();
    this.addRing({ at, born: performance.now(), life: 1200, size });
  }

  private addRing(r: Ring): void {
    if (this.rings.length >= MAX_RINGS) this.rings.shift();
    this.rings.push(r);
  }

  private addDrop(d: Drop): void {
    if (this.drops.length >= MAX_DROPS) this.drops.shift();
    this.drops.push(d);
  }

  /**
   * Bodies (players, NPCs) and projectiles this frame: going in makes a
   * splash, wading or swimming at the surface leaves ripples.
   */
  track(bodies: readonly { slot: number; x: number; y: number; z: number }[], projectiles: ReadonlyMap<number, readonly [number, number, number, number, ...number[]]>): void {
    if (!this.liquids.length) return;
    const now = performance.now();
    const seen = new Set<number>();
    for (const b of bodies) {
      seen.add(b.slot);
      const s = this.surfaceAt({ x: b.x, y: b.y, z: b.z });
      const inside = !!s && b.y < s.top;
      const last = this.bodies.get(b.slot);
      if (!last) {
        this.bodies.set(b.slot, { x: b.x, y: b.y, z: b.z, ripple: now, inside });
        continue;
      }
      if (s && inside && !last.inside && Math.hypot(b.x - last.x, b.z - last.z) < 6) {
        const fall = Math.max(0, last.y - b.y);
        this.splash({ x: b.x, y: s.top + 0.02, z: b.z }, Math.min(1, 0.4 + fall * 0.8), s.liquid);
        this.onSplash?.({ x: b.x, y: s.top, z: b.z }, true);
      } else if (s && inside && b.y > s.top - 1.7 && now - last.ripple > 380 && Math.hypot(b.x - last.x, b.z - last.z) > 0.05) {
        this.ripple({ x: b.x, y: s.top + 0.02, z: b.z }, 1.2);
        last.ripple = now;
      }
      Object.assign(last, { x: b.x, y: b.y, z: b.z, inside });
    }
    for (const k of [...this.bodies.keys()]) if (!seen.has(k)) this.bodies.delete(k);
    const live = new Set<number>();
    for (const [id, p] of projectiles) {
      live.add(id);
      const at = { x: p[0], y: p[1], z: p[2] };
      const s = this.surfaceAt(at);
      const inside = !!s && at.y < s.top;
      const last = this.shells.get(id);
      if (last && s && inside && !last.inside) {
        this.splash({ x: at.x, y: s.top + 0.02, z: at.z }, 0.45, s.liquid);
        this.onSplash?.({ x: at.x, y: s.top, z: at.z }, false);
      }
      this.shells.set(id, { p: at, inside });
    }
    for (const k of [...this.shells.keys()]) if (!live.has(k)) this.shells.delete(k);
  }

  /** A hitscan shot from `from` to `to`: where it crosses a liquid's surface, a little splash. */
  /** A round crossing a liquid's surface: a splash where it went in (returned: null when it crossed none). */
  shot(from: Vec3, to: Vec3): Vec3 | null {
    if (!this.liquids.length || from.y === to.y) return null;
    for (const l of this.liquids) {
      const top = l.max.y;
      if ((from.y - top) * (to.y - top) >= 0) continue;
      const t = (from.y - top) / (from.y - to.y);
      const x = from.x + (to.x - from.x) * t;
      const z = from.z + (to.z - from.z) * t;
      if (x < l.min.x || x > l.max.x || z < l.min.z || z > l.max.z) continue;
      this.splash({ x, y: top + 0.02, z }, 0.15, l.liquid);
      return { x, y: top + 0.02, z };
    }
    return null;
  }

  private step(): void {
    const now = performance.now();
    const dt = Math.min(0.05, this.scene.getEngine().getDeltaTime() / 1000);
    this.rings = this.rings.filter((r) => now - r.born < r.life);
    this.drops = this.drops.filter((d) => now - d.born < d.life && d.p.y >= d.floor - 0.05);
    const m = new Matrix();
    let n = 0;
    for (const r of this.rings) {
      const f = Math.max(0, (now - r.born) / r.life);
      // Not started yet (a second, later ring): hidden.
      const s = now < r.born ? 0 : r.size * (0.25 + f * 0.9);
      Matrix.ComposeToRef(new Vector3(s, 1, s), Quaternion.Identity(), new Vector3(r.at.x, r.at.y, r.at.z), m);
      m.copyToArray(this.ringBuf, n++ * 16);
    }
    // Warming up: one copy far below the map (scaled to nothing) while there are none.
    const parked = now < this.warmUntil;
    if (parked && !n) Matrix.ComposeToRef(Vector3.ZeroReadOnly, Quaternion.Identity(), new Vector3(0, -10000, 0), m).copyToArray(this.ringBuf, n++ * 16);
    if (this.ringMesh) {
      this.ringMesh.thinInstanceCount = n;
      // (None to draw: hidden, or Babylon draws the base disc itself at the origin; WM01.)
      this.ringMesh.isVisible = n > 0;
      if (n) this.ringMesh.thinInstanceBufferUpdated('matrix');
      (this.ringMesh.material as StdMat).alpha = 0.7;
    }
    n = 0;
    for (const d of this.drops) {
      d.v.y -= 9.8 * dt;
      d.p.x += d.v.x * dt;
      d.p.y += d.v.y * dt;
      d.p.z += d.v.z * dt;
      const f = (now - d.born) / d.life;
      const s = Math.max(0.2, 1 - f);
      Matrix.ComposeToRef(new Vector3(s, s * 1.6, s), Quaternion.Identity(), new Vector3(d.p.x, d.p.y, d.p.z), m);
      m.copyToArray(this.dropBuf, n++ * 16);
    }
    if (parked && !n) Matrix.ComposeToRef(Vector3.ZeroReadOnly, Quaternion.Identity(), new Vector3(0, -10000, 0), m).copyToArray(this.dropBuf, n++ * 16);
    if (this.dropMesh) {
      this.dropMesh.thinInstanceCount = n;
      this.dropMesh.isVisible = n > 0;
      if (n) this.dropMesh.thinInstanceBufferUpdated('matrix');
    }
  }

  /** Live particles (automation). */
  get active(): number {
    return this.rings.length + this.drops.length;
  }

  dispose(): void {
    if (this.observer) this.scene.onBeforeRenderObservable.remove(this.observer);
    this.observer = null;
    this.ringMesh?.material?.dispose();
    this.ringMesh?.dispose();
    this.dropMesh?.material?.dispose();
    this.dropMesh?.dispose();
    this.ringMesh = this.dropMesh = null;
    this.rings = [];
    this.drops = [];
    this.bodies.clear();
    this.shells.clear();
  }
}

/** A soft ring (white edge, clear middle), made once per scene. */
function ringTexture(scene: Scene): RawTexture {
  const n = 64;
  const px = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2);
      const v = Math.max(0, 1 - Math.abs(r - 0.82) / 0.12) * (r < 1 ? 1 : 0);
      const i = (y * n + x) * 4;
      px[i] = px[i + 1] = px[i + 2] = Math.round(v * 255);
      px[i + 3] = 255;
    }
  }
  return RawTexture.CreateRGBATexture(px, n, n, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
}

/** A body of water shows its mirror out to this many times its longer side from a camera, and at least MIRROR_MIN_REACH. */
export const MIRROR_REACH_SIDES = 6;
export const MIRROR_MIN_REACH = 80;
/** Frames the mirror takes to come in or go where the water may be showing (WaterVisuals.unhidden). */
export const MIRROR_EASE = 12;

/** Whether `eye` is near enough to a body of water for its mirror to show: within MIRROR_REACH_SIDES of its longer side (St. Jasper's 22 m pool: 132 m; a lake: the whole map). */
function inMirrorReach(m: AbstractMesh, eye: Vec3): boolean {
  const { minimumWorld: lo, maximumWorld: hi } = m.getBoundingInfo().boundingBox;
  const dx = Math.max(lo.x - eye.x, 0, eye.x - hi.x);
  const dy = Math.max(lo.y - eye.y, 0, eye.y - hi.y);
  const dz = Math.max(lo.z - eye.z, 0, eye.z - hi.z);
  const reach = Math.max(MIRROR_MIN_REACH, MIRROR_REACH_SIDES * Math.max(hi.x - lo.x, hi.z - lo.z));
  return dx * dx + dy * dy + dz * dz <= reach * reach;
}

/**
 * Whether any of `meshes` (switched on) is inside one of the cameras' views now, and near enough for its mirror to
 * show (inMirrorReach). Past that the water is a few pixels at a grazing angle and keeps the last picture it had. Each
 * camera's view matrix is brought up to date first (this runs before the frame's render, which is what would otherwise
 * do it), so water coming into view counts in the frame it does.
 */
export function waterInView(meshes: readonly AbstractMesh[], cameras: readonly Camera[]): boolean {
  if (!meshes.length) return false;
  for (const cam of cameras) {
    const planes = Frustum.GetPlanes(cam.getViewMatrix().multiply(cam.getProjectionMatrix()));
    const eye = cam.globalPosition;
    for (const m of meshes) {
      if (m.isDisposed() || !m.isEnabled()) continue;
      if (m.getBoundingInfo().isInFrustum(planes) && inMirrorReach(m, eye)) return true;
    }
  }
  return false;
}
