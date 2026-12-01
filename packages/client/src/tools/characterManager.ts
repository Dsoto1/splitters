import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { BODY_SIZES, PLAYER, getWeapon, seesInDarkByTheme } from '@tiletrigger/shared';
import { CharacterLibrary } from '../content/characters.ts';
import { ModelLibrary } from '../content/models.ts';
import { CharacterAnimator, type MotionState } from '../game/characterAnimator.ts';
import { SHIPPED_PORTRAITS } from '../frontend/portraitIndex.ts';
import { MOVEMENTS, MOVEMENT_LABELS, SIZES, TEXT_LIMITS, VOICES, VOICE_LABELS, type CharacterEdit } from '../../../../tools/content/character-edits-format.mjs';
import type { PortraitTab } from './characterPortraitTab.ts';
import { BLOODS, BRANCHES, CHARACTERS, GROUPS, NAME_THEME_CHOICES, ROW_LABELS, changeSet, finals, loadState, rowsView, saveState, tidy, variantsOf, type Edits, type Rows } from './characterManagerData.ts';

/**
 * The owner's Character Manager (docs/FEATURES.md, "Character Manager"; `?mode=characters&view=manage`, loaded only
 * when opened): every character by its Character Select row, with its picture; the picked one turned round in 3D,
 * holding a weapon. The owner edits name, row (and Soldiers' branch), order in its row (drag, or Earlier / Later),
 * size, blood, voice, bot names (name theme), bio, movement (walker / floater / glider), variants, and marks it for removal (naming who plays
 * instead). Edits stay in this browser until sent; Send changes makes one JSON change set (Download, Copy) that
 * `node tools/content/apply-character-edits.mjs` applies in the repo. The page itself changes nothing in the game.
 * The Portrait tab (characterPortraitTab.ts, loaded when opened) frames its Character Select portrait.
 * `window.__characterManager` reads it in tests.
 */

