import type { Scene } from '@babylonjs/core/scene';
import type { Nullable } from '@babylonjs/core/types';
import type { Material } from '@babylonjs/core/Materials/material';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import type { Node } from '@babylonjs/core/node';
import type { Engine } from '@babylonjs/core/Engines/engine';
import type { Light } from '@babylonjs/core/Lights/light';
import { Constants } from '@babylonjs/core/Engines/constants';
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { RegisterClass } from '@babylonjs/core/Misc/typeStore';
import { onEnteringMaterials } from '../content/loadedMaterials.ts';
import type { WorldBox } from '@tiletrigger/shared';
import { BLOCK, RoomSpace, type Three } from './roomSpace.ts';
import { INDOOR_FILL } from './indoorFill.ts';
import { phoneMask } from './clusteredLights.ts';
import { onMaterialMade } from './newInScene.ts';

/**
 * Rooms on Low without the sun (LOW-SUN-INDOORS; docs/LOOK.md, "Rooms on Low"). Low draws no sun shadows, so the sun lit
 * every room through its walls. As the map is built, a grid learns where it is indoors (roomGrid.ts: under a roof and in
 * from the open, no rays) and goes to the graphics card as a small picture in space (roomSpace.ts). Every pixel of what
 * stands asks it, off its own face; in a room the sun is left out and the sky's light raised by `fill` instead, by the
 * place and no longer by the camera (indoorFill.ts).
 * Nothing is kept in the meshes, so what is made or moves later (a broken wall's rest, a door, a lift) is right by itself.
 * People and what you hold ask a few times a second and ease over at indoorFill's own rate. Low only: Medium and High
 * never get the plugin, nor does WebGPU; a card that refuses the picture keeps the sun as it was. `?perfoff=roomsun`: off;
 * `?perfoff=roomceil`: ceilings keep the ground's colour as their fill.
 */

/** How far off its face a pixel asks (m): past a wall's own thickness of trim, short of the next wall. */
const OFF = 0.6;

/** The sky's light in a room, this much more (1: twice). `phone`: the lamps are dropped there. `?roomfill=` overrides. */
export const ROOM_FILL = { phone: 0.5, lamps: 0 };
/** What looks down in a room gets this share of sky, the rest the ground's colour (a wall has 0.5): a little under the wall, so the edge between them stays. */
const CEILING = 0.4;

const states = new WeakMap<Scene, RoomSun>();
const withPlugin = new WeakSet<Material>();

const lit = (m: Material): boolean => {
  const kind = m.getClassName();
  return kind === 'StandardMaterial' ? !(m as { disableLighting?: boolean }).disableLighting : kind === 'PBRMaterial' && !(m as { unlit?: boolean }).unlit;
};
const slotOf = (mesh: AbstractMesh, m: Material, light: Light): number => {
  const i = mesh.lightSources.indexOf(light);
  return i < ((m as { maxSimultaneousLights?: number }).maxSimultaneousLights ?? 4) ? i : -1;
};

