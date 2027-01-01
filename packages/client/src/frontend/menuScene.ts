import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { thematicLoadout } from '@tiletrigger/shared/characterLoadouts';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import type { Light } from '@babylonjs/core/Lights/light';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { PLAYER, isCreature, lookStats, npcLookRole, offhandShield } from '@tiletrigger/shared';
import { loadWeaponTable } from '../weaponTableLoader.ts';
import { CreatureLibrary, fitPlayerSkin } from '../content/creatures.ts';
import { CreatureAnimator } from '../game/creatureAnimator.ts';
import { CharacterLibrary } from '../content/characters.ts';
import { LATE_MS, madeLater } from '../content/retryLoad.ts';
import { applyToneMapping } from '../game/graphicsSettings.ts';
import { ModelLibrary } from '../content/models.ts';
import { CharacterAnimator, useShieldArm3p, type MotionState } from '../game/characterAnimator.ts';
import { testMode } from '../testMode.ts';
import { plantFeet } from './plantedFeet.ts';

/** Browser tests (?test=1) compare screenshots: the drift and the hero's idle stop this far in, whatever the machine's speed. */
const STILL_AT = testMode() ? 0.5 : Infinity;
/** The hero stands turned this far (radians) towards the camera's side, before any turning by the viewer. */
const HERO_YAW = 0.45;
/**
 * Character Select (the 'side' shot) turns the hero further, three-quarter on: that camera stands almost where
 * the rifle points, and a hold seen down the barrel reads as a gun at the face with the arms crossed under it
 * (every character, the rig's own Farmhand too). Turned, the gun runs across the screen and the grip shows.
 */
const HERO_YAW_SELECT = 0.85;
/** On the character page's stage they stand nearly square to the viewer, 17 degrees to the viewer's left (measured on its five pictures). */
const HERO_YAW_STAGE = 0.3;
/** A pick still loading this long (ms) shows the loading bar: never for a character already here. */
const BAR_AFTER = 150;
/** The bar's share for the download; building the body fills the rest, slowly, never going back. */
const BAR_DOWNLOAD = 0.85;
/** How wide the scene's own shots open (radians, top to bottom). */
const FOV = 0.72;
/** What stands behind the hero in them: deep navy. */
const BACKDROP = new Color4(0.043, 0.059, 0.102, 1);

/** Where a body stands on the character page's stage (design/stage.ts): its feet and the length of a metre there, in the page's pixels from the canvas's upper left corner, and the canvas's size. */
export interface Stand {
  x: number;
  y: number;
  metre: number;
  width: number;
  height: number;
}
/** That page's camera: straight before the body, so far off and so high (metres). It sees the floor at 9 degrees, as the pictures draw the ring. */
export const STAGE_BACK = 4.4;
export const STAGE_EYE = 0.7;

/**
 * The stage's lens: how wide it opens, and how far the picture is moved (in clip space), so that the feet come to `x`, `y` and a metre there
 * takes `metre` pixels. The picture is moved, the camera isn't turned: the body is seen straight on wherever in the canvas it stands.
 */
export function stageLens(s: Stand): { fov: number; x: number; y: number } {
  return { fov: 2 * Math.atan(s.height / (2 * s.metre * STAGE_BACK)), x: (2 * s.x) / s.width - 1, y: 1 - (2 * (s.y - STAGE_EYE * s.metre)) / s.height };
}

/** The hero as they stand there: whose body it is, what moves it, and all that is drawn of it, what it holds included. */
interface Hero {
  look: string;
  anim: CharacterAnimator | CreatureAnimator;
  meshes: AbstractMesh[];
}

/**
 * The live backdrop behind the main menu: your own character, rifle in hand,
 * on a lit plinth against a deep-space haze, with the camera drifting slowly.
 * Everything is our own geometry and lighting; no painted art.
 */
