import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { ClusteredLightContainer } from '@babylonjs/core/Lights/Clustered/clusteredLightContainer';
import '@babylonjs/core/Shaders/ShadersInclude/lightsFragmentFunctions';
import '@babylonjs/core/Shaders/ShadersInclude/pbrClusteredLightingFunctions';
import '@babylonjs/core/Shaders/ShadersInclude/clusteredLightingFunctions';
import { SpotLight } from '@babylonjs/core/Lights/spotLight';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { Constants } from '@babylonjs/core/Engines/constants';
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
import { railLook, railSources, type RailSource } from './railSources.ts';
import { type Laid, CORNERS, EDGE, EDGE_SLACK, FAR_SLACK, FURTHER, GUN, NEARER, RAIL, RAIL_BEAMS, RAIL_BLOCK, RAIL_CELLS, RAIL_MET, RAIL_NUMBERS, RAIL_ROWS, RAIL_TAN, RAIL_TEXELS, ROUND, RailPlaces, RailSway, RailTurns, SHEET_POINTS, SHEET_TIMES, SLACK, SOFT, beamFrame, castGrid, nearGain, sheetOf, type BeamFrame, type RailAsk, type RailCast, type V3 } from './railLightPlan.ts';

/**
 * RAIL-LIGHT (owner, 2026-12-25; docs/LOOK.md, "The Rail Light"; railLightPlan.ts has the reasoning): a weapon's Rail
 * Light lights what it points at. Two ways:
 *
 * - **In the map's lamps:** a spotlight in the map's clustered light container, as the shots' lamps are, so nothing is
 *   drawn more; what stops it is the plan's grid of rays, kept in the last rows of the lamps' own table. Only where
 *   somebody in the match carries one as it loads (`join`): the lamps' shaders are made with the beams' half then (a map
 *   without lamps gets a container for them), and without it for every other match, which pays nothing.
 * - **As a sheet** (phones on Low, whose lamps are off; one that turns up in the middle of a match; WebGPU): the same rays'
 *   ends joined into flat pieces that lie on what they met and brighten it, three draws a beam.
 *
 * In clear air no beam is seen, only the lens and what it lights; in fog, dust or smoke a pale cone.
 * `?rail=sheet` draws the sheet everywhere, `?rail=off` nothing (railSources.ts `railLook`).
 */

const FETCH = 'ClusteredLight light=getClusteredLight(lightDataTexture,batchOffset+maskOffset+position);';
const PBR_AFTER = 'preInfo.roughness=adjustRoughnessFromLightProperties(';
const g = (x: number): string => (Number.isInteger(x) ? `${x}.` : `${x}`);

/** The shader's half of the plan: seenAt, beamAcross and beamAlong for a lamp whose radius is negative (-1 - its beam). */
const railGlsl = (): string => `
vec4 railCell(sampler2D table,int i){return texelFetch(table,ivec2(i%5,textureSize(table,0).y-${RAIL_ROWS}+i/5),0);}
float railBehind(float w,float here,float beyond){float whole=max(w,1e-4);float slack=${g(SLACK[0])}+${g(SLACK[1])}*whole;slack=mix(slack,max(${g(FAR_SLACK[0])},${g(FAR_SLACK[1])}*slack),beyond);return smoothstep(whole*(1.-2.*slack),whole*(1.-slack),here);}
float railSeen(sampler2D table,int beam,vec2 at,vec3 to,float z,float beyond){
const int N=${RAIL.grid};int base=beam*${RAIL_BLOCK};vec4 net=railCell(table,base+${RAIL_BLOCK - 1});float here=1./z;
if(net.x<${g(GUN - 1)}){float away=length(to.xz);float s=sin(net.x);float c=cos(net.x);here=1./away;at=vec2(atan(to.x*c-to.z*s,to.x*s+to.z*c),to.y/away-net.y);}
vec2 c=clamp(at/net.zw+${g((RAIL.grid - 1) / 2)},vec2(0.),vec2(float(N)-1.001));ivec2 i=ivec2(c);vec2 f=c-vec2(i);
int k=base+(i.y*N+i.x)*${RAIL_TEXELS};vec4 w=railCell(table,k);vec4 m=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
if(w.x>=0.){return railBehind(dot(w,m),here,beyond);}
vec4 v=railCell(table,k+1);vec4 e=railCell(table,k+2);
if(w.x<${g(CORNERS + 0.5)}){return dot(step(vec4(v.x,w.yzw)*mix(${g(EDGE_SLACK[0])},${g(EDGE_SLACK[1])},beyond),vec4(here)),m);}
float one=v.x+v.y*f.x+v.z*f.y;float two=e.x+e.y*f.x+e.z*f.y;float more=w.w+v.w*f.x+e.w*f.y;
if(w.x<${g(FURTHER + 0.5)}){return railBehind(min(min(one,two),more),here,beyond);}
if(w.x<${g(NEARER + 0.5)}){return railBehind(max(max(one,two),more),here,beyond);}
if(w.x<${g(EDGE - 3.5)}){two=min(two,more);}else if(w.x<${g(EDGE - 2.5)}){two=max(two,more);}else if(w.x<${g(EDGE - 1.5)}){one=min(one,more);}else if(w.x<${g(EDGE - 0.5)}){one=max(one,more);}
float side;
if(abs(w.z)>=${g(ROUND)}){float q=min(sign(w.y)*(f.x-abs(w.y)+2.),sign(w.z)*(f.y-abs(w.z)/${g(ROUND)}+2.));side=(w.y<0.&&w.z<0.)?q:-q;}
else{side=cos(w.y)*f.x+sin(w.y)*f.y+w.z;}
return mix(railBehind(two,here,beyond),railBehind(one,here,beyond),smoothstep(-${g(SOFT)},${g(SOFT)},side));}
ClusteredLight railLit(sampler2D table,ClusteredLight l,vec3 p,vec3 toEye){
if(l.vLightSpecular.a>=0.){return l;}
int beam=int(-l.vLightSpecular.a)-1;vec3 d=l.vLightDirection.xyz;vec3 to=p-l.vLightData.xyz;float z=dot(to,d);float lit=0.;
if(z>.05&&z<${g(RAIL.reach)}){vec3 r=normalize(cross(abs(d.y)>.99?vec3(1.,0.,0.):vec3(0.,1.,0.),d));vec3 u=cross(d,r);
vec2 at=vec2(dot(to,r),dot(to,u))/(z*${g(RAIL_TAN)});float q=length(at);
if(q<1.){float far=max(0.,1.-pow(z/${g(RAIL.reach)},4.));
lit=railSeen(table,beam,at,to,z,smoothstep(-.1,.3,dot(toEye,normalize(to))))*(${g(RAIL.across.core)}*exp(-q*q*${g(RAIL.across.tight)})+${g(RAIL.across.spill)}*(1.-smoothstep(${g(RAIL.across.from)},1.,q)))*smoothstep(.15,.7,z)*far*far/(1.+z*z/${g(RAIL.fade * RAIL.fade)});}}
l.vLightDiffuse.rgb*=lit;l.vLightSpecular.rgb*=lit;l.vLightDiffuse.a=1e7;l.vLightData.w=0.;l.vLightDirection.w=-1.;l.vLightSpecular.a=-1.;return l;}
`;

