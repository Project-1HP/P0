
/**
 * COMMUNITY MODERNIZATION GRID
 * +1HP HUMANITARIAN PROJECT
 *
 * Diagnostic Interpretation Engine
 * Version: 0.5.0
 *
 * 00 — Diagnostic initialization
 * 01 — Epistemic classification
 * 02 — Observation registry
 * 03 — Measurement registry
 * 04 — Discrepancy registry
 * 05 — Hypothesis registry
 * 06 — Classification registry
 * 07 — Evidence correspondence
 * 08 — Diagnostic evaluation
 * 09 — Conclusion qualification
 * 10 — Diagnostic report
 *
 * CORE PRINCIPLE:
 *
 * Observation is not measurement.
 * Measurement is not explanation.
 * Hypothesis is not conclusion.
 * Classification is not proof.
 *
 * Every diagnostic conclusion must retain
 * its evidentiary limitations.
 */

import {
  getStateSnapshot,
  getEventLedger
} from "./state.js";

import {
  getCRIOSnapshot
} from "./crio.js";

import {
  evaluateAllDomains,
  generateIntegrityReport
} from "./integrity.js";

export const DIAGNOSTICS_VERSION = "0.5.0";

export const DIAGNOSTICS_ID =
  "CMG-EPISTEMIC-DIAGNOSTICS-001";

/**
 * 00 — CONFIGURATION
 */

export const DIAGNOSTICS_CONFIG = Object.freeze({
  strictEvidenceMode: true,

  requireSourceReference: true,

  requireMeasurementUnit: true,

  requireMeasurementReference: true,

  preserveUnresolvedDiscrepancies: true,

  prohibitAutomaticConclusion: true,

  prohibitAutomaticHypothesisAcceptance: true,

  allowUnverifiedClassification: true,

  maximumHypotheses: 1000,

  maximumObservations: 10000,

  maximumMeasurements: 10000,

  maximumDiscrepancies: 10000
});

/**
 * 01 — EPISTEMIC STATUS REGISTRY
 */

export const EPISTEMIC_STATUS = Object.freeze({
  OBSERVED: "observed",

  MEASURED: "measured",

  REPORTED: "reported",

  INFERRED: "inferred",

  HYPOTHETICAL: "hypothetical",

  CLASSIFIED: "classified",

  CORROBORATED: "corroborated",

  DISPUTED: "disputed",

  UNVERIFIED: "unverified",

  REJECTED: "rejected",

  DEFERRED: "deferred",

  CONCLUDED: "concluded"
});

/**
 * 02 — DIAGNOSTIC RECORD TYPES
 */

export const DIAGNOSTIC_TYPES = Object.freeze({
  OBSERVATION: "observation",

  MEASUREMENT: "measurement",

  DISCREPANCY: "discrepancy",

  HYPOTHESIS: "hypothesis",

  CLASSIFICATION: "classification",

  EVIDENCE: "evidence",

  CONCLUSION: "conclusion"
});

/**
 * 03 — DIAGNOSTIC CLASSIFICATIONS
 */

export const DIAGNOSTIC_CLASSIFICATIONS =
  Object.freeze({
    PASS: "pass",

    FAIL: "fail",

    WARNING: "warning",

    UNVERIFIED: "unverified",

    INDETERMINATE: "indeterminate",

    NOT_EVALUATED: "not-evaluated"
  });

/**
 * 04 — INTERNAL REGISTRIES
 */

const registries = {
  observations: new Map(),

  measurements: new Map(),

  discrepancies: new Map(),

  hypotheses: new Map(),

  classifications: new Map(),

  conclusions: new Map()
};

const diagnosticState = {
  initialized: false,

  running: false,

  sequence: 0,

  reports: [],

  latestReport: null,

  errors: []
};

/**
 * 05 — IDENTIFIER GENERATION
 */

function createIdentifier(prefix) {
  diagnosticState.sequence += 1;

  return [
    prefix,
    Date.now().toString(36),
    diagnosticState.sequence.toString(36)
  ].join("-");
}

/**
 * 06 — GENERAL VALIDATION HELPERS
 */

