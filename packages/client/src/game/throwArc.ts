import type { Scene } from '@babylonjs/core/scene';
import { Effect } from '@babylonjs/core/Materials/effect';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { THROWABLE_DEFS, predictThrow, type PredictedPath, type ProjectileSpec, type RaycastFn, type ThrowableKind, type Vec3 } from '@tiletrigger/shared';
import { byTheWay, frameWay } from './frameFit.ts';
import { DEFAULT_MASK, ownMask } from './viewSeats.ts';

/**
 * The guide for a held throw ("Landing marker", owner, 2026-12-31): a thin white line to the first thing it touches, a
 * hollow diamond at each bounce and dashes after the first, a small bullseye where it ends with the distance beside it
 * in whole metres, and the ground (or wall) its effect reaches: amber for a blast, cyan dashes for a cloud, mint dots
 * for a mine's trigger. Only the level is taken into account: players and vehicles that get in the way after you throw
 * still change where it goes. Everything keeps the scene's depth, so cover hides what is behind it.
 *
 * One mesh and one draw of a fixed number of corners, written over in place while a throw is held; nothing is worked
 * out or drawn while none is. The line and the small marks are as wide on the screen near and far. Each split-screen
 * seat has its own, which only its own view draws.
 */

/** What the marked area stands for. */
export type ThrowMark = 'blast' | 'cloud' | 'mine';

/** How far a throw reaches where it lands (0: nothing to show), and what that is: a mine's trigger, a blast, or a cloud or puddle. */
export function throwReach(spec: ProjectileSpec): { radius: number; mark: ThrowMark } {
  if (spec.mine) return { radius: spec.mine.triggerRadius, mark: 'mine' };
  if (spec.splashRadius) return { radius: spec.splashRadius, mark: 'blast' };
  return { radius: spec.zone?.radius ?? 0, mark: spec.zone?.kind === 'smoke' || spec.zone?.kind === 'toxic' ? 'cloud' : 'blast' };
}

/** Points along the line at most (its two ends and every bounce shown are always among them). */
export const LINE_POINTS = 96;
/** Bounces with a diamond at most, and how far apart (m): the last hops of a rolling grenade are one place. */
export const DIAMONDS = 6;
const DIAMOND_GAP = 0.6;
/** The first bounce, where the line turns to dashes, is marked this near the end too (m). */
const FIRST_GAP = 0.25;
/** The area's rings (parts of its radius; the last a little outside: the edge is cut round in the shader) and corners a ring. */
const RINGS = [0.36, 0.7, 1.05] as const;
const SPOKES = 20;
const AREA = RINGS.length * SPOKES;
/** Corners of the area whose ground is looked up in one picture: all of them again every tenth. */
const LOOK_UPS = AREA / 10;
/** The area follows the ground this far off its slope (m); past that it is a ledge, a drop or a crate. */
const STEP = 0.5;
/** Steeper than this (the surface's way up) is a wall: the area lies flat on it. */
const WALL = 0.7;
const LIFT = 0.05;

const AT_LINE = AREA + 1;
const AT_DIAMOND = AT_LINE + LINE_POINTS * 2;
const AT_EYE = AT_DIAMOND + DIAMONDS * 4;
const AT_LABEL = AT_EYE + 4;
const CORNERS = AT_LABEL + 4;

const NAME = 'throwGuide';