export class MenuScene {
  readonly scene: Scene;
  readonly characters: CharacterLibrary;
  private readonly models: ModelLibrary;
  private readonly camera: FreeCamera;
  private body: Hero | null = null;
  private creatures: CreatureLibrary | null = null;
  private look = '';
  private token = 0;
  private t = 0;
  /** Seconds the current hero has been animated (for STILL_AT). */
  private heroT = 0;
  /** Camera framing: hero right of centre (home) or far right, full length (screens with a big left panel). */
  private framing = { x: 0.2, tx: 0.55, y: 1.3, ty: 1.02, z: 3.3 };
  private goal = { ...this.framing };
  private readonly state: MotionState = { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0.08, celebrate: false };
  /** The hero's root, turned by `spin` (Character Select: drag to see the whole look). */
  private heroRoot: TransformNode | null = null;
  /** How far the viewer has turned the hero (radians) and how fast it is still turning after a flick (radians/s). */
  private yaw = 0;
  private yawSpeed = 0;
  /** The shot's own turn (HERO_YAW, HERO_YAW_SELECT or, at once, HERO_YAW_STAGE), eased toward `baseGoal` with the camera. */
  private baseYaw = HERO_YAW;
  private baseGoal = HERO_YAW;
  /** The Armory (design/weaponStage.ts) has a weapon on the stage: the heroes (the one shown and any fading out) are hidden meanwhile. */
  hideHero = false;
  private readonly stage: TransformNode;
  /** The floor and the plinth: the scene's own shots have them, the character page's stage (a picture of the page's) doesn't. */
  private readonly floor: AbstractMesh[];
  /** The stage's shot: where the body stands in the canvas, asked for each frame; null: one of the scene's own shots. */
  private stand: (() => Stand | null) | null = null;
  private readonly lens = new Matrix();
  private readonly vignette: number;
  /** The lights, and how strong each is in the scene's own shots and on the stage (measured there: the bodies as bright as its pictures draw them). */
  private readonly lights: readonly (readonly [light: Light, own: number, stage: number])[];

  constructor(engine: AbstractEngine) {
    this.scene = new Scene(engine);
    this.scene.clearColor = BACKDROP;
    applyToneMapping(this.scene);
    this.vignette = this.scene.imageProcessingConfiguration.vignetteWeight;
    this.scene.fogMode = Scene.FOGMODE_EXP2;
    this.scene.fogDensity = 0.035;
    this.scene.fogColor = new Color3(0.07, 0.1, 0.17);
    this.camera = new FreeCamera('menuCam', new Vector3(-1.2, 1.35, 4.2), this.scene);
    this.camera.minZ = 0.05;
    this.camera.fov = FOV;
    this.camera.inputs.clear();

    const hemi = new HemisphericLight('menuHemi', new Vector3(0, 1, 0.3), this.scene);
    hemi.diffuse = new Color3(0.55, 0.65, 0.9);
    hemi.groundColor = new Color3(0.08, 0.1, 0.16);
    const key = new DirectionalLight('menuKey', new Vector3(-0.6, -0.7, -0.9), this.scene);
    // Soft fill from the camera side (PBR characters have no environment map to light them).
    const fill = new DirectionalLight('menuFill', new Vector3(0.4, -0.2, -1), this.scene);
    fill.diffuse = new Color3(0.7, 0.8, 1);
    fill.specular = Color3.Black();
    key.diffuse = new Color3(1, 0.86, 0.7);
    // Cyan and orange rims, after the board's accent colours.
    const rimL = new PointLight('menuRimCyan', new Vector3(-1.6, 2.1, -1.2), this.scene);
    rimL.diffuse = Color3.FromHexString('#00d1ff');
    rimL.specular = Color3.Black();
    rimL.range = 4;
    const rimR = new PointLight('menuRimOrange', new Vector3(1.8, 1.7, -1.1), this.scene);
    rimR.diffuse = Color3.FromHexString('#ffb347');
    rimR.specular = Color3.Black();
    rimR.range = 4;
    this.lights = [[hemi, 0.75, 0.75], [key, 2.6, 5.2], [fill, 0.9, 2.8], [rimL, 2.2, 2.2], [rimR, 1.6, 1.6]];
    for (const [light, own] of this.lights) light.intensity = own;

    const plinth = CreateDisc('menuPlinth', { radius: 1.25, tessellation: 64 }, this.scene);
    plinth.rotation.x = Math.PI / 2;
    plinth.position.y = 0.005;
    const pm = new StandardMaterial('menuPlinthMat', this.scene);
    pm.diffuseColor = Color3.FromHexString('#1e2838');
    pm.emissiveColor = Color3.FromHexString('#00d1ff').scale(0.08);
    pm.specularColor = Color3.Black();
    plinth.material = pm;
    const ground = CreateDisc('menuGround', { radius: 40, tessellation: 48 }, this.scene);
    ground.rotation.x = Math.PI / 2;
    const gm = new StandardMaterial('menuGroundMat', this.scene);
    gm.diffuseColor = Color3.FromHexString('#121827');
    gm.specularColor = Color3.Black();
    ground.material = gm;
    this.floor = [plinth, ground];
    // (The dark monoliths and their cyan and orange light strips that stood in the haze are gone, front-end polish 5,
    // 2026-12-10: behind every menu screen they read as black slabs and stray lines, and showed through see-through
    // panels. The haze, the floor's falloff and the plinth's glow give the depth.)
    this.stage = new TransformNode('menuStage', this.scene);
    this.characters = new CharacterLibrary(this.scene);
    // One download per file, shared by Character Select's prefetch and its picks (and the loading bar's progress).
    // Its own small chunk, after the menu's first: the menu's own hero loads by URL as before.
    void import('../content/fileFetcher.ts').then(({ FileFetcher }) => {
      if (!this.scene.isDisposed) this.characters.fetcher ??= new FileFetcher({ max: 2 });
    });
    this.models = new ModelLibrary(this.scene);
  }

