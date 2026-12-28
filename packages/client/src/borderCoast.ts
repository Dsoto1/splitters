import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { Material } from '@babylonjs/core/Materials/material';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { RegisterClass } from '@babylonjs/core/Misc/typeStore';
import { COAST_BEACH, COAST_DEPTH, borderNoise, coastHeight, coastHeightAt, type BorderEdge, type BorderStyle, type CoastSide, type MapDocument, type TerrainData } from '@tiletrigger/shared';
import type { MapStyler } from './mapMeshes.ts';
import { cloudReady } from './game/cloudShadows.ts';
import { loadGraphicsQuality } from './game/graphicsSettings.ts';
import { perfOn } from './game/perfSwitches.ts';

/**
 * The "coast" border side drawn (map format v32; the layout: shared map/borderCoast.ts): one mesh of land past each
 * coast side (the ground at the line carried on outwards: sand along the shore, low headlands and dunes where cliffs
 * met the line, grass inland, rock where it is steep) in vertex colours over the sand texture, and the sea carrying
 * on past its shore. The forest it gets inland is BorderVisuals' own forest, laid along the inland stretches of the
 * line on the coast's ground (`forest`, `ground`). Scenery only: nothing here collides.
 */
export interface CoastMade {
  meshes: Mesh[];
  materials: StandardMaterial[];
  /** Stretches of the line for the forest, with the styles to treat its two ends as (round a corner, or the shore). */
  forest: { edge: BorderEdge; ends: [BorderStyle, BorderStyle] }[];
  /** The ground past the line where the coast's land is (the forest stands on it), else `fallback`. */
  ground: (x: number, z: number) => number;
}

/**
 * The sea past the border reflects the sky, as the map's own water does (game/waterVisuals.ts: the same picture along the
 * same ray, the same strength against the angle one looks at it). Without it a map's sea, seen flat, was a pale sheet with a
 * hard edge beside a dark ocean (SEA-MEETS-SEA). Medium and High: on Low neither reflects.
 */
class SeaSkyPlugin extends MaterialPluginBase {
  private readonly deep: Color3;
  private readonly thin: Color3;

  /** `water`: the colour of the map's own water it meets. */
  constructor(material: Material, water: Color3 = WATER) {
    super(material, 'SeaSky', 310, { SEASKY: false });
    this.deep = water.scale(0.22).add(new Color3(0, 0.02, 0.05));
    this.thin = Color3.Lerp(water, new Color3(0.75, 0.9, 0.92), 0.25);
    this._enable(true);
  }

  override getClassName(): string {
    return 'SeaSkyPlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL || shaderLanguage === ShaderLanguage.WGSL;
  }

  /** The backdrop's sky picture of the moment (it is made anew with the backdrop). */
  private sky(): BaseTexture | null {
    const m = this._material.getScene().getMaterialByName('backdrop_skyMat') as StandardMaterial | null;
    return m?.reflectionTexture ?? null;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines['SEASKY'] = !!this.sky();
  }

  override isReadyForSubMesh(): boolean {
    return this.sky()?.isReady() ?? true;
  }

  override getSamplers(samplers: string[]): void {
    samplers.push('seaSkySampler');
  }

  override getActiveTextures(active: BaseTexture[]): void {
    const sky = this.sky();
    if (sky) active.push(sky);
  }