Effect.ShadersStore[`${NAME}VertexShader`] = `
precision highp float;
attribute vec3 position;
attribute vec4 way;
attribute vec4 what;
uniform mat4 world;
uniform mat4 view;
uniform mat4 viewProjection;
uniform vec3 eye;
uniform vec4 screen;
varying vec4 vWhat;
varying vec3 vClip;
varying float vHalf;
void main() {
  vec3 p = (world * vec4(position, 1.0)).xyz;
  float depth = max(0.05, (viewProjection * vec4(p, 1.0)).w);
  // Metres a pixel of this view is wide there; screen.y: how much bigger than on a plain 1080 line screen.
  float px = depth * screen.x;
  float s = screen.y;
  vec3 toEye = normalize(eye - p + vec3(0.0, 0.00001, 0.0));
  vHalf = what.x < 0.5 ? way.w : 1.0;
  // The area before the folds of the ground between its corners: drawn a little nearer than it is, in the same place.
  if (what.x < 0.5) p += toEye * min(0.6, depth * 0.07);
  if (what.x > 0.5 && what.x < 1.5) {
    vHalf = 2.3 * s;
    vec3 side = cross(way.xyz, toEye);
    p += side / max(length(side), 0.0001) * way.w * vHalf * px;
  } else if (what.x > 1.5) {
    vec3 right = vec3(view[0][0], view[1][0], view[2][0]);
    vec3 up = vec3(view[0][1], view[1][1], view[2][1]);
    if (what.x < 2.5) {
      vHalf = clamp(0.13 / px, 6.5 * s, 11.0 * s);
      p += (right * what.y + up * what.z) * vHalf * px;
      p += toEye * (vHalf * px * 1.3 + 0.05);
    } else if (what.x < 3.5) {
      // Half turned from the surface it is on to the eye: it lies there, and is never seen edge on.
      vHalf = clamp(0.24 / px, 9.0 * s, 20.0 * s);
      vec3 face = normalize(way.xyz * 0.8 + toEye);
      vec3 a = normalize(cross(up + right * 0.001, face));
      vec3 b = cross(face, a);
      p += (a * what.y + b * what.z) * vHalf * px;
      p += toEye * (vHalf * px + 0.05);
    } else {
      vec2 off = vec2(what.y * 25.0 + 42.0, what.z * 12.0 + 24.0) * s * px;
      p += right * off.x + up * off.y + toEye * 0.1;
    }
  }
  vWhat = what;
  gl_Position = viewProjection * vec4(p, 1.0);
  vClip = gl_Position.xyw;
}`;

Effect.ShadersStore[`${NAME}FragmentShader`] = `
precision highp float;
varying vec4 vWhat;
varying vec3 vClip;
varying float vHalf;
uniform vec4 screen;
uniform vec4 mark;
uniform vec3 tint;
uniform vec3 figures;
uniform sampler2D sheet;
// A stroke of half width w at distance d (px), and the finer dark one round it.
vec2 stroke(float d, float w) {
  float s = screen.y;
  return vec2(1.0 - smoothstep(w * s - 0.5, w * s + 0.5, d), 1.0 - smoothstep((w + 1.0) * s - 0.5, (w + 1.0) * s + 0.5, d));
}
float figure(float n, float x, float y) {
  if (n < 0.0 || abs(x) > 0.5 || abs(y) > 0.5) return 0.0;
  return texture2D(sheet, vec2((n + 0.5 + x) / 11.0, 0.5 + y)).r;
}
void main() {
  // (Asked for before any branch: the area's own place, in parts of its radius.)
  vec2 q = vWhat.yz;
  vec2 qx = dFdx(q);
  vec2 qy = dFdy(q);
  vec3 c = vec3(0.92);
  float a = 0.0;
  float s = screen.y;
  // Nothing over the reticle.
  vec2 seen = vClip.xy / max(vClip.z, 0.0001) * vec2(screen.z, 1.0);
  float clear = smoothstep(0.05, 0.1, length(seen));
  if (vWhat.x < 0.5) {
    float r = max(length(q), 0.0001);
    if (r > 1.0) discard;
    vec2 dir = q / r;
    float inward = (1.0 - r) / max(length(vec2(dot(dir, qx), dot(dir, qy))), 0.00001);
    vec2 turn = vec2(-dir.y, dir.x) / r;
    float round_ = atan(q.y, q.x) / 6.2831853 * mark.y;
    float along = abs(fract(round_) - 0.5) / max(length(vec2(dot(turn, qx), dot(turn, qy))) / 6.2831853 * mark.y, 0.00001);
    vec2 edge = stroke(abs(inward - 2.6 * s), 0.9);
    if (mark.x > 1.5) edge = stroke(length(vec2(along, inward - 3.8 * s)), 2.2);
    else if (mark.x > 0.5) edge *= smoothstep(0.17, 0.2, abs(fract(round_) - 0.5));
    c = mix(tint * 0.12, tint, max(edge.x, 1.0 - edge.y));
    // (On a wall: not over its openings, where nothing carries it.)
    a = max(max(edge.x * 0.9, edge.y * 0.4), 0.13) * (1.0 - smoothstep(0.2, 0.5, vHalf));
  } else if (vWhat.x < 1.5) {
    vec2 e = stroke(abs(vWhat.z) * vHalf, 0.9);
    // Dashes after the first bounce; none of it at the hand.
    float past = vWhat.y - mark.z;
    float gap = past > 0.0 ? smoothstep(0.52, 0.56, fract(past / 0.62)) : 0.0;
    c = mix(vec3(0.05), c, e.x);
    a = max(e.x * 0.95, e.y * 0.5) * (1.0 - gap) * clear * smoothstep(0.5, 2.2, vWhat.y);
  } else if (vWhat.x < 2.5) {
    vec2 e = stroke(abs((abs(q.x) + abs(q.y)) - 0.68) * vHalf * 0.7071, 0.9);
    c = mix(vec3(0.05), c, e.x);
    a = max(e.x * 0.95, e.y * 0.5) * clear;
  } else if (vWhat.x < 3.5) {
    float r = length(q) * vHalf;
    vec2 ring = stroke(abs(r - vHalf * 0.72), 1.0);
    vec2 dot_ = stroke(r, max(1.6, vHalf * 0.2 / s));
    vec2 e = max(ring, dot_);
    c = mix(vec3(0.05), c, e.x);
    a = max(e.x * 0.95, e.y * 0.5);
  } else {
    // The distance on a dark plate with round corners: one or two figures and an m.
    vec2 at = q * vec2(25.0, 12.0);
    vec2 corner = max(abs(at) - vec2(19.0, 6.0), 0.0);
    a = (1.0 - smoothstep(5.0, 6.0, length(corner))) * 0.72;
    float two = step(0.0, figures.x);
    float x = at.x + two * 5.0;
    float ink = max(max(figure(figures.x, (x + 9.0) / 15.0, at.y / 20.0), figure(figures.y, (x + 9.0 - two * 10.0) / 15.0, at.y / 20.0)), figure(10.0, (x - 5.0 - two * 9.0) / 15.0, at.y / 20.0));
    c = mix(vec3(0.03, 0.035, 0.045), c, ink);
    a = max(a, ink * step(0.01, a));
  }
  if (a < 0.01) discard;
  gl_FragColor = vec4(c, a);
}`;

