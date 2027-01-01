import { coreCatalog, type TileCatalog } from '../map/catalog.ts';
import { boxBounds, buildMapGeometry, type WorldBox } from '../map/geometry.ts';
import { expandSetPieces, piecesFor, snapYaw, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { MapEntity, type MapDocument } from '../map/schema.ts';
import { terrainHeightAt } from '../map/terrain.ts';
import { hangingLadders } from '../map/ladderFeet.ts';
import { doorSills, STEP_THERE } from '../map/doorSills.ts';
import { isRetiredItem } from '../sim/items.ts';
import type { ValidationIssue } from '../map/validate.ts';
import type { EditCommand } from './commands.ts';
import { newId } from './ids.ts';
import { settlePropsCommand } from './operations.ts';
import { fitGroundToSelectionCommand, GROUND_FIT_BLEND } from './groundFit.ts';

/**
 * One-click fixes for the map's checks (MapMaker phase 0: beside click-to-locate in the issues list), for the problems
 * with one obvious answer: spawn points spread out over the floors and ground, a health pickup where the fighting is,
 * floating props bedded in, a ladder's foot set on the floor, a step before a door that can't be walked through, pickups of
 * an item taken out of the game removed. Each is one undo step, and the issue goes once the checks run again.
 */

/** Room a player needs over a standing place (m). */
const HEADROOM = 2.2;
/** Places are tried this far apart (m). */
const STEP = 4;

/** Places a player can stand: on floors (slabs at least 2 m square) and on the open ground, clear overhead. */
export function standingPlaces(doc: MapDocument, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): [number, number, number][] {
  const geo = buildMapGeometry(expandSetPieces(doc, library, catalog).map, catalog);
  const solid = geo.filter((b) => b.kind !== 'trim' && b.kind !== 'barrier').map((b) => ({ b, bb: boxBounds(b) }));
  const clear = (x: number, y: number, z: number, self: WorldBox | null) =>
    !solid.some(({ b, bb }) => b !== self && bb.max[1] > y + 0.05 && bb.min[1] < y + HEADROOM && x > bb.min[0] - 0.4 && x < bb.max[0] + 0.4 && z > bb.min[2] - 0.4 && z < bb.max[2] + 0.4);
  const out: [number, number, number][] = [];
  for (const { b, bb } of solid) {
    if (b.kind !== 'floor' || b.pitch || b.roll || bb.max[1] - bb.min[1] > 1.01) continue;
    const w = bb.max[0] - bb.min[0];
    const d = bb.max[2] - bb.min[2];
    if (w < 2 || d < 2) continue;
    const nx = Math.max(1, Math.floor((w - 2) / STEP) + 1);
    const nz = Math.max(1, Math.floor((d - 2) / STEP) + 1);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = nx === 1 ? (bb.min[0] + bb.max[0]) / 2 : bb.min[0] + 1 + ((w - 2) * i) / (nx - 1);
      const z = nz === 1 ? (bb.min[2] + bb.max[2]) / 2 : bb.min[2] + 1 + ((d - 2) * j) / (nz - 1);
      if (clear(x, bb.max[1], z, b)) out.push([x, bb.max[1], z]);
    }
  }
  const t = doc.terrain;
  if (t) {
    const b = doc.bounds;
    const x0 = b ? b.min[0] + 4 : t.origin[0] + 8;
    const z0 = b ? b.min[1] + 4 : t.origin[1] + 8;
    const x1 = b ? b.max[0] - 4 : t.origin[0] + (t.cols - 1) * t.spacing - 8;
    const z1 = b ? b.max[1] - 4 : t.origin[1] + (t.rows - 1) * t.spacing - 8;
    for (let x = x0; x <= x1; x += STEP * 2) for (let z = z0; z <= z1; z += STEP * 2) {
      const y = terrainHeightAt(t, x, z);
      if (y === null) continue;
      // Not steeper than can be walked (about 35°), and nothing built there.
      const slope = Math.max(Math.abs((terrainHeightAt(t, x + 1, z) ?? y) - y), Math.abs((terrainHeightAt(t, x, z + 1) ?? y) - y));
      if (slope > 0.7 || !clear(x, y, z, null) || solid.some(({ bb }) => x > bb.min[0] && x < bb.max[0] && z > bb.min[2] && z < bb.max[2] && bb.max[1] > y - 1)) continue;
      out.push([x, y, z]);
    }
  }
  return out;
}

