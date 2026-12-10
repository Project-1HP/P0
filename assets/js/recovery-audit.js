
/**
 * CMG — Recovery Audit
 * File: assets/js/recovery-audit.js
 *
 * Purpose:
 *   Consolidate recovery subsystem verification into one auditable report.
 *
 * Audit domains:
 *   01. Recovery contract registry
 *   02. Persistence availability
 *   03. Archive integrity
 *   04. Archive schema compatibility
 *   05. Adapter coverage
 *   06. Snapshot readiness
 *   07. Restoration readiness
 *   08. Rollback readiness
 *   09. Migration readiness
 *   10. Operation traceability
 *
 * Safety:
 *   - No destructive operations.
 *   - No archive restoration.
 *   - No migration execution.
 *   - No automatic promotion of warnings to PASS.
 *   - No assumption that checksums establish authenticity.
 *
 * Dependencies:
 *   recovery-contracts.js
 *
 * All other modules are injected by the caller.
 */

import {
  CONTRACT_STATUS,
  CONTRACT_SEVERITY,
  inspectModuleContract,
  inspectRecoveryCapabilities,
  inspectArchiveContractCompatibility,
  validateRecoverySubsystem,
  validateRecoveryContractRegistry
} from "./recovery-contracts.js";

export const RECOVERY_AUDIT_VERSION = "1.0.0";
export const RECOVERY_AUDIT_ID = "CMG-RECOVERY-AUDIT";

export const RECOVERY_AUDIT_CONFIG = Object.freeze({
  requireArchive: false,
  requireChecksum: true,
  requireSchemaValidation: true,
  requireAllEngineSnapshots: true,
  requireAllEngineRestoration: true,
  requireRollback: false,
  requireMigrationSupport: true,
  requireOperationHistory: true,
  requireExplicitExecutionAuthorization: true,
  inspectUnknownArchiveFields: true,
  maximumHistoryEntries: 500
});

export const AUDIT_STATUS = Object.freeze({
  PASS: "PASS",
  WARNING: "WARNING",
  BLOCKED: "BLOCKED",
  UNVERIFIED: "UNVERIFIED",
  ERROR: "ERROR"
});

export const AUDIT_DOMAINS = Object.freeze({
  CONTRACTS: "01_CONTRACTS",
  PERSISTENCE: "02_PERSISTENCE",
  ARCHIVE_INTEGRITY: "03_ARCHIVE_INTEGRITY",
  SCHEMA: "04_SCHEMA",
  ADAPTERS: "05_ADAPTERS",
  SNAPSHOTS: "06_SNAPSHOTS",
  RESTORATION: "07_RESTORATION",
  ROLLBACK: "08_ROLLBACK",
  MIGRATION: "09_MIGRATION",
  TRACEABILITY: "10_TRACEABILITY"
});

const auditHistory = [];
const domainHistory = new Map();

let auditSequence = 0;
let domainSequence = 0;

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

function safeClone(value) {
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(value);
    } catch {
      // Fall through.
    }
  }

  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return null;
  }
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

function resolveMethod(moduleObject, candidates) {
  if (!moduleObject) {
    return null;
  }

  const targets = [moduleObject];

  if (
    moduleObject.default &&
    (typeof moduleObject.default === "object" ||
      typeof moduleObject.default === "function")
  ) {
    targets.push(moduleObject.default);
  }

  for (const candidate of candidates) {
    for (const target of targets) {
      let current = target;

      while (current) {
        if (
          Object.prototype.hasOwnProperty.call(current, candidate) &&
          typeof current[candidate] === "function"
        ) {
          return {
            name: candidate,
            method: current[candidate],
            target
          };
        }

        current = Object.getPrototypeOf(current);
      }
    }
  }

  return null;
}

function resolveValue(moduleObject, candidates) {
  if (!moduleObject) {
    return null;
  }

  const targets = [moduleObject];

  if (isObject(moduleObject.default)) {
    targets.push(moduleObject.default);
  }

  for (const candidate of candidates) {
    for (const target of targets) {
      if (candidate in target) {
        return {
          name: candidate,
          value: target[candidate]
        };
      }
    }
  }

  return null;
}

