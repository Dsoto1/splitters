import { vi } from 'vitest';

/**
 * A small in-memory IndexedDB and localStorage for the local library's tests (localMaps.ts): the calls it makes, a
 * database version with its upgrade, and writes that can be made to fail (a full disk).
 */
export function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

/**
 * `failWrites`: every write transaction aborts (a full disk). `gate(names, mode)`: a promise the transaction waits for
 * before it runs (a test holds it open, as another tab's long transaction would). `abortIf(names, mode)`: that write
 * transaction aborts and writes nothing (asked as it is made). As in a browser, a transaction waits for the earlier ones
 * that share a store with it when either writes, so holding one holds those after it.
 */
export function memoryIndexedDb(opts: { failWrites?: boolean; gate?: (names: string[], mode: string) => Promise<unknown> | undefined; abortIf?: (names: string[], mode: string) => boolean } = {}) {
  const stores = new Map<string, Map<string, unknown>>();
  const keys = new Map<string, string>();
  let version = 0;
  const request = <T>(start: Promise<unknown>, result: () => T) => {
    const r: { result?: T; onsuccess?: () => void } = {};
    void start.then(() =>
      queueMicrotask(() => {
        r.result = result();
        r.onsuccess?.();
      }),
    );
    return r;
  };
  /** Transactions not finished yet: a later one sharing a store (either writing) waits for them. */
  const active = new Set<{ names: string[]; mode: string; done: Promise<void> }>();
  const writes = { count: 0 };
  const db = {
    objectStoreNames: { contains: (n: string) => stores.has(n) },
    createObjectStore: (name: string, o: { keyPath: string }) => {
      stores.set(name, new Map());
      keys.set(name, o.keyPath);
    },
    transaction: (names: string[], mode: string) => {
      for (const n of names) if (!stores.has(n)) throw new Error(`NotFoundError: ${n}`);
      // (abortIf: a write refused, or a read that fails (mode 'readonly'): the transaction aborts with an error.)
      const aborting = (mode === 'readwrite' && !!opts.failWrites) || !!opts.abortIf?.(names, mode);
      const before = [...active].filter((a) => (a.mode === 'readwrite' || mode === 'readwrite') && a.names.some((n) => names.includes(n))).map((a) => a.done);
      const start = Promise.all([...before, opts.gate?.(names, mode)]);
      let finish!: () => void;
      const entry = { names, mode, done: new Promise<void>((r) => (finish = r)) };
      active.add(entry);
      let aborted = false;
      /** What this transaction changed, to put back if it aborts. */
      const changed: [string, string, unknown][] = [];
      const log = (n: string, k: string) => void changed.push([n, k, stores.get(n)!.has(k) ? stores.get(n)!.get(k) : undefined]);
      const undo = () => {
        for (const [n, k, v] of changed.reverse()) v === undefined ? stores.get(n)!.delete(k) : stores.get(n)!.set(k, v);
        changed.length = 0;
      };
      const t: { oncomplete?: () => void; onerror?: () => void; onabort?: () => void; error: Error | null; abort: () => void; objectStore: (n: string) => unknown } = {
        error: null,
        // (Aborted by its own code: what it had written is undone; it writes nothing more.)
        abort: () => void ((aborted = true), undo()),
        objectStore: (n: string) => {
          if (!names.includes(n)) throw new Error(`NotFoundError: ${n} not in this transaction`);
          const s = stores.get(n)!;
          const key = keys.get(n)!;
          const writing = () => mode === 'readwrite' && !aborting && !aborted;
          return {
            get: (k: string) => request(start, () => structuredClone(s.get(k))),
            getAll: () => request(start, () => [...s.values()].map((v) => structuredClone(v))),
            put: (v: Record<string, string>) => request(start, () => (writing() ? (log(n, v[key]!), writes.count++, s.set(v[key]!, structuredClone(v))) : undefined)),
            delete: (k: string) => request(start, () => (writing() ? (log(n, k), s.delete(k)) : undefined)),
          };
        },
      };
      void start.then(() =>
        setTimeout(() => {
          active.delete(entry);
          finish();
          if (aborting || aborted) {
            t.error = new Error(opts.failWrites ? 'QuotaExceededError' : 'AbortError');
            t.onabort?.();
          } else t.oncomplete?.();
        }, 0),
      );
      return t;
    },
  };
  return {
    stores,
    writes,
    /** The database's version now (0 before it is first opened). */
    version: () => version,
    /** A database as an older build left it: version 1, the library's two stores. */
    asVersion1() {
      version = 1;
      db.createObjectStore('meta', { keyPath: 'id' });
      db.createObjectStore('files', { keyPath: 'id' });
    },
    open: (_name: string, v = 1) => {
      const req: { result?: typeof db; onupgradeneeded?: () => void; onsuccess?: () => void } = {};
      setTimeout(() => {
        req.result = db;
        if (v > version) {
          version = v;
          req.onupgradeneeded?.();
        }
        req.onsuccess?.();
      }, 0);
      return req;
    },
  };
}

/** A fresh browser: localStorage, no navigator extras, the given IndexedDB (undefined: none). */
export function freshBrowser(idb: ReturnType<typeof memoryIndexedDb> | undefined): void {
  vi.resetModules();
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('navigator', {});
  vi.stubGlobal('indexedDB', idb);
}
