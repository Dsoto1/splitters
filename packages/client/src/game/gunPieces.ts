import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Geometry } from '@babylonjs/core/Meshes/geometry';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { RegisterClass } from '@babylonjs/core/Misc/typeStore';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { Material } from '@babylonjs/core/Materials/material';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { WeaponDefinition } from '@tiletrigger/shared';
import { OPTIC_KINDS, WEAPON_OPTICS } from '@tiletrigger/shared/optics';
import { attachmentChoices } from '@tiletrigger/shared/attachments';
import { gunPiecesOn, takesPieces } from '@tiletrigger/shared/gunPieces';
import { CHARM_SEATS, FINISH_GUNS, GUN_GLASS, STOCK_SEATS, type GunGlass } from '@tiletrigger/shared/gunPieceSeats';
import { gunItemsOn } from '../opticPrefs.ts';
import { opticChoices, opticFor, picksFor, pickSlots } from './optics.ts';
import { solidOf, wear } from './seeThrough.ts';
import { lodWithHysteresis } from './propLod.ts';

/**
 * The gun pieces of our own as drawn (owner, 2026-12-28; content/gun-pieces.json; shared sim/gunPieces.ts): stocks, charms,
 * the compact scope's body and the finishes, on your own gun and on others'. Looks only. Behind the switch opticPrefs.ts
 * gunItemsOn: off, nothing here draws anything. Stock, charm and scope are one mesh with one material, so a full set
 * costs one draw; a finish costs none. A charm hangs still.
 */
export interface GunPieces {
  stock?: string;
  charm?: string;
  finish?: string;
  /** The compact scope, on the mount the 2x optic has. */
  compact?: true;
}

/** The pieces `def` carries in the hands of the player in `slot` (no slot: yours). */
export function piecesFor(def: Pick<WeaponDefinition, 'id'>, slot?: number): GunPieces {
  if (!gunItemsOn()) return {};
  return { ...gunPiecesOn(def.id, picksFor(slot)), ...(opticFor(def, slot)?.compact ? { compact: true } : {}) };
}

/** Whether `def` has anything to pick in a match: a sight, an attachment or, while they are on, a stock, charm or finish. */
export const hasPicks = (def: WeaponDefinition): boolean => opticChoices(def).length > 0 || attachmentChoices(def.id).length > 0 || (!!gunItemsOn() && takesPieces(def.id));

/** A key naming them ('' for none): the view builds a gun again when it changes. */
export function pieceSig(def: Pick<WeaponDefinition, 'id'>, slot?: number): string {
  const p = piecesFor(def, slot);
  return p.stock || p.charm || p.finish || p.compact ? `/${p.stock ?? ''}/${p.charm ?? ''}/${p.finish ?? ''}/${p.compact ? 'c' : ''}` : '';
}

/** The guns of `defs` somebody carries pieces on, once for each different set of them; `mine`: somebody at this screen holds it (`here`: their slot; yours has none). */
export function pickedPieces<T extends Pick<WeaponDefinition, 'id'>>(defs: readonly T[], here: (slot: number) => boolean = () => false): { def: T; pieces: GunPieces; mine: boolean }[] {
  if (!gunItemsOn()) return [];
  const out = new Map<string, { def: T; pieces: GunPieces; mine: boolean }>();
  for (const slot of pickSlots()) {
    const mine = slot === undefined || here(slot);
    for (const def of defs) {
      const sig = pieceSig(def, slot);
      if (!sig) continue;
      const had = out.get(def.id + sig);
      if (had) had.mine ||= mine;
      else out.set(def.id + sig, { def, pieces: piecesFor(def, slot), mine });
    }
  }
  return [...out.values()];
}

const modelOf = (piece: string): string => `attachments/${piece}.glb`;
const STOCK_MODELS: Readonly<Record<string, string>> = { lightstock: 'stock_light', heavystock: 'stock_heavy' };

