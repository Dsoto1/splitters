import { stageSides, type CampaignData } from '../campaign/campaign.ts';
import { RETIRED_PROPS } from '../content/retiredProps.ts';
import { mapFormatRefusal } from '../protocol.ts';
import { capsLine, mapPlayerCaps } from '../sim/matchSetup.ts';
import { NPC_ROLE_SPECS, matchTeams } from '../sim/npc.ts';
import type { Playlist } from '../sim/playlist.ts';
import type { RotationPreset } from '../sim/rotation.ts';
import { MODE_LABELS, isGameMode, isTeamMode, mapCanRun, playableModes, type GameMode } from '../sim/rules.ts';
import { spawnShortfall } from '../sim/spawns.ts';
import { categoryLine } from './categories.ts';
import { shapeChecks } from './headroom.ts';
import { canonicalJson, stampAfter } from './identity.ts';
import { MAP_FORMAT_VERSION, NPC_ROLES } from './mapKeys.ts';
import type { BuiltInRecord, PublishedRelease } from './publishedChoice.ts';
import { mapGates, mapTier } from './qualityGates.ts';
import type { MapDocument, MapRelease } from './schema.ts';
import { TILE_ALIASES, withTileAliases } from './setPieceAliases.ts';
import { builtInSetPieces } from './setPieceLibrary.ts';
import { expandSetPieces } from './setPieces.ts';
import { validateMap, type IssueSeverity, type ValidationIssue } from './validate.ts';

/**
 * A new version for an official map's place, its slot (docs/HOSTING.md, "A new version in an official map's place").
 * The owner makes it as a map of their own, with an ID of its own; it goes out under the official map's ID, which is
 * what everything a player keeps goes by: favourites, Story's wins and unlocks, rotations, links, the map's card.
 *
 * - `intoSlot` makes the copy that goes out. The owner's own map keeps its ID and its versions.
 * - `slotCheck` lists what would break or change there, against the official map as it is; sim/slotNav.ts
 *   `slotNavCheck` adds what only the navmesh knows. MapMaker's Publish dialog shows the list,
 *   `tools/maps/slot-check.ts` prints it. It only reports: it changes no map, no roster and no team size.
 */

/** Where an official map's version line stands: its map ID and newest revision (metadata.release). */
export type SlotRelease = Pick<MapRelease, 'mapId' | 'revision'>;

/**
 * The version a slot's next one follows: the built-in map's, or the hub's copy's where that is the same map further on.
 * So the next one is a higher revision than either, and the site, hosts and the daily workflow all pick it
 * (publishedChoice.ts, rule 5). `kept`: the versions the hub has kept of the slot, oldest first, so that it is a higher
 * one than those undone since, too: they say no revision, but none was more than one further than the newest before it.
 */
export function slotRelease(builtIn: Pick<BuiltInRecord, 'release'> | undefined, published: PublishedRelease | undefined, kept: readonly { at: number; hash: string }[] = []): SlotRelease | undefined {
  const own = builtIn?.release;
  if (!own) return published && { mapId: published.mapId, revision: published.revision };
  const itself = kept.findIndex((v) => v.hash === own.contentHash);
  const since = itself < 0 ? kept.filter((v) => v.at > Date.parse(own.releasedAt)) : kept.slice(itself + 1);
  return { mapId: own.mapId, revision: Math.max(own.revision + since.length, published?.mapId === own.mapId ? published.revision : 0) };
}

/**
 * The copy of `map` that goes out in an official map's place: the official map's ID and version line in place of the
 * map's own (its origin too, `parentId`: a private map's ID is nobody else's business). `map` itself is untouched.
 */
export function intoSlot(map: MapDocument, slot: { id: string; release?: SlotRelease | undefined }, now: Date = new Date()): MapDocument {
  return stampAfter(asSlot(map, slot.id), slot.release, now);
}

/** The map under a slot's ID, with no version of its own yet. */
function asSlot(map: MapDocument, id: string): MapDocument {
  const { release: _own, ...metadata } = map.metadata;
  return { ...map, metadata: { ...metadata, id, parentId: null } };
}

