import type { Combatant, Match } from '../src/match.ts';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MAP_FORMAT_VERSION, loadMap, type MapDocument, type RenderFace, type WorldBox } from '../src/index.ts';

export const ARENA_PATH = fileURLToPath(new URL('../../../maps/phase0_arena.json', import.meta.url));

export function loadArena(): MapDocument {
  const result = loadMap(readFileSync(ARENA_PATH, 'utf8'));
  if (!result.ok) throw new Error(`arena failed to load: ${JSON.stringify(result.issues)}`);
  // As a fresh map: no release stamp (its file got one when MapMaker exported it with its categories, map format v50).
  const { release: _release, ...metadata } = result.map.metadata;
  return { ...result.map, metadata };
}

/**
 * `c` wears the character it picked (or `look`), also when somebody else plays it. A match gives nobody somebody else's
 * character (sim/oneOfEach.ts); a test that measures one body against another wants the body it knows.
 */
export function wearPick(match: Match, c: Combatant, look = c.ownLook ?? c.look): void {
  c.ownLook = undefined;
  c.look = look;
  (match as unknown as { applyBodySize(c: Combatant): void }).applyBodySize(c);
}

/** Minimal valid map with the given tiles and spawns. */
export function makeMap(tiles: MapDocument['classicStructure']['tiles'], spawns: [number, number, number][] = [[0, 0, 0]]): MapDocument {
  return {
    format: 'tiletrigger.map',
    formatVersion: MAP_FORMAT_VERSION,
    metadata: {
      id: 'test_map',
      name: 'Test',
      author: '',
      description: '',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      parentId: null,
      recommendedPlayers: { min: 1, max: 2 },
      supportedModes: ['core.deathmatch'],
    },
    classicStructure: { cellSize: 8, levelHeight: 4, theme: 'core.prototype', tiles },
    entities: spawns.map((position, i) => ({ id: `spawn_${i}`, kind: 'spawn' as const, position, yaw: 0, faction: null })),
    factions: [],
    logic: { variables: [], timers: [], objectives: [], rules: [] },
    terrain: null,
    bounds: null,
    // (In the schema's order, as a saved file has them.)
    backdrop: null,
    physics: null,
    blood: null,
    teamSetup: null,
    dependencies: [],
  };
}

/** A prop as content/props/<pack>.json lists it, with its pack (the file it is in). */
export interface PropEntry {
  id: string;
  pack: string;
  category: string;
  [field: string]: unknown;
}

/** The prop packs and props of content/props/<pack>.json (tools/content/props-manifest.mjs reads them for the tools). */
export function propManifest(): { packs: Record<string, { title: string; creator: string; license: string; licenseFile: string; url: string; download?: string }>; props: PropEntry[] } {
  const dir = new URL('../../../content/props/', import.meta.url);
  const packs: ReturnType<typeof propManifest>['packs'] = {};
  const props: PropEntry[] = [];
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.json')).sort()) {
    const data = JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as { pack: ReturnType<typeof propManifest>['packs'][string]; props: Omit<PropEntry, 'pack'>[] };
    const pack = f.slice(0, -5);
    packs[pack] = data.pack;
    for (const p of data.props) props.push({ ...p, pack } as PropEntry);
  }
  return { packs, props };
}

/**
 * Joins where two pieces of a surface only touch (unturned boxes): their corners don't meet there, so the screen's
 * rounding opens a pixel along the join now and then, and what is behind shows (a dark line flashing as you pass).
 */
export function onlyTouching(boxes: readonly WorldBox[], faces: readonly RenderFace[]): string[] {
  const planes = new Map<string, { box: number; r: [number, number, number, number] }[]>();
  for (const f of faces) {
    const b = boxes[f.box]!;
    if (b.yaw || b.pitch || b.roll) continue;
    const axis = f.normal.findIndex((v) => v !== 0);
    const [u, v] = [0, 1, 2].filter((k) => k !== axis) as [number, number];
    const key = `${axis}${f.normal[axis]! > 0 ? '+' : '-'}${Math.round(f.corners[0]![axis]! * 1e4)}`;
    const [us, vs] = [f.corners.map((c) => c[u]!), f.corners.map((c) => c[v]!)];
    planes.set(key, [...(planes.get(key) ?? []), { box: f.box, r: [Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs)] }]);
  }
  const out: string[] = [];
  for (const [key, list] of planes) {
    for (const p of list) {
      for (const q of list) {
        for (const k of [0, 1] as const) {
          const along = Math.min(p.r[3 - k]!, q.r[3 - k]!) - Math.max(p.r[1 - k]!, q.r[1 - k]!);
          if (p !== q && Math.abs(p.r[k + 2]! - q.r[k]!) < 1e-5 && along > 0.01) out.push(`boxes ${p.box} and ${q.box}, plane ${key}, at ${q.r[k]!.toFixed(4)}`);
        }
      }
    }
  }
  return out;
}
