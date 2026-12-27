import { afterEach, describe, expect, it, vi } from 'vitest';
import { indoorAmbienceFor, INDOOR_AMBIENCE_IDS } from '@tiletrigger/shared';
import { AudioSystem, ECHO_SHAPES, SOUNDS, echoImpulse, echoWork } from '../src/audio/audio.ts';
import { ListenerRoom, ROOM, RoomCache, echoShareOf, indoorStep, roomFromRays, roomSizeOf, type RoomShape } from '../src/audio/roomEcho.ts';
import { AmbienceBed, INDOOR_OUTDOOR_LEFT, type LoopPlayer } from '../src/game/loopAudio.ts';

/** Eight level rays round a box room `w` (x) by `d` (z) wide, from its middle. */
function boxRays(w: number, d: number): (number | null)[] {
  const out: (number | null)[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const cx = Math.abs(Math.cos(a));
    const sz = Math.abs(Math.sin(a));
    const t = Math.min(cx > 1e-6 ? w / 2 / cx : Infinity, sz > 1e-6 ? d / 2 / sz : Infinity);
    out.push(t <= ROOM.reach ? t : null);
  }
  return out;
}

describe('rooms (Interiors sound like interiors)', () => {
  it('open sky, a tree or a porch roof is not a room; walls all round under a level box is', () => {
    expect(roomFromRays(null, boxRays(6, 6))).toBeNull();
    // A porch: roof overhead, a wall behind, open on three sides.
    expect(roomFromRays(3, [2, null, null, null, null, null, 2.5, 2.5])).toBeNull();
    expect(roomFromRays(3, [2, null, null, null, null, null, 2.5, 2.5], () => false)).toBeNull();
    // The middle of a hangar: walls past the reach, but the roof goes on all round.
    const hangar = roomFromRays(12, boxRays(60, 60), () => true)!;
    expect(hangar.span).toBeCloseTo(ROOM.reach * 2);
    expect(roomSizeOf(hangar)).toBe('large');
    const office = roomFromRays(3, boxRays(6, 8))!;
    expect(office.enclosed).toBe(8);
    expect(office.span).toBeGreaterThan(6);
    expect(office.span).toBeLessThan(9);
  });

  it('the impulse is picked by height and width: an office, a corridor and a classroom small; a hall, a gym and a hangar large', () => {
    const size = (h: number, w: number, d: number) => roomSizeOf(roomFromRays(h, boxRays(w, d), () => true) as RoomShape);
    expect(size(3, 6, 8)).toBe('small');
    expect(size(3, 2.5, 40)).toBe('small'); // a long corridor is narrow
    expect(size(3.5, 10, 10)).toBe('small');
    expect(size(7.5, 10, 12)).toBe('large'); // a chapel's nave: high
    expect(size(4, 20, 24)).toBe('large'); // a low wide hall
    expect(size(12, 40, 40)).toBe('large'); // a hangar (walls past the reach)
    expect(roomSizeOf({ height: ROOM.largeHeight, span: 4 })).toBe('large');
    expect(roomSizeOf({ height: ROOM.largeHeight - 0.1, span: ROOM.largeSpan - 0.1 })).toBe('small');
  });

  it('what rings in the room: shots, steps, reloads, impacts, bounces, breaks; not the interface, the announcer, beds, loops or engines', () => {
    for (const id of ['fire.rifle', 'fire.pistol', 'footstep', 'footstep.wood', 'land', 'reload.start', 'reload.end', 'dryfire', 'weapon.raise', 'impact.world', 'impact.metal', 'impact.body', 'bounce.hard', 'break.glass', 'death', 'door.open', 'vehicle.crash', 'knife.hit']) {
      expect(echoShareOf(id), id).toBeGreaterThan(0);
      expect(echoShareOf(id), id).toBeLessThanOrEqual(1);
    }
    for (const id of ['ui.hit', 'ui.heartbeat', 'pickup.ammo', 'announce.fight', 'ambience.city', 'ambience.indoor.hall', 'loop.fire', 'vehicle.engine.car', 'weather.rain', 'explosion', 'bullet.flyby', 'message', 'objective.new']) expect(echoShareOf(id), id).toBe(0);
    // A shot rings more than a step, a step more than nothing.
    expect(echoShareOf('fire.rifle')).toBeGreaterThan(echoShareOf('footstep'));
    // Every sound the manifest has gets a share in 0-1.
    for (const id of Object.keys(SOUNDS)) expect(echoShareOf(id)).toBeGreaterThanOrEqual(0);
  });

  it('walking in fades the indoor level up over about a second, walking out back down', () => {
    expect(indoorStep(0, true, 0.5)).toBeCloseTo(0.5);
    expect(indoorStep(0.5, true, 0.6)).toBe(1);
    expect(indoorStep(1, false, 0.25)).toBeCloseTo(0.75);
    expect(indoorStep(0.1, false, 1)).toBe(0);
    expect(indoorStep(0.3, true, -1)).toBe(0.3);
  });

  it("the listener's room: probed four times a second, its level eased, its size for your own sounds", () => {
    let inside = false;
    let probes = 0;
    const hall: RoomShape = { height: 10, span: 20, enclosed: 8 };
    const room = new ListenerRoom(() => (probes++, inside ? hall : null));
    const ear = { x: 0, y: 1.6, z: 0 };
    let t = 1000;
    room.update(ear, t);
    expect(room.size).toBeNull();
    expect(room.level).toBe(0);
    inside = true;
    // Frames at 60 a second for 1.3 s: the probe sees the roof within a quarter second, the level reaches 1.
    for (let i = 0; i < 78; i++) room.update(ear, (t += 1000 / 60));
    expect(room.inside).toBe(true);
    expect(room.size).toBe('large');
    expect(room.level).toBe(1);
    expect(probes).toBeLessThanOrEqual(7);
    inside = false;
    for (let i = 0; i < 30; i++) room.update(ear, (t += 1000 / 60));
    expect(room.size).toBeNull();
    expect(room.level).toBeGreaterThan(0);
    expect(room.level).toBeLessThan(1);
    room.reset();
    expect(room.level).toBe(0);
  });

  it("sounds' rooms are cached on a grid: a burst from one spot costs one probe", () => {
    let probes = 0;
    const cache = new RoomCache((at) => (probes++, at.x < 10 ? { height: 3, span: 6, enclosed: 8 } : null));
    for (let i = 0; i < 50; i++) expect(cache.sizeAt({ x: 1 + i * 0.01, y: 1.5, z: 2 }, 100 + i)).toBe('small');
    expect(probes).toBe(1);
    expect(cache.sizeAt({ x: 30, y: 1.5, z: 2 }, 200)).toBeNull();
    expect(probes).toBe(2);
    // Kept a while, then looked at again (a door shut, a wall blown out).
    cache.sizeAt({ x: 1, y: 1.5, z: 2 }, 100 + ROOM.cacheMs + 1);
    expect(probes).toBe(3);
    for (let i = 0; i < ROOM.cacheMax + 10; i++) cache.sizeAt({ x: i * 4, y: 0, z: 0 }, 5000);
    expect(probes).toBe(3 + ROOM.cacheMax + 10);
  });

  it('two impulses: the small room as the blasts had it, the large one longer and darker with the same energy', () => {
    const energy = (a: Float32Array) => a.reduce((s, v) => s + v * v, 0);
    const [sl, sr] = echoImpulse(48000);
    const [ll, lr] = echoImpulse(48000, undefined, 'large');
    expect(sl.length).toBe(Math.round(48000 * ECHO_SHAPES.small.seconds));
    expect(ll.length).toBe(Math.round(48000 * ECHO_SHAPES.large.seconds));
    expect(energy(ll) / energy(sl)).toBeCloseTo(1, 1);
    expect(sr).not.toEqual(sl);
    expect(lr).not.toEqual(ll);
    // Deterministic.
    expect(echoImpulse(48000, undefined, 'large')[0]).toEqual(ll);
    // Its last half second is darker than its first: fewer sign changes per sample.
    const zc = (a: Float32Array, from: number, to: number) => {
      let n = 0;
      for (let i = from + 1; i < to; i++) if (a[i - 1]! * a[i]! < 0) n++;
      return n / (to - from);
    };
    expect(zc(ll, ll.length - 24000, ll.length)).toBeLessThan(zc(ll, 4800, 28800) * 0.7);
    for (const a of [sl, sr, ll, lr]) for (const v of a) expect(Number.isFinite(v)).toBe(true);
  });
});

