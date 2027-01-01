import {
  mapSizeInBays,
  MAP_CATEGORIES,
  DEFAULT_MAP_CATEGORY,
  type MapCategoryId,
  MAP_TIERS,
  MAP_TIER_LABELS,
  mapGates,
  mapTier,
  type MapTier,
  autoPlayerCaps,
  BACKDROP_GROUNDS,
  blockBoxes,
  BLOOD_AMOUNTS,
  BORDER_LABELS,
  BORDER_SIDES,
  BORDER_STYLES,
  borderRect,
  botCastLabel,
  botSetLabel,
  castLooks,
  coreThemes,
  coreMaterials,
  groundThemes,
  terrainGroundTheme,
  type GroundThemeDefinition,
  DEFAULT_BLOOD,
  fitBounds, limitsOf,
  getWeaponSet,
  hasBorder,
  hasRemovedMode,
  isTeamMode,
  mapBotSet,
  mapPlayerCaps,
  mapTeams,
  mapWeaponSet,
  MAX_TEAMS,
  MODE_LABELS,
  placementCells,
  playableModes,
  OWN_MODE_ONLY,
  type GameMode,
  propBoxes,
  resolveBackdrop,
  SCENERY_IDS,
  SCENERY_LABELS,
  setupFamily,
  SKIES,
  SKY_IDS,
  teamLayoutLabel,
  TERRAIN_MATERIAL_LABELS,
  validBotCast,
  weaponSetList,
  AMMO_RULES,
  AMMO_RULE_LABELS,
  COMBAT_SCALES,
  HEADSHOT_LABELS,
  HEADSHOT_RULES,
  STANDARD_COMBAT,
  combatRulesOf,
  combatSummary,
  mapCombatRules,
  scaleLabel,
  type CombatRules,
  withMainMode,
  type Backdrop,
  type BackdropGround,
  type BloodSettings,
  type BorderStyle,
  type BoundaryStyle,
  type MapBotSet,
  type MapDocument,
  type MapPhysics,
  type SceneryId,
  type SkyId
} from '@tiletrigger/shared';
import { playAreaAsked } from './playAreaTool.ts';
import { botManager } from '../frontend/botManager.ts';
import { botTypePicker, choice, ruleSwitch, stepper, type ChoiceOption } from '../frontend/setupControls.ts';

/**
 * A setting picked from a few choices, as chips under its name (owner, 2026-11-19, "5a": Match Setup's simple pickers
 * in MapMaker's settings too, no drop-downs). IDs: `id` the chips, each one's data-value.
 */
function chips<T extends string>(label: string, id: string, options: readonly ChoiceOption<T>[], value: T, onPick: (v: T) => void): HTMLElement {
  const box = choice(options, value, onPick, id);
  box.classList.add('wrap');
  const r = row(label, box);
  r.classList.add('stack');
  return r;
}
import { BOT_SET_PRESETS } from '../playlists.ts';
import { cardShotSection, type CardShotHost } from './cardShot.ts';
import type { EditorApp } from './editorApp.ts';
import { button, escapeHtml, numberInput, row, small, text } from './editorDom.ts';
import { rebuildKeepingEdit } from './inspectorKeep.ts';
import { CARD_HIDDEN_KINDS, SHIPPED_IDS } from './editorParts.ts';
import { thumbnailSection, type ThumbHost } from './makerThumb.ts';
import { teamLayoutChoices } from './teamLayouts.ts';
import { ALSO_MODES, BOUNDARY_CHOICES, BOUNDARY_HEIGHT, BOUNDARY_MARGIN, MAIN_MODES } from './newMapSetup.ts';
import { removedModesRow } from './removedModes.ts';
import { matchDefaultsPanel } from './matchDefaultsPanel.ts';
import { skyWeatherSection, type SkyWeatherHost } from './skyWeatherSection.ts';
import { changeGroundTheme, changeStructureTheme } from './themeChangeDialog.ts';
import { groundThemeLabel } from './editorParts.ts';

/** Map properties, the inspector with nothing selected: name, theme, players, modes, teams, weapons, bots, time and weather, layers, blood, physics, the boundary, and Environment → Sky's backdrop (split out of editorApp.ts, MapMaker overhaul Phase 2 item 5). */
export class MapProperties {
  constructor(readonly app: EditorApp) {}

  /** Map properties' time of day and weather (skyWeatherSection.ts). */
  private get skyWeatherHost(): SkyWeatherHost {
    return { current: () => this.app.doc, run: (label, cmd) => this.app.run(label, cmd), preview: (h, w) => this.app.view.previewSky(this.app.doc, h, w), hear: this.app.hear };
  }

  /** What the card shot (cardShot.ts) needs from the editor. */
  readonly cardHost: CardShotHost = {
    view: () => this.app.view,
    current: () => this.app.doc,
    standOn: () => [...this.app.mapBoxes(), ...blockBoxes(this.app.viewDoc), ...propBoxes(this.app.viewDoc)],
    ground: () => this.app.shownGround,
    run: (label, cmd) => this.app.run(label, cmd),
    showAll: () => this.app.showAll,
    setShowAll: (on) => this.app.setShowAll(on, true),
    hideMarkers: (on) => {
      const kinds = this.app.view.hiddenKinds;
      kinds.clear();
      if (on) for (const k of CARD_HIDDEN_KINDS) kinds.add(k);
      this.app.updateSelectionVisuals();
    },
    leavePlan: () => this.app.plan.exit(),
    toast: (message, error) => this.app.toast(message, error),
  };

  /** What Set thumbnail (makerThumb.ts) needs from the editor. */
  readonly thumbHost: ThumbHost = {
    view: () => this.app.view,
    current: () => this.app.doc,
    shipped: () => SHIPPED_IDS.has(this.app.doc.metadata.id),
    setThumbnail: (thumbnail, camera) => {
      const m = this.app.doc.metadata;
      if (thumbnail === m.thumbnail) return;
      this.app.run(thumbnail ? 'Set thumbnail' : 'Clear thumbnail', { kind: 'setMetadata', before: { thumbnail: m.thumbnail, thumbnailCamera: m.thumbnailCamera }, after: { thumbnail, thumbnailCamera: thumbnail ? camera : undefined } });
    },
    toast: (message, error) => this.app.toast(message, error),
  };

  // ---------------------------------------------------------------- the map's own bots

