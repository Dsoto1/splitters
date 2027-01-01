import { beforeAll, describe, expect, it } from 'vitest';
import { CHECKPOINT_MAX_AGE_SECONDS, DEFAULT_RULES, agedCheckpoint, handoffKey, initPhysics, mayTakeOver, parseCheckpoint, rejoinDroppedHost, type GoneSoFar, type JoinTry, type MatchCheckpoint } from '../src/index.ts';
import { BotFiller, HostControl, Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * GPT audit HC03 (docs/audits/gpt/HOST-CONTINUITY.md on wip/gpt-engine-audit): the successor's link to its host
 * dropped. It may carry the match on (main.ts afterHost → takeOver) only on proof that the host is gone: the broker
 * saying the code is gone twice, HOST_GONE_CONFIRM_MS apart (docs/MULTIPLAYER_PROTOCOL.md, "Forks"), with its
 * checkpoint still fresh once that is known. A refusal (full, banned, a map format it can't read) or a try that
 * failed in transport comes from, or says nothing about, a host that may still be running the match with the
 * others: a takeover then starts a second copy of the match.
 *
 * The scripts below drive the real decision (rejoinDroppedHost, then mayTakeOver) on a pretend clock: each try
 * takes its `ms`, each pause its own length; the checkpoint was `cpAge` s old when the link dropped.
 * The refusal and failure cases reproduced on main (a takeover started: `it.fails` in the reproduction commit).
 */

type Step = JoinTry & { ms?: number };

async function successorAfterDrop(script: Step[], o: { cpAge?: number; until?: number; seen?: GoneSoFar } = {}) {
  let t = 0;
  let n = 0;
  const tries: number[] = [];
  const rejoin = await rejoinDroppedHost(
    async (left) => {
      tries.push(left);
      const s = script[Math.min(n++, script.length - 1)]!;
      t += s.ms ?? 200;
      const { ms: _ms, ...r } = s;
      return r;
    },
    { until: o.until ?? 60_000, confirm: true, ...(o.seen ? { seen: o.seen } : {}), now: () => t, sleep: async (ms) => void (t += ms) },
  );
  const checkpointAge = (o.cpAge ?? 1) + t / 1000;
  return { rejoin, took: mayTakeOver({ gone: 'dropped', rejoin, checkpointAge, sameMap: true }), elapsed: t, checkpointAge, tries };
}

const gone: Step = { ok: false, reason: 'no game open with code ABC234 — check the code' };
const full: Step = { ok: false, reason: 'match full (a player-hosted game takes up to 10 friends)', rejected: true };
const banned: Step = { ok: false, reason: 'You were banned from this game', rejected: true };
const tooNew: Step = { ok: false, reason: 'This match needs a newer game version (map format 79)', rejected: true };
const noAnswer: Step = { ok: false, reason: 'no answer within 5 s', ms: 5000 };
const noLink: Step = { ok: false, reason: "found the game but couldn't connect to it", ms: 3000 };
const back: Step = { ok: true };

describe('HC03: a takeover starts only on proof that the host is gone', () => {
  describe('GPT’s table (a standby matching the successor named, a fresh checkpoint)', () => {
    it('let back in, at once or after a "gone" (a blip): no takeover', async () => {
      expect((await successorAfterDrop([back])).took).toBe(false);
      expect((await successorAfterDrop([gone, back])).took).toBe(false);
    });

    it('the code gone twice, 3 s apart: takeover, the checkpoint still fresh', async () => {
      const r = await successorAfterDrop([gone, gone]);
      expect(r.took).toBe(true);
      expect(r.elapsed).toBeGreaterThanOrEqual(3000);
      expect(r.checkpointAge).toBeLessThanOrEqual(CHECKPOINT_MAX_AGE_SECONDS);
    });

    it('the host says "full" on the first try: it is running the match, no takeover', async () => {
      expect((await successorAfterDrop([full])).took).toBe(false);
    });

    it('the code gone, then the confirming try gets no answer in 5 s: not proof, no takeover', async () => {
      expect((await successorAfterDrop([gone, noAnswer], { until: 1000 })).took).toBe(false);
    });

    it('the code gone, then "full": the host is back with the others, no takeover', async () => {
      expect((await successorAfterDrop([gone, full])).took).toBe(false);
    });
  });

  describe('other refusals and failed tries while the host is alive', () => {
    it('banned: no takeover', async () => {
      expect((await successorAfterDrop([banned])).took).toBe(false);
      expect((await successorAfterDrop([gone, banned])).took).toBe(false);
    });

    it('a map format this game can’t read: no takeover', async () => {
      expect((await successorAfterDrop([tooNew])).took).toBe(false);
    });

    it('transport errors only (the host still registered, unreachable from here): no takeover, however fresh the checkpoint', async () => {
      // A short reconnect window: the checkpoint is still fresh when the tries end, so only proof can stop it.
      const r = await successorAfterDrop([noLink], { until: 10_000, cpAge: 0 });
      expect(r.checkpointAge).toBeLessThanOrEqual(CHECKPOINT_MAX_AGE_SECONDS);
      expect(r.took).toBe(false);
    });
  });

  describe('an inconclusive confirmation', () => {
    it('gone, no answer, then gone twice: asked again while there is time, then a takeover on a fresh checkpoint', async () => {
      const r = await successorAfterDrop([gone, noAnswer, gone, gone]);
      expect(r.rejoin).toMatchObject({ hostGone: true, tries: 4 });
      expect(r.checkpointAge).toBeLessThanOrEqual(CHECKPOINT_MAX_AGE_SECONDS);
      expect(r.took).toBe(true);
    });

    it('gone, then no answer until the checkpoint is stale: no takeover', async () => {
      const r = await successorAfterDrop([gone, noAnswer]);
      expect(r.rejoin.hostGone).toBeUndefined();
      expect(r.took).toBe(false);
    });

    it('a "gone" between failed tries is not two in a row: gone, no link, gone, then let back in', async () => {
      const r = await successorAfterDrop([gone, noLink, gone, back]);
      expect(r.rejoin).toMatchObject({ ok: true, tries: 4 });
      expect(r.took).toBe(false);
    });

    it('gone twice but the checkpoint was already old: the age is taken after the proof, no takeover', async () => {
      const r = await successorAfterDrop([gone, gone], { cpAge: CHECKPOINT_MAX_AGE_SECONDS - 2 });
      expect(r.rejoin.hostGone).toBe(true);
      expect(r.took).toBe(false);
    });

    it('a friend who isn\'t the successor never asks for proof (one try, as before), and never takes over', async () => {
      let n = 0;
      const r = await rejoinDroppedHost(async () => (n++, gone), { until: 60_000, confirm: false, now: () => 0, sleep: async () => undefined });
      expect(n).toBe(1);
      expect(mayTakeOver({ gone: 'dropped', rejoin: r, checkpointAge: 1, sameMap: true })).toBe(false);
    });
  });

  describe('what the successor heard while the host was silent', () => {
    const late: Step = { ...gone, ms: 6000 };

    it('both answers in: nothing left to try, a takeover on a checkpoint as old as the silence', async () => {
      const r = await successorAfterDrop([back], { cpAge: 23, seen: { answers: 2, ago: 500 } });
      expect(r.rejoin).toMatchObject({ ok: false, hostGone: true, tries: 0 });
      expect({ took: r.took, tries: r.tries.length, age: r.checkpointAge }).toEqual({ took: true, tries: 0, age: 23 });
    });

    it('one answer in: the first try brings the second', async () => {
      const r = await successorAfterDrop([late], { cpAge: 21, seen: { answers: 1, ago: 2000 } });
      expect({ took: r.took, tries: r.tries.length, age: r.checkpointAge }).toEqual({ took: true, tries: 1, age: 27 });
    });

    it('both in but the last one old: one more is needed, and a host let back in by then keeps its match', async () => {
      const seen = { answers: 2, ago: 5000 };
      const r = await successorAfterDrop([late], { cpAge: 21, seen });
      expect({ took: r.took, tries: r.tries.length, age: r.checkpointAge }).toEqual({ took: true, tries: 1, age: 27 });
      expect((await successorAfterDrop([back], { cpAge: 21, seen })).took).toBe(false);
    });

    it('one answer in, then let back in, refused, or no link before the next "gone": no proof from it', async () => {
      const seen = { answers: 1, ago: 2000 };
      for (const script of [[back], [full], [noLink, gone, back]]) expect((await successorAfterDrop(script, { seen })).took).toBe(false);
    });

    it('two answers less than 3 s apart are one', async () => {
      const r = await successorAfterDrop([gone, gone], { seen: { answers: 1, ago: 1000 } });
      expect(r.tries).toHaveLength(2);
      expect(r.took).toBe(true);
    });

    it('the confirming try waits longer than the broker takes to answer', async () => {
      const r = await successorAfterDrop([late, late]);
      expect(r.tries[1]).toBeGreaterThan(6000);
    });
  });

  it('a host that said goodbye needs no proof', () => {
    expect(mayTakeOver({ gone: 'left', rejoin: null, checkpointAge: 2, sameMap: true })).toBe(true);
    expect(mayTakeOver({ gone: 'left', rejoin: null, checkpointAge: CHECKPOINT_MAX_AGE_SECONDS + 1, sameMap: true })).toBe(false);
    expect(mayTakeOver({ gone: 'left', rejoin: null, checkpointAge: 2, sameMap: false })).toBe(false);
  });
});

// ------------------------------------------------------------------------------- a score immediately before a drop

describe('HC03: a score immediately before the drop', () => {
  const yard = () => {
    const tiles = [];
    for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
    return makeMap(tiles, [[0, 0, 4], [50, 0, 4], [10, 0, 10], [40, 0, 10]]);
  };
  type Inner = { kill(v: Combatant, k: Combatant | null, w: string): void };

  /**
   * The old host's team match (Hosty, Ann its successor, Bo, bots); Ann scores, and the checkpoint the host sends at
   * once for a score (MatchHost.standing, HC04) is the last thing that reaches her before the link drops.
   */
  function scoredThenDropped() {
    const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [3, 3], timeLimitSeconds: 600 }, 5);
    const bots = new BotFiller(match);
    const host = bots.join('Hosty', undefined, 6)!;
    const ann = bots.join('Ann', undefined, 6)!;
    const bo = bots.join('Bo', undefined, 6)!;
    const control = new HostControl(match, bots, 6);
    for (let i = 0; i < 40; i++) match.step();
    const before = match.teamScores().get(ann.faction!) ?? 0;
    const victim = match.combatants().find((c) => c.alive && c.faction !== ann.faction)!;
    (match as unknown as Inner).kill(victim, ann, 'core.rifle');
    const scored = match.teamScores().get(ann.faction!) ?? 0;
    expect(scored).toBe(before + 1);
    const keys = new Map([
      [host.slot, 'pk:p_hostkey123'],
      [ann.slot, 'pk:p_annkey1234'],
      [bo.slot, 'pk:p_bokey12345'],
    ]);
    const players = match.checkpointPlayers((c) => (keys.has(c.slot) ? handoffKey(keys.get(c.slot)!) : null), ann.slot);
    const sent: MatchCheckpoint = { v: 1, map: match.map.metadata.id, rules: match.rules, phase: match.phase, timeLeft: match.timeLeftSeconds(), fill: control.fill, skill: bots.skill.id, teams: [...match.teamScores()], players };
    const cp = parseCheckpoint(JSON.stringify(sent))!;
    expect(cp).not.toBeNull();
    return { cp, ann, scored };
  }

  /** The successor's match from the checkpoint, `age` s old (main.ts takeOver: the clock moved on by the age). */
  function takeOver(cp: MatchCheckpoint, age: number) {
    const match = new Match(yard(), cp.rules, 9, { startGate: true });
    const bots = new BotFiller(match);
    const restore = agedCheckpoint(cp, age);
    const me = bots.restore(restore, restore.fill, { name: 'Ann' })!;
    match.resume(restore.phase, restore.timeLeft, restore.teams);
    return { match, me };
  }

  it('the host is gone (twice, 3 s apart): the successor takes over with the score, the clock moved on by the age after the proof', async () => {
    const { cp, ann, scored } = scoredThenDropped();
    // The checkpoint left with the score: 0 s old as the link dropped.
    const r = await successorAfterDrop([gone, gone], { cpAge: 0 });
    expect(r.took).toBe(true);
    expect(r.checkpointAge).toBeGreaterThanOrEqual(3);
    const { match, me } = takeOver(cp, r.checkpointAge);
    expect(match.teamScores().get(ann.faction!)).toBe(scored);
    expect(me.kills).toBe(ann.kills);
    expect(match.timeLeftSeconds()).toBe(Math.round(cp.timeLeft - r.checkpointAge));
  });

  it('the host is still running the match (it refuses us, or it was a blip): no second copy holding the same score', async () => {
    scoredThenDropped();
    for (const script of [[full], [gone, full], [gone, back], [noLink]]) {
      const r = await successorAfterDrop(script, { cpAge: 0, until: 10_000 });
      expect(r.took).toBe(false);
    }
  });
});
