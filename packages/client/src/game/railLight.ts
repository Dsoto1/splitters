import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { ClusteredLightContainer } from '@babylonjs/core/Lights/Clustered/clusteredLightContainer';
import '@babylonjs/core/Shaders/ShadersInclude/lightsFragmentFunctions';
import '@babylonjs/core/Shaders/ShadersInclude/pbrClusteredLightingFunctions';
import '@babylonjs/core/Shaders/ShadersInclude/clusteredLightingFunctions';
import { SpotLight } from '@babylonjs/core/Lights/spotLight';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { reduceFlashing } from './reduceFlashing.ts';
import type { BlendState } from './shadingVeil.ts';
import { loadGraphicsQuality } from './graphicsSettings.ts';
import { CORNERS, EDGE, EDGE_SLACK, FURTHER, GUN, NEARER, RAIL, RAIL_BEAMS, RAIL_BLOCK, RAIL_CELLS, RAIL_NUMBERS, RAIL_ROWS, RAIL_TAN, RAIL_TEXELS, ROUND, RailPlaces, SHEET_POINTS, SHEET_TIMES, SLACK, SOFT, beamFrame, castGrid, nearGain, sheetOf, steadyGain, type BeamFrame, type RailAsk, type RailCast, type V3 } from './railLightPlan.ts';

/**
 * RAIL-LIGHT, a prototype (owner, 2026-12-24; railLightPlan.ts has the reasoning): a weapon's Rail Light lights what it
 * points at. Medium and High: a spotlight in the map's clustered light container, as the shots' lamps are, so no
 * material gets another shader and nothing is drawn more; what stops it is the plan's grid of rays, kept in the last
 * rows of the lamps' own table. Low where the map's lamps are dropped (phones): the same rays' ends joined into a
 * sheet that lies on what they met and brightens it, one draw a beam. In clear air no beam is seen, only the lens and
 * what it lights; in fog, dust or smoke a pale cone.
 *
 * `?rail=cone` draws today's cone instead (to compare), `?rail=sheet` the sheet everywhere, `?rail=off` nothing.
 */
export type RailLook = 'light' | 'sheet' | 'cone' | 'off';
export function railLook(): RailLook {
  const q = typeof window === 'undefined' ? null : new URLSearchParams(window.location?.search ?? '').get('rail');
  return q === 'cone' || q === 'sheet' || q === 'off' ? q : 'light';
}

/** A gun's light as built on it (attachments.ts): a node at its front, looking along +z. */
export interface RailSource {
  node: TransformNode;
  /** On your own first-person gun. */
  own: boolean;
}
export const railSources = new Set<RailSource>();

/** A node for the light at the front of `holder` (its attachment), `z` m along it in the holder's own scale. */
export function railLightOn(holder: TransformNode, z: number, own: boolean): void {
  const node = new TransformNode('rail_light', holder.getScene());
  node.parent = holder;
  node.position.z = z;
  const source: RailSource = { node, own };
  railSources.add(source);
  node.onDisposeObservable.add(() => railSources.delete(source));
}

const FETCH = 'ClusteredLight light=getClusteredLight(lightDataTexture,batchOffset+maskOffset+position);';
const PBR_AFTER = 'preInfo.roughness=adjustRoughnessFromLightProperties(';
const g = (x: number): string => (Number.isInteger(x) ? `${x}.` : `${x}`);

