
/**
 * Community Modernization Grid
 * Recovery Orchestration
 *
 * File: assets/js/recovery.js
 *
 * Responsibilities:
 *   - Inspect and validate recovery archives.
 *   - Establish engine dependency ordering.
 *   - Compare archived and current engine state.
 *   - Require explicit restoration adapters.
 *   - Support dry-run recovery plans.
 *   - Execute controlled restoration.
 *   - Capture rollback snapshots when supported.
 *   - Record partial failures and recovery discrepancies.
 *
 * Important:
 *   - Recovery is not automatic.
 *   - Adapters own engine-specific restoration semantics.
 *   - Rollback is best-effort, not an atomic transaction.
 *   - Archive validation does not authenticate archive origin.
 */

import {
  validateArchive,
  getArchive
} from "./persistence.js";

/* -------------------------------------------------------------------------- */
/* 00 — CONFIGURATION                                                         */
/* -------------------------------------------------------------------------- */

export const RECOVERY_VERSION = "1.0.0";

export const RECOVERY_ID = "CMG-RECOVERY";

export const RECOVERY_CONFIG = Object.freeze({
  automaticRecovery: false,
  dryRunByDefault: true,
  requireArchiveValidation: true,
  requireAllCapturedEngines: false,
  requireRollbackSupport: false,

  maximumHistoryEntries: 300,
  maximumDiscrepancies: 500,

  recoveryModes: Object.freeze({
    INSPECT: "INSPECT",
    VALIDATE: "VALIDATE",
    DRY_RUN: "DRY_RUN",
    RESTORE: "RESTORE"
  }),

  defaultDependencies: Object.freeze({
    geometry: [],
    determinants: [],
    state: ["determinants"],
    integrity: ["geometry", "determinants", "state"],
    crio: ["geometry", "determinants", "state"],
    renderer: ["geometry", "crio"],
    diagnostics: ["state", "integrity", "crio"],
    provenance: ["state"],
    ledger: ["state"],
    eventBridge: ["state", "crio", "ledger"]
  })
});

/* -------------------------------------------------------------------------- */
/* 01 — INTERNAL STATE                                                        */
/* -------------------------------------------------------------------------- */

const recoveryState = {
  adapters: new Map(),
  dependencies: new Map(),

  history: [],
  discrepancies: [],
  executions: [],

  activeExecutionId: null,
  lastReport: null,
  lastError: null
};

const VALID_ADAPTER_METHODS = Object.freeze([
  "validate",
  "captureCurrent",
  "restore",
  "rollback"
]);

/* -------------------------------------------------------------------------- */
/* 02 — UTILITIES                                                             */
/* -------------------------------------------------------------------------- */

function createId(prefix = "CMG-RECOVERY") {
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
    // Use JSON fallback.
  }

  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return {
      serializationUnavailable: true,
      type: typeof value
    };
  }
}

function addHistory(action, details = {}) {
  recoveryState.history.push({
    action,
    ...cloneValue(details),
    timestamp: new Date().toISOString()
  });

  const excess = recoveryState.history.length -
    RECOVERY_CONFIG.maximumHistoryEntries;

  if (excess > 0) {
    recoveryState.history.splice(0, excess);
  }
}

function addDiscrepancy(discrepancy) {
  const entry = {
    id: createId("CMG-DISCREPANCY"),
    ...cloneValue(discrepancy),
    recordedAt: new Date().toISOString(),
    resolved: false
  };

  recoveryState.discrepancies.push(entry);

  const excess = recoveryState.discrepancies.length -
    RECOVERY_CONFIG.maximumDiscrepancies;

  if (excess > 0) {
    recoveryState.discrepancies.splice(0, excess);
  }

  return entry;
}

function setError(stage, error) {
  recoveryState.lastError = {
    stage,
    message: error?.message || String(error),
    timestamp: new Date().toISOString()
  };

  addHistory("recovery-operation-failed", recoveryState.lastError);
}

function normalizeDependencyList(dependencies) {
  if (!Array.isArray(dependencies)) {
    throw new TypeError("Dependencies must be an array.");
  }

  return [...new Set(
    dependencies.map(value => String(value))
  )];
}

