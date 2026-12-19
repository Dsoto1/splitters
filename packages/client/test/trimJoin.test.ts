import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  DEFAULT_RULES,
  EditHistory,
  MAP_FORMAT_VERSION,
  PROTOCOL_VERSION,
  applyCommand,
  buildMapDecor,
  buildMapGeometry,
  builtInSetPieces,
  changeStyleCommand,
  loadMap,
  mapAsPlayed,
  openingCommand,
  roomCommand,
  serializeMap,
  setPieceTrim,
  styleSampleBuilding,
  type EditCommand,
  type MapDocument,
  type ServerMessage,
  type WorldBox,
} from '@tiletrigger/shared';
import { makeMap } from '../../shared/test/helpers.ts';
import { MatchHost, type MatchHostSink } from '../src/game/matchHost.ts';

/**
 * MapMaker 3b, the Trim pass, across live joins (GPT's oversight, MASTER.md 19 Dec 2026: "Check actual joins and
 * previews. This covers shared code only."). A building's trim is never stored: it is worked out where the map
 * expands (the host's page, a dedicated server) and rides the welcome as `setPieceTrim`. So what must hold is that
 * everyone in a match draws the very same boxes, in the same materials and tints:
 *
 * - the host's own page (its welcome comes through the match worker: a structured clone) and a friend's (JSON);
 * - a friend who joins late, and one who comes back;
 * - a friend who takes the match over when the host leaves (main.ts takeOver hosts the welcome's map as it came) and
 *   the people who join them;
 * - a building re-dressed in MapMaker between two matches (a match's map is fixed while it plays, and MapMaker has
 *   no shared session: a new look reaches friends in the next match's welcome), with Undo and Redo, and after Save
 *   and reopening.
 *
 * The real MatchHost (the object the match worker runs), driven as admission.test.ts drives it.
 */

beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= globalThis;
  g.document ??= { hidden: false };
});

const lib = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);

/** The styles that give trim (content/styles/<id>.json `building.trim`). */
const STYLES = ['collegiate', 'imperial', 'urban', 'medieval'] as const;
/** Medieval Village's sill: the owner's pick of 2026-12-19, a lighter oak than the frame's beam. */
const MEDIEVAL_SILL = { material: 'core.oak_planks', tint: '#9d95c2' };

/** A yard to play on (as admission.test.ts) in Suburban Chaos, whose style gives no trim. */
const yard = (): MapDocument => {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 4], [50, 0, 4], [10, 0, 10], [40, 0, 10]]);
  map.metadata.playerCaps = { 'core.tdm': { recommended: 4, max: 4 } };
  map.classicStructure.theme = 'core.suburban';
  return map;
};

/** A 4 × 2-bay house of two storeys at bay (x0, 10): a door and a window downstairs, two windows upstairs. Returns its copy's id. */
const addHouse = (doc: MapDocument, x0: number): { doc: MapDocument; id: string } => {
  const before = new Set((doc.setPieces ?? []).map((p) => p.id));
  const r = { x0, y0: 10, x1: x0 + 3, y1: 11 };
  let d = run(doc, roomCommand(doc, r, 0));
  d = run(d, roomCommand(d, r, 1));
  d = run(d, openingCommand(d, { bay: [x0 + 1, 10], side: 'S' }, 0, 'door'));
  d = run(d, openingCommand(d, { bay: [x0 + 3, 10], side: 'S' }, 0, 'window'));
  d = run(d, openingCommand(d, { bay: [x0, 10], side: 'S' }, 1, 'window'));
  d = run(d, openingCommand(d, { bay: [x0 + 2, 11], side: 'N' }, 1, 'window'));
  const id = d.setPieces!.find((p) => !before.has(p.id))!.id;
  return { doc: d, id };
};

/** The yard with one house per trim style, each dressed with MapMaker's Change style, and a fifth left in Suburban Chaos. */
const village = (): { doc: MapDocument; ids: Record<string, string> } => {
  let doc = yard();
  const ids: Record<string, string> = {};
  STYLES.forEach((style, i) => {
    const h = addHouse(doc, 20 + i * 8);
    doc = run(h.doc, changeStyleCommand(h.doc, h.id, style));
    ids[style] = h.id;
  });
  const plain = addHouse(doc, 20 + STYLES.length * 8);
  ids.suburban = plain.id;
  return { doc: plain.doc, ids };
};