/** The shader's half of the plan: seenAt, beamAcross and beamAlong for a lamp whose radius is negative (-1 - its beam). */
const railGlsl = (): string => `
vec4 railCell(sampler2D table,int i){return texelFetch(table,ivec2(i%5,textureSize(table,0).y-${RAIL_ROWS}+i/5),0);}
float railBehind(float w,float here){float whole=max(w,1e-4);float slack=${g(SLACK[0])}+${g(SLACK[1])}*whole;return smoothstep(whole*(1.-2.*slack),whole*(1.-slack),here);}
float railSeen(sampler2D table,int beam,vec2 at,vec3 to,float z){
const int N=${RAIL.grid};int base=beam*${RAIL_BLOCK};vec4 net=railCell(table,base+${RAIL_BLOCK - 1});float here=1./z;
if(net.x<${g(GUN - 1)}){float away=length(to.xz);float s=sin(net.x);float c=cos(net.x);here=1./away;at=vec2(atan(to.x*c-to.z*s,to.x*s+to.z*c),to.y/away-net.y);}
vec2 c=clamp(at/net.zw+${g((RAIL.grid - 1) / 2)},vec2(0.),vec2(float(N)-1.001));ivec2 i=ivec2(c);vec2 f=c-vec2(i);
int k=base+(i.y*N+i.x)*${RAIL_TEXELS};vec4 w=railCell(table,k);vec4 m=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
if(w.x>=0.){return railBehind(dot(w,m),here);}
vec4 v=railCell(table,k+1);vec4 e=railCell(table,k+2);
if(w.x<${g(CORNERS + 0.5)}){return dot(step(vec4(v.x,w.yzw)*${g(EDGE_SLACK)},vec4(here)),m);}
float one=v.x+v.y*f.x+v.z*f.y;float two=e.x+e.y*f.x+e.z*f.y;float more=w.w+v.w*f.x+e.w*f.y;
if(w.x<${g(FURTHER + 0.5)}){return railBehind(min(min(one,two),more),here);}
if(w.x<${g(NEARER + 0.5)}){return railBehind(max(max(one,two),more),here);}
if(w.x<${g(EDGE - 3.5)}){two=min(two,more);}else if(w.x<${g(EDGE - 2.5)}){two=max(two,more);}else if(w.x<${g(EDGE - 1.5)}){one=min(one,more);}else if(w.x<${g(EDGE - 0.5)}){one=max(one,more);}
float side;
if(abs(w.z)>=${g(ROUND)}){float q=min(sign(w.y)*(f.x-abs(w.y)+2.),sign(w.z)*(f.y-abs(w.z)/${g(ROUND)}+2.));side=(w.y<0.&&w.z<0.)?q:-q;}
else{side=cos(w.y)*f.x+sin(w.y)*f.y+w.z;}
return mix(railBehind(two,here),railBehind(one,here),smoothstep(-${g(SOFT)},${g(SOFT)},side));}
ClusteredLight railLit(sampler2D table,ClusteredLight l,vec3 p){
if(l.vLightSpecular.a>=0.){return l;}
int beam=int(-l.vLightSpecular.a)-1;vec3 d=l.vLightDirection.xyz;vec3 to=p-l.vLightData.xyz;float z=dot(to,d);float lit=0.;
if(z>.05&&z<${g(RAIL.reach)}){vec3 r=normalize(cross(abs(d.y)>.99?vec3(1.,0.,0.):vec3(0.,1.,0.),d));vec3 u=cross(d,r);
vec2 at=vec2(dot(to,r),dot(to,u))/(z*${g(RAIL_TAN)});float q=length(at);
if(q<1.){float far=max(0.,1.-pow(z/${g(RAIL.reach)},4.));
lit=railSeen(table,beam,at,to,z)*(${g(RAIL.across.core)}*exp(-q*q*${g(RAIL.across.tight)})+${g(RAIL.across.spill)}*(1.-smoothstep(${g(RAIL.across.from)},1.,q)))*smoothstep(.15,.7,z)*far*far/(1.+z*z/${g(RAIL.fade * RAIL.fade)});}}
l.vLightDiffuse.rgb*=lit;l.vLightSpecular.rgb*=lit;l.vLightDiffuse.a=1e7;l.vLightData.w=0.;l.vLightDirection.w=-1.;l.vLightSpecular.a=-1.;return l;}
`;

/** The lamps' include with the rail lights' functions after its own (once). */
export const railFunctions = (source: string): string => (source.includes('railLit(') ? source : source + railGlsl());
/** A lamp function (Standard's or PBR's) that asks railLit for each lamp it reads, at the pixel's place `p`. */
export function railLamps(source: string, p: string): string {
  let out = source.split(FETCH).join(`ClusteredLight light=railLit(lightDataTexture,getClusteredLight(lightDataTexture,batchOffset+maskOffset+position),${p});`);
  // PBR works its own distance falloff out: a rail light's is in its colour already.
  if (out.includes(PBR_AFTER) && !out.includes('light.vLightSpecular.a<0.')) out = out.replace(PBR_AFTER, `if(light.vLightSpecular.a<0.){preInfo.attenuation=1.;light.vLightSpecular.a=0.;}\n${PBR_AFTER}`);
  return out;
}