/* -------------------------------------------------------------------------- */
/* 03 — ADAPTER REGISTRY                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Register an engine-specific restoration adapter.
 *
 * Required:
 *   restore(archivedData, context)
 *
 * Optional:
 *   validate(archivedData, context)
 *   captureCurrent(context)
 *   rollback(previousData, context)
 *
 * An adapter must explicitly define its own restoration semantics.
 */
export function registerRecoveryAdapter(name, adapter, options = {}) {
  if (typeof name !== "string" || !name.trim()) {
    throw new TypeError("Adapter name must be a non-empty string.");
  }

  if (!adapter || typeof adapter !== "object") {
    throw new TypeError("Adapter must be an object.");
  }

  if (typeof adapter.restore !== "function") {
    throw new TypeError(
      `Adapter "${name}" must provide a restore function.`
    );
  }

  for (const method of VALID_ADAPTER_METHODS) {
    if (
      adapter[method] !== undefined &&
      typeof adapter[method] !== "function"
    ) {
      throw new TypeError(
        `Adapter method "${method}" must be a function.`
      );
    }
  }

  const dependencies = normalizeDependencyList(
    options.dependencies || []
  );

  recoveryState.adapters.set(name, {
    name,
    adapter,
    dependencies,
    description: options.description || "",
    version: options.version || "unspecified",
    registeredAt: new Date().toISOString()
  });

  recoveryState.dependencies.set(name, dependencies);

  addHistory("recovery-adapter-registered", {
    name,
    dependencies
  });

  return {
    registered: true,
    name,
    dependencies
  };
}

export function unregisterRecoveryAdapter(name) {
  const removed = recoveryState.adapters.delete(name);
  recoveryState.dependencies.delete(name);

  if (removed) {
    addHistory("recovery-adapter-unregistered", {
      name
    });
  }

  return {
    removed,
    name
  };
}

export function getRecoveryAdapters() {
  return Array.from(
    recoveryState.adapters.values()
  ).map(entry => ({
    name: entry.name,
    dependencies: [...entry.dependencies],
    description: entry.description,
    version: entry.version,
    registeredAt: entry.registeredAt,

    capabilities: {
      validate: typeof entry.adapter.validate === "function",
      captureCurrent:
        typeof entry.adapter.captureCurrent === "function",
      restore: typeof entry.adapter.restore === "function",
      rollback: typeof entry.adapter.rollback === "function"
    }
  }));
}

/* -------------------------------------------------------------------------- */
/* 04 — DEPENDENCY REGISTRY                                                   */
/* -------------------------------------------------------------------------- */

export function registerRecoveryDependencies(name, dependencies) {
  if (typeof name !== "string" || !name.trim()) {
    throw new TypeError("Engine name must be a non-empty string.");
  }

  const normalized = normalizeDependencyList(dependencies);

  recoveryState.dependencies.set(name, normalized);

  const existing = recoveryState.adapters.get(name);

  if (existing) {
    existing.dependencies = normalized;
  }

  addHistory("recovery-dependencies-registered", {
    name,
    dependencies: normalized
  });

  return {
    registered: true,
    name,
    dependencies: normalized
  };
}

export function getRecoveryDependencies(name) {
  return [
    ...(recoveryState.dependencies.get(name) || [])
  ];
}

/* -------------------------------------------------------------------------- */
/* 05 — DEPENDENCY ORDERING                                                   */
/* -------------------------------------------------------------------------- */