/** The areas' colours, and how the shader draws their edge (0 whole, 1 dashes, 2 dots) with a dash or dot every so many metres. */
const LOOKS: Record<ThrowMark, { tint: [number, number, number]; edge: number; every: number }> = {
  blast: { tint: [0.95, 0.6, 0.12], edge: 0, every: 1 },
  cloud: { tint: [0.25, 0.8, 0.92], edge: 1, every: 0.9 },
  mine: { tint: [0.45, 0.92, 0.68], edge: 2, every: 0.42 },
};

/** The figures 0 to 9 and an m, white on black: one picture a scene, drawn once. */
const sheets = new WeakMap<Scene, DynamicTexture>();
const CELL = { w: 30, h: 40 };
function figureSheet(scene: Scene): DynamicTexture {
  let t = sheets.get(scene);
  if (!t) {
    t = new DynamicTexture('throwFigures', { width: CELL.w * 11, height: CELL.h }, scene, false, Texture.BILINEAR_SAMPLINGMODE);
    sheets.set(scene, t);
    drawFigures(t);
    // (A lost context gives the picture back empty.)
    const again = scene.getEngine().onContextRestoredObservable.add(() => drawFigures(t!));
    t.onDisposeObservable.addOnce(() => scene.getEngine().onContextRestoredObservable.remove(again));
  }
  return t;
}
function drawFigures(t: DynamicTexture): void {
  const g = t.getContext() as unknown as CanvasRenderingContext2D;
  g.fillStyle = '#000';
  g.fillRect(0, 0, CELL.w * 11, CELL.h);
  g.fillStyle = '#fff';
  g.font = '600 32px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < 11; i++) g.fillText(i < 10 ? String(i) : 'm', (i + 0.5) * CELL.w, CELL.h / 2 + 2, CELL.w - 2);
  t.update();
}

const UP: Vec3 = { x: 0, y: 1, z: 0 };
const DOWN: Vec3 = { x: 0, y: -1, z: 0 };

