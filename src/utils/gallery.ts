// gallery.ts
// "My strips": finished strips are kept in the visitor's own browser (IndexedDB), never uploaded.
// Every function fails quietly (private windows, blocked storage, full disk) so saving the
// PNG to the device always still works.

export interface StripRecord {
  id: string;
  created: number; // Date.now()
  blob: Blob;
}

const DB_NAME = "photobooth";
const STORE = "strips";
const MAX_STRIPS = 40; // oldest ones are dropped beyond this, so storage cannot grow forever

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("no IndexedDB"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** runs one request inside a transaction and resolves when the transaction has committed */
async function run<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | undefined> {
  const db = await openDb();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req ? (req.result as T) : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** newest first */
export async function listStrips(): Promise<StripRecord[]> {
  try {
    const all = ((await run<StripRecord[]>("readonly", (s) => s.getAll())) ?? []) as StripRecord[];
    return all.sort((a, b) => b.created - a.created);
  } catch {
    return [];
  }
}

export async function countStrips(): Promise<number> {
  try {
    return (await run<number>("readonly", (s) => s.count())) ?? 0;
  } catch {
    return 0;
  }
}

/** returns true when the strip was stored */
export async function saveStrip(blob: Blob): Promise<boolean> {
  try {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await run("readwrite", (s) => {
      s.put({ id, created: Date.now(), blob } satisfies StripRecord);
    });

    // keep only the newest MAX_STRIPS
    const all = await listStrips();
    const extra = all.slice(MAX_STRIPS);
    if (extra.length) {
      await run("readwrite", (s) => {
        extra.forEach((r) => s.delete(r.id));
      });
    }
    return true;
  } catch {
    return false;
  }
}

export async function deleteStrip(id: string): Promise<void> {
  try {
    await run("readwrite", (s) => {
      s.delete(id);
    });
  } catch {
    /* nothing to do */
  }
}

export async function clearStrips(): Promise<void> {
  try {
    await run("readwrite", (s) => {
      s.clear();
    });
  } catch {
    /* nothing to do */
  }
}