export function resolveRecoveryOrder(engineNames, options = {}) {
  const names = [...new Set(engineNames.map(String))];
  const nameSet = new Set(names);

  const dependencies = new Map();

  for (const name of names) {
    const registered = recoveryState.dependencies.get(name);

    const fallback =
      RECOVERY_CONFIG.defaultDependencies[name] || [];

    dependencies.set(
      name,
      [...new Set(registered || fallback)]
    );
  }

  const errors = [];
  const warnings = [];

  for (const [name, required] of dependencies) {
    for (const dependency of required) {
      if (dependency === name) {
        errors.push({
          code: "RECOVERY-SELF-DEPENDENCY",
          engine: name,
          dependency
        });
        continue;
      }

      if (!nameSet.has(dependency)) {
        const hasAdapter = recoveryState.adapters.has(dependency);

        if (!hasAdapter) {
          warnings.push({
            code: "RECOVERY-DEPENDENCY-NOT-IN-ARCHIVE",
            engine: name,
            dependency,
            message:
              "Dependency is neither included in the archive nor registered as an adapter."
          });
        }
      }
    }
  }

  const temporary = new Set();
  const permanent = new Set();
  const order = [];
  const cyclePath = [];

  function visit(name) {
    if (permanent.has(name)) {
      return;
    }

    if (temporary.has(name)) {
      cyclePath.push(name);

      errors.push({
        code: "RECOVERY-DEPENDENCY-CYCLE",
        path: [...cyclePath]
      });

      return;
    }

    temporary.add(name);
    cyclePath.push(name);

    const required = dependencies.get(name) || [];

    for (const dependency of required) {
      if (nameSet.has(dependency)) {
        visit(dependency);
      }
    }

    cyclePath.pop();
    temporary.delete(name);
    permanent.add(name);

    order.push(name);
  }

  for (const name of names) {
    visit(name);
  }

  return {
    valid: errors.length === 0,
    order: errors.length === 0 ? order : [],
    errors,
    warnings
  };
}

/* -------------------------------------------------------------------------- */
/* 06 — ARCHIVE ENGINE INVENTORY                                              */
/* -------------------------------------------------------------------------- */

function getArchiveEngineInventory(archive) {
  const engines = archive?.content?.engines;

  if (!engines || typeof engines !== "object" || Array.isArray(engines)) {
    return {
      valid: false,
      engines: [],
      errors: [{
        code: "RECOVERY-ENGINE-INVENTORY-MISSING",
        message: "Archive does not contain an engine inventory."
      }]
    };
  }

  const entries = Object.entries(engines).map(([name, record]) => ({
    name,
    captured: record?.captured === true,
    dataAvailable:
      record?.data !== undefined &&
      record?.data !== null,
    data: record?.data ?? null,
    error: record?.error || null
  }));

  return {
    valid: true,
    engines: entries,
    errors: []
  };
}

/* -------------------------------------------------------------------------- */
/* 07 — ADAPTER VALIDATION                                                    */
/* -------------------------------------------------------------------------- */

async function validateAdapterEntry(entry, archive, context) {
  const registered = recoveryState.adapters.get(entry.name);

  if (!registered) {
    return {
      engine: entry.name,
      available: false,
      valid: false,
      errors: [{
        code: "RECOVERY-ADAPTER-MISSING",
        message:
          `No restoration adapter is registered for "${entry.name}".`
      }],
      warnings: []
    };
  }

  if (!entry.captured || !entry.dataAvailable) {
    return {
      engine: entry.name,
      available: true,
      valid: false,
      errors: [{
        code: "RECOVERY-ENGINE-DATA-MISSING",
        message:
          `Archived data for "${entry.name}" is missing or was not captured.`
      }],
      warnings: []
    };
  }

  if (typeof registered.adapter.validate !== "function") {
    return {
      engine: entry.name,
      available: true,
      valid: true,
      validationPerformed: false,
      errors: [],
      warnings: [{
        code: "RECOVERY-ADAPTER-VALIDATOR-MISSING",
        message:
          "Adapter has no engine-specific validation function."
      }]
    };
  }

  try {
    const result = await registered.adapter.validate(
      cloneValue(entry.data),
      {
        archive: cloneValue(archive),
        engine: entry.name,
        ...context
      }
    );

    const valid = result === true ||
      result?.valid === true;

    return {
      engine: entry.name,
      available: true,
      valid,
      validationPerformed: true,
      result: cloneValue(result),
      errors: valid
        ? []
        : [{
            code: "RECOVERY-ENGINE-VALIDATION-FAILED",
            message:
              result?.message ||
              `Engine-specific validation failed for "${entry.name}".`
          }],
      warnings: result?.warnings || []
    };
  } catch (error) {
    return {
      engine: entry.name,
      available: true,
      valid: false,
      validationPerformed: true,
      errors: [{
        code: "RECOVERY-ADAPTER-VALIDATION-ERROR",
        message: error.message
      }],
      warnings: []
    };
  }
}

