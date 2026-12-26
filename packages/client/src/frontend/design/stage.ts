import { PLAYER } from '@tiletrigger/shared';
import type { MenuScene, Stand } from '../menuScene.ts';
import { el } from '../setupControls.ts';
import { CHARACTER_ART } from './characterArt.generated.ts';

/**
 * The stage of Characters (collection.ts): the live figure before a picture that stays still. The game's canvas lies in it while the page is
 * up (main.ts, placeCanvas); the scene draws the figure alone on it, see-through all round, its feet at the foot of `.c-stand` (menuScene.ts,
 * the shot 'stage'). The rest is the page's own: the painting or, of a look nobody painted, a dim close-up of its model; the ring under the
 * figure and the shadow in it; the words and the two signs that say it turns. A drag anywhere on it turns the figure, never the picture.
 */
export interface StageOptions {
  scene: MenuScene;
  /** The canvas into `host`, at its size; null: back over the window. */
  place(host: HTMLElement | null): void;
  /** A still close-up of a look nobody painted (portraits.ts); null: there is none here, or it is no longer `wanted`. */
  closeUp(look: string, wanted: () => boolean): Promise<Blob | null>;
}

/** The figure waits this long (ms) for its painting, so that the painting is there first; then it stands on the navy. */
const PAINTING_MS = 600;
/** Two paintings come at least this long (ms) apart: going through many of them fast is no flicker (docs/LOOK.md, "Reduce flashing"). */
const CALM_MS = 400;
/** A look without a painting is looked at this long (ms) before its close-up is drawn: going through many draws none. */
const REST_MS = 350;
/** How fast a turn button or key turns the figure (radians/s, slowing to a stop); a flick turns it at most this fast. */
const TURN_SPEED = 5.2;
const FLICK_SPEED = 12;

/** A turn sign: two thirds of a circle, open at its lower left, and its arrow's corner (our own drawing); the right one is the left one mirrored. */
const TURN = 'M1.2 10.3Q5 3 13.2 2.9a9.7 9.7 0 1 1-2.4 19.1M1.5 2.7v7.6h7.4';

/** A painted character's picture (characterArt.generated.ts: the painting itself, or its square in the grid). */
export const artUrl = (file: string): string => `${import.meta.env.BASE_URL}art/characters/${file}`;

export class Stage {
  /** All of it, for the page. */
  readonly box: HTMLElement;
  private readonly paint = el('div', { class: 'c-paint' });
  private readonly still = el('div', { class: 'c-still' });
  /** The canvas's place. (Inert: the engine makes its canvas the first thing the Tab key stops at, and there is nothing to do there.) */
  private readonly view = el('div', { class: 'c-view', inert: true });
  /** A standard body's room, feet to head: the scene stands the figure in it. */
  private readonly body = el('div', { class: 'c-stand' });
  private sizes: ResizeObserver | null = null;
  private sight: IntersectionObserver | null = null;
  private size = '';
  private gone = false;
  private look = '';
  /** When the last painting came. */
  private came = -CALM_MS;
  /** Settled once the painting of whoever is shown first is there, or doesn't come. */
  painted: Promise<unknown> = Promise.resolve();

  constructor(private readonly o: StageOptions) {
    this.box = el('div', { class: 'c-stage' }, el('div', { class: 'c-dusk' }), el('div', { class: 'c-art' }, this.paint, this.still), el('div', { class: 'c-ring' }), this.view, this.body, this.turning());
    // Once the page is up (whoever made it puts it there in this same task), before anything of it is drawn.
    queueMicrotask(() => this.enter());
  }

  private enter(): void {
    if (this.gone || !this.box.isConnected) return;
    this.o.scene.setShot('stage', () => this.stand());
    this.fit();
    // A turned phone, a window made smaller: the canvas has the stage's new size and its picture before that is drawn.
    this.sizes = new ResizeObserver(() => this.fit());
    this.sizes.observe(this.view);
    // (A phone's page scrolled on, or searched: nothing is drawn that nobody sees. Told once more after the page has gone, the next one's scene goes on.)
    this.sight = new IntersectionObserver((seen) => this.gone || this.o.scene.cover(!seen.at(-1)!.isIntersecting));
    this.sight.observe(this.view);
  }

  /** The canvas into the stage, or again at the stage's new size. */
  private fit(): void {
    const { clientWidth: w, clientHeight: h } = this.view;
    if (this.gone || !w || !h || this.size === `${w}x${h}`) return;
    this.size = `${w}x${h}`;
    this.o.place(this.view);
  }

