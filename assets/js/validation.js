

/**
 * COMMUNITY MODERNIZATION GRID
 * +1HP HUMANITARIAN PROJECT
 *
 * Cross-Module Validation Architecture
 * Version: 0.5.0
 *
 * 00 — Validation initialization
 * 01 — Module contract validation
 * 02 — Registry validation
 * 03 — Geometry validation
 * 04 — State validation
 * 05 — Event provenance validation
 * 06 — Integrity evaluation validation
 * 07 — CRIO validation
 * 08 — Cross-module correspondence
 * 09 — Invariant evaluation
 * 10 — Acceptance assessment
 * 11 — Validation report
 *
 * PRINCIPLE:
 * A passing structural validation does not establish
 * factual truth, source authenticity, legal compliance,
 * or external system security.
 */

import {
  validateDeterminants,
  getDeterminantsSnapshot
} from "./determinants.js";

import {
  validateGeometryIntegrity,
  validateTopology,
  validateCellContainment,
  validateConnectivity,
  validateTerminalRegistry
} from "./geometry.js";

import {
  validateStateEngine,
  getStateSnapshot,
  getEventLedger,
  validateContinuity,
  validateStateInvariants
} from "./state.js";

import {
  evaluateAllDomains,
  generateIntegrityReport,
  validateAcceptance
} from "./integrity.js";

import {
  validateCRIO,
  getCRIOSnapshot
} from "./crio.js";

export const VALIDATION_VERSION = "0.5.0";

export const VALIDATION_ID =
  "CMG-CROSS-MODULE-VALIDATION-001";

/**
 * 00 — VALIDATION CONFIGURATION
 */

export const VALIDATION_CONFIG = Object.freeze({
  strictMode: true,

  recordWarnings: true,

  preserveFailedChecks: true,

  requireExplicitEvidence: true,

  prohibitSilentRepair: true,

  prohibitAutomaticReclassification: true,

  requiredDomains: Object.freeze([
    "dependencies",
    "registries",
    "geometry",
    "state",
    "provenance",
    "integrity",
    "crio",
    "correspondence",
    "invariants"
  ])
});

/**
 * 01 — VALIDATION STATE
 */

const validationState = {
  initialized: false,

  running: false,

  sequence: 0,

  reports: [],

  latestReport: null,

  failures: [],

  warnings: [],

  observations: []
};

/**
 * 02 — RESULT CLASSIFICATIONS
 */

export const VALIDATION_CLASSIFICATIONS =
  Object.freeze({
    PASS: "pass",
    FAIL: "fail",
    WARNING: "warning",
    UNVERIFIED: "unverified",
    NOT_APPLICABLE: "not-applicable"
  });

/**
 * 03 — RESULT FACTORY
 */

function createCheck({
  id,
  domain,
  classification,
  message,
  evidence = null,
  observations = [],
  limitations = []
}) {
  return {
    id,
    domain,
    classification,
    message,
    evidence,
    observations,
    limitations,
    timestamp: new Date().toISOString()
  };
}

function isPassing(check) {
  return check.classification ===
    VALIDATION_CLASSIFICATIONS.PASS;
}

function isFailing(check) {
  return check.classification ===
    VALIDATION_CLASSIFICATIONS.FAIL;
}

function isWarning(check) {
  return check.classification ===
    VALIDATION_CLASSIFICATIONS.WARNING;
}

function isUnverified(check) {
  return check.classification ===
    VALIDATION_CLASSIFICATIONS.UNVERIFIED;
}

/**
 * 04 — SAFE EXECUTION
 *
 * Validation failures become records.
 * Exceptions are not silently discarded.
 */

function executeCheck({
  id,
  domain,
  operation,
  successMessage,
  failureMessage
}) {
  try {
    const result = operation();

    const valid = result?.valid === true;

    return createCheck({
      id,
      domain,

      classification: valid
        ? VALIDATION_CLASSIFICATIONS.PASS
        : VALIDATION_CLASSIFICATIONS.FAIL,

      message: valid
        ? successMessage
        : failureMessage,

      evidence: result
    });

  } catch (error) {
    return createCheck({
      id,
      domain,
      classification: VALIDATION_CLASSIFICATIONS.FAIL,
      message: failureMessage,

      evidence: {
        error: error?.message || String(error)
      }
    });
  }
}

/**
 * 05 — MODULE CONTRACT VALIDATION
 */

