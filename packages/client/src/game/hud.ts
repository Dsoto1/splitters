import { isPerson, ownName } from './person.ts';
import { WHEEL_CATEGORIES, WHEEL_CATEGORY_LABELS, type WheelCategory, wheelCategoryOf } from './wheelCategories.ts';
import { teamTotals } from './teamTotals.ts';
import { BREATH_SECONDS, CLASS_DEFS, CLASS_IDS, CORE_WEAPONS, EXTRA_POWERUPS, NPC_ID_BASE, TICK_RATE, TURNED_CLAWS, TURNED_SIDES, turnedOn, powerupSeconds, type MatchRules, type PowerTicks, lookBranch, nameWithoutRank, shownRank, weaponByCode, type ShownRank, type Faction, type InsigniaId, type MatchAward, type MatchPhase, type RosterEntry, type ScoreEntry, type ServerStats } from '@tiletrigger/shared';
import { slotColor } from './view.ts';
import { PARTY_COLOR, ffaPartyMate } from './ffaParty.ts';
import { type PlantHint, plantHintText } from './plantHint.ts';
import { applyCrosshair, applyHitmarker, ARMOR_BREAK_MS } from './crosshair.ts';
import type { GameEvent } from '@tiletrigger/shared';
import type { HitKind } from './hitKind.ts';
import { HitMarks } from './hitMarks.ts';
import { weaponIcon } from '../frontend/weaponIcons.ts';
import { powerupLine } from './powerupLook.ts';
import { Minimap } from './minimap.ts';
import { EmpOut } from './empOut.ts';
import { OVERLAY_EVERY_MS } from './perfOverlay.ts';
import { perfOn } from './perfSwitches.ts';
import { opacityText, setHidden, setStyle, setText, setTitle } from './domWrites.ts';
import { ScoreBoard, killsColumn, type BoardData, type BoardRow } from './scoreBoard.ts';
import type { EndReason } from './careerTally.ts';
import { readSquads, squadGroups, squadHonours, type SquadHonours } from './squadBoard.ts';
import { HEAVY_LOOK, HURT_LOOKS, HeavyFade, HurtFade, REWOUND_LOOK, paintVignette, rewoundLevel } from './hurtVignette.ts';
import { DIVE } from './dive.ts';
import { LOW_HEALTH_LOOK } from './lowHealth.ts';
import { NIGHT_CUE_LOOKS } from './nightSightCue.ts';

/** The hold ring's radius and length (viewBox units). */
const HOLD_RING_R = 26;
const HOLD_RING_LEN = 2 * Math.PI * HOLD_RING_R;
import { reduceFlashing } from './reduceFlashing.ts';
import { PAD_HINTS, hintKey, ownKey, touchHints } from './keyBindings.ts';
import { EYE_BOX, eyeBoxShade, stepScopeFade } from './scopeFeel.ts';
import { altHint, altWord } from './altHint.ts';
import { feedLines } from './feedLimit.ts';
import { insigniaSvg } from './insigniaSvg.ts';
import { stripHtml, type Strip, type StripSeat, type StripTeam } from './fourStrip.ts';
import { teamSymbolSvg, teamTag } from './teamSymbols.ts';
import { hudTeams, plateInk, type HudTeam } from './teamInk.ts';
import { emblemSvg } from './emblemSvg.ts';
import { RankBook } from './rankBook.ts';
import { ranksOn } from './ranksSetting.ts';
import { isTouchDevice } from '../touchDevice.ts';
import { loadingFadeMs, setLoadingCard, setLoadingDetail, setLoadingProgress, showLoadingScreen, type LoadingCard } from '../loadingScreen.ts';
import { awardTag, awardWho } from './awardWho.ts';
import { writeInPlace } from './writeInPlace.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** The root the next `new Hud()` looks its elements up in (Hud.within sets it for one construction). */
let nextRoot: ParentNode | null = null;

/** Green when healthy, amber when hurt, red when about to go. */
const hpColor = (pct: number) => (pct > 55 ? 'var(--success)' : pct > 25 ? '#f0b429' : 'var(--danger)');

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const HAZARD_DEATHS: Record<string, string> = {
  'core.trap_spikes': 'was impaled',
  'core.trap_flames': 'was burned',
  'core.trap_crusher': 'was crushed',
  'core.trap_mine': 'stepped on a mine',
  'core.trap_laser': 'was sliced by a laser',
  'core.trap_shock': 'was electrocuted',
  'core.barrel': 'was caught in a barrel blast',
  'core.fall': 'fell',
  'core.fallback': 'was left behind the line',
  'core.respawn': 'respawned',
  'core.lava': 'melted in lava',
  'core.acid': 'dissolved in acid',
  'core.drown': 'drowned',
  'core.wreck': 'went up with a vehicle',
  'core.roadkill': 'was run over',
};
/** What the banner says while you are down, by mode (the round modes and Breakthrough: modeHud.ts sets it). */
export const waitLabelOf = (rules: Pick<MatchRules, 'mode' | 'fall'>): string =>
  turnedOn(rules) ? 'Rising as one of them…' : rules.mode === 'core.zombies' || rules.mode === 'core.horde' ? 'Down: back at the next wave' : 'Respawning…';
/** Whole seconds as m:ss (how long somebody stood, on the board). */
const stood = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** In the modes of rounds. */
export const OUT_THIS_ROUND = 'Out until the next round';
/** The same for whoever came in during the round and has had no body yet. */
const JOINS_NEXT_ROUND = 'You join at the next round';

/** What follows the result's words: the tie-break that decided the match (round_end `why`: CTF after overtime), or that nobody won. */
const WIN_WHY: Record<EndReason, string> = { flag: ' on flag time', kills: ' on kills', draw: ': a draw' };

/** What the feed and the cards call claws, which strike with the knife's code. */
const CLAWS = 'core.claws';
/** Kill-feed labels for things that aren't weapons (no model to draw an icon from). */
const OTHER_LABELS: Record<string, string> = { 'core.overdrive': 'Overdrive', 'core.barrel': 'Barrel', 'core.wreck': '✹ Wreck', 'core.roadkill': 'Roadkill', 'core.punch': 'Punch', 'core.kick': 'Kick', [CLAWS]: 'Claws' };
export const weaponLabel = (id: string) => CORE_WEAPONS[id]?.displayName ?? OTHER_LABELS[id] ?? '✕';
/** How someone went down with nobody to blame (the death recap): "Fell", "Drowned", else the weapon's name (your own blast). */
export const deathCause = (id: string): string => {
  const h = HAZARD_DEATHS[id];
  return h ? `${h[0]!.toUpperCase()}${h.slice(1)}` : weaponLabel(id);
};

export class Hud {
  /** Where this HUD's elements are looked up: a seat's own box (`Hud.within`), or null for the page (one seat). */
  private readonly at: ParentNode | null = nextRoot;

  /** A HUD whose elements are inside `root`: there an element is found by its id, or by `data-hud="<id>"`. */
  static within(root: ParentNode): Hud {
    nextRoot = root === document ? null : root;
    try {
      return new Hud();
    } finally {
      nextRoot = null;
    }
  }

  private $<T extends HTMLElement>(id: string): T {
    // (A view's box is itself that seat's `hud`.)
    if (this.at && (this.at as Partial<Element>).id === id) return this.at as unknown as T;
    return (!this.at ? document.getElementById(id) : this.at.querySelector(`#${id}, [data-hud="${id}"]`)) as T;
  }

  private readonly root = this.$('hud');
  /** This HUD's box: the whole page, or a split screen view's part of it. */
  get box(): HTMLElement {
    return this.root;
  }
  /** Its size in CSS px. One player's is the window's, so no frame of theirs has to lay the page out to know it. */
  size(): { w: number; h: number } {
    if (!this.root.classList.contains('hud-split')) return { w: innerWidth, h: innerHeight };
    return { w: this.root.clientWidth || innerWidth, h: this.root.clientHeight || innerHeight };
  }
  /** An element of this HUD by id (a split screen view's HUD is a copy: ids repeat across them). */
  part<T extends HTMLElement>(id: string): T {
    return this.$<T>(id);
  }
  private readonly health = this.$('health');
  private readonly timer = this.$('timer');
  private readonly countdown = this.$('countdown');
  private readonly loading = this.$('loading-screen');
  private readonly countdownInfo = this.$('countdown-info');
  private goUntil = 0;
  private readonly modeLabel = this.$('mode-label');
  private readonly sbLeft = this.$('sb-left');
  private readonly sbRight = this.$('sb-right');
  private readonly healthBar = this.$('health-bar');
  private readonly armorBar = this.$('armor-bar');
  private readonly ammoReserve = this.$('ammo-reserve');
  private readonly portrait = this.$<HTMLImageElement>('hud-portrait');
  private readonly target = this.$('target');
  private targetTimer?: number;
  readonly minimap = new Minimap(this.$<HTMLCanvasElement>('minimap'));
  /** An enemy's EMP has this player's minimap, hit markers and ammo count (empOut.ts). */
  readonly emp = new EmpOut(this.root, () => this.$('ammo'), () => this.clearHit());
  /** Each frame, before the maps and the rounds are drawn: all three go, and come back, in one. */
  empFrame(now: number): void {
    this.emp.frame(now);
    this.minimap.out = this.emp.out;
    // (Its empty frame now, whatever else this frame draws.)
    if (this.emp.out) this.minimap.update(0, 0, 0, []);
  }
  private clearHit(): void {
    for (const t of [this.hitTimer, this.killTimer, this.breakTimer]) clearTimeout(t);
    this.hitmarker.classList.remove('on', 'head', 'armor', 'shield');
    this.killmarker.classList.remove('on');
    this.breakmarker.classList.remove('on');
  }
  /** The two sides in Team Deathmatch; null in other modes. */
  private teams: readonly HudTeam[] | null = null;
  /** Objective modes: team scores (captures, hill seconds, rounds) in team order, replacing kill totals. */
  private modeScores: readonly number[] | null = null;
  /** Team Deathmatch's points per team from the host (snapshot `tw.ts`, team order); null from an older host. */
  private teamLedger: readonly number[] | null = null;
  private readonly modeStatus = this.$('mode-status');
  private readonly modeMarkers = this.$('mode-markers');
  private lastModeStatus = '';
  private lastTeamScore = '';
  private readonly feed = this.$('feed');
  private readonly banner = this.$('banner');
  private readonly scoreboard = this.$('scoreboard');
  private readonly board = new ScoreBoard(this.scoreboard, { maxWidth: 1240, sizeSelf: true });
  private readonly boardRows = (this.board.onRow = (slot, row) => this.onPlayerCard?.(slot, row));
  private pauseBoard: ScoreBoard | null = null;
  /** Scoreboard facts from snapshots: who is alive, team leaders, online pings. */
  private alive = new Map<number, boolean>();
  private leaders = new Set<number>();
  private pings = new Map<number, number>();
  /** The mode's per-player objective stat ('Caps', 'Bomb', 'Saves'), or null. */
  private objLabel: string | null = null;
  private killsCol: [string, string] | undefined;
  /** Co-op and Zombies: everyone on one side, one list. */
  private coop = false;
  private readonly perf = this.$('perf');
  private readonly hitmarker = this.$('hitmarker');
  private readonly killmarker = this.$('killmarker');
  private readonly breakmarker = this.$('armor-break');
  private readonly armor = this.$('armor');
  private readonly weaponName = this.$('weapon-name');
  private readonly ammoCount = this.$('ammo-count');
  private readonly altEl = this.$('ammo-alt');
  private readonly throwEl = this.$('throwable');
  private readonly weaponBar = this.$('weapon-bar');
  /** The weapon category keys as shown on the weapon bar (Options → Controls). */
  categoryKeys: readonly string[] = ['1', '2', '3', '4', '5', '6', '7', '8'];
  private readonly powerups = this.$('powerups');
  private readonly pickupMsg = this.$('pickup-msg');
  private readonly scope = this.$('scope');
  private readonly objectives = this.$('objectives');
  private readonly message = this.$('message');
  private readonly prompt = this.$('prompt');
  private readonly scTimers = this.$('sc-timers');
  private readonly marker = this.$('marker');
  private messageTimer?: number;
  private lastObjectives = '';
  private lastPrompt = '';
  private lastTimers = '';
  private pickupTimer?: number;
  private lastWeaponBar = '';
  private roster = new Map<number, RosterEntry>();
  /** Hosting online: shown in the Tab scoreboard under its title (listed or code only, players, the join code). */
  onlineNote = '';
  /** At the end of a match: where the map rotation goes next ("Next map: Diamond Park (Capture the Flag)"), on the scoreboard. */
  nextMap = '';
  private hitTimer?: number;
  private killTimer?: number;
  private breakTimer?: number;
  /** Classes: each player's class (CLASS_IDS index), from snapshots; and lines about your own class and power disc. */
  private classes = new Map<number, number>();
  private statusLines: { text: string; color: string }[] = [];
  private lastClassMenu = '';

  show(): void {
    applyCrosshair();
    applyHitmarker();
    this.marks.clear();
    this.root.classList.remove('only-loading');
    this.root.hidden = false;
  }

  hide(): void {
    this.root.classList.remove('only-loading', 'ls-staged');
    this.emp.told(undefined, 0, 0);
    this.empFrame(0);
    this.root.hidden = true;
    this.countdownInfo.hidden = true;
  }

  /**
   * Before the match has let us in: the loading screen alone (show() brings the rest of the HUD), with the map's card
   * when it is known (Start match already showed it from the click: loadingScreen.ts).
   */
  showLoading(card: LoadingCard | null, progress = 0): void {
    showLoadingScreen(card, progress);
  }

  /** Clear per-match state left over from a previous session. */
  reset(): void {
    this.feed.replaceChildren();
    this.banner.textContent = '';
    this.banner.classList.remove('own');
    this.bannerOwn = false;
    this.timer.textContent = '';
    this.modeLabel.textContent = '';
    this.sbLeft.innerHTML = '';
    this.sbRight.innerHTML = '';
    this.lastTeamScore = '';
    this.showScorebar(true);
    this.portrait.removeAttribute('src');
    this.target.hidden = true;
    this.teams = null;
    this.modeScores = null;
    this.teamLedger = null;
    this.setModeStatus('');
    this.setModeMarkers([]);
    this.health.textContent = '';
    this.armor.textContent = '';
    this.weaponBar.innerHTML = '';
    this.lastWeaponBar = '';
    this.ammoCount.textContent = '';
    this.weaponName.textContent = '';
    this.powerups.innerHTML = '';
    this.scope.hidden = true;
    this.scopeLevel = 0;
    this.optic.hidden = true;
    this.scoreboard.hidden = true;
    this.scoreboard.parentElement?.classList.remove('sb-up', 'sb-final');
    this.board.clear();
    this.boardOpen = false;
    this.pauseBoard?.clear();
    this.alive.clear();
    this.leaders.clear();
    this.pings.clear();
    this.objLabel = null;
    this.coop = false;
    this.objectives.replaceChildren();
    this.lastObjectives = '';
    this.message.classList.remove('on');
    this.setPrompt(null);
    this.setTimers([]);
    this.marker.hidden = true;
    this.roster.clear();
    this.classes.clear();
    this.statusLines = [];
    this.setClassMenu(false, null);
    this.setSpectating(null);
    this.setKillCam(null);
    this.setWatching(false);
  }