/** The models of the pieces you picked (warmed with the match's view, as attachments' are). */
export function pickedPieceModels(): string[] {
  const out = new Set<string>();
  const all = gunItemsOn() ? Object.entries(picksFor()) : [];
  for (const [key, kind] of all) {
    if (key.endsWith('-st') && STOCK_MODELS[kind]) out.add('stock_plate').add(STOCK_MODELS[kind]!);
    else if (key.endsWith('-ch')) out.add(`charm_${kind}`);
    else if (kind === 'compact') out.add('scope_riser').add('scope_compact');
  }
  return [...out].map(modelOf);
}

/** The finishes: a light and a dark colour, and how much of the pattern shows (0: one plain tint). None near a team's red or blue, none more than its own colour under any light: a finish only takes the place of the gun's colour, it adds no light. */
const FINISHES: Readonly<Record<string, { a: string; b: string; pattern: number }>> = {
  sand: { a: '#bfa274', b: '#bfa274', pattern: 0 },
  forest: { a: '#74804a', b: '#35412a', pattern: 1 },
  lacquer: { a: '#4a2620', b: '#2b1917', pattern: 1 },
  slate: { a: '#646361', b: '#646361', pattern: 0 },
  snow: { a: '#c4c6c2', b: '#8b908f', pattern: 1 },
};

/** The compact scope's own height over its foot, and how high the riser block is drawn (tools/content/attachments-own.mjs SCOPE.rise, RISER). */
const SCOPE_RISE = 0.025;
const RISER = 0.01;

/** Which models go on `weapon` for `p`, each where and how big (the gun's model space). */
export function pieceSeats(weapon: string, p: GunPieces): { piece: string; at: readonly number[]; scale: readonly [number, number, number] }[] {
  const seats: { piece: string; at: readonly number[]; scale: readonly [number, number, number] }[] = [];
  const stock = STOCK_SEATS[weapon];
  if (p.stock && stock && STOCK_MODELS[p.stock]) {
    if (stock.plate) seats.push({ piece: 'stock_plate', at: stock.plate.at, scale: [stock.plate.size[0]!, stock.plate.size[1]!, 1] });
    seats.push({ piece: STOCK_MODELS[p.stock]!, at: stock.at, scale: [stock.scale, stock.scale, stock.scale] });
  }
  const charm = CHARM_SEATS[weapon];
  if (p.charm && charm) seats.push({ piece: `charm_${p.charm}`, at: charm.at, scale: [charm.scale, charm.scale, charm.scale] });
  const mount = WEAPON_OPTICS[weapon]?.mount;
  if (p.compact && mount) {
    // The eyepiece stands where the 2x optic's does on this gun: what its sight line is higher than the scope's own, a block fills.
    const gap = (mount.rise?.x2 ?? OPTIC_KINDS.x2.glass!.rise) - SCOPE_RISE;
    if (gap > 0.0005) seats.push({ piece: 'scope_riser', at: mount.at, scale: [mount.scale, (mount.scale * gap) / RISER, mount.scale] });
    seats.push({ piece: 'scope_compact', at: [mount.at[0], mount.at[1] + Math.max(0, gap) * mount.scale, mount.at[2]], scale: [mount.scale, mount.scale, mount.scale] });
  }
  return seats;
}

/**
 * Put the pieces `p` on `gun` (`weapon`'s model, in its own space). `own`: your first-person gun, in the gun's rendering
 * group; on another player's gun that has its far level (ModelLibrary.attachHeldLod) the cut is made there too and the
 * pieces change with the gun, in the same frame. Done once their models are in: until then (or when a file doesn't
 * come) the gun is its own, stock and all. Resolves once all of it is on.
 */
