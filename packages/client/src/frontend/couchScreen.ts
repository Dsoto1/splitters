/**
 * The couch screen (docs/SPLIT_SCREEN.md section 3; owner, 2026-12-13/14): the menu's Split screen opens a grid of four
 * seat cards. Player 1 is whoever opened it (their name, their character); another player presses A on their own
 * controller to sit in the next card, B leaves, LB / RB (or the d-pad's left and right) pick their character from what
 * Player 1 has unlocked, Menu goes on. Cards 3 and 4 show, greyed, until three and four players come (COUCH_MAX).
 * Continue opens the Play picker; the match it starts sits these players down with these controllers and characters
 * (couchSeats.ts couchLineup).
 *
 * `couchPress` is the screen's logic, pure and unit tested (test/couchScreen.test.ts); `couchPage` draws it and reads
 * the controllers.
 */
import { COUCH_MAX, couchLineup, type CouchSeat } from '../couchSeats.ts';
import { PAD } from '../inputMode.ts';
import { standardPads } from '../seatPad.ts';

/** The cards on the screen, whether or not that many can play yet. */
export const COUCH_CARDS = 4;

export interface CouchGuest {
  /** Their controller's index in the browser's list. */
  pad: number;
  look: string;
}

export interface CouchState {
  /** Player 1's controller (they came in on it: it drives the menu, never joins), or null (keyboard and mouse). */
  p1Pad: number | null;
  /** The players after the first, in seat order. */
  guests: CouchGuest[];
}

/** What a press asks of the screen beyond its own state: go on to the Play picker. */
export type CouchAct = 'go' | null;

/** The next pick in `looks` from `from` in `dir`, skipping what `taken` holds (another player's), or `from` if none. */
export function stepLook(looks: readonly string[], from: string, dir: 1 | -1, taken: readonly string[] = []): string {
  if (!looks.length) return from;
  const at = Math.max(0, looks.indexOf(from));
  for (let k = 1; k <= looks.length; k++) {
    const next = looks[(at + dir * k + looks.length * k) % looks.length]!;
    if (!taken.includes(next) || next === from) return next;
  }
  return from;
}

/**
 * A press on controller `pad` (a PAD button). Player 1's controller is the menu's and does nothing here. A free
 * controller's A sits its player in the next card (while seats are left; `max`), with a character nobody else
 * has (`looks`: Player 1's unlocked ones; `p1Look`: theirs). A seated player's B leaves; LB / RB or left / right
 * change their character; Menu goes on.
 */
export function couchPress(s: CouchState, pad: number, button: number, looks: readonly string[], p1Look: string, max = COUCH_MAX): { state: CouchState; act: CouchAct } {
  const same = { state: s, act: null };
  if (pad === s.p1Pad) return same;
  const i = s.guests.findIndex((g) => g.pad === pad);
  const taken = (but: number) => [p1Look, ...s.guests.filter((_, k) => k !== but).map((g) => g.look)];
  if (i < 0) {
    if (button !== PAD.a || s.guests.length + 1 >= max) return same;
    const look = stepLook(looks, p1Look, 1, taken(-1));
    return { state: { ...s, guests: [...s.guests, { pad, look }] }, act: null };
  }
  const guest = s.guests[i]!;
  if (button === PAD.b) return { state: { ...s, guests: s.guests.filter((_, k) => k !== i) }, act: null };
  if (button === PAD.start) return { state: s, act: 'go' };
  const dir = button === PAD.lb || button === PAD.left ? -1 : button === PAD.rb || button === PAD.right ? 1 : 0;
  if (!dir) return same;
  const guests = s.guests.slice();
  guests[i] = { ...guest, look: stepLook(looks, guest.look, dir, taken(i)) };
  return { state: { ...s, guests }, act: null };
}

/** The seats a match takes from the screen (couchSeats.ts setCouchLineup): Player 1 on the keyboard and mouse, or on their controller. */
export function lineupOf(s: CouchState): CouchSeat[] {
  return [{ pad: s.p1Pad ?? 'none' }, ...s.guests.map((g) => ({ pad: g.pad, look: g.look }))];
}

/** The screen as it opens: Player 1 on `p1Pad`; the players a match last took from it, while their controllers are here. */
export function openingState(p1Pad: number | null, pads: readonly number[], looks: readonly string[], last = couchLineup()): CouchState {
  const guests = (last ?? [])
    .slice(1)
    .filter((g): g is { pad: number; look?: string } => typeof g.pad === 'number' && g.pad !== p1Pad && pads.includes(g.pad))
    .map((g) => ({ pad: g.pad, look: g.look && looks.includes(g.look) ? g.look : (looks[0] ?? '') }));
  return { p1Pad, guests: guests.slice(0, COUCH_MAX - 1) };
}

export interface CouchDeps {
  /** Player 1's name and character. */
  name: string;
  look: string;
  /** The characters a guest can pick: Player 1's unlocked ones, in Character Select's order. */
  looks: readonly string[];
  lookName(id: string): string;
  portrait(id: string): Promise<string>;
  /** Player 1's controller (they came in on it), or null. */
  p1Pad: number | null;
  /** Continue: the seats chosen, then the Play picker. */
  go(seats: CouchSeat[]): void;
}

export interface CouchPage {
  root: HTMLElement;
  /** Continue as the button does (the menu's keyboard and Player 1's controller reach it there). */
  go(): void;
  state(): CouchState;
}

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const { class: cls, ...rest } = props;
  const e = Object.assign(document.createElement(tag), rest);
  if (cls) e.className = cls;
  e.append(...kids);
  return e;
};

