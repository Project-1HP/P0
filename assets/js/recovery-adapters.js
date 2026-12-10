
/**
 * Community Modernization Grid
 * Built-in Recovery Adapters
 *
 * File: assets/js/recovery-adapters.js
 *
 * Responsibilities:
 *   - Discover actual snapshot interfaces exposed by CMG modules.
 *   - Discover explicitly exported restoration interfaces.
 *   - Register supported engines with CMGRecovery.
 *   - Validate archived snapshot structure.
 *   - Capture current engine state for rollback.
 *   - Refuse restoration when an engine has no restoration API.
 *
 * Important:
 *   - This module does not manufacture restoration capabilities.
 *   - Reset functions are never treated as restoration functions.
 *   - Snapshot validation does not establish factual correctness.
 */

import * as StateEngine from "./state.js";
import * as CRIOEngine from "./crio.js";
import * as DiagnosticsEngine from "./diagnostics.js";
import * as ProvenanceEngine from "./provenance.js";
import * as LedgerEngine from "./ledger.js";
import * as EventBridgeEngine from "./event-bridge.js";

import CMGRecovery from "./recovery.js";

/* -------------------------------------------------------------------------- */
/* 00 — CONFIGURATION                                                         */
/* -------------------------------------------------------------------------- */

export const RECOVERY_ADAPTERS_VERSION = "1.0.0";

export const RECOVERY_ADAPTERS_ID = "CMG-RECOVERY-ADAPTERS";

export const RECOVERY_ADAPTERS_CONFIG = Object.freeze({
  automaticRegistration: false,

  engines: Object.freeze({
    state: {
      dependencies: [],
      snapshotMethods: [
        "getStateSnapshot"
      ],
      restoreMethods: [
        "restoreStateSnapshot",
        "restoreStateEngine",
        "restoreState"
      ]
    },

    crio: {
      dependencies: [
        "state"
      ],
      snapshotMethods: [
        "getCRIOSnapshot"
      ],
      restoreMethods: [
        "restoreCRIOSnapshot",
        "restoreCRIOEngine",
        "restoreCRIO"
      ]
    },

    diagnostics: {
      dependencies: [
        "state",
        "crio"
      ],
      snapshotMethods: [
        "getDiagnosticsSnapshot"
      ],
      restoreMethods: [
        "restoreDiagnosticsSnapshot",
        "restoreDiagnostics"
      ]
    },

    provenance: {
      dependencies: [
        "state"
      ],
      snapshotMethods: [
        "getProvenanceSnapshot"
      ],
      restoreMethods: [
        "restoreProvenanceSnapshot",
        "restoreProvenance"
      ]
    },

    ledger: {
      dependencies: [
        "state"
      ],
      snapshotMethods: [
        "getLedgerSnapshot"
      ],
      restoreMethods: [
        "restoreLedgerSnapshot",
        "restoreLedger"
      ]
    },

    eventBridge: {
      dependencies: [
        "state",
        "crio",
        "ledger"
      ],
      snapshotMethods: [
        "getEventBridgeSnapshot"
      ],
      restoreMethods: [
        "restoreEventBridgeSnapshot",
        "restoreEventBridge"
      ]
    }
  })
});

/* -------------------------------------------------------------------------- */
/* 01 — INTERNAL STATE                                                        */
/* -------------------------------------------------------------------------- */

const adapterState = {
  registered: new Set(),
  unavailable: new Map(),
  registrationHistory: [],
  lastReport: null
};

/* -------------------------------------------------------------------------- */
/* 02 — MODULE DEFINITIONS                                                    */
/* -------------------------------------------------------------------------- */

const ENGINE_MODULES = Object.freeze({
  state: StateEngine,
  crio: CRIOEngine,
  diagnostics: DiagnosticsEngine,
  provenance: ProvenanceEngine,
  ledger: LedgerEngine,
  eventBridge: EventBridgeEngine
});

const ENGINE_DEFAULT_OBJECTS = Object.freeze({
  state: StateEngine.default || null,
  crio: CRIOEngine.default || null,
  diagnostics: DiagnosticsEngine.default || null,
  provenance: ProvenanceEngine.default || null,
  ledger: LedgerEngine.default || null,
  eventBridge: EventBridgeEngine.default || null
});

/* -------------------------------------------------------------------------- */
/* 03 — FUNCTION DISCOVERY                                                    */
/* -------------------------------------------------------------------------- */

