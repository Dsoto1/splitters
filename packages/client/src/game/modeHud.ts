import {
  HOSTAGE_FOLLOWING,
  HOSTAGE_RESCUED,
  HOSTAGE_WAITING,
  BOMB_CARRIED,
  BOMB_DEFUSED,
  BOMB_DROPPED,
  BOMB_EXPLODED,
  BOMB_PLANTED,
  BT_IN_ATTACKERS,
  BT_IN_BOTH,
  BT_IN_DEFENDERS,
  BT_OBJ_ACTIVE,
  BT_OBJ_DONE,
  BT_OBJ_PLANTED,
  BT_OBJ_SKIPPED,
  BT_ROUND_ATTACKERS,
  BT_ROUND_PLAYING,
  FLAG_CARRIED,
  FLAG_DROPPED,
  FLAG_HOME,
  FLAG_TOUCH_RADIUS,
  breakthroughSectors,
  sectorLetter,
  type Faction,
  type GameEvent,
  type MapDocument,
  type ModeSnapshot,
  type SectorInfo,
  type Vec3,
} from '@tiletrigger/shared';
import { BT_COLORS, ModeVisuals } from './flagVisuals.ts';
import { sharedMarks } from './sharedMap.ts';
import { HillCalls } from './hillCalls.ts';
import { OUT_THIS_ROUND, type Hud } from './hud.ts';
import { hudTeams, type HudTeam } from './teamInk.ts';
import { teamSymbolSvg } from './teamSymbols.ts';
import type { RemotePose } from './interpolation.ts';
import type { MinimapBlip } from './minimap.ts';
import { layoutMarkers } from './markerLayout.ts';
import type { GameView } from './view.ts';

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Objective modes on the client (Capture the Flag, King of the Hill,
 * Elimination): the flags and hill in the world, team scores, the status
 * line under the scorebar, markers pointing to the objectives and the
 * announcer's lines. The session feeds it snapshots, events and frames.
 */
/** Elimination: with this much of a round left, the screen says once who wins it on time (s). */
const ELIM_TELL_SECONDS = 30;

/** Hostages are drawn as avatars with slots from here up. */
export const HOSTAGE_SLOT_BASE = 900_000;

/** Seconds as 1:07. */
const clockText = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Last Man Standing, one round to the match. */
const OUT_THIS_MATCH = 'Out until the next match';
/** Holdout where the fallen turn (its waves have no ModeHud). */
const RISING = 'You rise again as one of them…';

export class ModeHud {
  private md: ModeSnapshot | undefined;
  private readonly visuals: ModeVisuals;
  /** Breakthrough: the sectors in order, and the fall-back warning over the crosshair. */
  readonly sectors: SectorInfo[];
  /** The teams in the shades the HUD writes in (teamInk.ts); what stands in the world has their own colours. */
  private readonly teams: readonly HudTeam[];
  private warning: HTMLElement | null = null;

  constructor(
    private readonly hud: Hud,
    private readonly view: GameView,
    private readonly map: MapDocument,
    teams: readonly Faction[],
    readonly mode: string,
    private readonly slot: () => number,
    /** Split screen: another seat's mode HUD, whose world visuals (drawn once for everyone) this one reads. */
    private readonly first: ModeHud | null = null,
    /** Last Man Standing: the rounds that win the match (1: it is over with the round). */
    private readonly roundsToWin: () => number = () => 0,
  ) {
    this.teams = hudTeams(teams);
    this.visuals = first?.visuals ?? new ModeVisuals(view.scene, map, teams, mode);
    if (!first) this.visuals.lasting = view.scenario.lasting;
    hud.waitLabel = mode === 'core.elim' || mode === 'core.bomb' || mode === 'core.hostage' ? OUT_THIS_ROUND : mode === 'core.zombies' ? RISING : 'Respawning…';
    this.sectors = mode === 'core.breakthrough' ? breakthroughSectors(map) : [];
    if (mode === 'core.breakthrough') {
      this.warning = document.createElement('div');
      this.warning.id = 'bt-warning';
      this.warning.hidden = true;
      hud.box.append(this.warning);
    }
  }

  /** Split screen: the mode's HUD for another seat on this screen (same match, same world visuals). */
  forSeat(hud: Hud, slot: () => number): ModeHud {
    return new ModeHud(hud, this.view, this.map, this.teams, this.mode, slot, this, this.roundsToWin);
  }

  /**
   * Bomb and Hostage Rescue: the attacking (rescuing) team this round: the first team, the second once the sides have
   * swapped at half (ModeSnapshot.sd). Breakthrough: this round's attackers (ModeSnapshot.bt).
   */
  get attackTeam(): string | null {
    return this.teams[this.md?.bt?.[2] ?? this.md?.sd ?? 0]?.id ?? null;
  }

  /** Breakthrough: is my team attacking this round? */
  private get attacking(): boolean {
    const bt = this.md?.bt;
    return !!bt && this.teams[bt[2]]?.id === this.myTeam?.id;
  }

  /** Breakthrough: an objective's label, kind and sector, from its map entity. */
  private btObjective(i: number): { label: string; kind: 'zone' | 'target' | 'final'; sector: number } {
    const e = this.map.entities[i];
    return e?.kind === 'objective' ? { label: e.label, kind: e.objective, sector: e.sector } : { label: '?', kind: 'zone', sector: 0 };
  }

  /** The hill's colour: its holder's, contested, or nobody's. */
  private hillColor(holder: number): string {
    return this.teams[holder]?.color ?? (holder === -2 ? '#ffb03b' : '#f2f2f2');
  }