export class ThrowArc {
  private mesh: Mesh | null = null;
  private material: ShaderMaterial | null = null;
  private readonly pos = new Float32Array(CORNERS * 3);
  private readonly way = new Float32Array(CORNERS * 4);
  private readonly what = new Float32Array(CORNERS * 4);
  /** How far each corner of the area lies off its slope, as last looked up, and the corner looked up next. */
  private readonly off = new Float32Array(AREA);
  /** 1 where the wall an area lies on has an opening. */
  private readonly bare = new Float32Array(AREA);
  private onGround = false;
  private next = 0;
  private readonly last: Vec3 = { x: 0, y: 0, z: 0 };
  private fresh = true;
  /** Which points of the path the line goes through. */
  private readonly picked = new Uint16Array(LINE_POINTS);
  private readonly markNow = new Vector4();
  private readonly tintNow = new Vector3();
  /** Which area's colour `tintNow` holds, and for which tone map of the frame (frameFit.ts). */
  private tintOf = '';
  private readonly figuresNow = new Vector3();
  private readonly held = { kind: null as ThrowableKind | null, yaw: 0, pitch: 0, x: 0, y: 0, z: 0, pictures: 0 };
  private shownNow: { metres: number; diamonds: number; dashed: boolean; mark: ThrowMark | null; radius: number; end: Vec3 } | null = null;

  /** `seat`: whose guide it is (only their view draws it, with more than one). */
  constructor(private readonly scene: Scene, private readonly seat = 0) {}

  /** What is shown now, or null (tests). */
  get shown(): Readonly<NonNullable<ThrowArc['shownNow']>> | null {
    return this.mesh?.isEnabled() ? this.shownNow : null;
  }

  /**
   * Whether the guide already shows this very throw: held still, it is worked out again only every sixth picture (a door
   * may have closed since).
   */
  still(kind: ThrowableKind, feet: Vec3, yaw: number, pitch: number): boolean {
    const w = this.held;
    const same = !!this.mesh?.isEnabled() && w.kind === kind && w.yaw === yaw && w.pitch === pitch && w.x === feet.x && w.y === feet.y && w.z === feet.z;
    if (same && ++w.pictures < 6) return true;
    w.kind = kind;
    w.yaw = yaw;
    w.pitch = pitch;
    w.x = feet.x;
    w.y = feet.y;
    w.z = feet.z;
    w.pictures = 0;
    return false;
  }

  /** Made while the match loads, so that the first throw has its program. */
  warm(): void {
    this.make();
    this.material!.isReady(this.mesh!);
  }

  private make(): Mesh {
    if (this.mesh) return this.mesh;
    const m = new ShaderMaterial(NAME, this.scene, { vertex: NAME, fragment: NAME }, { attributes: ['position', 'way', 'what'], uniforms: ['world', 'view', 'viewProjection', 'eye', 'screen', 'mark', 'tint', 'figures'], samplers: ['sheet'], needAlphaBlending: true });
    m.alphaMode = Constants.ALPHA_COMBINE;
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    m.zOffset = -2;
    m.setTexture('sheet', figureSheet(this.scene));
    // A pixel's size in the view being drawn: the seats' views differ, and High draws smaller than the screen at times.
    m.onBindObservable.add(() => {
      const engine = this.scene.getEngine();
      const box = this.scene.activeCamera?.viewport;
      const whole = engine.getRenderHeight();
      const h = Math.max(1, whole * (box?.height ?? 1));
      const w = Math.max(1, engine.getRenderWidth() * (box?.width ?? 1));
      const page = engine.getRenderingCanvas()?.clientHeight || whole;
      const eye = this.scene.activeCamera?.globalPosition;
      const e = m.getEffect();
      e?.setFloat4('screen', 2 / (h * (this.scene.getProjectionMatrix().m[5] || 1)), Math.max(h / 1080, (0.9 * whole) / page), w / h, 0);
      if (eye) e?.setFloat3('eye', eye.x, eye.y, eye.z);
    });
    const mesh = new Mesh(NAME, this.scene);
    mesh.isPickable = false;
    // (Its corners are written over: its own bounds are never right, and it is only on while it is wanted.)
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.doNotSyncBoundingInfo = true;
    mesh.metadata = { effect: true };
    this.fixed();
    mesh.setVerticesData('position', this.pos, true, 3);
    mesh.setVerticesData('way', this.way, true, 4);
    mesh.setVerticesData('what', this.what, true, 4);
    mesh.setIndices(corners());
    mesh.material = m;
    mesh.setEnabled(false);
    this.material = m;
    return (this.mesh = mesh);
  }

