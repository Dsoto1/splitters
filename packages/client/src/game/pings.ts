import { type GameEvent, type PingKind, type Vec3, getItem } from '@tiletrigger/shared';
import type { Hud, ScreenMarker } from './hud.ts';
import type { MinimapBlip } from './minimap.ts';

/**
 * How each ping looks (steady markers: no blinking or flashing, under Reduce flashing as without): its colour, icon,
 * word on the marker, the ping wheel's name and hint, how long it lasts (ms) and what teammates read in the feed.
 */
const PING_STYLES: Record<PingKind | 'mark', { color: string; icon: string; word: string; name: string; hint: string; ms: number; callout: string }> = {
  mark: { color: '#ffd24a', icon: '●', word: '', name: 'Mark', hint: 'What you aim at', ms: 6000, callout: 'Look here!' },
  enemy: { color: '#ff3b3b', icon: '◆', word: 'Enemy', name: 'Enemy', hint: 'The one in your sights', ms: 4000, callout: 'Enemy here!' },
  go: { color: '#4ad6ff', icon: '▲', word: 'Go', name: 'Go here', hint: 'Head for this spot', ms: 8000, callout: 'Go here!' },
  danger: { color: '#ff9f1a', icon: '!', word: 'Danger', name: 'Danger', hint: 'Watch this spot', ms: 8000, callout: 'Danger here!' },
  item: { color: '#7dff7a', icon: '+', word: 'Item', name: 'Item', hint: 'The pickup nearest the spot', ms: 8000, callout: 'Item here!' },
  defend: { color: '#c39bff', icon: '■', word: 'Defend', name: 'Defend', hint: 'Hold this spot', ms: 10000, callout: 'Defend here!' },
};
export const pingStyle = (kind: PingKind | undefined) => PING_STYLES[kind ?? 'mark'];
export const itemName = (id: string): string => {
  try {
    return getItem(id)?.displayName ?? 'Item';
  } catch {
    return 'Item';
  }
};
/** What a teammate's ping says in the feed. */
export const pingCallout = (kind: PingKind | undefined, item?: string): string => (kind === 'item' && item ? `${itemName(item)} here!` : pingStyle(kind).callout);

/** A ping on screen: where, who (an enemy when `target` is set), until when. */
export interface Ping {
  id: number;
  at: Vec3;
  target?: number;
  until: number;
  from: number;
  kind?: PingKind;
  item?: string;
  /** The team it was kept for (a team ping); none: the player's own mark in a free-for-all. */
  team?: string;
}

/** Who a board is for, and when: what `PingBoard.prune` checks the pings against. */
export interface PingViewer {
  me: number;
  hud: Hud;
  now: number;
}

/**
 * One player's pings (their team's, or their own alone in a free-for-all): kept from the match's ping events, drawn
 * as markers in their view (or arrows at its edge) and as dots on their minimap. Each player on a split screen has
 * their own: the markers are placed in their view's box, and the two may be on different teams.
 */
export class PingBoard {
  private pings: Ping[] = [];
  private nextId = 1;

  get list(): readonly Ping[] {
    return this.pings;
  }

  /** A ping event: kept when it is this player's team's (or their own), and called out in their feed when a teammate's. */
  event(ev: Extract<GameEvent, { e: 'ping' }>, me: number, hud: Hud): void {
    const mine = hud.team(me)?.id;
    if (!(ev.team ? ev.team === mine : ev.s === me)) return;
    // One ping per player at a time.
    this.pings = this.pings.filter((p) => p.from !== ev.s);
    const kind = ev.k ?? (ev.t !== undefined ? 'enemy' : undefined);
    this.pings.push({ id: this.nextId++, at: { x: ev.p[0], y: ev.p[1], z: ev.p[2] }, ...(ev.t !== undefined ? { target: ev.t } : {}), until: performance.now() + pingStyle(kind).ms, from: ev.s, ...(kind ? { kind } : {}), ...(ev.i ? { item: ev.i } : {}), ...(ev.team ? { team: ev.team } : {}) });
    if (ev.s !== me) hud.say(ev.s, pingCallout(kind, ev.i));
  }

  clear(): void {
    this.pings = [];
  }

  /**
   * Drops what this player should no longer see (HU04, docs/audits/gpt/HUD.md), once for the view and the minimap
   * alike: pings past their time; a team's pings once the player is no longer on that team (a switch, or out to
   * spectate); and a call on an enemy who is now on the player's side. A roster update that leaves their team as it was
   * keeps its pings, and a free-for-all player's own marks have no team to leave.
   */
  prune(o: PingViewer): void {
    const mine = o.hud.team(o.me)?.id;
    this.pings = this.pings.filter((p) => {
      if (p.until <= o.now) return false;
      if (p.team === undefined) return true;
      if (p.team !== mine) return false;
      return p.target === undefined || o.hud.team(p.target)?.id !== mine;
    });
  }

  /** The pings as minimap dots (`viewer`: pruned for them first, as the view's markers are). */
  blips(viewer?: PingViewer): MinimapBlip[] {
    if (viewer) this.prune(viewer);
    return this.pings.map((p) => ({ x: p.at.x, z: p.at.z, color: pingStyle(p.kind ?? (p.target !== undefined ? 'enemy' : undefined)).color, ...(p.target !== undefined ? { live: true } : {}) }));
  }

  /**
   * The pings as screen markers in this player's view (`size`: its box; `project`: into it), following a pinged enemy
   * while they're seen; out of view, an arrow at the view's edge. Past ones are dropped.
   */
  markers(o: { me: number; hud: Hud; eye: Vec3; yaw: number; poses: readonly { slot: number; x: number; y: number; z: number; alive: boolean }[]; project: (p: Vec3) => { x: number; y: number } | null; now: number }): ScreenMarker[] {
    this.prune(o);
    const { eye } = o;
    const { w, h } = o.hud.size();
    // (A split view is short: the arrows keep nearer its edge.)
    const inset = Math.min(70, h * 0.18);
    const list: ScreenMarker[] = [];
    for (const p of this.pings) {
      const pose = p.target !== undefined ? o.poses.find((q) => q.slot === p.target && q.alive) : undefined;
      const at = pose ? { x: pose.x, y: pose.y + 2.2, z: pose.z } : { x: p.at.x, y: p.at.y + 0.6, z: p.at.z };
      const style = pingStyle(p.kind ?? (p.target !== undefined ? 'enemy' : undefined));
      const color = style.color;
      const what = p.kind === 'item' && p.item ? itemName(p.item) : style.word;
      const label = `${what ? `${what} · ` : ''}${p.from === o.me ? '' : `${o.hud.name(p.from)} · `}${Math.round(Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z))} m`;
      const screen = o.project(at);
      if (screen && screen.x > 30 && screen.x < w - 30 && screen.y > Math.min(60, inset) && screen.y < h - 30) list.push({ id: `ping${p.id}`, x: screen.x, y: screen.y, color, icon: style.icon, label });
      else {
        const bearing = Math.atan2(at.x - eye.x, at.z - eye.z) - o.yaw;
        const a = Math.atan2(Math.sin(bearing), Math.cos(bearing));
        list.push({ id: `ping${p.id}`, x: w / 2 + Math.sin(a) * (w / 2 - 70), y: h / 2 - Math.cos(a) * (h / 2 - inset), color, icon: style.icon, label, edge: a });
      }
    }
    return list;
  }
}
