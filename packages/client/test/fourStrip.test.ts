import { describe, expect, it } from 'vitest';
import { BOMB_CARRIED, BOMB_DROPPED, BOMB_PLANTED, BT_OBJ_ACTIVE, FLAG_CARRIED, FLAG_HOME, FORT_BUILD, HOSTAGE_FOLLOWING, HOSTAGE_RESCUED, HOSTAGE_WAITING, type Faction, type MapDocument, type ModeSnapshot } from '@tiletrigger/shared';
import { fourStrip, panelHtml, stripHtml, threeStrip, type StripInput } from '../src/game/fourStrip.ts';
import { ModeHud } from '../src/game/modeHud.ts';
import type { Hud } from '../src/game/hud.ts';

/** Four players on one screen: what the strip at the seam says, by mode, and what stays in each view (docs/SPLIT_SCREEN.md). */
const TEAMS = [
  { id: 'a', name: 'Embers', color: '#ff8a3a' },
  { id: 'b', name: 'Tide', color: '#5ab0ff' },
] as Faction[];
const teams = TEAMS.map((t, i) => ({ name: t.name, color: t.color, score: i, alive: 3 - 2 * i, here: true }));
const base: StripInput = {
  mode: 'core.tdm', phase: 'playing', timeLeft: 372, timed: true, limit: 4, md: undefined, teams,
  seats: [7, 4, 9, 2].map((kills, i) => ({ name: `P${i + 1}`, color: '#fff', kills, alive: true })),
  leader: { name: 'Rollo', kills: 12 }, allied: false, up: [3, 4], map: null, sectors: [], nameOf: (s) => `N${s}`,
};
const md = (m: Record<string, unknown>) => m as unknown as ModeSnapshot;
const at = (over: Partial<StripInput>) => {
  const s = fourStrip({ ...base, ...over });
  const text = stripHtml(s).replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return { ...s, text };
};
const hostage = (...states: number[]) => md({ ts: [0, 1], el: [3, 0, 3, 1], rs: 143, hg: states.map((s) => [0, 0, 0, 0, s, s === HOSTAGE_FOLLOWING ? 2 : -1]) });

