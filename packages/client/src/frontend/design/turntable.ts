import type { MenuScene, Stand } from '../menuScene.ts';
import { el } from '../setupControls.ts';

/**
 * The stage of the Collection's two tabs (stage.ts: a character; weaponStage.ts: a weapon): something live to turn, before a picture that stays still.
 * The game's canvas lies in it while the page is up (main.ts, placeCanvas); the scene draws that one thing alone on it, see-through all round, where
 * `.c-stand` says (menuScene.ts, the shot 'stage'). The rest is the page's own: what is behind it, the words and the two signs that say it turns. A drag
 * anywhere on it turns what stands there, never the picture.
 */
export interface TurntableOptions {
  scene: MenuScene;
  /** The canvas into `host`, at its size; null: back over the window. */
  place(host: HTMLElement | null): void;
}

/** How fast a turn button or key turns it (radians/s, slowing to a stop); a flick turns it at most this fast. */
const TURN_SPEED = 5.2;
const FLICK_SPEED = 12;

/** A turn sign: two thirds of a circle, open at its lower left, and its arrow's corner (our own drawing); the right one is the left one mirrored. */
const TURN = 'M1.2 10.3Q5 3 13.2 2.9a9.7 9.7 0 1 1-2.4 19.1M1.5 2.7v7.6h7.4';

export abstract class Turntable {
  /** All of it, for the page. */
  readonly box: HTMLElement;
  /** The canvas's place. (Inert: the engine makes its canvas the first thing the Tab key stops at, and there is nothing to do there.) */
  private readonly view = el('div', { class: 'c-view', inert: true });
  /** The room of what stands there. */
  protected readonly room = el('div', { class: 'c-stand' });
  private sizes: ResizeObserver | null = null;
  private sight: IntersectionObserver | null = null;
  private size = '';
  protected gone = false;
  /** Somebody is dragging it. */
  protected held = false;
  /** The page has no size: the menu is away. */
  private hidden = false;

  /** `behind`: what lies under the canvas, the furthest first. */
  constructor(private readonly table: TurntableOptions, behind: readonly HTMLElement[]) {
    this.box = el('div', { class: 'c-stage' }, ...behind, this.view, this.room, this.turning());
    // Once the page is up (whoever made it puts it there in this same task), before anything of it is drawn.
    queueMicrotask(() => this.enter());
  }

  /** Where its feet are in the window, or what would be the floor under it, and how many pixels a metre has, from its room there. */
  protected abstract feet(room: DOMRect): Pick<Stand, 'x' | 'y' | 'metre'>;
  /** Turn it by `radians`; `flick` (radians/s) keeps it turning, slowing to a stop. */
  protected abstract spin(radians: number, flick?: number): void;
  /** The whole menu goes away with this page on it, for a match, or is back. */
  protected away(_on: boolean): void {}

  private enter(): void {
    if (this.gone || !this.box.isConnected) return;
    this.table.scene.setShot('stage', () => this.stand());
    this.fit();
    // A turned phone, a window made smaller: the canvas has the stage's new size and its picture before that is drawn.
    this.sizes = new ResizeObserver(() => this.fit());
    this.sizes.observe(this.view);
    // (A phone's page scrolled on, or searched: nothing is drawn that nobody sees. Told once more after the page has gone, the next one's scene goes on.)
    this.sight = new IntersectionObserver((seen) => this.gone || this.table.scene.cover(!seen.at(-1)!.isIntersecting));
    this.sight.observe(this.view);
  }

  /** The canvas into the stage, or again at the stage's new size. */
  private fit(): void {
    const { clientWidth: w, clientHeight: h } = this.view;
    if (this.gone) return;
    // (Out of a phone's page while one searches, the stage alone has none.)
    const hidden = !w && !this.box.closest('.screen')?.clientWidth;
    if (hidden !== this.hidden) this.away((this.hidden = hidden));
    if (!w || !h || this.size === `${w}x${h}`) return;
    this.size = `${w}x${h}`;
    this.table.place(this.view);
  }

  /** Before the page goes: the canvas is back over the window (the scene has its next shot already). */
  leave(): void {
    if (this.gone) return;
    this.gone = true;
    this.sizes?.disconnect();
    this.sight?.disconnect();
    this.table.place(null);
  }

  /** Where it stands in the canvas, wherever the page has either of them now. */
  private stand(): Stand | null {
    const c = this.table.scene.scene.getEngine().getRenderingCanvasClientRect();
    if (!c) return null;
    const { x, y, metre } = this.feet(this.room.getBoundingClientRect());
    return { x: x - c.left, y: y - c.top, metre, width: c.width, height: c.height };
  }

  /** The turn keys (`,` and `.`), a controller's triggers, the two signs. */
  turn(dir: 1 | -1): void {
    this.spin(0, dir * TURN_SPEED);
  }

  /** Drag (mouse or finger) anywhere over the stage to turn what stands there and see it all round; let go in the move, it turns on. */
  private turning(): HTMLElement {
    const zone = el('div', { class: 'char-spin', title: 'Drag to rotate (, and .)' });
    let last: { x: number; t: number } | null = null;
    let speed = 0;
    zone.addEventListener('pointerdown', (e) => {
      zone.setPointerCapture(e.pointerId);
      last = { x: e.clientX, t: e.timeStamp };
      this.held = true;
      speed = 0;
      this.spin(0);
    });
    zone.addEventListener('pointermove', (e) => {
      if (!last) return;
      // A drag across a quarter of the window is about half a turn.
      const turn = ((e.clientX - last.x) / Math.max(320, window.innerWidth)) * Math.PI * 2 * 1.2;
      const dt = Math.max(1, e.timeStamp - last.t) / 1000;
      speed = speed * 0.5 + (turn / dt) * 0.5;
      this.spin(turn);
      last = { x: e.clientX, t: e.timeStamp };
    });
    const end = (e: PointerEvent) => {
      if (!last) return;
      // A flick keeps turning; a drag that stopped before letting go doesn't.
      this.spin(0, e.timeStamp - last.t < 80 ? Math.max(-FLICK_SPEED, Math.min(FLICK_SPEED, speed)) : 0);
      last = null;
      this.held = false;
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    const button = (dir: 1 | -1, label: string) => {
      const b = el('button', { type: 'button', class: 'spin-btn', title: label, innerHTML: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${TURN}"/></svg>` });
      b.setAttribute('aria-label', label);
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', () => this.turn(dir));
      return b;
    };
    zone.append(el('div', { class: 'spin-bar' }, button(-1, 'Turn left (,)'), el('span', { class: 'spin-label', textContent: 'Drag to rotate' }), button(1, 'Turn right (.)')));
    return zone;
  }
}