/** Something of ours that plays a slot in a mode, and at a size when it sets one: Story's mission, a rotation, a playlist. */
export interface SlotAsk {
  /** Who, as a sentence starts: "Story (The Jade Empire)". */
  by: string;
  mode: GameMode;
  /** Players a side (one side: everyone, free-for-all). */
  sides?: number[];
}

/** Everything of ours that plays the official map `map`: the campaign, the rotations and the playlists that name its ID. */
export function slotAsks(map: MapDocument, from: { campaign?: CampaignData; rotations?: readonly RotationPreset[]; playlists?: readonly Playlist[] }): SlotAsk[] {
  const id = map.metadata.id;
  const modes = playableModes(map);
  const out: SlotAsk[] = [];
  // Story plays a map in the mode its data names, else Team Deathmatch, else Deathmatch (client campaign/storyMatch.ts).
  const story = (mode = ''): GameMode => (isGameMode(mode) && modes.includes(mode) ? mode : modes.includes('core.tdm') ? 'core.tdm' : 'core.deathmatch');
  for (const s of from.campaign?.sectors ?? []) {
    for (const m of s.maps) {
      if (m.map !== id) continue;
      const mode = story(m.mode);
      const sides = isTeamMode(mode) ? stageSides(m, s.expedition.crew) : m.enemies === undefined ? null : [m.enemies + 1];
      out.push({ by: `Story (${s.name})`, mode, ...(sides ? { sides } : {}) });
    }
  }
  for (const c of from.campaign?.convergences ?? []) if (c.maps.includes(id)) out.push({ by: `Story (${c.name})`, mode: story(undefined) });
  for (const r of from.rotations ?? []) for (const m of r.maps) if (m.map === id) out.push({ by: `The rotation ${r.name}`, mode: m.mode });
  for (const p of from.playlists ?? []) for (const m of p.maps) if (m.map === id) out.push({ by: `The playlist ${p.name}`, mode: m.mode ?? modes[0]! });
  return out;
}

export interface SlotCheckOptions {
  /** What plays the slot (slotAsks). */
  asks?: readonly SlotAsk[];
  /** The two files' own format numbers (a loaded map is in this build's format already). */
  formats?: { official: number; map: number };
}

/** The pieces a mode plays with, as many as the map has of each: a version with fewer plays differently. */
const OBJECTIVES = { flag: 'flag bases', hill: 'hills', bombsite: 'bomb sites', hostage: 'hostages', rescue: 'rescue zones', sector: 'sectors', objective: 'Breakthrough objectives' } as const;

const few = (xs: readonly string[], most = 4): string => (xs.length > most ? `${xs.slice(0, most).join(', ')} and ${xs.length - most} more` : xs.join(', '));
const label = (m: GameMode): string => MODE_LABELS[m];

/**
 * What would break or change if `map` took the place of `official` (both as made: loadMap `forEditing`): errors, what
 * the slot would lose or CI refuses; warnings, what to look at; suggestions, what changes. Only what the new version
 * brings: a fault the official map has already isn't told again, and a map against itself has nothing to say.
 */