type Table = { _lightDataBuffer: Float32Array; _lightDataTexture: RawTexture; _proxyMaterial: { setTexture(n: string, t: RawTexture): void }; _scene: Scene; getEngine(): { isWebGPU?: boolean }; railBase?: number; railBuffer?: Float32Array };

const UP: V3 = { x: 0, y: 1, z: 0 };
const GL_ZERO = 0;
const GL_ONE = 1;
const GL_DST_COLOR = 0x0306;
/** The sheet brightens what is drawn already, so a dark wall comes up in its own colours: `picture x (1 + this)`, its alpha left as it is. */
function brighten(engine: BlendState): void {
  engine._alphaState.setAlphaBlendFunctionParameters(GL_DST_COLOR, GL_ONE, GL_ZERO, GL_ONE);
  // (The next draw sets its own mode again.)
  engine._alphaMode[0] = -1;
}

let patched = false;
/** Room for the beams' grids at the end of every container's lamp table, and the shaders that read them. Once, before any shader is made. */
export function patchLamps(store: Record<string, string> = ShaderStore.IncludesShadersStore): void {
  if (patched) return;
  patched = true;
  store.clusteredLightingFunctions = railFunctions(store.clusteredLightingFunctions ?? '');
  store.lightsFragmentFunctions = railLamps(store.lightsFragmentFunctions ?? '', 'vPositionW');
  store.pbrClusteredLightingFunctions = railLamps(store.pbrClusteredLightingFunctions ?? '', 'posW');
  const proto = ClusteredLightContainer.prototype as unknown as { _updateBatches(this: Table, camera?: unknown): unknown };
  const made = proto._updateBatches;
  proto._updateBatches = function (this: Table, camera?: unknown) {
    const mask = made.call(this, camera);
    if (this.getEngine().isWebGPU || !this._lightDataBuffer || this._lightDataBuffer === this.railBuffer) return mask;
    // Babylon made a new table (five texels a lamp): the same with the grids' rows after the lamps'.
    const lamps = this._lightDataBuffer.length / 20;
    const buffer = new Float32Array(20 * (lamps + RAIL_ROWS));
    this._lightDataTexture.dispose();
    this._lightDataTexture = new RawTexture(buffer, 5, lamps + RAIL_ROWS, 5, this._scene, false, false, 1, 1);
    this._lightDataTexture.name = 'LightDataTexture_rail';
    this._proxyMaterial.setTexture('lightDataTexture', this._lightDataTexture);
    this._lightDataBuffer = this.railBuffer = buffer;
    this.railBase = 20 * lamps;
    return mask;
  };
}

/** A beam being drawn: its place's light, sheet, cone and lens. */
interface Beam {
  source: RailSource | null;
  frame: BeamFrame | null;
  dir: Vector3;
  /** The gun's own way in the frame before, and how fast it has been turning (radians a second, over a third of a second). */
  gun: Vector3;
  spin: number;
  grid: Float32Array;
  /** The middle ray's reach (m): how far the beam goes before it meets something, by its last rays, and eased (0 at first). */
  wall: number;
  ahead: number;
  /** The sheet: how strong it is beside what is there (eased; 0 at first), and whether its middle falls under a roof. */
  strong: number;
  roofed: boolean;
  /** When its rays last went out, and where the gun was and looked then. */
  cast: number;
  castAt: Vector3;
  castDir: Vector3;
  light: SpotLight | null;
  sheet: Mesh | null;
  cone: Mesh | null;
  lens: Mesh | null;
}

/** Whether a gun has moved since its light's rays went out, or turned by about half the way between two of them. */
const moved = (b: Beam, now: Vector3): boolean => Vector3.DistanceSquared(b.castAt, now) > 0.015 ** 2 || Vector3.Dot(b.castDir, b.dir) < 0.9993;