const MODULE_CONTRACTS = Object.freeze({
  determinants: [
    "validateDeterminants",
    "getDeterminantsSnapshot"
  ],

  geometry: [
    "validateGeometryIntegrity",
    "validateTopology",
    "validateCellContainment",
    "validateConnectivity",
    "validateTerminalRegistry"
  ],

  state: [
    "validateStateEngine",
    "getStateSnapshot",
    "getEventLedger",
    "validateContinuity",
    "validateStateInvariants"
  ],

  integrity: [
    "evaluateAllDomains",
    "generateIntegrityReport",
    "validateAcceptance"
  ],

  crio: [
    "validateCRIO",
    "getCRIOSnapshot"
  ]
});

function validateModuleContract(name, moduleObject) {
  const required = MODULE_CONTRACTS[name];

  if (!required) {
    return createCheck({
      id: `CONTRACT-${name}`,
      domain: "dependencies",
      classification: VALIDATION_CLASSIFICATIONS.UNVERIFIED,
      message: `No contract is registered for module ${name}.`
    });
  }

  const missing = required.filter(
    key => typeof moduleObject[key] !== "function"
  );

  return createCheck({
    id: `CONTRACT-${name}`,
    domain: "dependencies",

    classification: missing.length
      ? VALIDATION_CLASSIFICATIONS.FAIL
      : VALIDATION_CLASSIFICATIONS.PASS,

    message: missing.length
      ? `Missing required exports from ${name}.`
      : `Module contract passed for ${name}.`,

    evidence: {
      required,
      missing
    }
  });
}

export function validateModuleContracts() {
  const modules = {
    determinants: {
      validateDeterminants,
      getDeterminantsSnapshot
    },

    geometry: {
      validateGeometryIntegrity,
      validateTopology,
      validateCellContainment,
      validateConnectivity,
      validateTerminalRegistry
    },

    state: {
      validateStateEngine,
      getStateSnapshot,
      getEventLedger,
      validateContinuity,
      validateStateInvariants
    },

    integrity: {
      evaluateAllDomains,
      generateIntegrityReport,
      validateAcceptance
    },

    crio: {
      validateCRIO,
      getCRIOSnapshot
    }
  };

  return Object.entries(modules).map(
    ([name, moduleObject]) =>
      validateModuleContract(name, moduleObject)
  );
}

/**
 * 06 — REGISTRY VALIDATION
 */

export function validateRegistryDomain() {
  return executeCheck({
    id: "REGISTRY-001",
    domain: "registries",

    operation: validateDeterminants,

    successMessage:
      "Determinants and classification registries passed validation.",

    failureMessage:
      "Registry validation failed."
  });
}

/**
 * 07 — GEOMETRY VALIDATION
 */

export function validateGeometryDomain() {
  const checks = [
    executeCheck({
      id: "GEOMETRY-001",
      domain: "geometry",
      operation: validateGeometryIntegrity,
      successMessage: "Overall geometry integrity passed.",
      failureMessage: "Overall geometry integrity failed."
    }),

    executeCheck({
      id: "GEOMETRY-002",
      domain: "geometry",
      operation: validateTopology,
      successMessage: "Geometry topology passed.",
      failureMessage: "Geometry topology failed."
    }),

    executeCheck({
      id: "GEOMETRY-003",
      domain: "geometry",
      operation: validateCellContainment,
      successMessage: "Cell containment validation passed.",
      failureMessage: "Cell containment validation failed."
    }),

    executeCheck({
      id: "GEOMETRY-004",
      domain: "geometry",
      operation: validateConnectivity,
      successMessage: "Connectivity validation passed.",
      failureMessage: "Connectivity validation failed."
    }),

    executeCheck({
      id: "GEOMETRY-005",
      domain: "geometry",
      operation: validateTerminalRegistry,
      successMessage: "Terminal registry correspondence passed.",
      failureMessage: "Terminal registry correspondence failed."
    })
  ];

  return checks;
}

/**
 * 08 — STATE VALIDATION
 */

export function validateStateDomain() {
  const checks = [
    executeCheck({
      id: "STATE-001",
      domain: "state",
      operation: validateStateEngine,
      successMessage: "State engine validation passed.",
      failureMessage: "State engine validation failed."
    }),

    executeCheck({
      id: "STATE-002",
      domain: "state",
      operation: validateStateInvariants,
      successMessage: "State invariants passed.",
      failureMessage: "State invariant validation failed."
    }),

    executeCheck({
      id: "STATE-003",
      domain: "state",
      operation: validateContinuity,
      successMessage: "State continuity validation passed.",
      failureMessage: "State continuity validation failed."
    })
  ];

  return checks;
}