function isNonEmptyString(value) {
  return (
    typeof value === "string" &&
    value.trim().length > 0
  );
}

function isFiniteNumber(value) {
  return (
    typeof value === "number" &&
    Number.isFinite(value)
  );
}

function isValidTimestamp(value) {
  return (
    typeof value === "string" &&
    Number.isFinite(Date.parse(value))
  );
}

function cloneRecord(record) {
  return structuredClone(record);
}

function recordError(stage, error) {
  const record = {
    stage,

    message: error?.message || String(error),

    timestamp: new Date().toISOString()
  };

  diagnosticState.errors.push(record);

  return record;
}

function requireReference(reference, fieldName) {
  if (
    DIAGNOSTICS_CONFIG.requireSourceReference &&
    !isNonEmptyString(reference)
  ) {
    throw new Error(
      `${fieldName} is required.`
    );
  }
}

/**
 * 07 — BASE RECORD CONSTRUCTION
 */

function createBaseRecord({
  id,
  type,
  status,
  sourceReference,
  description,
  metadata = {}
}) {
  return {
    id: id || createIdentifier(type.toUpperCase()),

    type,

    status,

    sourceReference,

    description,

    metadata,

    createdAt: new Date().toISOString(),

    updatedAt: new Date().toISOString()
  };
}

/**
 * 08 — OBSERVATION REGISTRY
 *
 * Observations describe recorded conditions.
 * They do not automatically establish causation.
 */

export function registerObservation({
  id,
  sourceReference,
  description,
  observedAt = new Date().toISOString(),
  observer = null,
  context = {},
  status = EPISTEMIC_STATUS.OBSERVED
} = {}) {
  requireReference(
    sourceReference,
    "Observation sourceReference"
  );

  if (!isNonEmptyString(description)) {
    throw new Error(
      "Observation description is required."
    );
  }

  if (!isValidTimestamp(observedAt)) {
    throw new Error(
      "Observation timestamp is invalid."
    );
  }

  if (
    registries.observations.size >=
    DIAGNOSTICS_CONFIG.maximumObservations
  ) {
    throw new Error(
      "Observation registry capacity reached."
    );
  }

  const record = createBaseRecord({
    id,
    type: DIAGNOSTIC_TYPES.OBSERVATION,
    status,
    sourceReference,
    description,
    metadata: {
      observer,
      context,
      observedAt
    }
  });

  registries.observations.set(
    record.id,
    record
  );

  return cloneRecord(record);
}

export function getObservation(id) {
  const record = registries.observations.get(id);

  return record ? cloneRecord(record) : null;
}

export function getObservations() {
  return [...registries.observations.values()]
    .map(cloneRecord);
}

/**
 * 09 — MEASUREMENT REGISTRY
 *
 * A measurement requires:
 * - Numerical value
 * - Unit
 * - Measurement reference
 * - Source reference
 *
 * This module does not certify instrument calibration.
 */

export function registerMeasurement({
  id,
  sourceReference,
  measurementReference,
  value,
  unit,
  measuredAt = new Date().toISOString(),
  method = null,
  instrument = null,
  calibrationReference = null,
  uncertainty = null,
  context = {}
} = {}) {
  requireReference(
    sourceReference,
    "Measurement sourceReference"
  );

  requireReference(
    measurementReference,
    "Measurement measurementReference"
  );

  if (!isFiniteNumber(value)) {
    throw new TypeError(
      "Measurement value must be finite."
    );
  }

  if (!isNonEmptyString(unit)) {
    throw new Error(
      "Measurement unit is required."
    );
  }

  if (!isValidTimestamp(measuredAt)) {
    throw new Error(
      "Measurement timestamp is invalid."
    );
  }

  if (
    uncertainty !== null &&
    (!isFiniteNumber(uncertainty) || uncertainty < 0)
  ) {
    throw new Error(
      "Measurement uncertainty must be a non-negative finite number."
    );
  }

  if (
    registries.measurements.size >=
    DIAGNOSTICS_CONFIG.maximumMeasurements
  ) {
    throw new Error(
      "Measurement registry capacity reached."
    );
  }

  const record = createBaseRecord({
    id,
    type: DIAGNOSTIC_TYPES.MEASUREMENT,
    status: EPISTEMIC_STATUS.MEASURED,
    sourceReference,
    description: `Measurement: ${value} ${unit}`,

    metadata: {
      measurementReference,
      value,
      unit,
      measuredAt,
      method,
      instrument,
      calibrationReference,
      uncertainty,
      context,

      calibrationVerified: false
    }
  });

  registries.measurements.set(
    record.id,
    record
  );

  return cloneRecord(record);
}

