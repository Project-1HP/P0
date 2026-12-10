
/**
 * CMG — Recovery Restoration
 * File: assets/js/recovery-restoration.js
 *
 * Purpose:
 *   Coordinate controlled restoration across registered CMG engines.
 *
 * Responsibilities:
 *   01. Validate restoration requests.
 *   02. Verify archive and recovery preconditions.
 *   03. Resolve explicitly registered restoration adapters.
 *   04. Capture pre-restoration snapshots where supported.
 *   05. Restore engines in dependency order.
 *   06. Isolate individual engine failures.
 *   07. Coordinate best-effort rollback.
 *   08. Validate restored engine state.
 *   09. Preserve operation history and discrepancies.
 *
 * Safety:
 *   - Restoration requires explicit execute authorization.
 *   - No reset method is treated as a restoration method.
 *   - No missing restoration method is fabricated.
 *   - Rollback is best-effort, not transactionally atomic.
 *   - Archive checksums do not establish authenticity.
 *   - A successful restore call does not establish factual integrity.
 *
 * Dependencies:
 *   None. Runtime adapters and validators are injected by the caller.
 */

export const RECOVERY_RESTORATION_VERSION = "1.0.0";
export const RECOVERY_RESTORATION_ID = "CMG-RECOVERY-RESTORATION";

export const RESTORATION_STATUS = Object.freeze({
  IDLE: "IDLE",
  READY: "READY",
  BLOCKED: "BLOCKED",
  RUNNING: "RUNNING",
  PARTIAL: "PARTIAL",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
  ROLLING_BACK: "ROLLING_BACK",
  ROLLED_BACK: "ROLLED_BACK",
  ROLLBACK_FAILED: "ROLLBACK_FAILED",
  VALIDATION_FAILED: "VALIDATION_FAILED",
  UNVERIFIED: "UNVERIFIED"
});

export const RESTORATION_PHASE = Object.freeze({
  REQUEST: "REQUEST",
  PRECONDITION: "PRECONDITION",
  ARCHIVE_VALIDATION: "ARCHIVE_VALIDATION",
  ADAPTER_VALIDATION: "ADAPTER_VALIDATION",
  SNAPSHOT_CAPTURE: "SNAPSHOT_CAPTURE",
  RESTORATION: "RESTORATION",
  POST_VALIDATION: "POST_VALIDATION",
  ROLLBACK: "ROLLBACK",
  COMPLETION: "COMPLETION"
});

export const RESTORATION_CONFIG = Object.freeze({
  requireExplicitExecution: true,
  requireArchiveId: true,
  requireArchiveValidation: true,
  requireAdapterValidation: true,
  requirePreRestoreSnapshot: true,
  requirePostRestoreValidation: true,
  requireRollbackOnFailure: false,
  stopOnFirstFailure: true,
  allowPartialRestoration: false,
  allowUnverifiedRestore: false,
  preserveFailedOperations: true,
  maximumHistoryEntries: 500,
  maximumDiscrepancies: 1000
});

/*
 * Default dependency order.
 *
 * This is an orchestration order, not a claim that every engine
 * has already implemented restoration.
 *
 * An engine is eligible only when its adapter provides an explicit
 * restore method and the supplied archive contains its payload.
 */

export const RESTORATION_ORDER = Object.freeze([
  "state",
  "provenance",
  "ledger",
  "crio",
  "diagnostics",
  "eventBridge"
]);

export const RESTORATION_DEPENDENCIES = Object.freeze({
  state: Object.freeze([]),
  provenance: Object.freeze(["state"]),
  ledger: Object.freeze(["state"]),
  crio: Object.freeze(["state"]),
  diagnostics: Object.freeze(["state", "crio"]),
  eventBridge: Object.freeze(["state", "ledger"])
});

const adapters = new Map();
const operations = new Map();
const operationHistory = [];
const discrepancyRegistry = [];

let operationSequence = 0;
let discrepancySequence = 0;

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
      // Continue to JSON-safe fallback.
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
  severity = "WARNING",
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