/**
 * 09 — EVENT RECORD VALIDATION
 */

function isValidTimestamp(value) {
  if (typeof value !== "string") {
    return false;
  }

  return Number.isFinite(Date.parse(value));
}

function validateEventRecord(event, index) {
  const missing = [];

  if (!event || typeof event !== "object") {
    return createCheck({
      id: `EVENT-${index}`,
      domain: "provenance",
      classification: VALIDATION_CLASSIFICATIONS.FAIL,
      message: "Event record is not an object."
    });
  }

  if (!event.type) {
    missing.push("type");
  }

  if (!event.timestamp) {
    missing.push("timestamp");
  }

  if (missing.length) {
    return createCheck({
      id: `EVENT-${index}`,
      domain: "provenance",
      classification: VALIDATION_CLASSIFICATIONS.FAIL,
      message: "Event record is missing required fields.",
      evidence: {
        missing
      }
    });
  }

  if (!isValidTimestamp(event.timestamp)) {
    return createCheck({
      id: `EVENT-${index}`,
      domain: "provenance",
      classification: VALIDATION_CLASSIFICATIONS.FAIL,
      message: "Event timestamp is invalid.",
      evidence: {
        timestamp: event.timestamp
      }
    });
  }

  return createCheck({
    id: `EVENT-${index}`,
    domain: "provenance",
    classification: VALIDATION_CLASSIFICATIONS.PASS,
    message: "Event record structure passed validation.",
    evidence: {
      type: event.type,
      timestamp: event.timestamp
    }
  });
}

/**
 * 10 — EVENT CHRONOLOGY
 */

function validateEventChronology(events) {
  const ordered = [];

  let previousTime = null;

  for (let index = 0; index < events.length; index += 1) {
    const event = events[index];

    const currentTime = Date.parse(
      event.timestamp
    );

    if (!Number.isFinite(currentTime)) {
      continue;
    }

    if (
      previousTime !== null &&
      currentTime < previousTime
    ) {
      ordered.push({
        index,
        timestamp: event.timestamp,
        classification:
          VALIDATION_CLASSIFICATIONS.WARNING,
        message:
          "Event timestamp precedes the preceding ledger entry."
      });
    }

    previousTime = currentTime;
  }

  return createCheck({
    id: "PROVENANCE-CHRONOLOGY-001",
    domain: "provenance",

    classification: ordered.length
      ? VALIDATION_CLASSIFICATIONS.WARNING
      : VALIDATION_CLASSIFICATIONS.PASS,

    message: ordered.length
      ? "Event chronology contains ordering discrepancies."
      : "Event chronology is nondecreasing.",

    evidence: {
      discrepancies: ordered
    },

    limitations: [
      "Timestamp ordering does not prove event authenticity.",
      "Equal timestamps do not establish causal ordering.",
      "Clock accuracy and synchronization are not established by this check."
    ]
  });
}

/**
 * 11 — EVENT PROVENANCE DOMAIN
 */

export function validateProvenanceDomain() {
  let events;

  try {
    events = getEventLedger();
  } catch (error) {
    return [
      createCheck({
        id: "PROVENANCE-001",
        domain: "provenance",
        classification: VALIDATION_CLASSIFICATIONS.FAIL,
        message: "Event ledger could not be retrieved.",
        evidence: {
          error: error?.message || String(error)
        }
      })
    ];
  }

  if (!Array.isArray(events)) {
    return [
      createCheck({
        id: "PROVENANCE-002",
        domain: "provenance",
        classification: VALIDATION_CLASSIFICATIONS.FAIL,
        message: "Event ledger is not an array."
      })
    ];
  }

  const checks = events.map(
    (event, index) => validateEventRecord(event, index)
  );

  checks.push(
    validateEventChronology(events)
  );

  if (events.length === 0) {
    checks.push(
      createCheck({
        id: "PROVENANCE-EMPTY-001",
        domain: "provenance",
        classification: VALIDATION_CLASSIFICATIONS.WARNING,
        message: "Event ledger contains no records.",
        limitations: [
          "An empty ledger does not establish that no events occurred."
        ]
      })
    );
  }

  return checks;
}

/**
 * 12 — SNAPSHOT STRUCTURE VALIDATION
 */

