// Minimalni IndexedDB za testove: transakcija radi na kopiji i upisuje je tek na kraju.
// fail(store, value) -> 'throw' (sinkrona greška kao kod krivog ključa), 'error' (greška upisa), 'abort' (npr. puna memorija).
export function fakeIndexedDB() {
  const data = new Map();
  const fake = { data, fail: () => null };

  const makeDb = () => ({
    objectStoreNames: { contains: n => data.has(n) },
    createObjectStore(name) { data.set(name, new Map()); return { createIndex() {} }; },
    transaction(names, mode) {
      names = [].concat(names);
      const staged = new Map(names.map(n => [n, new Map(data.get(n))]));
      let done = false;
      const tx = {
        error: null,
        abort() {
          if (done) return;
          done = true;
          tx.error ??= new Error('AbortError');
          queueMicrotask(() => tx.onabort?.());
        },
        objectStore(name) {
          const s = staged.get(name);
          const req = result => {
            const r = { result };
            return r;
          };
          return {
            getAll: () => req([...s.values()]),
            get: id => req(s.get(id)),
            clear: () => { s.clear(); return req(undefined); },
            delete: id => { s.delete(id); return req(undefined); },
            index: () => ({ getAll: () => req([...s.values()]) }),
            put(v) {
              if (mode !== 'readwrite') throw new Error('ReadOnlyError');
              const f = fake.fail(name, v);
              if (f === 'throw' || v?.id == null) throw new Error('DataError');
              if (f === 'error') {
                queueMicrotask(() => { if (done) return; tx.error = new Error('ConstraintError'); tx.onerror?.(); tx.abort(); });
              } else if (f === 'abort') {
                queueMicrotask(() => { tx.error = new Error('QuotaExceededError'); tx.abort(); });
              }
              s.set(v.id, structuredClone(v));
              return req(v.id);
            },
          };
        },
      };
      setTimeout(() => {
        if (done) return;
        done = true;
        for (const [n, s] of staged) data.set(n, s);
        tx.oncomplete?.();
      }, 0);
      return tx;
    },
  });

  fake.open = () => {
    const req = {};
    setTimeout(() => {
      req.result = makeDb();
      if (!data.size) req.onupgradeneeded?.();
      req.onsuccess?.();
    }, 0);
    return req;
  };
  return fake;
}