/** A map file opened to play: what the menu hands a match (main.ts, mapIndex.ts) and a dedicated server loads. */
const opened = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues[0]?.message);
  return r.map;
};
/** A welcome's map as a page reads it (session.ts onMessage). */
const read = (map: unknown): MapDocument => {
  const r = loadMap(map, undefined, { played: true });
  if (!r.ok) throw new Error(r.issues[0]?.message);
  return r.map;
};

type Trim = { min: number[]; max: number[]; yaw: number | null; id: string; material: string | null; tint: string | null };
/** The buildings' trim a page draws from a map: every box, where it is, what it dresses, its material and tint. */
const drawn = (map: MapDocument): Trim[] =>
  buildMapDecor(map)
    .filter((b: WorldBox) => b.kind === 'trim' && ((map as MapDocument & { setPieceTrim?: WorldBox[] }).setPieceTrim ?? []).includes(b))
    .map((b: WorldBox) => ({ min: [...b.min], max: [...b.max], yaw: b.yaw ?? null, id: b.sourceId, material: b.surface?.material ?? null, tint: b.surface?.tint ?? null }));
const of = (trim: readonly Trim[], id: string) => trim.filter((t) => t.id.startsWith(`sp_${id}_`));
const sills = (trim: readonly Trim[]) => trim.filter((t) => t.material === MEDIEVAL_SILL.material && t.tint === MEDIEVAL_SILL.tint);

const until = async (cond: () => boolean, ms = 30000) => {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 20));
  }
};
type Welcome = Extract<ServerMessage, { t: 'welcome' }>;

/** A browser host and the links the test opens. */
class Host {
  readonly host: MatchHost;
  readonly local: ServerMessage[] = [];
  /** What each link was sent, as text (what crosses the wire). */
  readonly sent = new Map<number, string[]>();
  private match: { phase: string; tick: number; phaseEndTick: number } | null = null;
  private next = 1;

  constructor(map: MapDocument) {
    const sink: MatchHostSink = {
      // (The match worker posts it to the page: a structured clone.)
      local: (m) => this.local.push(structuredClone(m)),
      send: (id, text) => (this.sent.get(id) ?? this.sent.set(id, []).get(id)!).push(text),
      close: () => undefined,
      guest: () => undefined,
      facts: () => undefined,
    };
    this.host = new MatchHost(map, { name: 'Host', botFill: 2, difficulty: 'normal', rules: { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2] } }, sink);
    this.host.onMatch = (m) => (this.match = m as unknown as typeof this.match);
  }
  async start(): Promise<this> {
    await this.host.start();
    await until(() => !!this.match);
    return this;
  }
  /** The host's own welcome, as its page got it. */
  mine(): Welcome {
    return this.local.find((m): m is Welcome => m.t === 'welcome')!;
  }
  /** A friend's link opens and says hello; the welcome it is sent (parsed from the text). */
  join(name: string, pk?: string): { id: number; welcome: Welcome; text: string } {
    const id = this.next++;
    this.host.open(id);
    this.host.message(id, JSON.stringify({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name, ...(pk ? { pk } : {}) }));
    const text = (this.sent.get(id) ?? []).find((t) => t.startsWith('{"t":"welcome"'));
    if (!text) throw new Error(`${name} got no welcome: ${(this.sent.get(id) ?? []).join(' ').slice(0, 200)}`);
    return { id, welcome: JSON.parse(text) as Welcome, text };
  }
  drop(id: number): void {
    this.host.closed(id);
  }
  /** Everyone loaded and the countdown cut short: the match is being played. */
  async playing(ids: number[]): Promise<void> {
    this.host.ready();
    for (const id of ids) this.host.message(id, JSON.stringify({ t: 'ready' }));
    await until(() => this.match!.phase === 'countdown' || this.match!.phase === 'playing');
    this.match!.phaseEndTick = this.match!.tick;
    await until(() => this.match!.phase === 'playing');
  }
  stop(): void {
    this.host.stop();
  }
}

const hosts: Host[] = [];
const hostOf = async (map: MapDocument): Promise<Host> => {
  const h = new Host(map);
  hosts.push(h);
  return h.start();
};
afterEach(() => {
  for (const h of hosts.splice(0)) h.stop();
});

