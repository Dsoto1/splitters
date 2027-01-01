import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_LOOKS, DEFAULT_RULES, careerSummary, emptyCareer, initPhysics, type Career, type GameEvent, type MatchSummary } from '@tiletrigger/shared';
import { Match, initNavigation, type Combatant } from '@tiletrigger/shared/match';
import { CareerTally } from '../src/game/careerTally.ts';
import { makeMap } from '../../shared/test/helpers.ts';
import { Device, careerOnHub, makeHub, openTab, signIn, until } from './saveHarness.ts';

/**
 * A won match of Holdout where the fallen turn, from the match itself to the career, for a guest and an account (the
 * real hub behind the client, saveHarness.ts): what was downed, the time and the match count; the win doesn't
 * (net/career.ts careerSummary); and no character earned before, by any way, is lost.
 */
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const RULES = { ...DEFAULT_RULES['core.zombies'], fall: 'turn' as const, timeLimitSeconds: 45 };
const DOWNED = 6;

/** Player 0's summary of a match they won: standing when the clock ran out, or as one of the turned who downed the last one up. */
function won(as: 'living' | 'turned'): { raw: MatchSummary; counted: MatchSummary } {
  const tiles = Array.from({ length: 36 }, (_, i) => ({ id: `y${i}`, tile: 'core.yard', x: i % 6, y: Math.floor(i / 6), z: 0, rotation: 0 }));
  const m: Any = new Match(makeMap(tiles as Any, [[0, 0, 0], [40, 0, 0], [0, 0, 40], [40, 0, 40]]), RULES, 1);
  const [me, other] = [m.addHuman('me') as Combatant, m.addHuman('other') as Combatant];
  const side = (s: number) => m.actors().find((c: Combatant) => c.slot === s)?.faction ?? null;
  const tally = new CareerTally(() => me.slot, (a, b) => !(side(a) && side(a) === side(b)), 0);
  let end: Any = null;
  let downed = 0;
  let ticks = 0;
  const step = () => {
    for (const c of m.actors()) if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });
    for (const e of m.step() as GameEvent[]) {
      tally.event(e);
      if (e.e === 'round_end') end ??= e;
    }
    ticks++;
  };
  while (!end && ticks < 60 * 90) {
    step();
    const zombie = m.actors().find((c: Combatant) => c.npc && c.alive);
    if (zombie && downed < DOWNED && me.alive && me.faction === 'living') {
      m.kill(zombie, me, 'core.pistol');
      downed++;
    }
    if (as === 'turned' && downed === DOWNED) {
      if (me.faction === 'living' && me.alive) m.kill(me, null, 'core.pistol');
      // (Past half a minute: a shorter match isn't one for the career.)
      else if (ticks > 60 * 35 && me.alive && other.alive && me.faction !== 'living') m.kill(other, me, 'core.claws');
    }
  }
  const raw = tally.finish(end, 'core.zombies', me.faction ?? null, (ticks / 60) * 1000, 'Sandgate')!;
  return { raw, counted: careerSummary(raw, RULES) };
}

const id = (name: string): string => CORE_LOOKS.find((l) => l.name === name)!.id;
const WAVES = ['Chilly Flakes', 'Inspector Bigotes', 'Cpl. Tinwhistle', 'Blix Orrin', 'Dog Tag Doyle'];
const line = (o: Partial<Career['modes'][string]>) => ({ matches: 0, wins: 0, kills: 0, deaths: 0, shots: 0, hits: 0, seconds: 0, ...o });
/** Every one of the five characters by its older way: wins in Zombies, matches and wins of Horde. */
const before: Career = { ...emptyCareer(), matches: 50, wins: 50, kills: 90, seconds: 30_000, points: 900, modes: { 'core.zombies': line({ matches: 25, wins: 25, kills: 90, seconds: 15_000 }), 'core.horde': line({ matches: 25, wins: 25, seconds: 15_000 }) } };
const has = (t: Awaited<ReturnType<typeof openTab>>) => t.now((m) => WAVES.filter((n) => m.career.myLock('character', id(n)) === null));

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

describe.each(['living', 'turned'] as const)('a match won as one of the %s', (as) => {
  let raw: MatchSummary;
  let counted: MatchSummary;
  beforeAll(() => void ({ raw, counted } = won(as)));

  it('is a win on the match\'s own card, and all but the win goes into the career', () => {
    expect(raw).toMatchObject({ mode: 'core.zombies', result: 'win', kills: as === 'living' ? DOWNED : DOWNED + 1 });
    expect(raw.seconds).toBeGreaterThan(30);
    expect(counted).toEqual({ ...raw, result: 'none' });
  });

  it('a guest: kills, time and the match count; what they had, they keep', async () => {
    const dev = new Device();
    dev.data.set('tiletrigger.career', JSON.stringify(before));
    const guest = await openTab(makeHub(), dev, null);
    expect(has(guest)).toEqual(WAVES);
    guest.now((m) => m.career.recordMatch(counted));
    const zombies = guest.now((m) => m.career.myCareer().career).modes['core.zombies'];
    expect(zombies).toMatchObject({ matches: 26, wins: 25, kills: 90 + raw.kills, seconds: 15_000 + raw.seconds });
    expect(has(guest)).toEqual(WAVES);
  });

  it('an account: the same on the hub and on another device', async () => {
    const hub = makeHub();
    const dev = new Device();
    dev.data.set('tiletrigger.career', JSON.stringify(before));
    const here = await openTab(hub, dev, 'acctA');
    await signIn(here);
    expect(has(here)).toEqual(WAVES);
    here.now((m) => m.career.recordMatch(counted));
    await until(() => careerOnHub(hub, 'acctA').matches, 51);
    expect(careerOnHub(hub, 'acctA')).toMatchObject({ wins: 50, kills: 90 + raw.kills, seconds: 30_000 + raw.seconds });
    expect(careerOnHub(hub, 'acctA').modes['core.zombies']).toMatchObject({ matches: 26, wins: 25, kills: 90 + raw.kills, seconds: 15_000 + raw.seconds });
    expect(has(here)).toEqual(WAVES);
    const there = await openTab(hub, new Device(), 'acctA');
    await signIn(there);
    expect(has(there)).toEqual(WAVES);
  });
});
