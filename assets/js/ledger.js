
/**
 * COMMUNITY MODERNIZATION GRID
 * +1HP HUMANITARIAN PROJECT
 *
 * APPEND-ONLY EVENT LEDGER
 *
 * Version: 0.5.0
 *
 * 00 — Initialization
 * 01 — Event schema
 * 02 — Event sequencing
 * 03 — Event registration
 * 04 — Event references
 * 05 — State transition records
 * 06 — Integrity checkpoints
 * 07 — Chronological reconstruction
 * 08 — Continuity validation
 * 09 — Ledger verification
 * 10 — Ledger reporting
 *
 * CORE PRINCIPLE:
 *
 * An event is recorded as an event.
 * A measurement is recorded as a measurement.
 * An interpretation is recorded as an interpretation.
 *
 * No event silently overwrites an earlier event.
 *
 * STORAGE:
 * In-memory application registry.
 *
 * This implementation does not yet provide
 * cryptographic immutability or durable storage.
 */

export const LEDGER_VERSION = "0.5.0";

export const LEDGER_ID =
  "CMG-APPEND-ONLY-EVENT-LEDGER-001";

/**
 * 00 — CONFIGURATION
 */

export const LEDGER_CONFIG = Object.freeze({
  appendOnly: true,

  requireEventType: true,

  requireSourceReference: true,

  requireEventTimestamp: true,

  requireSequenceContinuity: true,

  preserveRejectedEvents: true,

  requireParentEventForDerivation: true,

  maximumEvents: 100000,

  maximumReferencesPerEvent: 256,

  maximumReconstructionDepth: 10000,

  checkpointInterval: 100,

  prohibitSilentMutation: true
});

/**
 * 01 — EVENT TYPES
 */

export const LEDGER_EVENT_TYPES = Object.freeze({
  INITIALIZATION: "initialization",

  DOCUMENT_CREATED: "document-created",

  DOCUMENT_UPDATED: "document-updated",

  DOCUMENT_TRANSITION: "document-transition",

  OBSERVATION_REGISTERED: "observation-registered",

  MEASUREMENT_REGISTERED: "measurement-registered",

  DISCREPANCY_REGISTERED: "discrepancy-registered",

  HYPOTHESIS_REGISTERED: "hypothesis-registered",

  CLASSIFICATION_REGISTERED: "classification-registered",

  CONCLUSION_REGISTERED: "conclusion-registered",

  PROVENANCE_REGISTERED: "provenance-registered",

  TRANSFORMATION_RECORDED: "transformation-recorded",

  CUSTODY_RECORDED: "custody-recorded",

  DISTURBANCE_DETECTED: "disturbance-detected",

  DISTURBANCE_RESOLVED: "disturbance-resolved",

  TERMINAL_ACTIVATED: "terminal-activated",

  PROPAGATION_STARTED: "propagation-started",

  PROPAGATION_COMPLETED: "propagation-completed",

  INTEGRITY_EVALUATED: "integrity-evaluated",

  DIAGNOSTIC_EVALUATED: "diagnostic-evaluated",

  CHECKPOINT_CREATED: "checkpoint-created",

  CORRECTION_RECORDED: "correction-recorded",

  CUSTOM: "custom"
});

/**
 * 02 — EVENT STATUS
 */

export const LEDGER_EVENT_STATUS = Object.freeze({
  RECORDED: "recorded",

  ACCEPTED: "accepted",

  REJECTED: "rejected",

  DEFERRED: "deferred",

  DISPUTED: "disputed",

  SUPERSEDED: "superseded",

  UNVERIFIED: "unverified"
});

/**
 * 03 — EVIDENTIARY CLASSES
 */

export const LEDGER_EVIDENTIARY_CLASSES =
  Object.freeze({
    EVENT: "event",

    OBSERVATION: "observation",

    MEASUREMENT: "measurement",

    SOURCE_REFERENCE: "source-reference",

    INTERPRETATION: "interpretation",

    HYPOTHESIS: "hypothesis",

    CLASSIFICATION: "classification",

    CONCLUSION: "conclusion",

    SYSTEM_STATE: "system-state",

    ADMINISTRATIVE: "administrative"
  });