  /** What never changes: each corner's kind and its place in its mark. */
  private fixed(): void {
    const put = (i: number, kind: number, u: number, v: number) => {
      this.what[i * 4] = kind;
      this.what[i * 4 + 1] = u;
      this.what[i * 4 + 2] = v;
    };
    for (let r = 0; r < RINGS.length; r++) for (let k = 0; k < SPOKES; k++) put(1 + r * SPOKES + k, 0, Math.cos((k / SPOKES) * Math.PI * 2) * RINGS[r]!, Math.sin((k / SPOKES) * Math.PI * 2) * RINGS[r]!);
    for (let i = 0; i < LINE_POINTS * 2; i++) {
      put(AT_LINE + i, 1, 0, i % 2 ? 1 : -1);
      this.way[(AT_LINE + i) * 4 + 3] = i % 2 ? 1 : -1;
    }
    for (let q = 0; q < DIAMONDS + 2; q++) for (let k = 0; k < 4; k++) put(AT_DIAMOND + q * 4 + k, q < DIAMONDS ? 2 : q === DIAMONDS ? 3 : 4, k === 0 || k === 3 ? -1 : 1, k < 2 ? -1 : 1);
  }

  /** Show the guide for `path`, thrown from `feet`, reaching `radius` metres where it ends; null hides it. `ray`: the level. */
  show(path: PredictedPath | null, radius: number, mark: ThrowMark, feet: Vec3, ray: RaycastFn, seats = 1): void {
    if (!path) return this.hide();
    const mesh = this.make();
    const m = this.material!;
    const { end } = path;
    if (!mesh.isEnabled()) this.fresh = true;
    // Everything is written from the end: small numbers, and the see-through things sort by it.
    mesh.position.set(end.x, end.y, end.z);
    mesh.layerMask = seats > 1 ? ownMask(this.seat) : DEFAULT_MASK;
    const solid = this.line(path, end);
    const diamonds = this.diamonds(path, end);
    const reach = this.area(path, radius, ray);
    const n = path.normal;
    for (let k = 0; k < 4; k++) {
      this.place(AT_EYE + k, 0, 0, 0);
      this.place(AT_LABEL + k, 0, 0, 0);
      this.way[(AT_EYE + k) * 4] = n?.x ?? 0;
      this.way[(AT_EYE + k) * 4 + 1] = n?.y ?? 0;
      this.way[(AT_EYE + k) * 4 + 2] = n?.z ?? 0;
    }
    const metres = Math.min(99, Math.round(Math.hypot(end.x - feet.x, end.y - feet.y, end.z - feet.z)));
    const look = LOOKS[mark];
    m.setVector4('mark', this.markNow.set(look.edge, Math.max(8, Math.round((Math.PI * 2 * reach) / look.every)), solid, 0));
    // High tone maps the frame after this: the colour to write for this colour to show (washed out otherwise).
    const way = frameWay(this.scene);
    const tintOf = `${mark}${way.version}`;
    if (tintOf !== this.tintOf) {
      this.tintOf = tintOf;
      const c = way.version ? byTheWay(way.way, look.tint) : look.tint;
      this.tintNow.set(c[0], c[1], c[2]);
    }
    m.setVector3('tint', this.tintNow);
    m.setVector3('figures', this.figuresNow.set(metres > 9 ? Math.floor(metres / 10) : -1, metres % 10, 0));
    mesh.updateVerticesData('position', this.pos);
    mesh.updateVerticesData('way', this.way);
    mesh.updateVerticesData('what', this.what);
    mesh.setEnabled(true);
    this.shownNow = { metres, diamonds, dashed: path.bounces.length > 0, mark: reach > 0 ? mark : null, radius: reach, end };
  }

  private place(i: number, x: number, y: number, z: number): void {
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
  }

