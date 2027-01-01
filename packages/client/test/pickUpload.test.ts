import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEFAULT_THRESHOLDS, RESOURCE_BUDGETS, loadMap, mapIdentity, serializeMap, withTrackVehicles } from '@tiletrigger/shared';
import { CommunityStore, communityHandler, type PickCheck } from '../../server/src/community.ts';
import { checkCommunityMap } from '../../server/src/communityCheck.ts';

/**
 * PICK-UPLOAD-SIZE: the file a host sends when the hub asks for a map that earned Community Pick, against the hub's own
 * handler, store and check. The map as played went up indented (over the 3 MiB a map may have, where its own file was
 * half that), and read back as another version wherever it had set pieces or basements; and nobody read the answer.
 */
const hub = { port: 0 };
let n = 0;
vi.mock('../src/game/hub.ts', () => ({ hubAddress: () => ({ host: '127.0.0.1', port: hub.port, path: '/', secure: false }) }));
vi.mock('../src/account.ts', () => ({ accessToken: () => 'host-token', currentAccount: () => ({ sub: 'host' }) }));
const { sendPlayReport } = await import('../src/communityMaps.ts');
const { pickFile } = await import('../src/game/communityPlays.ts');

const dir = mkdtempSync(join(tmpdir(), 'tt-pick-upload-'));
let store: CommunityStore;
let server: Server;
let handler: ReturnType<typeof communityHandler> | null = null;
let check: (text: string, hash: string) => Promise<PickCheck> = checkCommunityMap;
beforeAll(async () => {
  store = new CommunityStore(dir, { ...DEFAULT_THRESHOLDS, players: 1, hosts: 1, days: 1 });
  server = createServer((req, res) => void handler!(req, res, () => res.end()));
  // (Reading a big map holds this process, the hub in it, for longer than an idle connection is kept.)
  server.keepAliveTimeout = 60_000;
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  hub.port = (server.address() as AddressInfo).port;
});
afterAll(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
});
const saved = globalThis.CompressionStream;
afterEach(() => {
  globalThis.CompressionStream = saved;
  check = checkCommunityMap;
});

/** One of our maps under a community map's id, as its file; the menu's reading of it; the map as its match plays it; its listed identity. */
function hosted(file: string, name: string, change: (raw: Record<string, any>) => void = () => {}) {
  const raw = JSON.parse(readFileSync(new URL(`../../../maps/${file}.json`, import.meta.url), 'utf8')) as Record<string, any>;
  raw.metadata = { ...raw.metadata, id: `m_${name.padEnd(16, 'x')}`, name };
  delete raw.metadata.release;
  change(raw);
  const text = JSON.stringify(raw);
  const menu = loadMap(text);
  if (!menu.ok) throw new Error(menu.issues[0]!.message);
  const match = loadMap(withTrackVehicles(structuredClone(menu.map)), undefined, { played: true });
  if (!match.ok) throw new Error(match.issues[0]!.message);
  return { text, played: match.map, id: mapIdentity(match.map) };
}

/** The map is listed, played and reported by its host (another each time: the hub counts one match an hour from each), who sends `text` when asked. */
async function report(m: { id: ReturnType<typeof mapIdentity> }, text: () => string | null) {
  const code = `AB${String(++n).padStart(4, '2')}`;
  store.listed({ code, name: 'x', host: 'x', map: 'x', mode: 'core.tdm', players: 1, max: 8, version: 2, relay: false, community: true, ...m.id } as never, 'someone', 'Someone');
  store.ticketIssued(code, `host${n}`);
  // (A handler each: the hub takes four files a minute from one address.)
  handler = communityHandler(store, { verify: async () => ({ sub: `host${n}` }) as never, owners: new Set(), trustProxy: false, check: (t, h) => check(t, h), published: null });
  return sendPlayReport({ code, contentHash: m.id.contentHash, players: [{ sub: `host${n}`, minutes: 10, early: false }] }, text);
}
const row = (m: { id: { contentHash: string } }, s = store) => s.mine('someone').flatMap((x) => x.versions).find((v) => v.contentHash === m.id.contentHash)!;
/** The hub started again on the same files. */
const reloaded = async (m: { id: { contentHash: string } }, status: string) => {
  // (It writes its list a moment after a change.)
  await vi.waitFor(() => expect(row(m, new CommunityStore(dir, DEFAULT_THRESHOLDS)).status).toBe(status), { timeout: 10_000, interval: 200 });
  return new CommunityStore(dir, DEFAULT_THRESHOLDS);
};