/**
 * 04 — INTERNAL STATE
 */

const ledger = [];

const eventIndex = new Map();

const sequenceIndex = new Map();

const checkpoints = [];

const rejectedEvents = [];

const ledgerState = {
  initialized: false,

  sequence: 0,

  generation: 1,

  latestCheckpoint: null,

  latestEventId: null,

  errors: []
};

/**
 * 05 — UTILITIES
 */

function createIdentifier(prefix) {
  return [
    prefix,
    Date.now().toString(36),
    ledgerState.generation.toString(36),
    (ledgerState.sequence + 1).toString(36)
  ].join("-");
}

function isNonEmptyString(value) {
  return (
    typeof value === "string" &&
    value.trim().length > 0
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
  const entry = {
    stage,

    message: error?.message || String(error),

    timestamp: new Date().toISOString()
  };

  ledgerState.errors.push(entry);

  return entry;
}

function stableSerialize(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(",")}]`;
  }

  const keys = Object.keys(value).sort();

  return `{${keys.map(key =>
    `${JSON.stringify(key)}:${stableSerialize(value[key])}`
  ).join(",")}}`;
}

/**
 * 06 — EVENT FINGERPRINT
 *
 * This is a deterministic comparison fingerprint.
 * It is not a cryptographic hash or signature.
 */

export function createEventFingerprint(event) {
  const payload = stableSerialize({
    id: event.id,

    sequence: event.sequence,

    generation: event.generation,

    type: event.type,

    status: event.status,

    timestamp: event.timestamp,

    sourceReference: event.sourceReference,

    parentEventId: event.parentEventId,

    documentId: event.documentId,

    evidentiaryClass: event.evidentiaryClass,

    references: event.references,

    payload: event.payload
  });

  let hash = 2166136261;

  for (let index = 0; index < payload.length; index++) {
    hash ^= payload.charCodeAt(index);

    hash = Math.imul(hash, 16777619);
  }

  return (
    "CMG-FNV1A32-" +
    (hash >>> 0).toString(16).padStart(8, "0")
  );
}

/**
 * 07 — EVENT VALIDATION
 */

export function validateEventInput({
  type,
  sourceReference,
  timestamp,
  evidentiaryClass,
  references = []
} = {}) {
  const errors = [];

  if (!isNonEmptyString(type)) {
    errors.push("Event type is required.");
  }

  if (
    !Object.values(LEDGER_EVENT_TYPES).includes(type) &&
    type !== LEDGER_EVENT_TYPES.CUSTOM
  ) {
    errors.push("Unsupported event type.");
  }

  if (
    LEDGER_CONFIG.requireSourceReference &&
    !isNonEmptyString(sourceReference)
  ) {
    errors.push("Event source reference is required.");
  }

  if (
    LEDGER_CONFIG.requireEventTimestamp &&
    !isValidTimestamp(timestamp)
  ) {
    errors.push("Event timestamp is invalid.");
  }

  if (
    !Object.values(LEDGER_EVIDENTIARY_CLASSES)
      .includes(evidentiaryClass)
  ) {
    errors.push("Invalid evidentiary class.");
  }

  if (!Array.isArray(references)) {
    errors.push("Event references must be an array.");
  } else if (
    references.length >
    LEDGER_CONFIG.maximumReferencesPerEvent
  ) {
    errors.push("Event reference limit exceeded.");
  }

  return {
    valid: errors.length === 0,

    errors
  };
}

/**
 * 08 — EVENT REGISTRATION
 *
 * Every successful registration receives:
 * - A unique event identifier
 * - A sequence number
 * - A generation identifier
 * - A timestamp
 * - A source reference
 * - A parent event reference when supplied
 * - A deterministic comparison fingerprint
 */

export function appendEvent({
  id,
  type,
  status = LEDGER_EVENT_STATUS.RECORDED,
  sourceReference,
  timestamp = new Date().toISOString(),
  parentEventId = null,
  documentId = null,
  evidentiaryClass =
    LEDGER_EVIDENTIARY_CLASSES.EVENT,
  references = [],
  payload = {},
  actor = null,
  metadata = {}
} = {}) {
  const validation = validateEventInput({
    type,

    sourceReference,

    timestamp,

    evidentiaryClass,

    references
  });

  if (!validation.valid) {
    const rejected = {
      id: id || createIdentifier("REJECTED"),

      type: type || null,

      validation,

      timestamp: new Date().toISOString(),

      sourceReference: sourceReference || null
    };

    if (LEDGER_CONFIG.preserveRejectedEvents) {
      rejectedEvents.push(rejected);
    }

    throw new Error(
      `Event rejected: ${validation.errors.join(" ")}`
    );
  }

  if (ledger.length >= LEDGER_CONFIG.maximumEvents) {
    throw new Error(
      "Ledger event capacity reached."
    );
  }

  if (
    parentEventId &&
    !eventIndex.has(parentEventId)
  ) {
    throw new Error(
      `Parent event not found: ${parentEventId}`
    );
  }

  if (
    id &&
    eventIndex.has(id)
  ) {
    throw new Error(
      `Duplicate event identifier: ${id}`
    );
  }

  const sequence = ledgerState.sequence + 1;

  const event = {
    id: id || createIdentifier("EVENT"),

    sequence,

    generation: ledgerState.generation,

    type,

    status,

    timestamp,

    sourceReference,

    parentEventId,

    documentId,

    evidentiaryClass,

    references: [...references],

    payload: structuredClone(payload),

    actor,

    metadata: structuredClone(metadata),

    previousEventId:
      ledgerState.latestEventId,

    fingerprint: null
  };

  event.fingerprint =
    createEventFingerprint(event);

  const stored = cloneRecord(event);

  ledger.push(stored);

  eventIndex.set(event.id, stored);

  sequenceIndex.set(sequence, event.id);

  ledgerState.sequence = sequence;

  ledgerState.latestEventId = event.id;

  if (
    sequence % LEDGER_CONFIG.checkpointInterval === 0
  ) {
    createCheckpoint();
  }

  return cloneRecord(stored);
}

/**
 * 09 — EVENT RETRIEVAL
 */

export function getEvent(eventId) {
  const event = eventIndex.get(eventId);

  return event ? cloneRecord(event) : null;
}

export function getEventBySequence(sequence) {
  const eventId = sequenceIndex.get(sequence);

  return eventId
    ? getEvent(eventId)
    : null;
}

export function getAllEvents() {
  return ledger.map(cloneRecord);
}

export function getEventsByType(type) {
  return ledger
    .filter(event => event.type === type)
    .map(cloneRecord);
}

export function getEventsByDocument(documentId) {
  return ledger
    .filter(event => event.documentId === documentId)
    .map(cloneRecord);
}

export function getEventsBySource(sourceReference) {
  return ledger
    .filter(
      event => event.sourceReference === sourceReference
    )
    .map(cloneRecord);
}

export function getRejectedEvents() {
  return rejectedEvents.map(cloneRecord);
}

/**
 * 10 — EVENT STATUS TRANSITIONS
 *
 * Original events are never mutated.
 * A status change is represented by a new event.
 */

export function recordEventStatusChange({
  targetEventId,
  newStatus,
  sourceReference,
  reason
} = {}) {
  const target = eventIndex.get(targetEventId);

  if (!target) {
    throw new Error(
      `Target event not found: ${targetEventId}`
    );
  }

  if (
    !Object.values(LEDGER_EVENT_STATUS)
      .includes(newStatus)
  ) {
    throw new Error(
      `Unsupported event status: ${newStatus}`
    );
  }

  if (!isNonEmptyString(reason)) {
    throw new Error(
      "Status change reason is required."
    );
  }

  return appendEvent({
    type: LEDGER_EVENT_TYPES.CORRECTION,

    sourceReference,

    parentEventId: targetEventId,

    evidentiaryClass:
      LEDGER_EVIDENTIARY_CLASSES.ADMINISTRATIVE,

    references: [targetEventId],

    payload: {
      operation: "event-status-change",

      targetEventId,

      previousStatus: target.status,

      newStatus,

      reason
    }
  });
}

/**
 * 11 — DOCUMENT EVENT RECORDING
 */

export function recordDocumentEvent({
  type,
  documentId,
  sourceReference,
  parentEventId = null,
  payload = {},
  actor = null
} = {}) {
  if (!isNonEmptyString(documentId)) {
    throw new Error(
      "Document identifier is required."
    );
  }

  return appendEvent({
    type,

    sourceReference,

    documentId,

    parentEventId,

    evidentiaryClass:
      LEDGER_EVIDENTIARY_CLASSES.SYSTEM_STATE,

    payload,

    actor
  });
}

/**
 * 12 — EVIDENTIARY EVENT RECORDING
 */

export function recordEvidentiaryEvent({
  type,
  evidentiaryClass,
  sourceReference,
  documentId = null,
  references = [],
  payload = {},
  parentEventId = null
} = {}) {
  const allowed = [
    LEDGER_EVIDENTIARY_CLASSES.OBSERVATION,

    LEDGER_EVIDENTIARY_CLASSES.MEASUREMENT,

    LEDGER_EVIDENTIARY_CLASSES.SOURCE_REFERENCE,

    LEDGER_EVIDENTIARY_CLASSES.INTERPRETATION,

    LEDGER_EVIDENTIARY_CLASSES.HYPOTHESIS,

    LEDGER_EVIDENTIARY_CLASSES.CLASSIFICATION,

    LEDGER_EVIDENTIARY_CLASSES.CONCLUSION
  ];

  if (!allowed.includes(evidentiaryClass)) {
    throw new Error(
      "Unsupported evidentiary event class."
    );
  }

  return appendEvent({
    type,

    sourceReference,

    documentId,

    parentEventId,

    evidentiaryClass,

    references,

    payload
  });
}

/**
 * 13 — INTEGRITY CHECKPOINTS
 *
 * The checkpoint stores event identifiers,
 * sequence boundaries, and comparison fingerprints.
 *
 * It is not a cryptographic commitment.
 */

export function createCheckpoint() {
  const lastEvent = ledger.at(-1) || null;

  const checkpoint = {
    id: createIdentifier("CHECKPOINT"),

    generation: ledgerState.generation,

    sequence: ledgerState.sequence,

    eventCount: ledger.length,

    firstEventId: ledger[0]?.id || null,

    lastEventId: lastEvent?.id || null,

    lastEventFingerprint:
      lastEvent?.fingerprint || null,

    timestamp: new Date().toISOString(),

    verificationStatus: "not-independently-verified"
  };

  checkpoints.push(checkpoint);

  ledgerState.latestCheckpoint =
    checkpoint.id;

  return cloneRecord(checkpoint);
}

export function getCheckpoints() {
  return checkpoints.map(cloneRecord);
}

export function getLatestCheckpoint() {
  const checkpoint = checkpoints.at(-1);

  return checkpoint
    ? cloneRecord(checkpoint)
    : null;
}

/**
 * 14 — LEDGER SEQUENCE VALIDATION
 */

export function validateSequence() {
  const errors = [];

  for (let index = 0; index < ledger.length; index++) {
    const event = ledger[index];

    const expectedSequence = index + 1;

    if (event.sequence !== expectedSequence) {
      errors.push({
        eventId: event.id,

        expected: expectedSequence,

        actual: event.sequence,

        reason: "Sequence discontinuity."
      });
    }

    if (
      index > 0 &&
      event.previousEventId !== ledger[index - 1].id
    ) {
      errors.push({
        eventId: event.id,

        expectedPrevious:
          ledger[index - 1].id,

        actualPrevious:
          event.previousEventId,

        reason: "Previous-event correspondence failure."
      });
    }
  }

  return {
    valid: errors.length === 0,

    eventCount: ledger.length,

    errors
  };
}

/**
 * 15 — FINGERPRINT VALIDATION
 */

export function validateFingerprints() {
  const errors = [];

  for (const event of ledger) {
    const expected =
      createEventFingerprint(event);

    if (expected !== event.fingerprint) {
      errors.push({
        eventId: event.id,

        expected,

        actual: event.fingerprint
      });
    }
  }

  return {
    valid: errors.length === 0,

    checked: ledger.length,

    errors,

    limitation:
      "FNV-1a fingerprints are not cryptographic integrity proofs."
  };
}

/**
 * 16 — EVENT REFERENCE VALIDATION
 */

export function validateEventReferences() {
  const errors = [];

  for (const event of ledger) {
    if (
      event.parentEventId &&
      !eventIndex.has(event.parentEventId)
    ) {
      errors.push({
        eventId: event.id,

        reference: event.parentEventId,

        reason: "Parent event is missing."
      });
    }

    for (const reference of event.references) {
      if (!isNonEmptyString(reference)) {
        errors.push({
          eventId: event.id,

          reference,

          reason: "Invalid reference."
        });
      }
    }
  }

  return {
    valid: errors.length === 0,

    errors
  };
}

/**
 * 17 — CHRONOLOGICAL VALIDATION
 *
 * Sequence order is authoritative for ledger
 * insertion order. Timestamps may be equal or
 * out of order when events are received late.
 *
 * The engine records that condition rather
 * than silently reordering events.
 */

export function validateChronology() {
  const warnings = [];

  for (let index = 1; index < ledger.length; index++) {
    const previous = ledger[index - 1];

    const current = ledger[index];

    const previousTime =
      Date.parse(previous.timestamp);

    const currentTime =
      Date.parse(current.timestamp);

    if (currentTime < previousTime) {
      warnings.push({
        eventId: current.id,

        previousEventId: previous.id,

        reason: "Event timestamp precedes prior ledger entry."
      });
    }
  }

  return {
    valid: true,

    insertionOrderPreserved: true,

    warnings
  };
}

/**
 * 18 — EVENT LINEAGE RECONSTRUCTION
 */

export function reconstructEventLineage(eventId) {
  const target = eventIndex.get(eventId);

  if (!target) {
    return {
      reconstructed: false,

      eventId,

      reason: "Event not found.",

      lineage: []
    };
  }

  const lineage = [];

  const visited = new Set();

  let current = target;

  while (current) {
    if (visited.has(current.id)) {
      return {
        reconstructed: false,

        eventId,

        reason: "Event lineage cycle detected.",

        lineage
      };
    }

    visited.add(current.id);

    lineage.push(cloneRecord(current));

    if (!current.parentEventId) {
      break;
    }

    current = eventIndex.get(
      current.parentEventId
    );

    if (!current) {
      return {
        reconstructed: false,

        eventId,

        reason: "Parent event is missing.",

        lineage
      };
    }

    if (
      lineage.length >
      LEDGER_CONFIG.maximumReconstructionDepth
    ) {
      return {
        reconstructed: false,

        eventId,

        reason: "Maximum reconstruction depth exceeded.",

        lineage
      };
    }
  }

  return {
    reconstructed: true,

    eventId,

    lineage: lineage.reverse(),

    rootEventId: lineage.at(-1)?.id || null
  };
}

/**
 * 19 — EVENT CORRESPONDENCE
 */

export function validateEventCorrespondence() {
  const errors = [];

  const documentEvents =
    ledger.filter(event => event.documentId);

  const documentReferences =
    new Set(
      documentEvents.map(event => event.documentId)
    );

  for (const event of documentEvents) {
    if (!isNonEmptyString(event.documentId)) {
      errors.push({
        eventId: event.id,

        reason: "Invalid document identifier."
      });
    }
  }

  return {
    valid: errors.length === 0,

    documentEventCount: documentEvents.length,

    distinctDocumentCount:
      documentReferences.size,

    errors
  };
}

/**
 * 20 — COMPLETE LEDGER VALIDATION
 */

export function validateLedger() {
  const sequence = validateSequence();

  const fingerprints = validateFingerprints();

  const references = validateEventReferences();

  const chronology = validateChronology();

  const correspondence =
    validateEventCorrespondence();

  const errors = [
    ...sequence.errors,

    ...fingerprints.errors,

    ...references.errors,

    ...correspondence.errors
  ];

  return {
    valid: errors.length === 0,

    ledgerId: LEDGER_ID,

    generation: ledgerState.generation,

    eventCount: ledger.length,

    sequence,

    fingerprints,

    references,

    chronology,

    correspondence,

    errors,

    warnings: [
      ...chronology.warnings
    ],

    limitations: [
      "The ledger is stored in memory.",
      "A process restart destroys unpersisted events.",
      "Fingerprints are non-cryptographic.",
      "No independent timestamp authority is used.",
      "Event registration does not establish event truth.",
      "No external source authentication is performed."
    ],

    timestamp: new Date().toISOString()
  };
}

/**
 * 21 — LEDGER REPORT
 */

export function generateLedgerReport() {
  const validation = validateLedger();

  const report = {
    id: createIdentifier("LEDGER-REPORT"),

    ledgerId: LEDGER_ID,

    version: LEDGER_VERSION,

    status: validation.valid
      ? validation.warnings.length > 0
        ? "valid-with-warnings"
        : "valid"
      : "invalid",

    eventCount: ledger.length,

    rejectedEventCount: rejectedEvents.length,

    checkpointCount: checkpoints.length,

    firstSequence:
      ledger[0]?.sequence ?? null,

    lastSequence:
      ledger.at(-1)?.sequence ?? null,

    latestEventId:
      ledgerState.latestEventId,

    latestCheckpointId:
      ledgerState.latestCheckpoint,

    validation,

    timestamp: new Date().toISOString()
  };

  return cloneRecord(report);
}

/**
 * 22 — LEDGER SNAPSHOT
 */

export function getLedgerSnapshot() {
  return {
    id: LEDGER_ID,

    version: LEDGER_VERSION,

    initialized: ledgerState.initialized,

    generation: ledgerState.generation,

    sequence: ledgerState.sequence,

    eventCount: ledger.length,

    rejectedEventCount: rejectedEvents.length,

    checkpointCount: checkpoints.length,

    latestEventId: ledgerState.latestEventId,

    latestCheckpointId:
      ledgerState.latestCheckpoint,

    errorCount: ledgerState.errors.length
  };
}

/**
 * 23 — INITIALIZATION
 */

export function initializeLedger() {
  if (ledgerState.initialized) {
    return {
      initialized: true,

      repeated: true,

      id: LEDGER_ID
    };
  }

  ledgerState.initialized = true;

  return {
    initialized: true,

    repeated: false,

    id: LEDGER_ID,

    version: LEDGER_VERSION,

    timestamp: new Date().toISOString()
  };
}

/**
 * 24 — LEDGER RESET
 *
 * Reset is an administrative operation.
 * It creates a new generation and clears
 * in-memory event history.
 *
 * This is not an archival deletion protocol.
 */

export function resetLedger({
  preserveCheckpoints = false,
  preserveRejected = false
} = {}) {
  ledger.length = 0;

  eventIndex.clear();

  sequenceIndex.clear();

  if (!preserveCheckpoints) {
    checkpoints.length = 0;
  }

  if (!preserveRejected) {
    rejectedEvents.length = 0;
  }

  ledgerState.sequence = 0;

  ledgerState.generation += 1;

  ledgerState.latestEventId = null;

  ledgerState.latestCheckpoint = null;

  ledgerState.errors = [];

  ledgerState.initialized = false;

  return getLedgerSnapshot();
}

/**
 * 25 — PUBLIC API
 */

export const CMGLedger = Object.freeze({
  id: LEDGER_ID,

  version: LEDGER_VERSION,

  initialize: initializeLedger,

  append: appendEvent,

  appendDocument: recordDocumentEvent,

  appendEvidence: recordEvidentiaryEvent,

  recordStatusChange: recordEventStatusChange,

  get: getEvent,

  getBySequence: getEventBySequence,

  getAll: getAllEvents,

  getByType: getEventsByType,

  getByDocument: getEventsByDocument,

  getBySource: getEventsBySource,

  getRejected: getRejectedEvents,

  checkpoint: createCheckpoint,

  checkpoints: getCheckpoints,

  latestCheckpoint: getLatestCheckpoint,

  validateInput: validateEventInput,

  validateSequence,

  validateFingerprints,

  validateReferences: validateEventReferences,

  validateChronology,

  validateCorrespondence: validateEventCorrespondence,

  validate: validateLedger,

  reconstruct: reconstructEventLineage,

  report: generateLedgerReport,

  snapshot: getLedgerSnapshot,

  reset: resetLedger
});

export default CMGLedger;
