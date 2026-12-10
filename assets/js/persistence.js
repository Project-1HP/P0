
/**
 * Community Modernization Grid
 * Persistence and Recovery Archive
 *
 * File: assets/js/persistence.js
 *
 * Responsibilities:
 *   - Capture engine snapshots through registered providers.
 *   - Persist archives using IndexedDB.
 *   - Fall back to localStorage when IndexedDB is unavailable.
 *   - Export and import portable JSON recovery packages.
 *   - Validate archive structure, version, and content fingerprint.
 *   - Maintain archive metadata and recovery history.
 *
 * Important:
 *   - This module archives state; it does not restore private engine internals.
 *   - The content fingerprint is non-cryptographic and is not authentication.
 *   - Browser storage may be cleared by the user, browser policy, or device failure.
 */

export const PERSISTENCE_VERSION = "1.0.0";

export const PERSISTENCE_ID = "CMG-PERSISTENCE";

export const PERSISTENCE_CONFIG = Object.freeze({
  databaseName: "CMG_ARCHIVE_DATABASE",
  databaseVersion: 1,

  archiveStore: "archives",
  metadataStore: "metadata",

  localStoragePrefix: "CMG_ARCHIVE_",
  localStorageIndexKey: "CMG_ARCHIVE_INDEX",

  maximumArchives: 50,
  maximumArchiveBytes: 20 * 1024 * 1024,

  defaultArchiveName: "CMG-Recovery-Archive",
  schemaVersion: 1,

  automaticCapture: false,
  automaticRestore: false
});

/* -------------------------------------------------------------------------- */
/* 00 — INTERNAL STATE                                                        */
/* -------------------------------------------------------------------------- */

const persistenceState = {
  initialized: false,
  database: null,
  storageMode: "uninitialized",
  providers: new Map(),
  history: [],
  lastError: null,
  lastArchiveId: null
};

const ARCHIVE_FORMAT = "CMG-RECOVERY-ARCHIVE";

const ARCHIVE_SECTIONS = Object.freeze([
  "metadata",
  "engines",
  "stateEvents",
  "bridge",
  "recovery"
]);

/* -------------------------------------------------------------------------- */
/* 01 — GENERAL UTILITIES                                                     */
/* -------------------------------------------------------------------------- */

function createId(prefix = "CMG-ARCHIVE") {
  const randomPart = typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  return `${prefix}-${randomPart}`;
}

function cloneValue(value) {
  if (value === undefined) {
    return null;
  }

  try {
    if (typeof structuredClone === "function") {
      return structuredClone(value);
    }
  } catch {
    // Continue to JSON fallback.
  }

  try {
    return JSON.parse(JSON.stringify(value));
  } catch (error) {
    throw new Error(
      `Value cannot be serialized: ${error.message}`
    );
  }
}