  /**
   * The map's own bots (MapDocument.bots): names, looks, skills, styles, teams and squads for its PvP bots
   * or, in co-op, the players' side. They play unless the host picks a set of their own. The Bots window
   * (the one match setup and the pause menu use) edits them; one undo step per Apply.
   */
  renderMapBots(el: HTMLElement): void {
    const doc = this.app.doc;
    const head = document.createElement('h3');
    head.textContent = 'Bots';
    const sum = text(doc.bots?.entries.length ? botSetLabel(mapBotSet(doc)) : 'Random bots');
    sum.id = 'ed-bots-sum';
    const open = button(doc.bots ? 'Edit bots…' : 'Name the bots…', () => {
      if (document.getElementById('bot-manager')) return;
      const main = doc.metadata.supportedModes[0] ?? 'core.deathmatch';
      const teams = isTeamMode(main) ? mapTeams(doc, main === 'core.ctf' ? 2 : (doc.teamSetup?.sizes.length ?? 2)) : [];
      const win = botManager({
        set: mapBotSet(doc),
        teams: teams.map((t) => ({ name: t.name, color: t.color })),
        presets: BOT_SET_PRESETS,
        applyLabel: 'Use for this map',
        note: "This map's own bots: they play unless the host picks a set of their own (Play → Match setup → Bots, or the pause menu).",
        onApply: (set) => {
          const after: MapBotSet | null = set ? { name: set.name, fill: set.fill, entries: set.entries.map((e) => ({ ...e })) } : null;
          this.app.run('Map bots', { kind: 'setMapBots', before: this.app.doc.bots ?? null, after });
        },
        onClose: () => document.getElementById('ed-bots-edit')?.focus(),
      });
      document.body.append(win);
    });
    open.id = 'ed-bots-edit';
    el.append(head, row('Bots', sum), row('', open), small('Name your bots, pick their looks, skill, style, team and squad: a scenario\'s cast, or the players\' squad in co-op.'));
    this.renderBotCast(el);
  }

  /**
   * Map properties: the map's default weapon set (MapDocument.weaponSet; sim/weaponSets.ts): what a match here spawns
   * with, what its weapon and grenade pickups hold and what drops, unless the host picks another. Standard (the
   * mode's own loadout, pickups as placed) leaves no `weaponSet` in the file.
   */
  renderWeaponSet(el: HTMLElement): void {
    const now = mapWeaponSet(this.app.doc);
    const pick = chips('Weapon set', 'ed-prop-weapons', weaponSetList().map((w) => [w.id, w.name] as const), now, (v) => {
      const after = v === 'standard' ? null : v;
      if (after !== (this.app.doc.weaponSet ?? null)) this.app.run('Weapon set', { kind: 'setWeaponSet', before: this.app.doc.weaponSet ?? null, after });
    });
    for (const b of pick.querySelectorAll<HTMLElement>('button')) b.title = getWeaponSet(b.dataset.value!).blurb;
    const hint = small(`${getWeaponSet(now).blurb} Hosts can pick another set (Play → Match setup → Weapons, the pause menu's Host tab).`);
    hint.id = 'ed-prop-weapons-hint';
    el.append(pick, hint);
  }

  /**
   * Bot characters (MapDocument.botCast): which looks the map's random bots wear, and so their names (a D-Day map:
   * Soldiers only, named "Sgt. Dunmore"). The eight bot types as tick-boxes (Match Setup's own picker), every one ticked
   * for all; an older map's name set (pirate) shows as its type and is saved as one on the next change. Hosts can change it.
   */
  renderBotCast(el: HTMLElement): void {
    const cast = validBotCast(this.app.doc.botCast);
    const set = (next: string[]) => this.app.run('Bot characters', { kind: 'setBotCast', before: this.app.doc.botCast ?? null, after: next.length ? next : null });
    const sum = text(botCastLabel(cast));
    sum.id = 'ed-cast-sum';
    const picker = botTypePicker({ value: this.app.doc.botCast, id: 'ed-cast', onChange: (v) => set(v ?? []) });
    el.append(row('Bot characters', sum), picker, small(`Random bots wear only these characters and take their names (${castLooks(cast).length} looks). Every type ticked: everyone. Hosts can change it (Match setup, pause menu, server rules).`));
  }

  // ---------------------------------------------------------------- teams

  /** Map properties in team modes: how many teams and how many players on each (2–8 teams of 1–16). */
  renderTeamSetup(el: HTMLElement): void {
    const doc = this.app.doc;
    const sizes = doc.teamSetup?.sizes ?? [4, 4];
    const set = (label: string, next: number[]) => this.app.run(label, { kind: 'setTeamSetup', before: doc.teamSetup, after: { sizes: next } });
    const head = document.createElement('h3');
    head.textContent = `Teams · ${teamLayoutLabel(sizes)}`;
    el.append(head);
    // The common layouts as chips (the one in use lit; an odd one the map was saved with first, lit), each team's
    // size a stepper for any other mix: Match Setup's Teams picker.
    const choices = teamLayoutChoices(sizes);
    const presets = chips('Layout', 'ed-team-preset', choices.map((c) => [c.sizes.join(','), teamLayoutLabel(c.sizes)] as const), sizes.join(','), (v) => set('Set teams', v.split(',').map(Number)));
    for (const b of presets.querySelectorAll<HTMLElement>('button')) {
      const players = b.dataset.value!.split(',').reduce((a, n) => a + Number(n), 0);
      const odd = choices.find((c) => c.odd && c.sizes.join(',') === b.dataset.value);
      if (odd) b.dataset.odd = '1';
      b.title = odd ? `This map's own layout: ${players} players (other mixes: the team steppers below)` : `${players} players`;
    }
    el.append(presets);
    const teams = mapTeams(doc, sizes.length);
    teams.forEach((t, i) => {
      const input = stepper({ value: sizes[i] ?? 1, min: 1, max: 48, label: `${t.name} size`, onChange: (v) => set('Set team size', sizes.map((s, j) => (j === i ? v : s))) });
      input.dataset.team = t.id;
      const label = document.createElement('span');
      label.innerHTML = `<span style="color:${t.color}">●</span> ${escapeHtml(t.name)}`;
      const r = row('', input);
      r.firstElementChild?.replaceWith(label);
      el.append(r);
    });
    const buttons = document.createElement('div');
    buttons.className = 'ed-row-buttons';
    const add = button('+ Team', () => set('Add team', [...sizes, sizes[sizes.length - 1] ?? 2]));
    add.id = 'ed-team-add';
    add.disabled = sizes.length >= MAX_TEAMS;
    const remove = button('− Team', () => set('Remove team', sizes.slice(0, -1)));
    remove.disabled = sizes.length <= 2;
    buttons.append(add, remove);
    const total = sizes.reduce((a, b) => a + b, 0);
    el.append(buttons, small(`${total} players in all${total > 32 ? ' (a match holds 32: the biggest teams will be short)' : ''}. Bots fill every team to its size in TEST and the Arcade.`));
  }