  override hasTexture(texture: BaseTexture): boolean {
    return texture === this.sky();
  }

  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
    return { ubo: [{ name: 'seaSky', size: 4, type: 'vec4' }, { name: 'seaBody', size: 4, type: 'vec4' }, { name: 'seaThin', size: 4, type: 'vec4' }], fragment: '#ifdef SEASKY\nuniform vec4 seaSky;\nuniform vec4 seaBody;\nuniform vec4 seaThin;\n#endif\n' };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const sky = this.sky();
    if (!sky) return;
    ubo.updateFloat4('seaSky', sky.level, SEA_SHINE, SEA_ALIKE[0], SEA_ALIKE[1]);
    // How light it is, as the map's water has it (WaterVisuals.bind).
    const scene = this._material.getScene();
    const sun = scene.getLightByName('sun') as DirectionalLight | null;
    const down = sun ? Math.max(0, -sun.direction.y / (sun.direction.length() || 1)) : 0.89;
    const light = Math.min(1.4, (scene.getLightByName('hemi')?.intensity ?? 0.8) * 0.75 + (sun?.intensity ?? 0.6) * 0.35 * down);
    ubo.updateFloat4('seaBody', this.deep.r, this.deep.g, this.deep.b, light);
    ubo.updateFloat4('seaThin', this.thin.r, this.thin.g, this.thin.b, 0);
    ubo.setTexture('seaSkySampler', sky);
  }

  override getCustomCode(shaderType: string, shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL): { [pointName: string]: string } | null {
    if (shaderType !== 'fragment') return null;
    const wgsl = shaderLanguage === ShaderLanguage.WGSL;
    const v2 = wgsl ? 'vec2f' : 'vec2';
    const let3 = wgsl ? 'let' : 'vec3';
    const let1 = wgsl ? 'let' : 'float';
    const eye = wgsl ? 'scene.vEyePosition.xyz' : 'vEyePosition.xyz';
    const at = wgsl ? 'fragmentInputs.vPositionW' : 'vPositionW';
    const own = wgsl ? 'uniforms.seaSky' : 'seaSky';
    const body = wgsl ? 'uniforms.seaBody' : 'seaBody';
    const v3 = wgsl ? 'vec3f' : 'vec3';
    const uv = `${v2}(atan${wgsl ? '2' : ''}(-seaUp.z, -seaUp.x) / ${(2 * Math.PI).toFixed(6)} + 0.5, acos(clamp(seaUp.y, -1.0, 1.0)) / ${Math.PI.toFixed(6)})`;
    const read = wgsl ? `textureSample(seaSkySampler, seaSkySamplerSampler, ${uv})` : `texture2D(seaSkySampler, ${uv})`;
    // (The sea lies flat: the ray back off it is the ray to the eye turned round, but for its height. From below: nothing.)
    // (Halfway to the water's shallow colour at the most: there one sees the sand through that water, never through this.)
    const lines = `#ifdef SEASKY
${wgsl ? 'var seaRaw: vec3f' : 'vec3 seaRaw'} = ${body}.rgb;
#ifdef VERTEXCOLOR
seaRaw = mix(seaRaw, ${wgsl ? 'uniforms.seaThin' : 'seaThin'}.rgb, clamp((${wgsl ? 'fragmentInputs.' : ''}vColor.r - ${SEA_DEEP.r.toFixed(4)}) / ${(SEA_SHALLOW.r - SEA_DEEP.r).toFixed(4)}, 0.0, 1.0) * 0.5);
#endif
${let3} seaV = normalize(${eye} - ${at});
${let1} seaF = (0.02 + 0.98 * pow(1.0 - clamp(seaV.y + ${SEA_WAVES.toFixed(3)}, 0.0, 1.0), 5.0)) * ${own}.y * step(0.0, seaV.y);
${let3} seaUp = normalize(${v3}(seaV.x, seaV.y + ${(2 * SEA_WAVES).toFixed(3)}, seaV.z));
${let3} seaR = ${read}.rgb * ${own}.x;
color = ${wgsl ? 'vec4f' : 'vec4'}(mix(color.rgb - finalSpecular, seaR, seaF) + finalSpecular, color.a);
// (The sun's glitter on top, as the engine lit it.)
seaRaw = mix(seaRaw * ${body}.w, seaR, seaF) + finalSpecular;
#endif
`;
    // The map's own water has its own colour and light and finishes them itself (waterVisuals.ts `aces`, and on High as they
    // are), lighter than the engine does: so does this near it, passing into the engine's far out, where it meets the sky.
    const varOf = (kind: string) => (wgsl ? 'var' : kind);
    const fog = wgsl ? 'uniforms.vFogColor' : 'vFogColor';
    // (Haze close by as the map's water has it, through its finish, or that water's far edge shows as a line; further out as
    // the engine shows it on everything else: through the water's finish it lay there as a band brighter than the sky.)
    const haze = wgsl ? `applyImageProcessing(vec4f(toLinearSpaceVec3(${fog}), 1.0)).rgb` : `applyImageProcessing(vec4(toLinearSpace(${fog}), 1.0)).rgb`;
    const fin = (v: string) => `${v} = ${v} * 1.15;
${v} = clamp((${v} * (2.51 * ${v} + 0.03)) / (${v} * (2.43 * ${v} + 0.59) + 0.14), ${v3}(0.0), ${v3}(1.0));`;
    const finish = `#ifdef SEASKY
${varOf('vec3')} seaC = seaRaw;
${let1} seaFar = distance(${eye}, ${at});
${varOf('float')} seaClear = 1.0;
#ifdef FOG
seaClear = CalcFogFactor();
#endif
#ifndef IMAGEPROCESSINGPOSTPROCESS
${varOf('vec3')} seaNear = mix(${fog}, seaRaw, seaClear);
${fin('seaNear')}
${fin('seaC')}
#if defined(FOG) && defined(IMAGEPROCESSING)
seaC = mix(${haze}, seaC, seaClear);
#endif
seaC = mix(seaNear, seaC, smoothstep(${SEA_HAZED[0].toFixed(1)}, ${SEA_HAZED[1].toFixed(1)}, seaFar));
#else
seaC = mix(${fog}, seaC, seaClear);
#endif
color = ${wgsl ? 'vec4f' : 'vec4'}(mix(seaC, color.rgb, smoothstep(${own}.z, ${own}.w, seaFar)), color.a);
#endif
`;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: wgsl ? '#ifdef SEASKY\nvar seaSkySamplerSampler: sampler;\nvar seaSkySampler: texture_2d<f32>;\n#endif\n' : '#ifdef SEASKY\nuniform sampler2D seaSkySampler;\n#endif\n',
      CUSTOM_FRAGMENT_BEFORE_FOG: lines,
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: finish,
    };
  }
}