  /**
   * Character Select: fetch a hovered or focused look's files (`soon`) and its neighbours' (`later`, after it), and
   * drop prefetches no longer wanted. Only the files: they're built into the scene when picked.
   */
  prefetch(look: string, neighbours: readonly string[] = []): void {
    const fetcher = this.characters.fetcher;
    if (!fetcher) return;
    const soon = this.filesOf(look);
    const later = neighbours.flatMap((l) => this.filesOf(l)).filter((u) => !soon.includes(u));
    fetcher.want(soon, 'soon', [...later, ...(this.loading?.files ?? [])]);
    for (const u of later) fetcher.get(u, 'later').catch(() => undefined);
  }

  private filesOf(look: string): string[] {
    const role = npcLookRole(look);
    if (role && isCreature(role)) return [];
    try {
      return this.characters.filesFor(look);
    } catch {
      return [];
    }
  }

  /** The loading bar (Character Select's), placed under the hero's feet and filled while a pick loads; null: none. */
  private bar: { el: HTMLElement; fill: HTMLElement } | null = null;
  /** The pick being loaded: since when, its files, how far the bar has filled, and when the body began to show. */
  private loading: { token: number; since: number; files: string[]; fill: number; opacity: number; builtFor: number; doneAt: number | null } | null = null;

  setLoadBar(el: HTMLElement | null): void {
    this.bar = el ? { el, fill: (el.firstElementChild as HTMLElement | null) ?? el } : null;
    if (el) el.style.opacity = '0';
  }

  /** Settles when the hero being shown (or the latest one asked for) is standing there with its gun, or failed to load. */
  private hero: Promise<unknown> = Promise.resolve();
  /** How many of them are still on their way. */
  private coming = 0;

  private countHero(): void {
    const here = () => void this.coming--;
    this.coming++;
    this.hero.then(here, here);
  }

  /** Pictures drawn since nobody can see the scene and nobody is on their way any more; -1: it is seen. */
  private covered = -1;
  /** The canvas's size then: another size empties it. */
  private drawnAt = '';

