/**
 * Other people's gunfire at a distance (sound pass 3; docs/AUDIO.md "Gunfire from afar"): late by the way its sound has
 * come, another recording far off, and what stands round it (audio/farShots.ts); and the mixer's side of it: a far
 * burst rings out once, and a shot that gives way to nearer ones costs nothing (audio/audio.ts).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { CORE_WEAPONS, getWeapon, type GameEvent } from '@tiletrigger/shared';
import { AudioSystem, ECHO_SHAPES, SOUNDS, echoImpulse, loudest, type PlayOptions, type SoundId } from '../src/audio/audio.ts';
import { FAR_CROWD, FAR_FROM, FAR_FULL, FAR_TAKES, FAR_TAKE_IDS, FarShots, WAITING, farGunFor, farGunOf, outsideSend } from '../src/audio/farShots.ts';
import { SPEED_OF_SOUND } from '../src/audio/explosionLayers.ts';
import { SessionAudio, weaponSoundIds } from '../src/game/sessionAudio.ts';
import lock from '../../../content/sonniss.lock.json';

const FIREARM = /^fire\.(pistol|smg|rifle|heavy|sniper|shotgun|revolver)(\.|$)/;
const isFar = (id: string) => FAR_TAKE_IDS.includes(id as SoundId);

/** FarShots over a recorder: what it plays and when it is heard (ms). */
function recorder(o: { room?: 'small' | 'large' | null; outside?: 'open' | 'street' | 'hills'; loaded?: boolean } = {}) {
  const played: { id: string; at: number; opts: PlayOptions }[] = [];
  let now = 0;
  const audio = {
    earAt: { x: 0, y: 0, z: 0 },
    voiceCount: 0,
    loudness: (id: string) => (isFar(id) ? (o.loaded === false ? 0 : 0.1) : 0.2),
    play: (id: string, opts: PlayOptions) => played.push({ id, at: now + (opts.delay ?? 0) * 1000, opts: { ...opts, at: { ...opts.at! } } }),
  };
  const far = new FarShots(audio as unknown as AudioSystem, () => o.room ?? null, () => o.outside ?? 'open');
  const rifle = getWeapon('core.rifle');
  const shot = (dist: number, by = 3, more: Partial<FarShots['next']> = {}) => {
    Object.assign(far.next, { id: 'fire.rifle.ak74', far: farGunFor(rifle, 'fire.rifle.ak74'), x: dist, y: 0, z: 0, gain: 1, rate: 1, muffle: false, reach: 1, by, caption: 'fire.shot', after: 0 }, more);
    far.shot(now);
  };
  /** Frames of `ms` until `to`. */
  const run = (to: number, ms = 1000 / 60) => {
    while (now < to) {
      now += ms;
      far.tick(now);
    }
  };
  return { far, audio, played, shot, run, at: (t: number) => (now = t) };
}

describe('a gun heard from afar: which recordings', () => {
  it('every firearm takes a far recording of its family; beams, launchers and suppressed guns keep their own', () => {
    for (const def of Object.values(CORE_WEAPONS)) {
      const sound = def.view.sound ?? `fire.${def.id.slice(5)}`;
      const gun = farGunOf(sound, def);
      if (FIREARM.test(sound) && !sound.endsWith('.suppressed')) {
        expect(gun, def.id).not.toBeNull();
        expect(FAR_TAKES[gun!.family].length, def.id).toBeGreaterThan(1);
      } else expect(gun, def.id).toBeNull();
    }
    const of = (id: string) => farGunOf(CORE_WEAPONS[id]!.view.sound ?? `fire.${id.slice(5)}`, CORE_WEAPONS[id]);
    expect(of('core.smg')?.family).toBe('light');
    expect(of('core.rifle')?.family).toBe('rifle');
    expect(of('core.lmg')?.family).toBe('rifle');
    expect(of('core.shotgun')?.family).toBe('heavy');
    // The heaviest round is the lowest.
    expect(of('core.anti_materiel')!.rate).toBeLessThan(of('core.sniper')!.rate);
    expect(of('core.siege_culverin')!.rate).toBeLessThan(of('core.revolver')!.rate);
    expect(farGunOf('fire.laser')).toBeNull();
    expect(farGunOf('fire.rifle.suppressed')).toBeNull();
    // A second trigger's own barrel, by its recording alone.
    expect(farGunOf('fire.shotgun.b')?.family).toBe('heavy');
  });

  it('they are far-ranging recordings with a long ring, loaded with the weapons', () => {
    const wanted = weaponSoundIds();
    for (const id of FAR_TAKE_IDS) {
      expect(SOUNDS[id]!.range, id).toBe('far');
      expect(wanted.has(id), id).toBe(true);
      expect(lock.files.find((f) => f.file === `sounds/${id}_0.ogg`)!.duration, id).toBeGreaterThan(0.6);
    }
  });
});