RegisterClass('BABYLON.SeaSkyPlugin', SeaSkyPlugin);

/** How much of the sky the sea reflects where one looks along it (waterVisuals.ts SURFACE.water.reflect). */
const SEA_SHINE = 0.85;
/**
 * How far the waves one sees lean towards the eye (the slope, rise over run). A sea seen along its face shows the near
 * sides of its waves: they mirror the sky from higher up, and less of it. A dead flat one mirrored the bright strip at the
 * horizon whole, a white sheet right before dark hills. (It knows the sky only: hills and trees behind it are not in it.)
 */
const SEA_WAVES = 0.1;
/** The sea outside's own colours, far from the land and along it. */
const SEA_DEEP = Color3.FromHexString('#1f4f6b');
const SEA_SHALLOW = Color3.FromHexString('#3f8a9c');
/** The map's own water where its maker gave it no colour (scenarioVisuals.ts LIQUID_LOOKS.water); deep and shallow as waterVisuals.ts makes them of it. */
const WATER = Color3.FromHexString('#3f8fb0');
/** How far from the eye (m) the sea is finished like the map's water, and from where on like everything else. */
const SEA_ALIKE = [200, 900] as const;
/** And how far (m) its haze goes through that finish too, and from where on it is the engine's own. */
const SEA_HAZED = [150, 500] as const;

/** Whether the sea outside is drawn to match the map's own water: Medium and High (`?perfoff=seasky`: as before). */
export const matched = (): boolean => loadGraphicsQuality() !== 'low' && perfOn('seasky');

type Water = Extract<MapDocument['entities'][number], { kind: 'water' }>;
/** The map's own waters that carry on past the line into the sea outside (at `level`). */
const watersAt = (level: number, entities: MapDocument['entities']): Water[] =>
  entities.filter((w): w is Water => w.kind === 'water' && w.liquid === 'water' && Math.abs(w.position[1] + w.size[1] - 0.05 - level) <= 0.01);

