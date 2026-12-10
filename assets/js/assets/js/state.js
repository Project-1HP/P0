
/**
 * COMMUNITY MODERNIZATION GRID
 * CRIO — Continuous Radiant Integrity Oversight
 *
 * Runtime State Engine
 * Version: 0.5.0
 *
 * Responsibilities:
 * - Atomic document objects
 * - Parent-child relationships
 * - Immutable source preservation
 * - HI / ME / LO coordination
 * - Delta evaluation
 * - State-transition validation
 * - Fault isolation
 * - Reconstruction
 * - Continuity monitoring
 */

import {
  EPISTEMIC_STATES,
  validateEpistemicTransition,
  INVARIANT_REGISTRY,
  REGISTRY_VERSION
} from "./determinants.js";

export const STATE_ENGINE_VERSION = "0.5.0";

export const STATE_ENGINE_ID = "CMG-CRIO-STATE-001";

/**
 * 00 — INITIALIZATION
 */

export const STATE_CONFIG = Object.freeze({
  rootIdentifier: "CMG",
  subsystemIdentifier: "CRIO",
  engineIdentifier: STATE_ENGINE_ID,
  version: STATE_ENGINE_VERSION,

  preserveSourceRecords: true,
  requireProvenance: true,
  requireTransitionHistory: true,
  retainUnresolvedDiscrepancies: true,

  allowSilentOverwrite: false,
  allowAutomaticEvidencePromotion: false,
  allowOrphanedRelationships: false
});

/**
 * Layer definitions.
 */

export const LAYER_REGISTRY = Object.freeze({
  HI: Object.freeze({
    axis: "Z",
    designation: "Heave",
    role: "Helm",
    function: "Classification and initialization"
  }),

  ME: Object.freeze({
    axis: "Y",
    designation: "Sway",
    role: "Vessel",
    function: "Evaluation and interpretation"
  }),

  LO: Object.freeze({
    axis: "X",
    designation: "Surge",
    role: "Anchor",
    function: "Organization and continuity"
  })
});

/**
 * Runtime registries.
 */

const documents = new Map();
const eventLedger = [];
const discrepancyRegistry = new Map();
const faultRegistry = new Map();

let sequence = 0;

/**
 * Serialization utilities.
 */

function clone(value) {
  if (value === undefined) return undefined;

  return JSON.parse(JSON.stringify(value));
}

function freezeDeep(value) {
  if (
    value === null ||
    typeof value !== "object" ||
    Object.isFrozen(value)
  ) {
    return value;
  }

  Object.freeze(value);

  for (const key of Object.keys(value)) {
    freezeDeep(value[key]);
  }

  return value;
}

function generateIdentifier(prefix) {
  sequence += 1;

  return `${prefix}-${String(sequence).padStart(8, "0")}`;
}

function timestamp() {
  return new Date().toISOString();
}

function assertString(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError(`${label} must be a non-empty string.`);
  }
}

function assertLayer(layer) {
  if (!Object.hasOwn(LAYER_REGISTRY, layer)) {
    throw new Error(`Invalid operational layer: ${layer}`);
  }
}

/**
 * 01 — ATOMIC DOCUMENT OBJECT
 *
 * An atomic document object is the smallest
 * independently identifiable document record
 * maintained by this engine.
 */

