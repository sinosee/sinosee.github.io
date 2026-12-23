(function (global) {
  const DB_NAME = "thailand-trip-ledger";
  const DB_VERSION = 1;
  const DEFAULT_SETTINGS = {
    id: "main",
    rate: 4.32,
    budgetHKD: 0,
  };

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("expenses")) {
          const store = db.createObjectStore("expenses", { keyPath: "id" });
          store.createIndex("datetime", "datetime");
        }
        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function txDone(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("transaction aborted"));
    });
  }

  function reqToPromise(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function withStore(storeName, mode, fn) {
    const db = await openDb();
    try {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const result = await fn(store, tx);
      await txDone(tx);
      return result;
    } finally {
      db.close();
    }
  }

  async function getSettings() {
    const saved = await withStore("settings", "readonly", (store) => reqToPromise(store.get("main")));
    return { ...DEFAULT_SETTINGS, ...(saved || {}) };
  }

  async function saveSettings(partial) {
    const current = await getSettings();
    const next = { ...current, ...partial, id: "main" };
    await withStore("settings", "readwrite", (store) => reqToPromise(store.put(next)));
    return next;
  }

  async function listExpenses() {
    const rows = await withStore("expenses", "readonly", (store) => reqToPromise(store.getAll()));
    return (rows || []).sort((a, b) => String(b.datetime).localeCompare(String(a.datetime)));
  }

  async function getExpense(id) {
    return withStore("expenses", "readonly", (store) => reqToPromise(store.get(id)));
  }

  async function saveExpense(expense) {
    await withStore("expenses", "readwrite", (store) => reqToPromise(store.put(expense)));
    return expense;
  }

  async function deleteExpense(id) {
    await withStore("expenses", "readwrite", (store) => reqToPromise(store.delete(id)));
  }

  async function replaceAll(expenses, settings) {
    const db = await openDb();
    try {
      const tx = db.transaction(["expenses", "settings"], "readwrite");
      const expenseStore = tx.objectStore("expenses");
      const settingsStore = tx.objectStore("settings");
      expenseStore.clear();
      (expenses || []).forEach((row) => expenseStore.put(row));
      settingsStore.put({ ...DEFAULT_SETTINGS, ...(settings || {}), id: "main" });
      await txDone(tx);
    } finally {
      db.close();
    }
  }

  global.TripDB = {
    DEFAULT_SETTINGS,
    getSettings,
    saveSettings,
    listExpenses,
    getExpense,
    saveExpense,
    deleteExpense,
    replaceAll,
  };
})(window);
