import type { AudioSystem } from '../audio/audio.ts';

/** What hearing a sound needs of the app. */
export interface HearHost {
  audio: Pick<AudioSystem, 'unlock' | 'ensure' | 'isLoaded' | 'loop'>;
  /** MapMaker's music fades out while a sound is heard, and comes back after: a quiet bed is lost under it. */
  hush(on: boolean): void;
}

/** The browser may take a moment to start its sound after the first press: asked again this often, this many times. */
const AGAIN_MS = 100;
const TRIES = 20;

/**
 * Hearing a looped sound where it is chosen (Map settings' Ambience and Indoors): one at a time, as loud as a match
 * plays it, until it is stopped. A row (`place`) keeps its sound through a rebuild of the panel, and one changed
 * meanwhile (another choice, Undo) is heard instead.
 */
export class HearSound {
  /** The row whose sound is heard, or on its way. */
  place: string | null = null;
  private id: string | null = null;
  private handle: { stop(fade?: number): void } | null = null;
  private changed: (() => void)[] = [];

  constructor(private readonly host: HearHost) {}

  toggle(place: string, id: string): void {
    if (this.place === place) this.stop();
    else void this.play(place, id);
  }

  /** The row stands again with this sound (null: none). `changed`: called whenever what is heard changes. */
  shown(place: string, id: string | null, changed: () => void): void {
    this.changed.push(changed);
    if (this.place !== place || this.id === id) return;
    if (id) void this.play(place, id);
    else this.stop();
  }

  /** The panel is being built anew: its old buttons are told nothing more. */
  rebuilt(): void {
    this.changed = [];
  }

  stop(): void {
    if (!this.place) return;
    this.silence();
    this.place = this.id = null;
    this.host.hush(false);
    this.tell();
  }

  private async play(place: string, id: string): Promise<void> {
    this.silence();
    if (!this.place) this.host.hush(true);
    this.place = place;
    this.id = id;
    this.tell();
    const { audio } = this.host;
    const still = () => this.place === place && this.id === id && !this.handle;
    audio.unlock();
    await audio.ensure(id);
    for (let i = 0; still() && i < TRIES && audio.isLoaded(id); i++) {
      this.handle = audio.loop(id, { fadeIn: 0.4 });
      if (this.handle) return;
      await new Promise((r) => setTimeout(r, AGAIN_MS));
    }
    // (No sound here, or its file didn't come.)
    if (still()) this.stop();
  }

  private silence(): void {
    this.handle?.stop(0.3);
    this.handle = null;
  }

  private tell(): void {
    for (const f of this.changed) f();
  }
}

/** The ▶ beside a choice of sound; ■ while it is heard. */
export function hearButton(hear: HearSound, place: string, sound: { id: string; label: string } | null): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.id = `${place}-hear`;
  b.className = 'ed-hear';
  b.disabled = !sound;
  const show = () => {
    const on = hear.place === place;
    b.textContent = on ? '■' : '▶';
    b.title = !sound ? 'Nothing to hear' : on ? 'Stop' : `Hear ${sound.label}, as loud as in a match`;
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', String(on));
  };
  if (sound) b.addEventListener('click', () => hear.toggle(place, sound.id));
  hear.shown(place, sound?.id ?? null, show);
  show();
  return b;
}