describe('the strip for four, by mode', () => {
  it('Hostage Rescue: both sides with score and alive, the round clock, how many of all and how many win', () => {
    const s = at({ mode: 'core.hostage', md: hostage(HOSTAGE_RESCUED, HOSTAGE_WAITING, HOSTAGE_FOLLOWING, HOSTAGE_WAITING) });
    expect(s.text).toBe('Embers 0 3 alive 2:23 Round 3 · match 6:12 Tide 1 1 alive ✚ 1 of 4 rescued 2 to win');
    expect(s.last).toBe(false);
  });

  it('the last round says so while it plays on after the match clock, and only then', () => {
    const last = { mode: 'core.hostage', md: hostage(HOSTAGE_WAITING), timeLeft: 0 };
    expect(at(last)).toMatchObject({ line: 'Last round', last: true, clock: '2:23' });
    expect(at({ ...last, timed: false })).toMatchObject({ line: 'Round 3', last: false });
    expect(at({ ...last, md: md({ ts: [0, 1], el: [3, 4, 3, 0], hg: [] }) })).toMatchObject({ line: 'Next round', last: false, clock: '0:04' });
    expect(at({ ...last, phase: 'intermission' })).toMatchObject({ line: 'Intermission', last: false, clock: '' });
  });

  it('Bomb: never who carries it; planted, its fuse is the clock', () => {
    const bomb = (state: number, secs = 0, site = -1) => at({ mode: 'core.bomb', map: { entities: [{ kind: 'bombsite', label: 'A' }] } as unknown as MapDocument, md: md({ ts: [0, 0], el: [1, 0, 2, 2], ...(state === BOMB_PLANTED ? {} : { rs: 90 }), bm: [state, 0, 0, 0, 5, secs, -1, -1, site] }) });
    expect(bomb(BOMB_CARRIED).text).toContain('Bomb With the attackers');
    expect(bomb(BOMB_CARRIED).text).not.toContain('N5');
    expect(bomb(BOMB_DROPPED).text).toContain('Bomb Dropped');
    expect(bomb(BOMB_PLANTED, 32, 0)).toMatchObject({ clock: '0:32', urgent: true });
    expect(bomb(BOMB_PLANTED, 32, 0).text).toContain('Bomb Planted at A');
  });

  it('Capture the Flag: each flag, and the flag time in overtime', () => {
    const flags = [[0, FLAG_HOME, 0, 0, 0, -1, 0], [1, FLAG_CARRIED, 0, 0, 0, 6, 0]];
    expect(at({ mode: 'core.ctf', md: md({ ts: [0, 1], fl: flags }) }).text).toBe('Embers 0 3 alive 6:12 First to 4 Tide 1 1 alive ⚑ Home ⚑ Taken · N6');
    const over = at({ mode: 'core.ctf', md: md({ ts: [1, 1], fl: flags, ft: [42, 107] }) });
    expect(over).toMatchObject({ line: 'Overtime', last: true });
    expect(over.text).toContain('Home · held 0:42');
    const fort = at({ mode: 'core.forts', md: md({ ts: [0, 0], fl: flags, fo: [FORT_BUILD, 45, 1, 2, 0, 0, 0, 0, 100] }) });
    expect(fort).toMatchObject({ clock: '0:45', line: 'Build 1 of 2', goal: '' });
  });

  it('King of the Hill: who holds it and when it moves', () => {
    expect(at({ mode: 'core.koth', md: md({ ts: [9, 4], hl: [0, 1, 20] }) }).text).toContain('Tide holding Moves in 20s');
    expect(at({ mode: 'core.koth', md: md({ ts: [9, 4], hl: [0, -2, 0] }) }).text).toContain('Contested');
  });

  it('Breakthrough: the attack\'s clock, the sector in play, its objectives, and the reinforcements with the attackers', () => {
    const map = { entities: [{ kind: 'objective', objective: 'zone', label: 'A1', sector: 0 }] } as unknown as MapDocument;
    const bt = (over: Partial<StripInput> = {}) => at({ mode: 'core.breakthrough', map, sectors: [{ name: 'The gate', order: 0 }, { name: 'The keep', order: 1 }] as never, md: md({ ts: [0, 0], bt: [1, 2, 0, 0, 40, 90, 0, 0], bo: [[0, BT_OBJ_ACTIVE, 45, 0, -1]] }), ...over });
    expect(bt().text).toBe('Embers 0 3 alive · 40 in reserve 1:30 Round 1 of 2 Tide 1 1 alive A B The gate A1 45%');
    expect(bt({ teams: [teams[0]!, { ...teams[1]!, here: false }] }).line).toBe('Nobody defends: it waits');
  });

  it('no teams: the four of this screen by number, then the leader of everybody', () => {
    expect(at({ mode: 'core.deathmatch', teams: null, limit: 20 }).text).toBe('1 7 P1 2 4 P2 6:12 First to 20 3 9 P3 4 2 P4 Rollo 12 Leader');
  });

  it('Zombies and Horde: the wave, what is left of it, how many are up', () => {
    const z = (zb: number[]) => at({ mode: 'core.zombies', teams: null, allied: true, timed: false, timeLeft: 0, md: md({ ts: [], zb }) }).text;
    expect(z([3, 12, 0, 7])).toBe('Wave 3 Best 7 12 left 3 of 4 up');
    expect(z([3, 0, 9, 7])).toBe('Wave 3 Best 7 0:09 To wave 4 3 of 4 up');
    expect(z([0, 0, 5, 0])).toBe('Wave 0 0:05 First wave 3 of 4 up');
  });

  it('more than two teams share both sides of the clock', () => {
    const s = at({ teams: [0, 1, 2].map((i) => ({ ...teams[0]!, name: `T${i}`, score: i })) });
    expect([s.left.match(/fs-side/g)?.length, s.right.match(/fs-side/g)?.length]).toEqual([2, 1]);
  });

  it('a name from the map is written as text', () => {
    expect(fourStrip({ ...base, teams: [{ ...teams[0]!, name: '<b>x' }, teams[1]!] }).left).toContain('&#60;b&#62;x');
  });
});