/* -------------------------------------------------------------------------- */
/* 08 — ARCHIVE INSPECTION                                                     */
/* -------------------------------------------------------------------------- */

export async function inspectRecovery(archiveOrId, options = {}) {
  let archive = archiveOrId;

  if (typeof archiveOrId === "string") {
    archive = await getArchive(archiveOrId);
  }

  if (!archive) {
    return {
      found: false,
      valid: false,
      errors: [{
        code: "RECOVERY-ARCHIVE-NOT-FOUND",
        message: "The requested recovery archive was not found."
      }]
    };
  }

  const archiveValidation = validateArchive(archive);
  const inventory = getArchiveEngineInventory(archive);

  const engineNames = inventory.engines.map(
    engine => engine.name
  );

  const dependencyResult = resolveRecoveryOrder(engineNames);

  const adapterResults = [];

  for (const entry of inventory.engines) {
    adapterResults.push(
      await validateAdapterEntry(entry, archive, {
        inspection: true
      })
    );
  }

  const missingAdapters = adapterResults.filter(
    result => !result.available
  );

  const invalidAdapters = adapterResults.filter(
    result => !result.valid
  );

  const errors = [
    ...archiveValidation.errors,
    ...inventory.errors,
    ...dependencyResult.errors,
    ...adapterResults.flatMap(result => result.errors)
  ];

  const warnings = [
    ...archiveValidation.warnings,
    ...dependencyResult.warnings,
    ...adapterResults.flatMap(result => result.warnings)
  ];

  if (missingAdapters.length > 0) {
    warnings.push({
      code: "RECOVERY-INCOMPLETE-ADAPTER-COVERAGE",
      count: missingAdapters.length,
      message:
        "Some archived engines do not have restoration adapters."
    });
  }

  const report = {
    found: true,

    archive: {
      id: archive.id,
      name: archive.name,
      version: archive.version,
      schemaVersion: archive.schemaVersion,
      createdAt: archive.createdAt
    },

    valid: errors.length === 0,

    recoveryReady:
      errors.length === 0 &&
      invalidAdapters.length === 0 &&
      missingAdapters.length === 0,

    engineInventory: inventory.engines,

    dependencyOrder: dependencyResult.order,

    adapterResults,

    errors,
    warnings,

    restoration: {
      executed: false,
      liveStateChanged: false
    },

    inspectedAt: new Date().toISOString()
  };

  recoveryState.lastReport = cloneValue(report);

  addHistory("recovery-inspected", {
    archiveId: archive.id,
    valid: report.valid,
    recoveryReady: report.recoveryReady,
    engineCount: engineNames.length
  });

  return report;
}

/* -------------------------------------------------------------------------- */
/* 09 — CURRENT-STATE COMPARISON                                              */
/* -------------------------------------------------------------------------- */

function compareValues(expected, actual) {
  const expectedCanonical = JSON.stringify(expected);
  const actualCanonical = JSON.stringify(actual);

  return {
    equal: expectedCanonical === actualCanonical,
    expectedFingerprint: expectedCanonical,
    actualFingerprint: actualCanonical
  };
}

export async function compareRecoveryState(archiveOrId) {
  let archive = archiveOrId;

  if (typeof archiveOrId === "string") {
    archive = await getArchive(archiveOrId);
  }

  if (!archive) {
    return {
      found: false,
      comparisons: []
    };
  }

  const inventory = getArchiveEngineInventory(archive);
  const comparisons = [];

  for (const entry of inventory.engines) {
    const registered = recoveryState.adapters.get(entry.name);

    if (!registered) {
      comparisons.push({
        engine: entry.name,
        comparable: false,
        reason: "adapter-missing"
      });

      continue;
    }

    if (typeof registered.adapter.captureCurrent !== "function") {
      comparisons.push({
        engine: entry.name,
        comparable: false,
        reason: "current-state-capture-unavailable"
      });

      continue;
    }

    try {
      const current = await registered.adapter.captureCurrent({
        engine: entry.name,
        comparison: true
      });

      const comparison = compareValues(
        entry.data,
        current
      );

      comparisons.push({
        engine: entry.name,
        comparable: true,
        equal: comparison.equal,
        comparisonMethod: "JSON-STRUCTURAL-COMPARISON"
      });

      if (!comparison.equal) {
        addDiscrepancy({
          type: "ENGINE-STATE-DIFFERENCE",
          engine: entry.name,
          archiveId: archive.id,
          expectedAvailable: true,
          actualAvailable: true,
          comparisonMethod: "JSON-STRUCTURAL-COMPARISON"
        });
      }
    } catch (error) {
      comparisons.push({
        engine: entry.name,
        comparable: false,
        reason: "capture-failed",
        error: error.message
      });
    }
  }

  const report = {
    archiveId: archive.id,
    comparisons,
    comparedAt: new Date().toISOString()
  };

  addHistory("recovery-state-compared", {
    archiveId: archive.id,
    comparableCount: comparisons.filter(
      item => item.comparable
    ).length
  });

  return report;
}

