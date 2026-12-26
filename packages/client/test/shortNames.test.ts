import { CORE_LOOKS, PLAYER_NPC_LOOKS } from '@tiletrigger/shared';
import { describe, expect, it } from 'vitest';
import { shortName } from '../src/frontend/design/shortNames.ts';

/** What a character is called on their tile and on EQUIP (design/shortNames.ts). A new character needs nothing here, unless it says their name is taken, or too long. */
const listed = [...CORE_LOOKS.filter((l) => !l.variantOf && !l.npcOnly), ...PLAYER_NPC_LOOKS].map(({ id, name }) => ({ id, name, short: shortName(id, name) }));

describe('the short names in Characters', () => {
  it("are the owner's pictures' own", () => {
    const by = new Map(listed.map((l) => [l.id, l.short]));
    expect(['core.aztecjaguar', 'core.t350', 'core.crewpilot', 'core.flamingo', 'core.crystalalien', 'core.cyberlion', 'core.gladiator', 'core.chimp'].map((id) => by.get(id))).toEqual(['Balam', 'T-350', 'Juno', 'Rio', 'Quartzanox', 'Cyber Lion', 'Decimus', 'Ziggy']);
  });

  it('are nobody else’s, and made of the words of the name', () => {
    const owners = new Map<string, string[]>();
    for (const { id, short } of listed) owners.set(short, [...(owners.get(short) ?? []), id]);
    expect([...owners].filter(([, ids]) => ids.length > 1)).toEqual([]);
    expect(listed.filter(({ name, short }) => !short || !short.split(' ').every((w) => name.split(/\s+/).includes(w)))).toEqual([]);
  });

  it('stand on a tile: fourteen letters, in one line or two', () => {
    const lines = (short: string) => (short.length <= 14 ? 1 : Math.max(...short.split(' ').map((w) => w.length)) <= 14 ? 2 : 3);
    expect(listed.filter(({ short }) => lines(short) > 2).map((l) => l.short)).toEqual([]);
    expect(listed.filter(({ id, short }) => lines(short) > 1 && !id.startsWith('npc:')).map((l) => l.short)).toEqual(['Biker Gang Girl']);
  });

  it('are the whole name where only that tells who: a variant, an enemy', () => {
    expect(shortName('core.chimp_ninja', 'Ninja Ziggy', true)).toBe('Ninja Ziggy');
    expect(shortName('npc:trooper', 'Zombie Trooper')).toBe('Zombie Trooper');
  });
});
