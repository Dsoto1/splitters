import { describe, expect, it } from 'vitest';
import { FLAG_CARRIED, FLAG_DROPPED, FLAG_HOME, type Faction, type GameEvent, type MapDocument, type ModeSnapshot } from '@tiletrigger/shared';
import { ModeHud } from '../src/game/modeHud.ts';
import { SessionAudio } from '../src/game/sessionAudio.ts';
import type { AudioSystem } from '../src/audio/audio.ts';
import type { Hud } from '../src/game/hud.ts';

/** MODE-SCREEN (docs/QUEUE.md, "Mode review"): what the screen and the announcer say in the modes. */
const TEAMS: Faction[] = [
  { id: 'a', name: 'Alpha', color: '#ff8a3a' } as Faction,
  { id: 'b', name: 'Bravo', color: '#5ab0ff' } as Faction,
];

/** A seat's mode HUD without a scene (as modeHudUseKey.test.ts): its messages, status line and markers. */
function seat(mode: string, team: Faction, entities: unknown[] = []) {
  (globalThis as { document?: unknown }).document ??= { createElement: () => ({ classList: { toggle: () => {} } }) };
  const messages: string[] = [];
  let status = '';
  let markers: { id: string; label: string }[] = [];
  const hud = {
    box: { append: () => {} },
    waitLabel: '',
    useKey: () => 'F',
    team: () => team,
    name: (s: number | null) => `P${s}`,
    size: () => ({ w: 1280, h: 720 }),
    showMessage: (text: string) => messages.push(text),
    setModeScores: () => {},
    setModeStatus: (html: string) => (status = html),
    setModeMarkers: (m: { id: string; label: string }[]) => (markers = m),
    modeStatusBottom: () => 0,
  } as unknown as Hud;
  const view = { project: (p: { x: number }) => ({ x: 640 + p.x * 20, y: 360 }) };
  const m = new ModeHud(hud, view as never, { entities } as unknown as MapDocument, TEAMS, mode, () => 0, { visuals: {} } as unknown as ModeHud);
  return {
    m,
    messages,
    see: (md: object) => {
      m.snapshot({ ts: [0, 0], ...md } as ModeSnapshot);
      m.frame([], { x: 0, y: 1.6, z: 0 }, 0, 0);
    },
    say: (...evs: object[]) => evs.forEach((e) => m.event(e as GameEvent)),
    status: () => status.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ''),
    marker: (id: string) => markers.find((x) => x.id === id)?.label,
  };
}

describe('Capture the Flag: your own flag has to be home for you to score', () => {
  const flags = [0, 1].map((i) => ({ kind: 'flag', team: TEAMS[i]!.id, position: [20 * i - 10, 0, 0], radius: 2 }));
  /** Player 0 carries the other team's flag; their own is `state`. */
  const carrying = (mine: 0 | 1, state: number) => ({
    fl: [0, 1].map((i) => (i === mine ? [i, state, state === FLAG_HOME ? 20 * i - 10 : 25, 0, 0, state === FLAG_CARRIED ? 7 : -1, state === FLAG_DROPPED ? 20 : 0] : [i, FLAG_CARRIED, 0, 0, 0, 0, 0])),
  });

  for (const mine of [0, 1] as const) {
    it(`team ${mine + 1}: the marker at your base and your flag's line say so while it is away, and "Home" again the moment it is back`, () => {
      const s = seat('core.ctf', TEAMS[mine]!, flags);
      s.see(carrying(mine, FLAG_HOME));
      expect(s.marker('base')).toMatch(/^Home · /);
      expect(s.status()).not.toContain('back first');
      for (const away of [FLAG_CARRIED, FLAG_DROPPED]) {
        s.see(carrying(mine, away));
        expect(s.marker('base')).toMatch(/^Get your flag back first · /);
        expect(s.status()).toContain('You have it, get yours back first');
        s.see(carrying(mine, FLAG_HOME));
        expect(s.marker('base')).toMatch(/^Home · /);
        expect(s.status()).not.toContain('back first');
      }
    });

    it(`team ${mine + 1}: the messages as you take theirs, lose yours and get it back`, () => {
      const s = seat('core.ctf', TEAMS[mine]!, flags);
      const take = { e: 'flag', a: 'take', team: TEAMS[1 - mine]!.id, s: 0 };
      s.see(carrying(mine, FLAG_HOME));
      s.say(take);
      s.see(carrying(mine, FLAG_CARRIED));
      s.say(take, { e: 'flag', a: 'take', team: TEAMS[mine]!.id, s: 7 });
      s.see(carrying(mine, FLAG_HOME));
      s.say({ e: 'flag', a: 'return', team: TEAMS[mine]!.id, s: 3 });
      expect(s.messages).toEqual([
        'You have the flag! Take it home!',
        'You have the flag! Get yours back first, then score',
        'Your flag has been taken! Get it back to score',
        'Your flag is back: take theirs home!',
      ]);
    });
  }

  it('someone who carries nothing reads what they did', () => {
    const s = seat('core.ctf', TEAMS[0]!, flags);
    s.see({ fl: [[0, FLAG_CARRIED, 0, 0, 0, 7, 0], [1, FLAG_HOME, 0, 0, 0, -1, 0]] });
    s.say({ e: 'flag', a: 'take', team: 'a', s: 7 }, { e: 'flag', a: 'return', team: 'a', s: 3 });
    expect(s.messages).toEqual(['Your flag has been taken!', 'Your flag has been returned']);
    expect(s.marker('base')).toBeUndefined();
  });
});

describe('Breakthrough: the voice says which side won the round', () => {
  const voice = () => {
    const said: string[] = [];
    const audio = { play: () => 1, speak: (id: string) => (said.push(id), 1), duration: () => 1 } as unknown as AudioSystem;
    const s = seat('core.breakthrough', TEAMS[0]!);
    const sfx = new SessionAudio(audio, () => 0);
    sfx.attackers = () => s.m.attackTeam;
    let now = 1000;
    /** The snapshot, then its event, as the page reads them; what the voice says of it. */
    const round = (attackers: 0 | 1, n: number, winner: 0 | 1) => {
      s.m.snapshot({ ts: [0, 0], bt: [n, 2, attackers, 0, 20, 0, 8, winner === attackers ? 1 : 2] } as unknown as ModeSnapshot);
      said.length = 0;
      now += 20000;
      sfx.event({ e: 'bt', a: 'round', n, team: TEAMS[winner]!.id } as GameEvent, () => [], now);
      for (let t = 0; t < 40; t++) sfx.tick((now += 100));
      return said.filter((l) => /_win$/.test(l));
    };
    return { round, sfx };
  };

  it('a win and a hold, in the first round and with the sides swapped', () => {
    const { round } = voice();
    expect(round(0, 1, 0)).toEqual(['attackers_win']);
    expect(round(0, 1, 1)).toEqual(['defenders_win']);
    expect(round(1, 2, 1)).toEqual(['attackers_win']);
    expect(round(1, 2, 0)).toEqual(['defenders_win']);
  });

  it('for someone who joined in the second round, and in the first round of the next match', () => {
    const { round, sfx } = voice();
    expect(round(1, 2, 1)).toEqual(['attackers_win']);
    sfx.event({ e: 'bt', a: 'start', n: 2, team: TEAMS[1]!.id } as GameEvent, () => [], 100000);
    expect(round(0, 1, 1)).toEqual(['defenders_win']);
    expect(round(0, 1, 0)).toEqual(['attackers_win']);
  });
});
