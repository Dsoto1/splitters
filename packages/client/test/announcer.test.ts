import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ACTIVE_LINES, Announcer, COOLDOWN, DISABLED_LINES, HYPE_LINES, STREAK_LINES, VOICE_LINES, topScorer, type KillInfo } from '../src/audio/announcer.ts';
import type { SoundId, VoiceLine } from '../src/audio/audio.ts';

const ME = 1;
/** The spree's own lines (STREAK_LINES), left out where a test is about something else. */
const STREAK_LINES_SAID: string[] = [...STREAK_LINES.values(), 'a_dozen_you_buying_in_bulk'];

/** An announcer whose lines all last `secs` (null: none loaded) and whose dice roll `roll`. */
function make(secs: number | null = 1, roll = 0.99) {
  const heard: string[] = [];
  const a = new Announcer(
    {
      speak: (line: VoiceLine) => (secs === null ? null : (heard.push(line), secs)),
      sound: (id: SoundId) => (heard.push(id), 1),
    },
    () => ME,
    () => roll,
  );
  return { a, heard };
}

const kill = (k: Partial<KillInfo> = {}): KillInfo => ({ killer: ME, victim: 2, ...k });

/** Run the clock from `from` to `to` (seconds) in frames. */
function run(a: Announcer, from: number, to: number): void {
  for (let t = from; t <= to + 1e-9; t += 0.05) a.update(t);
}