describe('a gun heard from afar: when and how', () => {
  it('its sound comes at 343 m a second, to the millisecond, at any frame rate', () => {
    for (const frame of [1000 / 144, 1000 / 60, 1000 / 20, 180]) {
      const { far, played, shot, run, at } = recorder();
      at(1000 - frame);
      far.tick(1000 - frame);
      at(1000);
      far.tick(1000);
      for (const d of [5, 60, 171.5, 240]) shot(d);
      run(2500, frame);
      expect([...new Set(played.map((p) => Math.round(p.at - 1000)))].sort((a, b) => a - b), `${frame} ms`).toEqual([5, 60, 171.5, 240].map((d) => Math.round((d / SPEED_OF_SOUND) * 1000)));
    }
  });

  it('a near gun is heard at once, with nothing kept waiting', () => {
    const { far, played, shot } = recorder();
    shot(15);
    expect(played.map((p) => p.id)).toEqual(['fire.rifle.ak74']);
    expect(played[0]!.opts.delay).toBeCloseTo(15 / SPEED_OF_SOUND, 6);
    expect(far.waiting).toBe(0);
  });

  it('its pump follows its report by as long as it does near by', () => {
    const { played, shot, run } = recorder();
    shot(171.5);
    shot(171.5, 3, { id: 'fire.shotgun.pump', far: null, caption: 'fire.cycle', after: 0.4 });
    run(1500);
    const pump = played.find((p) => p.id === 'fire.shotgun.pump')!;
    expect(pump.at - played[0]!.at).toBeCloseTo(400, 0);
  });

  it(`its own recording to ${FAR_FROM} m, the far one from ${FAR_FULL} m, both between them at one loudness, one caption a shot`, () => {
    const { played, shot, run } = recorder();
    const at = (d: number) => {
      played.length = 0;
      shot(d);
      run(played.length ? 0 : 1e4);
      const p = played.splice(0);
      expect(p.filter((x) => x.opts.caption === 'fire.shot').length, `${d} m`).toBe(1);
      return p;
    };
    expect(at(FAR_FROM).map((p) => isFar(p.id))).toEqual([false]);
    const mid = recorder();
    mid.shot((FAR_FROM + FAR_FULL) / 2);
    mid.run(1000);
    expect(mid.played.map((p) => isFar(p.id))).toEqual([false, true]);
    // (The far recording is twice too quiet beside the gun's own in this mixer: it is made as loud.)
    const [own, away] = mid.played;
    expect(own!.opts.gain! ** 2 + (away!.opts.gain! / 2) ** 2).toBeCloseTo(1, 6);
    expect(mid.played.filter((p) => p.opts.caption === 'fire.shot')).toHaveLength(1);
    const off = recorder();
    off.shot(FAR_FULL + 40);
    off.run(1000);
    expect(off.played.map((p) => isFar(p.id))).toEqual([true]);
    expect(off.played[0]!.opts).toMatchObject({ gain: 2, caption: 'fire.shot', ring: true, chain: 3 });
  });

  it('no far recording twice running from one kind of gun', () => {
    const { played, shot, run } = recorder();
    for (let i = 0; i < 40; i++) shot(150);
    run(1000);
    expect(played).toHaveLength(40);
    for (let i = 1; i < played.length; i++) expect(played[i]!.id).not.toBe(played[i - 1]!.id);
  });

  it('a suppressed gun stays its muffled self, and before the far recordings are in a gun keeps its own, whole', () => {
    const a = recorder();
    a.shot(100, 3, { muffle: true, reach: 0.45 });
    a.run(1000);
    expect(a.played.map((p) => p.id)).toEqual(['fire.rifle.ak74']);
    expect(a.played[0]!.opts).toMatchObject({ gain: 1, muffle: true, reach: 0.45 });
    const b = recorder({ loaded: false });
    b.shot(100);
    b.run(1000);
    expect(b.played.map((p) => p.id)).toEqual(['fire.rifle.ak74']);
    expect(b.played[0]!.opts.gain).toBe(1);
  });

  it('in a crowd a shot between near and far plays one recording, not two', () => {
    const { audio, played, shot, run } = recorder();
    audio.voiceCount = FAR_CROWD + 1;
    shot(FAR_FROM + 8);
    shot(FAR_FULL - 8);
    run(1000);
    expect(played.map((p) => isFar(p.id))).toEqual([false, true]);
  });

  it('what stands round it: a slap in the street and a roll in the hills grow with the distance, open ground adds nothing, a building muffles it', () => {
    const play = (dist: number, o: Parameters<typeof recorder>[0]) => {
      const r = recorder(o);
      r.shot(dist);
      r.run(1000);
      return r.played[0]!.opts;
    };
    expect(play(120, { outside: 'open' }).echo).toBe(0);
    for (const where of ['street', 'hills'] as const) {
      expect(play(120, { outside: where })).toMatchObject({ room: where, echo: outsideSend(where, 120) });
      expect(outsideSend(where, 150)).toBeGreaterThan(outsideSend(where, 40));
      expect(outsideSend(where, 40)).toBeGreaterThan(outsideSend(where, 5));
      // Never louder in the echo than a hall's.
      expect(outsideSend(where, 1000)).toBeLessThanOrEqual(0.075);
    }
    // Indoors near by the room's own echo says (roomEcho.ts); across the map the walls take its top end.
    expect(play(30, { room: 'small' }).echo).toBeUndefined();
    const hall = play(120, { room: 'large' });
    expect(hall).toMatchObject({ room: 'large', echo: 0.075 });
    expect(hall.lowpass).toBeLessThan(play(120, { outside: 'open' }).lowpass! / 2);
  });

  it('what is on its way: the farthest gives way when it is full, an old one is dropped, a new match forgets them', () => {
    const { far, played, shot, run, at } = recorder();
    for (let i = 0; i < WAITING; i++) shot(100 + i / 10, i);
    expect(far.waiting).toBe(WAITING);
    // One farther than all of them isn't taken; a nearer one takes the farthest's place.
    shot(230, 900);
    shot(60, 901);
    expect(far.waiting).toBe(WAITING);
    run(1500);
    const by = new Set(played.map((p) => p.opts.by));
    expect(by.has(900)).toBe(false);
    expect(by.has(901)).toBe(true);
    expect(by.has(WAITING - 1)).toBe(false);
    expect(by.has(0)).toBe(true);
    expect(far.waiting).toBe(0);
    // The tab was hidden meanwhile.
    played.length = 0;
    shot(171.5);
    at(1e4);
    far.tick(1e4);
    expect(played).toEqual([]);
    expect(far.waiting).toBe(0);
    shot(171.5);
    far.clear();
    run(2e4, 100);
    expect(played).toEqual([]);
  });
});