export function createAtomicDocument({
  id,
  parentId = null,
  type = "document",
  title = "Untitled document",
  content = null,
  epistemicState = EPISTEMIC_STATES.OBSERVATION,
  source = null,
  classification = [],
  metadata = {}
} = {}) {
  const documentId = id || generateIdentifier("DOC");

  assertString(documentId, "Document ID");

  if (documents.has(documentId)) {
    throw new Error(`Document already exists: ${documentId}`);
  }

  if (
    !Object.values(EPISTEMIC_STATES)
      .includes(epistemicState)
  ) {
    throw new Error(`Invalid epistemic state: ${epistemicState}`);
  }

  if (parentId && !documents.has(parentId)) {
    throw new Error(`Parent document does not exist: ${parentId}`);
  }

  const createdAt = timestamp();

  const record = {
    id: documentId,

    schemaVersion: STATE_ENGINE_VERSION,

    type,
    title,

    content: clone(content),

    epistemicState,

    classification: [...classification],

    source: clone(source),

    metadata: clone(metadata),

    relationships: {
      parentId,
      childIds: []
    },

    provenance: {
      originId: documentId,
      createdAt,
      createdBy: metadata.createdBy || null,
      sourceReference: source?.reference || null
    },

    revision: 0,

    status: "active",

    createdAt,
    updatedAt: createdAt
  };

  const immutableRecord = freezeDeep(record);

  documents.set(documentId, immutableRecord);

  if (parentId) {
    attachChild(parentId, documentId);
  }

  appendEvent({
    type: "DOCUMENT_CREATED",
    documentId,
    layer: "HI",
    after: {
      epistemicState,
      parentId
    }
  });

  return immutableRecord;
}

/**
 * Retrieve an atomic document.
 */

export function getDocument(documentId) {
  const document = documents.get(documentId);

  return document || null;
}

/**
 * Retrieve all active document records.
 */

export function getAllDocuments() {
  return [...documents.values()];
}

/**
 * 02 — PARENT-CHILD RELATIONSHIPS
 */

function attachChild(parentId, childId) {
  const parent = documents.get(parentId);

  if (!parent) {
    throw new Error(`Unknown parent: ${parentId}`);
  }

  const updated = clone(parent);

  if (!updated.relationships.childIds.includes(childId)) {
    updated.relationships.childIds.push(childId);
  }

  updated.updatedAt = timestamp();
  updated.revision += 1;

  documents.set(parentId, freezeDeep(updated));
}

/**
 * Validate a proposed relationship.
 */

export function validateRelationship(parentId, childId) {
  const parent = documents.get(parentId);
  const child = documents.get(childId);

  const errors = [];

  if (!parent) errors.push("Parent does not exist.");
  if (!child) errors.push("Child does not exist.");

  if (parent && child) {
    if (parentId === childId) {
      errors.push("A document cannot be its own parent.");
    }

    if (child.relationships.parentId !== parentId) {
      errors.push("Parent-child references are inconsistent.");
    }

    let current = parent;

    while (current?.relationships.parentId) {
      if (current.relationships.parentId === childId) {
        errors.push("Relationship would create a cycle.");
        break;
      }

      current = documents.get(
        current.relationships.parentId
      );
    }
  }

  return {
    valid: errors.length === 0,
    parentId,
    childId,
    errors
  };
}

/**
 * Retrieve descendants recursively.
 */

export function getDescendants(documentId) {
  const root = documents.get(documentId);

  if (!root) {
    throw new Error(`Unknown document: ${documentId}`);
  }

  const results = [];
  const visited = new Set([documentId]);
  const queue = [...root.relationships.childIds];

  while (queue.length) {
    const childId = queue.shift();

    if (visited.has(childId)) {
      throw new Error("Circular relationship detected.");
    }

    visited.add(childId);

    const child = documents.get(childId);

    if (!child) continue;

    results.push(child);

    queue.push(...child.relationships.childIds);
  }

  return results;
}

/**
 * 03 — NON-DESTRUCTIVE DOCUMENT UPDATES
 *
 * Updates create a new revision.
 * Original source records remain independently
 * accessible through the event ledger.
 */

