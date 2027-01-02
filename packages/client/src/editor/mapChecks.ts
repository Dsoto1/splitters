import {
  buriedIssues,
  coreCatalog,
  ctfSpawnIssues,
  initPhysics,
  issueFix,
  namedIssue,
  outlineEntries,
  mapAsPlayed,
  setPiecePortStates,
  shapeChecks,
  validateMap,
  type CoplanarSpot,
  type MapDocument,
  type ValidationIssue
} from '@tiletrigger/shared';
import type { FromMapTest, ToMapTest } from './mapTestWorkerCore.ts';
import { newMapTestWorker } from './newMapTestWorker.ts';
import type { PrebuiltNav, SoloBuildReport } from '@tiletrigger/shared/match';
import { clearNavCheck, markNavCheck, takeCrashedCheck } from './navCheckGuard.ts';
import type { EditorApp } from './editorApp.ts';
import { $ } from './editorDom.ts';
import { issueFixButton } from './issueFixButton.ts';
import { perfOn } from '../game/perfSwitches.ts';
import type { LevelDrawing } from '../levelDrawing.ts';

/** Navigation is checked this long after the last edit (ms): not between the clicks of someone placing or deleting in a row. */
const NAV_DELAY_MS = 900;
/** The map's own checks and the overlaps go to their worker this long after the last edit (ms): one check for a run of quick edits. */
const CHECK_DELAY_MS = 120;
/**
 * A navigation check over this many Recast cells (a big map: St. Jasper's 3.0 M, Iron Maw 5.8 M) ends its worker when
 * it is done: the worker's WebAssembly memory (Rapier's and Recast's, about 0.5 GB on St. Jasper's) never shrinks, and
 * the next check, a second later at the soonest, starts a fresh one in 0.4 s (docs/perf/2026-11-29-mapmaker-stjasper.md).
 */
const BIG_NAV_CELLS = 2_000_000;

/** The issues list's line while navigation checks are off (MapChecks.navOff). */
const NAV_OFF_ISSUE: ValidationIssue = { severity: 'suggestion', code: 'nav.off', message: 'Navigation is not being checked: MapMaker reopened with navigation checks off after closing unexpectedly during one (the notice at the top turns them back on)' };

/** The map's checks: validation, navigation and the bots' own spots worked out a moment after each edit, coplanar overlaps, and the issues list and status pill (split out of editorApp.ts, MapMaker overhaul Phase 2 item 5). */
export class MapChecks {
  constructor(readonly app: EditorApp) {
    // A page closed or reloaded normally in the middle of a check is not a crash.
    window.addEventListener('pagehide', () => this.navBusy && clearNavCheck());
    // A page kept in the back/forward cache comes back with its check still running: marked again, or a crash in it
    // from here on would go unguarded.
    window.addEventListener('pageshow', (e: PageTransitionEvent) => e.persisted && this.navBusy && this.navJob && markNavCheck(this.navJob.doc.metadata.id));
  }

  /**
   * Navigation checks are off: MapMaker reopened after its last session ended in the middle of one (navCheckGuard.ts),
   * until the notice's button turns them on.
   */
  navOff = false;
  /** The last navigation check's build (its grid, triangles and Recast's memory): the memory readout shows it. */
  lastBuild: SoloBuildReport | null = null;

  /**
   * At MapMaker's start, before the first check: the last session ended in the middle of a navigation check (the tab
   * crashed), so this one opens with navigation checks off, says so, and offers them back.
   */
  startGuard(): void {
    const crashed = takeCrashedCheck();
    if (!crashed) return;
    this.navOff = true;
    this.navIssues = [NAV_OFF_ISSUE];
    this.app.notice('MapMaker closed unexpectedly while it was checking navigation, so it reopened with navigation checks off. Your saved maps and drafts are kept.', 'Turn navigation checks on', () => this.turnNavOn());
  }

  /** Navigation checks back on (the notice's button): the map is checked now. */
  turnNavOn(): void {
    if (!this.navOff) return;
    this.navOff = false;
    this.navIssues = [];
    this.app.hideNotice();
    this.validate();
  }

