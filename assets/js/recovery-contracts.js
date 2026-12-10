
/**
 * CMG — Recovery Contracts
 * File: assets/js/recovery-contracts.js
 *
 * Purpose:
 *   Define and inspect formal interface contracts across the CMG recovery
 *   subsystem. Validate method availability, version correspondence,
 *   return-shape compatibility, and cross-module dependencies.
 *
 * Design principles:
 *   - Inspection must not execute destructive operations.
 *   - Missing restoration capabilities must remain visible.
 *   - Method presence does not establish method correctness.
 *   - Return-shape checks operate only on supplied results.
 *   - Warnings and blockers must not be silently promoted to PASS.
 *
 * Dependencies:
 *   None. Module objects are supplied by the caller.
 */

export const RECOVERY_CONTRACTS_VERSION = "1.0.0";
export const RECOVERY_CONTRACTS_ID = "CMG-RECOVERY-CONTRACTS";

export const RECOVERY_CONTRACTS_CONFIG = Object.freeze({
  strict: false,
  requireVersion: true,
  inspectDefaultExports: true,
  inspectInheritedMethods: true,
  executeMethodsDuringInspection: false,
  preserveUnknownInterfaces: true,
  reportOptionalGaps: true,
  requireCaptureCapability: true,
  requireRestorationCapability: true,
  requireRollbackCapability: false,
  requireChecksumVerification: true,
  maximumHistoryEntries: 500
});

export const CONTRACT_STATUS = Object.freeze({
  PASS: "PASS",
  WARNING: "WARNING",
  BLOCKED: "BLOCKED",
  UNVERIFIED: "UNVERIFIED",
  ERROR: "ERROR"
});

export const CONTRACT_SEVERITY = Object.freeze({
  INFO: "INFO",
  WARNING: "WARNING",
  BLOCKER: "BLOCKER",
  CRITICAL: "CRITICAL"
});

export const CONTRACT_MODULES = Object.freeze([
  "persistence",
  "schema",
  "adapters",
  "recovery",
  "integration"
]);

/*
 * Contract declarations use method candidates because module exports
 * may expose equivalent methods under different names.
 *
 * Required method candidates are alternatives within one capability.
 * A capability passes when at least one candidate is available.
 */

