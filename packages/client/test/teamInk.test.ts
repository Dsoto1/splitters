import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_TEAMS, TEAM_IDENTITIES, type Faction, type MapDocument, type ModeSnapshot } from '@tiletrigger/shared';
import { contrast } from '../src/game/awardWho.ts';
import { SEAT_COLORS } from '../src/game/couch.ts';
import { fourStrip, type StripInput } from '../src/game/fourStrip.ts';
import { Hud } from '../src/game/hud.ts';
import { Minimap } from '../src/game/minimap.ts';
import { ModeHud } from '../src/game/modeHud.ts';
import { TEAM_SAFE_COLOURS } from '../src/game/teamColours.ts';
import { HUD_GROUND, HUD_INK, ON_GROUND, ON_PLATE, groundShade, hudTeams, plateInk } from '../src/game/teamInk.ts';

// SCORE-INK (docs/LOOK.md, "Team colours on the HUD"): a host may type any team colour, and a dark one left the score's
// digits near-black on it and the team's mark dark on dark. Read from what the HUD really writes, over every colour a
// match can start with (the palette, the 22 identities, the Colour vision sets, the shipped maps' own teams), the pair it
// was seen with, the darkest and the lightest a host can type, and a grid through all the rest.
const mapsDir = new URL('../../../maps/', import.meta.url);
const ofMaps = readdirSync(mapsDir).filter((f) => f.endsWith('.json')).flatMap((f) => ((JSON.parse(readFileSync(new URL(f, mapsDir), 'utf8')) as Partial<MapDocument>).factions ?? []).map((t) => t.color.toLowerCase()));
const offered = [...new Set([...DEFAULT_TEAMS.map((t) => t.color), ...TEAM_IDENTITIES.map((t) => t.color), ...Object.values(TEAM_SAFE_COLOURS).flat(), ...ofMaps])];
const typed = ['#000000', '#ffffff', '#aa2222', '#2222aa', '#0000ff', '#ff0000', '#777777'];
const steps = ['00', '33', '66', '99', 'cc', 'ff'];
const grid = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)));
const all = [...new Set([...offered, ...typed, ...grid])];

