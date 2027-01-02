import type { Material } from '@babylonjs/core/Materials/material';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { RegisterClass } from '@babylonjs/core/Misc/typeStore';
import { materialSurfaceOf, type SurfaceTypeId, type Vec3 } from '@tiletrigger/shared';
import { BLAST_KINDS, GRAZE_PIVOT, MARK_COLUMNS, MARK_LINES, MARK_MATERIALS, MARK_SURFACES, MARKS_PER_ROW, PLAIN_CELL, UPRIGHT_BOARDS } from './impactMarks.generated.ts';

/**
 * Bullet marks by what a surface is made of (docs/LOOK.md, "Bullet marks"; GPT's artwork, the owner 2027-01-02): plaster
 * breaks white, oak splinters along its grain, painted metal dents bright, brick shows its red. All of them, and the plain
 * hole every other surface keeps, are cells of one picture (content/impact-marks.json), and each mark carries the number
 * of its cell: the marks of a wall, a block or a prop stay one draw, whatever they are on. `?perfoff=surfacemarks`: the
 * plain hole everywhere, tinted, as before (impactVisuals.ts).
 */

/** What a round struck, as its mark needs it. */
export interface MarkHit {
  /** The row of marks (markRow). */
  row: number;
  /** Which way the round flew, in the world. */
  dir: Vec3;
  /** Which way the boards run, in the world (markGrain); absent: level. */
  along?: Vec3;
}

/** Oak's row: its marks lie along the grain. */
const WOOD = MARK_SURFACES.wood!;
/** A cell's half width against the plain hole's (0.05 m): a mark is then as wide as the plain hole, so it still reads across a room. */
export const MARK_SIZE = 2.1;
/** A round flying closer to the face than this (sine of 25°) leaves a graze. */
export const GRAZE = 0.42;
/** On wood a graze lies along the grain too, or is none: the round within 30° of it. */
const WITH_GRAIN = 0.866;
/** Of a row's marks, the straight hits; the rest are grazes. */
const STRAIGHT = 3;

/** The marks for a surface: by its library material where that is known, else its type; null: no marks of its own, the plain hole. */
export function markRow(surface: SurfaceTypeId | null | undefined, material?: string | null): number | null {
  return (material ? MARK_MATERIALS[material] : undefined) ?? (surface ? MARK_SURFACES[surface] : undefined) ?? null;
}

/** The mark on a block the scenario drives, by its library material; null: the plain hole. */
export function blockMark(material: string | null | undefined, dir: Vec3): MarkHit | null {
  const row = markRow(materialSurfaceOf(material), material);
  return row === null ? null : { row, dir, ...(material && UPRIGHT_BOARDS.has(material) ? { along: UP } : {}) };
}

const UP: Vec3 = { x: 0, y: 1, z: 0 };

/**
 * Which way the boards of a box's face run, in the world: as its material's picture lies on it (mapMeshes.ts lays one level
 * along the box and up it, on a floor along the box's x and z); with no material, along the face's longer side, where one is
 * clearly longer.
 */
export function markGrain(box: { min: readonly number[]; max: readonly number[]; yaw?: number }, normal: Vec3, material?: string | null): Vec3 | undefined {
  const yaw = box.yaw ?? 0;
  const axes: Vec3[] = [
    { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) },
    UP,
    { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) },
  ];
  if (material) {
    const upright = UPRIGHT_BOARDS.has(material);
    if (Math.abs(normal.y) > 0.7) return axes[upright ? 2 : 0];
    return upright ? UP : undefined;
  }
  const size = [0, 1, 2].map((k) => box.max[k]! - box.min[k]!);
  const on = [0, 1, 2].filter((k) => Math.abs(axes[k]!.x * normal.x + axes[k]!.y * normal.y + axes[k]!.z * normal.z) < 0.5).sort((a, b) => size[b]! - size[a]!);
  return on.length === 2 && size[on[0]!]! > size[on[1]!]! * 1.3 ? axes[on[0]!] : undefined;
}

/** What a blast leaves on a surface's row of marks (splatDecals.ts): its picture, oak's along the boards; null: the plain scorch. */
export function blastArt(hit: MarkHit | null, normal: Vec3, kind: (typeof BLAST_KINDS)[number]): { cell: number; along?: Vec3 } | null {
  if (!hit) return null;
  const cell = hit.row * BLAST_KINDS.length + BLAST_KINDS.indexOf(kind);
  if (hit.row !== WOOD) return { cell };
  const level = { x: normal.z, y: 0, z: -normal.x };
  return { cell, along: hit.along ?? (Math.hypot(level.x, level.z) > 0.1 ? level : { x: 1, y: 0, z: 0 }) };
}

const flat = new Vector3();
const grain = new Vector3();

/** A direction laid flat on a face (unit `n`), its length 1; false where it stands on the face. */
function lay(v: Vec3, n: Vec3, out: Vector3): boolean {
  const k = v.x * n.x + v.y * n.y + v.z * n.z;
  out.set(v.x - n.x * k, v.y - n.y * k, v.z - n.z * k);
  const l = out.length();
  if (l < 1e-3) return false;
  out.scaleInPlace(1 / l);
  return true;
}

/**
 * Which cell a hit leaves, and which way its picture's right lies on the face (into `out`; `n` the face's normal, and `up`,
 * `hit.dir` and `hit.along`, all in one frame): a graze the way the round went on, oak's along its grain, any other turned
 * at random.
 */
