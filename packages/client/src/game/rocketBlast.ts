import type { Scene } from '@babylonjs/core/scene';
import { Effect } from '@babylonjs/core/Materials/effect';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { versioned } from '../assetUrl.ts';
import { frameWay } from './frameFit.ts';
import { hidesShading } from './shadingVeil.ts';

/**
 * ROCKET-HYBRID, a prototype (off unless the address says `?rocketblast=1`): the Rocket Launcher's blast on the ground as
 * a few pictures of rolling fire and smoke, worked out beforehand (tools/content/blast-book), standing in 3D round the
 * impact. Each picture holds heat, cover and how light reaches it, so the fire shines through the smoke and the smoke
 * takes this map's sun and sky. All blasts are one draw. The flash, debris, sparks, scorch and heat shimmer stay as they are.
 */
export const ROCKET_BLAST = {
  /** Blasts drawn this way at once; past it, or farther than `far` metres, the usual look. */
  most: 4,
  far: 70,
  /** Pictures a blast has, and when others still burn. */
  cards: 7,
  fewer: 4,
  seconds: 2.7,
} as const;

/** Today's blast without its fireball: the flash, rings, debris and bits that stay. */
export const ROCKET_REST = 'rocket_rest';
/** What this stands in for: the ball, its core and smoke, and the rings, which seen from the side cut through the pictures as a flat streak. */
export const ROCKET_OUT: readonly string[] = ['MeshInstance3D2', 'Core', 'Smoke', 'Rings'];

const SHADER = 'rocketBlast';

const VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec4 world0;
attribute vec4 world1;
attribute vec4 world2;
attribute vec4 world3;
uniform mat4 view;
uniform mat4 viewProjection;
varying vec2 vPic;
varying vec4 vFrame;
varying vec3 vWorld;
varying vec4 vFade;
varying float vSide;
uniform vec3 u_sunDir;
void main(void) {
  // world0: middle and size; world1: frame, turn, mirrored, sheet; world2: cover, brightness, ground's height, -.
  vec3 right = vec3(view[0][0], view[1][0], view[2][0]);
  vec3 up = vec3(view[0][1], view[1][1], view[2][1]);
  float c = cos(world1.y), s = sin(world1.y);
  vec2 q = position.xy;
  vec2 r = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  vec3 at = world0.xyz + (right * r.x + up * r.y) * world0.w;
  vPic = vec2(q.x * world1.z + 0.5, 0.5 - q.y);
  float f = clamp(world1.x, 0.0, 62.99);
  vFrame = vec4(floor(f), floor(f) + 1.0, fract(f), world1.w);
  vWorld = at;
  vFade = vec4(world2.xyz, world0.w);
  vSide = dot(-u_sunDir, right) * world1.z;
  gl_Position = viewProjection * vec4(at, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 vPic;
varying vec4 vFrame;
varying vec3 vWorld;
varying vec4 vFade;
varying float vSide;
uniform sampler2D book;
uniform vec3 eye;
uniform vec3 u_sunDir;
uniform vec3 u_sunColor;
uniform vec3 u_ambient;
uniform float u_framed;
uniform vec3 u_way[18];
vec2 cell(float g) {
  // (Rounded: a number handed over between corners comes a hair low, and would land a picture's stripes in another.)
  float f = floor(g + 0.5);
  return (vec2(mod(f, 8.0), floor(f / 8.0)) + clamp(vPic, 0.004, 0.996)) * vec2(0.0625, 0.125) + vec2(vFrame.w * 0.5, 0.0);
}
void main(void) {
  // Seen from inside, the room shows through; and it melts into the ground instead of being cut by it.
  float shown = vFade.x * smoothstep(0.6, 2.8, length(vWorld - eye)) * smoothstep(-0.05, 0.12 * vFade.w, vWorld.y - vFade.z);
  if (shown < 0.004) discard;
  vec4 p = mix(texture2D(book, cell(vFrame.x)), texture2D(book, cell(vFrame.y)), vFrame.z);
  float cover = p.a * shown;
  if (cover < 0.004) discard;
  float heat = p.r * p.r * 2.6;
  float side = vSide > 0.0 ? p.b : 1.0 - p.b;
  float sun = max(-u_sunDir.y, 0.0) * p.g + abs(vSide) * side * 0.8;
  // What burns inside lights the smoke round it: the heat of the neighbourhood, from the small copies of the picture.
  float within = texture2D(book, cell(vFrame.x), 3.5).r;
  vec3 smoke = vec3(0.23, 0.225, 0.22) * (u_ambient * (0.45 + 0.75 * p.g) + u_sunColor * sun * 0.9);
  smoke += vec3(1.0, 0.40, 0.08) * within * within * 0.45;
  // Deep red, orange, yellow, and white only where it is hottest.
  vec3 fire = vec3(1.0 - exp(-heat * 2.4), 1.0 - exp(-pow(heat, 1.4) * 0.8), 1.0 - exp(-heat * heat * heat * 0.10));
  // (Burning gas hides the grey: both at once came out pink.)
  smoke *= 1.0 - 0.75 * fire.r;
  vec3 toned = 1.0 - (1.0 - clamp(smoke, 0.0, 1.0)) * (1.0 - fire * vec3(1.0, 0.93, 0.82));
  float peak = max(max(toned.r, toned.g), toned.b);
  float cap = 0.3 + 0.7 * vFade.y;
  if (peak > cap) toned *= cap / peak;
  if (u_framed > 0.5) {
    // As the other effects: the colour to write for the colour to show once the frame is tone mapped (frameFit.ts).
    float hi = max(max(toned.r, toned.g), toned.b);
    float lo = min(min(toned.r, toned.g), toned.b);
    vec3 kept = u_way[0] * toned.r + u_way[1] * toned.g + u_way[2] * toned.b + u_way[3] * hi + u_way[4] * lo
      + hi * (u_way[5] * toned.r + u_way[6] * toned.g + u_way[7] * toned.b + u_way[8] * hi + u_way[9] * lo
      + hi * (u_way[10] * toned.r + u_way[11] * toned.g + u_way[12] * toned.b + u_way[13] * hi + u_way[14] * lo))
      + u_way[15] * (toned.r * toned.r) + u_way[16] * (toned.g * toned.g) + u_way[17] * (toned.b * toned.b);
    kept = max(kept, vec3(0.0));
    kept *= kept;
    kept *= min(1.0, hi / max(max(max(kept.r, kept.g), kept.b), 0.0001));
    toned = kept;
  }
  gl_FragColor = vec4(toned, cover);
}`;

interface Card {
  /** From the impact, in blast radii, and the size it grows to. */
  x: number;
  y: number;
  z: number;
  size: number;
  wait: number;
  turn: number;
  spin: number;
  flip: number;
  sheet: number;
}
interface Blast {
  at: { x: number; y: number; z: number };
  ground: number;
  radius: number;
  born: number;
  gain: number;
  fadeIn: number;
  cards: Card[];
}

const FLOATS = 16;
const ROOM = ROCKET_BLAST.most * ROCKET_BLAST.cards;

export class RocketBlast {
  on = typeof location !== 'undefined' && /[?&]rocketblast=1\b/.test(location.search);
  /** Drawn so far (the comparison's counts). */
  drawn = 0;
  private readonly live: Blast[] = [];
  private mesh: Mesh | null = null;
  private material: ShaderMaterial | null = null;
  private readonly data = new Float32Array(ROOM * FLOATS);
  private readonly sorted = new Float32Array(ROOM * FLOATS);
  private readonly order: { i: number; d: number }[] = [];
  private way = -1;

  constructor(private readonly scene: Scene) {}

  /** The sheet and the shader, before the first blast. */
  warm(): void {
    if (this.mesh) return;
    Effect.ShadersStore[`${SHADER}VertexShader`] ??= VERTEX;
    Effect.ShadersStore[`${SHADER}FragmentShader`] ??= FRAGMENT;
    const m = new ShaderMaterial(SHADER, this.scene, SHADER, {
      attributes: ['position', 'world0', 'world1', 'world2', 'world3'],
      uniforms: ['view', 'viewProjection', 'eye', 'u_sunDir', 'u_sunColor', 'u_ambient', 'u_framed', 'u_way'],
      samplers: ['book'],
      needAlphaBlending: true,
    });
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    m.alphaMode = Constants.ALPHA_COMBINE;
    hidesShading(m);
    const book = new Texture(versioned(`${import.meta.env.BASE_URL}vfx/rocket_blast.webp`), this.scene, false, false, Texture.TRILINEAR_SAMPLINGMODE);
    book.wrapU = book.wrapV = Texture.CLAMP_ADDRESSMODE;
    m.setTexture('book', book);
    const mesh = new Mesh(SHADER, this.scene);
    const v = new VertexData();
    // (Eight-cornered: a picture's corners are empty, and every layer's empty pixels cost as much as its full ones.)
    const c = 0.24;
    v.positions = [-c, -0.47, 0, c, -0.47, 0, 0.47, -c, 0, 0.47, c, 0, c, 0.47, 0, -c, 0.47, 0, -0.47, c, 0, -0.47, -c, 0];
    v.indices = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7];
    v.applyToMesh(mesh);
    mesh.material = m;
    mesh.isPickable = false;
    mesh.applyFog = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.doNotSyncBoundingInfo = true;
    mesh.metadata = { effect: true };
    mesh.thinInstanceSetBuffer('matrix', this.sorted, FLOATS, false);
    mesh.thinInstanceCount = 0;
    mesh.setEnabled(false);
    this.mesh = mesh;
    this.material = m;
  }

  /** Whether a blast there may be drawn this way now. */
  takes(distance: number): boolean {
    return this.on && !!this.mesh && distance < ROCKET_BLAST.far && this.live.length < ROCKET_BLAST.most && (this.material?.isReady(this.mesh, true) ?? false);
  }

  play(at: { x: number; y: number; z: number }, ground: number, radius: number, gain: number, fadeIn: number): void {
    const n = this.live.length ? ROCKET_BLAST.fewer : ROCKET_BLAST.cards;
    const cards: Card[] = [];
    const from = Math.random() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      // The big ball in the middle; a skirt of smaller ones round its foot; the last two on top, a little later.
      const top = i > 0 && i >= n - (n > 5 ? 2 : 1);
      const a = from + (i / Math.max(1, n - (n > 5 ? 3 : 2))) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const out = i === 0 ? 0 : top ? 0.12 + Math.random() * 0.1 : 0.3 + Math.random() * 0.12;
      cards.push({
        x: Math.cos(a) * out,
        z: Math.sin(a) * out,
        y: i === 0 ? 0.3 : top ? 0.5 + Math.random() * 0.12 : 0.16 + Math.random() * 0.1,
        size: i === 0 ? 1.5 : top ? 0.95 + Math.random() * 0.2 : 0.85 + Math.random() * 0.25,
        wait: i === 0 ? 0 : top ? 0.06 + Math.random() * 0.05 : Math.random() * 0.05,
        turn: (Math.random() - 0.5) * 0.7,
        spin: (Math.random() - 0.5) * 0.25,
        flip: Math.random() < 0.5 ? -1 : 1,
        sheet: i % 2,
      });
    }
    this.live.push({ at: { x: at.x, y: at.y, z: at.z }, ground, radius, born: performance.now(), gain, fadeIn, cards });
    this.drawn++;
  }

  get count(): number {
    return this.live.length;
  }

  /** Whether anything of it is still in the scene. */
  get shown(): boolean {
    return !!this.mesh?.isEnabled(false);
  }

  update(sunDir: Vector3, sun: Color3, ambient: Color3): void {
    const mesh = this.mesh;
    if (!mesh) return;
    const now = performance.now();
    for (let i = this.live.length - 1; i >= 0; i--) if (now - this.live[i]!.born > ROCKET_BLAST.seconds * 1000) this.live.splice(i, 1);
    if (!this.live.length) {
      if (mesh.isEnabled(false)) mesh.setEnabled(false);
      return;
    }
    const eye = this.scene.activeCamera?.globalPosition;
    if (!eye) return;
    const d = this.data;
    let n = 0;
    for (const b of this.live) {
      const age = (now - b.born) / 1000;
      for (const c of b.cards) {
        const life = ROCKET_BLAST.seconds - 0.12;
        const t = (age - c.wait) / life;
        if (t < 0 || t >= 1) continue;
        const o = n * FLOATS;
        // Thrown out fast, then hanging; the smoke climbs.
        const thrown = 1 - Math.exp(-age * 9);
        const size = b.radius * c.size * (0.55 + 0.45 * thrown + 0.3 * t);
        const spread = b.radius * (0.35 + 0.65 * thrown);
        d[o] = b.at.x + c.x * spread;
        d[o + 1] = b.ground + c.y * spread * 1.15 + b.radius * 0.24 * t + size * 0.1;
        d[o + 2] = b.at.z + c.z * spread;
        d[o + 3] = size;
        d[o + 4] = 63 * Math.pow(t, 0.62);
        d[o + 5] = c.turn + c.spin * age;
        d[o + 6] = c.flip;
        d[o + 7] = c.sheet;
        const out = Math.min(1, Math.max(0, (t - 0.38) / 0.62));
        d[o + 8] = (1 - out * out * (3 - 2 * out)) * (b.fadeIn > 0 ? Math.min(1, age / b.fadeIn) : 1);
        d[o + 9] = b.gain;
        d[o + 10] = b.ground;
        const s = (this.order[n] ??= { i: 0, d: 0 });
        s.i = n;
        s.d = (d[o]! - eye.x) ** 2 + (d[o + 1]! - eye.y) ** 2 + (d[o + 2]! - eye.z) ** 2;
        n++;
      }
    }
    // Far ones first.
    this.order.length = n;
    this.order.sort((a, b) => b.d - a.d);
    for (let k = 0; k < n; k++) {
      const from = this.order[k]!.i * FLOATS;
      for (let j = 0; j < FLOATS; j++) this.sorted[k * FLOATS + j] = d[from + j]!;
    }
    mesh.thinInstanceCount = n;
    mesh.thinInstanceBufferUpdated('matrix');
    mesh.setEnabled(n > 0);
    const m = this.material!;
    const way = frameWay(this.scene);
    if (way.version !== this.way) {
      this.way = way.version;
      m.setFloat('u_framed', way.version ? 1 : 0);
      m.setArray3('u_way', way.way);
    }
    m.setVector3('eye', eye);
    m.setVector3('u_sunDir', sunDir);
    m.setColor3('u_sunColor', sun);
    m.setColor3('u_ambient', ambient);
  }

  dispose(): void {
    this.material?.dispose(false, true);
    this.mesh?.dispose();
    this.mesh = null;
  }
}
