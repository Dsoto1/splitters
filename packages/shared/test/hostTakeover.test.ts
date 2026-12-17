import { describe, expect, it } from 'vitest';
import { CHECKPOINT_MAX_AGE_SECONDS, mayTakeOver, rejoinDroppedHost, type JoinTry } from '../src/index.ts';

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
 * `it.fails`: reproduces on main (a takeover starts); the fix makes it a plain `it`.
 */

type Step = JoinTry & { ms?: number };

async function successorAfterDrop(script: Step[], o: { cpAge?: number; until?: number } = {}) {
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
    { until: o.until ?? 60_000, confirm: true, now: () => t, sleep: async (ms) => void (t += ms) },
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

    it.fails('the host says "full" on the first try: it is running the match, no takeover', async () => {
      expect((await successorAfterDrop([full])).took).toBe(false);
    });

    it.fails('the code gone, then the confirming try gets no answer in 5 s: not proof, no takeover', async () => {
      expect((await successorAfterDrop([gone, noAnswer], { until: 1000 })).took).toBe(false);
    });

    it.fails('the code gone, then "full": the host is back with the others, no takeover', async () => {
      expect((await successorAfterDrop([gone, full])).took).toBe(false);
    });
  });

  describe('other refusals and failed tries while the host is alive', () => {
    it.fails('banned: no takeover', async () => {
      expect((await successorAfterDrop([banned])).took).toBe(false);
      expect((await successorAfterDrop([gone, banned])).took).toBe(false);
    });

    it.fails('a map format this game can’t read: no takeover', async () => {
      expect((await successorAfterDrop([tooNew])).took).toBe(false);
    });

    it.fails('transport errors only (the host still registered, unreachable from here): no takeover, however fresh the checkpoint', async () => {
      // A short reconnect window: the checkpoint is still fresh when the tries end, so only proof can stop it.
      const r = await successorAfterDrop([noLink], { until: 10_000, cpAge: 0 });
      expect(r.checkpointAge).toBeLessThanOrEqual(CHECKPOINT_MAX_AGE_SECONDS);
      expect(r.took).toBe(false);
    });
  });

  it('a host that said goodbye needs no proof', () => {
    expect(mayTakeOver({ gone: 'left', rejoin: null, checkpointAge: 2, sameMap: true })).toBe(true);
    expect(mayTakeOver({ gone: 'left', rejoin: null, checkpointAge: CHECKPOINT_MAX_AGE_SECONDS + 1, sameMap: true })).toBe(false);
    expect(mayTakeOver({ gone: 'left', rejoin: null, checkpointAge: 2, sameMap: false })).toBe(false);
  });
});
