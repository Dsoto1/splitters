import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { WEAPON_ATTACHMENTS } from '@tiletrigger/shared/attachments';
import { ownPart } from './attachments.ts';

/** A gun's own magazine, free to come out of it (RELOAD-FEEL): the triangles of its model that are the magazine alone. */
export interface LooseMagazine {
  /** Its middle, in the gun's model space. */
  at: [number, number, number];
  /** Draw it `down` (model m) out of its seat; 0: home, drawn with the gun as ever (no draw of its own). */
  move(down: number): void;
}

const made = new WeakMap<TransformNode, LooseMagazine>();

/** The magazine freed on this gun (freeMagazine), if its model has one that comes away cleanly. */
export const magazineOf = (gun: TransformNode | null | undefined): LooseMagazine | undefined => (gun ? made.get(gun) : undefined);

/**
 * Free the magazine of `gun` (your own first-person copy of weapon `id`, after its attachments are on: an extended
 * magazine is drawn longer first). Which part of the model is the magazine is measured with the attachments
 * (gun-top.mjs magazineCut: under `y`, between z `from` and `to`); a gun without that measure keeps its model whole.
 * At rest the gun is drawn as before, in one go: its triangles are put in the order gun, magazine, and only while the
 * magazine is out are the two drawn apart, from the same points.
 */
export function freeMagazine(gun: TransformNode, id: string): void {
  const s = WEAPON_ATTACHMENTS[id]?.magazine?.stretch;
  if (!s) return;
  gun.computeWorldMatrix(true);
  const toGun = gun.getWorldMatrix().clone().invert();
  const p = new Vector3();
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  const parts: { gun: SubMesh; rest: number; whole: number }[] = [];
  let holder: TransformNode | null = null;
  for (const m of gun.getChildMeshes(false)) {
    if (!(m instanceof Mesh) || !m.getTotalVertices() || !ownPart(m, gun) || m.subMeshes?.length !== 1) continue;
    const pos = m.getVerticesData(VertexBuffer.PositionKind);
    const idx = m.getIndices();
    if (!pos || !idx) continue;
    m.computeWorldMatrix(true);
    const toModel = m.getWorldMatrix().multiply(toGun);
    const mag = new Uint8Array(pos.length / 3);
    for (let i = 0; i < mag.length; i++) {
      Vector3.TransformCoordinatesFromFloatsToRef(pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!, toModel, p);
      if (p.z < s.from || p.z > s.to || p.y >= s.y) continue;
      mag[i] = 1;
      min.minimizeInPlace(p);
      max.maximizeInPlace(p);
    }
    const body: number[] = [];
    const loose: number[] = [];
    for (let t = 0; t + 2 < idx.length; t += 3) (mag[idx[t]!] && mag[idx[t + 1]!] && mag[idx[t + 2]!] ? loose : body).push(idx[t]!, idx[t + 1]!, idx[t + 2]!);
    if (!loose.length || !body.length) continue;
    // The gun's own copy of the triangles (other copies of the model share theirs).
    m.makeGeometryUnique();
    m.setIndices(body.concat(loose));
    if (!holder) {
      holder = new TransformNode(`magazine_${id}`, gun.getScene());
      holder.parent = gun;
      holder.setEnabled(false);
    }
    const out = m.clone(`${m.name}_magazine`, null, true);
    out.parent = holder;
    // (Where it stood on the gun: the holder is the gun's own frame.)
    toModel.decompose(out.scaling, (out.rotationQuaternion ??= m.absoluteRotationQuaternion.clone()), out.position);
    out.renderingGroupId = m.renderingGroupId;
    out.isPickable = false;
    out.subMeshes = [];
    new SubMesh(0, 0, m.getTotalVertices(), body.length, loose.length, out);
    parts.push({ gun: m.subMeshes[0]!, rest: body.length, whole: body.length + loose.length });
  }
  if (!holder) return;
  const node = holder;
  made.set(gun, {
    at: [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2],
    move: (down) => {
      const away = down > 0;
      if (node.isEnabled(false) !== away) {
        node.setEnabled(away);
        for (const x of parts) x.gun.indexCount = away ? x.rest : x.whole;
      }
      if (away) node.position.y = -down;
    },
  });
}