  /** Before the page goes: the canvas is back over the window (the scene has its next shot already). */
  leave(): void {
    if (this.gone) return;
    this.gone = true;
    this.sizes?.disconnect();
    this.sight?.disconnect();
    this.o.place(null);
  }

  /** Where the figure stands in the canvas, wherever the page has either of them now. */
  private stand(): Stand | null {
    const c = this.o.scene.scene.getEngine().getRenderingCanvasClientRect();
    if (!c) return null;
    const b = this.body.getBoundingClientRect();
    // (Every look at its own body size, as in a match (the owner's choice, 26 Dec 2026): the largest as tall as the pictures draw them, a standard body about 85% of that. Were all to stand equally tall, the metre here would be divided by the look's: lookStats(look).size.)
    return { x: b.left + b.width / 2 - c.left, y: b.bottom - c.top, metre: b.height / PLAYER.height, width: c.width, height: c.height };
  }

  /** Whose picture stands there: at once nothing of the one before; the painting as soon as the browser has it ready to draw. */
  show(look: string): void {
    if (look === this.look) return;
    const first = !this.look;
    this.look = look;
    this.paint.style.backgroundImage = '';
    this.still.replaceChildren();
    const art = CHARACTER_ART[look];
    this.box.classList.toggle('painted', !!art);
    this.box.classList.toggle('c-early', !!art && first);
    if (!art) return void this.draw(look);
    this.paint.style.setProperty('--c-at', art.at);
    this.paint.style.setProperty('--c-phone', art.phone);
    const url = artUrl(art.backdrop);
    const img = new Image();
    img.src = url;
    const ready = img.decode().then(
      async () => {
        const early = this.came + CALM_MS - performance.now();
        if (early > 0) await new Promise((r) => setTimeout(r, early));
        if (this.look !== look) return;
        this.came = performance.now();
        this.paint.style.backgroundImage = `url("${url}")`;
      },
      () => undefined,
    );
    if (!first) return;
    this.painted = ready;
    void Promise.race([ready, new Promise((r) => setTimeout(r, PAINTING_MS))]).then(() => this.box.classList.remove('c-early'));
  }

  /** The close-up, once the figure itself has loaded and is still the one looked at; navy until then. */
  private async draw(look: string): Promise<void> {
    const wanted = () => !this.gone && this.look === look;
    await this.o.scene.ready().catch(() => undefined);
    await new Promise((r) => setTimeout(r, REST_MS));
    const picture = wanted() ? await this.o.closeUp(look, wanted).catch(() => null) : null;
    if (!picture) return;
    const url = URL.createObjectURL(picture);
    const img = el('img', { alt: '', src: url });
    await img.decode().catch(() => undefined);
    // (The picture has it now: nothing of it is kept under an address.)
    URL.revokeObjectURL(url);
    if (wanted()) this.still.replaceChildren(img);
  }

  /** A look may be next (the pointer or the focus rests on its tile): its painting ahead. */
  warm(look: string): void {
    const art = CHARACTER_ART[look];
    if (art && look !== this.look) new Image().src = artUrl(art.backdrop);
  }

  /** The turn keys (`,` and `.`), a controller's triggers, the two signs. */
  turn(dir: 1 | -1): void {
    this.o.scene.spin(0, dir * TURN_SPEED);
  }

  /** Drag (mouse or finger) anywhere over the stage to turn the figure and see the whole look; let go in the move, it turns on. */
  private turning(): HTMLElement {
    const { scene } = this.o;
    const zone = el('div', { class: 'char-spin', title: 'Drag to rotate (, and .)' });
    let last: { x: number; t: number } | null = null;
    let speed = 0;
    zone.addEventListener('pointerdown', (e) => {
      zone.setPointerCapture(e.pointerId);
      last = { x: e.clientX, t: e.timeStamp };
      speed = 0;
      scene.spin(0);
    });
    zone.addEventListener('pointermove', (e) => {
      if (!last) return;
      // A drag across a quarter of the window is about half a turn.
      const turn = ((e.clientX - last.x) / Math.max(320, window.innerWidth)) * Math.PI * 2 * 1.2;
      const dt = Math.max(1, e.timeStamp - last.t) / 1000;
      speed = speed * 0.5 + (turn / dt) * 0.5;
      scene.spin(turn);
      last = { x: e.clientX, t: e.timeStamp };
    });
    const end = (e: PointerEvent) => {
      if (!last) return;
      // A flick keeps turning; a drag that stopped before letting go doesn't.
      scene.spin(0, e.timeStamp - last.t < 80 ? Math.max(-FLICK_SPEED, Math.min(FLICK_SPEED, speed)) : 0);
      last = null;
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