  /**
   * Nobody sees it now (an opaque page lies over all of it, Match Setup or Change Mode; the stage of Characters is out of view on a phone), or
   * it is seen again. Out of sight it draws until whoever is on their way stands there, then it rests: what it took of the machine is the
   * page's. Seen again, the very next frame is drawn.
   */
  cover(on: boolean): void {
    this.covered = on ? 0 : -1;
  }

  private rests(): boolean {
    if (this.covered < 0) return false;
    const engine = this.scene.getEngine();
    const size = `${engine.getRenderWidth()}x${engine.getRenderHeight()}`;
    // (The loading bar, where there is one, ends its own way too.)
    this.covered = this.coming || this.fading || this.leaving.length || (this.bar && this.loading) || size !== this.drawnAt ? 0 : this.covered + 1;
    this.drawnAt = size;
    if (this.covered < 3) return false;
    // (The camera is where it was going: seen again, it glides back from there, as ever.)
    Object.assign(this.framing, this.goal);
    this.baseYaw = this.baseGoal;
    return true;
  }

  /** The hero and everything the scene draws are ready: the menu's 3D can fade in without popping. */
  async ready(): Promise<void> {
    let hero: Promise<unknown>;
    do {
      hero = this.hero;
      await hero.catch(() => undefined);
    } while (hero !== this.hero);
    if (!this.scene.isDisposed) await this.scene.whenReadyAsync();
  }

  /** Whoever was asked for last can't be had: a file of theirs didn't come (they are asked for again later, retryLoad.ts). `onMissing` is told when that changes. */
  missing = false;
  onMissing: (() => void) | null = null;

  private miss(on: boolean): void {
    // (Nobody else stands there under their name.)
    if (on) {
      this.retire();
      for (const a of this.leaving.splice(0)) a.dispose();
      this.fading = null;
    }
    if (on === this.missing) return;
    this.missing = on;
    this.onMissing?.();
  }

  /** The same one asked for anew, at once. */
  again(look: string): void {
    this.look = '';
    this.setLook(look);
  }

  /** Show a look as the hero (rebuilt when it changes). */
  setLook(look: string): void {
    if (look === this.look) return;
    this.look = look;
    this.miss(false);
    const token = ++this.token;
    this.loading = { token, since: performance.now(), files: this.filesOf(look), fill: 0, opacity: 0, builtFor: 0, doneAt: null };
    const role = npcLookRole(look);
    if (role && isCreature(role)) {
      const creatures = (this.creatures ??= new CreatureLibrary(this.scene));
      this.hero = this.build(token, () => creatures.create(role, `menuHero_${token}`)).then((ch) => {
        // As the game draws a player in this skin: about a player's height.
        fitPlayerSkin(ch, PLAYER.height);
        return this.enter(token, look, ch, () => new CreatureAnimator(this.scene, ch, true));
      });
      this.settle(token);
      return;
    }
    this.hero = this.build(token, () => this.characters.create({ look }, `menuHero_${token}`)).then((ch) => {
      const { min, max } = ch.root.getHierarchyBoundingVectors(true);
      // At the look's body size, as a match draws it (small 0.78, large 1.18): Character Select showed every body at
      // the standard height, so a small goblin stood as tall as a large one (owner, 2026-11-03).
      ch.root.scaling.scaleInPlace((PLAYER.height * lookStats(look).size) / Math.max(0.5, max.y - min.y));
      return this.enter(token, look, ch, () => {
        plantFeet(this.scene, ch);
        const anim = new CharacterAnimator(this.scene, ch);
        // Shown close (the pistol hold's skin guard between the fingers on, as in first person).
        anim.closeUp = true;
        return anim;
      });
    });
    this.settle(token);
  }