export class RailLights {
  /** The map's clustered light container (scenarioVisuals.ts), or null: then the sheet. */
  host: (() => ClusteredLightContainer | null) | null = null;
  /** Lamps the container's mask has room for. */
  room: () => number = () => 0;
  /** What stops light: the page's own copy of the match's walls, doors and furniture. */
  cast: RailCast | null = null;
  /** How thick the air is round a point (0 clear, 1 dense fog, dust or smoke). */
  haze: (at: V3) => number = () => 0;
  /** How much of a day it is outside: 0 at night, 1 in full sun. */
  day: () => number = () => 0;
  readonly look = railLook();
  readonly stats = { asked: 0, lit: 0, rays: 0, castMs: 0, sheets: 0 };
  private readonly places = new RailPlaces();
  private readonly beams: Beam[] = [];
  private hostUsed: ClusteredLightContainer | null = null;
  private last = -1;
  private frameNo = 0;
  private readonly cells = new Float32Array(RAIL_NUMBERS * RAIL_BEAMS);
  private readonly color = Color3.FromHexString(RAIL.color);
  private readonly sheetIndex = new Uint16Array(SHEET_POINTS * 3 * SHEET_TIMES);
  private sheetMat: StandardMaterial | null = null;
  private coneMat: StandardMaterial | null = null;
  private lensMat: StandardMaterial | null = null;

  constructor(private readonly scene: Scene) {
    // (Before the map's lamps and materials are made: their table and their shaders carry the beams.)
    if (this.look === 'light') patchLamps();
  }