  // ---------------------------------------------------------------- backdrop

  /** What surrounds the map: sky, distant scenery, ground past the border and haze (the theme's unless set). */
  renderBackdropPanel(el: HTMLElement): void {
    const head = document.createElement('h3');
    head.id = 'ed-backdrop-head';
    head.textContent = 'Backdrop';
    el.append(head);
    const own = this.app.doc.backdrop;
    const b = resolveBackdrop(this.app.doc);
    const set = (label: string, after: Backdrop | null) => this.app.run(label, { kind: 'setBackdrop', before: this.app.doc.backdrop, after });
    const patch = (p: Partial<Backdrop>) => set('Change backdrop', { ...b, ...p });
    const select = (id: string, options: readonly (readonly [string, string])[], value: string, change: (v: string) => void) => {
      const sel = document.createElement('select');
      sel.id = id;
      for (const [v, label] of options) sel.append(new Option(label, v, false, v === value));
      sel.addEventListener('change', () => change(sel.value));
      return sel;
    };
    el.append(
      row('Sky', select('ed-bd-sky', SKY_IDS.map((id) => [id, SKIES.get(id)?.name ?? id] as const), b.sky, (v) => patch({ sky: v as SkyId }))),
      skyGradeNote(b.sky),
      row('Scenery', select('ed-bd-scenery', SCENERY_IDS.map((id) => [id, SCENERY_LABELS[id]] as const), b.scenery, (v) => patch({ scenery: v as SceneryId }))),
      row(
        'Ground beyond',
        select('ed-bd-ground', BACKDROP_GROUNDS.map((g) => [g, g === 'water' ? 'Water' : g === 'none' ? 'None (open sky)' : TERRAIN_MATERIAL_LABELS[g]] as const), b.ground, (v) => patch({ ground: v as BackdropGround })),
      ),
    );
    const haze = document.createElement('input');
    haze.type = 'range';
    haze.min = '0';
    haze.max = '100';
    haze.step = '5';
    haze.value = String(Math.round(b.haze * 100));
    haze.id = 'ed-bd-haze';
    haze.addEventListener('change', () => patch({ haze: Number(haze.value) / 100 }));
    el.append(row('Haze', haze));
    const mist = document.createElement('input');
    mist.type = 'range';
    mist.min = '0';
    mist.max = '100';
    mist.step = '5';
    mist.value = String(Math.round((b.mist ?? 0) * 100));
    mist.id = 'ed-bd-mist';
    mist.title = 'Fog that pools in low ground (valleys, ditches, the canyon floor) and thins with height. Medium and high graphics.';
    mist.addEventListener('change', () => patch({ mist: Number(mist.value) / 100 }));
    el.append(row('Ground mist', mist));
    // Border: what stands just outside the boundary (one style, or one per side).
    const borderOptions = BORDER_STYLES.map((st) => [st, BORDER_LABELS[st]] as const);
    el.append(
      row(
        'Border',
        // Coast is for the sides a shoreline runs out through: offered per side.
        select('ed-bd-border', borderOptions.filter(([st]) => st !== 'coast' || b.border === 'coast'), b.border ?? 'none', (v) => {
          const { border: _border, borderSides: _sides, ...rest } = b;
          set('Change border', v === 'none' ? rest : { ...rest, border: v as BorderStyle });
        }),
      ),
    );
    const sides = document.createElement('details');
    sides.id = 'ed-bd-border-sides';
    sides.open = !!b.borderSides && Object.keys(b.borderSides).length > 0;
    const summary = document.createElement('summary');
    summary.textContent = 'Per side';
    sides.append(summary);
    for (const side of BORDER_SIDES) {
      const label = side[0]!.toUpperCase() + side.slice(1);
      const value = b.borderSides?.[side];
      sides.append(
        row(
          label,
          select(`ed-bd-border-${side}`, [['', 'Same as border'], ...borderOptions], value ?? '', (v) => {
            const next = { ...(b.borderSides ?? {}) };
            if (v) next[side] = v as BorderStyle;
            else delete next[side];
            const { borderSides: _sides, ...rest } = b;
            set('Change border', Object.keys(next).length ? { ...rest, borderSides: next } : rest);
          }),
        ),
      );
    }
    el.append(sides);
    if (hasBorder(this.app.doc) && !borderRect(this.app.doc)) el.append(small('A border stands along the map boundary: set one with the Boundary tool.'));
    if (own) el.append(button('Use the theme\'s backdrop', () => set('Theme backdrop', null)));
    el.append(small(own ? (hasBorder(this.app.doc) ? 'The border is solid (the fence zaps); the rest is drawn only.' : 'Drawn only: nothing out there blocks players or shots.') : "Following the theme. Change anything to give this map its own."));
  }

  // ---------------------------------------------------------------- blood

  /** Blood colour and amount for this map (red and light unless set): green for aliens, black oil for robots, or none. */
  renderBloodPanel(el: HTMLElement): void {
    const head = document.createElement('h3');
    head.textContent = 'Blood';
    el.append(head);
    const b: BloodSettings = this.app.doc.blood ?? { ...DEFAULT_BLOOD };
    const set = (after: BloodSettings | null) => this.app.run('Change blood', { kind: 'setBlood', before: this.app.doc.blood, after });
    const color = document.createElement('input');
    color.type = 'color';
    color.id = 'ed-blood-color';
    color.value = b.color;
    color.addEventListener('change', () => set({ ...b, color: color.value }));
    const labels: Record<(typeof BLOOD_AMOUNTS)[number], string> = { off: 'None', light: 'Light', heavy: 'Heavy' };
    const amount = chips('Amount', 'ed-blood-amount', BLOOD_AMOUNTS.map((a) => [a, labels[a]] as const), b.amount, (v) => set({ ...b, amount: v }));
    el.append(row('Colour', color), amount);
    const swatches = document.createElement('div');
    swatches.className = 'ed-row-buttons';
    for (const [label, hex] of [['Red', '#8a0b0b'], ['Alien', '#3f9b1f'], ['Oil', '#1b1b1f'], ['Ichor', '#d7b21a'], ['Coolant', '#2a7fd0']] as const) {
      const sw = button(label, () => set({ ...b, color: hex }));
      sw.style.borderLeft = `10px solid ${hex}`;
      swatches.append(sw);
    }
    el.append(swatches);
    if (this.app.doc.blood) el.append(button('Default blood', () => set(null)));
    el.append(small('Hit sprays, splats and pools. Players can still switch blood off in the pause menu.'));
  }