function validateSnapshot(name, snapshot, requiredFields) {
  if (!snapshot || typeof snapshot !== "object") {
    return createCheck({
      id: `SNAPSHOT-${name}`,
      domain: "correspondence",
      classification: VALIDATION_CLASSIFICATIONS.FAIL,
      message: `${name} snapshot is unavailable or invalid.`
    });
  }

  const missing = requiredFields.filter(
    field => !(field in snapshot)
  );

  return createCheck({
    id: `SNAPSHOT-${name}`,
    domain: "correspondence",

    classification: missing.length
      ? VALIDATION_CLASSIFICATIONS.WARNING
      : VALIDATION_CLASSIFICATIONS.PASS,

    message: missing.length
      ? `${name} snapshot is missing expected fields.`
      : `${name} snapshot structure passed.`,

    evidence: {
      requiredFields,
      missing
    }
  });
}

/**
 * 13 — CROSS-MODULE CORRESPONDENCE
 */

export function validateModuleCorrespondence() {
  const checks = [];

  let determinants;
  let state;
  let crio;

  try {
    determinants = getDeterminantsSnapshot();

    state = getStateSnapshot();

    crio = getCRIOSnapshot();
  } catch (error) {
    return [
      createCheck({
        id: "CORRESPONDENCE-001",
        domain: "correspondence",
        classification: VALIDATION_CLASSIFICATIONS.FAIL,
        message: "A module snapshot could not be retrieved.",
        evidence: {
          error: error?.message || String(error)
        }
      })
    ];
  }

  checks.push(
    validateSnapshot(
      "determinants",
      determinants,
      []
    )
  );

  checks.push(
    validateSnapshot(
      "state",
      state,
      []
    )
  );

  checks.push(
    validateSnapshot(
      "crio",
      crio,
      []
    )
  );

  return checks;
}

/**
 * 14 — INTEGRITY EVALUATION VALIDATION
 */

export function validateIntegrityDomain() {
  try {
    const evaluation = evaluateAllDomains();

    const report = generateIntegrityReport();

    const acceptance = validateAcceptance();

    const evaluationValid =
      evaluation !== null &&
      typeof evaluation === "object";

    const reportValid =
      report !== null &&
      typeof report === "object";

    const acceptanceValid =
      acceptance !== null &&
      typeof acceptance === "object";

    return [
      createCheck({
        id: "INTEGRITY-001",
        domain: "integrity",

        classification: evaluationValid
          ? VALIDATION_CLASSIFICATIONS.PASS
          : VALIDATION_CLASSIFICATIONS.FAIL,

        message: evaluationValid
          ? "Integrity evaluation returned a structured result."
          : "Integrity evaluation returned an invalid result.",

        evidence: evaluation
      }),

      createCheck({
        id: "INTEGRITY-002",
        domain: "integrity",

        classification: reportValid
          ? VALIDATION_CLASSIFICATIONS.PASS
          : VALIDATION_CLASSIFICATIONS.FAIL,

        message: reportValid
          ? "Integrity report returned a structured result."
          : "Integrity report is invalid.",

        evidence: report
      }),

      createCheck({
        id: "INTEGRITY-003",
        domain: "integrity",

        classification: acceptanceValid
          ? VALIDATION_CLASSIFICATIONS.PASS
          : VALIDATION_CLASSIFICATIONS.FAIL,

        message: acceptanceValid
          ? "Acceptance assessment returned a structured result."
          : "Acceptance assessment is invalid.",

        evidence: acceptance
      })
    ];

  } catch (error) {
    return [
      createCheck({
        id: "INTEGRITY-004",
        domain: "integrity",
        classification: VALIDATION_CLASSIFICATIONS.FAIL,
        message: "Integrity evaluation could not be completed.",
        evidence: {
          error: error?.message || String(error)
        }
      })
    ];
  }
}

/**
 * 15 — CRIO VALIDATION
 */

export function validateCRIODomain() {
  return executeCheck({
    id: "CRIO-001",
    domain: "crio",

    operation: validateCRIO,

    successMessage:
      "CRIO validation passed.",

    failureMessage:
      "CRIO validation failed."
  });
}

/**
 * 16 — INVARIANT REGISTRY CHECK
 *
 * This check verifies the availability of the
 * state invariant validation function.
 * The actual invariant rules are evaluated by
 * validateStateInvariants().
 */

export function validateInvariantDomain() {
  return executeCheck({
    id: "INVARIANT-001",
    domain: "invariants",

    operation: validateStateInvariants,

    successMessage:
      "Registered state invariants passed.",

    failureMessage:
      "One or more state invariants failed."
  });
}

