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
import { loadGraphicsQuality } from './graphicsSettings.ts';
import { EDGE_SLACK, RAIL, RAIL_BEAMS, RAIL_CELLS, RAIL_ROWS, RAIL_TAN, RailPlaces, SLACK, beamAcross, beamAlong, beamFrame, castGrid, nearGain, packGrid, type BeamFrame, type RailAsk, type RailCast, type V3 } from './railLightPlan.ts';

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
float railSeen(sampler2D table,int beam,vec2 at,float here){
const int N=${RAIL.grid};vec2 c=clamp((at*.5+.5)*float(N)-.5,vec2(0.),vec2(float(N)-1.001));ivec2 i=ivec2(c);vec2 f=c-vec2(i);
int k=beam*N*N+i.y*N+i.x;vec4 w=texelFetch(table,ivec2(k%5,textureSize(table,0).y-${RAIL_ROWS}+k/5),0);
vec4 m=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
if(w.x<0.){w.x=-w.x;return dot(step(w*${g(EDGE_SLACK)},vec4(here)),m);}
float whole=dot(w,m);float slack=${g(SLACK[0])}+${g(SLACK[1])}*whole;
return smoothstep(whole*(1.-2.*slack),whole*(1.-slack),here);}
ClusteredLight railLit(sampler2D table,ClusteredLight l,vec3 p){
if(l.vLightSpecular.a>=0.){return l;}
int beam=int(-l.vLightSpecular.a)-1;vec3 d=l.vLightDirection.xyz;vec3 to=p-l.vLightData.xyz;float z=dot(to,d);float lit=0.;
if(z>.05&&z<${g(RAIL.reach)}){vec3 r=normalize(cross(abs(d.y)>.99?vec3(1.,0.,0.):vec3(0.,1.,0.),d));vec3 u=cross(d,r);
vec2 at=vec2(dot(to,r),dot(to,u))/(z*${g(RAIL_TAN)});float q=length(at);
if(q<1.){float far=max(0.,1.-pow(z/${g(RAIL.reach)},4.));
lit=railSeen(table,beam,at,1./z)*(${g(RAIL.across.core)}*exp(-q*q*${g(RAIL.across.tight)})+${g(RAIL.across.spill)}*(1.-smoothstep(${g(RAIL.across.from)},1.,q)))*smoothstep(.15,.7,z)*far*far/(1.+z*z/${g(RAIL.fade * RAIL.fade)});}}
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
  grid: Float32Array;
  /** The middle ray's reach (m), eased: how far the beam goes before it meets something. */
  ahead: number;
  light: SpotLight | null;
  sheet: Mesh | null;
  cone: Mesh | null;
  lens: Mesh | null;
  cast: number;
}