export async function attachPieces(gun: TransformNode, weapon: string, own: boolean, p: GunPieces, load: (path: string) => Promise<TransformNode>): Promise<void> {
  const scene = gun.getScene();
  // (The gun's own, taken now: attachments whose files come in meanwhile are not the gun's to cut.)
  const meshes = gun.getChildMeshes().filter((m) => !/^(optic|attachment|gun_pieces|beam_)/.test(m.name));
  const body = meshes.find((m): m is Mesh => m instanceof Mesh && m.getLODLevels().length > 0) ?? null;
  const painted = p.finish && FINISHES[p.finish] && FINISH_GUNS[weapon] ? finishGun(scene, gun, meshes, weapon, p.finish) : undefined;
  const seats = pieceSeats(weapon, p);
  if (!seats.length) return painted;
  // (Hidden while it waits for the others: it stands on no gun yet, but at the map's middle.)
  const came = await Promise.allSettled(seats.map((s) => load(modelOf(s.piece)).then((n) => (n.setEnabled(false), n))));
  const nodes = came.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  // (The gun went while they loaded, or one of them didn't come.)
  if (gun.isDisposed() || nodes.length < seats.length) {
    nodes.forEach((n) => n.dispose());
    return painted;
  }
  const stock = p.stock ? STOCK_SEATS[weapon] : undefined;
  if (stock?.cut !== undefined) cutBehind(gun, meshes, stock.cut, stock.lean ?? 0, stock.at[1]!);
  const near: VertexData[] = [];
  const far: VertexData[] = [];
  let like: Mesh | null = null;
  nodes.forEach((node, i) => {
    const { piece, at, scale } = seats[i]!;
    const seat = Matrix.Compose(new Vector3(...scale), Quaternion.Identity(), new Vector3(at[0]!, at[1]!, at[2]!));
    node.computeWorldMatrix(true);
    const back = Matrix.Invert(node.getWorldMatrix());
    for (const m of node.getChildMeshes()) {
      if (!(m instanceof Mesh) || !m.getTotalVertices() || m.isBlocked) continue;
      const to = m.computeWorldMatrix(true).multiply(back).multiply(seat);
      const take = (from: Mesh, into: VertexData[]) => {
        const data = VertexData.ExtractFromMesh(from, true, true);
        data.transform(to);
        into.push(data);
      };
      like ??= m;
      take(m, near);
      // (On another player a charm is three pixels past the guns' own far distance: not drawn there.)
      if (!piece.startsWith('charm_')) take((m.getLODLevels()[0]?.mesh as Mesh | null | undefined) ?? m, far);
    }
  });
  const make = (name: string, parts: VertexData[]) => {
    const mesh = new Mesh(name, scene);
    (parts.length > 1 ? parts[0]!.merge(parts.slice(1), false, false, false, true) : parts[0]!).applyToMesh(mesh);
    mesh.material = like!.material;
    mesh.sideOrientation = like!.sideOrientation;
    mesh.isPickable = false;
    // (No shadow of their own, as the optics cast none: a stock lies in its holder's shadow, and seven players' would cost seven draws.)
    mesh.metadata = { castsNoShadow: true };
    mesh.parent = gun;
    if (own) mesh.renderingGroupId = 1;
    return mesh;
  };
  if (like && near.length) {
    const pieces = make('gun_pieces', near);
    if (!own) {
      pieces.addLODLevel(FAR, far.length ? make('gun_pieces_far', far) : null);
      if (body) followLod(pieces, body);
      else lodWithHysteresis(pieces);
    }
  }
  for (const n of nodes) n.dispose();
  return painted;
}

/** Where the guns' own lighter models take over (content/guns.json `lod`), and the pieces' (tools/content/attachments-own.mjs). */
const FAR = 12;

/** `pieces` draws its far level exactly when the gun's mesh `body` draws one of its own: one choice, no part changing before another. */
function followLod(pieces: Mesh, body: Mesh): void {
  const plain = pieces.getLOD.bind(pieces);
  pieces.getLOD = (camera: Camera) => {
    if (body.isDisposed()) return plain(camera);
    if (body.getLOD(camera) === body) return pieces;
    const far = pieces.getLODLevels()[0]?.mesh ?? null;
    if (far) {
      // What Babylon's own choice does for the level it returns.
      far._preActivate();
      (far as unknown as { _updateSubMeshesBoundingInfo(m: unknown): void })._updateSubMeshesBoundingInfo(pieces.worldMatrixFromCache);
    }
    return far;
  };
}

