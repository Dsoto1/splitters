import { beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyCareer, getWeapon, openPicks, parseClientMessage } from '@tiletrigger/shared';
import { attachmentChoices } from '@tiletrigger/shared/attachments';
import { FINISH_GUNS } from '@tiletrigger/shared/gunPieceSeats';
import { cleanOpticChoices } from '@tiletrigger/shared/opticChoice';

const store = new Map<string, string>();
const page = { search: '' };
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
vi.stubGlobal('location', page);
const prefs = await import('../src/opticPrefs.ts');
const { opticChoices, opticFor, ownOpticsChanged, picksFor, seatPicks, setRosterOptics } = await import('../src/game/optics.ts');
const { hasPicks, pieceSeats, pieceSig, piecesFor, pickedPieceModels } = await import('../src/game/gunPieces.ts');
const { attachmentSig } = await import('../src/game/attachments.ts');

const rifle = { id: 'core.rifle' };
let career = emptyCareer();
const start = (search: string, picks: Record<string, string>) => {
  store.clear();
  store.set('tiletrigger.optics', JSON.stringify(picks));
  page.search = search;
  career = emptyCareer();
  prefs.resetOpticPrefsCache();
  prefs.setPicksRule((op) => openPicks(op, { career }));
  setRosterOptics([], 0);
};
const mine = { 'core.rifle': 'compact', 'core.rifle-mz': 'suppressor', 'core.rifle-st': 'lightstock', 'core.rifle-fi': 'sand', 'core.smg': 'holo' };
const today = { 'core.rifle-mz': 'suppressor', 'core.smg': 'holo' };

describe('gun items behind their switch', () => {
  beforeEach(() => start('', mine));

  it('off: nothing of them is drawn, sent or read, on you or on others, and your list stays whole', () => {
    setRosterOptics([{ slot: 3, op: mine }], 0);
    expect(prefs.usedPicks()).toEqual(today);
    expect(prefs.opticsHello()).toEqual({ op: today });
    for (const slot of [undefined, 3]) {
      expect(piecesFor(rifle, slot)).toEqual({});
      expect(opticFor(rifle, slot)?.id).toBe('irons');
      expect(attachmentSig(rifle, slot)).toBe('suppressor///');
    }
    expect(pickedPieceModels()).toEqual([]);
    expect(seatPicks(undefined, mine, {})).toEqual(today);
    expect(prefs.myOptics()).toEqual(mine);
  });

  it('shows the pause menu\'s Loadout… row for a gun that takes only a finish while they are on, and not while they are off', () => {
    const only = Object.keys(FINISH_GUNS).map(getWeapon).filter((d) => !opticChoices(d).length && !attachmentChoices(d.id).length);
    expect(only.length).toBeGreaterThan(0);
    for (const d of only) expect(hasPicks(d), d.id).toBe(false);
    expect(hasPicks(getWeapon('core.rifle'))).toBe(true);
    start('?gunitems=1', {});
    for (const d of only) expect(hasPicks(d), d.id).toBe(true);
    expect(hasPicks(getWeapon('core.katana'))).toBe(false);
  });

  it('on: only what you have earned; earning more brings it in and tells the listeners', () => {
    start('?gunitems=1', mine);
    expect(piecesFor(rifle)).toEqual({ finish: 'sand' });
    expect(opticFor(rifle)?.id).toBe('irons');
    const told = vi.fn(() => ownOpticsChanged());
    const off = prefs.onOpticsChange(told);
    prefs.picksRuleChanged();
    expect(told).not.toHaveBeenCalled();
    career = { ...career, points: 1_000_000 };
    prefs.picksRuleChanged();
    expect(told).toHaveBeenCalledTimes(1);
    expect(piecesFor(rifle)).toEqual({ stock: 'lightstock', finish: 'sand', compact: true });
    expect(opticFor(rifle)).toMatchObject({ id: 'x2', compact: true });
    expect(pieceSig(rifle)).not.toBe('');
    off();
  });

  it("on: others' are drawn as the roster has them, whatever you have earned", () => {
    start('?gunitems=1', {});
    setRosterOptics([{ slot: 3, op: { ...mine, 'core.rifle-fi': 'snow' } }], 0);
    expect(piecesFor(rifle, 3)).toEqual({ stock: 'lightstock', finish: 'snow', compact: true });
    expect(piecesFor(rifle)).toEqual({});
    expect(picksFor(3)['core.rifle-fi']).toBe('snow');
  });

  it('sends a host up to 128, those every version knows first, and an older host still gets those', () => {
    const old = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`core.g${i}`, 'holo']));
    const items = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`core.g${i}-fi`, 'sand']));
    const m = prefs.picksMessage({ ...old, ...items });
    expect(Object.keys(m.op)).toHaveLength(64);
    expect(m.op).toMatchObject(old);
    expect(Object.keys(m.op2!)).toHaveLength(56);
    expect((parseClientMessage(JSON.stringify({ t: 'optics', ...m })) as { op: object }).op).toEqual({ ...old, ...items });
    const long = Object.fromEntries(Array.from({ length: 78 }, (_, i) => [`core.g${i}`, 'holo']));
    expect(Object.keys(prefs.picksMessage(long).op2!)).toHaveLength(14);
    expect(prefs.picksMessage({ a: 'holo' })).toEqual({ op: { a: 'holo' } });
  });

  it('arrives at the match whole: what the page uses is what a host keeps', () => {
    start('?gunitems=all', mine);
    const got = parseClientMessage(JSON.stringify({ t: 'optics', ...prefs.opticsHello() })) as { op: unknown };
    expect(cleanOpticChoices(got.op)).toEqual(mine);
  });

  it('puts one mesh a piece on the gun, a plate over the cut where it needs one, and the scope on the 2x mount', () => {
    expect(pieceSeats('core.rifle', { stock: 'heavystock', compact: true }).map((s) => s.piece)).toEqual(['stock_plate', 'stock_heavy', 'scope_compact']);
    expect(pieceSeats('core.smg', { charm: 'bell' }).map((s) => s.piece)).toEqual(['charm_bell']);
    expect(pieceSeats('core.katana', { stock: 'heavystock', charm: 'bell' })).toEqual([]);
  });
});