describe("a chapel's and an indoor pool's echo", () => {
  const RATE = 48000;
  const energy = (a: Float32Array, from = 0, to = a.length) => {
    let e = 0;
    for (let i = from; i < to; i++) e += a[i]! * a[i]!;
    return e;
  };
  /** Seconds until the echo has lost 60 dB (Schroeder's backward sum, from -5 to -35 dB). */
  const rings = (a: Float32Array) => {
    const all = energy(a);
    let left = all;
    let [t5, t35] = [0, 0];
    for (let i = 0; i < a.length; i++) {
      left -= a[i]! * a[i]!;
      const db = 10 * Math.log10(left / all);
      if (!t5 && db <= -5) t5 = i;
      if (!t35 && db <= -35) {
        t35 = i;
        break;
      }
    }
    return ((t35 - t5) * 2) / RATE;
  };
  /** How bright (0 a hum, about 2 white noise): what changes from sample to sample, of what is there. */
  const bright = (a: Float32Array, from: number, to: number) => {
    let e = 0;
    for (let i = from + 1; i < to; i++) e += (a[i]! - a[i - 1]!) ** 2;
    return e / energy(a, from, to);
  };

  it('a chapel rings longest and warm, a pool hall slaps at once and stays bright; neither is louder than a hall', () => {
    const large = echoImpulse(RATE, undefined, 'large')[0];
    const nave = echoImpulse(RATE, undefined, 'nave')[0];
    const pool = echoImpulse(RATE, undefined, 'pool')[0];
    for (const a of [nave, pool]) {
      expect(energy(a) / energy(large)).toBeCloseTo(1, 1);
      for (const v of a) expect(Number.isFinite(v)).toBe(true);
    }
    expect(rings(nave)).toBeGreaterThan(rings(large) * 1.4);
    expect(rings(nave)).toBeGreaterThan(rings(pool) * 1.4);
    // Of what rings, the first tenth of a second: much from tiles close by, little from a far vault.
    const soon = (a: Float32Array) => energy(a, 0, RATE / 10) / energy(a);
    expect(soon(pool)).toBeGreaterThan(soon(nave) * 1.5);
    // A second in: the pool still hisses, the chapel hums.
    expect(bright(pool, RATE, RATE * 1.4)).toBeGreaterThan(bright(nave, RATE, RATE * 1.4) * 3);
  });

  it('is made in small steps, the same echo as in one go', () => {
    const work = echoWork(RATE, undefined, 'nave');
    let steps = 0;
    for (;;) {
      const s = work.next();
      if (s.done) {
        expect(s.value[0]).toEqual(echoImpulse(RATE, undefined, 'nave')[0]);
        break;
      }
      steps++;
    }
    expect(steps).toBeGreaterThan(30);
  });
});