/** The `n` places furthest from each other and from `taken` (farthest-point picks; the first from the middle out). */
function spreadPicks(places: readonly [number, number, number][], taken: readonly (readonly [number, number, number])[], n: number): [number, number, number][] {
  const picks: [number, number, number][] = [];
  const near = places.map((p) => Math.min(Infinity, ...taken.map((q) => Math.hypot(p[0] - q[0], (p[1] - q[1]) * 2, p[2] - q[2]))));
  if (!taken.length && places.length) {
    // From the place furthest from the middle (a corner), so the spread starts at an edge.
    const mx = places.reduce((a, p) => a + p[0], 0) / places.length;
    const mz = places.reduce((a, p) => a + p[2], 0) / places.length;
    places.forEach((p, i) => (near[i] = Math.hypot(p[0] - mx, p[2] - mz)));
  }
  for (let k = 0; k < n && places.length; k++) {
    let best = -1;
    for (let i = 0; i < places.length; i++) if (best < 0 || near[i]! > near[best]!) best = i;
    if (best < 0 || near[best]! <= 0.5) break;
    const p = places[best]!;
    picks.push(p);
    places.forEach((q, i) => (near[i] = Math.min(near[i]!, Math.hypot(p[0] - q[0], (p[1] - q[1]) * 2, p[2] - q[2]))));
  }
  return picks;
}

/** Add `n` spawn points spread out over the map's floors and ground, away from those it has, facing its middle. */
export function spreadSpawnsCommand(doc: MapDocument, n: number, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): { command: EditCommand; added: number } | { error: string } {
  const places = standingPlaces(doc, catalog, library);
  const taken = doc.entities.filter((e) => e.kind === 'spawn').map((e) => e.position);
  const picks = spreadPicks(places, taken, n);
  if (!picks.length) return { error: 'no clear floor or ground to put spawn points on' };
  const all = [...taken, ...picks];
  const mx = all.reduce((a, p) => a + p[0], 0) / all.length;
  const mz = all.reduce((a, p) => a + p[2], 0) / all.length;
  const entities = picks.map((p) => MapEntity.parse({ id: newId('spawn'), kind: 'spawn', position: [p[0], p[1], p[2]], yaw: Math.atan2(mx - p[0], mz - p[2]), faction: null }));
  return { command: { kind: 'addEntities', entities }, added: entities.length };
}

/** Add a health pickup where the fighting is: the clear place nearest the spawns' middle, away from other pickups. */
export function addHealthPickupCommand(doc: MapDocument, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): { command: EditCommand; at: [number, number, number] } | { error: string } {
  const places = standingPlaces(doc, catalog, library);
  if (!places.length) return { error: 'no clear floor or ground to put it on' };
  const spawns = doc.entities.filter((e) => e.kind === 'spawn').map((e) => e.position);
  const pickups = doc.entities.filter((e) => e.kind === 'pickup').map((e) => e.position);
  const mid = spawns.length ? [spawns.reduce((a, p) => a + p[0], 0) / spawns.length, spawns.reduce((a, p) => a + p[2], 0) / spawns.length] : [places.reduce((a, p) => a + p[0], 0) / places.length, places.reduce((a, p) => a + p[2], 0) / places.length];
  // Near the middle, at least 4 m from a pickup or spawn.
  const score = (p: readonly number[]) => Math.hypot(p[0]! - mid[0]!, p[2]! - mid[1]!) + ([...pickups, ...spawns].some((q) => Math.hypot(p[0]! - q[0], p[2]! - q[2]) < 4) ? 1000 : 0);
  const best = places.reduce((a, p) => (score(p) < score(a) ? p : a));
  const entity = MapEntity.parse({ id: newId('pickup'), kind: 'pickup', item: 'core.health_large', position: best });
  return { command: { kind: 'addEntities', entities: [entity] }, at: best };
}

/**
 * The step put before a door: as wide as a door (m), and its top this far under the floor, so up onto it and up from it
 * are a step each for people and bots (one level with the floor lets no bot in), and no bump stands out where the ground
 * comes up to the floor.
 */
const DOORSTEP = { wide: 3, high: 0.4, deep: 1, under: 0.2 };

/** A step before every door and opening of a building where the floors draw the ground down along the wall, too low to walk in (map/doorSills.ts). */
export function doorstepsCommand(doc: MapDocument, placement: string, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): { command: EditCommand; added: number } | { error: string } {
  const lowAt = (d: MapDocument) => doorSills(d, expandSetPieces(d, library, catalog), piecesFor(d, library), catalog).filter((s) => s.placement === placement && s.step?.dip);
  const low = lowAt(doc);
  if (!low.length) return { error: 'its doors can be walked through already' };
  const cm = (v: number) => Math.round(v * 100) / 100;
  const entities = low.map(({ step }) => {
    const { out, edge, floor } = step!;
    const at = edge + DOORSTEP.deep / 2;
    return MapEntity.parse({
      id: newId('block'),
      kind: 'block',
      name: 'Doorstep',
      position: [cm(out.x + out.dx * at), cm(floor - DOORSTEP.under - DOORSTEP.high), cm(out.z + out.dz * at)],
      yaw: snapYaw(Math.atan2(out.dx, out.dz)),
      size: [DOORSTEP.wide, DOORSTEP.high, DOORSTEP.deep],
      material: 'core.pbr_concrete',
    });
  });
  if (lowAt({ ...doc, entities: [...doc.entities, ...entities] }).length) return { error: 'one step is not enough there: add steps by hand' };
  return { command: { kind: 'addEntities', entities }, added: entities.length };
}