/** Cut geometry by scene, then by the gun geometry it was cut from and the plane: every copy of a gun shares one buffer (it goes with the last of them). */
const cuts = new WeakMap<Scene, Map<string, Geometry>>();

/** Take off what of `gun` lies behind the plane z = `cut` (its model space), its far level too: triangles across it are cut at it. */
function cutBehind(gun: TransformNode, meshes: readonly AbstractMesh[], cut: number, lean: number, y: number): void {
  /** How far ahead of the cut a point is (`lean`: the plane tips back below height `y`, along a raked grip). */
  const behind = (p: Vector3) => p.z - cut - Math.min(0, p.y - y) * lean;
  const scene = gun.getScene();
  let kept = cuts.get(scene);
  if (!kept) cuts.set(scene, (kept = new Map()));
  gun.computeWorldMatrix(true);
  const back = Matrix.Invert(gun.getWorldMatrix());
  for (const m of meshes) {
    if (!(m instanceof Mesh) || m.isDisposed() || !m.getTotalVertices() || !m.geometry) continue;
    const key = `${m.geometry.uniqueId}/${cut}/${lean}/${y}`;
    let done = kept.get(key);
    if (!done || done.isDisposed()) kept.set(key, (done = new Geometry(`cut_${key}`, scene, cutMesh(m, m.computeWorldMatrix(true).multiply(back), behind))));
    done.applyToMesh(m);
  }
}

/** `m`'s geometry ahead of the plane (`behind` >= 0 in the space `to` brings it to): its own points kept, new ones only where a triangle is cut. */
function cutMesh(m: Mesh, to: Matrix, behind: (p: Vector3) => number): VertexData {
  const kinds = [[VertexBuffer.PositionKind, 3], [VertexBuffer.NormalKind, 3], [VertexBuffer.UVKind, 2], [VertexBuffer.TangentKind, 4]] as const;
  const src = kinds.map(([kind, size]) => ({ kind, size, from: m.getVerticesData(kind) })).filter((s) => s.from);
  const P = src[0]!.from!;
  const count = P.length / 3;
  const z = new Float32Array(count);
  const q = new Vector3();
  for (let i = 0; i < count; i++) {
    Vector3.TransformCoordinatesFromFloatsToRef(P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!, to, q);
    z[i] = behind(q);
  }
  const out = src.map(() => [] as number[]);
  // The points that stay, numbered as they are first used.
  const at = new Int32Array(count).fill(-1);
  let next = 0;
  const keep = (i: number): number => {
    if (at[i]! >= 0) return at[i]!;
    src.forEach((s, k) => {
      for (let c = 0; c < s.size; c++) out[k]!.push(s.from![i * s.size + c]!);
    });
    return (at[i] = next++);
  };
  const mix = (a: number, b: number): number => {
    const f = z[a]! / (z[a]! - z[b]!);
    src.forEach((s, k) => {
      for (let c = 0; c < s.size; c++) {
        const [x, w] = [s.from![a * s.size + c]!, s.from![b * s.size + c]!];
        // (A tangent's fourth number is a sign.)
        out[k]!.push(c === 3 ? x : x + (w - x) * f);
      }
    });
    return next++;
  };
  const I = m.getIndices()!;
  const indices: number[] = [];
  for (let t = 0; t < I.length; t += 3) {
    const tri = [I[t]!, I[t + 1]!, I[t + 2]!];
    const kept: number[] = [];
    tri.forEach((a, i) => {
      const b = tri[(i + 1) % 3]!;
      if (z[a]! >= 0) kept.push(keep(a));
      if (z[a]! >= 0 !== z[b]! >= 0) kept.push(mix(a, b));
    });
    for (let i = 1; i + 1 < kept.length; i++) indices.push(kept[0]!, kept[i]!, kept[i + 1]!);
  }
  const data = new VertexData();
  src.forEach((s, k) => data.set(out[k]!, s.kind));
  data.indices = indices;
  return data;
}