function findMethod(moduleNamespace, defaultObject, methodNames) {
  for (const methodName of methodNames) {
    if (
      moduleNamespace &&
      typeof moduleNamespace[methodName] === "function"
    ) {
      return {
        methodName,
        owner: moduleNamespace,
        method: moduleNamespace[methodName]
      };
    }

    if (
      defaultObject &&
      typeof defaultObject[methodName] === "function"
    ) {
      return {
        methodName,
        owner: defaultObject,
        method: defaultObject[methodName]
      };
    }
  }

  return null;
}

function discoverEngineInterfaces(engineName) {
  const config = RECOVERY_ADAPTERS_CONFIG.engines[engineName];

  const moduleNamespace = ENGINE_MODULES[engineName];
  const defaultObject = ENGINE_DEFAULT_OBJECTS[engineName];

  if (!config || !moduleNamespace) {
    return {
      engine: engineName,
      available: false,
      reason: "engine-module-unavailable"
    };
  }

  const snapshotMethod = findMethod(
    moduleNamespace,
    defaultObject,
    config.snapshotMethods
  );

  const restoreMethod = findMethod(
    moduleNamespace,
    defaultObject,
    config.restoreMethods
  );

  return {
    engine: engineName,

    available: snapshotMethod !== null,

    snapshot: snapshotMethod,
    restore: restoreMethod,

    snapshotMethod: snapshotMethod?.methodName || null,
    restoreMethod: restoreMethod?.methodName || null,

    restorationAvailable: restoreMethod !== null,

    dependencies: [...config.dependencies]
  };
}

/* -------------------------------------------------------------------------- */
/* 04 — SNAPSHOT NORMALIZATION                                                */
/* -------------------------------------------------------------------------- */

function cloneSnapshot(value) {
  if (value === undefined || value === null) {
    return null;
  }

  try {
    if (typeof structuredClone === "function") {
      return structuredClone(value);
    }
  } catch {
    // Continue to JSON serialization.
  }

  try {
    return JSON.parse(JSON.stringify(value));
  } catch (error) {
    throw new Error(
      `Engine snapshot cannot be serialized: ${error.message}`
    );
  }
}

