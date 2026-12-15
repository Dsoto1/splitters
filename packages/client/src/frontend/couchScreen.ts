/**
 * The couch screen (docs/SPLIT_SCREEN.md section 3; owner, 2026-12-13/14): the menu's Split screen opens a grid of four
 * seat cards. Player 1 is whoever opened it (their name, their character); another player presses A on their own
 * controller to sit in the next card, as the newest of seat 1's saved guests nobody is playing (couchGuests.ts), or a
 * new guest. On their card the d-pad's up and down pick a line (who they are, their character), left and right change
 * it (LB / RB always change the character); Y opens their name's on-screen keyboard (a rename is kept at once; Forget
 * this guest is there too); B leaves; Menu goes on. Cards 3 and 4 show, greyed, until three and four players come
 * (COUCH_MAX). Continue saves the guests with seat 1 and opens the Play picker; the match it starts sits these players
 * down with these controllers, names and characters (couchSeats.ts couchLineup).
 *
 * `couchPress` is the screen's logic, pure and unit tested (test/couchScreen.test.ts); `couchPage` draws it and reads
 * the controllers. */
import { COUCH_MAX, couchLineup, type CouchSeat } from '../couchSeats.ts';
import { GUESTS_KEPT, KEY_ACTIONS, KEY_ROWS, guestId, guestNameProblem, loadGuests, newGuestName, rememberGuests, saveGuests, startTyping, tidyName, typeKey, type GuestRecord, type Typing } from '../couchGuests.ts';
import { PAD } from '../inputMode.ts';
import { standardPads } from '../seatPad.ts';

/** The cards on the screen, whether or not that many can play yet. */
export const COUCH_CARDS = 4;

export interface CouchGuest {
  /** Their controller's index in the browser's list. */
  pad: number;
  look: string;
  /** Their saved record (couchGuests.ts), or null: a new guest, saved when they play or are renamed. */
  id: string | null;
  name: string;
  /** The card's line their d-pad's up and down are on: who they are, or their character. */
  row: 'who' | 'look';
  /** Their name's on-screen keyboard, while it is open. */
  typing?: Typing;
}

export interface CouchState {
  /** Player 1's controller (they came in on it: it drives the menu, never joins), or null (keyboard and mouse). */
  p1Pad: number | null;
  /** The players after the first, in seat order. */
  guests: CouchGuest[];
  /** Seat 1's saved guests, newest first. */
  saved: GuestRecord[];
}