/** The shared pattern: one 128 px grey picture of soft-edged blotches that tiles, made in code (16 KB, 21 KB with its smaller copies). One a scene, held by nothing else: it goes with it. */
const patterns = new WeakMap<Scene, RawTexture>();
function patternOf(scene: Scene): RawTexture {
  const had = patterns.get(scene);
  if (had) return had;
  const S = 128;
  const rnd = (x: number, y: number, k: number) => {
    const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const noise = (x: number, y: number, cells: number) => {
    const [fx, fy] = [(x / S) * cells, (y / S) * cells];
    const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
    const e = (t: number) => t * t * (3 - 2 * t);
    const [tx, ty] = [e(fx - ix), e(fy - iy)];
    const c = (a: number, b: number) => rnd((ix + a) % cells, (iy + b) % cells, cells);
    return (c(0, 0) * (1 - tx) + c(1, 0) * tx) * (1 - ty) + (c(0, 1) * (1 - tx) + c(1, 1) * tx) * ty;
  };
  const px = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const v = noise(x, y, 4) * 0.55 + noise(x, y, 8) * 0.3 + noise(x, y, 16) * 0.15;
    const k = Math.max(0, Math.min(1, (v - 0.47) / 0.05));
    px.set([k * 255, k * 255, k * 255, 255], (y * S + x) * 4);
  }
  const tex = RawTexture.CreateRGBATexture(px, S, S, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  patterns.set(scene, tex);
  return tex;
}

/**
 * The gun's own picture keeps its light and dark (seams, wear, dirt) and loses its colour; the tint takes that place,
 * the pattern laid on along the gun's own axes, so it runs over the seams of the gun's picture.
 */
class FinishPlugin extends MaterialPluginBase {
  a = new Color3();
  b = new Color3();
  amount = 0;
  /** The model's units per metre along its own axes, and its picture's middling brightness. */
  scale = 1;
  middle = 0.2;
  tex: BaseTexture | null = null;
  /** The gun's own lenses and sight windows (in the mesh's own space), which stay as they are. */
  glass: readonly GunGlass[] = [];
  constructor(material: PBRMaterial) {
    super(material, 'GunFinish', 220, { GUNFINISH: false, GUNFINISH_PATTERN: false, GUNFINISH_GLASS: false });
    this._enable(true);
  }
  override getClassName(): string {
    return 'GunFinishPlugin';
  }
  /** A copy of the painted material is painted too (the pattern is shared). */
  override copyTo(other: MaterialPluginBase): void {
    super.copyTo(other);
    const { a, b, amount, scale, middle, tex, glass } = this;
    Object.assign(other, { a, b, amount, scale, middle, tex, glass });
  }
  override prepareDefines(defines: MaterialDefines): void {
    defines['GUNFINISH'] = true;
    defines['GUNFINISH_PATTERN'] = this.amount > 0;
    defines['GUNFINISH_GLASS'] = this.glass.length > 0;
  }
  override getSamplers(samplers: string[]): void {
    samplers.push('camoPattern');
  }
  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
    const names = ['camoA', 'camoB', 'camoK', 'camoAt0', 'camoHalf0', 'camoAt1', 'camoHalf1'];
    return { ubo: names.map((name) => ({ name, size: 4, type: 'vec4' })), fragment: names.map((n) => `uniform vec4 ${n};\n`).join('') };
  }
  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateFloat4('camoA', this.a.r, this.a.g, this.a.b, this.amount);
    ubo.updateFloat4('camoB', this.b.r, this.b.g, this.b.b, this.middle);
    ubo.updateFloat4('camoK', this.scale / 0.22, 0, 0, 0);
    for (let i = 0; i < 2; i++) {
      const g = this.glass[i];
      // (None: a place no gun reaches.)
      if (g) ubo.updateFloat4(`camoAt${i}`, g.at[0]!, g.at[1]!, g.at[2]!, g.round ? 1 : 0);
      else ubo.updateFloat4(`camoAt${i}`, 1000, 0, 0, 0);
      ubo.updateFloat4(`camoHalf${i}`, g?.half[0] ?? 1, g?.half[1] ?? 1, g?.half[2] ?? 1, 0);
    }
    if (this.tex) ubo.setTexture('camoPattern', this.tex);
  }
  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL || language === ShaderLanguage.WGSL;
  }
  override isReadyForSubMesh(): boolean {
    return !!this.tex?.isReady();
  }
  override getActiveTextures(active: BaseTexture[]): void {
    if (this.tex) active.push(this.tex);
  }
  override hasTexture(t: BaseTexture): boolean {
    return t === this.tex;
  }
  override getCustomCode(type: string, language: ShaderLanguage = ShaderLanguage.GLSL): { [point: string]: string } | null {
    const wgsl = language === ShaderLanguage.WGSL;
    if (type === 'vertex') {
      return wgsl
        ? { CUSTOM_VERTEX_DEFINITIONS: 'varying vCamoP: vec3f;\nvarying vCamoN: vec3f;\n', CUSTOM_VERTEX_MAIN_END: 'vertexOutputs.vCamoP = vertexInputs.position.xyz;\nvertexOutputs.vCamoN = vertexInputs.normal.xyz;\n' }
        : { CUSTOM_VERTEX_DEFINITIONS: 'varying vec3 vCamoP;\nvarying vec3 vCamoN;\n', CUSTOM_VERTEX_MAIN_END: 'vCamoP = position;\nvCamoN = normal;\n' };
    }
    return wgsl
      ? { CUSTOM_FRAGMENT_DEFINITIONS: 'varying vCamoP: vec3f;\nvarying vCamoN: vec3f;\nvar camoPatternSampler: sampler;\nvar camoPattern: texture_2d<f32>;\n' + glassCode(true), CUSTOM_FRAGMENT_UPDATE_ALPHA: camoCode(true), CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS: paintCode(true) }
      : { CUSTOM_FRAGMENT_DEFINITIONS: 'varying vec3 vCamoP;\nvarying vec3 vCamoN;\nuniform sampler2D camoPattern;\n' + glassCode(false), CUSTOM_FRAGMENT_UPDATE_ALPHA: camoCode(false), CUSTOM_FRAGMENT_UPDATE_METALLICROUGHNESS: paintCode(false) };
  }
}

