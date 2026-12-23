import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOMB_CARRIED, BT_OBJ_ACTIVE, BT_OBJ_PLANTED, BT_ROUND_PLAYING, HOSTAGE_WAITING, breakthroughSectors, type Faction, type MapDocument, type ModeSnapshot } from '@tiletrigger/shared';
import { ModeHud } from '../src/game/modeHud.ts';
import type { Hud } from '../src/game/hud.ts';

/**
 * HU05 (docs/audits/gpt/HUD.md): the mode's action hints name the player's own Use key, the one their HUD's Use prompt
 * shows (`Hud.useKey`: F by default, a rebound key, or RB for a further player on a controller), not a fixed E.
 */
const TEAMS: Faction[] = [
  { id: 'a', name: 'Alpha', color: '#ff8a3a' } as Faction,
  { id: 'b', name: 'Bravo', color: '#5ab0ff' } as Faction,
];

function fakeHud(key: string, team: Faction) {
  const messages: string[] = [];
  let status = '';
  let markers: { id: string; label: string }[] = [];
  const hud = {
    box: { append: () => {} },
    waitLabel: '',
    useKey: () => key,
    team: () => team,
    hasTeam: () => true,
    name: (s: number | null) => `P${s}`,
    size: () => ({ w: 1280, h: 720 }),
    showMessage: (text: string) => messages.push(text),
    setModeScores: () => {},
    setModeStatus: (html: string) => (status = html),
    setModeMarkers: (m: { id: string; label: string }[]) => (markers = m),
    modeStatusBottom: () => 0,
  };
  return { hud: hud as unknown as Hud, messages, status: () => status, markers: () => markers };
}

/** A seat's mode HUD without a scene: the world visuals are another seat's (ModeHud's split-screen path). */
function modeHud(hud: Hud, map: MapDocument, mode: string): ModeHud {
  const view = { project: () => ({ x: 640, y: 360 }) };
  const first = { visuals: {} } as unknown as ModeHud;
  return new ModeHud(hud, view as never, map, TEAMS, mode, () => 0, first);
}

const map = (id: string): MapDocument => JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')) as MapDocument;

describe('HU05: mode hints name the player\'s own Use key', () => {
  it('Bomb: picking the bomb up tells you to plant it with your Use key', () => {
    for (const key of ['F', 'J', 'RB']) {
      const f = fakeHud(key, TEAMS[0]!);
      const m = modeHud(f.hud, { entities: [] } as unknown as MapDocument, 'core.bomb');
      m.snapshot({ bm: [BOMB_CARRIED, 0, 0, 0, 0, 0, -1, -1, -1] } as unknown as ModeSnapshot);
      m.event({ e: 'bomb', a: 'pickup', s: 0 } as never);
      expect(f.messages).toEqual([`You have the bomb: plant it at a site (${key}, then hold still)`]);
    }
  });

  it('Hostage Rescue: a waiting hostage says Rescue with your Use key', () => {
    const f = fakeHud('RB', TEAMS[0]!);
    const m = modeHud(f.hud, { entities: [] } as unknown as MapDocument, 'core.hostage');
    m.snapshot({ hg: [[0, 0, 5, 0, HOSTAGE_WAITING, -1]] } as unknown as ModeSnapshot);
    m.frame([], { x: 0, y: 1.6, z: 0 }, 0, 0);
    expect(f.markers().map((x) => x.label)).toEqual(['Rescue (RB) · 5 m']);
  });

  it('Breakthrough: beside a charge, plant (attacking) or defuse (defending) with your Use key', () => {
    (globalThis as { document?: unknown }).document ??= { createElement: () => ({ classList: { toggle: () => {} } }) };
    const doc = map('test_breakthrough');
    const sectors = breakthroughSectors(doc);
    const i = doc.entities.findIndex((e) => e.kind === 'objective' && e.objective === 'target');
    expect(i).toBeGreaterThanOrEqual(0);
    const target = doc.entities[i] as Extract<MapDocument['entities'][number], { kind: 'objective' }>;
    const active = sectors.findIndex((s) => s.order === target.sector);
    const eye = { x: target.position[0] + 1, y: target.position[1] + 1.6, z: target.position[2] };
    for (const [team, state, word] of [
      [TEAMS[0]!, BT_OBJ_ACTIVE, 'plant a charge'],
      [TEAMS[1]!, BT_OBJ_PLANTED, 'defuse'],
    ] as const) {
      for (const key of ['F', 'RB']) {
        const f = fakeHud(key, team);
        const m = modeHud(f.hud, doc, 'core.breakthrough');
        m.snapshot({ bt: [1, 1, 0, active, 20, 0, 0, BT_ROUND_PLAYING], bo: [[i, state, -1, 30, -1]] } as unknown as ModeSnapshot);
        m.frame([], eye, 0, 0);
        expect(f.status()).toContain(`<em>${key}: ${word}, then hold still</em>`);
      }
    }
  });

  it('the key is escaped into the HUD\'s HTML', () => {
    (globalThis as { document?: unknown }).document ??= { createElement: () => ({ classList: { toggle: () => {} } }) };
    const doc = map('test_breakthrough');
    const i = doc.entities.findIndex((e) => e.kind === 'objective' && e.objective === 'target');
    const target = doc.entities[i] as Extract<MapDocument['entities'][number], { kind: 'objective' }>;
    const active = breakthroughSectors(doc).findIndex((s) => s.order === target.sector);
    const f = fakeHud('<', TEAMS[0]!);
    const m = modeHud(f.hud, doc, 'core.breakthrough');
    m.snapshot({ bt: [1, 1, 0, active, 20, 0, 0, BT_ROUND_PLAYING], bo: [[i, BT_OBJ_ACTIVE, -1, 30, -1]] } as unknown as ModeSnapshot);
    m.frame([], { x: target.position[0] + 1, y: target.position[1] + 1.6, z: target.position[2] }, 0, 0);
    expect(f.status()).toContain('<em>&#60;: plant a charge');
  });
});