  /**
   * Map properties: the map's combat rules (MapDocument.combatRules, v56; shared sim/combatRules.ts, GUNPLAY G5):
   * headshots, ammo, reloads, bullets through walls, damage and health scales. Each is the map's default; hosts may
   * change it in Match Setup. A knob at the standard leaves nothing in the file.
   */
  renderCombatRules(el: HTMLElement): void {
    const head = document.createElement('h3');
    head.textContent = 'Combat rules';
    el.append(head);
    const now = combatRulesOf({}, this.app.doc);
    // (Read the document at the click, not as drawn: a second pick before the panel redraws keeps the first.)
    const set = <K extends keyof CombatRules>(k: K, v: CombatRules[K]) => {
      const own = mapCombatRules(this.app.doc);
      const after: CombatRules = { ...own };
      if (v === STANDARD_COMBAT[k]) delete after[k];
      else after[k] = v;
      const before = this.app.doc.combatRules ? { ...own } : null;
      this.app.run('Combat rules', { kind: 'setCombatRules', before, after: Object.keys(after).length ? after : null });
    };
    const scales = COMBAT_SCALES.map((v) => [String(v), scaleLabel(v)] as const);
    el.append(
      chips('Headshots', 'ed-combat-head', HEADSHOT_RULES.map((v) => [v, HEADSHOT_LABELS[v]] as const), now.headshots, (v) => set('headshots', v)),
      chips('Ammo', 'ed-combat-ammo', AMMO_RULES.map((v) => [v, AMMO_RULE_LABELS[v]] as const), now.ammo, (v) => set('ammo', v)),
      row('Reloads', ruleSwitch('ed-combat-reloads', 'Reloads', now.reloads, (on) => set('reloads', on))),
      row('Bullets through walls', ruleSwitch('ed-combat-walls', 'Bullets through walls', now.wallPenetration, (on) => set('wallPenetration', on))),
      chips('Damage', 'ed-combat-damage', scales, String(now.damageScale), (v) => set('damageScale', Number(v))),
      chips('Health', 'ed-combat-health', scales, String(now.healthScale), (v) => set('healthScale', Number(v))),
    );
    const summary = combatSummary(now);
    const hint = small(`${summary.length ? `${summary.join(' · ')}. ` : 'Standard rules. '}Headshots off: a head counts as the body; high: double the head bonus. Scarce: half the ammo at spawn and from pickups. Reloads off: the magazine feeds from the reserve. Health is effective health (damage taken is divided by it). Hosts can change each one in Match setup → Rules.`);
    hint.id = 'ed-combat-hint';
    el.append(hint);
  }

  // ---------------------------------------------------------------- gravity and falls

  /** Map physics: gravity (moon to heavy) and fall damage; arcade and servers can override both. */
  renderPhysicsPanel(el: HTMLElement): void {
    const head = document.createElement('h3');
    head.textContent = 'Gravity & falls';
    el.append(head);
    const p: MapPhysics = this.app.doc.physics ?? { gravity: 1, fallDamage: false };
    const set = (after: MapPhysics) => this.app.run('Change physics', { kind: 'setPhysics', before: this.app.doc.physics, after: after.gravity === 1 && !after.fallDamage ? null : after });
    const GRAVITIES = [[0.25, 'Moon (¼)'], [0.5, 'Low (½)'], [0.75, 'Light (¾)'], [1, 'Normal'], [1.5, 'Heavy (1½×)'], [2, 'Crushing (2×)']] as const;
    const g = GRAVITIES.find(([v]) => Math.abs(p.gravity - v) < 0.01)?.[0];
    const gravity = chips('Gravity', 'ed-gravity', GRAVITIES.map(([v, label]) => [String(v), label] as const), g === undefined ? '' : String(g), (v) => set({ ...p, gravity: Number(v) }));
    const fall = ruleSwitch('ed-fall-damage', 'Fall damage', !!p.fallDamage, (on) => set({ ...p, fallDamage: on }));
    el.append(gravity, row('Fall damage', fall));
    el.append(small('Gravity changes jumps, falls and jump-pad arcs. With fall damage on, drops past about 5 m hurt and about 16 m kill (jump pads, ladders and water are safe). Match settings can override both.'));
    // Glass: when shattered panes come back.
    const now = this.app.doc.glass?.respawnSeconds ?? null;
    const back = chips('Broken glass returns', 'ed-glass-respawn', ([[null, 'Next round'], [15, '15 s'], [30, '30 s'], [60, '1 min'], [120, '2 min']] as const).map(([v, label]) => [v === null ? '' : String(v), label] as const), now === null ? '' : String(now), (v) =>
      this.app.run('Glass respawn', { kind: 'setGlass', before: this.app.doc.glass ?? null, after: v ? { respawnSeconds: Number(v) } : null }),
    );
    el.append(back);
  }

  // ---------------------------------------------------------------- boundary