function addDiscrepancy(
  operationId,
  engine,
  code,
  message,
  details = null
) {
  discrepancySequence += 1;

  const record = {
    id: createId("RESTORE-DISCREPANCY", discrepancySequence),
    operationId,
    engine,
    code,
    message,
    details: safeClone(details),
    status: "UNRESOLVED",
    timestamp: now()
  };

  discrepancyRegistry.push(record);

  if (
    discrepancyRegistry.length >
    RESTORATION_CONFIG.maximumDiscrepancies
  ) {
    discrepancyRegistry.splice(
      0,
      discrepancyRegistry.length -
        RESTORATION_CONFIG.maximumDiscrepancies
    );
  }

  return safeClone(record);
}

function recordOperation(operation) {
  operations.set(operation.id, safeClone(operation));

  operationHistory.push({
    id: operation.id,
    status: operation.status,
    startedAt: operation.startedAt,
    completedAt: operation.completedAt || null,
    engineCount: operation.engineResults?.length || 0
  });

  if (
    operationHistory.length >
    RESTORATION_CONFIG.maximumHistoryEntries
  ) {
    operationHistory.splice(
      0,
      operationHistory.length -
        RESTORATION_CONFIG.maximumHistoryEntries
    );
  }
}

function updateOperation(operation) {
  operation.updatedAt = now();
  operations.set(operation.id, safeClone(operation));
}

function getArchiveId(archive) {
  return (
    archive?.id ||
    archive?.archiveId ||
    archive?.metadata?.archiveId ||
    null
  );
}

function getArchiveEngines(archive) {
  if (!isObject(archive)) {
    return null;
  }

  if (isObject(archive.content?.engines)) {
    return archive.content.engines;
  }

  if (isObject(archive.engines)) {
    return archive.engines;
  }

  return null;
}

function getEnginePayload(archive, engineName) {
  const engines = getArchiveEngines(archive);

  if (!engines || !Object.prototype.hasOwnProperty.call(
    engines,
    engineName
  )) {
    return null;
  }

  const entry = engines[engineName];

  if (
    isObject(entry) &&
    Object.prototype.hasOwnProperty.call(entry, "data")
  ) {
    return entry.data;
  }

  return entry;
}

function hasEnginePayload(archive, engineName) {
  const engines = getArchiveEngines(archive);

  return Boolean(
    engines &&
    Object.prototype.hasOwnProperty.call(engines, engineName)
  );
}

function normalizeResult(result) {
  if (result === true) {
    return {
      success: true,
      status: "SUCCESS",
      raw: result
    };
  }

  if (result === false || result === null || result === undefined) {
    return {
      success: false,
      status: "FAILED",
      raw: result
    };
  }

  if (!isObject(result)) {
    return {
      success: false,
      status: "UNVERIFIED",
      raw: result
    };
  }

  const explicitFailure =
    result.success === false ||
    result.valid === false ||
    result.restored === false ||
    result.status === "FAILED" ||
    result.status === "ERROR" ||
    result.status === "BLOCKED";

  const explicitSuccess =
    result.success === true ||
    result.restored === true ||
    result.status === "SUCCESS" ||
    result.status === "COMPLETED";

  return {
    success: explicitSuccess && !explicitFailure,
    status: explicitFailure
      ? "FAILED"
      : explicitSuccess
        ? "SUCCESS"
        : "UNVERIFIED",
    raw: safeClone(result)
  };
}

function normalizeValidation(result) {
  if (result === true) {
    return {
      valid: true,
      status: "PASS",
      raw: result
    };
  }

  if (result === false || result === null || result === undefined) {
    return {
      valid: false,
      status: "FAILED",
      raw: result
    };
  }

  if (!isObject(result)) {
    return {
      valid: false,
      status: "UNVERIFIED",
      raw: result
    };
  }

  const valid =
    result.valid === true ||
    result.isValid === true ||
    result.status === "PASS" ||
    result.status === "VALID";

  const invalid =
    result.valid === false ||
    result.isValid === false ||
    result.status === "FAILED" ||
    result.status === "INVALID" ||
    result.status === "BLOCKED";

  return {
    valid: valid && !invalid,
    status: invalid
      ? "FAILED"
      : valid
        ? "PASS"
        : "UNVERIFIED",
    raw: safeClone(result)
  };
}

