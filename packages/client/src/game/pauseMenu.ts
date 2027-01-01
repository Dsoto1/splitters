/**
 * The pause menu's navigation: one level of tabs (Match, Host, Settings),
 * a dialog or picker over them at most. Esc / gamepad B / the Back button
 * (top left) go back one level per press (dialog → tab → Match), then resume;
 * from the Host tab (it has Resume in its foot, beside Apply) they resume.
 * Q / E (the menus' tab keys: Options → Controls) and LB / RB switch tabs; ↑ / ↓ and the d-pad move the focus, Enter /
 * A presses. The footer's key hints are buttons too (Back, Tabs, Fullscreen),
 * with the controller's glyphs when a controller was used last.
 *
 * Resume shows once (the experience review 2026-12-07: the back button, the big button and two "Esc Resume" hints).
 * Where Back would resume (Match with nothing open, the Host tab), the screen's own Resume button carries the key and
 * the Back button and its hint step aside; elsewhere Back goes back, and a controller's Menu hint resumes.
 */
import { seatPad } from '../seatPad.ts';
import { fullscreenSupported, isFullscreen, toggleFullscreen } from '../fullscreen.ts';
import { PAD, glyphs } from '../inputMode.ts';
import { BIND_ACTIONS, BIND_GROUPS, FIXED_KEYS, isMenuKey, keyFor, keysFor } from './keyBindings.ts';
import './pauseMenu.css';

export type PauseTab = 'match' | 'host' | 'settings';

const $ = (id: string) => document.getElementById(id)!;

export class PauseMenu {
  tab: PauseTab = 'match';
  private readonly backLabels: HTMLElement[] = [];
  /** The footer's Back and Resume hints (Back steps aside where it would resume; Resume is the controller's Menu). */
  private backHint: HTMLElement | null = null;
  private resumeHint: HTMLElement | null = null;
  private fullscreenLabel: HTMLElement | null = null;

  constructor(
    private readonly hooks: {
      /** Leave the pause menu for the game (pointer lock). */
      resume: () => void;
      /** The topmost dialog or picker over the tabs (closed by going back), if any. */
      overlay: () => HTMLElement | null;
      /** Called when a tab opens (to refresh what it shows). */
      opened?: (tab: PauseTab) => void;
      /**
       * Split screen: every seated player's controller, by seat (0 the first). Any of them drives the menu; Menu
       * resumes from the seat that paused or the first; only the first turns Reduce flashing off (`guarded`).
       * Without it: the first connected controller, as seat 0.
       */
      pads?: () => { seat: number; pad: Gamepad }[];
      /** The seat that paused (split screen). */
      pausedBy?: () => number;
      /** A press by `seat` on the focused control was refused: what to tell them (null: allowed). */
      guarded?: (seat: number, el: HTMLElement | null) => string | null;
      /** Back from the top (Match, nothing open) goes here instead of resuming (MapMaker TEST: back to MapMaker). */
      top?: { label: string; act: () => void };
    },
    signal: AbortSignal,
  ) {
    for (const b of this.tabButtons()) b.addEventListener('click', () => this.show(b.dataset.tab as PauseTab), { signal });
    const back = document.getElementById('pause-back');
    if (back) {
      back.addEventListener('click', () => this.back(), { signal });
      const label = back.querySelector<HTMLElement>('.back-label');
      if (label) this.backLabels.push(label);
    }
    this.buildHints(signal);
    // Dialogs and pickers open over the tabs by joining #pause: the Back labels follow.
    const pause = document.getElementById('pause');
    if (pause) {
      const watch = new MutationObserver(() => this.refresh());
      watch.observe(pause, { childList: true });
      signal.addEventListener('abort', () => watch.disconnect());
    }
    document.addEventListener('fullscreenchange', () => this.refresh(), { signal });
    this.show('match');
  }

