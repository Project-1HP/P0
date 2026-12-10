
/**
 * COMMUNITY MODERNIZATION GRID
 * CRIO — Continuous Radiant Integrity Oversight
 *
 * Cross-Module Integrity Engine
 * Version: 0.5.0
 *
 * Responsibilities:
 * - Cross-module correspondence
 * - Structural integrity
 * - Epistemic integrity
 * - Provenance validation
 * - State continuity
 * - Invariant enforcement
 * - Discrepancy propagation
 * - Oversight classification
 * - Acceptance and rejection
 */

import {
  validateGeometryIntegrity
} from "./geometry.js";

import {
  validateDeterminants,
  validateTerminal,
  validateEpistemicTransition,
  INVARIANT_REGISTRY,
  EPISTEMIC_STATES,
  terminalOrder,
  REGISTRY_ID
} from "./determinants.js";

import {
  validateStateEngine,
  validateContinuity,
  validateStateInvariants,
  getAllDocuments,
  getEventLedger,
  getDiscrepancies,
  getFaults,
  LAYER_REGISTRY,
  STATE_ENGINE_ID
} from "./state.js";

export const INTEGRITY_VERSION = "0.5.0";

export const INTEGRITY_ENGINE_ID =
  "CMG-CRIO-INTEGRITY-001";

/**
 * 00 — INTEGRITY INITIALIZATION
 */

export const INTEGRITY_CONFIG = Object.freeze({
  rootIdentifier: "CMG",
  subsystemIdentifier: "CRIO",

  engineIdentifier: INTEGRITY_ENGINE_ID,

  version: INTEGRITY_VERSION,

  geometryRequired: true,
  determinantsRequired: true,
  stateRequired: true,

  provenanceRequired: true,
  invariantValidationRequired: true,
  continuityRequired: true,

  unresolvedDiscrepanciesRemainVisible: true,
  activeFaultsRemainVisible: true,

  automaticEvidencePromotion: false,
  silentFailureSuppression: false,
  silentStateOverwrite: false
});

/**
 * 01 — OVERSIGHT STATES
 */

export const INTEGRITY_STATES = Object.freeze({
  INITIALIZING: "initializing",
  QUALIFIED: "qualified",
  QUALIFIED_WITH_WARNINGS: "qualified-with-warnings",
  DEGRADED: "degraded",
  REJECTED: "rejected",
  UNVERIFIED: "unverified"
});

/**
 * 02 — INTEGRITY DOMAINS
 */

export const INTEGRITY_DOMAINS = Object.freeze({
  GEOMETRY: "geometry",
  DETERMINANTS: "determinants",
  STATE: "state",
  PROVENANCE: "provenance",
  EPISTEMIC: "epistemic",
  CONTINUITY: "continuity",
  INVARIANTS: "invariants",
  CONNECTIVITY: "connectivity"
});

/**
 * 03 — RESULT UTILITIES
 */

function createResult(
  domain,
  valid,
  errors = [],
  warnings = [],
  details = {}
) {
  return {
    domain,
    valid,
    errors,
    warnings,
    details,
    evaluatedAt: new Date().toISOString()
  };
}

function unique(values) {
  return [...new Set(values)];
}

/**
 * 04 — MODULE CORRESPONDENCE
 *
 * Verify that imported modules expose
 * compatible identifiers and registrations.
 */

