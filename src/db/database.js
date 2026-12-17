/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - BULLETPROOF DATABASE LAYER (database.js)
   Windows System Disk Storage (%APPDATA%/crm_database.json) + Self-Healing IndexedDB
   with automatic LocalStorage fallback & multi-launch synchronization
   ========================================================================== */

const DB_NAME = 'KarajgikarJewellersCRM';
const DB_VERSION = 3;
const STORES = ['customers', 'purchases', 'followUps', 'festivals', 'campaigns', 'messages', 'settings'];

let dbInstance = null;
const memoryStores = {};
STORES.forEach(s => { memoryStores[s] = new Map(); });
let hydrationPromise = null;

function getStorageOrigin() {
  if (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin.startsWith('http')) {
    return window.location.origin;
  }
  return 'http://127.0.0.1:5173';
}

function getKeyField(storeName) {
  return storeName === 'settings' ? 'key' : 'id';
}

export function getDB() {
  return new Promise((resolve) => {
    if (dbInstance) {
      return resolve(dbInstance);
    }

    if (typeof indexedDB === 'undefined') {
      console.warn('IndexedDB not supported, using System Disk / LocalStorage.');
      return resolve(null);
    }

    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        const schema = [
          { name: 'customers', indexes: ['name', 'mobile', 'dateOfBirth', 'anniversaryDate', 'category', 'createdAt'] },
          { name: 'purchases', indexes: ['customerId', 'purchaseDate', 'category'] },
          { name: 'followUps', indexes: ['customerId', 'followUpDate', 'status'] },
          { name: 'festivals', indexes: ['name', 'date'] },
          { name: 'campaigns', indexes: ['status', 'createdAt'] },
          { name: 'messages', indexes: ['customerId', 'status', 'scheduledAt'] },
          { name: 'settings', keyPath: 'key' }
        ];

        schema.forEach(s => {
          if (!db.objectStoreNames.contains(s.name)) {
            const store = db.createObjectStore(s.name, { keyPath: s.keyPath || 'id' });
            if (s.indexes) {
              s.indexes.forEach(idx => store.createIndex(idx, idx, { unique: false }));
            }
          }
        });
      };

      request.onsuccess = (event) => {
        const db = event.target.result;
        const hasAllStores = STORES.every(s => db.objectStoreNames.contains(s));
        if (!hasAllStores) {
          console.warn('IndexedDB missing object stores, falling back safely to System Disk Storage.');
          try { db.close(); } catch (e) { }
          return resolve(null);
        }
        dbInstance = db;
        resolve(dbInstance);
      };

      request.onerror = (event) => {
        console.warn('IndexedDB open warning:', event?.target?.error);
        resolve(null);
      };

      request.onblocked = () => {
        console.warn('IndexedDB blocked, using System Disk Storage.');
        resolve(null);
      };
    } catch (e) {
      console.warn('Failed to initialize IndexedDB:', e);
      resolve(null);
    }
  });
}

function getLS(storeName) {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`crm_${storeName}`);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function setLS(storeName, data) {
  if (typeof localStorage === 'undefined') return;
  try {
    if (storeName === 'customers' && Array.isArray(data)) {
      const stripped = data.map(c => {
        if (c.photoUrl && c.photoUrl.startsWith('data:')) {
          const { photoUrl, ...rest } = c;
          return { ...rest, photoUrl: '' };
        }
        return c;
      });
      localStorage.setItem(`crm_${storeName}`, JSON.stringify(stripped));
      return;
    }
    localStorage.setItem(`crm_${storeName}`, JSON.stringify(data));
  } catch (e) {
    // ignore quota limits (System Disk & IndexedDB handle full storage)
  }
}