/* -------------------------------------------------------------------------- */
/* 10 — RECOVERY PLAN                                                         */
/* -------------------------------------------------------------------------- */

export async function createRecoveryPlan(archiveOrId, options = {}) {
  let archive = archiveOrId;

  if (typeof archiveOrId === "string") {
    archive = await getArchive(archiveOrId);
  }

  if (!archive) {
    return {
      valid: false,
      errors: [{
        code: "RECOVERY-ARCHIVE-NOT-FOUND",
        message: "Recovery archive was not found."
      }]
    };
  }

  const inspection = await inspectRecovery(archive, options);

  const inventory = getArchiveEngineInventory(archive);

  const requestedEngines = options.engines
    ? new Set(options.engines)
    : null;

  const selectedEntries = inventory.engines.filter(entry => {
    return requestedEngines === null ||
      requestedEngines.has(entry.name);
  });

  const selectedNames = selectedEntries.map(entry => entry.name);

  const dependencyResult = resolveRecoveryOrder(selectedNames);

  const selectedValidation = [];

  for (const entry of selectedEntries) {
    selectedValidation.push(
      await validateAdapterEntry(entry, archive, {
        planning: true
      })
    );
  }

  const missing = selectedValidation.filter(
    result => !result.available
  );

  const invalid = selectedValidation.filter(
    result => !result.valid
  );

  const errors = [
    ...dependencyResult.errors,
    ...selectedValidation.flatMap(result => result.errors)
  ];

  const warnings = [
    ...dependencyResult.warnings,
    ...selectedValidation.flatMap(result => result.warnings)
  ];

  if (options.requireAllCapturedEngines === true) {
    const omitted = inventory.engines.filter(
      entry => !selectedNames.includes(entry.name)
    );

    if (omitted.length > 0) {
      errors.push({
        code: "RECOVERY-ENGINE-SELECTION-INCOMPLETE",
        omittedEngines: omitted.map(entry => entry.name)
      });
    }
  }

  if (!inspection.valid) {
    errors.push({
      code: "RECOVERY-ARCHIVE-INSPECTION-FAILED",
      message: "Archive inspection identified validation errors."
    });
  }

  const plan = {
    id: createId("CMG-RECOVERY-PLAN"),

    archiveId: archive.id,

    mode: options.dryRun === false
      ? RECOVERY_CONFIG.recoveryModes.RESTORE
      : RECOVERY_CONFIG.recoveryModes.DRY_RUN,

    valid: errors.length === 0,

    executable:
      errors.length === 0 &&
      missing.length === 0 &&
      invalid.length === 0,

    orderedEngines: dependencyResult.order,

    steps: dependencyResult.order.map((name, index) => ({
      sequence: index + 1,
      engine: name,
      action: "RESTORE",
      adapterAvailable: recoveryState.adapters.has(name),
      requiresValidation: true,
      requiresRollbackSnapshot:
        options.captureRollback !== false
    })),

    adapterValidation: selectedValidation,

    errors,
    warnings,

    createdAt: new Date().toISOString()
  };

  addHistory("recovery-plan-created", {
    planId: plan.id,
    archiveId: archive.id,
    valid: plan.valid,
    executable: plan.executable,
    stepCount: plan.steps.length
  });

  return plan;
}