export function validateModuleCorrespondence() {
  const errors = [];
  const warnings = [];

  if (!REGISTRY_ID) {
    errors.push("Determinants registry identifier missing.");
  }

  if (!STATE_ENGINE_ID) {
    errors.push("State engine identifier missing.");
  }

  if (!INTEGRITY_ENGINE_ID) {
    errors.push("Integrity engine identifier missing.");
  }

  if (!terminalOrder.length) {
    errors.push("Terminal registry is empty.");
  }

  for (const terminal of terminalOrder) {
    const validation = validateTerminal(terminal);

    if (!validation.valid) {
      errors.push(
        `Terminal correspondence failure: ${terminal}`
      );
    }
  }

  const expectedLayers = ["HI", "ME", "LO"];

  for (const layer of expectedLayers) {
    if (!LAYER_REGISTRY[layer]) {
      errors.push(`Operational layer missing: ${layer}`);
    }
  }

  if (INVARIANT_REGISTRY.length === 0) {
    errors.push("No registered integrity invariants.");
  }

  return createResult(
    "module-correspondence",
    errors.length === 0,
    errors,
    warnings,
    {
      registryId: REGISTRY_ID,
      stateEngineId: STATE_ENGINE_ID,
      integrityEngineId: INTEGRITY_ENGINE_ID,
      terminals: [...terminalOrder],
      layers: Object.keys(LAYER_REGISTRY)
    }
  );
}

/**
 * 05 — GEOMETRY INTEGRITY
 */

export function evaluateGeometryIntegrity() {
  try {
    const result = validateGeometryIntegrity();

    return createResult(
      "geometry",
      result.valid,
      result.errors || [],
      [],
      {
        geometry: result.geometry,
        terminals: result.terminals
      }
    );
  } catch (error) {
    return createResult(
      "geometry",
      false,
      [error.message]
    );
  }
}

/**
 * 06 — DETERMINANTS INTEGRITY
 */

export function evaluateDeterminantsIntegrity() {
  try {
    const result = validateDeterminants();

    return createResult(
      "determinants",
      result.valid,
      result.errors || [],
      [],
      {
        registryId: result.registryId,
        version: result.version,
        terminalCount: result.terminalCount,
        classificationCount: result.classificationCount,
        invariantCount: result.invariantCount,
        metricCount: result.metricCount
      }
    );
  } catch (error) {
    return createResult(
      "determinants",
      false,
      [error.message]
    );
  }
}

/**
 * 07 — STATE ENGINE INTEGRITY
 */

export function evaluateStateIntegrity() {
  try {
    const result = validateStateEngine();

    return createResult(
      "state",
      result.valid,
      result.errors || [],
      result.continuity?.warnings || [],
      {
        engine: result.engine,
        version: result.version,
        documentCount:
          result.continuity?.documentCount ?? 0,
        eventCount:
          result.continuity?.eventCount ?? 0
      }
    );
  } catch (error) {
    return createResult(
      "state",
      false,
      [error.message]
    );
  }
}

/**
 * 08 — PROVENANCE VALIDATION
 *
 * Verify record-level provenance completeness.
 *
 * Completeness is not equivalent to authenticity.
 */

export function evaluateProvenanceIntegrity() {
  const errors = [];
  const warnings = [];

  const documents = getAllDocuments();

  let complete = 0;
  let incomplete = 0;

  for (const document of documents) {
    const provenance = document.provenance;

    if (!provenance) {
      incomplete++;

      errors.push(
        `${document.id}: provenance object missing.`
      );

      continue;
    }

    const originValid =
      typeof provenance.originId === "string" &&
      provenance.originId.length > 0;

    const creationTimeValid =
      typeof provenance.createdAt === "string" &&
      Number.isFinite(Date.parse(provenance.createdAt));

    if (!originValid) {
      errors.push(
        `${document.id}: origin identifier missing.`
      );
    }

    if (!creationTimeValid) {
      errors.push(
        `${document.id}: creation timestamp invalid.`
      );
    }

    if (originValid && creationTimeValid) {
      complete++;
    } else {
      incomplete++;
    }

    if (!document.source) {
      warnings.push(
        `${document.id}: no external source declaration.`
      );
    }
  }

  return createResult(
    "provenance",
    errors.length === 0,
    errors,
    warnings,
    {
      totalDocuments: documents.length,
      complete,
      incomplete,
      completenessRatio:
        documents.length === 0
          ? 1
          : complete / documents.length,

      authenticityVerified: false
    }
  );
}

/**
 * 09 — EPISTEMIC INTEGRITY
 *
 * Check epistemic-state qualification.
 * Do not infer truth from classification.
 */

