import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { WeaponDefinition } from '@tiletrigger/shared';
import { attachmentsOn } from '@tiletrigger/shared/attachments';
import { GLB, versioned } from '../assetUrl.ts';
import type { FileFetcher } from '../content/fileFetcher.ts';
import { MODEL_BASE, ModelLibrary } from '../content/models.ts';
import { opticOf } from '../game/optics.ts';
import { myOptics } from '../opticPrefs.ts';
import { armoryModel } from './armoryData.ts';
import { picksInUse } from './gunItemLock.ts';
import { facingOf } from './modelThumbs.ts';

/** The longest side of a weapon on show (m): every weapon large, a pistol as big as a rifle. */
export const SHOW_SIZE = 0.95;
/** What is fitted on it, its textures and its shaders are waited for this long (ms) at most before it is shown. */
const READY_MS = 4000;

/** A weapon to look at: its middle is its node's, its longest side SHOW_SIZE. Out of sight until whoever asked for it shows it. */
export interface WeaponOnShow {
  id: string;
  /** What is turned and placed. */
  node: TransformNode;
  /** How tall it stands (m), and which way round it is shown (radians, as in its pictures). */
  tall: number;
  facing: number;
  /** How far it reaches from its middle to its side (m), whichever way it is turned, with what is fitted on it now: of the weapon and its parts, not of light. */
  reach(): number;
  /** Its sight and its attachments as your loadout has them now: done once they are on it, false if one of them can't be had. */
  dress(): Promise<boolean>;
  /** The same of those it came with. */
  dressed: Promise<boolean>;
  free(): void;
}

/** A model made in code, not a file. */
const isMade = (path: string) => path.startsWith('procedural/');
/** The URL a model's file is fetched from (as content/models.ts loads it). */
const urlOf = (path: string) => versioned(`${MODEL_BASE}${path}`);
/** The ways to have a weapon's own model: the sharpest copy, as held, else the one lying about in a match. */
const waysTo = (d: WeaponDefinition): string[] => [...new Set([armoryModel(d), d.view.model])];
/** The models of what your loadout has fitted on it: a scope of our own (content/optics.json `scopeModel`), attachments. */
const partsOf = (d: WeaponDefinition): string[] => {
  const picks = picksInUse(myOptics());
  const scope = opticOf(d, picks[d.id])?.kind.scopeModel;
  return [scope?.held?.high ?? scope?.model, ...Object.values(attachmentsOn(d.id, picks)).flatMap((k) => [k?.model, k?.deployed])].filter((p): p is string => !!p);
};

/**
 * Weapons as the Armory's stage shows them (design/weaponStage.ts), their files through the menu's one fetcher, so that a prefetch and a pick share a
 * download. A weapon whose own model can't be had is nothing here: a stand-in, as a match has one, would be a wrong picture of it.
 */
export class WeaponModels {
  private readonly made: ModelLibrary;

  constructor(private readonly scene: Scene, private readonly fetcher: () => FileFetcher | null) {
    this.made = new ModelLibrary(scene);
  }

  /** This one may be next: its file now, then those of the ones beside it. */
  soon(d: WeaponDefinition, near: readonly WeaponDefinition[]): void {
    const fetcher = this.fetcher();
    if (!fetcher || isMade(armoryModel(d))) return;
    const later = near.map(armoryModel).filter((p) => !isMade(p)).map(urlOf);
    fetcher.want([urlOf(armoryModel(d))], 'soon', later);
    for (const u of later) fetcher.get(u, 'later').catch(() => undefined);
  }

  /** How much of its file is in (0 to 1); null: nobody knows. */
  progress(d: WeaponDefinition): number | null {
    const { loaded, total } = this.fetcher()?.progress(waysTo(d).map(urlOf)) ?? { loaded: 0, total: 0 };
    return total > 0 ? loaded / total : null;
  }

