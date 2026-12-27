/**
 * MapMaker 2b, Adapting (docs/MAPMAKER_SHELL.md "Adapting"; QUEUE plan item 2b): what the rules that shape a building of
 * parts say about it. A building stores choices; its corners, ceilings, roof, stairs, rails and supports are derived
 * (editor/building.ts deriveBuilding, each part tagged with the rule that made it). Here: the rules in words ("Why this
 * shape?" on the building's card, the hover card's "Made by" line), the per-building switches, and the building's
 * Walkable and headroom checks. Pure; nothing stored.
 */
import { SIDE_DIRS } from '../map/catalog.ts';
import { blockBoxes, propBoxes, type WorldBox } from '../map/geometry.ts';
import { structureDatum } from '../map/structureGround.ts';
import { terrainHeightAt } from '../map/terrain.ts';
import { pieceAsItStands } from './buildingJoins.ts';
import { piecesFor, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import type { AdaptRule, BuildingData, BuildingStair, BuildingStorey, MapDocument } from '../map/schema.ts';
import { BAY, bayKey, buildingPostLook, derivationOf, deriveBuilding, edgeAt, gridEdgeOf, parseBay, passable, ruleOn, stairArrival, stairwells, type PartRule } from './building.ts';
import { ROOF_PITCH, STOREY, stairApproach, wellBays } from './buildingShapes.ts';
import { bayOnMap, buildingHere, buildingsOn, builtUnder, type PlacedBuilding } from './buildTool.ts';
import { bayName } from './bayNames.ts';
import { levelName } from './operations.ts';

/** A rule as "Why this shape?" lists it: its name, what it does, and the switch that turns it off (if any). */
export interface RuleInfo {
  name: string;
  why: string;
  /** The building's switch for it: an adapting rule (v65 `off`), or the corner posts' (`posts: "none"`). */
  switch?: AdaptRule | 'corners';
}

const ROOF_WORDS: Record<BuildingData['roof'], string> = {
  flat: 'Flat, with a parapet',
  none: 'None (open top)',
  gable: 'Gable',
  hip: 'Hip',
  lean_to: 'Lean-to',
  cone: 'Dome',
};
export const ROOF_LABELS = ROOF_WORDS;

/** The rules, in the order "Why this shape?" lists them. */
export const RULE_ORDER: readonly PartRule[] = ['floor', 'wall', 'opening', 'door', 'corner', 'ceiling', 'roof', 'parapet', 'stair', 'rail', 'support', 'thing'];

/** What each rule does, for one building (its roof kind and post look in the words). */
export function ruleInfo(rule: PartRule, b: Pick<BuildingData, 'roof' | 'posts' | 'style'>): RuleInfo {
  switch (rule) {
    case 'floor':
      return { name: 'Floors', why: 'Every bay of a storey has a floor slab, but a stairwell (open over the stair below) and a floor you took out.' };
    case 'wall':
      return { name: 'Walls', why: 'Every edge on a storey’s outline is a wall unless you chose otherwise (an opening, left open); inside, only the walls you drew.' };
    case 'opening':
      return { name: 'Openings', why: 'The doors, windows and arches you put on walls; one that would run into a wall across moves just clear of it.' };
    case 'door':
      return { name: 'Doors', why: 'Every doorway gets a door leaf that opens as you walk up.' };
    case 'corner': {
      const look = buildingPostLook(b);
      return { name: 'Corner posts', why: `Where walls meet (an outside corner, a T or X join, a free end) a post stands: ${look === 'none' ? 'turned off' : look === 'quoin' ? 'stone quoins' : `${look} posts`}${b.posts ? '' : ', from the building’s style'}.`, switch: 'corners' };
    }
    case 'ceiling':
      return { name: 'Ceilings', why: 'A room (bays joined with no wall between, walled round) gets a ceiling: under the storey above it is that floor, else a roof slab.', switch: 'ceilings' };
    case 'roof': {
      const deg = Math.round(((b.roof === 'lean_to' ? ROOF_PITCH.lean_to : ROOF_PITCH.gable) * 180) / Math.PI);
      const shape = b.roof === 'cone' ? 'a stepped dome on each rectangle of the top rooms' : `${ROOF_WORDS[b.roof]} over each rectangle of the top rooms, ${deg}°, at most a storey high`;
      return { name: 'Roof', why: b.roof === 'flat' || b.roof === 'none' ? `${ROOF_WORDS[b.roof]}: the building’s Roof.` : `The building’s Roof: ${shape}. A solid wedge: courses fill it under the sloped face, so nothing stands inside it and shots stop in it.` };
    }
    case 'parapet':
      return { name: 'Parapet', why: 'A flat roof (and a dome’s drum) has a 1 m parapet with a coping round its edge, but where the storey above goes on.' };
    case 'stair':
      return { name: 'Stairs', why: 'Each stair fills its socket (a straight, L, U or ramp two bays; a spiral or ladder one) and the floor above opens over it. Straight flights or ramps side by side, climbing the same way, join into one wide flight.' };
    case 'rail':
      return { name: 'Stairwell rails', why: 'The floor round a stairwell gets a rail on each open side but the one the stair arrives over.', switch: 'rails' };
    case 'support':
      return { name: 'Supports', why: 'A floor with no storey of the building under it is carried by posts at its outline’s corners, down to the floor or roof under them, else the ground, with a beam under its edge and knee braces on tall posts.', switch: 'supports' };
    case 'thing':
      return { name: 'Props and lights', why: 'The props and lights that belong to the structure: every copy has them.' };
  }
}

/** "Why this shape?": each rule with how many parts it made in this building, whether it's on, and what it does. */
export interface WhyRow extends RuleInfo {
  rule: PartRule;
  parts: number;
  on: boolean;
}

export function whyThisShape(b: BuildingData): WhyRow[] {
  const d = deriveBuilding(b);
  const counts = new Map<PartRule, number>();
  for (const r of d.rules) counts.set(r, (counts.get(r) ?? 0) + 1);
  const out: WhyRow[] = [];
  for (const rule of RULE_ORDER) {
    const info = ruleInfo(rule, b);
    const parts = counts.get(rule) ?? 0;
    const on = info.switch === 'corners' ? buildingPostLook(b) !== 'none' : info.switch ? ruleOn(b, info.switch) : true;
    // (Rules with nothing to show and no switch are left out: a building with no stairs lists no Stairs.)
    if (!parts && !info.switch) continue;
    if (rule === 'roof' && b.roof !== 'gable' && b.roof !== 'hip' && b.roof !== 'lean_to' && b.roof !== 'cone') continue;
    out.push({ rule, parts, on, ...info });
  }
  return out;
}

/**
 * The rule that made the part of a building a map entity id names (`sp_<placement>_<index>`, map/setPieces.ts), for the
 * hover card: null when the id isn't a building's part. `stale`: the building's stored parts come from before MapMaker
 * 2b (an older map not edited since), so its parts are as drawn then.
 */
export function partRuleOf(doc: MapDocument, entityId: string, library: SetPieceLibrary = builtInSetPieces()): { rule: PartRule; info: RuleInfo; building: string; stale: boolean } | null {
  // (v66) A door set on the wall's card is named by its ref (`sp_<placement>_d<ref>`): the door rule. (v80) So are its own props and lights (`_t<number>`).
  const m = /^sp_(.+)_([dt]?)(\d+)$/.exec(entityId);
  if (!m) return null;
  const p = doc.setPieces?.find((q) => q.id === m[1]);
  const def = p && pieceAsItStands(doc, piecesFor(doc, library), p);
  // (Both keep what they work out, one derive per building as it stands: the hover asks on every pointer move.)
  const d = def && derivationOf(def);
  if (!def?.building || !d) return null;
  const rule = m[2] === 'd' ? 'door' : m[2] ? 'thing' : d.rules[Number(m[3])];
  if (!rule) return null;
  return { rule, info: ruleInfo(rule, def.building), building: def.displayName, stale: d.parts.length !== def.parts.length };
}

// ---------------------------------------------------------------- the Walkable and headroom checks

/** A problem the checks find, in the building's frame (bays by storey). */
export interface BuildingCheck {
  check: 'walkable' | 'headroom' | 'air';
  message: string;
  /** The bays it is about, by storey z (frame). */
  bays: { z: number; bay: string }[];
}

/** Headroom over a flight (m): a player stands 1.8 m; under 2 m a head hits the slab. */
export const HEADROOM_MIN = 2;

/**
 * A building's checks (MapMaker 2b): **Walkable**: every floor can be walked to from outside (from the ground storey's
 * doorways, arches and open sides, through the doorways and open edges between bays, up and down the stairs); a floor no
 * one can reach is listed by storey. **Headroom**: a stair whose way up is under a slab (its stairwell closed over it:
 * the landing taken out, a ceiling put back) or whose top has no floor to step onto. **Air**: a floor standing in the air:
 * an upper storey's with its supports turned off, or the building's own ground floor (`stands`: the bays that stand on
 * something else; a building by itself stands on its datum).
 */
export function buildingChecks(b: BuildingData, levelOffset = 0, stands: (z: number, bay: string) => boolean = (z) => z < 1): BuildingCheck[] {
  const L = (z: number) => levelName(z + levelOffset);
  const out: BuildingCheck[] = [];
  const byZ = new Map(b.storeys.filter((s) => s.bays.length).map((s) => [s.z, s] as const));
  const wells = stairwells(b);
  const floored = (z: number, k: string) => {
    const st = byZ.get(z);
    return !!st && st.bays.includes(k) && !(st.noFloor ?? []).includes(k) && !(wells.get(z)?.has(k) ?? false);
  };
  // The ground storey: the lowest at or above the datum.
  const zs = [...byZ.keys()].sort((p, q) => p - q);
  const groundZ = zs.find((z) => z >= 0) ?? zs[0]!;
  /** An outside stair: on the ground storey, its first step at the building's edge, stepped onto from the open ground behind it. */
  const fromOutside = (st: BuildingStorey, s: BuildingStair) => {
    const w = stairApproach(s);
    return !!w.side && st.z === groundZ && !st.bays.includes(bayKey(w.bay[0], w.bay[1]));
  };
  /** Whether a stair has room to step onto it: its approach bay in the storey (or, an outside stair, the open ground), no wall or window between. */
  const stepOn = (st: BuildingStorey, s: BuildingStair) => {
    const w = stairApproach(s);
    if (!w.side) return true;
    const set = new Set(st.bays);
    const [x, y] = parseBay(s.bay);
    return (set.has(bayKey(w.bay[0], w.bay[1])) || fromOutside(st, s)) && passable(edgeAt(st, set, gridEdgeOf(x, y, w.side)).style);
  };
  const onFrom = (st: BuildingStorey, s: BuildingStair, k: string) => stepOn(st, s) && bayKey(...stairApproach(s).bay) === k;
  // Walkable: a flight whose first tread starts against a wall (nothing behind it to step on from).
  for (const st of byZ.values())
    for (const s of st.stairs ?? [])
      if (!stepOn(st, s)) out.push({ check: 'walkable', message: `The stair on ${L(st.z)} starts against a wall: nothing behind its first step to step on from (turn it, or open the wall behind it)`, bays: [{ z: st.z, bay: s.bay }] });
  // Headroom: a stair's socket must be open over it to its top, and it must arrive on a floor.
  for (const st of byZ.values()) {
    for (const s of st.stairs ?? []) {
      const sock = wellBays(s).map(([x, y]) => bayKey(x, y));
      const top = st.z + (s.storeys ?? 1);
      const shut = sock.filter((k) => {
        // Closed over: no storey above holds the bay (the roof slab or a ceiling caps it), unless the roof is None and no ceiling was put there.
        for (let z = st.z + 1; z <= top; z++) if (!byZ.get(z)?.bays.includes(k)) return true;
        return false;
      });
      if (shut.length) out.push({ check: 'headroom', message: `The stair from ${L(st.z)} climbs into a ceiling (under ${HEADROOM_MIN} m of headroom): its stairwell above is closed (draw a Floor back over it, or erase the stair)`, bays: shut.map((k) => ({ z: st.z, bay: k })) });
      else if (!stairArrival(b, st.z, s)) out.push({ check: 'headroom', message: `The stair from ${L(st.z)} has no floor to step onto at its top on ${L(top)}`, bays: sock.map((k) => ({ z: st.z, bay: k })) });
    }
  }
  // Walkable: from the ground storey's (the lowest at or above the datum) outline doorways and open sides.
  const seen = new Set<string>();
  const todo: [number, string][] = [];
  const visit = (z: number, k: string) => {
    const key = `${z}|${k}`;
    if (seen.has(key) || !floored(z, k)) return;
    seen.add(key);
    todo.push([z, k]);
  };
  const ground = byZ.get(groundZ);
  if (ground) {
    const set = new Set(ground.bays);
    for (const k of ground.bays) {
      const [x, y] = parseBay(k);
      for (const side of ['N', 'E', 'S', 'W'] as const) {
        if (set.has(bayKey(x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1]))) continue;
        if (passable(edgeAt(ground, set, gridEdgeOf(x, y, side)).style)) visit(groundZ, k);
      }
    }
  }
  // An outside stair is walked onto from the open ground: where it arrives is reached.
  if (ground)
    for (const s of ground.stairs ?? []) {
      if (!fromOutside(ground, s) || !stepOn(ground, s)) continue;
      const a = stairArrival(b, groundZ, s);
      if (a) visit(groundZ + (s.storeys ?? 1), a);
    }
  // A storey standing on the datum with no walls at all (a terrace) is walked onto from any side; one in the air isn't.
  while (todo.length) {
    const [z, k] = todo.pop()!;
    const st = byZ.get(z)!;
    const set = new Set(st.bays);
    const [x, y] = parseBay(k);
    for (const side of ['N', 'E', 'S', 'W'] as const) {
      const n = bayKey(x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1]);
      if (set.has(n) && passable(edgeAt(st, set, gridEdgeOf(x, y, side)).style)) visit(z, n);
    }
    // Stairs: from where you step onto them (buildingShapes.ts stairApproach) to their top's arrival bay, both ways.
    for (const s of st.stairs ?? []) {
      if (!onFrom(st, s, k)) continue;
      const a = stairArrival(b, z, s);
      if (a) visit(z + (s.storeys ?? 1), a);
    }
    // (Decks and steps) A flight that tops out at the level above's floor reaches the bay it arrives on (coarsely: from
    // anywhere on this storey; the decks and flights below it aren't walked one by one).
    for (const d of st.decks ?? []) {
      if (!d.steps || d.height !== STOREY) continue;
      const [dx2, dy2] = parseBay(d.bay);
      visit(z + 1, bayKey(dx2 + SIDE_DIRS[d.steps.dir][0], dy2 + SIDE_DIRS[d.steps.dir][1]));
    }
    for (const lower of byZ.values()) {
      for (const s of lower.stairs ?? []) {
        if (lower.z + (s.storeys ?? 1) !== z || stairArrival(b, lower.z, s) !== k || !stepOn(lower, s)) continue;
        const w = stairApproach(s).bay;
        visit(lower.z, bayKey(w[0], w[1]));
      }
    }
  }
  for (const z of zs) {
    const st = byZ.get(z)!;
    const lost = st.bays.filter((k) => floored(z, k) && !seen.has(`${z}|${k}`));
    if (!lost.length) continue;
    const why = z === groundZ ? 'no doorway, arch or open side leads in' : z > groundZ ? 'no stair or ladder reaches it' : 'no stair leads down to it';
    out.push({ check: 'walkable', message: `${L(z)}: ${lost.length} bay${lost.length === 1 ? '' : 's'} can’t be walked to (${why})`, bays: lost.map((k) => ({ z, bay: k })) });
  }
  // A floor in the air: an upper storey's with Supports off ((v70) with Supports on, only the hanging bays whose own supports
  // are off), and what no supports are made for, the building's ground floor (a room drawn from Level 8 up stands there).
  const all = !ruleOn(b, 'supports');
  for (const z of zs) {
    const below = new Set(byZ.get(z - 1)?.bays ?? []);
    const bare = new Set(byZ.get(z)!.noSupports ?? []);
    const air = byZ.get(z)!.bays.filter((k) => floored(z, k) && !below.has(k) && (z < 1 || all || bare.has(k)) && !stands(z, k));
    const one = air.length === 1;
    const why = z < 1 ? ` (nothing right under ${one ? 'it' : 'them'})` : all ? ' with Supports off' : one ? ' (its supports are off)' : ' (their supports are off)';
    if (air.length) out.push({ check: 'air', message: `${L(z)}: ${air.length} bay${one ? ' stands' : 's stand'} in the air${why}`, bays: air.map((k) => ({ z, bay: k })) });
  }
  return out;
}