export function pickMark(hit: MarkHit, n: Vec3, up: Vec3, out: Vector3, rnd: () => number = Math.random): number {
  const d = Math.hypot(hit.dir.x, hit.dir.y, hit.dir.z) || 1;
  let graze = Math.abs(hit.dir.x * n.x + hit.dir.y * n.y + hit.dir.z * n.z) / d < GRAZE && lay(hit.dir, n, flat);
  if (hit.row === WOOD) {
    const level = { x: up.y * n.z - up.z * n.y, y: up.z * n.x - up.x * n.z, z: up.x * n.y - up.y * n.x };
    if (!(hit.along && lay(hit.along, n, grain)) && !lay(level, n, grain)) lay({ x: 1, y: 0, z: 0 }, n, grain);
    const k = graze ? Vector3.Dot(flat, grain) : 0;
    graze = Math.abs(k) > WITH_GRAIN;
    out.copyFrom(grain);
    if (graze ? k < 0 : rnd() < 0.5) out.scaleInPlace(-1);
  } else if (graze) {
    out.copyFrom(flat);
  } else {
    // Any direction on the face, turned at random.
    if (!lay(Math.abs(n.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }, n, flat)) flat.set(1, 0, 0);
    grain.set(flat.y * n.z - flat.z * n.y, flat.z * n.x - flat.x * n.z, flat.x * n.y - flat.y * n.x);
    const a = rnd() * Math.PI * 2;
    out.set(flat.x * Math.cos(a) + grain.x * Math.sin(a), flat.y * Math.cos(a) + grain.y * Math.sin(a), flat.z * Math.cos(a) + grain.z * Math.sin(a));
  }
  return hit.row * MARKS_PER_ROW + (graze ? STRAIGHT + Math.floor(rnd() * (MARKS_PER_ROW - STRAIGHT)) : Math.floor(rnd() * STRAIGHT));
}

/** How far a cell's contact is left of its middle, of the cell's half width. */
export const markPivot = (cell: number): number => (cell < PLAIN_CELL && cell % MARKS_PER_ROW >= STRAIGHT ? GRAZE_PIVOT : 0);

/** Each mark's cell, for the marks' material alone. */
export const MARK_CELL = 'markCell';

/** The marks' material draws each instance's own cell of its picture. */
export class MarkSheetPlugin extends MaterialPluginBase {
  constructor(material: Material) {
    super(material, 'MarkSheet', 196, { MARKSHEET: false });
    this._enable(true);
  }

  override getClassName(): string {
    return 'MarkSheetPlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL || shaderLanguage === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines['MARKSHEET'] = true;
  }

  override getAttributes(attributes: string[]): void {
    attributes.push(MARK_CELL);
  }

  override getCustomCode(shaderType: string, shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL): { [pointName: string]: string } | null {
    const grid = `${MARK_COLUMNS}.0, ${MARK_LINES}.0`;
    const wgsl = shaderLanguage === ShaderLanguage.WGSL;
    // (A texel's width inside its cell, so that the marks beside it stay out.)
    if (shaderType === 'vertex') {
      return wgsl
        ? {
            CUSTOM_VERTEX_DEFINITIONS: `attribute ${MARK_CELL}: f32;\nvarying vMarkUV: vec2f;\n`,
            CUSTOM_VERTEX_MAIN_END: `{\n  let markAt = floor(vertexInputs.${MARK_CELL} + 0.5);\n  let markRow = floor(markAt / ${MARK_COLUMNS}.0);\n  vertexOutputs.vMarkUV = (vec2f(markAt - markRow * ${MARK_COLUMNS}.0, markRow) + vec2f(0.0078125) + vertexInputs.uv * 0.984375) / vec2f(${grid});\n}\n`,
          }
        : {
            CUSTOM_VERTEX_DEFINITIONS: `attribute float ${MARK_CELL};\nvarying vec2 vMarkUV;\n`,
            CUSTOM_VERTEX_MAIN_END: `{\n  float markAt = floor(${MARK_CELL} + 0.5);\n  float markRow = floor(markAt / ${MARK_COLUMNS}.0);\n  vMarkUV = (vec2(markAt - markRow * ${MARK_COLUMNS}.0, markRow) + vec2(0.0078125) + uv * 0.984375) / vec2(${grid});\n}\n`,
          };
    }
    if (shaderType !== 'fragment') return null;
    return wgsl
      ? {
          CUSTOM_FRAGMENT_DEFINITIONS: 'varying vMarkUV: vec2f;\n',
          '!baseColor=TEXRD\\(diffuseSampler,diffuseSamplerSampler,fragmentInputs\\.vDiffuseUV\\+uvOffset\\);': 'baseColor=textureSample(diffuseSampler,diffuseSamplerSampler,fragmentInputs.vMarkUV);',
        }
      : {
          CUSTOM_FRAGMENT_DEFINITIONS: 'varying vec2 vMarkUV;\n',
          '!baseColor=TEXRD\\(diffuseSampler,vDiffuseUV\\+uvOffset\\);': 'baseColor=texture2D(diffuseSampler,vMarkUV);',
        };
  }
}
RegisterClass('BABYLON.MarkSheetPlugin', MarkSheetPlugin);