export function slotCheck(official: MapDocument, map: MapDocument, opts: SlotCheckOptions = {}): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  const say = (severity: IssueSeverity, code: string, message: string): void => void out.push({ severity, code, message });
  // Under the slot's ID, which a few rules go by (HORDE_MAPS), and with set pieces laid out: what is played.
  const next = asSlot(map, official.metadata.id);
  const [a, b] = [side(official), side(next)];
  const asks = opts.asks ?? [];

  // ---- the file
  const f = opts.formats;
  if (f && mapFormatRefusal(f.map, MAP_FORMAT_VERSION)) say('error', 'slot.format', `Its map format is ${f.map}: this version of the game reads up to ${MAP_FORMAT_VERSION}`);
  else if (f && f.map > f.official) say('suggestion', 'slot.format', `Map format ${f.official} becomes ${f.map}: a host from before it keeps the map it came with until it is updated`);
  if (map.metadata.id !== official.metadata.id && canonicalJson({ ...map, metadata: null }).includes(`"${map.metadata.id}"`)) {
    say('error', 'slot.private_id', `It names its own ID (${map.metadata.id}) inside, in a rule: that is no map of the game's`);
  }

  // ---- the checks every map gets
  out.push(...newIssues([...validateMap(official), ...shapeChecks(a.map, a.partOf).issues], [...validateMap(next), ...shapeChecks(b.map, b.partOf).issues]));
  const passed = new Set(mapGates(official).filter((g) => g.pass).map((g) => g.id));
  for (const g of mapGates(next)) if (!g.pass && passed.has(g.id)) say('error', `slot.gate_${g.id}`, `A core map has to pass "${g.label}": ${g.note}`);

  // ---- what it plays, and how many
  const [was, now] = [playableModes(a.map), playableModes(b.map)];
  for (const mode of was.filter((m) => !now.includes(m))) {
    const who = asks.filter((k) => k.mode === mode).map((k) => k.by);
    const why = mapCanRun(b.map, mode) ? 'it is not among its modes (Map card → Modes and players)' : 'the pieces it is played with are not on the map';
    say('error', 'slot.mode_lost', `It can't play ${label(mode)}, as the official map does: ${why}${who.length ? `. ${few(who)} ${who.length > 1 ? 'play' : 'plays'} it here` : ''}`);
  }
  const more = now.filter((m) => !was.includes(m));
  if (more.length) say('suggestion', 'slot.mode_new', `It can also play ${few(more.map(label))}`);
  if (was[0] !== now[0] && now.includes(was[0]!)) say('suggestion', 'slot.main_mode', `Its main mode is ${label(now[0]!)}: the official map's is ${label(was[0]!)}`);

  const players = (m: MapDocument['metadata']) => `${m.recommendedPlayers.min} to ${m.recommendedPlayers.max}`;
  if (players(a.m) !== players(b.m)) say('suggestion', 'slot.players', `Players: ${players(a.m)} becomes ${players(b.m)}`);
  const layout = (doc: MapDocument) => doc.teamSetup?.sizes.join(' v ') ?? 'none';
  if (layout(official) !== layout(next)) say('suggestion', 'slot.teams', `Team layout: ${layout(official)} becomes ${layout(next)}`);
  const caps = was.filter((m) => now.includes(m)).map((m) => [m, mapPlayerCaps(a.map, m), mapPlayerCaps(b.map, m)] as const);
  const moved = caps.filter(([, x, y]) => x.recommended !== y.recommended || x.max !== y.max);
  if (moved.length) say('suggestion', 'slot.caps', `Player numbers: ${few(moved.map(([m, x, y]) => `${label(m)} ${capsLine(x)} becomes ${capsLine(y)}`))}`);
  for (const k of asks) {
    if (!k.sides || !now.includes(k.mode)) continue;
    const total = k.sides.reduce((x, y) => x + y, 0);
    const size = `${k.by} plays ${k.sides.length > 1 ? k.sides.join(' v ') : `${total} players`} here`;
    const [most, before] = [mapPlayerCaps(b.map, k.mode).max, mapPlayerCaps(a.map, k.mode).max];
    if (most < total && before >= total) say('warning', 'slot.small', `${size}: this map is good for ${most} at most (${label(k.mode)})`);
    const had = starts(a.map, k.mode, k.sides);
    starts(b.map, k.mode, k.sides).forEach((s, i) => {
      if (!s.own && had[i]!.own) say('error', 'slot.starts_none', `${size}: ${s.name} has no start points of its own`);
      else if (s.short > had[i]!.short) say('warning', 'slot.starts_few', `${size}: ${s.name} needs ${s.short} more start point${s.short > 1 ? 's' : ''} for its ${s.players} (one for every three, apart from each other): the match would make them up on open ground`);
    });
  }
  const count = (m: MapDocument, kind: string) => m.entities.filter((e) => e.kind === kind).length;
  for (const [kind, name] of Object.entries(OBJECTIVES)) {
    const [x, y] = [count(a.map, kind), count(b.map, kind)];
    if (x !== y && x && y) say(y < x ? 'warning' : 'suggestion', 'slot.objectives', `${x} ${name} become ${y}`);
  }
  if (canonicalJson(official.matchDefaults ?? null) !== canonicalJson(next.matchDefaults ?? null)) say('suggestion', 'slot.defaults', 'Custom match starts from other settings here (Map card → Modes and players → Match defaults)');

  // ---- where it is listed, and its card
  if (b.m.testOnly && !a.m.testOnly) say('error', 'slot.test', 'It is marked as a test map: no list would show it');
  if (mapTier(a.m) !== mapTier(b.m)) {
    if (mapTier(b.m) === 'experimental') say('error', 'slot.tier', 'It is marked Experimental, as every new map is: the slot would leave the vote for the next map and be listed under Experimental. Set it to Core: Map card → Saves and publishing → Tier');
    else say('suggestion', 'slot.tier', 'It is marked Core: the slot joins the vote for the next map and is listed with the core maps');
  }
  if (categoryLine(a.m) !== categoryLine(b.m)) say('suggestion', 'slot.category', `Listed under ${categoryLine(b.m)} instead of ${categoryLine(a.m)}`);
  if (a.m.name !== b.m.name) say('suggestion', 'slot.name', `The name becomes "${b.m.name}" ("${a.m.name}" now; matches a player has played keep the name they were played under)`);
  if (!b.m.description.trim() && a.m.description.trim()) say('warning', 'slot.description', 'It has no description: its card would be empty');
  else if (a.m.description !== b.m.description) say('suggestion', 'slot.description', 'The description changes');
  if (a.m.author !== b.m.author) say('warning', 'slot.author', `Its author is "${b.m.author}": the official map's is "${a.m.author}"`);
  if (b.m.thumbnail && !a.m.thumbnail) say('warning', 'slot.thumbnail', `It carries a picture of its own (${Math.round(b.m.thumbnail.length / 1024)} KB): the game's own maps have none, their cards' pictures are taken by our tools. Clear it: Map card → About`);
  const notes = next.editorNotes?.length ?? 0;
  if (notes > (official.editorNotes?.length ?? 0)) say('warning', 'slot.notes', `It carries ${notes} note${notes > 1 ? 's' : ''} for its makers (Map card → About → Notes): they go out in the map's file, where anyone can read them`);

  // ---- what the game's own maps don't lean on
  const own = (list: readonly { id: string }[] | undefined, had: readonly { id: string }[] | undefined) => (list ?? []).filter((d) => !had?.some((h) => h.id === d.id));
  const pieces = own(next.setPieceDefs, official.setPieceDefs);
  if (pieces.length) say('warning', 'slot.own_pieces', `It brings ${pieces.length} set piece${pieces.length > 1 ? 's' : ''} of its own: they play, but the game's own maps are built from the game's set pieces, so later work on those passes them by`);
  const looks = own(next.lookDefs, official.lookDefs);
  if (looks.length) say('warning', 'slot.own_looks', `It brings ${looks.length} look${looks.length > 1 ? 's' : ''} of its own: they play, but the game's own maps use the game's looks`);
  const old = retired(b);
  const had = retired(a);
  for (const [kind, names] of Object.entries(old)) {
    const fresh = [...names].filter(([name, n]) => n > (had[kind as keyof Retired].get(name) ?? 0)).map(([name, n]) => (n > 1 ? `${name} (${n})` : name));
    if (fresh.length) say('warning', `slot.retired_${kind}`, `${RETIRED_KINDS[kind as keyof Retired]}: ${few(fresh)}`);
  }
  return out;
}