export function getMeasurement(id) {
  const record = registries.measurements.get(id);

  return record ? cloneRecord(record) : null;
}

export function getMeasurements() {
  return [...registries.measurements.values()]
    .map(cloneRecord);
}

/**
 * 10 — DISCREPANCY REGISTRY
 *
 * A discrepancy records a difference.
 * It does not decide which source is correct.
 */

export function registerDiscrepancy({
  id,
  sourceReference,
  description,
  subjectReference = null,
  expectedValue = null,
  observedValue = null,
  difference = null,
  status = EPISTEMIC_STATUS.DISPUTED,
  context = {}
} = {}) {
  requireReference(
    sourceReference,
    "Discrepancy sourceReference"
  );

  if (!isNonEmptyString(description)) {
    throw new Error(
      "Discrepancy description is required."
    );
  }

  if (
    registries.discrepancies.size >=
    DIAGNOSTICS_CONFIG.maximumDiscrepancies
  ) {
    throw new Error(
      "Discrepancy registry capacity reached."
    );
  }

  const record = createBaseRecord({
    id,
    type: DIAGNOSTIC_TYPES.DISCREPANCY,
    status,
    sourceReference,
    description,

    metadata: {
      subjectReference,
      expectedValue,
      observedValue,
      difference,
      context,
      resolution: null
    }
  });

  registries.discrepancies.set(
    record.id,
    record
  );

  return cloneRecord(record);
}

/**
 * 11 — DISCREPANCY RESOLUTION
 *
 * Resolution requires an explicit reference.
 * The original discrepancy is retained.
 */

export function resolveDiscrepancy({
  id,
  resolutionReference,
  resolutionDescription,
  resolutionStatus = EPISTEMIC_STATUS.CONCLUDED
} = {}) {
  const record = registries.discrepancies.get(id);

  if (!record) {
    throw new Error(
      `Discrepancy not found: ${id}`
    );
  }

  requireReference(
    resolutionReference,
    "Resolution reference"
  );

  if (!isNonEmptyString(resolutionDescription)) {
    throw new Error(
      "Resolution description is required."
    );
  }

  const updated = {
    ...record,

    updatedAt: new Date().toISOString(),

    metadata: {
      ...record.metadata,

      resolution: {
        reference: resolutionReference,

        description: resolutionDescription,

        status: resolutionStatus,

        timestamp: new Date().toISOString()
      }
    }
  };

  registries.discrepancies.set(id, updated);

  return cloneRecord(updated);
}

export function getDiscrepancy(id) {
  const record = registries.discrepancies.get(id);

  return record ? cloneRecord(record) : null;
}

export function getDiscrepancies() {
  return [...registries.discrepancies.values()]
    .map(cloneRecord);
}

/**
 * 12 — HYPOTHESIS REGISTRY
 *
 * A hypothesis is a proposed explanation.
 * Registration does not constitute acceptance.
 */

export function registerHypothesis({
  id,
  sourceReference,
  statement,
  supportingObservations = [],
  supportingMeasurements = [],
  alternativeExplanations = [],
  assumptions = [],
  status = EPISTEMIC_STATUS.HYPOTHETICAL
} = {}) {
  requireReference(
    sourceReference,
    "Hypothesis sourceReference"
  );

  if (!isNonEmptyString(statement)) {
    throw new Error(
      "Hypothesis statement is required."
    );
  }

  if (
    registries.hypotheses.size >=
    DIAGNOSTICS_CONFIG.maximumHypotheses
  ) {
    throw new Error(
      "Hypothesis registry capacity reached."
    );
  }

  const record = createBaseRecord({
    id,
    type: DIAGNOSTIC_TYPES.HYPOTHESIS,
    status,
    sourceReference,
    description: statement,

    metadata: {
      supportingObservations,
      supportingMeasurements,
      alternativeExplanations,
      assumptions,
      evaluation: null
    }
  });

  registries.hypotheses.set(
    record.id,
    record
  );

  return cloneRecord(record);
}