const pair = (color: string): Faction[] => [{ id: 'a', name: 'Ayes', color }, { id: 'b', name: 'Bees', color }] as Faction[];
/** Every colour `html` writes in: symbols, `color:` and the strip's `--c`. */
const writtenIn = (html: string) => [...html.matchAll(/(?:fill="|stroke="|[;"]color:|--c:)(#[0-9a-f]{6})/g)].map((m) => m[1]!);
const readable = (html: string, own: string) => {
  const used = writtenIn(html);
  expect(used.length, own).toBeGreaterThan(0);
  for (const c of used) expect(contrast(c, HUD_GROUND), `${own} written as ${c}`).toBeGreaterThanOrEqual(ON_GROUND);
};

function hudWith(teams: Faction[]) {
  const hud = Object.create(Hud.prototype) as Hud;
  const [sbLeft, sbRight] = [{ innerHTML: '', title: '' }, { innerHTML: '', title: '' }];
  Object.assign(hud, { roster: new Map([[0, { slot: 0, name: 'Ada', team: 'a' }], [1, { slot: 1, name: 'Bea', team: 'b' }]]), alive: new Map(), sbLeft, sbRight, modeScores: null, lastTeamScore: '' });
  hud.setTeams(teams);
  return { hud, sbLeft, sbRight };
}

describe('team colours on the HUD', () => {
  it("the score's digits read on every plate, and the mark under it on the dark", () => {
    for (const color of all) {
      const { hud, sbLeft, sbRight } = hudWith(pair(color));
      hud.setTeamScore([], 0, 0);
      for (const { innerHTML } of [sbLeft, sbRight]) {
        const [plate, under] = innerHTML.split('</b>') as [string, string];
        expect(plate).toContain(`background:${color}`);
        // (No colour on it: the stylesheet's own.)
        const ink = /;color:(#[0-9a-f]{6})/.exec(plate)?.[1] ?? HUD_INK;
        expect(contrast(ink, color), `${ink} on ${color}`).toBeGreaterThanOrEqual(ON_PLATE);
        readable(under, color);
        // (Over the world with no panel: a lightened mark has a shadow, one in its own colour stands as it did.)
        expect(under.includes('class="lit"'), color).toBe(groundShade(color) !== color);
      }
    }
  });

  it('names (kill feed, chat, board, kill cam, whoever you hit) and the strip for three and four', () => {
    for (const color of all) {
      const { hud } = hudWith(pair(color));
      for (const c of [hud.nameColor(0), hud.team(1)!.color]) expect(contrast(c, HUD_GROUND), color).toBeGreaterThanOrEqual(ON_GROUND);
      const base: StripInput = { mode: 'core.ctf', phase: 'playing', timeLeft: 60, timed: true, limit: 3, md: { fl: [[0, 0, 0, 0, 0, -1, 0], [1, 0, 0, 0, 0, -1, 0]] } as unknown as ModeSnapshot, teams: hud.stripTeams([]), seats: [], leader: null, allied: false, up: [2, 2], map: null, sectors: [], nameOf: String };
      const flags = fourStrip(base);
      const hill = fourStrip({ ...base, mode: 'core.koth', md: { hl: [0, 1, 20] } as unknown as ModeSnapshot });
      for (const html of [flags.left, flags.right, flags.goal, hill.goal]) readable(html, color);
    }
  });

  it('the flag and hill lines, their markers and minimap squares; the world keeps the colour picked', () => {
    for (const color of all) {
      let status = '';
      let marks: { color: string }[] = [];
      const hud = { compact: false, box: { append: () => {} }, waitLabel: '', useKey: () => 'F', team: () => pair(color)[0], hasTeam: () => true, name: String, size: () => ({ w: 640, h: 360 }), showMessage: () => {}, matchAlert: () => {}, setModeScores: () => {}, setModeStatus: (h: string) => (status = h), setModeMarkers: (m: typeof marks) => (marks = m), modeStatusBottom: () => 0 } as unknown as Hud;
      const map = { entities: [{ kind: 'hill', position: [0, 0, 0] }] } as unknown as MapDocument;
      for (const md of [{ fl: [[0, 2, 1, 0, 1, -1, 9], [1, 0, 5, 0, 5, -1, 0]], ft: [3, 4] }, { hl: [0, 1, 20] }, { el: [1, 0, 2, 3] }]) {
        const m = new ModeHud(hud, { project: () => ({ x: 9, y: 9 }) } as never, map, pair(color), 'core.ctf', () => 0, { visuals: { update: () => {} } } as unknown as ModeHud);
        m.snapshot(md as unknown as ModeSnapshot);
        m.frame([], { x: 0, y: 1.6, z: 0 }, 0, 0);
        readable(status, color);
        for (const c of [...marks, ...m.minimapBlips(), ...m.sharedMarks()]) expect(contrast(c.color, HUD_GROUND), color).toBeGreaterThanOrEqual(ON_GROUND);
      }
    }
    expect(hudWith(pair('#2222aa')).hud.team(0)!.plate).toBe('#2222aa');
  });

  it("a minimap square's sign reads on it, on the corner's and on the whole map", () => {
    // (A sign is written once on a canvas of its own and put down as a picture, signStamps.ts: the ink it was written in goes with it.)
    const own = () => {
      const c: { ink?: string; getContext: () => object } = { getContext: () => w };
      const w = { fillStyle: '', scale: () => undefined, measureText: () => ({ width: 6, actualBoundingBoxAscent: 7 }), fillText: () => (c.ink = w.fillStyle) };
      return c;
    };
    vi.stubGlobal('document', { createElement: own });
    for (const color of [...all, ...all.map(groundShade)]) {
      const drawn: [square: string, sign: string][] = [];
      let square = '';
      const g: Record<string, unknown> = new Proxy({} as Record<string, unknown>, {
        get: (t, k) => (k === 'fillRect' ? () => (square = t.fillStyle as string) : k === 'drawImage' ? (src: { ink?: string }) => src.ink && drawn.push([square, src.ink]) : (t[k as string] ?? (() => undefined))),
        set: (t, k, v) => ((t[k as string] = v), true),
      });
      const canvas = { width: 210, height: 210, hidden: false, getContext: () => g } as unknown as HTMLCanvasElement;
      const map = new Minimap(canvas);
      (map as unknown as { plan: object }).plan = { width: 1000, height: 1000 };
      map.update(0, 0, 0, [{ x: 4, z: 4, color, label: '⚑' }]);
      map.drawWhole(canvas, 0, 0, 0, [{ x: 4, z: 4, color, label: '⚑' }]);
      expect(drawn.length).toBe(2);
      for (const [on, sign] of drawn) {
        expect(on).toBe(color);
        expect(contrast(sign, on), `${sign} on ${on}`).toBeGreaterThanOrEqual(ON_PLATE);
      }
    }
    vi.unstubAllGlobals();
  });

  it("the game's own colours look as they did: the dark ink, and written in themselves", () => {
    for (const { id, color } of DEFAULT_TEAMS) {
      // (Crimson alone changes: the dark ink stood at 4.1 on it, white at 4.6.)
      expect(plateInk(color), id).toBe(id === 'crimson' ? '#ffffff' : HUD_INK);
      expect(groundShade(color), id).toBe(color);
    }
    for (const color of [...SEAT_COLORS, '#00d1ff', '#ff8a3d']) expect(plateInk(color)).toBe(HUD_INK);
    // Nothing that could be read changes, and a team given twice keeps its own colour for its plate.
    for (const color of all) {
      if (contrast(HUD_INK, color) >= ON_PLATE) expect(plateInk(color)).toBe(HUD_INK);
      if (contrast(color, HUD_GROUND) >= ON_GROUND) expect(groundShade(color)).toBe(color);
      expect(hudTeams(hudTeams(pair(color)))[0]!.plate).toBe(color);
    }
    // What a match can start with from Match Setup and doesn't look as it did: one identity's plate, and three of the Colour vision sets.
    const changed = offered.filter((c) => !ofMaps.includes(c) && (plateInk(c) !== HUD_INK || groundShade(c) !== c));
    expect(changed.sort()).toEqual(['#6a7488', '#7a4aa8', '#9a6a4a', '#a800ff']);
  });
});