/** The real mixer over a Web Audio stand-in with a clock: sources end when they do. */
function mixer() {
  let clock = 0;
  let made = 0;
  const sources: { ends: number; started: number; onended: (() => void) | null }[] = [];
  const param = (value = 1) => ({ value, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} });
  const node = () => (made++, { gain: param(), frequency: param(0), playbackRate: param(), pan: param(0), type: '', connect: (to: unknown) => to, disconnect() {} });
  const ctx = {
    state: 'running',
    get currentTime() {
      return clock;
    },
    createGain: node,
    createBiquadFilter: node,
    createStereoPanner: node,
    createBuffer: () => ({ duration: 0.1, copyToChannel() {} }),
    createBufferSource: () => {
      const s = {
        ...node(),
        buffer: null as { duration: number } | null,
        onended: null as (() => void) | null,
        ends: Infinity,
        started: 0,
        start(at: number) {
          s.started = at;
          s.ends = at + s.buffer!.duration;
          sources.push(s);
        },
        stop(at = clock) {
          s.ends = Math.min(s.ends, at);
        },
      };
      return s;
    },
  };
  (globalThis as { PannerNode?: unknown }).PannerNode = function PannerNode() {
    return node();
  };
  const sys = new AudioSystem();
  const raw = sys as unknown as { ctx: unknown; master: unknown; buffers: Map<string, unknown[]> };
  raw.ctx = ctx;
  raw.master = node();
  // Every recording a gun may play, at its real length, as loud as each other.
  const rate = 100;
  for (const f of lock.files) {
    const m = /^sounds\/(fire\..+)_(\d+)\.ogg$/.exec(f.file);
    if (!m) continue;
    const samples = new Float32Array(Math.ceil(f.duration * rate)).fill(0.5);
    const list = raw.buffers.get(m[1]!) ?? [];
    list.push({ duration: f.duration, sampleRate: rate, getChannelData: () => samples });
    raw.buffers.set(m[1]!, list);
  }
  const advance = (to: number) => {
    clock = to;
    for (let i = sources.length - 1; i >= 0; i--) if (sources[i]!.ends <= clock) sources.splice(i, 1)[0]!.onended?.();
  };
  return { sys, sources, advance, made: () => made };
}

