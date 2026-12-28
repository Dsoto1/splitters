import { describe, expect, it } from 'vitest';
import { MAP_FORMAT_VERSION, REPLACED_REASON, loadMap, needsNewerGame, olderGame } from '@tiletrigger/shared';
import { makeMap } from '../../shared/test/helpers.ts';
import { FOLLOW_TRAVEL_MS, RECONNECT_FOR_MS, afterLinkEnds, badMapExit, leaveMessage, welcomeRefusal } from '../src/game/rejoinPolicy.ts';

describe('what an online page does when its link ends', () => {
  const gone = 'no game open with code ABC234 — check the code, and that the host still has the match open (Esc → Host game)';

  it('follows the host to its next map through every failed try (a vote, the rotation): the party arrives together', () => {
    // The e2e party flow on a loaded runner: the friend got `travel`, its one rejoin came while the host was still
    // loading the next map, failed, and the friend was left on the menu while the party played on.
    for (const reason of [gone, "found the game but couldn't connect to it", 'lost the connection to the host', 'no answer within 30 s']) {
      expect(afterLinkEnds({ reason, how: undefined, rejoining: true, following: true })).toBe('retry');
      expect(afterLinkEnds({ reason, how: 'lost', rejoining: true, following: true })).toBe('retry');
    }
    expect(FOLLOW_TRAVEL_MS).toBeGreaterThan(RECONNECT_FOR_MS);
  });

  it('still stops on a refusal or on leaving, even while following', () => {
    expect(afterLinkEnds({ reason: 'the match is full', how: 'rejected', rejoining: true, following: true })).toBe('menu');
    expect(afterLinkEnds({ reason: undefined, how: undefined, rejoining: true, following: true })).toBe('menu');
  });

  it('reconnects after a lost link, and keeps trying while reconnecting; a game that is gone ends it', () => {
    expect(afterLinkEnds({ reason: 'lost the connection to the host', how: 'lost', rejoining: false, following: false })).toBe('retry');
    expect(afterLinkEnds({ reason: "found the game but couldn't connect to it", how: undefined, rejoining: true, following: false })).toBe('retry');
    expect(afterLinkEnds({ reason: gone, how: undefined, rejoining: true, following: false })).toBe('menu');
  });

  it('a first join that fails goes back to the menu and says why', () => {
    expect(afterLinkEnds({ reason: gone, how: undefined, rejoining: false, following: false })).toBe('menu');
    expect(afterLinkEnds({ reason: "found the game but couldn't connect to it", how: undefined, rejoining: false, following: false })).toBe('menu');
  });
});

describe('a tab another connection replaced (GPT audit N07)', () => {
  // The server closes the old link with 4010 "replaced by a new connection" when the same browser joins again
  // (packages/server/src/server.ts). The session reports a close after the welcome as lost, so the displaced tab tries
  // again and takes the place back: two tabs of one browser trade it to and fro (docs/audits/gpt/ARCH-RECOVERY.md on
  // wip/gpt-engine-audit; lane B's review docs/perf/2026-12-15-gpt-arch-review.md). Fixed with the server side
  // (packages/server/test/replaceConnection.test.ts): the host also sends the displaced tab a reject with this reason.
  it('a genuine loss still retries (the behaviour a fix keeps)', () => {
    expect(afterLinkEnds({ reason: 'could not reach server', how: 'lost', rejoining: false, following: false })).toBe('retry');
  });
  it('a deliberate replacement goes back to the menu instead of retrying', () => {
    expect(afterLinkEnds({ reason: 'replaced by a new connection', how: 'lost', rejoining: false, following: false })).toBe('menu');
  });
  it('a replacement that arrives as the reject (before the close) is final too, and says another tab took over', () => {
    expect(afterLinkEnds({ reason: REPLACED_REASON, how: 'rejected', rejoining: false, following: false })).toBe('menu');
    expect(afterLinkEnds({ reason: REPLACED_REASON, how: 'lost', rejoining: true, following: false })).toBe('menu');
    expect(leaveMessage(REPLACED_REASON, false)).toMatch(/another tab or window/);
  });
});