/**
 * 13 — HYPOTHESIS EVALUATION
 *
 * This checks reference correspondence.
 * It does not establish scientific validity.
 */

export function evaluateHypothesis(id) {
  const record = registries.hypotheses.get(id);

  if (!record) {
    throw new Error(
      `Hypothesis not found: ${id}`
    );
  }

  const missingObservations =
    record.metadata.supportingObservations.filter(
      reference =>
        !registries.observations.has(reference)
    );

  const missingMeasurements =
    record.metadata.supportingMeasurements.filter(
      reference =>
        !registries.measurements.has(reference)
    );

  const hasAlternatives =
    record.metadata.alternativeExplanations.length > 0;

  const complete =
    missingObservations.length === 0 &&
    missingMeasurements.length === 0;

  const evaluation = {
    status: complete
      ? EPISTEMIC_STATUS.DEFERRED
      : EPISTEMIC_STATUS.UNVERIFIED,

    referenceCorrespondence: complete,

    missingObservations,

    missingMeasurements,

    alternativesRecorded: hasAlternatives,

    conclusionAuthorized: false,

    limitations: [
      "Reference correspondence does not establish causal validity.",
      "Supporting records may be inaccurate or incomplete.",
      "Alternative explanations require substantive evaluation."
    ],

    timestamp: new Date().toISOString()
  };

  const updated = {
    ...record,

    updatedAt: new Date().toISOString(),

    metadata: {
      ...record.metadata,

      evaluation
    }
  };

  registries.hypotheses.set(id, updated);

  return cloneRecord(updated);
}

export function getHypothesis(id) {
  const record = registries.hypotheses.get(id);

  return record ? cloneRecord(record) : null;
}

export function getHypotheses() {
  return [...registries.hypotheses.values()]
    .map(cloneRecord);
}

/**
 * 14 — CLASSIFICATION REGISTRY
 *
 * Every classification must identify its rule
 * and its supporting source.
 */

export function registerClassification({
  id,
  sourceReference,
  subjectReference,
  classification,
  ruleReference,
  rationale,
  confidence = null,
  status = EPISTEMIC_STATUS.CLASSIFIED
} = {}) {
  requireReference(
    sourceReference,
    "Classification sourceReference"
  );

  requireReference(
    subjectReference,
    "Classification subjectReference"
  );

  requireReference(
    ruleReference,
    "Classification ruleReference"
  );

  if (!isNonEmptyString(classification)) {
    throw new Error(
      "Classification value is required."
    );
  }

  if (!isNonEmptyString(rationale)) {
    throw new Error(
      "Classification rationale is required."
    );
  }

  if (
    confidence !== null &&
    (
      !isFiniteNumber(confidence) ||
      confidence < 0 ||
      confidence > 1
    )
  ) {
    throw new RangeError(
      "Confidence must be between 0 and 1."
    );
  }

  const record = createBaseRecord({
    id,
    type: DIAGNOSTIC_TYPES.CLASSIFICATION,
    status,
    sourceReference,
    description: rationale,

    metadata: {
      subjectReference,
      classification,
      ruleReference,
      confidence,
      confidenceScale: "0-1",
      confidenceIsProbability: false
    }
  });

  registries.classifications.set(
    record.id,
    record
  );

  return cloneRecord(record);
}

export function getClassifications() {
  return [...registries.classifications.values()]
    .map(cloneRecord);
}

/**
 * 15 — EVIDENCE CORRESPONDENCE
 *
 * The diagnostic engine checks whether references
 * resolve to locally registered records.
 *
 * It does not authenticate the external source.
 */

function validateEvidenceReference(reference) {
  const matches = [
    registries.observations.has(reference),
    registries.measurements.has(reference),
    registries.discrepancies.has(reference),
    registries.hypotheses.has(reference),
    registries.classifications.has(reference)
  ];

  return matches.some(Boolean);
}

