// AS-B1 leftovers (Ancient Suns, lane B): ladders, ziplines crossed by a door or a mover, a vehicle in a closing
// doorway. Headless sim, unit fixtures; run by hand. Study only.
import { beforeAll, it } from 'vitest';
import { appendFileSync } from 'node:fs';
import { DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MapDocument, type MapEntity, type MatchRules, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';
import { EAST, act, block, twoRooms } from './kit20.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const OUT = process.env.ASB1_OUT ?? '/tmp/asb1-left.log';
const log = (...a: unknown[]) => appendFileSync(OUT, a.map(String).join(' ') + '\n');
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
const f = (n: number) => n.toFixed(2);
const USE = 16;

const mover = (id: string, blocks: string[], points: [number, number, number][], pos: [number, number, number], extra: Any = {}): MapEntity =>
  ({ id, kind: 'mover', position: pos, yaw: 0, blocks, points, mode: 'pingpong', speed: 1, turnSpeed: 45, wait: 2, startActive: true, ...extra }) as Any;
const door = (id: string, pos: [number, number, number], yaw: number, startOpen: boolean): MapEntity =>
  ({ id, kind: 'door', position: pos, yaw, style: 'portcullis', startOpen, locked: false, auto: false }) as Any;

function begin(map: MapDocument) {
  const r = loadMap(map);
  if (!r.ok) throw new Error(JSON.stringify(r.issues).slice(0, 600));
  const rules = { ...DEFAULT_RULES['core.tdm'], teamSizes: [1, 1], scoreLimit: 0, timeLimitSeconds: 0, fillBots: false, respawnDelayTicks: 100_000 } as MatchRules;
  const match = new Match(r.map, rules, 3);
  const me = match.addHuman('me')!;
  match.step();
  let seq = 0;
  const input = (c: Combatant, o: Any = {}) => match.queueInputs(c.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: c.yaw, pitch: 0, buttons: 0, ...o }]);
  return { match, me, input, map: r.map };
}
const place = (c: Combatant, p: Vec3, yaw = 0) => { c.move = { pos: { ...p }, velY: 0, grounded: true }; c.yaw = yaw; };

// ---------------------------------------------------------------- ladders
/** Room A with a 4 m ladder up its north wall (z 4), as movement.test's; extras on top. */
const ladderMap = (extra: MapEntity[]) => twoRooms([{ id: 'ladder_1', kind: 'ladder', position: [0, 0, 3.5], yaw: Math.PI, height: 4, width: 0.9 } as Any, block('deck', [0, 0, 7.5], { size: [6, 4, 7] }), ...extra], {}, [-2, 0, -2]);

function climb(label: string, extra: MapEntity[], seconds = 8, after?: (s: ReturnType<typeof begin>, t: number) => void) {
  const s = begin(ladderMap(extra));
  place(s.me, { x: 0, y: 0, z: 2.4 }, 0);
  let maxY = 0, onTicks = 0, firstOn = -1, offTop = -1, died = -1, lowest = 99;
  for (let t = 0; t < seconds * TICK_RATE; t++) {
    after?.(s, t);
    s.input(s.me, { forward: 1, yaw: 0 });
    s.match.step();
    const m = s.me.move;
    if (m.climb) { onTicks++; if (firstOn < 0) firstOn = t; }
    maxY = Math.max(maxY, m.pos.y);
    lowest = Math.min(lowest, m.pos.y);
    if (offTop < 0 && !m.climb && m.pos.y > 3.8 && m.grounded) offTop = t;
    if (!s.me.alive && died < 0) died = t;
  }
  const p = s.me.move.pos;
  log(`| ladder: ${label} | on the rungs ${f(onTicks / TICK_RATE)} s | highest feet ${f(maxY)} | off at the top ${offTop >= 0 ? `${f(offTop / TICK_RATE)} s` : 'never'} | ends (${f(p.x)}, ${f(p.y)}, ${f(p.z)}) ${s.me.move.climb ? 'on the rungs' : s.me.move.grounded ? 'standing' : 'in the air'} | health ${s.me.health}${died >= 0 ? `, died ${f(died / TICK_RATE)} s` : ''} |`);
  return s;
}