/** A Web Audio stand-in for AudioSystem.play: records which node fed which. */
function fakeAudio() {
  const edges: [string, string][] = [];
  let n = 0;
  const node = (kind: string) => {
    const name = `${kind}${n++}`;
    return {
      name,
      gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} },
      frequency: { value: 0 },
      playbackRate: { value: 1 },
      pan: { value: 0 },
      type: '',
      buffer: null as unknown,
      onended: null as unknown,
      connect(to: { name: string }) {
        edges.push([name, to.name]);
        return to;
      },
      disconnect() {},
      start() {},
      stop() {},
    };
  };
  const ctx = {
    state: 'running',
    currentTime: 0,
    createBufferSource: () => node('src'),
    createGain: () => node('gain'),
    createBiquadFilter: () => node('lp'),
    createStereoPanner: () => node('pan'),
  };
  (globalThis as { PannerNode?: unknown }).PannerNode = function PannerNode() {
    return node('panner');
  };
  const sys = new AudioSystem();
  const raw = sys as unknown as { ctx: unknown; master: unknown; buffers: Map<string, unknown[]>; echoBus: Record<string, unknown> };
  raw.ctx = ctx;
  raw.master = node('master');
  raw.echoBus.small = { ...node('x'), name: 'echoSmall' };
  raw.echoBus.large = { ...node('x'), name: 'echoLarge' };
  for (const id of ['fire.rifle', 'footstep', 'ui.hit', 'impact.world', 'explosion']) raw.buffers.set(id, [{ duration: 1 }]);
  /** Whether anything was sent into that echo since `from` edges. */
  const sent = (bus: string, from = 0) => edges.slice(from).some(([, to]) => to === bus);
  return { sys, edges, sent };
}