  /**
   * What the mode is about as minimap blips (labelled squares, held at the rim when far), in the colours and signs of
   * the markers: the hill in play, the flags' bases and a flag that is away (not the one this player carries: no
   * marker shows it either), Breakthrough's objectives in play.
   */
  minimapBlips(): MinimapBlip[] {
    const { bo, hl, fl } = this.md ?? {};
    const hill = hl && this.map.entities[hl[0]];
    if (hl && hill) return [{ x: hill.position[0], z: hill.position[2], color: this.hillColor(hl[1]!), label: '▲' }];
    if (fl) return [...[...this.flagHomes].map(([ti, [x, z]]) => ({ x, z, color: this.teams[ti]!.color, label: '⌂' })), ...this.flagsAway];
    if (!bo) return [];
    return bo.flatMap(([i, state]) => {
      if (state !== BT_OBJ_ACTIVE && state !== BT_OBJ_PLANTED) return [];
      const e = this.map.entities[i];
      if (!e) return [];
      const o = this.btObjective(i);
      return [{ x: e.position[0], z: e.position[2], color: state === BT_OBJ_PLANTED ? '#ff4a3a' : BT_COLORS[o.kind], label: o.label }];
    });
  }

  /** The match's objectives as every player may see them, whichever side they are on (the map three players share: sharedMap.ts). */
  sharedMarks(): MinimapBlip[] {
    return sharedMarks({ md: this.md, map: this.map, colors: this.teams.map((t) => t.color), flagHomes: this.flagHomes });
  }

  /** Flags drawn (for tests). */
  get flagCount(): number {
    return this.visuals.flagCount;
  }

  /** Breakthrough objectives showing in the world (for tests). */
  get objectiveCount(): number {
    return this.visuals.objectiveCount;
  }

  /** Latest mode state (for tests). */
  get state(): ModeSnapshot | undefined {
    return this.md;
  }

  /** The sides swapped before this round, until its start says so. */
  private swapped: { round: number; text: string } | null = null;

  /** Flags: where each team's stands at home ([x, z] by team index), and the ones away as drawn (minimapBlips). */
  private readonly flagHomes = new Map<number, [number, number]>();
  private flagsAway: MinimapBlip[] = [];

  /** King of the Hill: what to call (null: the match is over). */
  private hillCalls: HillCalls | null = new HillCalls();
  /** King of the Hill: a side was named as holding it (its sound; the first view's only). */
  onHillHeld: ((ours: boolean) => void) | null = null;
  /** The hill your side holds is contested. */
  onHillContested: (() => void) | null = null;

  /**
   * Breakthrough: the pool at this point of the message being read (null: not known, or no round on), and whether the
   * respawn you wait for is certain (the pool paid for it, a refill reached you, or a new round comes). The pool alone
   * can't say: whoever's death took the last reinforcement comes back, and the next to fall doesn't. Null: nothing has
   * said yet (a page that came in while they were down, or a side joined again).
   */
  private btLeft: number | null = null;
  private btPaid: boolean | null = null;

  /** What an event says about your next life in Breakthrough. */
  private btWait(ev: GameEvent): void {
    const bt = this.md?.bt;
    if (!bt) return;
    const me = this.slot();
    if (ev.e === 'spawn' && ev.s === me) this.btPaid = false;
    else if (ev.e === 'kill') {
      const paid = this.btLeft !== null && this.btLeft > 0;
      if (ev.victim === me) this.btPaid = this.btLeft === null ? null : paid;
      if (paid && this.hud.team(ev.victim)?.id === this.teams[bt[2]!]?.id) this.btLeft!--;
    } else if (ev.e === 'bt') {
      // A refill goes to the fallen first: only one with something left over has surely reached you.
      if (ev.a === 'sector' && bt[4]! > 0) this.btPaid = true;
      else if (ev.a === 'round') this.btPaid = true;
      else if (ev.a === 'start') this.btPaid = false;
    }
  }

  /** Elimination: the line about a round that runs out has been shown. */
  private toldTime = false;

  private get myTeam(): Faction | undefined {
    return this.hud.team(this.slot());
  }

  private teamName(id: string | null): string {
    return this.teams.find((t) => t.id === id)?.name ?? 'Nobody';
  }

  snapshot(md: ModeSnapshot | undefined): void {
    if (!md) return;
    // (Read before what happened in the same message: event() goes on from the pool as it was.)
    this.btLeft = this.md?.bt?.[7] === BT_ROUND_PLAYING ? this.md.bt[4]! : null;
    this.md = md;
    // Last Man Standing: back in the next round, or (one round is the match) not in this match. Between rounds the line
    // under the clock counts to the next one, and who won stands where this would (over it on a phone).
    if (md.lm) this.hud.waitLabel = md.lm[1] ? '' : this.roundsToWin() === 1 ? OUT_THIS_MATCH : OUT_THIS_ROUND;
    // Whoever only watches starts afresh when they join a side again: their last death says nothing about that wait. On a
    // side with reinforcements there: a refill goes to the fallen first, and joining takes one, so one of them was yours.
    if (md.bt && !this.myTeam) this.btPaid = null;
    else if (this.btPaid === null && md.bt?.[7] === BT_ROUND_PLAYING && md.bt[4]! > 0) this.btPaid = true;
    this.hud.setModeScores(md.ts);
  }

  /** Flags: you carry the other team's now. */
  private get carrying(): boolean {
    return !!this.md?.fl?.some((r) => r[1] === FLAG_CARRIED && r[5] === this.slot());
  }

