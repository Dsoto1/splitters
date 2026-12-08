import { o as ownerAudio } from "./owner-audio-BaYGYewW.js";
import { v as versioned } from "./index-ooCRoUEi.js";
import "./babylon-ovio-Tqh.js";
import "./vendor-BdnktCrm.js";
const MUSIC_BASE = `${"/"}music/`;
const MUSIC_TRACKS = {
  menu: [...ownerAudio.music.menu, ...ownerAudio.music.mapmaker].map((t) => t.id),
  mapmaker: ownerAudio.music.mapmaker.map((t) => t.id)
};
const CROSSFADE = 3;
const MATCH_FADE = 1.2;
class ShuffleDeck {
  constructor(items, rng = Math.random) {
    this.items = items;
    this.rng = rng;
  }
  items;
  rng;
  order = [];
  last;
  next() {
    if (!this.items.length) return void 0;
    if (!this.order.length) {
      const deck = [...this.items];
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      if (deck.length > 1 && deck[0] === this.last) [deck[0], deck[1]] = [deck[1], deck[0]];
      this.order = deck;
    }
    this.last = this.order.shift();
    return this.last;
  }
}
class MusicPlayer {
  constructor(audio, rng = Math.random) {
    this.audio = audio;
    this.decks = { menu: new ShuffleDeck(MUSIC_TRACKS.menu, rng), mapmaker: new ShuffleDeck(MUSIC_TRACKS.mapmaker, rng) };
    audio.onUnlock(() => this.refresh());
    audio.onMusicVolume(() => this.refresh());
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => this.visibility());
  }
  audio;
  scene = null;
  decks;
  playing = [];
  timer = 0;
  /** Tracks started, for tests (`__music`). */
  stats = { started: 0, track: "" };
  /** Where the app is: a scene's music, or none (a match). */
  setScene(scene) {
    if (scene === this.scene) return;
    this.scene = scene;
    this.refresh();
  }
  /** At 0 % (the slider's Off) it stops, and fetches nothing; moved up from 0 it starts. */
  get wanted() {
    return this.audio.getMusicVolume() > 0 ? this.scene : null;
  }
  refresh() {
    const want = this.wanted;
    const current = this.playing.find((p) => !p.leaving);
    if (current && current.scene === want) return;
    if (current) this.fadeOut(current, want ? CROSSFADE : MATCH_FADE);
    if (want) this.start(want);
    this.tick();
  }
  start(scene) {
    const out = this.audio.musicOut;
    const id = out && this.decks[scene].next();
    if (!out || !id || typeof document !== "undefined" && document.hidden) return;
    const el = new Audio();
    el.crossOrigin = "anonymous";
    el.preload = "auto";
    el.src = versioned(`${MUSIC_BASE}${id}.ogg`);
    const src = out.ctx.createMediaElementSource(el);
    const gain = out.ctx.createGain();
    const t = out.ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + CROSSFADE);
    src.connect(gain);
    gain.connect(out.bus);
    const p = { scene, id, el, src, gain, leaving: false };
    el.addEventListener("error", () => this.drop(p));
    el.addEventListener("ended", () => {
      this.drop(p);
      if (!this.playing.some((q) => !q.leaving)) this.refresh();
    });
    this.playing.push(p);
    this.stats.started++;
    this.stats.track = id;
    void el.play().catch(() => void 0);
  }
  fadeOut(p, secs) {
    const out = this.audio.musicOut;
    p.leaving = true;
    if (!out) return this.drop(p);
    const t = out.ctx.currentTime;
    p.gain.gain.cancelScheduledValues(t);
    p.gain.gain.setValueAtTime(p.gain.gain.value, t);
    p.gain.gain.linearRampToValueAtTime(0, t + secs);
    setTimeout(() => this.drop(p), secs * 1e3 + 100);
  }
  drop(p) {
    const i = this.playing.indexOf(p);
    if (i < 0) return;
    this.playing.splice(i, 1);
    p.el.pause();
    p.el.removeAttribute("src");
    p.el.load();
    p.src.disconnect();
    p.gain.disconnect();
  }
  /** Twice a second while music plays: crossfade into the next track as this one nears its end. */
  tick() {
    clearTimeout(this.timer);
    if (!this.playing.length) return;
    const current = this.playing.find((p) => !p.leaving);
    if (current && Number.isFinite(current.el.duration) && current.el.duration - current.el.currentTime <= CROSSFADE && !current.el.paused) {
      this.fadeOut(current, CROSSFADE);
      this.start(current.scene);
    }
    this.timer = window.setTimeout(() => this.tick(), 500);
  }
  visibility() {
    if (document.hidden) {
      for (const p of this.playing) p.el.pause();
      return;
    }
    const live = this.playing.filter((p) => !p.leaving);
    for (const p of live) void p.el.play().catch(() => void 0);
    if (!live.length) this.refresh();
    else this.tick();
  }
  /** For tests: what plays now. */
  debug() {
    return { scene: this.scene, tracks: this.playing.filter((p) => !p.leaving).map((p) => p.id), started: this.stats.started };
  }
}
export {
  CROSSFADE,
  MATCH_FADE,
  MUSIC_BASE,
  MUSIC_TRACKS,
  MusicPlayer,
  ShuffleDeck
};