function validateSnapshotStructure(snapshot, engineName) {
  const errors = [];
  const warnings = [];

  if (
    snapshot === null ||
    typeof snapshot !== "object" ||
    Array.isArray(snapshot)
  ) {
    errors.push({
      code: "ADAPTER-SNAPSHOT-NOT-OBJECT",
      engine: engineName,
      message: "Engine snapshot must be a non-null object."
    });
  }

  if (snapshot && typeof snapshot === "object") {
    if (snapshot.version === undefined) {
      warnings.push({
        code: "ADAPTER-SNAPSHOT-VERSION-MISSING",
        engine: engineName,
        message:
          "Snapshot does not expose a version field."
      });
    }

    if (snapshot.id === undefined) {
      warnings.push({
        code: "ADAPTER-SNAPSHOT-ID-MISSING",
        engine: engineName,
        message:
          "Snapshot does not expose an identifying field."
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/* -------------------------------------------------------------------------- */
/* 05 — SNAPSHOT CAPTURE                                                      */
/* -------------------------------------------------------------------------- */

async function captureEngineSnapshot(engineName, interfaceRecord) {
  if (!interfaceRecord.snapshot) {
    throw new Error(
      `No snapshot method is available for "${engineName}".`
    );
  }

  const snapshot = await interfaceRecord.snapshot.method.call(
    interfaceRecord.snapshot.owner
  );

  const cloned = cloneSnapshot(snapshot);

  if (cloned === null) {
    throw new Error(
      `Snapshot method for "${engineName}" returned no data.`
    );
  }

  return cloned;
}

/* -------------------------------------------------------------------------- */
/* 06 — ENGINE-SPECIFIC VALIDATION                                            */
/* -------------------------------------------------------------------------- */

async function validateEngineSnapshot(
  engineName,
  snapshot,
  interfaceRecord
) {
  const structure = validateSnapshotStructure(
    snapshot,
    engineName
  );

  if (!structure.valid) {
    return structure;
  }

  /*
   * The module's own restoration method is not called during validation.
   * This stage checks only snapshot structure and interface availability.
   */
  return {
    valid: true,
    errors: [],
    warnings: [
      ...structure.warnings,

      {
        code: "ADAPTER-SEMANTIC-VALIDATION-LIMITED",
        engine: engineName,
        message:
          "Structural validation does not prove semantic equivalence with live engine state."
      },

      ...(interfaceRecord.restorationAvailable
        ? []
        : [{
            code: "ADAPTER-RESTORE-INTERFACE-MISSING",
            engine: engineName,
            message:
              "This engine has no discovered restoration function."
          }])
    ]
  };
}

/* -------------------------------------------------------------------------- */
/* 07 — RESTORATION EXECUTION                                                 */
/* -------------------------------------------------------------------------- */

async function restoreEngineSnapshot(
  engineName,
  archivedSnapshot,
  context,
  interfaceRecord
) {
  if (!interfaceRecord.restore) {
    throw new Error(
      `Restoration is unavailable for "${engineName}". ` +
      "The engine must expose an explicit restoration API."
    );
  }

  const validation = await validateEngineSnapshot(
    engineName,
    archivedSnapshot,
    interfaceRecord
  );

  if (!validation.valid) {
    throw new Error(
      `Archived snapshot validation failed for "${engineName}".`
    );
  }

  const input = cloneSnapshot(archivedSnapshot);

  return interfaceRecord.restore.method.call(
    interfaceRecord.restore.owner,
    input,
    {
      ...context,
      engine: engineName,
      adapter: RECOVERY_ADAPTERS_ID,
      validation
    }
  );
}

/* -------------------------------------------------------------------------- */
/* 08 — ADAPTER REGISTRATION                                                  */
/* -------------------------------------------------------------------------- */

export function registerBuiltInRecoveryAdapters(options = {}) {
  const results = [];

  const requestedEngines = options.engines
    ? new Set(options.engines)
    : new Set(
        Object.keys(RECOVERY_ADAPTERS_CONFIG.engines)
      );

  for (const engineName of requestedEngines) {
    const interfaceRecord = discoverEngineInterfaces(engineName);

    if (!interfaceRecord.available) {
      const result = {
        engine: engineName,
        registered: false,
        reason: interfaceRecord.reason ||
          "snapshot-interface-unavailable"
      };

      adapterState.unavailable.set(engineName, result);
      results.push(result);
      continue;
    }

    if (!interfaceRecord.restorationAvailable) {
      const result = {
        engine: engineName,
        registered: false,
        reason: "restoration-interface-unavailable",
        snapshotMethod: interfaceRecord.snapshotMethod,
        restorationMethod: null
      };

      adapterState.unavailable.set(engineName, result);
      results.push(result);
      continue;
    }

    try {
      const adapter = {
        validate: async archivedSnapshot => {
          return validateEngineSnapshot(
            engineName,
            archivedSnapshot,
            interfaceRecord
          );
        },

        captureCurrent: async () => {
          return captureEngineSnapshot(
            engineName,
            interfaceRecord
          );
        },

        restore: async (archivedSnapshot, context = {}) => {
          return restoreEngineSnapshot(
            engineName,
            archivedSnapshot,
            context,
            interfaceRecord
          );
        },

        rollback: async (previousSnapshot, context = {}) => {
          return restoreEngineSnapshot(
            engineName,
            previousSnapshot,
            {
              ...context,
              rollback: true
            },
            interfaceRecord
          );
        }
      };

      const registration = CMGRecovery.registerAdapter(
        engineName,
        adapter,
        {
          dependencies: interfaceRecord.dependencies,
          version: RECOVERY_ADAPTERS_VERSION,
          description:
            `Built-in adapter for ${engineName}.`
        }
      );

      adapterState.registered.add(engineName);
      adapterState.unavailable.delete(engineName);

      const result = {
        engine: engineName,
        registered: registration.registered,
        snapshotMethod: interfaceRecord.snapshotMethod,
        restorationMethod: interfaceRecord.restoreMethod,
        dependencies: interfaceRecord.dependencies
      };

      results.push(result);

      adapterState.registrationHistory.push({
        ...result,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      const result = {
        engine: engineName,
        registered: false,
        reason: "registration-failed",
        error: error.message
      };

      adapterState.unavailable.set(engineName, result);
      results.push(result);
    }
  }

  const report = {
    module: RECOVERY_ADAPTERS_ID,
    version: RECOVERY_ADAPTERS_VERSION,

    registered: results.filter(
      result => result.registered
    ).length,

    unavailable: results.filter(
      result => !result.registered
    ).length,

    results,

    evaluatedAt: new Date().toISOString()
  };

  adapterState.lastReport = report;

  return report;
}

/* -------------------------------------------------------------------------- */
/* 09 — INTERFACE INSPECTION                                                  */
/* -------------------------------------------------------------------------- */

export function inspectBuiltInRecoveryInterfaces() {
  const results = [];

  for (const engineName of Object.keys(
    RECOVERY_ADAPTERS_CONFIG.engines
  )) {
    const interfaceRecord = discoverEngineInterfaces(engineName);

    results.push({
      engine: engineName,

      snapshotAvailable: Boolean(
        interfaceRecord.snapshot
      ),

      snapshotMethod: interfaceRecord.snapshotMethod || null,

      restorationAvailable: Boolean(
        interfaceRecord.restore
      ),

      restorationMethod: interfaceRecord.restoreMethod || null,

      dependencies: interfaceRecord.dependencies || [],

      registrationStatus: adapterState.registered.has(engineName)
        ? "REGISTERED"
        : "NOT_REGISTERED"
    });
  }

  return {
    valid: results.every(
      result => result.snapshotAvailable
    ),

    restorationComplete: results.every(
      result => result.restorationAvailable
    ),

    engines: results,

    evaluatedAt: new Date().toISOString()
  };
}

/* -------------------------------------------------------------------------- */
/* 10 — MANUAL ADAPTER STATUS                                                 */
/* -------------------------------------------------------------------------- */

export function getBuiltInAdapterStatus() {
  return {
    registered: [...adapterState.registered],

    unavailable: Array.from(
      adapterState.unavailable.entries()
    ).map(([engine, result]) => ({
      engine,
      ...result
    })),

    history: cloneSnapshot(
      adapterState.registrationHistory
    ),

    lastReport: cloneSnapshot(
      adapterState.lastReport
    )
  };
}

/* -------------------------------------------------------------------------- */
/* 11 — VALIDATION                                                            */
/* -------------------------------------------------------------------------- */

export function validateBuiltInRecoveryAdapters() {
  const interfaces = inspectBuiltInRecoveryInterfaces();

  const registeredAdapters = CMGRecovery.getAdapters();

  const registeredNames = new Set(
    registeredAdapters.map(adapter => adapter.name)
  );

  const errors = [];
  const warnings = [];

  for (const engine of interfaces.engines) {
    if (
      engine.snapshotAvailable &&
      !engine.restorationAvailable
    ) {
      warnings.push({
        code: "BUILT-IN-RESTORATION-UNAVAILABLE",
        engine: engine.engine,
        message:
          "Snapshot access exists, but no explicit restoration method was discovered."
      });
    }

    if (
      engine.restorationAvailable &&
      !registeredNames.has(engine.engine)
    ) {
      warnings.push({
        code: "BUILT-IN-ADAPTER-NOT-REGISTERED",
        engine: engine.engine
      });
    }
  }

  for (const name of adapterState.registered) {
    if (!registeredNames.has(name)) {
      errors.push({
        code: "BUILT-IN-ADAPTER-REGISTRY-MISMATCH",
        engine: name
      });
    }
  }

  return {
    valid: errors.length === 0,
    accepted: errors.length === 0 && warnings.length === 0,

    restorationComplete: interfaces.restorationComplete,

    errors,
    warnings,

    interfaceReport: interfaces,

    evaluatedAt: new Date().toISOString()
  };
}

/* -------------------------------------------------------------------------- */
/* 12 — INITIALIZATION                                                        */
/* -------------------------------------------------------------------------- */

export function initializeRecoveryAdapters(options = {}) {
  const registration = registerBuiltInRecoveryAdapters(options);

  const validation = validateBuiltInRecoveryAdapters();

  return {
    initialized: true,

    registration,
    validation,

    recoveryCoordinator: RECOVERY_ID
  };
}

/* -------------------------------------------------------------------------- */
/* 13 — RESET                                                                 */
/* -------------------------------------------------------------------------- */

export function resetRecoveryAdapters(options = {}) {
  if (options.unregister === true) {
    for (const engineName of adapterState.registered) {
      CMGRecovery.unregisterAdapter(engineName);
    }
  }

  adapterState.registered.clear();
  adapterState.unavailable.clear();
  adapterState.registrationHistory = [];
  adapterState.lastReport = null;

  return {
    reset: true,
    coordinatorReset: false
  };
}

/* -------------------------------------------------------------------------- */
/* 14 — PUBLIC API                                                            */
/* -------------------------------------------------------------------------- */

export const CMGRecoveryAdapters = Object.freeze({
  version: RECOVERY_ADAPTERS_VERSION,
  id: RECOVERY_ADAPTERS_ID,
  config: RECOVERY_ADAPTERS_CONFIG,

  register: registerBuiltInRecoveryAdapters,
  inspect: inspectBuiltInRecoveryInterfaces,
  status: getBuiltInAdapterStatus,

  validate: validateBuiltInRecoveryAdapters,
  initialize: initializeRecoveryAdapters,
  reset: resetRecoveryAdapters
});

export default CMGRecoveryAdapters;
  