it('ladders', () => {
  climb('clear top (control)', []);
  // A solid slab over the ladder's top, 0.4 m above the wall top (no room to stand there).
  climb('a solid slab over the top (0.4 m)', [block('lid_slab', [0, 4.4, 3.5], { size: [3, 0.3, 3] })]);
  // A slab moving across the top while you climb (slides in from the south at 1 and 3 m/s, 0.2 m above the top).
  // (Timed to arrive over the ladder's top, z 3.5, about when the climber does: 1.4 s.)
  for (const speed of [1, 3]) climb(`a mover slab sliding across the top at ${speed} m/s`, [block('slide', [0, 4.2, 3.5 - 1.4 * speed], { size: [3, 0.3, 3] }), mover('mover_1', ['slide'], [[0, 0, 0], [0, 0, 1.4 * speed]], [0, 4.2, 3.5 - 1.4 * speed], { speed, wait: 10 })]);
  // A lift slab coming down onto the ladder's upper rungs.
  climb('a lift slab coming down over the rungs (1 m/s)', [block('lift', [0, 6, 3], { size: [2, 0.3, 2] }), mover('mover_2', ['lift'], [[0, 0, 0], [0, -4, 0]], [0, 6, 3], { speed: 1, wait: 3 })]);
  // A closed door standing across the ladder's exit at the top (on the wall top, its plane across the climb).
  climb('a closed door across the exit at the top', [door('door_1', [0, 4, 4.6], 0, false)]);
  climb('the same door opened after 4 s', [door('door_1', [0, 4, 4.6], 0, false)], 8, (s, t) => {
    if (t === 4 * TICK_RATE) (s.match.scenario as Any).execute(act('door_open', { target: 'door_1' }), null);
  });
}, 120_000);

// ---------------------------------------------------------------- ziplines
/** movement/zipline.test's towers: a line from the west tower (4 m) down to the east one (2 m), open ground. */
function towers(extra: MapEntity[]): MapDocument {
  const map = makeMap([], [[-14, 4, 2], [14, 2, 2], [0, 0, 12]]);
  map.entities.push(
    block('ground', [0, -0.5, 0], { size: [60, 0.5, 40] }),
    block('tower_w', [-14, 0, 0], { size: [6, 4, 6] }),
    block('tower_e', [14, 0, 0], { size: [6, 2, 6] }),
    { id: 'zip_main', kind: 'zipline', position: [-14, 4, 0], end: [28, -2, 0], height: 3.6, speed: 12, twoWay: false, sag: 0.03 } as Any,
    ...extra,
  );
  return map;
}

function ride(label: string, extra: MapEntity[], before?: (s: ReturnType<typeof begin>, t: number) => void) {
  const s = begin(towers(extra));
  place(s.me, { x: -13, y: 4, z: 0 }, EAST);
  s.input(s.me, { buttons: USE });
  s.match.step();
  const grabbed = s.me.move.zip !== undefined;
  let offAt: Vec3 | null = null, offT = -1, died = -1, minH = s.me.health, landed: Vec3 | null = null;
  let feetAtX0 = NaN;
  for (let t = 0; t < 6 * TICK_RATE; t++) {
    before?.(s, t);
    s.input(s.me, {});
    s.match.step();
    const m = s.me.move;
    if (Number.isNaN(feetAtX0) && m.pos.x >= 0) feetAtX0 = m.pos.y;
    if (offT < 0 && m.zip === undefined) { offT = t; offAt = { ...m.pos }; }
    if (offT >= 0 && !landed && m.grounded) landed = { ...m.pos };
    minH = Math.min(minH, s.me.health);
    if (!s.me.alive && died < 0) died = t;
  }
  const p = s.me.move.pos;
  log(`| zipline: ${label} | grabbed ${grabbed} | feet at x 0: ${f(feetAtX0)} | off the line ${offT >= 0 ? `at ${f(offT / TICK_RATE)} s, (${f(offAt!.x)}, ${f(offAt!.y)}, ${f(offAt!.z)})` : 'never'} | landed ${landed ? `(${f(landed.x)}, ${f(landed.y)}, ${f(landed.z)})` : '-'} | ends (${f(p.x)}, ${f(p.y)}, ${f(p.z)}) | lowest health ${minH}${died >= 0 ? `, died ${f(died / TICK_RATE)} s` : ''} |`);
}

it('ziplines crossed by a door or a mover', () => {
  ride('clear (control)', []);
  // Feet at x 0 are ~3.5 m up (measured by the control); a closed door standing there across the line, on a pillar.
  ride('a closed door across the line at x 0', [block('pillar', [0, 0, 3], { size: [1, 3.4, 1] }), door('door_1', [0, 3.4, 0], EAST, false)]);
  ride('the same door open', [block('pillar', [0, 0, 3], { size: [1, 3.4, 1] }), door('door_1', [0, 3.4, 0], EAST, true)]);
  ride('the open door closing as the rider nears (at 0.8 s)', [block('pillar', [0, 0, 3], { size: [1, 3.4, 1] }), door('door_1', [0, 3.4, 0], EAST, true)], (s, t) => {
    if (t === Math.round(0.8 * TICK_RATE)) (s.match.scenario as Any).execute(act('door_close', { target: 'door_1' }), null);
  });
  // A mover wall sliding across the line at x 0 (from z -4 to z 4 and back), 1 and 4 m/s.
  for (const speed of [1, 4]) ride(`a mover wall sliding across the line at ${speed} m/s`, [block('panel', [0, 3, -4], { size: [0.4, 3, 2] }), mover('mover_1', ['panel'], [[0, 0, 0], [0, 0, 8]], [0, 3, -4], { speed, wait: 0 })]);
  // A mover wall parked on the line (not moving), as a control for "solid in the way".
  ride('a mover wall parked on the line', [block('panel', [0, 3, -1], { size: [0.4, 3, 2] }), mover('mover_1', ['panel'], [[0, 0, 0], [0, 0, 8]], [0, 3, -1], { speed: 1, startActive: false })]);
}, 120_000);