// A material's copy (a player gone see-through: seeThrough.ts) brings its plugins along by their class's name.
RegisterClass('BABYLON.GunFinishPlugin', FinishPlugin);

/** Paint is not metal: a gun whose own surface is bare metal would swallow the colour (the same code in both languages). */
function paintCode(wgsl: boolean): string {
  const paint = `${wgsl ? 'vec2f' : 'vec2'}(metallicRoughness.r * 0.15, max(metallicRoughness.g, 0.5))`;
  const mr = (keep: string) => (wgsl ? `metallicRoughness = vec2f(mix(${paint}, metallicRoughness.rg, ${keep}));` : `metallicRoughness.rg = mix(${paint}, metallicRoughness.rg, ${keep});`);
  return `
#ifdef GUNFINISH_GLASS
${mr('camoGlass()')}
#else
${mr('0.0')}
#endif
`;
}

/** `camoGlass()`: 1 on the gun's own glass (GUN_GLASS), 0 on the rest of it. */
function glassCode(wgsl: boolean): string {
  const [f, v2, v3, u] = wgsl ? ['f32', 'vec2f', 'vec3f', 'uniforms.'] : ['float', 'vec2', 'vec3', ''];
  const fn = (name: string, args: [string, string][], ret: string, body: string) =>
    wgsl ? `fn ${name}(${args.map(([n, t]) => `${n}: ${t}`).join(', ')}) -> ${ret} { ${body} }\n` : `${ret} ${name}(${args.map(([n, t]) => `${t} ${n}`).join(', ')}) { ${body} }\n`;
  const let_ = (name: string, type: string, value: string) => (wgsl ? `let ${name}: ${type} = ${value};` : `${type} ${name} = ${value};`);
  const v4 = wgsl ? 'vec4f' : 'vec4';
  const at = `${wgsl ? 'fragmentInputs.' : ''}vCamoP`;
  return `#ifdef GUNFINISH_GLASS
${fn('camoGlassAt', [['p', v3], ['at', v4], ['half_', v4]], f, `${let_('q', v3, `abs(p - at.xyz) / half_.xyz`)} ${let_('r', v2, 'q.xy * q.xy')} ${let_('d', f, 'max(mix(max(q.x, q.y), sqrt(r.x + r.y), at.w), q.z)')} return 1.0 - smoothstep(0.93, 1.0, d);`)}${fn('camoGlass', [], f, `return max(camoGlassAt(${at}, ${u}camoAt0, ${u}camoHalf0), camoGlassAt(${at}, ${u}camoAt1, ${u}camoHalf1));`)}#endif
`;
}