describe('MapMaker 3b: trim across live joins', () => {
  it('the fixture: four dressed houses with trim, Medieval with its lighter oak sill, the Suburban one bare', () => {
    const { doc, ids } = village();
    const trim = drawn(opened(doc));
    for (const style of STYLES) expect(of(trim, ids[style]!).length, style).toBeGreaterThan(20);
    expect(of(trim, ids.suburban!)).toEqual([]);
    // A sill under each of the three windows, on the Medieval house only, and nothing of it in the frame's dark oak beam.
    expect(sills(trim).length).toBe(3);
    expect(sills(of(trim, ids.medieval!)).length).toBe(3);
    // The style file is where the look comes from.
    expect(lib.packs.get('medieval')!.building!.trim!.sills).toEqual(MEDIEVAL_SILL);
    // Never stored: the file holds none of it.
    expect(serializeMap(doc)).not.toContain('setPieceTrim');
  });

  it("the Styles cards' sample house has the trim to show: Medieval's with the lighter oak sill (the cards draw its parts only, so far)", () => {
    // paletteBuilder.ts draws a style card from styleSampleBuilding's parts (setPieceParts): docs/MAPMAKER_DRESS.md
    // 3b, "Left for later". This is the trim such a picture would add, so the look a card promises can be checked.
    const count = (style: string) => {
      const { def, placement } = styleSampleBuilding(style);
      return setPieceTrim(placement, def, lib.packs.get(style)!.themes[0] ?? 'core.suburban', lib);
    };
    for (const style of STYLES) expect(count(style).length, style).toBeGreaterThan(20);
    expect(count('suburban')).toEqual([]);
    // The sample house has six windows: a lighter oak sill under each.
    const medieval = count('medieval');
    expect(medieval.filter((b) => b.surface?.material === MEDIEVAL_SILL.material && b.surface?.tint === MEDIEVAL_SILL.tint).length).toBe(6);
    expect(medieval.every((b) => b.kind === 'trim')).toBe(true);
  });

  it('a friend joining a browser host draws the trim the host draws: the same boxes, materials and tints', async () => {
    const { doc, ids } = village();
    const map = opened(doc);
    const expected = drawn(map);
    const h = await hostOf(map);
    // The host's own page reads its welcome like anyone's.
    const host = drawn(read(h.mine().map));
    expect(host).toEqual(expected);
    // A friend who joins in the lobby.
    const ann = h.join('Ann', 'pk-ann');
    const guest = read(ann.welcome.map);
    expect(drawn(guest)).toEqual(host);
    expect(sills(of(drawn(guest), ids.medieval!)).length).toBe(3);
    // The trim is look only on the friend's page too: the same collision as the host's, none of it trim.
    expect(buildMapGeometry(guest)).toEqual(buildMapGeometry(read(h.mine().map)));
    expect(buildMapGeometry(guest).some((b) => b.kind === 'trim')).toBe(false);
    // One who joins while it is played, and one who comes back: the same welcome.
    await h.playing([ann.id]);
    const ben = h.join('Ben', 'pk-ben');
    expect(drawn(read(ben.welcome.map))).toEqual(host);
    h.drop(ann.id);
    const back = h.join('Ann', 'pk-ann');
    expect(drawn(read(back.welcome.map))).toEqual(host);
    // (And as sent, byte for byte: the trim is the one list, not worked out again per friend.)
    const sent = (w: Welcome) => JSON.stringify((w.map as MapDocument & { setPieceTrim?: unknown }).setPieceTrim);
    expect(sent(ben.welcome)).toBe(sent(ann.welcome));
    expect(sent(back.welcome)).toBe(sent(ann.welcome));
  }, 120000);

  it('a friend who takes the match over hosts the same trim for the people who join them', async () => {
    const { doc } = village();
    const first = await hostOf(opened(doc));
    const host = drawn(opened(doc));
    expect(host.length).toBeGreaterThan(80);
    expect(drawn(read(first.mine().map))).toEqual(host);
    const ann = first.join('Ann', 'pk-ann');
    first.stop();
    // main.ts takeOver: the welcome's map as it came, hosted from Ann's page.
    const second = await hostOf(ann.welcome.map);
    expect(drawn(read(second.mine().map))).toEqual(host);
    const cat = second.join('Cat', 'pk-cat');
    expect(drawn(read(cat.welcome.map))).toEqual(host);
    // And once more down the line.
    const third = await hostOf(cat.welcome.map);
    expect(drawn(read(third.join('Dee', 'pk-dee').welcome.map))).toEqual(host);
  }, 120000);

  it('a welcome with trim a page cannot read still joins, without any (never half of it)', async () => {
    const { doc } = village();
    const h = await hostOf(opened(doc));
    const w = h.join('Ann').welcome;
    const odd = JSON.parse(JSON.stringify(w.map)) as MapDocument & { setPieceTrim: { surface?: { tint?: unknown } }[] };
    odd.setPieceTrim[odd.setPieceTrim.length - 1]!.surface = { ...odd.setPieceTrim[0]!.surface, tint: 'red' };
    const page = read(odd);
    expect(drawn(page)).toEqual([]);
    expect(buildMapGeometry(page)).toEqual(buildMapGeometry(read(w.map)));
  }, 120000);

  it('a house re-dressed in MapMaker between matches reaches the friend, through Undo and Redo, Save and reopening', async () => {
    const base = addHouse(yard(), 20);
    const history = new EditHistory(base.doc);
    // The Test's map (editorApp.ts: the map as played, without its release block) and a hosted match's welcome.
    const tested = (d: MapDocument): MapDocument => {
      const { release: _r, ...metadata } = d.metadata;
      void _r;
      return mapAsPlayed({ ...d, metadata });
    };
    const joined = async (d: MapDocument): Promise<{ host: Trim[]; guest: Trim[] }> => {
      const h = await hostOf(tested(d));
      const out = { host: drawn(read(h.mine().map)), guest: drawn(read(h.join('Ann', 'pk-ann').welcome.map)) };
      h.stop();
      return out;
    };
    // Suburban Chaos: no trim on either side, and no field in the welcome.
    const bare = await hostOf(tested(history.doc));
    expect(drawn(read(bare.mine().map))).toEqual([]);
    expect(bare.join('Ann', 'pk-ann').text).not.toContain('setPieceTrim');
    bare.stop();

    // Change style → Medieval Village: both sides draw its trim, the lighter sills among it.
    history.execute('Change style', ok(changeStyleCommand(history.doc, base.id, 'medieval')).command);
    const medieval = await joined(history.doc);
    expect(medieval.host.length).toBeGreaterThan(20);
    expect(medieval.guest).toEqual(medieval.host);
    expect(sills(medieval.guest).length).toBe(3);
    // The same as a file of it opened to play (the menu's Host online, a dedicated server).
    expect(drawn(opened(history.doc))).toEqual(medieval.host);

    // → Collegiate Gothic: other boxes, other materials, none of Medieval's left.
    history.execute('Change style', ok(changeStyleCommand(history.doc, base.id, 'collegiate')).command);
    const collegiate = await joined(history.doc);
    expect(collegiate.guest).toEqual(collegiate.host);
    expect(collegiate.host).not.toEqual(medieval.host);
    expect(sills(collegiate.guest)).toEqual([]);

    // Undo: Medieval's again, exactly; Undo: none; Redo, Redo: Collegiate's, exactly.
    history.undo();
    expect(drawn(tested(history.doc))).toEqual(medieval.host);
    const undone = await joined(history.doc);
    expect(undone.host).toEqual(medieval.host);
    expect(undone.guest).toEqual(medieval.host);
    history.undo();
    expect(drawn(tested(history.doc))).toEqual([]);
    history.redo();
    expect(drawn(tested(history.doc))).toEqual(medieval.host);
    history.redo();
    expect(drawn(tested(history.doc))).toEqual(collegiate.host);
    history.undo();

    // Save and reopen in MapMaker (the file keeps the style, never the trim), then play it: the same trim.
    const file = serializeMap(history.doc);
    expect(file).not.toContain('setPieceTrim');
    const reopened = loadMap(file, undefined, { forEditing: true });
    expect(reopened.ok).toBe(true);
    if (!reopened.ok) return;
    // (The same map: the reader orders a file's keys its own way, so compared as data.)
    expect(JSON.parse(serializeMap(reopened.map))).toEqual(JSON.parse(file));
    const again = await joined(reopened.map);
    expect(again.host).toEqual(medieval.host);
    expect(again.guest).toEqual(medieval.host);
  }, 240000);
});