const CSS = `
:root { --cm-bg: #111417; --cm-surface: #1a1e22; --cm-line: #2b3137; --cm-ink: #e8ecef; --cm-ink2: #aab3bb; --cm-muted: #78828b; --cm-accent: #e0a040; --cm-bad: #ff7a6a; --cm-ok: #7ad08a; }
html, body { overflow: hidden !important; background: var(--cm-bg) !important; }
#cm-root { position: fixed; inset: 0; display: grid; grid-template-columns: minmax(0, 1fr) 420px; grid-template-rows: auto minmax(0, 1fr); color: var(--cm-ink); font: 14px/1.4 Barlow, system-ui, sans-serif; z-index: 50; pointer-events: none; }
#cm-root * { box-sizing: border-box; }
#cm-root > * { pointer-events: auto; }
#cm-root header { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; padding: 10px 16px; background: rgba(17, 20, 23, 0.97); border-bottom: 1px solid var(--cm-line); }
#cm-root h1 { margin: 0 8px 0 0; font: italic 700 20px 'Chakra Petch', sans-serif; }
#cm-root header .grow { flex: 1; }
#cm-root input, #cm-root select, #cm-root textarea { background: var(--cm-surface); color: var(--cm-ink); border: 1px solid var(--cm-line); border-radius: 6px; padding: 5px 8px; font: inherit; }
.cm-btn { background: #242a30; color: var(--cm-ink); border: 1px solid var(--cm-line); border-radius: 6px; padding: 6px 12px; font: 600 13px Barlow, sans-serif; cursor: pointer; }
.cm-btn:disabled { opacity: 0.45; cursor: default; }
.cm-primary { background: #3a5a2a; border-color: #4f7a3a; }
.cm-danger { background: #5a2a2a; border-color: #7a3a3a; }
.cm-filters button[aria-pressed=true] { background: #2a3540; }
#cm-list { overflow: auto; padding: 8px 16px 40px; background: var(--cm-bg); }
#cm-list h2 { margin: 18px 0 6px; font: 600 15px 'Chakra Petch', sans-serif; letter-spacing: 0.04em; text-transform: uppercase; }
#cm-list h2 small { color: var(--cm-muted); font: 500 12px Barlow, sans-serif; text-transform: none; letter-spacing: 0; margin-left: 6px; }
.cm-row { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; }
.cm-card { position: relative; background: var(--cm-surface); border: 1px solid var(--cm-line); border-radius: 8px; padding: 4px 4px 6px; text-align: center; cursor: pointer; user-select: none; }
.cm-card[aria-selected=true] { outline: 2px solid var(--cm-accent); }
.cm-card.cm-drop-before { box-shadow: -4px 0 0 var(--cm-accent); }
.cm-card.cm-variant { border-style: dashed; background: #161a1d; }
.cm-card.cm-removed { opacity: 0.45; }
.cm-card img, .cm-card .cm-nopic { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 6px; background: #0d1012; }
.cm-card .cm-name { font-size: 12px; line-height: 1.2; margin-top: 4px; overflow-wrap: anywhere; }
.cm-card .cm-sub { font-size: 11px; color: var(--cm-muted); }
.cm-badge { position: absolute; top: 6px; left: 6px; font: 700 10px Barlow, sans-serif; padding: 1px 5px; border-radius: 4px; background: var(--cm-accent); color: #111; }
.cm-badge.removed { background: var(--cm-bad); }
#cm-tabs { display: flex; gap: 4px; padding: 6px 12px 0; border-bottom: 1px solid var(--cm-line); }
#cm-tabs button { background: none; border: 1px solid transparent; border-bottom: 0; border-radius: 6px 6px 0 0; color: var(--cm-ink2); padding: 6px 14px; font: 600 13px Barlow, sans-serif; cursor: pointer; }
#cm-tabs button[aria-selected=true] { background: var(--cm-surface); border-color: var(--cm-line); color: var(--cm-ink); }
#cm-side.cm-on-portrait { grid-template-rows: auto minmax(0, 1fr); }
#cm-side.cm-on-portrait #cm-stage, #cm-side.cm-on-portrait #cm-view, #cm-side.cm-on-portrait #cm-editor { display: none; }
#cm-side:not(.cm-on-portrait) #cm-portrait { display: none; }
#cm-side { display: grid; grid-template-rows: auto 300px auto minmax(0, 1fr); background: #15191d; border-left: 1px solid var(--cm-line); min-height: 0; }
#cm-stage { position: relative; }
#cm-stage .cm-loading { position: absolute; inset: auto 0 8px; text-align: center; color: var(--cm-muted); font-size: 12px; }
#cm-view { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 8px 12px; border-bottom: 1px solid var(--cm-line); }
#cm-editor { overflow: auto; padding: 10px 14px 30px; }
#cm-editor h2 { margin: 0 0 2px; font: 600 17px 'Chakra Petch', sans-serif; }
#cm-editor .cm-bio { color: var(--cm-muted); font-size: 12.5px; margin: 0 0 10px; }
#cm-editor label { display: grid; grid-template-columns: 110px minmax(0, 1fr); gap: 8px; align-items: center; margin: 6px 0; color: var(--cm-ink2); font-size: 13px; }
#cm-editor label small { grid-column: 2; color: var(--cm-muted); font-size: 11.5px; }
#cm-editor .cm-was { grid-column: 2; color: var(--cm-accent); font-size: 11.5px; }
#cm-editor .cm-bar { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0; }
#cm-editor textarea { width: 100%; min-height: 60px; }
.cm-dialog { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.6); display: grid; place-items: center; z-index: 60; }
.cm-dialog > div { width: min(760px, 94vw); max-height: 90vh; overflow: auto; background: var(--cm-surface); border: 1px solid var(--cm-line); border-radius: 10px; padding: 14px 18px; color: var(--cm-ink); font: 14px/1.4 Barlow, system-ui, sans-serif; }
.cm-dialog textarea { width: 100%; min-height: 220px; font: 12px ui-monospace, monospace; background: #0d1012; color: var(--cm-ink); border: 1px solid var(--cm-line); border-radius: 6px; }
.cm-dialog .cm-bad { color: var(--cm-bad); }
.cm-dialog .cm-ok { color: var(--cm-ok); }
@media (max-width: 820px) {
  #cm-root { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto auto minmax(0, 1fr); }
  #cm-side { grid-row: 2; grid-template-rows: auto 220px auto auto; max-height: 62vh; overflow: auto; border-left: 0; border-bottom: 1px solid var(--cm-line); }
  #cm-list { grid-row: 3; }
}
`;