export function validateEvidenceReferences(references = []) {
  if (!Array.isArray(references)) {
    throw new TypeError(
      "Evidence references must be an array."
    );
  }

  const results = references.map(reference => ({
    reference,

    resolved: isNonEmptyString(reference) &&
      validateEvidenceReference(reference)
  }));

  return {
    valid: results.every(item => item.resolved),

    total: results.length,

    resolved: results.filter(item => item.resolved).length,

    unresolved: results.filter(item => !item.resolved),

    results,

    limitation:
      "Local reference resolution does not establish source authenticity."
  };
}

/**
 * 16 — SOURCE SNAPSHOT COLLECTION
 */

function collectSourceSnapshots() {
  return {
    state: getStateSnapshot(),

    crio: getCRIOSnapshot(),

    eventLedger: getEventLedger()
  };
}

/**
 * 17 — EPISTEMIC INVENTORY
 */

export function getEpistemicInventory() {
  return {
    observations: getObservations(),

    measurements: getMeasurements(),

    discrepancies: getDiscrepancies(),

    hypotheses: getHypotheses(),

    classifications: getClassifications(),

    conclusions: getConclusions()
  };
}

/**
 * 18 — DISCREPANCY REVIEW
 */

function reviewDiscrepancies() {
  const records = getDiscrepancies();

  const unresolved = records.filter(
    record => !record.metadata.resolution
  );

  const resolved = records.filter(
    record => Boolean(record.metadata.resolution)
  );

  return {
    total: records.length,

    unresolvedCount: unresolved.length,

    resolvedCount: resolved.length,

    unresolved,

    resolved
  };
}

/**
 * 19 — MEASUREMENT QUALIFICATION
 */

function qualifyMeasurements() {
  const records = getMeasurements();

  return records.map(record => {
    const metadata = record.metadata;

    const qualified =
      isFiniteNumber(metadata.value) &&
      isNonEmptyString(metadata.unit) &&
      isNonEmptyString(metadata.measurementReference) &&
      isNonEmptyString(record.sourceReference);

    return {
      measurementId: record.id,

      structurallyQualified: qualified,

      calibrationVerified:
        metadata.calibrationVerified === true,

      instrument: metadata.instrument,

      calibrationReference:
        metadata.calibrationReference,

      uncertainty: metadata.uncertainty,

      limitations: [
        "Structural qualification does not establish instrument accuracy.",
        "Calibration status requires independent supporting documentation.",
        "Measurement uncertainty must be interpreted in relation to the method."
      ]
    };
  });
}

/**
 * 20 — INTEGRITY CONTEXT
 */

function collectIntegrityContext() {
  try {
    return {
      evaluation: evaluateAllDomains(),

      report: generateIntegrityReport(),

      available: true
    };
  } catch (error) {
    return {
      available: false,

      error: error?.message || String(error)
    };
  }
}

/**
 * 21 — DIAGNOSTIC EVALUATION
 */