/* -------------------------------------------------------------------------- */
/* 11 — ROLLBACK SNAPSHOTS                                                    */
/* -------------------------------------------------------------------------- */

async function captureRollbackSnapshot(name, registered, context) {
  if (typeof registered.adapter.captureCurrent !== "function") {
    return {
      captured: false,
      reason: "capture-current-unavailable"
    };
  }

  try {
    const data = await registered.adapter.captureCurrent({
      ...context,
      engine: name,
      rollbackCapture: true
    });

    return {
      captured: true,
      data: cloneValue(data)
    };
  } catch (error) {
    return {
      captured: false,
      reason: "capture-failed",
      error: error.message
    };
  }
}

/* -------------------------------------------------------------------------- */
/* 12 — CONTROLLED RESTORATION                                                */
/* -------------------------------------------------------------------------- */

/**
 * Execute a recovery plan.
 *
 * Safety:
 *   - dryRun defaults to true.
 *   - explicit execute: true is required for live changes.
 *   - each engine is revalidated immediately before restoration.
 *   - previous state is captured when supported.
 *   - failures stop subsequent steps by default.
 */
export async function executeRecovery(archiveOrId, options = {}) {
  if (options.execute !== true) {
    return {
      executed: false,
      reason: "explicit-execution-required",
      message:
        "Set execute: true to authorize live restoration.",
      liveStateChanged: false
    };
  }

  let archive = archiveOrId;

  if (typeof archiveOrId === "string") {
    archive = await getArchive(archiveOrId);
  }

  if (!archive) {
    return {
      executed: false,
      reason: "archive-not-found"
    };
  }

  const plan = await createRecoveryPlan(archive, {
    ...options,
    dryRun: false
  });

  if (!plan.valid || !plan.executable) {
    return {
      executed: false,
      reason: "recovery-plan-invalid",
      plan,
      liveStateChanged: false
    };
  }

  if (
    options.requireRollbackSupport === true ||
    RECOVERY_CONFIG.requireRollbackSupport
  ) {
    const unsupported = plan.orderedEngines.filter(name => {
      const registered = recoveryState.adapters.get(name);

      return (
        typeof registered?.adapter.captureCurrent !== "function" ||
        typeof registered?.adapter.rollback !== "function"
      );
    });

    if (unsupported.length > 0) {
      return {
        executed: false,
        reason: "rollback-support-required",
        unsupportedEngines: unsupported,
        liveStateChanged: false
      };
    }
  }

  const executionId = createId("CMG-RECOVERY-EXECUTION");

  const execution = {
    id: executionId,
    archiveId: archive.id,

    status: "RUNNING",

    startedAt: new Date().toISOString(),
    completedAt: null,

    steps: [],
    rollback: {
      attempted: false,
      succeeded: [],
      failed: []
    },

    liveStateChanged: false,
    errors: []
  };

  recoveryState.activeExecutionId = executionId;
  recoveryState.executions.push(execution);

  const rollbackSnapshots = new Map();

  try {
    for (const name of plan.orderedEngines) {
      const registered = recoveryState.adapters.get(name);

      const archivedEntry = archive.content.engines[name];

      const step = {
        engine: name,
        status: "RUNNING",
        startedAt: new Date().toISOString()
      };

      execution.steps.push(step);

      try {
        const validation = await validateAdapterEntry(
          {
            name,
            captured: archivedEntry?.captured === true,
            dataAvailable:
              archivedEntry?.data !== undefined &&
              archivedEntry?.data !== null,
            data: archivedEntry?.data
          },
          archive,
          {
            executionId,
            preRestore: true
          }
        );

        if (!validation.valid) {
          throw new Error(
            `Pre-restoration validation failed for "${name}".`
          );
        }

        if (options.captureRollback !== false) {
          const rollbackSnapshot = await captureRollbackSnapshot(
            name,
            registered,
            { executionId }
          );

          if (rollbackSnapshot.captured) {
            rollbackSnapshots.set(name, rollbackSnapshot.data);
          } else if (options.requireRollbackSnapshot === true) {
            throw new Error(
              `Rollback snapshot unavailable for "${name}".`
            );
          }
        }

        const result = await registered.adapter.restore(
          cloneValue(archivedEntry.data),
          {
            executionId,
            archiveId: archive.id,
            engine: name,
            mode: RECOVERY_CONFIG.recoveryModes.RESTORE,
            validated: true
          }
        );

        step.status = "SUCCEEDED";
        step.result = cloneValue(result);
        step.completedAt = new Date().toISOString();

        execution.liveStateChanged = true;
      } catch (error) {
        step.status = "FAILED";
        step.error = error.message;
        step.completedAt = new Date().toISOString();

        execution.errors.push({
          engine: name,
          message: error.message
        });

        throw error;
      }
    }

    execution.status = "COMPLETED";
    execution.completedAt = new Date().toISOString();

    addHistory("recovery-execution-completed", {
      executionId,
      archiveId: archive.id,
      engineCount: execution.steps.length
    });

    return {
      executed: true,
      status: execution.status,
      execution: cloneValue(execution),
      liveStateChanged: execution.liveStateChanged
    };
  } catch (error) {
    setError("recovery-execution", error);

    execution.status = "FAILED";
    execution.completedAt = new Date().toISOString();

    if (options.rollbackOnFailure === true) {
      execution.rollback.attempted = true;

      const completedSteps = execution.steps.filter(
        step => step.status === "SUCCEEDED"
      ).reverse();

      for (const step of completedSteps) {
        const registered = recoveryState.adapters.get(step.engine);
        const snapshot = rollbackSnapshots.get(step.engine);

        if (
          snapshot === undefined ||
          typeof registered?.adapter.rollback !== "function"
        ) {
          execution.rollback.failed.push({
            engine: step.engine,
            reason: "rollback-unavailable"
          });

          continue;
        }

        try {
          await registered.adapter.rollback(
            cloneValue(snapshot),
            {
              executionId,
              engine: step.engine,
              reason: "recovery-failure"
            }
          );

          execution.rollback.succeeded.push(step.engine);
        } catch (rollbackError) {
          execution.rollback.failed.push({
            engine: step.engine,
            reason: "rollback-failed",
            error: rollbackError.message
          });
        }
      }

      if (
        execution.rollback.failed.length === 0 &&
        execution.rollback.succeeded.length > 0
      ) {
        execution.status = "ROLLED_BACK";
      } else if (execution.rollback.failed.length > 0) {
        execution.status = "PARTIAL_RECOVERY";
      }
    } else if (execution.liveStateChanged) {
      execution.status = "PARTIAL_RECOVERY";
    }

    addHistory("recovery-execution-failed", {
      executionId,
      status: execution.status,
      message: error.message
    });

    return {
      executed: true,
      status: execution.status,
      execution: cloneValue(execution),
      liveStateChanged: execution.liveStateChanged,
      error: error.message
    };
  } finally {
    recoveryState.activeExecutionId = null;
  }
}