function resolveAdapterMethod(adapter, candidates) {
  if (!adapter) {
    return null;
  }

  for (const candidate of candidates) {
    if (typeof adapter[candidate] === "function") {
      return {
        name: candidate,
        method: adapter[candidate]
      };
    }
  }

  return null;
}

function resolveDependencies(engineName, customDependencies = {}) {
  if (
    Object.prototype.hasOwnProperty.call(
      customDependencies,
      engineName
    )
  ) {
    return customDependencies[engineName];
  }

  return RESTORATION_DEPENDENCIES[engineName] || [];
}

function orderEngines(engineNames, customDependencies = {}) {
  const requested = new Set(engineNames);
  const visited = new Set();
  const visiting = new Set();
  const ordered = [];
  const errors = [];

  function visit(engineName) {
    if (visited.has(engineName)) {
      return;
    }

    if (visiting.has(engineName)) {
      errors.push({
        code: "DEPENDENCY_CYCLE",
        engine: engineName,
        message: `A restoration dependency cycle includes "${engineName}".`
      });
      return;
    }

    visiting.add(engineName);

    const dependencies = resolveDependencies(
      engineName,
      customDependencies
    );

    for (const dependency of dependencies) {
      if (requested.has(dependency)) {
        visit(dependency);
      }
    }

    visiting.delete(engineName);
    visited.add(engineName);
    ordered.push(engineName);
  }

  for (const engineName of engineNames) {
    visit(engineName);
  }

  return {
    ordered,
    errors
  };
}

/*
 * Adapter registration
 *
 * Required:
 *   restore(payload, context)
 *
 * Optional:
 *   captureCurrent(context)
 *   validate(payload, context)
 *   validateRestored(context)
 *   rollback(snapshot, context)
 *
 * A reset() method is never accepted as restore().
 */

export function registerRestorationAdapter(
  engineName,
  adapter,
  options = {}
) {
  if (
    typeof engineName !== "string" ||
    engineName.trim().length === 0
  ) {
    throw new TypeError("A non-empty engine name is required.");
  }

  if (!isObject(adapter)) {
    throw new TypeError("Restoration adapter must be an object.");
  }

  const restore = resolveAdapterMethod(
    adapter,
    ["restore"]
  );

  if (!restore) {
    return {
      registered: false,
      reason: "EXPLICIT_RESTORE_METHOD_REQUIRED",
      engineName
    };
  }

  if (adapters.has(engineName) && options.overwrite !== true) {
    return {
      registered: false,
      reason: "ADAPTER_ALREADY_REGISTERED",
      engineName
    };
  }

  const entry = {
    engineName,
    adapter,
    restoreMethod: restore.name,
    snapshotAvailable: Boolean(
      resolveAdapterMethod(adapter, ["captureCurrent"])
    ),
    validationAvailable: Boolean(
      resolveAdapterMethod(adapter, ["validate", "validateRestored"])
    ),
    rollbackAvailable: Boolean(
      resolveAdapterMethod(adapter, ["rollback"])
    ),
    dependencies: Array.isArray(options.dependencies)
      ? [...options.dependencies]
      : [...(RESTORATION_DEPENDENCIES[engineName] || [])],
    enabled: options.enabled !== false,
    registeredAt: now()
  };

  adapters.set(engineName, entry);

  return {
    registered: true,
    engineName,
    restoreMethod: entry.restoreMethod,
    snapshotAvailable: entry.snapshotAvailable,
    validationAvailable: entry.validationAvailable,
    rollbackAvailable: entry.rollbackAvailable,
    dependencies: [...entry.dependencies],
    timestamp: entry.registeredAt
  };
}

export function unregisterRestorationAdapter(engineName) {
  const removed = adapters.delete(engineName);

  return {
    removed,
    engineName,
    timestamp: now()
  };
}

export function getRestorationAdapter(engineName) {
  const entry = adapters.get(engineName);

  if (!entry) {
    return null;
  }

  return {
    engineName: entry.engineName,
    restoreMethod: entry.restoreMethod,
    snapshotAvailable: entry.snapshotAvailable,
    validationAvailable: entry.validationAvailable,
    rollbackAvailable: entry.rollbackAvailable,
    dependencies: [...entry.dependencies],
    enabled: entry.enabled,
    registeredAt: entry.registeredAt
  };
}

