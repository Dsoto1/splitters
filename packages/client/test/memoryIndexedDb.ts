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

export function memoryIndexedDb(opts: { failWrites?: boolean } = {}) {
  const stores = new Map<string, Map<string, unknown>>();
  const keys = new Map<string, string>();
  let version = 0;
  const request = <T>(result: () => T) => {
    const r: { result?: T; onsuccess?: () => void } = {};
    queueMicrotask(() => {
      r.result = result();
      r.onsuccess?.();
    });
    return r;
  };
  const writes = { count: 0 };
  const db = {
    objectStoreNames: { contains: (n: string) => stores.has(n) },
    createObjectStore: (name: string, o: { keyPath: string }) => {
      stores.set(name, new Map());
      keys.set(name, o.keyPath);
    },
    transaction: (names: string[], mode: string) => {
      for (const n of names) if (!stores.has(n)) throw new Error(`NotFoundError: ${n}`);
      const t: { oncomplete?: () => void; onerror?: () => void; onabort?: () => void; error: Error | null; objectStore: (n: string) => unknown } = {
        error: null,
        objectStore: (n: string) => {
          if (!names.includes(n)) throw new Error(`NotFoundError: ${n} not in this transaction`);
          const s = stores.get(n)!;
          const key = keys.get(n)!;
          const writing = mode === 'readwrite' && !opts.failWrites;
          return {
            get: (k: string) => request(() => structuredClone(s.get(k))),
            getAll: () => request(() => [...s.values()].map((v) => structuredClone(v))),
            put: (v: Record<string, string>) => request(() => (writing ? (writes.count++, s.set(v[key]!, structuredClone(v))) : undefined)),
            delete: (k: string) => request(() => (writing ? s.delete(k) : undefined)),
          };
        },
      };
      setTimeout(() => {
        if (mode === 'readwrite' && opts.failWrites) {
          t.error = new Error('QuotaExceededError');
          t.onabort?.();
        } else t.oncomplete?.();
      }, 0);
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
