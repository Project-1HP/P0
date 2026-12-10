
/**
 * Community Modernization Grid
 * Recovery Integration
 *
 * Responsibilities:
 * - Coordinate recovery-related modules.
 * - Initialize persistence and built-in recovery adapters.
 * - Capture engine snapshots into versioned archives.
 * - Inspect and validate recovery archives.
 * - Plan and execute schema migrations.
 * - Execute explicitly authorized recovery operations.
 * - Preserve operation reports and unresolved failures.
 *
 * Limitations:
 * - Recovery remains dependent on engine restoration interfaces.
 * - Adapter availability does not establish restoration correctness.
 * - Persistence checksums are non-cryptographic.
 * - Multi-engine recovery is not an atomic transaction.
 */

import CMGRecovery from "./recovery.js";

import {
  validateRecoveryArchiveSchema,
  createMigrationPlan,
  executeMigrationPlan,
  validateMigratedArchive,
  validateMigrationPlan,
  RECOVERY_SCHEMA_VERSION
} from "./recovery-schema.js";

import CMGPersistence from "./persistence.js";

import {
  initializeRecoveryAdapters,
  registerBuiltInRecoveryAdapters,
  inspectBuiltInRecoveryInterfaces,
  getBuiltInAdapterStatus,
  validateBuiltInRecoveryAdapters
} from "./recovery-adapters.js";

export const RECOVERY_INTEGRATION_VERSION = "1.0.0";
export const RECOVERY_INTEGRATION_ID =
  "CMG-RECOVERY-INTEGRATION";

export const RECOVERY_INTEGRATION_CONFIG = Object.freeze({
  id: RECOVERY_INTEGRATION_ID,
  version: RECOVERY_INTEGRATION_VERSION,

  automaticInitialization: false,
  automaticRecovery: false,
  automaticMigration: false,

  validateBeforeCapture: true,
  validateBeforeRecovery: true,
  validateAfterRecovery: true,

  requireExplicitRecoveryAuthorization: true,
  preserveFailedReports: true,

  maximumHistoryEntries: 100
});

export const RECOVERY_INTEGRATION_STATUS = Object.freeze({
  UNINITIALIZED: "uninitialized",
  INITIALIZING: "initializing",
  READY: "ready",
  DEGRADED: "degraded",
  BLOCKED: "blocked",
  EXECUTING: "executing",
  COMPLETED: "completed",
  FAILED: "failed"
});

const integrationHistory = [];
const operationRegistry = new Map();

let integrationStatus =
  RECOVERY_INTEGRATION_STATUS.UNINITIALIZED;

let initializationReport = null;
let operationSequence = 0;

/* -------------------------------------------------------------------------- */
/* Utilities                                                                   */
/* -------------------------------------------------------------------------- */

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function isPlainObject(value) {
  if (!isObject(value)) return false;

  const prototype = Object.getPrototypeOf(value);

  return (
    prototype === Object.prototype ||
    prototype === null
  );
}

function nowISO() {
  return new Date().toISOString();
}

function createId(prefix = "RECOVERY") {
  operationSequence += 1;

  return [
    prefix,
    Date.now().toString(36),
    operationSequence.toString(36)
  ].join("-");
}

function cloneValue(value) {
  if (typeof structuredClone === "function") {
    return structuredClone(value);
  }

  return JSON.parse(JSON.stringify(value));
}

function recordHistory(entry) {
  integrationHistory.push({
    ...entry,
    recordedAt: nowISO()
  });

  while (
    integrationHistory.length >
    RECOVERY_INTEGRATION_CONFIG.maximumHistoryEntries
  ) {
    integrationHistory.shift();
  }
}

function createOperationReport(type, details = {}) {
  return {
    id: createId("RECOVERY-OP"),
    integration: RECOVERY_INTEGRATION_ID,
    integrationVersion: RECOVERY_INTEGRATION_VERSION,
    type,
    status: RECOVERY_INTEGRATION_STATUS.FAILED,
    success: false,
    startedAt: nowISO(),
    completedAt: null,
    details,
    errors: [],
    warnings: [],
    stages: []
  };
}

