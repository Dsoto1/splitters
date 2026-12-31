import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES, NPC_ID_BASE, TURNED_CLAWS, TURNED_SIDES, matchName } from '@tiletrigger/shared';
import { Hud, waitLabelOf, weaponLabel } from '../src/game/hud.ts';

const TURNED = { ...DEFAULT_RULES['core.zombies'], fall: 'turn' as const };

/** Slot 0 stands with the living, 1 has turned; the first NPC is a zombie, the second isn't. */
function hud(): Hud {
  const roster = new Map([[0, { slot: 0, team: TURNED_SIDES[0].id }], [1, { slot: 1, team: TURNED_SIDES[1].id }]]);
  const h = Object.create(Hud.prototype, { roster: { value: roster }, teams: { value: TURNED_SIDES } }) as Hud;
  h.npcZombie = (id) => id === NPC_ID_BASE;
  return h;
}

describe('what somebody struck with', () => {
  it('is claws for a zombie and for a player who turned, and the knife for anybody else', () => {
    const h = hud();
    const said = (by: number | null, w = TURNED_CLAWS) => weaponLabel(h.struckWith(by, w));
    expect([said(1), said(NPC_ID_BASE)]).toEqual(['Claws', 'Claws']);
    const knife = weaponLabel(TURNED_CLAWS);
    expect([said(0), said(NPC_ID_BASE + 1), said(7), said(null)]).toEqual([knife, knife, knife, knife]);
    // Thrown or fired while they still stood: it stays what it was.
    expect(h.struckWith(1, 'core.rifle')).toBe('core.rifle');
  });
});

describe('where the fallen turn', () => {
  it('goes by its own name, and says what happens to you once you are down', () => {
    expect([matchName(TURNED), matchName(DEFAULT_RULES['core.zombies']), matchName(DEFAULT_RULES['core.tdm'])]).toEqual(['Turned', 'Zombies', 'Team Deathmatch']);
    expect([waitLabelOf(TURNED), waitLabelOf(DEFAULT_RULES['core.zombies']), waitLabelOf(DEFAULT_RULES['core.tdm'])]).toEqual(['Rising as one of them…', 'Down: back at the next wave', 'Respawning…']);
  });
});
