import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTROLS, controlText, guestControls, stepControl, GUESTS_KEPT, GUEST_NAME_MAX, KEY_ACTIONS, KEY_ROWS, guestNameProblem, guestsKey, keyAt, newGuestName, newcomer, parseGuests, rememberGuests, startTyping, tidyName, typeKey } from '../src/couchGuests.ts';
import { PAD } from '../src/inputMode.ts';

// Split screen's saved guests and their name keyboard (docs/SPLIT_SCREEN.md section 3).
const ACTION = KEY_ROWS.length * 10;

describe('saved guests', () => {
  it("are kept per account, or in this browser's own list", () => {
    expect(guestsKey('abc')).toBe('tiletrigger.couchGuests.abc');
    expect(guestsKey(null)).toBe('tiletrigger.couchGuests');
  });

  it('read back leaves out anything malformed, repeats, and more than are kept', () => {
    expect(parseGuests('nope')).toEqual([]);
    expect(parseGuests('{"id":"a"}')).toEqual([]);
    const raw = JSON.stringify([{ id: 'a', name: 'Ann', look: 'x' }, { id: 'a', name: 'Again' }, { id: 'b' }, { id: 'c', name: 'C'.repeat(40), look: 3 }, null]);
    expect(parseGuests(raw)).toEqual([{ id: 'a', name: 'Ann', look: 'x' }, { id: 'c', name: 'C'.repeat(GUEST_NAME_MAX) }]);
    expect(parseGuests(JSON.stringify(Array.from({ length: 20 }, (_, i) => ({ id: `g${i}`, name: `G${i}` }))))).toHaveLength(GUESTS_KEPT);
  });

  it('after a match, the ones who played come first', () => {
    const list = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];
    expect(rememberGuests(list, [{ id: 'c', name: 'Cee', look: 'x' }]).map((g) => g.name)).toEqual(['Cee', 'A', 'B']);
  });

  it('who sits down in a running match is the guest who played last, on that controller; with none saved, nobody known', () => {
    expect(newcomer(2, [{ id: 'a', name: 'Ann', look: 'x' }, { id: 'b', name: 'B' }])).toMatchObject({ pad: 2, name: 'Ann', look: 'x' });
    expect(newcomer(0, [])).toEqual({ pad: 0 });
  });

  it('a new guest is the next free "Guest N"', () => {
    expect(newGuestName([])).toBe('Guest 1');
    expect(newGuestName(['Guest 1', 'Guest 3'])).toBe('Guest 2');
  });

  it('names: tidied, at most 16, through the name filter', () => {
    expect(tidyName('  Big \t  Al\u0007 ')).toBe('Big Al');
    expect(tidyName('x'.repeat(30))).toHaveLength(GUEST_NAME_MAX);
    const filtered = (n: string) => n.toLowerCase().includes('rude');
    expect(guestNameProblem('Rude Dude', filtered)).toBe("That name isn't allowed");
    expect(guestNameProblem('   ', filtered)).toBe('Type a name');
    expect(guestNameProblem('Sam', filtered)).toBeNull();
  });
});

describe('the name keyboard', () => {
  it('opens on Done with the name as it is', () => {
    const t = startTyping('Guest 1');
    expect(t.text).toBe('Guest 1');
    expect(keyAt(t.at)).toEqual({ action: 'Done' });
  });

  it('the d-pad wraps along a row and moves between the keys and the actions', () => {
    expect(typeKey({ text: '', at: 0 }, PAD.left).typing.at).toBe(9);
    expect(typeKey({ text: '', at: 9 }, PAD.right).typing.at).toBe(0);
    expect(typeKey({ text: '', at: 0 }, PAD.down).typing.at).toBe(10);
    expect(keyAt(typeKey({ text: '', at: 30 }, PAD.down).typing.at)).toEqual({ action: 'Space' });
    expect(keyAt(typeKey({ text: '', at: 39 }, PAD.down).typing.at)).toEqual({ action: 'Forget' });
    expect(typeKey({ text: '', at: ACTION }, PAD.up).typing.at).toBe(31);
    expect(typeKey({ text: '', at: ACTION }, PAD.down).typing.at).toBe(1);
    expect(keyAt(typeKey({ text: '', at: ACTION }, PAD.left).typing.at)).toEqual({ action: KEY_ACTIONS.at(-1) });
  });

  it('A types a capital to start a word, small letters after; X and Space a single space; B deletes', () => {
    const q = 10; // Q
    let t = typeKey({ text: '', at: q }, PAD.a).typing;
    t = typeKey(t, PAD.a).typing;
    expect(t.text).toBe('Qq');
    t = typeKey(t, PAD.x).typing;
    t = typeKey(t, PAD.x).typing;
    t = typeKey(t, PAD.a).typing;
    expect(t.text).toBe('Qq Q');
    expect(typeKey(t, PAD.b).typing.text).toBe('Qq ');
    expect(typeKey({ text: '1'.repeat(GUEST_NAME_MAX), at: 0 }, PAD.a).typing.text).toHaveLength(GUEST_NAME_MAX);
  });

  it('Menu or the Done key is done; the Forget key forgets', () => {
    expect(typeKey({ text: 'x', at: 0 }, PAD.start)).toMatchObject({ done: true });
    expect(typeKey({ text: 'x', at: ACTION + KEY_ACTIONS.indexOf('Done') }, PAD.a)).toMatchObject({ done: true });
    expect(typeKey({ text: 'x', at: ACTION + KEY_ACTIONS.indexOf('Forget') }, PAD.a)).toMatchObject({ forget: true });
    expect(typeKey({ text: 'xy', at: ACTION + KEY_ACTIONS.indexOf('Delete') }, PAD.a).typing.text).toBe('x');
  });
});

describe("a guest's controls", () => {
  it('read back clamped, anything missing from the defaults', () => {
    expect(guestControls({ look: 9, deadzone: 0.01, invert: true, assist: 'nope', rumble: 'x' }, DEFAULT_CONTROLS)).toEqual({ ...DEFAULT_CONTROLS, look: 3, deadzone: 0.05, invert: true });
    expect(guestControls(null, DEFAULT_CONTROLS)).toEqual(DEFAULT_CONTROLS);
  });

  it('step within their ranges; switches turn; aim assist goes round', () => {
    expect(stepControl({ ...DEFAULT_CONTROLS, look: 2.95 }, 'look', 1).look).toBe(3);
    expect(stepControl({ ...DEFAULT_CONTROLS, aim: 0.2 }, 'aim', -1).aim).toBe(0.2);
    expect(stepControl(DEFAULT_CONTROLS, 'deadzone', 1).deadzone).toBe(0.16);
    expect(stepControl(DEFAULT_CONTROLS, 'invert', -1).invert).toBe(true);
    expect(stepControl(DEFAULT_CONTROLS, 'assist', -1).assist).toBe('high');
    expect(stepControl(DEFAULT_CONTROLS, 'assist', 1).assist).toBe('off');
    expect(controlText(DEFAULT_CONTROLS, 'deadzone')).toBe('15%');
    expect(controlText(DEFAULT_CONTROLS, 'look')).toBe('1.0×');
    expect(controlText(DEFAULT_CONTROLS, 'rumble')).toBe('On');
  });
});