  /** Each frame once the cameras are placed, before it draws. `eyes`: every player's camera on this page. */
  update(eyes: readonly V3[], now = performance.now() / 1000): void {
    const dt = this.last < 0 ? 0 : Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    this.frameNo++;
    if (this.look === 'cone' || this.look === 'off' || !this.cast) return;
    const host = this.look === 'light' ? (this.host?.() ?? null) : null;
    if (host !== this.hostUsed) this.rehost(host);
    const quality = loadGraphicsQuality();
    const count = Math.min(RAIL_BEAMS, eyes.length > 1 ? Math.min(RAIL.shared, Math.max(eyes.length, RAIL.pool[quality])) : RAIL.pool[quality], this.hostUsed ? this.room() : RAIL_BEAMS);
    const calm = reduceFlashing();
    const day = this.day();
    const at = new Map<RailSource, Vector3>();
    const asks: RailAsk[] = [];
    for (const s of railSources) {
      if (s.node.isDisposed() || !s.node.isEnabled(true)) continue;
      const p = s.node.computeWorldMatrix(true).getTranslation();
      at.set(s, p);
      asks.push({ key: s, own: s.own, distance: Math.min(...eyes.map((e) => Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z))) });
    }
    this.stats.asked = asks.length;
    if (!asks.length && !this.stats.lit) return;
    this.places.update(asks, count, dt);
    // Whose rays go out anew this frame: those that waited longest. (The rest shine from where they were, the way they look now.)
    let due = 0;
    for (let n = 0; n < RAIL.casts[quality]; n++) {
      let next = -1;
      for (let i = 0; i < this.places.places.length; i++) {
        const p = this.places.places[i]!;
        if (p.key === null || p.level <= 0 || (due >> i) & 1) continue;
        const b = this.beam(i);
        const q = at.get(p.key as RailSource);
        if (q && this.frameNo - b.cast >= (moved(b, q) ? RAIL.waits.moving : RAIL.waits.still) && (next < 0 || b.cast < this.beams[next]!.cast)) next = i;
      }
      if (next < 0) break;
      due |= 1 << next;
    }
    let lit = 0;
    let rays = 0;
    const t0 = performance.now();
    this.places.places.forEach((place, i) => {
      const b = this.beam(i);
      const s = place.key as RailSource | null;
      if (b.source !== s) {
        b.source = s;
        b.frame = null;
        b.ahead = 0;
        b.strong = 0;
        b.spin = 0;
      }
      if (!s || place.level <= 0) return this.dark(b);
      const p = at.get(s);
      if (p) rays += this.aim(b, s, p, dt, calm, !b.frame || ((due >> i) & 1) === 1);
      if (!b.frame) return this.dark(b);
      lit++;
      const level = place.level * place.level * (3 - 2 * place.level) * nearGain(b.ahead, calm) * (calm ? RAIL.calm.gain * steadyGain(b.spin) : 1) * (1 - RAIL.day * day);
      if (this.hostUsed) this.shine(b, i, level);
      else this.lay(b, level, day);
      this.air(b, level, eyes);
    });
    this.stats.castMs = performance.now() - t0;
    this.stats.rays = rays;
    this.stats.lit = lit;
    // The grids into the lamps' table: Babylon uploads it whole for every camera's lamp mask.
    const table = this.hostUsed as unknown as Table | null;
    if (table?.railBuffer) table.railBuffer.set(this.cells, table.railBase!);
  }

  /** The beam's start and way now, and its rays if it is its turn (`rays`). */
  private aim(b: Beam, s: RailSource, p: Vector3, dt: number, calm: boolean, rays: boolean): number {
    const way = s.node.getDirection(Vector3.Forward());
    way.normalize();
    // Following the gun with a breath's lag: a shot's kick or a step doesn't shake the whole room.
    const lag = calm ? RAIL.calm.turn : s.own ? 0.02 : RAIL.turn;
    if (b.frame && dt > 0) b.spin += (Math.acos(Math.min(1, Math.max(-1, Vector3.Dot(way, b.gun)))) / dt - b.spin) * (1 - Math.exp(-dt / 0.35));
    b.gun.copyFrom(way);
    if (!b.frame) b.dir.copyFrom(way);
    else Vector3.LerpToRef(b.dir, way, 1 - Math.exp(-dt / lag), b.dir);
    b.dir.normalize();
    const at = this.beams.indexOf(b) * RAIL_NUMBERS;
    // (In every frame, not only when rays go out: a wall close by turns it down within a tenth of a second.)
    const ease = 1 - Math.exp(-dt / (calm ? 0.35 : 0.12));
    if (!rays && b.frame) {
      b.ahead += (b.wall - b.ahead) * ease;
      // (Looking steeply up or down the rays go with the gun: then the light keeps last time's way too.)
      if (this.cells[at + RAIL_NUMBERS - 4] !== GUN) b.frame = beamFrame(b.frame.o, b.dir);
      return 0;
    }
    b.cast = this.frameNo;
    b.castAt.copyFrom(p);
    b.castDir.copyFrom(b.dir);
    // A gun poked through a wall lights this side of it: from the body to the lamp, no further than what is between.
    const back = { x: p.x - way.x * 0.7, y: p.y - way.y * 0.7, z: p.z - way.z * 0.7 };
    const wall = this.cast!(back, way, 0.7);
    const from = wall === null ? { x: p.x, y: p.y, z: p.z } : { x: back.x + way.x * Math.max(0, wall - 0.05), y: back.y + way.y * Math.max(0, wall - 0.05), z: back.z + way.z * Math.max(0, wall - 0.05) };
    b.frame = beamFrame(from, b.dir);
    const n = castGrid(b.frame, this.cast!, b.grid, this.cells, at, !this.hostUsed);
    const mid = RAIL.grid / 2;
    const near = Math.max(b.grid[mid * RAIL.grid + mid]!, b.grid[(mid - 1) * RAIL.grid + mid]!, b.grid[mid * RAIL.grid + mid - 1]!, b.grid[(mid - 1) * RAIL.grid + mid - 1]!);
    const ahead = Math.min(RAIL.reach, 1 / near);
    if (!this.hostUsed) {
      // (The sheet: whether its middle falls under a roof.)
      const mid = Math.max(0.2, ahead - 0.3);
      b.roofed = this.cast!({ x: from.x + b.dir.x * mid, y: from.y + b.dir.y * mid, z: from.z + b.dir.z * mid }, UP, 30) !== null;
    }
    b.wall = ahead;
    b.ahead = b.ahead === 0 ? ahead : b.ahead + (ahead - b.ahead) * ease;
    return n;
  }

  /** Medium and High: the beam's spotlight in the map's lamps. */
  private shine(b: Beam, i: number, level: number): void {
    const l = b.light!;
    const f = b.frame!;
    l.position.set(f.o.x, f.o.y, f.o.z);
    l.direction.set(f.d.x, f.d.y, f.d.z);
    l.intensity = RAIL.intensity * level;
    l.radius = -1 - i;
  }

  /** Low without lamps: what the rays met as flat pieces that lie on it, the same edges and all. */
  private lay(b: Beam, level: number, day: number): void {
    if (!b.sheet) {
      const m = new Mesh('rail_sheet', this.scene);
      const d = new VertexData();
      d.positions = new Float32Array(SHEET_POINTS * 3);
      d.colors = new Float32Array(SHEET_POINTS * 4).fill(1);
      d.indices = new Uint16Array(SHEET_POINTS * 3 * SHEET_TIMES);
      d.applyToMesh(m, true);
      if (!this.sheetMat) {
        this.sheetMat = new StandardMaterial('rail_sheet', this.scene);
        this.sheetMat.disableLighting = true;
        this.sheetMat.emissiveColor = this.color.clone();
        this.sheetMat.alphaMode = 1;
        this.sheetMat.disableDepthWrite = true;
        this.sheetMat.backFaceCulling = false;
        this.sheetMat.zOffset = -2;
        this.sheetMat.fogEnabled = false;
        this.sheetMat.onBindObservable.add(() => brighten(this.scene.getEngine() as unknown as BlendState));
      }
      m.material = this.sheetMat;
      m.hasVertexAlpha = true;
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = true;
      m.metadata = { effect: true };
      b.sheet = m;
    }
    const pos = b.sheet.getVerticesData(VertexBuffer.PositionKind)! as Float32Array;
    const col = b.sheet.getVerticesData(VertexBuffer.ColorKind)! as Float32Array;
    const f = b.frame!;
    const [night, noon] = b.roofed ? RAIL.strong.roof : RAIL.strong.open;
    const strong = night * (noon / night) ** day;
    b.strong = b.strong === 0 ? strong : b.strong * (strong / b.strong) ** 0.12;
    const used = sheetOf(f, this.cells, this.beams.indexOf(b) * RAIL_NUMBERS, level, b.strong, pos, col, this.sheetIndex, b.grid);
    for (let k = 1; k < SHEET_TIMES; k++) this.sheetIndex.copyWithin(used * k, 0, used);
    this.sheetIndex.fill(0, used * SHEET_TIMES);
    b.sheet.setEnabled(used > 0);
    if (!used) return;
    b.sheet.updateVerticesData(VertexBuffer.PositionKind, pos);
    b.sheet.updateVerticesData(VertexBuffer.ColorKind, col);
    b.sheet.updateIndices(this.sheetIndex);
    this.stats.sheets++;
  }

  /** What is seen of the light itself: the lens, brighter the straighter it looks at you, and in thick air a cone. */
  private air(b: Beam, level: number, eyes: readonly V3[]): void {
    const f = b.frame!;
    if (!b.lens) {
      if (!this.lensMat) {
        const m = (this.lensMat = new StandardMaterial('rail_lens', this.scene));
        m.disableLighting = true;
        m.emissiveColor = this.color.clone();
        m.alphaMode = 1;
        m.disableDepthWrite = true;
        m.backFaceCulling = false;
        const c = (this.coneMat = new StandardMaterial('rail_cone', this.scene));
        c.disableLighting = true;
        c.emissiveColor = this.color.clone();
        c.alphaMode = 1;
        c.disableDepthWrite = true;
        c.backFaceCulling = false;
      }
      b.lens = fan('rail_lens', this.scene, 0);
      b.lens.material = this.lensMat;
      b.lens.billboardMode = Mesh.BILLBOARDMODE_ALL;
      b.cone = fan('rail_cone', this.scene, 1);
      b.cone.material = this.coneMat;
    }
    const e = eyes.reduce((x, y) => (Math.hypot(y.x - f.o.x, y.y - f.o.y, y.z - f.o.z) < Math.hypot(x.x - f.o.x, x.y - f.o.y, x.z - f.o.z) ? y : x));
    const to = { x: e.x - f.o.x, y: e.y - f.o.y, z: e.z - f.o.z };
    const far = Math.hypot(to.x, to.y, to.z);
    const facing = far > 0.01 ? (to.x * f.d.x + to.y * f.d.y + to.z * f.d.z) / far : -1;
    const own = b.source!.own;
    // Your own lens is behind your gun; someone else's is a small steady point, a little larger far off so it can be made out.
    b.lens.setEnabled(!own && facing > -0.2);
    if (b.lens.isEnabled()) {
      b.lens.position.set(f.o.x + f.d.x * 0.03, f.o.y + f.d.y * 0.03, f.o.z + f.d.z * 0.03);
      b.lens.scaling.setAll(0.035 + 0.006 * far + 0.012 * far * Math.max(0, facing) ** 24);
      b.lens.visibility = level * (0.25 + 0.75 * Math.max(0, facing) ** 6);
    }
    const thick = Math.min(1, this.haze(f.o));
    b.cone!.setEnabled(thick > 0.02);
    if (thick > 0.02) {
      const len = Math.min(12, b.ahead);
      b.cone!.position.set(f.o.x, f.o.y, f.o.z);
      b.cone!.rotationQuaternion = null;
      b.cone!.lookAt(new Vector3(f.o.x + f.d.x, f.o.y + f.d.y, f.o.z + f.d.z));
      b.cone!.scaling.set(len * RAIL_TAN * 0.7, len * RAIL_TAN * 0.7, len);
      b.cone!.visibility = (own ? 0.06 : 0.22) * thick * level;
    }
  }

  private dark(b: Beam): void {
    if (b.light) {
      b.light.intensity = 0;
      b.light.position.set(0, -1000, 0);
      b.light.radius = 0;
    }
    b.sheet?.setEnabled(false);
    b.cone?.setEnabled(false);
    b.lens?.setEnabled(false);
  }

  private beam(i: number): Beam {
    while (this.beams.length <= i) {
      const b: Beam = { source: null, frame: null, dir: new Vector3(0, 0, 1), gun: new Vector3(0, 0, 1), spin: 0, grid: new Float32Array(RAIL_CELLS), wall: 0, ahead: 0, strong: 0, roofed: false, light: null, sheet: null, cone: null, lens: null, cast: 0, castAt: new Vector3(), castDir: new Vector3(0, 0, 1) };
      this.beams.push(b);
    }
    const b = this.beams[i]!;
    if (this.hostUsed && !b.light) {
      const l = new SpotLight(`railLight${i}`, new Vector3(0, -1000, 0), new Vector3(0, 0, 1), RAIL.half * 2, 1, this.scene, true);
      l.intensity = 0;
      l.range = RAIL.reach;
      l.diffuse.copyFrom(this.color);
      l.specular.copyFrom(this.color).scaleInPlace(0.3);
      this.hostUsed.addLight(l);
      b.light = l;
    }
    return b;
  }

  /** Another view's container, or none: the old lights go with the old one. */
  private rehost(host: ClusteredLightContainer | null): void {
    const old = this.hostUsed;
    for (const b of this.beams) {
      if (b.light) {
        if (old && !old.isDisposed()) old.removeLight(b.light);
        b.light.dispose();
        b.light = null;
      }
      this.dark(b);
    }
    this.hostUsed = host && !host.isDisposed() && (host as unknown as Table).railBuffer ? host : null;
  }

  dispose(): void {
    this.rehost(null);
    for (const b of this.beams) for (const m of [b.sheet, b.cone, b.lens]) m?.dispose();
    this.beams.length = 0;
    for (const m of [this.sheetMat, this.coneMat, this.lensMat]) m?.dispose();
  }
}

