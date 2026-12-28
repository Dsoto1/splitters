import { PLAYER } from '@tiletrigger/shared';
import type { Stand } from '../menuScene.ts';
import { el } from '../setupControls.ts';
import { CHARACTER_ART } from './characterArt.generated.ts';
import { Turntable, type TurntableOptions } from './turntable.ts';

/**
 * The stage of Characters (collection.ts; how a stage goes is turntable.ts): the live figure, its feet at the foot of `.c-stand`, which is a standard
 * body's room, feet to head. Behind it their painting or, of a look nobody painted, a dim close-up of its model; under it the ring and the shadow in it.
 * A figure that can't be had is said in its place.
 */
export interface StageOptions extends TurntableOptions {
  /** A still close-up of a look nobody painted (portraits.ts); null: there is none here, or it is no longer `wanted`. */
  closeUp(look: string, wanted: () => boolean): Promise<Blob | null>;
}

/** What it says when the figure of whoever is shown didn't come. */
const NO_FIGURE = 'The 3D figure did not load. Check your connection.';
/** The figure waits this long (ms) for its painting, so that the painting is there first; then it stands on the navy. */
const PAINTING_MS = 600;
/** Two paintings come at least this long (ms) apart: going through many of them fast is no flicker (docs/LOOK.md, "Reduce flashing"). */
const CALM_MS = 400;
/** A look without a painting is looked at this long (ms) before its close-up is drawn: going through many draws none. */
const REST_MS = 350;

/** A painted character's picture (characterArt.generated.ts: the painting itself, or its square in the grid). */
export const artUrl = (file: string): string => `${import.meta.env.BASE_URL}art/characters/${file}`;

export class Stage extends Turntable {
  private readonly paint: HTMLElement;
  private readonly still: HTMLElement;
  private readonly failed: HTMLElement;
  private readonly say = () => void (this.failed.hidden = !this.o.scene.missing);
  private look = '';
  /** When the last painting came. */
  private came = -CALM_MS;
  /** Settled once the painting of whoever is shown first is there, or doesn't come. */
  painted: Promise<unknown> = Promise.resolve();

  constructor(private readonly o: StageOptions) {
    const paint = el('div', { class: 'c-paint' });
    const still = el('div', { class: 'c-still' });
    super(o, [el('div', { class: 'c-dusk' }), el('div', { class: 'c-art' }, paint, still), el('div', { class: 'c-ring' })]);
    this.paint = paint;
    this.still = still;
    const again = el('button', { type: 'button', id: 'char-again', textContent: 'Try again' });
    again.addEventListener('click', () => o.scene.again(this.look));
    this.failed = el('div', { class: 'c-failed', role: 'status' }, el('span', { textContent: NO_FIGURE }), again);
    this.box.append(this.failed);
    o.scene.onMissing = this.say;
    this.say();
  }

  protected feet(room: DOMRect): Pick<Stand, 'x' | 'y' | 'metre'> {
    // (Every look at its own body size, as in a match (the owner's choice, 26 Dec 2026): the largest as tall as the pictures draw them, a standard body about 85% of that. Were all to stand equally tall, the metre here would be divided by the look's: lookStats(look).size.)
    return { x: room.left + room.width / 2, y: room.bottom, metre: room.height / PLAYER.height };
  }

  protected spin(radians: number, flick?: number): void {
    this.o.scene.spin(radians, flick);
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
    ['--c-w', '--c-r', '--c-cut-top'].forEach((name, i) => this.paint.style.setProperty(name, `${art.at[i]}`));
    this.paint.style.setProperty('--c-low', art.side);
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
      () => {
        // (It didn't come: as with a look nobody painted.)
        if (this.look !== look) return;
        this.box.classList.remove('painted');
        void this.draw(look);
      },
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

  override leave(): void {
    // (The next page's stage may have it already.)
    if (this.o.scene.onMissing === this.say) this.o.scene.onMissing = null;
    super.leave();
  }

  /** A look may be next (the pointer or the focus rests on its tile): its painting ahead. */
  warm(look: string): void {
    const art = CHARACTER_ART[look];
    if (art && look !== this.look) new Image().src = artUrl(art.backdrop);
  }
}