function classifyIssues(issues) {
  const blockers = issues.filter(
    (issue) =>
      issue.severity === CONTRACT_SEVERITY.BLOCKER ||
      issue.severity === CONTRACT_SEVERITY.CRITICAL
  ).length;

  const warnings = issues.filter(
    (issue) => issue.severity === CONTRACT_SEVERITY.WARNING
  ).length;

  return {
    blockers,
    warnings,
    status: blockers > 0
      ? AUDIT_STATUS.BLOCKED
      : warnings > 0
        ? AUDIT_STATUS.WARNING
        : AUDIT_STATUS.PASS
  };
}

function recordDomain(domain, report) {
  domainSequence += 1;

  const record = {
    id: createId("RECOVERY-DOMAIN", domainSequence),
    domain,
    status: report.status,
    timestamp: now(),
    report: safeClone(report)
  };

  const history = domainHistory.get(domain) || [];

  history.push(record);

  if (history.length > RECOVERY_AUDIT_CONFIG.maximumHistoryEntries) {
    history.splice(
      0,
      history.length - RECOVERY_AUDIT_CONFIG.maximumHistoryEntries
    );
  }

  domainHistory.set(domain, history);

  return record;
}

function createDomainReport(domain, checks, issues = []) {
  const classification = classifyIssues(issues);

  const report = {
    domain,
    status: classification.status,
    valid: classification.blockers === 0,
    checks,
    counts: {
      checks: Object.keys(checks).length,
      passed: Object.values(checks).filter(
        (check) => check.status === AUDIT_STATUS.PASS
      ).length,
      warnings: Object.values(checks).filter(
        (check) => check.status === AUDIT_STATUS.WARNING
      ).length,
      blocked: Object.values(checks).filter(
        (check) => check.status === AUDIT_STATUS.BLOCKED
      ).length,
      blockers: classification.blockers,
      issues: issues.length
    },
    issues,
    auditedAt: now()
  };

  recordDomain(domain, report);

  return report;
}

function checkAvailability(
  moduleObject,
  methodCandidates,
  capabilityName
) {
  const match = resolveMethod(moduleObject, methodCandidates);

  return {
    capability: capabilityName,
    available: Boolean(match),
    method: match?.name || null,
    status: match ? AUDIT_STATUS.PASS : AUDIT_STATUS.BLOCKED
  };
}

/*
 * 01 — Contract registry
 */

export function auditRecoveryContracts(modules = {}) {
  const registry = validateRecoveryContractRegistry();

  const subsystem = validateRecoverySubsystem(modules);

  const issues = [];

  if (!registry.valid) {
    addIssue(
      issues,
      "CONTRACT_REGISTRY_INVALID",
      "The recovery contract registry contains invalid or missing definitions.",
      CONTRACT_SEVERITY.BLOCKER,
      registry.issues
    );
  }

  if (!subsystem.valid) {
    addIssue(
      issues,
      "RECOVERY_SUBSYSTEM_CONTRACT_FAILURE",
      "One or more recovery subsystem modules do not satisfy their registered contracts.",
      CONTRACT_SEVERITY.BLOCKER,
      subsystem.issues
    );
  }

  return createDomainReport(
    AUDIT_DOMAINS.CONTRACTS,
    {
      registry: {
        status: registry.status,
        valid: registry.valid,
        registeredContracts: registry.registeredContracts
      },
      subsystem: {
        status: subsystem.status,
        valid: subsystem.valid,
        counts: subsystem.counts
      }
    },
    issues
  );
}

/*
 * 02 — Persistence availability
 */

export function auditPersistence(modules = {}) {
  const persistence = modules.persistence;

  const checks = {
    initialize: checkAvailability(
      persistence,
      ["initializePersistence"],
      "initialize"
    ),
    createArchive: checkAvailability(
      persistence,
      ["createArchive"],
      "createArchive"
    ),
    validateArchive: checkAvailability(
      persistence,
      ["validateArchive"],
      "validateArchive"
    ),
    saveArchive: checkAvailability(
      persistence,
      ["saveArchive"],
      "saveArchive"
    ),
    getArchive: checkAvailability(
      persistence,
      ["getArchive"],
      "getArchive"
    ),
    listArchives: checkAvailability(
      persistence,
      ["listArchives"],
      "listArchives"
    ),
    deleteArchive: checkAvailability(
      persistence,
      ["deleteArchive"],
      "deleteArchive"
    )
  };

  const issues = [];

  for (const [name, check] of Object.entries(checks)) {
    if (!check.available) {
      addIssue(
        issues,
        "PERSISTENCE_METHOD_MISSING",
        `Persistence capability "${name}" is unavailable.`,
        CONTRACT_SEVERITY.BLOCKER
      );
    }
  }

  return createDomainReport(
    AUDIT_DOMAINS.PERSISTENCE,
    checks,
    issues
  );
}