describe('announcer', () => {
  it('ships a file for every line', () => {
    const lock = JSON.parse(readFileSync(fileURLToPath(new URL('../../../content/owner-audio.lock.json', import.meta.url)), 'utf8')) as { files: { file: string }[] };
    expect(VOICE_LINES.length).toBe(72);
    // Shipped but switched off (owner, 2026-11-23): never said, never loaded.
    expect([...DISABLED_LINES].sort()).toEqual(['blew_up_a_dog', 'botta_boi']);
    expect(ACTIVE_LINES.length).toBe(70);
    for (const id of DISABLED_LINES) expect([...HYPE_LINES, ...STREAK_LINES.values()]).not.toContain(id);
    for (const id of VOICE_LINES) {
      expect(lock.files.some((f) => f.file === `voice/${id}.ogg`)).toBe(true);
      expect(existsSync(fileURLToPath(new URL(`../public/voice/${id}.ogg`, import.meta.url)))).toBe(true);
    }
  });

  it('calls a multi-kill chain, the best of a burst once, with the window', () => {
    const { a, heard } = make();
    a.kill(kill({ victim: 2 }), 0);
    a.kill(kill({ victim: 3 }), 1);
    run(a, 1, 2);
    expect(heard).toEqual(['double_kill']);
    // Three more inside the window, together: one line for the best of them (the earlier ones are replaced).
    a.kill(kill({ victim: 4 }), 3);
    a.kill(kill({ victim: 5 }), 3);
    a.kill(kill({ victim: 6 }), 3);
    run(a, 3, 6);
    // (The spree's own lines at 3 and 5 kills come after the chain's.)
    expect(heard.filter((l) => !STREAK_LINES_SAID.includes(l))).toEqual(['double_kill', 'multi_kill']);
    // Past the window: a new chain, and a double that doesn't beat the life's best says nothing.
    a.kill(kill({ victim: 7 }), 10);
    a.kill(kill({ victim: 8 }), 15);
    a.kill(kill({ victim: 9 }), 16);
    run(a, 10, 20);
    expect(heard.filter((l) => !STREAK_LINES_SAID.includes(l))).toEqual(['double_kill', 'multi_kill']);
  });

  it('chains of 6-7 are Mega, 8 or 4 from one blast Server overload', () => {
    const { a, heard } = make(0.5);
    for (let i = 0; i < 6; i++) a.kill(kill({ victim: 10 + i }), i * 3);
    run(a, 15, 16);
    expect(heard.at(-1)).toBe('mega_kill');
    const b = make(0.5);
    for (let i = 0; i < 4; i++) b.a.kill(kill({ victim: 10 + i, explosive: true, blast: 'b1' }), 1);
    run(b.a, 1, 2);
    expect(b.heard).toEqual(['server_overload']);
  });

  it('Mr Boombastic for a blast double, once a life', () => {
    const { a, heard } = make();
    a.kill(kill({ victim: 2, explosive: true, blast: 'b1' }), 0);
    a.kill(kill({ victim: 3, explosive: true, blast: 'b2' }), 2);
    run(a, 2, 5);
    a.kill(kill({ victim: 4, explosive: true, blast: 'b3' }), 5);
    run(a, 5, 12);
    expect(heard).toEqual(['mr_boombastic', 'triple_kill', 'youre_heating_up']);
  });

  it('one spree a life: streak lines at 3, 5, 7, 10, 12, 15, 20 and 25 kills, each once; a death starts it again', () => {
    expect([...STREAK_LINES.keys()]).toEqual([3, 5, 7, 10, 12, 15, 20, 25]);
    // Lines of their own: none is a hype line or a chain's.
    for (const l of STREAK_LINES.values()) expect([...HYPE_LINES, 'server_overload', 'mega_kill']).not.toContain(l);
    // Kills 10 s apart (no chains), the dice never hype.
    const { a, heard } = make(0.5);
    for (let i = 1; i <= 26; i++) {
      a.kill(kill({ victim: 100 + i }), i * 10);
      run(a, i * 10, i * 10 + 3);
    }
    expect(heard).toEqual(['youre_heating_up', 'killing_spree', 'absolutely_ruthless', 'eviscerator', 'somebody_stop_this_guy', 'never_stop', 'this_is_getting_ridiculous', 'you_are_the_final_boss']);
    // Dead: the next life's spree starts from the beginning.
    a.kill({ killer: 7, victim: ME }, 300);
    for (let i = 1; i <= 5; i++) {
      a.kill(kill({ victim: 300 + i }), 300 + i * 10);
      run(a, 300 + i * 10, 300 + i * 10 + 3);
    }
    expect(heard.slice(8)).toEqual(['youre_heating_up', 'killing_spree']);
  });

  it('Double and Triple at most once a life; after that a chain is called only when it beats the life\'s best', () => {
    const { a, heard } = make(0.5);
    let t = 0;
    const chain = (n: number) => {
      for (let i = 0; i < n; i++) a.kill(kill({ victim: 500 + t * 10 + i }), t + i);
      run(a, t, t + n + 6);
      t += n + 20;
    };
    chain(2);
    chain(2);
    chain(3);
    chain(2);
    chain(3);
    chain(4);
    const calls = heard.filter((l) => !STREAK_LINES_SAID.includes(l));
    expect(calls).toEqual(['double_kill', 'triple_kill', 'quadra_kill']);
    // No line twice in a life.
    expect(new Set(heard).size).toBe(heard.length);
    // A death: Double again.
    a.kill({ killer: 7, victim: ME }, t);
    chain(2);
    expect(heard.at(-1)).toBe('double_kill');
  });

  it('special kills: headshots rotate, far ones are Dome shots; melee; a blown-up animal (switched off: silent); Later gator', () => {
    const { a, heard } = make();
    const at = (t: number, k: Partial<KillInfo>) => {
      a.kill(kill({ victim: 50 + t, ...k }), t * 10);
      run(a, t * 10, t * 10 + 3);
    };
    at(1, { headshot: true, distance: 10 });
    at(2, { headshot: true, distance: 10 });
    at(3, { headshot: true, distance: 60 });
    at(4, { melee: true });
    at(5, { explosive: true, blast: 'x', victimAnimal: true });
    expect(heard.filter((l) => !STREAK_LINES_SAID.includes(l))).toEqual(['headshot', 'brain_cave', 'dome_shot', 'twist_his_eggplant']);
    expect(heard).not.toContain('blew_up_a_dog');
    // Someone on a streak of 5, ended by you.
    for (let i = 0; i < 5; i++) a.kill({ killer: 9, victim: 200 + i }, 100 + i * 10);
    a.kill(kill({ victim: 9 }), 160);
    run(a, 160, 163);
    expect(heard.at(-1)).toBe('later_gator');
  });

  it("only your kills are called; others' kills say nothing", () => {
    const { a, heard } = make();
    a.kill({ killer: 3, victim: 4, headshot: true }, 0);
    a.kill({ killer: 3, victim: 5 }, 0.5);
    run(a, 0, 3);
    expect(heard).toEqual([]);
  });

  it('three deaths without a kill: Irate now', () => {
    const { a, heard } = make();
    for (let i = 0; i < 3; i++) a.kill({ killer: 5, victim: ME }, i * 10);
    run(a, 20, 23);
    expect(heard).toEqual(['irate_now']);
  });

  it('one line at a time, the most important first, a cooldown between starts, stale lines dropped', () => {
    const { a, heard } = make(0.4);
    a.kill(kill({ headshot: true, distance: 5 }), 0);
    a.flag('take', 0);
    a.update(0);
    expect(heard).toEqual(['flag_taken']);
    a.update(COOLDOWN - 0.1);
    expect(heard).toEqual(['flag_taken']);
    a.update(COOLDOWN);
    expect(heard).toEqual(['flag_taken', 'headshot']);
    // (Frames run on: a line nobody could say in time is dropped.)
    run(a, COOLDOWN, 9.95);
    a.update(9.95);
    a.kill(kill({ victim: 9, headshot: true, distance: 5 }), 10);
    // The voice is busy until then (a long line), so it waits past its time.
    a.voice.freeAt = 20;
    run(a, 10, 22);
    expect(heard.length).toBe(2);
  });

  it('a slow machine (frames seconds apart) still says a line: a long frame counts as at most MAX_FRAME_S against it', () => {
    const { a, heard } = make(0.4);
    a.update(0);
    a.kill(kill({ victim: 3 }), 0.1);
    a.kill(kill({ victim: 4 }), 0.2);
    // The voice is busy for a while (the other player's line on a shared screen), and frames come 3 s apart.
    a.voice.freeAt = 5;
    for (const t of [3, 6]) a.update(t);
    expect(heard).toContain('double_kill');
  });

  it('hype fills the quiet kills of a spree, about one in two, never the same twice running or a line the spree says', () => {
    // Lucky dice: kills 10 s apart, each without a line of its own, are filled with hype (at most once in 8 s).
    const lucky = make(0.5, 0);
    for (let i = 1; i <= 9; i++) {
      lucky.a.kill(kill({ victim: 10 + i }), i * 10);
      run(lucky.a, i * 10, i * 10 + 3);
    }
    // Kills 2, 4, 5 (after the spree's own at 3), 6… : the quiet ones get hype, the spree's own lines stay theirs.
    const hype = lucky.heard.filter((l) => HYPE_LINES.includes(l as VoiceLine) && !STREAK_LINES_SAID.includes(l));
    expect(hype.length).toBeGreaterThanOrEqual(3);
    expect(lucky.heard).toContain('killing_spree');
    // The spree's own lines are never used as filler, and a filler never follows itself.
    expect(lucky.heard.filter((l) => l === 'youre_heating_up' || l === 'absolutely_ruthless')).toEqual(['youre_heating_up', 'absolutely_ruthless']);
    const fills = lucky.heard.filter((l) => HYPE_LINES.includes(l as VoiceLine) && !STREAK_LINES_SAID.includes(l));
    expect(fills.filter((l, i) => i > 0 && l === fills[i - 1])).toEqual([]);
    // The first kill of a life is never hyped; unlucky dice, none.
    const unlucky = make(0.5, 0.9);
    for (let i = 1; i <= 4; i++) {
      unlucky.a.kill(kill({ victim: 10 + i }), i * 10);
      run(unlucky.a, i * 10, i * 10 + 3);
    }
    expect(unlucky.heard).toEqual(['youre_heating_up']);
    const first = make(0.5, 0);
    first.a.kill(kill(), 0);
    run(first.a, 0, 3);
    expect(first.heard).toEqual([]);
  });

  it('two hype lines never come back to back', () => {
    const { a, heard } = make(0.5, 0);
    a.line('incredible', 'hype', 0);
    run(a, 0, 4);
    a.line('did_you_see_that', 'hype', 4);
    run(a, 4, 8);
    expect(heard).toEqual(['incredible']);
    a.flag('take', 8);
    a.line('did_you_see_that', 'hype', 8);
    run(a, 8, 14);
    expect(heard).toEqual(['incredible', 'flag_taken', 'did_you_see_that']);
  });

  it('match flow: 3-2-1 on the countdown (not again at the start), one minute once, ten left once, the lead at most once a minute', () => {
    const { a, heard } = make();
    expect(a.countdown(3, 0)).toBe(true);
    a.started(3);
    run(a, 3, 5);
    expect(heard).toEqual(['fight_321']);
    a.clock(61, 10);
    a.clock(60, 11);
    a.clock(59, 12);
    run(a, 11, 14);
    a.clock(61, 20);
    a.clock(60, 21);
    run(a, 21, 24);
    expect(heard).toEqual(['fight_321', 'one_minute_left']);
    a.scores(5, 30, false, 30);
    a.scores(20, 30, false, 31);
    a.scores(21, 30, false, 32);
    run(a, 31, 34);
    expect(heard.at(-1)).toBe('ten_kills_left');
    a.scores(21, 30, true, 40);
    run(a, 40, 43);
    a.scores(21, 30, false, 50);
    a.scores(22, 30, true, 51);
    run(a, 51, 54);
    expect(heard.filter((l) => l === 'hail_to_the_cheet').length).toBe(1);
    expect(heard.filter((l) => l === 'ten_kills_left').length).toBe(1);
  });

  it('the dozen has two lines, life by life; a chain past Server overload says one more; melee and dry spells take turns', () => {
    const { a, heard } = make(0.5);
    for (let life = 0; life < 2; life++) {
      for (let i = 1; i <= 12; i++) a.kill(kill({ victim: 100 + i }), life * 200 + i * 10);
      run(a, life * 200 + 120, life * 200 + 123);
      a.kill({ killer: 7, victim: ME }, life * 200 + 150);
    }
    expect(heard.filter((l) => /guy|dozen/.test(l))).toEqual(['somebody_stop_this_guy', 'a_dozen_you_buying_in_bulk']);
    const b = make(0.5);
    for (let i = 0; i < 11; i++) {
      b.a.kill(kill({ victim: 10 + i }), i * 3);
      run(b.a, i * 3, i * 3 + 2.9);
    }
    expect(b.heard.filter((l) => l === 'server_overload' || l === 'brother_i_cant_count_that_high')).toEqual(['server_overload', 'brother_i_cant_count_that_high']);
    const c = make(0.5);
    for (let i = 0; i < 3; i++) {
      c.a.kill({ killer: 7, victim: ME }, i * 20 + 1);
      c.a.kill(kill({ victim: 10 + i, melee: true }), i * 20 + 10);
      run(c.a, i * 20 + 10, i * 20 + 13);
    }
    expect(c.heard).toEqual(['twist_his_eggplant', 'you_brought_a_what_to_a_gunfight', 'oh_thats_just_disrespectful']);
    const d = make(0.5);
    for (let i = 0; i < 6; i++) {
      d.a.kill({ killer: 7, victim: ME }, i * 10);
      run(d.a, i * 10, i * 10 + 3);
    }
    expect(d.heard).toEqual(['irate_now', 'medic_actually_never_mind']);
  });

  it('a joke in place of hype where a quiet kill has one, each once a match, and never for the dead', () => {
    const { a, heard } = make(0.5, 0);
    const two = (t: number, k: Partial<KillInfo>) => {
      // (Never two hype lines back to back: another between.)
      a.flag('take', t - 30);
      run(a, t - 30, t - 27);
      a.kill({ killer: 7, victim: ME }, t - 25);
      a.kill(kill({ victim: 20 }), t - 10);
      a.kill(kill({ victim: 21, ...k }), t);
      run(a, t, t + 4);
      return heard.at(-1);
    };
    expect(two(100, { health: 0.1 })).toBe('how_are_you_still_alive');
    expect(HYPE_LINES).toContain(two(200, { health: 0.1 }));
    expect(two(300, { distance: 60 })).toBe('thats_going_in_the_highlight_reel');
    expect(two(400, { explosive: true, blast: 'a' })).toBe('physics_has_left_the_building');
    expect(two(500, { explosive: true, blast: 'b' })).toBe('somebody_check_on_that_man');
    a.reset();
    expect(HYPE_LINES).toContain(two(600, { health: 0 }));
    expect(two(700, { health: 0.1 })).toBe('how_are_you_still_alive');
  });

  it('the clock: thirty and ten seconds, once each, never late', () => {
    const { a, heard } = make(0.5);
    for (const [left, t] of [[31, 0], [30, 1], [11, 20], [10, 21]] as const) {
      a.clock(left, t);
      run(a, t, t + 1);
    }
    expect(heard).toEqual(['thirty_seconds_remaining', 'ten_seconds_remaining']);
    const late = make(0.5);
    late.a.voice.freeAt = 4;
    late.a.clock(11, 0);
    late.a.clock(10, 1);
    run(late.a, 1, 8);
    expect(late.heard).toEqual([]);
  });

  it('the mode: overtime and waves as they change (not for someone joining in them), the deciding round once', () => {
    const { a, heard } = make(0.5);
    const at = (t: number, s: Parameters<Announcer['mode']>[0]) => {
      a.mode(s, t);
      run(a, t, t + 4);
    };
    at(0, { overtime: true });
    expect(heard).toEqual([]);
    a.reset();
    at(10, {});
    at(20, { overtime: true });
    at(30, { overtime: true });
    expect(heard).toEqual(['overtime_next_capture_wins']);
    a.reset();
    at(40, { wave: false });
    at(50, { wave: true });
    at(60, { wave: false });
    at(70, { deciding: true });
    at(80, { deciding: true });
    expect(heard.slice(1)).toEqual(['wave_incoming', 'wave_survived', 'sudden_death']);
  });

  it('objectives go before a streak, and a callout takes the place of its kill\'s own line', () => {
    const { a, heard } = make(0.5);
    a.kill(kill({ headshot: true, distance: 5 }), 0);
    a.callout('revenge', 0);
    a.sector(0);
    run(a, 0, 6);
    expect(heard).toEqual(['sector_secured', 'revenge']);
  });

  it('a win from far behind is the comeback of the century; a win, or a loss, without one is not', () => {
    const end = (behind: number, won: number | null) => {
      const { a, heard } = make(0.5);
      a.scores(behind, 0, false, 0, 0);
      a.matchOver(true, false, 10, won);
      run(a, 10, 14);
      return heard;
    };
    expect(end(10, 30)).toEqual(['comeback_of_the_century']);
    expect(end(9, 30)).toEqual(['this_is_my_rifle']);
    expect(end(1, 3)).toEqual(['this_is_my_rifle']);
    expect(end(20, null)).toEqual(['this_is_my_rifle']);
  });

  it('says every line it loads somewhere', () => {
    const code = readFileSync(fileURLToPath(new URL('../src/audio/announcer.ts', import.meta.url)), 'utf8');
    expect(ACTIVE_LINES.filter((l) => !code.includes(`'${l}'`))).toEqual([]);
  });

  it('falls back to the Kenney line where an owner line is not loaded, else says nothing', () => {
    const { a, heard } = make(null);
    expect(a.countdown(3, 0)).toBe(false);
    a.started(3);
    run(a, 3, 4);
    expect(heard).toEqual(['announce.fight']);
    a.kill(kill({ victim: 2 }), 10);
    a.kill(kill({ victim: 3 }), 11);
    a.kill(kill({ victim: 4, headshot: true }), 20);
    run(a, 11, 24);
    expect(heard).toEqual(['announce.fight', 'announce.multikill']);
  });

  it('the end: the result, then the top scorer, then the next map', () => {
    const { a, heard } = make(1);
    a.sound('announce.win', 'flow', 0, 'result');
    a.matchOver(true, true, 0.001);
    run(a, 0, 10);
    expect(heard).toEqual(['announce.win', 'this_is_my_rifle', 'next_in_queue']);
    expect(topScorer([{ s: 1, k: 5 }, { s: 2, k: 4 }], 1)).toBe(true);
    expect(topScorer([{ s: 1, k: 5 }, { s: 2, k: 5 }], 1)).toBe(false);
    expect(topScorer([{ s: 1, k: 0 }], 1)).toBe(false);
  });
});