/**
 * 17 — VALIDATION AGGREGATION
 */

function collectAllChecks() {
  return [
    ...validateModuleContracts(),

    validateRegistryDomain(),

    ...validateGeometryDomain(),

    ...validateStateDomain(),

    ...validateProvenanceDomain(),

    ...validateIntegrityDomain(),

    validateCRIODomain(),

    ...validateModuleCorrespondence(),

    validateInvariantDomain()
  ];
}

/**
 * 18 — DOMAIN CLASSIFICATION
 */

function classifyDomain(checks) {
  if (checks.some(isFailing)) {
    return VALIDATION_CLASSIFICATIONS.FAIL;
  }

  if (checks.some(isUnverified)) {
    return VALIDATION_CLASSIFICATIONS.UNVERIFIED;
  }

  if (checks.some(isWarning)) {
    return VALIDATION_CLASSIFICATIONS.WARNING;
  }

  if (checks.every(isPassing)) {
    return VALIDATION_CLASSIFICATIONS.PASS;
  }

  return VALIDATION_CLASSIFICATIONS.UNVERIFIED;
}

function groupChecksByDomain(checks) {
  const groups = {};

  for (const check of checks) {
    if (!groups[check.domain]) {
      groups[check.domain] = [];
    }

    groups[check.domain].push(check);
  }

  return Object.fromEntries(
    Object.entries(groups).map(([domain, items]) => [
      domain,
      {
        classification: classifyDomain(items),
        checks: items
      }
    ])
  );
}

/**
 * 19 — OVERALL CLASSIFICATION
 */

function classifyOverall(domains) {
  const results = Object.values(domains);

  if (results.some(
    item => item.classification ===
      VALIDATION_CLASSIFICATIONS.FAIL
  )) {
    return VALIDATION_CLASSIFICATIONS.FAIL;
  }

  if (results.some(
    item => item.classification ===
      VALIDATION_CLASSIFICATIONS.UNVERIFIED
  )) {
    return VALIDATION_CLASSIFICATIONS.UNVERIFIED;
  }

  if (results.some(
    item => item.classification ===
      VALIDATION_CLASSIFICATIONS.WARNING
  )) {
    return VALIDATION_CLASSIFICATIONS.WARNING;
  }

  return VALIDATION_CLASSIFICATIONS.PASS;
}

/**
 * 20 — VALIDATION SUMMARY
 */

function summarizeChecks(checks) {
  return {
    total: checks.length,

    passed: checks.filter(isPassing).length,

    failed: checks.filter(isFailing).length,

    warnings: checks.filter(isWarning).length,

    unverified: checks.filter(isUnverified).length,

    notApplicable: checks.filter(
      check =>
        check.classification ===
        VALIDATION_CLASSIFICATIONS.NOT_APPLICABLE
    ).length
  };
}

/**
 * 21 — VALIDATION REPORT GENERATION
 */

export function generateValidationReport() {
  if (validationState.running) {
    throw new Error(
      "A validation operation is already running."
    );
  }

  validationState.running = true;

  try {
    validationState.sequence += 1;

    const checks = collectAllChecks();

    const domains = groupChecksByDomain(checks);

    const summary = summarizeChecks(checks);

    const classification =
      classifyOverall(domains);

    const report = {
      id: `${VALIDATION_ID}-${String(
        validationState.sequence
      ).padStart(6, "0")}`,

      version: VALIDATION_VERSION,

      classification,

      accepted:
        classification ===
        VALIDATION_CLASSIFICATIONS.PASS,

      summary,

      domains,

      checks,

      limitations: [
        "Structural validation does not establish factual truth.",
        "Event timestamps do not establish trusted time.",
        "An event ledger without cryptographic controls is not tamper-proof.",
        "Module agreement does not independently establish source authenticity.",
        "Visual activity does not establish diagnostic qualification.",
        "In-memory state does not establish durable persistence.",
        "No external security audit is performed by this validator."
      ],

      timestamp: new Date().toISOString()
    };

    validationState.latestReport = report;

    validationState.reports.push(report);

    validationState.failures = checks.filter(isFailing);

    validationState.warnings = checks.filter(isWarning);

    validationState.observations = checks.filter(
      check =>
        check.classification ===
        VALIDATION_CLASSIFICATIONS.UNVERIFIED
    );

    return report;

  } finally {
    validationState.running = false;
  }
}