  /** Map properties: walls round the play area, fitted to the map in one click. */
  renderBoundsPanel(el: HTMLElement): void {
    const doc = this.app.doc;
    const head = document.createElement('h3');
    head.textContent = 'Boundary';
    el.append(head);
    const b = doc.bounds;
    const set = (label: string, after: MapDocument['bounds']) => this.app.run(label, { kind: 'setBounds', before: this.app.doc.bounds, after });
    const style = chips('Walls', 'ed-bounds-style', BOUNDARY_CHOICES, b?.style ?? '', (v) => {
      if (!v) return doc.playArea ? this.app.run('Remove boundary', { kind: 'setPlayArea', before: limitsOf(this.app.doc), after: { bounds: null } }) : set('Remove boundary', null);
      const fit = b ?? fitBounds(this.app.doc, BOUNDARY_MARGIN);
      if (!fit) return this.app.toast('Build something first: the boundary fits round the map', true);
      set('Set boundary', { min: fit.min, max: fit.max, style: v as BoundaryStyle, height: b?.height ?? BOUNDARY_HEIGHT });
    });
    el.append(style);
    if (b) {
      const fitBtn = button('Fit to map', () => {
        const fit = fitBounds(this.app.doc, BOUNDARY_MARGIN);
        if (fit) set('Fit boundary', { ...b, ...fit });
      });
      fitBtn.id = 'ed-bounds-fit';
      const edge = (label: string, v: number, patch: (v: number) => Partial<NonNullable<MapDocument['bounds']>>) => row(label, numberInput(v, 1, (n) => set('Move boundary', { ...b, ...patch(n) })));
      // (A drawn playable area: the rectangle is the one round its outline, and moves with it.)
      if (!doc.playArea) el.append(
        edge('West (X)', b.min[0], (v) => ({ min: [Math.min(v, b.max[0] - 4), b.min[1]] })),
        edge('East (X)', b.max[0], (v) => ({ max: [Math.max(v, b.min[0] + 4), b.max[1]] })),
        edge('South (Z)', b.min[1], (v) => ({ min: [b.min[0], Math.min(v, b.max[1] - 4)] })),
        edge('North (Z)', b.max[1], (v) => ({ max: [b.max[0], Math.max(v, b.min[1] + 4)] })),
      );
      if (b.style !== 'invisible') el.append(edge('Height (m)', b.height, (v) => ({ height: Math.max(1, Math.min(60, v)) })));
      if (doc.playArea) el.append(small('This map has a drawn playable area: the orange outline.'));
      else el.append(fitBtn, small('Nothing gets past the boundary: players, bots, shots or grenades. The orange outline shows it in MapMaker.'));
    } else el.append(small('Fence the map in: pick a style and the boundary fits round everything you have built.'));
    if (playAreaAsked()) {
      const pane = document.createElement('div');
      pane.id = 'ed-play-area';
      el.append(pane);
      this.app.playArea.renderPane(pane);
    }
  }

  /** Environment → Sky: the backdrop's one home, kept in step with the map. */
  renderSkyPane(): void {
    const el = document.getElementById('ed-sky');
    if (!el) return;
    rebuildKeepingEdit(el, () => {
      el.replaceChildren();
      this.renderBackdropPanel(el);
    });
  }

  /**
   * Players by mode (the map's player caps, metadata.playerCaps): for each mode the map plays (squads keep
   * their own sizes), the recommended and most players. Empty fields show the automatic caps (worked out from the
   * map's size and spawn points: sim/matchSetup.ts autoPlayerCaps); typing one sets the mode's own, Auto goes back.
   */
  renderPlayerCaps(el: HTMLElement): void {
    const doc = this.app.doc;
    const modes = playableModes(doc).filter((m) => setupFamily(m) === 'ffa' || setupFamily(m) === 'teams');
    if (!modes.length) return;
    const head = document.createElement('h3');
    head.textContent = 'Players by mode';
    head.title = 'What Match Setup recommends for each mode and the most it takes here; rotations and map changes keep matches within the most';
    const box = document.createElement('div');
    box.id = 'ed-player-caps';
    box.className = 'ed-caps';
    for (const mode of modes) {
      const caps = mapPlayerCaps(doc, mode);
      const auto = autoPlayerCaps(doc, mode);
      const set = (recommended: number, max: number) => {
        const before = doc.metadata.playerCaps;
        const r = Math.max(1, Math.min(128, Math.round(recommended)));
        const m = Math.max(r, Math.min(128, Math.round(max)));
        this.app.run(`Set ${MODE_LABELS[mode]} players`, { kind: 'setMetadata', before: { playerCaps: before }, after: { playerCaps: { ...(before ?? {}), [mode]: { recommended: r, max: m } } } });
      };
      const rec = numberInput(caps.recommended, 1, (v) => set(v, Math.max(v, caps.max)));
      rec.dataset.mode = mode;
      rec.dataset.cap = 'recommended';
      rec.title = `Recommended (automatic: ${auto.recommended})`;
      const max = numberInput(caps.max, 1, (v) => set(Math.min(caps.recommended, v), v));
      max.dataset.mode = mode;
      max.dataset.cap = 'max';
      max.title = `Most (automatic: ${auto.max})`;
      const line = document.createElement('div');
      line.className = 'ed-cap-row';
      line.append(rec, document.createTextNode(' best, up to '), max);
      if (caps.auto) line.append(small(' (automatic)'));
      else {
        const back = document.createElement('button');
        back.type = 'button';
        back.className = 'ed-cap-auto';
        back.textContent = 'Auto';
        back.title = `Back to the automatic caps (${auto.recommended} best, up to ${auto.max})`;
        back.addEventListener('click', () => {
          const before = doc.metadata.playerCaps;
          const { [mode]: _gone, ...rest } = before ?? {};
          this.app.run(`${MODE_LABELS[mode]} players: automatic`, { kind: 'setMetadata', before: { playerCaps: before }, after: { playerCaps: Object.keys(rest).length ? rest : undefined } });
        });
        line.append(back);
      }
      box.append(row(MODE_LABELS[mode], line));
    }
    el.append(head, box);
  }

  /**
   * The map's category (map format v51; map/categories.ts): one pick of the four a file names (Custom is worked out,
   * never picked). Match Setup lists the map under that tab only. One undo step a pick.
   */
  private categoriesSection(): HTMLElement {
    const doc = this.app.doc;
    const r = chips('Category', 'ed-prop-category', MAP_CATEGORIES.filter((c) => c.id !== 'custom').map((c) => [c.id as MapCategoryId, c.label] as const), doc.metadata.category ?? DEFAULT_MAP_CATEGORY, (to: MapCategoryId) => {
      const label = MAP_CATEGORIES.find((c) => c.id === to)?.label ?? to;
      this.app.run(`Category: ${label}`, { kind: 'setMetadata', before: { category: this.app.doc.metadata.category }, after: { category: to } });
    });
    r.title = `Where Match Setup lists the map: one tab. ${MAP_CATEGORIES.filter((c) => c.id !== 'custom').map((c) => `${c.label}: ${c.blurb}`).join(' ')} Custom (players' own and community maps) is worked out, not picked.`;
    return r;
  }