/** The one-click fix for an issue (null: none), with its button's label. */
export function issueFix(doc: MapDocument, issue: Pick<ValidationIssue, 'code' | 'message' | 'targetId'>, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): { label: string; run: () => { command: EditCommand; note: string } | { error: string } } | null {
  const spawns = doc.entities.filter((e) => e.kind === 'spawn');
  const want = doc.metadata.recommendedPlayers.max;
  if (issue.code === 'spawn.none' || (issue.code === 'spawn.few' && !spawns.some((s) => s.kind === 'spawn' && s.faction))) {
    const n = Math.max(1, want - spawns.length);
    return {
      label: `Add ${n} spawn${n === 1 ? '' : 's'} spread out`,
      run: () => {
        const r = spreadSpawnsCommand(doc, n, catalog, library);
        return 'error' in r ? r : { command: r.command, note: `Added ${r.added} spawn point${r.added === 1 ? '' : 's'}, spread out` };
      },
    };
  }
  if (issue.code === 'pickup.no_health') {
    return {
      label: 'Add a health pickup',
      run: () => {
        const r = addHealthPickupCommand(doc, catalog, library);
        return 'error' in r ? r : { command: r.command, note: `Added a large health pickup at ${r.at.map((v) => Math.round(v)).join(', ')}` };
      },
    };
  }
  if (issue.code === 'pickup.retired') {
    return {
      label: 'Remove them',
      run: () => {
        const gone = doc.entities.filter((e) => e.kind === 'pickup' && isRetiredItem(e.item));
        return gone.length ? { command: { kind: 'removeEntities', entities: gone }, note: `Removed ${gone.length} pickup${gone.length === 1 ? '' : 's'} of items taken out of the game` } : { error: 'there are none left' };
      },
    };
  }
  if (issue.code === 'structure.door_sill') {
    // The building's id leads the message (map/doorSills.ts): the existing Fit ground, to that building, one undo step;
    // where the floors draw the ground down along its wall, Fit ground can't help and a step does.
    const id = issue.message.split(':')[0]!;
    if (!doc.setPieces?.some((p) => p.id === id)) return null;
    if (issue.message.endsWith(STEP_THERE)) {
      return {
        label: 'Put a step there',
        run: () => {
          const r = doorstepsCommand(doc, id, catalog, library);
          return 'error' in r ? r : { command: r.command, note: r.added === 1 ? 'Put a step before the door' : `Put a step before each of its ${r.added} doors` };
        },
      };
    }
    if (/: add steps$/.test(issue.message)) return null;
    return {
      label: 'Fit ground to it',
      run: () => {
        const r = fitGroundToSelectionCommand(doc, { tiles: [], entities: [], setPieces: [id] }, GROUND_FIT_BLEND, catalog, library);
        return 'error' in r ? r : { command: r.command, note: `Fitted the ground to it (${r.raised + r.lowered} points moved, at most ${Math.round(r.most * 100)} cm)` };
      },
    };
  }
  if (issue.code === 'structure.post_hangs') {
    const id = issue.targetId;
    if (!id || !doc.setPieces?.some((p) => p.id === id)) return null;
    return {
      label: 'Fit ground to this',
      run: () => {
        const r = fitGroundToSelectionCommand(doc, { tiles: [], entities: [], setPieces: [id] }, GROUND_FIT_BLEND, catalog, library);
        return 'error' in r ? r : { command: r.command, note: `Fitted the ground to it (${r.raised + r.lowered} points moved, at most ${Math.round(r.most * 100)} cm)` };
      },
    };
  }
  if (issue.code === 'ladder.foot_high') {
    // (Only a ladder of the map's own with a floor under it: a structure's is part of it.)
    const l = hangingLadders(expandSetPieces(doc, library, catalog).map).find((h) => h.id === issue.targetId);
    const e = doc.entities.find((q) => q.id === issue.targetId);
    if (!l || l.floor === null || e?.kind !== 'ladder') return null;
    const floor = l.floor;
    return {
      label: 'Set its foot on the floor',
      run: () => {
        // Its top stays where it was: it gets longer by what its foot goes down.
        const height = Math.round((e.height + e.position[1] - floor) * 100) / 100;
        if (height > 24) return { error: 'a ladder is at most 24 m high: place it lower' };
        return { command: { kind: 'updateEntities', before: [e], after: [{ ...e, position: [e.position[0], floor, e.position[2]], height }] }, note: `Its foot stands on the floor now, ${l.gap} m lower; its top stayed` };
      },
    };
  }
  if (issue.code === 'prop.floating') {
    return {
      label: 'Settle them on the ground',
      run: () => {
        const cmd = settlePropsCommand(doc, undefined, expandSetPieces(doc, library, catalog).map);
        const n = cmd.kind === 'updateEntities' ? cmd.after.length : 0;
        return n ? { command: cmd, note: `Settled ${n} prop${n === 1 ? '' : 's'} on the ground` } : { error: 'they are on the ground already' };
      },
    };
  }
  return null;
}