export const RECOVERY_INTERFACE_CONTRACTS = Object.freeze({
  persistence: Object.freeze({
    id: "CMG-CONTRACT-PERSISTENCE",
    versionCandidates: [
      "PERSISTENCE_VERSION"
    ],
    required: Object.freeze({
      initialize: Object.freeze([
        "initializePersistence"
      ]),
      createArchive: Object.freeze([
        "createArchive"
      ]),
      validateArchive: Object.freeze([
        "validateArchive"
      ]),
      saveArchive: Object.freeze([
        "saveArchive"
      ]),
      getArchive: Object.freeze([
        "getArchive"
      ]),
      listArchives: Object.freeze([
        "listArchives"
      ]),
      deleteArchive: Object.freeze([
        "deleteArchive"
      ])
    }),
    optional: Object.freeze({
      checksum: Object.freeze([
        "createArchiveChecksum",
        "verifyArchiveChecksum"
      ]),
      export: Object.freeze([
        "exportArchive"
      ]),
      import: Object.freeze([
        "importArchive"
      ]),
      reset: Object.freeze([
        "resetPersistence"
      ]),
      snapshot: Object.freeze([
        "getPersistenceSnapshot",
        "snapshot"
      ])
    })
  }),

  schema: Object.freeze({
    id: "CMG-CONTRACT-RECOVERY-SCHEMA",
    versionCandidates: [
      "RECOVERY_SCHEMA_VERSION"
    ],
    required: Object.freeze({
      validateArchive: Object.freeze([
        "validateRecoveryArchiveSchema"
      ]),
      createMigrationPlan: Object.freeze([
        "createMigrationPlan"
      ]),
      executeMigrationPlan: Object.freeze([
        "executeMigrationPlan"
      ]),
      validateMigratedArchive: Object.freeze([
        "validateMigratedArchive"
      ])
    }),
    optional: Object.freeze({
      compatibility: Object.freeze([
        "compareSchemaCompatibility"
      ]),
      registerMigration: Object.freeze([
        "registerSchemaMigration"
      ]),
      listMigrations: Object.freeze([
        "listSchemaMigrations"
      ]),
      snapshot: Object.freeze([
        "getRecoverySchemaSnapshot"
      ]),
      reset: Object.freeze([
        "resetRecoverySchema"
      ])
    })
  }),

  adapters: Object.freeze({
    id: "CMG-CONTRACT-RECOVERY-ADAPTERS",
    versionCandidates: [
      "RECOVERY_ADAPTERS_VERSION"
    ],
    required: Object.freeze({
      registerBuiltIns: Object.freeze([
        "registerBuiltInRecoveryAdapters"
      ]),
      initialize: Object.freeze([
        "initializeRecoveryAdapters"
      ]),
      inspectInterfaces: Object.freeze([
        "inspectBuiltInRecoveryInterfaces"
      ]),
      adapterStatus: Object.freeze([
        "getBuiltInAdapterStatus"
      ]),
      validate: Object.freeze([
        "validateBuiltInRecoveryAdapters"
      ])
    }),
    optional: Object.freeze({
      reset: Object.freeze([
        "resetRecoveryAdapters"
      ]),
      snapshot: Object.freeze([
        "getRecoveryAdapterSnapshot",
        "snapshot"
      ])
    })
  }),

  recovery: Object.freeze({
    id: "CMG-CONTRACT-RECOVERY",
    versionCandidates: [
      "RECOVERY_VERSION"
    ],
    required: Object.freeze({
      registerAdapter: Object.freeze([
        "registerRecoveryAdapter",
        "registerAdapter"
      ]),
      inspect: Object.freeze([
        "inspectRecovery",
        "inspectRecoveryAdapters",
        "inspect"
      ]),
      plan: Object.freeze([
        "planRecovery",
        "createRecoveryPlan",
        "plan"
      ]),
      execute: Object.freeze([
        "executeRecovery",
        "execute"
      ]),
      validate: Object.freeze([
        "validateRecovery",
        "validate"
      ]),
      snapshot: Object.freeze([
        "getRecoverySnapshot",
        "snapshot"
      ])
    }),
    optional: Object.freeze({
      captureArchive: Object.freeze([
        "captureArchive",
        "createRecoveryArchive"
      ]),
      rollback: Object.freeze([
        "rollbackRecovery",
        "rollback"
      ]),
      compare: Object.freeze([
        "compareRecovery",
        "compare"
      ]),
      discrepancies: Object.freeze([
        "getRecoveryDiscrepancies",
        "getDiscrepancies"
      ]),
      history: Object.freeze([
        "getRecoveryHistory",
        "getRecoveryExecutionHistory",
        "getHistory"
      ]),
      reset: Object.freeze([
        "resetRecovery",
        "reset"
      ])
    })
  }),

  integration: Object.freeze({
    id: "CMG-CONTRACT-RECOVERY-INTEGRATION",
    versionCandidates: [
      "RECOVERY_INTEGRATION_VERSION"
    ],
    required: Object.freeze({
      initialize: Object.freeze([
        "initializeRecoveryIntegration"
      ]),
      inspectDependencies: Object.freeze([
        "inspectRecoveryDependencies"
      ]),
      inspectArchive: Object.freeze([
        "inspectRecoveryArchive"
      ]),
      planMigration: Object.freeze([
        "planRecoveryMigration"
      ]),
      migrateArchive: Object.freeze([
        "migrateRecoveryArchive"
      ]),
      executeRecovery: Object.freeze([
        "executeArchiveRecovery"
      ]),
      listArchives: Object.freeze([
        "listRecoveryArchives"
      ]),
      deleteArchive: Object.freeze([
        "deleteRecoveryArchive"
      ]),
      snapshot: Object.freeze([
        "getRecoveryIntegrationSnapshot"
      ]),
      validate: Object.freeze([
        "validateRecoveryIntegration"
      ])
    }),
    optional: Object.freeze({
      captureArchive: Object.freeze([
        "captureRecoveryArchive"
      ]),
      adapterStatus: Object.freeze([
        "getRecoveryAdapterStatus"
      ]),
      history: Object.freeze([
        "getRecoveryIntegrationHistory"
      ]),
      operation: Object.freeze([
        "getRecoveryOperation"
      ]),
      reset: Object.freeze([
        "resetRecoveryIntegration"
      ])
    })
  })
});

/*
 * Known result-shape contracts.
 *
 * These validators inspect objects supplied by the caller.
 * They never call subsystem methods.
 */

export const RECOVERY_RETURN_CONTRACTS = Object.freeze({
  persistenceSave: Object.freeze({
    requiredAny: Object.freeze([
      Object.freeze(["saved"]),
      Object.freeze(["success"]),
      Object.freeze(["stored"]),
      Object.freeze(["status"])
    ]),
    description: "Archive save operation result"
  }),

  persistenceGet: Object.freeze({
    requiredAny: Object.freeze([
      Object.freeze(["found"]),
      Object.freeze(["archive"]),
      Object.freeze(["loaded"]),
      Object.freeze(["status"])
    ]),
    description: "Archive retrieval result"
  }),

  schemaReport: Object.freeze({
    requiredAny: Object.freeze([
      Object.freeze(["valid"]),
      Object.freeze(["errors"]),
      Object.freeze(["warnings"]),
      Object.freeze(["status"])
    ]),
    description: "Recovery archive schema validation result"
  }),

  migrationPlan: Object.freeze({
    requiredAny: Object.freeze([
      Object.freeze(["steps"]),
      Object.freeze(["migrations"]),
      Object.freeze(["plan"]),
      Object.freeze(["status"])
    ]),
    description: "Schema migration plan"
  }),

  recoveryExecution: Object.freeze({
    requiredAny: Object.freeze([
      Object.freeze(["success"]),
      Object.freeze(["completed"]),
      Object.freeze(["status"]),
      Object.freeze(["results"])
    ]),
    description: "Recovery execution result"
  }),

  adapterInspection: Object.freeze({
    requiredAny: Object.freeze([
      Object.freeze(["adapters"]),
      Object.freeze(["interfaces"]),
      Object.freeze(["results"]),
      Object.freeze(["status"])
    ]),
    description: "Recovery adapter inspection result"
  })
});