interface Side {
  /** The map as made, its metadata, and as laid out: every set piece in its parts (`partOf`: which piece each is of). */
  doc: MapDocument;
  m: MapDocument['metadata'];
  map: MapDocument;
  partOf: ReadonlyMap<string, string>;
}
const side = (doc: MapDocument): Side => ({ doc, m: doc.metadata, ...expandSetPieces(withTileAliases(doc), builtInSetPieces()) });

/** What MapMaker only warns about and the tests over every map of ours refuse (test/headroom, pads, allMapsCheck): errors here. */
const REFUSED = new Set(['stairs.headroom', 'pad.flight', 'nav.spawn_off_mesh']);

/**
 * The findings that are new: an error the other list doesn't have, and a warning there are more of than there; several
 * of a kind in one line.
 */
export function newIssues(before: readonly ValidationIssue[], after: readonly ValidationIssue[]): ValidationIssue[] {
  const [was, now] = [before, after].map((list) => list.map((i) => (REFUSED.has(i.code) ? { ...i, severity: 'error' as const } : i))) as [ValidationIssue[], ValidationIssue[]];
  const same = (i: ValidationIssue) => `${i.severity}|${i.code}|${i.message}`;
  const known = new Set(was.map(same));
  const kinds = new Map<string, ValidationIssue[]>();
  for (const i of now) if (!known.has(same(i))) kinds.set(`${i.severity}|${i.code}`, [...(kinds.get(`${i.severity}|${i.code}`) ?? []), i]);
  const total = (list: readonly ValidationIssue[], i: ValidationIssue) => list.filter((x) => x.code === i.code && x.severity === i.severity).length;
  return [...kinds.values()]
    .filter(([first]) => first!.severity === 'error' || total(now, first!) > total(was, first!))
    .map((list) => (list.length > 1 ? { ...list[0]!, message: `${list[0]!.message} (and ${list.length - 1} more like it)` } : list[0]!));
}

