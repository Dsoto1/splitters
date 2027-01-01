// What a new version would break or change in an official map's place, before it goes there (docs/HOSTING.md, "A new
// version in an official map's place"). MapMaker's Publish dialog shows the same list (shared map/slot.ts, sim/slotNav.ts):
//   node --experimental-transform-types --no-warnings tools/maps/slot-check.ts <file> [--slot <official map's ID>]
// <file>: a map exported from MapMaker. Without --slot, the official map with the file's own ID. It only reads; it exits
// with 1 when something would break.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODE_LABELS, initPhysics, loadMap, mapAsPlayed, parsePlaylist, parseRotationPreset, playableModes, readCampaign, slotAsks, slotCheck, type MapDocument, type Playlist, type RotationPreset } from '../../packages/shared/src/index.ts';
import { initNavigation, slotNavCheck } from '../../packages/shared/src/match.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const at = args.indexOf('--slot');
const slot = at >= 0 ? args.splice(at, 2)[1] : undefined;
const [file] = args;
const stop = (why: string): never => {
  console.error(why);
  process.exit(2);
};
if (!file) stop('usage: slot-check.ts <file> [--slot <official map ID>]');

/** A map's file, as made, with the format number the file itself has. */
function open(path: string): { map: MapDocument; format: number } {
  const text = readFileSync(path, 'utf8');
  const r = loadMap(text, undefined, { forEditing: true, openWithErrors: true });
  if (!r.ok) return stop(`${path} does not open:\n${r.issues.slice(0, 10).map((i) => `  ${i.message}`).join('\n')}`);
  return { map: r.map, format: (JSON.parse(text) as { formatVersion: number }).formatVersion };
}
const next = open(resolve(file!));
const id = slot ?? next.map.metadata.id;
const path = join(ROOT, 'maps', `${id}.json`);
if (!existsSync(path)) stop(`${id} is no official map${slot ? '' : ': name one with --slot <ID>'}`);
const official = open(path);

/** Every file of a folder under maps/, read by `parse` (null: left out). */
const all = <T>(dir: string, parse: (json: unknown) => T | null): T[] => readdirSync(join(ROOT, 'maps', dir)).filter((f) => f.endsWith('.json')).flatMap((f) => parse(JSON.parse(readFileSync(join(ROOT, 'maps', dir, f), 'utf8'))) ?? []);
const asks = slotAsks(official.map, {
  campaign: readCampaign(JSON.parse(readFileSync(join(ROOT, 'content/campaign.json'), 'utf8'))),
  rotations: all<RotationPreset>('rotations', parseRotationPreset),
  playlists: all<Playlist>('playlists', parsePlaylist),
});

const facts = ({ map, format }: { map: MapDocument; format: number }) => {
  const played = mapAsPlayed(map);
  const starts = new Map<string, number>();
  for (const e of played.entities) if (e.kind === 'spawn') starts.set(e.faction ?? 'shared', (starts.get(e.faction ?? 'shared') ?? 0) + 1);
  const { metadata: m } = map;
  return { 'map format': `${format}`, version: m.release ? `revision ${m.release.revision} of ${m.release.mapId}` : 'none', modes: playableModes(played).map((x) => MODE_LABELS[x]).join(', '), players: `${m.recommendedPlayers.min} to ${m.recommendedPlayers.max}`, teams: map.teamSetup?.sizes.join(' v ') ?? 'none', starts: [...starts].map(([t, n]) => `${t} ${n}`).join(', ') };
};
const [was, now] = [facts(official), facts(next)];
// (map/slot.ts intoSlot: a file with a version line of its own.)
if (next.map.metadata.release?.mapId !== official.map.metadata.release?.mapId) now.version = `goes out as the revision after it (the file's own line, ${now.version}, stays with the file)`;
console.log(`${file} (${next.map.metadata.id}) in the place of ${id}`);
for (const k of Object.keys(was) as (keyof typeof was)[]) console.log(`  ${k.padEnd(11)} ${was[k]}${was[k] === now[k] ? '' : `\n  ${''.padEnd(11)} → ${now[k]}`}`);
console.log(`  played by   ${asks.map((k) => `${k.by}: ${MODE_LABELS[k.mode]}${k.sides ? ` ${k.sides.join(' v ')}` : ''}`).join('; ') || 'nothing of ours by name'}`);

await Promise.all([initPhysics(), initNavigation()]);
const found = [...slotCheck(official.map, next.map, { asks, formats: { official: official.format, map: next.format } }), ...slotNavCheck(official.map, next.map)];
for (const [severity, title] of [['error', 'Would break'], ['warning', 'Look at'], ['suggestion', 'Changes']] as const) {
  const list = found.filter((i) => i.severity === severity);
  if (list.length) console.log(`\n${title}:\n${list.map((i) => `  ${i.message} [${i.code}]`).join('\n')}`);
}
if (!found.length) console.log('\nNothing to say.');
process.exit(found.some((i) => i.severity === 'error') ? 1 : 0);