/** A lens (`k` 0: a disc, bright in the middle) or a beam (1: a cone along +z, bright at its tip), soft by vertex alpha. */
function fan(name: string, scene: Scene, k: 0 | 1): Mesh {
  const m = new Mesh(name, scene);
  const pos: number[] = [0, 0, 0];
  const col: number[] = [1, 1, 1, 1];
  const idx: number[] = [];
  const n = 24;
  const rings = k ? [0.1, 0.2, 0.35, 0.5, 0.75, 1] : [0.35, 1];
  rings.forEach((r, j) => {
    for (let a = 0; a < n; a++) {
      const t = (a / n) * Math.PI * 2;
      pos.push(Math.cos(t) * r, Math.sin(t) * r, k ? r : 0);
      // (Steep: it is added before the picture is made for the screen, which lifts what is faint; gone before most walls cut it off.)
      col.push(1, 1, 1, k ? (1 - r) ** 3 : j ? 0 : 0.35);
      const here = 1 + j * n + a;
      const next = 1 + j * n + ((a + 1) % n);
      if (j === 0) idx.push(0, here, next);
      else idx.push(here - n, here, next, here - n, next, next - n);
    }
  });
  const d = new VertexData();
  d.positions = pos;
  d.colors = col;
  d.indices = idx;
  d.applyToMesh(m);
  m.hasVertexAlpha = true;
  m.isPickable = false;
  m.metadata = { effect: true };
  m.alwaysSelectAsActiveMesh = true;
  return m;
}