class RoomSunPlugin extends MaterialPluginBase {
  constructor(material: Material) {
    super(material, 'RoomSun', 310, { ROOMSUN: false, ROOMSUNSLOT: -1, ROOMSKYSLOT: -1 });
    // Without it Babylon never calls hardBindForSubMesh, and people keep the sun in a room.
    this.registerForExtraEvents = true;
    this._enable(true);
  }
  override getClassName(): string {
    return 'RoomSunPlugin';
  }
  override isCompatible(l: ShaderLanguage): boolean {
    return l === ShaderLanguage.GLSL;
  }
  private get state(): RoomSun | null {
    return states.get(this._material.getScene()) ?? null;
  }
  override prepareDefines(defines: MaterialDefines, _scene: Scene, mesh: AbstractMesh): void {
    const s = this.state;
    const sun = s && lit(this._material) ? slotOf(mesh, this._material, s.sun) : -1;
    defines['ROOMSUN'] = sun >= 0 && s!.on;
    defines['ROOMSUNSLOT'] = sun;
    defines['ROOMSKYSLOT'] = sun < 0 ? -1 : slotOf(mesh, this._material, s!.sky);
  }
  override getSamplers(samplers: string[]): void {
    samplers.push('roomIndex', 'roomAtlas');
  }
  override hasTexture(texture: BaseTexture): boolean {
    const s = this.state;
    return !!s && (s.index === texture || s.atlas === texture);
  }
  override getUniforms() {
    return {
      ubo: [
        { name: 'roomFrom', size: 4, type: 'vec4' },
        { name: 'roomSize', size: 4, type: 'vec4' },
        { name: 'roomPer', size: 4, type: 'vec4' },
      ],
      fragment: 'uniform vec4 roomFrom;\nuniform vec4 roomSize;\nuniform vec4 roomPer;\n',
    };
  }
  /**
   * `roomFrom`: where the picture begins and cells a metre; `roomSize`: its cells (y, z, x) and a moving thing's own answer
   * (under 0: ask the picture); `roomPer`: 1 over the atlas's size.
   */
  override hardBindForSubMesh(ubo: UniformBuffer, _scene: Scene, _engine: Engine, subMesh: SubMesh): void {
    const s = this.state;
    if (!s) return;
    ubo.updateFloat4('roomFrom', s.from[0], s.from[1], s.from[2], s.perMetre);
    ubo.updateFloat4('roomSize', s.size[0], s.size[1], s.size[2], s.levelOf(subMesh.getMesh()));
    ubo.updateFloat4('roomPer', s.per[0], s.per[1], s.per[2], 0);
    ubo.setTexture('roomIndex', s.index);
    ubo.setTexture('roomAtlas', s.atlas);
  }
  override getCustomCode(type: string): Nullable<{ [point: string]: string }> {
    if (type !== 'fragment') return null;
    const s = this.state;
    const fill = (s?.fill ?? 0).toFixed(3);
    // A face that looks down in a room gets nearly the sky's light a wall gets, not the ground's colour alone.
    const ceiling = s?.ceilings
      ? `float roomDown$1 = clamp(dot(normalW, normalize(light$1.vLightData.xyz)) * 0.5 + 0.5, 0.0, 1.0);\nif (roomDown$1 < ${CEILING}) roomGround$1 = mix(roomGround$1, (mix(roomGround$1, diffuse$1.rgb, ${CEILING}) - diffuse$1.rgb * roomDown$1) / (1.0 - roomDown$1), roomIn);\n`
      : '';
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: '#ifdef ROOMSUN\nuniform highp sampler3D roomIndex;\nuniform highp sampler3D roomAtlas;\n#endif\n',
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `#ifdef ROOMSUN
float roomIn = roomSize.w;
if (roomIn < 0.0) {
#ifdef NORMAL
vec3 roomOff = normalize(vNormalW);
#else
vec3 roomOff = normalize(cross(dFdx(vPositionW), dFdy(vPositionW)));
#endif
vec3 roomAt = clamp(((vPositionW + ${OFF} * roomOff - roomFrom.xyz) * roomFrom.w).yzx, vec3(0.0), roomSize.xyz - 0.01);
vec3 roomBlock = floor(roomAt / ${BLOCK}.0);
vec4 roomEntry = texelFetch(roomIndex, ivec3(roomBlock), 0);
roomIn = roomEntry.r;
if (roomEntry.a > 0.5) roomIn = textureLod(roomAtlas, (floor(roomEntry.rgb * 255.0 + 0.5) * ${BLOCK + 2}.0 + roomAt - roomBlock * ${BLOCK}.0 + 1.0) * roomPer.xyz, 0.0).r;
}
float roomShade = 1.0;
#endif
`,
      // The sun goes out through its shadow term, so its highlights go too.
      '!#define CUSTOM_LIGHT(\\d+)_COLOR': `#ifdef HEMILIGHT$1\nvec3 roomGround$1 = light$1.vLightGround;\n#endif\n#ifdef ROOMSUN\nroomShade = 1.0;\n#if ROOMSUNSLOT == $1\nroomShade = 1.0 - ${s?.sunless ? 'roomIn' : '0.0'};\n#elif ROOMSKYSLOT == $1\ndiffuse$1.rgb *= 1.0 + ${fill} * roomIn;\nroomGround$1 *= 1.0 + ${fill} * roomIn;\n${ceiling}#endif\n#endif\n`,
      '!,light(\\d+)\\.vLightGround': ',roomGround$1',
      '!aggShadow\\+=shadow;': '#ifdef ROOMSUN\nshadow *= roomShade;\n#endif\naggShadow+=shadow;',
    };
  }
}
RegisterClass('BABYLON.RoomSunPlugin', RoomSunPlugin);