const contractRegistry = new Map(
  Object.entries(RECOVERY_INTERFACE_CONTRACTS)
);

const contractHistory = [];
const inspectionHistory = [];
const validationHistory = [];

let contractSequence = 0;
let inspectionSequence = 0;
let validationSequence = 0;

function now() {
  return new Date().toISOString();
}

function createId(prefix, sequence) {
  return `${prefix}-${String(sequence).padStart(6, "0")}`;
}

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function isPlainObject(value) {
  if (!isObject(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return (
    prototype === Object.prototype ||
    prototype === null
  );
}

function addIssue(
  issues,
  code,
  message,
  severity = CONTRACT_SEVERITY.WARNING,
  details = null
) {
  issues.push({
    code,
    message,
    severity,
    details,
    timestamp: now()
  });
}

function safeClone(value) {
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(value);
    } catch {
      // Fall through to JSON-safe cloning.
    }
  }

  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return null;
  }
}

function getModuleTarget(moduleObject) {
  if (!isObject(moduleObject) && typeof moduleObject !== "function") {
    return null;
  }

  return moduleObject;
}

function getDefaultExport(moduleObject) {
  if (!RECOVERY_CONTRACTS_CONFIG.inspectDefaultExports) {
    return null;
  }

  if (!moduleObject || !("default" in Object(moduleObject))) {
    return null;
  }

  return moduleObject.default;
}

function getSearchTargets(moduleObject) {
  const targets = [];
  const primary = getModuleTarget(moduleObject);
  const defaultExport = getDefaultExport(moduleObject);

  if (primary) {
    targets.push({
      label: "module",
      target: primary
    });
  }

  if (
    defaultExport &&
    defaultExport !== primary &&
    (isObject(defaultExport) || typeof defaultExport === "function")
  ) {
    targets.push({
      label: "default",
      target: defaultExport
    });
  }

  return targets;
}

function findMethod(moduleObject, candidates) {
  const targets = getSearchTargets(moduleObject);

  for (const candidate of candidates) {
    for (const entry of targets) {
      let current = entry.target;

      while (current) {
        if (
          Object.prototype.hasOwnProperty.call(current, candidate) &&
          typeof current[candidate] === "function"
        ) {
          return {
            name: candidate,
            target: entry.label,
            method: current[candidate]
          };
        }

        if (!RECOVERY_CONTRACTS_CONFIG.inspectInheritedMethods) {
          break;
        }

        current = Object.getPrototypeOf(current);
      }
    }
  }

  return null;
}

function findValue(moduleObject, candidates) {
  const targets = getSearchTargets(moduleObject);

  for (const candidate of candidates) {
    for (const entry of targets) {
      if (candidate in entry.target) {
        return {
          name: candidate,
          value: entry.target[candidate],
          target: entry.label
        };
      }
    }
  }

  return null;
}

function normalizeContractDefinition(definition) {
  if (!isPlainObject(definition)) {
    throw new TypeError("Contract definition must be a plain object.");
  }

  const normalizeGroup = (group) => {
    const result = {};

    for (const [capability, candidates] of Object.entries(group || {})) {
      if (
        !Array.isArray(candidates) ||
        candidates.length === 0 ||
        !candidates.every((candidate) => typeof candidate === "string")
      ) {
        throw new TypeError(
          `Invalid method candidates for capability "${capability}".`
        );
      }

      result[capability] = [...candidates];
    }

    return result;
  };

  return {
    id: definition.id || "CMG-CUSTOM-RECOVERY-CONTRACT",
    versionCandidates: Array.isArray(definition.versionCandidates)
      ? [...definition.versionCandidates]
      : [],
    required: normalizeGroup(definition.required),
    optional: normalizeGroup(definition.optional)
  };
}

function recordHistory(collection, record, maximum) {
  collection.push(safeClone(record));

  if (collection.length > maximum) {
    collection.splice(0, collection.length - maximum);
  }
}