const HOLD = [
  ['', 'Empty-handed'],
  ['core.pistol', 'Pistol'],
  ['core.rifle', 'Rifle'],
  ['core.shotgun', 'Shotgun'],
  ['core.sniper', 'Sniper'],
  ['core.lmg', 'Spin Gun'],
  ['core.launcher', 'Launcher'],
  ['core.knife', 'Knife'],
] as const;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const opt = (v: string, label: string, sel: boolean) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(label)}</option>`;

export async function openCharacterManager(engine: AbstractEngine, canvas: HTMLCanvasElement): Promise<void> {
  document.title = 'Character Manager · Tile Trigger';
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  document.getElementById('hud')?.style.setProperty('display', 'none');
  const root = document.createElement('div');
  root.id = 'cm-root';
  root.innerHTML = `
    <header><h1>Characters</h1>
      <span class="cm-filters"><button type="button" class="cm-btn" data-filter="all" aria-pressed="true">All</button> <button type="button" class="cm-btn" data-filter="edited" aria-pressed="false">Edited</button></span>
      <input type="search" id="cm-search" placeholder="Search" aria-label="Search characters">
      <span class="grow"></span>
      <a class="cm-btn" href="?mode=characters" style="text-decoration:none">Viewer</a>
      <button type="button" class="cm-btn" id="cm-reset-all">Reset all</button>
      <button type="button" class="cm-btn cm-primary" id="cm-send">Send changes</button>
    </header>
    <div id="cm-list" role="list"></div>
    <aside id="cm-side"><div id="cm-tabs" role="tablist"><button type="button" role="tab" data-tab="details" aria-selected="true">Details</button><button type="button" role="tab" data-tab="portrait" aria-selected="false">Portrait</button></div><div id="cm-stage"><div class="cm-loading" id="cm-loading"></div></div>
      <div id="cm-view">
        <button type="button" class="cm-btn" id="cm-left" aria-label="Turn left">◀</button>
        <button type="button" class="cm-btn" id="cm-spin" aria-pressed="true">Turning</button>
        <button type="button" class="cm-btn" id="cm-right" aria-label="Turn right">▶</button>
        <select id="cm-hold" aria-label="Weapon held">${HOLD.map(([w, l]) => opt(w, l, w === 'core.rifle')).join('')}</select>
      </div>
      <div id="cm-editor"><p class="cm-bio">Pick a character.</p></div>
      <div id="cm-portrait" role="tabpanel"></div>
    </aside>`;
  document.body.append(root);
  const list = root.querySelector<HTMLElement>('#cm-list')!;
  const editor = root.querySelector<HTMLElement>('#cm-editor')!;
  const stage = root.querySelector<HTMLElement>('#cm-stage')!;
  const loading = root.querySelector<HTMLElement>('#cm-loading')!;

  const state = loadState();
  let edits: Edits = state.edits;
  let rows: Rows = state.rows;
  let selected: string | null = new URLSearchParams(location.search).get('look');
  if (selected && !CHARACTERS.has(selected)) selected = null;
  let filter: 'all' | 'edited' = 'all';
  let search = '';
  let copied = 0;
  const save = () => saveState({ edits, rows });

  // ---------------------------------------------------------------- the 3D view (the engine's canvas over the stage)
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.12, 0.14, 0.16, 1);
  const camera = new ArcRotateCamera('cm-cam', Math.PI / 2, 1.42, 3.8, new Vector3(0, 1.0, 0), scene);
  camera.minZ = 0.05;
  camera.lowerRadiusLimit = 1.5;
  camera.upperRadiusLimit = 9;
  camera.wheelPrecision = 60;
  camera.attachControl(canvas, true);
  new HemisphericLight('cm-hemi', new Vector3(0.3, 1, 0.4), scene).intensity = 0.95;
  new DirectionalLight('cm-sun', new Vector3(-0.4, -1, 0.6), scene).intensity = 0.7;
  const ground = CreateGround('cm-ground', { width: 40, height: 40 }, scene);
  const gm = new StandardMaterial('cm-groundMat', scene);
  gm.diffuseColor = new Color3(0.26, 0.28, 0.31);
  ground.material = gm;
  const characters = new CharacterLibrary(scene, { atlas: true });
  const models = new ModelLibrary(scene);
  const motion: MotionState = { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false };
  let shown: { look: string; animator: CharacterAnimator; size: string } | null = null;
  let loadingLook: string | null = null;
  let heading = 0;
  let spinning = true;
  let hold: string = 'core.rifle';
  let holdToken = 0;
  let tab: 'details' | 'portrait' = 'details';
  let portraitTab: PortraitTab | null = null;
  let portraitLoading: Promise<PortraitTab> | null = null;

  const place = () => {
    if (tab === 'portrait') return void (canvas.style.display = 'none');
    const r = stage.getBoundingClientRect();
    Object.assign(canvas.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, zIndex: '51', display: 'block' });
    engine.resize();
  };
  window.addEventListener('resize', place);
  place();

  async function holdWeapon(): Promise<void> {
    const s = shown;
    if (!s) return;
    const token = ++holdToken;
    if (!hold) return s.animator.hold(null);
    const w = getWeapon(hold);
    const node = await models.instantiate(w.view.model, `cm-held-${token}`);
    if (token !== holdToken || shown !== s) return node?.dispose();
    s.animator.hold(node, w.view.hold);
  }

  async function show(look: string): Promise<void> {
    const size = finals(edits).get(look)!.size;
    if (shown?.look === look && shown.size === size) return;
    if (loadingLook === look) return;
    loadingLook = look;
    loading.textContent = `Loading ${CHARACTERS.get(look)!.name}…`;
    const ch = await characters.create({ look }, `cm-${look}`);
    if (loadingLook !== look) return ch.dispose();
    loadingLook = null;
    shown?.animator.dispose();
    const { min, max } = ch.root.getHierarchyBoundingVectors(true);
    // At the edited size, against a 1.8 m player: what a size change looks like.
    const scale = BODY_SIZES[size as keyof typeof BODY_SIZES]?.scale ?? 1;
    ch.root.scaling.scaleInPlace((PLAYER.height * scale * ch.root.scaling.y) / Math.max(0.5, max.y - min.y));
    ch.root.position.set(0, 0, 0);
    shown = { look, animator: new CharacterAnimator(scene, ch), size };
    loading.textContent = '';
    await holdWeapon();
  }

  root.querySelector('#cm-view')!.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.id === 'cm-left') heading -= Math.PI / 4;
    else if (b.id === 'cm-right') heading += Math.PI / 4;
    else if (b.id === 'cm-spin') {
      spinning = !spinning;
      b.setAttribute('aria-pressed', String(spinning));
      b.textContent = spinning ? 'Turning' : 'Still';
    }
  });
  root.querySelector<HTMLSelectElement>('#cm-hold')!.addEventListener('change', (ev) => {
    hold = (ev.target as HTMLSelectElement).value;
    void holdWeapon();
  });

  let last = performance.now();
  engine.runRenderLoop(() => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (spinning) heading += dt * 0.6;
    // The Portrait tab draws with the portrait renderer: the turning view rests meanwhile.
    if (tab === 'portrait') return;
    if (shown) {
      shown.animator.ch.root.rotation.y = heading;
      shown.animator.update(dt, motion);
    }
    scene.render();
  });

  // ---------------------------------------------------------------- the list

  const portrait = (look: string) => {
    const f = SHIPPED_PORTRAITS[look];
    return f ? `<img src="${import.meta.env.BASE_URL}portraits/${f}" alt="" loading="lazy" draggable="false">` : '<div class="cm-nopic"></div>';
  };

  function card(look: string, sortable: boolean, variant = false): string {
    const f = finals(edits).get(look)!;
    const c = CHARACTERS.get(look)!;
    const edited = !!edits[look];
    const badge = f.removed ? '<span class="cm-badge removed">Removed</span>' : edited ? '<span class="cm-badge edited">Edited</span>' : '';
    const sub = variant ? `variant: ${esc(f.variant ?? '')}` : f.removed ? `plays ${esc(CHARACTERS.get(f.removed)?.name ?? '')}` : [f.size !== 'standard' ? BODY_SIZES[f.size].label : '', f.movement !== 'walker' ? f.movement : ''].filter(Boolean).join(' · ');
    return `<div class="cm-card${variant ? ' cm-variant' : ''}${f.removed ? ' cm-removed' : ''}" role="listitem" data-look="${look}"${sortable && !variant ? ' draggable="true"' : ''} aria-selected="${look === selected}" title="${esc(c.name)} (${look})">${badge}${portrait(look)}<div class="cm-name">${esc(f.name)}</div><div class="cm-sub">${sub}</div></div>`;
  }

  function renderList(): void {
    const n = Object.keys(edits).length + Object.keys(rows).length;
    const send = root.querySelector<HTMLButtonElement>('#cm-send')!;
    send.textContent = n ? `Send changes (${n})` : 'Send changes';
    send.disabled = !n;
    const q = search.trim().toLowerCase();
    const f = finals(edits);
    const keep = (look: string) => (filter === 'all' || !!edits[look] || variantsOf(edits, look).some((v) => !!edits[v])) && (!q || f.get(look)!.name.toLowerCase().includes(q) || look.includes(q));
    const html = rowsView(edits, rows)
      .map((r) => {
        const looks = r.looks.filter(keep);
        if (!looks.length) return '';
        const cards = looks.map((l) => card(l, r.sortable && filter === 'all' && !q) + variantsOf(edits, l).map((v) => card(v, false, true)).join('')).join('');
        return `<section data-row="${r.id}"><h2>${esc(r.label)}<small>${r.looks.length}${rows[r.id] ? ' · your order' : ''}</small></h2><div class="cm-row" data-row="${r.id}">${cards}</div></section>`;
      })
      .join('');
    list.innerHTML = html || '<p style="color:var(--cm-muted)">Nothing matches.</p>';
  }

  list.addEventListener('click', (ev) => {
    const c = (ev.target as HTMLElement).closest<HTMLElement>('.cm-card[data-look]');
    if (c) select(c.dataset.look!);
  });

  // Drag within a row: the dragged card goes before the one dropped on (after the last when dropped on the row's end).
  let dragging: string | null = null;
  list.addEventListener('dragstart', (ev) => {
    const c = (ev.target as HTMLElement).closest<HTMLElement>('.cm-card[draggable=true]');
    if (!c) return;
    dragging = c.dataset.look!;
    ev.dataTransfer?.setData('text/plain', dragging);
    if (ev.dataTransfer) ev.dataTransfer.effectAllowed = 'move';
  });
  const rowOfCard = (el: Element | null) => el?.closest<HTMLElement>('.cm-row')?.dataset.row ?? null;
  list.addEventListener('dragover', (ev) => {
    if (!dragging) return;
    const over = (ev.target as HTMLElement).closest<HTMLElement>('.cm-card[draggable=true]');
    const from = list.querySelector(`.cm-card[data-look="${dragging}"]`);
    if (!over || rowOfCard(over) !== rowOfCard(from)) return;
    ev.preventDefault();
    for (const x of list.querySelectorAll('.cm-drop-before')) x.classList.remove('cm-drop-before');
    over.classList.add('cm-drop-before');
  });
  list.addEventListener('drop', (ev) => {
    const over = (ev.target as HTMLElement).closest<HTMLElement>('.cm-card[draggable=true]');
    const look = dragging ?? ev.dataTransfer?.getData('text/plain') ?? null;
    dragging = null;
    if (!over || !look) return;
    ev.preventDefault();
    const sec = rowOfCard(over);
    if (!sec || rowOfCard(list.querySelector(`.cm-card[data-look="${look}"]`)) !== sec) return;
    moveInRow(sec, look, over.dataset.look!);
  });
  list.addEventListener('dragend', () => {
    dragging = null;
    for (const x of list.querySelectorAll('.cm-drop-before')) x.classList.remove('cm-drop-before');
  });

  /** Put `look` before `before` in its row (or move it by `step` places), as the owner's order for that row. */
  function moveInRow(sec: string, look: string, before: string | null, step = 0): void {
    const r = rowsView(edits, rows).find((v) => v.id === sec && v.sortable);
    if (!r) return;
    const order = r.looks.filter((l) => l !== look);
    let at = before ? order.indexOf(before) : r.looks.indexOf(look) + step;
    if (before === look) at = r.looks.indexOf(look);
    at = Math.max(0, Math.min(order.length, at));
    order.splice(at, 0, look);
    if (order.join() === r.looks.join()) return;
    rows = { ...rows, [sec]: order };
    save();
    renderList();
    drawEditor();
  }

  // ---------------------------------------------------------------- the editor

  function change(look: string, f: (e: CharacterEdit) => CharacterEdit, redraw = true): void {
    const next = tidy(CHARACTERS.get(look)!, f({ ...(edits[look] ?? {}) }));
    const out = { ...edits };
    if (next) out[look] = next;
    else delete out[look];
    const was = JSON.stringify(edits[look] ?? null);
    edits = out;
    save();
    // The Portrait tab saves as the owner drags: the list only redraws when the look's Edited badge could change.
    if (redraw || !!edits[look] !== (was !== 'null')) renderList();
    if (!redraw) return;
    drawEditor();
    void show(look);
  }

  function select(look: string): void {
    selected = look;
    const q = new URLSearchParams(location.search);
    q.set('look', look);
    history.replaceState(null, '', `?${q}`);
    for (const c of list.querySelectorAll<HTMLElement>('.cm-card')) c.setAttribute('aria-selected', String(c.dataset.look === look));
    drawEditor();
    if (tab === 'portrait') portraitTab?.show(look);
    else void show(look);
  }

  // ---------------------------------------------------------------- the Portrait tab (loaded when first opened)

  /** The look's framing as the page has it (its edit, else the game's), and the game's. */
  const inGameFraming = (look: string) => CHARACTERS.get(look)?.portrait ?? null;
  const pageFraming = (look: string) => (edits[look]?.portrait !== undefined ? edits[look]!.portrait! : inGameFraming(look));

  async function openTab(next: 'details' | 'portrait'): Promise<void> {
    tab = next;
    const side = root.querySelector<HTMLElement>('#cm-side')!;
    side.classList.toggle('cm-on-portrait', next === 'portrait');
    for (const b of root.querySelectorAll<HTMLElement>('#cm-tabs button')) b.setAttribute('aria-selected', String(b.dataset.tab === next));
    const q = new URLSearchParams(location.search);
    if (next === 'portrait') q.set('tab', 'portrait');
    else q.delete('tab');
    history.replaceState(null, '', `?${q}`);
    if (next === 'details') {
      portraitTab?.close();
      place();
      drawEditor();
      if (selected) void show(selected);
      return;
    }
    place();
    portraitLoading ??= import('./characterPortraitTab.ts').then((m) =>
      m.mountPortraitTab(engine, root.querySelector<HTMLElement>('#cm-portrait')!, {
        framing: pageFraming,
        inGame: inGameFraming,
        name: (look) => finals(edits).get(look)?.name ?? look,
        change: (look, framing) => change(look, (e) => ({ ...e, portrait: framing }), false),
      }),
    );
    portraitTab = await portraitLoading;
    if (tab === 'portrait' && selected) portraitTab.show(selected);
  }
  root.querySelector('#cm-tabs')!.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('button[data-tab]');
    if (b) void openTab(b.dataset.tab as 'details' | 'portrait');
  });

  function drawEditor(): void {
    if (!selected) return;
    const look = selected;
    const c = CHARACTERS.get(look)!;
    const all = finals(edits);
    const f = all.get(look)!;
    const e = edits[look] ?? {};
    const was = (k: keyof typeof c, shownAs?: string) => (e[k as keyof CharacterEdit] !== undefined ? `<span class="cm-was">In the game: ${esc(shownAs ?? String(c[k] ?? 'none'))}</span>` : '');
    const row = rowsView(edits, rows).find((r) => r.looks.includes(look));
    const at = row?.looks.indexOf(look) ?? -1;
    const bases = [...all.values()].filter((x) => x.look !== look && !x.removed && !x.variantOf && x.playable && !x.npcOnly && x.group === f.group && (x.collection ?? null) === (f.collection ?? null) && x.tier === f.tier).sort((a, b) => a.name.localeCompare(b.name));
    const replacements = [...all.values()].filter((x) => x.look !== look && !x.removed && !x.variantOf && x.playable && !x.npcOnly).sort((a, b) => a.name.localeCompare(b.name));
    const kids = variantsOf(edits, look);
    editor.innerHTML = `
      <h2>${esc(f.name)}${f.removed ? ' <small style="color:var(--cm-bad)">marked for removal</small>' : ''}</h2>
      <p class="cm-bio">${esc(c.bio)} <span style="color:#5a646d">${look} · ${c.id}.json</span></p>
      <label>Name <input id="cm-name" maxlength="${TEXT_LIMITS.name}" value="${esc(e.name ?? c.name)}">${was('name')}</label>
      <label>Row <select id="cm-group">${GROUPS.map((g) => opt(g.id, g.label, g.id === f.group)).join('')}</select>${was('group', ROW_LABELS[c.group ?? ''] ?? String(c.group))}${c.collection ? `<small>Listed in ${esc(ROW_LABELS[c.collection] ?? c.collection)}${c.tier === 'experimental' ? ' (experimental)' : ''}</small>` : c.tier === 'experimental' ? '<small>Listed under Experimental</small>' : ''}</label>
      ${f.group === 'soldiers' ? `<label>Branch <select id="cm-branch">${f.branch ? '' : opt('', 'Pick one', true)}${BRANCHES.map((b) => opt(b.id, b.label, b.id === f.branch)).join('')}</select>${was('branch')}</label>` : ''}
      ${row?.sortable ? `<label>Order <span class="cm-bar" style="margin:0"><button type="button" class="cm-btn" id="cm-earlier"${at <= 0 ? ' disabled' : ''}>◀ Earlier</button><button type="button" class="cm-btn" id="cm-later"${at >= row.looks.length - 1 ? ' disabled' : ''}>Later ▶</button><span style="align-self:center">${at + 1} of ${row.looks.length}</span></span><small>Or drag its card within the row.</small></label>` : ''}
      <label>Size <select id="cm-size">${SIZES.map((s) => opt(s, s[0]!.toUpperCase() + s.slice(1), s === f.size)).join('')}</select>${was('size')}</label>
      <label>Blood <select id="cm-blood">${BLOODS.map((b) => opt(b, b[0]!.toUpperCase() + b.slice(1), b === f.blood)).join('')}</select>${was('blood')}</label>
      <label>Voice <select id="cm-voice">${VOICES.map((v) => opt(v, VOICE_LABELS[v] ?? v, v === (f.voice ?? 'auto'))).join('')}</select>${was('voice', VOICE_LABELS[c.voice ?? 'auto'])}<small>Kept for the character voices to come: nothing speaks yet.</small></label>
      <label>Bot names <select id="cm-name-theme">${opt('auto', 'By its row', !f.nameTheme)}${NAME_THEME_CHOICES.map((t) => opt(t.id, t.label, t.id === f.nameTheme)).join('')}</select>${was('nameTheme', NAME_THEME_CHOICES.find((t) => t.id === c.nameTheme)?.label ?? 'by its row')}<small>What kind of creature its bots are named as.</small></label>
      <label>Sees in the dark <select id="cm-sees-dark">${opt('auto', `By its type (${seesInDarkByTheme({ nameTheme: f.nameTheme ?? undefined, group: (f.group ?? undefined) as never }) ? 'yes' : 'no'})`, f.seesInDark === null || f.seesInDark === undefined)}${opt('yes', 'Yes', f.seesInDark === true)}${opt('no', 'No', f.seesInDark === false)}</select>${was('seesInDark', c.seesInDark === null ? 'by its type' : c.seesInDark ? 'yes' : 'no')}<small>Night sight when the day cycle brings the dark (machines, futuristic, night eyes). By its type: robots, aliens and cats.</small></label>
      <label>Bio <textarea id="cm-bio" maxlength="${TEXT_LIMITS.bio}">${esc(f.bio)}</textarea>${was('bio')}<small>Character Select's line about it.</small></label>
      <label>Movement <select id="cm-movement">${MOVEMENTS.map((m) => opt(m, MOVEMENT_LABELS[m], m === f.movement)).join('')}</select>${was('movement')}</label>
      <label>Variant of <select id="cm-variant-of">${opt('', '(a character of its own)', !f.variantOf)}${bases.map((b) => opt(b.look, b.name, b.look === f.variantOf)).join('')}${f.variantOf && !bases.some((b) => b.look === f.variantOf) ? opt(f.variantOf, all.get(f.variantOf)?.name ?? f.variantOf, true) : ''}</select>${was('variantOf')}</label>
      <label>Variant label <input id="cm-variant" maxlength="${TEXT_LIMITS.variant}" value="${esc(f.variant ?? '')}" placeholder="${f.variantOf || kids.length ? 'needed' : 'only with variants'}">${was('variant')}${kids.length ? `<small>Its variants: ${kids.map((k) => esc(all.get(k)!.name)).join(', ')}</small>` : ''}</label>
      <label>Note <textarea id="cm-note" maxlength="${TEXT_LIMITS.note}" placeholder="For the team: what to change, what's wrong">${esc(e.note ?? '')}</textarea></label>
      <div class="cm-bar">
        ${f.removed ? `<button type="button" class="cm-btn" id="cm-unremove">Keep it (undo removal)</button><span style="align-self:center">Plays: ${esc(all.get(f.removed)?.name ?? f.removed)}</span>` : `<select id="cm-replacement" aria-label="Who plays instead">${opt('', 'Remove: who plays instead?', true)}${replacements.map((r) => opt(r.look, r.name, false)).join('')}</select><button type="button" class="cm-btn cm-danger" id="cm-remove" disabled>Mark for removal</button>`}
        <button type="button" class="cm-btn" id="cm-reset"${edits[look] ? '' : ' disabled'}>Reset</button>
      </div>`;
  }

  editor.addEventListener('change', (ev) => {
    const t = ev.target as HTMLInputElement;
    const look = selected;
    if (!look) return;
    const v = t.value;
    if (t.id === 'cm-name') change(look, (e) => ({ ...e, name: v }));
    else if (t.id === 'cm-group') {
      // Its variants keep its row.
      for (const k of [look, ...variantsOf(edits, look)]) change(k, (e) => ({ ...e, group: v, ...(v === 'soldiers' ? {} : { branch: null }) }));
    }
    else if (t.id === 'cm-branch') change(look, (e) => ({ ...e, branch: v || null }));
    else if (t.id === 'cm-size') change(look, (e) => ({ ...e, size: v as CharacterEdit['size'] }));
    else if (t.id === 'cm-blood') change(look, (e) => ({ ...e, blood: v }));
    else if (t.id === 'cm-voice') change(look, (e) => ({ ...e, voice: v }));
    else if (t.id === 'cm-name-theme') change(look, (e) => ({ ...e, nameTheme: v }));
    else if (t.id === 'cm-sees-dark') change(look, (e) => ({ ...e, seesInDark: v as CharacterEdit['seesInDark'] }));
    else if (t.id === 'cm-bio') change(look, (e) => ({ ...e, bio: v }));
    else if (t.id === 'cm-movement') change(look, (e) => ({ ...e, movement: v as CharacterEdit['movement'] }));
    else if (t.id === 'cm-variant-of') {
      change(look, (e) => ({ ...e, variantOf: v || null, ...(v && !finals(edits).get(look)!.variant ? { variant: 'Variant' } : {}) }));
      // The base needs a label of its own: "Classic" until the owner names it.
      if (v && !finals(edits).get(v)!.variant) change(v, (e) => ({ ...e, variant: 'Classic' }));
    } else if (t.id === 'cm-variant') change(look, (e) => ({ ...e, variant: v.trim() ? v : null }));
    else if (t.id === 'cm-note') change(look, (e) => ({ ...e, note: v }));
    else if (t.id === 'cm-replacement') editor.querySelector<HTMLButtonElement>('#cm-remove')!.disabled = !v;
  });
  editor.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    const look = selected;
    if (!b || !look) return;
    if (b.id === 'cm-remove') {
      const rep = editor.querySelector<HTMLSelectElement>('#cm-replacement')!.value;
      if (rep) change(look, (e) => ({ ...e, remove: { replacement: rep } }));
    } else if (b.id === 'cm-unremove') change(look, ({ remove: _r, ...e }) => e);
    else if (b.id === 'cm-reset') change(look, () => ({}));
    else if (b.id === 'cm-earlier' || b.id === 'cm-later') {
      const row = rowsView(edits, rows).find((r) => r.looks.includes(look));
      if (row) moveInRow(row.id, look, null, b.id === 'cm-earlier' ? -1 : 1);
    }
  });

  root.querySelector('header')!.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.dataset.filter) {
      filter = b.dataset.filter as typeof filter;
      for (const x of root.querySelectorAll<HTMLElement>('[data-filter]')) x.setAttribute('aria-pressed', String(x === b));
      renderList();
    } else if (b.id === 'cm-reset-all') {
      if (!Object.keys(edits).length && !Object.keys(rows).length) return;
      if (!confirm('Put every character back as it is in the game?')) return;
      edits = {};
      rows = {};
      save();
      renderList();
      drawEditor();
    } else if (b.id === 'cm-send') {
      portraitTab?.flush();
      openSend();
    }
  });
  root.querySelector<HTMLInputElement>('#cm-search')!.addEventListener('input', (ev) => {
    search = (ev.target as HTMLInputElement).value;
    renderList();
  });

  // ---------------------------------------------------------------- send

  function openSend(): void {
    const { set, problems, warnings } = changeSet(edits, rows);
    const json = `${JSON.stringify(set, null, 2)}\n`;
    const name = (look: string) => esc(CHARACTERS.get(look)?.name ?? look);
    const lines = Object.entries(set.characters).map(([look, e]) => {
      const parts: string[] = [];
      if (e.remove) parts.push(`removed (plays ${CHARACTERS.get(e.remove.replacement)?.name ?? e.remove.replacement})`);
      if (e.name !== undefined) parts.push(`renamed "${e.name.trim()}"`);
      if (e.group !== undefined) parts.push(`row ${ROW_LABELS[e.group] ?? e.group}`);
      if (e.branch) parts.push(`branch ${e.branch}`);
      for (const k of ['size', 'blood', 'voice', 'movement'] as const) if (e[k] !== undefined) parts.push(`${k} ${e[k]}`);
      if (e.nameTheme !== undefined) parts.push(`bot names ${e.nameTheme}`);
      if (e.seesInDark !== undefined) parts.push(`sees in the dark ${e.seesInDark === 'auto' ? 'by its type' : e.seesInDark}`);
      if (e.bio !== undefined) parts.push('a new bio');
      if (e.variantOf !== undefined) parts.push(e.variantOf ? `a variant of ${CHARACTERS.get(e.variantOf)?.name ?? e.variantOf}` : 'its own character');
      if (e.variant !== undefined) parts.push(e.variant ? `variant label "${e.variant}"` : 'no variant label');
      if (e.portrait !== undefined) parts.push(e.portrait ? `a portrait framing (${e.portrait.pose === 'clip' ? `${e.portrait.clip} at ${e.portrait.time} s` : e.portrait.pose})` : 'portrait back to automatic framing');
      if (e.note) parts.push('a note');
      return `<li><strong>${name(look)}</strong>: ${esc(parts.join(', '))}</li>`;
    });
    for (const sec of Object.keys(set.rows ?? {})) lines.push(`<li><strong>${esc(ROW_LABELS[sec] ?? sec)}</strong>: a new order</li>`);
    const box = document.createElement('div');
    box.className = 'cm-dialog';
    box.id = 'cm-send-dialog';
    box.innerHTML = `<div role="dialog" aria-label="Send changes">
      <div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">Send changes</h2><button type="button" class="cm-btn" id="cm-send-close">Close</button></div>
      <p>${lines.length} changed:</p><ul>${lines.join('')}</ul>
      ${problems.length ? `<p class="cm-bad">Fix these first (the repo would refuse the file):</p><ul>${problems.map((p) => `<li class="cm-bad">${esc(p)}</li>`).join('')}</ul>` : ''}
      ${warnings.length ? `<ul>${warnings.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      <h3>How it reaches the game</h3><ol>
        <li>Download the file (put it in your Google Drive) or Copy it (paste it to a session in chat).</li>
        <li>The session runs <code>node tools/content/apply-character-edits.mjs &lt;file&gt;</code>: it checks the file, writes it into the character data (and, for a removal, takes the character's files away; saved picks play who you named) and rebuilds the character tables.</li>
        <li>The session checks and lands it like any change. Until then the game is unchanged; your edits stay here.</li></ol>
      <p><button type="button" class="cm-btn cm-primary" id="cm-download"${problems.length ? ' disabled' : ''}>Download</button> <button type="button" class="cm-btn" id="cm-copy"${problems.length ? ' disabled' : ''}>Copy</button> <span class="cm-ok" id="cm-copied" role="status"></span></p>
      <textarea id="cm-json" readonly spellcheck="false" aria-label="The change set">${esc(json)}</textarea></div>`;
    document.body.append(box);
    const status = box.querySelector<HTMLElement>('#cm-copied')!;
    box.addEventListener('click', async (ev) => {
      const t = (ev.target as HTMLElement).closest<HTMLElement>('button');
      if (ev.target === box || t?.id === 'cm-send-close') return box.remove();
      if (t?.id === 'cm-download') {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        a.download = `character-edits-${set.created.slice(0, 16).replace(/[:T]/g, '-')}.json`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        status.textContent = 'Downloaded.';
      } else if (t?.id === 'cm-copy') {
        let ok = false;
        try {
          await navigator.clipboard.writeText(json);
          ok = true;
        } catch {
          box.querySelector<HTMLTextAreaElement>('#cm-json')!.select();
          ok = document.execCommand('copy');
        }
        copied++;
        status.textContent = ok ? 'Copied: paste it to a session.' : 'Select the text below and copy it.';
      }
    });
  }

  (window as unknown as { __characterManager: unknown }).__characterManager = {
    edits: () => structuredClone(edits),
    rows: () => structuredClone(rows),
    changeSet: () => changeSet(edits, rows, 'test'),
    /** The look drawn in the 3D view, once loaded (null while loading). */
    shown: () => (loadingLook ? null : (shown?.look ?? null)),
    holding: () => !!shown?.animator && hold !== '',
    select,
    copied: () => copied,
    tab: () => tab,
    openTab,
  };
  renderList();
  select(selected ?? rowsView(edits, rows)[0]!.looks[0]!);
  if (new URLSearchParams(location.search).get('tab') === 'portrait') void openTab('portrait');
  list.querySelector(`.cm-card[data-look="${selected}"]`)?.scrollIntoView({ block: 'center' });
}