  /** The weapon, ready to be drawn; null: its model can't be had. */
  async get(d: WeaponDefinition): Promise<WeaponOnShow | null> {
    const { scene } = this;
    let file: AssetContainer | null = null;
    let model: TransformNode | null = null;
    // (What is fitted on it comes beside it, not after it.)
    for (const path of partsOf(d)) this.fetcher()?.get(urlOf(path), 'now').catch(() => undefined);
    for (const path of waysTo(d)) {
      try {
        if (isMade(path)) model = await this.made.instantiate(path, `armory_${d.id}`);
        else file = await this.load(path);
        break;
      } catch {
        // The next way to have it.
      }
    }
    if (file) model = this.stand(file, `armory_${d.id}`);
    if (!model) return null;
    const node = new TransformNode('armoryShow', scene);
    model.parent = node;
    const { min, max } = model.getHierarchyBoundingVectors(true);
    const k = SHOW_SIZE / Math.max(0.05, max.x - min.x, max.y - min.y, max.z - min.z);
    model.scaling.setAll(k);
    model.position.set(-((min.x + max.x) / 2) * k, -((min.y + max.y) / 2) * k, -((min.z + max.z) / 2) * k);
    node.setEnabled(false);
    let gone = false;
    let on: { dispose(): void }[] = [];
    const dress = async (): Promise<boolean> => {
      const [{ attachOptic }, { attachAttachments }] = await Promise.all([import('../game/opticHousing.ts'), import('../game/attachments.ts')]);
      if (gone) return true;
      for (const part of on.splice(0)) part.dispose();
      // A part's model comes in as the weapon did, a scope's its sharper copy.
      const coming: Promise<boolean>[] = [];
      const part = (path: string) => {
        const came = this.load(path).then((c) => {
          const s = this.stand(c, `armoryPart_${path}`);
          s.onDisposeObservable.add(() => c.dispose());
          return s;
        });
        coming.push(came.then(() => true, () => false));
        return came;
      };
      // (No light cone and no laser line: it is the weapon and its parts that are on show.)
      const picks = picksInUse(myOptics());
      on = [attachOptic(scene, model, d, false, opticOf(d, picks[d.id]), part, 'high'), attachAttachments(model, d, false, attachmentsOn(d.id, picks), part, false)].filter((x) => !!x);
      const came = await Promise.all(coming);
      for (const m of model.getChildMeshes()) m.isPickable = false;
      return came.every(Boolean);
    };
    const until = performance.now() + READY_MS;
    const dressed = dress().catch(() => false);
    await Promise.race([dressed, new Promise((r) => setTimeout(r, READY_MS))]);
    while (!scene.isDisposed && !model.getChildMeshes().every((m) => m.isReady(true)) && performance.now() < until) await new Promise((r) => setTimeout(r, 30));
    let measured = 0;
    let reach = 0;
    return {
      id: d.id,
      node,
      tall: (max.y - min.y) * k,
      facing: facingOf(max.subtract(min)),
      reach() {
        // (What is fitted comes with its own file: measured anew once other parts are there.)
        const parts = model.getChildMeshes().filter((m) => !(m.metadata as { effect?: boolean } | null)?.effect);
        const now = parts.reduce((n, m) => (n * 31 + m.uniqueId) % 1e12, 1);
        if (now !== measured) {
          measured = now;
          reach = Math.max(0, ...parts.flatMap((m) => (m.computeWorldMatrix(true), m.getBoundingInfo().boundingBox.vectorsWorld.map((v) => Math.hypot(v.x - node.position.x, v.z - node.position.z)))));
        }
        return reach;
      },
      dress,
      dressed,
      free() {
        gone = true;
        node.dispose();
        file?.dispose();
      },
    };
  }

  /** A file's model in the scene, under one node, still. */
  private stand(file: AssetContainer, name: string): TransformNode {
    const entries = file.instantiateModelsToScene((n) => `${name}_${n}`, false, { doNotInstantiate: true });
    for (const g of entries.animationGroups) g.stop();
    const node = new TransformNode(name, this.scene);
    for (const n of entries.rootNodes) n.parent = node;
    return node;
  }

  /** A model's file: from the prefetch's bytes where there are any, else by its URL. */
  private async load(path: string): Promise<AssetContainer> {
    const { scene } = this;
    const url = urlOf(path);
    const rootUrl = url.slice(0, url.lastIndexOf('/') + 1);
    const byUrl = () => LoadAssetContainerAsync(url, scene, GLB);
    const fetcher = this.fetcher();
    const c = fetcher ? await fetcher.get(url, 'now').then((buf) => (fetcher.take(url), LoadAssetContainerAsync(new Uint8Array(buf), scene, { ...GLB, rootUrl })), byUrl) : await byUrl();
    if (path.startsWith('guns/') && c.materials.some((m) => (m as { metallicTexture?: unknown }).metallicTexture)) (await import('../game/weaponFinish.ts')).finishWeapons(c, scene);
    return c;
  }
}