  navIssues: ValidationIssue[] = [];
  /** Jump pads whose flight misses its predicted landing (`pad.flight`, shared sim/padFlight.ts): flown after the navigation check, in the same worker. */
  padIssues: ValidationIssue[] = [];
  navTimer?: number;
  /** Coplanar overlaps (geometry.coplanar), worked out a moment after each edit, with the map's own checks. */
  zIssues: ValidationIssue[] = [];
  zSpots: CoplanarSpot[] = [];
  overlapsOn = false;
  navToken = 0;

  /** Select and frame the object a validation issue points at (or open the logic item). */
  focusIssue(issue: ValidationIssue): void {
    if (!issue.targetId) return;
    const tile = this.app.doc.classicStructure.tiles.find((t) => t.id === issue.targetId);
    const entity = this.app.doc.entities.find((e) => e.id === issue.targetId);
    // A set piece, or one of its parts (the overlaps check names parts): the placement.
    const piece = this.app.placementOf(this.app.expansion.partOf.get(issue.targetId) ?? issue.targetId);
    const { logic } = this.app.doc;
    if (!tile && !entity && !piece && [...logic.rules, ...logic.objectives, ...logic.variables, ...logic.timers].some((x) => x.id === issue.targetId)) {
      this.app.logic.open(issue.targetId);
      return;
    }
    if (piece) {
      this.app.setLevel(piece.z);
      this.app.setSelection({ tiles: [], entities: [], setPieces: [piece.id] });
    } else if (tile) {
      this.app.setLevel(tile.z);
      this.app.setSelection({ tiles: [tile.id], entities: [] });
    } else if (entity) {
      this.app.setLevel(Math.floor((entity.position[1] + 0.01) / this.app.doc.classicStructure.levelHeight));
      this.app.setSelection({ tiles: [], entities: [entity.id] });
    } else return;
    this.app.setTool({ kind: 'select' });
    this.app.focusSelection();
  }

  // ---------------------------------------------------------------- validation

  /**
   * After every edit. The map's own checks (validateMap) and the overlaps check are worked out a moment later in a
   * worker of their own, and the issues list follows when they come back: on the page they took 0.15 to 0.25 s of
   * every edit on St. Jasper's (2,500 blocks), before the next click was taken. Whoever needs the issues at once
   * (Test, the editor's `issues`) gets them worked out on the spot (`settle`).
   */
  validate(): void {
    this.stale = true;
    if (this.asked?.doc !== this.app.doc) this.asked = null;
    this.editedAt = performance.now();
    clearTimeout(this.navTimer);
    clearTimeout(this.checkTimer);
    const token = ++this.navToken;
    this.checkTimer = window.setTimeout(() => this.sendCheck(token), this.asked ? 0 : CHECK_DELAY_MS);
  }

  /**
   * `errors` keep the map from being tested (or hosted). If all of them are the navigation check's, and its answer is of
   * the map before the last edit (a zipline was just moved clear of a wall), they may be over: the map is checked at once
   * and `again` is called when the answer is there. The next edit drops it. False: the errors are of the map as it is.
   */
  askAgain(errors: readonly ValidationIssue[], again: () => void): boolean {
    const { doc } = this.app;
    if (this.navOf === doc || !errors.length || !errors.every((e) => this.navIssues.includes(e))) return false;
    // (Its check may be on its way already: asked for a second time, or running.)
    const coming = this.asked?.doc === doc || (this.navBusy && this.navJob?.doc === doc);
    this.asked = { doc, again };
    if (!coming) this.validate();
    return true;
  }

  /** What waits for the navigation check of the map as it is (`askAgain`). */
  private asked: { doc: MapDocument; again: () => void } | null = null;
  /** The document the navigation check's last answer is of. */
  private navOf: MapDocument | null = null;

  /** The navigation check of `doc` answered: what waits for it goes on (not once MapMaker has been left). */
  private answered(doc: MapDocument | null): void {
    this.navOf = doc;
    const { asked } = this;
    if (!asked || asked.doc !== doc) return;
    this.asked = null;
    if (this.app.active) asked.again();
  }

  /** The issues list is behind the document (an edit since it was worked out). */
  private stale = false;
  /** The document the map's own issues are of: an edit is `stale` only from the next frame on. */
  private issuesOf: MapDocument | null = null;
  /** The document the check worker is on. */
  private checkOf: MapDocument | null = null;
  private editedAt = 0;
  private checkTimer?: number;
  private checkWorker: Worker | null = null;
  private checkBusy = false;
  private checkNext = 0;
  private noCheckWorker = false;