/** The screen: four cards and Continue. It reads the controllers every frame while it is on the page. */
export function couchPage(d: CouchDeps): CouchPage {
  let state = openingState(d.p1Pad, standardPads(), d.looks);
  const grid = make('div', { class: 'couch-grid', id: 'couch-grid' });
  const go = make('button', { type: 'button', class: 'couch-go primary', id: 'couch-go' });
  const root = make(
    'div',
    { class: 'couch-body', id: 'couch-screen' },
    make('p', { class: 'couch-sub', textContent: 'Each player picks a character on their own controller, then Continue to pick the match.' }),
    grid,
    make('div', { class: 'couch-foot' }, go),
  );
  const finish = () => d.go(lineupOf(state));
  go.addEventListener('click', finish);

  const pic = (look: string): HTMLImageElement => {
    const img = make('img', { class: 'couch-pic', alt: '' });
    void d.portrait(look).then((src) => (img.src = src), () => undefined);
    return img;
  };
  const padLabel = (pad: number) => `Controller ${standardPads().indexOf(pad) + 1 || pad + 1}`;
  const draw = () => {
    const pads = standardPads();
    const free = pads.filter((p) => p !== state.p1Pad && !state.guests.some((g) => g.pad === p));
    const cards: HTMLElement[] = [];
    // Player 1: who opened the screen.
    cards.push(
      make(
        'div',
        { class: 'couch-card seated', id: 'couch-card-1' },
        make('h3', { textContent: 'Player 1' }),
        pic(d.look),
        make('b', { class: 'couch-name', textContent: d.name }),
        make('span', { class: 'couch-look', textContent: d.lookName(d.look) }),
        make('small', { class: 'couch-device', textContent: state.p1Pad === null ? 'Keyboard and mouse' : `${padLabel(state.p1Pad)} · and the keyboard` }),
      ),
    );
    for (let i = 1; i < COUCH_CARDS; i++) {
      const id = `couch-card-${i + 1}`;
      const guest = state.guests[i - 1];
      if (i >= COUCH_MAX) {
        cards.push(make('div', { class: 'couch-card later', id }, make('h3', { textContent: `Player ${i + 1}` }), make('p', { class: 'couch-wait', textContent: 'Three and four players come later' })));
        continue;
      }
      if (!guest) {
        const open = i === state.guests.length + 1;
        const join = make('p', { class: 'couch-wait', textContent: !open ? 'Waiting for the player before' : free.length ? 'Press A on your controller to join' : 'Connect a controller, then press A on it' });
        cards.push(make('div', { class: `couch-card open${free.length && open ? ' ready' : ''}`, id }, make('h3', { textContent: `Player ${i + 1}` }), make('span', { class: 'couch-plus', textContent: '+' }), join));
        continue;
      }
      const prev = make('button', { type: 'button', class: 'couch-step', title: 'Previous character (their LB)', textContent: '‹' });
      const next = make('button', { type: 'button', class: 'couch-step', title: 'Next character (their RB)', textContent: '›' });
      const leave = make('button', { type: 'button', class: 'couch-leave', textContent: 'Leave' });
      prev.addEventListener('click', () => press(guest.pad, PAD.lb));
      next.addEventListener('click', () => press(guest.pad, PAD.rb));
      leave.addEventListener('click', () => press(guest.pad, PAD.b));
      cards.push(
        make(
          'div',
          { class: 'couch-card seated', id },
          make('h3', { textContent: `Player ${i + 1}` }),
          pic(guest.look),
          make('b', { class: 'couch-name', textContent: `Player ${i + 1}` }),
          make('span', { class: 'couch-look' }, prev, make('span', { textContent: d.lookName(guest.look) }), next),
          make('small', { class: 'couch-device', textContent: `${padLabel(guest.pad)} · LB / RB character · B leave` }),
          leave,
        ),
      );
    }
    grid.replaceChildren(...cards);
    const n = state.guests.length + 1;
    go.textContent = n > 1 ? `Continue · ${n} players` : 'Continue · just me';
    root.dataset.players = String(n);
  };
  const press = (pad: number, button: number) => {
    const r = couchPress(state, pad, button, d.looks, d.look);
    if (r.state !== state) {
      state = r.state;
      draw();
    }
    if (r.act === 'go') finish();
  };

  // The controllers, read every frame while the screen is up: a button counts as it goes down (one held from the
  // menu before doesn't). Player 1's controller is the menu's (frontEnd.ts onPad) and is skipped here.
  const held = new Map<number, Set<number>>();
  const watched = [PAD.a, PAD.b, PAD.lb, PAD.rb, PAD.left, PAD.right, PAD.start];
  let seen = new Set<number>();
  let frames = 0;
  let attached = false;
  const tick = () => {
    // (Until the menu puts it on the page, then while it stays there.)
    if (root.isConnected) attached = true;
    else if (attached || ++frames > 600) return;
    requestAnimationFrame(tick);
    if (!attached) return;
    const now = new Set<number>();
    for (const g of navigator.getGamepads?.() ?? []) {
      if (!g?.connected || g.mapping !== 'standard') continue;
      now.add(g.index);
      const was = held.get(g.index);
      const down = new Set(watched.filter((b) => g.buttons[b]?.pressed));
      held.set(g.index, down);
      // (A controller's first frame here only notes what is held.)
      if (!was) continue;
      for (const b of down) if (!was.has(b)) press(g.index, b);
    }
    // A controller gone: its player leaves; one come: the cards say so.
    const gone = state.guests.filter((g) => !now.has(g.pad));
    if (gone.length) {
      state = { ...state, guests: state.guests.filter((g) => now.has(g.pad)) };
      draw();
    } else if (now.size !== seen.size || [...now].some((p) => !seen.has(p))) draw();
    for (const p of [...held.keys()]) if (!now.has(p)) held.delete(p);
    seen = now;
  };
  draw();
  requestAnimationFrame(tick);
  return { root, go: finish, state: () => state };
}