function addStage(report, stage, status, details = {}) {
  report.stages.push({
    stage,
    status,
    details,
    recordedAt: nowISO()
  });
}

function addError(report, code, message, details = {}) {
  report.errors.push({
    code,
    message,
    details
  });
}

function addWarning(report, code, message, details = {}) {
  report.warnings.push({
    code,
    message,
    details
  });
}

function completeReport(report, success, status) {
  report.success = Boolean(success);
  report.status = status;
  report.completedAt = nowISO();

  recordHistory({
    id: report.id,
    type: report.type,
    success: report.success,
    status: report.status,
    errorCount: report.errors.length,
    warningCount: report.warnings.length
  });

  operationRegistry.set(report.id, cloneValue(report));

  return report;
}

function getRecoverySnapshotMethods() {
  return {
    recovery: CMGRecovery,
    persistence: CMGPersistence
  };
}

/* -------------------------------------------------------------------------- */
/* Module availability                                                         */
/* -------------------------------------------------------------------------- */

export function inspectRecoveryDependencies() {
  const dependencies = [
    {
      id: "recovery",
      available: Boolean(
        CMGRecovery &&
        typeof CMGRecovery.inspectArchive === "function" &&
        typeof CMGRecovery.executeRecovery === "function"
      )
    },
    {
      id: "schema",
      available: typeof validateRecoveryArchiveSchema === "function"
    },
    {
      id: "persistence",
      available: Boolean(
        CMGPersistence &&
        typeof CMGPersistence.initialize === "function" &&
        typeof CMGPersistence.createArchive === "function" &&
        typeof CMGPersistence.saveArchive === "function"
      )
    },
    {
      id: "recoveryAdapters",
      available: typeof initializeRecoveryAdapters === "function"
    }
  ];

  return {
    valid: dependencies.every(item => item.available),
    dependencies,
    missing: dependencies
      .filter(item => !item.available)
      .map(item => item.id)
  };
}

/* -------------------------------------------------------------------------- */
/* Initialization                                                              */
/* -------------------------------------------------------------------------- */

