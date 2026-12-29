// The owner's Publish dialog (editor/ownerPublish.ts) against the hub's own publishing code (server publish.ts) on this
// machine: a map of the owner's as a new map, and in an official map's place (shared map/slot.ts).
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_TEAMS, builtInRecord, loadMap, mapContentHash, serializeMap, slotCheck, stampMapRelease, type MapDocument, type MapEntity, type ValidationIssue } from '@tiletrigger/shared';
import { PublishedMaps, publishHandler } from '../../server/src/publish.ts';
import { makeMap } from '../../shared/test/helpers.ts';
import { El, page, pageDom } from './pageDom.ts';

const OWN = 'map_q7wz2k9xh4';
/** An official map (an open yard, a start and a hill each side of the middle), revision 8 of its line, under `id`. */
function official(id: string, name: string): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `yard_${x}${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 });
  const m = makeMap(tiles, []);
  m.entities = [
    { id: 'start_a', kind: 'spawn', position: [0, 0, 0], yaw: 0, faction: DEFAULT_TEAMS[0]!.id },
    { id: 'start_b', kind: 'spawn', position: [16, 0, 16], yaw: 0, faction: DEFAULT_TEAMS[1]!.id },
    { id: 'hill_1', kind: 'hill', position: [8, 0, 8], radius: 3 },
  ] as MapEntity[];
  Object.assign(m.metadata, { id, name, author: 'Tile Trigger', description: 'A yard.', supportedModes: ['core.tdm', 'core.deathmatch'] });
  m.metadata.release = { mapId: 'm_aaaaaaaaaaaaaaaa', versionId: 'v_aaaaaaaaaaaaaaaa', revision: 8, contentHash: mapContentHash(m), schemaVersion: m.formatVersion, releasedAt: '2026-11-30T13:26:38.000Z' };
  const r = loadMap(serializeMap(m), undefined, { forEditing: true });
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}
const OLD = official('old_yard', 'Old Yard');
/** The owner's own map, made from it. */
function mine(change?: (m: MapDocument) => void): MapDocument {
  const m = structuredClone(OLD);
  Object.assign(m.metadata, { id: OWN, name: 'New Yard', parentId: 'old_yard', release: undefined });
  change?.(m);
  return stampMapRelease(m);
}

const hub = vi.hoisted(() => ({ port: 0 }));
vi.mock('../src/game/hub.ts', () => ({ hubAddress: () => ({ host: '127.0.0.1', port: hub.port, path: '/', secure: false }) }));
vi.mock('../src/account.ts', () => ({ accessToken: () => 'owner-token' }));
// (The maps built into the site: made by the client's build.)
const built = vi.hoisted(() => ({ maps: [] as { key: string }[], releases: {} as Record<string, unknown> }));
vi.mock('virtual:map-index', () => ({ default: built.maps }));
vi.mock('virtual:map-releases', () => ({ default: built.releases }));
built.maps.push({ key: 'old_yard' }, { key: 'far_yard' });
Object.assign(built.releases, { old_yard: builtInRecord(OLD), far_yard: builtInRecord(official('far_yard', 'Far Yard')) });

pageDom();
vi.stubGlobal('Option', class extends El {
  constructor(label: string, value: string) {
    super('option');
    this.textContent = label;
    this.value = value;
  }
});
const kept = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
vi.stubGlobal('confirm', () => true);
// A browser gives an answer it may keep (Cache-Control: max-age) again without asking, unless it is told to ask.
const ask = globalThis.fetch;
let browserCache = new Map<string, { until: number; text: string }>();
/** What the line does: the hub's list of maps doesn't come; a change never leaves, stops half-way, or arrives and its answer is lost. */
let trouble: 'no list' | 'not sent' | 'half sent' | 'answer lost' | null = null;
vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
  const read = (init.method ?? 'GET') === 'GET';
  // (An answer that comes late is for the browser that asked.)
  const cache = browserCache;
  const held = cache.get(url);
  if (read && held && held.until > Date.now() && (init.cache ?? 'default') === 'default') return new Response(held.text);
  const lost = trouble === 'no list' ? url.endsWith('/api/v1/maps') : trouble !== null && !read;
  if (lost && trouble === 'half sent') await sendHalf(url, init);
  if (lost && trouble === 'answer lost') await ask(url, init);
  if (lost) throw new TypeError('Failed to fetch');
  const res = await ask(url, init);
  const age = /max-age=(\d+)/.exec(res.headers.get('Cache-Control') ?? '')?.[1];
  if (read && res.ok && age && init.cache !== 'no-store') cache.set(url, { until: Date.now() + Number(age) * 1000, text: await res.clone().text() });
  return res;
});
async function sendHalf(url: string, init: RequestInit): Promise<void> {
  const body = Buffer.from(await new Response(init.body).arrayBuffer());
  await new Promise<void>((done) => {
    const r = request(url, { method: 'PUT', headers: { ...(init.headers as Record<string, string>), 'Content-Length': body.length } });
    r.on('error', () => {}).on('close', done);
    r.write(body.subarray(0, body.length / 2), () => r.destroy());
  });
}

/** The site as a page loaded now has it: its own memory, with what the browser kept. */
async function loadPage() {
  vi.resetModules();
  const { openPublishDialog } = await import('../src/editor/ownerPublish.ts');
  return { openPublishDialog, ...(await import('../src/publishedMaps.ts')) };
}
let site = await loadPage();
/**
 * The page loaded again. After a change the page before it asks for the hub's list by itself, and what the browser keeps of
 * that answer is what the next one is given: it has to be in first (loaded sooner, it is given the list from before).
 */
async function nextPage(): Promise<void> {
  await site.hubPublishedMaps();
  site = await loadPage();
}

let dir: string;
let store: PublishedMaps;
let server: Server;
beforeAll(async () => {
  server = createServer((req, res) => void publishHandler(store, { owners: new Set(['owner']), verify: async () => ({ sub: 'owner' }) as never, trustProxy: false })(req, res, () => res.end()));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  hub.port = (server.address() as AddressInfo).port;
});
afterAll(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
});
beforeEach(async () => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = mkdtempSync(join(tmpdir(), 'tt-publish-dialog-'));
  store = new PublishedMaps(dir, new Set(['old_yard', 'far_yard']));
  kept.clear();
  browserCache = new Map();
  trouble = null;
  site = await loadPage();
});

type Check = (slot: string, map: MapDocument, signal: AbortSignal) => Promise<ValidationIssue[]>;
const checked: Check = async (_slot, map) => slotCheck(OLD, map, { asks: [{ by: 'Story (North)', mode: 'core.koth' }] });
/** The dialog, open on `doc`: what it says, and its parts by their words. */
async function open(doc: MapDocument, check: Check = checked) {
  const dialog = page.createElement('dialog');
  const said: string[] = [];
  await site.openPublishDialog(dialog as unknown as HTMLDialogElement, {
    doc: () => doc,
    builtIn: (id) => id === 'old_yard' || id === 'far_yard',
    official: () => [{ id: 'far_yard', name: 'Far Yard' }, { id: 'old_yard', name: 'Old Yard' }],
    check,
    toast: (t) => void said.push(t),
  });
  const id = (i: string) => dialog.querySelector(`#${i}`)!;
  const go = dialog.querySelectorAll('button').find((b) => b.classList.contains('primary'))!;
  return {
    said,
    go,
    text: () => dialog.textContent,
    versions: () => dialog.querySelectorAll('li').map((li) => li.textContent).filter((t) => / · /.test(t)).map((t) => t.replace(/^.* · /, '')),
    where: dialog.querySelector('fieldset')!,
    button: (words: string) => dialog.querySelectorAll('button').find((b) => b.textContent === words),
    agree: id('ed-publish-agreed'),
    anyway: () => id('ed-publish-agreed').parent!,
    slot: () => id('ed-publish-slot').value,
    inPlaceOf(slot: string) {
      id('ed-publish-slot').value = slot;
      id('ed-publish-slot').dispatch('change');
    },
    tick(on = true) {
      id('ed-publish-agreed').checked = on;
      id('ed-publish-agreed').dispatch('change');
    },
    inPlace: () => id('ed-publish-in-place'),
  };
}
const until = (what: () => unknown) => vi.waitFor(() => expect(what()).toBeTruthy());
/** `map` published in the old yard's place, from a dialog of its own. */
async function publish(map: MapDocument) {
  const d = await open(map);
  d.inPlaceOf('old_yard');
  await until(() => !d.go.disabled);
  d.go.click();
  await until(() => d.text().includes('Published New Yard in the place of'));
  await until(() => d.button('Go back to the built-in version'));
  return d;
}
/** What the hub gives players: each map's ID, revision and description. */
const given = () => store.list().map((e) => [e.id, e.release?.revision, e.description]);
/** What a page plays instead of the maps built in. */
const inPlay = async () => [...(await site.publishedMaps()).values()].map((e) => [e.id, e.release?.revision]);