export function runDiagnosticEvaluation({
  includeIntegrity = true
} = {}) {
  if (diagnosticState.running) {
    throw new Error(
      "Diagnostic evaluation is already running."
    );
  }

  diagnosticState.running = true;

  try {
    const sources = collectSourceSnapshots();

    const inventory = getEpistemicInventory();

    const discrepancyReview =
      reviewDiscrepancies();

    const measurementReview =
      qualifyMeasurements();

    const integrity = includeIntegrity
      ? collectIntegrityContext()
      : {
          available: false,
          reason: "Integrity evaluation excluded by request."
        };

    const eventLedgerAvailable =
      Array.isArray(sources.eventLedger);

    const sourceSnapshotAvailable =
      Boolean(sources.state) &&
      Boolean(sources.crio);

    const unresolvedDiscrepancies =
      discrepancyReview.unresolvedCount > 0;

    const unverifiedMeasurements =
      measurementReview.some(
        item => !item.calibrationVerified
      );

    const structuralFailures =
      !eventLedgerAvailable ||
      !sourceSnapshotAvailable;

    let classification =
      DIAGNOSTIC_CLASSIFICATIONS.UNVERIFIED;

    if (structuralFailures) {
      classification =
        DIAGNOSTIC_CLASSIFICATIONS.FAIL;
    } else if (
      unresolvedDiscrepancies ||
      unverifiedMeasurements ||
      !integrity.available
    ) {
      classification =
        DIAGNOSTIC_CLASSIFICATIONS.WARNING;
    } else {
      classification =
        DIAGNOSTIC_CLASSIFICATIONS.INDETERMINATE;
    }

    const report = {
      id: createIdentifier("DIAGNOSTIC"),

      engine: DIAGNOSTICS_ID,

      version: DIAGNOSTICS_VERSION,

      classification,

      conclusion: {
        status: EPISTEMIC_STATUS.UNVERIFIED,

        statement:
          "The available records have been inventoried and structurally reviewed. This evaluation does not independently establish factual truth or causation.",

        conclusionAuthorized: false
      },

      inventory: {
        observationCount:
          inventory.observations.length,

        measurementCount:
          inventory.measurements.length,

        discrepancyCount:
          inventory.discrepancies.length,

        hypothesisCount:
          inventory.hypotheses.length,

        classificationCount:
          inventory.classifications.length,

        conclusionCount:
          inventory.conclusions.length
      },

      discrepancyReview,

      measurementReview,

      sourceAvailability: {
        eventLedgerAvailable,

        sourceSnapshotAvailable,

        integrityAvailable: integrity.available
      },

      integrity,

      observations: inventory.observations,

      measurements: inventory.measurements,

      hypotheses: inventory.hypotheses,

      classifications: inventory.classifications,

      limitations: [
        "This report is an interpretation of available records.",
        "Missing records are not proof that an event did not occur.",
        "Measurements are not automatically calibrated or certified.",
        "Discrepancies remain visible until explicitly resolved.",
        "Hypotheses remain hypotheses until independently evaluated.",
        "The report does not establish causation.",
        "The report does not establish legal or institutional compliance.",
        "No external source authentication is performed."
      ],

      timestamp: new Date().toISOString()
    };

    diagnosticState.latestReport = report;

    diagnosticState.reports.push(report);

    return structuredClone(report);

  } catch (error) {
    recordError("diagnostic-evaluation", error);

    throw error;

  } finally {
    diagnosticState.running = false;
  }
}

/**
 * 22 — CONCLUSION REGISTRY
 *
 * Conclusions require explicit authorization references.
 * This prevents a diagnostic run from silently
 * promoting observations or hypotheses into conclusions.
 */

export function registerConclusion({
  id,
  sourceReference,
  statement,
  evidenceReferences = [],
  evaluationReference,
  limitations = [],
  authorizedBy,
  status = EPISTEMIC_STATUS.CONCLUDED
} = {}) {
  requireReference(
    sourceReference,
    "Conclusion sourceReference"
  );

  requireReference(
    evaluationReference,
    "Conclusion evaluationReference"
  );

  requireReference(
    authorizedBy,
    "Conclusion authorizedBy"
  );

  if (!isNonEmptyString(statement)) {
    throw new Error(
      "Conclusion statement is required."
    );
  }

  const evidence =
    validateEvidenceReferences(evidenceReferences);

  if (!evidence.valid) {
    throw new Error(
      "Conclusion contains unresolved evidence references."
    );
  }

  if (!Array.isArray(limitations)) {
    throw new TypeError(
      "Conclusion limitations must be an array."
    );
  }

  const record = createBaseRecord({
    id,
    type: DIAGNOSTIC_TYPES.CONCLUSION,
    status,
    sourceReference,
    description: statement,

    metadata: {
      evidenceReferences,
      evaluationReference,
      limitations,
      authorizedBy,
      evidenceCorrespondence: evidence,
      independentlyVerified: false
    }
  });

  registries.conclusions.set(
    record.id,
    record
  );

  return cloneRecord(record);
}

export function getConclusion(id) {
  const record = registries.conclusions.get(id);

  return record ? cloneRecord(record) : null;
}

export function getConclusions() {
  return [...registries.conclusions.values()]
    .map(cloneRecord);
}