  /** The line's corners; how far along it (m) the first bounce is. */
  private line(path: PredictedPath, end: Vec3): number {
    const { points, touched } = path;
    const pos = this.pos;
    const last = points.length - 1;
    // Every so many points, and every bounce shown (a corner cut off would miss the wall), and the end.
    const step = Math.max(1, Math.ceil(last / (LINE_POINTS - DIAMONDS - 2)));
    let n = 0;
    let t = 0;
    for (let i = 0; i <= last && n < LINE_POINTS; i++) {
      while (t < touched.length && touched[t]! < i) t++;
      if (i % step === 0 || i === last || (t < DIAMONDS && touched[t] === i)) this.picked[n++] = i;
    }
    let far = 0;
    let solid = Infinity;
    const first = touched[0] ?? -1;
    let before: Vec3 | null = null;
    for (let k = 0; k < LINE_POINTS; k++) {
      const at = Math.min(k, n - 1);
      const p = k >= n - 1 ? end : points[this.picked[at]!]!;
      const from = points[this.picked[Math.max(0, at - 1)]!]!;
      const to = at + 1 >= n - 1 ? end : points[this.picked[at + 1]!]!;
      if (before) far += Math.sqrt((p.x - before.x) ** 2 + (p.y - before.y) ** 2 + (p.z - before.z) ** 2);
      before = p;
      if (this.picked[at] === first && solid === Infinity) solid = far;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dz = to.z - from.z;
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      for (let s = 0; s < 2; s++) {
        const i = AT_LINE + k * 2 + s;
        // (Written here, not by place(): a hundred fractions handed to a function are a hundred objects.)
        pos[i * 3] = p.x - end.x;
        pos[i * 3 + 1] = p.y - end.y;
        pos[i * 3 + 2] = p.z - end.z;
        this.way[i * 4] = dx / l;
        this.way[i * 4 + 1] = dy / l;
        this.way[i * 4 + 2] = dz / l;
        this.what[i * 4 + 1] = far;
      }
    }
    return solid === Infinity ? far + 1 : solid;
  }

  private diamonds(path: PredictedPath, end: Vec3): number {
    let n = 0;
    let was: Vec3 | null = null;
    for (const b of path.bounces) {
      if (n >= DIAMONDS) break;
      if (Math.hypot(b.x - end.x, b.y - end.y, b.z - end.z) < (was ? DIAMOND_GAP : FIRST_GAP)) continue;
      if (was && Math.hypot(b.x - was.x, b.y - was.y, b.z - was.z) < DIAMOND_GAP) continue;
      was = b;
      for (let k = 0; k < 4; k++) this.place(AT_DIAMOND + n * 4 + k, b.x - end.x, b.y - end.y, b.z - end.z);
      n++;
    }
    // (None: its corners all at the far end of nowhere, behind every camera's near plane or past its far one.)
    for (let i = AT_DIAMOND + n * 4; i < AT_EYE; i++) this.place(i, 0, -1e5, 0);
    return n;
  }