// ---------------------------------------------------------------- a vehicle in a closing doorway
function car(label: string, model: string, driven: boolean, drive = 0) {
  const s = begin(twoRooms([door('door_1', [4, 0, 0], EAST, true), { id: 'mount_0', kind: 'mount', position: [4, 0, 0], model, yaw: EAST, faction: null, respawnSeconds: null } as Any], {}, [-2, 0, -2]));
  const I = s.match as Any;
  const m = I.mounts[0];
  if (driven || drive) {
    place(s.me, { ...m.pos });
    I.enterMount(s.me);
  } else place(s.me, { x: -2, y: 0, z: -2 });
  const d = (s.match.scenario as Any).doors.get(s.map.entities.findIndex((e) => e.id === 'door_1'));
  if (drive) {
    // Start 6 m back in room A and drive east through the doorway; the door told to close as the car starts.
    I.physics.setBoxPose(m.body, { x: -2, y: m.def.half[1], z: 0 }, EAST);
    m.pos = { x: -2, y: 0, z: 0 };
    m.yaw = EAST;
  }
  (s.match.scenario as Any).execute(act('door_close', { target: 'door_1' }), null);
  const from = { ...m.pos };
  const hp0 = m.health;
  let minOpen = 1, stopAt = -1, maxLift = 0, maxSide = 0;
  for (let t = 0; t < 4 * TICK_RATE; t++) {
    s.input(s.me, { forward: drive ? drive : 0 });
    s.match.step();
    if (d.open < minOpen) minOpen = d.open;
    if (stopAt < 0 && d.open === 0) stopAt = t;
    maxLift = Math.max(maxLift, m.pos.y - from.y);
    maxSide = Math.max(maxSide, Math.abs(m.pos.z - from.z));
  }
  const inWay = Math.abs(m.pos.x - 4) < m.def.half[2] + 0.2;
  let out = '';
  if (!driven && !drive) {
    out += ` | after the shut at (${f(m.pos.x)}, ${f(m.pos.y)}, ${f(m.pos.z)}) yaw ${f(m.yaw)}`;
    // Afterwards: the door opened again, someone gets in and drives it back west for 3 s.
    (s.match.scenario as Any).execute(act('door_open', { target: 'door_1' }), null);
    for (let t = 0; t < TICK_RATE; t++) { s.input(s.me, {}); s.match.step(); }
    place(s.me, { ...m.pos });
    const inCar = I.enterMount(s.me);
    const at = { ...m.pos };
    for (let t = 0; t < 3 * TICK_RATE; t++) { s.input(s.me, { forward: -1 }); s.match.step(); }
    out += ` | then reopened and reversed 3 s: got in ${inCar}, moved ${f(Math.hypot(m.pos.x - at.x, m.pos.z - at.z))} m to (${f(m.pos.x)}, ${f(m.pos.y)}, ${f(m.pos.z)})`;
    const at2 = { ...m.pos };
    for (let t = 0; t < 3 * TICK_RATE; t++) { s.input(s.me, { forward: 1 }); s.match.step(); }
    out += `; then forward 3 s: moved ${f(Math.hypot(m.pos.x - at2.x, m.pos.z - at2.z))} m to (${f(m.pos.x)}, ${f(m.pos.y)}, ${f(m.pos.z)})`;
  }
  log(`| vehicle: ${label} (${model}) | door ${minOpen === 0 ? `shut at ${f(stopAt / TICK_RATE)} s` : `held at ${f(minOpen)} open`} | car from (${f(from.x)}, ${f(from.z)}) to (${f(m.pos.x)}, ${f(m.pos.y)}, ${f(m.pos.z)}), lifted up to ${f(maxLift)} m, sideways ${f(maxSide)} m | still across the doorway ${inWay} | car health ${hp0} → ${m.health}${m.alive === false ? ' (wrecked)' : ''} | driver ${s.me.mount ? 'in' : 'out'}, health ${s.me.health}${out} |`);
}

it('a vehicle in a closing doorway', () => {
  for (const model of ['hover_bike', 'troop_buggy']) {
    car('parked empty in the doorway', model, false);
    car('in the doorway with a driver', model, true);
    car('driven through as it closes (full throttle from 6 m back)', model, false, 1);
  }
}, 120_000);
