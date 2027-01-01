import type { InputState } from './input.ts';
import { TOUCH_LAYOUT_EVENT, applyTouchLayout, touchLayout } from './touchLayout.ts';

const DODGE_TITLE = 'Dodge: a quick step; crouched or sprinting, a combat roll';
const THROW_TITLE = 'Hold to aim a throw, let go to throw';

/** What the context buttons need to know, once a frame (session.ts). */
export interface TouchContext {
  /** Something to use in reach: a door, a button, a vehicle, an ammo box, a zipline (or getting out of a seat). */
  use: boolean;
  /** The gun in hand isn't full and there are rounds to load (or it is reloading). */
  reload: boolean;
  /** A grenade or other throwable in hand. */
  throw: boolean;
  /** The gun in hand has a second trigger: what it does in a word, its own rounds, whether it would fire, and its cooldown (s). */
  alt?: { word: string; left: number | null; ready: boolean; wait: number } | null;
  /** The gun in hand has more than one fire mode: the ammo panel is the button that switches it. */
  mode?: boolean;
  /** The class has an ability (Classes), which takes Throw's button: its word, how far it is, and whether a tap would start (or end) it now; null: none. */
  ability?: { word: string; state: string; ready: boolean } | null;
  /** A shield that plants is in hand with another weapon to hold: Reload plants it (the button reads Plant). */
  plant?: boolean;
  /** Swimming: Dodge (which needs a floor) is Rise, held to swim up while the pad steers. */
  swim?: boolean;
}

/** A context button that has been wanted this recently (ms) stays: no blinking in and out at the edge of a door's reach. */
const CONTEXT_LINGER_MS = 600;
/** The first match on a phone points to the size settings once (localStorage). */
const TOUCH_NOTE_KEY = 'tiletrigger.touchNote';
const TOUCH_NOTE_MS = 7000;

/** The pad's middle (this share of its radius) is the jump button; holding it this long crouches instead. */
const PAD_CENTRE = 0.32;
const LONG_PRESS_MS = 380;
/** A finger that leaves the middle this far becomes movement (no jump, no crouch). */
const PAD_SLIDE = 0.5;
/** Pushed past the rim this far, mostly forward: sprint. */
const SPRINT_PAST = 1.2;
const DEADZONE = 0.12;

/**
 * On-screen controls for phones and tablets held sideways (touchDevice.ts).
 * Nothing here plays the game itself: every control is a key of the keyboard
 * (InputState.virtualAction), the pad is an analog stick beside WASD and a drag is
 * mouse look, so touch goes through the same input path as keyboard, mouse and
 * controller.
 *
 *   left        the movement pad; its middle jumps (tap) or crouches (hold);
 *               pushed past its rim forward, you sprint
 *   elsewhere   drag to look (all the screen the pad and buttons leave free)
 *   Fire        hold to fire; drag it to aim while firing
 *   Aim         aim down the sights: held, or a tap to aim and another to stop (Aim: Hold / Toggle,
 *               combatPrefs.ts; Toggle by default on touch)
 *   Alt         the gun's second trigger, named by what it does (Grenade), with its own rounds or its cooldown: held and
 *               dragged to aim, as Fire; only with a gun that has one
 *   ammo panel  a tap switches the fire mode, with a gun that has more than one
 *   Melee       a punch, kick or swing (Y)
 *   Dodge       a dodge-step the way the pad points; crouched or sprinting, a combat roll (V);
 *               swimming it is Rise: held, you swim up (the jump, held) while the pad steers
 *   Reload, Use (E: vehicles, doors, pickups), Throw (hold to aim, let go), Weapons (the wheel), Orders
 *   (Reload, Use and Throw show only when they can act: a gun not full, something in reach, a grenade in hand;
 *   they fade in and out, docs/MOBILE_AUDIT.md round 3)
 *   (Fireteams' order wheel, while you lead a squad), pause
 *   scorebar    tap to show the scoreboard, tap again to hide it
 *
 * The layout (Options → Controls → Touch; touchLayout.ts): button size, opacity and a left-handed swap (the pad on
 * the right, the buttons on the left). The buttons sit in one cluster scaled from its corner.
 */