/** What the screen's logic needs besides its state. */
export interface CouchCtx {
  /** The characters a guest can pick: Player 1's unlocked ones. */
  looks: readonly string[];
  /** Player 1's character. */
  p1Look: string;
  /** The most players that can play now. */
  max?: number;
  /** The chat's name filter (net/chat.ts nameFiltered), or null while it loads. */
  filtered?: ((name: string) => boolean) | null;
  /** A new guest's id. */
  newId?: () => string;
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

/** A name for a new guest that no seated player and no saved guest has. */
const freshName = (s: CouchState): string => newGuestName([...s.guests.map((g) => g.name), ...s.saved.map((g) => g.name)]);

/** Guest `i` as `rec` (a saved guest), or as a new guest (null), keeping their character unless the record's is free. */
function asGuest(s: CouchState, i: number, rec: GuestRecord | null, looks: readonly string[], taken: readonly string[]): CouchGuest {
  const g = s.guests[i]!;
  if (!rec) return { ...g, id: null, name: freshName({ ...s, guests: s.guests.filter((_, k) => k !== i) }) };
  const look = rec.look && looks.includes(rec.look) && !taken.includes(rec.look) ? rec.look : g.look;
  return { ...g, id: rec.id, name: rec.name, look };
}

/**
 * A press on controller `pad` (a PAD button). Player 1's controller is the menu's and does nothing here. A free
 * controller's A sits its player in the next card (while seats are left; `max`) as the newest saved guest nobody is
 * playing (or a new guest), with their character if it's free, else one nobody has (`looks`: Player 1's unlocked
 * ones). A seated player's d-pad up / down picks a line of their card; LB / RB or left / right change it (who they are:
 * a saved guest or "New guest"; their character); Y opens their name's on-screen keyboard; B leaves; Menu goes on.
 */
export function couchPress(s: CouchState, pad: number, button: number, ctx: CouchCtx): { state: CouchState; act: CouchAct } {
  const { looks, p1Look, max = COUCH_MAX } = ctx;
  const same = { state: s, act: null };
  if (pad === s.p1Pad) return same;
  const i = s.guests.findIndex((g) => g.pad === pad);
  const taken = (but: number) => [p1Look, ...s.guests.filter((_, k) => k !== but).map((g) => g.look)];
  const put = (g: CouchGuest, saved = s.saved) => {
    const guests = s.guests.slice();
    guests[i] = g;
    return { state: { ...s, guests, saved }, act: null };
  };
  if (i < 0) {
    if (button !== PAD.a || s.guests.length + 1 >= max) return same;
    const rec = s.saved.find((r) => !s.guests.some((g) => g.id === r.id)) ?? null;
    const look = stepLook(looks, p1Look, 1, taken(-1));
    const seated: CouchState = { ...s, guests: [...s.guests, { pad, look, id: null, name: '', row: 'look' }] };
    seated.guests[seated.guests.length - 1] = asGuest(seated, seated.guests.length - 1, rec, looks, taken(-1));
    return { state: seated, act: null };
  }
  const guest = s.guests[i]!;
  if (guest.typing) return typeName(s, i, button, ctx, put);
  if (button === PAD.b) return { state: { ...s, guests: s.guests.filter((_, k) => k !== i) }, act: null };
  if (button === PAD.start) return { state: s, act: 'go' };
  if (button === PAD.y) return put({ ...guest, typing: startTyping(guest.name) });
  if (button === PAD.up || button === PAD.down) {
    const row = guest.row === 'who' ? 'look' : 'who';
    return put({ ...guest, row });
  }
  const dir = button === PAD.lb || button === PAD.left ? -1 : button === PAD.rb || button === PAD.right ? 1 : 0;
  if (!dir) return same;
  // LB / RB always change the character; the d-pad's left and right change the line it is on.
  if (guest.row === 'look' || button === PAD.lb || button === PAD.rb) return put({ ...guest, look: stepLook(looks, guest.look, dir, taken(i)) });
  // Who: the saved guests nobody else is playing, then "New guest".
  const options: (GuestRecord | null)[] = [...s.saved.filter((r) => !s.guests.some((g, k) => k !== i && g.id === r.id)), null];
  const at = Math.max(0, options.findIndex((r) => (r?.id ?? null) === guest.id));
  const next = options[(at + dir + options.length) % options.length]!;
  return put(asGuest(s, i, next, looks, taken(i)));
}

/** A press while guest `i`'s keyboard is open: typing, Done (the name, if it may be one), or Forget this guest. */
function typeName(s: CouchState, i: number, button: number, ctx: CouchCtx, put: (g: CouchGuest, saved?: GuestRecord[]) => { state: CouchState; act: CouchAct }): { state: CouchState; act: CouchAct } {
  const guest = s.guests[i]!;
  const r = typeKey(guest.typing!, button);
  if (r.forget) {
    if (!guest.id) return put({ ...guest, typing: { ...r.typing, problem: 'A new guest: nothing to forget' } });
    const saved = s.saved.filter((g) => g.id !== guest.id);
    const rest = { ...s, saved, guests: s.guests.filter((_, k) => k !== i) };
    const { typing: _, ...g } = guest;
    return put({ ...g, id: null, name: freshName(rest) }, saved);
  }
  if (!r.done) return put({ ...guest, typing: r.typing });
  const problem = ctx.filtered ? guestNameProblem(r.typing.text, ctx.filtered) : 'One moment…';
  if (problem) return put({ ...guest, typing: { ...r.typing, problem } });
  const name = tidyName(r.typing.text);
  const { typing: _, ...g } = guest;
  // Renamed: kept at once, with their character (a new guest becomes a saved one).
  const id = guest.id ?? (ctx.newId ?? guestId)();
  const saved = guest.id ? s.saved.map((rec) => (rec.id === id ? { ...rec, name } : rec)) : [{ id, name, look: guest.look }, ...s.saved].slice(0, GUESTS_KEPT);
  return put({ ...g, id, name }, saved);
}

/** Guest `pad`'s name as typed on a real keyboard (its keyboard open). */
export function typeOnKeyboard(s: CouchState, pad: number, text: string): CouchState {
  const i = s.guests.findIndex((g) => g.pad === pad);
  const g = s.guests[i];
  if (!g?.typing) return s;
  const guests = s.guests.slice();
  guests[i] = { ...g, typing: { at: g.typing.at, text: text.slice(0, 16) } };
  return { ...s, guests };
}

/** Guest `pad`'s keyboard closed without a change. */
export function closeKeyboard(s: CouchState, pad: number): CouchState {
  const i = s.guests.findIndex((g) => g.pad === pad);
  const g = s.guests[i];
  if (!g?.typing) return s;
  const { typing: _, ...rest } = g;
  const guests = s.guests.slice();
  guests[i] = rest;
  return { ...s, guests };
}

/** Guest `pad`'s keyboard cursor on key `at` (a click on it). */
export function pointKey(s: CouchState, pad: number, at: number): CouchState {
  const i = s.guests.findIndex((g) => g.pad === pad);
  const g = s.guests[i];
  if (!g?.typing) return s;
  const guests = s.guests.slice();
  guests[i] = { ...g, typing: { ...g.typing, at } };
  return { ...s, guests };
}

/**
 * Continue: the seats a match takes from the screen (couchSeats.ts setCouchLineup; Player 1 on the keyboard and mouse,
 * or on their controller), and seat 1's guests with these first (a new guest saved now).
 */
export function finishCouch(s: CouchState, newId: () => string = guestId): { seats: CouchSeat[]; saved: GuestRecord[] } {
  const played = s.guests.map((g) => ({ id: g.id ?? newId(), name: g.name, look: g.look }));
  return {
    seats: [{ pad: s.p1Pad ?? 'none' }, ...s.guests.map((g, k) => ({ pad: g.pad, look: g.look, name: g.name, guest: played[k]!.id }))],
    saved: rememberGuests(s.saved, played),
  };
}

/** The screen as it opens: Player 1 on `p1Pad`; the players a match last took from it, while their controllers are here. */
export function openingState(p1Pad: number | null, pads: readonly number[], looks: readonly string[], saved: GuestRecord[] = [], last = couchLineup()): CouchState {
  const s: CouchState = { p1Pad, guests: [], saved };
  for (const g of (last ?? []).slice(1)) {
    if (typeof g.pad !== 'number' || g.pad === p1Pad || !pads.includes(g.pad) || s.guests.length >= COUCH_MAX - 1) continue;
    const rec = saved.find((r) => r.id === g.guest) ?? null;
    const look = g.look && looks.includes(g.look) ? g.look : (looks[0] ?? '');
    s.guests.push({ pad: g.pad, look, id: rec?.id ?? null, name: rec?.name ?? freshName(s), row: 'look' });
  }
  return s;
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
  /** Whose guests these are: the signed-in account's id, or null (this browser's). */
  account: string | null;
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
  let state = openingState(d.p1Pad, standardPads(), d.looks, loadGuests(d.account));
  // The chat's name filter, for a typed name (it loads with the chat, not with the menu).
  let filtered: ((name: string) => boolean) | null = null;
  void import('@tiletrigger/shared/chat').then((m) => (filtered = m.nameFiltered), () => undefined);
  const ctx = (): CouchCtx => ({ looks: d.looks, p1Look: d.look, filtered });
  const grid = make('div', { class: 'couch-grid', id: 'couch-grid' });
  const go = make('button', { type: 'button', class: 'couch-go primary', id: 'couch-go' });
  const root = make(
    'div',
    { class: 'couch-body', id: 'couch-screen' },
    make('p', { class: 'couch-sub', textContent: 'Each player picks who they are and a character on their own controller, then Continue to pick the match.' }),
    grid,
    make('div', { class: 'couch-foot' }, go),
  );
  const finish = () => {
    const { seats, saved } = finishCouch(state);
    saveGuests(d.account, saved);
    state = { ...state, saved };
    d.go(seats);
  };
  go.addEventListener('click', finish);

  const pic = (look: string): HTMLImageElement => {
    const img = make('img', { class: 'couch-pic', alt: '' });
    void d.portrait(look).then((src) => (img.src = src), () => undefined);
    return img;
  };
  const padLabel = (pad: number) => `Controller ${standardPads().indexOf(pad) + 1 || pad + 1}`;
  /** The real keyboard types into the open name of this player's card (the last one opened by a click). */
  let keyed: number | null = null;
  const keyboard = (guest: CouchGuest, n: number): HTMLElement => {
    const t = guest.typing!;
    const input = make('input', { type: 'text', class: 'couch-type', id: `couch-type-${n}`, value: t.text, maxLength: 16, spellcheck: false, autocomplete: 'off' });
    input.setAttribute('aria-label', `Player ${n}'s name`);
    input.addEventListener('input', () => {
      state = typeOnKeyboard(state, guest.pad, input.value);
      typedEl.textContent = state.guests.find((g) => g.pad === guest.pad)?.typing?.text ?? '';
    });
    input.addEventListener('keydown', (e) => {
      // (The menu's own keys don't see the typing.)
      e.stopPropagation();
      if (e.key === 'Enter') press(guest.pad, PAD.start);
      else if (e.key === 'Escape') {
        state = closeKeyboard(state, guest.pad);
        keyed = null;
        draw();
      }
    });
    const typedEl = make('span', { class: 'couch-typed', textContent: t.text });
    const keys = make('div', { class: 'couch-keys' });
    KEY_ROWS.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) keys.append(key(guest.pad, r * row.length + c, row[c]!, t.at));
    });
    const actions = make('div', { class: 'couch-keys actions' });
    KEY_ACTIONS.forEach((a, k) => actions.append(key(guest.pad, KEY_ROWS.length * 10 + k, a === 'Forget' ? 'Forget this guest' : a, t.at, a === 'Forget' && !guest.id)));
    const panel = make(
      'div',
      { class: 'couch-keyboard', id: `couch-keyboard-${n}` },
      make('label', { class: 'couch-type-line' }, input, typedEl),
      keys,
      actions,
      make('small', { class: 'couch-device', textContent: 'D-pad move · A type · B delete · X space · Menu done' }),
    );
    if (t.problem) panel.append(make('p', { class: 'couch-problem', role: 'alert', textContent: t.problem }));
    if (keyed === guest.pad) queueMicrotask(() => {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
    return panel;
  };
  const key = (pad: number, at: number, label: string, cur: number, off = false): HTMLElement => {
    const b = make('button', { type: 'button', class: `couch-key${at === cur ? ' on' : ''}${label.length > 1 ? ' wide' : ''}`, textContent: label, disabled: off });
    b.dataset.at = String(at);
    b.addEventListener('click', () => {
      state = pointKey(state, pad, at);
      press(pad, PAD.a);
    });
    return b;
  };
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
      if (guest.typing) {
        cards.push(make('div', { class: 'couch-card seated typing', id }, make('h3', { textContent: `Player ${i + 1}: name` }), keyboard(guest, i + 1)));
        continue;
      }
      const step = (label: string, title: string, row: CouchGuest['row'], dir: 1 | -1) => {
        const b = make('button', { type: 'button', class: 'couch-step', title, textContent: label });
        b.addEventListener('click', () => {
          if (guest.row !== row) press(guest.pad, PAD.up);
          press(guest.pad, dir < 0 ? PAD.left : PAD.right);
        });
        return b;
      };
      const rename = make('button', { type: 'button', class: 'couch-rename link', textContent: 'Rename' });
      const leave = make('button', { type: 'button', class: 'couch-leave', textContent: 'Leave' });
      rename.addEventListener('click', () => {
        keyed = guest.pad;
        press(guest.pad, PAD.y);
      });
      leave.addEventListener('click', () => press(guest.pad, PAD.b));
      cards.push(
        make(
          'div',
          { class: 'couch-card seated', id },
          make('h3', { textContent: `Player ${i + 1}` }),
          pic(guest.look),
          make('span', { class: `couch-row couch-who${guest.row === 'who' ? ' on' : ''}` }, step('‹', 'Previous saved guest', 'who', -1), make('b', { class: 'couch-name', textContent: guest.name }), step('›', 'Next saved guest', 'who', 1)),
          make('small', { class: 'couch-kind', textContent: guest.id ? 'Saved guest' : 'New guest' }),
          make('span', { class: `couch-row couch-look${guest.row === 'look' ? ' on' : ''}` }, step('‹', 'Previous character (their LB)', 'look', -1), make('span', { textContent: d.lookName(guest.look) }), step('›', 'Next character (their RB)', 'look', 1)),
          make('small', { class: 'couch-device', textContent: `${padLabel(guest.pad)} · ↑↓ line · ←→ change · Y rename · B leave` }),
          make('span', { class: 'couch-acts' }, rename, leave),
        ),
      );
    }
    grid.replaceChildren(...cards);
    const n = state.guests.length + 1;
    go.textContent = n > 1 ? `Continue · ${n} players` : 'Continue · just me';
    go.disabled = state.guests.some((g) => g.typing);
    root.dataset.players = String(n);
  };
  const press = (pad: number, button: number) => {
    const r = couchPress(state, pad, button, ctx());
    if (r.state !== state) {
      // A rename or Forget is kept at once.
      if (r.state.saved !== state.saved) saveGuests(d.account, r.state.saved);
      if (!r.state.guests.some((g) => g.pad === keyed && g.typing)) keyed = null;
      state = r.state;
      draw();
    }
    if (r.act === 'go') finish();
  };

  // The controllers, read every frame while the screen is up: a button counts as it goes down (one held from the
  // menu before doesn't). Player 1's controller is the menu's (frontEnd.ts onPad) and is skipped here.
  const held = new Map<number, Set<number>>();
  const watched = [PAD.a, PAD.b, PAD.x, PAD.y, PAD.lb, PAD.rb, PAD.up, PAD.down, PAD.left, PAD.right, PAD.start];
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