/*
 * 03 — Archive integrity
 *
 * This domain validates available mechanisms and optionally
 * inspects an actual archive supplied by the caller.
 */

export function auditArchiveIntegrity(
  modules = {},
  archive = null
) {
  const persistence = modules.persistence;

  const checksumCreation = checkAvailability(
    persistence,
    ["createArchiveChecksum"],
    "checksumCreation"
  );

  const checksumVerification = checkAvailability(
    persistence,
    ["verifyArchiveChecksum"],
    "checksumVerification"
  );

  const archiveValidation = checkAvailability(
    persistence,
    ["validateArchive"],
    "archiveValidation"
  );

  const issues = [];

  if (
    RECOVERY_AUDIT_CONFIG.requireChecksum &&
    (!checksumCreation.available || !checksumVerification.available)
  ) {
    addIssue(
      issues,
      "CHECKSUM_CAPABILITY_INCOMPLETE",
      "Archive checksum creation and verification are not both available.",
      CONTRACT_SEVERITY.BLOCKER
    );
  }

  let archiveInspection = {
    supplied: Boolean(archive),
    inspected: false,
    valid: null,
    checksumVerified: null
  };

  if (archive) {
    if (!isObject(archive)) {
      addIssue(
        issues,
        "ARCHIVE_OBJECT_INVALID",
        "The supplied archive is not an object.",
        CONTRACT_SEVERITY.BLOCKER
      );

      archiveInspection.valid = false;
    } else {
      archiveInspection.inspected = true;

      const verify = resolveMethod(
        persistence,
        ["verifyArchiveChecksum"]
      );

      const validate = resolveMethod(
        persistence,
        ["validateArchive"]
      );

      /*
       * Only invoke validators when an actual archive has been
       * supplied. Never invoke save, delete, migration, or restore.
       *
       * Validators may have different options or return shapes.
       * Exceptions are captured rather than hidden.
       */
      if (verify) {
        try {
          const result = verify.method.call(
            verify.target,
            archive
          );

          archiveInspection.checksumResult = safeClone(result);

          archiveInspection.checksumVerified =
            result === true ||
            result?.valid === true ||
            result?.verified === true;
        } catch (error) {
          archiveInspection.checksumError = String(error?.message || error);
          addIssue(
            issues,
            "CHECKSUM_VALIDATION_EXCEPTION",
            "Archive checksum verification raised an exception.",
            CONTRACT_SEVERITY.BLOCKER
          );
        }
      } else {
        archiveInspection.checksumVerified = false;
      }

      if (validate) {
        try {
          const result = validate.method.call(
            validate.target,
            archive
          );

          archiveInspection.validationResult = safeClone(result);

          archiveInspection.valid =
            result === true ||
            result?.valid === true ||
            result?.isValid === true;
        } catch (error) {
          archiveInspection.validationError = String(
            error?.message || error
          );

          addIssue(
            issues,
            "ARCHIVE_VALIDATION_EXCEPTION",
            "Archive validation raised an exception.",
            CONTRACT_SEVERITY.BLOCKER
          );
        }
      } else {
        archiveInspection.valid = false;
      }

      if (archiveInspection.valid === false) {
        addIssue(
          issues,
          "ARCHIVE_VALIDATION_FAILED",
          "The supplied archive did not pass its validation method.",
          CONTRACT_SEVERITY.BLOCKER
        );
      }

      if (
        RECOVERY_AUDIT_CONFIG.requireChecksum &&
        archiveInspection.checksumVerified !== true
      ) {
        addIssue(
          issues,
          "ARCHIVE_CHECKSUM_UNVERIFIED",
          "The supplied archive checksum could not be confirmed.",
          CONTRACT_SEVERITY.BLOCKER
        );
      }
    }
  } else {
    addIssue(
      issues,
      "ARCHIVE_NOT_SUPPLIED",
      "No actual archive was supplied; archive-level integrity remains unverified.",
      RECOVERY_AUDIT_CONFIG.requireArchive
        ? CONTRACT_SEVERITY.BLOCKER
        : CONTRACT_SEVERITY.WARNING
    );
  }

  return createDomainReport(
    AUDIT_DOMAINS.ARCHIVE_INTEGRITY,
    {
      checksumCreation,
      checksumVerification,
      archiveValidation,
      archiveInspection: {
        status: archiveInspection.valid === true &&
          (
            !RECOVERY_AUDIT_CONFIG.requireChecksum ||
            archiveInspection.checksumVerified === true
          )
          ? AUDIT_STATUS.PASS
          : archiveInspection.supplied
            ? AUDIT_STATUS.BLOCKED
            : AUDIT_STATUS.UNVERIFIED,
        ...archiveInspection
      }
    },
    issues
  );
}

