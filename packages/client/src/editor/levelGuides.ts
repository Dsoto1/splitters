import type { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { stairLinks, stairsArriving, stairsLeaving, tileStairLinks, wallTraces, type MapDocument, type PlanRect, type SetPieceLibrary, type StairLink, type WorldBox } from '@tiletrigger/shared';
import { boxVertexData } from '../mapMeshes.ts';

/** The stairwell a stair from below arrives in (PgUp): cyan, as the selection's pick colour. */
const ARRIVE = '#36e0ff';
/** Its top step. */
const TOP_STEP = '#ffd23f';
/** The opening a stair needs in the floor above (PgDn): amber, as outlines are. */
const ABOVE = '#ffb03b';
/** The level below's walls, traced on this one. */
const TRACE = '#2f6be0';
/** How wide the outlines' strips are (m). */
const STRIP = 0.16;

/**
 * Designing a floor (MapMaker 1d; shared editor/levelGuides.ts): on the level being edited, each stair from below
 * shows where it arrives (its stairwell outlined in cyan, its top step in yellow) over a faint trace of the level
 * below's walls; each stair leaving the level shows the opening it needs in the floor above (amber, under the ceiling,
 * with posts at its corners). Built again only when the map's boxes or the level change; nothing per frame.
 */
export class LevelGuides {
  readonly root: TransformNode;
  private meshes: Mesh[] = [];
  private readonly mats: Record<'arrive' | 'top' | 'above' | 'aboveFill' | 'trace', StandardMaterial>;
  private key: { boxes: readonly WorldBox[]; level: number; doc: MapDocument } | null = null;
  /** The map's stairs, as last worked out (the Build tool's hover card names a stairwell from them). */
  links: StairLink[] = [];

  constructor(private readonly scene: Scene) {
    this.root = new TransformNode('levelGuides', scene);
    const mat = (name: string, hex: string, alpha: number) => {
      const m = new StandardMaterial(name, scene);
      m.diffuseColor = Color3.Black();
      m.emissiveColor = Color3.FromHexString(hex);
      m.specularColor = Color3.Black();
      m.disableLighting = true;
      m.alpha = alpha;
      return m;
    };
    this.mats = { arrive: mat('lgArrive', ARRIVE, 0.95), top: mat('lgTop', TOP_STEP, 0.6), above: mat('lgAbove', ABOVE, 0.95), aboveFill: mat('lgAboveFill', ABOVE, 0.18), trace: mat('lgTrace', TRACE, 0.55) };
  }

  /** The guides for `level` of `doc` (its boxes as drawn: `boxes`). */
  update(doc: MapDocument, level: number, boxes: readonly WorldBox[], library: SetPieceLibrary): void {
    const k = this.key;
    if (k && k.boxes === boxes && k.level === level && k.doc === doc) return;
    this.key = { boxes, level, doc };
    for (const m of this.meshes) m.dispose();
    this.meshes = [];
    const h = doc.classicStructure.levelHeight;
    // (B2b, 1d's (c)) old tiles' stairs too, from their steps as drawn.
    this.links = [...(doc.setPieces?.length ? stairLinks(doc, library) : []), ...tileStairLinks(boxes, h)];
    const arriving = stairsArriving(this.links, level);
    const leaving = stairsLeaving(this.links, level);
    const y = level * h;
    // The level below's walls, traced faintly on this level's floor (the stairwells' flights left out).
    const below = stairsLeaving(this.links, level - 1).map((l) => l.well);
    const traces = wallTraces(boxes, level - 1, h, below).map((r) => flat(r, y + 0.03, 0.03));
    this.add('lgTraces', traces, this.mats.trace, false, false);
    // A stair from below: its stairwell outlined, its top step lit.
    const arrive: WorldBox[] = [];
    const tops: WorldBox[] = [];
    for (const l of arriving) {
      arrive.push(...frame(l.well, y + 0.04, 0.1));
      const [a, b] = [l.top.min, l.top.max];
      tops.push({ min: [a[0] - 0.04, a[1] - 0.02, a[2] - 0.04], max: [b[0] + 0.04, b[1] + 0.06, b[2] + 0.04], kind: 'floor', sourceId: 'levelGuide' } as WorldBox);
    }
    this.add('lgArrive', arrive, this.mats.arrive);
    this.add('lgTop', tops, this.mats.top, true);
    // A stair leaving this level: the opening it needs in the floor above, under that floor, with posts at its corners.
    const above: WorldBox[] = [];
    const fill: WorldBox[] = [];
    for (const l of leaving) {
      const ceil = (level + 1) * h - 0.5;
      above.push(...frame(l.well, ceil - 0.12, 0.1));
      for (const [x, z] of [[l.well.x0, l.well.z0], [l.well.x1, l.well.z0], [l.well.x0, l.well.z1], [l.well.x1, l.well.z1]] as const) {
        const [x0, z0] = [x === l.well.x0 ? x : x - STRIP, z === l.well.z0 ? z : z - STRIP];
        above.push({ min: [x0, y + 0.02, z0], max: [x0 + STRIP, ceil - 0.02, z0 + STRIP], kind: 'floor', sourceId: 'levelGuide' } as WorldBox);
      }
      fill.push(flat(l.well, ceil - 0.06, 0.02));
    }
    this.add('lgAbove', above, this.mats.above);
    this.add('lgAboveFill', fill, this.mats.aboveFill);
  }

  /** The guides hidden (a picture of the map: photo mode) or shown. */
  setEnabled(on: boolean): void {
    this.root.setEnabled(on);
  }

  private add(name: string, boxes: WorldBox[], material: StandardMaterial, edges = false, onTop = true): void {
    if (!boxes.length) return;
    const mesh = new Mesh(name, this.scene);
    boxVertexData(boxes).applyToMesh(mesh);
    mesh.material = material;
    mesh.isPickable = false;
    mesh.parent = this.root;
    // Over everything (a wall of this level in front of a stairwell doesn't hide where the stair comes up); the trace
    // of the walls below stays in the scene's depth, on this level's floor.
    if (onTop) mesh.renderingGroupId = 1;
    if (edges) {
      mesh.enableEdgesRendering();
      mesh.edgesWidth = 3;
      mesh.edgesColor = Color4.FromHexString(`${TOP_STEP}ff`);
    }
    this.meshes.push(mesh);
  }
}

/** A thin flat box over a plan rect, at height y. */
function flat(r: PlanRect, y: number, t: number): WorldBox {
  return { min: [r.x0, y, r.z0], max: [r.x1, y + t, r.z1], kind: 'floor', sourceId: 'levelGuide' } as WorldBox;
}

/** Strips round a plan rect's edge (inside it), at height y. */
function frame(r: PlanRect, y: number, t: number): WorldBox[] {
  const s = STRIP;
  const box = (x0: number, z0: number, x1: number, z1: number) => ({ min: [x0, y, z0], max: [x1, y + t, z1], kind: 'floor', sourceId: 'levelGuide' }) as WorldBox;
  return [box(r.x0, r.z0, r.x1, r.z0 + s), box(r.x0, r.z1 - s, r.x1, r.z1), box(r.x0, r.z0 + s, r.x0 + s, r.z1 - s), box(r.x1 - s, r.z0 + s, r.x1, r.z1 - s)];
}