export function listRestorationAdapters() {
  return [...adapters.keys()].map(
    (engineName) => getRestorationAdapter(engineName)
  );
}

export function validateRestorationAdapters(options = {}) {
  const requiredEngines = options.requiredEngines ||
    RESTORATION_ORDER;

  const issues = [];
  const results = {};

  for (const engineName of requiredEngines) {
    const entry = adapters.get(engineName);

    if (!entry) {
      results[engineName] = {
        registered: false,
        valid: false,
        status: "BLOCKED"
      };

      addIssue(
        issues,
        "RESTORATION_ADAPTER_MISSING",
        `No restoration adapter is registered for "${engineName}".`,
        "BLOCKER"
      );

      continue;
    }

    const restore = resolveAdapterMethod(
      entry.adapter,
      ["restore"]
    );

    const valid = entry.enabled && Boolean(restore);

    results[engineName] = {
      registered: true,
      enabled: entry.enabled,
      restoreAvailable: Boolean(restore),
      snapshotAvailable: entry.snapshotAvailable,
      validationAvailable: entry.validationAvailable,
      rollbackAvailable: entry.rollbackAvailable,
      valid,
      status: valid ? "PASS" : "BLOCKED"
    };

    if (!valid) {
      addIssue(
        issues,
        "RESTORATION_ADAPTER_INVALID",
        `The adapter for "${engineName}" is disabled or lacks restore().`,
        "BLOCKER"
      );
    }

    if (
      RESTORATION_CONFIG.requirePreRestoreSnapshot &&
      !entry.snapshotAvailable
    ) {
      addIssue(
        issues,
        "PRE_RESTORE_SNAPSHOT_UNAVAILABLE",
        `The adapter for "${engineName}" cannot capture its current state.`,
        "BLOCKER"
      );
    }

    if (
      RESTORATION_CONFIG.requirePostRestoreValidation &&
      !entry.validationAvailable
    ) {
      addIssue(
        issues,
        "POST_RESTORE_VALIDATION_UNAVAILABLE",
        `The adapter for "${engineName}" does not expose a validation method.`,
        "BLOCKER"
      );
    }
  }

  const blockers = issues.filter(
    (issue) =>
      issue.severity === "BLOCKER" ||
      issue.severity === "CRITICAL"
  ).length;

  return {
    valid: blockers === 0,
    status: blockers > 0
      ? RESTORATION_STATUS.BLOCKED
      : issues.length
        ? RESTORATION_STATUS.UNVERIFIED
        : RESTORATION_STATUS.READY,
    requiredEngines,
    results,
    issues,
    validatedAt: now()
  };
}

/*
 * Precondition validation
 */

export function validateRestorationRequest(
  archive,
  options = {}
) {
  const issues = [];

  if (!isObject(archive)) {
    addIssue(
      issues,
      "ARCHIVE_REQUIRED",
      "A valid archive object is required.",
      "BLOCKER"
    );
  }

  const archiveId = getArchiveId(archive);

  if (
    RESTORATION_CONFIG.requireArchiveId &&
    !archiveId
  ) {
    addIssue(
      issues,
      "ARCHIVE_ID_MISSING",
      "The archive does not expose an identifiable archive ID.",
      "BLOCKER"
    );
  }

  if (!getArchiveEngines(archive)) {
    addIssue(
      issues,
      "ARCHIVE_ENGINE_PAYLOADS_MISSING",
      "The archive does not contain an engine payload registry.",
      "BLOCKER"
    );
  }

  if (
    RESTORATION_CONFIG.requireExplicitExecution &&
    options.execute !== true
  ) {
    addIssue(
      issues,
      "EXECUTION_NOT_AUTHORIZED",
      "Restoration requires explicit execute: true authorization.",
      "BLOCKER"
    );
  }

  if (
    options.engineNames !== undefined &&
    (
      !Array.isArray(options.engineNames) ||
      options.engineNames.length === 0 ||
      !options.engineNames.every(
        (name) => typeof name === "string"
      )
    )
  ) {
    addIssue(
      issues,
      "ENGINE_SELECTION_INVALID",
      "engineNames must be a non-empty array of engine names.",
      "BLOCKER"
    );
  }

  const requestedEngines = options.engineNames ||
    Object.keys(getArchiveEngines(archive) || {});

  for (const engineName of requestedEngines) {
    if (!hasEnginePayload(archive, engineName)) {
      addIssue(
        issues,
        "ENGINE_PAYLOAD_MISSING",
        `The archive does not contain a payload for "${engineName}".`,
        "BLOCKER"
      );
    }

    if (!adapters.has(engineName)) {
      addIssue(
        issues,
        "ENGINE_ADAPTER_MISSING",
        `No explicit restoration adapter exists for "${engineName}".`,
        "BLOCKER"
      );
    }
  }

  const classification = classifyIssues(issues);

  return {
    valid: classification.blockers === 0,
    status: classification.blockers > 0
      ? RESTORATION_STATUS.BLOCKED
      : RESTORATION_STATUS.READY,
    archiveId,
    requestedEngines,
    issues,
    validatedAt: now()
  };
}

