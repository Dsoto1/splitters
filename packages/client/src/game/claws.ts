import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { TURNED_CLAWS, TURNED_SIDES, ZOMBIE_LOOKS, turnedOn, type MatchRules } from '@tiletrigger/shared';
import { cloudReady } from './cloudShadows.ts';

/**
 * Has this player turned (Holdout where the fallen turn: shared sim/modes/turned.ts), and risen in a zombie's body? Their
 * weapon is the knife's code; what is drawn are claws.
 */
export const clawed = (rules: MatchRules | null | undefined, team: string | undefined, look: string | undefined): boolean =>
  !!rules && turnedOn(rules) && team === TURNED_SIDES[1].id && !!look && (ZOMBIE_LOOKS as readonly string[]).includes(look);

/** A turned player's claws in their own view: how each lies on the fist (knife model metres: x across, y up, z along the blade), and its length. */
const CLAWS = [
  { x: -0.014, y: 0.004, turn: -0.16, length: 0.103 },
  { x: 0.006, y: 0.014, turn: -0.05, length: 0.118 },
  { x: 0.026, y: 0.016, turn: 0.05, length: 0.113 },
  { x: 0.045, y: 0.01, turn: 0.17, length: 0.098 },
] as const;
const ROOT_Z = -0.078;
/** The shared arms (two views, and arms-only first person) make a bigger fist than a character's own hand: the claws lie this much further out on it. */
const GLOVE_REACH = 0.05;
const THICK = 0.0062;
const STEPS = 7;

/** Four claws curving on from the fingers, as one mesh. */
function makeClaws(scene: Scene, name: string): Mesh {
  const parts = CLAWS.map((c, i) => {
    const path = Array.from({ length: STEPS + 1 }, (_, k) => {
      const t = k / STEPS;
      const along = c.length * t;
      return new Vector3(c.x + Math.sin(c.turn) * along, c.y + 0.008 * Math.sin(t * Math.PI * 0.6) - 0.03 * t * t, ROOT_Z + Math.cos(c.turn) * along);
    });
    return CreateTube(`${name}_${i}`, { path, tessellation: 8, cap: Mesh.CAP_ALL, radiusFunction: (k) => THICK * (1 - (k / STEPS) ** 1.6 * 0.94) }, scene);
  });
  const claws = Mesh.MergeMeshes(parts, true)!;
  claws.name = name;
  const mat = new StandardMaterial(`${name}_mat`, scene);
  mat.diffuseColor = new Color3(0.42, 0.36, 0.27);
  mat.specularColor = new Color3(0.22, 0.2, 0.16);
  mat.specularPower = 40;
  cloudReady(mat);
  claws.material = mat;
  claws.isPickable = false;
  claws.renderingGroupId = 1;
  return claws;
}

/** One view's claws: they lie where its knife is, whose own model isn't drawn while they do (the hand keeps its hold on it). */
export class OwnClaws {
  private claws: Mesh | null = null;
  private on: TransformNode | null = null;

  /** Each frame: the weapon in hand and its model, whether its player has claws, and whether their own body's hand holds it (not the shared arms). */
  update(scene: Scene, weapon: string | undefined, model: TransformNode | undefined, has: boolean, ownHand: boolean): void {
    const knife = has && weapon === TURNED_CLAWS ? (model ?? null) : null;
    if (knife && this.claws) this.claws.position.z = ownHand ? 0 : GLOVE_REACH;
    if (knife === this.on) return;
    if (this.on && !this.on.isDisposed()) for (const m of this.on.getChildMeshes()) if (m !== this.claws) m.isVisible = true;
    this.on = knife;
    if (!knife) {
      if (this.claws) this.claws.parent = null;
      this.claws?.setEnabled(false);
      return;
    }
    for (const m of knife.getChildMeshes()) m.isVisible = false;
    if (!this.claws || this.claws.isDisposed()) this.claws = makeClaws(scene, 'ownClaws');
    this.claws.isVisible = true;
    this.claws.parent = knife;
    this.claws.setEnabled(true);
  }

  dispose(): void {
    this.claws?.dispose(false, true);
    this.claws = this.on = null;
  }
}
