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

async function run(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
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
  async clearAll() {
    for (const s of STORES) await run(s, 'readwrite', st => st.clear());
  },
};