/** The colour of the sea outside: that of the map's own water it meets (the widest, if several do), or water's usual one. */
export function seaColour(levels: readonly number[], entities: MapDocument['entities']): Color3 {
  const [w] = levels.flatMap((level) => watersAt(level, entities)).sort((a, b) => b.size[0] * b.size[2] - a.size[0] * a.size[2]);
  return w?.tint ? Color3.FromHexString(w.tint) : WATER;
}

/** Let a sea past the border (at `levels`, side by side) reflect the sky and take the map's water's colour (right after its material is made). */
export function seaReflectsSky(material: StandardMaterial, levels: readonly number[], entities: MapDocument['entities']): void {
  if (matched()) new SeaSkyPlugin(material, seaColour(levels, entities));
}

/** How far under the map's own water the sea outside goes on (m): deep enough to be no shore to it. */
const UNDER = 3;

/**
 * The sea outside (triangles, `y` up, all at `level`) and the map's own water that carries on past the line into it: the two
 * lay 2 cm apart there, so on High the map's water took the other for a shore and foamed all over, and from above the two
 * showed through each other in patches. So the sea is cut along that water's sides: outside them as high as its surface,
 * beneath it well down. On High only (1 to 2 % a picture there): on Medium that water has no scene depth to take for a
 * shore, and the cut costs 3 to 14 % a picture along Iron Coast's line, for that water is then drawn where the sea hid it.
 * (It hides it by a rounding error over triangles kilometres long: a graphics card without it draws both alike.)
 */
export function seaAroundWater(sea: { p: number[]; c: number[]; i: number[] }, level: number, entities: MapDocument['entities']): void {
  if (!matched() || loadGraphicsQuality() !== 'high') return;
  for (const w of watersAt(level, entities)) {
    const [x, , z] = w.position;
    const [hx, hz] = [w.size[0] / 2, w.size[2] / 2];
    const surface = w.position[1] + w.size[1] - 0.03;
    const p: number[] = [];
    const c: number[] = [];
    const out: number[] = [];
    // A corner: x, z, height, colour.
    type Corner = number[];
    const put = (piece: Corner[], y: number | null) => {
      const base = p.length / 3;
      for (const q of piece) {
        p.push(q[0]!, y ?? q[2]!, q[1]!);
        c.push(q[3]!, q[4]!, q[5]!, 1);
      }
      for (let k = 1; k < piece.length - 1; k++) out.push(base, base + k, base + k + 1);
    };
    for (let k = 0; k < sea.i.length; k += 3) {
      let inside: Corner[] = [0, 1, 2].map((n) => {
        const v = sea.i[k + n]!;
        return [sea.p[v * 3]!, sea.p[v * 3 + 2]!, sea.p[v * 3 + 1]!, sea.c[v * 4]!, sea.c[v * 4 + 1]!, sea.c[v * 4 + 2]!];
      });
      // (Under another of the map's waters already: left there.)
      if (inside.some((q) => q[2]! < level - 1)) {
        put(inside, null);
        continue;
      }
      // Past each side of the water in turn: what lies outside it is done, the rest is looked at against the next.
      for (const [axis, way, at] of [[0, 1, x + hx], [0, -1, hx - x], [1, 1, z + hz], [1, -1, hz - z]] as const) {
        const past = (q: Corner) => q[axis]! * way - at;
        const keep: Corner[] = [];
        const cut: Corner[] = [];
        inside.forEach((q, n) => {
          const r = inside[(n + 1) % inside.length]!;
          const [a, b] = [past(q), past(r)];
          if (a <= 0) keep.push(q);
          if (a >= 0) cut.push(q);
          if ((a < 0 && b > 0) || (a > 0 && b < 0)) {
            const m = q.map((v, s) => v + (r[s]! - v) * (a / (a - b)));
            keep.push(m);
            cut.push(m);
          }
        });
        if (cut.length > 2 && cut.some((q) => past(q) > 1e-6)) put(cut, surface);
        inside = keep.length > 2 && keep.some((q) => past(q) < -1e-6) ? keep : [];
        if (!inside.length) break;
      }
      // (Deep all over: a shallow's light colour would show up through the water.)
      if (inside.length) put(inside.map((q) => [q[0]!, q[1]!, q[2]!, SEA_DEEP.r, SEA_DEEP.g, SEA_DEEP.b]), level - UNDER);
    }
    [sea.p, sea.c, sea.i] = [p, c, out];
  }
}