  /** The body asked for, as long as it is the one wanted; where a file of it didn't come it is made again later, as in a match (retryLoad.ts). */
  private async build<T extends { dispose(): void }>(token: number, make: () => Promise<T>): Promise<T> {
    const wanted = () => token === this.token && !this.scene.isDisposed;
    const tried = () =>
      make().catch((e: unknown) => {
        if (wanted()) this.miss(true);
        if (this.loading?.token === token) this.loading.doneAt ??= performance.now();
        throw e;
      });
    const ch = await madeLater(tried, wanted);
    if (ch && wanted()) return ch;
    ch?.dispose();
    // (Never came: the next page that wants it asks again.)
    if (token === this.token) this.look = '';
    throw new Error('the character is no longer asked for, or never came');
  }

  /** A body just built: the hero from now on, out of sight until it holds what it holds and is ready to be drawn; the one shown stays meanwhile. */
  private async enter(token: number, look: string, ch: { root: TransformNode; meshes: AbstractMesh[] }, animate: () => Hero['anim']): Promise<void> {
    ch.root.rotation.y = this.baseYaw + this.yaw;
    this.heroRoot = ch.root;
    ch.root.parent = this.stage;
    this.hide(ch.meshes);
    this.retire();
    const body: Hero = { look, anim: animate(), meshes: [...ch.meshes] };
    this.body = body;
    this.heroT = 0;
    if (!this.stand) await this.arm();
    if (token !== this.token) return;
    await this.appear(body.meshes);
    if (this.stand) void this.arm();
  }

  /** Counts what the hero's hands were asked to do: a weapon that comes for an earlier asking is dropped. */
  private asked = 0;

  /**
   * Into the hero's hands what they start a match with (a thematic loadout's last weapon: shared sim/characterLoadouts.ts), else
   * the rifle; a shield on the left arm (the shield arm: the shield in hand, or one beside the blade in hand). In a creature's skin
   * the rifle: players in one carry guns, like everyone else. On the stage the hands stay empty, as its pictures have them: there it
   * is only fetched, so that it is in them at once back on Home.
   */
  private async arm(): Promise<void> {
    const asked = ++this.asked;
    const { body } = this;
    if (!body) return;
    const { anim } = body;
    // (What they hold is in the weapon table, which the menu loads apart: weaponTableLoader.ts. It didn't come: empty hands, until it does.)
    const table = await loadWeaponTable().catch(() => null);
    if (!table) return void setTimeout(() => asked === this.asked && !this.scene.isDisposed && void this.arm(), LATE_MS[0]);
    const { getWeapon } = table;
    const own = anim instanceof CharacterAnimator ? thematicLoadout(body.look) : null;
    const w = getWeapon(own?.[own.length - 1] ?? 'core.rifle');
    const shield = offhandShield(w, (own ?? []).map((id) => getWeapon(id)));
    if (this.stand) return void (await Promise.allSettled([w, shield].map((d) => d && this.models.load(d.view.model))));
    const [node, shieldNode, scaleWeaponModel] = await Promise.all([
      w.offhand ? null : this.models.instantiate(w.view.model, `menuHeroRifle_${asked}`).catch(() => null),
      shield ? this.models.instantiate(shield.view.model, `menuHeroShield_${asked}`).catch(() => null) : null,
      // A melee weapon is held in its guard (a blade up at the side, a spear low in both hands), not in the gun's aim
      // pose; a blade beside a shield low at the side as in a match. The holds load on demand (shieldArm3p.ts: kept out
      // of the menu's first load, docs/LOADING.md).
      // The draw-time scale (weaponScale.ts) comes with them: only melee weapons and shields have one (weaponScale's
      // test keeps it so).
      w.kind === 'melee' || shield ? import('../game/shieldArm3p.ts').then((m) => (useShieldArm3p(m.SHIELD_ARM_3P), m.scaleWeaponModel)).catch(() => null) : null,
    ]);
    if (asked !== this.asked) {
      node?.dispose();
      return shieldNode?.dispose();
    }
    // At the size a match draws them in a hand (view.modelScale, modelScale3p: the shields grown with their hit
    // shapes, the Spear's shaft a real spear's).
    if (node) scaleWeaponModel?.(node, w);
    if (shieldNode && shield) scaleWeaponModel?.(shieldNode, shield);
    if (node) anim.hold(node, w.view.hold);
    if (shieldNode && shield && anim instanceof CharacterAnimator) anim.holdShield(shieldNode, shield.view.hold);
    // (As visible as the body is by now: out of sight yet, or fading in with it.)
    const held = [...(node?.getChildMeshes() ?? []), ...(shieldNode?.getChildMeshes() ?? [])];
    for (const m of held) m.visibility = body.meshes[0]?.visibility ?? 1;
    body.meshes.push(...held);
  }