/**
 * 22 — ACCEPTANCE GATE
 */

export function evaluateValidationAcceptance(report) {
  const target = report || validationState.latestReport;

  if (!target) {
    return {
      accepted: false,

      classification:
        VALIDATION_CLASSIFICATIONS.UNVERIFIED,

      reason: "No validation report is available."
    };
  }

  const requiredDomains =
    VALIDATION_CONFIG.requiredDomains;

  const missingDomains = requiredDomains.filter(
    domain => !target.domains[domain]
  );

  const failedDomains = requiredDomains.filter(
    domain =>
      target.domains[domain]?.classification ===
      VALIDATION_CLASSIFICATIONS.FAIL
  );

  const unresolvedDomains = requiredDomains.filter(
    domain => {
      const classification =
        target.domains[domain]?.classification;

      return (
        classification ===
          VALIDATION_CLASSIFICATIONS.UNVERIFIED ||
        classification ===
          VALIDATION_CLASSIFICATIONS.WARNING
      );
    }
  );

  const accepted =
    missingDomains.length === 0 &&
    failedDomains.length === 0 &&
    unresolvedDomains.length === 0;

  return {
    accepted,

    classification: accepted
      ? VALIDATION_CLASSIFICATIONS.PASS
      : failedDomains.length
        ? VALIDATION_CLASSIFICATIONS.FAIL
        : VALIDATION_CLASSIFICATIONS.UNVERIFIED,

    missingDomains,

    failedDomains,

    unresolvedDomains,

    reportId: target.id,

    timestamp: new Date().toISOString()
  };
}

/**
 * 23 — PUBLIC VALIDATION ENTRY POINT
 */

export function validateCMGArchitecture() {
  const report = generateValidationReport();

  const acceptance =
    evaluateValidationAcceptance(report);

  return {
    report,
    acceptance
  };
}

/**
 * 24 — VALIDATION HISTORY
 */

export function getValidationHistory() {
  return [...validationState.reports];
}

export function getLatestValidationReport() {
  return validationState.latestReport;
}

/**
 * 25 — VALIDATION SNAPSHOT
 */

export function getValidationSnapshot() {
  return {
    id: VALIDATION_ID,

    version: VALIDATION_VERSION,

    initialized: validationState.initialized,

    running: validationState.running,

    sequence: validationState.sequence,

    latestReportId:
      validationState.latestReport?.id || null,

    reportCount: validationState.reports.length,

    failureCount: validationState.failures.length,

    warningCount: validationState.warnings.length,

    unverifiedCount:
      validationState.observations.length
  };
}

/**
 * 26 — VALIDATOR INITIALIZATION
 */

export function initializeValidator() {
  if (validationState.initialized) {
    return {
      initialized: true,
      repeated: true,
      message: "Validator is already initialized."
    };
  }

  validationState.initialized = true;

  return {
    initialized: true,
    repeated: false,
    id: VALIDATION_ID,
    version: VALIDATION_VERSION,
    timestamp: new Date().toISOString()
  };
}

/**
 * 27 — VALIDATOR RESET
 *
 * Historical reports are intentionally retained
 * unless an explicit administrative reset is called.
 */

export function resetValidator({
  preserveHistory = true
} = {}) {
  validationState.running = false;

  validationState.initialized = false;

  validationState.failures = [];

  validationState.warnings = [];

  validationState.observations = [];

  validationState.latestReport = null;

  if (!preserveHistory) {
    validationState.reports = [];

    validationState.sequence = 0;
  }

  return getValidationSnapshot();
}

/**
 * 28 — PUBLIC API
 */

export const CMGValidator = Object.freeze({
  id: VALIDATION_ID,

  version: VALIDATION_VERSION,

  initialize: initializeValidator,

  validate: validateCMGArchitecture,

  preflight: validateModuleContracts,

  validateRegistries: validateRegistryDomain,

  validateGeometry: validateGeometryDomain,

  validateState: validateStateDomain,

  validateProvenance: validateProvenanceDomain,

  validateIntegrity: validateIntegrityDomain,

  validateCRIO: validateCRIODomain,

  validateCorrespondence: validateModuleCorrespondence,

  validateInvariants: validateInvariantDomain,

  acceptance: evaluateValidationAcceptance,

  report: generateValidationReport,

  history: getValidationHistory,

  latest: getLatestValidationReport,

  snapshot: getValidationSnapshot,

  reset: resetValidator
});

export default CMGValidator;