export function updateDocument(
  documentId,
  changes = {},
  options = {}
) {
  const current = documents.get(documentId);

  if (!current) {
    throw new Error(`Unknown document: ${documentId}`);
  }

  const allowedFields = [
    "title",
    "content",
    "classification",
    "metadata",
    "status"
  ];

  const invalidFields = Object.keys(changes)
    .filter(key => !allowedFields.includes(key));

  if (invalidFields.length) {
    throw new Error(
      `Protected or invalid fields: ${invalidFields.join(", ")}`
    );
  }

  if (
    options.expectedRevision !== undefined &&
    options.expectedRevision !== current.revision
  ) {
    throw new Error(
      "Revision conflict: document changed since retrieval."
    );
  }

  const before = clone(current);
  const updated = clone(current);

  for (const field of allowedFields) {
    if (Object.hasOwn(changes, field)) {
      updated[field] = clone(changes[field]);
    }
  }

  updated.revision += 1;
  updated.updatedAt = timestamp();

  documents.set(documentId, freezeDeep(updated));

  appendEvent({
    type: "DOCUMENT_UPDATED",
    documentId,
    layer: "LO",
    before: {
      revision: before.revision,
      title: before.title,
      content: before.content
    },
    after: {
      revision: updated.revision,
      title: updated.title,
      content: updated.content
    }
  });

  return documents.get(documentId);
}

/**
 * 04 — EPISTEMIC STATE TRANSITIONS
 *
 * State changes require explicit authorization
 * through the transition validation function.
 */

export function transitionEpistemicState(
  documentId,
  proposedState,
  justification,
  evidenceReferences = []
) {
  const current = documents.get(documentId);

  if (!current) {
    throw new Error(`Unknown document: ${documentId}`);
  }

  assertString(justification, "Transition justification");

  const validation = validateEpistemicTransition(
    current.epistemicState,
    proposedState
  );

  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  const previousState = current.epistemicState;

  const updated = clone(current);

  updated.epistemicState = proposedState;
  updated.revision += 1;
  updated.updatedAt = timestamp();

  documents.set(documentId, freezeDeep(updated));

  appendEvent({
    type: "EPISTEMIC_STATE_TRANSITION",
    documentId,
    layer: "ME",

    before: {
      state: previousState
    },

    after: {
      state: proposedState
    },

    justification,
    evidenceReferences: clone(evidenceReferences)
  });

  return {
    document: documents.get(documentId),
    validation,
    transitionRecorded: true
  };
}

/**
 * 05 — DELTA EVALUATION
 *
 * A Delta records an observable difference
 * between two document revisions.
 */

export function calculateDelta(
  documentId,
  previousRevision,
  currentRevision
) {
  const history = eventLedger.filter(
    event => event.documentId === documentId
  );

  const previous = history.find(
    event =>
      event.after?.revision === previousRevision
  );

  const current = history.find(
    event =>
      event.after?.revision === currentRevision
  );

  if (!previous || !current) {
    return {
      valid: false,
      reason: "Required revision records are unavailable."
    };
  }

  return {
    valid: true,
    deltaId: generateIdentifier("DELTA"),
    documentId,
    previousRevision,
    currentRevision,
    changes: {
      before: clone(previous.after),
      after: clone(current.after)
    },
    evaluatedAt: timestamp()
  };
}

/**
 * 06 — DISCREPANCY REGISTRY
 *
 * Discrepancies are preserved until explicitly
 * resolved or reclassified.
 */

export function registerDiscrepancy({
  documentId,
  description,
  severity = "unclassified",
  sourceReferences = [],
  category = "unresolved"
} = {}) {
  if (!documents.has(documentId)) {
    throw new Error(`Unknown document: ${documentId}`);
  }

  assertString(description, "Discrepancy description");

  const id = generateIdentifier("DIS");

  const discrepancy = freezeDeep({
    id,
    documentId,
    description,
    severity,
    category,
    sourceReferences: clone(sourceReferences),
    status: "unresolved",
    createdAt: timestamp(),
    resolvedAt: null
  });

  discrepancyRegistry.set(id, discrepancy);

  appendEvent({
    type: "DISCREPANCY_REGISTERED",
    documentId,
    layer: "ME",
    discrepancyId: id,
    after: {
      status: "unresolved",
      severity
    }
  });

  return discrepancy;
}

/**
 * Resolve or reclassify a discrepancy.
 */

