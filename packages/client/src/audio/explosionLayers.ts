import layerFile from '../../../../content/explosion-layers.json';

/**
 * Layered explosions (docs/AUDIO.md "Layered explosions"; QUEUE "Layered explosions", owner 2026-11-29): one blast is
 * up to four recordings at once, each picked at random from its layer's list (content/explosion-layers.json, sorted
 * by tools/content/explosion-layers.mjs from measures, never by ear; the owner moves ids between lists):
 * - **crack**, the near snap: brightest for small blasts, gone by NEAR_GONE m;
 * - **body**, the boom itself (a weapon's Explosion pick in the Weapon Manager takes its place): lower in pitch and
 *   louder the bigger the blast;
 * - **rumble**, the far layer: delayed by the distance at SPEED_OF_SOUND, low-passed the farther it is, louder far
 *   off and for big blasts; under a roof it is quieter and the crack and body ring in the room echo instead;
 * - **debris**, rubble after a big blast (size DEBRIS_FROM or a vehicle).
 * Size comes from the blast's radius (a grenade's pop at ~2 m, a rocket at ~4.5, an airstrike bomb at 4.5, the
 * biggest at 9), a vehicle going up being the biggest. The plan reuses its own objects: nothing is allocated per blast
 * here (the audio graph's nodes are Web Audio's own).
 */

export type ExplosionLayer = 'crack' | 'body' | 'rumble' | 'debris';
export const EXPLOSION_LAYERS: readonly ExplosionLayer[] = ['crack', 'body', 'rumble', 'debris'];

export interface LayerTable {
  layers: Partial<Record<ExplosionLayer | 'unused', string[]>>;
  trim?: Record<string, number>;
  skip?: Record<string, number>;
}

/** Metres a second. */
export const SPEED_OF_SOUND = 343;
/** The crack is whole up to NEAR_FULL m and gone by NEAR_GONE m. */
export const NEAR_FULL = 10;
export const NEAR_GONE = 50;
/** A blast this big (0-1) or a vehicle drops debris. */
export const DEBRIS_FROM = 0.55;
/** Radius (m) of the smallest and the biggest blast. */
const SMALL_R = 1.5;
const BIG_R = 7;
/** Blasts started within BURST_MS of each other past BURST_FULL in a row play their body only (an airstrike's five bombs keep voices for the rest). */
const BURST_MS = 150;
const BURST_FULL = 3;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** How big a blast sounds, 0 (a pop) to 1 (an airstrike bomb, a vehicle). */
export function blastSize(radius: number, vehicle = false): number {
  if (vehicle) return 1;
  return clamp01((radius - SMALL_R) / (BIG_R - SMALL_R));
}

/** Picks from a list at random, never the same one twice running (when the list has two or more). */
export class NoRepeat {
  private last = -1;
  constructor(
    readonly ids: readonly string[],
    private readonly random: () => number = Math.random,
  ) {}

  pick(): string | null {
    const n = this.ids.length;
    if (!n) return null;
    if (n === 1) return this.ids[0]!;
    let i = Math.floor(this.random() * (this.last < 0 ? n : n - 1));
    if (this.last >= 0 && i >= this.last) i++;
    this.last = Math.min(n - 1, i);
    return this.ids[this.last]!;
  }
}

/** One recording of a blast: what to play and how (AudioSystem.play's options). */
export interface LayerVoice {
  layer: ExplosionLayer;
  id: string;
  gain: number;
  rate: number;
  /** Seconds from now. */
  delay: number;
  /** Hz; 20000: none beyond the distance's own. */
  lowpass: number;
  /** Seconds into the take. */
  offset: number;
  /** The room echo's share (0: outdoors). */
  echo: number;
}

