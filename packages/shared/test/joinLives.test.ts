import { beforeAll, expect, it } from 'vitest';
import { BT_ROUND_PLAYING, DEFAULT_RULES, initPhysics, type MapDocument } from '../src/index.ts';
import { BotFiller, Match, initNavigation, type BreakthroughMode, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/**
 * Breakthrough on an empty pool: nobody's coming or going gives the attack a life (docs/GAME_MODES.md, "Joining while
 * it plays"). Random orders of Spectate, Join game, lost links, returns by key and deaths, up to three in one tick (two
 * people press in the same moment, or a slow host reads a batch), the lives counted after each. Seeded: the same games
 * every run. joinAgain.test.ts has the single cases; this one is for orders nobody thought of.
 */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const FILL = 6;
const GAMES = 24;
const MOMENTS = 24;

/** Yards in a row, one sector with its zone in the middle, three a side. */
function yards(): MapDocument {
  const map = makeMap(Array.from({ length: 5 }, (_, y) => ({ id: `y${y}`, tile: 'core.yard', x: 0, y, z: 0, rotation: 0 as const })), []);
  map.metadata.supportedModes = ['core.breakthrough'];
  const add = (e: object) => map.entities.push(e as MapDocument['entities'][number]);
  add({ id: 'sec', kind: 'sector', position: [0, 0, 0], yaw: 0, order: 1, name: 'One' });
  add({ id: 'obj', kind: 'objective', objective: 'zone', sector: 1, label: 'A', position: [0, 0, 16], yaw: 0, radius: 2, seconds: 60 });
  for (const x of [-2, 2]) {
    add({ id: `a${x + 2}`, kind: 'spawn', position: [x, 0, 0], yaw: 0, faction: null, sector: 1, side: 'attack' });
    add({ id: `d${x + 2}`, kind: 'spawn', position: [x, 0, 32], yaw: Math.PI, faction: null, sector: 1, side: 'defend' });
  }
  return map;
}

/** One game of random moments; what went wrong with the order that led there, or null. `bots`: they fill the places of whoever watches. */
function play(seed: number, bots: boolean): string | null {
  let r = seed * 7919;
  const rnd = () => (r = (r * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;

  const m = new Match(yards(), { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [3, 3], respawnDelayTicks: 30 }, 4);
  const mode = m.mode as unknown as BreakthroughMode;
  const filler = new BotFiller(m);
  const kill = (c: Combatant) => (m as unknown as { kill(v: Combatant, k: null, w: string): void }).kill(c, null, 'core.knife');
  const spectators = (m as unknown as { spectators: Map<number, { due?: boolean }> }).spectators;
  const attackers = () => m.combatants().filter((c) => c.faction === mode.attackers);
  /** The attack's lives: who stands or respawns, and who watches with a respawn paid for. */
  const lives = () => attackers().filter((c) => m.hasLife(c)).length + [...spectators.values()].filter((s) => s.due).length;
  const step = (n: number) => {
    for (let i = 0; i < n; i++) {
      for (const c of m.combatants()) if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });
      m.step();
      if (bots) filler.watch(FILL, new Set());
    }
  };

  const people = [m.addHuman('p0', undefined, mode.attackers)!.slot];
  filler.rebalance(FILL);
  for (const n of ['p1', 'p2']) people.push(m.takeOverBot(n, undefined, undefined, mode.attackers)!.slot);
  const keys = new Map(people.map((slot, i) => [slot, `key ${i}`]));
  const gone: string[] = [];
  step(5);
  // Half of them start with a respawn the pool has paid for.
  if (rnd() < 0.5) kill(attackers()[0]!);
  mode.pool = 0;

  const order: string[] = [];
  let due = lives();
  const say = (what: string, slot: number) => {
    const c = m.slots[slot];
    order.push(`tick ${m.tick}: ${what} ${slot} (${!c ? 'watching' : c.alive ? 'standing' : m.hasLife(c) ? 'respawning' : 'out'})`);
  };
  for (let k = 0; k < MOMENTS && mode.outcome === BT_ROUND_PLAYING; k++) {
    for (let n = 1 + Math.floor(rnd() * 3); n > 0; n--) {
      const what = pick(['watch', 'watch', 'join', 'join', 'fall', ...(bots ? ['drop', 'back'] : [])]);
      const playing = people.filter((p) => m.slots[p]?.kind === 'human');
      const watching = people.filter((p) => m.isSpectator(p));
      const standing = attackers().filter((c) => c.alive);
      // (A side nobody is left on is the warm-up again, with a full pool: another rule, left alone here.)
      if (what === 'watch' && playing.length && attackers().length > 1) {
        const p = pick(playing);
        say('watches', p);
        if (bots) filler.spectate(p, FILL);
        else m.spectate(p);
      } else if (what === 'join' && watching.length) {
        const p = pick(watching);
        say('joins', p);
        if (bots) filler.rejoin(p, FILL);
        else m.joinFromSpectating(p);
      } else if (what === 'fall' && standing.length > 1 && rnd() < 0.3) {
        const c = pick(standing);
        say('falls', c.slot);
        kill(c);
        due--;
      } else if (what === 'drop' && playing.length + watching.length > 1) {
        const p = pick([...playing, ...watching]);
        say('link closes', p);
        filler.hold(p, 'dropped', keys.get(p)!, FILL, 0.05);
        gone.push(keys.get(p)!);
        people.splice(people.indexOf(p), 1);
      } else if (what === 'back' && gone.length && !m.combatants().some((c) => c.away?.key === gone[0]) && attackers().some((c) => c.kind === 'bot' && !c.away)) {
        const key = gone.shift()!;
        const c = filler.join('back', undefined, FILL, undefined, [key])!;
        order.push(`tick ${m.tick}: back by ${key} at ${c.slot}`);
        if (c.faction === mode.attackers) {
          people.push(c.slot);
          keys.set(c.slot, key);
        }
      }
    }
    step(rnd() < 0.3 ? 32 : 1 + Math.floor(rnd() * 4));
    const now = mode.outcome === BT_ROUND_PLAYING ? lives() : 0;
    // With no bots a place left empty is a life the attack does without, until its player takes somebody's.
    if (!bots) due = Math.min(due, now);
    const out = attackers().filter((c) => !m.hasLife(c)).map((c) => c.slot).sort((a, b) => a - b);
    const fallen = [...mode.fallen].sort((a, b) => a - b);
    const wrong = now !== due ? `${now} lives, not ${due}` : mode.outcome === BT_ROUND_PLAYING && `${fallen}` !== `${out}` ? `on the list of the fallen: ${fallen}; out: ${out}` : mode.pool !== 0 ? `pool ${mode.pool}` : null;
    if (wrong) return `game ${seed}: ${wrong} | ${order.join('; ')}`;
  }
  return null;
}

it.each([['bots take the empty places', true], ['no bots', false]] as const)('coming and going on an empty pool, three at once, gives and takes no life: %s', { timeout: 60_000 }, (_, bots) => {
  const wrong = Array.from({ length: GAMES }, (_, i) => play(i + 1, bots)).filter((w) => w !== null);
  expect(wrong).toEqual([]);
});