  /** Empty hands: what the hero holds is put away (off the body's list too, or one more gun stayed in memory with every visit), and what is still on its way to them is dropped. */
  private disarm(): void {
    this.asked++;
    const { body } = this;
    if (!body) return;
    body.anim.hold(null);
    if (body.anim instanceof CharacterAnimator) body.anim.holdShield(null, null);
    body.meshes.splice(0, Infinity, ...body.meshes.filter((m) => !m.isDisposed()));
  }

  /** A pick that failed to load ends its loading bar too. */
  private settle(token: number): void {
    this.countHero();
    this.hero.catch(() => {
      if (this.loading?.token === token) this.loading.doneAt = performance.now();
    });
  }

  /** Heroes on their way out: the one shown stays until its successor fades in (never an empty plinth while it loads its gun). */
  private leaving: Hero['anim'][] = [];

  private retire(): void {
    if (this.body) this.leaving.push(this.body.anim);
    this.body = null;
  }

  /** Meshes fading in, and how far along (0..1). (The hero's own list: what comes into their hands meanwhile fades in with them.) */
  private fading: { meshes: AbstractMesh[]; t: number } | null = null;

  /** A new hero stays out of sight while it loads its gun: never a bind-pose T for a frame, never a gun popping into empty hands. */
  private hide(meshes: AbstractMesh[]): void {
    for (const m of meshes) m.visibility = 0;
  }

  /**
   * Fade a hero in once its shaders are built and its clips have posed it (two animation ticks from then). A new
   * body's shaders compiled on the first frame it was drawn: a frame of most of a second on a slow machine, the old
   * body gone and the new one not yet there. Built while it is hidden, the one shown stays meanwhile.
   */
  private async appear(meshes: AbstractMesh[]): Promise<void> {
    const token = this.token;
    await this.compile(meshes);
    if (token !== this.token || this.scene.isDisposed) return;
    let ticks = 0;
    const obs = this.scene.onAfterAnimationsObservable.add(() => {
      if (++ticks < 2) return;
      this.scene.onAfterAnimationsObservable.remove(obs);
      this.fading = { meshes, t: 0 };
      for (const m of meshes) if (!m.isDisposed()) m.visibility = 0.001;
      for (const a of this.leaving.splice(0)) a.dispose();
      this.miss(false);
      if (this.loading?.token === token) this.loading.doneAt = performance.now();
    });
  }

  /**
   * Build a hidden body's shaders for the fade (see-through) and for after it (solid): each mesh asked whether it is
   * ready to draw both ways, a frame apart, until it is (at most about two seconds; it fades in regardless then).
   */
  private async compile(meshes: AbstractMesh[]): Promise<void> {
    const ready = () =>
      meshes.every((m) => {
        if (m.isDisposed()) return true;
        const was = m.visibility;
        m.visibility = 0.5;
        const fading = m.isReady(true);
        m.visibility = 1;
        const solid = m.isReady(true);
        m.visibility = was;
        return fading && solid;
      });
    for (let i = 0; i < 120 && !this.scene.isDisposed && !ready(); i++) await new Promise((r) => this.scene.onAfterRenderObservable.addOnce(r));
  }

  /**
   * Turn the hero by `radians` (a drag or a turn button). `flick` is the speed (radians/s) it keeps turning at
   * afterwards, slowing to a stop.
   */
  spin(radians: number, flick = 0): void {
    this.yaw += radians;
    this.yawSpeed = flick;
  }