describe("the menu's line after a refusal (owner, 2026-12-15)", () => {
  it('the race: getting back in after a lost link, the host filled up meanwhile: final, "try again"', () => {
    for (const reason of ['server full (16 players)', 'match full (Sandgate takes 12 players in Team Deathmatch)', 'match full (a player-hosted game takes up to 10 friends)']) {
      expect(afterLinkEnds({ reason, how: 'rejected', rejoining: true, following: false })).toBe('menu');
      expect(leaveMessage(reason, true)).toBe('The server filled up before you got back in. Try again.');
    }
  });
  it('a first join to a full host keeps its usual line', () => {
    expect(leaveMessage('server full (16 players)', false)).toBeNull();
  });
  it('a ban says so in the host\'s own words', () => {
    expect(leaveMessage('You are banned from this server for 30 min: spam', true)).toBe('You are banned from this server for 30 min: spam');
    expect(leaveMessage('You were banned from this game', false)).toBe('You were banned from this game');
  });
  it('anything else is left to the usual "Disconnected: …"', () => {
    expect(leaveMessage('could not reach server', true)).toBeNull();
    expect(leaveMessage(undefined, true)).toBeNull();
  });
});

describe('MV03: a welcome whose map format this build cannot read (GPT audit MIXED-VERSIONS.md, 394cf4bd)', () => {
  // The exact failure a guest sees (session.ts welcome → loadMap → "invalid map: …"): a host one format ahead.
  const newer = () => {
    const tiles = [{ id: 'r', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 as const }];
    const doc = { ...makeMap(tiles), formatVersion: MAP_FORMAT_VERSION + 1 };
    const r = loadMap(doc, undefined, { played: true });
    if (r.ok) throw new Error('a newer format loaded');
    return badMapExit(r.issues);
  };

  it('control: the exit reason is the reader limit, and a first join with it goes to the menu', () => {
    expect(newer()).toMatch(/^invalid map: map format v\d+ is newer than this game supports/);
    expect(afterLinkEnds({ reason: newer(), how: undefined, rejoining: false, following: false })).toBe('menu');
  });

  it('control: transport failures while getting back in still retry', () => {
    expect(afterLinkEnds({ reason: "found the game but couldn't connect to it", how: undefined, rejoining: true, following: false })).toBe('retry');
    expect(afterLinkEnds({ reason: 'lost the connection to the host', how: 'lost', rejoining: true, following: true })).toBe('retry');
  });

  it('reload and rejoin: final at once (was retried for the whole reconnect window, then "your place there has gone")', () => {
    expect(afterLinkEnds({ reason: newer(), how: undefined, rejoining: true, following: false })).toBe('menu');
  });

  it('following the host to its next map: final at once (was retried for FOLLOW_TRAVEL_MS)', () => {
    expect(afterLinkEnds({ reason: newer(), how: undefined, rejoining: true, following: true })).toBe('menu');
  });

  it('the menu keeps the specific reason: this host runs a newer map format, update the game', () => {
    expect(leaveMessage(newer(), true) ?? '(no line of its own)').toMatch(/newer map format.*update/i);
  });
});

