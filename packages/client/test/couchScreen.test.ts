import { describe, expect, it } from 'vitest';
import { PICK_COLS, allReady, couchHold, couchPress, couchTap, finishCouch, gunSight, openGuns, openPicker, openingState, ownPicks, padsGone, pickSections, stepLook, type CouchCtx, type CouchGun, type CouchState } from '../src/frontend/couchScreen.ts';
import { DEFAULT_CONTROLS, KEY_ACTIONS, KEY_ROWS } from '../src/couchGuests.ts';
import { lineupPads } from '../src/couchSeats.ts';
import { PAD } from '../src/inputMode.ts';

// The couch screen (docs/SPLIT_SCREEN.md section 3): who sits where, on which controller, as whom.
const looks = ['a', 'b', 'c'];
const empty: CouchState = { p1Pad: null, guests: [], saved: [] };
let ids = 0;
const ctx: CouchCtx = { looks, p1Look: 'a', max: 2, filtered: (n) => /badword/i.test(n), newId: () => `id${++ids}`, classes: ['medic', 'runner'] };
const fresh = { controls: DEFAULT_CONTROLS, ready: false };
const press = (s: CouchState, pad: number, ...buttons: number[]) => buttons.reduce((st, b) => couchPress(st, pad, b, ctx).state, s);
const ACTION = KEY_ROWS.length * 10;
/** The d-pad presses from key `at` to the key `ch` (down from the actions lands on the top row, under the action). */
function route(at: number, ch: string): number[] {
  const to = KEY_ROWS.join('').indexOf(ch);
  const out: number[] = [];
  let r = Math.floor(at / 10);
  let c = at % 10;
  if (at >= ACTION) {
    out.push(PAD.down);
    r = 0;
    c = Math.min(9, Math.round(((at - ACTION + 0.5) * 10) / KEY_ACTIONS.length - 0.5));
  }
  const tr = Math.floor(to / 10);
  const tc = to % 10;
  const n = (k: number, b: number) => Array.from({ length: Math.abs(k) }, () => b);
  return [...out, ...n(tr - r, tr > r ? PAD.down : PAD.up), ...n(tc - c, tc > c ? PAD.right : PAD.left)];
}