  /** The area's corners; its radius there (m), 0 for none. */
  private area(path: PredictedPath, radius: number, ray: RaycastFn): number {
    const { end } = path;
    if (!(radius > 0)) {
      for (let i = 0; i <= AREA; i++) this.place(i, 0, 0, 0);
      return 0;
    }
    let cx = 0;
    let cy = 0;
    let cz = 0;
    let n = path.normal ?? UP;
    let reach = radius;
    let on = path.ending !== 'burst';
    if (!on) {
      // It bursts in the air, or against a wall it doesn't stay on: what it covers of the ground under it.
      const under = ray({ x: end.x, y: end.y + 0.02, z: end.z }, DOWN, radius);
      on = !!under;
      n = under && under.normal.y > 0.3 ? under.normal : UP;
      if (under) {
        cy = 0.02 - under.dist;
        reach = under.dist < 0.3 ? radius : Math.sqrt(Math.max(0.01, radius * radius - under.dist * under.dist));
      }
    }
    const ground = on && n.y > WALL;
    // Two ways along the surface: for the ground always the same two, so its corners keep their places as you aim.
    let ax = ground ? 1 - n.x * n.x : n.z;
    let ay = ground ? -n.x * n.y : 0;
    let az = ground ? -n.x * n.z : -n.x;
    if (!ground && Math.hypot(ax, az) < 0.01) {
      ax = 1;
      az = 0;
    }
    const l = Math.hypot(ax, ay, az);
    ax /= l;
    ay /= l;
    az /= l;
    const bx = n.y * az - n.z * ay;
    const by = n.z * ax - n.x * az;
    const bz = n.x * ay - n.y * ax;
    // (A thing that stays where it hit ends 6 cm off the surface: sim/trajectory.ts.)
    const lift = path.ending === 'burst' ? LIFT : LIFT - 0.06;
    cx += n.x * lift;
    cy += n.y * lift;
    cz += n.z * lift;
    const middle = ground ? ray({ x: end.x + cx, y: end.y + cy + STEP, z: end.z + cz }, DOWN, STEP * 2 + LIFT) : null;
    this.place(0, cx, cy + (middle && middle.dist > 0.01 ? STEP + LIFT - middle.dist : 0), cz);
    const into = { x: -n.x, y: -n.y, z: -n.z };
    const jumped = this.fresh || ground !== this.onGround || Math.hypot(end.x - this.last.x, end.y - this.last.y, end.z - this.last.z) > 1;
    this.fresh = false;
    this.onGround = ground;
    this.last.x = end.x;
    this.last.y = end.y;
    this.last.z = end.z;
    for (let i = 0; i < AREA; i++) {
      const u = this.what[(i + 1) * 4 + 1]! * reach;
      const v = this.what[(i + 1) * 4 + 2]! * reach;
      const x = cx + ax * u + bx * v;
      const y = cy + ay * u + by * v;
      const z = cz + az * u + bz * v;
      if (jumped || (i - this.next + AREA) % AREA < LOOK_UPS) {
        if (!ground) {
          this.off[i] = 0;
          this.bare[i] = on && !ray({ x: end.x + x, y: end.y + y, z: end.z + z }, into, LIFT + 0.3) ? 1 : 0;
        } else {
          this.bare[i] = 0;
          const hit = ray({ x: end.x + x, y: end.y + y + STEP, z: end.z + z }, DOWN, STEP * 2 + LIFT);
          this.off[i] = hit && hit.dist > 0.01 ? STEP + LIFT - hit.dist : 0;
        }
        this.way[(i + 1) * 4 + 3] = this.bare[i]!;
      }
      const c = (i + 1) * 3;
      this.pos[c] = x;
      this.pos[c + 1] = y + this.off[i]!;
      this.pos[c + 2] = z;
    }
    this.next = (this.next + LOOK_UPS) % AREA;
    return reach;
  }

  hide(): void {
    this.mesh?.setEnabled(false);
  }

  dispose(): void {
    this.mesh?.dispose();
    this.material?.dispose(false, false);
    this.mesh = null;
    this.material = null;
  }
}

function corners(): number[] {
  const out: number[] = [];
  for (let k = 0; k < SPOKES; k++) {
    const b = (k + 1) % SPOKES;
    out.push(0, 1 + k, 1 + b);
    for (let r = 1; r < RINGS.length; r++) {
      const i = 1 + (r - 1) * SPOKES;
      const o = 1 + r * SPOKES;
      out.push(i + k, o + k, o + b, i + k, o + b, i + b);
    }
  }
  for (let k = 0; k + 1 < LINE_POINTS; k++) {
    const i = AT_LINE + k * 2;
    out.push(i, i + 1, i + 3, i, i + 3, i + 2);
  }
  for (let i = AT_DIAMOND; i < CORNERS; i += 4) out.push(i, i + 1, i + 2, i, i + 2, i + 3);
  return out;
}

/** What the guide needs of the picture: the seat drawing now's guide, the level, and how many views share the screen. */
export interface ThrowView {
  readonly throwArc: ThrowArc;
  readonly seatCount: number;
  raycastLevel: RaycastFn;
}

/** While `kind` is held for a throw from `feet` along `yaw` and `pitch`: its guide, worked out from the match's own prediction. Null: no guide. */
export function aimThrow(view: ThrowView, kind: ThrowableKind | null, feet: Vec3, yaw: number, pitch: number): void {
  const guide = view.throwArc;
  if (!kind) return guide.hide();
  if (guide.still(kind, feet, yaw, pitch)) return;
  const spec = THROWABLE_DEFS[kind].projectile;
  const ray: RaycastFn = (o, d, len) => view.raycastLevel(o, d, len);
  const { radius, mark } = throwReach(spec);
  guide.show(predictThrow(spec, feet, yaw, pitch, 0.12, ray), radius, mark, feet, ray, view.seatCount);
}