export function evaluateEpistemicIntegrity() {
  const errors = [];
  const warnings = [];

  const documents = getAllDocuments();

  const registeredStates = new Set(
    Object.values(EPISTEMIC_STATES)
  );

  const stateCounts = {};

  for (const document of documents) {
    const state = document.epistemicState;

    if (!registeredStates.has(state)) {
      errors.push(
        `${document.id}: unregistered epistemic state.`
      );

      continue;
    }

    stateCounts[state] = (stateCounts[state] || 0) + 1;

    if (
      state === EPISTEMIC_STATES.UNRESOLVED ||
      state === EPISTEMIC_STATES.DISPUTED
    ) {
      warnings.push(
        `${document.id}: epistemic qualification requires review.`
      );
    }

    if (
      state === EPISTEMIC_STATES.VERIFIED &&
      !document.source
    ) {
      warnings.push(
        `${document.id}: verified state lacks a declared source record.`
      );
    }
  }

  return createResult(
    "epistemic",
    errors.length === 0,
    errors,
    warnings,
    {
      stateCounts,
      totalDocuments: documents.length,
      automaticPromotionEnabled: false
    }
  );
}

/**
 * 10 — RELATIONAL INTEGRITY
 */

export function evaluateRelationalIntegrity() {
  const errors = [];

  const documents = getAllDocuments();

  const documentMap = new Map(
    documents.map(document => [document.id, document])
  );

  for (const document of documents) {
    const { parentId, childIds } = document.relationships;

    if (parentId) {
      const parent = documentMap.get(parentId);

      if (!parent) {
        errors.push(
          `${document.id}: parent reference is orphaned.`
        );
      } else if (
        !parent.relationships.childIds.includes(document.id)
      ) {
        errors.push(
          `${document.id}: reverse parent reference missing.`
        );
      }
    }

    for (const childId of childIds) {
      const child = documentMap.get(childId);

      if (!child) {
        errors.push(
          `${document.id}: child reference is orphaned.`
        );
      } else if (
        child.relationships.parentId !== document.id
      ) {
        errors.push(
          `${document.id}: child-parent correspondence failed.`
        );
      }
    }
  }

  return createResult(
    "relational",
    errors.length === 0,
    errors,
    [],
    {
      documentCount: documents.length
    }
  );
}

/**
 * 11 — EVENT LEDGER INTEGRITY
 *
 * Check sequence continuity and event identity.
 *
 * This is structural validation, not cryptographic
 * tamper detection.
 */

export function evaluateEventLedgerIntegrity() {
  const errors = [];

  const events = getEventLedger();

  const identifiers = new Set();

  for (let index = 0; index < events.length; index++) {
    const event = events[index];

    if (identifiers.has(event.eventId)) {
      errors.push(
        `Duplicate event identifier: ${event.eventId}`
      );
    }

    identifiers.add(event.eventId);

    const expectedSequence = index + 1;

    if (event.sequence !== expectedSequence) {
      errors.push(
        `Event sequence discontinuity at ${event.eventId}.`
      );
    }

    if (
      !event.timestamp ||
      !Number.isFinite(Date.parse(event.timestamp))
    ) {
      errors.push(
        `Invalid event timestamp: ${event.eventId}.`
      );
    }

    if (
      event.documentId &&
      !getAllDocuments().some(
        document => document.id === event.documentId
      )
    ) {
      errors.push(
        `Event references unavailable document: ${event.eventId}.`
      );
    }
  }

  return createResult(
    "event-ledger",
    errors.length === 0,
    errors,
    [
      "Ledger sequence validation does not establish cryptographic immutability."
    ],
    {
      eventCount: events.length,
      sequenceValidated: errors.length === 0,
      cryptographicVerification: false
    }
  );
}

/**
 * 12 — INVARIANT ENFORCEMENT
 */

