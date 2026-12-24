import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
// JAM-SPOTS (docs/bots/2026-12-24-jam-spots.md): a place where a bot jams again and again is closed to that bot for a
// while (Iron Tide's parked tank, filling a passage), and one on top of a thing with its way on the floor beneath steps
// down first (Undergate Transit's generator).
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MapDocument, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const block = (id: string, position: [number, number, number], size: [number, number, number]) => ({ id, kind: 'block', position, size, yaw: 0, material: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.5, respawnSeconds: null, health: 100 });

/** An open yard (x -4..28, z -4..44), the hill at (`hill`) and whatever stands in it. */
function yard(extra: unknown[], hill: [number, number, number] = [6, 0, 38]): MapDocument {
  const tiles = [];
  for (let x = 0; x < 4; x++) for (let y = 0; y < 6; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[6, 0, 2]]) as Any;
  map.metadata.supportedModes = ['core.koth'];
  map.entities.push({ id: 'hill_1', kind: 'hill', position: hill, radius: 3 }, ...extra);
  const r = loadMap(map);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

const tank = { id: 'mount_0', kind: 'mount', position: [6, 0, 18], model: 'tank', yaw: 0, faction: null, respawnSeconds: null };
/** A wall across the yard at z = 18 with a passage at x 4.2 to 7.8 (the tank fills it) and, `open`, another at x 22 to 26. */
const wall = (open: boolean) => [block('wall_1', [0.1, 0, 18], [8.2, 3, 0.4]), block('wall_2', [14.9, 0, 18], [14.2, 3, 0.4]), open ? block('wall_3', [27, 0, 18], [2, 3, 0.4]) : block('wall_3', [25, 0, 18], [6, 3, 0.4])];

function play(doc: MapDocument, at: Vec3, seconds: number, look = CORE_BOT_PROFILES[0]!, each?: (m: Any, bot: Any, t: number) => void) {
  const m = new Match(doc, { ...DEFAULT_RULES['core.koth'], hillSeconds: 6000, scoreLimit: 0, timeLimitSeconds: 0 }, 3) as Any;
  const bot = m.addBot('b', look, BOT_DIFFICULTIES.normal, true)!;
  m.step();
  bot.move = { pos: { ...at }, velY: 0, grounded: true };
  const hill = doc.entities.find((e) => e.kind === 'hill')! as Any;
  let arrived = -1;
  for (let t = 0; t < TICK_RATE * seconds && arrived < 0; t++) {
    // (It walks: the vehicle is no use to it.)
    if (t % 30 === 0) for (const v of m.mounts) bot.bot.giveUpOn(v.index, m.tick);
    m.step();
    each?.(m, bot, t);
    if (Math.hypot(bot.move.pos.x - hill.position[0], bot.move.pos.z - hill.position[2]) < 3) arrived = t / TICK_RATE;
  }
  return { m, bot, arrived };
}

describe('x', () => { it('tr', () => { for (const [d, at, p] of [[yard([tank, ...wall(false)]), { x: 6, y: 0, z: 4 }, undefined]] as Any) { const out: string[] = []; const { m, arrived } = play(d, at, 20, p, (mm, b, t) => { if (t % 30 === 0) out.push(`T ${t} ${JSON.stringify(b.move.pos)} ${b.bot.doing} ${b.bot.stuckCount} ${JSON.stringify(b.bot.path?.slice(0, 4))}`); }); out.push(`T arrived ${arrived} ${JSON.stringify(m.mounts.map((v: Any) => [v.pos, v.def.half]))}`); require('node:fs').writeFileSync('/tmp/claude-0/s/635851531484/scratchpad/tr.txt', out.join('\n')); } }, 60000); });