export function updateDiscrepancy(
  discrepancyId,
  status,
  justification
) {
  const current = discrepancyRegistry.get(discrepancyId);

  if (!current) {
    throw new Error(`Unknown discrepancy: ${discrepancyId}`);
  }

  const permitted = [
    "unresolved",
    "under-review",
    "resolved",
    "reclassified",
    "disputed"
  ];

  if (!permitted.includes(status)) {
    throw new Error(`Invalid discrepancy status: ${status}`);
  }

  assertString(justification, "Discrepancy justification");

  const updated = {
    ...clone(current),
    status,
    justification,
    resolvedAt:
      status === "resolved" ? timestamp() : null
  };

  discrepancyRegistry.set(
    discrepancyId,
    freezeDeep(updated)
  );

  appendEvent({
    type: "DISCREPANCY_UPDATED",
    documentId: current.documentId,
    layer: "ME",
    discrepancyId,
    before: {
      status: current.status
    },
    after: {
      status
    },
    justification
  });

  return discrepancyRegistry.get(discrepancyId);
}

export function getDiscrepancies(documentId = null) {
  const all = [...discrepancyRegistry.values()];

  return documentId
    ? all.filter(item => item.documentId === documentId)
    : all;
}

/**
 * 07 — FAULT ISOLATION
 *
 * A fault affects its designated component.
 * Unrelated documents remain accessible.
 */

export function registerFault({
  component,
  description,
  severity = "warning",
  affectedDocuments = []
} = {}) {
  assertString(component, "Fault component");
  assertString(description, "Fault description");

  const id = generateIdentifier("FAULT");

  const fault = freezeDeep({
    id,
    component,
    description,
    severity,
    affectedDocuments: [...affectedDocuments],
    status: "active",
    createdAt: timestamp(),
    resolvedAt: null
  });

  faultRegistry.set(id, fault);

  appendEvent({
    type: "FAULT_REGISTERED",
    layer: "HI",
    faultId: id,
    after: {
      component,
      severity,
      status: "active"
    }
  });

  return fault;
}

export function resolveFault(faultId, justification) {
  const current = faultRegistry.get(faultId);

  if (!current) {
    throw new Error(`Unknown fault: ${faultId}`);
  }

  assertString(justification, "Resolution justification");

  const updated = {
    ...clone(current),
    status: "resolved",
    justification,
    resolvedAt: timestamp()
  };

  faultRegistry.set(faultId, freezeDeep(updated));

  appendEvent({
    type: "FAULT_RESOLVED",
    layer: "LO",
    faultId,
    before: {
      status: current.status
    },
    after: {
      status: updated.status
    },
    justification
  });

  return faultRegistry.get(faultId);
}

export function getFaults() {
  return [...faultRegistry.values()];
}

/**
 * 08 — EVENT LEDGER
 *
 * Each event is append-only through this API.
 */

function appendEvent(event) {
  const record = freezeDeep({
    eventId: generateIdentifier("EVT"),
    sequence: eventLedger.length + 1,
    timestamp: timestamp(),
    engineVersion: STATE_ENGINE_VERSION,
    registryVersion: REGISTRY_VERSION,
    ...clone(event)
  });

  eventLedger.push(record);

  return record;
}

export function getEventLedger({
  documentId = null,
  eventType = null
} = {}) {
  return eventLedger.filter(event => {
    if (
      documentId &&
      event.documentId !== documentId
    ) {
      return false;
    }

    if (
      eventType &&
      event.type !== eventType
    ) {
      return false;
    }

    return true;
  });
}

/**
 * 09 — RECONSTRUCTION
 *
 * Reconstruct the available document history
 * from its retained events.
 */

export function reconstructDocument(documentId) {
  const original = documents.get(documentId);

  if (!original) {
    throw new Error(`Unknown document: ${documentId}`);
  }

  const events = getEventLedger({ documentId });

  return {
    documentId,
    currentDocument: clone(original),
    eventCount: events.length,
    events: clone(events),
    reconstructionAvailable: events.length > 0,
    reconstructionTimestamp: timestamp()
  };
}

