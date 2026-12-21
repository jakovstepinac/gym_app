const DB_NAME = 'gym';
const STORES = ['exercises', 'weights', 'workouts', 'photos'];
let dbPromise;

function open() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) {
        if (!db.objectStoreNames.contains(s)) {
          const store = db.createObjectStore(s, { keyPath: 'id' });
          if (s === 'weights') store.createIndex('exerciseId', 'exerciseId');
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

// Jedna transakcija; završava uspjehom ili greškom, nikad ne visi (onabort: npr. puna memorija).
async function run(stores, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const fail = () => reject(tx.error ?? new Error('Transakcija prekinuta'));
    tx.onerror = fail;
    tx.onabort = fail;
    let req;
    try {
      req = Array.isArray(stores) ? fn(tx) : fn(tx.objectStore(stores));
    } catch (e) {
      try { tx.abort(); } catch {}
      reject(e);
      return;
    }
    tx.oncomplete = () => resolve(req?.result);
  });
}

export const db = {
  getAll: store => run(store, 'readonly', s => s.getAll()),
  get: (store, id) => run(store, 'readonly', s => s.get(id)),
  put: (store, value) => run(store, 'readwrite', s => s.put(value)),
  delete: (store, id) => run(store, 'readwrite', s => s.delete(id)),
  getAllByIndex: (store, index, key) => run(store, 'readonly', s => s.index(index).getAll(key)),
  async deleteByIndex(store, index, key) {
    const rows = await this.getAllByIndex(store, index, key);
    await run(store, 'readwrite', s => { rows.forEach(r => s.delete(r.id)); });
  },
  /** Zamijeni sve podatke odjednom: ako bilo koji upis ne uspije, ostaju stari podaci. */
  replaceAll(data) {
    return run(STORES, 'readwrite', tx => {
      for (const s of STORES) {
        const st = tx.objectStore(s);
        st.clear();
        for (const x of data[s] ?? []) st.put(x);
      }
    });
  },
};