  /** Flags: yours is taken or lies dropped: theirs doesn't score until it is home again (ctf.ts). */
  private get ownFlagAway(): boolean {
    const mine = this.myTeam?.id;
    return !!this.md?.fl?.some((r) => this.teams[r[0]]?.id === mine && r[1] !== FLAG_HOME);
  }

  /** Announcer lines for objective events (sounds are played by SessionAudio). */
  event(ev: GameEvent): void {
    const mine = this.myTeam?.id;
    const me = this.slot();
    const name = (s: number | null) => (s === me ? 'You' : this.hud.name(s));
    this.btWait(ev);
    // A Rewind Mine under a carrier of under 3 s: the flag stays at the mine (`flag` drop, then `rewind`, in one message).
    if (ev.e === 'flag' && ev.a === 'drop' && ev.s === me) {
      this.dropped = ev.team;
      queueMicrotask(() => (this.dropped = null));
    } else if (ev.e === 'rewind' && this.dropped !== null && ev.t.some(([slot]) => slot === me)) {
      this.retake = this.dropped;
      this.hud.showMessage('Flag dropped: carried under 3 s', 3.5);
    }
    if (ev.e === 'flag') {
      const ours = ev.team === mine;
      const team = this.teamName(ev.team);
      const text =
        ev.a === 'take'
          ? ours
            ? this.carrying
              ? 'Your flag has been taken! Get it back to score'
              : 'Your flag has been taken!'
            : ev.s === me
              ? this.ownFlagAway
                ? 'You have the flag! Get yours back first, then score'
                : 'You have the flag! Take it home!'
              : `${name(ev.s)} has the ${team} flag!`
          : ev.a === 'drop'
            ? ours
              ? 'Your flag has been dropped!'
              : `The ${team} flag has been dropped!`
            : ev.a === 'return'
              ? ours
                ? this.carrying
                  ? 'Your flag is back: take theirs home!'
                  : 'Your flag has been returned'
                : `The ${team} flag has been returned`
              : ours
                ? `${this.teamName(this.teams.find((t) => t.id !== ev.team)?.id ?? null)} captured your flag!`
                : ev.s === me
                  ? 'You captured the flag!'
                  : 'Flag captured!';
      this.hud.showMessage(text, ev.a === 'capture' ? 3.5 : 2.5);
    } else if (ev.e === 'hill') {
      if (ev.a === 'move' && !this.once('The hill has moved!', 2.5)) this.hud.showMessage('The hill has moved!', 2.5);
      // (Who holds it is called from the snapshot, once a side has kept it: hillCall.)
    } else if (ev.e === 'round_end') {
      this.hillCalls = null;
    } else if (ev.e === 'round_start') {
      this.hillCalls = new HillCalls();
    } else if (ev.e === 'hostage') {
      const rescuer = mine === this.attackTeam;
      const text = ev.a === 'rescue' ? (rescuer ? 'Hostage rescued!' : 'A hostage has been rescued!') : ev.a === 'follow' ? (ev.s === me ? 'The hostage follows you: take it to a rescue zone' : rescuer ? '' : 'A hostage is being taken!') : ev.s === null && rescuer ? 'A hostage was left behind' : '';
      if (text) this.hud.showMessage(text, 2.5);
    } else if (ev.e === 'bomb') {
      const attacker = mine === this.attackTeam;
      const site = ev.i !== undefined ? this.siteLabel(ev.i) : '';
      const text =
        ev.a === 'plant'
          ? attacker
            ? `Bomb planted at ${site}! Defend it`
            : `Bomb planted at ${site}! Defuse it`
          : ev.a === 'defuse'
            ? 'Bomb defused!'
            : ev.a === 'explode'
              ? 'The bomb exploded!'
              : ev.a === 'pickup'
                ? ev.s === me
                  ? `You have the bomb: plant it at a site (${this.hud.useKey()}, then hold still)`
                  : attacker
                    ? `${name(ev.s)} has the bomb`
                    : ''
                : attacker
                  ? 'The bomb has been dropped!'
                  : '';
      if (text) this.hud.showMessage(text, 3);
    } else if (ev.e === 'sides') {
      // The sides swapped at half: what you do from now on (a line like the others: no sound, no flash).
      const attack = ev.team === mine;
      const what = this.mode === 'core.hostage' ? (attack ? 'rescuing the hostages' : 'guarding the hostages') : attack ? 'attacking' : 'defending';
      // (The round's start comes in the same tick and says both: one line on screen at a time.)
      if (mine) this.swapped = { round: ev.round, text: `Sides swap: you are now ${what}` };
    } else if (ev.e === 'elim') {
      if (ev.a === 'start') {
        const swap = this.swapped?.round === ev.round ? this.swapped.text : null;
        this.swapped = null;
        if (this.once(`Round ${ev.round}: fight!`, 2)) return void (swap && this.hud.showMessage(swap.replace('Sides swap: you', 'You'), 4));
        this.hud.showMessage(swap ? `Round ${ev.round} · ${swap}` : `Round ${ev.round}: fight!`, swap ? 4 : 2);
      } else {
        const why = this.roundWhy(ev);
        if (this.once(`${ev.team === null ? `Round ${ev.round} drawn` : `${this.teamName(ev.team)} win round ${ev.round}`}${why ? ` · ${why.charAt(0).toLowerCase()}${why.slice(1)}` : ''}`, 4)) return;
        const line = ev.team === null ? `Round ${ev.round} drawn` : ev.team === mine ? `Your team wins round ${ev.round}!` : `${this.teamName(ev.team)} win round ${ev.round}`;
        this.hud.showMessage(why ? `${why}: ${ev.team === null || ev.team === mine ? line.charAt(0).toLowerCase() + line.slice(1) : line}` : line, why ? 4 : 3);
      }
    } else if (ev.e === 'last') {
      const line = this.lastLine(ev);
      if (line && !this.once(line.all, line.secs)) this.hud.showMessage(line.own, line.secs);
    } else if (ev.e === 'bt') {
      if ((ev.a === 'round' || ev.a === 'start') && this.once(this.btWatcherLine(ev, null), 4)) return void (ev.a === 'start' && mine && this.hud.showMessage(`You are now ${ev.team === mine ? 'attacking' : 'defending'}`, 4));
      const text = this.btLine(ev, mine);
      if (text) this.hud.showMessage(text, ev.a === 'round' || ev.a === 'sector' ? 4 : 3);
    }
  }