/** Rows out from the line (m): close together near it, where the shapes change most. The first is the map's own edge. */
const ROWS = [0, 1, 2.5, 4.5, 7, 10, 14, 19, 25, 32, 40, 49, 59, 70, 82, 95, 108, COAST_DEPTH];
/** Metres between columns along the line, about. */
const STEP = 2.5;

/** A place along the line: whether a column of the land goes out from it, or it is only a point of the map's edge. */
interface Place {
  u: number;
  out: boolean;
}

/**
 * Where the land starts along a side: at every point of the terrain's own edge, where the map's ground bends too
 * (between other points it would stand over the edge in places, and the sky show underneath), a column going out from
 * one about every STEP m. Past the side's two ends (and without terrain), a column every STEP m.
 */
function places(c: CoastSide, terrain: TerrainData | null): Place[] {
  const e = c.edge;
  const even = (from: number, to: number): Place[] => {
    const n = Math.max(1, Math.ceil((to - from) / STEP));
    return Array.from({ length: n }, (_, i) => ({ u: from + ((to - from) * i) / n, out: true }));
  };
  const along: Place[] = [];
  if (terrain) {
    const axis = e.out[0] === 0 ? 0 : 1;
    const from = e.a[axis];
    const way = Math.sign(e.b[axis] - from);
    const every = Math.max(1, Math.round(STEP / terrain.spacing));
    const points = axis === 0 ? terrain.cols : terrain.rows;
    for (let i = 0; i < points; i++) {
      const u = (terrain.origin[axis] + i * terrain.spacing - from) * way;
      if (u > 0.01 && u < e.length - 0.01) along.push({ u, out: i % every === 0 });
    }
    along.sort((p, q) => p.u - q.u);
    along.unshift({ u: 0, out: true });
  } else along.push(...even(0, e.length));
  return [...even(c.u0, 0), ...along, ...even(e.length, c.u1), { u: c.u1, out: true }];
}