export class TouchControls {
  readonly el: HTMLDivElement;
  private readonly rotate: HTMLDivElement;
  private readonly abort = new AbortController();
  private readonly aimBtn: HTMLButtonElement;
  private readonly wheelBtn: HTMLButtonElement;
  /** Fireteams: the order wheel's button (shown while you lead a squad). */
  private readonly ordersBtn: HTMLButtonElement;
  /** Quick chat (the chat wheel; its last slice types a line when the host relays chat). */
  private readonly chatBtn: HTMLButtonElement;
  /** Ping (the ping wheel: mark an enemy, a place or an item for your team), when you have a team to tell. */
  private readonly pingBtn: HTMLButtonElement;
  /** Whether the Ping button shows (the session: a team or co-op match). */
  pingShown = false;
  private readonly watchBar: HTMLDivElement;
  /** The scorebar's tap target (proposal 6 in docs/MOBILE_AUDIT.md). */
  private readonly scoresBtn: HTMLButtonElement;
  private readonly joinBtn: HTMLButtonElement;
  /** The context buttons, and when each was last wanted (performance.now()). */
  private readonly context: { key: 'use' | 'reload' | 'throw' | 'alt'; btn: HTMLButtonElement; at: number }[];
  private readonly reloadBtn: HTMLButtonElement;
  private readonly dodgeBtn: HTMLButtonElement;
  /** Dodge is Rise, and when you last swam (performance.now()): bobbing at the surface doesn't flip the word. */
  private swimming = false;
  private swamAt = -1e9;
  /** What a press of it holds down: until it's let go the word stays (held at the surface, you hop out and in). */
  private dodging: 'jump' | 'dodge' | null = null;
  /** The second trigger: its word, and under it its own rounds or the seconds of its cooldown. */
  private readonly altBtn: HTMLButtonElement;
  /** Over the ammo panel, as wide as it and at least a finger high: the fire mode. */
  private readonly modeBtn: HTMLButtonElement;
  private readonly panel = document.getElementById('ammo');
  /** Throw, or the class's ability (Classes), as the throw button is on every device: what it does in a word, and how far it is. */
  private readonly throwBtn: HTMLButtonElement;
  private note: HTMLDivElement | null = null;
  private noted = false;