  /** Last Man Standing: a round begins, or whose it was (null: a match of one round, whose end says it). */
  private lastLine(ev: Extract<GameEvent, { e: 'last' }>): { own: string; all: string; secs: number } | null {
    if (ev.a === 'start') return { own: `Round ${ev.round}: fight!`, all: `Round ${ev.round}: fight!`, secs: 2 };
    const time = ev.why === 'time';
    if (ev.s === null) {
      const drawn = `${time ? "Time's up, level" : 'Nobody left'}: round ${ev.round} is drawn`;
      return { own: drawn, all: drawn, secs: 4 };
    }
    const one = this.roundsToWin() === 1;
    if (one && !time) return null;
    const what = one ? '' : ` round ${ev.round}`;
    const who = this.hud.name(ev.s);
    const all = time ? `Time's up: ${who} wins${what} with the most kills` : `${who} is the last one alive and wins${what}`;
    if (ev.s !== this.slot()) return { own: all, all, secs: 4 };
    return { own: time ? `Time's up: you win${what} with the most kills!` : `You are the last one alive:${what} is yours!`, all, secs: 4 };
  }

  /**
   * Elimination, Bomb and Hostage Rescue: what decided the round, for its line ('' when one side was wiped out, or an
   * older host doesn't say): the bomb and the hostages as the snapshot has them at the round's end, or its clock.
   */
  private roundWhy(ev: Extract<GameEvent, { e: 'elim' }>): string {
    if (ev.why === 'time') return this.mode !== 'core.elim' ? "Time's up" : ev.team === null ? "Time's up, level" : "Time's up, more standing";
    const bomb = this.md?.bm?.[0];
    if (bomb === BOMB_DEFUSED) return 'Bomb defused';
    if (bomb === BOMB_EXPLODED) return 'The bomb exploded';
    const hostages = this.md?.hg;
    if (!hostages || ev.team !== this.attackTeam) return '';
    const need = Math.max(1, Math.ceil(hostages.length / 2));
    return hostages.filter((h) => h[4] === HOSTAGE_RESCUED).length < need ? '' : need === 1 ? 'Hostage rescued' : 'Hostages rescued';
  }

  /** Breakthrough's announcer: the same news worded for each side. */
  private btLine(ev: Extract<GameEvent, { e: 'bt' }>, mine: string | undefined): string {
    const o = ev.i !== undefined ? this.btObjective(ev.i) : null;
    if (!mine) return this.btWatcherLine(ev, o);
    const attacker = ev.team === mine;
    const me = this.slot();
    switch (ev.a) {
      case 'capture':
        return o?.kind === 'final' ? (attacker ? `${o.label} is ours!` : `${o?.label} has fallen!`) : attacker ? `Zone ${o?.label} captured!` : `Zone ${o?.label} lost!`;
      case 'plant':
        return ev.s === me ? `Charge set on ${o?.label}: defend it!` : attacker ? `Charge planted on ${o?.label}! Defend it` : `Charge planted on ${o?.label}! Defuse it`;
      case 'defuse':
        return ev.s === me ? `You defused the charge on ${o?.label}` : attacker ? `Our charge on ${o?.label} was defused!` : `Charge on ${o?.label} defused!`;
      case 'destroy':
        return attacker ? `Target ${o?.label} destroyed!` : `We lost ${o?.label}!`;
      case 'sector': {
        const s = this.sectors[ev.n ?? 0];
        const name = s?.name ?? `Sector ${sectorLetter(ev.n ?? 0)}`;
        const last = (ev.n ?? 0) + 1 >= this.sectors.length;
        if (last) return '';
        return attacker ? `${name} taken! Push on` : `${name} lost! Fall back to the next line`;
      }
      case 'round': {
        const won = ev.team === mine;
        const breakthrough = ev.team !== null && this.teams[this.md?.bt?.[2] ?? 0]?.id === ev.team;
        return breakthrough ? (won ? 'We broke through!' : 'They broke through!') : won ? 'The line held!' : 'Our attack is spent: the line held';
      }
      case 'start':
        return `Round ${ev.n}: sides swapped. ${attacker ? 'You attack!' : 'You defend!'}`;
      case 'pool':
        if (ev.n === 0) return attacker ? 'Out of reinforcements: last stand!' : 'Their reinforcements are spent!';
        return attacker ? 'Reinforcements running low!' : '';
    }
    return '';
  }