  /** Face the hero the usual way again (leaving Character Select; the camera moves then, so no easing back). */
  resetSpin(): void {
    this.yaw = 0;
    this.yawSpeed = 0;
    if (this.heroRoot && !this.heroRoot.isDisposed()) this.heroRoot.rotation.y = this.baseYaw;
  }

  /**
   * Where the hero stands on screen: beside the home menu, or pushed right of a wide panel; or ('stage') where `stand` says, alone on a
   * see-through canvas: the character page's painting, ring and shadow stand behind it.
   */
  setShot(shot: 'home' | 'side' | 'stage', stand: (() => Stand | null) | null = null): void {
    this.setStage(shot === 'stage' ? stand : null);
    if (shot === 'stage') {
      this.baseYaw = this.baseGoal = HERO_YAW_STAGE;
      return;
    }
    // Looking down -Z, screen right is world -X: a positive target x puts the hero right of centre.
    this.goal = shot === 'home' ? { x: 0.2, tx: 0.55, y: 1.3, ty: 1.02, z: 3.3 } : { x: 1.5, tx: 1.85, y: 1.15, ty: 0.95, z: 4.4 };
    this.baseGoal = shot === 'home' ? HERO_YAW : HERO_YAW_SELECT;
  }

  /** On and off the stage: nothing of the scene but the body, its hands empty, no darker corners (they are the canvas's, not the page's), its own lens and lights; then all as it was. */
  private setStage(stand: (() => Stand | null) | null): void {
    const was = !!this.stand;
    this.stand = stand;
    if (was === !!stand) return;
    this.scene.clearColor = stand ? new Color4(0, 0, 0, 0) : BACKDROP;
    this.scene.imageProcessingConfiguration.vignetteWeight = stand ? 0 : this.vignette;
    for (const m of this.floor) m.setEnabled(!stand);
    for (const [light, own, stage] of this.lights) light.intensity = stand ? stage : own;
    // (Other hands, another pose: it settles once more, in a test too, where the idle stops.)
    const settle = () => (this.heroT = 0);
    settle();
    if (stand) return this.disarm();
    this.camera.unfreezeProjectionMatrix();
    this.camera.fov = FOV;
    this.camera.getProjectionMatrix(true);
    this.hero = Promise.allSettled([this.hero, this.arm().then(settle)]);
    this.countHero();
  }

  /** The stage's shot, still (a drifting camera would slide the feet over the page's ring). */
  private aim(): void {
    const s = this.stand?.();
    // (The page isn't laid out just now, under a match's loading screen: the last aim stays.)
    if (!s || !(s.metre > 0) || !(s.width > 0) || !(s.height > 0)) return;
    const { fov, x, y } = stageLens(s);
    this.camera.position.set(0, STAGE_EYE, STAGE_BACK);
    this.camera.setTarget(new Vector3(0, STAGE_EYE, 0));
    this.camera.unfreezeProjectionMatrix();
    this.camera.fov = fov;
    this.camera.getProjectionMatrix(true).multiplyToRef(Matrix.Translation(x, y, 0), this.lens);
    this.camera.freezeProjectionMatrix(this.lens);
  }