describe('the Publish dialog', () => {
  it("a map of the owner's: a new map, as before, unless an official map's place is chosen", async () => {
    const doc = mine();
    const d = await open(doc);
    expect(d.where.hidden).toBe(false);
    expect(d.text()).toContain('As a new map');
    expect(d.text()).toContain(`This adds New Yard (${OWN}) as a new official map for everyone.`);
    // The map it was made from is one step away, not chosen.
    expect([d.inPlace().checked, d.slot()]).toEqual([false, 'old_yard']);
    expect([d.go.textContent, d.go.disabled]).toEqual(['Publish as a new map', false]);
    d.go.click();
    await until(() => d.text().includes('Published New Yard.'));
    expect(store.list().map((e) => [e.id, e.added])).toEqual([[OWN, true]]);
    await until(() => d.button('Take this map down'));
  });

  it("in an official map's place: under its ID as its next version, nothing private in it, the owner's map untouched, and back again", async () => {
    const doc = mine();
    const before = structuredClone(doc);
    const d = await open(doc);
    d.inPlaceOf('old_yard');
    // It says what it replaces, and waits for the check.
    expect(d.text()).toContain('New Yard takes the place of the official Old Yard (old_yard) for everyone');
    expect([d.go.textContent, d.go.disabled]).toEqual(['Publish in the place of Old Yard', true]);
    await until(() => !d.go.disabled);
    expect(d.text()).toMatch(/Changes.*The name becomes "New Yard"/);
    expect(d.anyway().hidden).toBe(true);
    d.go.click();
    await until(() => d.button('Go back to the built-in version'));
    expect(d.said).toEqual(['Published New Yard in the place of Old Yard for everyone']);

    // The hub has the official map in its next version, and no map more; players get it.
    expect(store.list().map((e) => [e.id, e.name, e.added, e.release?.mapId, e.release?.revision])).toEqual([['old_yard', 'New Yard', false, 'm_aaaaaaaaaaaaaaaa', 9]]);
    expect(await inPlay()).toEqual([['old_yard', 9]]);
    const sent = store.get('old_yard')!;
    expect(sent).not.toContain(OWN);
    expect(sent).not.toContain(doc.metadata.release!.mapId);
    // The map in MapMaker is as it was: its ID, its origin and its own version.
    expect(doc).toEqual(before);

    d.button('Go back to the built-in version')!.click();
    await until(() => d.said.includes('Back to the built-in version'));
    expect(d.text()).toContain('Back to the built-in version.');
    expect(d.text()).not.toContain('Published New Yard in the place');
    expect(store.list()).toEqual([]);
    expect(await inPlay()).toEqual([]);
  });

  it('remembers the place for the next version, which follows the last', async () => {
    await publish(mine());
    const next = await open(mine((m) => void (m.metadata.description = 'A yard, again.')));
    expect([next.inPlace().checked, next.slot()]).toEqual([true, 'old_yard']);
    // By the name players see now.
    expect(next.go.textContent).toBe('Publish in the place of New Yard');
    await until(() => !next.go.disabled);
    next.go.click();
    await until(() => store.list()[0]?.release?.revision === 10);
    expect(given()).toEqual([['old_yard', 10, 'A yard, again.']]);
    // And the one before it, back again.
    await until(() => next.button('Restore'));
    next.button('Restore')!.click();
    await until(() => next.text().includes('Restored the'));
    expect(given()).toEqual([['old_yard', 9, 'A yard.']]);
  });

  it('a page loaded right after it has the new version, the place chosen and the way back; undone, every page has the built-in map again', async () => {
    await publish(mine());
    // (The browser answers from the list it kept, for 30 s.)
    await nextPage();
    expect(await inPlay()).toEqual([['old_yard', 9]]);
    const d = await open(mine());
    expect([d.inPlace().checked, d.slot(), d.go.textContent]).toEqual([true, 'old_yard', 'Publish in the place of New Yard']);
    await until(() => d.button('Go back to the built-in version'));
    expect(d.versions()).toEqual(['New Yard (published now)']);

    d.button('Go back to the built-in version')!.click();
    await until(() => d.text().includes('Back to the built-in version.'));
    expect(await inPlay()).toEqual([]);
    await nextPage();
    expect(await inPlay()).toEqual([]);
    // Another browser.
    browserCache = new Map();
    kept.clear();
    site = await loadPage();
    expect(await inPlay()).toEqual([]);
  });

  it.each([
    ['not sent', 'here'],
    ['half sent', 'here'],
    ['answer lost', 'here'],
    ['not sent', 'on the page loaded again'],
    ['answer lost', 'on the page loaded again'],
  ] as const)('a publish that fails on the way (%s), pressed again %s: one version, whole, and the same one', async (how, where) => {
    // (The hub's own word of a body that stops.)
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    let d = await open(mine());
    d.inPlaceOf('old_yard');
    await until(() => !d.go.disabled);
    trouble = how;
    d.go.click();
    await until(() => d.text().includes('No answer from the hub (Failed to fetch)'));
    trouble = null;
    // The hub has all of it or nothing, and this page plays what the hub has.
    const arrived = store.list().map((e) => e.release);
    expect(arrived).toEqual(how === 'answer lost' ? [expect.objectContaining({ revision: 9, current: true })] : []);
    if (where !== 'here') {
      await nextPage();
      d = await open(mine());
      expect([d.inPlace().checked, d.slot()]).toEqual([true, 'old_yard']);
    }
    expect(await inPlay()).toEqual(arrived.map(() => ['old_yard', 9]));

    await until(() => !d.go.disabled);
    d.go.click();
    await until(() => /Published New Yard in the place of (Old|New) Yard\./.test(d.text()));
    expect(given()).toEqual([['old_yard', 9, 'A yard.']]);
    if (arrived.length) expect(store.list()[0]!.release).toEqual(arrived[0]);
    await until(() => d.button('Go back to the built-in version'));
    expect(d.versions()).toEqual(['New Yard (published now)']);
    quiet.mockRestore();
  });

  it('an undo that arrives and whose answer is lost shows as done', async () => {
    const d = await publish(mine());
    trouble = 'answer lost';
    d.button('Go back to the built-in version')!.click();
    await until(() => d.text().includes('No answer from the hub (Failed to fetch)'));
    trouble = null;
    expect(await inPlay()).toEqual([]);
    await until(() => !d.button('Go back to the built-in version'));
    expect(d.versions()).toEqual(['New YardRestore']);
  });

  it('each publish carries a higher revision than the built-in map and than any before it, an undone and a restored one too', async () => {
    const version = (description: string) => mine((m) => void (m.metadata.description = description));
    const revisions: number[] = [OLD.metadata.release!.revision];
    const next = async (description: string) => {
      const d = await publish(version(description));
      expect(given()).toEqual([['old_yard', expect.any(Number), description]]);
      expect(await inPlay()).toHaveLength(1);
      revisions.push(store.list()[0]!.release!.revision);
      return d;
    };
    await next('One.');
    const two = await next('Two.');
    two.button('Go back to the built-in version')!.click();
    await until(() => two.text().includes('Back to the built-in version.'));
    const three = await next('Three.');
    // An earlier one again, and one after it.
    three.button('Restore')!.click();
    await until(() => three.text().includes('Restored the'));
    await next('Four.');
    expect(revisions).toEqual([...new Set(revisions)].sort((a, b) => a - b));
    expect(revisions.slice(0, 4)).toEqual([8, 9, 10, 11]);
  });

  it("goes nowhere while the hub's list doesn't come: which version is the newest isn't known then", async () => {
    await publish(mine());
    const next = await open(mine((m) => void (m.metadata.description = 'A yard, again.')));
    await until(() => !next.go.disabled);
    trouble = 'no list';
    next.go.click();
    await until(() => /Published New|No answer/.test(next.text()));
    expect(next.text()).toContain('No answer from the hub (Failed to fetch)');
    expect(given()).toEqual([['old_yard', 9, 'A yard.']]);
    // The same button, once it comes again.
    trouble = null;
    next.go.click();
    await until(() => next.text().includes('Published New Yard in the place'));
    expect(given()).toEqual([['old_yard', 10, 'A yard, again.']]);
  });

  it('what it would break is named and waits for a tick; an error of the map itself never goes', async () => {
    const less = mine((m) => void (m.entities = m.entities.filter((e) => e.kind !== 'hill')));
    const d = await open(less);
    d.inPlaceOf('old_yard');
    await until(() => !d.anyway().hidden);
    expect(d.text()).toMatch(/Would break.*It can't play King of the Hill.*Story \(North\) plays it here/);
    expect(d.go.disabled).toBe(true);
    d.tick();
    expect(d.go.disabled).toBe(false);
    d.tick(false);
    expect(d.go.disabled).toBe(true);
    // The tick is for this place only.
    d.tick();
    d.inPlaceOf('far_yard');
    expect([d.go.disabled, d.agree.checked]).toEqual([true, false]);

    const broken = await open(mine((m) => void m.entities.push({ ...m.entities[0]! })));
    expect(broken.go.disabled).toBe(true);
    broken.inPlaceOf('old_yard');
    await until(() => broken.text().includes('Would break'));
    expect([broken.go.disabled, broken.anyway().hidden]).toEqual([true, true]);
  });

  it('a check that stops is no yes; the answer for a place no longer chosen is not shown', async () => {
    const answers: ((issues: ValidationIssue[]) => void)[] = [];
    const d = await open(mine(), (slot) => (slot === 'far_yard' ? Promise.reject(new Error('out of memory')) : new Promise((r) => answers.push(r))));
    d.inPlaceOf('old_yard');
    d.inPlaceOf('far_yard');
    await until(() => d.text().includes('The check did not finish: out of memory'));
    answers[0]!([]);
    await new Promise((r) => setTimeout(r));
    expect(d.text()).toContain('out of memory');
    expect([d.go.disabled, d.anyway().hidden]).toEqual([true, false]);
  });

  it("an official map open as itself goes out as itself: no other's place is offered", async () => {
    const doc = structuredClone(OLD);
    doc.metadata.description = 'Mended.';
    const d = await open(doc);
    expect(d.where.hidden).toBe(true);
    expect([d.go.textContent, d.go.disabled]).toEqual(['Publish the new version', false]);
    d.go.click();
    await until(() => d.button('Go back to the built-in version'));
    expect(store.list().map((e) => [e.id, e.release?.revision])).toEqual([['old_yard', 9]]);
    // (As before: MapMaker goes on from the version it published.)
    expect(doc.metadata.release!.revision).toBe(9);
  });

  // (OLD-COPY-PUBLISH, found on 26 December 2026 while an old map was put back over a new one built in: it counted on from
  // the copy's own revision, so the game went on with its newer version while the dialog said "Published".)
  describe('an older copy of an official map, open as itself (its file, or a save from before)', () => {
    /** The yard as it was two versions before the one built in. */
    const older = (description = 'The first yard.'): MapDocument => {
      const m = structuredClone(OLD);
      m.metadata.description = description;
      m.metadata.release = { ...OLD.metadata.release!, versionId: 'v_bbbbbbbbbbbbbbbb', revision: 6, contentHash: mapContentHash(m), releasedAt: '2026-11-01T10:00:00.000Z' };
      return m;
    };
    const send = async (doc: MapDocument) => {
      const d = await open(doc);
      d.go.click();
      await until(() => /Published Old Yard\.|No answer/.test(d.text()));
      return d;
    };

    it('goes out as the version after the newest, as it was or changed since, and the game takes it', async () => {
      const doc = older();
      await send(doc);
      expect([given(), await inPlay()]).toEqual([[['old_yard', 9, 'The first yard.']], [['old_yard', 9]]]);
      // MapMaker goes on from the version it published.
      doc.metadata.description = 'The first yard, mended.';
      await send(doc);
      expect(given()).toEqual([['old_yard', 10, 'The first yard, mended.']]);
      // Another old copy, over what the hub has by now, changed before it goes.
      const changed = older();
      changed.metadata.description = 'Another try.';
      await send(changed);
      expect([given(), await inPlay()]).toEqual([[['old_yard', 11, 'Another try.']], [['old_yard', 11]]]);
    });

    it('from just before the version built in, and changed: not under the same number', async () => {
      const doc = older();
      doc.metadata.release!.revision = 7;
      doc.metadata.description = 'Changed at home.';
      await send(doc);
      expect([given(), await inPlay()]).toEqual([[['old_yard', 9, 'Changed at home.']], [['old_yard', 9]]]);
    });

    it('is after the ones taken back since, too', async () => {
      const d = await publish(mine((m) => void (m.metadata.description = 'New.')));
      d.button('Go back to the built-in version')!.click();
      await until(() => d.text().includes('Back to the built-in version.'));
      await send(older());
      expect(given()).toEqual([['old_yard', 10, 'The first yard.']]);
    });

    it('sent again because the answer was lost, it stays the version it is; with no list nothing goes', async () => {
      const doc = older();
      const d = await open(doc);
      trouble = 'no list';
      d.go.click();
      await until(() => d.text().includes('No answer from the hub'));
      expect(given()).toEqual([]);
      trouble = 'answer lost';
      d.go.click();
      await until(() => given().length);
      await until(() => !d.go.disabled);
      trouble = null;
      d.go.click();
      await until(() => d.text().includes('Published Old Yard.'));
      expect(given()).toEqual([['old_yard', 9, 'The first yard.']]);
    });

    it('the version built in, sent as it is, stays that version', async () => {
      await send(structuredClone(OLD));
      expect(given()).toEqual([['old_yard', 8, 'A yard.']]);
    });
  });
});