/**
 * 23 — DIAGNOSTIC REPORT VALIDATION
 */

export function validateDiagnosticReport(report) {
  if (!report || typeof report !== "object") {
    return {
      valid: false,

      errors: [
        "Diagnostic report is missing or invalid."
      ]
    };
  }

  const requiredFields = [
    "id",
    "engine",
    "version",
    "classification",
    "conclusion",
    "inventory",
    "timestamp"
  ];

  const missing = requiredFields.filter(
    field => !(field in report)
  );

  const errors = [];

  if (missing.length) {
    errors.push(
      `Missing fields: ${missing.join(", ")}`
    );
  }

  if (
    report.conclusion &&
    report.conclusion.conclusionAuthorized !== false
  ) {
    errors.push(
      "Diagnostic report must not automatically authorize a conclusion."
    );
  }

  return {
    valid: errors.length === 0,

    errors,

    reportId: report.id || null,

    timestamp: new Date().toISOString()
  };
}

/**
 * 24 — DIAGNOSTIC HISTORY
 */

export function getDiagnosticHistory() {
  return diagnosticState.reports.map(
    report => structuredClone(report)
  );
}

export function getLatestDiagnosticReport() {
  return diagnosticState.latestReport
    ? structuredClone(diagnosticState.latestReport)
    : null;
}

/**
 * 25 — DIAGNOSTIC SNAPSHOT
 */

export function getDiagnosticsSnapshot() {
  return {
    id: DIAGNOSTICS_ID,

    version: DIAGNOSTICS_VERSION,

    initialized: diagnosticState.initialized,

    running: diagnosticState.running,

    sequence: diagnosticState.sequence,

    latestReportId:
      diagnosticState.latestReport?.id || null,

    counts: {
      observations: registries.observations.size,

      measurements: registries.measurements.size,

      discrepancies: registries.discrepancies.size,

      hypotheses: registries.hypotheses.size,

      classifications: registries.classifications.size,

      conclusions: registries.conclusions.size
    },

    reportCount: diagnosticState.reports.length,

    errorCount: diagnosticState.errors.length
  };
}

/**
 * 26 — INITIALIZATION
 */

export function initializeDiagnostics() {
  if (diagnosticState.initialized) {
    return {
      initialized: true,

      repeated: true,

      id: DIAGNOSTICS_ID
    };
  }

  diagnosticState.initialized = true;

  return {
    initialized: true,

    repeated: false,

    id: DIAGNOSTICS_ID,

    version: DIAGNOSTICS_VERSION,

    timestamp: new Date().toISOString()
  };
}

/**
 * 27 — RESET
 *
 * Resetting the engine clears in-memory records.
 * It does not erase external records or prior exports.
 */

export function resetDiagnostics({
  preserveReports = true
} = {}) {
  for (const registry of Object.values(registries)) {
    registry.clear();
  }

  diagnosticState.initialized = false;

  diagnosticState.running = false;

  diagnosticState.latestReport = null;

  diagnosticState.errors = [];

  if (!preserveReports) {
    diagnosticState.reports = [];

    diagnosticState.sequence = 0;
  }

  return getDiagnosticsSnapshot();
}

/**
 * 28 — PUBLIC API
 */

export const CMGDiagnostics = Object.freeze({
  id: DIAGNOSTICS_ID,

  version: DIAGNOSTICS_VERSION,

  initialize: initializeDiagnostics,

  registerObservation,

  registerMeasurement,

  registerDiscrepancy,

  resolveDiscrepancy,

  registerHypothesis,

  evaluateHypothesis,

  registerClassification,

  registerConclusion,

  validateEvidenceReferences,

  validateReport: validateDiagnosticReport,

  run: runDiagnosticEvaluation,

  inventory: getEpistemicInventory,

  observations: getObservations,

  measurements: getMeasurements,

  discrepancies: getDiscrepancies,

  hypotheses: getHypotheses,

  classifications: getClassifications,

  conclusions: getConclusions,

  history: getDiagnosticHistory,

  latest: getLatestDiagnosticReport,

  snapshot: getDiagnosticsSnapshot,

  reset: resetDiagnostics
});

export default CMGDiagnostics;