interface Eased {
  v: number;
  want: number;
  set: boolean;
}

export class RoomSun {
  readonly fill: number;
  readonly on: boolean;
  private space: RoomSpace | null = null;
  /** The picture on the graphics card (roomSpace.ts). One open cell while there is no map, or the card refused it. */
  index: RawTexture3D;
  atlas: RawTexture3D;
  from: Three = [0, 0, 0];
  size: Three = [1, 1, 1];
  per: Three = [1, 1, 1];
  perMetre = 1;
  /** The card has no room for the picture, or none so big: the sun stays as it was, and the camera's fill (indoorFill.ts). */
  refused = false;
  private readonly holders = new Map<Node, Eased>();
  private lastAsk = -Infinity;
  private last = 0;
  /** Gives the materials made since the last call the plugin (each frame, and before the loading screen asks for shaders). */
  readonly dress: () => void;
  /** For the page's numbers (measuring only). */
  readonly stats = { gridMs: 0, volumeMs: 0, blocksMs: 0, uploadMs: 0, bytes: 0, blocks: 0 };

  /** `sunless`: rooms leave the sun out; `ceilings`: what looks down in a room gets a wall's share of the sky, not the ground's colour. */
  constructor(private readonly scene: Scene, readonly sun: Light, readonly sky: Light, readonly sunless = true, readonly ceilings = true) {
    this.on = sunless || ceilings;
    const q = typeof window !== 'undefined' ? new URLSearchParams(window.location?.search ?? '').get('roomfill') : null;
    this.fill = !sunless ? 0 : q !== null ? Number(q) : phoneMask(scene) ? ROOM_FILL.phone : ROOM_FILL.lamps;
    this.index = this.picture(new Uint8Array(4), [1, 1, 1], true);
    this.atlas = this.picture(new Uint8Array(1), [1, 1, 1], false);
    states.set(scene, this);
    const attach = (m: Material) => {
      if (withPlugin.has(m) || !lit(m)) return;
      withPlugin.add(m);
      const had = (m as { pluginManager?: { getPlugin(n: string): unknown } }).pluginManager?.getPlugin('RoomSun');
      if (!had) new RoomSunPlugin(m);
    };
    for (const m of scene.materials) attach(m);
    // A material made later takes it before the next frame, not when Babylon announces it (a task later): one made and
    // drawn in the same frame was drawn with a shader that wants a value its buffer had no room for, so not at all.
    const fresh: Material[] = [];
    onMaterialMade(scene, (m) => fresh.push(m));
    this.dress = () => {
      if (fresh.length) for (const m of fresh.splice(0)) attach(m);
    };
    scene.onBeforeRenderObservable.add(this.dress);
    scene.onBeforeCameraRenderObservable.add(this.dress);
    onEnteringMaterials(scene, attach);
  }

  private picture(data: Uint8Array, [w, h, d]: Three, index: boolean): RawTexture3D {
    const t = new RawTexture3D(data, w, h, d, index ? Constants.TEXTUREFORMAT_RGBA : Constants.TEXTUREFORMAT_R, this.scene, false, false, index ? Constants.TEXTURE_NEAREST_SAMPLINGMODE : Constants.TEXTURE_BILINEAR_SAMPLINGMODE);
    t.name = index ? 'roomIndex' : 'roomAtlas';
    t.wrapU = t.wrapV = t.wrapR = Constants.TEXTURE_CLAMP_ADDRESSMODE;
    return t;
  }