  /** The footer's key hints, each a button doing what its key does. */
  private buildHints(signal: AbortSignal): void {
    const bar = document.getElementById('pause-hints');
    if (!bar) return;
    const hint = (id: string, keys: HTMLElement[], label: string, title: string, act: () => void) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = id;
      b.className = 'hint-btn';
      b.title = title;
      const text = document.createElement('span');
      text.textContent = label;
      b.append(...keys, text);
      b.addEventListener('click', act, { signal });
      bar.append(b);
      return text;
    };
    bar.replaceChildren();
    this.backLabels.push(hint('pause-hint-back', glyphs('Esc', 'B', 'b'), 'Back', 'Back one level (Esc, controller B)', () => this.back()));
    // (Menu resumes from anywhere on a controller; on a keyboard Esc goes back one level, so this hint is the pad's only.)
    hint('pause-hint-resume', glyphs('Esc', 'Menu', 'menu').slice(1), 'Resume', 'Back into the match (controller Menu)', () => this.hooks.resume());
    this.backHint = document.getElementById('pause-hint-back');
    this.resumeHint = document.getElementById('pause-hint-resume');
    this.resumeHint?.classList.add('pad-only');
    // The Match tab's Resume carries the key that resumes from there.
    const resume = document.getElementById('resume');
    if (resume && !resume.querySelector('.key-cap')) {
      const cap = document.createElement('span');
      cap.className = 'key-cap';
      cap.setAttribute('aria-hidden', 'true');
      cap.append(...glyphs('Esc', 'B', 'b'));
      resume.prepend(cap);
    }
    const [prev, next] = [keyFor('menuPrev'), keyFor('menuNext')];
    hint('pause-hint-tabs', [...glyphs(prev, 'LB'), ...glyphs(next, 'RB')], 'Tabs', `Next tab (${prev} / ${next}, controller LB / RB)`, () => this.cycle(1));
    if (fullscreenSupported()) this.fullscreenLabel = hint('pause-hint-fullscreen', glyphs('F11'), 'Fullscreen', 'Fullscreen on or off (F11)', () => void toggleFullscreen());
  }

  /** What Back does from here, on the Back button and the footer's hint. */
  private refresh(): void {
    const overlay = this.hooks.overlay();
    const label = overlay ? 'Back' : this.tab === 'host' ? 'Resume' : this.tab !== 'match' ? 'Back' : (this.hooks.top?.label ?? 'Resume');
    for (const l of this.backLabels) l.textContent = label;
    const back = document.getElementById('pause-back');
    if (back) back.title = overlay ? 'Close the window (Esc)' : this.tab === 'host' ? 'Back to the game (Esc)' : this.tab !== 'match' ? 'Back to Match (Esc)' : `${label} (Esc)`;
    // Where Back would resume, Resume is on the screen already (the Match tab's big button, the Host tab's foot): once.
    const resumes = this.backResumes;
    if (back) back.hidden = resumes;
    if (this.backHint) this.backHint.hidden = resumes;
    if (this.resumeHint) this.resumeHint.hidden = resumes;
    document.getElementById('resume')?.classList.toggle('keyed', resumes);
    if (this.fullscreenLabel) this.fullscreenLabel.textContent = isFullscreen() ? 'Exit fullscreen' : 'Fullscreen';
  }

  private tabButtons(): HTMLButtonElement[] {
    return [...document.querySelectorAll<HTMLButtonElement>('#pause .pause-tabs [data-tab]')];
  }

  /** Show or hide a tab (the Host tab is for whoever runs the match). */
  setTabVisible(tab: PauseTab, visible: boolean): void {
    const b = this.tabButtons().find((x) => x.dataset.tab === tab);
    if (b) b.hidden = !visible;
    if (!visible && this.tab === tab) this.show('match');
  }

  show(tab: PauseTab): void {
    this.tab = tab;
    for (const b of this.tabButtons()) {
      const on = b.dataset.tab === tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
    }
    for (const s of document.querySelectorAll<HTMLElement>('#pause .pause-sec')) s.hidden = s.dataset.sec !== tab;
    if (tab === 'settings') drawPauseKeys();
    // The Host tab's own foot (Resume, Apply, Offline / Host online) shows with it.
    const foot = document.getElementById('pause-host-foot');
    if (foot) foot.hidden = tab !== 'host';
    this.refresh();
    this.hooks.opened?.(tab);
  }

  /** Next or previous visible tab. */
  cycle(dir: 1 | -1): void {
    const tabs = this.tabButtons().filter((b) => !b.hidden);
    const at = tabs.findIndex((b) => b.dataset.tab === this.tab);
    const next = tabs[(at + dir + tabs.length) % tabs.length];
    if (next) this.show(next.dataset.tab as PauseTab);
  }

  /** A window is open over the menu (the Bots window, a map picker, a confirm): Esc closes it first. */
  get dialogOpen(): boolean {
    return !!this.hooks.overlay();
  }

  /** Back (Esc, B) resumes from here: the Match tab with nothing open and no `top` hook, or the Host tab. */
  get backResumes(): boolean {
    return !this.hooks.overlay() && (this.tab === 'host' || (this.tab === 'match' && !this.hooks.top));
  }

  /** On the Match tab with no dialog open: one more Esc would leave the menu. */
  get atTop(): boolean {
    return !this.hooks.overlay() && this.tab === 'match';
  }

  /** Esc / B / Back: close the dialog, else back to Match (the Host tab: resume), else resume (or the `top` hook). One level per call. */
  back(): void {
    const overlay = this.hooks.overlay();
    if (overlay) {
      const cancel = overlay.querySelector<HTMLButtonElement>('[data-cancel], #hm-close');
      if (cancel) cancel.click();
      else overlay.remove();
      this.refresh();
      return;
    }
    if (this.tab === 'host') return this.hooks.resume();
    if (this.tab !== 'match') return this.show('match');
    if (this.hooks.top) return this.hooks.top.act();
    this.hooks.resume();
  }

  /** Move the focus through what can be pressed in the dialog, or the open tab and the footer. */
  moveFocus(dir: 1 | -1): void {
    const scope = this.hooks.overlay() ?? $('pause');
    const items = [...scope.querySelectorAll<HTMLElement>('button, input, select, summary, [tabindex="0"]')].filter((e) => !(e as HTMLButtonElement).disabled && e.offsetParent !== null && !e.closest('.pause-tabs'));
    if (!items.length) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = items[at < 0 ? (dir > 0 ? 0 : items.length - 1) : (at + dir + items.length) % items.length]!;
    next.focus();
    next.scrollIntoView({ block: 'nearest' });
  }

  /** Keys while paused; true when the menu used the key. */
  key(e: KeyboardEvent): boolean {
    const t = e.target as HTMLElement | null;
    const typing = !!t && (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'checkbox' && (t as HTMLInputElement).type !== 'range' ? true : t.tagName === 'SELECT');
    if (typing) return false;
    // The menus' tab keys (Q / E; Options → Controls → Menus).
    if (isMenuKey('menuPrev', e.code) || isMenuKey('menuNext', e.code)) {
      this.cycle(isMenuKey('menuNext', e.code) ? 1 : -1);
      return true;
    }
    if ((e.code === 'ArrowDown' || e.code === 'ArrowUp') && (t as HTMLInputElement | null)?.type !== 'range') {
      this.moveFocus(e.code === 'ArrowDown' ? 1 : -1);
      return true;
    }
    return false;
  }

  /**
   * The menu has just opened: what the controllers hold now (Menu, which opened it) is not a new press. (By the
   * session's word, not by a gap in time: at a few frames a second every poll came after a gap and no press counted.)
   */
  opening(): void {
    this.fresh = true;
  }
  private fresh = true;
  private readonly prevPads = new Map<number, boolean[]>();
  /** Once a frame while paused: a controller drives the menu (split screen: any seated player's). */
  pollPad(): void {
    const one = this.hooks.pads ? null : seatPad();
    const pads = this.hooks.pads?.() ?? (one ? [{ seat: 0, pad: one }] : []);
    // (A seat that left and sits down again starts afresh: the A that sat it down presses nothing here.)
    for (const seat of [...this.prevPads.keys()]) if (!pads.some((p) => p.seat === seat)) this.prevPads.delete(seat);
    const fresh = this.fresh;
    if (!pads.length) return;
    this.fresh = false;
    for (const { seat, pad } of pads) {
      const down = pad.buttons.map((b) => b.pressed);
      const prev = fresh ? down : (this.prevPads.get(seat) ?? down);
      this.prevPads.set(seat, down);
      const pressed = (i: number) => !!down[i] && !prev[i];
      if (pressed(PAD.up)) this.moveFocus(-1);
      if (pressed(PAD.down)) this.moveFocus(1);
      if (pressed(PAD.lb)) this.cycle(-1);
      if (pressed(PAD.rb)) this.cycle(1);
      if (pressed(PAD.a)) {
        const el = document.activeElement as HTMLElement | null;
        const no = this.hooks.guarded?.(seat, el) ?? null;
        if (no === null) el?.click();
        else this.say(el, no);
      }
      if (pressed(PAD.b)) this.back();
      if (pressed(PAD.start) && (seat === 0 || seat === (this.hooks.pausedBy?.() ?? seat))) this.hooks.resume();
    }
  }

  /** A steady line under a control saying why a press did nothing (it goes when the menu is drawn again). */
  private say(el: HTMLElement | null, text: string): void {
    const row = el?.closest<HTMLElement>('.pause-row') ?? el?.parentElement;
    if (!row) return;
    let note = row.querySelector<HTMLElement>('.pause-refused');
    if (!note) {
      note = document.createElement('small');
      note.className = 'pause-refused';
      note.setAttribute('role', 'status');
      row.append(note);
    }
    note.textContent = text;
  }
}

