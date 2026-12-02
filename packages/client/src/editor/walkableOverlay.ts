import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import type { PrebuiltNav } from '@tiletrigger/shared/match';

/**
 * View → Walkable (MapMaker phase 0): where players and bots can walk, from the navmesh the map's checks already build
 * (mapChecks.ts `prebuilt`, the one Test plays; shared nav/walkable.ts): the main area in green, ground cut off from it
 * (no way there from the spawns, or no way back) in orange. MapMaker only; redrawn when the checks bring a new navmesh.
 * Steady colours, no animation (docs/LOOK.md, "Reduce flashing").
 */
export class WalkableOverlay {
  private mesh: Mesh | null = null;
  private shownFor: PrebuiltNav | null = null;
  private timer: number | undefined;
  on = false;
  /** What the last drawing found (polygons in and out of the main area), for the toast. */
  counts: { main: number; cut: number } | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly prebuilt: () => PrebuiltNav | null,
    private readonly drawn: (counts: { main: number; cut: number } | null) => void,
  ) {}

  setOn(on: boolean): void {
    this.on = on;
    clearInterval(this.timer);
    this.timer = undefined;
    if (!on) {
      this.clear();
      return;
    }
    void this.refresh();
    // The checks run a moment after each edit: pick up their new navmesh.
    this.timer = window.setInterval(() => void this.refresh(), 1000);
  }

  private clear(): void {
    this.mesh?.dispose();
    this.mesh = null;
    this.shownFor = null;
    this.counts = null;
  }

  private busy = false;

  private async refresh(): Promise<void> {
    const p = this.prebuilt();
    if (!this.on || this.busy || p === this.shownFor) return;
    this.busy = true;
    try {
      if (!p) {
        this.clear();
        this.drawn(null);
        return;
      }
      const { initNavigation, NavWorld, walkableAreas } = await import('@tiletrigger/shared/match');
      await initNavigation();
      const nav = NavWorld.import(p.nav);
      const w = walkableAreas(nav);
      nav.destroy();
      if (!this.on) return;
      this.clear();
      this.shownFor = p;
      this.counts = w.polys;
      const n = w.main.length;
      const positions = new Float32Array(n * 9);
      const colors = new Float32Array(n * 12);
      const indices = new Uint32Array(n * 3);
      for (let t = 0; t < n; t++) {
        for (let k = 0; k < 9; k++) positions[t * 9 + k] = w.positions[t * 9 + k]! + (k % 3 === 1 ? 0.06 : 0);
        const [r, g, b] = w.main[t] ? [0.24, 0.88, 0.54] : [1, 0.55, 0.12];
        for (let v = 0; v < 3; v++) colors.set([r, g, b, 1], (t * 3 + v) * 4);
        indices.set([t * 3, t * 3 + 1, t * 3 + 2], t * 3);
      }
      const mesh = new Mesh('edWalkable', this.scene);
      const vd = new VertexData();
      vd.positions = positions;
      vd.colors = colors;
      vd.indices = indices;
      vd.applyToMesh(mesh);
      const mat = new StandardMaterial('edWalkableMat', this.scene);
      // Unlit, the vertex colours as they are.
      mat.diffuseColor = Color3.White();
      mat.emissiveColor = Color3.Black();
      mat.specularColor = Color3.Black();
      mat.disableLighting = true;
      mat.backFaceCulling = false;
      mat.alpha = 0.42;
      mesh.material = mat;
      mesh.hasVertexAlpha = false;
      mesh.isPickable = false;
      this.mesh = mesh;
      this.drawn(w.polys);
    } catch {
      this.drawn(null);
    } finally {
      this.busy = false;
    }
  }
}
