
/**
 * Community Modernization Grid
 * Recovery Acceptance Framework
 *
 * File: assets/js/recovery-acceptance.js
 *
 * Purpose:
 *   Define, plan, execute, and report acceptance tests for the
 *   CMG recovery architecture.
 *
 * Safety:
 *   - Static planning does not modify recovery state.
 *   - Active execution requires { execute: true }.
 *   - Tests operate on injected dependencies and fixtures.
 *   - No production engine is restored or reset automatically.
 *   - Mock acceptance does not establish live recovery capability.
 *
 * Evidence:
 *   Test outcomes are recorded independently.
 *   BLOCKED and UNVERIFIED are not treated as PASS.
 */

export const RECOVERY_ACCEPTANCE_VERSION = "1.0.0";

export const RECOVERY_ACCEPTANCE_ID =
  "CMG-RECOVERY-ACCEPTANCE";

export const ACCEPTANCE_STATUS = Object.freeze({
  PASS: "PASS",
  FAIL: "FAIL",
  BLOCKED: "BLOCKED",
  UNVERIFIED: "UNVERIFIED",
  NOT_RUN: "NOT_RUN"
});

export const ACCEPTANCE_CONFIG = Object.freeze({
  strictMode: true,
  requireExplicitExecution: true,
  requireCleanup: false,
  stopOnFailure: false,
  preserveFailedResults: true,
  maximumHistory: 500,
  maximumTestDurationMs: 30000,
  allowProductionDependencies: false,
  allowDestructiveFixtures: false
});

const TEST_STATUS_VALUES = new Set(
  Object.values(ACCEPTANCE_STATUS)
);

const tests = new Map();
const history = [];
const suiteReports = new Map();

let initialized = false;
let sequence = 0;

function clone(value) {
  if (typeof structuredClone === "function") {
    return structuredClone(value);
  }

  if (value === undefined) {
    return undefined;
  }

  return JSON.parse(JSON.stringify(value));
}

function timestamp() {
  return new Date().toISOString();
}

function createId(prefix = "REC-ACCEPT") {
  sequence += 1;

  return [
    prefix,
    Date.now().toString(36),
    sequence.toString(36)
  ].join("-");
}

function normalizeStatus(value) {
  return TEST_STATUS_VALUES.has(value)
    ? value
    : ACCEPTANCE_STATUS.UNVERIFIED;
}

function addHistory(record) {
  history.push({
    id: createId("REC-HISTORY"),
    timestamp: timestamp(),
    ...clone(record)
  });

  while (history.length > ACCEPTANCE_CONFIG.maximumHistory) {
    history.shift();
  }
}

function createResult({
  testId,
  status,
  message,
  observations = [],
  errors = [],
  warnings = [],
  evidence = [],
  durationMs = null
}) {
  return {
    id: createId("REC-RESULT"),
    testId,
    status: normalizeStatus(status),
    message,
    observations: clone(observations),
    errors: clone(errors),
    warnings: clone(warnings),
    evidence: clone(evidence),
    durationMs,
    timestamp: timestamp()
  };
}

function normalizeTestDefinition(definition = {}) {
  if (
    !definition.id ||
    typeof definition.id !== "string"
  ) {
    throw new Error(
      "Acceptance test requires a stable string ID."
    );
  }

  if (
    !definition.name ||
    typeof definition.name !== "string"
  ) {
    throw new Error(
      "Acceptance test requires a name."
    );
  }

  return {
    id: definition.id,
    name: definition.name,
    description: definition.description || "",
    category: definition.category || "GENERAL",
    critical: definition.critical !== false,
    destructive: definition.destructive === true,
    requiresExecution: definition.requiresExecution !== false,
    dependencies: Array.isArray(definition.dependencies)
      ? [...definition.dependencies]
      : [],
    tags: Array.isArray(definition.tags)
      ? [...definition.tags]
      : [],
    setup: definition.setup || null,
    execute: definition.execute || null,
    verify: definition.verify || null,
    cleanup: definition.cleanup || null,
    metadata: clone(definition.metadata || {}),
    registeredAt: timestamp()
  };
}