export function registerRecoveryContract(
  moduleName,
  definition,
  options = {}
) {
  if (
    typeof moduleName !== "string" ||
    moduleName.trim().length === 0
  ) {
    throw new TypeError("A non-empty module name is required.");
  }

  if (contractRegistry.has(moduleName) && options.overwrite !== true) {
    return {
      registered: false,
      reason: "CONTRACT_ALREADY_EXISTS",
      moduleName
    };
  }

  const normalized = normalizeContractDefinition(definition);

  contractRegistry.set(moduleName, normalized);

  contractSequence += 1;

  const record = {
    id: createId("CONTRACT", contractSequence),
    moduleName,
    contractId: normalized.id,
    action: "REGISTER",
    timestamp: now()
  };

  recordHistory(
    contractHistory,
    record,
    RECOVERY_CONTRACTS_CONFIG.maximumHistoryEntries
  );

  return {
    registered: true,
    moduleName,
    contractId: normalized.id,
    timestamp: record.timestamp
  };
}

export function unregisterRecoveryContract(moduleName) {
  if (!contractRegistry.has(moduleName)) {
    return {
      removed: false,
      reason: "CONTRACT_NOT_FOUND",
      moduleName
    };
  }

  contractRegistry.delete(moduleName);

  contractSequence += 1;

  const record = {
    id: createId("CONTRACT", contractSequence),
    moduleName,
    action: "UNREGISTER",
    timestamp: now()
  };

  recordHistory(
    contractHistory,
    record,
    RECOVERY_CONTRACTS_CONFIG.maximumHistoryEntries
  );

  return {
    removed: true,
    moduleName,
    timestamp: record.timestamp
  };
}

export function getRecoveryContract(moduleName) {
  const contract = contractRegistry.get(moduleName);

  return contract ? safeClone(contract) : null;
}

export function listRecoveryContracts() {
  return [...contractRegistry.entries()].map(([moduleName, contract]) => ({
    moduleName,
    contract: safeClone(contract)
  }));
}

export function inspectModuleContract(
  moduleName,
  moduleObject,
  suppliedContract = null
) {
  const contract =
    suppliedContract ||
    contractRegistry.get(moduleName);

  const issues = [];
  const requiredResults = {};
  const optionalResults = {};

  if (!contract) {
    return {
      moduleName,
      status: CONTRACT_STATUS.BLOCKED,
      valid: false,
      issues: [{
        code: "CONTRACT_NOT_REGISTERED",
        message: `No contract is registered for "${moduleName}".`,
        severity: CONTRACT_SEVERITY.BLOCKER
      }]
    };
  }

  if (!isObject(moduleObject) && typeof moduleObject !== "function") {
    addIssue(
      issues,
      "MODULE_OBJECT_INVALID",
      `The "${moduleName}" module object is unavailable or invalid.`,
      CONTRACT_SEVERITY.BLOCKER
    );

    return {
      moduleName,
      contractId: contract.id,
      status: CONTRACT_STATUS.BLOCKED,
      valid: false,
      required: requiredResults,
      optional: optionalResults,
      issues
    };
  }

  for (const [capability, candidates] of Object.entries(contract.required)) {
    const match = findMethod(moduleObject, candidates);

    requiredResults[capability] = {
      available: Boolean(match),
      method: match?.name || null,
      target: match?.target || null,
      candidates
    };

    if (!match) {
      addIssue(
        issues,
        "REQUIRED_METHOD_MISSING",
        `Required capability "${capability}" is unavailable in "${moduleName}".`,
        CONTRACT_SEVERITY.BLOCKER,
        { candidates }
      );
    }
  }

  for (const [capability, candidates] of Object.entries(contract.optional)) {
    const match = findMethod(moduleObject, candidates);

    optionalResults[capability] = {
      available: Boolean(match),
      method: match?.name || null,
      target: match?.target || null,
      candidates
    };

    if (!match && RECOVERY_CONTRACTS_CONFIG.reportOptionalGaps) {
      addIssue(
        issues,
        "OPTIONAL_METHOD_MISSING",
        `Optional capability "${capability}" is unavailable in "${moduleName}".`,
        CONTRACT_SEVERITY.WARNING,
        { candidates }
      );
    }
  }

  const versionMatch = findValue(
    moduleObject,
    contract.versionCandidates || []
  );

  if (RECOVERY_CONTRACTS_CONFIG.requireVersion) {
    if (!versionMatch) {
      addIssue(
        issues,
        "MODULE_VERSION_MISSING",
        `A version declaration is unavailable for "${moduleName}".`,
        CONTRACT_SEVERITY.WARNING,
        {
          candidates: contract.versionCandidates || []
        }
      );
    } else if (
      typeof versionMatch.value !== "string" ||
      versionMatch.value.trim().length === 0
    ) {
      addIssue(
        issues,
        "MODULE_VERSION_INVALID",
        `The version declaration for "${moduleName}" is invalid.`,
        CONTRACT_SEVERITY.WARNING,
        {
          field: versionMatch.name
        }
      );
    }
  }

  const blockerCount = issues.filter(
    (issue) => issue.severity === CONTRACT_SEVERITY.BLOCKER ||
      issue.severity === CONTRACT_SEVERITY.CRITICAL
  ).length;

  const warningCount = issues.filter(
    (issue) => issue.severity === CONTRACT_SEVERITY.WARNING
  ).length;

  const status = blockerCount > 0
    ? CONTRACT_STATUS.BLOCKED
    : warningCount > 0
      ? CONTRACT_STATUS.WARNING
      : CONTRACT_STATUS.PASS;

  return {
    moduleName,
    contractId: contract.id,
    status,
    valid: blockerCount === 0,
    version: versionMatch?.value || null,
    required: requiredResults,
    optional: optionalResults,
    counts: {
      required: Object.keys(requiredResults).length,
      requiredAvailable: Object.values(requiredResults)
        .filter((entry) => entry.available).length,
      optional: Object.keys(optionalResults).length,
      optionalAvailable: Object.values(optionalResults)
        .filter((entry) => entry.available).length,
      blockers: blockerCount,
      warnings: warningCount
    },
    issues,
    inspectedAt: now()
  };
}