  /** The map's own issues, now: worked out on the page if an edit has not been checked yet. */
  settle(): void {
    if (!this.stale && this.issuesOf === this.app.doc) return;
    this.stale = false;
    this.issuesOf = this.app.doc;
    this.app.issues = [...validateMap(this.app.doc), ...this.placeIssues()];
    // (As `checked` does: navigation's come once the map itself is sound.)
    if (!this.app.issuesNow.some((i) => i.severity === 'error')) return;
    this.navIssues = [];
    this.padIssues = [];
  }

  private sendCheck(token: number): void {
    if (token !== this.navToken) return;
    if (this.noCheckWorker) return this.checkHere(token);
    if (this.checkBusy) {
      this.checkNext = token;
      return;
    }
    let worker = this.checkWorker;
    if (!worker) {
      try {
        worker = this.checkWorker = newMapTestWorker('mapissues');
      } catch {
        this.noCheckWorker = true;
        return this.checkHere(token);
      }
      worker.onmessage = (e: MessageEvent<FromMapTest>) => {
        const m = e.data;
        if (m.k !== 'check' && m.k !== 'checkFailed' && m.k !== 'failed') return;
        this.checkBusy = false;
        const next = this.checkNext;
        this.checkNext = 0;
        if (m.k === 'check') {
          if (m.token === this.navToken) this.checked(m.token, m.issues, m.spots, m.zIssues);
        } else if (m.k === 'failed' || m.token === this.navToken) return this.checkHere(this.navToken);
        if (next) this.sendCheck(next);
      };
      worker.onerror = () => {
        // The worker itself failed to load: on the page from here on.
        this.checkWorker?.terminate();
        this.checkWorker = null;
        this.checkBusy = false;
        this.checkNext = 0;
        this.noCheckWorker = true;
        this.checkHere(this.navToken);
      };
    }
    this.checkBusy = true;
    this.checkOf = this.app.doc;
    const { map: view, partOf } = this.app.expansion;
    // (One message: what the document and its expansion share is copied once.)
    const job: ToMapTest = { k: 'check', doc: this.app.doc, view, partOf, token };
    worker.postMessage(job);
  }

  /** The checks on the page (no worker here): as before the worker. */
  private checkHere(token: number): void {
    if (token !== this.navToken) return;
    this.checkOf = this.app.doc;
    const { map: view, partOf } = this.app.expansion;
    const issues = validateMap(this.app.doc);
    const shape = issues.some((i) => i.severity === 'error') ? { spots: [], issues: [] } : shapeChecks(view, partOf);
    this.checked(token, issues, shape.spots, shape.issues);
  }

  /** The checks of the document as it is now came back: the issues list, the overlaps, and navigation next. */
  private checked(token: number, issues: ValidationIssue[], spots: CoplanarSpot[], zIssues: ValidationIssue[]): void {
    this.stale = false;
    this.issuesOf = this.checkOf;
    this.app.issues = [...issues, ...this.placeIssues()];
    if (this.app.issues.some((i) => i.severity === 'error')) {
      this.navIssues = [];
      this.padIssues = [];
      this.renderIssues();
      return this.answered(this.checkOf);
    }
    // A set piece's parts against each other are the piece's own business (the author can't move a part).
    this.zSpots = spots;
    this.zIssues = zIssues;
    if (this.overlapsOn) this.app.view.setOverlaps(this.zSpots);
    this.renderIssues();
    // Navigation as played: the worker plays the map as made as loadMap does (set pieces expanded into their parts, on
    // the ground as shown: paths laid in, kept under the floors, props re-bedded), so its navmesh is the Test's.
    const doc = this.app.doc;
    // Navigation a moment after the last edit, in the test worker (mapTestWorker.ts): the page keeps drawing and taking
    // edits while the navmesh is built. One check at a time; an edit made meanwhile is checked when it comes back.
    clearTimeout(this.navTimer);
    this.navTimer = window.setTimeout(() => this.checkNavigation(doc, token), this.asked ? 0 : Math.max(0, NAV_DELAY_MS - (performance.now() - this.editedAt)));
  }

