import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { WeaponDefinition } from '@tiletrigger/shared';
import { attachmentsOn } from '@tiletrigger/shared/attachments';
import { GLB, versioned } from '../assetUrl.ts';
import type { FileFetcher } from '../content/fileFetcher.ts';
import { MODEL_BASE, ModelLibrary } from '../content/models.ts';
import { opticFor, picksFor } from '../game/optics.ts';
import { armoryModel } from './armoryData.ts';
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
  /** Its sight, its attachments and the pieces of our own as your loadout has them now: done once they are on it, false if one of them can't be had. */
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
/** What puts the parts on: asked for with the first weapon, then at hand (asking again takes the browser a few turns each time). */
const ask = () => Promise.all([import('../game/opticHousing.ts'), import('../game/attachments.ts'), import('../game/gunPieces.ts')]);
let asked: ReturnType<typeof ask> | null = null;
const fitters = () => {
  if (!asked) {
    asked = ask();
    asked.catch(() => (asked = null));
  }
  return asked;
};
/** The models of what your loadout has fitted on it: a scope of our own (content/optics.json `scopeModel`), attachments, a stock, a charm, the compact scope. */
const partsOf = async (d: WeaponDefinition): Promise<string[]> => {
  const { modelOf, piecesFor, pieceSeats } = await import('../game/gunPieces.ts');
  const optic = opticFor(d);
  const scope = optic?.compact ? undefined : optic?.kind.scopeModel;
  return [scope?.held?.high ?? scope?.model, ...Object.values(attachmentsOn(d.id, picksFor())).flatMap((k) => [k?.model, k?.deployed]), ...pieceSeats(d.id, piecesFor(d)).map((s) => modelOf(s.piece))].filter((p): p is string => !!p);
};

/**
 * Weapons as the Armory's stage shows them (design/weaponStage.ts), their files through the menu's one fetcher, so that a prefetch and a pick share a
 * download. A weapon whose own model can't be had is nothing here: a stand-in, as a match has one, would be a wrong picture of it.
 */
export class WeaponModels {
  private readonly made: ModelLibrary;
  /** The files of what is fitted on weapons, each read once: they stay until `letGo`. */
  private readonly parts = new Map<string, Promise<AssetContainer>>();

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
    if (this.fetcher()) void partsOf(d).then((paths) => paths.filter((path) => !this.parts.has(path)).forEach((path) => void this.fetcher()?.get(urlOf(path), 'now').catch(() => undefined)), () => undefined);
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
    let gun = model;
    // (A stock cuts the weapon's own off, a finish paints it: once it had one, the next dressing is of a new copy, which waits hidden until
    // all of it is there: nothing goes off the weapon on show and on again.)
    let used = false;
    let waits: { dispose(): void } | null = null;
    const dress = async (): Promise<boolean> => {
      const [{ attachOptic }, { attachAttachments, attachmentsFor }, { attachPieces, piecesFor }] = await fitters();
      if (gone) return true;
      // (One asked for a moment ago and not there yet: this one comes in its place.)
      waits?.dispose();
      waits = null;
      let mine = gun;
      if (used && file) {
        mine = this.stand(file, `armory_${d.id}`);
        mine.scaling.copyFrom(gun.scaling);
        mine.position.copyFrom(gun.position);
        mine.setEnabled(false);
        mine.parent = node;
      } else for (const part of on.splice(0)) part.dispose();
      // A part's model comes in as the weapon did, a scope's its sharper copy.
      const coming: Promise<boolean>[] = [];
      const part = (path: string) => {
        const came = this.part(path).then((c) => this.stand(c, `armoryPart_${path}`));
        coming.push(came.then(() => true, () => false));
        return came;
      };
      // (The far level of the pieces of our own is not for here.)
      const piece = async (path: string) => {
        const s = await part(path);
        for (const m of s.getChildMeshes()) if (/_lod$/.test(m.name)) m.dispose();
        return s;
      };
      const pieces = file ? piecesFor(d) : {};
      const some = Object.keys(pieces).length > 0;
      // (Before the other parts: what they take off or paint is the weapon's own.)
      const fitted = some ? attachPieces(mine, d.id, false, pieces, piece) : undefined;
      // (No light cone and no laser line: it is the weapon and its parts that are on show.)
      const parts = [attachOptic(scene, mine, d, false, opticFor(d), part, 'high'), attachAttachments(mine, d, false, attachmentsFor(d), part, false)].filter((x) => !!x);
      const next = { dispose: () => (parts.forEach((x) => x.dispose()), mine.dispose()) };
      if (mine === gun) [on, used] = [parts, some];
      else waits = next;
      const [came] = await Promise.all([Promise.all(coming), fitted]);
      for (const m of mine.getChildMeshes()) m.isPickable = false;
      if (waits === next && !gone) {
        waits = null;
        for (const part of on) part.dispose();
        gun.dispose();
        [gun, on, used] = [mine, parts, some];
        gun.setEnabled(true);
      }
      return came.every(Boolean);
    };
    const until = performance.now() + READY_MS;
    const dressed = dress().catch(() => false);
    await Promise.race([dressed, new Promise((r) => setTimeout(r, READY_MS))]);
    while (!scene.isDisposed && !gun.getChildMeshes().every((m) => m.isReady(true)) && performance.now() < until) await new Promise((r) => setTimeout(r, 30));
    let measured = 0;
    let reach = 0;
    return {
      id: d.id,
      node,
      tall: (max.y - min.y) * k,
      facing: facingOf(max.subtract(min)),
      reach() {
        // (What is fitted comes with its own file: measured anew once other parts are there.)
        const parts = gun.getChildMeshes().filter((m) => !(m.metadata as { effect?: boolean } | null)?.effect);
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

  /** The files of what was fitted go: no weapon is on show any more. */
  letGo(): void {
    for (const c of this.parts.values()) c.then((file) => file.dispose(), () => undefined);
    this.parts.clear();
  }

  /** A part's file, read once. One that didn't come is asked for again the next time. */
  private part(path: string): Promise<AssetContainer> {
    let c = this.parts.get(path);
    if (!c) {
      this.parts.set(path, (c = this.load(path)));
      const mine = c;
      c.catch(() => this.parts.get(path) === mine && this.parts.delete(path));
    }
    return c;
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