export function evaluateInvariantIntegrity() {
  try {
    const result = validateStateInvariants();

    const errors = [...(result.errors || [])];

    const identifiers = new Set(
      INVARIANT_REGISTRY.map(item => item.id)
    );

    if (identifiers.size !== INVARIANT_REGISTRY.length) {
      errors.push("Duplicate invariant identifiers detected.");
    }

    for (const invariant of INVARIANT_REGISTRY) {
      if (!invariant.id || !invariant.rule) {
        errors.push("Malformed invariant declaration.");
      }
    }

    return createResult(
      "invariants",
      errors.length === 0,
      errors,
      [],
      {
        invariantCount: INVARIANT_REGISTRY.length
      }
    );
  } catch (error) {
    return createResult(
      "invariants",
      false,
      [error.message]
    );
  }
}

/**
 * 13 — DISCREPANCY PROPAGATION
 *
 * Unresolved discrepancies remain visible.
 * Their presence is not automatically a failure.
 */

export function evaluateDiscrepancies() {
  const discrepancies = getDiscrepancies();

  const unresolved = discrepancies.filter(
    item => item.status === "unresolved"
  );

  const disputed = discrepancies.filter(
    item => item.status === "disputed"
  );

  const underReview = discrepancies.filter(
    item => item.status === "under-review"
  );

  return createResult(
    "discrepancies",
    true,
    [],
    [
      ...unresolved.map(
        item => `Unresolved: ${item.id}`
      ),
      ...disputed.map(
        item => `Disputed: ${item.id}`
      ),
      ...underReview.map(
        item => `Under review: ${item.id}`
      )
    ],
    {
      total: discrepancies.length,
      unresolved: unresolved.length,
      disputed: disputed.length,
      underReview: underReview.length,
      records: discrepancies
    }
  );
}

/**
 * 14 — FAULT PROPAGATION
 */

export function evaluateFaults() {
  const faults = getFaults();

  const active = faults.filter(
    fault => fault.status === "active"
  );

  return createResult(
    "faults",
    active.length === 0,
    active.map(
      fault => `${fault.id}: ${fault.description}`
    ),
    [],
    {
      total: faults.length,
      active: active.length,
      resolved: faults.length - active.length,
      records: faults
    }
  );
}

/**
 * 15 — CONTINUITY
 */

export function evaluateContinuityIntegrity() {
  try {
    const result = validateContinuity();

    return createResult(
      "continuity",
      result.valid,
      result.errors || [],
      result.warnings || [],
      {
        documentCount: result.documentCount,
        eventCount: result.eventCount,
        discrepancyCount: result.discrepancyCount,
        faultCount: result.faultCount
      }
    );
  } catch (error) {
    return createResult(
      "continuity",
      false,
      [error.message]
    );
  }
}

/**
 * 16 — CROSS-MODULE EVALUATION
 *
 * Execute every registered integrity domain.
 */

export function evaluateAllDomains() {
  return {
    correspondence: validateModuleCorrespondence(),

    geometry: evaluateGeometryIntegrity(),

    determinants: evaluateDeterminantsIntegrity(),

    state: evaluateStateIntegrity(),

    provenance: evaluateProvenanceIntegrity(),

    epistemic: evaluateEpistemicIntegrity(),

    relational: evaluateRelationalIntegrity(),

    eventLedger: evaluateEventLedgerIntegrity(),

    invariants: evaluateInvariantIntegrity(),

    discrepancies: evaluateDiscrepancies(),

    faults: evaluateFaults(),

    continuity: evaluateContinuityIntegrity()
  };
}

/**
 * 17 — OVERSIGHT CLASSIFICATION
 *
 * Structural errors reject acceptance.
 * Warnings remain observable.
 */

