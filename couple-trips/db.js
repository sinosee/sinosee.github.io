(function (global) {
  const DB_NAME = "couple-trips-db";
  const DB_VERSION = 1;
  const DEFAULT_SETTINGS = {
    id: "main",
    passenger1: "Sze Ching",
    passenger2: "King Hang",
    mascot: "all",
    sortMode: "oldest",
    seeded: false,
  };

  const SEED_TRIPS = [
    {
      id: "trip_taipei_2023",
      cityZh: "台北",
      cityEn: "Taipei",
      startDate: "2023-07-28",
      endDate: "2023-08-05",
      origin: "HKG",
      dest: "TPE",
      airline: "長榮航空 EVA Air",
      outboundFlight: "BR892",
      returnFlight: "BR871",
      extraFlights: "",
      stampKind: "boba",
      stampLabel: "珍珠奶茶",
      color: "blush",
      sortOrder: 0,
    },
    {
      id: "trip_tokyo_2024",
      cityZh: "東京",
      cityEn: "Tokyo",
      startDate: "2024-07-25",
      endDate: "2024-08-01",
      origin: "HKG",
      dest: "NRT",
      airline: "香港快運 HK Express",
      outboundFlight: "UO848",
      returnFlight: "UO647",
      extraFlights: "",
      stampKind: "sakura",
      stampLabel: "東京櫻花",
      color: "sakura",
      sortOrder: 1,
    },
    {
      id: "trip_melbourne_2026",
      cityZh: "墨爾本",
      cityEn: "Melbourne",
      startDate: "2026-07-30",
      endDate: "2026-08-11",
      origin: "HKG",
      dest: "MEL",
      airline: "國泰航空 Cathay Pacific",
      outboundFlight: "CX105",
      returnFlight: "CX178",
      extraFlights: "內陸航班 JQ707 · 2026-08-05",
      stampKind: "koala",
      stampLabel: "墨爾本樹熊",
      color: "peach",
      sortOrder: 2,
    },
  ];

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("trips")) {
          const store = db.createObjectStore("trips", { keyPath: "id" });
          store.createIndex("startDate", "startDate");
          store.createIndex("sortOrder", "sortOrder");
        }
        if (!db.objectStoreNames.contains("photos")) {
          const store = db.createObjectStore("photos", { keyPath: "id" });
          store.createIndex("tripId", "tripId");
          store.createIndex("kind", "kind");
        }
        if (!db.objectStoreNames.contains("highlights")) {
          const store = db.createObjectStore("highlights", { keyPath: "id" });
          store.createIndex("tripId", "tripId");
        }
        if (!db.objectStoreNames.contains("reflections")) {
          db.createObjectStore("reflections", { keyPath: "tripId" });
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

  async function withStores(storeNames, mode, fn) {
    const db = await openDb();
    try {
      const tx = db.transaction(storeNames, mode);
      const stores = {};
      storeNames.forEach((name) => {
        stores[name] = tx.objectStore(name);
      });
      const result = await fn(stores, tx);
      await txDone(tx);
      return result;
    } finally {
      db.close();
    }
  }

  async function getSettings() {
    const saved = await withStores(["settings"], "readonly", (stores) => reqToPromise(stores.settings.get("main")));
    return { ...DEFAULT_SETTINGS, ...(saved || {}) };
  }

  async function saveSettings(partial) {
    const current = await getSettings();
    const next = { ...current, ...partial, id: "main" };
    await withStores(["settings"], "readwrite", (stores) => reqToPromise(stores.settings.put(next)));
    return next;
  }

  async function listTrips() {
    const rows = await withStores(["trips"], "readonly", (stores) => reqToPromise(stores.trips.getAll()));
    return rows || [];
  }

  async function getTrip(id) {
    return withStores(["trips"], "readonly", (stores) => reqToPromise(stores.trips.get(id)));
  }

  async function saveTrip(trip) {
    await withStores(["trips"], "readwrite", (stores) => reqToPromise(stores.trips.put(trip)));
    return trip;
  }

  async function deleteTrip(id) {
    await withStores(["trips", "photos", "highlights", "reflections"], "readwrite", async (stores) => {
      stores.trips.delete(id);
      const photos = await reqToPromise(stores.photos.index("tripId").getAll(id));
      (photos || []).forEach((photo) => stores.photos.delete(photo.id));
      const highlights = await reqToPromise(stores.highlights.index("tripId").getAll(id));
      (highlights || []).forEach((row) => stores.highlights.delete(row.id));
      stores.reflections.delete(id);
    });
  }

  async function listPhotos(tripId, kind) {
    const rows = await withStores(["photos"], "readonly", (stores) =>
      reqToPromise(tripId ? stores.photos.index("tripId").getAll(tripId) : stores.photos.getAll())
    );
    return (rows || [])
      .filter((row) => !kind || row.kind === kind)
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  }

  async function getPhoto(id) {
    return withStores(["photos"], "readonly", (stores) => reqToPromise(stores.photos.get(id)));
  }

  async function savePhoto(photo) {
    await withStores(["photos"], "readwrite", (stores) => reqToPromise(stores.photos.put(photo)));
    return photo;
  }

  async function deletePhoto(id) {
    await withStores(["photos"], "readwrite", (stores) => reqToPromise(stores.photos.delete(id)));
  }

  async function listHighlights(tripId) {
    const rows = await withStores(["highlights"], "readonly", (stores) =>
      reqToPromise(tripId ? stores.highlights.index("tripId").getAll(tripId) : stores.highlights.getAll())
    );
    return (rows || []).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  }

  async function saveHighlight(row) {
    await withStores(["highlights"], "readwrite", (stores) => reqToPromise(stores.highlights.put(row)));
    return row;
  }

  async function deleteHighlight(id) {
    await withStores(["highlights"], "readwrite", (stores) => reqToPromise(stores.highlights.delete(id)));
  }

  async function getReflection(tripId) {
    const saved = await withStores(["reflections"], "readonly", (stores) => reqToPromise(stores.reflections.get(tripId)));
    return (
      saved || {
        tripId,
        funny: "",
        food: "",
        nextTime: "",
        message: "",
        happiness: 0,
      }
    );
  }

  async function saveReflection(row) {
    await withStores(["reflections"], "readwrite", (stores) => reqToPromise(stores.reflections.put(row)));
    return row;
  }

  async function ensureSeed() {
    const settings = await getSettings();
    const trips = await listTrips();
    if (settings.seeded || trips.length) {
      if (!settings.seeded) await saveSettings({ seeded: true });
      return;
    }
    const now = new Date().toISOString();
    await withStores(["trips", "settings"], "readwrite", (stores) => {
      SEED_TRIPS.forEach((trip) => {
        stores.trips.put({ ...trip, createdAt: now, updatedAt: now });
      });
      stores.settings.put({ ...DEFAULT_SETTINGS, seeded: true });
    });
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  async function dataUrlToBlob(dataUrl) {
    const res = await fetch(dataUrl);
    return res.blob();
  }

  async function exportBackup() {
    const [settings, trips, photos, highlights, reflections] = await Promise.all([
      getSettings(),
      listTrips(),
      listPhotos(),
      listHighlights(),
      withStores(["reflections"], "readonly", (stores) => reqToPromise(stores.reflections.getAll())),
    ]);
    const packedPhotos = [];
    for (const photo of photos) {
      const blob = photo.blob;
      packedPhotos.push({
        ...photo,
        blob: undefined,
        dataUrl: blob ? await blobToDataUrl(blob) : "",
      });
    }
    return {
      app: "couple-trips",
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      trips,
      highlights,
      reflections: reflections || [],
      photos: packedPhotos,
    };
  }

  async function importBackup(payload) {
    if (!payload || payload.app !== "couple-trips" || !Array.isArray(payload.trips)) {
      throw new Error("備份格式不正確");
    }
    const photos = [];
    for (const photo of payload.photos || []) {
      const blob = photo.dataUrl ? await dataUrlToBlob(photo.dataUrl) : photo.blob;
      photos.push({
        id: photo.id,
        tripId: photo.tripId,
        kind: photo.kind || "polaroid",
        blob,
        mime: photo.mime || "image/jpeg",
        width: photo.width || 0,
        height: photo.height || 0,
        dayTag: photo.dayTag || "",
        location: photo.location || "",
        caption: photo.caption || "",
        title: photo.title || "",
        createdAt: photo.createdAt || new Date().toISOString(),
      });
    }
    await withStores(["settings", "trips", "photos", "highlights", "reflections"], "readwrite", (stores) => {
      stores.settings.clear();
      stores.trips.clear();
      stores.photos.clear();
      stores.highlights.clear();
      stores.reflections.clear();
      stores.settings.put({ ...DEFAULT_SETTINGS, ...(payload.settings || {}), id: "main", seeded: true });
      (payload.trips || []).forEach((trip) => stores.trips.put(trip));
      photos.forEach((photo) => stores.photos.put(photo));
      (payload.highlights || []).forEach((row) => stores.highlights.put(row));
      (payload.reflections || []).forEach((row) => stores.reflections.put(row));
    });
  }

  global.CoupleDB = {
    DB_NAME,
    DEFAULT_SETTINGS,
    SEED_TRIPS,
    getSettings,
    saveSettings,
    listTrips,
    getTrip,
    saveTrip,
    deleteTrip,
    listPhotos,
    getPhoto,
    savePhoto,
    deletePhoto,
    listHighlights,
    saveHighlight,
    deleteHighlight,
    getReflection,
    saveReflection,
    ensureSeed,
    exportBackup,
    importBackup,
  };
})(window);