describe('AudioSystem: everything under a roof rings in its room', () => {
  it('your shot inside a small room goes to the small echo; a far shot from a hall to the large; outside, none; the interface never', () => {
    const { sys, edges, sent } = fakeAudio();
    const inHall = { x: 20, y: 1.5, z: 0 };
    sys.roomEcho = (_id, at) => (at ? (at.x > 10 ? 'large' : null) : 'small');
    let mark = edges.length;
    sys.play('fire.rifle');
    expect(sent('echoSmall', mark)).toBe(true);
    expect(sent('echoLarge', mark)).toBe(false);
    mark = edges.length;
    sys.play('footstep', { at: inHall });
    expect(sent('echoLarge', mark)).toBe(true);
    mark = edges.length;
    sys.play('impact.world', { at: { x: 2, y: 0, z: 0 } });
    expect(sent('echoSmall', mark) || sent('echoLarge', mark)).toBe(false);
    mark = edges.length;
    sys.play('ui.hit');
    expect(sent('echoSmall', mark) || sent('echoLarge', mark)).toBe(false);
    // A blast says its own echo (explosionLayers): the hook isn't asked; 0 means none.
    mark = edges.length;
    sys.play('explosion', { at: inHall, echo: 0 });
    expect(sent('echoLarge', mark)).toBe(false);
    sys.play('explosion', { at: inHall, echo: 0.4, room: 'large' });
    expect(sent('echoLarge', mark)).toBe(true);
    expect(sys.echoStats).toEqual({ small: 1, large: 2, nave: 0, pool: 0, street: 0, hills: 0 });
    // No hook (outside a match): nothing goes to an echo.
    sys.roomEcho = null;
    mark = edges.length;
    sys.play('fire.rifle');
    expect(sent('echoSmall', mark)).toBe(false);
  });
});

