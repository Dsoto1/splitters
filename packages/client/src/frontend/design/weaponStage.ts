import type { WeaponDefinition } from '@tiletrigger/shared';
import { STAGE_EYE, type Stand } from '../menuScene.ts';
import { el } from '../setupControls.ts';
import { SHOW_SIZE, WeaponModels, type WeaponOnShow } from '../weaponModels.ts';
import { showPicture } from '../weaponPictures.ts';
import { Turntable, type TurntableOptions } from './turntable.ts';

/**
 * The stage of the Armory (armoryPage.ts; how a stage goes is turntable.ts): one weapon, floating in its ring over a plinth, both of them the page's own.
 * Its middle is `.c-stand`'s, whose width is how long it is drawn (its height: how tall at most). While its model comes its still picture stands there, side
 * on and as large as the model will, with a bar at the plinth; a model that can't be had leaves the picture and says so, and so does a part fitted on it. Never another
 * weapon than the one asked for.
 */
/** What it says when that one's model didn't come, or one of what is fitted on it. */
const NO_MODEL = 'The 3D model did not load: this is a picture of it. Check your connection.';
const NO_PART = 'A part fitted on it did not load: it is missing here. Check your connection.';
/** It stands as its picture shows it, a little turned: one sees that it is round (radians). */
const TURNED = -0.12;
/** How fast it turns by itself in the Gunsmith (radians/s), and how it comes back to its side after it (of the way, a second). */
const SLOW = 0.35;
const HOME = 6;
/** The bar shows once a weapon has been on its way this long (ms): one that is here already shows none. */
const BAR_AFTER = 150;
/** How far the bar is once the file is in: the rest is building it. */
const BAR_FILE = 0.85;

export class WeaponStage extends Turntable {
  private readonly still: HTMLElement;
  private picture = el('img', { alt: '', hidden: true });
  private readonly bar = el('i');
  private readonly loading = el('div', { class: 'a-load', ariaHidden: 'true', hidden: true }, this.bar);
  private readonly why = el('span');
  private readonly failed: HTMLElement;
  private readonly signs: HTMLElement[];
  private readonly models: WeaponModels;
  private on: WeaponOnShow | null = null;
  private asked: WeaponDefinition | null = null;
  /** Counts what was asked for: a model that comes for an earlier asking is dropped. */
  private token = 0;
  /** Counts how often it was dressed: only the last time says whether something is missing. And whether what is fitted changed while it was still coming. */
  private worn = 0;
  private changed = false;
  private since = 0;
  private yaw = 0;
  private speed = 0;
  /** Its way to the front of the bar. */
  private filled = 0;
  private alone = false;
  private home = false;
  private readonly frame: { remove(): void };

  constructor(private readonly o: TurntableOptions & { /** Which weapon stands there in full now; '': none. */ stands(id: string): void }) {
    const still = el('div', { class: 'a-still' });
    super(o, [el('div', { class: 'a-glow' }), el('div', { class: 'a-ring' }), el('div', { class: 'a-plinth' }), still]);
    this.room.classList.add('a-stand');
    this.still = still;
    const again = el('button', { type: 'button', class: 'a-quiet', id: 'armory-again', textContent: 'Try again' });
    again.addEventListener('click', () => (this.on ? this.dress() : this.asked && this.show(this.asked)));
    this.failed = el('div', { class: 'a-failed', role: 'status', hidden: true }, this.why, again);
    this.box.append(this.loading, this.failed);
    this.signs = [...this.box.querySelectorAll<HTMLElement>('.spin-btn')];
    const { scene } = o.scene;
    this.models = new WeaponModels(scene, () => o.scene.characters.fetcher);
    o.scene.hideHero = true;
    const turns = scene.onBeforeRenderObservable.add(() => this.step(Math.min(0.05, scene.getEngine().getDeltaTime() / 1000)));
    this.frame = { remove: () => void scene.onBeforeRenderObservable.remove(turns) };
  }

  protected feet(room: DOMRect): Pick<Stand, 'x' | 'y' | 'metre'> {
    const [x, y] = [room.left + room.width / 2, room.top + room.height / 2];
    const [tall, reach] = [Math.max(0.1, this.on?.tall ?? 0), Math.max(0.1, this.on?.reach() ?? 0)];
    // (Smaller where what is fitted on it, a pistol's suppressor, would end past the window's side, or behind a turn sign beside it.)
    const within = (side: number) => (side * 0.94) / reach;
    let metre = Math.min(room.width / SHOW_SIZE, room.height / tall, within(this.box.getBoundingClientRect().right - x));
    for (const r of this.signs.map((b) => b.getBoundingClientRect())) {
      const half = (tall * metre) / 2;
      if (r.width && r.top < y + half && r.bottom > y - half) metre = Math.min(metre, within(r.left > x ? r.left - x : x - r.right));
    }
    return { x, y: y + STAGE_EYE * metre, metre };
  }