describe('split screen: an announcer each, one voice (docs/SPLIT_SCREEN.md, "Sound")', () => {
  it('each player\'s own kills are called for them, one line at a time through the shared voice', () => {
    const heard: string[] = [];
    const out = { speak: (line: VoiceLine) => (heard.push(line), 1), sound: (id: SoundId) => (heard.push(id), 1) };
    const first = new Announcer(out, () => 1, () => 0.99);
    const second = new Announcer(out, () => 2, () => 0.99, first.voice);
    expect(second.voice).toBe(first.voice);
    // Both get every kill, as the session tells them: the first player's headshot, the second's double kill.
    const both = (k: KillInfo, t: number) => {
      first.kill(k, t);
      second.kill(k, t);
    };
    both({ killer: 1, victim: 5, headshot: true }, 0);
    both({ killer: 2, victim: 6 }, 0.1);
    both({ killer: 2, victim: 7 }, 0.2);
    for (let t = 0.2; t <= 12; t += 0.05) {
      first.update(t);
      second.update(t);
    }
    // The first's headshot line is the first's; the second's double kill is the second's; never both at once.
    expect(first.said.some((l) => ['headshot', 'brain_cave', 'dome_shot'].includes(l))).toBe(true);
    expect(first.said).not.toContain('double_kill');
    expect(second.said).toContain('double_kill');
    expect(second.said.some((l) => ['headshot', 'brain_cave', 'dome_shot'].includes(l))).toBe(false);
    expect(heard.length).toBe(first.said.length + second.said.length);
  });

  it('a line from one waits for the other\'s to end', () => {
    const heard: { line: string; t: number }[] = [];
    let now = 0;
    const out = { speak: (line: VoiceLine) => (heard.push({ line, t: now }), 2), sound: (id: SoundId) => (heard.push({ line: id, t: now }), 2) };
    const first = new Announcer(out, () => 1, () => 0.99);
    const second = new Announcer(out, () => 2, () => 0.99, first.voice);
    first.kill({ killer: 1, victim: 5, headshot: true }, 0);
    second.kill({ killer: 2, victim: 6, headshot: true }, 0);
    for (now = 0; now <= 8; now += 0.05) {
      first.update(now);
      second.update(now);
    }
    expect(heard.length).toBe(2);
    expect(heard[1]!.t - heard[0]!.t).toBeGreaterThanOrEqual(COOLDOWN - 1e-9);
  });
});