export function buildCoast(scene: Scene, styler: MapStyler, sides: readonly CoastSide[], opts: { snowy: boolean; entities: MapDocument['entities']; terrain: TerrainData | null; ground: (x: number, z: number) => number; neighbours: (e: BorderEdge) => [BorderStyle, BorderStyle] }): CoastMade {
  const land = { p: [] as number[], c: [] as number[], uv: [] as number[], i: [] as number[] };
  const seas = { p: [] as number[], c: [] as number[], i: [] as number[] };
  const scale = styler.groundScale('sand');
  const dry = Color3.FromHexString(opts.snowy ? '#c4c8cc' : '#e2cc96');
  const wet = Color3.FromHexString(opts.snowy ? '#7d8288' : '#a08a5e');
  const grass = Color3.FromHexString(opts.snowy ? '#e8ecf0' : '#7f9a52');
  const scrub = Color3.FromHexString(opts.snowy ? '#d6dbe0' : '#b8b27a');
  const rock = Color3.FromHexString(opts.snowy ? '#8a929c' : '#8d8a84');
  const [deep, shallow] = [SEA_DEEP, SEA_SHALLOW];
  const forest: CoastMade['forest'] = [];
  for (const c of sides) {
    const e = c.edge;
    const dir: [number, number] = [(e.b[0] - e.a[0]) / e.length, (e.b[1] - e.a[1]) / e.length];
    const at = (u: number, v: number): [number, number] => [e.a[0] + dir[0] * u + e.out[0] * v, e.a[1] + dir[1] * u + e.out[1] * v];
    // ---- the land
    const line = places(c, opts.terrain);
    const us = line.filter((p) => p.out).map((p) => p.u);
    const cols = us.length;
    const ys: number[] = [];
    const base = land.p.length / 3;
    /** The map's edge at `u`, a hair under it as the rest of the land outside starts (backdrop.ts). */
    const edgeAt = (u: number) => opts.ground(...at(u, 0)) - 0.02;
    const vert = (u: number, v: number, y: number) => {
      const [x, z] = at(u, v);
      land.p.push(x, y, z);
      land.uv.push(x / scale, z / scale);
    };
    for (const u of us) {
      for (const v of ROWS) {
        const y = v === 0 ? edgeAt(u) : coastHeight(c, u, v);
        vert(u, v, y);
        ys.push(y);
      }
    }
    const R = ROWS.length;
    for (let i = 0; i < cols; i++) {
      for (let r = 0; r < R; r++) {
        const y = ys[i * R + r]!;
        // Steepness: the largest rise to a neighbour over the distance to it.
        let slope = 0;
        if (i > 0) slope = Math.max(slope, Math.abs(y - ys[(i - 1) * R + r]!) / (us[i]! - us[i - 1]!));
        if (i < cols - 1) slope = Math.max(slope, Math.abs(y - ys[(i + 1) * R + r]!) / (us[i + 1]! - us[i]!));
        if (r > 0) slope = Math.max(slope, Math.abs(y - ys[i * R + r - 1]!) / (ROWS[r]! - ROWS[r - 1]!));
        if (r < R - 1) slope = Math.max(slope, Math.abs(y - ys[i * R + r + 1]!) / (ROWS[r + 1]! - ROWS[r]!));
        const over = y - c.sea;
        const j = borderNoise(c.seed, i * 37 + r);
        let col: Color3;
        if (over < 0.5) col = wet;
        else if (over < COAST_BEACH + 0.6) col = Color3.Lerp(wet, dry, Math.min(1, (over - 0.5) / 0.8));
        else if (over < COAST_BEACH + 3.5) col = Color3.Lerp(dry, scrub, Math.min(1, (over - COAST_BEACH - 0.6) / 2.9) * (0.6 + 0.4 * j));
        else col = Color3.Lerp(scrub, grass, Math.min(1, (over - COAST_BEACH - 3.5) / 3) * (0.75 + 0.25 * j));
        if (slope > 0.75) col = Color3.Lerp(col, rock, Math.min(1, (slope - 0.75) / 0.5));
        land.c.push(col.r, col.g, col.b, 1);
      }
    }
    // The edge's points between two columns: a fan from the first row out, to the nearer column.
    const joined = new Set<number>();
    let col = -1;
    let between: number[] = [];
    for (const p of line) {
      if (!p.out) {
        between.push(p.u);
        continue;
      }
      if (between.length) {
        const [a, b] = [base + col * R, base + (col + 1) * R];
        const mid = (us[col]! + p.u) / 2;
        let last = a;
        let turned = false;
        for (const u of between) {
          const k = (u - us[col]!) / (p.u - us[col]!);
          const i = land.p.length / 3;
          vert(u, 0, edgeAt(u));
          for (let n = 0; n < 4; n++) land.c.push(land.c[a * 4 + n]! * (1 - k) + land.c[b * 4 + n]! * k);
          if (u > mid && !turned) {
            land.i.push(last, b + 1, a + 1);
            turned = true;
          }
          land.i.push(last, i, (turned ? b : a) + 1);
          last = i;
        }
        if (!turned) land.i.push(last, b + 1, a + 1);
        land.i.push(last, b, b + 1);
        between = [];
        joined.add(col);
      }
      col++;
    }
    for (let i = 0; i < cols - 1; i++) {
      for (let r = joined.has(i) ? 1 : 0; r < R - 1; r++) {
        const a = base + i * R + r;
        const b = base + (i + 1) * R + r;
        land.i.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    // ---- the sea past each shore: deep away from the land, shallow along the shoreline
    const sea = { p: [] as number[], c: [] as number[], i: [] as number[] };
    for (const [a, b] of c.shore) {
      const atA = a <= 0;
      const atB = b >= e.length;
      // From the far end of the open water to just past where the shore meets higher ground.
      const lo = atA ? c.u0 : a - 10;
      const hi = atB ? c.u1 : b + 10;
      const coastAt = atA ? hi : lo;
      const us = atA && atB ? [lo, hi] : atA ? [lo, Math.max(lo, hi - 45), Math.max(lo, hi - 14), hi] : [lo, Math.min(hi, lo + 14), Math.min(hi, lo + 45), hi];
      const s0 = sea.p.length / 3;
      for (const u of us) {
        const d = Math.abs(u - coastAt);
        const k = atA && atB ? 0.4 : Math.min(1, d / 45);
        for (const [v, far] of [[0.05, 0], [600, 0.6], [2600, 1]] as const) {
          const [x, z] = at(u, v);
          const col = Color3.Lerp(shallow, deep, Math.max(k, far));
          sea.p.push(x, c.sea, z);
          sea.c.push(col.r, col.g, col.b, 1);
        }
      }
      for (let i = 0; i < us.length - 1; i++) {
        for (let r = 0; r < 2; r++) {
          const p = s0 + i * 3 + r;
          const q = s0 + (i + 1) * 3 + r;
          sea.i.push(p, q, p + 1, p + 1, q, q + 1);
        }
      }
    }
    seaAroundWater(sea, c.sea, opts.entities);
    for (const k of sea.i) seas.i.push(k + seas.p.length / 3);
    for (const n of sea.p) seas.p.push(n);
    for (const n of sea.c) seas.c.push(n);
    // ---- the forest's stretches: inland only
    const [prev, next] = opts.neighbours(e);
    for (const [p0, q0] of c.inland) {
      // The forest's far rows reach some 45 m past a free end: kept 40 m back from the shore.
      const p = p0 <= 0 ? p0 : p0 + 40;
      const q = q0 >= e.length ? q0 : q0 - 40;
      if (q - p < 6) continue;
      const a = at(p, 0);
      const b = at(q, 0);
      forest.push({ edge: { side: e.side, style: 'forest', a, b, out: e.out, length: q - p }, ends: [p <= 0 ? prev : 'coast', q >= e.length ? next : 'coast'] });
    }
  }
  const meshes: Mesh[] = [];
  const materials: StandardMaterial[] = [];
  const make = (name: string, g: { p: number[]; c: number[]; i: number[]; uv?: number[] }, mat: StandardMaterial) => {
    if (!g.i.length) return;
    const normals: number[] = [];
    VertexData.ComputeNormals(g.p, g.i, normals);
    // Faces up (the winding depends on which way the edge runs).
    let up = 0;
    for (let k = 1; k < normals.length; k += 3) up += normals[k]!;
    if (up < 0) {
      for (let k = 0; k < g.i.length; k += 3) [g.i[k + 1], g.i[k + 2]] = [g.i[k + 2]!, g.i[k + 1]!];
      normals.length = 0;
      VertexData.ComputeNormals(g.p, g.i, normals);
    }
    const vd = new VertexData();
    vd.positions = g.p;
    vd.indices = g.i;
    vd.colors = g.c;
    vd.normals = normals;
    if (g.uv) vd.uvs = g.uv;
    const m = new Mesh(name, scene);
    vd.applyToMesh(m);
    m.material = mat;
    meshes.push(m);
  };
  const sand = new StandardMaterial('border_coast_land', scene);
  sand.diffuseTexture = styler.groundMaterial('sand').diffuseTexture;
  sand.specularColor = new Color3(0.06, 0.06, 0.06);
  sand.backFaceCulling = false;
  cloudReady(sand);
  materials.push(sand);
  make('border_coast', land, sand);
  const water = new StandardMaterial('border_coast_sea', scene);
  water.specularColor = new Color3(0.6, 0.6, 0.6);
  water.specularPower = 96;
  water.backFaceCulling = false;
  cloudReady(water);
  seaReflectsSky(water, sides.map((c) => c.sea), opts.entities);
  materials.push(water);
  make('border_coast_sea', seas, water);
  return { meshes, materials, forest, ground: (x, z) => coastHeightAt(sides, x, z) ?? opts.ground(x, z) };
}
