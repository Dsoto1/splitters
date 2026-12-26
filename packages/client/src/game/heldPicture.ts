/**
 * The last drawn picture, held over the game while the number of views changes in a running match, and dissolved into
 * the new ones once they can be drawn whole (docs/design/2026-12-26-couch-midmatch.md, "The change of picture"). On High
 * one view becoming two builds some 155 shader programs, and until they were ready the whole screen was one flat light grey.
 *
 * It lies over the game and the players' HUDs and under the pause menu. The caller gives it one look before each
 * drawn frame (`before`) and one after (`after`, in the same task: a WebGL canvas can be read only then).
 */

/** The dissolve, the same with Reduce flashing on or off: a slow, single change. */
export const DISSOLVE_MS = 300;
/**
 * The longest (ms) the new views are waited for before the newcomer's place is asked for, and the longest the picture is
 * held. Long on purpose: let go too early, a graphics driver still building shows the grey frames this is here to hide.
 */
export const VIEWS_MS = 10000;
export const HELD_MS = 20000;
/** Frames in a row with nothing left to build before the new picture counts as whole. */
const STILL_FRAMES = 2;

/** One change of the views: `change` makes it, `views` runs once they can be drawn, `done` says nothing else is waited for. */
export interface HeldChange {
  change(): void;
  views?(): void;
  done?(): boolean;
}

/** The engine's shader programs by key, as Babylon keeps them; null where there are none to wait for. */
export type Programs = () => Record<string, { isReady(): boolean } | undefined> | null | undefined;

/** Whether everything asked for since it was made is built: nothing new and nothing waiting, STILL_FRAMES looks in a row. */
export class ProgramWatch {
  private readonly before: ReadonlySet<string>;
  private count = -1;
  private still = 0;

  constructor(private readonly programs: Programs) {
    // (What was already being built belongs to somebody else, and may never be done: a program that failed.)
    this.before = new Set(this.waiting());
  }

  private waiting(): string[] {
    return Object.entries(this.programs() ?? {}).flatMap(([key, e]) => (e && !ready(e) ? [key] : []));
  }

  /** One look, after a drawn frame. */
  settled(): boolean {
    const count = Object.keys(this.programs() ?? {}).length;
    const calm = count === this.count && this.waiting().every((key) => this.before.has(key));
    this.count = count;
    this.still = calm ? this.still + 1 : 0;
    return this.still >= STILL_FRAMES;
  }

  again(): void {
    this.still = 0;
  }
}

/** (Babylon throws the compiler's words at whoever asks about a program that failed: it is as done as it will be.) */
function ready(e: { isReady(): boolean }): boolean {
  try {
    return e.isReady();
  } catch {
    return true;
  }
}

export class HeldPicture {
  private next: HeldChange | null = null;
  private now: HeldChange | null = null;
  private watch: ProgramWatch | null = null;
  private viewsUp = false;
  private since = 0;
  /** When the dissolve began; null while the picture is held whole. */
  private going: number | null = null;
  private picture: HTMLCanvasElement | null = null;
  private opacity = 1;
  private readonly lost = () => this.contextLost();

  constructor(
    private readonly game: HTMLCanvasElement,
    /** The element it lies right under (the pause menu). */
    private readonly under: HTMLElement,
    private readonly programs: Programs,
    /** The change is through (the dissolve begins), or called off with everything else. */
    private readonly through: () => void = () => undefined,
  ) {
    game.addEventListener('webglcontextlost', this.lost);
  }

  /** A change is on its way: asked for, or its picture still held (not while it dissolves). */
  get busy(): boolean {
    return !!this.next || !!this.now;
  }

  /** Change the views after the next drawn frame, under its picture. One at a time: false while another is on its way. */
  over(change: HeldChange): boolean {
    if (this.busy) return false;
    this.next = change;
    return true;
  }

  /** Before a frame is drawn: how far the dissolve is. */
  before(now: number): void {
    if (this.going === null || !this.picture) return;
    this.opacity = Math.max(0, 1 - (now - this.going) / DISSOLVE_MS);
    if (this.opacity === 0) return this.remove();
    this.picture.style.opacity = String(this.opacity);
  }

  /** After a frame is drawn, in the same task. */
  after(now: number): void {
    const next = this.next;
    if (next) {
      this.next = null;
      this.now = next;
      this.since = now;
      this.viewsUp = false;
      this.watch = new ProgramWatch(this.programs);
      this.hold();
      next.change();
      return;
    }
    const c = this.now;
    if (!c || !this.watch) return;
    const settled = this.watch.settled();
    if (!this.viewsUp) {
      if (!settled && now - this.since < VIEWS_MS) return;
      this.viewsUp = true;
      // (What the newcomer brings, their character and their gun, is waited for as well.)
      this.watch.again();
      c.views?.();
      return;
    }
    if ((settled && (c.done?.() ?? true)) || now - this.since >= HELD_MS) this.release(now);
  }

  /** The picture as it is on the screen now (the flicker check lays it over the frames it reads). */
  overlay(): { image: HTMLCanvasElement; opacity: number } | null {
    return this.picture && { image: this.picture, opacity: this.opacity };
  }

  /** The change that is held for is over (a newcomer was refused); its picture stays for the next one. */
  forget(): void {
    this.next = this.now = null;
    this.watch = null;
  }

  /** Away at once, and what was asked for with it (the match ends, another map loads behind its own screen). */
  drop(): void {
    const was = this.busy;
    this.forget();
    this.remove();
    if (was) this.through();
  }

  dispose(): void {
    this.drop();
    this.game.removeEventListener('webglcontextlost', this.lost);
  }

  /** The graphics context went: there is nothing to dissolve into. The change itself goes on. */
  private contextLost(): void {
    this.remove();
  }

  private hold(): void {
    const { width, height } = this.game;
    if (!width || !height) return;
    const was = this.picture;
    // (A change while the last one still dissolves: held as the screen shows it, the rest of the old picture included.)
    const left = was && was.width === width && was.height === height ? this.opacity : 0;
    const canvas = left ? was! : document.createElement('canvas');
    if (!left) [canvas.width, canvas.height] = [width, height];
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    ctx.globalAlpha = 1 - left;
    ctx.drawImage(this.game, 0, 0);
    if (canvas !== was) {
      this.remove();
      canvas.id = 'held-picture';
      canvas.setAttribute('aria-hidden', 'true');
      this.under.before(canvas);
      this.picture = canvas;
    }
    this.going = null;
    this.opacity = 1;
    canvas.style.opacity = '1';
  }

  private release(now: number): void {
    this.now = null;
    this.watch = null;
    if (this.picture) this.going = now;
    this.through();
  }

  private remove(): void {
    this.picture?.remove();
    // (Its pixels at once, not when the collector comes round: a whole screen of them.)
    if (this.picture) this.picture.width = this.picture.height = 0;
    this.picture = null;
    this.going = null;
    this.opacity = 1;
  }
}
