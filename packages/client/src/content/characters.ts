import type { Scene } from '@babylonjs/core/scene';
import { disposeTree } from './disposeTree.ts';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Node } from '@babylonjs/core/node';
import type { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import { Animation } from '@babylonjs/core/Animations/animation';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { MultiMaterial } from '@babylonjs/core/Materials/multiMaterial';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { retrying } from './retryLoad.ts';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { LoadOrder } from './loadOrder.ts';
import { freeIfSceneGone } from './sceneGone.ts';
import './gltf.ts';
import { NPC_LOOK_COLORS, NPC_ROLE_SPECS, PLAYER, clipSetOf, firstPersonArms, getLook, npcLookRole, materialTint, textureFor, type BodyType, type CharacterLook, type GripTune } from '@tiletrigger/shared';
import { GLB, versioned } from '../assetUrl.ts';
import type { GRIP_FITS } from '@tiletrigger/shared/gripFit';
import { armDyes, dyeTexture, handTint } from './dye.ts';
import { mergeSkinnedParts, skinGear } from './mergeParts.ts';
import { BEARD, GEAR_MODEL_BASE, gearModels } from './gearModels.ts';
import { CharacterAtlas } from './characterAtlas.ts';
import { asNode } from './models.ts';
import { dropPointCaches, withoutPointCaches } from './pointCache.ts';
import { OwnedAssets } from './ownedAssets.ts';
import { perfOn } from '../game/perfSwitches.ts';
import type { ClipLoop } from '../game/gait.ts';
import type { FileFetcher } from './fileFetcher.ts';
import { keepSplatsOff } from '../game/splatPlace.ts';

/** Beyond this camera distance (metres) characters draw their low-detail meshes (further through a scope: setCharacterLodZoom). */
export const LOD_DISTANCE = 18;

/** Character meshes with a low-detail level, whose switch distance follows the view's zoom. */
const zoomed = new Set<Mesh>();
let lodZoom = 1;

/**
 * How much the view magnifies against the game's own field of view (1 unzoomed; a sniper scope about 4): characters
 * keep their full detail that much further, so a scope never shows the far copy filling the view.
 */
export function setCharacterLodZoom(k: number): void {
  const z = Math.max(1, k);
  if (Math.abs(z - lodZoom) < 0.01) return;
  lodZoom = z;
  relod();
}

/** Crowds (GameView's animation LOD crowd) switch to the low-detail meshes at this share of LOD_DISTANCE. */
export const CROWD_LOD_SHARE = 0.7;
let lodCrowd = 1;

/** A crowd is in view: low detail sooner (CROWD_LOD_SHARE of the distance; through a scope it still scales up). */
export function setCharacterLodCrowd(on: boolean): void {
  const k = on ? CROWD_LOD_SHARE : 1;
  if (k === lodCrowd) return;
  lodCrowd = k;
  relod();
}

/** The distance characters switch to their low-detail meshes now. */
export function characterLodDistance(): number {
  return LOD_DISTANCE * lodZoom * lodCrowd;
}

function relod(): void {
  const d = characterLodDistance();
  for (const m of zoomed) for (const level of m.getLODLevels()) level.distanceOrScreenCoverage = d;
}

/** Follow the view's zoom from now on (until the mesh goes). */
function followZoom(m: Mesh): void {
  if (zoomed.has(m)) return;
  zoomed.add(m);
  for (const level of m.getLODLevels()) level.distanceOrScreenCoverage = characterLodDistance();
  m.onDisposeObservable.addOnce(() => zoomed.delete(m));
}

/** Base URL of built character content (packages/client/public/characters). */
export const CHARACTER_BASE = `${import.meta.env.BASE_URL}characters/`;

/** Animation clip names in rig.glb (see tools/content/prepare-characters.mjs). */
export type Clip =
  | 'idle'
  | 'aim_idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump_start'
  | 'jump_air'
  | 'jump_land'
  | 'death'
  | 'hit'
  | 'shoot'
  | 'reload'
  | 'melee'
  | 'melee_heavy'
  | 'interact'
  | 'dance'
  | 'knockback'
  | 'throw'
  | 'cheer'
  | 'idle_arms'
  | 'crouch_idle'
  | 'crouch_walk'
  | 'prone_idle'
  | 'prone_crawl'
  | 'zombie_idle'
  | 'zombie_walk'
  | 'zombie_attack'
  | 'jab'
  | 'hit_head'
  // A look's authored clip set (clipSetOf; tools/content/clip-set.mjs): walk and run legs, the upper body walking and
  // running while shooting, walking back while shooting.
  | 'clip_walk'
  | 'clip_run'
  | 'clip_shoot_fwd'
  | 'clip_shoot_run'
  | 'clip_shoot_back'
  // Its ladder clips (game/ladderClips.ts): getting on at the foot, the loop, slow and fast climbs, stepping off at the top.
  | 'clip_climb_start'
  | 'clip_climb_loop'
  | 'clip_climb_slow'
  | 'clip_climb_fast'
  | 'clip_climb_finish';

export interface CharacterInstance {
  /** Place and turn this node; the model stands on its origin facing +Z. */
  root: TransformNode;
  /** Skeleton joints by name (driven by the animation groups). */
  joints: Map<string, TransformNode>;
  clips: Map<Clip, AnimationGroup>;
  meshes: AbstractMesh[];
  body: BodyType | 'mannequin';
  /** The look this body is (its id); none for an NPC's mannequin. */
  look?: string;
  /** Each hand as measured from its model at import (Meshy characters; tools/content/hands.mjs), when the file has it. */
  hands: { l?: HandData; r?: HandData };
  /** This body's own long-gun hold against everyone's (model metres at a 1.8 m body; the look's `whole.hold`). */
  hold?: { forward?: number; down?: number; out?: number };
  /** This body's own pistol hold: the shooting hand moved from where the clips put it (the look's `whole.holdPistol`). */
  holdPistol?: { forward?: number; down?: number; out?: number };
  /** This body's own hands and arms on a gun against everyone's (the look's `whole.grip`, GripTune). */
  grip?: GripTune;
  /** How the body gets about (the look's `locomotion`): `roll` glides with no walk cycle; `hover` glides `hover` m up (at 1.8 m). */
  locomotion?: 'roll' | 'hover';
  hover?: number;
  /** How a hovering body's legs hang (the look's `hoverPose`; left out, `dangle`). */
  hoverPose?: 'dangle' | 'thrusters' | 'clips';
  /** The look's authored clip set (`clips`), loaded: each clip's natural speed, length and left-foot touchdown (gait.ts ClipLoop). */
  clipLoops?: Partial<Record<Clip, ClipLoop>>;
  /** Its clip set's ladder clips put among its `clips`, the first time it climbs (few bodies ever do; docs/CHARACTERS.md, "Ladder clips"). */
  climbClips?: () => void;
  dispose(): void;
}

/**
 * A hand measured from its mesh (tools/content/hands.mjs, `extras.hand` on the
 * hand joints of a Meshy character's file), in the hand joint's own space,
 * model metres: where the palm's centre is, which way the fingers run, how
 * long (wrist joint to fingertips), wide and thick the hand is, and how far
 * its fingers close round a grip (0: a closed or rigid hand).
 */
export interface HandData {
  palm: [number, number, number];
  dir: [number, number, number];
  /** Out of the palm (the side the fingers close toward), square to `dir` (files measured since the hand frame was written). */
  palmSide?: [number, number, number];
  length: number;
  width: number;
  thickness: number;
  curl: number;
  /** How the fingers were weighted: split, as one (mitten), not at all (a fist), or the download's own (`fixes.fingers`). */
  fingers: 'split' | 'mitten' | 'none' | 'own';
  /** The share of the fingers' spread they close as the hand closes, toward the middle finger (`fixes.hands.together`; none: 0). */
  together?: number;
}

export interface CharacterSpec {
  /** A player look (CORE_LOOKS ID). */
  look?: string;
  /** An NPC: a mannequin in a faction colour. */
  npc?: { color: string; scale: number; female?: boolean; /** A zombie: grey-green skin, rags, and the shambling clips in place of the soldier's. */ zombie?: boolean };
  /** Only the look's arms (the first-person view of your own character). */
  armsOnly?: boolean;
}

/**
 * Builds animated characters from the shared parts. A look is a set of outfit
 * parts (the first carries the skeleton), a head and hair, all re-skinned onto
 * that skeleton, with shared textures, colourways and tints applied;
 * the rig's animation clips are retargeted onto it by joint name. Everything
 * loads once per scene and is instanced per character.
 */
/**
 * What a library hands back when its scene is disposed mid-load: a promise that
 * never settles, so callers' follow-ups (which would build into a dead scene)
 * simply never run.
 */
export const gone = <T>(): Promise<T> => new Promise<T>(() => {});

/** A file's meshes cloned for a body: without Babylon's per-vertex picking points (pointCache.ts; `?perfoff=bodypoints` makes them). */
const instance = <T>(fn: () => T): T => {
  const run = perfOn('bodypoints') ? () => withoutPointCaches(fn) : fn;
  return instanceWrap ? instanceWrap(run) : run();
};

/** Wraps every instancing (a match installs content/freshMaterials.ts: kept off the menu's first load). */
let instanceWrap: (<T>(fn: () => T) => T) | null = null;
export function setInstanceWrap(wrap: (<T>(fn: () => T) => T) | null): void {
  instanceWrap = wrap;
}

export class CharacterLibrary {
  private readonly files = new Map<string, Promise<AssetContainer>>();
  private readonly textures = new Map<string, Texture>();
  /** Hip offsets between the rig's rest pose and each body's, per clip. */
  private readonly hipAnims = new Map<string, Animation>();

  /** Skin, hair and eyes on one shared texture (see CharacterAtlas), when the owner asks for it (the game). */
  private readonly atlas: CharacterAtlas | null;
  /**
   * Waits for a character's turn to be built, once its files are in (the game: one a frame). Building
   * one takes a good part of a frame, and a dozen bots joining at once built a dozen in one frame.
   */
  turn: ((alive?: () => boolean) => Promise<boolean | void>) | null = null;

  constructor(
    private readonly scene: Scene,
    opts: { atlas?: boolean } = {},
  ) {
    this.atlas = opts.atlas ? new CharacterAtlas(scene) : null;
    if (this.atlas) scene.onDisposeObservable.addOnce(() => this.atlas?.dispose());
  }

  /** A gear model (public/gear/<name>.glb); null when it can't be had (that piece is left off). */
  private loadGear(name: string): Promise<AssetContainer | null> {
    const key = `gear:${name}`;
    let p = this.files.get(key) as Promise<AssetContainer | null> | undefined;
    if (!p) {
      p = this.loadUrl(versioned(`${GEAR_MODEL_BASE}${name}.glb`), GEAR_MODEL_BASE).then(freeIfSceneGone(this.scene), () => null);
      this.files.set(key, p as Promise<AssetContainer>);
    }
    return p;
  }

  /**
   * Fetches the files for this library (Character Select: shared with its prefetch, with progress); unset, the
   * loader fetches each file itself.
   */
  fetcher: FileFetcher | null = null;

  /** A match's download order (GameView): characters' files go first (loadOrder.ts); unset, files load as asked. */
  order: Pick<LoadOrder, 'first'> | null = null;

  /** A file's container: from the fetcher's bytes when there is one (its own fetch if that fails), else by URL. */
  private loadUrl(url: string, rootUrl: string): Promise<AssetContainer> {
    // A match's characters download before its other models (loadOrder.ts).
    // A failed file is tried again (retryLoad.ts) before the body is drawn without it.
    const again = (load: () => Promise<AssetContainer>) => retrying(load, () => !this.scene.isDisposed);
    const byUrl = () => again(() => (this.order ? this.order.first((bytesIn) => LoadAssetContainerAsync(url, this.scene, { ...GLB, onProgress: (e) => e.lengthComputable && e.loaded >= e.total && bytesIn() })) : LoadAssetContainerAsync(url, this.scene, GLB)));
    if (!this.fetcher) return byUrl();
    return this.fetcher.get(url, 'now').then(
      // (Its bytes are here, but what decodes its textures is fetched apart and may not have come: ktx2Workers.ts.)
      (buf) => (this.fetcher?.take(url), again(() => LoadAssetContainerAsync(new Uint8Array(buf), this.scene, { ...GLB, rootUrl }))),
      byUrl,
    );
  }

  /**
   * The files a look's body still needs (full URLs; nothing for a creature or an NPC soldier's skin): what
   * Character Select prefetches on a hover and measures its loading bar by.
   */
  filesFor(lookId: string): string[] {
    if (npcLookRole(lookId)) return [];
    const l = getLook(lookId);
    const files = ['rig.glb', ...(l.whole ? l.parts : [...l.parts, l.head, ...l.hair.filter((h) => h !== BEARD)]).map((p) => `${p}.glb`)];
    const set = clipSetOf(l);
    if (set) files.push(clipSetFile(set));
    const out = files.filter((f) => !this.files.has(f)).map((f) => versioned(`${CHARACTER_BASE}${f}`));
    if (!l.whole) for (const g of gearModels(l)) if (!this.files.has(`gear:${g}`)) out.push(versioned(`${GEAR_MODEL_BASE}${g}.glb`));
    return out;
  }

  private load(file: string): Promise<AssetContainer> {
    let p = this.files.get(file);
    if (!p) {
      p = this.loadUrl(versioned(`${CHARACTER_BASE}${file}`), CHARACTER_BASE).then(freeIfSceneGone(this.scene));
      // The file's own meshes (kept for the match, every body is cloned from them) need no picking points either.
      if (perfOn('bodypoints')) p = p.then((c) => (dropPointCaches(c.meshes), c));
      // Still failing after its retries: forgotten, so the next body that needs it tries again.
      const mine = p;
      p.catch(() => this.files.get(file) === mine && this.files.delete(file));
      this.files.set(file, p);
    }
    return p;
  }

  /** Start fetching everything a spec needs (so first appearances don't hitch). */
  /** Start loading what a character needs; resolves when it has all arrived (failures included). */
  preload(spec: CharacterSpec): Promise<unknown> {
    const files = ['rig.glb'];
    if (spec.npc?.female) files.push('mannequin_f.glb');
    if (spec.look && !npcLookRole(spec.look)) {
      const l = getLook(spec.look);
      files.push(...(l.whole ? l.parts : [...l.parts, l.head, ...l.hair.filter((h) => h !== BEARD)]).map((p) => `${p}.glb`));
      files.push(`${firstPersonArms(l)}.glb`);
      const set = clipSetOf(l);
      if (set) files.push(clipSetFile(set));
      // A whole look's grip fits too (a shared table): awaited only after the turn, it let every body admitted
      // before it arrived finish at once (GPT audit A04b).
      return Promise.allSettled([...files.map((f) => this.load(f)), ...gearModels(l).map((g) => this.loadGear(g)), ...(l.whole ? [gripFits()] : [])]);
    }
    return Promise.allSettled(files.map((f) => this.load(f)));
  }

  /**
   * A look's kind of surface, for the warm-up (game/charWarmup.ts warmupList): what decides the shaders its body needs,
   * not the look itself. Every Meshy look (a whole body: one file, a colour and a normal map, opaque, one-sided; all 233
   * files alike, docs/perf/2026-12-10-char-warmup.md) is one kind; a mannequin body by its gear; an NPC its own.
   */
  surfaceKind(spec: CharacterSpec): string {
    // (The female mannequin is a mesh of its own, with its own low-detail copy: its own kind. create() makes a sniper's
    // look a female one.)
    if (spec.npc || !spec.look) return spec.npc?.female ? 'npc:f' : 'npc';
    const role = npcLookRole(spec.look);
    if (role) return NPC_ROLE_SPECS[role].creature ? `creature:${spec.look}` : role === 'sniper' ? 'npc:f' : 'npc';
    const l = getLook(spec.look);
    return l.whole ? 'whole' : `parts:${gearModels(l).join(',')}`;
  }

  /** `alive`: whether the body is still wanted (a body that went before its turn is never built; GPT audit A04c). */
  async create(spec: CharacterSpec, name: string, alive?: () => boolean): Promise<CharacterInstance> {
    const begun: (() => void)[] = [];
    try {
      return await this.build(spec, name, alive, begun);
    } catch (e) {
      // A file of it failed half way: what stood there of the body goes (it was left at the map's origin).
      for (const undo of begun) undo();
      throw e;
    }
  }

  private async build(spec: CharacterSpec, name: string, alive: (() => boolean) | undefined, begun: (() => void)[]): Promise<CharacterInstance> {
    // A soldier NPC chosen as a player skin is drawn like that NPC (creatures go through the CreatureLibrary).
    const role = spec.armsOnly ? null : npcLookRole(spec.look);
    if (role && !NPC_ROLE_SPECS[role].creature) spec = { npc: { color: NPC_LOOK_COLORS[role] ?? '#d04a3a', scale: 1, female: role === 'sniper' } };
    // Your own first-person arms don't wait: the view sets them up in order with the gun.
    if (this.turn && !spec.armsOnly) {
      // Everything in first, so the build below runs in one go on its turn.
      await this.preload(spec);
      // Gone before its turn: nothing built (and no promise settles, as when the scene goes below).
      if ((await this.turn(alive)) === false) return gone();
    }
    const rig = await this.load('rig.glb');
    // The scene went while the files loaded (left a match, closed a preview): build nothing into it.
    if (this.scene.isDisposed) return gone();
    // (A body moves, and so does all it holds or wears: splats stay off it, game/splatPlace.ts NO_SPLAT.)
    const holder = keepSplatsOff(new TransformNode(name, this.scene));
    const meshes: AbstractMesh[] = [];
    /** Which file each mesh came from (0 = the carrier), for pairing low-detail copies. */
    const partOf = new Map<AbstractMesh, number>();
    const owned: { dispose(): void }[] = [];
    /** The materials and textures this body cloned for itself (its parts' instancing, the atlas): freed with it, nothing shared. */
    const own = new OwnedAssets(this.scene, perfOn('bodyclones'));
    let joints: Map<string, TransformNode>;
    let clips = new Map<Clip, AnimationGroup>();
    let body: CharacterInstance['body'];
    let hands: CharacterInstance['hands'] = {};
    let hold: CharacterInstance['hold'];
    let holdPistol: CharacterInstance['holdPistol'];
    let grip: CharacterInstance['grip'];
    let locomotion: CharacterInstance['locomotion'];
    let hover: CharacterInstance['hover'];
    let hoverPose: CharacterInstance['hoverPose'];
    let clipLoops: CharacterInstance['clipLoops'];
    let climbClips: (() => void) | undefined;
    const dispose = () => {
      for (const g of new Set(clips.values())) g.dispose();
      for (const o of owned) o.dispose();
      disposeTree(holder);
      // The cloned materials and texture wrappers (the pictures stay on the card while anything else uses them).
      own.dispose();
    };
    begun.push(dispose);

    if (spec.npc) {
      // The rig's own mannequin: skeleton and clips come along with the instance.
      const inst = own.track(() => instance(() => rig.instantiateModelsToScene((n) => n, true, { doNotInstantiate: true })));
      for (const n of inst.rootNodes) n.parent = holder;
      joints = jointMap(inst.rootNodes);
      clips = new Map(inst.animationGroups.map((g) => [g.name as Clip, g]));
      owned.push(...inst.skeletons);
      for (const g of inst.animationGroups) g.stop();
      meshes.push(...holder.getChildMeshes());
      if (spec.npc.female) {
        // Swap in the female mannequin, bound to the same skeleton.
        const female = await this.load('mannequin_f.glb');
        if (this.scene.isDisposed) return gone();
        // Only the geometry goes (not __root__, which holds the skeleton's nodes).
        const male = meshes.filter((m) => m.getTotalVertices() > 0);
        const anchor = male[0]!.parent!;
        for (const m of male) m.dispose(true);
        meshes.splice(0, meshes.length, ...meshes.filter((m) => !male.includes(m)), ...this.attach(female, inst.skeletons[0]!, anchor, own));
      }
      for (const m of meshes) {
        const mat = m.material as PBRMaterial | null;
        if (mat && mat.name.startsWith('M_Main')) mat.albedoColor = Color3.FromHexString(spec.npc.zombie ? '#56664a' : spec.npc.color);
        else if (mat) mat.albedoColor = spec.npc.zombie ? new Color3(0.2, 0.17, 0.14) : new Color3(0.12, 0.13, 0.15);
      }
      if (spec.npc.zombie) {
        // Stand, walk and strike like a zombie: the animator asks for the usual clips and gets these.
        const z = (name: Clip) => clips.get(name);
        for (const [as, from] of [
          ['idle', 'zombie_idle'],
          ['aim_idle', 'zombie_idle'],
          ['walk', 'zombie_walk'],
          ['run', 'zombie_walk'],
          ['sprint', 'zombie_walk'],
          ['melee', 'zombie_attack'],
          ['melee_heavy', 'zombie_attack'],
        ] as const) {
          const g = z(from);
          if (!g) continue;
          const own = clips.get(as);
          if (own && own !== g && own !== z('zombie_idle') && own !== z('zombie_walk') && own !== z('zombie_attack')) own.dispose();
          clips.set(as, g);
        }
      }
      holder.scaling.setAll(spec.npc.scale);
      body = 'mannequin';
    } else {
      const look = getLook(spec.look);
      // A whole-body look's fitted grip and arms' colours (grips auto-fit; loaded with the first character, not the menu).
      const fit = look.whole ? (await gripFits())[look.id] : undefined;
      if (this.scene.isDisposed) {
        holder.dispose();
        return gone();
      }
      if (!spec.armsOnly) {
        hold = look.whole?.hold;
        holdPistol = look.whole?.holdPistol;
        // The fitted offsets under the manifest's own (hand-set ones the audit kept, curls, rolls).
        grip = fit?.grip || look.whole?.grip ? { ...fit?.grip, ...look.whole?.grip } : undefined;
        locomotion = look.locomotion;
        hover = look.locomotion === 'hover' ? look.hover : undefined;
        hoverPose = look.hoverPose;
      }
      // The beard isn't a file: buildGear makes it on the face (gear.ts, BEARD).
      const files = spec.armsOnly ? [firstPersonArms(look)] : look.whole ? look.parts : [...look.parts, look.head, ...look.hair.filter((h) => h !== BEARD)];
      const [carrierC, ...rest] = await Promise.all(files.map((p) => this.load(`${p}.glb`)));
      if (this.scene.isDisposed) {
        holder.dispose();
        return gone();
      }
      // The first part carries the skeleton; every part shares it (all are bound to this body's pose).
      const carrier = own.track(() => instance(() => carrierC!.instantiateModelsToScene((n) => n, true, { doNotInstantiate: true })));
      hands = handsOf(carrierC!);
      for (const n of carrier.rootNodes) n.parent = holder;
      owned.push(...carrier.skeletons);
      const skeleton = carrier.skeletons[0]!;
      joints = jointMap(carrier.rootNodes);
      const anchor = carrier.rootNodes[0]!;
      meshes.push(...holder.getChildMeshes());
      // The female ranger's leather bracers, buckles and all, are the ranger's own: no other character has them on (the male arms have none).
      if (spec.armsOnly && look.whole) meshes.splice(0, meshes.length, ...meshes.filter((m) => !/_Bracer/.test(m.name) || (m.dispose(), false)));
      rest.forEach((part, i) => {
        const attached = this.attach(part, skeleton, anchor, own);
        for (const m of attached) partOf.set(m, i + 1);
        meshes.push(...attached);
      });
      // A whole-body character's first-person arms are its own (nothing to dye) or the universal ones, dyed to match it.
      const sharedArms = !!spec.armsOnly && !!look.whole;
      this.dress(meshes, own, sharedArms ? { ...look, ...armDyes(look.whole!, fit?.arms) } : look, sharedArms);
      if (!spec.armsOnly && !look.whole && (look.gear?.length || look.hair.includes(BEARD))) {
        const of = (i: number) => meshes.filter((m) => (partOf.get(m) ?? 0) === i);
        const names = gearModels(look);
        const loaded = await Promise.all(names.map((g) => this.loadGear(g)));
        if (this.scene.isDisposed) {
          holder.dispose();
          return gone();
        }
        const models = new Map(names.flatMap((g, i) => (loaded[i] ? [[g, loaded[i]] as const] : [])));
        const headIndex = look.parts.length;
        const head = of(headIndex).filter((m) => !/_lod/.test(m.name));
        // Gear is built by its own module, loaded with the first character that wears any (the menu's first load doesn't carry it).
        const { buildGear } = await import('./gear.ts');
        if (this.scene.isDisposed) {
          holder.dispose();
          return gone();
        }
        const gear = buildGear(this.scene, look, {
          root: holder,
          joints,
          head: head.filter((m) => !/Eye/.test(m.material?.name ?? '')),
          eyes: head.filter((m) => (m.material?.name ?? '') === 'MI_Eyes'),
          hair: meshes.filter((m) => (partOf.get(m) ?? 0) > headIndex && !/_lod/.test(m.name)),
          hairAll: meshes.filter((m) => (partOf.get(m) ?? 0) > headIndex),
          torso: of(0).filter((m) => !/_lod/.test(m.name)),
          models,
        });
        // Skinned onto the body's skeleton and merged per finish: one or two draws however many pieces.
        // Bound in the head's place (it is skinned on the same skeleton): with the character atlas, gear then merges with the head and hair.
        const skinned = (m: AbstractMesh): m is Mesh => !!m.skeleton && !/_lod/.test(m.name) && m.getTotalVertices() > 0;
        const skin = of(headIndex).find(skinned) ?? of(0).find(skinned);
        meshes.push(...(skin ? skinGear(gear, skin, `${name}_gear`) : gear));
      }
      body = look.body;
      clips = this.retarget(rig, joints, `${name}_${look.body}`, look.body);
      const setId = spec.armsOnly ? null : clipSetOf(look);
      if (setId) {
        // Authored clips (walking and shooting) on the rig's joints: one file, loaded once and shared by every look
        // that moves with it (the default set unless the look opts out); a set that fails to load leaves the body on
        // the rig's own gait.
        const set = await this.load(clipSetFile(setId)).catch(() => null);
        if (this.scene.isDisposed) {
          holder.dispose();
          return gone();
        }
        if (set) {
          const of = (climb: boolean) => {
            for (const [c, g] of this.retarget(rig, joints, `${name}_${setId}`, look.body, set, (clip) => clip.startsWith('clip_climb_') === climb)) clips.set(c, g);
          };
          of(false);
          clipLoops = clipLoopsOf(set);
          climbClips = () => {
            climbClips = undefined;
            of(true);
          };
        }
      }
    }
    // Each mesh's low-detail copy (`<name>_lod`, in the same file) is drawn beyond LOD_DISTANCE.
    const low = meshes.filter((m) => /_lod(_primitive\d+)?$/.test(m.name));
    for (const m of low) {
      // Pair within the same part: different parts can share mesh names (the athlete top and the head do).
      const full = meshes.find((o) => o.name === m.name.replace(/_lod(_primitive\d+)?$/, '$1') && !low.includes(o) && (partOf.get(o) ?? 0) === (partOf.get(m) ?? 0)) as Mesh | undefined;
      if (!full || spec.armsOnly) {
        m.dispose();
        continue;
      }
      if (m.material && m.material !== full.material) m.material.dispose();
      m.material = full.material;
      full.addLODLevel(LOD_DISTANCE, m as Mesh);
    }
    meshes.splice(0, meshes.length, ...meshes.filter((m) => !m.isDisposed()));
    // Skin, hair and eyes onto the shared atlas: with their tints in the vertices they merge into one draw below.
    if (!spec.armsOnly && this.atlas) {
      // Only the shared skin and hair textures and the eyes: outfits (athlete bodies are tinted like skin) are dyed per look.
      const shared = new Set([...this.textures].filter(([id]) => /^(skin|hair)_/.test(id)).map(([, t]) => t));
      await this.atlas.apply(meshes, name, (m) => m.name === 'MI_Eyes' || (!!m.albedoTexture && shared.has(m.albedoTexture as Texture)), own);
      if (this.scene.isDisposed) return gone();
    }
    // One draw per material instead of one per part (a look is 8–12 skinned parts, most sharing the outfit's or the skin's material).
    if (!spec.armsOnly) meshes.splice(0, meshes.length, ...mergeSkinnedParts(meshes, `${name}_body`));
    for (const m of meshes) if (m instanceof Mesh && m.getLODLevels().length) followZoom(m);
    // The import's empty __root__ mesh (holding the skeleton's nodes and the parts): a plain node, one mesh fewer for the scene to check every frame.
    for (const n of holder.getChildren()) if (n instanceof Mesh && !n.isAnInstance && !n.getTotalVertices() && !n.skeleton) asNode(n);
    meshes.splice(0, meshes.length, ...meshes.filter((m) => !m.isDisposed()));
    for (const m of meshes) {
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = true;
      // Eyes sit inside the head: their shadow would land on the inside of the skull.
      if (m.material?.name === 'MI_Eyes') m.metadata = { ...(m.metadata as object | null), castsNoShadow: true };
    }
    // The per-vertex picking points Babylon made for each skinned clone (pointCache.ts): a body is never picked.
    if (perfOn('bodypoints')) dropPointCaches(holder.getChildMeshes(false));
    // Our materials left on no mesh (parts merged into one, low-detail copies, the female mannequin's swap) go now.
    own.keepOnly(new Set(holder.getChildMeshes(false).flatMap((m) => (m.material instanceof MultiMaterial ? [m.material, ...m.material.subMaterials] : [m.material]))));
    return {
      root: holder,
      joints,
      clips,
      meshes,
      body,
      ...(spec.npc ? {} : { look: getLook(spec.look).id }),
      hands,
      ...(hold ? { hold } : {}),
      ...(holdPistol ? { holdPistol } : {}),
      ...(grip ? { grip } : {}),
      ...(locomotion ? { locomotion } : {}),
      ...(hover ? { hover } : {}),
      ...(hoverPose ? { hoverPose } : {}),
      ...(clipLoops ? { clipLoops } : {}),
      climbClips: () => climbClips?.(),
      dispose,
    };
  }

  /** Instance a part's meshes onto an existing skeleton and return them. */
  private attach(part: AssetContainer, skeleton: Skeleton, anchor: Node, own: OwnedAssets): AbstractMesh[] {
    const inst = own.track(() => instance(() => part.instantiateModelsToScene((n) => n, true, { doNotInstantiate: true })));
    const out: AbstractMesh[] = [];
    for (const root of inst.rootNodes) {
      for (const m of root.getChildMeshes()) {
        if (m.skeleton) m.skeleton = skeleton;
        m.parent = anchor;
        out.push(m);
      }
    }
    for (const s of inst.skeletons) s.dispose();
    // (With its own joints: its meshes hang on the body's now. Every body of the female soldier left 70 of them in the scene.)
    for (const n of inst.rootNodes) disposeTree(n);
    return out;
  }

  /** Shared textures, colourways and skin/hair tints for a look's (cloned) materials. */
  private dress(meshes: AbstractMesh[], own: OwnedAssets, look: CharacterLook, sharedArms = false): void {
    const done = new Set<PBRMaterial>();
    for (const m of meshes) {
      const mat = m.material as PBRMaterial | null;
      if (!mat || done.has(mat)) continue;
      done.add(mat);
      const tex = textureFor(mat.name, look);
      if (tex) {
        const was = mat.albedoTexture;
        mat.albedoTexture = this.texture(tex);
        // The clone's own copy of the file's picture, now unused.
        own.release(was);
        // Dyed outfits: the plain texture shows until the recoloured one is ready.
        const family = tex.split('_')[0]!;
        if ((look.cloth || look.trim) && (family === 'ranger' || family === 'peasant' || family === 'athlete')) {
          void this.dyed(tex, family, look.cloth ?? null, look.trim ?? null, sharedArms).then((t) => {
            if (t) mat.albedoTexture = t;
          });
        }
      }
      const tint = materialTint(mat.name);
      const color = tint === 'skin' ? look.skin : tint === 'hair' ? look.hairColor : null;
      // (On a whole-body character's shared arms the colour is the hand's own; a part-built look's is a tint on the picture.)
      if (color) mat.albedoColor = sharedArms && tint === 'skin' ? Color3.FromArray(handTint(color, look.body)) : Color3.FromHexString(color);
    }
  }

  /** Clone the rig's clips (or a clip set's, `from`: clips on the rig's joints) onto another skeleton's joints, correcting the hip height for that body. */
  private retarget(rig: AssetContainer, joints: Map<string, TransformNode>, name: string, body: BodyType, from: AssetContainer = rig, only: (clip: string) => boolean = () => true): Map<Clip, AnimationGroup> {
    const rigPelvis = rig.transformNodes.find((n) => n.name === 'pelvis');
    const pelvis = joints.get('pelvis');
    const offset = rigPelvis && pelvis ? pelvis.position.subtract(rigPelvis.position) : Vector3.Zero();
    // Hips far lower or higher than the rig's (a short-legged cat): the hip track is scaled by the hip height
    // instead of shifted, so lying down (death) and crouching put the hips on the ground, not under it.
    const ratio = rigPelvis && pelvis ? pelvis.position.length() / Math.max(1e-6, rigPelvis.position.length()) : 1;
    const scale = Math.abs(ratio - 1) > 0.1 ? ratio : 1;
    if (scale !== 1) offset.copyFrom(pelvis!.position.subtract(rigPelvis!.position.scale(scale)));
    const out = new Map<Clip, AnimationGroup>();
    for (const src of from.animationGroups) {
      if (!only(src.name)) continue;
      const g = new AnimationGroup(`${name}_${src.name}`, this.scene);
      for (const ta of src.targetedAnimations) {
        const target = joints.get((ta.target as TransformNode).name);
        if (!target) continue;
        let anim = ta.animation;
        if (target.name === 'pelvis' && anim.targetProperty === 'position') anim = this.hipAnim(anim, body, offset, src.name, scale);
        g.addTargetedAnimation(anim, target);
      }
      g.normalize(src.from, src.to);
      out.set(src.name as Clip, g);
    }
    return out;
  }

  private hipAnim(anim: Animation, body: BodyType, offset: Vector3, clip: string, scale = 1): Animation {
    // Keyed by the hip offset too: whole-body characters share a body type but not a hip height.
    const key = `${body}:${clip}:${offset.x.toFixed(3)},${offset.y.toFixed(3)},${offset.z.toFixed(3)}:${scale.toFixed(3)}`;
    let a = this.hipAnims.get(key);
    if (!a) {
      a = anim.clone();
      a.setKeys(anim.getKeys().map((k) => ({ ...k, value: (k.value as Vector3).scale(scale).add(offset) })));
      this.hipAnims.set(key, a);
    }
    return a;
  }

  private readonly dyes = new Map<string, Promise<Texture | null>>();

  /** A family texture recoloured with a look's dyes (shared by every character wearing the same dyes). */
  private dyed(tex: string, family: string, cloth: string | null, trim: string | null, arms = false): Promise<Texture | null> {
    const key = `${tex}|${cloth}|${trim}${arms ? '|arms' : ''}`;
    let p = this.dyes.get(key);
    if (!p) {
      p = dyeTexture(versioned(`${CHARACTER_BASE}textures/${tex}.jpg`), family, cloth, trim, arms).then(
        (url) => (url && !this.scene.isDisposed ? new Texture(url, this.scene, false, false) : null),
        // (Its picture never came: this body stays undyed, and the next one with these dyes asks again.)
        () => (this.dyes.delete(key), null),
      );
      this.dyes.set(key, p);
    }
    return p;
  }

  private texture(id: string): Texture {
    let t = this.textures.get(id);
    if (!t) {
      // glTF textures are not flipped vertically.
      t = new Texture(versioned(`${CHARACTER_BASE}textures/${id}.jpg`), this.scene, false, false);
      this.textures.set(id, t);
    }
    return t;
  }

  /** Character height in metres before scaling, for fitting to the player capsule. */
  static readonly TARGET_HEIGHT = PLAYER.height;
}

/** A look's clip set file (tools/content/clip-set.mjs writes characters/<set>_clips.glb). */
const clipSetFile = (set: string) => `${set}_clips.glb`;

/** A clip set's measured loops: its top node's extras ({ clips: { <clip>: { speed, seconds, footDown } } }). */
function clipLoopsOf(set: AssetContainer): CharacterInstance['clipLoops'] {
  const out: CharacterInstance['clipLoops'] = {};
  for (const n of set.transformNodes) {
    const extras = (n.metadata as { gltf?: { extras?: { clips?: Record<string, Partial<ClipLoop>> } } } | null)?.gltf?.extras?.clips;
    for (const [c, l] of Object.entries(extras ?? {})) {
      if (typeof l.speed === 'number' && typeof l.seconds === 'number') out[c as Clip] = { speed: l.speed, seconds: l.seconds, footDown: l.footDown ?? 0, ...(typeof l.rise === 'number' ? { rise: l.rise } : {}) };
    }
  }
  return out;
}

let fits: Promise<typeof GRIP_FITS> | null = null;
/** The grip fit's table (shared gripFit.generated.ts), loaded once, on the first character. */
function gripFits(): Promise<typeof GRIP_FITS> {
  fits ??= import('@tiletrigger/shared/gripFit').then((m) => m.GRIP_FITS);
  return fits;
}

/** The measured hands a character file carries on its hand joints (glTF extras, read as metadata). */
function handsOf(container: AssetContainer): CharacterInstance['hands'] {
  const out: CharacterInstance['hands'] = {};
  for (const side of ['l', 'r'] as const) {
    const node = container.transformNodes.find((n) => n.name === `hand_${side}`);
    const hand = (node?.metadata as { gltf?: { extras?: { hand?: HandData } } } | null)?.gltf?.extras?.hand;
    if (hand && Array.isArray(hand.palm) && hand.palm.length === 3) out[side] = hand;
  }
  return out;
}

function jointMap(roots: readonly { getDescendants(directOnly?: boolean): unknown[] }[]): Map<string, TransformNode> {
  const map = new Map<string, TransformNode>();
  for (const r of roots) {
    for (const n of r.getDescendants(false)) if (n instanceof TransformNode && !(n as AbstractMesh).getTotalVertices) map.set(n.name, n);
  }
  return map;
}