/**
 * Validate a known return shape without invoking the source method.
 *
 * The caller must provide an actual result previously obtained from
 * the relevant module operation.
 */
export function validateRecoveryReturnShape(
  contractName,
  result
) {
  const definition = RECOVERY_RETURN_CONTRACTS[contractName];

  if (!definition) {
    return {
      contractName,
      valid: false,
      status: CONTRACT_STATUS.BLOCKED,
      reason: "RETURN_CONTRACT_NOT_FOUND"
    };
  }

  if (!isObject(result)) {
    return {
      contractName,
      valid: false,
      status: CONTRACT_STATUS.BLOCKED,
      reason: "RESULT_NOT_OBJECT",
      description: definition.description
    };
  }

  const matchedAlternative = definition.requiredAny.find(
    (requiredKeys) => requiredKeys.every(
      (key) => Object.prototype.hasOwnProperty.call(result, key)
    )
  );

  if (!matchedAlternative) {
    return {
      contractName,
      valid: false,
      status: CONTRACT_STATUS.WARNING,
      reason: "EXPECTED_RESULT_FIELDS_NOT_FOUND",
      expectedAlternatives: definition.requiredAny,
      actualFields: Object.keys(result),
      description: definition.description
    };
  }

  return {
    contractName,
    valid: true,
    status: CONTRACT_STATUS.PASS,
    matchedFields: matchedAlternative,
    description: definition.description,
    checkedAt: now()
  };
}

/**
 * Validate the archive envelope and the relationship between
 * its declared fields and the persistence/schema modules.
 */
export function inspectArchiveContractCompatibility(
  persistenceModule,
  schemaModule
) {
  const issues = [];

  const schemaDefinition = findValue(
    schemaModule,
    ["ARCHIVE_SCHEMA"]
  );

  const archiveIntegrityField =
    schemaDefinition?.value?.optionalFields?.includes?.("integrity") ||
    schemaDefinition?.value?.allowedFields?.includes?.("integrity") ||
    schemaDefinition?.value?.fields?.integrity !== undefined;

  const persistenceCreate = findMethod(
    persistenceModule,
    ["createArchive"]
  );

  const persistenceVersion = findValue(
    persistenceModule,
    ["PERSISTENCE_VERSION"]
  );

  if (!persistenceCreate) {
    addIssue(
      issues,
      "ARCHIVE_CREATION_UNAVAILABLE",
      "Persistence does not expose createArchive().",
      CONTRACT_SEVERITY.BLOCKER
    );
  }

  if (!schemaDefinition) {
    addIssue(
      issues,
      "ARCHIVE_SCHEMA_UNAVAILABLE",
      "The schema module does not expose ARCHIVE_SCHEMA.",
      CONTRACT_SEVERITY.WARNING
    );
  } else if (!archiveIntegrityField) {
    addIssue(
      issues,
      "INTEGRITY_FIELD_NOT_DECLARED",
      "The persistence archive may contain an integrity field that is not declared by the archive schema.",
      CONTRACT_SEVERITY.WARNING,
      {
        field: "integrity",
        note: "Inspect the actual archive schema before enabling strict validation."
      }
    );
  }

  return {
    status: issues.some(
      (issue) => issue.severity === CONTRACT_SEVERITY.BLOCKER
    )
      ? CONTRACT_STATUS.BLOCKED
      : issues.length
        ? CONTRACT_STATUS.WARNING
        : CONTRACT_STATUS.PASS,
    persistenceVersion: persistenceVersion?.value || null,
    schemaAvailable: Boolean(schemaDefinition),
    integrityFieldDeclared: Boolean(archiveIntegrityField),
    issues,
    inspectedAt: now()
  };
}