describe("a host whose page is older than this one (map format v80's second half: a refusal in both directions)", () => {
  // The welcome of a host one format behind: this page would open the map and play it otherwise than the host does.
  const welcome = (formatVersion: number, dedicated?: true) => ({ map: { formatVersion }, ...(dedicated ? { dedicated } : {}) });
  const older = welcomeRefusal(welcome(MAP_FORMAT_VERSION - 1))!;

  it('is left at the welcome; one of the same build is played', () => {
    expect(older).toBe(`the host plays an older map format (v${MAP_FORMAT_VERSION - 1})`);
    expect([welcomeRefusal(welcome(MAP_FORMAT_VERSION)), welcomeRefusal(welcome(MAP_FORMAT_VERSION, true))]).toEqual([null, null]);
    // (A newer one: the host doesn't let this page in, and the map wouldn't open.)
    expect(welcomeRefusal(welcome(MAP_FORMAT_VERSION + 1))).toBeNull();
  });

  it('is marked in the games list, as a newer one is; a listing that doesn’t say its format is shown as before', () => {
    expect([MAP_FORMAT_VERSION - 1, MAP_FORMAT_VERSION, MAP_FORMAT_VERSION + 1, undefined].map((mf) => [olderGame(mf), needsNewerGame(mf)])).toEqual([[true, false], [false, false], [false, true], [false, false]]);
  });

  it('is final: on the first join, after a dropped link or a reload, and at the host’s next map', () => {
    for (const [rejoining, following] of [[false, false], [true, false], [true, true]] as const) for (const how of [undefined, 'lost'] as const) expect(afterLinkEnds({ reason: older, how, rejoining, following })).toBe('menu');
  });

  it('is said in plain words: whom to ask and what to do; a server has no page to reload', () => {
    expect([false, true].map((r) => leaveMessage(older, r))).toEqual(Array(2).fill("This game's host runs an older version. Ask them to reload their page, or pick another game."));
    expect(leaveMessage(welcomeRefusal(welcome(MAP_FORMAT_VERSION - 1, true))!, false)).toBe('This server runs an older version of the game. Try again later, or pick another game.');
  });
});

describe("a map this page can't open for any other reason: the host runs a newer build (OLD-PAGE-PIECE)", () => {
  // The same exit (session.ts welcome → loadMap → "invalid map: …") in the same map format: a piece or a tile this build
  // doesn't know yet. The host plays the map, so it is right there; every new try gets the same map.
  const room = { id: 'room1', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 as const };
  const said = (doc: unknown) => {
    const r = loadMap(doc, undefined, { played: true });
    if (r.ok) throw new Error('the map opened');
    return badMapExit(r.issues);
  };
  const map = makeMap([room]);
  const reasons: Record<string, () => string> = {
    'a prop': () => said({ ...map, entities: [...map.entities, { id: 'new1', kind: 'prop', model: 'kit.from_next_week', position: [2, 0, 2], yaw: 0, scale: 1 }] }),
    'a tile': () => said(makeMap([room, { ...room, id: 'room2', x: 1, tile: 'core.from_next_week' }])),
  };

  it('control: the same map without the new piece opens', () => {
    expect(loadMap(map, undefined, { played: true }).ok).toBe(true);
  });

  for (const [what, reason] of Object.entries(reasons)) {
    it(`${what} from a newer build: the exit names it (for the console and a report)`, () => {
      expect(reason()).toMatch(/^invalid map: .*from_next_week/);
    });
    it(`${what}: final at once on a first join, while getting back in and while following the host`, () => {
      for (const o of [
        { rejoining: false, following: false },
        { rejoining: true, following: false },
        { rejoining: true, following: true },
      ])
        expect(afterLinkEnds({ reason: reason(), how: undefined, ...o })).toBe('menu');
    });
    it(`${what}: the menu says plainly to reload the page`, () => {
      for (const rejoining of [false, true]) expect(leaveMessage(reason(), rejoining)).toBe("This game's map has something your page doesn't know yet. Reload the page to update.");
    });
  }

  it('the exit names what stopped the map, not a warning that came before it', () => {
    expect(badMapExit([{ severity: 'warning', message: 'no flag stands' }, { severity: 'error', message: 'unknown tile "core.x"' }])).toBe('invalid map: unknown tile "core.x"');
  });

  it('a map format that is too new keeps its own line, with both numbers', () => {
    const line = leaveMessage(said({ ...map, formatVersion: MAP_FORMAT_VERSION + 1 }), false);
    expect(line).toBe(`This game runs a newer map format (v${MAP_FORMAT_VERSION + 1}; yours reads up to v${MAP_FORMAT_VERSION}). Reload the page to update.`);
  });
});
