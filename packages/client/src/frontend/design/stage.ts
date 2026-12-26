import { PLAYER } from '@tiletrigger/shared';
import type { MenuScene, Stand } from '../menuScene.ts';
import { el } from '../setupControls.ts';
import './stage.css';

/**
 * The character page's stage, a trial (docs/design/2026-12-24-collection-brief.md, step 1): the live figure before its still painting, on
 * today's Character Select. Off without `?stage=`; with it, one of the two ways to lay a live canvas on a page's own picture:
 *
 * - `move`: the canvas moves into the stage while the page is up (main.ts placeCanvas) and draws the stage's pixels only;
 * - `under`: the canvas stays over the whole window, above the page, and the page with its painting lies under it (stage.css).
 *
 * In both the scene draws the figure alone (menuScene.ts, the shot 'stage'), its feet at the foot of `.d-stand`; painting, ring and shadow are the page's.
 */
export type StageWay = 'move' | 'under';
export function stageWay(search = location.search): StageWay | null {
  const way = new URLSearchParams(search).get('stage');
  return way === 'move' || way === 'under' ? way : null;
}

/**
 * The paintings there are, by look: the trial has Balam's. The file isn't in the repository yet (it comes with step 2: its tool, its size, its
 * provenance); without it the stage stays navy. How it is cropped is in stage.css.
 */
const PAINTINGS: Readonly<Record<string, string>> = { 'core.aztecjaguar': 'core.aztecjaguar.webp' };
/** The figure waits this long (ms) for its painting, so that the painting is there first; then it stands on the navy. */
const PAINTING_MS = 600;

/** A turn sign: two thirds of a circle, open at its lower left, and its arrow's corner (our own drawing); the right one is the left one mirrored. */
const TURN = 'M1.2 10.3Q5 3 13.2 2.9a9.7 9.7 0 1 1-2.4 19.1M1.5 2.7v7.6h7.4';

export class Stage {
  private readonly box = el('div', { class: 'd-stage tt-design' });
  private readonly paint = el('div', { class: 'd-paint' });
  /** The canvas's place (way `move`). */
  private readonly view = el('div', { class: 'd-view' });
  /** A standard body's room, feet to head: the scene stands the figure in it. */
  private readonly body = el('div', { class: 'd-stand' });
  private sizes: ResizeObserver | null = null;
  private size = '';
  private gone = false;
  private look = '';

  constructor(
    private readonly way: StageWay,
    private readonly page: HTMLElement,
    private readonly scene: MenuScene,
    private readonly place: (host: HTMLElement | null) => void,
    look: string,
  ) {
    page.classList.add('staged', `staged-${way}`);
    const zone = page.querySelector<HTMLElement>('.char-spin')!;
    zone.title = 'Drag to rotate (, and .)';
    zone.querySelector('.spin-label')!.replaceChildren('Drag to rotate');
    for (const b of zone.querySelectorAll('.spin-btn')) b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${TURN}"/></svg>`;
    this.box.append(el('div', { class: 'd-dusk' }), el('div', { class: 'd-art' }, this.paint), el('div', { class: 'd-ring' }), this.view, this.body, zone);
    page.prepend(this.box);
    this.show(look);
    // Once the page is up (frontEnd.ts puts it there in this same task), before anything of it is drawn.
    queueMicrotask(() => this.enter());
  }

  private enter(): void {
    if (this.gone || !this.page.isConnected) return;
    this.scene.setShot('stage', () => this.stand());
    if (this.way !== 'move') return;
    this.fit();
    // A turned phone, a window made smaller: the canvas has the stage's new size and its picture before that is drawn.
    this.sizes = new ResizeObserver(() => this.fit());
    this.sizes.observe(this.view);
  }

  /** The canvas into the stage, or again at the stage's new size. */
  private fit(): void {
    const { clientWidth: w, clientHeight: h } = this.view;
    if (this.gone || !w || !h || this.size === `${w}x${h}`) return;
    this.size = `${w}x${h}`;
    this.place(this.view);
  }

  /** Before the page goes: the canvas is back over the window (the scene has its next shot already). */
  leave(): void {
    this.gone = true;
    this.sizes?.disconnect();
    if (this.way === 'move') this.place(null);
  }

  /** Where the figure stands in the canvas, wherever the page has either of them now. */
  private stand(): Stand | null {
    const c = this.scene.scene.getEngine().getRenderingCanvasClientRect();
    if (!c) return null;
    const b = this.body.getBoundingClientRect();
    return { x: b.left + b.width / 2 - c.left, y: b.bottom - c.top, metre: b.height / PLAYER.height, width: c.width, height: c.height };
  }

  /** Whose painting stands there: at once none of the one before; the new one once the browser has it ready to draw. */
  show(look: string): void {
    if (look === this.look) return;
    const first = !this.look;
    this.look = look;
    this.paint.style.backgroundImage = '';
    const file = PAINTINGS[look];
    if (!file) return this.box.classList.remove('d-unpainted');
    const url = `${import.meta.env.BASE_URL}art/characters/${file}`;
    const img = new Image();
    img.src = url;
    if (first) this.box.classList.add('d-unpainted');
    const ready = img.decode().then(
      () => {
        if (this.look === look) this.paint.style.backgroundImage = `url("${url}")`;
      },
      () => undefined,
    );
    void Promise.race([ready, new Promise((r) => setTimeout(r, PAINTING_MS))]).then(() => this.box.classList.remove('d-unpainted'));
  }
}