  /**
   * The Map card (MapMaker 2a, docs/MAPMAKER_SHELL.md; docs/EXPERIENCE_REVIEW.md 7.1), in the right dock: Map settings'
   * fields in five sections, moved, not rewritten. **About** (name, description, category, size in bays, picture, card
   * shot, notes), **Modes and players** (mode, also offered, teams, players, players by mode), **Rules** (weapons,
   * combat rules, bots, breaking, gravity and falls, boundary), **Look** (Structure and Ground themes, time of day and
   * weather, blood, the sky's link) and **Saves and publishing** (Versions, Export, Play with friends, Publish for the
   * owner; the map ID, tier and test map). Every field is an undoable command; each section folds (remembered in this
   * browser), About open at first.
   */
  renderMapProperties(root: HTMLElement): void {
    const doc = this.app.doc;
    let el: HTMLElement = root;
    const group = (id: string, title: string, sub: string) => {
      const d = document.createElement('details');
      d.className = 'ed-mc-sec';
      d.id = `ed-mc-${id}`;
      d.dataset.sec = id;
      d.open = mapCardOpen(id);
      const sum = document.createElement('summary');
      const h = document.createElement('span');
      h.className = 'ed-ms-group';
      h.id = `ed-ms-${id}`;
      h.textContent = title;
      const small = document.createElement('small');
      small.textContent = sub;
      sum.append(h, small);
      d.append(sum);
      d.addEventListener('toggle', () => {
        keepMapCardOpen(id, d.open);
        // (Folded away, its ■ can't be reached.)
        if (!d.open && d.querySelector('.ed-hear[aria-pressed="true"]')) this.app.hear.stop();
      });
      root.append(d);
      el = d;
    };
    group('about', 'About', 'name, picture, description, category, notes');
    const name = document.createElement('input');
    name.type = 'text';
    name.id = 'ed-prop-name';
    name.value = doc.metadata.name;
    name.maxLength = 80;
    name.addEventListener('change', () => {
      const v = name.value.trim().slice(0, 80) || 'Untitled Map';
      if (v !== this.app.doc.metadata.name) this.app.run('Rename map', { kind: 'setMetadata', before: { name: this.app.doc.metadata.name }, after: { name: v } });
    });
    el.append(row('Name', name));
    const desc = document.createElement('textarea');
    desc.rows = 3;
    desc.value = doc.metadata.description;
    desc.placeholder = 'Description';
    desc.addEventListener('change', () => this.app.run('Edit description', { kind: 'setMetadata', before: { description: doc.metadata.description }, after: { description: desc.value.slice(0, 2000) } }));
    desc.setAttribute('aria-label', 'Description');
    el.append(desc);
    el.append(this.categoriesSection());
    // Its size in bays (MapMaker 2a: one unit everywhere): the playable area's, then what is built.
    const area = mapSizeInBays(doc);
    if (area) el.append(row('Size', text(area)));
    const occupied = [...doc.classicStructure.tiles.flatMap((t) => placementCells(t) ?? []), ...[...this.app.expansion.footprints.values()].flat()];
    if (occupied.length) {
      const span = (i: 0 | 1 | 2) => Math.max(...occupied.map((c) => c[i])) - Math.min(...occupied.map((c) => c[i])) + 1;
      el.append(row(area ? 'Built on' : 'Size', text(`${span(0) * 2} × ${span(1) * 2} bays · ${span(2)} storey${span(2) === 1 ? '' : 's'}`)));
    }
    // The map's picture (Set thumbnail) and plan (reference board: map properties).
    el.append(thumbnailSection(this.thumbHost));
    // The menu card shot's camera (MapMaker overhaul Phase 3 item 8).
    el.append(cardShotSection(this.cardHost));
    // Note pins (MapMaker overhaul Phase 3 item 7): every note, to go to or delete.
    el.append(this.app.notes.section());
    group('modes', 'Modes and players', 'which modes, how many players, match defaults');
    const current = doc.metadata.supportedModes[0] ?? 'core.deathmatch';
    // The main mode (the map's pick, what TEST plays) changes; the modes it also offers stay.
    const mode = chips('Mode', 'ed-prop-mode', MAIN_MODES, current, (v) => this.app.run('Change mode', { kind: 'setMetadata', before: { supportedModes: doc.metadata.supportedModes }, after: { supportedModes: withMainMode([v, ...doc.metadata.supportedModes.slice(1)], v) } }));
    const teams = mapTeams(doc);
    const help: Record<string, string> = {
      'core.coop': 'Co-op: all players (and bots) team up against the NPC squads. Logic ends the mission with "players win" or "players lose".',
      'core.zombies': 'Zombies: everyone holds out against endless waves. Zombies rise from your NPC spawners (vents, hatches, burrows) first, then out-of-sight spawn points and open floor. Every map can be played this way.',
      'core.tdm': `Team Deathmatch: ${teams.map((t) => t.name).join(' against ')}. Give spawns a team in their inspector; teams without spawns of their own use the shared ones.`,
      'core.deathmatch': 'Deathmatch: everyone for themselves. NPC squads fight everyone.',
      'core.lastman': 'Last Man Standing: everyone for themselves, one life a round; the last one alive wins it.',
      'core.ctf': `Capture the Flag: ${teams.slice(0, 2).map((t) => t.name).join(' against ')}. Place a Flag Base (Entities tab) for each team; bring the enemy flag to yours while yours is home. Other modes ignore flag bases.`,
      'core.hostage': 'Hostage Rescue: place Hostages and at least one Rescue Zone; the first team rescues.',
      'core.breakthrough': 'Breakthrough: the first team attacks through the sectors in order, the second holds each line in turn. Entities tab (Spawns & Objectives): place a Sector for each line (1, 2, 3…, facing the way the attackers push), its objectives (Capture Zones, Destroy Targets, a Final Hold in the last) and an Attackers\' and a Defenders\' Spawn group for each sector.',
      'core.discs': 'Disc Arena: everyone throws bouncing discs that knock players about; knocking someone into the void scores. Build decks over nothing (free blocks), join them with jump pads, add walls to bank discs off, and place power disc pickups.',
      'core.bomb': 'Bomb: place Bomb Sites (A and B) away from both team spawns; the first team attacks.',
      'core.koth': 'King of the Hill: place one or more Hills (Entities tab). The hill moves to the next one every minute; a team scores while it alone stands on it.',
      'core.elim': 'Elimination: round-based Team Deathmatch. No respawns until the next round; the last team standing wins it.',
    };
    // Maps with flag bases or hills also offer those modes in the Arcade, whatever the main mode is.
    const extra = playableModes(doc).filter((m) => m !== current && m !== 'core.elim');
    if (extra.length) help[current] = `${help[current] ?? ''} Also playable here: ${extra.map((m) => MODE_LABELS[m]).join(', ')}.`;
    el.append(mode, small(help[current] ?? ''));
    if (hasRemovedMode(doc.metadata.supportedModes)) el.append(removedModesRow(doc.metadata.supportedModes, (next) => this.app.run('Drop Race from the modes', { kind: 'setMetadata', before: { supportedModes: doc.metadata.supportedModes }, after: { supportedModes: next } })));
    // Modes the map offers besides its main one (the rest follow from its pieces: flag bases, hills, sectors...).
    const also = document.createElement('div');
    also.id = 'ed-prop-also';
    also.className = 'ed-layers';
    // A Fort Wars or Disc Arena map offers only what is ticked (OWN_MODE_ONLY), so the modes its pieces would add are ticks too.
    const own = OWN_MODE_ONLY.includes(current as GameMode);
    const choices = own ? [...ALSO_MODES, ['core.ctf', 'Capture the Flag'] as const, ['core.koth', 'King of the Hill'] as const] : ALSO_MODES;
    for (const [id, label] of choices) {
      if (id === current) continue;
      if (own && id !== 'core.deathmatch' && id !== 'core.tdm' && id !== 'core.coop' && !doc.metadata.supportedModes.includes(id)) continue;
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.dataset.mode = id;
      box.checked = doc.metadata.supportedModes.includes(id);
      box.addEventListener('change', () => {
        const now = this.app.doc.metadata.supportedModes;
        const next = box.checked ? [...now.filter((m) => m !== id), id] : now.filter((m) => m !== id);
        this.app.run(box.checked ? `Also offer ${label}` : `Stop offering ${label}`, { kind: 'setMetadata', before: { supportedModes: now }, after: { supportedModes: next.length ? next : [current] } });
      });
      const lab = document.createElement('label');
      lab.append(box, document.createTextNode(label));
      also.append(lab);
    }
    const alsoRow = row('Also offered', also);
    alsoRow.classList.add('stack');
    alsoRow.title = own ? 'A Fort Wars or Disc Arena map comes up only in the modes ticked here (none: only its own mode)' : 'Other modes Match Setup offers on this map; the Mode above is its own pick and what TEST plays';
    el.append(alsoRow);
    if (current === 'core.tdm' || current === 'core.koth' || current === 'core.elim' || current === 'core.breakthrough') this.renderTeamSetup(el);
    const rp = doc.metadata.recommendedPlayers;
    const setPlayers = (min: number, max: number) =>
      this.app.run('Set player count', { kind: 'setMetadata', before: { recommendedPlayers: rp }, after: { recommendedPlayers: { min: Math.max(1, Math.min(96, min)), max: Math.max(1, Math.min(96, max)) } } });
    el.append(row('Min players', numberInput(rp.min, 1, (v) => setPlayers(v, rp.max))), row('Max players', numberInput(rp.max, 1, (v) => setPlayers(rp.min, v))));
    this.renderPlayerCaps(el);
    // Match defaults (v78): what Custom match starts from on this map (matchDefaultsPanel.ts).
    el.append(matchDefaultsPanel({ doc: () => this.app.doc, run: (label, cmd) => this.app.run(label, cmd) }));
    group('rules', 'Rules', 'weapons, combat rules, bots, gravity, falls, boundary');
    this.renderWeaponSet(el);
    this.renderCombatRules(el);
    this.renderMapBots(el);
    // Destructible environment (v36): every solid prop can be shot apart (natural rocks stay; a prop marked Unbreakable stays).
    const destruction = ruleSwitch('ed-prop-destruction', 'Everything breaks', !!doc.metadata.destruction, (on) => this.app.run(on ? 'Everything breaks' : 'Only breakable pieces break', { kind: 'setMetadata', before: { destruction: doc.metadata.destruction }, after: { destruction: on || undefined } }));
    const destructionRow = row('Everything breaks', destruction);
    destructionRow.title = 'Every solid prop can be shot apart, not only crates, barrels and the like. Natural rocks, walls, floors, terrain and doors stay; mark a prop Unbreakable to keep it. Broken pieces come back at the next round.';
    el.append(destructionRow);
    this.renderPhysicsPanel(el);
    this.renderBoundsPanel(el);
    group('look', 'Look', 'structure and ground themes, time, weather, blood');
    const theme = document.createElement('select');
    theme.id = 'ed-prop-theme';
    for (const t of coreThemes.all()) theme.append(new Option(t.displayName, t.id, false, t.id === doc.classicStructure.theme));
    theme.title = 'The base look of every wall, floor, trim and roof nothing paints (and of buildings and set pieces without a style of their own). A change asks first, with what it would change.';
    // Through the warning (painting Phase 2): counts, then Change, Keep current look or Cancel (the select goes back).
    theme.addEventListener('change', () => changeStructureTheme(this.app, theme.value, () => (theme.value = this.app.doc.classicStructure.theme)));
    el.append(row('Structure theme', theme));
    // The Ground theme (painting Phase 4): the base ground every unpainted terrain cell shows, through its own warning.
    const ground = document.createElement('select');
    ground.id = 'ed-prop-ground-theme';
    const terrain = doc.terrain;
    const now = terrain ? terrainGroundTheme(terrain).id : '';
    const suits = groundThemes.all().filter((g) => g.suits.includes(doc.classicStructure.theme));
    const add = (label: string, list: GroundThemeDefinition[]) => {
      if (!list.length) return;
      const og = document.createElement('optgroup');
      og.label = label;
      for (const g of list) og.append(new Option(groundThemeLabel(g), g.id, false, g.id === now));
      ground.append(og);
    };
    add(`Suits ${coreThemes.get(doc.classicStructure.theme)?.displayName ?? 'this theme'}`, suits);
    add('Other Ground themes', groundThemes.all().filter((g) => !suits.includes(g)));
    ground.disabled = !terrain;
    ground.title = terrain ? 'The base ground every terrain cell you haven\'t painted shows, and the grounds Ground paint offers first. A change asks first, with what it would change; painted ground stays.' : 'The map has no terrain: Environment → Terrain makes one';
    ground.addEventListener('change', () => changeGroundTheme(this.app, ground.value, () => (ground.value = this.app.doc.terrain ? terrainGroundTheme(this.app.doc.terrain).id : '')));
    el.append(row('Ground theme', ground));
    if (terrain) {
      const g = terrainGroundTheme(terrain);
      const painted = new Set(terrain.materials.filter((m) => m > 0 && terrain.grounds?.[m - 1]).map((m) => terrain.grounds![m - 1]));
      painted.delete(g.base);
      const note = small(`base ${coreMaterials.get(g.base)?.displayName ?? g.base} · ${1 + painted.size} ground${painted.size ? 's' : ''}`);
      note.id = 'ed-prop-ground-note';
      el.append(note);
    } else el.append(small('No terrain: Ground → Shape makes one.'));
    // Time of day and weather (MapMaker overhaul Phase 5).
    el.append(skyWeatherSection(this.skyWeatherHost));
    this.renderBloodPanel(el);
    const sky = button('Sky, scenery & border…', () => {
      this.app.topBar.setWorkspace('environment');
      this.app.showPane('sky');
    });
    sky.title = 'The sky, distant scenery, haze and the border live in Ground → Sky';
    el.append(sky);
    group('saves', 'Saves and publishing', 'versions, export, publish, the map ID');
    // Versions, Export and Publish (the owner's): the File menu's, here too, for the map you have open.
    const versions = button('Versions…', () => this.app.saving.openVersions());
    versions.id = 'ed-mc-versions';
    versions.title = "This map's last ten saves: Restore brings one back as an edit";
    const exp = button('Export file', () => this.app.fileMenu.exportFile());
    exp.id = 'ed-mc-export';
    const friends = button('Play with friends…', () => void this.app.saving.playWithFriends());
    friends.id = 'ed-mc-friends';
    friends.title = "Saved, then the menu's Match Setup on this map set to Host online";
    const buttons = document.createElement('div');
    buttons.className = 'buttons';
    buttons.append(versions, exp, friends);
    if (this.app.owner) {
      const pub = button('Publish…', () => document.getElementById('ed-publish')?.click());
      pub.id = 'ed-mc-publish';
      pub.title = 'Publish this map as an official map, for everyone (owner only)';
      buttons.append(pub);
    }
    el.append(buttons);
    // The map's ID (its file name in maps/: `iron_coast` is maps/iron_coast.json), for a new official or test map.
    const mapId = document.createElement('input');
    mapId.type = 'text';
    mapId.id = 'ed-prop-id';
    mapId.value = doc.metadata.id;
    mapId.maxLength = 64;
    mapId.pattern = '[a-z0-9_]{4,64}';
    mapId.addEventListener('change', () => {
      const v = mapId.value.trim();
      if (!/^[a-z0-9_]{4,64}$/.test(v)) {
        mapId.value = doc.metadata.id;
        return this.app.toast('A map ID is 4 to 64 lowercase letters, digits and underscores (its file name in maps/)', true);
      }
      if (v !== this.app.doc.metadata.id) this.app.run('Change map ID', { kind: 'setMetadata', before: { id: this.app.doc.metadata.id }, after: { id: v } });
    });
    const idRow = row('Map ID', mapId);
    idRow.title = "The map's ID: lowercase letters, digits and underscores; an official map's file is maps/<ID>.json. Set it once, before the map is shared: a published or exported map keeps its ID.";
    el.append(idRow);

    // The map's tier (map/qualityGates.ts; owner, 2026-11-11): experimental maps are listed under their own heading and
    // left out of Quick Play, playlists and official rotations; a map goes to core only when its gates pass.
    const gates = [
      { id: 'loads', label: 'No problems to fix', pass: !this.app.issues.some((i) => i.severity === 'error'), note: `${this.app.issues.filter((i) => i.severity === 'error').length} problem(s) in the list` },
      ...mapGates(doc),
    ];
    const failed = gates.filter((g) => !g.pass);
    const tierRow = chips('Tier', 'ed-prop-tier', MAP_TIERS.map((t) => [t, MAP_TIER_LABELS[t]] as const), mapTier(doc.metadata), (to: MapTier) => {
      if (to === 'core' && failed.length) {
        return this.app.toast(`Not core yet: ${failed.map((g) => `${g.label.toLowerCase()} (${g.note})`).join('; ')}`, true);
      }
      this.app.run(to === 'core' ? 'Promote to core' : 'Make experimental', { kind: 'setMetadata', before: { tier: doc.metadata.tier }, after: { tier: to === 'core' ? undefined : to } });
    });
    tierRow.title = 'Experimental: listed under its own heading, left out of Quick Play, playlists and official rotations. Core: every quality gate must pass';
    el.append(tierRow, small(failed.length ? `Quality gates: ${failed.map((g) => `${g.label.toLowerCase()}: ${g.note}`).join('; ')}. (The navigation audit and a bots-only match are run by pnpm quality-gates.)` : 'Quality gates: these pass. The navigation audit and a bots-only match are run by pnpm quality-gates.'));
    // A map for the tests (maps/test_coverage.json): no map list, template list, rotation or host picker offers it.
    const testOnly = ruleSwitch('ed-prop-testonly', 'Test map', !!doc.metadata.testOnly, (on) => this.app.run(on ? 'Mark as test map' : 'Unmark test map', { kind: 'setMetadata', before: { testOnly: doc.metadata.testOnly }, after: { testOnly: on || undefined } }));
    const testRow = row('Test map', testOnly);
    testRow.title = 'A map for the automated tests: hidden from the map lists, templates, rotations and the host picker';
    el.append(testRow);
  }
}