describe('couch screen', () => {
  it('A on a free controller seats Player 2 as a new guest, with a character Player 1 is not playing', () => {
    const r = couchPress(empty, 0, PAD.a, ctx);
    expect(r.state.guests).toEqual([{ pad: 0, look: 'b', id: null, name: 'Guest 1', row: 'look', ...fresh }]);
    expect(r.act).toBeNull();
  });

  it('four on a screen: three guests join on their own controllers, a fifth controller does not', () => {
    const four = { ...ctx, max: 4, looks: ['a', 'b', 'c', 'd', 'e'] };
    const s = [0, 1, 2, 3].reduce((st, pad) => couchPress(st, pad, PAD.a, four).state, empty);
    expect(s.guests.map((g) => g.pad)).toEqual([0, 1, 2]);
    expect(new Set(s.guests.map((g) => g.look)).size).toBe(3);
    expect(s.guests.map((g) => g.look)).not.toContain('a');
  });

  it('a saved guest comes back first, with their character when it is free', () => {
    const saved = [{ id: 'kim', name: 'Kim', look: 'c' }, { id: 'jo', name: 'Jo', look: 'a' }];
    expect(couchPress({ ...empty, saved }, 0, PAD.a, ctx).state.guests[0]).toMatchObject({ id: 'kim', name: 'Kim', look: 'c' });
    // Jo's character is Player 1's: they get another.
    const jo = press({ ...empty, saved: [saved[1]!] }, 0, PAD.a);
    expect(jo.guests[0]).toMatchObject({ id: 'jo', name: 'Jo', look: 'b' });
  });

  it("Player 1's controller never joins, and seats run out at the most that can play", () => {
    expect(couchPress({ ...empty, p1Pad: 0 }, 0, PAD.a, ctx).state.guests).toEqual([]);
    const one = press(empty, 1, PAD.a);
    expect(couchPress(one, 2, PAD.a, ctx).state).toBe(one);
  });

  it('LB / RB step the character past the ones taken; B leaves; Menu goes on', () => {
    const s = press(empty, 1, PAD.a);
    expect(press(s, 1, PAD.rb).guests[0]!.look).toBe('c');
    expect(press(s, 1, PAD.lb).guests[0]!.look).toBe('c');
    expect(press(s, 1, PAD.b).guests).toEqual([]);
    // Menu goes on once everyone is ready; until then it says who isn't.
    expect(couchPress(s, 1, PAD.start, ctx).act).toBe('wait');
    expect(couchPress(couchHold(s, 1), 1, PAD.start, ctx).act).toBe('go');
    expect(couchPress(s, 3, PAD.b, ctx).state).toBe(s);
  });

  it("the d-pad picks the card's line; on who, left and right go through the saved guests, then New guest", () => {
    const saved = [{ id: 'kim', name: 'Kim', look: 'c' }, { id: 'jo', name: 'Jo' }];
    const s = press({ ...empty, saved }, 1, PAD.a);
    expect(s.guests[0]).toMatchObject({ name: 'Kim', row: 'look' });
    const who = press(s, 1, PAD.up);
    expect(who.guests[0]!.row).toBe('who');
    expect(press(who, 1, PAD.right).guests[0]).toMatchObject({ id: 'jo', name: 'Jo', look: 'c' });
    expect(press(who, 1, PAD.right, PAD.right).guests[0]).toMatchObject({ id: null, name: 'Guest 1' });
    expect(press(who, 1, PAD.left).guests[0]).toMatchObject({ id: null });
    // On the character line, left and right change the character.
    expect(press(s, 1, PAD.right).guests[0]!.look).toBe('b');
  });

  it('Y opens the name keyboard: typed with the d-pad and A, kept at once, a new guest saved', () => {
    let s = press(empty, 1, PAD.a, PAD.y);
    expect(s.guests[0]!.typing).toEqual({ text: 'Guest 1', at: ACTION + KEY_ACTIONS.indexOf('Done') });
    // Delete it all, then type "Sam" with the d-pad and A.
    s = press(s, 1, ...Array.from({ length: 7 }, () => PAD.b));
    expect(s.guests[0]!.typing!.text).toBe('');
    for (const ch of 'SAM') s = press(s, 1, ...route(s.guests[0]!.typing!.at, ch), PAD.a);
    expect(s.guests[0]!.typing!.text).toBe('Sam');
    const done = couchPress(s, 1, PAD.start, ctx).state;
    expect(done.guests[0]).toMatchObject({ name: 'Sam', id: expect.stringMatching(/^id/) });
    expect(done.guests[0]!.typing).toBeUndefined();
    expect(done.saved).toEqual([{ id: done.guests[0]!.id, name: 'Sam', look: 'b', controls: DEFAULT_CONTROLS }]);
  });

  it("a name the filter masks, or none, isn't taken; renaming a saved guest keeps their record", () => {
    const saved = [{ id: 'kim', name: 'Kim', look: 'c' }];
    let s = press({ ...empty, saved }, 1, PAD.a, PAD.y);
    s = { ...s, guests: [{ ...s.guests[0]!, typing: { text: 'BadWord', at: 0 } }] };
    expect(press(s, 1, PAD.start).guests[0]!.typing!.problem).toBe("That name isn't allowed");
    s = { ...s, guests: [{ ...s.guests[0]!, typing: { text: '  ', at: 0 } }] };
    expect(press(s, 1, PAD.start).guests[0]!.typing!.problem).toBe('Type a name');
    s = { ...s, guests: [{ ...s.guests[0]!, typing: { text: ' Kimberly  ', at: 0 } }] };
    const done = press(s, 1, PAD.start);
    expect(done.saved).toEqual([{ id: 'kim', name: 'Kimberly', look: 'c' }]);
    expect(done.guests[0]).toMatchObject({ id: 'kim', name: 'Kimberly' });
  });

  it('the name filter not loaded yet: Done waits', () => {
    let s = press(empty, 1, PAD.a, PAD.y);
    s = couchPress(s, 1, PAD.start, { ...ctx, filtered: null }).state;
    expect(s.guests[0]!.typing!.problem).toBe('One moment…');
  });

  it('Forget this guest takes them off seat 1\'s list; the seat goes on as a new guest', () => {
    const saved = [{ id: 'kim', name: 'Kim', look: 'c' }, { id: 'jo', name: 'Jo' }];
    let s = press({ ...empty, saved }, 1, PAD.a, PAD.y);
    s = press(s, 1, PAD.right); // Done → Forget
    s = press(s, 1, PAD.a);
    expect(s.saved).toEqual([{ id: 'jo', name: 'Jo' }]);
    expect(s.guests[0]).toMatchObject({ id: null, name: 'Guest 1', look: 'c' });
    expect(s.guests[0]!.typing).toBeUndefined();
  });

  it('holding A makes a player ready (not with a panel or their keyboard open); B then un-readies, and the card waits', () => {
    const s = press(empty, 1, PAD.a);
    expect(allReady(s)).toBe(false);
    const ready = couchHold(s, 1);
    expect(ready.guests[0]!.ready).toBe(true);
    expect(allReady(ready)).toBe(true);
    // Ready: the card's lines stay as they are; B un-readies (it doesn't leave).
    expect(couchPress(ready, 1, PAD.right, ctx).state).toBe(ready);
    expect(press(ready, 1, PAD.b).guests[0]).toMatchObject({ ready: false, pad: 1 });
    expect(couchHold(press(s, 1, PAD.x), 1).guests[0]!.ready).toBe(false);
    expect(couchHold(press(s, 1, PAD.y), 1).guests[0]!.ready).toBe(false);
    expect(couchHold(s, 9)).toBe(s);
  });

  it('the class line: the classes, then none (picked in the match)', () => {
    const s = press(empty, 1, PAD.a, PAD.down);
    expect(s.guests[0]!.row).toBe('class');
    expect(press(s, 1, PAD.right).guests[0]!.cls).toBe('medic');
    expect(press(s, 1, PAD.right, PAD.right).guests[0]!.cls).toBe('runner');
    expect(press(s, 1, PAD.right, PAD.right, PAD.right).guests[0]!.cls).toBeUndefined();
    expect(press(s, 1, PAD.left).guests[0]!.cls).toBe('runner');
    // No classes: no class line (down from the character is their sights).
    expect(couchPress(press(empty, 1, PAD.a), 1, PAD.down, { ...ctx, classes: [] }).state.guests[0]!.row).toBe('sight');
  });

  describe('sights per gun', () => {
    const guns: CouchGun[] = [
      { id: 'core.m4', name: 'M4', choices: [{ id: 'irons', name: 'Iron sights' }, { id: 'reddot', name: 'Red dot' }, { id: 'holo', name: 'Holographic' }] },
      { id: 'core.awp', name: 'AWP', choices: [{ id: 'sniper', name: 'Sniper scope' }, { id: 'x2', name: '2×' }] },
    ];
    const gctx: CouchCtx = { ...ctx, guns, p1Picks: { 'core.awp': 'x2' } };
    const go = (s: CouchState, ...b: number[]) => b.reduce((st, x) => couchPress(st, 1, x, gctx).state, s);
    const onSights = press(empty, 1, PAD.a, PAD.down, PAD.down);

    it("a gun's sight: their own pick, else their Sights line's where the gun takes it (or Player 1's pick), else its own", () => {
      expect(gunSight({}, guns[0]!)).toBe('irons');
      expect(gunSight({ sight: 'holo' }, guns[0]!)).toBe('holo');
      expect(gunSight({ sight: 'holo' }, guns[1]!)).toBe('sniper');
      expect(gunSight({ sight: 'p1' }, guns[1]!, gctx.p1Picks)).toBe('x2');
      expect(gunSight({ sight: 'holo', picks: { 'core.m4': 'reddot' } }, guns[0]!)).toBe('reddot');
      expect(ownPicks({ sight: 'holo', picks: { 'core.m4': 'reddot', 'core.awp': 'sniper' } }, guns)).toBe(1);
    });

    it('a tap of A on the Sights line opens the list: up and down a gun, left and right its sight; B keeps them', () => {
      const open = couchTap(onSights, 1, gctx);
      expect(open.guests[0]!.guns).toBe(0);
      expect(couchHold(open, 1)).toBe(open);
      const m4 = go(open, PAD.right);
      expect(m4.guests[0]!.picks).toEqual({ 'core.m4': 'reddot' });
      // Back round to what the Sights line gives: no pick of their own left.
      expect(go(open, PAD.right, PAD.right, PAD.right).guests[0]!.picks).toBeUndefined();
      const both = go(m4, PAD.down, PAD.left);
      expect(both.guests[0]!.picks).toEqual({ 'core.m4': 'reddot', 'core.awp': 'x2' });
      expect(go(both, PAD.down).guests[0]!.guns).toBe(0);
      const shut = go(both, PAD.b);
      expect(shut.guests[0]!.guns).toBeUndefined();
      expect(shut.guests[0]!.picks).toEqual({ 'core.m4': 'reddot', 'core.awp': 'x2' });
      // Continue takes them to the match and the saved guest.
      const done = finishCouch(shut, () => 'gnew');
      expect(done.seats[1]!.picks).toEqual({ 'core.m4': 'reddot', 'core.awp': 'x2' });
      expect(done.saved[0]!.picks).toEqual({ 'core.m4': 'reddot', 'core.awp': 'x2' });
      expect(press({ ...empty, saved: done.saved }, 1, PAD.a).guests[0]!.picks).toEqual({ 'core.m4': 'reddot', 'core.awp': 'x2' });
      // Not over another panel; not from the character line (that's the picker's).
      expect(openGuns(go(onSights, PAD.x), 1).guests[0]!.guns).toBeUndefined();
    });

    it("a saved guest's picks are kept as the list closes", () => {
      const saved = [{ id: 'kim', name: 'Kim', look: 'c' }];
      const s = press({ ...empty, saved }, 1, PAD.a, PAD.down, PAD.down);
      const after = go(couchTap(s, 1, gctx), PAD.right, PAD.b);
      expect(after.saved[0]!.picks).toEqual({ 'core.m4': 'reddot' });
    });
  });

  it("the sights line (their loadout): each gun's own, then the optics and Player 1's picks; kept on Continue", () => {
    const s = press(empty, 1, PAD.a, PAD.down, PAD.down);
    expect(s.guests[0]!.row).toBe('sight');
    expect(s.guests[0]!.sight).toBeUndefined();
    expect(press(s, 1, PAD.right).guests[0]!.sight).toBe('reddot');
    expect(press(s, 1, PAD.left).guests[0]!.sight).toBe('p1');
    expect(press(s, 1, PAD.left, PAD.right).guests[0]!.sight).toBeUndefined();
    const done = finishCouch(press(s, 1, PAD.right, PAD.right), () => 'gnew');
    expect(done.seats[1]!.sight).toBe('holo');
    expect(done.saved[0]!.sight).toBe('holo');
    // A saved guest brings theirs back; down from the sights wraps to who they are.
    const back = press({ ...empty, saved: done.saved }, 1, PAD.a);
    expect(back.guests[0]!.sight).toBe('holo');
    expect(press(s, 1, PAD.down).guests[0]!.row).toBe('who');
  });

  it('X opens the controls panel: up and down a line, left and right change it; closing keeps a saved guest\'s at once', () => {
    const saved = [{ id: 'kim', name: 'Kim' }];
    let s = press({ ...empty, saved }, 1, PAD.a, PAD.x);
    expect(s.guests[0]!.panel).toBe(0);
    s = press(s, 1, PAD.right, PAD.right); // Look speed 1 → 1.2
    expect(s.guests[0]!.controls.look).toBe(1.2);
    s = press(s, 1, PAD.down, PAD.down, PAD.down, PAD.a); // Invert look: on
    expect(s.guests[0]!.controls.invert).toBe(true);
    s = press(s, 1, PAD.up, PAD.up, PAD.up, PAD.up, PAD.left); // Up from Look speed: Vibration, off
    expect(s.guests[0]!.controls.rumble).toBe(false);
    s = press(s, 1, PAD.b);
    expect(s.guests[0]!.panel).toBeUndefined();
    expect(s.saved[0]!.controls).toMatchObject({ look: 1.2, invert: true, rumble: false });
  });

  it('A on Vibration asks the screen to test their controller; it changes nothing', () => {
    let s = press(empty, 1, PAD.a, PAD.x, PAD.up); // the panel, up from Look speed: Vibration
    expect(s.guests[0]!.panel).toBe(5);
    const r = couchPress(s, 1, PAD.a, ctx);
    expect(r.act).toBe('test');
    expect(r.state).toBe(s);
    // Only Vibration's A tests; elsewhere A still changes the line, and nobody else's controller tests it.
    s = press(s, 1, PAD.down); // Look speed
    expect(couchPress(s, 1, PAD.a, ctx).act).toBeNull();
    expect(couchPress(s, 2, PAD.a, ctx).act).not.toBe('test');
  });

  it('a saved guest brings back their class and controls', () => {
    const controls = { ...DEFAULT_CONTROLS, deadzone: 0.2 };
    const s = press({ ...empty, saved: [{ id: 'kim', name: 'Kim', cls: 'runner', controls }] }, 1, PAD.a);
    expect(s.guests[0]).toMatchObject({ cls: 'runner', controls });
    // On to a new guest: the defaults, no class.
    const n = press(s, 1, PAD.up, PAD.right);
    expect(n.guests[0]).toMatchObject({ id: null, controls: DEFAULT_CONTROLS });
    expect(n.guests[0]!.cls).toBeUndefined();
  });

  describe('the character picker', () => {
    // 12 characters in two sections (seven and five), Player 1 on 'a'; Player 2 seated on 'b', with a saved guest on 'k'.
    const many = 'abcdefghijkl'.split('');
    const pctx: CouchCtx = { ...ctx, looks: many, sections: [{ id: 'one', label: 'One', looks: many.slice(0, 7) }, { id: 'two', label: 'Two', looks: [...many.slice(7), 'locked'] }] };
    const seated: CouchState = { p1Pad: null, guests: [{ pad: 0, look: 'b', id: null, name: 'Guest 1', row: 'look', ...fresh }], saved: [{ id: 'kim', name: 'Kim', look: 'k' }] };
    const go = (s: CouchState, ...buttons: number[]) => buttons.reduce((st, b) => couchPress(st, 0, b, pctx).state, s);
    const at = (s: CouchState) => s.guests[0]!.picking;

    it('its sections: Recent (their character, then the saved guests\'), then Character Select\'s with only what they can pick', () => {
      expect(pickSections(seated, 0, pctx).map((x) => [x.id, x.looks.join('')])).toEqual([['recent', 'bk'], ['one', 'abcdefg'], ['two', 'hijkl']]);
      expect(pickSections(seated, 0, { ...ctx, looks: many }).map((x) => x.id)).toEqual(['recent', 'all']);
    });

    it('a tap of A on the character line opens it on their character; not on another line, nor once ready', () => {
      const open = couchTap(seated, 0, pctx);
      expect(at(open)).toEqual({ sec: 0, at: 0 });
      expect(couchTap({ ...seated, guests: [{ ...seated.guests[0]!, row: 'who' }] }, 0, pctx)).toEqual({ ...seated, guests: [{ ...seated.guests[0]!, row: 'who' }] });
      const ready = { ...seated, guests: [{ ...seated.guests[0]!, ready: true }] };
      expect(couchTap(ready, 0, pctx)).toBe(ready);
      // (A press alone, as when holding A to be ready, changes nothing.)
      expect(go(seated, PAD.a)).toEqual(seated);
      // While it is open, holding A doesn't ready them.
      expect(couchHold(open, 0)).toBe(open);
    });

    it('the d-pad walks the tiles and on into the next section; LB / RB jump a section; both wrap', () => {
      const open = go(couchTap(seated, 0, pctx), PAD.rb);
      expect(at(open)).toEqual({ sec: 1, at: 0 });
      expect(at(go(open, PAD.down))).toEqual({ sec: 1, at: PICK_COLS });
      // The short last row: down from a column it lacks lands on its last tile, then down again leaves the section.
      expect(at(go(open, PAD.right, PAD.right, PAD.right, PAD.down))).toEqual({ sec: 1, at: 6 });
      expect(at(go(open, PAD.right, PAD.right, PAD.right, PAD.down, PAD.down))).toEqual({ sec: 2, at: 1 });
      expect(at(go(open, PAD.left))).toEqual({ sec: 0, at: 1 });
      expect(at(go(open, PAD.up))).toEqual({ sec: 0, at: 0 });
      expect(at(go(open, PAD.lb, PAD.lb))).toEqual({ sec: 2, at: 0 });
      expect(at(go(open, PAD.rb, PAD.rb))).toEqual({ sec: 0, at: 0 });
      expect(at(go(open, PAD.rb, PAD.up))).toEqual({ sec: 1, at: 5 });
    });

    it("A picks the character under the cursor and closes it; not one another player has; B closes it unchanged", () => {
      const open = go(couchTap(seated, 0, pctx), PAD.rb, PAD.right, PAD.right);
      const picked = go(open, PAD.a);
      expect(picked.guests[0]).toEqual({ ...seated.guests[0]!, look: 'c' });
      // 'a' is Player 1's.
      const onA = go(open, PAD.left, PAD.left);
      expect(go(onA, PAD.a)).toEqual(onA);
      expect(go(open, PAD.b).guests[0]).toEqual(seated.guests[0]);
      // A click opens it too, and not over another panel.
      expect(at(openPicker(seated, 0, pctx))).toEqual({ sec: 0, at: 0 });
      const typing = go(seated, PAD.y);
      expect(openPicker(typing, 0, pctx)).toBe(typing);
    });
  });

  it('stepLook wraps both ways and keeps its place when nothing else is free', () => {
    expect(stepLook(looks, 'c', 1)).toBe('a');
    expect(stepLook(looks, 'a', -1)).toBe('c');
    expect(stepLook(['a', 'b'], 'b', 1, ['a'])).toBe('b');
  });

  it("Continue: the match's seats (Player 1 on the keyboard or their controller, then each guest's, named), and the guests saved newest first", () => {
    const saved = [{ id: 'jo', name: 'Jo' }, { id: 'kim', name: 'Kim', look: 'c' }];
    const controls = { ...DEFAULT_CONTROLS, look: 1.5 };
    const s: CouchState = { p1Pad: 1, saved, guests: [{ pad: 0, look: 'b', id: 'kim', name: 'Kim', row: 'look', controls, ready: true, cls: 'medic' }] };
    const r = finishCouch(s, () => 'new');
    expect(r.seats).toEqual([{ pad: 1 }, { pad: 0, look: 'b', name: 'Kim', guest: 'kim', cls: 'medic', controls }]);
    expect(r.saved).toEqual([{ id: 'kim', name: 'Kim', look: 'b', cls: 'medic', controls }, { id: 'jo', name: 'Jo' }]);
    const added = finishCouch({ p1Pad: null, saved: [], guests: [{ pad: 0, look: 'b', id: null, name: 'Guest 1', row: 'look', ...fresh }] }, () => 'new');
    expect(added.seats[1]).toEqual({ pad: 0, look: 'b', name: 'Guest 1', guest: 'new', controls: DEFAULT_CONTROLS });
    expect(added.saved).toEqual([{ id: 'new', name: 'Guest 1', look: 'b', controls: DEFAULT_CONTROLS }]);
  });

  it('opening again keeps the players whose controllers are still here, as the guests they were', () => {
    const saved = [{ id: 'kim', name: 'Kim' }];
    const last = [{ pad: 'none' as const }, { pad: 2, look: 'c', name: 'Kim', guest: 'kim' }];
    expect(openingState(null, [0, 2], looks, saved, last).guests).toEqual([{ pad: 2, look: 'c', id: 'kim', name: 'Kim', row: 'look', ...fresh }]);
    // Forgotten since: a new guest.
    expect(openingState(null, [0, 2], looks, [], last).guests[0]).toMatchObject({ id: null, name: 'Guest 1' });
    expect(openingState(null, [0], looks, saved, last).guests).toEqual([]);
    expect(openingState(2, [2], looks, saved, last).guests).toEqual([]);
  });

  it("a match takes the screen's controllers only for its number of players; one gone keeps its seat", () => {
    const seats = [{ pad: 'none' as const }, { pad: 1 }];
    expect(lineupPads(2, [0, 1], seats)).toEqual({ pads: ['none', 1], missing: [] });
    // (A chosen controller gone keeps its seat, which waits for it: padLineup.test.ts.)
    expect(lineupPads(2, [0], seats)).toEqual({ pads: ['none', 1], missing: [1] });
    expect(lineupPads(3, [0, 1], seats)).toBeNull();
    expect(lineupPads(2, [0, 1], null)).toBeNull();
  });
});

describe('the couch screen: a controller gone or replaced at its index starts afresh (GPT audit I03)', () => {
  const g = (index: number, id: string) => ({ index, id, connected: true });
  it('said gone (even if back by the next poll) or another name at the index: gone; the same controller stays', () => {
    const names = new Map([[0, 'Pad A'], [1, 'Pad B']]);
    expect([...padsGone([g(0, 'Pad A'), g(1, 'Pad B')], names, new Set())]).toEqual([]);
    expect([...padsGone([g(0, 'Pad A'), g(1, 'Pad B')], names, new Set([1]))]).toEqual([1]);
    expect([...padsGone([g(0, 'Pad A'), g(1, 'Pad C')], names, new Set())]).toEqual([1]);
    // Swapped: both.
    expect([...padsGone([g(0, 'Pad B'), g(1, 'Pad A')], names, new Set())].sort()).toEqual([0, 1]);
    // New at an index nobody had: not gone (it joins as ever).
    expect([...padsGone([g(0, 'Pad A'), g(1, 'Pad B'), g(2, 'Pad D')], names, new Set())]).toEqual([]);
  });
});