/**
 * What holds up a building's floors on the map, by storey and bay (its own frame's): the ground, or something built or put
 * there within the level under the floor: another building's roof, a set piece, a tile, a block or a prop.
 */
function heldUp(doc: MapDocument, b: PlacedBuilding, library: SetPieceLibrary): (z: number, bay: string) => boolean {
  const p = b.placement;
  const built = (z: number, bays: readonly string[]) => builtUnder(doc, bays.map((k) => bayOnMap(b, ...parseBay(k))), p.z + z, library, new Set([p.id]), p.z + z - 1);
  // (By storey, once: whether anything is built under any of it, and the blocks and props that reach into the level under it.)
  const under = new Map<number, { built: boolean; loose: WorldBox[] }>();
  return (z, bay) => {
    if (p.z + z <= 0) return true;
    const top = structureDatum(p) + z * STOREY;
    let u = under.get(z);
    if (!u) {
      const loose = [...blockBoxes(doc), ...blockBoxes(doc, true), ...propBoxes(doc), ...propBoxes(doc, true)].filter((q) => q.max[1] > top - STOREY && q.min[1] < top);
      under.set(z, (u = { built: built(z, b.def.building.storeys.find((s) => s.z === z)!.bays), loose }));
    }
    if (u.built && built(z, [bay])) return true;
    const [x, y] = bayOnMap(b, ...parseBay(bay)).map((n) => n * BAY - BAY / 2) as [number, number];
    const ground = doc.terrain && terrainHeightAt(doc.terrain, x, y);
    // (Fit brings the ground up to the ground floor.)
    if (ground !== null && (ground > top - STOREY || (z === 0 && p.ground === 'fit'))) return true;
    return u.loose.some((q) => {
      const [hx, hz] = [(q.max[0] - q.min[0]) / 2, (q.max[2] - q.min[2]) / 2];
      const [c, s] = [Math.abs(Math.cos(q.yaw ?? 0)), Math.abs(Math.sin(q.yaw ?? 0))];
      return Math.abs(q.min[0] + hx - x) < c * hx + s * hz + BAY / 2 && Math.abs(q.min[2] + hz - y) < s * hx + c * hz + BAY / 2;
    });
  };
}

