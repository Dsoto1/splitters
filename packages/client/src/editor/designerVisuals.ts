import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { designGroundSize, type MapDocument } from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';

/** How deep the earth's cut block goes under the ground (m): below the deepest basement level the schema allows to show. */
const EARTH_DEPTH = 12;
const AMBER = new Color4(1, 0.72, 0.2, 1);

/**
 * The designer's scratch ground as a cut block (docs/STRUCTURE_DESIGNER.md section 2): the earth under the grass drawn
 * as four brown sides down to EARTH_DEPTH, and the ground (height 0: the structure's floor, or the foot of its plinth) as
 * a dashed amber line round the block with a label, "ground 0.00 m". Steady drawing, nothing blinks.
 */
export class DesignerVisuals {
  private meshes: Mesh[] = [];
  private line: LinesMesh | null = null;
  private label: HTMLElement | null = null;
  private at = new Vector3(0, 0, 0);
  private size = 0;

  constructor(readonly app: EditorApp) {}

  show(doc: MapDocument): void {
    this.hide();
    const size = designGroundSize(doc);
    if (!size) return;
    this.size = size;
    const scene = this.app.view.scene;
    const mat = new StandardMaterial('designEarth', scene);
    mat.diffuseColor = new Color3(0.36, 0.25, 0.16);
    mat.specularColor = new Color3(0, 0, 0);
    mat.emissiveColor = new Color3(0.08, 0.05, 0.03);
    mat.backFaceCulling = false;
    const h = size / 2;
    const top = -0.15;
    const depth = EARTH_DEPTH + top;
    // The four sides, from the ground's edge down, facing out.
    const sides: [number, number, number][] = [
      [0, -h, 0],
      [h, 0, -Math.PI / 2],
      [0, h, Math.PI],
      [-h, 0, Math.PI / 2],
    ];
    for (const [x, z, yaw] of sides) {
      const p = CreatePlane('designEarthSide', { width: size, height: depth }, scene);
      p.position.set(x, top - depth / 2, z);
      p.rotation.y = yaw;
      p.material = mat;
      p.isPickable = false;
      this.meshes.push(p);
    }
    // The ground: a dashed line round the block at height 0, a little out from its sides.
    const o = h + 0.05;
    const corners = [new Vector3(-o, 0, -o), new Vector3(o, 0, -o), new Vector3(o, 0, o), new Vector3(-o, 0, o)];
    const lines: Vector3[][] = [];
    for (let i = 0; i < 4; i++) {
      const a = corners[i]!;
      const b = corners[(i + 1) % 4]!;
      const len = Vector3.Distance(a, b);
      for (let t = 0; t < len; t += 2) lines.push([Vector3.Lerp(a, b, t / len), Vector3.Lerp(a, b, Math.min(len, t + 1.2) / len)]);
    }
    this.line = CreateLineSystem('designDatum', { lines, colors: lines.map((l) => l.map(() => AMBER)), useVertexAlpha: false }, scene);
    this.line.isPickable = false;
    this.line.renderingGroupId = 1;
    const label = document.createElement('div');
    label.id = 'ed-design-datum';
    label.className = 'ed-design-datum';
    label.textContent = 'ground 0.00 m';
    $editor().append(label);
    this.label = label;
    this.at = new Vector3(-o, 0, -o);
  }

  /** The label follows the view (it sits on the ground line's south-west corner, or the middle of its south side when that corner is off screen). */
  frame(): void {
    if (!this.label) return;
    const t = this.app.doc.terrain;
    const size = t ? designGroundSize(this.app.doc) : 0;
    if (size && size !== this.size) this.show(this.app.doc);
    const s = this.app.view.projectOnView(this.at) ?? this.app.view.projectOnView(new Vector3(0, 0, this.at.z));
    this.label!.hidden = !s;
    if (s) this.label!.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px) translate(4px, -100%)`;
  }

  hide(): void {
    for (const m of this.meshes) {
      m.material?.dispose();
      m.dispose();
    }
    this.meshes = [];
    this.line?.dispose();
    this.line = null;
    this.label?.remove();
    this.label = null;
  }
}

const $editor = (): HTMLElement => document.getElementById('editor')!;