/**
 * 10 — CONTINUITY VALIDATION
 */

export function validateContinuity() {
  const errors = [];
  const warnings = [];

  for (const document of documents.values()) {
    const { parentId, childIds } = document.relationships;

    if (parentId) {
      const parent = documents.get(parentId);

      if (!parent) {
        errors.push(
          `${document.id}: parent reference missing.`
        );
      } else if (!parent.relationships.childIds.includes(document.id)) {
        errors.push(
          `${document.id}: parent-child reference mismatch.`
        );
      }
    }

    for (const childId of childIds) {
      const child = documents.get(childId);

      if (!child) {
        errors.push(
          `${document.id}: missing child ${childId}.`
        );
      } else if (child.relationships.parentId !== document.id) {
        errors.push(
          `${document.id}: child reference mismatch for ${childId}.`
        );
      }
    }
  }

  for (const discrepancy of discrepancyRegistry.values()) {
    if (discrepancy.status === "unresolved") {
      warnings.push(
        `Unresolved discrepancy: ${discrepancy.id}`
      );
    }
  }

  for (const fault of faultRegistry.values()) {
    if (fault.status === "active") {
      warnings.push(
        `Active fault: ${fault.id}`
      );
    }
  }

  return {
    valid: errors.length === 0,
    continuity: errors.length === 0,
    documentCount: documents.size,
    eventCount: eventLedger.length,
    discrepancyCount: discrepancyRegistry.size,
    faultCount: faultRegistry.size,
    errors,
    warnings
  };
}

/**
 * 11 — INVARIANT VALIDATION
 */

export function validateStateInvariants() {
  const errors = [];

  const registeredIds = new Set(
    INVARIANT_REGISTRY.map(item => item.id)
  );

  const required = [
    "INV-001",
    "INV-002",
    "INV-003",
    "INV-004",
    "INV-006",
    "INV-007",
    "INV-008",
    "INV-009",
    "INV-010"
  ];

  for (const id of required) {
    if (!registeredIds.has(id)) {
      errors.push(`Required invariant missing: ${id}`);
    }
  }

  for (const document of documents.values()) {
    if (!document.provenance.originId) {
      errors.push(
        `${document.id}: provenance origin missing.`
      );
    }

    if (document.revision < 0) {
      errors.push(
        `${document.id}: invalid revision number.`
      );
    }
  }

  return {
    valid: errors.length === 0,
    invariantCount: registeredIds.size,
    errors
  };
}

/**
 * 12 — COMPLETE ENGINE VALIDATION
 */

export function validateStateEngine() {
  const continuity = validateContinuity();
  const invariants = validateStateInvariants();

  const errors = [
    ...continuity.errors,
    ...invariants.errors
  ];

  return {
    valid: errors.length === 0,

    engine: STATE_ENGINE_ID,

    version: STATE_ENGINE_VERSION,

    layers: LAYER_REGISTRY,

    continuity,

    invariants,

    errors
  };
}

/**
 * 13 — RUNTIME SNAPSHOT
 */

export function getStateSnapshot() {
  return {
    engine: STATE_ENGINE_ID,
    version: STATE_ENGINE_VERSION,

    timestamp: timestamp(),

    layers: clone(LAYER_REGISTRY),

    documents: getAllDocuments().map(clone),

    events: getEventLedger(),

    discrepancies: getDiscrepancies(),

    faults: getFaults(),

    validation: validateStateEngine()
  };
}

/**
 * 14 — RESET
 *
 * Explicit administrative operation.
 * Never invoked automatically.
 */

export function resetStateEngine({
  confirmation
} = {}) {
  if (confirmation !== STATE_ENGINE_ID) {
    throw new Error(
      "Reset rejected: explicit engine confirmation required."
    );
  }

  documents.clear();
  eventLedger.length = 0;
  discrepancyRegistry.clear();
  faultRegistry.clear();

  sequence = 0;

  return {
    reset: true,
    engine: STATE_ENGINE_ID,
    timestamp: timestamp()
  };
}