export function classifyIntegrity(results) {
  const requiredDomains = [
    "correspondence",
    "geometry",
    "determinants",
    "state",
    "provenance",
    "epistemic",
    "relational",
    "eventLedger",
    "invariants",
    "continuity"
  ];

  const missing = requiredDomains.filter(
    domain => !results[domain]
  );

  if (missing.length) {
    return {
      status: INTEGRITY_STATES.UNVERIFIED,
      reason: "Required integrity domains unavailable.",
      missing
    };
  }

  const failed = requiredDomains.filter(
    domain => !results[domain].valid
  );

  const faultFailure =
    results.faults && !results.faults.valid;

  const warnings = Object.values(results)
    .flatMap(result => result.warnings || []);

  if (failed.length) {
    return {
      status: INTEGRITY_STATES.REJECTED,
      reason: "Required integrity validation failed.",
      failed
    };
  }

  if (faultFailure) {
    return {
      status: INTEGRITY_STATES.DEGRADED,
      reason: "Active operational faults detected.",
      warnings
    };
  }

  const hasWarnings =
    warnings.length > 0 ||
    !results.discrepancies.valid;

  return {
    status: hasWarnings
      ? INTEGRITY_STATES.QUALIFIED_WITH_WARNINGS
      : INTEGRITY_STATES.QUALIFIED,

    reason: hasWarnings
      ? "Required checks passed with visible qualifications."
      : "All required structural checks passed.",

    warnings
  };
}

/**
 * 18 — CONSOLIDATED INTEGRITY REPORT
 */

export function generateIntegrityReport() {
  const startedAt = new Date().toISOString();

  const domains = evaluateAllDomains();

  const classification = classifyIntegrity(domains);

  const errors = Object.values(domains)
    .flatMap(result => result.errors || []);

  const warnings = Object.values(domains)
    .flatMap(result => result.warnings || []);

  const report = {
    reportId:
      `${INTEGRITY_ENGINE_ID}-${Date.now()}`,

    engine: INTEGRITY_ENGINE_ID,

    version: INTEGRITY_VERSION,

    configuration: INTEGRITY_CONFIG,

    startedAt,

    completedAt: new Date().toISOString(),

    status: classification.status,

    conclusion: classification.reason,

    accepted:
      classification.status ===
        INTEGRITY_STATES.QUALIFIED ||
      classification.status ===
        INTEGRITY_STATES.QUALIFIED_WITH_WARNINGS,

    domains,

    summary: {
      domainCount: Object.keys(domains).length,

      passed: Object.values(domains)
        .filter(result => result.valid).length,

      failed: Object.values(domains)
        .filter(result => !result.valid).length,

      errorCount: errors.length,

      warningCount: warnings.length
    },

    errors: unique(errors),

    warnings: unique(warnings),

    evidenceQualification:
      "Structural validation does not independently establish factual truth or source authenticity."
  };

  return Object.freeze(report);
}

/**
 * 19 — ACCEPTANCE GATE
 *
 * A qualified result is not equivalent to
 * complete institutional or evidentiary approval.
 */

export function validateAcceptance() {
  const report = generateIntegrityReport();

  return {
    accepted: report.accepted,

    status: report.status,

    reportId: report.reportId,

    blockingErrors: report.errors,

    qualifications: report.warnings,

    requiresHumanReview:
      report.status !== INTEGRITY_STATES.QUALIFIED,

    report
  };
}

/**
 * 20 — INTEGRITY SNAPSHOT
 *
 * Read-only consolidated operational view.
 */

export function getIntegritySnapshot() {
  const report = generateIntegrityReport();

  return {
    engine: INTEGRITY_ENGINE_ID,

    version: INTEGRITY_VERSION,

    timestamp: new Date().toISOString(),

    status: report.status,

    accepted: report.accepted,

    domains: report.domains,

    summary: report.summary,

    errors: report.errors,

    warnings: report.warnings
  };
}

/**
 * 21 — PUBLIC ENGINE EXPORT
 */

export const IntegrityEngine = Object.freeze({
  id: INTEGRITY_ENGINE_ID,

  version: INTEGRITY_VERSION,

  evaluate: evaluateAllDomains,

  report: generateIntegrityReport,

  acceptance: validateAcceptance,

  snapshot: getIntegritySnapshot,

  classify: classifyIntegrity
});

export default IntegrityEngine;