  /** Rooms get their sky's light by the place: the camera's own fill stays off. */
  get fills(): boolean {
    return this.sunless && !this.refused;
  }

  /** A new map's boxes (null: none). */
  setLevel(boxes: readonly WorldBox[] | null): void {
    const v = (this.space = boxes ? RoomSpace.of(boxes) : null);
    const t0 = performance.now();
    this.index.dispose();
    this.atlas.dispose();
    this.refused = !!v && !this.takes(v);
    if (v && !this.refused) {
      this.from = v.from;
      this.size = v.size;
      this.perMetre = 1 / v.cell;
      this.per = v.atlasSize.map((n) => 1 / n) as Three;
    } else {
      this.space = null;
      this.from = [0, 0, 0];
      this.size = this.per = [1, 1, 1];
      this.perMetre = 1;
      this.index = this.picture(new Uint8Array(4), [1, 1, 1], true);
      this.atlas = this.picture(new Uint8Array(1), [1, 1, 1], false);
    }
    Object.assign(this.stats, { gridMs: v?.ms.grid ?? 0, volumeMs: v?.ms.volume ?? 0, blocksMs: v?.ms.blocks ?? 0, uploadMs: performance.now() - t0, bytes: v?.bytes ?? 0, blocks: v?.blocks ?? 0 });
  }

  /** The picture to the graphics card: whether it took it. */
  private takes(v: RoomSpace): boolean {
    const gl = (this.scene.getEngine() as unknown as { _gl?: WebGL2RenderingContext })._gl;
    const most = Number(gl?.getParameter?.(gl.MAX_3D_TEXTURE_SIZE)) || 256;
    if (Math.max(...v.indexSize, ...v.atlasSize) > most) return false;
    for (let i = 0; i < 8 && gl?.getError?.(); i++);
    this.index = this.picture(v.index, v.indexSize, true);
    this.atlas = this.picture(v.atlas, v.atlasSize, false);
    if (!gl?.getError?.()) return true;
    this.index.dispose();
    this.atlas.dispose();
    return false;
  }

  /** How far indoors a point is, 0-1. */
  in(x: number, y: number, z: number): number {
    return this.space?.at(x, y, z) ?? 0;
  }

  /** The eased answer of the moving thing a mesh belongs to (-1: it stands, its pixels ask for themselves). */
  levelOf(mesh: AbstractMesh): number {
    let n: Node | null = mesh;
    while (n) {
      const h = this.holders.get(n);
      if (h) return h.v;
      n = n.parent;
    }
    return -1;
  }

  /** Each frame: `moving` are the roots that move and where they ask from. */
  update(now: number, moving: Iterable<readonly [Node, { x: number; y: number; z: number }]>): void {
    const dt = this.last ? Math.min(0.25, (now - this.last) / 1000) : 0;
    this.last = now;
    if ((now - this.lastAsk) / 1000 >= INDOOR_FILL.every) {
      this.lastAsk = now;
      for (const [node, at] of moving) {
        let h = this.holders.get(node);
        if (!h) {
          this.holders.set(node, (h = { v: 0, want: 0, set: false }));
          node.onDisposeObservable.addOnce(() => this.holders.delete(node));
        }
        h.want = this.in(at.x, at.y, at.z);
        if (!h.set) h.v = h.want;
        h.set = true;
      }
    }
    const step = INDOOR_FILL.rate * dt;
    for (const h of this.holders.values()) h.v = h.want > h.v ? Math.min(h.want, h.v + step) : Math.max(h.want, h.v - step);
  }

  /** The value now of a root (tests). */
  valueOf(node: Node): number {
    return this.holders.get(node)?.v ?? 0;
  }
}
