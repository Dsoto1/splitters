import type { EditCommand } from '../editor/commands.ts';
import { DEFAULT_GROUND_THEME, cellFoliage, groundIndex, groundThemeDef, isGroundMaterial, vertexY, type TerrainData } from './terrain.ts';

/**
 * Auto-paint rules (docs/MAPMAKER_TERRAIN.md, T3; map format v70): an ordered list on the terrain saying which ground
 * a cell gets from its slope and height. The first rule a cell fits paints it. The rules own the base and every
 * ground some rule paints: such a cell that fits no rule goes back to the base; a cell painted any other ground (a
 * courtyard, a road painted by hand) is never touched. Only MapMaker runs them (as a sculpt stroke ends, and
 * Repaint the map); the game reads the painted cells as it always did.
 */
export interface TerrainRule {
  /** The ground it paints: a ground material id, or 'base' for the Ground theme's base. */
  ground: string;
  /** The cell's slope in degrees, least and most (0 flat, 90 a wall). Absent: any slope. */
  slope?: [number, number];
  /** The cell's height in metres (world Y, the mean of its corners), least and most. Absent: any height. */
  height?: [number, number];
  /** The plant level it sets with the ground (0 bare to 4). Absent: plants are left as they are. */
  plants?: number;
}

export const MAX_TERRAIN_RULES = 8;
/** The slope from which the starter sets paint rock (what "Paint steep slopes as rock" used). */
export const STEEP_DEGREES = 35;

/** A cell's slope in degrees: its corners' rise over one spacing (as paintSlopes measures it). */
export function cellSlope(t: TerrainData, c: number, r: number): number {
  const a = vertexY(t, c, r), b = vertexY(t, c + 1, r), d = vertexY(t, c, r + 1), e = vertexY(t, c + 1, r + 1);
  return (Math.atan((Math.max(a, b, d, e) - Math.min(a, b, d, e)) / t.spacing) * 180) / Math.PI;
}

/** A cell's height (world Y): the mean of its corners. */
export const cellHeight = (t: TerrainData, c: number, r: number): number => (vertexY(t, c, r) + vertexY(t, c + 1, r) + vertexY(t, c, r + 1) + vertexY(t, c + 1, r + 1)) / 4;

const fits = (r: TerrainRule, slope: number, height: number): boolean => (!r.slope || (slope >= r.slope[0] && slope <= r.slope[1])) && (!r.height || (height >= r.height[0] && height <= r.height[1]));

/** What is wrong with a rule, in words for the mapper; null when it is fine. */
export function terrainRuleProblem(r: TerrainRule): string | null {
  if (r.ground !== 'base' && !isGroundMaterial(r.ground)) return `${r.ground} is not a ground material`;
  if (r.slope && !(r.slope[0] >= 0 && r.slope[1] <= 90 && r.slope[0] <= r.slope[1])) return 'a slope range goes from 0 to 90 degrees, least first';
  if (r.height && !(r.height[0] <= r.height[1])) return 'a height range needs its least height first';
  if (r.plants !== undefined && !(Number.isInteger(r.plants) && r.plants >= 0 && r.plants <= 4)) return 'a plant level is 0 to 4';
  return null;
}

export interface RepaintResult {
  terrain: TerrainData;
  /** Cells whose ground or plants changed. */
  changed: number;
  /** Rules left out because the terrain's grounds list is full (their ground's id). */
  noRoom: string[];
}

/**
 * The terrain repainted by its rules (or `rules`), over the whole map or the cells of `box` (cell indices, inclusive).
 * The same terrain object when nothing changes.
 */