/** The Map card's sections folded or open (this browser only): About open at first. */
const MAP_CARD_KEY = 'tiletrigger.editor.mapCard';
function mapCardState(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(MAP_CARD_KEY) ?? '{}') as Record<string, boolean>;
  } catch {
    return {};
  }
}
export function mapCardOpen(id: string): boolean {
  return mapCardState()[id] ?? id === 'about';
}
function keepMapCardOpen(id: string, open: boolean): void {
  try {
    localStorage.setItem(MAP_CARD_KEY, JSON.stringify({ ...mapCardState(), [id]: open }));
  } catch {
    // Not remembered (storage blocked).
  }
}

/** What each sky's grade does (shared map/skyGrade.ts SKY_GRADES), in words. */
const SKY_GRADE_NOTES: Readonly<Record<string, string>> = {
  overcast: 'a little grey, cool shade',
  misty: 'soft, faintly warm light',
  snowy: 'cool and pale',
  sunrise: 'warm light, cool shade',
  sunset: 'warm, golden light',
  dusk: 'warm light, blue shade',
  night: 'cold and muted',
  storm: 'grey and cold',
  space: 'muted, blue shade',
};

/** Under the Sky choice: the colour grade that sky gives the world (shared map/skyGrade.ts; with a time of day it blends). */
function skyGradeNote(sky: string): HTMLElement {
  const note = document.createElement('div');
  note.className = 'ed-note';
  note.id = 'ed-bd-grade';
  note.textContent = `Colour grade: ${SKY_GRADE_NOTES[sky] ?? 'neutral'}`;
  note.title = "Each sky tints the world's colours a little (warm dusk, cold night, grey storm). With a time of day or a day cycle the grade blends between the skies as the light does. The view shows it.";
  return note;
}