  /** The match's mode, for the scoreboard: its objective column, and co-op as one list. */
  setBoardMode(mode: string): void {
    this.killsCol = killsColumn(mode);
    this.objLabel = mode === 'core.ctf' || mode === 'core.forts' ? 'Caps' : mode === 'core.bomb' ? 'Bomb' : mode === 'core.hostage' ? 'Saves' : mode === 'core.breakthrough' ? 'Obj' : mode === 'core.lastman' ? 'Won' : mode === 'turned' ? 'Time' : null;
    this.coop = mode === 'core.coop' || mode === 'core.zombies' || mode === 'core.horde';
  }

  /** Who is alive (from a snapshot; players a big match leaves out keep their last state). */
  setLife(players: readonly { s: number; alive: 0 | 1 }[]): void {
    for (const p of players) this.alive.set(p.s, p.alive === 1);
  }

  /** Team leaders (rules.leaders), or none. */
  setLeaders(slots: readonly number[] | undefined): void {
    if (!slots?.length && !this.leaders.size) return;
    this.leaders = new Set((slots ?? []).filter((s) => s >= 0));
  }

  /** Online: each human's round trip, as flat [slot, ms, …]. */
  setPings(flat: readonly number[]): void {
    this.pings.clear();
    for (let i = 0; i + 1 < flat.length; i += 2) this.pings.set(flat[i]!, flat[i + 1]!);
  }

  /** Classes: who plays what (for the scoreboard). */
  setClasses(players: readonly { s: number; cl?: number }[]): void {
    this.classes.clear();
    for (const p of players) if (p.cl !== undefined) this.classes.set(p.s, p.cl);
  }

  /** Lines over the vitals about your class's ability or a power disc (shown with the powerups). */
  setStatusLines(lines: { text: string; color: string }[]): void {
    this.statusLines = lines;
  }