async function fetchServerSnapshot() {
  if (typeof fetch === 'undefined') return null;
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${getStorageOrigin()}/api/storage/snapshot`, { signal: controller.signal });
    clearTimeout(tid);
    if (res.ok) {
      const data = await res.json();
      if (data && data.success && data.stores) {
        return data.stores;
      }
    }
  } catch (e) {
    // offline/fallback
  }
  return null;
}

async function postServerStorage(endpoint, payload) {
  if (typeof fetch === 'undefined') return false;
  try {
    const res = await fetch(`${getStorageOrigin()}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return res.ok;
  } catch (e) {
    return false;
  }
}

async function readAllFromIDB(db, storeName) {
  if (!db || !db.objectStoreNames.contains(storeName)) return [];
  return await new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    } catch (e) {
      resolve([]);
    }
  });
}

async function writeManyToIDB(db, storeName, records) {
  if (!db || !db.objectStoreNames.contains(storeName) || !records || records.length === 0) return false;
  const kf = getKeyField(storeName);
  return await new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      for (const item of records) {
        if (item && item[kf] !== undefined && item[kf] !== null && String(item[kf]) !== '') {
          store.put(item);
        }
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (e) {
      resolve(false);
    }
  });
}

/**
 * Single-flight hydration on first DB access: merges Windows System Disk (%APPDATA%/crm_database.json),
 * IndexedDB, and legacy LocalStorage so opening Portable, Setup, or Browser ALWAYS shows 100% of saved records immediately.
 */
export function ensureStorageHydrated() {
  if (hydrationPromise) return hydrationPromise;
  hydrationPromise = (async () => {
    const [diskStores, db] = await Promise.all([
      fetchServerSnapshot(),
      getDB()
    ]);

    const idbResults = await Promise.all(STORES.map(s => readAllFromIDB(db, s)));
    const browserOnlyToPush = {};
    let hasBrowserOnlyData = false;

    STORES.forEach((storeName, idx) => {
      const kf = getKeyField(storeName);
      const map = memoryStores[storeName];
      const lsList = getLS(storeName);
      const idbList = idbResults[idx] || [];
      const diskList = (diskStores && Array.isArray(diskStores[storeName])) ? diskStores[storeName] : [];

      const diskKeys = new Set();
      for (const item of diskList) {
        if (item && item[kf] !== undefined && item[kf] !== null) {
          diskKeys.add(String(item[kf]));
        }
      }

      // Layer 1: Legacy LocalStorage fallback data
      for (const item of lsList) {
        if (item && item[kf] !== undefined && item[kf] !== null && String(item[kf]) !== '') {
          const k = String(item[kf]);
          if (!map.has(k)) map.set(k, item);
          if (!diskKeys.has(k)) {
            if (!browserOnlyToPush[storeName]) browserOnlyToPush[storeName] = [];
            browserOnlyToPush[storeName].push(item);
            hasBrowserOnlyData = true;
          }
        }
      }

      // Layer 2: Browser IndexedDB data
      for (const item of idbList) {
        if (item && item[kf] !== undefined && item[kf] !== null && String(item[kf]) !== '') {
          const k = String(item[kf]);
          map.set(k, item);
          if (!diskKeys.has(k)) {
            if (!browserOnlyToPush[storeName]) browserOnlyToPush[storeName] = [];
            browserOnlyToPush[storeName].push(item);
            hasBrowserOnlyData = true;
          }
        }
      }

      // Layer 3: Authoritative Windows System Disk records (%APPDATA%/crm_database.json)
      for (const item of diskList) {
        if (item && item[kf] !== undefined && item[kf] !== null && String(item[kf]) !== '') {
          map.set(String(item[kf]), item);
        }
      }

      // Backfill repaired IndexedDB silently if disk had records missing from IDB
      if (db && diskList.length > 0 && idbList.length < map.size) {
        writeManyToIDB(db, storeName, Array.from(map.values())).catch(() => { });
      }
    });

    // Migrate any pre-existing LocalStorage/IndexedDB records onto System Disk so future boots start instantly
    if (hasBrowserOnlyData) {
      postServerStorage('/api/storage/hydrate', { stores: browserOnlyToPush }).catch(() => { });
    }
  })().catch((e) => {
    console.warn('Storage hydration warning:', e);
  });

  return hydrationPromise;
}