/** The recolouring, in either shader language: the pattern along the gun's three axes, the tint, the gun's own light and dark. */
function camoCode(wgsl: boolean): string {
  const [P, N, A, B] = wgsl ? ['fragmentInputs.vCamoP', 'fragmentInputs.vCamoN', 'uniforms.camoA', 'uniforms.camoB'] : ['vCamoP', 'vCamoN', 'camoA', 'camoB'];
  // (A fixed level: where the axis changes the coordinates jump, and a level picked from them would draw a dotted line there.)
  const tex = (uv: string) => (wgsl ? `textureSampleLevel(camoPattern, camoPatternSampler, ${uv}, 0.0).r` : `texture2DLodEXT(camoPattern, ${uv}, 0.0).r`);
  const v3 = wgsl ? 'vec3f' : 'vec3';
  const let_ = (name: string, type: 'f' | 'v', value: string) => (wgsl ? `var ${name}: ${type === 'f' ? 'f32' : 'vec3f'} = ${value};` : `${type === 'f' ? 'float' : 'vec3'} ${name} = ${value};`);
  return `
{
  ${let_('ct', 'v', `${A}.rgb`)}
#ifdef GUNFINISH_PATTERN
  ${let_('cp', 'v', `${P} * ${wgsl ? 'uniforms.camoK' : 'camoK'}.x`)}
  ${let_('cw', 'v', `abs(${N})`)}
  ${let_('ca', 'v', `step(cw.yzx, cw) * step(cw.zxy, cw)`)}
  ct = mix(${A}.rgb, ${B}.rgb, ${tex('(cp.zy * ca.x + cp.xz * ca.y + cp.xy * ca.z)')} * ${A}.a);
#endif
  ${let_('cl', 'f', `dot(surfaceAlbedo, ${v3}(0.2126, 0.7152, 0.0722))`)}
  ${let_('cc', 'v', `ct * clamp(sqrt(cl / ${B}.a), 0.2, 1.05)`)}
#ifdef GUNFINISH_GLASS
  cc = mix(cc, surfaceAlbedo, camoGlass());
#endif
  surfaceAlbedo = cc;
}
`;
}

const finished = new WeakMap<Scene, Map<string, PBRMaterial>>();
/** What a finished copy was made from: a gun painted again starts from its own look. */
const plain = new WeakMap<Material, Material>();

const PICTURES = ['albedoTexture', 'bumpTexture', 'metallicTexture', 'emissiveTexture', 'ambientTexture', 'opacityTexture', 'reflectionTexture'] as const;