  /** The navigation worker (kept between checks: its physics and navigation are set up once), and what it is doing. */
  private navWorker: Worker | null = null;
  private navBusy = false;
  private navNext: { doc: MapDocument; token: number } | null = null;

  private checkNavigation(doc: MapDocument, token: number): void {
    if (token !== this.navToken) return;
    if (this.navOff) {
      this.navIssues = [NAV_OFF_ISSUE];
      this.padIssues = [];
      this.renderIssues();
      return;
    }
    // While a Test runs: checked when MapMaker is back (`resume`).
    if (this.paused || this.navBusy) {
      this.navNext = { doc, token };
      return;
    }
    let worker = this.navWorker;
    if (!worker) {
      try {
        worker = this.navWorker = newMapTestWorker('mapchecks');
      } catch {
        // No workers here: on the page, as before.
        void this.checkNavigationHere(doc, token);
        return;
      }
      worker.onmessage = (e: MessageEvent<FromMapTest>) => {
        const m = e.data;
        // (A worker stopped by `pause` says nothing more.)
        if (worker !== this.navWorker) return;
        if (m.k === 'level') {
          if (m.token === this.navToken && this.navJob) this.level = { doc: this.navJob.doc, print: m.print, level: m.level };
          return;
        }
        if (m.k !== 'nav' && m.k !== 'pads' && m.k !== 'navFailed' && m.k !== 'failed') return;
        const latest = m.k !== 'failed' && m.token === this.navToken;
        if (m.k === 'nav') {
          this.lastBuild = m.build ?? null;
          if (latest) {
            // The navmesh as built, for a Test of the map as it is (the match takes it only if built from the same).
            this.prebuilt = m.result.prebuilt ?? null;
            // (The document it is of: View → Fights measures that one on it, fightsOverlay.ts.)
            this.prebuiltDoc = this.prebuilt ? (this.navJob?.doc ?? null) : null;
            this.navIssues = m.result.issues;
            // "What bots know" (bot hints): the bots' own spots, worked out on the same navmesh.
            this.app.hints.setComputed(m.result.computed ?? null);
            this.renderIssues();
            this.answered(this.navJob?.doc ?? null);
          }
          // The check goes on: the jump pads are flown next (`pads` ends it).
          return;
        }
        const checked = this.navJob?.doc ?? null;
        this.navBusy = false;
        this.navJob = null;
        clearNavCheck();
        // A big map's check: its worker goes, and its memory with it (the next check starts a fresh one).
        if (this.lastBuild && this.lastBuild.grid.width * this.lastBuild.grid.height > BIG_NAV_CELLS && perfOn('navend')) {
          this.navWorker?.terminate();
          this.navWorker = null;
          this.navEnded++;
        }
        if (m.k === 'pads') {
          if (latest) {
            this.padIssues = m.issues;
            this.renderIssues();
          }
        } else if (m.k === 'failed' || latest) {
          this.navIssues = [{ severity: 'warning', code: 'nav.failed', message: `navigation could not be generated: ${m.error}` }];
          this.padIssues = [];
          this.renderIssues();
          this.answered(checked);
        }
        const next = this.navNext;
        this.navNext = null;
        if (next) this.checkNavigation(next.doc, next.token);
      };
      worker.onerror = () => {
        if (worker !== this.navWorker) return;
        clearNavCheck();
        // The worker itself failed to load: on the page from here on.
        this.navWorker?.terminate();
        this.navWorker = null;
        this.navBusy = false;
        this.navNext = null;
        this.noNavWorker = true;
        void this.checkNavigationHere(this.app.doc, this.navToken);
      };
    }
    if (this.noNavWorker) return void this.checkNavigationHere(doc, token);
    this.navBusy = true;
    this.navJob = { doc, token };
    // (The crash-loop guard: taken away when the check answers or is stopped.)
    markNavCheck(doc.metadata.id);
    const job: ToMapTest = { k: 'nav', doc, computed: this.app.hints.computedOn, token, ...(perfOn('padnav') ? {} : { padNav: false }) };
    worker.postMessage(job);
  }