export async function initializeRecoveryIntegration(options = {}) {
  integrationStatus =
    RECOVERY_INTEGRATION_STATUS.INITIALIZING;

  const report = createOperationReport(
    "initialize",
    {
      requestedAdapter: options.storageAdapterId ?? null
    }
  );

  const dependencies = inspectRecoveryDependencies();

  addStage(
    report,
    "dependency-inspection",
    dependencies.valid ? "passed" : "failed",
    dependencies
  );

  if (!dependencies.valid) {
    addError(
      report,
      "DEPENDENCY_FAILURE",
      "One or more recovery dependencies are unavailable.",
      dependencies
    );

    integrationStatus =
      RECOVERY_INTEGRATION_STATUS.BLOCKED;

    initializationReport = completeReport(
      report,
      false,
      RECOVERY_INTEGRATION_STATUS.BLOCKED
    );

    return initializationReport;
  }

  try {
    const persistenceResult =
      await CMGPersistence.initialize({
        adapterId: options.storageAdapterId
      });

    addStage(
      report,
      "persistence-initialization",
      persistenceResult.initialized ? "passed" : "failed",
      persistenceResult
    );

    if (!persistenceResult.initialized) {
      addError(
        report,
        "PERSISTENCE_INITIALIZATION_FAILED",
        "Persistence could not be initialized.",
        persistenceResult
      );

      integrationStatus =
        RECOVERY_INTEGRATION_STATUS.BLOCKED;

      initializationReport = completeReport(
        report,
        false,
        RECOVERY_INTEGRATION_STATUS.BLOCKED
      );

      return initializationReport;
    }

    const adapterRegistration =
      registerBuiltInRecoveryAdapters();

    addStage(
      report,
      "adapter-registration",
      "completed",
      adapterRegistration
    );

    const adapterInitialization =
      initializeRecoveryAdapters();

    addStage(
      report,
      "adapter-initialization",
      "completed",
      adapterInitialization
    );

    const adapterStatus =
      getBuiltInAdapterStatus();

    const adapterValidation =
      validateBuiltInRecoveryAdapters();

    addStage(
      report,
      "adapter-validation",
      adapterValidation.valid ? "passed" : "warning",
      adapterValidation
    );

    if (!adapterValidation.valid) {
      addWarning(
        report,
        "ADAPTERS_NOT_FULLY_AVAILABLE",
        "One or more engines do not expose complete recovery interfaces.",
        adapterStatus
      );
    }

    const recoveryValidation =
      typeof CMGRecovery.validate === "function"
        ? CMGRecovery.validate()
        : null;

    addStage(
      report,
      "recovery-engine-validation",
      recoveryValidation?.valid ? "passed" : "warning",
      recoveryValidation
    );

    if (recoveryValidation?.valid === false) {
      addWarning(
        report,
        "RECOVERY_ENGINE_VALIDATION_WARNING",
        "Recovery engine validation reported issues.",
        recoveryValidation
      );
    }

    const degraded =
      !adapterValidation.valid ||
      recoveryValidation?.valid === false;

    integrationStatus = degraded
      ? RECOVERY_INTEGRATION_STATUS.DEGRADED
      : RECOVERY_INTEGRATION_STATUS.READY;

    initializationReport = completeReport(
      report,
      true,
      integrationStatus
    );

    return initializationReport;
  } catch (error) {
    addError(
      report,
      "INITIALIZATION_EXCEPTION",
      error?.message ?? "Recovery initialization failed."
    );

    integrationStatus =
      RECOVERY_INTEGRATION_STATUS.FAILED;

    initializationReport = completeReport(
      report,
      false,
      RECOVERY_INTEGRATION_STATUS.FAILED
    );

    return initializationReport;
  }
}

/* -------------------------------------------------------------------------- */
/* Engine snapshot capture                                                      */
/* -------------------------------------------------------------------------- */

export function inspectEngineRecoveryInterfaces() {
  return inspectBuiltInRecoveryInterfaces();
}

export function getRecoveryAdapterStatus() {
  return getBuiltInAdapterStatus();
}

export function validateRecoveryAdapters() {
  return validateBuiltInRecoveryAdapters();
}