describe("AudioSystem: a chapel's and a pool's echo are made when the first sound in one asks", () => {
  afterEach(() => vi.useRealTimers());
  it("a hall's stands in until it is ready; a match without one never makes it", async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const { sys, edges, sent } = fakeAudio();
    const raw = sys as unknown as { ctx: Record<string, unknown>; echoBus: Record<string, { name: string } | null> };
    let made = 0;
    raw.ctx.sampleRate = 8000;
    raw.ctx.createConvolver = () => (made++, { name: 'convolver', buffer: null, normalize: true, connect: (to: unknown) => to, disconnect() {} });
    raw.ctx.createBuffer = (_c: number, n: number) => ({ length: n, copyToChannel() {}, getChannelData: () => new Float32Array(n) });
    sys.roomEcho = () => 'large';
    sys.play('fire.rifle');
    await vi.runAllTimersAsync();
    expect(made).toBe(0);
    sys.roomEcho = () => 'nave';
    let mark = edges.length;
    sys.play('fire.rifle');
    expect(sent('echoLarge', mark)).toBe(true);
    expect(sys.echoStats.nave).toBe(1);
    await vi.runAllTimersAsync();
    expect(made).toBe(1);
    expect(raw.echoBus.nave).not.toBeNull();
    expect(raw.echoBus.pool).toBeNull();
    mark = edges.length;
    sys.play('fire.rifle');
    expect(sent('echoLarge', mark)).toBe(false);
    expect(sent(raw.echoBus.nave!.name, mark)).toBe(true);
    await vi.runAllTimersAsync();
    expect(made).toBe(1);
  });
});

describe('indoor beds', () => {
  function recorder() {
    const live = new Map<string, { gain: number; stopped: boolean }>();
    const player: LoopPlayer = {
      loop(id, o = {}) {
        const h = { gain: o.gain ?? 1, stopped: false };
        live.set(id, h);
        return {
          id,
          get stopped() {
            return h.stopped;
          },
          set(s) {
            if (s.gain !== undefined) h.gain = s.gain;
          },
          stop() {
            h.stopped = true;
          },
        };
      },
    };
    return { player, live };
  }

  it('every indoor bed is a lazy recorded loop', () => {
    for (const id of INDOOR_AMBIENCE_IDS) {
      const s = SOUNDS[`ambience.indoor.${id}`];
      expect(s, id).toBeTruthy();
      expect(s!.lazy).toBe(true);
    }
    expect(indoorAmbienceFor({})).toBeNull();
    expect(indoorAmbienceFor({ indoorAmbience: 'none' })).toBeNull();
    expect(indoorAmbienceFor({ indoorAmbience: 'hall' })).toBe('hall');
  });

  it('under a roof the outdoor bed fades down and the indoor bed fades in; out again, back', () => {
    const { player, live } = recorder();
    const bed = new AmbienceBed(player, { ambience: 'campus', indoorAmbience: 'hall' });
    expect(bed.ids).toEqual(['ambience.campus', 'ambience.indoor.hall']);
    bed.update(null, 0, 0, 0);
    expect(live.get('ambience.campus')!.gain).toBe(1);
    expect(live.has('ambience.indoor.hall')).toBe(false);
    bed.update(null, 0, 0.5, 500);
    expect(bed.indoorGain).toBe(0.5);
    expect(live.get('ambience.indoor.hall')!.gain).toBe(0.5);
    expect(bed.outdoorGain).toBeCloseTo(1 - 0.5 * (1 - INDOOR_OUTDOOR_LEFT));
    bed.update(null, 0, 1, 1000);
    expect(bed.indoorGain).toBe(1);
    expect(bed.outdoorGain).toBeCloseTo(INDOOR_OUTDOOR_LEFT);
    expect(bed.indoorPlaying).toBe(true);
    // Outside again: the indoor bed stops once it has faded out.
    bed.update(null, 0, 0, 2000);
    expect(bed.indoorPlaying).toBe(false);
    expect(live.get('ambience.indoor.hall')!.stopped).toBe(true);
    expect(bed.outdoorGain).toBe(1);
  });

  it('a map without an indoor bed: the outdoor bed a third lower under a roof, as before (now without rain too)', () => {
    const { player, live } = recorder();
    const bed = new AmbienceBed(player, { ambience: 'city' });
    expect(bed.indoorId).toBeNull();
    bed.update(null, 0, 1, 0);
    expect(bed.outdoorGain).toBeCloseTo(0.65);
    expect([...live.keys()]).toEqual(['ambience.city']);
  });
});