describe('what stays in each of the four views, and what is said once', () => {
  function seat(mode: string, team: Faction | undefined, first: boolean, compact = true) {
    const said: string[] = [];
    const alerts: string[] = [];
    let status = '';
    const hud = {
      compact, box: { append: () => {} }, waitLabel: '', useKey: () => 'F', team: () => team, hasTeam: () => true, name: (s: number | null) => `P${s}`,
      size: () => ({ w: 640, h: 360 }), showMessage: (t: string) => said.push(t), matchAlert: (t: string) => alerts.push(t),
      setModeScores: () => {}, setModeStatus: (h: string) => (status = h), setModeMarkers: () => {}, modeStatusBottom: () => 0,
    } as unknown as Hud;
    const m = new ModeHud(hud, { project: () => null } as never, { entities: [] } as unknown as MapDocument, TEAMS, mode, () => 0, { visuals: { update: () => {} } } as unknown as ModeHud);
    if (first) (m as unknown as { first: null }).first = null;
    return { m, said, alerts, look: (x: ModeSnapshot) => (m.snapshot(x), m.frame([], { x: 0, y: 1.6, z: 0 }, 0, 0), status.replace(/<[^>]+>/g, '')) };
  }

  it('the round is over: once at the seam, by the team\'s name, and nothing in the views', () => {
    for (const [first, want] of [[true, ['Embers win round 3 · time\'s up']], [false, []]] as const) {
      const s = seat('core.hostage', TEAMS[0], first);
      s.m.event({ e: 'elim', a: 'end', round: 3, team: 'a', why: 'time' } as never);
      expect(s.alerts).toEqual(want);
      expect(s.said).toEqual([]);
    }
    const three = seat('core.hostage', TEAMS[0], true, false);
    three.m.event({ e: 'elim', a: 'end', round: 3, team: 'a', why: 'time' } as never);
    expect([three.said, three.alerts]).toEqual([["Time's up: your team wins round 3!"], []]);
  });

  it('a swap of sides: the round once at the seam, each player\'s new part in their own view, and their badge', () => {
    for (const [team, role, now] of [[TEAMS[0], 'Guard', 'guarding'], [TEAMS[1], 'Rescue', 'rescuing']] as const) {
      const s = seat('core.hostage', team, false);
      expect(s.look(hostage(HOSTAGE_WAITING))).toBe('');
      expect(s.m.role).toBe(role === 'Guard' ? 'Rescue' : 'Guard');
      s.m.event({ e: 'sides', a: 'swap', round: 4, team: 'b' } as never);
      s.m.event({ e: 'elim', a: 'start', round: 4 } as never);
      s.look({ ...hostage(HOSTAGE_WAITING), sd: 1 });
      expect(s.m.role).toBe(role);
      expect(s.said).toEqual([`You are now ${now} the hostages`]);
    }
  });

  it('only what is the player\'s or their side\'s: who follows them, who carries the bomb', () => {
    const led = md({ ...hostage(), hg: [[0, 0, 0, 0, HOSTAGE_FOLLOWING, 0], [0, 0, 0, 0, HOSTAGE_WAITING, -1]] });
    expect(seat('core.hostage', TEAMS[0], false).look(led)).toBe('1 following you');
    const bomb = (carrier: number) => md({ ts: [0, 0], el: [1, 0, 2, 2], rs: 90, bm: [BOMB_CARRIED, 0, 0, 0, carrier, 0, -1, -1, -1] });
    expect(seat('core.bomb', TEAMS[0], false).look(bomb(0))).toContain('You carry the bomb');
    expect(seat('core.bomb', TEAMS[0], false).look(bomb(7))).toContain('Carried by P7');
    expect(seat('core.bomb', TEAMS[1], false).look(bomb(7))).toBe('');
  });
});

describe('three players: the goal stands once, in the fourth quarter', () => {
  const plain = (html: string) => html.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const three = (over: Partial<StripInput>, title = 'Mode') => {
    const { strip, panel } = threeStrip({ ...base, seats: base.seats.slice(0, 3), ...over }, title);
    return { strip: plain(stripHtml(strip)), panel: plain(panelHtml(panel)) };
  };

  it('Hostage Rescue: the round on the strip, how many are saved and how many win in the quarter', () => {
    expect(three({ mode: 'core.hostage', md: hostage(HOSTAGE_RESCUED, HOSTAGE_WAITING) })).toEqual({ strip: 'Embers 0 3 alive 2:23 Round 3 · match 6:12 Tide 1 1 alive', panel: 'Mode ✚ 1 of 2 rescued 1 to win First to 4 rounds' });
    expect(three({ mode: 'core.hostage', md: hostage(HOSTAGE_WAITING), timeLeft: 0 }).strip).toContain('Last round');
  });

  it('a score to reach, the leader without teams, and the wave: only in the quarter', () => {
    expect(three({})).toEqual({ strip: 'Embers 0 3 alive 6:12 Tide 1 1 alive', panel: 'Mode First to 4' });
    const dm = three({ mode: 'core.deathmatch', teams: null });
    expect(dm.strip).not.toMatch(/First to|Leader/);
    expect(dm.panel).toBe('Mode Rollo 12 Leader First to 4');
    const waves = three({ mode: 'core.zombies', teams: null, allied: true, timed: false, md: md({ ts: [], zb: [3, 17, 0, 7] }) });
    expect(waves).toEqual({ strip: '17 left 3 of 4 up', panel: 'Mode Wave 3 Best 7' });
  });

  it('a mission says its name once', () => {
    expect(three({ mode: 'core.coop', teams: null, allied: true, timed: false }, 'Co-op Mission')).toEqual({ strip: '3 of 4 up', panel: 'Co-op Mission' });
  });

  it('Bomb: where it is stands for its name, which is the mode\'s', () => {
    const input = { mode: 'core.bomb', map: { entities: [{ kind: 'bombsite', label: 'A' }] } as unknown as MapDocument };
    const bomb = (state: number, site = -1) => md({ ts: [0, 0], el: [1, 0, 2, 2], rs: 90, bm: [state, 0, 0, 0, -1, 0, -1, -1, site] });
    expect(three({ ...input, md: bomb(BOMB_CARRIED) }, 'Bomb').panel).toBe('Bomb ✱ With the attackers First to 4 rounds');
    expect(three({ ...input, md: bomb(BOMB_PLANTED, 0) }, 'Roulette: Bomb').panel).toBe('Roulette: Bomb ✱ Planted at A First to 4 rounds');
  });
});
