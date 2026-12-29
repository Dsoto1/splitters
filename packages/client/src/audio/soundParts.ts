/**
 * The parts a sound in the world is heard through (its volume, the air's filter, its place in space, its share of the
 * echo), used again by the next one. The browser took longer over making them than over all else about a sound, and a
 * fight of 64 starts about four sounds a picture. Only the player itself (AudioBufferSourceNode) is new every time: it
 * plays once.
 *
 * Nobody may hear the difference: parts used again sound to the sample like new ones (e2e/soundParts.mjs renders both).
 * So nothing is used again before its sound's end was reported and its last echo in the filter is out (REST), every fade
 * is taken off, and the place is made to forget where the last sound was: left alone it glides over from there, 50 ms long.
 */

/** Seconds a sound's parts lie by after its end was reported (the filter's and the place's own tails are a few hundredths). */
export const REST = 0.25;
/** Most sets kept: as many as sounds may play at once (audio.ts MAX_VOICES). */
export const KEPT = 40;

export interface PartsSet {
  gain: GainNode;
  air: BiquadFilterNode;
  place: PannerNode;
  /** Its share of the echo, made when one is first asked for. */
  send: GainNode | null;
  /** When it may be used again, on the audio clock. */
  free: number;
  /** The store's round it was made in (clear). */
  round: number;
}

export interface Placed {
  gain: number;
  lowpass: number;
  ref: number;
  rolloff: number;
  max: number;
  x: number;
  y: number;
  z: number;
}

/**
 * Where it is proven: browsers on Chrome's engine (the only ones that know `userAgentData`). In others a reused place
 * may forget its last sound differently, so they make every part new, as before.
 */
export function partsProven(): boolean {
  return typeof navigator !== 'undefined' && 'userAgentData' in navigator;
}

export class SoundParts {
  /** Lying by, the longest first. */
  private readonly idle: PartsSet[] = [];
  private round = 0;
  /** Sets made and used again (tests, measures). */
  readonly stats = { made: 0, again: 0 };

  /** How many lie by. */
  get size(): number {
    return this.idle.length;
  }

  /** A volume, a filter and a place, joined in that order, for a sound at `p` (Web Audio's own axes); not joined to anything after. */
  take(ctx: BaseAudioContext, p: Placed): PartsSet {
    const s = this.idle[0];
    if (s && s.free <= ctx.currentTime) {
      this.idle.shift();
      this.stats.again++;
      this.loosen(s);
      s.gain.gain.cancelScheduledValues(0);
      s.gain.gain.value = p.gain;
      s.air.frequency.value = p.lowpass;
      const n = s.place;
      // The other model and back: the browser makes the place's inside anew, and it starts where it is told.
      n.panningModel = 'equalpower';
      n.panningModel = 'HRTF';
      if (n.refDistance !== p.ref) n.refDistance = p.ref;
      if (n.rolloffFactor !== p.rolloff) n.rolloffFactor = p.rolloff;
      if (n.maxDistance !== p.max) n.maxDistance = p.max;
      n.positionX.cancelScheduledValues(0);
      n.positionY.cancelScheduledValues(0);
      n.positionZ.cancelScheduledValues(0);
      n.positionX.value = p.x;
      n.positionY.value = p.y;
      n.positionZ.value = p.z;
      return s;
    }
    this.stats.made++;
    const gain = ctx.createGain();
    gain.gain.value = p.gain;
    const air = ctx.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = p.lowpass;
    const place = new PannerNode(ctx, {
      panningModel: 'HRTF',
      distanceModel: 'inverse',
      refDistance: p.ref,
      rolloffFactor: p.rolloff,
      maxDistance: p.max,
      positionX: p.x,
      positionY: p.y,
      positionZ: p.z,
    });
    gain.connect(air);
    air.connect(place);
    return { gain, air, place, send: null, free: 0, round: this.round };
  }

  /** The end of a set's sound was reported: it lies by, or goes for good (the store full or emptied since). */
  give(s: PartsSet, now: number): void {
    if (s.round !== this.round || this.idle.length >= KEPT) return this.loosen(s);
    s.free = now + REST;
    this.idle.push(s);
  }

  /** Leaving a match: nothing is kept, and what still sounds goes for good when it ends. */
  clear(): void {
    this.round++;
    for (const s of this.idle.splice(0)) this.loosen(s);
  }

  private loosen(s: PartsSet): void {
    s.place.disconnect();
    s.send?.disconnect();
  }
}