/*
 * 04 — Schema compatibility
 */

export function auditRecoverySchema(
  modules = {},
  archive = null
) {
  const schema = modules.schema;

  const checks = {
    validateArchive: checkAvailability(
      schema,
      ["validateRecoveryArchiveSchema"],
      "validateArchive"
    ),
    compatibility: checkAvailability(
      schema,
      ["compareSchemaCompatibility"],
      "compatibility"
    ),
    createMigrationPlan: checkAvailability(
      schema,
      ["createMigrationPlan"],
      "createMigrationPlan"
    ),
    executeMigrationPlan: checkAvailability(
      schema,
      ["executeMigrationPlan"],
      "executeMigrationPlan"
    ),
    validateMigratedArchive: checkAvailability(
      schema,
      ["validateMigratedArchive"],
      "validateMigratedArchive"
    )
  };

  const issues = [];

  for (const [name, check] of Object.entries(checks)) {
    if (!check.available) {
      const required = name !== "compatibility";

      addIssue(
        issues,
        "SCHEMA_CAPABILITY_MISSING",
        `Schema capability "${name}" is unavailable.`,
        required
          ? CONTRACT_SEVERITY.BLOCKER
          : CONTRACT_SEVERITY.WARNING
      );
    }
  }

  let archiveResult = null;

  if (archive && checks.validateArchive.available) {
    const method = resolveMethod(
      schema,
      ["validateRecoveryArchiveSchema"]
    );

    try {
      archiveResult = method.method.call(
        method.target,
        archive
      );

      if (
        archiveResult?.valid === false ||
        archiveResult?.status === "invalid"
      ) {
        addIssue(
          issues,
          "ARCHIVE_SCHEMA_REJECTED",
          "The supplied archive failed schema validation.",
          CONTRACT_SEVERITY.BLOCKER
        );
      }
    } catch (error) {
      addIssue(
        issues,
        "SCHEMA_VALIDATION_EXCEPTION",
        "Archive schema validation raised an exception.",
        CONTRACT_SEVERITY.BLOCKER,
        { message: String(error?.message || error) }
      );
    }
  } else if (!archive) {
    addIssue(
      issues,
      "SCHEMA_ARCHIVE_NOT_SUPPLIED",
      "Schema capability is inspected, but no archive was supplied for validation.",
      CONTRACT_SEVERITY.WARNING
    );
  }

  return createDomainReport(
    AUDIT_DOMAINS.SCHEMA,
    {
      ...checks,
      archiveResult: {
        status: archiveResult
          ? AUDIT_STATUS.UNVERIFIED
          : AUDIT_STATUS.UNVERIFIED,
        result: safeClone(archiveResult)
      }
    },
    issues
  );
}

/*
 * 05 — Adapter coverage
 */