/* -------------------------------------------------------------------------- */
/* 13 — DISCREPANCY MANAGEMENT                                                */
/* -------------------------------------------------------------------------- */

export function getRecoveryDiscrepancies(options = {}) {
  const entries = options.includeResolved
    ? recoveryState.discrepancies
    : recoveryState.discrepancies.filter(
        item => !item.resolved
      );

  return cloneValue(entries);
}

export function resolveRecoveryDiscrepancy(id, resolution = {}) {
  const entry = recoveryState.discrepancies.find(
    item => item.id === id
  );

  if (!entry) {
    return {
      resolved: false,
      reason: "discrepancy-not-found"
    };
  }

  entry.resolved = true;
  entry.resolution = cloneValue(resolution);
  entry.resolvedAt = new Date().toISOString();

  addHistory("recovery-discrepancy-resolved", {
    discrepancyId: id
  });

  return {
    resolved: true,
    discrepancyId: id
  };
}

/* -------------------------------------------------------------------------- */
/* 14 — EXECUTION HISTORY                                                     */
/* -------------------------------------------------------------------------- */

export function getRecoveryExecutions() {
  return cloneValue(recoveryState.executions);
}

export function getRecoveryHistory() {
  return cloneValue(recoveryState.history);
}

/* -------------------------------------------------------------------------- */
/* 15 — RECOVERY VALIDATION                                                   */
/* -------------------------------------------------------------------------- */