  private noNavWorker = false;
  /** The check the navigation worker is on (what `pause` stops and `resume` starts again). */
  private navJob: { doc: MapDocument; token: number } | null = null;
  /** A Test is running: no navigation check starts (`pause`). */
  private paused = false;
  /** Checks stopped by a Test starting (the e2e `editor` flow reads it). */
  navStops = 0;
  /** Navigation workers ended after a big map's check (BIG_NAV_CELLS). */
  navEnded = 0;

  /** Whether a navigation check is running in the worker now. */
  get navRunning(): boolean {
    return this.navBusy;
  }

  /**
   * Test starts (fix 2 of docs/PERF_MAPMAKER_TRACE_2026-11-15.md): a navigation check still running is stopped (its
   * worker ended: a Recast build can't be interrupted) so it doesn't build a navmesh beside the Test's own build and
   * loading, and none starts until MapMaker is back. The last navmesh checked stays `prebuilt` (the Test takes it if
   * it is the map's, else builds its own). `?perfoff=navstop`: the check runs on, as before.
   */
  pause(): void {
    this.asked = null;
    if (!perfOn('navstop')) return;
    this.paused = true;
    clearTimeout(this.navTimer);
    if (!this.navBusy || !this.navWorker) return;
    this.navWorker.terminate();
    clearNavCheck();
    this.navWorker = null;
    this.navBusy = false;
    // Started again on return, unless a later edit's check is already waiting.
    this.navNext ??= this.navJob;
    this.navJob = null;
    this.navStops++;
  }

  /** MapMaker is left for the menu and its map let go (EditorApp.leave): no check goes on or waits, and nothing of the last one is kept. */
  leave(): void {
    this.pause();
    if (this.navBusy) clearNavCheck();
    this.navWorker?.terminate();
    this.navWorker = null;
    this.navBusy = false;
    this.navNext = this.navJob = null;
    this.prebuilt = this.prebuiltDoc = this.level = null;
  }

