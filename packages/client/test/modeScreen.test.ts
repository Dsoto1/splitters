import { describe, expect, it } from 'vitest';
import { BOMB_DEFUSED, BOMB_DROPPED, BOMB_EXPLODED, BT_OBJ_ACTIVE, BT_OBJ_PLANTED, FLAG_CARRIED, FLAG_DROPPED, FLAG_HOME, HOSTAGE_RESCUED, type Faction, type GameEvent, type MapDocument, type ModeSnapshot } from '@tiletrigger/shared';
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
    hasTeam: () => true,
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

  it('overtime: the flag times that decide it if nobody captures; nothing before it', () => {
    for (const mode of ['core.ctf', 'core.forts']) {
      const s = seat(mode, TEAMS[0]!, flags);
      s.see(carrying(0, FLAG_HOME));
      expect(s.status()).not.toContain('flag time');
      s.see({ ...carrying(0, FLAG_HOME), ft: [42, 107] });
      expect(s.status()).toContain('If level: flag time 0:42 v 1:47');
    }
  });

  for (const mine of [0, 1] as const) {
    it(`team ${mine + 1}: the marker at your base says so while it is away, and "Home" again the moment it is back`, () => {
      const s = seat('core.ctf', TEAMS[mine]!, flags);
      s.see(carrying(mine, FLAG_HOME));
      expect(s.marker('base')).toMatch(/^Home · /);
      for (const away of [FLAG_CARRIED, FLAG_DROPPED]) {
        s.see(carrying(mine, away));
        expect(s.marker('base')).toMatch(/^Get your flag back first · /);
        s.see(carrying(mine, FLAG_HOME));
        expect(s.marker('base')).toMatch(/^Home · /);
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

describe('Breakthrough: who waits for a respawn, and who waits for reinforcements (BT-WAIT-LINE)', () => {
  /** The player (slot 0) attacks, with slots 1 and 2 beside them; 7 defends. */
  function attacker(mine: Faction | (() => Faction | undefined) = TEAMS[0]!) {
    const side = typeof mine === 'function' ? mine : () => mine;
    const s = seat('core.breakthrough', TEAMS[0]!);
    const hud = (s.m as unknown as { hud: { waitLabel: string; team: (slot: number) => Faction | undefined } }).hud;
    hud.team = (slot) => (slot === 0 ? side() : slot === 7 ? TEAMS[1]! : TEAMS[0]!);
    /** One message as the session reads it: the snapshot, what happened in it, the frame. */
    const msg = (pool: number, evs: object[] = [], outcome = 0) => {
      s.m.snapshot({ ts: [0, 0], bt: [1, 2, 0, 0, pool, 90, 8, outcome] } as unknown as ModeSnapshot);
      s.say(...evs);
      s.m.frame([], null, 0, 0);
      return hud.waitLabel;
    };
    return { msg, frame: () => s.m.frame([], null, 0, 0) };
  }
  const dies = (victim: number) => ({ e: 'kill', killer: 7, victim, weapon: 'core.rifle' });
  const sector = { e: 'bt', a: 'sector', n: 0, team: 'a' };
  const [OUT, BACK] = ['Out of reinforcements', 'Respawning…'];

  it('the one whose respawn took the last of the pool comes back, and reads so until they do', () => {
    const { msg } = attacker();
    msg(1);
    expect(msg(0, [dies(0), { e: 'bt', a: 'pool', n: 0, team: 'a' }])).toBe(BACK);
    expect(msg(0)).toBe(BACK);
    // Their next death, on the empty pool, is another matter.
    msg(0, [{ e: 'spawn', s: 0 }]);
    expect(msg(0, [dies(0)])).toBe(OUT);
  });

  it('two in one message for the last one: the first to fall has it', () => {
    for (const [order, line] of [[[0, 1], BACK], [[1, 0], OUT]] as const) {
      const { msg } = attacker();
      msg(1);
      expect(msg(0, order.map(dies))).toBe(line);
    }
    // (A defender's death takes nothing off the attackers' pool.)
    const { msg } = attacker();
    msg(1);
    expect(msg(0, [dies(7), dies(0)])).toBe(BACK);
  });

  it('out until a sector falls; then back, also when the refill is spent before they stand', () => {
    const { msg } = attacker();
    msg(0);
    expect(msg(0, [dies(0)])).toBe(OUT);
    expect(msg(2, [sector])).toBe(BACK);
    expect(msg(0, [dies(1), dies(2)])).toBe(BACK);
  });

  it('a refill with nothing left over may not have reached them: still out', () => {
    const { msg } = attacker();
    msg(0);
    msg(0, [dies(0)]);
    expect(msg(0, [sector])).toBe(OUT);
  });

  it('a round that is over: everyone comes back with the next, and it starts afresh', () => {
    const { msg } = attacker();
    msg(0);
    msg(0, [dies(0)]);
    expect(msg(0, [{ e: 'bt', a: 'round', n: 1, team: 'b' }], 2)).toBe(BACK);
    msg(0, [{ e: 'bt', a: 'start', n: 2, team: 'a' }]);
    expect(msg(0, [dies(0)])).toBe(OUT);
  });

  it('a page that comes in while they are down on an empty pool says only that they wait, until something settles it', () => {
    const WAIT = 'Waiting to come back';
    expect(attacker().msg(0)).toBe(WAIT);
    // (The first message it reads may hold their fall: whether that one was paid isn't known either.)
    expect(attacker().msg(0, [dies(0)])).toBe(WAIT);
    // Reinforcements there, and they still down: one of them is theirs, also once the rest are spent.
    const { msg } = attacker();
    expect(msg(3)).toBe(BACK);
    expect(msg(0)).toBe(BACK);
    // A life seen from its start is known again.
    const later = attacker();
    later.msg(0);
    later.msg(0, [{ e: 'spawn', s: 0 }]);
    expect(later.msg(0, [dies(0)])).toBe(OUT);
  });

  it('Spectate, then Join game: the last death says nothing about the wait that follows', () => {
    const WAIT = 'Waiting to come back';
    let me: Faction | undefined = TEAMS[0]!;
    const { msg, frame } = attacker(() => me);
    msg(1);
    expect(msg(0, [dies(0)])).toBe(BACK);
    me = undefined;
    // (The line the first picture after Join game shows, before the match's next word.)
    expect(msg(0)).toBe(WAIT);
    // Back on the side, behind the others on the empty pool.
    me = TEAMS[0]!;
    expect(msg(0)).toBe(WAIT);
    expect(msg(2, [sector])).toBe(BACK);
    // Reinforcements seen while they watched aren't theirs, though the page learns of its side before the pool.
    me = undefined;
    msg(1);
    me = TEAMS[0]!;
    frame();
    expect(msg(0)).toBe(WAIT);
    // One left after they joined: their place was paid.
    me = undefined;
    msg(3);
    me = TEAMS[0]!;
    msg(2);
    expect(msg(0)).toBe(BACK);
  });

  it('defenders always come back', () => {
    const { msg } = attacker(TEAMS[1]!);
    msg(0);
    expect(msg(0, [dies(0)])).toBe(BACK);
  });
});

describe('Breakthrough: one side left empty, and somebody who only watches', () => {
  const zone = { kind: 'objective', objective: 'zone', label: 'A1', sector: 0, position: [5, 0, 0], radius: 3 };
  const target = { kind: 'objective', objective: 'target', label: 'A2', sector: 0, position: [-5, 0, 0], radius: 2 };
  const sectors = ['The gate', 'The keep'].map((name, order) => ({ kind: 'sector', order, name, position: [0, 0, 10 * order], yaw: 0 }));
  /** `me`: the player's side (none: they watch); `on`: the sides with somebody on them. */
  function look(me: Faction | undefined, on: string[], outcome = 0, planted = false) {
    const s = seat('core.breakthrough', me as Faction, [zone, target, ...sectors]);
    (s.m as unknown as { hud: { hasTeam: (id: string) => boolean } }).hud.hasTeam = (id) => on.includes(id);
    s.see({ bt: [1, 2, 0, 0, 5, 90, outcome ? 8 : 0, outcome], bo: [[0, BT_OBJ_ACTIVE, 40, 0, -1], [1, planted ? BT_OBJ_PLANTED : BT_OBJ_ACTIVE, 0, planted ? 20 : 0, -1]] });
    return s;
  }

  it('the clock stands: whoever is left reads why, and no longer once both sides have somebody', () => {
    expect(look(TEAMS[1], ['b']).status()).toContain('Nobody attacks: the clock waits');
    expect(look(TEAMS[0], ['a']).status()).toContain('Nobody defends: the clock waits');
    for (const me of [TEAMS[0], TEAMS[1], undefined]) expect(look(me, ['a', 'b']).status()).not.toContain('the clock waits');
    // (A round that is over waits for the next one, not for anybody.)
    expect(look(TEAMS[1], ['b'], 2).status()).not.toContain('the clock waits');
  });

  it('who watches is on no side: the strip, the markers and the messages say so', () => {
    expect(look(TEAMS[0], ['a', 'b']).status()).toMatch(/^Attack/);
    expect(look(TEAMS[1], ['a', 'b']).status()).toMatch(/^Defend/);
    const sided = /\b(attack!|defend|defuse|guard|hold|capture|plant|take|our|ours|we|you|your|they|their|lost)\b/i;
    for (const planted of [false, true]) {
      const s = look(undefined, ['a', 'b'], 0, planted);
      expect(s.status()).toMatch(/^Attacking: Alpha/);
      expect(s.marker('bt_0')).toMatch(/^Zone/);
      expect(s.marker('bt_1')).toMatch(planted ? /^Charge/ : /^Target/);
      s.say(...['capture', 'plant', 'defuse', 'destroy'].map((a) => ({ e: 'bt', a, i: a === 'capture' ? 0 : 1, s: 3, team: 'a' })), { e: 'bt', a: 'sector', n: 0, team: 'a' }, { e: 'bt', a: 'round', n: 1, team: 'a' }, { e: 'bt', a: 'round', n: 1, team: 'b' }, { e: 'bt', a: 'start', n: 2, team: 'b' }, { e: 'bt', a: 'pool', n: 0, team: 'a' });
      expect(s.messages).toEqual(['Zone A1 captured!', 'Charge planted on A2!', 'Charge on A2 defused!', 'Target A2 destroyed!', 'The gate taken!', 'Alpha broke through!', 'The line held!', 'Round 2: sides swapped. Bravo attack', 'Alpha are out of reinforcements!']);
      for (const line of s.messages) expect(line).not.toMatch(sided);
    }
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

describe('Bomb, Hostage Rescue, Elimination: one line says why a round ended, and one says the sides swapped', () => {
  const win = (team: string | null, why?: 'time') => ({ e: 'elim', a: 'win', round: 3, team, ...(why ? { why } : {}) });
  const bomb = (state: number) => ({ el: [3, 4, 1, 1], bm: [state, 0, 0, 0, -1, 0, -1, -1, 0] });
  const last = (mode: string, team: 0 | 1, md: object, ...evs: object[]) => {
    const s = seat(mode, TEAMS[team]!, [{ kind: 'bombsite', label: 'A', position: [0, 0, 0], radius: 3 }]);
    s.see(md);
    s.say(...evs);
    return s.messages.at(-1);
  };

  it('Bomb: a defuse, an explosion, the clock, a wipe', () => {
    const defuse = { e: 'bomb', a: 'defuse', s: 4, i: 0 };
    expect(last('core.bomb', 1, bomb(BOMB_DEFUSED), defuse, win('b'))).toBe('Bomb defused: your team wins round 3!');
    expect(last('core.bomb', 0, bomb(BOMB_DEFUSED), defuse, win('b'))).toBe('Bomb defused: Bravo win round 3');
    expect(last('core.bomb', 0, bomb(BOMB_EXPLODED), { e: 'bomb', a: 'explode', s: null, i: 0 }, win('a'))).toBe('The bomb exploded: your team wins round 3!');
    expect(last('core.bomb', 1, bomb(BOMB_DROPPED), win('b', 'time'))).toBe("Time's up: your team wins round 3!");
    expect(last('core.bomb', 1, bomb(BOMB_DROPPED), win('b'))).toBe('Your team wins round 3!');
  });

  it('Hostage Rescue: the deciding rescue, also after the swap; the clock; a wipe with one of three rescued', () => {
    const hostages = (rescued: number, sd = 0) => ({ el: [3, 4, 1, 1], ...(sd ? { sd } : {}), hg: [0, 1, 2].map((i) => [0, 0, 0, 0, i < rescued ? HOSTAGE_RESCUED : 0, -1]) });
    const rescue = { e: 'hostage', a: 'rescue', i: 1, s: 4 };
    expect(last('core.hostage', 0, hostages(2), rescue, win('a'))).toBe('Hostages rescued: your team wins round 3!');
    expect(last('core.hostage', 0, hostages(2, 1), rescue, win('b'))).toBe('Hostages rescued: Bravo win round 3');
    expect(last('core.hostage', 0, hostages(1), win('b', 'time'))).toBe("Time's up: Bravo win round 3");
    expect(last('core.hostage', 0, hostages(1), win('a'))).toBe('Your team wins round 3!');
  });

  it('Elimination: the clock gives it to the side with more standing, or to nobody', () => {
    const el = { el: [3, 3, 2, 1] };
    expect(last('core.elim', 0, el, win('a', 'time'))).toBe("Time's up, more standing: your team wins round 3!");
    expect(last('core.elim', 1, el, win('a', 'time'))).toBe("Time's up, more standing: Alpha win round 3");
    expect(last('core.elim', 1, el, win(null, 'time'))).toBe("Time's up, level: round 3 drawn");
    expect(last('core.elim', 1, el, win(null))).toBe('Round 3 drawn');
  });

  it('at half, the new round says your new side, in both modes and for both teams; other rounds say fight', () => {
    for (const [mode, attack, defend] of [['core.bomb', 'attacking', 'defending'], ['core.hostage', 'rescuing the hostages', 'guarding the hostages']] as const) {
      const start = (round: number) => ({ e: 'elim', a: 'start', round, team: null });
      const swap = { e: 'sides', a: 'swap', round: 4, team: 'b' };
      expect(last(mode, 1, { el: [4, 0, 1, 1], sd: 1 }, swap, start(4))).toBe(`Round 4 · Sides swap: you are now ${attack}`);
      expect(last(mode, 0, { el: [4, 0, 1, 1], sd: 1 }, swap, start(4))).toBe(`Round 4 · Sides swap: you are now ${defend}`);
      expect(last(mode, 0, { el: [5, 0, 1, 1], sd: 1 }, swap, start(4), start(5))).toBe('Round 5: fight!');
    }
  });
});

describe('the clock that decides the round is on the status line', () => {
  const el = { el: [3, 0, 5, 3] };
  it('Elimination, Bomb and Hostage Rescue show it as minutes and seconds', () => {
    const s = seat('core.elim', TEAMS[0]!);
    s.see({ ...el, rs: 41 });
    expect(s.status()).toContain('Round 3 · 5 v 3 standing · 0:41');
    s.see({ ...el, rs: 120 });
    expect(s.status()).toContain('standing · 2:00');
    const b = seat('core.bomb', TEAMS[0]!);
    b.see({ ...el, rs: 9 });
    expect(b.status()).toContain('Round 3 · Attack · 5 v 3 standing · 0:09');
    const h = seat('core.hostage', TEAMS[1]!);
    h.see({ ...el, rs: 150 });
    expect(h.status()).toContain('Round 3 · Guard · 5 v 3 standing · 2:30');
  });

  it('nothing from a host that sends none, or between rounds', () => {
    const s = seat('core.elim', TEAMS[0]!);
    s.see(el);
    expect(s.status()).toMatch(/standing$/);
    s.see({ el: [3, 2, 5, 0], rs: 9 });
    expect(s.status()).toMatch(/next round in 2s$/);
  });

  it('Elimination says once, with half a minute left, who a round goes to on time; the other modes never', () => {
    const s = seat('core.elim', TEAMS[0]!);
    s.see({ ...el, rs: 31 });
    expect(s.messages).toEqual([]);
    for (const rs of [30, 29, 28]) s.see({ ...el, rs });
    s.see({ el: [4, 0, 5, 5], rs: 30 });
    expect(s.messages).toEqual(['30 seconds left: the side with more standing wins the round']);
    const b = seat('core.bomb', TEAMS[0]!);
    b.see({ ...el, rs: 20 });
    expect(b.messages).toEqual([]);
  });
});

describe('King of the Hill: the line and its sound, by side', () => {
  const run = (team: 0 | 1) => {
    const s = seat('core.koth', TEAMS[team]!, [{ kind: 'hill', position: [5, 0, 0], radius: 4 }]);
    const sounds: boolean[] = [];
    s.m.onHillHeld = (ours) => sounds.push(ours);
    let t = 0;
    const hold = (holder: number, ms: number) => {
      s.m.snapshot({ ts: [0, 0], hl: [0, holder, 0] } as ModeSnapshot);
      for (const end = t + ms; t < end; t += 50) s.m.frame([], null, 0, t);
    };
    return { s, sounds, hold };
  };

  it('each side reads and hears a hold as its own or not; only the side that held it reads "contested"', () => {
    for (const team of [0, 1] as const) {
      const { s, sounds, hold } = run(team);
      hold(0, 8000);
      hold(-2, 3000);
      expect(s.messages).toEqual(team === 0 ? ['Your team holds the hill', 'Hill contested!'] : ['Alpha hold the hill!']);
      expect(sounds).toEqual([team === 0]);
    }
  });

  it('nothing is called once the match is over, and the next match starts afresh', () => {
    const { s, hold } = run(0);
    s.say({ e: 'round_end', winner: null, team: 'a' });
    hold(0, 8000);
    expect(s.messages).toEqual([]);
    s.say({ e: 'round_start' });
    hold(0, 8000);
    expect(s.messages).toEqual(['Your team holds the hill']);
  });

  it('the event itself makes no hold sound any more; the hill moving still does', () => {
    const played: string[] = [];
    const sfx = new SessionAudio({ play: (id: string) => played.push(id), speak: () => 1, duration: () => 1 } as unknown as AudioSystem, () => 0);
    sfx.event({ e: 'hill', a: 'hold', i: 0, team: 'a' } as GameEvent, () => [], 1000);
    expect(played).toEqual([]);
    sfx.event({ e: 'hill', a: 'move', i: 0, team: null } as GameEvent, () => [], 1100);
    sfx.hillHeld(true);
    sfx.hillHeld(false);
    expect(played).toEqual(['objective.new', 'cue.chime', 'cue.buzzer']);
  });
});

describe('the minimap has the hill, both flag bases and a flag that is away', () => {
  const flags = [0, 1].map((i) => ({ kind: 'flag', team: TEAMS[i]!.id, position: [20 * i - 10, 0, 0], radius: 2 }));
  const row = (i: number, state: number, x: number, carrier = -1) => [i, state, x, 0, state === FLAG_HOME ? 0 : 3, carrier, 0];
  const blips = (s: ReturnType<typeof seat>) => s.m.minimapBlips().map((b) => `${b.label} ${b.color} ${b.x},${b.z}`);
  const BASES = ['⌂ #ff8a3a -10,0', '⌂ #5ab0ff 10,0'];

  it('both bases with the flags home; a dropped one and a carried one where they are, in their colour', () => {
    for (const team of [0, 1] as const) {
      const s = seat('core.ctf', TEAMS[team]!, flags);
      s.see({ fl: [row(0, FLAG_HOME, -10), row(1, FLAG_HOME, 10)] });
      expect(blips(s)).toEqual(BASES);
      s.see({ fl: [row(0, FLAG_DROPPED, 2), row(1, FLAG_CARRIED, 6, 7)] });
      expect(blips(s)).toEqual([...BASES, '⚑ #ff8a3a 2,3', '⚑ #5ab0ff 6,3']);
      // A carrier drawn this frame: where they are drawn, as the marker.
      s.m.frame([{ slot: 7, x: 7.5, y: 0, z: 1 }] as never, { x: 0, y: 1.6, z: 0 }, 0, 0);
      expect(blips(s)).toEqual([...BASES, '⚑ #ff8a3a 2,3', '⚑ #5ab0ff 7.5,1']);
      s.see({ fl: [row(0, FLAG_HOME, -10), row(1, FLAG_HOME, 10)] });
      expect(blips(s)).toEqual(BASES);
    }
  });

  it('not the one you carry yourself (no marker either): the arrow is you', () => {
    const s = seat('core.ctf', TEAMS[0]!, flags);
    s.see({ fl: [row(0, FLAG_HOME, -10), row(1, FLAG_CARRIED, 6, 0)] });
    expect(blips(s)).toEqual(BASES);
    const other = seat('core.ctf', TEAMS[1]!, flags);
    other.see({ fl: [row(0, FLAG_HOME, -10), row(1, FLAG_CARRIED, 6, 9)] });
    expect(blips(other)).toEqual([...BASES, '⚑ #5ab0ff 6,3']);
  });

  it('the hill in play, in the colour of its marker', () => {
    const s = seat('core.koth', TEAMS[0]!, [{ kind: 'hill', position: [5, 0, 2], radius: 4 }, { kind: 'hill', position: [-5, 0, 2], radius: 4 }]);
    for (const [hl, want] of [
      [[0, -1, 30], '▲ #f2f2f2 5,2'],
      [[0, 1, 20], '▲ #5ab0ff 5,2'],
      [[0, -2, 10], '▲ #ffb03b 5,2'],
      [[1, -1, 30], '▲ #f2f2f2 -5,2'],
    ] as const) {
      s.see({ hl });
      expect(blips(s)).toEqual([want]);
    }
  });
});