  /**
   * The class screen (Classes): every class with its keys, health and what it
   * does; your class and the one you asked for marked, full ones dimmed.
   * Clicking one picks it (when the pointer is free); so does its number key.
   */
  setClassMenu(open: boolean, menu: { current: number | null; next: number | null; full: readonly boolean[]; /** Your favourite class (Profile), marked ★; -1 for none. */ fav?: number; /** The class a controller's d-pad is on (A picks it); none without a controller. */ cursor?: number; pick: (index: number) => void } | null): void {
    // (Each player's own, in their own box: split screen.)
    let el = this.root.querySelector<HTMLElement>(':scope > #class-menu');
    if (!open || !menu) {
      if (el) el.hidden = true;
      this.lastClassMenu = '';
      return;
    }
    const key = `${menu.current}|${menu.next}|${menu.fav ?? -1}|${menu.cursor ?? -1}|${menu.full.join()}`;
    if (!el) {
      el = document.createElement('div');
      el.id = 'class-menu';
      this.root.append(el);
    }
    el.hidden = false;
    if (key === this.lastClassMenu) return;
    this.lastClassMenu = key;
    const grid = document.createElement('div');
    grid.className = 'grid';
    CLASS_IDS.forEach((id, i) => {
      const def = CLASS_DEFS[id];
      const b = document.createElement('button');
      b.className = [i === menu.current ? 'on' : '', i === menu.next && menu.next !== menu.current ? 'next' : '', menu.full[i] ? 'full' : '', i === menu.cursor ? 'cur' : ''].filter(Boolean).join(' ');
      b.innerHTML = `<kbd>${i + 1}</kbd><b>${escapeHtml(def.name)}</b>${i === menu.fav ? ' <span class="fav" title="Your favourite class (Profile)">★</span>' : ''}<span class="cl-what"><span class="cl-dot"> · </span>${def.role} · ${def.health} HP${i === menu.current ? ' · <em>playing</em>' : i === menu.next ? ' · <em>next</em>' : menu.full[i] ? ' · full' : ''}</span><small>${escapeHtml(def.blurb)}</small>`;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        menu.pick(i);
      });
      grid.append(b);
    });
    el.replaceChildren(Object.assign(document.createElement('b'), { textContent: 'Choose your class' }), grid, Object.assign(document.createElement('small'), { textContent: `${menu.cursor === undefined ? 'Number keys or click · L or , opens and closes this' : 'D-pad and A pick · B closes this'} · a new class starts at your next spawn (straight away if you have only just spawned)` }));
  }

  /** Your own slot (the session sets it at the welcome): free-for-all parties' names (ffaParty.ts). */
  self = -1;
  /** The friendly colour your party's names wear in a free-for-all. */
  partyColor = PARTY_COLOR;

  /** A player's name colour: their team's, else (free-for-all) the friendly colour for your party, else their slot's. */
  nameColor(slot: number, self = this.self): string {
    return this.team(slot)?.color ?? (ffaPartyMate(this.roster, self, slot) ? this.partyColor : slotColor(slot));
  }

  /** Free-for-all: whether `slot` is in your party (friendly name and marker). */
  partyMate(slot: number, self = this.self): boolean {
    return ffaPartyMate(this.roster, self, slot);
  }

  /**
   * A player's rank as shown (Options → Ranks & badges; shared content/ranks.ts, rankBook.ts): their title, badge and
   * ranked name. Null with the switch off, and for NPCs and anyone not on the roster.
   */
  rank(slot: number): ShownRank | null {
    if (!ranksOn() || slot >= NPC_ID_BASE) return null;
    const p = this.roster.get(slot);
    if (!p) return null;
    // Before their first scoreboard line: step 1, or a leader's.
    const step = this.ranks?.step(slot) ?? this.leaderStep(slot);
    // Asked every frame for each marker: kept until their look, name or step changes.
    const hit = this.rankCache.get(slot);
    if (hit && hit.look === p.look && hit.name === p.name && hit.r.step === step) return hit.r;
    const r = shownRank(p.look, p.name, step);
    this.rankCache.set(slot, { look: p.look, name: p.name, r });
    return r;
  }

  /** A player's rank badge (Options → Ranks & badges), else null: the plain arrow over their head and no badge by their name. */
  insignia(slot: number): InsigniaId | null {
    return this.rank(slot)?.ins ?? null;
  }

  private readonly rankCache = new Map<number, { look: string; name: string; r: ShownRank }>();
  /** Who ranks how (rankBook.ts): made when the switch is first on. `myPoints`: your career's rank points. */
  private ranks: RankBook | null = null;
  rankPoints: () => number = () => 0;
  /** A player ranked up (from points): the session shows it over their head too (view.rankUp). */
  onRankUp: ((slot: number) => void) | null = null;

  /** A leader's least step: a team leader 4, a squad leader 3 (content/ranks.ts LEADER_STEP), else 1. */
  private leaderStep(slot: number): number {
    if (this.leaders.has(slot)) return 4;
    return this.squadLeaders().has(slot) ? 3 : 1;
  }
  private squadLeaders(): Set<number> {
    if (this.squadLeadCache?.raw !== this.squadsRaw) {
      const set = new Set<number>();
      if (this.squadsRaw) for (const q of readSquads(this.squadsRaw)) if (q.leader >= 0) set.add(q.leader);
      this.squadLeadCache = { raw: this.squadsRaw, set };
    }
    return this.squadLeadCache.set;
  }
  private squadLeadCache: { raw: readonly (readonly number[])[] | null; set: Set<number> } | null = null;

  /**
   * The scoreboard changed (every score message): ranks again, with the switch on. A rank-up's badge swells and glows
   * in the kill feed (its lines naming them) and over the head (onRankUp).
   */
  updateRanks(scores: readonly ScoreEntry[], localSlot: number): void {
    if (!ranksOn()) return;
    this.ranks ??= new RankBook(() => this.rankPoints());
    const up = this.ranks.update(this.roster, scores, localSlot, (slot) => (this.leaders.has(slot) ? 'team' : this.squadLeaders().has(slot) ? 'squad' : null), this.objLabel === 'Time');
    for (const slot of up) {
      this.feedRankUp(slot);
      this.onRankUp?.(slot);
    }
  }

  /** The kill feed's names of `slot` take their new rank, the badge swelling and glowing (style.css `.rank-up`). */
  private feedRankUp(slot: number): void {
    for (const el of this.feed.querySelectorAll<HTMLElement>(`span[data-rs="${slot}"]`)) {
      el.innerHTML = this.feedName(slot);
      el.querySelector('svg.ins')?.classList.add('rank-up', ...(reduceFlashing() ? ['calm'] : []));
    }
  }

  /** A name in the kill feed: the badge (with the switch on) and the name as shown. */
  private feedName(slot: number | null): string {
    const ins = slot === null ? null : this.insignia(slot);
    const p = slot === null ? undefined : this.roster.get(slot);
    // The team's symbol beside its colour (Colour vision: teamSymbols.ts), always.
    // A team identity's tag (teamSymbols.ts teamTag) after the symbol: the team where its name wouldn't fit.
    const team = slot === null ? -1 : this.teamIndex(slot);
    const tag = teamTag(team);
    return `${slot === null ? '' : teamSymbolSvg(team)}${tag ? `<b class="ttag">${tag}</b>` : ''}${ins ? insigniaSvg(ins) : ''}${escapeHtml(this.name(slot))}${p && !p.bot ? emblemSvg(p.em) : ''}`;
  }

  setRoster(players: RosterEntry[]): void {
    this.roster = new Map(players.map((p) => [p.slot, p]));
  }

  /** You are idle and a bot plays for you: one calm line, for as long as it does (person.ts awayLine; null: gone). */
  setAwayLine(text: string | null): void {
    let el = this.root.querySelector<HTMLElement>('.away-line');
    if (!el) {
      if (!text) return;
      el = document.createElement('div');
      el.className = 'away-line';
      el.setAttribute('role', 'status');
      this.root.append(el);
    }
    setText(el, text ?? '');
    setHidden(el, !text);
  }

  /** The match's teams; from here on their `color` is the shade the HUD writes in, `plate` their own (teamInk.ts). */
  setTeams(teams: readonly Faction[] | null): void {
    this.teams = teams && hudTeams(teams);
  }

  /** Switch team: whether you may (the host supports it, you play on a team), and the team your switch waits for (-1: none). */
  switchTeam = { can: false, pending: -1 };
  /** Switch team: the pause menu board's Join was clicked (team index). */
  onJoinTeam: ((team: number) => void) | null = null;

  /** Fireteams (Part 3): the snapshot's squads (`fs`; null: the variant is off), for the scoreboard's squads. */
  setSquads(fs: readonly (readonly number[])[] | null): void {
    this.squadsRaw = fs;
  }
  private squadsRaw: readonly (readonly number[])[] | null = null;

  /** Fireteams: the squad awards at the end of the match (each squad's MVP, the Best Squad); [] clears them. */
  setSquadAwards(aw: readonly MatchAward[]): void {
    this.honours = squadHonours(aw);
  }
  private honours: SquadHonours = { mvp: new Map(), best: null };

  teamById(id: string | null): Faction | undefined {
    return id ? this.teams?.find((t) => t.id === id) : undefined;
  }

  /** A player's team's place in the match's order (its symbol: teamSymbols.ts); -1 without a team. */
  teamIndex(slot: number): number {
    const id = this.roster.get(slot)?.team;
    return id && this.teams ? this.teams.findIndex((t) => t.id === id) : -1;
  }

  /** Team of a player slot in Team Deathmatch. */
  team(slot: number): HudTeam | undefined {
    const id = this.roster.get(slot)?.team;
    return id ? this.teams?.find((t) => t.id === id) : undefined;
  }

  /** Is anybody on this team, by the roster (standing, down, or gone with their place held)? */
  hasTeam(id: string): boolean {
    for (const p of this.roster.values()) if (p.team === id) return true;
    return false;
  }

  /** Team Deathmatch's points in team order, as the host keeps them (snapshot `tw.ts`; null: none sent). */
  setTeamLedger(points: readonly number[] | null): void {
    this.teamLedger = points;
  }

  /** Objective mode scores in team order (null: team scores are kill totals). */
  setModeScores(scores: readonly number[] | null): void {
    this.modeScores = scores;
  }

  /** The line under the scorebar in objective modes: flag status, the hill, the round (HTML). */
  setModeStatus(html: string): void {
    if (html === this.lastModeStatus) return;
    this.lastModeStatus = html;
    this.modeStatus.innerHTML = html;
    this.fitModeStatus();
  }

  /** The status line's bottom (px down this HUD): objective markers stay below it (markerLayout.ts). */
  private modeStatusEnd = 0;
  private modeStatusWatch: ResizeObserver | null = null;

  /**
   * Done with this HUD (its match closed, or its seat gone): what it watches on the page let go. The status line's size
   * watch observes the page's own #hud, which outlives every match, and its callback holds this HUD and through it the
   * session (`rankPoints`): undisconnected, every match with a mode status line stayed in memory for the page's life
   * (M01f). Safe to call again; a later status line watches anew.
   */
  release(): void {
    this.modeStatusWatch?.disconnect();
    this.modeStatusWatch = null;
  }

  /**
   * The match is over (session exit, a seat's player gone): the watch let go, and the cues this HUD put in the page's own
   * #hud as it first needed them (hold ring, charge bar, low health, heavy hit, night sight and its icon, the assist
   * note) go with it. They stayed,
   * one set a match (HUD-CUE-DIVS; e2e sceneretention).
   */
  leaveMatch(): void {
    this.release();
    this.minimap.forget();
    for (const el of [this.holdEl, this.chargeEl, this.lowEl, this.heavyEl, this.nightCueEl, this.nightIconEl, this.assistEl]) el?.remove();
    this.holdEl = this.chargeEl = this.lowEl = this.heavyEl = this.nightCueEl = this.nightIconEl = this.assistEl = null;
  }

  /**
   * The status line sized to the room beside the minimap, in rows if it must wrap (Breakthrough's line ran 1431 px wide
   * at 1280 x 720, off both edges and under the minimap), then its bottom measured. Again when the HUD changes size.
   */
  private fitModeStatus(): void {
    const line = this.modeStatus;
    if (!line.firstChild) {
      this.modeStatusEnd = 0;
      this.root.style.removeProperty('--under');
      // (No line, nothing to fit: the watch goes, so it doesn't outlive the match on the page's #hud: M01f.)
      this.release();
      return;
    }
    if (!this.modeStatusWatch && typeof ResizeObserver !== 'undefined') (this.modeStatusWatch = new ResizeObserver(() => this.fitModeStatus())).observe(this.root);
    const box = this.root.getBoundingClientRect();
    const map = this.$('minimap')?.getBoundingClientRect();
    let clear = 12;
    // The minimap beside the line (left, or right with touch controls on the left): the line keeps clear of it both
    // sides, to stay centred under the scorebar.
    if (map && map.width > 0 && map.bottom > box.top + line.offsetTop) clear += map.left < box.left + box.width / 2 ? map.right - box.left : box.right - map.left;
    line.style.maxWidth = `${Math.max(200, Math.round(box.width - 2 * clear))}px`;
    this.modeStatusEnd = line.getBoundingClientRect().bottom - box.top;
    // What stands under it stays under it (style.css #message, #killcam): in a short view the status wraps to two rows.
    this.root.style.setProperty('--under', `${Math.round(this.modeStatusEnd)}px`);
  }

  /** Where the mode's status line ends (px down this HUD; 0 with none). */
  modeStatusBottom(): number {
    return this.modeStatusEnd;
  }

  /**
   * Objective markers (flags, the hill): on screen at the objective, or an
   * arrow at the screen edge pointing the way when it is behind you or off
   * to the side (`edge`: its bearing in radians, 0 ahead, clockwise).
   */
  setModeMarkers(list: ScreenMarker[]): void {
    this.drawMarkers(this.modeMarkers, list);
  }

  /** Team pings (T), drawn like the objective markers on their own layer. */
  setPingMarkers(list: ScreenMarker[]): void {
    let layer = this.$('ping-markers');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'ping-markers';
      this.modeMarkers.after(layer);
    }
    this.drawMarkers(layer, list);
  }

  /** Hints (the low-health warning's nearest health), drawn like the objective markers on their own layer. */
  setHintMarkers(list: ScreenMarker[]): void {
    let layer = this.$('hint-markers');
    if (!layer) {
      if (!list.length) return;
      layer = document.createElement('div');
      layer.id = 'hint-markers';
      this.modeMarkers.after(layer);
    }
    this.drawMarkers(layer, list);
  }

  private drawMarkers(layer: HTMLElement, list: ScreenMarker[]): void {
    drawMarkers(layer, list);
  }

  /** Team scores: the objective mode's, else the host's Team Deathmatch ledger, else kills per team (teamTotals.ts). */
  teamTotals(scores: readonly ScoreEntry[]): Map<string, number> {
    return teamTotals(this.teams, this.roster, scores, this.modeScores, this.teamLedger);
  }

  setModeLabel(text: string): void {
    this.modeLabel.textContent = text;
  }

  /** The map's name, shown on the pause screen and the scoreboard. */
  private mapName = '';
  setMapName(name: string): void {
    this.mapName = name;
    this.pauseContext();
  }

  /** The pause menu's match line: map, mode and time left. */
  pauseContext(): void {
    const line = document.getElementById('pause-context');
    if (!line) return;
    const clock = this.timer.textContent ? ` · ${this.timer.textContent} left` : '';
    const text = `${this.mapName} · ${this.modeLabel.textContent ?? ''}${clock}`;
    if (line.textContent !== text) line.textContent = text;
  }

  /** More than one on this screen (couch.ts): the compact HUD, with the match's own numbers and news once at the seam. */
  get compact(): boolean {
    return this.root.classList.contains('hud-compact');
  }

  /** Several players on this screen: the strip where the views meet (the first view's HUD holds it; fourStrip.ts). */
  private lastStrip = '';
  setStrip(strip: Strip): void {
    const el = this.$('four-strip');
    if (!el) return;
    const html = stripHtml(strip);
    if (html === this.lastStrip && el.firstChild) return;
    this.lastStrip = html;
    writeInPlace(el, html);
  }

  /** Several players on this screen: news of the match itself, once for everyone, under the strip (the first view's HUD holds it). */
  private alertTimer = 0;
  matchAlert(text: string, seconds: number): void {
    const el = this.$('four-alert');
    if (!el || !text) return;
    el.textContent = text;
    el.classList.add('on');
    clearTimeout(this.alertTimer);
    this.alertTimer = window.setTimeout(() => el.classList.remove('on'), seconds * 1000);
  }

  /** Several players on this screen: beside the seat's number, its role this round (`role`), else its team, else its player's name. */
  private lastRole = '';
  showRole(role: string | null): void {
    if (!this.compact) return;
    const me = this.roster.get(this.self);
    const team = this.team(this.self);
    const html = me?.sp || (this.teams && !this.coop && !team) ? 'Watching' : role ? escapeHtml(role) : team && !this.coop ? `${teamSymbolSvg(this.teamIndex(this.self), team.color)}${escapeHtml(team.name)}` : escapeHtml(me?.name ?? '');
    const el = this.root.querySelector(':scope > .seat-role');
    if (!el || (html === this.lastRole && el.firstChild)) return;
    this.lastRole = html;
    el.innerHTML = html;
  }

  /** Several players on this screen: the teams in the match's order, with their points and how many of each are up (null: no teams). */
  stripTeams(scores: readonly ScoreEntry[]): StripTeam[] | null {
    if (!this.teams) return null;
    const totals = this.teamTotals(scores);
    return this.teams.map((t) => {
      const on = [...this.roster.values()].filter((p) => p.team === t.id && !p.sp);
      return { name: t.name, color: t.color, score: totals.get(t.id) ?? 0, alive: on.filter((p) => this.alive.get(p.slot)).length, here: on.length > 0 };
    });
  }

  /** Several players on this screen: how many of everybody playing are up, of how many. */
  stripUp(): [number, number] {
    const on = [...this.roster.values()].filter((p) => !p.sp);
    return [on.filter((p) => this.alive.get(p.slot)).length, on.length];
  }

  /** Several players on this screen: this screen's player in `slot`, for the strip of a mode without teams. */
  stripSeat(slot: number, scores: readonly ScoreEntry[], color: string, rounds = false): StripSeat {
    const s = scores.find((e) => e.s === slot);
    // (`rounds`: the rounds won instead, as the boxes beside the timer with one player.)
    return { name: this.rosterName(slot), color, kills: (rounds ? s?.o : s?.k) ?? 0, alive: !!this.alive.get(slot) };
  }

  setPortrait(src: string): void {
    this.portrait.src = src;
  }

  /** The scorebar at the top (score boxes, timer, mode): hidden in the tutorial, where there is no score to play for. */
  showScorebar(on: boolean): void {
    this.$('scorebar').style.display = on ? '' : 'none';
  }

  /**
   * The scorebar's boxes either side of the timer (reference board): your team
   * and theirs in Team Deathmatch; you and the leader in Deathmatch; nothing
   * in co-op.
   */
  setTeamScore(scores: readonly ScoreEntry[], localSlot: number, limit: number, coop = false): void {
    let left = '';
    let right = '';
    // A team identity's tag stands in for its name on a phone (style.css: html.touch .sb-tag), where the bar is narrow.
    const box = (value: number, label: string, color: string, team = -1, suffix = '', plate = color) => {
      const tag = teamTag(team);
      const name = tag ? `<span class="sb-long">${escapeHtml(label)}</span><span class="sb-tag">${tag}</span>` : escapeHtml(label);
      return `<b style="background:${plate};color:${plateInk(plate)}">${value}</b><small${color === plate ? '' : ' class="lit"'}>${teamSymbolSvg(team, color)}${name}${escapeHtml(suffix)}</small>`;
    };
    if (this.teams) {
      // Your team on the left; on the right the strongest other team (with 3+ teams, the leader among them).
      const totals = this.teamTotals(scores);
      const mine = this.roster.get(localSlot)?.team;
      const own = this.teams.find((t) => t.id === mine) ?? this.teams[0]!;
      const rival = this.teams.filter((t) => t.id !== own.id).sort((x, y) => (totals.get(y.id) ?? 0) - (totals.get(x.id) ?? 0))[0]!;
      left = box(totals.get(own.id) ?? 0, own.name, own.color, this.teams.indexOf(own), '', own.plate);
      right = box(totals.get(rival.id) ?? 0, rival.name, rival.color, this.teams.indexOf(rival), this.teams.length > 2 ? ' · lead' : '', rival.plate);
    } else if (!coop) {
      // (Last Man Standing of more than one round: the rounds won; in one round the kills, which decide it when time runs out.)
      const of = (s?: ScoreEntry) => (this.objLabel === 'Won' && limit !== 1 ? s?.o : s?.k) ?? 0;
      const me = of(scores.find((s) => s.s === localSlot));
      const best = scores.filter((s) => s.s !== localSlot).reduce((m, s) => Math.max(m, of(s)), 0);
      left = box(me, 'You', '#00d1ff');
      right = box(best, 'Leader', '#ff8a3d');
    }
    const key = `${left}|${right}|${limit}`;
    if (key === this.lastTeamScore) return;
    this.lastTeamScore = key;
    this.sbLeft.innerHTML = left;
    this.sbRight.innerHTML = right;
    this.sbLeft.title = this.sbRight.title = limit > 0 ? `First to ${limit}` : '';
  }

  /** Name and health of whatever you just hit (fades after a few seconds). */
  showTarget(name: string, frac: number, color: string, team = -1): void {
    this.target.hidden = false;
    // Their team's symbol before the name (Colour vision: teamSymbols.ts).
    this.$('target-name').innerHTML = `${teamSymbolSvg(team, color)}${escapeHtml(name)}`;
    const bar = this.$('target-bar');
    bar.style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`;
    bar.style.background = color;
    clearTimeout(this.targetTimer);
    this.targetTimer = window.setTimeout(() => (this.target.hidden = true), 2500);
  }

  /** Display names for NPC actor IDs, provided by the session. */
  npcName: (id: number) => string | undefined = () => undefined;
  /** Is it a zombie? */
  npcZombie: (id: number) => boolean = () => false;

  /** What somebody struck with, as the feed and the cards name it: a zombie's knife, or that of a player who turned, is their claws. */
  struckWith(by: number | null, weapon: string): string {
    if (by === null || weapon !== TURNED_CLAWS) return weapon;
    return (by >= NPC_ID_BASE ? this.npcZombie(by) : this.team(by)?.id === TURNED_SIDES[1].id) ? CLAWS : weapon;
  }


  name(slot: number | null): string {
    if (slot === null) return 'The arena';
    if (slot >= NPC_ID_BASE) return this.npcName(slot) ?? 'Enemy';
    const p = this.roster.get(slot);
    if (!p) return `Player ${slot + 1}`;
    // Ranks & badges on: the title before the name; off: plain, an Army bot's rank left off ("Sgt. Dunmore" → "Dunmore").
    return this.rank(slot)?.name ?? (p.bot && lookBranch(p.look) === 'army' ? nameWithoutRank(p.name) : p.name);
  }

  /** The team a player is on, as the roster has it (team modes), else null. */
  rosterTeam(slot: number): Faction | null {
    const id = this.roster.get(slot)?.team;
    return (id && this.teams?.find((t) => t.id === id)) || null;
  }

  /** The name a player joined with, as the roster has it (no rank title): for listings, not for show. */
  rosterName(slot: number): string {
    return this.roster.get(slot)?.name ?? `Player ${slot + 1}`;
  }

  setHealth(hp: number, armor: number, alive: boolean): void {
    // (Every frame, every seat: only what changed is written; domWrites.ts.)
    if (this.rewoundNow) this.tellRewound(alive ? hp - this.hpShown : 0);
    this.hpShown = hp;
    setText(this.health, alive ? String(Math.max(0, hp)) : '');
    setText(this.armor, alive && armor > 0 ? String(armor) : '');
    setStyle(this.healthBar, 'width', `${alive ? Math.max(0, Math.min(100, hp)) : 0}%`);
    this.healthBar.classList.toggle('low', hp <= 30);
    setStyle(this.armorBar, 'width', `${alive ? Math.max(0, Math.min(100, armor)) : 0}%`);
    this.root.classList.toggle('dead', !alive);
  }

  /**
   * Your worn shield's health by the ammo readout (docs/GUNPLAY_SPEC.md, "Shields wear down and break"): `name` the
   * shield (null: none worn, hidden), `left` whole percent. Amber once cracked (under half), red once splintered (under
   * a fifth); steady colours, no blinking.
   */
  setShield(name: string | null, left: number): void {
    const row = this.$('shield-wear');
    if (!row) return;
    const key = name ? `${name}|${left}` : '';
    if (row.dataset.k === key) return;
    row.dataset.k = key;
    row.hidden = !name;
    if (!name) return;
    const pct = Math.max(0, Math.min(100, left));
    (row.querySelector('small') as HTMLElement).textContent = name;
    this.$('shield-bar').style.width = `${pct}%`;
    row.classList.toggle('cracked', pct < 50 && pct >= 20);
    row.classList.toggle('splintered', pct < 20);
    row.title = `${name}: ${pct}% left. What it blocks wears it down (blasts hardest); at none it breaks.`;
  }

  /**
   * The key that plants the shield in hand as cover (docs/GUNPLAY_SPEC.md, "A planted shield": Reload), under the
   * weapon's name while a shield that plants is in hand, from your own binding (a controller's button after a
   * controller press: hintKey). `ready` false: it can't plant now (nothing else to hold), shown dimmed with why.
   * Null: hidden. Steady text, nothing blinks.
   */
  setPlantHint(state: PlantHint | null): void {
    const row = this.$('plant-hint');
    if (!row) return;
    const reload = state ? this.keyOf('reload') : '';
    const key = state ? `${state.ready}|${reload}` : '';
    if (row.dataset.k === key) return;
    row.dataset.k = key;
    row.hidden = !state;
    if (!state) return;
    row.classList.toggle('off', !state.ready);
    const { text, title } = plantHintText(state);
    row.innerHTML = `${escapeHtml(text)}<kbd>${escapeHtml(reload)}</kbd>`;
    row.title = title;
  }

  /** The air left while your head is under water (game/dive.ts), in stamina's place: seconds and a bar. */
  setAir(shown: boolean, left: number): void {
    const row = this.$('air-row');
    if (!row) return;
    row.classList.toggle('on', shown);
    if (!shown) return;
    row.classList.toggle('low', left <= DIVE.low);
    row.classList.toggle('out', left <= DIVE.last);
    setStyle(this.$('air-bar'), 'width', `${Math.round((left / BREATH_SECONDS) * 100)}%`);
    const label = `Air ${Math.ceil(left)}`;
    const b = this.$('air')!;
    if (b.textContent !== label) b.textContent = label;
  }

  /** Sprint stamina (shown while not full) and the stance you're in. */
  setStamina(stamina: number, winded: boolean, alive: boolean, stance: number): void {
    const row = this.$('stamina-row');
    if (!row) return;
    row.classList.toggle('on', alive && (stamina < 1 || stance > 0));
    row.classList.toggle('winded', winded);
    setStyle(this.$('stamina-bar'), 'width', `${Math.round(stamina * 100)}%`);
    const label = stance === 2 ? 'Prone' : stance === 1 ? 'Crouch' : '';
    const st = this.$('stance')!;
    if (st.textContent !== label) st.textContent = label;
  }

  /** Held weapon, ammo and the owned-weapons bar. */
  /** The vehicle you're in: its name and health (null hides the panel); `burning` adds the warning to bail out. */
  setVehicle(v: { name: string; pct: number; burning?: boolean } | null): void {
    const el = this.$('vehicle-hp');
    if (!el) return;
    setHidden(el, !v);
    if (!v) return;
    el.querySelector('span')!.textContent = v.name;
    const bar = el.querySelector('b')!;
    bar.style.setProperty('--hp', `${Math.max(0, Math.min(100, v.pct))}%`);
    bar.style.setProperty('--hp-color', hpColor(v.pct));
    let warn = el.querySelector<HTMLElement>('em');
    if (!warn) {
      warn = document.createElement('em');
      warn.textContent = 'Vehicle on fire — bail out!';
      el.append(warn);
    }
    warn.hidden = !v.burning;
    el.classList.toggle('burning', !!v.burning);
  }

  /** Small health bars over damaged vehicles (screen positions in CSS px). */
  setVehicleBars(bars: { id: number; x: number; y: number; pct: number }[]): void {
    const root = this.$('vehicle-bars');
    if (!root) return;
    const seen = new Set<string>();
    for (const b of bars) {
      const key = String(b.id);
      seen.add(key);
      let el = root.querySelector<HTMLElement>(`i[data-id="${key}"]`);
      if (!el) {
        el = document.createElement('i');
        el.dataset.id = key;
        el.append(document.createElement('b'));
        root.append(el);
      }
      el.style.left = `${b.x}px`;
      el.style.top = `${b.y}px`;
      const fill = el.firstElementChild as HTMLElement;
      fill.style.setProperty('--hp', `${b.pct}%`);
      fill.style.setProperty('--hp-color', hpColor(b.pct));
    }
    for (const el of [...root.children] as HTMLElement[]) if (!seen.has(el.dataset.id ?? '')) el.remove();
  }

  /** Grenade / mine count beside the ammo (reference board: the grenade icon and number). */
  setThrowable(t: { kind: string; count: number } | null, alive: boolean): void {
    const text = alive && t ? `${t.kind === 'mine' ? '◎' : '●'} ${t.count}` : '';
    if (this.throwEl.textContent !== text) this.throwEl.textContent = text;
    setTitle(this.throwEl, t ? `${t.kind === 'mine' ? 'Proximity mines' : t.kind === 'airstrike' ? 'Airstrike' : 'Grenades'} (hold ${this.keyOf('throw')} to aim, let go to throw)` : '');
  }

  /** The name over the count. Several players on one screen show it, and the fire mode, only for a moment after either changes (`.named`; style.css, .hud-compact). */
  private namedTimer = 0;
  private nameWeapon(name: string): void {
    if (this.weaponName.textContent === name) return;
    this.weaponName.textContent = name;
    this.openNamed();
  }
  private openNamed(): void {
    if (!this.compact) return;
    const box = this.$('ammo');
    box.classList.add('named');
    clearTimeout(this.namedTimer);
    this.namedTimer = window.setTimeout(() => box.classList.remove('named'), 2000);
  }

  /** Riding as a passenger or gunner: the seat's gun (heat) instead of your own. */
  /** Swap the crosshair for a gunner's reticle while on a mounted gun; `heat` (0-100) fills its ring. */
  setGunnerReticle(heat: number | null): void {
    const el = this.$('crosshair');
    if (!el) return;
    el.classList.toggle('gunner', heat !== null);
    if (heat !== null) el.style.setProperty('--heat', String(Math.min(100, heat)));
  }

  /**
   * A mounted gun in the ammo counter: its heat, or (limited ammunition: the Tank's cannon) its rounds aboard over the
   * most it carries, low under a quarter and "Empty" at none (they come back slowly, or all at an ammo pickup).
   */
  setMountedGun(name: string, heat: number, shells?: number, max?: number): void {
    this.reloadBar(null);
    this.ammoCount.classList.remove('busy');
    this.nameWeapon(name);
    if (shells !== undefined) {
      this.ammoReserve.textContent = max !== undefined ? String(max) : '';
      this.ammoCount.textContent = shells > 0 ? String(shells) : 'Empty';
      this.ammoCount.classList.toggle('reloading', heat >= 100);
      this.ammoCount.classList.toggle('low', max !== undefined && shells <= Math.ceil(max / 4));
      this.ammoCount.title = 'Shells: one comes back every few seconds; drive over an ammo pickup to fill up';
    } else {
      this.ammoReserve.textContent = '';
      this.ammoCount.textContent = heat >= 100 ? 'OVERHEAT' : `${heat}°`;
      this.ammoCount.classList.toggle('reloading', heat >= 100);
      this.ammoCount.classList.toggle('low', false);
      this.ammoCount.title = '';
    }
    this.altEl.textContent = '';
  }

  /** The held weapon's fire mode readout (U switches), or null for a weapon with one mode. */
  private readonly fireModeEl = this.$('fire-mode');
  private lastFireMode = '';
  setFireMode(f: { label: string; mode: string; burst: { count: number } | null } | null, count = 1): void {
    const k = f ? this.keyOf('fireMode') : '';
    const key = f ? `${f.label}|${count}|${k}` : '';
    if (key === this.lastFireMode) return;
    const switched = !!f && !!this.lastFireMode && this.lastFireMode.split('|')[0] !== f.label;
    this.lastFireMode = key;
    if (!f) {
      this.fireModeEl.innerHTML = '';
      return;
    }
    // Pips: one round for Single, the burst's count, a long bar for Auto; then the mode's name and its key.
    const pips = f.mode === 'auto' ? '<i class="auto"></i>' : '<i></i>'.repeat(f.burst?.count ?? 1);
    this.fireModeEl.innerHTML = `<span class="pips">${pips}</span>${escapeHtml(f.label)}${k ? `<kbd>${escapeHtml(k)}</kbd>` : ''}`;
    // A short nudge on a switch (a size change only: nothing brightens, Reduce flashing or not).
    if (switched) {
      this.fireModeEl.classList.remove('switched');
      void this.fireModeEl.offsetWidth;
      this.fireModeEl.classList.add('switched');
      this.openNamed();
    }
  }

  /**
   * `pair`: dual wielding, a pair in hand: the second gun's magazine and whether it is reloading. The count then
   * reads "L | R" (the second gun is the left hand's, the one you already held the right's) over the one reserve,
   * and each side shows its own reload. `reloading`: the gun can't fire what is in it yet (reloadShown.ts): its count
   * is orange. `bar`: the reload's bar.
   */
  setWeapons(owned: ReadonlyMap<number, readonly [number, number, number, number]>, held: number, reloading: boolean, alive: boolean, driving = false, pair: { mag: number; reloading: boolean } | null = null, bar: { fill: number; mark: number } | null = null): void {
    this.reloadBar(alive && !driving ? bar : null);
    if (driving) {
      this.nameWeapon('Driving');
      this.ammoCount.textContent = '';
      this.ammoReserve.textContent = '';
      this.altEl.textContent = '';
      return;
    }
    const def = weaponByCode(held);
    const altDef = def?.alt;
    // A melee weapon's barrel loaded from a reserve (the Battle Axe): the counter shows its loads and shells.
    const barrel = !!def && def.magazine === 0 && !!altDef?.reload;
    const altText = alive && def ? altHint(def, owned.get(held)?.[2] ?? 0, (a) => this.keyOf(a)) : '';
    if (this.altEl.textContent !== altText) {
      this.altEl.textContent = altText;
      // (In a phone's quarter, in one word: style.css.)
      this.altEl.dataset.short = altText && altDef ? altHint({ ...def!, alt: { ...altDef, label: altWord(altDef.label), ...(altDef.first ? { first: altWord(altDef.first) } : {}) } }, owned.get(held)?.[2] ?? 0, (a) => this.keyOf(a)) : '';
    }
    // (Two and four players: its rounds stay up, as a small number; what the second trigger does comes with the weapon's name.)
    const altLeft = alive && altDef?.ammo === 'own' && !barrel && !altDef.first ? String(owned.get(held)?.[2] ?? 0) : '';
    if ((this.altEl.dataset.left ?? '') !== altLeft) this.altEl.dataset.left = altLeft;
    const ammo = owned.get(held);
    this.nameWeapon(alive && def ? (this.clawed ? 'Claws' : def.displayName) : '');
    setText(this.ammoReserve, alive && def && ammo && (def.magazine > 0 || barrel) ? String(ammo[1]) : '');
    if (!alive || !def || !ammo) setText(this.ammoCount, '');
    else if (barrel) setText(this.ammoCount, String(ammo[2]));
    else if (def.heat) setText(this.ammoCount, ammo[3] >= 100 ? 'OVERHEAT' : `${Math.round(ammo[3])}°`);
    else if (def.magazine === 0) setText(this.ammoCount, '∞');
    else if (def.recharge) {
      // Charges that come back by themselves (the Repulsion Cannon): a pip each, filled while ready; no reserve.
      setText(this.ammoReserve, '');
      const html = `<span class="charges">${'<i class="on"></i>'.repeat(Math.min(def.magazine, ammo[0]))}${'<i></i>'.repeat(Math.max(0, def.magazine - ammo[0]))}</span>`;
      if (this.ammoCount.innerHTML !== html) this.ammoCount.innerHTML = html;
    } else if (pair) {
      // Two magazines over the one reserve; a gun that is reloading has its count in orange.
      setText(this.ammoReserve, String(ammo[1]));
      const low = Math.ceil(def.magazine / 4);
      const side = (mag: number, busy: boolean, hand: string) => `<span class="pair-${hand}${busy ? ' reloading' : mag <= low ? ' low' : ''}">${mag}</span>`;
      const html = `${side(pair.mag, pair.reloading, 'l')}<i class="pair-bar">|</i>${side(ammo[0], reloading, 'r')}`;
      if (this.ammoCount.innerHTML !== html) this.ammoCount.innerHTML = html;
    } else setText(this.ammoCount, String(ammo[0]));
    const title = alive && def?.recharge ? `One charge comes back every ${def.recharge.every} s` : '';
    if (this.ammoCount.title !== title) this.ammoCount.title = title;
    this.ammoCount.classList.toggle('pair', !!pair && alive && !!def && !!ammo);
    this.ammoCount.classList.toggle('reloading', !pair && !!def?.heat && !!ammo && ammo[3] >= 100);
    this.ammoCount.classList.toggle('busy', !pair && reloading);
    // (Orange wins: few rounds is said again once the reload is over.)
    this.ammoCount.classList.toggle('low', !pair && !reloading && !!def && !def.recharge && !!ammo && (barrel ? ammo[2] === 0 : def.magazine > 0 && ammo[0] <= Math.ceil(def.magazine / 4)));
    const key = `${alive}|${held}|${[...owned.keys()].join(',')}`;
    if (key === this.lastWeaponBar) return;
    this.lastWeaponBar = key;
    // The weapon categories (the wheel's slices, keys 1-8 by default), with a pip per extra weapon held in one.
    const byCat = new Map<WheelCategory, string[]>();
    for (const code of owned.keys()) {
      const w = weaponByCode(code);
      if (w) byCat.set(wheelCategoryOf(w), [...(byCat.get(wheelCategoryOf(w)) ?? []), w.displayName]);
    }
    const heldCat = def ? wheelCategoryOf(def) : null;
    this.weaponBar.innerHTML = alive
      ? WHEEL_CATEGORIES.map((cat, i) => {
          const names = byCat.get(cat) ?? [];
          const pips = names.length > 1 ? `<i>${'•'.repeat(Math.min(4, names.length))}</i>` : '';
          return `<span class="${names.length ? 'owned' : ''} ${heldCat === cat ? 'held' : ''}" title="${escapeHtml(`${WHEEL_CATEGORY_LABELS[cat]}: ${names.join(', ') || 'none'}`)}">${escapeHtml(this.categoryKeys[i] ?? String(i + 1))}${pips}</span>`;
        }).join('')
      : '';
  }

  /** Full-screen edge glow while you are burning, poisoned, slowed or frozen. */
  setStatusTint(color: string | null): void {
    let el = this.$('status-tint');
    if (!el) {
      el = document.createElement('div');
      el.id = 'status-tint';
      this.root.append(el);
    }
    el.style.boxShadow = color ? `inset 0 0 120px 30px ${color}88` : 'none';
  }

  /**
   * The frost over your view while a freeze blast holds you in ice (owner, 2026-11-24: "the frozen player's view
   * frosts gently"): pale frost creeping in from the edges, the middle clear, eased in and out (more slowly with
   * Reduce flashing on, and paler). Never a flash or a white-out: at most a soft rim, its brightest corner well under
   * the picture's own. Returns whether it is on.
   */
  setFrost(on: boolean, calm: boolean): boolean {
    let el = this.$('frost-view');
    if (!el && !on) return false;
    if (!el) {
      el = document.createElement('div');
      el.id = 'frost-view';
      this.root.append(el);
    }
    el.classList.toggle('calm', calm);
    el.classList.toggle('on', on);
    return on;
  }

  setPowerups(speedSeconds: number, damageSeconds: number, jetFuel: number | null = null, uavSeconds = 0, jamSeconds = 0, streak = '', power: PowerTicks | null = null): void {
    const parts: string[] = [];
    if (streak) parts.push(`<span style="color:#ffd24a">${escapeHtml(streak)}</span>`);
    if (jamSeconds > 0) parts.push(`<span style="color:#ff5a5a">MINIMAP JAMMED ${Math.ceil(jamSeconds)}</span>`);
    if (uavSeconds > 0) parts.push(`<span style="color:#9fe8ff">UAV ${Math.ceil(uavSeconds)}</span>`);
    // Jetpack fuel as a little gauge: ten blocks.
    if (jetFuel !== null) {
      const n = Math.round(jetFuel * 10);
      parts.push(`<span style="color:#ffa040">JETPACK ${'▮'.repeat(n)}<span style="opacity:.3">${'▮'.repeat(10 - n)}</span></span>`);
    }
    // Power-ups: icon, name, seconds and a bar of the time left (game/powerupLook.ts).
    if (damageSeconds > 0) parts.push(powerupLine('damage', damageSeconds, powerupSeconds('damage')));
    if (speedSeconds > 0) parts.push(powerupLine('speed', speedSeconds, powerupSeconds('speed')));
    if (power) for (const k of EXTRA_POWERUPS) if (power[k] > 0) parts.push(powerupLine(k, power[k] / TICK_RATE, powerupSeconds(k)));
    for (const l of this.statusLines) parts.push(`<span style="color:${l.color}">${escapeHtml(l.text)}</span>`);
    const html = parts.join('');
    if (html !== this.powerups.innerHTML) writeInPlace(this.powerups, html);
  }

  pickup(text: string, ms = 1200, readout = false): void {
    this.pickupMsg.textContent = text;
    this.pickupMsg.classList.toggle('readout', readout);
    this.pickupMsg.classList.add('on');
    clearTimeout(this.pickupTimer);
    this.pickupTimer = window.setTimeout(() => this.pickupMsg.classList.remove('on'), ms);
  }

  /** Your hit on a Practice Target (the `thit` event), on the pickup line a little longer: what it was and what it did. */
  targetReadout(text: string): void {
    this.pickup(text, 2600, true);
  }

  /**
   * The full-screen scope with its optic kind's reticle (`fine`: a sniper scope's crosshair; `chevron`: a 2-3x optic's)
   * and holdover marks. It comes in at once with the zoom and fades out (scopeFeel.ts SCOPE_FADE; slower with Reduce
   * flashing on): never a cut to the bright scene.
   */
  setScope(on: boolean, marks: readonly HoldoverMark[] = [], reticle = 'fine'): void {
    const now = performance.now();
    const dt = Math.max(0, Math.min(0.1, (now - this.scopeAt) / 1000));
    this.scopeAt = now;
    if (!on && this.scopeLevel <= 0) return;
    this.scopeLevel = stepScopeFade(this.scopeLevel, on, dt, reduceFlashing());
    this.scope.hidden = this.scopeLevel <= 0;
    const shown = this.scopeLevel.toFixed(3);
    if (shown !== this.scopeShown) this.scope.style.setProperty('--so', (this.scopeShown = shown));
    if (on) {
      drawHoldover(this.$('scope-holdover'), marks, 1);
      if (this.scope.dataset.reticle !== reticle) this.scope.dataset.reticle = reticle;
    }
  }
  private scopeLevel = 0;
  private scopeAt = 0;
  private scopeShown = '';

  /**
   * The eye box (scopeFeel.ts EYE_BOX): the scope's shadow slid `x`, `y` glass radii off the middle (x right, y down),
   * `dark` its darkness. On whichever of the scope and the optic is up.
   */
  setEyeBox(x: number, y: number, dark: number): void {
    this.eyeBox = { x, y, dark };
    const host = !this.scope.hidden ? this.scope : !this.optic.hidden ? this.optic : null;
    if (!host) return;
    const el = (this.eyeBoxEls[host.id] ??= host.querySelector<HTMLElement>('.eyebox i'));
    if (!el) return;
    // (The sheet is three glass diameters across: a glass radius is a sixth of it.)
    const key = `translate(${((x / 6) * 100).toFixed(2)}%, ${((y / 6) * 100).toFixed(2)}%)|${dark.toFixed(2)}`;
    if (this.eyeBoxShown[host.id] === key) return;
    this.eyeBoxShown[host.id] = key;
    el.style.transform = key.slice(0, key.indexOf('|'));
    el.style.opacity = dark.toFixed(2);
  }
  private eyeBox = { x: 0, y: 0, dark: 0 };
  private readonly eyeBoxEls: Record<string, HTMLElement | null> = {};
  private readonly eyeBoxShown: Record<string, string> = {};

  /**
   * The scope's or the optic's shade as drawn now, for the flicker check (it draws it over its frames, as it does the
   * hurt vignette): the surround round the glass, the glass's darkened edge and the eye box's shadow. Null: none up.
   */
  scopeOverlay(): { image: HTMLCanvasElement; opacity: number } | null {
    const scoped = !this.scope.hidden;
    if (!scoped && this.optic.hidden) return null;
    const c = (this.scopePicture ??= document.createElement('canvas'));
    const { w, h } = this.size();
    [c.width, c.height] = [320, Math.max(1, Math.round((320 * h) / Math.max(1, w)))];
    const g = c.getContext('2d')!;
    const [cx, cy] = [c.width / 2, c.height / 2];
    // The glass's radius: the scope's is 92 of its 100 units (the shorter side's half), the optic's its --r.
    const r = scoped ? 0.92 * Math.min(cx, cy) : this.lens * cy;
    g.clearRect(0, 0, c.width, c.height);
    g.save();
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.clip();
    // The glass's own darkened edge, then the eye box's sheet with its clear hole slid off the middle.
    const edge = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    edge.addColorStop(0.78, 'rgba(0,0,0,0)');
    edge.addColorStop(0.93, 'rgba(0,0,0,0.45)');
    edge.addColorStop(1, 'rgba(0,0,0,0.95)');
    g.fillStyle = edge;
    g.fillRect(0, 0, c.width, c.height);
    const [hx, hy] = [cx + this.eyeBox.x * r, cy + this.eyeBox.y * r];
    const shade = g.createRadialGradient(hx, hy, 0, hx, hy, r * EYE_BOX.full);
    for (let i = 0; i <= 8; i++) {
      const at = EYE_BOX.clear + ((EYE_BOX.full - EYE_BOX.clear) * i) / 8;
      shade.addColorStop(at / EYE_BOX.full, `rgba(0,0,0,${(eyeBoxShade(at) * this.eyeBox.dark).toFixed(3)})`);
    }
    g.fillStyle = shade;
    g.fillRect(0, 0, c.width, c.height);
    g.restore();
    // The surround: everything outside the glass.
    g.fillStyle = scoped ? '#000' : 'rgba(0,0,0,0.9)';
    g.beginPath();
    g.rect(0, 0, c.width, c.height);
    g.arc(cx, cy, r, 0, Math.PI * 2, true);
    g.fill();
    return { image: c, opacity: scoped ? this.scopeLevel : Number(this.optic.style.getPropertyValue('--o') || 1) };
  }
  private scopePicture: HTMLCanvasElement | null = null;

  /** A real optic's view (game/opticView.ts): the glass's radius as a share of the half-height, or null. */
  private readonly optic = this.$('optic');
  private opticKey = '';
  /** The optic's glass, its radius as a share of the view's half-height. */
  private lens = 0;
  setOptic(o: { lens: number; blend: number; reticle: string; marks?: readonly HoldoverMark[] } | null): void {
    if (o) {
      drawHoldover(this.$('optic-holdover'), o.marks ?? [], 1.4);
      // Holdover marks take the place of the duplex's two plain hash marks below the centre.
      this.optic.classList.toggle('holdover-on', !!o.marks?.length);
    }
    // (A share of this view's own half-height: at one screen a view is only a part of the window.)
    const half = o && this.root.classList.contains('hud-split') ? this.size().h / 2 : 0;
    const key = o ? `${o.lens.toFixed(4)}|${o.blend.toFixed(3)}|${o.reticle}|${half}` : '';
    if (key === this.opticKey) return;
    this.opticKey = key;
    this.optic.hidden = !o;
    if (!o) return;
    this.lens = o.lens;
    this.optic.style.setProperty('--r', half ? `${(o.lens * half).toFixed(1)}px` : `${(o.lens * 50).toFixed(3)}vh`);
    // The shade and reticle come in over the second half of the eye's move (a fade, never a flash).
    this.optic.style.setProperty('--o', Math.max(0, Math.min(1, (o.blend - 0.4) / 0.6)).toFixed(3));
    this.optic.dataset.reticle = o.reticle;
  }

  /** While out of play: what you're watching ("Watching Ana", "Free camera") and the controls for it (null hides it). */
  setSpectating(title: string | null, hint = ''): void {
    let el = this.$('spectating');
    if (!el) {
      if (!title) return;
      el = document.createElement('div');
      el.id = 'spectating';
      el.innerHTML = '<b></b><small></small>';
      this.root.append(el);
    }
    el.hidden = !title;
    if (!title) return;
    const [b, small] = [el.querySelector('b')!, el.querySelector('small')!];
    if (b.textContent !== title) b.textContent = title;
    if (small.textContent !== hint) small.textContent = hint;
  }

  /** The kill cam's banner: who killed you, with what, and the health they have left (null hides it). */
  setKillCam(k: { name: string; color: string; weapon: string; hp: number | null; team?: number; skip?: string } | null): void {
    let el = this.$('killcam');
    if (!el) {
      if (!k) return;
      el = document.createElement('div');
      el.id = 'killcam';
      this.root.append(el);
    }
    el.hidden = !k;
    if (!k) return;
    const key = `${k.name}|${k.color}|${k.weapon}|${k.hp}|${k.team ?? -1}|${k.skip ?? ''}`;
    if (el.dataset.key === key) return;
    el.dataset.key = key;
    el.innerHTML = `<small>Killed by</small> <b style="color:${escapeHtml(k.color)}">${teamSymbolSvg(k.team ?? -1)}${escapeHtml(k.name)}</b> <span class="kc-w"></span>${k.hp === null ? '' : ` <span class="kc-hp">${k.hp > 0 ? `${k.hp} HP left` : 'down'}</span>`}<em>${escapeHtml(k.skip ?? (touchHints() ? 'Camera: skip' : 'Click or Space: skip'))}</em>`;
    const icon = weaponIcon(k.weapon);
    const slot = el.querySelector('.kc-w')!;
    slot.textContent = weaponLabel(k.weapon);
    if (icon) {
      icon.title = weaponLabel(k.weapon);
      slot.replaceChildren(icon);
    }
  }

  /** Out of play (dead, or spectating): the crosshair goes. */
  setWatching(on: boolean): void {
    if (this.root.classList.contains('watching') !== on) this.root.classList.toggle('watching', on);
  }

  /**
   * Aiming down the sights (0..1): the crosshair fades out. `dot`: the HUD's own aim dot takes its place, for a gun
   * with neither sights nor an optic (game/optics.ts); iron sights show none (the front sight is the aim) and a red
   * dot's or a holographic sight's mark is drawn on its glass (game/opticHousing.ts).
   */
  setAds(amount: number, dot = true): void {
    let mark = this.$('reddot');
    if (!mark) {
      mark = document.createElement('div');
      mark.id = 'reddot';
      this.$('crosshair')?.after(mark);
    }
    const on = dot && amount > 0.6;
    setStyle(mark, 'opacity', on ? opacityText((amount - 0.6) / 0.3) : '0');
    const cross = this.$('crosshair');
    // Through an optic its reticle is the aim (the crosshair would sit on top of it).
    if (cross) setStyle(cross, 'opacity', this.optic.hidden ? opacityText(1 - amount * 1.6) : '0');
  }

  /**
   * Breath meter under the scope (spent: it has to recover before you can hold again), with the key that holds it: this
   * player's own, none where a controller's L3 swaps the shoulder instead (`overShoulder`: input.ts).
   */
  setBreath(breath: number, spent: boolean, overShoulder: boolean): void {
    const key = this.keyOf('sprint');
    const label = overShoulder && key === PAD_HINTS.sprint ? '' : `${key}: hold breath`;
    for (const el of [this.scope, this.optic]) {
      if (el.hidden) continue;
      el.style.setProperty('--breath', `${Math.round(breath * 100)}%`);
      setText(el.querySelector<HTMLElement>('.hold')!, label);
      el.classList.toggle('spent', spent);
    }
  }

  private bannerOwn = false;
  /** How the match ended, between matches (the banner, and the final board's top line). */
  private result = '';

  setStatus(phase: MatchPhase, timeLeft: number, alive: boolean, winner: string | null, outcome: 'victory' | 'defeat' | null = null, why: EndReason | null = null, newcomer = false): void {
    const m = Math.floor(timeLeft / 60);
    const s = String(timeLeft % 60).padStart(2, '0');
    setText(this.timer, phase === 'intermission' ? 'Intermission' : phase === 'waiting' || phase === 'countdown' ? '' : timeLeft ? `${m}:${s}` : '');
    // The start countdown: a big 3, 2, 1 (then "Go!" from flashGo).
    if (phase === 'countdown') {
      this.countdown.hidden = false;
      this.countdown.classList.remove('go');
      setText(this.countdown, String(Math.max(1, timeLeft)));
      // Under the number: the map and mode, and the goal (it fades out with "Go!").
      this.countdownInfo.hidden = !this.countdownInfo.querySelector('b')!.textContent;
      this.countdownInfo.classList.remove('go');
    } else if (performance.now() > this.goUntil) {
      setHidden(this.countdown, true);
      setHidden(this.countdownInfo, true);
    }
    this.result = phase !== 'intermission' ? '' : outcome === 'victory' ? 'Mission complete' : outcome === 'defeat' ? this.defeatLabel : `${winner ? `${winner} wins the match` : 'Match over'}${why ? WIN_WHY[why] : ''}`;
    if (phase === 'waiting') setText(this.banner, 'Waiting for players…');
    else if (phase === 'countdown') setText(this.banner, '');
    else if (phase === 'intermission') setText(this.banner, this.result);
    else setText(this.banner, alive ? '' : newcomer && this.waitLabel === OUT_THIS_ROUND ? JOINS_NEXT_ROUND : this.waitLabel);
    // Your own wait stands in your own view; the rest is the whole screen's (split screen: style.css `#banner.own`).
    const own = phase === 'playing' && !alive;
    if (this.bannerOwn !== own) this.banner.classList.toggle('own', (this.bannerOwn = own));
  }

  /** "Go!" as the countdown ends. */
  flashGo(): void {
    this.countdown.hidden = false;
    this.countdown.textContent = 'Go!';
    this.countdown.classList.add('go');
    this.countdownInfo.classList.add('go');
    this.goUntil = performance.now() + 900;
    setTimeout(() => {
      if (performance.now() >= this.goUntil) this.countdown.hidden = this.countdownInfo.hidden = true;
    }, 950);
  }

  /** The loading screen's card (the map, its mode, the match's goal) and bar. */
  setLoadingCard(card: Parameters<typeof setLoadingCard>[0]): void {
    setLoadingCard(card);
  }

  setLoadingProgress(progress: number): void {
    setLoadingProgress(progress);
  }

  /** The loading screen's line under the bar (game/spawnView.ts). */
  setLoadingDetail(text: string): void {
    setLoadingDetail(text);
  }

  /**
   * Partway through loading the match's info and the Tab board join the loading screen (style.css `#hud.ls-staged`):
   * the board sits under the card, over the screen.
   */
  stageLoading(on: boolean): void {
    this.root.classList.toggle('ls-staged', on);
  }

  /** The loading screen fades out (into the countdown); the board goes with it. */
  endLoading(): void {
    if (this.loading.hidden || this.loading.classList.contains('ls-out')) return;
    this.loading.classList.add('ls-out');
    window.setTimeout(() => {
      // (Up again meanwhile, for another match: showLoadingScreen took the class off. It stays.)
      if (!this.loading.classList.contains('ls-out')) return;
      this.loading.hidden = true;
      this.loading.classList.remove('ls-out');
      this.root.classList.remove('ls-staged');
    }, loadingFadeMs());
  }

  /** The line under the countdown's big number: the map and mode, and the goal in a few words. */
  setCountdownInfo(head: string, goal: string): void {
    this.countdownInfo.querySelector('b')!.textContent = head;
    this.countdownInfo.querySelector('span')!.textContent = goal;
  }

  /** Shown while you are dead ("Respawning…", or "Next round" in Elimination). */
  waitLabel = 'Respawning…';
  /** You have turned (claws.ts): the weapon in hand is your claws. */
  clawed = false;
  /** The banner when the players lose together (matchGoal.ts defeatLine). */
  defeatLabel = 'Mission failed';

  kill(killer: number | null, victim: number, weapon: string, localSlot: number, headshot = false, teamKill = false, assisters: readonly number[] = []): void {
    weapon = this.struckWith(killer, weapon);
    const line = document.createElement('div');
    const color = (slot: number | null) => (slot === null ? '#ccc' : this.nameColor(slot, localSlot));
    // With Ranks & badges on, the rank badge and title before the name (feedName; a rank-up redraws it: feedRankUp).
    const name = (slot: number | null) => `<span style="color:${color(slot)}"${slot === null ? '' : ` data-rs="${slot}"`}>${this.feedName(slot)}</span>`;
    line.innerHTML = killer === null ? `${name(victim)}\u00a0${HAZARD_DEATHS[weapon] ?? 'blew themselves up'}` : `${name(killer)} <small>${escapeHtml(weaponLabel(weapon))}</small> ${name(victim)}`;
    // Weapon icon between the names (reference board), rendered from the weapon's model.
    const icon = killer !== null ? weaponIcon(weapon) : null;
    const label = line.querySelector('small');
    if (icon && label) {
      icon.title = weaponLabel(weapon);
      label.replaceWith(icon);
    }
    // Assists (every mode): the latest assister small after the killer ("+ Name", "+2" more), before the weapon.
    const assist = killer !== null && !teamKill ? assisters[0] : undefined;
    if (assist !== undefined) {
      const more = assisters.length > 1 ? ` +${assisters.length - 1}` : '';
      const tag = document.createElement('span');
      tag.className = 'feed-as';
      tag.title = `Assist${assisters.length > 1 ? 's' : ''}: ${assisters.map((s) => this.name(s)).join(', ')}`;
      tag.innerHTML = `+ ${name(assist)}${more}`;
      line.firstElementChild?.after(tag);
    }
    if (killer === localSlot || victim === localSlot || (assist !== undefined && assisters.includes(localSlot))) line.style.outline = '1px solid rgba(255,255,255,0.5)';
    if (headshot && killer !== null && !teamKill) line.insertAdjacentHTML('beforeend', ' <b class="hs" title="Headshot">✛</b>');
    // A team kill (friendly fire): a TK tag and the warning style, for everyone who sees the feed.
    if (teamKill && killer !== null) {
      line.classList.add('tk');
      line.insertAdjacentHTML('afterbegin', '<b class="tk-tag" title="Team kill">TK</b> ');
    }
    this.feed.prepend(line);
    this.trimFeed();
    window.setTimeout(() => line.remove(), 5000);
  }

  /** The feed keeps its newest lines: 5, or 3 on a phone sideways or in a small window (feedLimit.ts). */
  private trimFeed(): void {
    const keep = feedLines(isTouchDevice(), window.innerHeight, this.root.classList.contains('hud-split') ? undefined : window.innerWidth);
    while (this.feed.children.length > keep) this.feed.lastChild?.remove();
  }

  /** A slot changed hands mid-match: "Ana joined, replacing Mildred" (a player joined), or "Mildred took over for Ana" (they left). */
  takeover(slot: number, to: string, from: string, bot: boolean): void {
    const line = document.createElement('div');
    const color = this.nameColor(slot);
    line.className = 'say takeover';
    line.innerHTML = `<span style="color:${color}">${escapeHtml(to)}</span> ${bot ? 'took over for' : 'joined, replacing'} <span style="color:${color}">${escapeHtml(from)}</span>`;
    this.feed.prepend(line);
    this.trimFeed();
    window.setTimeout(() => line.remove(), 6000);
  }

  /** A line from the match itself in the feed: what the host changed ("Host set teams to 8v8"). */
  note(text: string): void {
    const line = document.createElement('div');
    line.className = 'say note';
    line.textContent = text;
    this.feed.prepend(line);
    this.trimFeed();
    window.setTimeout(() => line.remove(), 6000);
  }

  /** A quick message in the feed: "Name: Enemy spotted!". */
  say(slot: number, text: string): void {
    if (!text) return;
    const line = document.createElement('div');
    const color = this.nameColor(slot);
    line.className = 'say';
    line.innerHTML = `<span style="color:${color}">${escapeHtml(this.name(slot))}:</span> ${escapeHtml(text)}`;
    this.feed.prepend(line);
    this.trimFeed();
    window.setTimeout(() => line.remove(), 6000);
  }

  /** The quick-message menu (B): the numbered messages, or hidden. */
  setMessageMenu(open: boolean, messages: readonly string[]): void {
    let el = document.getElementById('msg-menu');
    if (!el) {
      el = document.createElement('div');
      el.id = 'msg-menu';
      el.hidden = true;
      this.root.append(el);
    }
    // (Drawn again each time: the keys it names follow Options → Controls.)
    if (open && el.hidden !== false) {
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
      el.innerHTML = `<b>Quick message</b><div class="msg-cols">${messages.map((m, i) => `<div><kbd>${keys[i] ?? ''}</kbd> ${escapeHtml(m)}</div>`).join('')}</div><small>1 &amp; 7 also order your team's bots · ${escapeHtml(hintKey('ping'))}: ping · ${escapeHtml(hintKey('dance'))}: dance · ${escapeHtml(hintKey('quickMessage'))}: close · ${escapeHtml(hintKey('chat'))}: type</small>`;
    }
    setHidden(el, !open);
    this.root.classList.toggle('msg-up', open);
  }

  /** Active objectives, plus completed/failed ones while they fade out. */
  setObjectives(list: { text: string; state: 'active' | 'complete' | 'failed' | 'gone' }[]): void {
    const key = JSON.stringify(list);
    if (key === this.lastObjectives) return;
    this.lastObjectives = key;
    this.objectives.innerHTML = list.map((o) => `<div class="${o.state}">${escapeHtml(o.text)}</div>`).join('');
  }

  private linesKey = '';
  private linesIn: HTMLElement | null = null;
  /** Several players on this screen: the map's countdowns and objectives once for everyone (style.css #four-lines). */
  shareMapLines(): void {
    const el = this.compact ? document.getElementById('four-lines') : null;
    const key = `${this.lastTimers}\n${this.lastObjectives}`;
    if (key === this.linesKey && el === this.linesIn) return;
    this.linesKey = key;
    this.linesIn = el;
    if (el) el.innerHTML = `${this.scTimers.innerHTML.replaceAll('<div>', '<div class="timer">')}${this.objectives.innerHTML}`;
    // (Lines at the strip: the feed and the messages make room, style.css. In three players' shared quarter they don't.)
    this.root.classList.toggle('lines-on', !!el?.firstChild && el.parentElement === this.root);
  }

  /**
   * A message that counts down (null: over). It gives way: while another message is on the line (a flag taken, the last
   * round) it waits, and one that comes takes the line from it.
   */
  setCountMessage(text: string | null): void {
    if (text === this.countText) return;
    const on = this.message.classList.contains('on');
    const ours = on && this.countText !== null && this.message.textContent === this.countText;
    this.countText = text;
    if (text === null) {
      if (ours) this.message.classList.remove('on');
    } else if (ours || !on) this.showMessage(text, 3);
  }

  private countText: string | null = null;

  showMessage(text: string, seconds: number): void {
    this.message.textContent = text;
    this.message.classList.add('on');
    clearTimeout(this.messageTimer);
    this.messageTimer = window.setTimeout(() => this.message.classList.remove('on'), seconds * 1000);
  }

  /** "[E] Open the gate" under the crosshair; `denied` shows a refusal (locked). */
  /** The use prompt (its key: F by default), and optionally a second key to show beside it (H: the vehicle camera). */
  /** What the Use prompt shows as its key: this player's own (a further player on the screen plays a controller: seatPlayer.ts). */
  useKey: () => string = () => hintKey('use');
  /** The same for the weapon panel's hints (fire mode, planting a shield, throwing); '' where their controller has no button. */
  keyOf(action: string): string {
    return ownKey(action);
  }

  /** `plain`: a line Use has no part in (the parachute's), without its key in front. */
  setPrompt(text: string | null, denied = false, hint?: { key: string; text: string }, plain = false): void {
    const use = text === null || denied || plain ? '' : this.useKey();
    const key = `${text}|${denied}|${hint?.key}|${hint?.text}|${use}`;
    if (key === this.lastPrompt) return;
    this.lastPrompt = key;
    this.prompt.classList.toggle('denied', denied);
    const extra = hint ? `<span class="prompt-hint"><kbd>${escapeHtml(hint.key)}</kbd>${escapeHtml(hint.text)}</span>` : '';
    this.prompt.innerHTML = text === null ? '' : denied ? escapeHtml(text) : `${use && `<kbd>${escapeHtml(use)}</kbd>`}${escapeHtml(text)}${extra}`;
  }

  setTimers(lines: string[]): void {
    const key = lines.join('|');
    if (key === this.lastTimers) return;
    this.lastTimers = key;
    this.scTimers.innerHTML = lines.map((l) => `<div>${escapeHtml(l)}</div>`).join('');
  }

  /** Objective marker at screen position (CSS px), or hidden. */
  setMarker(at: { x: number; y: number; dist: number } | null): void {
    setHidden(this.marker, !at);
    if (!at) return;
    this.marker.style.left = `${at.x}px`;
    this.marker.style.top = `${at.y}px`;
    setText(this.marker.querySelector('span')!, `${Math.round(at.dist)} m`);
  }

  /** This player's hits, killings and broken armour, from the match's events (hitMarks.ts); drawn when their message is read (settleHits). */
  private readonly marks = new HitMarks();
  /** An event of the match, for the player in slot `me` (every player on the screen has a HUD of their own). */
  hitEvent(ev: GameEvent, me: number, guarded: (slot: number) => boolean): void {
    this.marks.event(ev, me, guarded);
  }
  /** A message of the match is read to its end: its marks, at once. */
  settleHits(now: number): void {
    const m = this.marks.take(now);
    if (!m) return;
    if (m.kill) this.killConfirm(m.kill);
    // (The armour's brackets come apart: not the whole ones under them.)
    if (m.broke) this.armorBreak();
    if (m.hit && !(m.broke && m.hit === 'armor')) this.hit(m.hit);
  }

  /**
   * Hit confirmation on the crosshair, told apart by shape (GUNPLAY_SPEC §21): white ticks for the body, with an amber
   * chevron for a head, blue corner brackets for armour, a gold ring when a shield took it. The last kill's X fades by
   * itself (killConfirm): no hit waits for it.
   */
  hit(kind: HitKind = 'body'): void {
    if (this.emp.out) return;
    const el = this.hitmarker;
    // Restart the pop animation on every hit. (It keeps its kind as it fades: an armour mark must not go out as ticks.)
    el.classList.remove('on', 'head', 'armor', 'shield');
    void el.offsetWidth;
    el.classList.add('on');
    if (kind !== 'body') el.classList.add(kind);
    clearTimeout(this.hitTimer);
    this.hitTimer = window.setTimeout(() => el.classList.remove('on'), kind === 'head' ? 220 : 140);
  }

  /** A round of theirs broke someone's armour: the brackets part outward (style.css `#armor-break`; calm: they stay put). */
  armorBreak(): void {
    if (this.emp.out) return;
    this.hitmarker.classList.remove('on', 'armor');
    this.breakmarker.classList.remove('on');
    void this.breakmarker.offsetWidth;
    this.breakmarker.classList.add('on');
    clearTimeout(this.breakTimer);
    this.breakTimer = window.setTimeout(() => this.breakmarker.classList.remove('on'), ARMOR_BREAK_MS);
  }

  /**
   * Your assist (every mode): a quiet "Assist" under the crosshair that eases in and out (no flash, no pop; the
   * same with Reduce flashing on). Progression never interrupts play: what it's worth shows after the match.
   */
  assistNote(): void {
    let el = this.assistEl;
    if (!el) {
      el = this.assistEl = document.createElement('div');
      el.id = 'assist-note';
      el.textContent = 'Assist';
      this.root.append(el);
    }
    el.classList.add('on');
    clearTimeout(this.assistTimer);
    this.assistTimer = window.setTimeout(() => el.classList.remove('on'), 1100);
  }
  private assistEl: HTMLElement | null = null;
  private assistTimer = 0;

  /** Kill confirmation: a red X that goes outward as it fades, bigger with each kill in a row (`multi`, from 1). Its own element: hits show over it. */
  killConfirm(multi: number): void {
    if (this.emp.out) return;
    const el = this.killmarker;
    el.classList.remove('on');
    void el.offsetWidth;
    el.dataset.multi = String(Math.min(4, Math.max(1, multi)));
    el.classList.add('on');
    clearTimeout(this.killTimer);
    this.killTimer = window.setTimeout(() => el.classList.remove('on'), 380 + Math.min(3, multi - 1) * 60);
  }

  /**
   * You took damage: the screen edge flashes red, with an arc pointing at the
   * attacker when we know where it came from (radians, 0 = straight ahead, + = right).
   * With Reduce flashing on it is a duller red that eases in and holds under fire (hurtVignette.ts); `tickHurt`
   * draws it each frame.
   */
  hurt(direction: number | null, amount: number): void {
    // (Less health than before because a Rewind Mine gave them their health of 3 s ago: nobody hit them.)
    if (this.rewoundLoss) {
      this.rewoundLoss = false;
      return;
    }
    const el = this.$('hurt');
    if (!el) return;
    el.style.setProperty('--hurt-dir', `${direction ?? 0}rad`);
    el.classList.toggle('dir', direction !== null);
    this.hurtFade.hit(amount, performance.now());
    this.tickHurt();
  }
  private readonly hurtFade = new HurtFade();
  /** The vignette's look shown now, and its pictures (made when first shown). */
  private hurtLook: 'classic' | 'calm' | null = null;
  private readonly hurtPictures: Partial<Record<'classic' | 'calm', HTMLCanvasElement>> = {};

  private hurtPicture(look: 'classic' | 'calm'): HTMLCanvasElement {
    return (this.hurtPictures[look] ??= paintVignette(HURT_LOOKS[look]));
  }

  /** The hurt vignette this frame: its look (Reduce flashing) and how strong it is now. */
  tickHurt(): void {
    const el = this.$('hurt');
    if (!el) return;
    const look = reduceFlashing() ? 'calm' : 'classic';
    if (look !== this.hurtLook) {
      this.hurtLook = look;
      el.style.backgroundImage = `url(${this.hurtPicture(look).toDataURL()})`;
    }
    const level = this.hurtFade.update(performance.now(), look === 'calm');
    const shown = level > 0.002 ? level.toFixed(3) : '0';
    if (shown !== this.hurtShown) el.style.opacity = this.hurtShown = shown;
  }
  private hurtShown = '';

  /**
   * A hold to use (sim/holdUse.ts: resupplying, healing): a ring round the crosshair that fills as it runs, with what
   * it is under it. Steady (no blinking); null hides it.
   */
  setHold(label: string | null, progress: number): void {
    if (label === null) {
      if (this.holdEl && !this.holdEl.hidden) this.holdEl.hidden = true;
      return;
    }
    if (!this.holdEl) {
      this.holdEl = document.createElement('div');
      this.holdEl.id = 'hold-ring';
      this.holdEl.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle class="track" cx="32" cy="32" r="${HOLD_RING_R}"/><circle class="fill" cx="32" cy="32" r="${HOLD_RING_R}" stroke-dasharray="${HOLD_RING_LEN.toFixed(2)}"/></svg><span></span>`;
      (this.$('hud') ?? document.body).append(this.holdEl);
    }
    this.holdEl.hidden = false;
    const span = this.holdEl.querySelector('span')!;
    if (span.textContent !== label) span.textContent = label;
    const left = (HOLD_RING_LEN * (1 - Math.max(0, Math.min(1, progress)))).toFixed(2);
    const fill = this.holdEl.querySelector<SVGCircleElement>('circle.fill')!;
    if (fill.getAttribute('stroke-dashoffset') !== left) fill.setAttribute('stroke-dashoffset', left);
  }
  private holdEl: HTMLElement | null = null;

  private readonly reloadEl = this.$('reload-bar');
  private readonly reloadWord = this.reloadEl?.querySelector('small');
  private readonly reloadLoad = this.reloadEl?.querySelector('i');
  private readonly reloadChamber = this.reloadEl?.querySelector('b');
  private barLoad = -1;
  private barChamber = -1;
  private barMark = -1;

  /**
   * The reload's thin bar along the ammo panel's bottom (reloadShown.ts): filled orange up to `mark`, where a notch
   * stands and the chambering's brighter part begins. Null hides it. Only transforms change with it, and only by a
   * step that shows; "Reloading…" stays for a screen reader.
   */
  private reloadBar(bar: { fill: number; mark: number } | null): void {
    const el = this.reloadEl;
    if (!el) return;
    setHidden(el, !bar);
    if (this.reloadWord) setText(this.reloadWord, bar ? 'Reloading…' : '');
    if (!bar) return;
    const mark = Math.round(bar.mark * 1000) / 1000;
    if (mark !== this.barMark) {
      this.barMark = mark;
      el.classList.toggle('chambers', mark < 1);
      this.reloadChamber!.style.left = `${mark * 100}%`;
    }
    const load = Math.round(Math.min(bar.fill, mark) * 250) / 250;
    if (load !== this.barLoad) {
      this.barLoad = load;
      this.reloadLoad!.style.transform = `scaleX(${load})`;
    }
    const chamber = mark < 1 ? Math.round(Math.max(0, (bar.fill - mark) / (1 - mark)) * 100) / 100 : 0;
    if (chamber !== this.barChamber) {
      this.barChamber = chamber;
      this.reloadChamber!.style.setProperty('--at', String(chamber));
    }
  }

  /**
   * A charge weapon's charge (the Hyper Lumen; 0..1, null hides it): a thin bar under the crosshair that fills as the
   * trigger is held, brighter once full. Steady: no blink, no pulse.
   */
  setCharge(progress: number | null): void {
    if (progress === null || progress <= 0) {
      if (this.chargeEl && !this.chargeEl.hidden) this.chargeEl.hidden = true;
      return;
    }
    if (!this.chargeEl) {
      this.chargeEl = document.createElement('div');
      this.chargeEl.id = 'charge-bar';
      this.chargeEl.innerHTML = '<i></i>';
      (this.$('hud') ?? document.body).append(this.chargeEl);
    }
    this.chargeEl.hidden = false;
    const p = Math.min(1, progress);
    const w = `${Math.round(p * 100)}%`;
    const fill = this.chargeEl.firstElementChild as HTMLElement;
    if (fill.style.width !== w) fill.style.width = w;
    this.chargeEl.classList.toggle('full', p >= 1);
  }
  private chargeEl: HTMLElement | null = null;

  /**
   * The low-health warning's HUD parts (lowHealth.ts): the health bar's slow pulse (`pulse` 0..1, at most once a
   * second, low contrast) and the screen edge's darkening (`edge` 0..1, a near-black, not a red), which running out of
   * air shares (game/dive.ts).
   */
  setLowHealth(edge: number, pulse: number): void {
    const shown = edge > 0.002 ? edge.toFixed(3) : '0';
    if (shown !== this.lowShown) {
      this.lowShown = shown;
      if (!this.lowEl && edge > 0.002) {
        this.lowEl = document.createElement('div');
        this.lowEl.id = 'low-health';
        this.lowEl.style.backgroundImage = `url(${paintVignette(LOW_HEALTH_LOOK).toDataURL()})`;
        (this.$('hud') ?? document.body).prepend(this.lowEl);
      }
      if (this.lowEl) this.lowEl.style.opacity = shown;
    }
    const p = pulse > 0.002 ? pulse.toFixed(2) : '0';
    if (p !== this.lowPulse) {
      this.lowPulse = p;
      this.healthBar.style.setProperty('--low-pulse', p);
      this.healthBar.classList.toggle('pulse', pulse > 0.002);
    }
  }
  private lowEl: HTMLElement | null = null;
  private lowShown = '';
  private lowPulse = '';

  /** The low-health edge as drawn now (the flicker check draws it over its frames). */
  lowHealthOverlay(): { image: HTMLCanvasElement; opacity: number } {
    return { image: (this.lowPicture ??= paintVignette(LOW_HEALTH_LOOK)), opacity: Number(this.lowShown || 0) };
  }
  private lowPicture: HTMLCanvasElement | null = null;

  /**
   * A Rewind Mine under you (its `rewind` event): `back`, you are where you were 3 s ago. A violet tint at the screen's
   * edges, and by the health bar "⟲ 3 s" with an arrow up or down and by how much your health changed; not `back`, no
   * place was free: the same sign struck through and no tint. Shapes and words: nothing hangs on the colour.
   */
  rewound(back: boolean): void {
    if (back) {
      this.rewoundNow = true;
      this.rewoundAt = performance.now();
    } else this.badge('⟲ ✕', 'no place free');
  }
  private rewoundNow = false;
  private rewoundLoss = false;
  private rewoundAt = -Infinity;
  private hpShown = 0;
  private rewoundEl: HTMLElement | null = null;
  private rewoundShown = '';
  private badgeEl: HTMLElement | null = null;
  private badgeUntil = 0;

  /** The first health shown after it: by how much it changed. */
  private tellRewound(by: number): void {
    this.rewoundNow = false;
    this.rewoundLoss = by < 0;
    this.badge('⟲ 3 s', by > 0 ? `▲ ${by}` : by < 0 ? `▼ ${-by}` : '');
  }

  private badge(sign: string, more: string): void {
    if (!this.badgeEl) {
      this.badgeEl = document.createElement('span');
      this.badgeEl.id = 'rewound';
      this.badgeEl.setAttribute('role', 'status');
      (this.healthBar.closest('.vit-row') ?? this.$('vitals') ?? document.body).append(this.badgeEl);
    }
    setText(this.badgeEl, more ? `${sign} ${more}` : sign);
    this.badgeEl.hidden = false;
    this.badgeUntil = performance.now() + 2200;
  }

  /** Its tint and its sign this frame. */
  tickRewound(): void {
    const now = performance.now();
    this.rewoundLoss = false;
    if (this.badgeEl && !this.badgeEl.hidden && now > this.badgeUntil) this.badgeEl.hidden = true;
    const level = rewoundLevel(now - this.rewoundAt, reduceFlashing());
    const shown = level > 0.002 ? level.toFixed(3) : '0';
    if (shown === this.rewoundShown || (!this.rewoundEl && level <= 0.002)) return;
    if (!this.rewoundEl) {
      this.rewoundEl = document.createElement('div');
      this.rewoundEl.id = 'rewound-edge';
      this.rewoundEl.style.backgroundImage = `url(${this.rewoundOverlay().image.toDataURL()})`;
      (this.$('hud') ?? document.body).prepend(this.rewoundEl);
    }
    this.rewoundShown = shown;
    this.rewoundEl.style.opacity = shown;
  }

  /** That tint as drawn now (the flicker check draws it over its frames). */
  rewoundOverlay(): { image: HTMLCanvasElement; opacity: number } {
    return { image: (this.rewoundPicture ??= paintVignette(REWOUND_LOOK)), opacity: Number(this.rewoundShown || 0) };
  }
  private rewoundPicture: HTMLCanvasElement | null = null;

  /** You took a heavy hit (content/match-play.json heavyHit): the screen's edges darken for a moment (hurtVignette.ts HeavyFade). */
  heavyHit(amount: number): void {
    this.heavyFade.hit(amount, performance.now());
    this.tickHeavy();
  }
  private readonly heavyFade = new HeavyFade();
  private heavyEl: HTMLElement | null = null;
  private heavyShown = '';
  private heavyPicture: HTMLCanvasElement | null = null;

  /** The heavy-hit edge this frame. */
  tickHeavy(): void {
    const level = this.heavyFade.update(performance.now(), reduceFlashing());
    if (!this.heavyEl && level <= 0.002) return;
    if (!this.heavyEl) {
      this.heavyEl = document.createElement('div');
      this.heavyEl.id = 'heavy-hit';
      this.heavyPicture ??= paintVignette(HEAVY_LOOK);
      this.heavyEl.style.backgroundImage = `url(${this.heavyPicture.toDataURL()})`;
      (this.$('hud') ?? document.body).append(this.heavyEl);
    }
    const shown = level > 0.002 ? level.toFixed(3) : '0';
    if (shown === this.heavyShown) return;
    this.heavyShown = shown;
    this.heavyEl.style.opacity = shown;
    // A small kick inward with the hit (none with flashing reduced: the edge only eases).
    this.heavyEl.style.transform = reduceFlashing() ? '' : `scale(${(1 + level * 0.04).toFixed(3)})`;
  }

  /** The heavy-hit edge as drawn now (the flicker check draws it over its frames). */
  heavyOverlay(): { image: HTMLCanvasElement; opacity: number } {
    return { image: (this.heavyPicture ??= paintVignette(HEAVY_LOOK)), opacity: this.heavyFade.level };
  }

  /** The hurt vignette as drawn now (the flicker check draws it over its frames). */
  hurtOverlay(): { image: HTMLCanvasElement; opacity: number } {
    return { image: this.hurtPicture(this.hurtLook ?? 'classic'), opacity: this.hurtFade.level };
  }

  /**
   * Night sight (game/nightSightCue.ts; docs/LOOK.md, "Night sight"): the "eyes adjusting" cue, a soft green-blue
   * vignette (`cue` 0..1, eased by the cue itself: never a flash), and the night-sight icon by the health readout while
   * it's on, its eye filling with the strength (`strength` 0..1). Both steady: nothing blinks.
   */
  setNightSight(strength: number, cue: number, calm: boolean): void {
    const look = calm ? 'calm' : 'full';
    const shown = cue > 0.002 ? cue.toFixed(3) : '0';
    if (!this.nightCueEl && cue > 0.002) {
      this.nightCueEl = document.createElement('div');
      this.nightCueEl.id = 'night-cue';
      (this.$('hud') ?? document.body).prepend(this.nightCueEl);
    }
    if (this.nightCueEl && look !== this.nightCueLook) {
      this.nightCueLook = look;
      this.nightCueEl.style.backgroundImage = `url(${this.nightCuePicture(look).toDataURL()})`;
    }
    if (this.nightCueEl && shown !== this.nightCueShown) this.nightCueEl.style.opacity = this.nightCueShown = shown;
    const fill = strength > 0.02 ? Math.round(Math.min(1, strength) * 20) / 20 : 0;
    if (fill === this.nightIconFill) return;
    this.nightIconFill = fill;
    if (!this.nightIconEl && fill > 0) {
      const el = document.createElement('span');
      el.id = 'night-sight';
      el.title = 'Night sight';
      el.setAttribute('role', 'img');
      // An eye: its outline, and an iris that fills from below with night sight's strength (a clip rect).
      el.innerHTML = `<svg viewBox="0 0 24 16" aria-hidden="true"><defs><clipPath id="ns-fill"><rect x="0" y="16" width="24" height="0"/></clipPath></defs><path class="lid" d="M1 8 C5 1.5 19 1.5 23 8 C19 14.5 5 14.5 1 8 Z"/><circle class="iris" cx="12" cy="8" r="4.6"/><circle class="full" cx="12" cy="8" r="4.6" clip-path="url(#ns-fill)"/><circle class="pupil" cx="12" cy="8" r="1.6"/></svg>`;
      (this.healthBar.closest('.vit-row') ?? this.$('vitals') ?? document.body).append(el);
      this.nightIconEl = el;
    }
    if (!this.nightIconEl) return;
    this.nightIconEl.hidden = fill === 0;
    this.nightIconEl.setAttribute('aria-label', `Night sight ${Math.round(fill * 100)} %`);
    const rect = this.nightIconEl.querySelector('rect')!;
    rect.setAttribute('y', (16 - 16 * fill).toFixed(1));
    rect.setAttribute('height', (16 * fill).toFixed(1));
  }
  private nightCueEl: HTMLElement | null = null;
  private nightCueLook: 'full' | 'calm' | null = null;
  private nightCueShown = '';
  private nightIconEl: HTMLElement | null = null;
  private nightIconFill = -1;
  private readonly nightCuePictures: Partial<Record<'full' | 'calm', HTMLCanvasElement>> = {};
  private nightCuePicture(look: 'full' | 'calm'): HTMLCanvasElement {
    return (this.nightCuePictures[look] ??= paintVignette(NIGHT_CUE_LOOKS[look]));
  }

  /** Night sight's cue as drawn now (the flicker check draws it over its frames). */
  nightCueOverlay(): { image: HTMLCanvasElement; opacity: number } {
    return { image: this.nightCuePicture(this.nightCueLook ?? (reduceFlashing() ? 'calm' : 'full')), opacity: Number(this.nightCueShown || 0) };
  }

  /** "HEADSHOT" call-out for a kill you made with a head hit. */
  headshot(): void {
    const el = this.$('headshot');
    if (!el) return;
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
  }

  /**
   * The Tab / end-of-round scoreboard. Drawn when it opens, then patched at
   * most 4 times a second while it stays open (cheap at 96 players).
   */
  renderScoreboard(visible: boolean, scores: readonly ScoreEntry[], localSlot: number, final = false): void {
    if (this.scoreboard.hidden !== !visible) {
      this.scoreboard.hidden = !visible;
      // (Fireteams: the squad panel gives way to the board, style.css #hud.sb-up.)
      this.scoreboard.parentElement?.classList.toggle('sb-up', visible);
    }
    // (The final board carries the result: the banner, behind it, stays away.)
    this.scoreboard.parentElement?.classList.toggle('sb-final', visible && final);
    if (!visible) {
      this.boardOpen = false;
      return;
    }
    const now = performance.now();
    if (this.boardOpen && now - this.boardAt < 250) return;
    this.boardAt = now;
    this.boardOpen = true;
    this.board.render(this.boardData(scores, localSlot, final));
    this.card?.refresh(final);
  }
  private boardAt = 0;

  /**
   * The end-of-match board built before it is needed (a graceful end, owner 2026-11-29): drawn into while still hidden
   * in the match's last seconds, so the end's frame only fills it in rather than building it.
   */
  prewarmScoreboard(scores: readonly ScoreEntry[], localSlot: number): void {
    if (!this.scoreboard.hidden) return;
    this.board.render(this.boardData(scores, localSlot, true));
  }

  /** Your profile card under the board (game/profileCard.ts; not on the pause menu's): `refresh` patches it as the board redraws. */
  setProfileCard(card: { el: HTMLElement; refresh(final: boolean): void } | null): void {
    this.card = card;
    this.board.setExtra(card?.el ?? null);
  }
  private card: { el: HTMLElement; refresh(final: boolean): void } | null = null;
  /** A scoreboard row was clicked (the pause menu's Match tab, the end-of-match board): that player's card (session: game/playerCard.ts). */
  onPlayerCard: ((slot: number, row: HTMLElement) => void) | null = null;
  /** Whether a person is muted in chat on this device (the session's mute list), for the scoreboards' mark. */
  isMuted: ((name: string) => boolean) | null = null;
  /** This screen's players (split screen: every seat's slot, first player first), for the boards' "You" highlight; unset: the board's local slot. */
  localSlots: (() => readonly number[]) | null = null;
  /** The roster entry of a slot (the player card reads who they are). */
  rosterOf(slot: number): RosterEntry | undefined {
    return this.roster.get(slot);
  }
  private boardOpen = false;

  /** The pause menu's Match tab: the same board, in the menu's width (`final`: the match is over, so where it goes next too). */
  renderPauseScores(box: HTMLElement, scores: readonly ScoreEntry[], localSlot: number, final = false): void {
    if (this.pauseBoard?.root !== box) {
      this.pauseBoard = new ScoreBoard(box, { maxWidth: 560, sizeSelf: false });
      this.pauseBoard.onJoin = (team) => this.onJoinTeam?.(team);
      this.pauseBoard.onRow = (slot, row) => this.onPlayerCard?.(slot, row);
    }
    this.pauseBoard.render(this.boardData(scores, localSlot, final));
  }

  /** What the scoreboards show: the teams (or everyone), sorted, with each row's stats. */
  boardData(scores: readonly ScoreEntry[], localSlot: number, final: boolean): BoardData {
    // Guests are marked once more than one person plays (an online match), so a typed name can't pass for an account.
    const people = [...this.roster.values()].filter(isPerson).length;
    // Your party (net/party.ts): the people who came with you, when there are any.
    const myParty = this.roster.get(localSlot)?.py;
    const inParty = myParty ? [...this.roster.values()].filter((p) => isPerson(p) && p.py === myParty).length > 1 : false;
    // Fireteams: the teams' rows grouped by squad, with a points column.
    const squads = this.teams && this.squadsRaw ? readSquads(this.squadsRaw) : null;
    // You (each split-screen seat) and the other people, highlighted as on the awards (game/awardWho.ts).
    const locals = this.localSlots?.() ?? [localSlot];
    const row = (s: ScoreEntry): BoardRow => {
      const p = this.roster.get(s.s);
      const who = awardWho(s.s, locals.length ? locals : [localSlot], (slot) => this.roster.get(slot));
      const tag = awardTag(who, s.s, locals);
      const cls = this.classes.get(s.s);
      const ping = this.pings.get(s.s);
      return {
        slot: s.s,
        name: this.name(s.s),
        ins: this.insignia(s.s),
        em: p && isPerson(p) ? (p.em ?? null) : null,
        bot: !!p && !isPerson(p),
        ...(p && isPerson(p) ? (p.acct ? { who: 'acct' as const } : people > 1 ? { who: 'guest' as const } : {}) : {}),
        ...(inParty && p && isPerson(p) && p.py === myParty ? { party: true } : {}),
        ...(p && isPerson(p) && s.s !== localSlot && this.isMuted?.(ownName(p)) ? { muted: true } : {}),
        color: this.nameColor(s.s, localSlot),
        sym: this.teamIndex(s.s),
        cls: cls === undefined ? '' : (CLASS_DEFS[CLASS_IDS[cls] ?? 'rocketeer']?.name ?? ''),
        k: s.k,
        a: s.a ?? 0,
        d: s.d,
        obj: this.objLabel === 'Time' ? stood(s.o ?? 0) : this.objLabel ? String(s.o ?? 0) : '',
        ping: p?.bot ? '–' : ping === undefined ? '' : String(ping),
        ...(squads ? { pts: String(s.p ?? 0) } : {}),
        leader: this.leaders.has(s.s),
        dead: this.alive.get(s.s) === false,
        me: s.s === localSlot,
        ...(who !== 'bot' ? { hl: who, ...(tag ? { tag } : {}) } : {}),
      };
    };
    const sorted = [...scores].sort((a, b) => (this.objLabel === 'Won' || this.objLabel === 'Time' ? (b.o ?? 0) - (a.o ?? 0) : 0) || b.k - a.k || (b.o ?? 0) - (a.o ?? 0) || (b.a ?? 0) - (a.a ?? 0) || a.d - b.d || a.s - b.s);
    const clock = this.timer.textContent ? ` · ${this.timer.textContent} left` : '';
    const watching = [...this.roster.values()].filter((p) => p.sp).map((p) => p.name);
    const spectators = watching.length ? `Spectating: ${watching.join(', ')}` : '';
    const note = [final && this.nextMap ? this.nextMap : '', this.onlineNote, spectators].filter(Boolean).join(' · ');
    const head = `${final ? 'Final · ' : ''}${this.mapName} · ${this.modeLabel.textContent ?? ''}${final ? '' : clock}`;
    const result = final && this.result ? { result: this.result } : {};
    const flags = { ...result, cls: this.classes.size > 0, obj: this.objLabel, ping: this.pings.size > 0, ...(this.killsCol ? { kills: this.killsCol } : {}), ...(squads ? { pts: true } : {}) };
    if (!this.teams) {
      return { head, note, kind: this.coop ? 'coop' : 'ffa', groups: [{ id: 'all', name: '', color: '', score: 0, lead: false, rows: sorted.map(row) }], ...flags };
    }
    const totals = this.teamTotals(scores);
    const top = Math.max(...this.teams.map((t) => totals.get(t.id) ?? 0));
    const mine = this.roster.get(localSlot)?.team;
    const joinable = this.switchTeam.can && !final && !!mine;
    const groups = this.teams.map((t, i) => {
      const rows = sorted.filter((s) => this.roster.get(s.s)?.team === t.id).map(row);
      const sq = squads ? squadGroups(rows, squads, i, localSlot, this.honours, (slot) => this.name(slot)) : null;
      return {
        id: t.id,
        name: t.name,
        color: t.color,
        sym: i,
        ...(teamTag(i) ? { tag: teamTag(i)! } : {}),
        score: totals.get(t.id) ?? 0,
        lead: top > 0 && (totals.get(t.id) ?? 0) === top,
        rows: sq ? sq.flatMap((q) => q.rows) : rows,
        ...(sq ? { squads: sq } : {}),
        ...(joinable && t.id !== mine ? { join: this.switchTeam.pending === i ? ('pending' as const) : ('join' as const) } : {}),
      };
    });
    return { head, note, kind: 'teams', groups, ...flags };
  }

  /** (The display is written a few times a second, at once when it comes up: the page lays all its text out again each time.) */
  private perfAt = -Infinity;
  renderPerf(visible: boolean, lines: Record<string, string | number>, server: ServerStats | null, bots: () => string[]): void {
    const up = visible && !this.perf.hidden;
    setHidden(this.perf, !visible);
    if (!visible) return;
    const now = performance.now();
    if (up && now - this.perfAt < OVERLAY_EVERY_MS && perfOn('f3pace')) return;
    this.perfAt = now;
    const out = Object.entries(lines).map(([k, v]) => `${k.padEnd(14)} ${v}`);
    if (server) {
      out.push(
        '',
        `server tick    ${server.tickMsAvg.toFixed(2)} ms avg / ${server.tickMsMax.toFixed(2)} max`,
        `server ai      ${server.aiMsAvg.toFixed(2)} ms`,
        `snapshot       ${server.snapshotBytes} B`,
        `downstream     ${(server.bytesPerSecPerClient / 1024).toFixed(1)} KiB/s`,
        `players        ${server.humans} humans, ${server.bots} bots`,
        `late ticks     ${server.lateTicks}`,
      );
    }
    const states = bots();
    if (states.length) out.push('', 'bots', ...states);
    this.perf.textContent = out.join('\n');
  }
}

/** A marker on screen at a world point, or an arrow at the edge pointing the way (`edge`: bearing, radians). */
/** A drawn marker's parts and what was last written to them (drawMarkers: only what changed is written again, HU06). */
interface MarkerShown {
  el: HTMLElement;
  arrow: HTMLElement;
  icon: HTMLElement;
  label: HTMLElement;
  x?: number;
  y?: number;
  color?: string;
  edge?: number | null;
  iconText?: string;
  labelText?: string;
}
const markersOf = new WeakMap<HTMLElement, Map<string, MarkerShown>>();

/**
 * A layer of screen markers (objectives, pings, hints) drawn from `list`: one element per marker id, made once, its
 * place, colour, edge arrow and text written only when they change (HU06: an unchanged marker writes nothing each
 * frame), and the elements of markers no longer listed removed.
 */
export function drawMarkers(layer: HTMLElement, list: readonly ScreenMarker[]): void {
  let shown = markersOf.get(layer);
  if (!shown) markersOf.set(layer, (shown = new Map()));
  const seen = new Set<string>();
  for (const m of list) {
    seen.add(m.id);
    let s = shown.get(m.id);
    // (One taken out of the layer some other way is made again.)
    if (s && s.el.parentElement !== layer) s = undefined;
    if (!s) {
      const el = document.createElement('div');
      el.dataset.id = m.id;
      el.className = 'mode-marker';
      el.innerHTML = '<i></i><b></b><span></span>';
      layer.append(el);
      s = { el, arrow: el.firstElementChild as HTMLElement, icon: el.querySelector('b')!, label: el.querySelector('span')! };
      shown.set(m.id, s);
    }
    if (s.x !== m.x) s.el.style.left = `${(s.x = m.x)}px`;
    if (s.y !== m.y) s.el.style.top = `${(s.y = m.y)}px`;
    if (s.color !== m.color) s.el.style.color = s.color = m.color;
    const edge = m.edge ?? null;
    if (s.edge !== edge) {
      s.edge = edge;
      s.el.classList.toggle('edge', edge !== null);
      s.arrow.style.transform = edge !== null ? `rotate(${edge}rad)` : '';
    }
    if (s.iconText !== m.icon) setText(s.icon, (s.iconText = m.icon));
    if (s.labelText !== m.label) setText(s.label, (s.labelText = m.label));
  }
  for (const [id, s] of shown) {
    if (seen.has(id)) continue;
    s.el.remove();
    shown.delete(id);
  }
  // (Anything else in the layer that no listed marker owns.)
  if (layer.children.length !== shown.size) for (const el of [...layer.children] as HTMLElement[]) if (!seen.has(el.dataset.id ?? '')) el.remove();
}

export interface ScreenMarker {
  id: string;
  x: number;
  y: number;
  color: string;
  label: string;
  icon: string;
  edge?: number;
  /** How far off it is (m): where labels would overlap, the nearest keeps its own (markerLayout.ts). */
  dist?: number;
}

/** A scope's holdover mark (spec §5): `y` below the centre in the reticle's own units (100: the edge), and its label. */
export interface HoldoverMark {
  y: number;
  label: string;
  /** Every 200 m: a longer tick. */
  major?: boolean;
}

/**
 * Holdover marks on a reticle (game/holdover.ts works out where): a short tick on the lower post for each distance,
 * its hundreds of metres beside it. Redrawn only when they move. `k`: line weight (the optic's svg is drawn smaller).
 */
export function drawHoldover(g: HTMLElement | SVGElement, marks: readonly HoldoverMark[], k: number): void {
  const key = marks.map((m) => `${m.y.toFixed(1)}:${m.label}`).join('|');
  if (g.dataset.key === key) return;
  g.dataset.key = key;
  g.innerHTML = marks
    .map((m) => {
      const w = (m.major ? 2.4 : 1.6) * k;
      const y = m.y.toFixed(1);
      return `<line x1="${-w}" y1="${y}" x2="${w}" y2="${y}" stroke-width="${(0.32 * k).toFixed(2)}" /><text x="${(w + 0.8 * k).toFixed(2)}" y="${y}" dy="${(0.9 * k).toFixed(2)}" font-size="${(2.2 * k).toFixed(2)}" stroke="none">${m.label}</text>`;
    })
    .join('');
}