  /** Back in MapMaker: the check stopped (or held) while the Test ran starts now. */
  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    const next = this.navNext;
    this.navNext = null;
    if (next) this.checkNavigation(next.doc, next.token);
  }

  /**
   * The last navigation check's navmesh, as built (docs/PERF_MAPMAKER_TRACE_2026-11-15.md fix 4): Test hands it to the
   * match, which takes it when its key is the played map's (sim/mapNav.ts navInputKey) and builds its own otherwise.
   */
  prebuilt: PrebuiltNav | null = null;
  /** The document `prebuilt` was built from (as made; checked as played). */
  prebuiltDoc: MapDocument | null = null;

  /**
   * The level as a match draws it, from the last navigation check (its worker makes it after the navmesh), and the
   * document it is of: Test hands it to the match when it is this one (levelDrawing.ts).
   */
  level: { doc: MapDocument; print: number; level: LevelDrawing } | null = null;

  /** The check on the page (no worker): the navmesh as the match builds it, the navigation audit, and the jump pads flown (`pad.flight`). */
  private async checkNavigationHere(doc: MapDocument, token: number): Promise<void> {
    const { initNavigation, validateMapPlay } = await import('@tiletrigger/shared/match');
    await initNavigation();
    if (token !== this.navToken) return;
    markNavCheck(doc.metadata.id);
    try {
      await initPhysics();
      const nav = validateMapPlay(mapAsPlayed(doc), false, { computed: this.app.hints.computedOn });
      // (validateMapPlay: the pads' flights are in its issues.)
      this.navIssues = nav.issues;
      this.padIssues = [];
      this.app.hints.setComputed(nav.computed ?? null);
    } catch (e) {
      this.navIssues = [{ severity: 'warning', code: 'nav.failed', message: `navigation could not be generated: ${(e as Error).message}` }];
    }
    clearNavCheck();
    this.renderIssues();
    this.answered(doc);
  }

  /** MapMaker's own warnings, on the page: a CTF start far from its flag, a port with a wall in it, and what lies in the ground as it is shown. */
  private placeIssues(): ValidationIssue[] {
    const { viewDoc, shownGround } = this.app;
    return [...ctfSpawnIssues(this.app.doc), ...this.portIssues(), ...buriedIssues({ ...viewDoc, terrain: shownGround }, this.app.mapBoxes())];
  }

  /** A set piece's port with a wall in it (MapMaker's warning; the outline shows it red): one per port. */
  portIssues(): ValidationIssue[] {
    const out: ValidationIssue[] = [];
    for (const p of this.app.oneDoc.setPieces ?? []) {
      const def = this.app.pieceDef(p.piece);
      if (!def) continue;
      for (const s of setPiecePortStates(p, def, this.app.mapBoxes())) {
        if (!s.blockedBy) continue;
        out.push({ severity: 'warning', code: 'setpiece.port', message: `${def.displayName}: ${this.app.pieces.portName(s)} faces a wall (${this.app.pieces.blockerName(s.blockedBy)}): open it, or move the piece`, targetId: p.id });
      }
    }
    return out;
  }


  /** The outliner's name for each thing in the map, by id (made when a message is first shown after a change). */
  private names: Map<string, string> | null = null;
  private namesOf: unknown = null;

  private outlinerNames(): Map<string, string> {
    const doc = this.app.doc;
    if (!this.names || this.namesOf !== doc) {
      this.names = new Map(outlineEntries(this.app.oneDoc, (p) => this.app.pieceDef(p)?.displayName ?? p).map((e) => [e.id, e.name]));
      this.namesOf = doc;
    }
    return this.names;
  }

  /** A problem in the outliner's words: each id it names replaced by the thing's name (shared editor/issueNames.ts). */
  say(issue: ValidationIssue): string {
    return namedIssue(issue.message, this.outlinerNames());
  }

  /** A thing's name as the outliner lists it ("Spawn 1"), or its id where it lists none. */
  nameOf(id: string): string {
    return this.outlinerNames().get(id) ?? id;
  }
  /** Every issue: the map's own, navigation, overlaps and the test runs'. `settle` false: as last worked out (the list drawn while a check is on its way). */
  allIssues(settle = true): ValidationIssue[] {
    const order = { error: 0, warning: 1, suggestion: 2 } as const;
    if (settle) this.settle();
    return [...this.app.issuesNow, ...this.navIssues, ...this.padIssues, ...this.zIssues, ...this.app.mapTest.issues()].sort((a, b) => order[a.severity] - order[b.severity]);
  }

  renderIssues(): void {
    const issues = this.allIssues(false);
    const list = $('ed-issues');
    list.replaceChildren();
    if (!issues.length) {
      const li = document.createElement('li');
      li.className = 'none';
      li.textContent = 'No problems found. Ready to test.';
      list.append(li);
    }
    // Problems as pins (MapMaker 2a): the list's numbers are the pins' over the view.
    this.app.pins?.update(issues);
    issues.forEach((issue, i) => {
      const li = document.createElement('li');
      li.className = issue.severity;
      const pinned = !!this.app.pins?.placeOf(issue);
      const num = document.createElement('b');
      num.className = `ed-issue-n${pinned ? ' pinned' : ''}`;
      num.textContent = String(i + 1);
      num.title = pinned ? 'Its pin on the map shows this number' : 'The whole map (no pin)';
      li.append(num, document.createTextNode(this.say(issue)));
      // (The check's own words, ids and all, on hover: what a log or a report quotes.)
      li.title = `${issue.code}\n${issue.message}`;
      li.addEventListener('click', () => this.focusIssue(issue));
      // One-click fix beside click-to-locate (MapMaker phase 0; shared editor/issueFixes.ts).
      const fix = issueFix(this.app.doc, issue, coreCatalog, this.app.placeLib);
      if (fix) li.append(issueFixButton(fix.label, () => issueFix(this.app.doc, issue, coreCatalog, this.app.placeLib)?.run() ?? { error: 'it is fixed already' }, (label, cmd, note) => this.app.run(label, cmd) && this.app.toast(`${note} · Ctrl+Z to undo`), (why) => this.app.toast(`Can't: ${why}`, true)));
      list.append(li);
    });
    const errors = issues.filter((i) => i.severity === 'error').length;
    const warnings = issues.filter((i) => i.severity === 'warning').length;
    const pill = $('ed-status');
    pill.className = `pill ${errors ? 'err' : warnings ? 'warn' : 'ok'}`;
    pill.textContent = errors ? `${errors} error${errors > 1 ? 's' : ''}` : warnings ? `${warnings} warning${warnings > 1 ? 's' : ''}` : '✓ Ready';
  }
}