describe('the file sent for a Community Pick', () => {
  it('a big map: indented as played it is over the limit, its file is taken, the same version, also after the hub starts again', async () => {
    // (The campus is about as big as the limit, now over it, now under: more of its own pickups keep it over.)
    const m = hosted('st_johns', 'bigone', (raw) => {
      const one = raw.entities.find((e: { kind: string }) => e.kind === 'pickup');
      for (let i = 0; i < 400; i++) raw.entities.push({ ...one, id: `more_${i}`.padEnd(64, 'x') });
    });
    const old = serializeMap(m.played);
    const file = pickFile(m.id.contentHash, m.text, m.played)!;
    expect(Buffer.byteLength(old)).toBeGreaterThan(RESOURCE_BUDGETS.mapBytes);
    const r = await report(m, () => file);
    expect(r).toMatchObject({ wantFile: true, file: { status: 'pick' } });
    expect(row(m).status).toBe('pick');
    const again = await reloaded(m, 'pick');
    const kept = loadMap(again.pickFile(m.id.contentHash)!);
    expect(kept.ok && mapIdentity(kept.map).contentHash).toBe(m.id.contentHash);
  }, 120_000);

  /** A small map made big with pickups: under 3 MiB as its file, over it indented. */
  const near = (name: string) =>
    hosted('iron_coast', name, (raw) => {
      const one = raw.entities.find((e: { kind: string }) => e.kind === 'pickup');
      while (raw.entities.length < RESOURCE_BUDGETS.entities - 400) raw.entities.push({ ...one, id: `more_${name}_${raw.entities.length}`.padEnd(64, 'x'), position: [one.position[0] + 0.12345678901234, one.position[1] + 0.00000000001234, one.position[2] + 0.12345678901234], yaw: 1.123456789012345 });
      raw.metadata.description = '';
    });
  /** The hub's reading of a file without its walk over the ground (seconds for a map this big; the first case has it all). */
  const reading = async (text: string, hash: string): Promise<PickCheck> => {
    const r = loadMap(text);
    if (!r.ok) return { ok: false, reason: `it doesn't load: ${r.issues[0]!.message}` };
    return mapIdentity(r.map).contentHash === hash ? { ok: true, name: 'x', description: '', modes: ['core.tdm'], recommendedPlayers: { min: 2, max: 8 } } : { ok: false, reason: "the file's content hash is not the version that earned the pick" };
  };

  for (const gzip of [true, false])
    it(`near the limit, ${gzip ? 'gzipped' : 'plain'}: indented it is refused and the page says so; its file is taken`, async () => {
      check = reading;
      if (!gzip) globalThis.CompressionStream = undefined as never;
      const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const was = near(gzip ? 'oldzip' : 'oldplain');
      const m = near(gzip ? 'newzip' : 'newplain');
      const size = Buffer.byteLength(m.text);
      expect(size).toBeGreaterThan(RESOURCE_BUDGETS.mapBytes * 0.7);
      expect(size).toBeLessThanOrEqual(RESOURCE_BUDGETS.mapBytes);
      expect(Buffer.byteLength(serializeMap(was.played))).toBeGreaterThan(RESOURCE_BUDGETS.mapBytes);
      const old = await report(was, () => serializeMap(was.played));
      // Plain, the hub stops reading at 3 MiB: an error. Unzipped it reads it, refuses it, and answers 200.
      if (gzip) expect(old!.file).toEqual({ status: 'failed' });
      else expect((old!.file as { error: string }).error).toMatch(/too large|fetch failed/);
      expect(warned).toHaveBeenCalledTimes(1);
      expect(row(was).status).not.toBe('pick');
      const r = await report(m, () => pickFile(m.id.contentHash, m.text, m.played));
      expect(r!.file).toEqual({ status: 'pick' });
      expect(warned).toHaveBeenCalledTimes(1);
      await reloaded(m, 'pick');
      warned.mockRestore();
    }, 60_000);

  it('set pieces and basements: the map as played reads back as another version, its file as the one listed', async () => {
    const m = hosted('test_coverage', 'pieces');
    const again = loadMap(JSON.stringify(m.played));
    expect(again.ok && mapIdentity(again.map).contentHash).not.toBe(m.id.contentHash);
    expect(pickFile(m.id.contentHash, m.text, m.played)).toBe(m.text);
    // Nothing the hub would know it by: nothing goes, and the page knows.
    expect(pickFile(m.id.contentHash, undefined, m.played)).toBeNull();
    const quiet = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect((await report(m, () => null))!.file).toHaveProperty('error');
    expect(row(m).status).toBe('wanted');
    quiet.mockRestore();
  });

  it('a track, whose cars join as the match starts: as played, in one line', () => {
    const m = hosted('apex_ring', 'track');
    expect(pickFile(m.id.contentHash, m.text, m.played)).toBe(JSON.stringify(m.played));
  });

  it('no file at hand (a match taken over from its host): as played, in one line', () => {
    const m = hosted('the_spillway', 'takenover');
    expect(pickFile(m.id.contentHash, undefined, m.played)).toBe(JSON.stringify(m.played));
  });
});