export class RailLights {
  /** The map's clustered light container (scenarioVisuals.ts), or null: then the sheet. */
  host: (() => ClusteredLightContainer | null) | null = null;
  /** Lamps the container's mask has room for. */
  room: () => number = () => 0;
  /** What stops light: the page's own copy of the match's walls, doors and furniture. */
  cast: RailCast | null = null;
  /** How thick the air is round a point (0 clear, 1 dense fog, dust or smoke). */
  haze: (at: V3) => number = () => 0;
  readonly look = railLook();
  readonly stats = { asked: 0, lit: 0, rays: 0, castMs: 0, sheets: 0 };
  private readonly places = new RailPlaces();
  private readonly beams: Beam[] = [];
  private hostUsed: ClusteredLightContainer | null = null;
  private last = -1;
  private frameNo = 0;
  private readonly cells = new Float32Array(RAIL_CELLS * RAIL_BEAMS * 4);
  private readonly color = Color3.FromHexString(RAIL.color);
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
      }
      if (!s || place.level <= 0) return this.dark(b);
      const p = at.get(s);
      if (p) rays += this.aim(b, s, p, dt, calm, s.own || !b.frame || (this.frameNo + i) % 2 === 0);
      if (!b.frame) return this.dark(b);
      lit++;
      const level = place.level * place.level * (3 - 2 * place.level) * nearGain(b.ahead, calm) * (calm ? RAIL.calm.gain : 1);
      if (this.hostUsed) this.shine(b, i, level);
      else this.lay(b, level);
      this.air(b, level, eyes);
    });
    this.stats.castMs = performance.now() - t0;
    this.stats.rays = rays;
    this.stats.lit = lit;
    // The grids into the lamps' table: Babylon uploads it whole for every camera's lamp mask.
    const table = this.hostUsed as unknown as Table | null;
    if (table?.railBuffer) table.railBuffer.set(this.cells, table.railBase!);
  }

  /** The beam's start and way now, and its rays (`rays`: this frame; the others keep last frame's in the beam's own frame). */
  private aim(b: Beam, s: RailSource, p: Vector3, dt: number, calm: boolean, rays: boolean): number {
    const way = s.node.getDirection(Vector3.Forward());
    way.normalize();
    // Following the gun with a breath's lag: a shot's kick or a step doesn't shake the whole room.
    const lag = calm ? RAIL.calm.turn : s.own ? 0.02 : RAIL.turn;
    if (!b.frame) b.dir.copyFrom(way);
    else Vector3.LerpToRef(b.dir, way, 1 - Math.exp(-dt / lag), b.dir);
    b.dir.normalize();
    // A gun poked through a wall lights this side of it: from the body to the lamp, no further than what is between.
    const back = { x: p.x - way.x * 0.7, y: p.y - way.y * 0.7, z: p.z - way.z * 0.7 };
    const wall = this.cast!(back, way, 0.7);
    const from = wall === null ? { x: p.x, y: p.y, z: p.z } : { x: back.x + way.x * Math.max(0, wall - 0.05), y: back.y + way.y * Math.max(0, wall - 0.05), z: back.z + way.z * Math.max(0, wall - 0.05) };
    b.frame = beamFrame(from, b.dir);
    let n = 0;
    if (rays) {
      n = castGrid(b.frame, this.cast!, b.grid);
      packGrid(b.grid, this.cells, this.beams.indexOf(b) * RAIL_CELLS * 4);
    }
    const mid = RAIL.grid / 2;
    const near = Math.max(b.grid[mid * RAIL.grid + mid]!, b.grid[(mid - 1) * RAIL.grid + mid]!, b.grid[mid * RAIL.grid + mid - 1]!, b.grid[(mid - 1) * RAIL.grid + mid - 1]!);
    const ahead = Math.min(RAIL.reach, 1 / near);
    b.ahead = b.ahead === 0 ? ahead : b.ahead + (ahead - b.ahead) * (1 - Math.exp(-dt / (calm ? 0.35 : 0.12)));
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

  /** Low without lamps: the rays' ends joined into a sheet on what they met. */
  private lay(b: Beam, level: number): void {
    const n = RAIL.grid;
    const f = b.frame!;
    if (!b.sheet) {
      const m = new Mesh('rail_sheet', this.scene);
      const d = new VertexData();
      d.positions = new Float32Array(RAIL_CELLS * 3);
      d.colors = new Float32Array(RAIL_CELLS * 4);
      d.indices = new Uint16Array((n - 1) * (n - 1) * 6);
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
    const idx = new Uint16Array((n - 1) * (n - 1) * 6);
    const base = this.beams.indexOf(b) * RAIL_CELLS * 4;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const k = y * n + x;
        const gx = ((x + 0.5) / n) * 2 - 1;
        const gy = ((y + 0.5) / n) * 2 - 1;
        const z = 1 / b.grid[k]!;
        const q = z * RAIL_TAN * 0.997;
        const e = z * 0.997;
        pos[k * 3] = f.o.x + f.d.x * e + f.r.x * gx * q + f.u.x * gy * q;
        pos[k * 3 + 1] = f.o.y + f.d.y * e + f.r.y * gx * q + f.u.y * gy * q;
        pos[k * 3 + 2] = f.o.z + f.d.z * e + f.r.z * gx * q + f.u.z * gy * q;
        col[k * 4] = col[k * 4 + 1] = col[k * 4 + 2] = 1;
        col[k * 4 + 3] = z >= RAIL.reach ? 0 : 0.42 * level * beamAcross(Math.hypot(gx, gy)) * beamAlong(z);
      }
    let c = 0;
    for (let y = 0; y < n - 1; y++)
      for (let x = 0; x < n - 1; x++) {
        const k = y * n + x;
        // No sheet across an edge.
        if (this.cells[base + k * 4]! < 0) continue;
        idx.set([k, k + 1, k + n, k + 1, k + n + 1, k + n], c);
        c += 6;
      }
    b.sheet.updateVerticesData(VertexBuffer.PositionKind, pos);
    b.sheet.updateVerticesData(VertexBuffer.ColorKind, col);
    b.sheet.updateIndices(idx);
    b.sheet.setEnabled(c > 0);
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
      b.cone!.visibility = (own ? 0.05 : 0.16) * thick * level;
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
      const b: Beam = { source: null, frame: null, dir: new Vector3(0, 0, 1), grid: new Float32Array(RAIL_CELLS), ahead: 0, light: null, sheet: null, cone: null, lens: null, cast: 0 };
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
  const rings = k ? [0.25, 0.5, 0.75, 1] : [0.35, 1];
  rings.forEach((r, j) => {
    for (let a = 0; a < n; a++) {
      const t = (a / n) * Math.PI * 2;
      pos.push(Math.cos(t) * r, Math.sin(t) * r, k ? r : 0);
      col.push(1, 1, 1, k ? (1 - r) ** 1.5 : j ? 0 : 0.35);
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