  /** The same for somebody who only watches: on no side. */
  private btWatcherLine(ev: Extract<GameEvent, { e: 'bt' }>, o: { label: string; kind: string } | null): string {
    const n = ev.n ?? 0;
    const team = this.teamName(ev.team ?? null);
    switch (ev.a) {
      case 'capture':
        return o?.kind === 'final' ? `${o.label} has fallen!` : `Zone ${o?.label} captured!`;
      case 'plant':
        return `Charge planted on ${o?.label}!`;
      case 'defuse':
        return `Charge on ${o?.label} defused!`;
      case 'destroy':
        return `Target ${o?.label} destroyed!`;
      case 'sector':
        return n + 1 >= this.sectors.length ? '' : `${this.sectors[n]?.name ?? `Sector ${sectorLetter(n)}`} taken!`;
      case 'round':
        return ev.team !== null && this.attackTeam === ev.team ? `${team} broke through!` : 'The line held!';
      case 'start':
        return `Round ${ev.n}: sides swapped. ${team} attack`;
      case 'pool':
        return ev.n === 0 ? `${team} are out of reinforcements!` : '';
    }
    return '';
  }

  /** What this player's side does this round, in the modes with sides (it changes when they swap), else null. */
  get role(): string | null {
    const mine = this.myTeam?.id;
    if (!mine || !this.md) return null;
    const attack = mine === this.attackTeam;
    if (this.mode === 'core.hostage') return attack ? 'Rescue' : 'Guard';
    return this.mode === 'core.bomb' || this.mode === 'core.breakthrough' ? (attack ? 'Attack' : 'Defend') : null;
  }

  /** News of the match itself: two or four players on one screen read it once, at the seam, from the first (false: say it here). */
  private once(text: string, seconds: number): boolean {
    if (!this.hud.compact) return false;
    if (!this.first) this.hud.matchAlert(text, seconds);
    return true;
  }

  /** Hostages as poses to draw like players (slots from HOSTAGE_SLOT_BASE), the rescued ones gone. */
  hostagePoses(): RemotePose[] {
    return (this.md?.hg ?? []).flatMap((h, i) =>
      h[4] === HOSTAGE_RESCUED ? [] : [{ slot: HOSTAGE_SLOT_BASE + i, x: h[0], y: h[1], z: h[2], yaw: h[3], pitch: 0, alive: true, grounded: true, weapon: -1, powerups: 0, status: 0 }],
    );
  }

  private siteLabel(i: number): string {
    const e = this.map.entities[i];
    return e?.kind === 'bombsite' ? e.label : '?';
  }

  /** King of the Hill: a change of holder worth a line and a sound (hillCalls.ts). */
  private hillCall(index: number, holder: number, now: number): void {
    const call = this.hillCalls?.update(index, holder, now);
    const team = call && this.teams[call.team];
    if (!team) return;
    const ours = team.id === this.myTeam?.id;
    if (call.kind === 'contested') {
      if (ours) {
        this.hud.showMessage('Hill contested!', 2);
        this.onHillContested?.();
      }
      return;
    }
    if (!this.once(`${this.teamName(team.id)} hold the hill!`, 2)) this.hud.showMessage(ours ? 'Your team holds the hill' : `${this.teamName(team.id)} hold the hill!`, 2);
    this.onHillHeld?.(ours);
  }

  /** The flag this player just dropped at a Rewind Mine (its team), in this very message; and the one they can't take yet. */
  private dropped: string | null = null;
  private retake: string | null = null;
  private retakeShown = false;

  /**
   * Whoever dropped the flag at a Rewind Mine and still stands at it (they went back less than a step) must step out of
   * its reach once before they can take it again (ctf.ts `barred`): a dashed ring round it in their own view, until they
   * have, or it is somebody else's or home.
   */
  private showRetake(eye: Vec3 | null): void {
    if (this.retake === null && !this.retakeShown) return;
    const row = this.md?.fl?.find((r) => this.teams[r[0]]?.id === this.retake);
    const at = row && row[1] === FLAG_DROPPED ? { x: row[2], y: row[3], z: row[4] } : null;
    if (!at || !eye || Math.hypot(eye.x - at.x, eye.z - at.z) > FLAG_TOUCH_RADIUS) this.retake = null;
    if (this.retake !== null && !this.retakeShown) this.hud.pickup('Step out of the ring to take the flag again');
    this.retakeShown = this.retake !== null;
    this.view.retakeRing(this.slot(), this.retakeShown ? at : null, FLAG_TOUCH_RADIUS);
  }

