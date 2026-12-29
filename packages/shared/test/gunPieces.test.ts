import { describe, expect, it } from 'vitest';
import { GUN_ITEMS, parseClientMessage } from '../src/index.ts';
import { chosenOptic, cleanOpticChoices } from '../src/sim/opticChoice.ts';
import { gunPieceKinds, gunPiecesOn, takesCompact } from '../src/sim/gunPieces.ts';
import { attachmentsOn } from '../src/sim/attachments.ts';
import { WEAPON_OPTICS } from '../src/content/optics.generated.ts';
import { CORE_WEAPONS } from '../src/sim/weaponTable.ts';

const list = (n: number, p: string) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${p}.g${i}`, 'holo']));
const optics = (m: object) => parseClientMessage(JSON.stringify({ t: 'optics', ...m }));

describe('gun pieces: stocks, charms, finishes and the compact scope in the picks list', () => {
  it('keeps those a gun takes and leaves out the rest', () => {
    const good = { 'core.rifle-st': 'heavystock', 'core.rifle-fi': 'forest', 'core.pistol-ch': 'bell', 'core.rifle': 'compact' };
    expect(cleanOpticChoices({ ...good, 'core.machine_pistol-st': 'heavystock', 'core.katana-fi': 'sand', 'core.rifle-ch': 'bell', 'core.pistol': 'compact', 'core.smg-fi': 'bell', 'core.smg-st': 'nope' })).toEqual(good);
    expect(gunPieceKinds('core.machine_pistol', 'stock')).toEqual(['lightstock']);
    expect(gunPiecesOn('core.rifle', good)).toEqual({ stock: 'heavystock', finish: 'forest' });
    expect(gunPieceKinds('constructor', 'finish')).toEqual([]);
  });

  it("doesn't count them toward a gun's three attachments, and they change nothing of a shot", () => {
    const three = { 'core.rifle-mz': 'suppressor', 'core.rifle-ub': 'foregrip', 'core.rifle-sr': 'laser' };
    const all = cleanOpticChoices({ 'core.rifle-st': 'lightstock', 'core.rifle-fi': 'snow', ...three });
    expect(all).toMatchObject(three);
    expect(attachmentsOn('core.rifle', all)).toEqual(attachmentsOn('core.rifle', three));
  });

  it('has the compact scope read as the 2x optic, on every gun that takes that one and no other', () => {
    expect(chosenOptic('core.rifle', { 'core.rifle': 'compact' })).toBe('x2');
    expect(chosenOptic('core.pistol', { 'core.pistol': 'compact' })).toBe(WEAPON_OPTICS['core.pistol']?.default ?? null);
    for (const [id, w] of Object.entries(WEAPON_OPTICS)) expect(takesCompact(id, 'compact'), id).toBe((w.allowed as readonly string[]).includes('x2'));
  });

  it('has a gun for every stock, charm and finish among the items', () => {
    for (const slot of ['stock', 'charm', 'finish'] as const) {
      const taken = new Set(Object.keys(CORE_WEAPONS).flatMap((id) => gunPieceKinds(id, slot)));
      expect([...taken].sort()).toEqual(GUN_ITEMS.filter((i) => i.slot === slot).map((i) => i.id).sort());
    }
  });

  it('joins the second list a message brings to the first, each at most 64', () => {
    expect(Object.keys((optics({ op: list(64, 'a'), op2: list(64, 'b') }) as { op: object }).op)).toHaveLength(128);
    expect(optics({ op: { 'a.b': 'holo' }, op2: { 'a.b': 'reddot', 'c.d': 'x2' } })).toEqual({ t: 'optics', op: { 'a.b': 'holo', 'c.d': 'x2' } });
    // A second list that is no good costs nothing of the first.
    for (const bad of [list(65, 'b'), 'x', { K: 'y' }, null]) expect(optics({ op: { 'a.b': 'holo' }, op2: bad })).toEqual({ t: 'optics', op: { 'a.b': 'holo' } });
    expect(optics({ op: {} })).toEqual({ t: 'optics', op: {} });
    const hello = parseClientMessage(JSON.stringify({ t: 'hello', protocol: 5, name: 'A', op: list(64, 'a'), op2: list(3, 'b') })) as { op: object; op2?: object };
    expect(Object.keys(hello.op)).toHaveLength(67);
    expect(hello.op2).toBeUndefined();
  });
});