/**
 * Cross-module recovery capability checks.
 *
 * This specifically distinguishes:
 *   1. Archive capture.
 *   2. Adapter registration.
 *   3. Snapshot availability.
 *   4. Restoration availability.
 *   5. Rollback availability.
 *
 * A module exposing a snapshot method does not automatically have
 * a restoration method.
 */
export function inspectRecoveryCapabilities(modules = {}) {
  const issues = [];
  const recovery = modules.recovery;
  const adapters = modules.adapters;
  const integration = modules.integration;

  const recoveryContract = contractRegistry.get("recovery");
  const adapterContract = contractRegistry.get("adapters");
  const integrationContract = contractRegistry.get("integration");

  const recoveryCapture = recoveryContract
    ? findMethod(
        recovery,
        recoveryContract.optional.captureArchive
      )
    : null;

  const integrationCapture = integrationContract
    ? findMethod(
        integration,
        integrationContract.optional.captureArchive
      )
    : null;

  const adapterStatus = adapterContract
    ? findMethod(
        adapters,
        adapterContract.required.adapterStatus
      )
    : null;

  const adapterValidation = adapterContract
    ? findMethod(
        adapters,
        adapterContract.required.validate
      )
    : null;

  if (
    RECOVERY_CONTRACTS_CONFIG.requireCaptureCapability &&
    !recoveryCapture &&
    !integrationCapture
  ) {
    addIssue(
      issues,
      "ARCHIVE_CAPTURE_UNAVAILABLE",
      "No archive-capture capability was discovered in the recovery or integration modules.",
      CONTRACT_SEVERITY.BLOCKER
    );
  }

  if (!adapterStatus || !adapterValidation) {
    addIssue(
      issues,
      "ADAPTER_INSPECTION_INCOMPLETE",
      "The adapter subsystem does not expose both status inspection and adapter validation.",
      CONTRACT_SEVERITY.WARNING
    );
  }

  const adapterInspection = adapters
    ? inspectModuleContract(
        "adapters",
        adapters,
        adapterContract
      )
    : null;

  const adapterReports = [];

  if (adapterInspection?.required) {
    for (const [name, capability] of Object.entries(
      adapterInspection.required
    )) {
      adapterReports.push({
        capability: name,
        available: capability.available
      });
    }
  }

  /*
   * Snapshot and restore support is assessed separately.
   * This module does not infer restoration from reset methods.
   */
  const engineNames = [
    "state",
    "crio",
    "diagnostics",
    "provenance",
    "ledger",
    "eventBridge"
  ];

  const engineCapabilities = {};

  for (const engineName of engineNames) {
    const engineModule = modules[engineName];

    const snapshot = engineModule
      ? findMethod(engineModule, [
          `get${engineName[0].toUpperCase()}${engineName.slice(1)}Snapshot`,
          "getStateSnapshot",
          "getCRIOSnapshot",
          "getDiagnosticsSnapshot",
          "getProvenanceSnapshot",
          "getLedgerSnapshot",
          "getEventBridgeSnapshot",
          "getPersistenceSnapshot",
          "snapshot"
        ])
      : null;

    const restore = engineModule
      ? findMethod(engineModule, [
          `restore${engineName[0].toUpperCase()}${engineName.slice(1)}Snapshot`,
          "restoreStateSnapshot",
          "restoreStateEngine",
          "restoreState",
          "restoreCRIOSnapshot",
          "restoreCRIOEngine",
          "restoreCRIO",
          "restoreDiagnosticsSnapshot",
          "restoreDiagnostics",
          "restoreProvenanceSnapshot",
          "restoreProvenance",
          "restoreLedgerSnapshot",
          "restoreLedger",
          "restoreEventBridgeSnapshot",
          "restoreEventBridge"
        ])
      : null;

    const rollback = engineModule
      ? findMethod(engineModule, [
          `rollback${engineName[0].toUpperCase()}${engineName.slice(1)}`,
          "rollback",
          "restorePreviousSnapshot"
        ])
      : null;

    engineCapabilities[engineName] = {
      moduleAvailable: Boolean(engineModule),
      snapshotAvailable: Boolean(snapshot),
      snapshotMethod: snapshot?.name || null,
      restoreAvailable: Boolean(restore),
      restoreMethod: restore?.name || null,
      rollbackAvailable: Boolean(rollback),
      rollbackMethod: rollback?.name || null
    };

    if (engineModule && !snapshot) {
      addIssue(
        issues,
        "ENGINE_SNAPSHOT_UNAVAILABLE",
        `No recognized snapshot method was found for "${engineName}".`,
        CONTRACT_SEVERITY.WARNING
      );
    }

    if (
      engineModule &&
      RECOVERY_CONTRACTS_CONFIG.requireRestorationCapability &&
      !restore
    ) {
      addIssue(
        issues,
        "ENGINE_RESTORE_UNAVAILABLE",
        `No explicit restoration method was found for "${engineName}".`,
        CONTRACT_SEVERITY.BLOCKER
      );
    }

    if (
      engineModule &&
      RECOVERY_CONTRACTS_CONFIG.requireRollbackCapability &&
      !rollback
    ) {
      addIssue(
        issues,
        "ENGINE_ROLLBACK_UNAVAILABLE",
        `No explicit rollback method was found for "${engineName}".`,
        CONTRACT_SEVERITY.WARNING
      );
    }
  }

  const blockers = issues.filter(
    (issue) =>
      issue.severity === CONTRACT_SEVERITY.BLOCKER ||
      issue.severity === CONTRACT_SEVERITY.CRITICAL
  ).length;

  const warnings = issues.filter(
    (issue) => issue.severity === CONTRACT_SEVERITY.WARNING
  ).length;

  return {
    status: blockers > 0
      ? CONTRACT_STATUS.BLOCKED
      : warnings > 0
        ? CONTRACT_STATUS.WARNING
        : CONTRACT_STATUS.PASS,
    capture: {
      recoveryAvailable: Boolean(recoveryCapture),
      integrationAvailable: Boolean(integrationCapture),
      recoveryMethod: recoveryCapture?.name || null,
      integrationMethod: integrationCapture?.name || null
    },
    adapterReports,
    engines: engineCapabilities,
    counts: {
      enginesInspected: engineNames.filter(
        (name) => Boolean(modules[name])
      ).length,
      snapshotAvailable: Object.values(engineCapabilities)
        .filter((entry) => entry.snapshotAvailable).length,
      restoreAvailable: Object.values(engineCapabilities)
        .filter((entry) => entry.restoreAvailable).length,
      rollbackAvailable: Object.values(engineCapabilities)
        .filter((entry) => entry.rollbackAvailable).length,
      blockers,
      warnings
    },
    issues,
    inspectedAt: now()
  };
}