  /** Per frame: world visuals, the status line and objective markers. */
  frame(poses: readonly RemotePose[], eye: Vec3 | null, yaw: number, now: number): void {
    const md = this.md;
    if (!this.first) this.visuals.update(md, poses, this.slot(), eye ? { x: eye.x, y: eye.y - 1.6, z: eye.z } : null, now);
    this.showRetake(eye);
    if (!md) return;
    const mine = this.myTeam?.id;
    this.flagsAway = [];
    const parts: string[] = [];
    // More players on this screen: only what is this player's or their side's (the rest stands once at the seam: fourStrip.ts).
    const own: string[] = [];
    const markers: Parameters<Hud['setModeMarkers']>[0] = [];
    const mark = (id: string, p: Vec3, color: string, icon: string, label: string) => {
      if (!eye) return;
      const dist = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z);
      const text = `${label}${label ? ' · ' : ''}${Math.round(dist)} m`;
      const screen = this.view.project({ x: p.x, y: p.y + 2.9, z: p.z });
      const { w, h } = this.hud.size();
      if (screen && screen.x > 30 && screen.x < w - 30 && screen.y > 60 && screen.y < h - 30) {
        markers.push({ id, x: screen.x, y: screen.y, color, icon, label: text, dist });
        return;
      }
      // Off screen: an arrow round the edge, pointing the way.
      const bearing = Math.atan2(p.x - eye.x, p.z - eye.z) - yaw;
      const a = Math.atan2(Math.sin(bearing), Math.cos(bearing));
      markers.push({ id, x: w / 2 + Math.sin(a) * (w / 2 - 70), y: h / 2 - Math.cos(a) * (h / 2 - 70), color, icon, label: text, edge: a, dist });
    };
    for (const row of md.fl ?? []) {
      const [ti, state, x, y, z, carrier, secs] = row;
      const t = this.teams[ti];
      if (!t) continue;
      const ours = t.id === mine;
      const word = state === FLAG_CARRIED ? (carrier === this.slot() ? 'You have it' : `Taken · ${escapeHtml(this.hud.name(carrier))}`) : state === FLAG_DROPPED ? `Dropped · ${secs}s` : 'Home';
      const cls = `ms${state === FLAG_CARRIED ? ' taken' : ''}${carrier === this.slot() && state === FLAG_CARRIED ? ' me' : ''}`;
      parts.push(`<span class="${cls}" data-flag="${t.id}" data-state="${['home', 'taken', 'dropped'][state]}" style="color:${t.color}"><b>⚑</b><em>${teamSymbolSvg(ti)}${escapeHtml(ours ? 'Your flag' : `${t.name} flag`)}: ${word}</em></span>`);
      if (state === FLAG_CARRIED && carrier === this.slot()) own.push(`<span class="ms me"><em>You have the ${escapeHtml(t.name)} flag</em></span>`);
      // Markers: the enemy flag (go get it), your flag when it's away; your base while you carry theirs.
      const pose = state === FLAG_CARRIED ? poses.find((p) => p.slot === carrier) : undefined;
      const at = pose ? { x: pose.x, y: pose.y, z: pose.z } : { x, y, z };
      // (The minimap's: minimapBlips. A base is where its flag stands at home: Fort Wars may have put it elsewhere.)
      if (state === FLAG_HOME) this.flagHomes.set(ti, [x, z]);
      else if (!this.flagHomes.has(ti)) {
        const spot = this.map.entities.find((e) => e.kind === 'flag' && e.team === t.id)?.position;
        if (spot) this.flagHomes.set(ti, [spot[0], spot[2]]);
      }
      if (state !== FLAG_HOME && carrier !== this.slot()) this.flagsAway.push({ x: at.x, z: at.z, color: t.color, label: '⚑', live: state === FLAG_CARRIED });
      if (carrier !== this.slot() && (!ours || state !== 0)) mark(`flag_${t.id}`, at, t.color, '⚑', ours ? (state === FLAG_CARRIED ? 'Stop them' : 'Return') : state === FLAG_CARRIED ? 'Escort' : 'Take');
    }
    // Overtime: what decides it if nobody captures (nobody could see it before).
    if (md.ft) {
      const times = this.teams.map((t, i) => `<span style="color:${t.color}">${teamSymbolSvg(i)}${clockText(md.ft![i] ?? 0)}</span>`).join(' v ');
      parts.push(`<span class="ms" data-flag-time style="color:#f2f2f2"><em>If level: flag time ${times}</em></span>`);
    }
    if (md.fl) {
      const base = this.map.entities.find((e) => e.kind === 'flag' && e.team === mine);
      if (this.carrying && base && this.myTeam) mark('base', { x: base.position[0], y: base.position[1], z: base.position[2] }, this.myTeam.color, '⌂', this.ownFlagAway ? 'Get your flag back first' : 'Home');
    }
    if (md.hl) {
      const [index, holder, secs] = md.hl;
      this.hillCall(index, holder, now);
      const e = this.map.entities[index];
      const who = holder >= 0 ? this.teams[holder] : undefined;
      const color = this.hillColor(holder);
      const word = holder === -2 ? 'Contested' : who ? `${teamSymbolSvg(holder)}${escapeHtml(who.name)} holding` : 'Nobody holding';
      parts.push(`<span class="ms" data-hill="${holder}" style="color:${color}"><b>▲</b><em>Hill: ${word}${secs ? ` · moves in ${secs}s` : ''}</em></span>`);
      if (e) mark('hill', { x: e.position[0], y: e.position[1], z: e.position[2] }, color, '▲', 'Hill');
    }
    if (md.el) {
      const [round, next, ...alive] = md.el;
      const counts = this.teams.map((t, i) => `<span style="color:${t.color}">${teamSymbolSvg(i)}${alive[i] ?? 0}</span>`).join(' v ');
      // Bomb and Hostage: your side this round (it changes when the sides swap at half).
      const sided = (this.mode === 'core.bomb' || this.mode === 'core.hostage') && mine;
      const side = sided ? (mine === this.attackTeam ? (this.mode === 'core.hostage' ? 'Rescue' : 'Attack') : this.mode === 'core.hostage' ? 'Guard' : 'Defend') : '';
      parts.push(`<span class="ms" data-round="${round}"${sided ? ` data-side="${mine === this.attackTeam ? 'attack' : 'defend'}"` : ''} style="color:#f2f2f2"><em>Round ${round}${side ? ` · ${side}` : ''} · ${next ? `next round in ${next}s` : `${counts} standing${md.rs === undefined ? '' : ` · ${Math.floor(md.rs / 60)}:${String(md.rs % 60).padStart(2, '0')}`}`}</em></span>`);
      // Elimination: once a match, before the first round that may run out, who it goes to then.
      if (this.mode === 'core.elim' && !next && !this.toldTime && md.rs !== undefined && md.rs <= ELIM_TELL_SECONDS && md.rs > 0) {
        this.toldTime = true;
        const tell = `${md.rs} seconds left: the side with more standing wins the round`;
        if (!this.once(tell, 4)) this.hud.showMessage(tell, 4);
      }
    }
    if (md.lm) {
      const [round, next, left] = md.lm;
      const clock = md.rs === undefined ? '' : ` · ${clockText(md.rs)}`;
      parts.push(`<span class="ms" data-left="${left}" style="color:#f2f2f2"><em>${next ? `Next round in ${next}s` : `${left} left${this.roundsToWin() === 1 ? '' : ` · round ${round}`}${clock}`}</em></span>`);
    }
    if (md.hg) {
      const rescuer = mine === this.attackTeam;
      const me = this.slot();
      const total = md.hg.length;
      const rescued = md.hg.filter((h) => h[4] === HOSTAGE_RESCUED).length;
      const mineLed = md.hg.filter((h) => h[4] === HOSTAGE_FOLLOWING && h[5] === me).length;
      parts.push(`<span class="ms" style="color:#3ddc84"><b>✚</b><em>Hostages: ${rescued} of ${total} rescued (${Math.max(1, Math.ceil(total / 2))} to win)${mineLed ? ` · ${mineLed} following you` : ''}</em></span>`);
      if (mineLed) own.push(`<span class="ms me"><em>${mineLed} following you</em></span>`);
      md.hg.forEach((h, i) => {
        if (h[4] === HOSTAGE_RESCUED) return;
        const at = { x: h[0], y: h[1], z: h[2] };
        if (h[4] === HOSTAGE_WAITING) mark(`hostage_${i}`, at, '#e8d8a0', 'H', rescuer ? `Rescue (${this.hud.useKey()})` : 'Guard');
        else if (!rescuer) mark(`hostage_${i}`, at, '#ff4a3a', 'H', 'Stop them');
      });
      if (rescuer && mineLed) for (const [i, e] of this.map.entities.entries()) if (e.kind === 'rescue') mark(`rescue_${i}`, { x: e.position[0], y: e.position[1], z: e.position[2] }, '#3ddc84', '✚', 'Rescue zone');
    }
    if (md.bm) {
      const [state, x, y, z, carrier, secs, progress, actor, site] = md.bm;
      const attacker = mine === this.attackTeam;
      const me = this.slot();
      const at = { x, y, z };
      let word = '';
      if (state === BOMB_PLANTED) word = `Planted at ${this.siteLabel(site)} · ${secs}s`;
      else if (state === BOMB_DROPPED) word = 'Dropped';
      else if (state === BOMB_CARRIED) word = carrier === me ? 'You carry it' : attacker ? `Carried by ${escapeHtml(this.hud.name(carrier))}` : 'With the attackers';
      parts.push(`<span class="ms" data-bomb="${state}" style="color:${state === BOMB_PLANTED ? '#ff4a3a' : '#ffb03b'}"><b>✱</b><em>Bomb: ${word}</em></span>`);
      if (state === BOMB_CARRIED && attacker) own.push(`<span class="ms${carrier === me ? ' me' : ''}" style="color:#ffb03b"><b>✱</b><em>${carrier === me ? 'You carry the bomb' : word}</em></span>`);
      if (progress >= 0 && actor === me) for (const list of [parts, own]) list.push(`<span class="ms" style="color:#fff"><em>${state === BOMB_PLANTED ? 'Defusing' : 'Planting'} ${progress}% — hold still</em></span>`);
      if (state === BOMB_PLANTED) mark('bomb', at, '#ff4a3a', '✱', attacker ? 'Defend' : 'Defuse');
      else if (attacker && state === BOMB_DROPPED) mark('bomb', at, '#ffb03b', '✱', 'Pick up');
      // Attackers see the sites to go to; defenders see theirs to hold.
      if (state !== BOMB_PLANTED) {
        for (const [i, e] of this.map.entities.entries()) if (e.kind === 'bombsite') mark(`site_${i}`, { x: e.position[0], y: e.position[1], z: e.position[2] }, '#ff7a2a', e.label, attacker ? (carrier === me ? 'Plant' : 'Site') : 'Guard');
      }
    }
    if (md.bt) this.btFrame(md, parts, own, mark, eye);
    this.hud.setModeStatus((this.hud.compact ? own : parts).join(''));
    // Below the status line, labels uncrowded (markerLayout.ts).
    this.hud.setModeMarkers(layoutMarkers(markers, { below: this.hud.modeStatusBottom() }));
  }

  /**
   * Breakthrough on the HUD: the sector strip (taken, in play, to come), the round, the attackers' reinforcements;
   * the objectives in play with their state (a zone's capture, a charge's fuse) and markers on them; your own plant or
   * defuse; and, left behind the line, the fall-back warning with its countdown.
   */
  private btFrame(md: ModeSnapshot, parts: string[], own: string[], mark: (id: string, p: Vec3, color: string, icon: string, label: string) => void, eye: Vec3 | null): void {
    const [round, rounds, , active, pool, , next, outcome] = md.bt!;
    const attacking = this.attacking;
    const me = this.slot();
    const strip = this.sectors
      .map((s, i) => `<i class="bt-sec ${i < active ? 'done' : i === active ? 'on' : 'next'}" title="${escapeHtml(s.name)}">${sectorLetter(i)}</i>`)
      .join('');
    const current = this.sectors[active];
    const where = outcome !== BT_ROUND_PLAYING ? (outcome === BT_ROUND_ATTACKERS ? 'Broken through' : 'The line held') : current ? escapeHtml(current.name) : '';
    // (Whoever only watches is on neither side: who attacks, in no side's colour.)
    const watching = !this.myTeam;
    const [side, tone, words] = watching ? ['watch', '#f2f2f2', `Attacking: ${escapeHtml(this.teamName(this.attackTeam))}`] : attacking ? ['attack', '#ff8a3a', 'Attack'] : ['defend', '#5ab0ff', 'Defend'];
    parts.push(`<span class="ms bt-strip" data-bt-sector="${active}" data-bt-side="${side}" style="color:${tone}"><b>${words}</b>${strip}<em>${where}${rounds > 1 ? ` · round ${round}/${rounds}` : ''}${next ? ` · next round in ${next}s` : ''}</em></span>`);
    parts.push(`<span class="ms bt-pool" data-bt-pool="${pool}" style="color:${pool === 0 ? '#ff4a3a' : pool < 10 ? '#ffb03b' : '#f2f2f2'}"><b>⚑</b><em>Reinforcements ${pool}</em></span>`);
    // The objectives in play.
    const near = (p: Vec3, r: number) => !!eye && Math.hypot(p.x - eye.x, p.z - eye.z) <= r && Math.abs(eye.y - 1.6 - p.y) < 2;
    let need = 0;
    let gone = 0;
    for (const [i, state, progress, extra, actor] of md.bo ?? []) {
      const o = this.btObjective(i);
      const e = this.map.entities[i];
      if (!e || o.sector !== current?.order) continue;
      if (o.kind === 'target') {
        need++;
        if (state === BT_OBJ_DONE) gone++;
      }
      if (state !== BT_OBJ_ACTIVE && state !== BT_OBJ_PLANTED && state !== BT_OBJ_DONE) continue;
      const at = { x: e.position[0], y: e.position[1], z: e.position[2] };
      const color = state === BT_OBJ_PLANTED ? '#ff4a3a' : BT_COLORS[o.kind];
      let word: string;
      if (o.kind === 'target') word = state === BT_OBJ_DONE ? 'destroyed' : state === BT_OBJ_PLANTED ? `charge ${extra}s` : 'standing';
      else if (state === BT_OBJ_DONE) word = 'captured';
      else word = `${progress}%${extra === BT_IN_BOTH ? ' · contested' : extra === BT_IN_ATTACKERS ? ' · taking' : extra === BT_IN_DEFENDERS ? ' · held' : ''}`;
      parts.push(`<span class="ms bt-obj" data-bt-obj="${escapeHtml(o.label)}" data-state="${state}" style="color:${state === BT_OBJ_DONE ? '#8a93a6' : color}"><b>${o.kind === 'target' ? '✱' : '◆'}</b><em>${escapeHtml(o.label)} ${word}</em></span>`);
      if (state === BT_OBJ_DONE) continue;
      const label = watching ? (o.kind !== 'target' ? 'Zone' : state === BT_OBJ_PLANTED ? 'Charge' : 'Target') : o.kind === 'target' ? (state === BT_OBJ_PLANTED ? (attacking ? 'Defend' : 'Defuse') : attacking ? 'Plant' : 'Guard') : attacking ? (o.kind === 'final' ? 'Take' : 'Capture') : 'Hold';
      mark(`bt_${i}`, at, color, o.label, label);
      if (actor === me && progress >= 0) for (const list of [parts, own]) list.push(`<span class="ms me"><em>${state === BT_OBJ_PLANTED ? 'Defusing' : 'Planting'} ${progress}% — hold still</em></span>`);
      else if (o.kind === 'target' && near(at, (e.kind === 'objective' ? e.radius : 2) + 0.2) && ((attacking && state === BT_OBJ_ACTIVE) || (!attacking && !watching && state === BT_OBJ_PLANTED))) {
        for (const list of [parts, own]) list.push(`<span class="ms me"><em>${escapeHtml(this.hud.useKey())}: ${attacking ? 'plant a charge' : 'defuse'}, then hold still</em></span>`);
      }
    }
    if (current && need > (current.need ?? need) && outcome === BT_ROUND_PLAYING) parts.push(`<span class="ms" style="color:#ff7a5a"><em>Targets: ${gone} of ${current.need} destroyed (${need} to choose from)</em></span>`);
    // One side has nobody: the clock stands (breakthrough.ts, wait), and this says why until somebody comes.
    const [attackers, defenders] = [this.attackTeam, this.teams.find((t) => t.id !== this.attackTeam)?.id];
    const empty = outcome !== BT_ROUND_PLAYING ? null : attackers && !this.hud.hasTeam(attackers) ? 'attacks' : defenders && !this.hud.hasTeam(defenders) ? 'defends' : null;
    if (empty) parts.push(`<span class="ms bt-empty" style="color:#f2f2f2"><em>Nobody ${empty}: the clock waits</em></span>`);
    // Left behind the line: the warning, then it hurts.
    const behind = md.bf?.find(([slot]) => slot === me);
    if (this.warning) {
      this.warning.hidden = !behind;
      if (behind) {
        const text = behind[1] > 0 ? `Fall back behind the line! ${behind[1]}` : 'Fall back behind the line!';
        if (this.warning.textContent !== text) this.warning.textContent = text;
        this.warning.classList.toggle('hurting', behind[1] === 0);
      }
    }
    this.hud.waitLabel = (!attacking && !watching) || pool > 0 || this.btPaid ? 'Respawning…' : this.btPaid === null ? 'Waiting to come back' : 'Out of reinforcements';
  }

  dispose(): void {
    if (!this.first) this.visuals.dispose();
    if (this.retakeShown) this.view.retakeRing(this.slot(), null);
    this.warning?.remove();
    this.hud.setModeScores(null);
    this.hud.setModeStatus('');
    this.hud.setModeMarkers([]);
  }
}