/**
 * Settings → Keys (P4: the keys could not be seen in a match): every action of play by group with its keys, as
 * Options → Controls has them (read only; changed there). Drawn as Settings opens, so a change in Options shows.
 */
export function drawPauseKeys(list: HTMLElement | null = document.getElementById('pause-keys-list')): void {
  if (!list) return;
  const rows: HTMLElement[] = [];
  const row = (what: string, keys: string, cls = 'pause-key') => {
    const r = document.createElement('div');
    r.className = cls;
    const a = document.createElement('span');
    a.textContent = what;
    const b = document.createElement('kbd');
    b.textContent = keys;
    r.append(a, b);
    rows.push(r);
  };
  for (const g of BIND_GROUPS) {
    const actions = BIND_ACTIONS.filter((a) => a.group === g.id && !(a.places.length === 1 && a.places[0] === 'menu'));
    if (!actions.length) continue;
    const h = document.createElement('h5');
    h.className = 'pause-keys-head';
    h.textContent = g.label;
    rows.push(h);
    for (const a of actions) row(a.label, keysFor(a.id));
  }
  const h = document.createElement('h5');
  h.className = 'pause-keys-head';
  h.textContent = 'Always';
  rows.push(h);
  for (const [what, keys] of FIXED_KEYS) row(what, keys);
  list.replaceChildren(...rows);
}