/**
 * Inspect every registered recovery module.
 *
 * Expected input:
 * {
 *   persistence,
 *   schema,
 *   adapters,
 *   recovery,
 *   integration,
 *   state,
 *   crio,
 *   diagnostics,
 *   provenance,
 *   ledger,
 *   eventBridge
 * }
 */
export function validateRecoverySubsystem(modules = {}) {
  const moduleReports = {};
  const issues = [];

  for (const moduleName of CONTRACT_MODULES) {
    const moduleObject = modules[moduleName];

    const report = inspectModuleContract(
      moduleName,
      moduleObject
    );

    moduleReports[moduleName] = report;

    for (const issue of report.issues || []) {
      issues.push({
        moduleName,
        ...issue
      });
    }
  }

  const archiveCompatibility = inspectArchiveContractCompatibility(
    modules.persistence,
    modules.schema
  );

  for (const issue of archiveCompatibility.issues) {
    issues.push({
      moduleName: "archiveCompatibility",
      ...issue
    });
  }

  const capabilities = inspectRecoveryCapabilities(modules);

  for (const issue of capabilities.issues) {
    issues.push({
      moduleName: "recoveryCapabilities",
      ...issue
    });
  }

  const blockers = issues.filter(
    (issue) =>
      issue.severity === CONTRACT_SEVERITY.BLOCKER ||
      issue.severity === CONTRACT_SEVERITY.CRITICAL
  ).length;

  const warnings = issues.filter(
    (issue) => issue.severity === CONTRACT_SEVERITY.WARNING
  ).length;

  const status = blockers > 0
    ? CONTRACT_STATUS.BLOCKED
    : warnings > 0
      ? CONTRACT_STATUS.WARNING
      : CONTRACT_STATUS.PASS;

  validationSequence += 1;

  const report = {
    id: createId("RECOVERY-VALIDATION", validationSequence),
    module: RECOVERY_CONTRACTS_ID,
    version: RECOVERY_CONTRACTS_VERSION,
    status,
    valid: blockers === 0,
    modules: moduleReports,
    archiveCompatibility,
    capabilities,
    counts: {
      modulesInspected: CONTRACT_MODULES.filter(
        (name) => Boolean(modules[name])
      ).length,
      modulesPassed: Object.values(moduleReports)
        .filter((entry) => entry.status === CONTRACT_STATUS.PASS).length,
      modulesWithWarnings: Object.values(moduleReports)
        .filter((entry) => entry.status === CONTRACT_STATUS.WARNING).length,
      modulesBlocked: Object.values(moduleReports)
        .filter((entry) => entry.status === CONTRACT_STATUS.BLOCKED).length,
      blockers,
      warnings
    },
    issues,
    validatedAt: now()
  };

  recordHistory(
    validationHistory,
    report,
    RECOVERY_CONTRACTS_CONFIG.maximumHistoryEntries
  );

  return safeClone(report);
}

