import { BOT_DIFFICULTIES } from '../bots/profile.ts';
import type { HostRulesPatch, HostState, MatchCommand } from '../protocol.ts';
import { botSetLabel, sameBotSet, validateBotSet } from './botSet.ts';
import { botCastLabel, validBotCast } from '../content/botThemes.ts';
import { getWeaponSet, isWeaponSetId, mapWeaponSet } from './weaponSetDefs.ts';
import { isWeatherChoice, mapWeather, weatherLabel } from '../map/weather.ts';
import { cleanDayCycle, mapDayCycle } from '../map/dayCycle.ts';
import { MAX_PLAYER_SLOTS } from './constants.ts';
import { BREAKTHROUGH_POOL, BREAKTHROUGH_POOL_MAX, BREAKTHROUGH_SECTOR_SECONDS, SCORE_LIMIT_MAX, type MatchRules } from './rules.ts';
import { teamCount, teamsLabel, withPending } from './hostRules.ts';
import { validateTeamSizes } from './matchSetup.ts';
import type { BotFiller, Match } from './match.ts';

/** A host's day cycle as the Host tab holds it: 0 off, a length, or null for the map's own. */
const hostDayCycle = (v: number | null | undefined): number | null => (v === 0 ? 0 : (cleanDayCycle(v) ?? null));

/** Whoever runs the match: "Host" in a browser-hosted match, "Admin" on a dedicated server. */
export type HostTitle = 'Host' | 'Admin';

/**
 * The host's mid-match controls over one running match (pause menu → Match):
 * bot count, skill and style, restart and end. The map change itself is the
 * transport's (each one travels its own way). Shared by the dedicated server
 * and the browser match (offline, Host game), which only differ in who may
 * send the commands.
 */
export class HostControl {
  constructor(
    readonly match: Match,
    readonly bots: BotFiller,
    /** Players to keep, bots included. */
    public fill: number,
    private readonly title: HostTitle = 'Host',
    /** Most players the host may set (a browser keeps to BROWSER_MAX_PLAYERS; dedicated hosts MAX_PLAYER_SLOTS). */
    readonly max = MAX_PLAYER_SLOTS,
  ) {
    // The next match (after the scoreboard, or Restart match) plays the rules saved for it.
    match.beforeRound = () => this.playPending();
  }

  /** Rules changed mid-match that wait for the next match (Save for next match; Apply & restart plays them at once). */
  private pending: HostRulesPatch = {};

  /** The rules the next match plays: these now, with the changes waiting for it (a map change and the rotation take them on). */
  nextRules(): MatchRules {
    return withPending(this.match.rules, this.pending);
  }

  /** Told when the rules saved for the next match have gone into play (a new round began with them): the host tells everyone. */
  onNextRules?: () => void;

  /** The changes saved for the next match go into play (a new round is starting). */
  private playPending(): void {
    if (!Object.keys(this.pending).length) return;
    // (The weapon set never waits: it plays at once.)
    const { weaponSet: _set, ...p } = this.pending;
    const { weather, dayCycle, ...q } = p;
    this.match.setRules({ ...q, ...(p.friendlyFire === 'off' ? { friendlyFire: undefined } : {}), ...(weather !== undefined ? { weather: weather ?? undefined } : {}), ...(dayCycle !== undefined ? { dayCycle: dayCycle ?? undefined } : {}) });
    this.pending = {};
    this.onNextRules?.();
  }