export function auditRecoveryAdapters(modules = {}) {
  const adapters = modules.adapters;

  const checks = {
    registerBuiltIns: checkAvailability(
      adapters,
      ["registerBuiltInRecoveryAdapters"],
      "registerBuiltIns"
    ),
    initialize: checkAvailability(
      adapters,
      ["initializeRecoveryAdapters"],
      "initialize"
    ),
    inspect: checkAvailability(
      adapters,
      ["inspectBuiltInRecoveryInterfaces"],
      "inspect"
    ),
    status: checkAvailability(
      adapters,
      ["getBuiltInAdapterStatus"],
      "status"
    ),
    validate: checkAvailability(
      adapters,
      ["validateBuiltInRecoveryAdapters"],
      "validate"
    )
  };

  const issues = [];

  for (const [name, check] of Object.entries(checks)) {
    if (!check.available) {
      addIssue(
        issues,
        "ADAPTER_INTERFACE_MISSING",
        `Recovery adapter capability "${name}" is unavailable.`,
        CONTRACT_SEVERITY.BLOCKER
      );
    }
  }

  let inspection = null;

  const inspect = resolveMethod(
    adapters,
    ["inspectBuiltInRecoveryInterfaces"]
  );

  if (inspect) {
    try {
      inspection = inspect.method.call(inspect.target);

      if (!isObject(inspection)) {
        addIssue(
          issues,
          "ADAPTER_INSPECTION_RESULT_INVALID",
          "Adapter inspection did not return an object.",
          CONTRACT_SEVERITY.WARNING
        );
      }
    } catch (error) {
      addIssue(
        issues,
        "ADAPTER_INSPECTION_EXCEPTION",
        "Adapter inspection raised an exception.",
        CONTRACT_SEVERITY.BLOCKER,
        { message: String(error?.message || error) }
      );
    }
  }

  return createDomainReport(
    AUDIT_DOMAINS.ADAPTERS,
    {
      ...checks,
      inspection: {
        status: inspection
          ? AUDIT_STATUS.UNVERIFIED
          : AUDIT_STATUS.UNVERIFIED,
        result: safeClone(inspection)
      }
    },
    issues
  );
}

/*
 * 06 / 07 / 08 — Engine snapshot, restoration, and rollback readiness
 */

const ENGINE_MODULE_NAMES = Object.freeze([
  "state",
  "crio",
  "diagnostics",
  "provenance",
  "ledger",
  "eventBridge"
]);

const ENGINE_METHOD_CANDIDATES = Object.freeze({
  state: Object.freeze({
    snapshot: ["getStateSnapshot", "snapshot"],
    restore: [
      "restoreStateSnapshot",
      "restoreStateEngine",
      "restoreState"
    ],
    rollback: ["rollbackState", "rollback"]
  }),
  crio: Object.freeze({
    snapshot: ["getCRIOSnapshot", "snapshot"],
    restore: [
      "restoreCRIOSnapshot",
      "restoreCRIOEngine",
      "restoreCRIO"
    ],
    rollback: ["rollbackCRIO", "rollback"]
  }),
  diagnostics: Object.freeze({
    snapshot: ["getDiagnosticsSnapshot", "snapshot"],
    restore: [
      "restoreDiagnosticsSnapshot",
      "restoreDiagnostics"
    ],
    rollback: ["rollbackDiagnostics", "rollback"]
  }),
  provenance: Object.freeze({
    snapshot: ["getProvenanceSnapshot", "snapshot"],
    restore: [
      "restoreProvenanceSnapshot",
      "restoreProvenance"
    ],
    rollback: ["rollbackProvenance", "rollback"]
  }),
  ledger: Object.freeze({
    snapshot: ["getLedgerSnapshot", "snapshot"],
    restore: [
      "restoreLedgerSnapshot",
      "restoreLedger"
    ],
    rollback: ["rollbackLedger", "rollback"]
  }),
  eventBridge: Object.freeze({
    snapshot: ["getEventBridgeSnapshot", "snapshot"],
    restore: [
      "restoreEventBridgeSnapshot",
      "restoreEventBridge"
    ],
    rollback: ["rollbackEventBridge", "rollback"]
  })
});

function inspectEngineCapability(modules, capability) {
  const checks = {};
  const issues = [];

  for (const engineName of ENGINE_MODULE_NAMES) {
    const engineModule = modules[engineName];
    const candidates = ENGINE_METHOD_CANDIDATES[engineName];

    const method = resolveMethod(
      engineModule,
      candidates[capability]