export interface Blast {
  radius: number;
  /** Metres from the listener. */
  dist: number;
  /** Under a roof or the floor above (the weather's roof test, from the blast). */
  indoors: boolean;
  vehicle?: boolean;
  /** The weapon's own Explosion pick (the Weapon Manager): it is the body. */
  override?: string | null;
  /** ms (performance.now): for the burst rule. */
  now: number;
}

const dbToGain = (db: number) => Math.pow(10, db / 20);

export class ExplosionVoice {
  private readonly pickers: Record<ExplosionLayer, NoRepeat>;
  private readonly trim: Record<string, number>;
  private readonly skip: Record<string, number>;
  private readonly slots: LayerVoice[] = EXPLOSION_LAYERS.map((layer) => ({ layer, id: '', gain: 0, rate: 1, delay: 0, lowpass: 20000, offset: 0, echo: 0 }));
  private readonly out: LayerVoice[] = [];
  private burstAt = -Infinity;
  private burstCount = 0;

  constructor(table: LayerTable = layerFile as LayerTable, random: () => number = Math.random) {
    this.pickers = {
      crack: new NoRepeat(table.layers.crack ?? [], random),
      body: new NoRepeat(table.layers.body ?? [], random),
      rumble: new NoRepeat(table.layers.rumble ?? [], random),
      debris: new NoRepeat(table.layers.debris ?? [], random),
    };
    this.trim = table.trim ?? {};
    this.skip = table.skip ?? {};
  }

  /** Every recording a layer may play (to load them with the game's sounds). */
  get ids(): string[] {
    return EXPLOSION_LAYERS.flatMap((l) => this.pickers[l].ids);
  }

  private put(layer: ExplosionLayer, id: string | null, gain: number, rate: number, delay: number, lowpass: number, echo: number, own = false): void {
    if (!id || gain <= 0.02) return;
    const v = this.slots[EXPLOSION_LAYERS.indexOf(layer)]!;
    v.id = id;
    v.gain = gain * (own ? 1 : dbToGain(this.trim[id] ?? 0));
    v.rate = rate;
    v.delay = delay;
    v.lowpass = lowpass;
    v.offset = own ? 0 : (this.skip[id] ?? 0);
    v.echo = echo;
    this.out.push(v);
  }

  /** The recordings one blast plays. The list and its entries are reused: read them before the next call. */
  plan(b: Blast): readonly LayerVoice[] {
    this.out.length = 0;
    const s = blastSize(b.radius, b.vehicle);
    const d = Math.max(0, b.dist);
    if (b.now - this.burstAt < BURST_MS) this.burstCount++;
    else this.burstCount = 1;
    this.burstAt = b.now;
    const full = this.burstCount <= BURST_FULL;
    const echo = b.indoors ? 0.3 + 0.3 * s : 0;
    const near = 1 - clamp01((d - NEAR_FULL) / (NEAR_GONE - NEAR_FULL));
    const far = clamp01((d - NEAR_FULL) / 90);

    const own = !!b.override;
    const body = own ? b.override! : this.pickers.body.pick();
    this.put('body', body, (0.6 + 0.4 * s) * (1 - 0.4 * far), own ? 1 : 1.12 - 0.27 * s, 0, 20000, echo, own);
    if (!full) return this.out;
    this.put('crack', this.pickers.crack.pick(), (0.35 + 0.35 * (1 - s)) * near, 1.12 - 0.2 * s, 0, 20000, echo);
    const rumble = (0.2 + 0.8 * s) * (0.35 + 0.65 * far) * (b.indoors ? 0.5 : 1);
    this.put('rumble', this.pickers.rumble.pick(), rumble, 1 - 0.15 * s, d / SPEED_OF_SOUND, Math.max(220, 3000 / (1 + d / 40)), 0);
    if (s >= DEBRIS_FROM || b.vehicle) this.put('debris', this.pickers.debris.pick(), 0.5 + 0.4 * s, 1, 0.2 + 0.25 * s + d / SPEED_OF_SOUND, 20000, echo * 0.5);
    return this.out;
  }
}