/** Set in the shaders of a match somebody brought a Rail Light to; without it the lamps' code is Babylon's own. */
export const RAIL_DEFINE = 'RAILLIT';
/** `code` only where the match has a Rail Light (a line of its own each: GLSL's directives need them). */
const lit = (code: string, otherwise = ''): string => `\n#ifdef ${RAIL_DEFINE}\n${code}\n${otherwise ? `#else\n${otherwise}\n` : ''}#endif\n`;

/** The lamps' include with the rail lights' functions after its own (once). */
export const railFunctions = (source: string): string => (source.includes('railLit(') ? source : source + lit(railGlsl()));
/** A lamp function (Standard's or PBR's) that asks railLit for each lamp it reads, at the pixel's place `p`, seen from the way `toEye`. */
export function railLamps(source: string, p: string, toEye: string): string {
  if (source.includes('railLit(')) return source;
  let out = source.split(FETCH).join(lit(`ClusteredLight light=railLit(lightDataTexture,getClusteredLight(lightDataTexture,batchOffset+maskOffset+position),${p},${toEye});`, FETCH));
  // PBR works its own distance falloff out: a rail light's is in its colour already.
  if (out.includes(PBR_AFTER)) out = out.replace(PBR_AFTER, `${lit('if(light.vLightSpecular.a<0.){preInfo.attenuation=1.;light.vLightSpecular.a=0.;}')}${PBR_AFTER}`);
  return out;
}

/** A light container's own parts this reaches for (Babylon's), and what it keeps on it: whether it carries the beams, and where their rows begin in its table. */
type Table = {
  _lightDataBuffer: Float32Array;
  _lightDataTexture: RawTexture;
  _proxyMaterial: { setTexture(n: string, t: RawTexture): void };
  _scene: Scene;
  _updateBatches(camera?: unknown): unknown;
  _markMeshesAsLightDirty(): void;
  getEngine(): { isWebGPU?: boolean };
  rail?: boolean;
  railBase?: number;
  railBuffer?: Float32Array;
};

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
/**
 * The lamps' shaders and tables taught to carry the beams, for the containers that are asked to (`rail`): room for the
 * beams' grids at the end of their lamp table, and RAIL_DEFINE in the shaders they light. Once, before any shader is made.
 */