  constructor(
    private readonly input: InputState,
    parent: HTMLElement,
    private readonly hooks: { pause: () => void; tips?: boolean },
  ) {
    const signal = this.abort.signal;
    this.el = document.createElement('div');
    this.el.id = 'touch-ui';
    this.el.hidden = true;
    const look = div('tc-look');
    const pad = div('tc-pad');
    for (const d of ['up', 'right', 'down', 'left']) pad.append(div(`tc-arm ${d}`));
    const knob = div('tc-knob');
    const jump = div('tc-jump');
    jump.innerHTML = '<span>Jump</span><small>hold: crouch</small>';
    pad.append(knob, jump);
    const btn = (cls: string, label: string, title: string) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `tc-btn ${cls}`;
      b.textContent = label;
      b.setAttribute('aria-label', title);
      return b;
    };
    const fire = btn('tc-fire', 'Fire', 'Fire (drag to aim)');
    this.aimBtn = btn('tc-aim', 'Aim', 'Aim down the sights');
    const melee = btn('tc-melee', 'Melee', 'Quick melee');
    const dodge = btn('tc-dodge', 'Dodge', DODGE_TITLE);
    this.dodgeBtn = dodge;
    const reload = btn('tc-reload', 'Reload', 'Reload');
    this.reloadBtn = reload;
    const use = btn('tc-use', 'Use', 'Use: vehicles, doors, pickups');
    const thrw = btn('tc-throw', '', THROW_TITLE);
    thrw.append(document.createElement('span'), document.createElement('small'));
    thrw.children[0]!.textContent = 'Throw';
    this.throwBtn = thrw;
    this.altBtn = btn('tc-alt', '', 'Second trigger (drag to aim)');
    this.altBtn.append(document.createElement('span'), document.createElement('small'));
    this.modeBtn = btn('tc-mode', '', 'Switch the fire mode');
    this.modeBtn.hidden = true;
    // Shown when they can act (update): until the first frame says so, out of the way.
    this.context = [
      { key: 'use', btn: use, at: -1e9 },
      { key: 'reload', btn: reload, at: -1e9 },
      { key: 'throw', btn: thrw, at: -1e9 },
      { key: 'alt', btn: this.altBtn, at: -1e9 },
    ];
    for (const c of this.context) c.btn.classList.add('tc-idle');
    this.wheelBtn = btn('tc-wheel', 'Weapons', 'Weapon wheel');
    this.ordersBtn = btn('tc-orders', 'Orders', 'Squad orders (the order wheel)');
    this.ordersBtn.hidden = true;
    const pause = btn('tc-pause', 'II', 'Pause');
    this.chatBtn = btn('tc-chat', 'Chat', 'Quick chat: a message for your team, or type a line');
    this.chatBtn.hidden = true;
    this.pingBtn = btn('tc-ping', 'Ping', 'Ping: mark an enemy, a place or an item for your team');
    this.pingBtn.hidden = true;
    // Over the scorebar (top middle): a tap shows the scoreboard, another hides it (Tab on a keyboard, held).
    this.scoresBtn = btn('tc-scores', '', 'Scores: tap to show or hide the scoreboard');
    // The action buttons in one cluster (scaled together from its bottom corner; left-handed puts it on the left).
    const cluster = div('tc-cluster');
    cluster.append(fire, this.aimBtn, this.altBtn, melee, dodge, reload, use, thrw, this.wheelBtn, this.ordersBtn);
    this.el.append(look, pad, cluster, pause, this.chatBtn, this.pingBtn, this.scoresBtn, this.modeBtn);
    // Watching (dead, or spectating): previous / next player, follow or free camera, and Join (spectators).
    this.watchBar = div('tc-watch');
    this.watchBar.hidden = true;
    const watchBtn = (label: string, title: string, action: string) => {
      const b = btn('tc-wbtn', label, title);
      b.addEventListener(
        'pointerdown',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.input.virtualAction(action, true);
          this.input.virtualAction(action, false);
        },
        { signal },
      );
      return b;
    };
    this.joinBtn = watchBtn('Join', 'Join the game', 'joinGame');
    this.watchBar.append(watchBtn('◀', 'Previous player', 'specPrev'), watchBtn('Camera', 'Follow players or fly the free camera', 'specCamera'), watchBtn('▶', 'Next player', 'specNext'), this.joinBtn);
    this.el.append(this.watchBar);
    this.rotate = div('');
    this.rotate.id = 'touch-rotate';
    this.rotate.innerHTML = '<div><b>Turn your phone sideways</b><small>Tile Trigger plays in landscape</small></div>';
    parent.append(this.el, this.rotate);

    const opts = { signal };
    const stop = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    /**
     * Track one finger from pointerdown on `target` until it lifts (captured, so it can leave the button). `up` is
     * called for a lift and for a touch the browser called off (pointercancel, or the capture lost: a system gesture,
     * the page hidden); `cancelled` says which, and a cancelled touch only lets go: nothing it would do on a lift
     * (BR02, docs/audits/gpt/BROWSER-RESUME.md).
     */
    const track = (target: HTMLElement, h: { down: (e: PointerEvent) => void; move?: (e: PointerEvent) => void; up: (e: PointerEvent, cancelled: boolean) => void }) => {
      const fingers = new Set<number>();
      target.addEventListener(
        'pointerdown',
        (e) => {
          stop(e);
          try {
            target.setPointerCapture(e.pointerId);
          } catch {
            // Not a live pointer (a synthetic event): tracked all the same.
          }
          fingers.add(e.pointerId);
          h.down(e);
        },
        opts,
      );
      target.addEventListener(
        'pointermove',
        (e) => {
          if (fingers.has(e.pointerId)) h.move?.(e);
        },
        opts,
      );
      const end = (e: PointerEvent) => {
        if (!fingers.delete(e.pointerId)) return;
        h.up(e, e.type !== 'pointerup');
      };
      target.addEventListener('pointerup', end, opts);
      target.addEventListener('pointercancel', end, opts);
      target.addEventListener('lostpointercapture', end, opts);
    };
    /** A drag that turns the view: the change since the last move. */
    const dragLook = () => {
      const last = new Map<number, { x: number; y: number }>();
      return {
        start: (e: PointerEvent) => last.set(e.pointerId, { x: e.clientX, y: e.clientY }),
        move: (e: PointerEvent) => {
          const l = last.get(e.pointerId);
          if (!l) return;
          this.input.addTouchLook(e.clientX - l.x, e.clientY - l.y);
          last.set(e.pointerId, { x: e.clientX, y: e.clientY });
        },
        end: (e: PointerEvent) => last.delete(e.pointerId),
      };
    };
    const lookDrag = dragLook();
    track(look, { down: lookDrag.start, move: lookDrag.move, up: lookDrag.end });
    /** A trigger: held it fires, dragged it aims. */
    const trigger = (b: HTMLElement, action: string) => {
      const drag = dragLook();
      track(b, {
        down: (e) => {
          drag.start(e);
          b.classList.add('on');
          this.input.virtualAction(action, true);
        },
        move: drag.move,
        up: (e) => {
          drag.end(e);
          b.classList.remove('on');
          this.input.virtualAction(action, false);
        },
      });
    };
    trigger(fire, 'fire');
    trigger(this.altBtn, 'altFire');
    /** A button that holds an action (keyBindings.ts) while pressed. */
    const holdKey = (b: HTMLElement, action: string) =>
      track(b, {
        down: () => {
          b.classList.add('on');
          this.input.virtualAction(action, true);
        },
        up: () => {
          b.classList.remove('on');
          this.input.virtualAction(action, false);
        },
      });
    holdKey(melee, 'melee');
    // What a press began is what its lift ends, in the water or out of it by then.
    track(dodge, {
      down: () => {
        dodge.classList.add('on');
        this.dodging = this.swimming ? 'jump' : 'dodge';
        this.input.virtualAction(this.dodging, true);
      },
      up: () => {
        dodge.classList.remove('on');
        if (this.dodging) this.input.virtualAction(this.dodging, false);
        this.dodging = null;
      },
    });
    holdKey(reload, 'reload');
    holdKey(use, 'use');
    // (With a class that has an ability this is the ability's button, as G is: it says so, update.)
    track(thrw, {
      down: () => {
        thrw.classList.add('on');
        this.input.virtualAction('throw', true);
      },
      up: (_e, cancelled) => {
        thrw.classList.remove('on');
        // Throw throws on its lift: a touch called off calls the throw off instead.
        if (cancelled) this.input.cancelThrow();
        this.input.virtualAction('throw', false);
      },
    });
    holdKey(this.modeBtn, 'fireMode');
    // Aim holds the aim action while pressed: the input's own latch makes it a toggle when Aim is set to Toggle (combatPrefs.ts).
    track(this.aimBtn, {
      down: () => this.input.virtualAction('aim', true),
      up: () => this.input.virtualAction('aim', false),
    });
    track(this.wheelBtn, {
      down: () => {
        if (this.input.wheelOpen) this.input.closeWheel(false);
        else this.input.openWheel('touch');
      },
      up: () => undefined,
    });
    track(this.ordersBtn, {
      down: () => {
        if (this.input.wheelOpen) this.input.closeWheel(false);
        else this.input.openWheel('touch', 'order');
      },
      up: () => undefined,
    });
    track(this.chatBtn, {
      down: () => {
        if (this.input.wheelOpen) this.input.closeWheel(false);
        else this.input.openWheel('touch', 'chat');
      },
      up: () => undefined,
    });
    track(this.pingBtn, {
      down: () => {
        if (this.input.wheelOpen) this.input.closeWheel(false);
        else this.input.openWheel('touch', 'ping');
      },
      up: () => undefined,
    });
    track(pause, { down: () => this.hooks.pause(), up: () => undefined });
    track(this.scoresBtn, { down: () => this.input.toggleScoreboard(), up: () => undefined });

    // The pad: an analog stick drawn as a d-pad; its middle is jump (tap) and crouch (hold).
    let centre: { id: number; at: number; timer: number; long: boolean } | null = null;
    let sprinting = false;
    const vec = (e: PointerEvent) => {
      const r = pad.getBoundingClientRect();
      const half = r.width / 2;
      return { x: (e.clientX - r.left - half) / half, y: (e.clientY - r.top - half) / half };
    };
    const setMove = (x: number, y: number) => {
      const len = Math.hypot(x, y);
      const k = len > 1 ? 1 / len : 1;
      const mx = Math.abs(x * k) < DEADZONE ? 0 : x * k;
      const my = Math.abs(y * k) < DEADZONE ? 0 : y * k;
      this.input.setTouchMove(mx, -my);
      knob.style.transform = `translate(${mx * 100}%, ${my * 100}%)`;
      const sprint = len > SPRINT_PAST && -y / len > 0.75;
      if (sprint !== sprinting) {
        sprinting = sprint;
        this.input.virtualAction('sprint', sprint);
        pad.classList.toggle('sprint', sprint);
      }
    };
    const endCentre = () => {
      if (!centre) return;
      clearTimeout(centre.timer);
      jump.classList.remove('on');
      centre = null;
    };
    track(pad, {
      down: (e) => {
        const v = vec(e);
        if (Math.hypot(v.x, v.y) < PAD_CENTRE) {
          jump.classList.add('on');
          const c = {
            id: e.pointerId,
            at: e.timeStamp,
            long: false,
            timer: window.setTimeout(() => {
              // Held: crouch (toggle), with a tick of the phone's vibration where it has one. On the next frame,
              // not now: a busy page can run this timer before it handles a lift that already happened, and
              // touch events are handled before animation frames, so a tap's lift is seen first.
              requestAnimationFrame(() => {
                if (centre !== c) return;
                c.long = true;
                this.input.virtualAction('crouch', true);
                this.input.virtualAction('crouch', false);
                navigator.vibrate?.(15);
              });
            }, LONG_PRESS_MS),
          };
          centre = c;
        } else setMove(v.x, v.y);
      },
      move: (e) => {
        const v = vec(e);
        if (centre?.id === e.pointerId) {
          // Slid off the middle: it's movement now.
          if (Math.hypot(v.x, v.y) < PAD_SLIDE) return;
          endCentre();
        }
        setMove(v.x, v.y);
      },
      up: (e, cancelled) => {
        if (centre?.id === e.pointerId && cancelled) endCentre();
        if (centre?.id === e.pointerId) {
          // Tap or hold, by when the finger really went down and came up (event times): on a slow frame the
          // lift can be handled after the hold timer ran, so a tap that crouched by mistake stands back up.
          const tap = e.timeStamp - centre.at < LONG_PRESS_MS;
          if (tap && centre.long) {
            this.input.virtualAction('crouch', true);
            this.input.virtualAction('crouch', false);
          }
          if (tap && centre.long && !this.input.crouchOn && !this.input.spectating) {
            // Crouched by mistake and stood back up: jump on the tick after (pressed now, it would only stand
            // you up from the crouch the mistake already put you in).
            this.input.jumpAfterStanding();
          } else if (tap) {
            // A tap: jump (it also stands you up), or while you're down switch the camera, as Space does.
            const act = this.input.spectating ? 'specCamera' : 'jump';
            this.input.virtualAction(act, true);
            this.input.virtualAction(act, false);
          }
          endCentre();
        }
        setMove(0, 0);
      },
    });
    // No long-press menus, text selection or page zoom over the controls.
    this.el.addEventListener('contextmenu', (e) => e.preventDefault(), opts);
    // The layout (size, opacity, left-handed): now, when it changes, and when the window does (Large is held back on short screens).
    const layout = () => applyTouchLayout(document.documentElement, touchLayout(), window.innerHeight);
    layout();
    window.addEventListener(TOUCH_LAYOUT_EVENT, layout, opts);
    window.addEventListener('resize', layout, opts);
    // The fire mode's button lies over the ammo panel, wherever the layout and what stands in it put that.
    if (this.panel && typeof ResizeObserver === 'function') {
      const seen = new ResizeObserver(() => this.placeMode());
      seen.observe(this.panel);
      signal.addEventListener('abort', () => seen.disconnect());
      for (const e of [TOUCH_LAYOUT_EVENT, 'resize']) window.addEventListener(e, () => this.placeMode(), opts);
    }
  }

  /** The fire mode's button over the ammo panel: its width, and up from its foot at least 44 px high (Reload is right below). */
  private placeMode(): void {
    if (this.modeBtn.hidden || !this.panel) return;
    const r = this.panel.getBoundingClientRect();
    const high = Math.max(44, r.height);
    Object.assign(this.modeBtn.style, { left: `${r.left}px`, top: `${r.bottom - high}px`, width: `${r.width}px`, height: `${high}px` });
  }

  /** Shown while you play; hidden in the pause menu. Keeps the Aim and Weapons buttons' state in step. */
  setActive(on: boolean): void {
    if (this.el.hidden === !on) return;
    this.el.hidden = !on;
    if (on) this.showNote();
    // Paused: the scoreboard a tap opened closes (the pause menu shows the scores).
    if (!on && this.input.scoreboardPinned) this.input.toggleScoreboard();
  }

  /** Out of play: the watching buttons (Join for spectators by choice); null hides them. */
  setWatching(w: { join: boolean } | null): void {
    if (this.watchBar.hidden !== !w) this.watchBar.hidden = !w;
    if (w && this.joinBtn.hidden === w.join) this.joinBtn.hidden = !w.join;
  }

  /**
   * The first match on a phone: one line pointing to the button settings, for a few seconds (never again after).
   * Only where the match shows first-time tips (not in browser tests unless they ask).
   */
  private showNote(): void {
    if (this.noted || !this.hooks.tips) return;
    this.noted = true;
    try {
      if (localStorage.getItem(TOUCH_NOTE_KEY)) return;
      localStorage.setItem(TOUCH_NOTE_KEY, '1');
    } catch {
      return;
    }
    const note = div('tc-note');
    note.setAttribute('role', 'status');
    note.textContent = 'Buttons too big or small? Options → Controls → Touch';
    this.el.append(note);
    this.note = note;
    window.setTimeout(() => note.classList.add('gone'), TOUCH_NOTE_MS);
    window.setTimeout(() => (note.remove(), this.note === note && (this.note = null)), TOUCH_NOTE_MS + 600);
  }

  /**
   * Once a frame: the toggle buttons show their state, and the context buttons (Use, Reload, Throw) show when they can
   * act. A button held down stays until let go; one wanted a moment ago stays a little longer (no flicker at a
   * door's edge); they fade (CSS), never flash.
   */
  update(ctx?: TouchContext): void {
    if (ctx) {
      const now = performance.now();
      // A shield in hand plants on Reload (docs/GUNPLAY_SPEC.md, "A planted shield"): the button says so.
      const label = ctx.plant ? 'Plant' : 'Reload';
      if (this.reloadBtn.textContent !== label) {
        this.reloadBtn.textContent = label;
        this.reloadBtn.setAttribute('aria-label', ctx.plant ? 'Plant the shield as cover' : 'Reload');
      }
      if (ctx.swim) this.swamAt = now;
      const swimming = now - this.swamAt <= CONTEXT_LINGER_MS;
      if (this.swimming !== swimming && !this.dodging) {
        this.swimming = swimming;
        this.dodgeBtn.textContent = swimming ? 'Rise' : 'Dodge';
        this.dodgeBtn.setAttribute('aria-label', swimming ? 'Rise: hold to swim up' : DODGE_TITLE);
      }
      if (ctx.alt) {
        const { word, left, ready, wait } = ctx.alt;
        const [name, count] = this.altBtn.children as unknown as [HTMLElement, HTMLElement];
        const under = wait > 0 ? `${Math.ceil(wait)} s` : left === null ? '' : String(left);
        if (name.textContent !== word) name.textContent = word;
        if (count.textContent !== under) count.textContent = under;
        if (this.altBtn.classList.contains('out') === ready) this.altBtn.classList.toggle('out', !ready);
      }
      const ability = ctx.ability ?? null;
      const [does, far] = this.throwBtn.children as unknown as [HTMLElement, HTMLElement];
      const word = ability?.word ?? 'Throw';
      if (does.textContent !== word) {
        does.textContent = word;
        this.throwBtn.setAttribute('aria-label', ability ? `Class ability: ${word}` : THROW_TITLE);
        this.throwBtn.classList.toggle('tc-ability', !!ability);
      }
      if (far.textContent !== (ability?.state ?? '')) far.textContent = ability?.state ?? '';
      const waits = !!ability && !ability.ready;
      if (this.throwBtn.classList.contains('out') !== waits) this.throwBtn.classList.toggle('out', waits);
      const mode = !!ctx.mode;
      if (this.modeBtn.hidden === mode) {
        this.modeBtn.hidden = !mode;
        this.panel?.classList.toggle('mode-button', mode);
        this.placeMode();
      }
      for (const c of this.context) {
        if (ctx[c.key] || (c.key === 'throw' && ability)) c.at = now;
        const idle = now - c.at > CONTEXT_LINGER_MS && !c.btn.classList.contains('on');
        if (c.btn.classList.contains('tc-idle') !== idle) c.btn.classList.toggle('tc-idle', idle);
      }
    }
    this.aimBtn.classList.toggle('on', this.input.aimShown && this.input.locked);
    this.scoresBtn.classList.toggle('on', this.input.scoreboardPinned);
    this.wheelBtn.classList.toggle('on', this.input.wheelOpen && this.input.wheelKind === 'weapon');
    if (this.ordersBtn.hidden === this.input.ordersOn) this.ordersBtn.hidden = !this.input.ordersOn;
    this.ordersBtn.classList.toggle('on', this.input.wheelOpen && this.input.wheelKind === 'order');
    if (this.chatBtn.hidden === this.input.chatOn) this.chatBtn.hidden = !this.input.chatOn;
    this.chatBtn.classList.toggle('on', this.input.wheelOpen && this.input.wheelKind === 'chat');
    const ping = this.pingShown && this.input.pingOn;
    if (this.pingBtn.hidden === ping) this.pingBtn.hidden = !ping;
    this.pingBtn.classList.toggle('on', this.input.wheelOpen && this.input.wheelKind === 'ping');
  }

  dispose(): void {
    this.abort.abort();
    this.el.remove();
    this.rotate.remove();
  }
}

function div(cls: string): HTMLDivElement {
  const d = document.createElement('div');
  if (cls) d.className = cls;
  return d;
}