const shotAt = (s: number, x: number, w = 'core.rifle') => ({ e: 'shot', s, w, from: [x, 1.6, 0], to: [[x, 1.6, 400]], hit: [null], z: [0] }) as unknown as GameEvent;

describe('a gun heard from afar: the mixer', () => {
  afterEach(() => void delete (globalThis as { PannerNode?: unknown }).PannerNode);

  /** `seconds` of rifles at `dists`, triggers held: through SessionAudio, or (`plain`) each as its own recording at once, as it was. The most voices in use, and the share of each one's shots that is heard. */
  const battle = (dists: number[], seconds: number, plain = false) => {
    const m = mixer();
    const heard = dists.map(() => ({ shots: 0, on: 0 }));
    const play = m.sys.play.bind(m.sys);
    m.sys.play = (id, o) => {
      const before = m.sys.stats.played;
      play(id, o);
      if (o?.caption !== 'fire.shot') return;
      const h = heard[o.by! - 1]!;
      h.shots++;
      if (m.sys.stats.played > before) h.on++;
    };
    const sfx = new SessionAudio(m.sys, () => 0);
    let most = 0;
    const interval = getWeapon('core.rifle').fireIntervalTicks;
    for (let tick = 0; tick < seconds * 60; tick++) {
      const now = (tick / 60) * 1000;
      m.advance(now / 1000);
      dists.forEach((x, i) => {
        if ((tick + i) % interval) return;
        if (plain) m.sys.play('fire.rifle.ak74', { at: { x, y: 1.6, z: 0 }, by: i + 1, caption: 'fire.shot' });
        else sfx.event(shotAt(i + 1, x), () => [], now);
      });
      sfx.tick(now);
      if (tick > 90) most = Math.max(most, m.sys.voiceCount);
    }
    return { most, share: heard.map((h) => h.on / h.shots) };
  };
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

  it('a far shooter with the trigger held holds a few voices, not one a shot, and every shot is heard', () => {
    // (The recording rings 0.9 s and the gun fires every 0.1 s: ten voices, but for the hand-over.)
    const { most, share } = battle([150], 4);
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(4);
    expect(share).toEqual([1]);
  });

  it('twenty of them stay inside the voice limits, the nearest are heard whole, and more of all than before', () => {
    const dists = Array.from({ length: 20 }, (_, i) => 90 + i * 7);
    const { most, share } = battle(dists, 4);
    expect(most).toBeLessThanOrEqual(40);
    expect(Math.min(...share.slice(0, 4))).toBeGreaterThan(0.95);
    expect(mean(share)).toBeGreaterThan(1.5 * mean(battle(dists, 4, true).share));
  });

  it('a shot on its way silences nobody before it is heard, and nobody at all if they have rung out by then', () => {
    const six = () => {
      const m = mixer();
      const rifle = (x: number, delay = 0) => m.sys.play('fire.rifle.ak74', { at: { x, y: 0, z: 0 }, delay });
      for (let i = 0; i < 6; i++) rifle(20 + i);
      return { ...m, rifle, ends: m.sources.map((s) => s.ends), all: [...m.sources] };
    };
    // A nearer seventh, heard in 40 ms: the farthest gives way to it, at that moment.
    const a = six();
    a.advance(0.1);
    a.rifle(5, 0.04);
    expect(a.all[5]!.ends).toBeGreaterThanOrEqual(0.14);
    expect(a.all[5]!.ends).toBeLessThan(0.17);
    expect(a.all.slice(0, 5).map((s) => s.ends)).toEqual(a.ends.slice(0, 5));
    // All six are out by the time it is heard (0.45 s): nobody is cut.
    const b = six();
    b.advance(0.42);
    b.rifle(5, 0.06);
    expect(b.all.map((s) => s.ends)).toEqual(b.ends);
    expect(b.sys.stats).toMatchObject({ played: 7, dropped: 0 });
  });

  it('a sound that gives way to nearer ones makes nothing', () => {
    const { sys, made } = mixer();
    for (let i = 0; i < 6; i++) sys.play('fire.rifle.ak74', { at: { x: 10 + i, y: 0, z: 0 } });
    expect(sys.stats).toMatchObject({ played: 6, dropped: 0 });
    const before = made();
    sys.play('fire.rifle.ak74', { at: { x: 90, y: 0, z: 0 } });
    expect(sys.stats).toMatchObject({ played: 6, dropped: 1 });
    expect(made()).toBe(before);
    expect(sys.voiceCount).toBe(6);
  });

  it('how loud a sound is: its loudest 50 ms times its gain, not its peak or its tail', () => {
    const rate = 1000;
    const a = new Float32Array(1000);
    a.fill(0.5, 100, 160);
    expect(loudest(a, rate)).toBeCloseTo(0.5, 6);
    const click = new Float32Array(1000);
    click[10] = 1;
    expect(loudest(click, rate)).toBeLessThan(0.2);
    const { sys } = mixer();
    expect(sys.loudness('fire.rifle.7')).toBeCloseTo(0.5 * SOUNDS['fire.rifle.7']!.gain!, 6);
    expect(sys.loudness('explosion')).toBe(0);
  });
});

