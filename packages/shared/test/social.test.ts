import { beforeAll, expect, it } from 'vitest';
import { BUTTON_RESPAWN, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, DEFAULT_RULES, EMOTE_DANCE, SAY_FOLLOW, initPhysics, type GameEvent } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
const room = () => makeMap([{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]);

it('quick messages go out as events and the dance emote shows in snapshots; the match can turn both off', () => {
  for (const emotes of [true, false]) {
    const match = new Match(room(), { ...DEFAULT_DEATHMATCH_RULES, emotes });
    const me = match.addHuman('me')!;
    for (let i = 0; i < 3; i++) match.step();
    match.queueInputs(me.slot, [{ seq: 1, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0, say: 3 }]);
    const events: GameEvent[] = match.step();
    expect(events.some((e) => e.e === 'say' && e.m === 3)).toBe(emotes);
    for (let i = 0; i < 70; i++) match.step(); // past the one-a-second limit
    match.queueInputs(me.slot, [{ seq: 2, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0, say: EMOTE_DANCE }]);
    match.step();
    const snap = match.playerSnapshots().find((p) => p.s === me.slot)!;
    expect(snap.em === 1).toBe(emotes);
  }
});

it('a quick message from a player who is down still goes out (the menu and the wheel are offered while you watch); no order or dance', () => {
  // (The chat flow's flake, docs/FLAKES.md: Alice shot by a bot just as she said "Need ammo!", and the line was lost.)
  const match = new Match(room(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [3, 3] }, 3);
  const me = match.addHuman('me')!;
  const mates = [0, 1, 2, 3, 4].map((i) => match.addBot(`b${i}`, CORE_BOT_PROFILES[1]!)!).filter((b) => b.faction === me.faction);
  for (const b of match.combatants()) if (b.faction !== me.faction) match.remove(b.slot);
  while (match.phase !== 'playing') match.step();
  expect(mates.length).toBeGreaterThan(0);
  match.queueInputs(me.slot, [{ seq: 1, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: BUTTON_RESPAWN }]);
  match.step();
  expect(me.alive).toBe(false);
  for (const b of mates) b.move = { ...b.move, pos: { ...me.move.pos } };
  match.queueInputs(me.slot, [{ seq: 2, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0, say: 8 }]);
  const events: GameEvent[] = match.step();
  expect(me.alive).toBe(false);
  expect(events.filter((e) => e.e === 'say')).toEqual([{ e: 'say', s: me.slot, m: 8, team: me.faction }]);
  // Still one a second.
  match.queueInputs(me.slot, [{ seq: 3, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0, say: 5 }]);
  expect(match.step().some((e) => e.e === 'say')).toBe(false);
  for (let i = 0; i < 61; i++) match.step();
  // Follow me while down: the line, but no order to your team's bots beside you; the dance doesn't play.
  expect(me.alive).toBe(false);
  match.queueInputs(me.slot, [{ seq: 4, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0, say: SAY_FOLLOW }]);
  expect(match.step().filter((e) => e.e === 'say')).toEqual([{ e: 'say', s: me.slot, m: SAY_FOLLOW, team: me.faction }]);
  for (const b of mates) expect(b.order?.kind).not.toBe('follow');
  for (let i = 0; i < 61; i++) match.step();
  match.queueInputs(me.slot, [{ seq: 5, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0, say: EMOTE_DANCE }]);
  match.step();
  expect(me.emoteUntil).toBeUndefined();
});

it("a quick message on the match's end screen still goes out (the menu and the wheel are offered there); nothing else is taken", () => {
  // (The chat flow's flake, docs/FLAKES.md: on the flows' shared server, bots end a match every few minutes, and Alice's
  // "Need ammo!" or the wheel's "Thanks!" pressed in the intermission was dropped with the rest of her inputs.)
  const match = new Match(room(), { ...DEFAULT_DEATHMATCH_RULES, timeLimitSeconds: 1, intermissionTicks: 300 });
  const me = match.addHuman('me')!;
  while (match.phase !== 'intermission') match.step();
  const at = { ...me.move.pos };
  match.queueInputs(me.slot, [{ seq: 1, forward: 1, right: 0, yaw: 0, pitch: 0, buttons: 0, say: 8 }]);
  expect(match.step().filter((e) => e.e === 'say')).toEqual([{ e: 'say', s: me.slot, m: 8 }]);
  // Still one a second; the inputs themselves are dropped as before (acknowledged, nobody moves).
  match.queueInputs(me.slot, [{ seq: 2, forward: 1, right: 0, yaw: 0, pitch: 0, buttons: 0, say: 5 }]);
  expect(match.step().some((e) => e.e === 'say')).toBe(false);
  expect(me.queue).toEqual([]);
  expect(me.move.pos).toEqual(at);
  for (let i = 0; i < 61; i++) match.step();
  // The dance doesn't play there.
  match.queueInputs(me.slot, [{ seq: 3, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0, say: EMOTE_DANCE }]);
  match.step();
  expect(me.emoteUntil).toBeUndefined();
  expect(match.phase).toBe('intermission');
});
