import './keyCard.css';
import { hintMode } from '../inputMode.ts';
import { hintDevice, hintKey } from './keyBindings.ts';

/**
 * The first match's key card (docs/EXPERIENCE_REVIEW.md 7.2 and 8, P4): a calm card with the keys that matter in the
 * first seconds (move, shoot, aim, reload, dodge, pause) for the first 8 seconds of play, then gone; the tips follow
 * as before. Shown in the first match only, unless Options → HUD → Key card says every match or off. Under
 * Reduce flashing as without it: it fades in and out over half a second and never blinks (docs/LOOK.md).
 *
 * The rules (when it shows, what was seen) are here and headless; KeyCardHud draws it.
 */

export type KeyCardMode = 'first' | 'always' | 'off';
export const KEY_CARD_MODES: readonly KeyCardMode[] = ['first', 'always', 'off'];
/** Seconds of play it stays (counted only while you're in play: not paused, not dead, not before the fight starts). */
export const KEY_CARD_SECONDS = 8;

export interface KeyCardState {
  mode: KeyCardMode;
  /** Shown once already (the first match had it). */
  seen: boolean;
}

const KEY = 'tiletrigger.keyCard';

export function loadKeyCard(store: Pick<Storage, 'getItem'> | null = safeStorage()): KeyCardState {
  try {
    const raw = JSON.parse(store?.getItem(KEY) ?? 'null') as Partial<KeyCardState> | null;
    return { mode: KEY_CARD_MODES.includes(raw?.mode as KeyCardMode) ? (raw!.mode as KeyCardMode) : 'first', seen: raw?.seen === true };
  } catch {
    return { mode: 'first', seen: false };
  }
}

export function saveKeyCard(s: KeyCardState, store: Pick<Storage, 'setItem'> | null = safeStorage()): void {
  try {
    store?.setItem(KEY, JSON.stringify(s));
  } catch {
    // Private windows: remembered for this page only.
  }
}

function safeStorage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** Options → HUD → Key card: First match / Every match / Off. "First match" again after it was seen shows it no more. */
export function setKeyCardMode(mode: KeyCardMode): void {
  saveKeyCard({ ...loadKeyCard(), mode });
}

/** Whether this match shows the card. */
export const keyCardDue = (s: KeyCardState): boolean => s.mode === 'always' || (s.mode === 'first' && !s.seen);

/**
 * One match's card: `update(dt, inPlay)` each frame counts the seconds of play and says whether it shows. It counts
 * as seen once it has shown (a match left in its first seconds doesn't bring it back).
 */
export class KeyCardTimer {
  private t = 0;
  private marked = false;

  constructor(
    private readonly onSeen: () => void,
    readonly seconds = KEY_CARD_SECONDS,
  ) {}

  /** Seconds of play counted so far. */
  get played(): number {
    return this.t;
  }

  get done(): boolean {
    return this.t >= this.seconds;
  }

  update(dt: number, inPlay: boolean): boolean {
    if (this.done) return false;
    if (!inPlay) return false;
    if (!this.marked) {
      this.marked = true;
      this.onSeen();
    }
    this.t += Math.max(0, Math.min(dt, 0.25));
    return !this.done;
  }
}

/** The card's rows: what, and the keys (keyboard and mouse or a controller: the bindings' hints) or the touch buttons. */
export function keyCardRows(touch: boolean, key: (action: string) => string = hintKey, pad = hintMode() === 'pad'): [string, string[]][] {
  if (touch) {
    return [
      ['Move', ['Left pad']],
      ['Look', ['Drag right']],
      ['Shoot', ['Fire']],
      ['Aim', ['Aim']],
      ['Reload', ['Reload']],
      ['Dodge', ['Dodge']],
      ['Pause', ['II']],
    ];
  }
  return [
    ['Move', pad ? ['Left stick'] : ['forward', 'left', 'back', 'right'].map((a) => key(a))],
    ['Shoot', [key('fire')]],
    ['Aim', [key('aim')]],
    ['Reload', [key('reload')]],
    ['Dodge', [key('dodge')]],
    ['Pause', [pad ? key('pause') : 'Esc']],
  ];
}

/** Draws the card: top left under the minimap's row, clear of the crosshair; fades in and out. */
export class KeyCardHud {
  private readonly el: HTMLDivElement;
  private on = false;
  private drawn = '';

  constructor(root: HTMLElement, private readonly touch: boolean) {
    this.el = document.createElement('div');
    this.el.id = 'key-card';
    this.el.setAttribute('role', 'note');
    this.el.setAttribute('aria-label', 'Controls');
    root.append(this.el);
  }

  /** The rows by what the player holds now. */
  private draw(): void {
    if (this.drawn === hintDevice()) return;
    this.drawn = hintDevice();
    const rows = keyCardRows(this.touch && hintMode() !== 'pad')
      .map(([what, keys]) => `<li><span>${esc(what)}</span><span class="kc-keys">${keys.map((k) => `<kbd>${esc(k)}</kbd>`).join('')}</span></li>`)
      .join('');
    this.el.innerHTML = `<b class="kc-head">Controls</b><ul>${rows}</ul>`;
  }

  show(on: boolean): void {
    if (on) this.draw();
    if (on === this.on) return;
    this.on = on;
    this.el.classList.toggle('on', on);
  }

  get shown(): boolean {
    return this.on;
  }

  dispose(): void {
    this.el.remove();
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