/*
 * Archive validation
 *
 * A caller may supply:
 *   validateArchive(archive, context)
 *
 * The validation method must return an explicit valid result.
 */

async function validateArchiveBeforeRestore(
  archive,
  options,
  operation
) {
  if (typeof options.validateArchive !== "function") {
    if (RESTORATION_CONFIG.requireArchiveValidation) {
      return {
        valid: false,
        status: RESTORATION_STATUS.BLOCKED,
        reason: "ARCHIVE_VALIDATOR_NOT_SUPPLIED"
      };
    }

    return {
      valid: true,
      status: RESTORATION_STATUS.UNVERIFIED,
      reason: "ARCHIVE_VALIDATION_SKIPPED"
    };
  }

  try {
    const result = await options.validateArchive(
      archive,
      {
        operationId: operation.id,
        archiveId: operation.archiveId
      }
    );

    const normalized = normalizeValidation(result);

    return {
      ...normalized,
      result: safeClone(result)
    };
  } catch (error) {
    return {
      valid: false,
      status: RESTORATION_STATUS.FAILED,
      error: String(error?.message || error)
    };
  }
}

/*
 * Snapshot capture
 */

async function capturePreRestoreSnapshots(
  engineNames,
  operation,
  options
) {
  const snapshots = {};
  const issues = [];

  for (const engineName of engineNames) {
    const entry = adapters.get(engineName);

    if (!entry) {
      continue;
    }

    const capture = resolveAdapterMethod(
      entry.adapter,
      ["captureCurrent"]
    );

    if (!capture) {
      if (RESTORATION_CONFIG.requirePreRestoreSnapshot) {
        addIssue(
          issues,
          "SNAPSHOT_METHOD_MISSING",
          `Cannot capture pre-restoration state for "${engineName}".`,
          "BLOCKER"
        );
      }

      continue;
    }

    try {
      const result = await capture.method.call(
        entry.adapter,
        {
          operationId: operation.id,
          archiveId: operation.archiveId,
          engineName
        }
      );

      if (result === null || result === undefined) {
        addIssue(
          issues,
          "SNAPSHOT_RESULT_EMPTY",
          `The pre-restoration snapshot for "${engineName}" is empty.`,
          "BLOCKER"
        );

        continue;
      }

      snapshots[engineName] = safeClone(result);
    } catch (error) {
      addIssue(
        issues,
        "SNAPSHOT_CAPTURE_FAILED",
        `Pre-restoration snapshot capture failed for "${engineName}".`,
        "BLOCKER",
        { message: String(error?.message || error) }
      );
    }
  }

  return {
    snapshots,
    valid: issues.length === 0,
    issues
  };
}

/*
 * Individual engine restoration
 */

async function restoreEngine(
  engineName,
  archive,
  operation,
  options
) {
  const entry = adapters.get(engineName);

  if (!entry || !entry.enabled) {
    return {
      engineName,
      status: RESTORATION_STATUS.BLOCKED,
