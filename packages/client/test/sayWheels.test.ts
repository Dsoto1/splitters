import { describe, expect, it } from 'vitest';
import { ORDER_KINDS, PING, PING_KINDS, PING_KIND_BASE, QUICK_MESSAGES, SAY_FOLLOW, SAY_HOLD, SQUAD_SPACINGS } from '@tiletrigger/shared';
import { CHAT_WHEEL_TYPE, chatEntries, orderEntries, orderOfPick, pingEntries, squadCallout } from '../src/game/sayWheels.ts';

describe("the order, quick-chat and ping wheels' entries (the first player's and a split-screen player's)", () => {
  it('the order wheel: every order, the current one ringed, Defend dimmed where the mode has no objective, one spacing entry named for what it does', () => {
    const e = orderEntries('normal', 'hold', true);
    expect(e.map((x) => x.name)).toEqual(['Follow me', 'Hold here', 'Go there', 'Attack that', 'Defend the objective', 'Regroup', 'Spread out']);
    expect(e.filter((x) => x.held).map((x) => x.name)).toEqual(['Hold here']);
    expect(e.filter((x) => x.empty).map((x) => x.name)).toEqual(['Defend the objective']);
    expect(e.every((x) => x.weaponId === '' && x.ammo)).toBe(true);
    // A pick is the order's place, from 1.
    expect(e.map((x) => orderOfPick(x.code))).toEqual([...ORDER_KINDS]);
    expect(orderOfPick(null)).toBeUndefined();
    // Spread out already: the entry tightens them up. An objective mode dims nothing; no order ringed.
    const spread = orderEntries('spread', null, false);
    expect(spread.at(-1)).toMatchObject({ name: 'Stay tight', ammo: 'Closer together' });
    expect(spread.some((x) => x.empty || x.held)).toBe(false);
  });

  it('the quick-chat wheel: the quick messages by number, the two that order bots say so, and a slice to type only where asked', () => {
    const e = chatEntries(false);
    expect(e.map((x) => x.name)).toEqual([...QUICK_MESSAGES]);
    expect(e.map((x) => x.code)).toEqual(QUICK_MESSAGES.map((_, i) => i + 1));
    expect(e.filter((x) => x.ammo).map((x) => x.code)).toEqual([SAY_FOLLOW, SAY_HOLD]);
    expect(chatEntries(true).at(-1)).toMatchObject({ code: CHAT_WHEEL_TYPE, name: 'Type…' });
  });

  it('the ping wheel: Mark and every callout; the quick messages as a last slice only where asked', () => {
    const e = pingEntries(false);
    expect(e.map((x) => x.code)).toEqual([PING, ...PING_KINDS.map((_, i) => PING_KIND_BASE + i)]);
    expect(e[0]!.name).toBe('Mark');
    expect(e.every((x) => x.name && x.ammo)).toBe(true);
    expect(pingEntries(true).at(-1)).toMatchObject({ code: CHAT_WHEEL_TYPE, name: 'Quick chat…' });
  });

  it("a squad's news in the feed: a leader's order and the squad's answer, not the match's own orders", () => {
    const k = (kind: (typeof ORDER_KINDS)[number]) => ORDER_KINDS.indexOf(kind);
    expect(squadCallout({ e: 'squad', a: 'order', s: 3, k: k('hold') })).toEqual({ slot: 3, text: 'Hold here!' });
    expect(squadCallout({ e: 'squad', a: 'order', s: 3, k: k('hold'), auto: 1 })).toBeNull();
    expect(squadCallout({ e: 'squad', a: 'ack', s: 5, k: k('hold') })).toEqual({ slot: 5, text: 'Holding here!' });
    // Spacing: the order is named for what was asked (`n`: the spacing it set), the answer for what they now do.
    expect(squadCallout({ e: 'squad', a: 'order', s: 3, k: k('spacing'), n: SQUAD_SPACINGS.indexOf('spread') })).toEqual({ slot: 3, text: 'Spread out!' });
    expect(squadCallout({ e: 'squad', a: 'order', s: 3, k: k('spacing'), n: SQUAD_SPACINGS.indexOf('tight') })).toEqual({ slot: 3, text: 'Stay tight!' });
    expect(squadCallout({ e: 'squad', a: 'ack', s: 5, k: k('spacing'), n: SQUAD_SPACINGS.indexOf('tight') })).toEqual({ slot: 5, text: 'Tightening up!' });
    expect(squadCallout({ e: 'squad', a: 'lead', s: 3, sq: 1, n: 4 })).toBeNull();
    expect(squadCallout({ e: 'squad', a: 'deny', s: 3, n: 0 })).toBeNull();
  });
});