export function applyTerrainRules(t: TerrainData, box?: { c0: number; r0: number; c1: number; r1: number }, rules: readonly TerrainRule[] = t.paintRules ?? []): RepaintResult {
  const noRoom: string[] = [];
  if (!rules.length) return { terrain: t, changed: 0, noRoom };
  // Each rule's cell value, the grounds list grown to hold it.
  let now = t;
  const values: (number | null)[] = [];
  for (const r of rules) {
    const slot = groundIndex(now, r.ground === 'base' ? null : r.ground);
    // (groundIndex may renumber cells when it makes room; the values found so far are looked up again below.)
    if (!slot) noRoom.push(r.ground);
    else now = slot.terrain;
    values.push(slot ? slot.value : null);
  }
  const value = rules.map((r, i) => {
    if (values[i] === null) return null;
    if (r.ground === 'base') return 0;
    const at = (now.grounds ?? []).indexOf(r.ground);
    if (at < 0) noRoom.push(r.ground);
    return at < 0 ? null : at + 1;
  });
  const owned = new Set<number>([0]);
  for (const v of value) if (v !== null) owned.add(v);
  const cc = now.cols - 1, rc = now.rows - 1;
  const c0 = Math.max(0, box?.c0 ?? 0), c1 = Math.min(cc - 1, box?.c1 ?? cc - 1), r0 = Math.max(0, box?.r0 ?? 0), r1 = Math.min(rc - 1, box?.r1 ?? rc - 1);
  const setsPlants = rules.some((r, i) => value[i] !== null && r.plants !== undefined);
  let materials: number[] | null = null;
  let foliage: number[] | null = null;
  let changed = 0;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const i = r * cc + c;
      const m = now.materials[i] ?? 0;
      if (!owned.has(m)) continue;
      const slope = cellSlope(now, c, r), height = cellHeight(now, c, r);
      let k = -1;
      for (let j = 0; j < rules.length; j++) if (value[j] !== null && fits(rules[j]!, slope, height)) { k = j; break; }
      const to = k < 0 ? 0 : value[k]!;
      let hit = false;
      if (to !== m) {
        materials ??= now.materials.slice();
        materials[i] = to;
        hit = true;
      }
      const plants = k < 0 ? undefined : rules[k]!.plants;
      if (setsPlants && plants !== undefined && cellFoliage(foliage ? { ...now, foliage } : now, i) !== plants) {
        // (Plants painted for the first time: every cell keeps the level it showed.)
        foliage ??= now.foliage.length ? now.foliage.slice() : now.materials.map((_, n) => cellFoliage(now, n));
        if (foliage[i] !== plants) {
          foliage[i] = plants;
          hit = true;
        }
      }
      if (hit) changed++;
    }
  }
  if (!changed) return { terrain: t, changed: 0, noRoom };
  return { terrain: { ...now, ...(materials ? { materials } : {}), ...(foliage ? { foliage } : {}) }, changed, noRoom };
}

/** The cells whose corners moved between two terrains of the same grid, one cell out (their slopes changed too). Null: none, or the grids differ. */
export function movedCells(before: TerrainData, after: TerrainData): { c0: number; r0: number; c1: number; r1: number } | null {
  if (before.heights === after.heights || before.cols !== after.cols || before.rows !== after.rows || before.baseY !== after.baseY) return null;
  let c0 = Infinity, r0 = Infinity, c1 = -1, r1 = -1;
  const cols = after.cols;
  for (let i = 0; i < after.heights.length; i++) {
    if (after.heights[i] === before.heights[i]) continue;
    const c = i % cols, r = (i - c) / cols;
    if (c < c0) c0 = c;
    if (c > c1) c1 = c;
    if (r < r0) r0 = r;
    if (r > r1) r1 = r;
  }
  return c1 < 0 ? null : { c0: c0 - 1, r0: r0 - 1, c1, r1 };
}

/** `after` with the ground a sculpt moved repainted by the terrain's rules (Auto-paint following a stroke). */
export function terrainRulesFollow(before: TerrainData, after: TerrainData): TerrainData {
  if (!after.paintRules?.length) return after;
  const box = movedCells(before, after);
  return box ? applyTerrainRules(after, box).terrain : after;
}

/** An edit command with every sculpted terrain in it repainted by its rules: the stroke and its paint are one undo step. */
export function commandWithTerrainRules(cmd: EditCommand): EditCommand {
  if (cmd.kind === 'batch') {
    let any = false;
    const commands = cmd.commands.map((c) => {
      const n = commandWithTerrainRules(c);
      if (n !== c) any = true;
      return n;
    });
    return any ? { ...cmd, commands } : cmd;
  }
  if (cmd.kind !== 'setTerrain' || !cmd.before || !cmd.after) return cmd;
  const after = terrainRulesFollow(cmd.before, cmd.after);
  return after === cmd.after ? cmd : { ...cmd, after };
}

/** The rock a Ground theme's cliffs show, where it is not the default. */
const CLIFF_GROUND: Readonly<Record<string, string>> = {
  'ground.rocky': 'core.shingle',
  'ground.quarry': 'core.pbr_rock',
  'ground.urban': 'core.pbr_gravel',
};

/**
 * A Ground theme's starter rules: its steep slopes (35° and over) as rock, bare. One rule today; the place a theme's
 * own set grows (sand at the water's edge, snow above a height).
 */
export function starterTerrainRules(groundTheme: string | undefined): TerrainRule[] {
  const theme = groundThemeDef(groundTheme ?? DEFAULT_GROUND_THEME);
  const rock = CLIFF_GROUND[theme.id] ?? 'core.pbr_rock';
  return [{ ground: rock === theme.base ? 'core.pbr_gravel' : rock, slope: [STEEP_DEGREES, 90], plants: 0 }];
}

/** A rule in words: "Rock on slopes 35° to 90°, plants Bare". */
export function terrainRuleWords(r: TerrainRule, name: (ground: string) => string): string {
  const where = [r.slope ? `slopes ${r.slope[0]}° to ${r.slope[1]}°` : '', r.height ? `heights ${r.height[0]} to ${r.height[1]} m` : ''].filter(Boolean).join(', ');
  return `${name(r.ground)} ${where ? `on ${where}` : 'everywhere'}`;
}