export async function captureRecoveryArchive(options = {}) {
  const report = createOperationReport(
    "capture-archive",
    {
      name: options.name ?? "CMG Recovery Archive"
    }
  );

  if (
    integrationStatus ===
    RECOVERY_INTEGRATION_STATUS.UNINITIALIZED
  ) {
    addWarning(
      report,
      "INTEGRATION_NOT_INITIALIZED",
      "Recovery integration has not been initialized."
    );

    const initialization =
      await initializeRecoveryIntegration(options);

    if (!initialization.success) {
      addError(
        report,
        "INITIALIZATION_REQUIRED",
        "Recovery integration could not initialize."
      );

      return completeReport(
        report,
        false,
        RECOVERY_INTEGRATION_STATUS.BLOCKED
      );
    }
  }

  try {
    const capture = CMGRecovery.captureArchive;

    if (typeof capture !== "function") {
      addError(
        report,
        "CAPTURE_INTERFACE_UNAVAILABLE",
        "Recovery engine does not expose captureArchive()."
      );

      return completeReport(
        report,
        false,
        RECOVERY_INTEGRATION_STATUS.BLOCKED
      );
    }

    const captureResult = await capture({
      name: options.name,
      metadata: {
        integration: RECOVERY_INTEGRATION_ID,
        integrationVersion: RECOVERY_INTEGRATION_VERSION,
        ...(isPlainObject(options.metadata)
          ? options.metadata
          : {})
      }
    });

    addStage(
      report,
      "engine-capture",
      captureResult?.success ? "passed" : "failed",
      captureResult
    );

    if (!captureResult?.success) {
      addError(
        report,
        "ENGINE_CAPTURE_FAILED",
        "Recovery engine did not confirm a successful capture.",
        captureResult
      );

      return completeReport(
        report,
        false,
        RECOVERY_INTEGRATION_STATUS.FAILED
      );
    }

    const archive =
      captureResult.archive ??
      captureResult.data ??
      null;

    if (!isPlainObject(archive)) {
      addError(
        report,
        "CAPTURE_ARCHIVE_MISSING",
        "Capture operation did not return an archive object."
      );

      return completeReport(
        report,
        false,
        RECOVERY_INTEGRATION_STATUS.FAILED
      );
    }

    const schemaValidation =
      validateRecoveryArchiveSchema(archive);

    addStage(
      report,
      "schema-validation",
      schemaValidation.valid ? "passed" : "failed",
      schemaValidation
    );

    if (
      RECOVERY_INTEGRATION_CONFIG.validateBeforeCapture &&
      !schemaValidation.valid
    ) {
      addError(
        report,
        "CAPTURE_SCHEMA_INVALID",
        "Captured archive does not satisfy the recovery schema.",
        schemaValidation
      );

      return completeReport(
        report,
        false,
        RECOVERY_INTEGRATION_STATUS.FAILED
      );
    }

    const saved = await CMGPersistence.saveArchive(
      archive,
      {
        validate: true
      }
    );

    addStage(
      report,
      "archive-storage",
      saved.saved ? "passed" : "failed",
      saved
    );

    if (!saved.saved) {
      addError(
        report,
        "ARCHIVE_SAVE_FAILED",
        "Captured archive could not be saved.",
        saved
      );

      return completeReport(
        report,
        false,
        RECOVERY_INTEGRATION_STATUS.FAILED
      );
    }

    report.archiveId = archive.id;
    report.archive = cloneValue(archive);
    report.validation = schemaValidation;
    report.storage = saved;

    return completeReport(
      report,
      true,
      RECOVERY_INTEGRATION_STATUS.COMPLETED
    );
  } catch (error) {
    addError(
      report,
      "CAPTURE_EXCEPTION",
      error?.message ?? "Archive capture failed."
    );

    return completeReport(
      report,
      false,
      RECOVERY_INTEGRATION_STATUS.FAILED
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Archive inspection                                                          */
/* -------------------------------------------------------------------------- */

export async function inspectRecoveryArchive(
  archiveId,
  options = {}
) {
  const report = createOperationReport(
    "inspect-archive",
    { archiveId }
  );

  try {
    const retrieval = await CMGPersistence.getArchive(
      archiveId,
      {
        validate: false
      }
    );

    addStage(
      report,
      "archive-retrieval",
      retrieval.found ? "passed" : "failed",
      {
        found: retrieval.found,
        status: retrieval.status
      }
    );

    if (!retrieval.found || !retrieval.archive) {
      addError(
        report,
        "ARCHIVE_NOT_FOUND",
        "Requested recovery archive could not be retrieved.",
        retrieval
      );

      return completeReport(
        report,
        false,
        RECOVERY_INTEGRATION_STATUS.FAILED
      );
    }

    const archive = retrieval.archive;

    const schemaValidation =
      validateRecoveryArchiveSchema(archive, options);

    addStage(
      report,
      "schema-validation",
      schemaValidation.valid ? "passed" : "failed",
      schemaValidation
    );

    const persistenceValidation =
      CMGPersistence.validateArchive(archive, options);

    addStage(
      report,
      "persistence-validation",
      persistenceValidation.valid ? "passed" : "failed",
      persistenceValidation
    );

    const recoveryInspection =
      typeof CMGRecovery.inspectArchive === "function"
        ? CMGRecovery.inspectArchive(archive)
        : null;

    addStage(
      report,
      "recovery-inspection",
      recoveryInspection ? "completed" : "unavailable",
      recoveryInspection
    );

    report.archiveId = archive.id;
    report.archive = archive;
    report.schemaValidation = schemaValidation;
    report.persistenceValidation = persistenceValidation;
    report.recoveryInspection = recoveryInspection;

    const valid =
      schemaValidation.valid &&
      persistenceValidation.valid;

    return completeReport(
      report,
      valid,
      valid
        ? RECOVERY_INTEGRATION_STATUS.COMPLETED
        : RECOVERY_INTEGRATION_STATUS.BLOCKED
    );
  } catch (error) {
    addError(
      report,
      "INSPECTION_EXCEPTION",
      error?.message ?? "Archive inspection failed."
    );

    return completeReport(
      report,
      false,
      RECOVERY_INTEGRATION_STATUS.FAILED
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Migration planning                                                          */
/* -------------------------------------------------------------------------- */

export async function planRecoveryMigration(
  archiveId,
  targetVersion = RECOVERY_SCHEMA_VERSION,
  options = {}
) {
  const report = createOperationReport(
    "plan-migration",
    {
      archiveId,
      targetVersion
    }
  );

  const retrieval = await CMGPersistence.getArchive(
    archiveId,
    {
      validate: false
    }
  );

  if (!retrieval.found || !retrieval.archive) {
    addError(
      report,
      "ARCHIVE_NOT_FOUND",
      "Cannot plan migration without a retrievable archive."
    );

    return completeReport(
      report,
      false,
      RECOVERY_INTEGRATION_STATUS.BLOCKED
    );
  }

  const archive = retrieval.archive;

  const schemaValidation =
    validateRecoveryArchiveSchema(archive);

  addStage(
    report,
    "source-schema-validation",
    schemaValidation.valid ? "passed" : "warning",
    schemaValidation
  );

  if (!schemaValidation.valid && options.allowInvalidSource !== true) {
    addError(
      report,
      "SOURCE_ARCHIVE_INVALID",
      "Migration planning was blocked because the source archive is invalid."
    );

    return completeReport(
      report,
      false,
      RECOVERY_INTEGRATION_STATUS.BLOCKED
    );
  }

  const plan = createMigrationPlan(
    archive,
    targetVersion,
    {
      allowDowngrade: options.allowDowngrade === true,
      maximumSteps: options.maximumSteps
    }
  );

  const planValidation = validateMigrationPlan(plan);

  addStage(
    report,
    "migration-plan-validation",
    planValidation.valid ? "passed" : "failed",
    planValidation
  );

  report.plan = plan;
  report.planValidation = planValidation;

  if (!plan.ready || !planValidation.valid) {
    addError(
      report,
      "MIGRATION_PLAN_BLOCKED",
      "No executable migration plan is available.",
      {
        status: plan.status,
        blocked: plan.blocked
      }
    );

    return completeReport(
      report,
      false,
      RECOVERY_INTEGRATION_STATUS.BLOCKED
    );
  }

  return completeReport(
    report,
    true,
    RECOVERY_INTEGRATION_STATUS.READY
  );
}

/* -------------------------------------------------------------------------- */
/* Migration execution                                                         */
/* -------------------------------------------------------------------------- */

export async function migrateRecoveryArchive(
  archiveId,
  targetVersion = RECOVERY_SCHEMA_VERSION,
  options = {}
) {
  const report = createOperationReport(
    "migrate-archive",
    {
      archiveId,
      targetVersion
    }
  );

  if (options.execute !== true) {
    addError(
      report,
      "MIGRATION_NOT_AUTHORIZED",
      "Migration requires options.execute === true."
    );

    return completeReport(
      report,
      false,
      RECOVERY_INTEGRATION_STATUS.BLOCKED
    );
  }

  const planning = await planRecoveryMigration(
    archiveI