  protected spin(radians: number, flick = 0): void {
    this.home = false;
    this.yaw += radians;
    this.speed = flick;
  }

  private step(dt: number): void {
    if (this.alone && !this.held && this.speed === 0) this.yaw += SLOW * dt;
    if (this.home) this.yaw *= Math.exp(-dt * HOME);
    if (this.speed !== 0) {
      this.yaw += this.speed * dt;
      this.speed *= Math.exp(-dt * 3);
      if (Math.abs(this.speed) < 0.05) this.speed = 0;
    }
    if (this.on) this.on.node.rotation.y = this.on.facing + TURNED + this.yaw;
    else if (this.asked && this.failed.hidden) this.fill(dt);
  }

  /** The bar goes with the file, then slowly on while the weapon is built: never back, no pulse (docs/LOOK.md, "Reduce flashing"). */
  private fill(dt: number): void {
    if (performance.now() - this.since < BAR_AFTER) return;
    const file = this.models.progress(this.asked!) ?? 1;
    const goal = file < 1 ? file * BAR_FILE : 0.97;
    this.filled += Math.max(0, goal - this.filled) * (1 - Math.exp(-dt * (file < 1 ? 10 : 1.2)));
    this.bar.style.transform = `scaleX(${this.filled.toFixed(3)})`;
    this.loading.hidden = false;
  }

  /** This one from now on: the one before goes at once. */
  show(d: WeaponDefinition): void {
    const token = ++this.token;
    this.asked = d;
    this.clear();
    this.home = false;
    this.yaw = this.speed = this.filled = 0;
    this.since = performance.now();
    this.changed = false;
    this.missing('');
    const current = () => token === this.token && !this.gone;
    // (An element of its own for each: a picture that comes late is nobody's.)
    const picture = (this.picture = el('img', { alt: '', hidden: true }));
    this.still.replaceChildren(picture);
    void showPicture(d, picture).then((size) => {
      if (!current() || this.on) return;
      this.still.style.setProperty('--a-of', String(size?.long ?? 0.9));
      this.still.style.setProperty('--a-up', String(size?.tall ?? 0.01));
      picture.hidden = false;
    }, () => undefined);
    void this.models.get(d).then((w) => {
      if (!current()) return w?.free();
      this.loading.hidden = true;
      if (!w) {
        this.picture.alt = d.displayName;
        return this.missing(NO_MODEL);
      }
      this.on = w;
      w.node.position.set(0, STAGE_EYE, 0);
      w.node.rotation.y = w.facing + TURNED + this.yaw;
      w.node.setEnabled(true);
      this.picture.hidden = true;
      this.o.stands(d.id);
      if (this.changed) this.dress();
      else void this.wear(w.dressed);
    });
  }

  /** Its sight and attachments anew. */
  dress(): void {
    this.changed = true;
    if (!this.on) return;
    this.missing('');
    void this.wear(this.on.dress());
  }

  /** What is fitted on it is on its way: a part that can't be had is said. */
  private async wear(coming: Promise<boolean>): Promise<void> {
    const mine = ++this.worn;
    const whole = await coming.catch(() => false);
    if (mine === this.worn && !whole) this.missing(NO_PART);
  }

  private missing(why: string): void {
    this.why.textContent = why;
    this.failed.hidden = !why;
  }

  soon(d: WeaponDefinition, near: readonly WeaponDefinition[]): void {
    if (d.id !== this.asked?.id) this.models.soon(d, near);
  }

  /** In the Gunsmith it turns slowly by itself; after it, it comes back to its side the short way. Where less motion is asked for, neither. */
  turnAlone(on: boolean): void {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.alone = on && !calm;
    this.home = !on;
    if (on) return;
    this.speed = 0;
    this.yaw = calm ? 0 : Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw));
  }

  private clear(): void {
    this.worn++;
    this.on?.free();
    this.on = null;
    this.loading.hidden = true;
    this.o.stands('');
  }

  /** The whole menu is away, for a match: nothing of the weapon stays in memory. Back from it, it comes again. */
  protected override away(on: boolean): void {
    if (!on) return void (this.asked && !this.on && this.show(this.asked));
    this.token++;
    this.clear();
    this.models.letGo();
  }

  override leave(): void {
    if (this.gone) return;
    this.token++;
    this.clear();
    this.models.letGo();
    this.frame.remove();
    this.o.scene.hideHero = false;
    super.leave();
  }
}