/** The starts each side of a match has, and how many more the match would make up for its players (sim/spawns.ts spawnShortfall). */
function starts(map: MapDocument, mode: GameMode, sides: readonly number[]): { name: string; players: number; own: number; short: number }[] {
  const points = map.entities.flatMap((e) => (e.kind === 'spawn' ? [{ pos: { x: e.position[0], y: e.position[1], z: e.position[2] }, yaw: e.yaw, team: e.faction }] : []));
  const total = sides.reduce((a, b) => a + b, 0);
  if (!isTeamMode(mode)) return [{ name: 'the match', players: total, own: points.length, short: spawnShortfall(points, null, total).get(null) ?? 0 }];
  const teams = matchTeams(map, { mode, teamSizes: [...sides] }).map((t, i) => ({ id: t.id, name: t.name, players: sides[i] ?? 0 }));
  const short = spawnShortfall(points, teams, total);
  return teams.map((t) => ({ name: t.name, players: t.players, own: points.filter((p) => p.team === t.id).length, short: short.get(t.id) ?? 0 }));
}

const RETIRED_KINDS = {
  props: 'Retired props (each plays as what replaced it, or stays as an old pack\'s; Replace all in their inspector)',
  tiles: 'Retired tiles (each plays as the set piece that replaced it; Replace all in its inspector)',
  mannequins: 'Soldiers drawn as the plain mannequin, which is only for the Training Yard and testing',
} as const;
type Retired = Record<keyof typeof RETIRED_KINDS, Map<string, number>>;

/** The retired pieces a map places that validateMap says nothing of (it names retired vehicles and items), own set pieces' parts included, by name with how many of each. */
function retired({ doc, map }: Side): Retired {
  const out: Retired = { props: new Map(), tiles: new Map(), mannequins: new Map() };
  const add = (kind: keyof Retired, name: string, n = 1): void => void out[kind].set(name, (out[kind].get(name) ?? 0) + n);
  for (const t of doc.classicStructure.tiles) if (TILE_ALIASES.has(t.tile)) add('tiles', t.tile);
  for (const e of map.entities) {
    if (e.kind === 'prop' && RETIRED_PROPS.has(e.model)) add('props', e.model);
    if (e.kind === 'hostage') add('mannequins', 'Hostage');
    // (As the view draws them: a role with a creature's body or a character's look is no mannequin, nor is the zombie.)
    if (e.kind === 'encounter') for (const role of NPC_ROLES) if (e.roster[role] && role !== 'zombie' && !NPC_ROLE_SPECS[role].creature && !NPC_ROLE_SPECS[role].look) add('mannequins', NPC_ROLE_SPECS[role].label, e.roster[role]);
  }
  return out;
}