  state(): HostState {
    const r = this.match.rules;
    const teams = teamCount(r);
    const sizes = r.teamSizes?.slice(0, teams) ?? [];
    return {
      fill: this.fill,
      teamSize: teams ? (sizes.length ? Math.max(...sizes) : Math.max(1, Math.round(this.fill / teams))) : null,
      teams,
      max: this.max,
      skill: this.bots.skill.id,
      style: r.botStyle ?? 'mixed',
      map: this.match.map.metadata.id,
      mode: r.mode,
      teamNames: this.match.teams?.map((t) => t.name) ?? [],
      teamColors: this.match.teams?.map((t) => t.color) ?? [],
      sizes: teams ? Array.from({ length: teams }, (_, i) => sizes[i] ?? Math.max(1, Math.round(this.fill / teams))) : [],
      rules: { scoreLimit: r.scoreLimit, timeLimitSeconds: r.timeLimitSeconds, friendlyFire: r.friendlyFire ?? 'off', respawnDelayTicks: r.respawnDelayTicks, mixPickups: !!r.mixPickups, dropWeapons: r.dropWeapons !== false, breakthroughPool: r.breakthroughPool ?? BREAKTHROUGH_POOL, breakthroughSectorSeconds: r.breakthroughSectorSeconds ?? BREAKTHROUGH_SECTOR_SECONDS, breakthroughSwap: !!r.breakthroughSwap, weaponSet: isWeaponSetId(r.weaponSet) ? r.weaponSet : null, weather: isWeatherChoice(r.weather) ? r.weather : null, dayCycle: hostDayCycle(r.dayCycle) },
      pending: { ...this.pending },
      botSet: this.bots.botSet,
      ...(this.bots.botSet && !this.bots.hostSet ? { mapBots: true } : {}),
      cast: r.botCast ? [...r.botCast] : null,
      mapCast: validBotCast(this.match.map.botCast),
      mapWeaponSet: mapWeaponSet(this.match.map),
      mapWeather: weatherLabel(mapWeather(this.match.map)),
      mapDayCycle: mapDayCycle(this.match.map),
    };
  }