describe('the echoes outside', () => {
  const RATE = 48000;
  const energy = (ch: Float32Array, from = 0, to = ch.length) => ch.subarray(from, to).reduce((s, v) => s + v * v, 0);

  it('as much energy as the small room\'s, the same every time', () => {
    const small = energy(echoImpulse(RATE)[0]);
    for (const place of ['street', 'hills'] as const) {
      const ir = echoImpulse(RATE, undefined, place);
      expect(energy(ir[0]) / small, place).toBeCloseTo(1, 3);
      expect(ir[0].length).toBe(Math.round(RATE * ECHO_SHAPES[place].seconds));
      expect(echoImpulse(RATE, undefined, place)[1]).toEqual(ir[1]);
    }
  });

  it('the street slaps back within a tenth of a second and is over in one; the hills answer later, longer and duller', () => {
    const ms = (n: number) => Math.round((n / 1000) * RATE);
    const [street] = echoImpulse(RATE, undefined, 'street');
    const [hills] = echoImpulse(RATE, undefined, 'hills');
    const share = (ch: Float32Array, from: number, to: number) => energy(ch, ms(from), ms(to)) / energy(ch);
    expect(share(street, 0, 88)).toBeLessThan(0.1);
    expect(share(street, 88, 260)).toBeGreaterThan(0.6);
    expect(share(hills, 0, 250)).toBeLessThan(0.1);
    expect(share(hills, 250, 1700)).toBeGreaterThan(0.7);
    // Dull: the difference from sample to sample is small beside the samples.
    const top = (ch: Float32Array) => {
      let d = 0;
      for (let i = 1; i < ch.length; i++) d += (ch[i]! - ch[i - 1]!) ** 2;
      return d / energy(ch);
    };
    expect(top(hills)).toBeLessThan(top(street) / 2);
  });
});