export function inspectRecoverySubsystem(modules = {}) {
  inspectionSequence += 1;

  const report = {
    id: createId("RECOVERY-INSPECTION", inspectionSequence),
    module: RECOVERY_CONTRACTS_ID,
    version: RECOVERY_CONTRACTS_VERSION,
    timestamp: now(),
    modules: {},
    capabilities: inspectRecoveryCapabilities(modules)
  };

  for (const moduleName of CONTRACT_MODULES) {
    report.modules[moduleName] = inspectModuleContract(
      moduleName,
      modules[moduleName]
    );
  }

  recordHistory(
    inspectionHistory,
    report,
    RECOVERY_CONTRACTS_CONFIG.maximumHistoryEntries
  );

  return safeClone(report);
}

export function validateRecoveryContractRegistry() {
  const issues = [];

  for (const moduleName of CONTRACT_MODULES) {
    if (!contractRegistry.has(moduleName)) {
      addIssue(
        issues,
        "BUILT_IN_CONTRACT_MISSING",
        `Built-in contract "${moduleName}" is not registered.`,
        CONTRACT_SEVERITY.CRITICAL
      );
    }
  }

  for (const [moduleName, contract] of contractRegistry.entries()) {
    if (!contract.id) {
      addIssue(
        issues,
        "CONTRACT_ID_MISSING",
        `Contract "${moduleName}" has no identifier.`,
        CONTRACT_SEVERITY.BLOCKER
      );
    }

    if (
      !isPlainObject(contract.required) ||
      !isPlainObject(contract.optional)
    ) {
      addIssue(
        issues,
        "CONTRACT_GROUP_INVALID",
        `Contract "${moduleName}" has an invalid method group.`,
        CONTRACT_SEVERITY.BLOCKER
      );
    }
  }

  const blockers = issues.filter(
    (issue) =>
      issue.severity === CONTRACT_SEVERITY.BLOCKER ||
      issue.severity === CONTRACT_SEVERITY.CRITICAL
  ).length;

  return {
    valid: blockers === 0,
    status: blockers > 0
      ? CONTRACT_STATUS.BLOCKED
      : issues.length
        ? CONTRACT_STATUS.WARNING
        : CONTRACT_STATUS.PASS,
    registeredContracts: contractRegistry.size,
    issues,
    validatedAt: now()
  };
}

export function getRecoveryContractHistory() {
  return safeClone(contractHistory);
}

export function getRecoveryInspectionHistory() {
  return safeClone(inspectionHistory);
}

export function getRecoveryValidationHistory() {
  return safeClone(validationHistory);
}

export function getRecoveryContractsSnapshot() {
  return {
    id: RECOVERY_CONTRACTS_ID,
    version: RECOVERY_CONTRACTS_VERSION,
    timestamp: now(),
    registry: listRecoveryContracts(),
    history: {
      contracts: getRecoveryContractHistory(),
      inspections: getRecoveryInspectionHistory(),
      validations: getRecoveryValidationHistory()
    },
    counts: {
      registeredContracts: contractRegistry.size,
      contractEvents: contractHistory.length,
      inspections: inspectionHistory.length,
      validations: validationHistory.length
    }
  };
}

export function resetRecoveryContracts(options = {}) {
  const preserveBuiltIns = options.preserveBuiltIns !== false;
  const preserveHistory = options.preserveHistory === true;

  contractRegistry.clear();

  if (preserveBuiltIns) {
    for (const [moduleName, contract] of Object.entries(
      RECOVERY_INTERFACE_CONTRACTS
    )) {
      contractRegistry.set(
        moduleName,
        normalizeContractDefinition(contract)
      );
    }
  }

  if (!preserveHistory) {
    contractHistory.length = 0;
    inspectionHistory.length = 0;
    validationHistory.length = 0;

    contractSequence = 0;
    inspectionSequence = 0;
    validationSequence = 0;
  }

  return {
    reset: true,
    preserveBuiltIns,
    preserveHistory,
    registeredContracts: contractRegistry.size,
    timestamp: now()
  };
}

export const CMGRecoveryContracts = Object.freeze({
  version: RECOVERY_CONTRACTS_VERSION,
  id: RECOVERY_CONTRACTS_ID,

  register: registerRecoveryContract,
  unregister: unregisterRecoveryContract,
  get: getRecoveryContract,
  list: listRecoveryContracts,

  inspectModule: inspectModuleContract,
  inspectSubsystem: inspectRecoverySubsystem,
  inspectCapabilities: inspectRecoveryCapabilities,
  inspectArchiveCompatibility: inspectArchiveContractCompatibility,

  validateReturnShape: validateRecoveryReturnShape,
  validateSubsystem: validateRecoverySubsystem,
  validateRegistry: validateRecoveryContractRegistry,

  getContractHistory: getRecoveryContractHistory,
  getInspectionHistory: getRecoveryInspectionHistory,
  getValidationHistory: getRecoveryValidationHistory,

  snapshot: getRecoveryContractsSnapshot,
  reset: resetRecoveryContracts
});

export default CMGRecoveryContracts;