function validateDefinition(definition) {
  const errors = [];

  if (!definition.id) {
    errors.push("Missing test ID.");
  }

  if (!definition.name) {
    errors.push("Missing test name.");
  }

  if (
    definition.setup !== null &&
    typeof definition.setup !== "function"
  ) {
    errors.push("Setup must be a function.");
  }

  if (
    definition.execute !== null &&
    typeof definition.execute !== "function"
  ) {
    errors.push("Execute must be a function.");
  }

  if (
    definition.verify !== null &&
    typeof definition.verify !== "function"
  ) {
    errors.push("Verify must be a function.");
  }

  if (
    definition.cleanup !== null &&
    typeof definition.cleanup !== "function"
  ) {
    errors.push("Cleanup must be a function.");
  }

  if (
    definition.requiresExecution &&
    typeof definition.execute !== "function"
  ) {
    errors.push(
      "Execution-required test has no execute function."
    );
  }

  if (
    definition.destructive &&
    !ACCEPTANCE_CONFIG.allowDestructiveFixtures
  ) {
    errors.push(
      "Destructive tests are disabled by default."
    );
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Register an acceptance test.
 */
export function defineAcceptanceTest(definition) {
  const normalized = normalizeTestDefinition(definition);
  const validation = validateDefinition(normalized);

  if (!validation.valid) {
    return {
      registered: false,
      id: normalized.id,
      errors: validation.errors
    };
  }

  if (tests.has(normalized.id)) {
    return {
      registered: false,
      id: normalized.id,
      errors: ["A test with this ID already exists."]
    };
  }

  tests.set(normalized.id, normalized);

  addHistory({
    action: "TEST_REGISTERED",
    testId: normalized.id,
    name: normalized.name
  });

  return {
    registered: true,
    id: normalized.id,
    definition: clone({
      ...normalized,
      setup: undefined,
      execute: undefined,
      verify: undefined,
      cleanup: undefined
    })
  };
}

/**
 * Remove a registered test.
 */
export function removeAcceptanceTest(testId) {
  if (!tests.has(testId)) {
    return {
      removed: false,
      reason: "TEST_NOT_FOUND"
    };
  }

  tests.delete(testId);

  addHistory({
    action: "TEST_REMOVED",
    testId
  });

  return {
    removed: true,
    testId
  };
}

/**
 * Return registered test definitions without executable functions.
 */
export function listAcceptanceTests(filters = {}) {
  const results = [...tests.values()]
    .filter(test => {
      if (
        filters.category &&
        test.category !== filters.category
      ) {
        return false;
      }

      if (
        filters.critical !== undefined &&
        test.critical !== filters.critical
      ) {
        return false;
      }

      if (
        filters.tag &&
        !test.tags.includes(filters.tag)
      ) {
        return false;
      }

      return true;
    })
    .map(test => ({
      ...clone({
        ...test,
        setup: undefined,
        execute: undefined,
        verify: undefined,
        cleanup: undefined
      })
    }));

  return results;
}

function validateDependencies(testIds) {
  const errors = [];

  for (const testId of testIds) {
    const test = tests.get(testId);

    if (!test) {
      errors.push(`Unknown acceptance test: ${testId}`);
      continue;
    }

    for (const dependency of test.dependencies) {
      if (!tests.has(dependency)) {
        errors.push(
          `${testId} requires missing test ${dependency}.`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

function orderTests(testIds) {
  const ordered = [];
  const visiting = new Set();
  const visited = new Set();
  const errors = [];

  function visit(testId) {
    if (visited.has(testId)) {
      return;
    }

    if (visiting.has(testId)) {
      errors.push(
        `Dependency cycle detected at ${testId}.`
      );
      return;
    }

    const test = tests.get(testId);

    if (!test) {
      errors.push(`Unknown test: ${testId}`);
      return;
    }

    visiting.add(testId);

    for (const dependency of test.dependencies) {
      visit(dependency);
    }

    visiting.delete(testId);
    visited.add(testId);
    ordered.push(testId);
  }

  for (const testId of testIds) {
    visit(testId);
  }

  return {
    valid: errors.length === 0,
    ordered,
    errors
  };
}

/**
 * Create a static acceptance plan.
 *
 * This function does not execute tests.
 */
export function createAcceptancePlan(options = {}) {
  const selectedIds = Array.isArray(options.testIds)
    ? [...new Set(options.testIds)]
    : [...tests.keys()];

  const dependencyValidation =
    validateDependencies(selectedIds);

  const ordering = orderTests(selectedIds);

  const selectedTests = selectedIds
    .map(id => tests.get(id))
    .filter(Boolean);

  const blockers = [
    ...dependencyValidation.errors,
    ...ordering.errors
  ];

  const executionRequirements = selectedTests
    .filter(test => test.requiresExecution)
    .map(test => test.id);

  const destructiveTests = selectedTests
    .filter(test => test.destructive)
    .map(test => test.id);

  return {
    id: createId("REC-PLAN"),
    status: blockers.length
      ? ACCEPTANCE_STATUS.BLOCKED
      : ACCEPTANCE_STATUS.NOT_RUN,
    createdAt: timestamp(),
    testIds: selectedIds,
    executionOrder: ordering.ordered,
    executionRequired: executionRequirements.length > 0,
    executionRequirements,
    destructiveTests,
    blockers,
    tests: selectedTests.map(test => ({
      id: test.id,
      name: test.name,
      category: test.category,
      critical: test.critical,
      dependencies: [...test.dependencies]
    })),
    executionAuthorized: false
  };
}

function normalizeTestContext(options, test) {
  return {
    testId: test.id,
    testName: test.name,
    dependencies: options.dependencies || {},
    fixtures: options.fixtures || {},
    isolated: options.isolated !== false,
    executionId: options.executionId,
    metadata: clone(options.metadata || {}),
    startedAt: timestamp()
  };
}

function validateExecutionAuthorization(options, test) {
  if (
    ACCEPTANCE_CONFIG.requireExplicitExecution &&
    options.execute !== true
  ) {
    return {
      authorized: false,
      reason: "EXPLICIT_EXECUTION_REQUIRED"
    };
  }

  if (
    test.destructive &&
    options.allowDestructive !== true
  ) {
    return {
      authorized: false,
      reason: "DESTRUCTIVE_EXECUTION_NOT_AUTHORIZED"
    };
  }

  if (
    options.production === true &&
    !ACCEPTANCE_CONFIG.allowProductionDependencies
  ) {
    return {
      authorized: false,
      reason: "PRODUCTION_DEPENDENCIES_DISABLED"
    };
  }

  return {
    authorized: true
  };
}

function normalizeExecutionResult(result) {
  if (result === true) {
    return {
      status: ACCEPTANCE_STATUS.PASS,
      message: "Execution completed."
    };
  }

  if (result === false || result === null) {
    return {
      status: ACCEPTANCE_STATUS.FAIL,
      message: "Execution returned an unsuccessful result."
    };
  }

  if (typeof result !== "object") {
    return {
      status: ACCEPTANCE_STATUS.UNVERIFIED,
      message: "Execution returned an unsupported result."
    };
  }

  return {
    status: normalizeStatus(result.status),
    message: result.message || "Execution completed.",
    observations: result.observations || [],
    errors: result.errors || [],
    warnings: result.warnings || [],
    evidence: result.evidence || [],
    data: result.data
  };
}

function normalizeVerificationResult(result) {
  if (result === true) {
    return {
      status: ACCEPTANCE_STATUS.PASS,
      message: "Verification passed."
    };
  }

  if (result === false || result === null) {
    return {
      status: ACCEPTANCE_STATUS.FAIL,
      message: "Verification failed."
    };
  }

  if (typeof result !== "object") {
    return {
      status: ACCEPTANCE_STATUS.UNVERIFIED,
      message: "Verification result is unsupported."
    };
  }

  return {
    status: normalizeStatus(result.status),
    message: result.message || "Verification completed.",
    observations: result.observations || [],
    errors: result.errors || [],
    warnings: result.warnings || [],
    evidence: result.evidence || []
  };
}

/**
 * Execute one registered acceptance test.
 */
export async function runAcceptanceTest(
  testId,
  options = {}
) {
  const test = tests.get(testId);

  if (!test) {
    return createResult({
      testId,
      status: ACCEPTANCE_STATUS.BLOCKED,
      message: "Acceptance test is not registered.",
      errors: ["TEST_NOT_FOUND"]
    });
  }

  const authorization =
    validateExecutionAuthorization(options, test);

  if (!authorization.authorized) {
    return createResult({
      testId,
      status: ACCEPTANCE_STATUS.BLOCKED,
      message: "Test execution is not authorized.",
      errors: [authorization.reason]
    });
  }

  const executionId = createId("REC-EXEC");
  const started = Date.now();

  const context = normalizeTestContext(
    {
      ...options,
      executionId
    },
    test
  );

  let setupResult = null;
  let executionResult = null;
  let verificationResult = null;
  let cleanupResult = null;
  let failure = null;

  try {
    if (typeof test.setup === "function") {
      setupResult = await test.setup(context);

      if (
        setupResult &&
        typeof setupResult === "object" &&
        setupResult.status &&
        normalizeStatus(setupResult.status) !==
          ACCEPTANCE_STATUS.PASS
      ) {
        throw new Error(
          setupResult.message || "Test setup did not pass."
        );
      }
    }

    executionResult = normalizeExecutionResult(
      await test.execute(context, setupResult)
    );

    if (
      executionResult.status !== ACCEPTANCE_STATUS.PASS
    ) {
      failure = executionResult.message;
    } else if (typeof test.verify === "function") {
      verificationResult = normalizeVerificationResult(
        await test.verify(
          context,
          executionResult.data,
          setupResult
        )
      );

      if (
        verificationResult.status !== ACCEPTANCE_STATUS.PASS
      ) {
        failure = verificationResult.message;
      }
    } else {
      verificationResult = {
        status: ACCEPTANCE_STATUS.UNVERIFIED,
        message: "No independent verification function."
      };
    }
  } catch (error) {
    failure = error instanceof Error
      ? error.message
      : String(error);
  } finally {
    if (typeof test.cleanup === "function") {
      try {
        cleanupResult = await test.cleanup(
          context,
          {
            setupResult,
            executionResult,
            verificationResult
          }
        );
      } catch (error) {
        cleanupResult = {
          status: ACCEPTANCE_STATUS.FAIL,
          message: error instanceof Error
            ? error.message
            : String(error)
        };
      }
    } else if (ACCEPTANCE_CONFIG.requireCleanup) {
      cleanupResult = {
        status: ACCEPTANCE_STATUS.BLOCKED,
        message: "Required cleanup function is unavailable."
      };
    }
  }

  let finalStatus = ACCEPTANCE_STATUS.UNVERIFIED;

  if (failure) {
    finalStatus = ACCEPTANCE_STATUS.FAIL;
  } else if (
    !verificationResult ||
    verificationResult.status !== ACCEPTANCE_STATUS.PASS
  ) {
    finalStatus = verificationResult
      ? verificationResult.status
      : ACCEPTANCE_STATUS.UNVERIFIED;
  } else if (
    cleanupResult &&
    cleanupResult.status &&
    normalizeStatus(cleanupResult.status) !==
      ACCEPTANCE_STATUS.PASS
  ) {
    finalStatus = normalizeStatus(cleanupResult.status);
  } else {
    finalStatus = ACCEPTANCE_STATUS.PASS;
  }

  const result = createResult({
    testId,
    status: finalStatus,
    message: failure || (
      verificationResult?.message ||
      executionResult?.message ||
      "Test completed."
    ),
    observations: [
      ...(executionResult?.observations || []),
      ...(verificationResult?.observations || [])
    ],
    errors: [
      ...(executionResult?.errors || []),
      ...(verificationResult?.errors || []),
      ...(failure ? [failure] : [])
    ],
    warnings: [
      ...(executionResult?.warnings || []),
      ...(verificationResult?.warnings || [])
    ],
    evidence: [
      ...(executionResult?.evidence || []),
      ...(verificationResult?.evidence || [])
    ],
    durationMs: Date.now() - started
  });

  addHistory({
    action: "TEST_EXECUTED",
    executionId,
    testId,
    status: result.status,
    durationMs: result.durationMs
  });

  return {
    ...result,
    executionId,
    setupResult: clone(setupResult),
    executionResult: clone(executionResult),
    verificationResult: clone(verificationResult),
    cleanupResult: clone(cleanupResult)
  };
}

/**
 * Execute an acceptance suite.
 *
 * No tests execute unless execute === true.
 */
export async function runAcceptanceSuite(options = {}) {
  const plan = createAcceptancePlan(options);

  if (plan.blockers.length > 0) {
    return {
      id: createId("REC-SUITE"),
      status: ACCEPTANCE_STATUS.BLOCKED,
      plan,
      results: [],
      summary: summarizeResults([]),
      blockers: plan.blockers,
      timestamp: timestamp()
    };
  }

  if (options.execute !== true) {
    return {
      id: createId("REC-SUITE"),
      status: ACCEPTANCE_STATUS.NOT_RUN,
      plan,
      results: [],
      summary: {
        total: plan.testIds.length,
        pass: 0,
        fail: 0,
        blocked: 0,
        unverified: 0,
        notRun: plan.testIds.length
      },
      message: "Static plan generated. Explicit execution is required.",
      timestamp: timestamp()
    };
  }

  const suiteId = createId("REC-SUITE");
  const results = [];
  let halted = false;

  for (const testId of plan.executionOrder) {
    const test = tests.get(testId);

    if (halted) {
      results.push(createResult({
        testId,
        status: ACCEPTANCE_STATUS.NOT_RUN,
        message: "Suite halted after an earlier failure."
      }));

      continue;
    }

    const result = await runAcceptanceTest(testId, {
      ...options,
      executionId: suiteId
    });

    results.push(result);

    if (
      options.stopOnFailure === true &&
      result.status === ACCEPTANCE_STATUS.FAIL
    ) {
      halted = true;
    }

    if (
      test.critical &&
      result.status === ACCEPTANCE_STATUS.FAIL &&
      options.stopOnCriticalFailure === true
    ) {
      halted = true;
    }
  }

  const summary = summarizeResults(results);
  const status = classifySuite(summary);

  const report = {
    id: suiteId,
    status,
    plan,
    results,
    summary,
    halted,
    timestamp: timestamp(),
    knownLimitations: [
      "Passing fixture tests does not prove live engine restoration.",
      "Mock adapters do not establish production adapter availability.",
      "Checksum consistency does not establish source authenticity.",
      "Rollback success does not establish transactional atomicity."
    ]
  };

  suiteReports.set(suiteId, clone(report));

  addHistory({
    action: "SUITE_COMPLETED",
    suiteId,
    status,
    summary
  });

  return report;
}

function summarizeResults(results) {
  const summary = {
    total: results.length,
    pass: 0,
    fail: 0,
    blocked: 0,
    unverified: 0,
    notRun: 0
  };

  for (const result of results) {
    switch (result.status) {
      case ACCEPTANCE_STATUS.PASS:
        summary.pass += 1;
        break;

      case ACCEPTANCE_STATUS.FAIL:
        summary.fail += 1;
        break;

      case ACCEPTANCE_STATUS.BLOCKED:
        summary.blocked += 1;
        break;

      case ACCEPTANCE_STATUS.UNVERIFIED:
        summary.unverified += 1;
        break;

      case ACCEPTANCE_STATUS.NOT_RUN:
        summary.notRun += 1;
        break;
    }
  }

  return summary;
}

function classifySuite(summary) {
  if (summary.fail > 0) {
    return ACCEPTANCE_STATUS.FAIL;
  }

  if (summary.blocked > 0) {
    return ACCEPTANCE_STATUS.BLOCKED;
  }

  if (summary.unverified > 0) {
    return ACCEPTANCE_STATUS.UNVERIFIED;
  }

  if (summary.notRun > 0) {
    return ACCEPTANCE_STATUS.NOT_RUN;
  }

  return ACCEPTANCE_STATUS.PASS;
}

/**
 * Retrieve a completed suite report.
 */
export function getAcceptanceReport(suiteId) {
  const report = suiteReports.get(suiteId);

  return report
    ? clone(report)
    : {
        found: false,
        suiteId
      };
}

/**
 * Return acceptance history.
 */
export function getAcceptanceHistory(options = {}) {
  const limit = Number.isInteger(options.limit)
    ? Math.max(0, options.limit)
    : history.length;

  const records = history.slice(-limit);

  return clone(records);
}

/**
 * Snapshot framework configuration and registrations.
 */
export function getAcceptanceSnapshot() {
  return {
    version: RECOVERY_ACCEPTANCE_VERSION,
    id: RECOVERY_ACCEPTANCE_ID,
    initialized,
    registeredTests: [...tests.values()].map(test => ({
      id: test.id,
      name: test.name,
      category: test.category,
      critical: test.critical,
      destructive: test.destructive,
      dependencies: [...test.dependencies],
      hasSetup: typeof test.setup === "function",
      hasExecute: typeof test.execute === "function",
      hasVerify: typeof test.verify === "function",
      hasCleanup: typeof test.cleanup === "function"
    })),
    suiteCount: suiteReports.size,
    historyCount: history.length,
    config: clone(ACCEPTANCE_CONFIG),
    timestamp: timestamp()
  };
}

/**
 * Validate the acceptance framework itself.
 */
export function validateAcceptanceFramework() {
  const errors = [];
  const warnings = [];

  if (!RECOVERY_ACCEPTANCE_VERSION) {
    errors.push("Missing framework version.");
  }

  if (!RECOVERY_ACCEPTANCE_ID) {
    errors.push("Missing framework ID.");
  }

  for (const [testId, test] of tests.entries()) {
    const validation = validateDefinition(test);

    if (!validation.valid) {
      errors.push(
        ...validation.errors.map(
          error => `${testId}: ${error}`
        )
      );
    }

    for (const dependency of test.dependencies) {
      if (!tests.has(dependency)) {
        warnings.push(
          `${testId} references missing dependency ${dependency}.`
        );
      }
    }
  }

  const ordering = orderTests([...tests.keys()]);

  errors.push(...ordering.errors);

  if (tests.size === 0) {
    warnings.push("No acceptance tests are registered.");
  }

  return {
    valid: errors.length === 0,
    status: errors.length
      ? ACCEPTANCE_STATUS.FAIL
      : warnings.length
        ? ACCEPTANCE_STATUS.UNVERIFIED
        : ACCEPTANCE_STATUS.PASS,
    errors,
    warnings,
    testCount: tests.size,
    timestamp: timestamp()
  };
}

/**
 * Initialize the acceptance framework.
 */
export function initializeAcceptanceFramework() {
  initialized = true;

  const validation = validateAcceptanceFramework();

  addHistory({
    action: "FRAMEWORK_INITIALIZED",
    status: validation.status
  });

  return {
    initialized: true,
    validation,
    snapshot: getAcceptanceSnapshot()
  };
}

/**
 * Reset framework registrations and in-memory reports.
 *
 * This does not reset CMG engines or recovery archives.
 */
export function resetAcceptanceFramework() {
  tests.clear();
  suiteReports.clear();
  history.length = 0;

  initialized = false;
  sequence = 0;

  return {
    reset: true,
    scope: "ACCEPTANCE_FRAMEWORK_ONLY",
    timestamp: timestamp()
  };
}

export const CMGRecoveryAcceptance = Object.freeze({
  version: RECOVERY_ACCEPTANCE_VERSION,
  id: RECOVERY_ACCEPTANCE_ID,
  statuses: ACCEPTANCE_STATUS,
  config: ACCEPTANCE_CONFIG,

  defineAcceptanceTest,
  removeAcceptanceTest,
  listAcceptanceTests,

  createAcceptancePlan,
  runAcceptanceTest,
  runAcceptanceSuite,

  getAcceptanceReport,
  getAcceptanceHistory,
  getAcceptanceSnapshot,

  validate: validateAcceptanceFramework,
  initialize: initializeAcceptanceFramework,
  reset: resetAcceptanceFramework
});

export default CMGRecoveryAcceptance;
