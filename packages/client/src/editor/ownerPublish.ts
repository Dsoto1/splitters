import { intoSlot, serializeMap, slotRelease, stampMapRelease, validateMap, type MapDocument, type ValidationIssue } from '@tiletrigger/shared';
import { accessToken } from '../account.ts';
import { builtInNewerThanPublished, builtInRecordOf, forgetPublished, hubApi, hubPublishedMaps, publishedMaps, type PublishedEntry } from '../publishedMaps.ts';

/**
 * The owner's MapMaker tools (docs/HOSTING.md, "Publishing maps"): publish the
 * map being edited as an official map, or in an official map's place; see its
 * earlier versions, put one back, or take the published version down. Only an
 * account the hub lists as an owner sees them; the hub checks that again on
 * every request (publish.ts).
 */
export interface PublishedVersion {
  at: number;
  name: string;
  hash: string;
  current: boolean;
}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const url = hubApi(path);
  const token = accessToken();
  if (!url) throw new Error('no hub to publish to');
  if (!token) throw new Error('sign in first (main menu → Sign in)');
  const res = await fetch(url, { ...init, headers: { ...(init.headers as Record<string, string> | undefined), Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? `the hub answered ${res.status}`);
  return res;
}

/** Whether the signed-in account may publish (false when signed out, with no hub, or not an owner). */
export async function isOwner(): Promise<boolean> {
  if (!accessToken() || !hubApi('owner')) return false;
  try {
    return ((await (await call('owner')).json()) as { owner: boolean }).owner;
  } catch {
    return false;
  }
}

/** The map's text, gzipped when the browser can (a big map is up to 3 MB of JSON, ~200 kB gzipped). */
async function body(map: MapDocument): Promise<{ data: BodyInit; gzip: boolean }> {
  const text = serializeMap(map);
  if (typeof CompressionStream === 'undefined') return { data: text, gzip: false };
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return { data: await new Response(stream).blob(), gzip: true };
}

/** A change to what the hub publishes. This page asks for it anew then, also when no answer came: it may be made all the same. */
async function change(path: string, init: RequestInit): Promise<Response> {
  try {
    return await call(path, init);
  } finally {
    forgetPublished();
  }
}

/** Send a stamped map to the hub: it is published under the ID in it. */
async function send(map: MapDocument): Promise<PublishedEntry> {
  const { data, gzip } = await body(map);
  const res = await change(`maps/${map.metadata.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...(gzip ? { 'Content-Encoding': 'gzip' } : {}) }, body: data });
  return (await res.json()) as PublishedEntry;
}

/**
 * What is in an official map's place: what the hub has there now, past what this page or the browser kept, the version
 * built into the site, and the one the next follows (shared map/slot.ts slotRelease). With no answer nothing goes: which
 * version is the newest isn't known then (the page's own list, hubPublishedMaps, reads as empty).
 */
async function inThePlace(slot: string) {
  const [{ maps }, kept, builtIn] = await Promise.all([
    call('maps', { cache: 'no-store' }).then((r) => r.json() as Promise<{ maps: PublishedEntry[] }>),
    mapVersions(slot),
    builtInRecordOf(slot),
  ]);
  const now = maps.find((m) => m.id === slot);
  return { now, builtIn, newest: slotRelease(builtIn, now?.release, kept) };
}

/** The map the hub has there already (its answer to the last press was lost, say) stays the version it is. */
function sameVersion(next: MapDocument, now: PublishedEntry | undefined): MapDocument {
  const made = next.metadata.release!;
  if (now?.hash === made.contentHash && now.release?.mapId === made.mapId) Object.assign(made, { versionId: now.release.versionId, revision: now.release.revision });
  return next;
}

/**
 * Publish a map, stamped first (map/identity.ts: the same map ID, the next revision and a new version ID when the
 * content changed), so the published file records the version it is and the nightly workflow brings that record into
 * the repository: the site, hosts and the workflow then agree on which version is newer (shared publishedChoice.ts).
 * An official map open from an older copy (its file, a save from before) counts on from the newest version, not from its
 * own: the game goes on with a newer one it has. Returns the hub's entry and the stamped map (the editor keeps its
 * release block, as after an export).
 */
export async function publishMap(unstamped: MapDocument): Promise<PublishedEntry & { stamped: MapDocument }> {
  let stamped = stampMapRelease(unstamped);
  const { id } = unstamped.metadata;
  if (await builtInRecordOf(id)) {
    const { now, builtIn, newest } = await inThePlace(id);
    const { mapId, revision, contentHash } = stamped.metadata.release!;
    // (The version built in, sent as it is, stays that one.)
    if (newest && contentHash !== builtIn!.hash && (mapId !== newest.mapId || revision <= newest.revision)) stamped = sameVersion(intoSlot(unstamped, { id, release: newest }), now);
  }
  return { ...(await send(stamped)), stamped };
}

/**
 * Publish a map in the place of the official map `slot` (shared map/slot.ts): what goes out has the official map's ID
 * and is the version after its newest, built in or published. `map` stays as it is, its ID and its own versions too.
 */
export async function publishInPlace(map: MapDocument, slot: string): Promise<PublishedEntry> {
  const { now, newest } = await inThePlace(slot);
  return send(sameVersion(intoSlot(map, { id: slot, release: newest }), now));
}

export async function mapVersions(id: string): Promise<PublishedVersion[]> {
  return ((await (await call(`maps/${id}/versions`)).json()) as { versions: PublishedVersion[] }).versions;
}

export async function restoreVersion(id: string, at: number): Promise<PublishedEntry> {
  return (await (await change(`maps/${id}/rollback?at=${at}`, { method: 'POST' })).json()) as PublishedEntry;
}

export async function takeDown(id: string): Promise<void> {
  await change(`maps/${id}`, { method: 'DELETE' });
}

export interface PublishDialogHost {
  /** The map being edited. */
  doc(): MapDocument;
  /** Whether this ID is one of the maps built into the site. */
  builtIn(id: string): boolean;
  /** The official maps it can take the place of, by name (publishSlot.ts). */
  official(): { id: string; name: string }[];
  /** What would break or change there, until `signal` ends it (publishSlot.ts checkSlot). */
  check(slot: string, map: MapDocument, signal: AbortSignal): Promise<ValidationIssue[]>;
  toast(text: string, error?: boolean): void;
}

/** The official map each map was last sent in the place of (this browser only): its next version goes there too. */
const SLOTS_KEY = 'tiletrigger.editor.publishSlots';
function keptSlots(): Record<string, string> {
  try {
    return (JSON.parse(localStorage.getItem(SLOTS_KEY) ?? '{}') ?? {}) as Record<string, string>;
  } catch {
    return {};
  }
}
function keepSlot(mapId: string, slot: string): void {
  try {
    localStorage.setItem(SLOTS_KEY, JSON.stringify({ ...keptSlots(), [mapId]: slot }));
  } catch {
    // Not kept (storage blocked): it is chosen again next time.
  }
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
};

/** The slot check's list as the dialog shows it, the worst first. */
const FINDINGS = [
  ['error', 'Would break'],
  ['warning', 'Look at'],
  ['suggestion', 'Changes'],
] as const;

/**
 * The Publish dialog: where the map goes (as a map of its own, or in an official map's place), what that does, its
 * errors (none allowed), what would break or change in the official map's place, and the published versions there.
 */
export async function openPublishDialog(dialog: HTMLDialogElement, host: PublishDialogHost): Promise<void> {
  const doc = host.doc();
  const own = doc.metadata.id;
  const errors = validateMap(doc).filter((i) => i.severity === 'error');
  const listed = await hubPublishedMaps();
  const published = listed.get(own);
  const replaces = host.builtIn(own) || !!published;
  const inUse = await publishedMaps();
  // (An official map open as it is goes out as itself. By the name players see today.)
  const official = host.builtIn(own) ? [] : host.official().map((m) => ({ id: m.id, name: inUse.get(m.id)?.name ?? m.name }));
  /** The official map whose place it takes ('' while none is chosen); null: it goes out under its own ID. */
  let slot: string | null = null;
  let checking = new AbortController();
  const target = () => slot ?? own;

  const asOwn = el('input', { type: 'radio', name: 'ed-publish-where', id: 'ed-publish-own' });
  const inPlace = el('input', { type: 'radio', name: 'ed-publish-where', id: 'ed-publish-in-place' });
  const pick = el('select', { id: 'ed-publish-slot' }, new Option('Choose a map…', ''), ...official.map((m) => new Option(`${m.name} (${m.id})`, m.id)));
  pick.setAttribute('aria-label', 'Official map');
  const where = el(
    'fieldset',
    { className: 'ed-publish-where', hidden: !official.length },
    el('legend', { textContent: 'Publish it' }),
    el('label', {}, asOwn, published ? ` As the new version of ${published.name} (${own})` : ' As a new map'),
    el('label', {}, inPlace, ' In the place of an official map: ', pick),
  );
  const what = el('p');
  const newer = el('p', { className: 'ed-publish-newer', textContent: "The game's version is newer than your last publish, so the game uses it, not the published one, until you publish again." });
  const findings = el('div', { className: 'ed-publish-check' });
  const agreed = el('input', { type: 'checkbox', id: 'ed-publish-agreed' });
  const anyway = el('label', { className: 'ed-dialog-check' }, agreed, 'Publish it anyway');
  const status = el('p', { className: 'ed-publish-status' });
  const go = el('button', { className: 'primary' });
  const versions = el('div', { className: 'ed-publish-versions' });
  const close = el('button', { textContent: 'Close' });
  close.addEventListener('click', () => dialog.close());
  dialog.replaceChildren(
    el('h2', { textContent: `Publish ${doc.metadata.name}` }),
    where,
    what,
    newer,
    ...(errors.length ? [el('p', { className: 'ed-publish-errors', textContent: `Fix ${errors.length} error${errors.length > 1 ? 's' : ''} first: ${errors.slice(0, 3).map((e) => e.message).join('; ')}` })] : []),
    findings,
    anyway,
    status,
    el('div', { className: 'ed-dialog-actions' }, go, close),
    versions,
  );

  const nameOf = (id: string): string => official.find((m) => m.id === id)!.name;
  /** Where it goes, chosen: what that does, and, for an official map's place, the check before it can go. */
  const choose = (to: string | null): void => {
    slot = to;
    checking.abort();
    const { signal } = (checking = new AbortController());
    asOwn.checked = to === null;
    inPlace.checked = to !== null;
    status.textContent = '';
    agreed.checked = false;
    anyway.hidden = true;
    newer.hidden = true;
    findings.replaceChildren();
    go.disabled = errors.length > 0 || to !== null;
    go.textContent = to ? `Publish in the place of ${nameOf(to)}` : to === '' ? 'Publish in its place' : replaces ? 'Publish the new version' : 'Publish as a new map';
    what.textContent =
      to === ''
        ? 'Choose the official map it takes the place of.'
        : to
          ? `${doc.metadata.name} takes the place of the official ${nameOf(to)} (${to}) for everyone: the map list, Story, new matches, MapMaker and Host Services. It goes out under that map's ID, so favourites, Story progress and unlocks stay with it. Matches already running finish on the version they started with. Your own map stays as it is (${own}). "Go back to the built-in version", below once it is published, undoes it.${published ? ` Players also have it as a map of its own, from an earlier publish: "Take this map down" is under the first choice above.` : ''}`
          : replaces
            ? `This replaces the official ${published?.name ?? doc.metadata.name} (${own}) for everyone: the map list, new matches, MapMaker and Host Services. Matches already running finish on the version they started with. Every earlier version is kept below.`
            : `This adds ${doc.metadata.name} (${own}) as a new official map for everyone. You can take it down again.`;
    // The game's own version is newer than the published one (changed in the repository since): the game uses it.
    void builtInNewerThanPublished(target()).then((is) => !signal.aborted && (newer.hidden = !is));
    void fillVersions();
    if (!to) return;
    findings.replaceChildren(el('p', { textContent: 'Checking it against the official map…' }));
    host
      .check(to, doc, signal)
      .catch((e: Error): ValidationIssue[] => [{ severity: 'error', code: 'slot.unchecked', message: `The check did not finish: ${e.message}` }])
      .then((found) => {
        if (signal.aborted) return;
        findings.replaceChildren(
          el('p', { textContent: found.length ? 'Against the official map as it is built into the game:' : 'Checked against the official map: nothing breaks, and nothing else changes.' }),
          ...FINDINGS.flatMap(([severity, title]) => {
            const list = found.filter((i) => i.severity === severity);
            return list.length ? [el('h3', { textContent: title }), el('ul', { className: severity }, ...list.map((i) => el('li', { textContent: i.message })))] : [];
          }),
        );
        // What it would break is the owner's call; the map's own errors aren't (the hub takes no map with one).
        const broken = found.some((i) => i.severity === 'error');
        anyway.hidden = !broken || errors.length > 0;
        go.disabled = errors.length > 0 || broken;
      });
  };
  asOwn.addEventListener('change', () => choose(null));
  inPlace.addEventListener('change', () => choose(pick.value));
  pick.addEventListener('change', () => choose(pick.value));
  agreed.addEventListener('change', () => (go.disabled = !agreed.checked));
  dialog.addEventListener('close', () => checking.abort(), { once: true });

  go.addEventListener('click', () => {
    const to = slot;
    const place = to ? ` in the place of ${nameOf(to)}` : '';
    if (to) keepSlot(own, to);
    where.disabled = go.disabled = true;
    status.textContent = 'Publishing…';
    const sent = to
      ? publishInPlace(host.doc(), to)
      : publishMap(host.doc()).then((e) => {
          // Keep the identity Publish stamped (as after an export), so the next publish or export continues it.
          if (e.stamped.metadata.release) host.doc().metadata.release = e.stamped.metadata.release;
          return e;
        });
    sent
      .then(
        (e) => {
          status.textContent = `Published ${e.name}${place}.`;
          host.toast(`Published ${e.name}${place} for everyone`);
        },
        (err: Error) => {
          tell(failed('Not published', err), true);
          go.disabled = false;
        },
      )
      .finally(() => {
        where.disabled = false;
        void fillVersions();
      });
  });
  /** In the dialog's own line, in the place of what it said last, and as a toast (which shows behind the dialog). */
  const tell = (text: string, error?: boolean): void => {
    status.textContent = `${text}.`;
    host.toast(text, error);
  };
  /** Why something wasn't done, in the hub's words. The browser's own error is no answer: it may be done all the same, and the list below, asked for again, tells. */
  const failed = (what: string, e: Error): string => (e.name === 'Error' ? `${what}: ${e.message}` : `No answer from the hub (${e.message}). See below what it has, or press again: nothing goes out twice`);
  const fillVersions = async (): Promise<void> => {
    const id = target();
    const builtIn = host.builtIn(id);
    if (!id || (!builtIn && !listed.has(id) && !(await hubPublishedMaps()).has(id))) return void versions.replaceChildren();
    let list: PublishedVersion[] = [];
    try {
      list = await mapVersions(id);
    } catch (e) {
      return void (id === target() && versions.replaceChildren(el('p', { textContent: `Versions: ${(e as Error).message}` })));
    }
    // (Another map was chosen while the hub answered.)
    if (id !== target()) return;
    // (The same map sent again is no other version to go back to.)
    const each = [...list].reverse().filter((v, i, newer) => v.hash !== newer[i - 1]?.hash);
    const rows = each.map((v) => {
      const li = el('li', {}, el('span', { textContent: `${new Date(v.at).toLocaleString()} · ${v.name}${v.current ? ' (published now)' : ''}` }));
      if (!v.current) {
        const restore = el('button', { textContent: 'Restore' });
        restore.addEventListener('click', () => {
          if (!confirm(`Publish the ${new Date(v.at).toLocaleString()} version of ${v.name} again, for everyone?`)) return;
          void restoreVersion(id, v.at)
            .then(
              () => tell(`Restored the ${new Date(v.at).toLocaleString()} version`),
              (e: Error) => tell(failed("Couldn't restore", e), true),
            )
            .then(fillVersions);
        });
        li.append(restore);
      }
      return li;
    });
    const down = el('button', { textContent: builtIn ? 'Go back to the built-in version' : 'Take this map down' });
    down.addEventListener('click', () => {
      const what = builtIn ? `Stop using the published ${id}? Everyone gets the version built into the site again (the published versions are kept).` : `Take ${id} down? It leaves the map list (its versions are kept).`;
      if (!confirm(what)) return;
      void takeDown(id)
        .then(
          () => tell(builtIn ? 'Back to the built-in version' : 'Taken down'),
          (e: Error) => tell(failed("Couldn't", e), true),
        )
        .then(fillVersions);
    });
    const now = list.some((v) => v.current);
    versions.replaceChildren(el('h3', { textContent: 'Published versions' }), rows.length ? el('ul', {}, ...rows) : el('p', { textContent: 'None yet.' }), ...(now ? [down] : []));
  };

  // The place it was last sent to, already chosen; an official map it was made from, one step away.
  const last = keptSlots()[own];
  const known = [last, doc.metadata.parentId].find((id) => official.some((m) => m.id === id));
  if (known) pick.value = known;
  choose(known && known === last ? known : null);
  dialog.showModal();
}