  /**
   * Run a bots / restart / end command. Returns the line everyone's feed shows
   * ("Host set teams to 8v8"), or an error for the host alone.
   */
  apply(cmd: MatchCommand): { notice?: string; error?: string } {
    const who = this.title;
    if (cmd.c === 'rules') {
      const p: HostRulesPatch = {};
      const r = cmd.rules;
      if (r.scoreLimit !== undefined) p.scoreLimit = Math.max(0, Math.min(SCORE_LIMIT_MAX, Math.round(r.scoreLimit)));
      if (r.timeLimitSeconds !== undefined) p.timeLimitSeconds = Math.max(0, Math.min(7200, Math.round(r.timeLimitSeconds)));
      if (r.respawnDelayTicks !== undefined) p.respawnDelayTicks = Math.max(0, Math.min(1800, Math.round(r.respawnDelayTicks)));
      if (r.friendlyFire !== undefined) p.friendlyFire = r.friendlyFire;
      if (r.breakthroughPool !== undefined) p.breakthroughPool = Math.max(1, Math.min(BREAKTHROUGH_POOL_MAX, Math.round(r.breakthroughPool)));
      if (r.breakthroughSectorSeconds !== undefined) p.breakthroughSectorSeconds = Math.max(60, Math.min(1800, Math.round(r.breakthroughSectorSeconds)));
      if (r.breakthroughSwap !== undefined) p.breakthroughSwap = r.breakthroughSwap;
      // The weather waits for the next match (it is fixed while one plays); null is the map's own.
      if (r.weather !== undefined) p.weather = isWeatherChoice(r.weather) ? r.weather : null;
      // So does the day cycle (0 off; null the map's own).
      if (r.dayCycle !== undefined) p.dayCycle = hostDayCycle(r.dayCycle);
      // Mixing up weapon pickups needs no restart: the pickups roll (or go back) at once.
      let mixed: string | undefined;
      if (r.mixPickups !== undefined && r.mixPickups !== !!this.match.rules.mixPickups) {
        this.match.setRules({ mixPickups: r.mixPickups || undefined });
        mixed = `${who} ${r.mixPickups ? 'mixed up' : 'stopped mixing up'} the weapon pickups`;
      }
      // So does weapon dropping: off clears the drops lying about.
      if (r.dropWeapons !== undefined && r.dropWeapons !== (this.match.rules.dropWeapons !== false)) {
        this.match.setRules({ dropWeapons: r.dropWeapons ? undefined : false });
        const line = `${who} turned weapon drops ${r.dropWeapons ? 'on' : 'off'}`;
        mixed = mixed ? `${mixed}; ${line}` : line;
      }
      // And the weapon set (null: the map's default): the pickups roll within it now, everyone's next life spawns with it.
      const set = r.weaponSet === undefined ? undefined : r.weaponSet === null || !isWeaponSetId(r.weaponSet) ? null : r.weaponSet;
      if (set !== undefined && set !== (isWeaponSetId(this.match.rules.weaponSet) ? this.match.rules.weaponSet : null)) {
        this.match.setRules({ weaponSet: set ?? undefined });
        const line = `${who} set the weapons to ${set ? getWeaponSet(set).name : `the map's (${getWeaponSet(mapWeaponSet(this.match.map)).name})`}`;
        mixed = mixed ? `${mixed}; ${line}` : line;
      }
      this.pending = { ...this.pending, ...p };
      // Back to what's playing now: nothing waits.
      const now = this.match.rules;
      const current = (k: keyof HostRulesPatch) => (k === 'friendlyFire' ? (now.friendlyFire ?? 'off') : k === 'breakthroughPool' ? (now.breakthroughPool ?? BREAKTHROUGH_POOL) : k === 'breakthroughSectorSeconds' ? (now.breakthroughSectorSeconds ?? BREAKTHROUGH_SECTOR_SECONDS) : k === 'breakthroughSwap' ? !!now.breakthroughSwap : k === 'weather' ? (isWeatherChoice(now.weather) ? now.weather : null) : k === 'dayCycle' ? hostDayCycle(now.dayCycle) : now[k]);
      for (const k of Object.keys(this.pending) as (keyof HostRulesPatch)[]) if (current(k) === this.pending[k]) delete this.pending[k];
      if (Object.keys(p).length) return { notice: `${mixed ? `${mixed}; ` : ''}${who} changed the rules for the next match` };
      return mixed ? { notice: mixed } : {};
    }
    if (cmd.c === 'restart') {
      // (The new round puts the rules waiting for it in play: playPending.)
      this.bots.rebalance(this.fill);
      this.match.restartMatch();
      return { notice: `${who} restarted the match` };
    }
    if (cmd.c === 'end') return this.match.endMatch() ? { notice: `${who} ended the match` } : { error: 'The match is not in play' };
    const lines: string[] = [];
    const teams = teamCount(this.match.rules);
    if (teams && cmd.teamSizes !== undefined) {
      const sizes = validateTeamSizes(cmd.teamSizes, this.match.rules.mode, undefined, this.max).sizes.slice(0, teams);
      while (sizes.length < teams) sizes.push(sizes[sizes.length - 1] ?? 1);
      this.match.setRules({ teamSizes: sizes });
      this.fill = sizes.reduce((a, b) => a + b, 0);
      lines.push(`teams to ${sizes.join('v')}`);
    } else if (teams && cmd.teamSize !== undefined) {
      const size = Math.max(1, Math.min(Math.floor(this.max / teams), cmd.teamSize));
      this.match.setRules({ teamSizes: Array.from({ length: teams }, () => size) });
      this.fill = size * teams;
      lines.push(`teams to ${teamsLabel(teams, size)}`);
    } else if (!teams && cmd.fill !== undefined) {
      this.fill = Math.max(1, Math.min(this.max, cmd.fill));
      const coop = this.match.rules.mode === 'core.coop' || this.match.rules.mode === 'core.zombies' || this.match.rules.mode === 'core.horde';
      lines.push(coop ? `the squad to ${this.fill}` : `the match to ${this.fill} players`);
    }
    if (cmd.botSet !== undefined) {
      // Checked again here: the command may come from a console or a test, not only parseClientMessage.
      const next = cmd.botSet === null ? null : (validateBotSet(cmd.botSet)?.set ?? null);
      if (!sameBotSet(next, this.bots.botSet)) {
        this.bots.setBotSet(next);
        lines.push(`the bots to ${botSetLabel(this.bots.botSet)}`);
      }
    }
    if (cmd.cast !== undefined) {
      const next = cmd.cast === null ? undefined : validBotCast(cmd.cast);
      if (JSON.stringify(next) !== JSON.stringify(this.match.rules.botCast)) {
        this.match.setRules({ botCast: next });
        this.bots.recast();
        lines.push(`the bots to ${next === undefined ? `the map's characters (${botCastLabel(this.match.botCast)})` : botCastLabel(next).toLowerCase()}`);
      }
    }
    const skill = cmd.skill && cmd.skill !== this.bots.skill.id ? cmd.skill : undefined;
    const style = cmd.style && cmd.style !== (this.match.rules.botStyle ?? 'mixed') ? cmd.style : undefined;
    if (skill || style) {
      this.bots.retune(BOT_DIFFICULTIES[skill ?? this.bots.skill.id], style);
      if (skill) lines.push(`bot skill to ${skill}`);
      if (style) lines.push(`bot style to ${style}`);
    }
    this.bots.rebalance(this.fill);
    if (!lines.length) return {};
    return { notice: `${who} set ${lines.join(', ')}` };
  }
}