function canonicalize(value) {
  if (value === null || typeof value !== "object") {
    if (typeof value === "bigint") {
      return JSON.stringify(String(value));
    }

    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(",")}]`;
  }

  const keys = Object.keys(value).sort();

  return `{${keys.map(key => {
    return `${JSON.stringify(key)}:${canonicalize(value[key])}`;
  }).join(",")}}`;
}

/**
 * Non-cryptographic FNV-1a fingerprint.
 * Useful for accidental-corruption detection only.
 */
export function calculateArchiveFingerprint(value) {
  const input = canonicalize(value);

  let hash = 2166136261;

  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(16).padStart(8, "0");
}

function byteLength(value) {
  const text = typeof value === "string"
    ? value
    : JSON.stringify(value);

  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(text).length;
  }

  return unescape(encodeURIComponent(text)).length;
}

function addHistory(action, details = {}) {
  persistenceState.history.push({
    action,
    ...cloneValue(details),
    timestamp: new Date().toISOString()
  });

  if (persistenceState.history.length > 250) {
    persistenceState.history.splice(
      0,
      persistenceState.history.length - 250
    );
  }
}

function setError(stage, error) {
  persistenceState.lastError = {
    stage,
    message: error?.message || String(error),
    timestamp: new Date().toISOString()
  };

  addHistory("operation-failed", persistenceState.lastError);
}

/* -------------------------------------------------------------------------- */
/* 02 — ENGINE PROVIDERS                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Register a snapshot provider.
 *
 * Example:
 * registerSnapshotProvider("crio", () => CRIO.snapshot());
 *
 * Providers must return serializable data.
 */
export function registerSnapshotProvider(name, provider) {
  if (typeof name !== "string" || !name.trim()) {
    throw new TypeError("Provider name must be a non-empty string.");
  }

  if (typeof provider !== "function") {
    throw new TypeError("Snapshot provider must be a function.");
  }

  persistenceState.providers.set(name, provider);

  addHistory("provider-registered", {
    provider: name
  });

  return {
    registered: true,
    name
  };
}

export function unregisterSnapshotProvider(name) {
  const removed = persistenceState.providers.delete(name);

  if (removed) {
    addHistory("provider-unregistered", {
      provider: name
    });
  }

  return {
    removed,
    name
  };
}

export function getRegisteredProviders() {
  return Array.from(
    persistenceState.providers.keys()
  );
}

async function collectEngineSnapshots(options = {}) {
  const engines = {};
  const errors = [];

  for (const [name, provider] of persistenceState.providers) {
    try {
      const result = await provider();

      engines[name] = {
        captured: true,
        data: cloneValue(result)
      };
    } catch (error) {
      errors.push({
        provider: name,
        message: error.message
      });

      engines[name] = {
        captured: false,
        error: error.message
      };
    }
  }

  if (options.requireAllProviders === true && errors.length > 0) {
    throw new Error(
      `Snapshot capture failed for ${errors.length} provider(s).`
    );
  }

  return {
    engines,
    errors
  };
}

/* -------------------------------------------------------------------------- */
/* 03 — DATABASE INITIALIZATION                                               */
/* -------------------------------------------------------------------------- */

function openIndexedDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is unavailable."));
      return;
    }

    const request = indexedDB.open(
      PERSISTENCE_CONFIG.databaseName,
      PERSISTENCE_CONFIG.databaseVersion
    );

    request.onupgradeneeded = event => {
      const database = event.target.result;

      if (!database.objectStoreNames.contains(
        PERSISTENCE_CONFIG.archiveStore
      )) {
        const archiveStore = database.createObjectStore(
          PERSISTENCE_CONFIG.archiveStore,
          { keyPath: "id" }
        );

        archiveStore.createIndex(
          "createdAt",
          "createdAt",
          { unique: false }
        );
      }

      if (!database.objectStoreNames.contains(
        PERSISTENCE_CONFIG.metadataStore
      )) {
        database.createObjectStore(
          PERSISTENCE_CONFIG.metadataStore,
          { keyPath: "key" }
        );
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(
      new Error("IndexedDB upgrade is blocked.")
    );
  });
}

export async function initializePersistence(options = {}) {
  if (persistenceState.initialized && options.force !== true) {
    return {
      initialized: true,
      alreadyInitialized: true,
      storageMode: persistenceState.storageMode
    };
  }

  try {
    persistenceState.database = await openIndexedDB();
    persistenceState.storageMode = "indexeddb";
    persistenceState.initialized = true;

    addHistory("persistence-initialized", {
      storageMode: "indexeddb"
    });

    return {
      initialized: true,
      storageMode: "indexeddb"
    };
  } catch (indexedDBError) {
    if (typeof localStorage !== "undefined") {
      try {
        const testKey = `${PERSISTENCE_CONFIG.localStoragePrefix}TEST`;

        localStorage.setItem(testKey, "1");
        localStorage.removeItem(testKey);

        persistenceState.database = null;
        persistenceState.storageMode = "localstorage";
        persistenceState.initialized = true;

        addHistory("persistence-initialized", {
          storageMode: "localstorage",
          fallbackReason: indexedDBError.message
        });

        return {
          initialized: true,
          storageMode: "localstorage",
          fallbackReason: indexedDBError.message
        };
      } catch (storageError) {
        setError("storage-initialization", storageError);
      }
    }

    persistenceState.storageMode = "unavailable";

    return {
      initialized: false,
      storageMode: "unavailable",
      error: persistenceState.lastError?.message ||
        indexedDBError.message
    };
  }
}

/* -------------------------------------------------------------------------- */
/* 04 — ARCHIVE CONSTRUCTION                                                  */
/* -------------------------------------------------------------------------- */

function buildArchiveEnvelope(content, options = {}) {
  const archive = {
    format: ARCHIVE_FORMAT,

    id: options.id || createId(),

    version: PERSISTENCE_VERSION,
    schemaVersion: PERSISTENCE_CONFIG.schemaVersion,

    name: options.name ||
      PERSISTENCE_CONFIG.defaultArchiveName,

    createdAt: new Date().toISOString(),

    application: {
      id: "COMMUNITY-MODERNIZATION-GRID",
      archiveModule: PERSISTENCE_ID
    },

    content,

    integrity: {
      algorithm: "FNV-1A-32",
      fingerprint: null,
      authenticated: false,
      cryptographicallyVerified: false
    }
  };

  archive.integrity.fingerprint =
    calculateArchiveFingerprint(archive.content);

  return archive;
}

/**
 * Capture all registered engine providers and optional state-event data.
 *
 * The state-event provider is deliberately caller-supplied because the
 * persistence module does not assume ownership of the state engine.
 */
export async function captureArchive(options = {}) {
  if (!persistenceState.initialized) {
    const initialized = await initializePersistence();

    if (!initialized.initialized) {
      throw new Error("Persistence storage is unavailable.");
    }
  }

  const snapshotResult = await collectEngineSnapshots(options);

  let stateEvents = null;

  if (typeof options.stateEventProvider === "function") {
    try {
      stateEvents = cloneValue(
        await options.stateEventProvider()
      );
    } catch (error) {
      if (options.requireStateEvents === true) {
        throw new Error(
          `State event capture failed: ${error.message}`
        );
      }

      stateEvents = {
        captured: false,
        error: error.message
      };
    }
  }

  const content = {
    engines: snapshotResult.engines,

    stateEvents,

    bridge: options.bridgeSnapshot
      ? cloneValue(options.bridgeSnapshot)
      : null,

    recovery: {
      providerErrors: snapshotResult.errors,
      missingStateEvents: stateEvents === null,
      liveEngineRestorationSupported: false,
      restorationNotice:
        "Archive import does not automatically restore live engine internals."
    }
  };

  const archive = buildArchiveEnvelope(content, options);
  const serializedSize = byteLength(archive);

  if (serializedSize > PERSISTENCE_CONFIG.maximumArchiveBytes) {
    throw new Error(
      `Archive exceeds the configured size limit (${serializedSize} bytes).`
    );
  }

  addHistory("archive-captured", {
    archiveId: archive.id,
    sizeBytes: serializedSize,
    providerCount: Object.keys(snapshotResult.engines).length,
    providerErrors: snapshotResult.errors.length
  });

  return archive;
}

/* -------------------------------------------------------------------------- */
/* 05 — INDEXEDDB OPERATIONS                                                  */
/* -------------------------------------------------------------------------- */

function idbRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function idbPut(storeName, value) {
  const transaction = persistenceState.database.transaction(
    storeName,
    "readwrite"
  );

  const store = transaction.objectStore(storeName);

  await idbRequest(store.put(value));

  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve(true);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

async function idbGet(storeName, key) {
  const transaction = persistenceState.database.transaction(
    storeName,
    "readonly"
  );

  return idbRequest(
    transaction.objectStore(storeName).get(key)
  );
}

async function idbGetAll(storeName) {
  const transaction = persistenceState.database.transaction(
    storeName,
    "readonly"
  );

  return idbRequest(
    transaction.objectStore(storeName).getAll()
  );
}

async function idbDelete(storeName, key) {
  const transaction = persistenceState.database.transaction(
    storeName,
    "readwrite"
  );

  await idbRequest(
    transaction.objectStore(storeName).delete(key)
  );

  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve(true);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

/* -------------------------------------------------------------------------- */
/* 06 — LOCAL STORAGE OPERATIONS                                              */
/* -------------------------------------------------------------------------- */

function localArchiveKey(id) {
  return `${PERSISTENCE_CONFIG.localStoragePrefix}${id}`;
}

function readLocalIndex() {
  const raw = localStorage.getItem(
    PERSISTENCE_CONFIG.localStorageIndexKey
  );

  if (!raw) {
    return [];
  }

  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeLocalIndex(index) {
  localStorage.setItem(
    PERSISTENCE_CONFIG.localStorageIndexKey,
    JSON.stringify(index)
  );
}

function localPut(archive) {
  const serialized = JSON.stringify(archive);

  if (byteLength(serialized) > PERSISTENCE_CONFIG.maximumArchiveBytes) {
    throw new Error("Archive exceeds the configured size limit.");
  }

  localStorage.setItem(
    localArchiveKey(archive.id),
    serialized
  );

  const index = readLocalIndex().filter(
    entry => entry.id !== archive.id
  );

  index.unshift({
    id: archive.id,
    name: archive.name,
    createdAt: archive.createdAt
  });

  writeLocalIndex(index);

  return true;
}

function localGet(id) {
  const raw = localStorage.getItem(localArchiveKey(id));

  return raw ? JSON.parse(raw) : null;
}

function localGetAll() {
  const index = readLocalIndex();

  return index.map(entry => localGet(entry.id)).filter(Boolean);
}

function localDelete(id) {
  localStorage.removeItem(localArchiveKey(id));

  writeLocalIndex(
    readLocalIndex().filter(entry => entry.id !== id)
  );

  return true;
}

/* -------------------------------------------------------------------------- */
/* 07 — SAVE AND RETENTION                                                    */
/* -------------------------------------------------------------------------- */

export async function saveArchive(archive, options = {}) {
  const validation = validateArchive(archive);

  if (!validation.valid) {
    throw new Error(
      `Archive validation failed: ${validation.errors.map(
        item => item.message
      ).join("; ")}`
    );
  }

  if (!persistenceState.initialized) {
    const initialized = await initializePersistence();

    if (!initialized.initialized) {
      throw new Error("No persistent storage is available.");
    }
  }

  try {
    if (persistenceState.storageMode === "indexeddb") {
      await idbPut(PERSISTENCE_CONFIG.archiveStore, archive);
    } else if (persistenceState.storageMode === "localstorage") {
      localPut(archive);
    } else {
      throw new Error("Storage mode is unavailable.");
    }

    persistenceState.lastArchiveId = archive.id;

    await enforceRetention();

    addHistory("archive-saved", {
      archiveId: archive.id,
      storageMode: persistenceState.storageMode
    });

    return {
      saved: true,
      archiveId: archive.id,
      storageMode: persistenceState.storageMode
    };
  } catch (error) {
    setError("archive-save", error);

    if (options.allowFallback !== false &&
        persistenceState.storageMode === "indexeddb" &&
        typeof localStorage !== "undefined") {
      try {
        localPut(archive);

        addHistory("archive-saved-with-fallback", {
          archiveId: archive.id,
          storageMode: "localstorage",
          fallbackReason: error.message
        });

        return {
          saved: true,
          archiveId: archive.id,
          storageMode: "localstorage",
          fallbackUsed: true
        };
      } catch (fallbackError) {
        setError("archive-save-fallback", fallbackError);
      }
    }

    throw error;
  }
}

export async function createAndSaveArchive(options = {}) {
  const archive = await captureArchive(options);
  const saveResult = await saveArchive(archive, options);

  return {
    archive,
    saveResult
  };
}

async function enforceRetention() {
  const archives = await listArchives();

  if (archives.length <= PERSISTENCE_CONFIG.maximumArchives) {
    return {
      deleted: 0
    };
  }

  const sorted = archives.sort((a, b) => {
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  const excess = sorted.slice(
    PERSISTENCE_CONFIG.maximumArchives
  );

  for (const archive of excess) {
    await deleteArchive(archive.id);
  }

  return {
    deleted: excess.length
  };
}

/* -------------------------------------------------------------------------- */
/* 08 — ARCHIVE RETRIEVAL                                                     */
/* -------------------------------------------------------------------------- */

export async function getArchive(id) {
  if (!persistenceState.initialized) {
    await initializePersistence();
  }

  if (persistenceState.storageMode === "indexeddb") {
    return idbGet(PERSISTENCE_CONFIG.archiveStore, id);
  }

  if (persistenceState.storageMode === "localstorage") {
    return localGet(id);
  }

  return null;
}

export async function listArchives() {
  if (!persistenceState.initialized) {
    const result = await initializePersistence();

    if (!result.initialized) {
      return [];
    }
  }

  if (persistenceState.storageMode === "indexeddb") {
    return idbGetAll(PERSISTENCE_CONFIG.archiveStore);
  }

  if (persistenceState.storageMode === "localstorage") {
    return localGetAll();
  }

  return [];
}

export async function deleteArchive(id) {
  if (!persistenceState.initialized) {
    await initializePersistence();
  }

  if (persistenceState.storageMode === "indexeddb") {
    await idbDelete(PERSISTENCE_CONFIG.archiveStore, id);
  } else if (persistenceState.storageMode === "localstorage") {
    localDelete(id);
  } else {
    return {
      deleted: false,
      reason: "storage-unavailable"
    };
  }

  addHistory("archive-deleted", {
    archiveId: id
  })