export function patchLamps(store: Record<string, string> = ShaderStore.IncludesShadersStore): void {
  if (patched) return;
  patched = true;
  store.clusteredLightingFunctions = railFunctions(store.clusteredLightingFunctions ?? '');
  store.lightsFragmentFunctions = railLamps(store.lightsFragmentFunctions ?? '', 'vPositionW', 'viewDirectionW');
  store.pbrClusteredLightingFunctions = railLamps(store.pbrClusteredLightingFunctions ?? '', 'posW', 'V');
  const proto = ClusteredLightContainer.prototype as unknown as { _updateBatches(this: Table, camera?: unknown): unknown; prepareLightSpecificDefines(this: Table, defines: Record<string, unknown>, index: number): void };
  const defines = proto.prepareLightSpecificDefines;
  proto.prepareLightSpecificDefines = function (this: Table, d: Record<string, unknown>, index: number) {
    defines.call(this, d, index);
    // (Where nobody brought one not even the name is on a material's list. A name that is new to it goes on it here: Babylon
    // looks for new ones only with a light it hasn't seen.)
    const known = RAIL_DEFINE in d;
    if (!known && !this.rail) return;
    d[RAIL_DEFINE] = !!this.rail;
    if (!known) (d as { rebuild?: () => void }).rebuild?.();
  };
  const made = proto._updateBatches;
  proto._updateBatches = function (this: Table, camera?: unknown) {
    const mask = made.call(this, camera);
    if (!this.rail || !this._lightDataBuffer || this._lightDataBuffer === this.railBuffer) return mask;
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

/** A player's camera on this page, which way it looks, and whose it is (their slot in the match). */
export type RailEye = V3 & { way?: V3; slot?: number };

/** Where a light is this frame. */
interface Stand {
  source: RailSource;
  at: Vector3;
  way: Vector3;
  distance: number;
}

/** A beam being drawn: its place's light, sheet and cone. */
interface Beam {
  /** Whose (a place's key). */
  key: unknown;
  /** A player's on this page, in whichever view: remembered while it goes out, when it stands nowhere any more. */
  own: boolean;
  frame: BeamFrame | null;
  dir: Vector3;
  /** Shaken: how much of its strength it keeps. */
  sway: RailSway;
  grid: Float32Array;
  /** The middle ray's reach (m): how far the beam goes before it meets something, by its last rays, and eased (0 at first). */
  wall: number;
  ahead: number;
  /** How far behind the gun's own lamp it starts (m), because the gun is poked into something, and when it last had to. */
  back: number;
  backAt: number;
  /** The sheet: how strong it is beside what is there (eased; 0 at first), whether its middle falls under a roof, and how much the map's lamps light it. */
  strong: number;
  roofed: boolean;
  lamps: number;
  /** When its rays last went out, and where the gun was and looked then. */
  cast: number;
  castAt: Vector3;
  castDir: Vector3;
  light: SpotLight | null;
  sheet: Mesh | null;
  cone: Mesh | null;
}

/** How far behind a gun's lamp its carrier's body is (m): what lies between them the gun is poked into. */
const POKE = 0.7;

/** Whether a gun has moved since its light's rays went out, or turned by about half the way between two of them. */
const moved = (b: Beam, now: Vector3): boolean => Vector3.DistanceSquared(b.castAt, now) > 0.015 ** 2 || Vector3.Dot(b.castDir, b.dir) < 0.9993;
/** The way `to`, but turned from `from` by RAIL.lead at the most. */
function led(from: V3, to: V3): V3 {
  const far = Math.acos(Math.min(1, from.x * to.x + from.y * to.y + from.z * to.z));
  if (far <= RAIL.lead) return to;
  const [p, q] = [Math.sin(far - RAIL.lead) / Math.sin(far), Math.sin(RAIL.lead) / Math.sin(far)];
  return far > 3 ? from : { x: from.x * p + to.x * q, y: from.y * p + to.y * q, z: from.z * p + to.z * q };
}

export class RailLights {
  /** The map's clustered light container (scenarioVisuals.ts), or null: then the sheet. */
  host: (() => ClusteredLightContainer | null) | null = null;
  /** Makes one for a map without lamps, or null where there can be none (a phone on Low). */
  make: (() => ClusteredLightContainer | null) | null = null;
  /** The map has no lamps, the container is there for these lights alone: for everything else it is as if there were none. */
  alone = false;
  /** Lamps the container's mask has room for. */
  room: () => number = () => 0;
  /** What stops light: the page's own copy of the match's walls, doors and furniture. */
  cast: RailCast | null = null;
  /** Whether a fighter's light is switched on (their slot in the match). */
  on: (slot: number) => boolean = () => true;
  /** Whether a fighter is a player on this page, whichever camera they play with (an eye's `slot` is none in third person: their body is drawn for everybody then). */
  mine: (slot: number) => boolean = () => false;
  /** The layers a fighter's lens is drawn on: not in their own view on a shared screen (viewSeats.ts). */
  layers: (slot: number) => number = () => 0x0fffffff;
  /** How thick the air is round a point (0 clear, 1 dense fog, dust or smoke). */
  haze: (at: V3) => number = () => 0;
  /** How much of a day it is outside: 0 at night, 1 in full sun. */
  day: () => number = () => 0;
  /** How much more light the sky gives than the map's own (indoorFill.ts: a phone on Low under a roof); 0: none. */
  fill: () => number = () => 0;
  /** The beams laid in flat pieces so far in this frame. */
  private readonly laid: Laid[] = [];
  readonly look = railLook() === 'cone' ? 'off' : railLook();
  /** Places in the container this holds (0: it carries no beams). */
  reserved = 0;
  readonly stats = { asked: 0, lit: 0, rays: 0, castMs: 0, sheets: 0, lenses: 0 };
  private readonly places = new RailPlaces();
  private readonly beams: Beam[] = [];
  private readonly lenses: Mesh[] = [];
  /** How each player's own view on this page has turned back on itself. */
  private readonly views: RailTurns[] = [];
  private hostUsed: ClusteredLightContainer | null = null;
  /** Somebody carries one, told while the match loaded; and whether the lamps carry the beams for it. */
  private expected = false;
  private inLamps = false;
  private last = -1;
  private frameNo = 0;
  private readonly cells = new Float32Array(RAIL_NUMBERS * RAIL_BEAMS);
  private readonly color = Color3.FromHexString(RAIL.color);
  private readonly sheetIndex = new Uint16Array(SHEET_POINTS * 3);
  private mats: { sheet: StandardMaterial; lens: StandardMaterial; cone: StandardMaterial } | null = null;

  constructor(private readonly scene: Scene) {
    // (Before any container or material is made.)
    if (this.look === 'light') patchLamps();
  }

  /** A new map: nobody is known to carry one yet. */
  leave(): void {
    const table = this.hostUsed as unknown as Table | null;
    this.expected = this.inLamps = this.alone = false;
    this.reserved = 0;
    this.rehost(null);
    if (!table) return;
    table.rail = false;
    table._markMeshesAsLightDirty();
  }

  /**
   * Somebody in the match carries one, told while it loads: the map's lamps carry the beams from here on. Every shader the
   * lamps light is made anew with them, so not once the match has begun: a light that turns up later is drawn as a sheet.
   */
  join(): void {
    this.expected = this.look !== 'off';
    this.inLamps = this.look === 'light' && !(this.scene.getEngine() as unknown as { isWebGPU?: boolean }).isWebGPU;
    if (this.inLamps && !this.host?.()) this.alone = !!this.make?.();
    this.carry(this.lamps());
  }

  /** The map's container while its lamps shine (Options → Room lights puts them all out: as a sheet then). */
  private lamps(): ClusteredLightContainer | null {
    const host = this.host?.() ?? null;
    return host && !host.isDisposed() && host.isEnabled() ? host : null;
  }

  /** The beams' half of a container: its rows, its shaders' define, and the spotlights themselves, parked dark. */
  private carry(host: ClusteredLightContainer | null): void {
    const table = host as unknown as Table | null;
    if (!this.inLamps || !host || table!.rail) return;
    // (More lamps than the map's mask can hold, and every one goes out: as a sheet then.)
    if (this.room() < 1) return void (this.inLamps = false);
    table!.rail = true;
    table!._updateBatches();
    this.rehost(host);
    this.reserved = Math.min(RAIL_BEAMS, Math.max(RAIL.shared, RAIL.pool[loadGraphicsQuality()]), this.room());
    for (let i = 0; i < this.reserved; i++) this.beam(i);
    table!._markMeshesAsLightDirty();
  }

  /** The pieces drawn beside the lamps made ready without holding a frame up (a light has turned up in the match). */
  prepare(): void {
    if (this.mats || this.look === 'off') return;
    const { sheet, lens, cone } = this.materials();
    const made = [this.flat('rail_sheet_ready', sheet), fan('rail_lens_ready', this.scene, 0, lens), fan('rail_cone_ready', this.scene, 1, cone)];
    for (const m of made) {
      m.setEnabled(false);
      void m.material!.forceCompilationAsync(m).then(
        () => m.dispose(),
        () => m.dispose(),
      );
    }
  }

  /** The loading gate's warm-up: the lens, the cone and a flat piece drawn, too small and faint to see, until the returned function takes them away. Nobody carries a light: nothing. */
  warmDraw(parent: TransformNode): () => void {
    if (!this.expected) return () => {};
    const { sheet, lens, cone } = this.materials();
    const made = [fan('rail_lens_warm', this.scene, 0, lens), fan('rail_cone_warm', this.scene, 1, cone), this.flat('rail_sheet_warm', sheet)];
    for (const m of made) {
      m.parent = parent;
      m.scaling.setAll(1e-3);
      m.visibility = 1e-3;
    }
    return () => made.forEach((m) => m.dispose());
  }

  /** Nobody has one, or none of it is drawn: nothing to do in a frame. */
  get idle(): boolean {
    return this.look === 'off' || !this.cast || (!railSources.size && !this.stats.lit && !this.stats.lenses);
  }

  /** Each frame once the cameras are placed, before it draws. `eyes`: every player's camera on this page, and which way it looks. */
  update(eyes: readonly RailEye[], now = performance.now() / 1000): void {
    const dt = this.last < 0 ? 0 : Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    if (this.idle) return;
    this.frameNo++;
    const host = this.inLamps ? this.lamps() : null;
    if (host !== this.hostUsed) {
      this.rehost(host);
      this.carry(host);
    }
    const quality = loadGraphicsQuality();
    const count = Math.min(RAIL_BEAMS, eyes.length > 1 ? Math.min(RAIL.shared, Math.max(eyes.length, RAIL.pool[quality])) : RAIL.pool[quality], this.hostUsed ? this.reserved : RAIL_BEAMS);
    const calm = reduceFlashing();
    const day = this.day();
    const stands = this.stands(eyes);
    this.places.update([...stands].map(([key, s]): RailAsk => ({ key, own: s.source.own, distance: s.distance })), count, dt, calm ? RAIL.calm.ease : RAIL.ease, calm ? RAIL.calm.hold : RAIL.hold);
    this.stats.asked = stands.size;
    // Whose rays go out anew this frame: those that waited longest. (The rest shine from where they were, the way they look now.)
    let due = 0;
    for (let n = 0; n < RAIL.casts[quality]; n++) {
      let next = -1;
      let most = 0;
      for (let i = 0; i < this.places.places.length; i++) {
        const p = this.places.places[i]!;
        const s = p.key === null || p.level <= 0 || (due >> i) & 1 ? undefined : stands.get(p.key);
        if (!s) continue;
        const b = this.beam(i);
        // (The flat pieces end where the rays did: turned on from there by much, new ones go out at once, and yours, which is
        // on the whole of your screen, before those of others that haven't waited three frames longer.)
        const far = !this.hostUsed && Vector3.Dot(b.castDir, s.way) < Math.cos(RAIL.lead);
        const waited = this.frameNo - b.cast;
        if (waited < (far ? 1 : moved(b, s.at) ? RAIL.waits.moving : RAIL.waits.still)) continue;
        const turn = waited + (far && s.source.own ? 3 : 0);
        if (turn > most) [next, most] = [i, turn];
      }
      if (next < 0) break;
      due |= 1 << next;
    }
    let lit = 0;
    let rays = 0;
    this.laid.length = this.stats.sheets = 0;
    const t0 = performance.now();
    eyes.forEach((e, i) => e.way && (this.views[i] ??= new RailTurns()).look(e.way, now));
    this.views.length = Math.min(this.views.length, eyes.length);
    const shaken = this.beams.reduce((n, b) => n + (b.key !== null && b.sway.shaken ? 1 : 0), 0);
    this.places.places.forEach((place, i) => {
      const b = this.beam(i);
      if (b.key !== place.key) {
        b.key = place.key;
        b.own = false;
        b.frame = null;
        b.ahead = 0;
        b.strong = 0;
        b.back = 0;
        b.sway = new RailSway();
      }
      if (place.key === null || place.level <= 0) return this.dark(b);
      const s = stands.get(place.key);
      if (s) b.own = s.source.own || (typeof b.key === 'number' && this.mine(b.key));
      if (s) rays += this.aim(b, s, now, dt, calm, !b.frame || ((due >> i) & 1) === 1);
      if (!b.frame) return this.dark(b);
      lit++;
      // (Your own light goes with your own view and doesn't flash there. It is held as anybody's for whoever sits beside you,
      // with Reduce flashing, where it trails a little, and while another is shaken: the two add up on a wall.)
      const free = !!s?.source.own && eyes.length === 1 && !calm && !this.beams.some((o) => o !== b && o.key !== null && o.sway.shaken);
      const level = place.level * place.level * (3 - 2 * place.level) * nearGain(b.ahead, calm) * (calm ? RAIL.calm.gain : 1) * b.sway.step(b.frame, now, dt, this.views, shaken, free) * (1 - RAIL.day * day);
      if (this.hostUsed) this.shine(b, i, level);
      else this.lay(b, level, day);
      this.air(b, level);
    });
    this.stats.castMs = performance.now() - t0;
    this.stats.rays = rays;
    this.stats.lit = lit;
    this.shineLenses(eyes, now, dt, calm);
    // The grids into the lamps' table: Babylon uploads it whole for every camera's lamp mask.
    const table = this.hostUsed as unknown as Table | null;
    if (table?.railBuffer) table.railBuffer.set(this.cells, table.railBase!);
  }

  /** Where every light that is on stands now, one a fighter: on a shared screen a gun is drawn twice, in its player's hands (that one counts) and for the others. */
  private stands(eyes: readonly V3[]): Map<unknown, Stand> {
    const out = new Map<unknown, Stand>();
    for (const source of railSources) {
      if (source.node.isDisposed() || source.node.getScene() !== this.scene) continue;
      const slot = source.owner.slot();
      if ((slot >= 0 && !this.on(slot)) || source.owner.lit?.() === false) continue;
      const key = slot >= 0 ? slot : source;
      if (out.has(key) && !source.own) continue;
      let at: Vector3;
      let way: Vector3;
      if (source.node.isEnabled(true)) {
        at = source.node.computeWorldMatrix(true).getTranslation();
        way = source.node.getDirection(Vector3.Forward()).normalize();
      } else {
        const stand = source.owner.stand?.();
        if (!stand) continue;
        at = new Vector3(stand.at.x, stand.at.y, stand.at.z);
        way = new Vector3(stand.way.x, stand.way.y, stand.way.z).normalize();
      }
      out.set(key, { source, at, way, distance: Math.min(...eyes.map((e) => Math.hypot(e.x - at.x, e.y - at.y, e.z - at.z))) });
    }
    return out;
  }

  /** The beam's start and way now, and its rays if it is its turn (`rays`). */
  private aim(b: Beam, { source, at: p, way }: Stand, now: number, dt: number, calm: boolean, rays: boolean): number {
    // Following the gun with a breath's lag: a shot's kick or a step doesn't shake the whole room.
    const lag = calm ? RAIL.calm.turn : source.own ? 0.02 : RAIL.turn;
    if (!b.frame) b.dir.copyFrom(way);
    else Vector3.LerpToRef(b.dir, way, 1 - Math.exp(-dt / lag), b.dir);
    b.dir.normalize();
    const at = this.beams.indexOf(b) * RAIL_NUMBERS;
    // (In every frame, not only when rays go out: a wall close by turns it down within a tenth of a second.)
    const ease = 1 - Math.exp(-dt / (calm ? 0.35 : 0.12));
    if (!rays && b.frame) {
      b.ahead += (b.wall - b.ahead) * ease;
      // (Looking steeply up or down the rays go with the gun: then the light keeps last time's way too.)
      if (this.cells[at + RAIL_NUMBERS - 4] !== GUN) b.frame = beamFrame(b.frame.o, this.hostUsed ? b.dir : led(b.castDir, b.dir));
      return 0;
    }
    b.cast = this.frameNo;
    b.castAt.copyFrom(p);
    b.castDir.copyFrom(b.dir);
    // A gun poked through a wall lights this side of it: from the body to the lamp, no further than what is between. (Back
    // at once, forward again only when it has been clear for half a second, and slowly: the light of a gun that sways at a
    // door frame would jump to and fro.)
    const wall = this.cast!({ x: p.x - way.x * POKE, y: p.y - way.y * POKE, z: p.z - way.z * POKE }, way, POKE);
    const back = wall === null ? 0 : POKE - Math.max(0, wall - 0.05);
    if (back >= b.back - 0.01) {
      b.back = back;
      b.backAt = now;
    } else if (now - b.backAt > 0.5) b.back = Math.max(back, b.back - 0.05);
    const from = { x: p.x - way.x * b.back, y: p.y - way.y * b.back, z: p.z - way.z * b.back };
    b.frame = beamFrame(from, b.dir);
    const n = castGrid(b.frame, this.cast!, b.grid, this.cells, at, !this.hostUsed);
    const mid = RAIL.grid / 2;
    const near = Math.max(b.grid[mid * RAIL.grid + mid]!, b.grid[(mid - 1) * RAIL.grid + mid]!, b.grid[mid * RAIL.grid + mid - 1]!, b.grid[(mid - 1) * RAIL.grid + mid - 1]!);
    const ahead = Math.min(RAIL.reach, 1 / near);
    if (!this.hostUsed) {
      // (The sheet: whether its middle falls under a roof, and how much light lies there already.)
      const mid = Math.max(0.2, ahead - 0.3);
      const spot = { x: from.x + b.dir.x * mid, y: from.y + b.dir.y * mid, z: from.z + b.dir.z * mid };
      b.roofed = this.cast!(spot, UP, 30) !== null;
      b.lamps = this.lampsAt(spot);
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

  /** How much light the map's own lamps throw on a point, a Rail Light's middle being RAIL.intensity. */
  private lampsAt(p: V3): number {
    let sum = 0;
    let looked = 0;
    for (const l of this.lamps()?.lights ?? []) {
      if (l.intensity <= 0) continue;
      const at = l.getAbsolutePosition();
      const way = { x: at.x - p.x, y: at.y - p.y, z: at.z - p.z };
      const far = Math.hypot(way.x, way.y, way.z);
      if (far >= l.range || far < 0.3) continue;
      if (++looked > 8) break;
      if (this.cast!(p, { x: way.x / far, y: way.y / far, z: way.z / far }, far - 0.3) !== null) continue;
      // (On most walls it falls at a slant: two thirds of it.)
      sum += 0.67 * l.intensity * (0.3 * l.diffuse.r + 0.6 * l.diffuse.g + 0.1 * l.diffuse.b) * (1 - far / l.range);
    }
    return sum;
  }

  /** Low without lamps: what the rays met as flat pieces that lie on it, the same edges and all. */
  private lay(b: Beam, level: number, day: number): void {
    b.sheet ??= this.flat('rail_sheet', this.materials().sheet, this.beams.indexOf(b));
    const pos = b.sheet.getVerticesData(VertexBuffer.PositionKind)! as Float32Array;
    const col = b.sheet.getVerticesData(VertexBuffer.ColorKind)! as Float32Array;
    const f = b.frame!;
    const linear = this.scene.imageProcessingConfiguration.applyByPostProcess;
    // (By day a room is dark for its shade: Low has no shadows, and the sun in every room.)
    const [night, noon] = [RAIL.strong[b.roofed ? 'roof' : 'open'][0], RAIL.strong[b.roofed && loadGraphicsQuality() !== 'low' ? 'roof' : 'open'][1]];
    // (It can only multiply what it finds: where the map's lamps shine, or the sky more than it should, it adds as much less.)
    const sky = (1 + this.fill()) ** (RAIL.sky[0] + (RAIL.sky[1] - RAIL.sky[0]) * day);
    const strong = 1 / (sky / (night * (noon / night) ** day) + b.lamps / RAIL.intensity);
    b.strong = b.strong === 0 ? strong : b.strong * (strong / b.strong) ** 0.12;
    const at = this.beams.indexOf(b) * RAIL_NUMBERS;
    const used = sheetOf(f, this.cells, at, level, b.strong, pos, col, this.sheetIndex, b.grid, linear, this.laid);
    this.laid.push({ f, at, strong: b.strong * level });
    this.sheetIndex.fill(0, used);
    b.sheet.setEnabled(used > 0);
    if (!used) return;
    b.sheet.updateVerticesData(VertexBuffer.PositionKind, pos);
    b.sheet.updateVerticesData(VertexBuffer.ColorKind, col);
    b.sheet.updateIndices(this.sheetIndex);
    this.stats.sheets++;
  }

  /**
   * What is seen of the light in the air: in thick air a cone, else nothing. Your own is a thin one, in third person too:
   * it would stand bright round your crosshair (and grow for whoever shares the screen as you change the camera).
   */
  private air(b: Beam, level: number): void {
    const f = b.frame!;
    const thick = Math.min(1, this.haze(f.o));
    if (thick <= 0.02) return b.cone?.setEnabled(false);
    b.cone ??= fan('rail_cone', this.scene, 1, this.materials().cone);
    b.cone.setEnabled(true);
    const len = Math.min(12, b.ahead);
    b.cone.position.set(f.o.x, f.o.y, f.o.z);
    b.cone.rotationQuaternion = null;
    b.cone.lookAt(new Vector3(f.o.x + f.d.x, f.o.y + f.d.y, f.o.z + f.d.z));
    b.cone.scaling.set(len * RAIL_TAN * 0.7, len * RAIL_TAN * 0.7, len);
    b.cone.visibility = (b.own ? 0.06 : 0.22) * thick * level;
  }

  /**
   * The lenses of other people's lights, brighter the straighter they look at you, with or without a place among the beams:
   * a steady point, a little larger far off so that it can be made out. (Your own is behind your gun.)
   */
  private shineLenses(eyes: readonly RailEye[], now: number, dt: number, calm: boolean): void {
    const shown: { source: RailSource; at: Vector3; way: Vector3; to: V3; far: number }[] = [];
    for (const source of railSources) {
      if (source.own || source.node.isDisposed() || source.node.getScene() !== this.scene) continue;
      const slot = source.owner.slot();
      const on = (slot < 0 || this.on(slot)) && source.owner.lit?.() !== false;
      // (As a light: off at once, on again only so often.)
      if (on !== source.on && (!on || now - source.came >= (calm ? RAIL.calm.hold : RAIL.hold))) {
        source.on = on;
        if (on) source.came = now;
      }
      source.glow = Math.min(1, Math.max(0, source.glow + (source.on ? dt : -dt) / (calm ? RAIL.calm.ease : RAIL.ease)));
      if (source.glow <= 0 || !source.node.isEnabled(true)) continue;
      const at = source.node.computeWorldMatrix(true).getTranslation();
      const way = source.node.getDirection(Vector3.Forward()).normalize();
      let far = Infinity;
      let to: V3 = way;
      for (const e of eyes) {
        // (Its carrier's own eye is always the nearest, and always behind it.)
        if (slot >= 0 && e.slot === slot) continue;
        const d = Math.hypot(e.x - at.x, e.y - at.y, e.z - at.z);
        if (d < far) {
          far = d;
          to = { x: e.x - at.x, y: e.y - at.y, z: e.z - at.z };
        }
      }
      if (far <= RAIL.lens.range) shown.push({ source, at, way, to, far });
    }
    shown.sort((a, b) => a.far - b.far);
    this.stats.lenses = 0;
    for (let i = 0; i < Math.max(this.lenses.length, Math.min(shown.length, RAIL.lens.most)); i++) {
      const s = i < RAIL.lens.most ? shown[i] : undefined;
      const facing = s && s.far > 0.01 ? (s.to.x * s.way.x + s.to.y * s.way.y + s.to.z * s.way.z) / s.far : -1;
      if (!s || facing <= -0.2) {
        this.lenses[i]?.setEnabled(false);
        continue;
      }
      let m = this.lenses[i];
      if (!m) {
        m = this.lenses[i] = fan('rail_lens', this.scene, 0, this.materials().lens);
        m.billboardMode = Mesh.BILLBOARDMODE_ALL;
      }
      this.stats.lenses++;
      const straight = Math.max(0, facing);
      m.setEnabled(true);
      m.layerMask = this.layers(s.source.owner.slot());
      m.position.set(s.at.x + s.way.x * 0.03, s.at.y + s.way.y * 0.03, s.at.z + s.way.z * 0.03);
      m.scaling.setAll(0.035 + 0.006 * s.far + 0.012 * s.far * straight ** 24);
      // (It has no fog of its own, so that one shader does: in thick air it fades here.)
      m.visibility = s.source.glow * (calm ? RAIL.calm.gain : 1) * (0.25 + 0.75 * straight ** 6) * (1 - Math.min(1, this.haze(s.at)) * Math.min(0.9, s.far / 25));
    }
  }

  private materials(): NonNullable<RailLights['mats']> {
    if (this.mats) return this.mats;
    // (All three unlit, added on top and without fog, so each is one shader whatever the weather.)
    const plain = (name: string): StandardMaterial => {
      const m = new StandardMaterial(name, this.scene);
      m.disableLighting = true;
      m.emissiveColor = this.color.clone();
      m.alphaMode = 1;
      m.disableDepthWrite = true;
      m.backFaceCulling = false;
      m.fogEnabled = false;
      return m;
    };
    const sheet = plain('rail_sheet');
    sheet.zOffset = -2;
    sheet.zOffsetUnits = -16;
    sheet.backFaceCulling = true;
    // Each of its draws brightens a spot once, however the pieces lie over each other there: it leaves its mark in the
    // stencil and passes over what has it. (Not in the bit Babylon keeps for the outline of see-through things.)
    const { stencil } = sheet;
    stencil.enabled = this.scene.getEngine().isStencilEnable;
    stencil.func = stencil.backFunc = Constants.NOTEQUAL;
    stencil.mask = stencil.funcMask = 0xfb;
    // (What it brightens by is a number, not a colour: as it is, not made for the screen.)
    const raw = new ImageProcessingConfiguration();
    raw.isEnabled = false;
    sheet.imageProcessingConfiguration = raw;
    sheet.onBindObservable.add((m) => {
      brighten(this.scene.getEngine() as unknown as BlendState);
      stencil.funcRef = (m.metadata as { mark: number }).mark;
    });
    return (this.mats = { sheet, lens: plain('rail_lens'), cone: plain('rail_cone') });
  }

  /** The sheet of the beam at `place`, nothing in it yet: a mesh for each time it is drawn, all of the same pieces, each with its own mark. */
  private flat(name: string, material: StandardMaterial, place = 0): Mesh {
    const d = new VertexData();
    d.positions = new Float32Array(SHEET_POINTS * 3);
    d.colors = new Float32Array(SHEET_POINTS * 4).fill(1);
    d.indices = new Uint16Array(SHEET_POINTS * 3);
    const [m, ...again] = Array.from({ length: SHEET_TIMES }, (_, k) => {
      const one = effect(new Mesh(k ? `${name}_again` : name, this.scene), material);
      const n = 1 + place * SHEET_TIMES + k;
      one.metadata.mark = (n & 3) | ((n & ~3) << 1);
      return one;
    }) as [Mesh, ...Mesh[]];
    d.applyToMesh(m, true);
    for (const a of again) {
      m.geometry!.applyToMesh(a);
      a.parent = m;
    }
    return m;
  }

  private dark(b: Beam): void {
    if (b.light) {
      b.light.intensity = 0;
      b.light.position.set(0, -1000, 0);
      b.light.radius = 0;
    }
    b.sheet?.setEnabled(false);
    b.cone?.setEnabled(false);
  }

  private beam(i: number): Beam {
    while (this.beams.length <= i) {
      const b: Beam = { key: null, own: false, frame: null, dir: new Vector3(0, 0, 1), sway: new RailSway(), grid: new Float32Array(RAIL_MET), wall: 0, ahead: 0, back: 0, backAt: 0, strong: 0, roofed: false, lamps: 0, light: null, sheet: null, cone: null, cast: 0, castAt: new Vector3(), castDir: new Vector3(0, 0, 1) };
      this.beams.push(b);
    }
    const b = this.beams[i]!;
    if (this.hostUsed && !b.light) {
      const l = new SpotLight(`railLight${i}`, new Vector3(0, -1000, 0), new Vector3(0, 0, 1), RAIL.half * 2, 1, this.scene, true);
      l.intensity = l.radius = 0;
      l.range = RAIL.reach;
      l.diffuse.copyFrom(this.color);
      l.specular.copyFrom(this.color).scaleInPlace(0.3);
      this.hostUsed.addLight(l);
      b.light = l;
    }
    return b;
  }

  /** Another map's container, or none: the old lights go with the old one. */
  private rehost(host: ClusteredLightContainer | null): void {
    const old = this.hostUsed;
    if (old === host) return;
    for (const b of this.beams) {
      if (b.light) {
        if (old && !old.isDisposed()) old.removeLight(b.light);
        b.light.dispose();
        b.light = null;
      }
      this.dark(b);
    }
    this.hostUsed = host && !host.isDisposed() ? host : null;
  }

  dispose(): void {
    this.rehost(null);
    for (const b of this.beams) for (const m of [b.sheet, b.cone]) m?.dispose();
    for (const m of this.lenses) m.dispose();
    this.beams.length = this.lenses.length = 0;
    if (this.mats) for (const m of Object.values(this.mats)) m.dispose();
    this.mats = null;
  }
}

/** `m` drawn as part of the light: soft by its corners' alpha, never picked, always looked at (its corners move without its box). */
function effect(m: Mesh, material: StandardMaterial): Mesh {
  m.material = material;
  m.hasVertexAlpha = true;
  m.isPickable = false;
  m.alwaysSelectAsActiveMesh = true;
  m.metadata = { effect: true };
  return m;
}

/** A lens (`k` 0: a disc, bright in the middle) or a beam (1: a cone along +z, bright at its tip). */
function fan(name: string, scene: Scene, k: 0 | 1, material: StandardMaterial): Mesh {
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
  return effect(m, material);
}