/** A building's checks on the map: each message with the map bays it names ("C4, C5") and its map level. */
export function placedChecks(doc: MapDocument, b: PlacedBuilding, library: SetPieceLibrary = builtInSetPieces()): { check: BuildingCheck['check']; message: string; at: string; level: number; bay: [number, number] }[] {
  const onMap = (bay: string) => bayOnMap(b, ...parseBay(bay));
  // (With the walls this copy has of its own: one that shuts its only way in is this copy's alone.)
  return buildingChecks(buildingHere(b), b.placement.z, heldUp(doc, b, library)).map((c) => {
    const names = c.bays.map(({ bay }) => {
      const [x, y] = onMap(bay);
      return bayName(doc, x, y) ?? `${x},${y}`;
    });
    return { check: c.check, message: c.message, at: names.slice(0, 4).join(', ') + (names.length > 4 ? ` +${names.length - 4}` : ''), level: b.placement.z + c.bays[0]!.z, bay: onMap(c.bays[0]!.bay) };
  });
}

/** Every building's checks on a map (MapMaker shows each building's on its card; the Problems list has none of them). */
export function mapBuildingChecks(doc: MapDocument, library: SetPieceLibrary = builtInSetPieces()): (ReturnType<typeof placedChecks>[number] & { placement: string; building: string })[] {
  const out: (ReturnType<typeof placedChecks>[number] & { placement: string; building: string })[] = [];
  for (const b of buildingsOn(doc, library)) for (const c of placedChecks(doc, b, library)) out.push({ ...c, placement: b.placement.id, building: b.def.displayName });
  return out;
}
