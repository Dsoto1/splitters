import { describe, expect, it } from 'vitest';
import type { GameEvent } from '@tiletrigger/shared';
import { STREAK_REWARDS } from '@tiletrigger/shared';
import { streakLine } from '../src/game/ownLines.ts';
import { SeatPlayer } from '../src/game/seatPlayer.ts';

/** A further player on the screen reads their own kill streak and healing, as Player 1 does; nobody else's. */
describe('a further seat’s own streak and healing lines', () => {
  const key = 0;
  const reward = STREAK_REWARDS[key]!;
  const shown = (ev: object): string[] => {
    const lines: string[] = [];
    const hud = { showMessage: (t: string) => lines.push(`msg ${t}`), pickup: (t: string) => lines.push(`pickup ${t}`), say: (s: number, t: string) => lines.push(`say ${s} ${t}`), rewound: (back: boolean) => lines.push(`rewound ${back}`), name: (s: number) => `P${s}` };
    const seat = Object.create(SeatPlayer.prototype) as SeatPlayer;
    Object.defineProperties(seat, { slot: { value: 6 }, modeHud: { value: null }, seat: { value: { hud } } });
    seat.event(ev as GameEvent);
    return lines;
  };

  it('their streak', () => {
    expect(shown({ e: 'streak', s: 6, r: key })).toEqual([`msg ${reward.name}! ${reward.kills} kill streak`]);
    expect(shown({ e: 'streak', s: 0, r: key })).toEqual([]);
  });

  it('healing they get, give, and do to themselves', () => {
    expect(shown({ e: 'heal', s: 2, t: 6, n: 20 })).toEqual(['pickup P2 healed you +20']);
    expect(shown({ e: 'heal', s: 6, t: 2, n: 20 })).toEqual(['pickup Healed P2 +20']);
    expect(shown({ e: 'heal', s: 6, t: 6, n: 20 })).toEqual(['pickup +20 health']);
    expect(shown({ e: 'heal', s: 2, t: 3, n: 20 })).toEqual([]);
  });

  it('a Rewind Mine under them: sent back, nowhere to go back to, somebody else', () => {
    const p = [0, 0, 0];
    expect(shown({ e: 'rewind', s: 2, p, t: [[6, p, p]] })).toEqual(['rewound true']);
    expect(shown({ e: 'rewind', s: 6, p, t: [], none: [6] })).toEqual(['rewound false']);
    expect(shown({ e: 'rewind', s: 6, p, t: [[2, p, p]], none: [3] })).toEqual([]);
    expect(shown({ e: 'rewind', s: 6, p, t: [], pop: 1 })).toEqual([]);
  });
});

/** The first player's page says everybody's, by name; an enemy's says so (in Zombies and co-op a squadmate's said it too). */
it('a kill streak in the feed: your own on your HUD, a friend\'s by name, an enemy\'s marked', () => {
  const lines: string[] = [];
  const hud = { showMessage: (t: string) => void lines.push(`msg ${t}`), pickup: () => {}, say: (s: number, t: string) => void lines.push(`say ${s} ${t}`), rewound: () => {}, name: (s: number) => `P${s}` };
  const reward = STREAK_REWARDS[0]!;
  for (const s of [0, 1, 2]) streakLine({ e: 'streak', s, r: 0 }, 0, hud, (slot) => (slot === 1 ? 'friend' : 'enemy'));
  streakLine({ e: 'streak', s: 1, r: 99 }, 0, hud, () => 'friend');
  expect(lines).toEqual([`msg ${reward.name}! 3 kill streak`, `say 1 ${reward.name} (3 kill streak)`, `say 2 ${reward.name} (3 kill streak) — enemy`]);
});