export async function putRecord(storeName, data) {
  if (!data) return null;
  await ensureStorageHydrated();
  const kf = getKeyField(storeName);
  const keyVal = data[kf];
  if (keyVal !== undefined && keyVal !== null && String(keyVal) !== '' && memoryStores[storeName]) {
    memoryStores[storeName].set(String(keyVal), data);
  }

  const db = await getDB();
  const [idbOk, diskOk] = await Promise.all([
    writeManyToIDB(db, storeName, [data]),
    postServerStorage('/api/storage/put', { store: storeName, record: data })
  ]);

  if ((!idbOk && !diskOk) || storeName === 'settings') {
    setLS(storeName, Array.from((memoryStores[storeName] || new Map()).values()));
  }

  return data;
}

export async function putManyRecords(storeName, records) {
  if (!Array.isArray(records) || records.length === 0) return [];
  await ensureStorageHydrated();
  const kf = getKeyField(storeName);
  const map = memoryStores[storeName];
  if (map) {
    for (const item of records) {
      if (item && item[kf] !== undefined && item[kf] !== null && String(item[kf]) !== '') {
        map.set(String(item[kf]), item);
      }
    }
  }

  const db = await getDB();
  const [idbOk, diskOk] = await Promise.all([
    writeManyToIDB(db, storeName, records),
    postServerStorage('/api/storage/put', { store: storeName, records })
  ]);

  if ((!idbOk && !diskOk) || storeName === 'settings') {
    setLS(storeName, Array.from((map || new Map()).values()));
  }

  return records;
}

export async function getRecord(storeName, key) {
  if (key === undefined || key === null) return null;
  await ensureStorageHydrated();
  const map = memoryStores[storeName];
  if (map && map.has(String(key))) {
    return map.get(String(key));
  }

  try {
    const db = await getDB();
    if (db && db.objectStoreNames.contains(storeName)) {
      const record = await new Promise((resolve) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
      if (record && map) {
        map.set(String(key), record);
        return record;
      }
    }
  } catch (e) { }

  const list = getLS(storeName);
  const kf = getKeyField(storeName);
  return list.find(item => String(item[kf]) === String(key)) || null;
}

export async function getAllRecords(storeName) {
  await ensureStorageHydrated();
  const map = memoryStores[storeName];
  return map ? Array.from(map.values()) : [];
}

export async function deleteRecord(storeName, key) {
  if (key === undefined || key === null) return;
  await ensureStorageHydrated();
  const map = memoryStores[storeName];
  if (map) {
    map.delete(String(key));
  }

  try {
    const db = await getDB();
    if (db && db.objectStoreNames.contains(storeName)) {
      await new Promise((resolve) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }
  } catch (e) { }

  await postServerStorage('/api/storage/delete', { store: storeName, key: String(key) });

  if (storeName === 'settings' || (typeof localStorage !== 'undefined' && localStorage.getItem(`crm_${storeName}`))) {
    setLS(storeName, map ? Array.from(map.values()) : []);
  }
}

export async function clearStore(storeName) {
  await ensureStorageHydrated();
  if (memoryStores[storeName]) {
    memoryStores[storeName].clear();
  }
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(`crm_${storeName}`);
  } catch (e) { }

  try {
    const db = await getDB();
    if (db && db.objectStoreNames.contains(storeName)) {
      await new Promise((resolve) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }
  } catch (e) { }

  await postServerStorage('/api/storage/clear', { store: storeName });
}

export async function getAllByIndex(storeName, indexName, value) {
  const all = await getAllRecords(storeName);
  return all.filter(item => item[indexName] === value);
}

export async function countRecords(storeName) {
  const all = await getAllRecords(storeName);
  return all.length;
}