export function validateRecoverySystem() {
  const errors = [];
  const warnings = [];

  for (const [name, dependencies] of recoveryState.dependencies) {
    if (!recoveryState.adapters.has(name)) {
      warnings.push({
        code: "RECOVERY-DEPENDENCY-WITHOUT-ADAPTER",
        engine: name,
        message:
          "Dependency configuration exists without a registered adapter."
      });
    }

    for (const dependency of dependencies) {
      if (dependency === name) {
        errors.push({
          code: "RECOVERY-SELF-DEPENDENCY",
          engine: name
        });
      }
    }
  }

  const adapterNames = Array.from(
    recoveryState.adapters.keys()
  );

  const dependencyCheck = resolveRecoveryOrder(adapterNames);

  errors.push(...dependencyCheck.errors);
  warnings.push(...dependencyCheck.warnings);

  const activeDiscrepancies = recoveryState.discrepancies.filter(
    item => !item.resolved
  );

  if (activeDiscrepancies.length > 0) {
    warnings.push({
      code: "RECOVERY-UNRESOLVED-DISCREPANCIES",
      count: activeDiscrepancies.length
    });
  }

  return {
    valid: errors.length === 0,
    accepted: errors.length === 0 && warnings.length === 0,

    errors,
    warnings,

    metrics: {
      adapters: recoveryState.adapters.size,
      dependencyRegistries: recoveryState.dependencies.size,
      unresolvedDiscrepancies: activeDiscrepancies.length,
      executions: recoveryState.executions.length
    },

    evaluatedAt: new Date().toISOString()
  };
}

/* -------------------------------------------------------------------------- */
/* 16 — SNAPSHOT AND RESET                                                    */
/* -------------------------------------------------------------------------- */

export function getRecoverySnapshot() {
  return {
    version: RECOVERY_VERSION,
    id: RECOVERY_ID,

    adapters: getRecoveryAdapters(),

    dependencies: Array.from(
      recoveryState.dependencies.entries()
    ).map(([name, dependencies]) => ({
      name,
      dependencies: [...dependencies]
    })),

    activeExecutionId: recoveryState.activeExecutionId,

    historyEntries: recoveryState.history.length,
    discrepancyCount: recoveryState.discrepancies.length,
    executionCount: recoveryState.executions.length,

    lastReport: cloneValue(recoveryState.lastReport),
    lastError: cloneValue(recoveryState.lastError),

    validation: validateRecoverySystem()
  };
}

export function resetRecovery(options = {}) {
  if (
    recoveryState.activeExecutionId &&
    options.force !== true
  ) {
    return {
      reset: false,
      reason: "recovery-execution-active"
    };
  }

  recoveryState.adapters.clear();
  recoveryState.dependencies.clear();

  recoveryState.history = [];
  recoveryState.discrepancies = [];
  recoveryState.executions = [];

  recoveryState.activeExecutionId = null;
  recoveryState.lastReport = null;
  recoveryState.lastError = null;

  return {
    reset: true,
    engineStateChanged: false,
    archivesDeleted: false
  };
}

/* -------------------------------------------------------------------------- */
/* 17 — PUBLIC API                                                            */
/* -------------------------------------------------------------------------- */

export const CMGRecovery = Object.freeze({
  version: RECOVERY_VERSION,
  id: RECOVERY_ID,
  config: RECOVERY_CONFIG,

  registerAdapter: registerRecoveryAdapter,
  unregisterAdapter: unregisterRecoveryAdapter,
  getAdapters: getRecoveryAdapters,

  registerDependencies: registerRecoveryDependencies,
  getDependencies: getRecoveryDependencies,
  resolveOrder: resolveRecoveryOrder,

  inspect: inspectRecovery,
  compare: compareRecoveryState,
  createPlan: createRecoveryPlan,
  execute: executeRecovery,

  getDiscrepancies: getRecoveryDiscrepancies,
  resolveDiscrepancy: resolveRecoveryDiscrepancy,

  getExecutions: getRecoveryExecutions,
  getHistory: getRecoveryHistory,

  validate: validateRecoverySystem,
  snapshot: getRecoverySnapshot,
  reset: resetRecovery
});

export default CMGRecovery;