/**
 * `copy` uses the pictures and the reflection of the material it was cloned from. The clone brings copies of its own, which
 * nobody would let go again (they kept the gun's pictures in memory), and a copy of the drawn reflection (a gun's on Low:
 * weaponFinish.ts) never gets ready, so nothing would be drawn at all.
 */
function sharePictures(copy: PBRMaterial, of: PBRMaterial): void {
  const own = new Set<BaseTexture>();
  for (const k of PICTURES) {
    const t = copy[k];
    if (t === of[k]) continue;
    if (t) own.add(t);
    (copy as Record<(typeof PICTURES)[number], BaseTexture | null>)[k] = of[k];
  }
  for (const t of own) t.dispose();
}

/** The gun's own materials changed for their finished copies: one for every gun of a kind in a finish, so ten rifles alike are one, as they are plain. Resolves once it is on. */
async function finishGun(scene: Scene, gun: TransformNode, meshes: readonly AbstractMesh[], weapon: string, finish: string): Promise<void> {
  const t = FINISHES[finish]!;
  const on: Promise<void>[] = [];
  for (const m of meshes) {
    const now = m.material && solidOf(m.material);
    const was = now && (plain.get(now) ?? now);
    if (!(was instanceof PBRMaterial)) continue;
    m.computeWorldMatrix(true);
    const size = modelScale(m, gun);
    const key = `${was.uniqueId}/${finish}/${size.toFixed(4)}`;
    let made = finished.get(scene);
    if (!made) finished.set(scene, (made = new Map()));
    let mat = made.get(key);
    if (!mat) {
      const copy = (mat = was.clone(`${was.name}_${finish}`, true));
      sharePictures(mat, was);
      const p = new FinishPlugin(mat);
      p.a = Color3.FromHexString(t.a).toLinearSpace();
      p.b = Color3.FromHexString(t.b).toLinearSpace();
      p.amount = t.pattern;
      p.scale = size;
      // (Each gun's own middling brightness, so a near-black one takes a light finish as well as a tan one.)
      p.middle = FINISH_GUNS[weapon]!;
      p.glass = glassOn(m, gun, GUN_GLASS[weapon] ?? []);
      p.tex = patternOf(scene);
      made.set(key, mat);
      plain.set(mat, was);
      // It goes with the gun's own material (a model let go, its pictures with it).
      was.onDisposeObservable.addOnce(() => {
        made.delete(key);
        copy.dispose(false, false);
      });
    }
    // Its shader for this very mesh first (yours and one in the world are two): until that is made, the gun keeps its own
    // look (a mesh whose material isn't ready isn't drawn). One made already, as the match's warm-up does (view.ts
    // warmPieces), is there before the gun is first drawn.
    const paint = mat;
    on.push(paint.forceCompilationAsync(m).then(
      () => {
        if (!m.isDisposed() && m.material && solidOf(m.material) === now) wear(m, paint);
      },
      () => undefined,
    ));
  }
  await Promise.all(on);
}

/** How big `m` is drawn in the gun's own model space (not how big the gun is in a hand). */
function modelScale(m: AbstractMesh, gun: TransformNode): number {
  gun.computeWorldMatrix(true);
  return m.absoluteScaling.y / (gun.absoluteScaling.y || 1);
}

/** `glass` (the gun's model space) in `m`'s own, which the loader mirrors and scales. */
function glassOn(m: AbstractMesh, gun: TransformNode, glass: readonly GunGlass[]): GunGlass[] {
  const to = gun.getWorldMatrix().multiply(Matrix.Invert(m.getWorldMatrix()));
  return glass.map((g) => {
    const half = Vector3.TransformNormal(new Vector3(g.half[0], g.half[1], g.half[2]), to);
    return { ...g, at: Vector3.TransformCoordinates(new Vector3(g.at[0], g.at[1], g.at[2]), to).asArray(), half: half.asArray().map(Math.abs) };
  });
}