  frame(dt: number): void {
    if (this.rests()) return;
    this.t += Math.max(0, Math.min(dt, STILL_AT - this.t));
    const f = this.framing;
    const k = 1 - Math.exp(-dt * 4);
    for (const key of ['x', 'tx', 'y', 'ty', 'z'] as const) f[key] += (this.goal[key] - f[key]) * k;
    this.baseYaw += (this.baseGoal - this.baseYaw) * k;
    if (this.stand) this.aim();
    else {
      // Slow drift around the current framing.
      const sway = Math.sin(this.t * 0.25);
      this.camera.position.set(f.x + sway * 0.15, f.y + Math.sin(this.t * 0.17) * 0.04, f.z);
      this.camera.setTarget(new Vector3(f.tx + sway * 0.08, f.ty, 0));
    }
    this.state.pitch = 0.06 + Math.sin(this.t * 0.6) * 0.03;
    if (this.yawSpeed !== 0) {
      this.yaw += this.yawSpeed * dt;
      this.yawSpeed *= Math.exp(-dt * 3);
      if (Math.abs(this.yawSpeed) < 0.05) this.yawSpeed = 0;
    }
    if (this.heroRoot && !this.heroRoot.isDisposed()) this.heroRoot.rotation.y = this.baseYaw + this.yaw;
    this.stage.setEnabled(!this.hideHero);
    if (this.body) {
      const step = Math.max(0, Math.min(dt, STILL_AT - this.heroT));
      this.heroT += step;
      if (step > 0) this.body.anim.update(step, this.state);
    }
    this.drawBar(dt);
    if (this.fading) {
      const f = this.fading;
      f.t = Math.min(1, f.t + dt / 0.3);
      for (const m of f.meshes) if (!m.isDisposed()) m.visibility = f.t;
      if (f.t >= 1) this.fading = null;
    }
    this.scene.render();
  }

  /**
   * The loading bar: hidden until a pick has loaded for BAR_AFTER ms, then a thin steady bar filling with the bytes
   * in (the rest of the way, slowly, while the body is built: it never goes back), fading out as the body fades in.
   * No pulse and no blink (Reduce flashing): its fill and its opacity only ever ease.
   */
  private drawBar(dt: number): void {
    const bar = this.bar;
    const l = this.loading;
    if (!bar) return;
    if (!l) {
      bar.el.style.opacity = '0';
      return;
    }
    const now = performance.now();
    // Came quickly (a character already here): never shown.
    if (l.doneAt !== null && l.opacity === 0) {
      this.loading = null;
      bar.el.style.opacity = '0';
      return;
    }
    if (l.doneAt === null && now - l.since < BAR_AFTER) return;
    const { loaded, total } = this.characters.fetcher?.progress(l.files) ?? { loaded: 0, total: 0 };
    const down = total > 0 ? loaded / total : 1;
    // Building, once the bytes are in: a slow approach to the end that the body's arrival completes.
    l.builtFor = down >= 1 ? l.builtFor + dt : 0;
    const goal = l.doneAt !== null ? 1 : Math.min(0.97, down * BAR_DOWNLOAD + (1 - Math.exp(-l.builtFor / 0.8)) * (1 - BAR_DOWNLOAD));
    l.fill = Math.max(l.fill, l.fill + (goal - l.fill) * (1 - Math.exp(-dt * 10)));
    bar.fill.style.transform = `scaleX(${l.fill.toFixed(3)})`;
    // In over 0.2 s; out over 0.3 s as the body fades in.
    l.opacity = l.doneAt === null ? Math.min(1, l.opacity + dt / 0.2) : Math.max(0, l.opacity - dt / 0.3);
    bar.el.style.opacity = l.opacity.toFixed(3);
    if (l.doneAt !== null && l.opacity <= 0) this.loading = null;
    // Just under the hero's feet, wherever the camera has drifted, and above the screen's turn buttons.
    const canvas = this.scene.getEngine().getRenderingCanvasClientRect();
    if (canvas) {
      const p = Vector3.Project(Vector3.ZeroReadOnly, Matrix.IdentityReadOnly, this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(canvas.width, canvas.height));
      const below = bar.el.parentElement?.querySelector('.spin-bar')?.getBoundingClientRect().top ?? Infinity;
      bar.el.style.left = `${Math.round(canvas.left + p.x)}px`;
      bar.el.style.top = `${Math.round(Math.min(canvas.top + p.y + 6, below - 12))}px`;
    }
  }

  dispose(): void {
    for (const a of this.leaving.splice(0)) a.dispose();
    this.body?.anim.dispose();
    this.scene.dispose();
  }
}
