
/**
 * COMMUNITY MODERNIZATION GRID
 * +1HP HUMANITARIAN PROJECT
 *
 * DOCUMENTARY PROVENANCE ENGINE
 *
 * Version: 0.5.0
 *
 * 00 — Initialization
 * 01 — Provenance registry
 * 02 — Origin registration
 * 03 — Atomic document references
 * 04 — Parent-child relationships
 * 05 — Transformation lineage
 * 06 — Custody events
 * 07 — Supersession records
 * 08 — Provenance validation
 * 09 — Lineage reconstruction
 * 10 — Provenance reporting
 *
 * CORE PRINCIPLE:
 *
 * Source → Origin record → Atomic document
 *       → Authorized transformation
 *       → Derived record → Preservation
 *
 * No transformation silently overwrites
 * the evidentiary status of its source.
 *
 * STORAGE:
 * In-memory application registry.
 *
 * This module does not independently provide
 * cryptographic immutability or source authentication.
 */

import {
  getDocument,
  getAllDocuments,
  getEventLedger,
  reconstructDocument
} from "./state.js";

export const PROVENANCE_VERSION = "0.5.0";

export const PROVENANCE_ID =
  "CMG-DOCUMENTARY-PROVENANCE-001";

/**
 * 00 — CONFIGURATION
 */

export const PROVENANCE_CONFIG = Object.freeze({
  strictSourceReferences: true,

  requireOriginRecord: true,

  requireTransformationDescription: true,

  preserveOriginalSourceReference: true,

  prohibitSilentOverwrite: true,

  preserveSupersededRecords: true,

  requireRelationshipValidation: true,

  maximumOriginRecords: 10000,

  maximumLineageRecords: 20000,

  maximumCustodyEvents: 50000,

  maximumRelationshipDepth: 256
});

/**
 * 01 — RECORD TYPES
 */

export const PROVENANCE_TYPES = Object.freeze({
  ORIGIN: "origin",

  ATOMIC_DOCUMENT: "atomic-document",

  RELATIONSHIP: "relationship",

  TRANSFORMATION: "transformation",

  CUSTODY_EVENT: "custody-event",

  SUPERSESSION: "supersession",

  CORRECTION: "correction"
});

/**
 * 02 — PROVENANCE STATUSES
 */

export const PROVENANCE_STATUS = Object.freeze({
  REGISTERED: "registered",

  PENDING: "pending",

  VERIFIED_REFERENCE: "verified-reference",

  UNVERIFIED: "unverified",

  DISPUTED: "disputed",

  SUPERSEDED: "superseded",

  PRESERVED: "preserved",

  REJECTED: "rejected",

  INCOMPLETE: "incomplete"
});

/**
 * 03 — RELATIONSHIP TYPES
 */

export const RELATIONSHIP_TYPES = Object.freeze({
  PARENT_OF: "parent-of",

  CHILD_OF: "child-of",

  DERIVED_FROM: "derived-from",

  REFERENCES: "references",

  SUPERSEDES: "supersedes",

  CORRECTS: "corrects",

  DUPLICATES: "duplicates",

  ASSOCIATED_WITH: "associated-with"
});

/**
 * 04 — TRANSFORMATION TYPES
 */

export const TRANSFORMATION_TYPES = Object.freeze({
  CLASSIFICATION: "classification",

  INTERPRETATION: "interpretation",

  NORMALIZATION: "normalization",

  CONVERSION: "conversion",

  EXTRACTION: "extraction",

  REDACTION: "redaction",

  TRANSLATION: "translation",

  AGGREGATION: "aggregation",

  CORRECTION: "correction",

  OTHER: "other"
});

/**
 * 05 — INTERNAL REGISTRIES
 */

const registries = {
  origins: new Map(),

  atomicDocuments: new Map(),

  relationships: new Map(),

  transformations: new Map(),

  custodyEvents: new Map(),

  supersessions: new Map()
};

const provenanceState = {
  initialized: false,

  sequence: 0,

  errors: [],

  reports: [],

  latestReport: null
};

/**
 * 06 — GENERAL UTILITIES
 */

function createIdentifier(prefix) {
  provenanceState.sequence += 1;

  return [
    prefix,
    Date.now().toString(36),
    provenanceState.sequence.toString(36)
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

function requireString(value, field) {
  if (!isNonEmptyString(value)) {
    throw new Error(`${field} is required.`);
  }
}

function recordError(stage, error) {
  const entry = {
    stage,

    message: error?.message || String(error),

    timestamp: new Date().toISOString()
  };

  provenanceState.errors.push(entry);

  return entry;
}

function createBaseRecord({
  id,
  type,
  status = PROVENANCE_STATUS.REGISTERED,
  sourceReference,
  metadata = {}
}) {
  return {
    id: id || createIdentifier(type.toUpperCase()),

    type,

    status,

    sourceReference,

    metadata,

    createdAt: new Date().toISOString(),

    updatedAt: new Date().toISOString()
  };
}

/**
 * 07 — EXTERNAL DOCUMENT LOOKUP
 *
 * The state engine remains the authoritative
 * application document registry.
 */

export function resolveApplicationDocument(documentId) {
  if (!isNonEmptyString(documentId)) {
    return {
      resolved: false,
      document: null,
      reason: "Document identifier is missing."
    };
  }

  try {
    const document = getDocument(documentId);

    return {
      resolved: Boolean(document),

      document: document
        ? structuredClone(document)
        : null,

      reason: document
        ? null
        : "Document is not present in the state registry."
    };
  } catch (error) {
    return {
      resolved: false,

      document: null,

      reason: error?.message || String(error)
    };
  }
}

/**
 * 08 — ORIGIN REGISTRATION
 *
 * An origin record identifies the declared source
 * of a documentary object.
 *
 * Registration does not authenticate the source.
 */

export function registerOrigin({
  id,
  sourceReference,
  sourceType,
  sourceDescription,
  sourceLocation = null,
  sourceCreatedAt = null,
  receivedAt = new Date().toISOString(),
  receivedBy = null,
  acquisitionMethod = null,
  authorizationReference = null,
  metadata = {}
} = {}) {
  requireString(
    sourceReference,
    "Origin sourceReference"
  );

  requireString(
    sourceType,
    "Origin sourceType"
  );

  requireString(
    sourceDescription,
    "Origin sourceDescription"
  );

  if (!isValidTimestamp(receivedAt)) {
    throw new Error(
      "Origin receivedAt timestamp is invalid."
    );
  }

  if (
    sourceCreatedAt !== null &&
    !isValidTimestamp(sourceCreatedAt)
  ) {
    throw new Error(
      "Origin sourceCreatedAt timestamp is invalid."
    );
  }

  if (
    registries.origins.size >=
    PROVENANCE_CONFIG.maximumOriginRecords
  ) {
    throw new Error(
      "Origin registry capacity reached."
    );
  }

  const record = createBaseRecord({
    id,

    type: PROVENANCE_TYPES.ORIGIN,

    sourceReference,

    metadata: {
      sourceType,

      sourceDescription,

      sourceLocation,

      sourceCreatedAt,

      receivedAt,

      receivedBy,

      acquisitionMethod,

      authorizationReference,

      sourceAuthentication: "not-established",

      metadata
    }
  });

  registries.origins.set(record.id, record);

  return cloneRecord(record);
}

export function getOrigin(id) {
  const record = registries.origins.get(id);

  return record ? cloneRecord(record) : null;
}

export function getOrigins() {
  return [...registries.origins.values()]
    .map(cloneRecord);
}

/**
 * 09 — ATOMIC DOCUMENT REFERENCES
 *
 * An atomic document reference identifies
 * a discrete documentary object.
 *
 * The record does not duplicate or replace
 * the underlying state-engine document.
 */

export function registerAtomicDocument({
  id,
  documentId,
  originId,
  sourceReference,
  objectType = "document",
  objectVersion = "1.0",
  parentDocumentId = null,
  description = null,
  metadata = {}
} = {}) {
  requireString(
    documentId,
    "Atomic document documentId"
  );

  requireString(
    originId,
    "Atomic document originId"
  );

  requireString(
    sourceReference,
    "Atomic document sourceReference"
  );

  const origin = registries.origins.get(originId);

  if (!origin) {
    throw new Error(
      `Origin record not found: ${originId}`
    );
  }

  const resolved =
    resolveApplicationDocument(documentId);

  if (!resolved.resolved) {
    throw new Error(
      `Application document cannot be resolved: ${documentId}`
    );
  }

  if (registries.atomicDocuments.has(documentId)) {
    throw new Error(
      `Atomic document already registered: ${documentId}`
    );
  }

  if (
    parentDocumentId &&
    !registries.atomicDocuments.has(parentDocumentId)
  ) {
    throw new Error(
      `Parent atomic document not found: ${parentDocumentId}`
    );
  }

  const record = createBaseRecord({
    id,

    type: PROVENANCE_TYPES.ATOMIC_DOCUMENT,

    sourceReference,

    metadata: {
      documentId,

      originId,

      objectType,

      objectVersion,

      parentDocumentId,

      description,

      applicationDocumentResolved: true,

      sourceOriginReference: origin.sourceReference,

      sourceAuthentication: "not-established",

      contentIntegrity: "not-evaluated",

      metadata
    }
  });

  registries.atomicDocuments.set(
    documentId,
    record
  );

  return cloneRecord(record);
}

export function getAtomicDocument(documentId) {
  const record =
    registries.atomicDocuments.get(documentId);

  return record ? cloneRecord(record) : null;
}

export function getAtomicDocuments() {
  return [...registries.atomicDocuments.values()]
    .map(cloneRecord);
}

/**
 * 10 — RELATIONSHIP REGISTRY
 *
 * Relationships are explicit records.
 * A relationship must not be inferred merely
 * because two documents share similar content.
 */

export function registerRelationship({
  id,
  sourceReference,
  fromDocumentId,
  toDocumentId,
  relationshipType,
  description = null,
  metadata = {}
} = {}) {
  requireString(
    sourceReference,
    "Relationship sourceReference"
  );

  requireString(
    fromDocumentId,
    "Relationship fromDocumentId"
  );

  requireString(
    toDocumentId,
    "Relationship toDocumentId"
  );

  if (fromDocumentId === toDocumentId) {
    throw new Error(
      "A document cannot directly reference itself."
    );
  }

  if (
    !Object.values(RELATIONSHIP_TYPES)
      .includes(relationshipType)
  ) {
    throw new Error(
      `Unsupported relationship type: ${relationshipType}`
    );
  }

  if (
    !registries.atomicDocuments.has(fromDocumentId) ||
    !registries.atomicDocuments.has(toDocumentId)
  ) {
    throw new Error(
      "Both documents must be registered atomic objects."
    );
  }

  const record = createBaseRecord({
    id,

    type: PROVENANCE_TYPES.RELATIONSHIP,

    sourceReference,

    metadata: {
      fromDocumentId,

      toDocumentId,

      relationshipType,

      description,

      metadata
    }
  });

  registries.relationships.set(
    record.id,
    record
  );

  return cloneRecord(record);
}

export function getRelationships() {
  return [...registries.relationships.values()]
    .map(cloneRecord);
}

/**
 * 11 — RELATIONSHIP QUERIES
 */

export function getParentDocuments(documentId) {
  const results = [];

  for (const record of registries.relationships.values()) {
    const metadata = record.metadata;

    if (
      metadata.toDocumentId === documentId &&
      [
        RELATIONSHIP_TYPES.PARENT_OF,
        RELATIONSHIP_TYPES.CHILD_OF
      ].includes(metadata.relationshipType)
    ) {
      results.push(
        metadata.relationshipType ===
          RELATIONSHIP_TYPES.PARENT_OF
          ? metadata.fromDocumentId
          : metadata.toDocumentId
      );
    }
  }

  const atomic = registries.atomicDocuments.get(documentId);

  if (
    atomic?.metadata.parentDocumentId &&
    !results.includes(atomic.metadata.parentDocumentId)
  ) {
    results.push(atomic.metadata.parentDocumentId);
  }

  return [...new Set(results)];
}

export function getChildDocuments(documentId) {
  const results = [];

  for (const record of registries.relationships.values()) {
    const metadata = record.metadata;

    if (
      metadata.fromDocumentId === documentId &&
      [
        RELATIONSHIP_TYPES.PARENT_OF,
        RELATIONSHIP_TYPES.CHILD_OF
      ].includes(metadata.relationshipType)
    ) {
      results.push(
        metadata.relationshipType ===
          RELATIONSHIP_TYPES.PARENT_OF
          ? metadata.toDocumentId
          : metadata.fromDocumentId
      );
    }
  }

  for (const [childId, record] of registries.atomicDocuments) {
    if (
      record.metadata.parentDocumentId === documentId &&
      !results.includes(childId)
    ) {
      results.push(childId);
    }
  }

  return [...new Set(results)];
}

/**
 * 12 — LINEAGE CYCLE DETECTION
 */

export function validateLineageAcyclic(documentId) {
  const visited = new Set();

  const active = new Set();

  const errors = [];

  function visit(currentId, depth) {
    if (
      depth > PROVENANCE_CONFIG.maximumRelationshipDepth
    ) {
      errors.push(
        `Maximum lineage depth exceeded at ${currentId}.`
      );

      return;
    }

    if (active.has(currentId)) {
      errors.push(
        `Lineage cycle detected at ${currentId}.`
      );

      return;
    }

    if (visited.has(currentId)) {
      return;
    }

    visited.add(currentId);

    active.add(currentId);

    const children = getChildDocuments(currentId);

    for (const childId of children) {
      visit(childId, depth + 1);
    }

    active.delete(currentId);
  }

  if (!registries.atomicDocuments.has(documentId)) {
    return {
      valid: false,

      errors: [
        `Atomic document not found: ${documentId}`
      ]
    };
  }

  visit(documentId, 0);

  return {
    valid: errors.length === 0,

    errors,

    visited: [...visited]
  };
}

/**
 * 13 — TRANSFORMATION REGISTRY
 *
 * A transformation creates a new lineage record.
 * It does not overwrite the original source.
 */

export function registerTransformation({
  id,
  sourceReference,
  sourceDocumentId,
  derivedDocumentId,
  transformationType,
  description,
  performedBy = null,
  authorizationReference = null,
  inputReferences = [],
  outputReferences = [],
  parameters = {},
  limitations = []
} = {}) {
  requireString(
    sourceReference,
    "Transformation sourceReference"
  );

  requireString(
    sourceDocumentId,
    "Transformation sourceDocumentId"
  );

  requireString(
    derivedDocumentId,
    "Transformation derivedDocumentId"
  );

  requireString(
    description,
    "Transformation description"
  );

  if (
    !Object.values(TRANSFORMATION_TYPES)
      .includes(transformationType)
  ) {
    throw new Error(
      `Unsupported transformation type: ${transformationType}`
    );
  }

  if (
    sourceDocumentId === derivedDocumentId
  ) {
    throw new Error(
      "A transformation must identify a distinct derived object."
    );
  }

  if (
    !registries.atomicDocuments.has(sourceDocumentId) ||
    !registries.atomicDocuments.has(derivedDocumentId)
  ) {
    throw new Error(
      "Source and derived documents must both be registered."
    );
  }

  if (!Array.isArray(inputReferences)) {
    throw new TypeError(
      "Transformation inputReferences must be an array."
    );
  }

  if (!Array.isArray(outputReferences)) {
    throw new TypeError(
      "Transformation outputReferences must be an array."
    );
  }

  if (!Array.isArray(limitations)) {
    throw new TypeError(
      "Transformation limitations must be an array."
    );
  }

  const record = createBaseRecord({
    id,

    type: PROVENANCE_TYPES.TRANSFORMATION,

    sourceReference,

    metadata: {
      sourceDocumentId,

      derivedDocumentId,

      transformationType,

      description,

      performedBy,

      authorizationReference,

      inputReferences,

      outputReferences,

      parameters,

      limitations,

      sourcePreserved:
        PROVENANCE_CONFIG.preserveOriginalSourceReference
    }
  });

  registries.transformations.set(
    record.id,
    record
  );

  return cloneRecord(record);
}

export function getTransformations() {
  return [...registries.transformations.values()]
    .map(cloneRecord);
}

/**
 * 14 — CUSTODY EVENT REGISTRY
 *
 * Records declared custody transitions.
 * This is a documentary register, not proof
 * of physical possession or secure custody.
 */

export function registerCustodyEvent({
  id,
  sourceReference,
  documentId,
  eventType,
  responsibleParty,
  fromCustodian = null,
  toCustodian = null,
  eventTimestamp = new Date().toISOString(),
  authorizationReference = null,
  description = null,
  metadata = {}
} = {}) {
  requireString(
    sourceReference,
    "Custody sourceReference"
  );

  requireString(
    documentId,
    "Custody documentId"
  );

  requireString(
    eventType,
    "Custody eventType"
  );

  requireString(
    responsibleParty,
    "Custody responsibleParty"
  );

  if (!isValidTimestamp(eventTimestamp)) {
    throw new Error(
      "Custody eventTimestamp is invalid."
    );
  }

  if (!registries.atomicDocuments.has(documentId)) {
    throw new Error(
      `Atomic document not found: ${documentId}`
    );
  }

  if (
    registries.custodyEvents.size >=
    PROVENANCE_CONFIG.maximumCustodyEvents
  ) {
    throw new Error(
      "Custody event capacity reached."
    );
  }

  const record = createBaseRecord({
    id,

    type: PROVENANCE_TYPES.CUSTODY_EVENT,

    sourceReference,

    metadata: {
      documentId,

      eventType,

      responsibleParty,

      fromCustodian,

      toCustodian,

      eventTimestamp,

      authorizationReference,

      description,

      metadata
    }
  });

  registries.custodyEvents.set(
    record.id,
    record
  );

  return cloneRecord(record);
}

export function getCustodyEvents(documentId = null) {
  const records = [
    ...registries.custodyEvents.values()
  ];

  return records
    .filter(record =>
      documentId === null ||
      record.metadata.documentId === documentId
    )
    .map(cloneRecord);
}

/**
 * 15 — SUPERSESSION REGISTRY
 *
 * Corrections and revisions must preserve
 * the record that they supersede.
 */

export function registerSupersession({
  id,
  sourceReference,
  previousDocumentId,
  replacementDocumentId,
  reason,
  authorizedBy,
  correction = false
} = {}) {
  requireString(
    sourceReference,
    "Supersession sourceReference"
  );

  requireString(
    previousDocumentId,
    "Supersession previousDocumentId"
  );

  requireString(
    replacementDocumentId,
    "Supersession replacementDocumentId"
  );

  requireString(
    reason,
    "Supersession reason"
  );

  requireString(
    authorizedBy,
    "Supersession authorizedBy"
  );

  if (
    previousDocumentId === replacementDocumentId
  ) {
    throw new Error(
      "A document cannot supersede itself."
    );
  }

  if (
    !registries.atomicDocuments.has(previousDocumentId) ||
    !registries.atomicDocuments.has(replacementDocumentId)
  ) {
    throw new Error(
      "Both supersession documents must be registered."
    );
  }

  const record = createBaseRecord({
    id,

    type: correction
      ? PROVENANCE_TYPES.CORRECTION
      : PROVENANCE_TYPES.SUPERSESSION,

    sourceReference,

    metadata: {
      previousDocumentId,

      replacementDocumentId,

      reason,

      authorizedBy,

      correction,

      previousRecordPreserved: true
    }
  });

  registries.supersessions.set(
    record.id,
    record
  );

  return cloneRecord(record);
}

export function getSupersessions() {
  return [...registries.supersessions.values()]
    .map(cloneRecord);
}

/**
 * 16 — PROVENANCE REFERENCE VALIDATION
 */

export function validateProvenanceReferences() {
  const errors = [];

  const warnings = [];

  for (const [documentId, record] of registries.atomicDocuments) {
    if (!registries.origins.has(record.metadata.originId)) {
      errors.push(
        `Missing origin for atomic document ${documentId}.`
      );
    }

    const resolved =
      resolveApplicationDocument(documentId);

    if (!resolved.resolved) {
      errors.push(
        `Application document unavailable: ${documentId}.`
      );
    }

    if (
      record.metadata.parentDocumentId &&
      !registries.atomicDocuments.has(
        record.metadata.parentDocumentId
      )
    ) {
      errors.push(
        `Missing parent document: ${record.metadata.parentDocumentId}.`
      );
    }
  }

  for (const record of registries.relationships.values()) {
    const { fromDocumentId, toDocumentId } =
      record.metadata;

    if (
      !registries.atomicDocuments.has(fromDocumentId) ||
      !registries.atomicDocuments.has(toDocumentId)
    ) {
      errors.push(
        `Relationship ${record.id} references an unavailable document.`
      );
    }
  }

  for (const record of registries.transformations.values()) {
    const metadata = record.metadata;

    if (
      !registries.atomicDocuments.has(
        metadata.sourceDocumentId
      ) ||
      !registries.atomicDocuments.has(
        metadata.derivedDocumentId
      )
    ) {
      errors.push(
        `Transformation ${record.id} has an unresolved document reference.`
      );
    }

    if (!metadata.authorizationReference) {
      warnings.push(
        `Transformation ${record.id} has no authorization reference.`
      );
    }
  }

  return {
    valid: errors.length === 0,

    errors,

    warnings,

    timestamp: new Date().toISOString()
  };
}

/**
 * 17 — DOCUMENT LINEAGE VALIDATION
 */

export function validateDocumentLineage(documentId) {
  const errors = [];

  const warnings = [];

  const atomic =
    registries.atomicDocuments.get(documentId);

  if (!atomic) {
    return {
      valid: false,

      documentId,

      errors: [
        `Atomic document not found: ${documentId}`
      ],

      warnings
    };
  }

  const origin =
    registries.origins.get(atomic.metadata.originId);

  if (!origin) {
    errors.push(
      "Origin record is missing."
    );
  }

  const applicationDocument =
    resolveApplicationDocument(documentId);

  if (!applicationDocument.resolved) {
    errors.push(
      "Application document cannot be resolved."
    );
  }

  const transformations = [
    ...registries.transformations.values()
  ].filter(record =>
    record.metadata.sourceDocumentId === documentId ||
    record.metadata.derivedDocumentId === documentId
  );

  const custodyEvents =
    getCustodyEvents(documentId);

  const relationships = [
    ...registries.relationships.values()
  ].filter(record =>
    record.metadata.fromDocumentId === documentId ||
    record.metadata.toDocumentId === documentId
  );

  const cycleCheck =
    validateLineageAcyclic(documentId);

  if (!cycleCheck.valid) {
    errors.push(...cycleCheck.errors);
  }

  if (custodyEvents.length === 0) {
    warnings.push(
      "No custody events have been registered."
    );
  }

  return {
    valid: errors.length === 0,

    documentId,

    originAvailable: Boolean(origin),

    applicationDocumentAvailable:
      applicationDocument.resolved,

    transformationCount:
      transformations.length,

    custodyEventCount:
      custodyEvents.length,

    relationshipCount:
      relationships.length,

    cycleCheck,

    errors,

    warnings,

    limitations: [
      "Lineage validation does not authenticate the original source.",
      "Custody records do not prove physical possession.",
      "Application document availability does not prove content integrity."
    ],

    timestamp: new Date().toISOString()
  };
}

/**
 * 18 — LINEAGE RECONSTRUCTION
 *
 * Reconstructs the registered documentary path.
 * It does not recreate deleted external files.
 */

export function reconstructProvenanceLineage(
  documentId
) {
  const validation =
    validateDocumentLineage(documentId);

  if (!validation.originAvailable) {
    return {
      reconstructed: false,

      documentId,

      validation,

      lineage: null
    };
  }

  const atomic =
    registries.atomicDocuments.get(documentId);

  const origin =
    registries.origins.get(
      atomic.metadata.originId
    );

  const relationships =
    getRelationships().filter(record =>
      record.metadata.fromDocumentId === documentId ||
      record.metadata.toDocumentId === documentId
    );

  const transformations =
    getTransformations().filter(record =>
      record.metadata.sourceDocumentId === documentId ||
      record.metadata.derivedDocumentId === documentId
    );

  const custodyEvents =
    getCustodyEvents(documentId);

  const supersessions =
    getSupersessions().filter(record =>
      record.metadata.previousDocumentId === documentId ||
      record.metadata.replacementDocumentId === documentId
    );

  let applicationReconstruction = null;

  try {
    applicationReconstruction =
      reconstructDocument(documentId);
  } catch (error) {
    recordError(
      "application-document-reconstruction",
      error
    );
  }

  return {
    reconstructed: validation.valid,

    documentId,

    origin: cloneRecord(origin),

    atomicDocument: cloneRecord(atomic),

    relationships,

    transformations,

    custodyEvents,

    supersessions,

    applicationReconstruction,

    validation,

    timestamp: new Date().toISOString()
  };
}

/**
 * 19 — COMPLETE PROVENANCE INVENTORY
 */

export function getProvenanceInventory() {
  return {
    origins: getOrigins(),

    atomicDocuments: getAtomicDocuments(),

    relationships: getRelationships(),

    transformations: getTransformations(),

    custodyEvents: getCustodyEvents(),

    supersessions: getSupersessions()
  };
}

/**
 * 20 — EVENT LEDGER CORRESPONDENCE
 *
 * Checks whether provenance document identifiers
 * can be found in the application event ledger.
 *
 * This is a correspondence check, not a signature check.
 */

export function validateEventLedgerCorrespondence() {
  const errors = [];

  let events = [];

  try {
    events = getEventLedger();

    if (!Array.isArray(events)) {
      throw new TypeError(
        "Event ledger did not return an array."
      );
    }
  } catch (error) {
    return {
      valid: false,

      errors: [
        error?.message || String(error)
      ],

      matched: 0,

      unmatched: []
    };
  }

  const knownDocumentIds =
    new Set(registries.atomicDocuments.keys());

  const referencedDocumentIds =
    new Set();

  for (const event of events) {
    if (event?.documentId) {
      referencedDocumentIds.add(
        event.documentId
      );
    }
  }

  const unmatched = [];

  for (const documentId of knownDocumentIds) {
    if (!referencedDocumentIds.has(documentId)) {
      unmatched.push(documentId);
    }
  }

  return {
    valid: true,

    eventCount: events.length,

    registeredDocumentCount:
      knownDocumentIds.size,

    matched:
      knownDocumentIds.size - unmatched.length,

    unmatched,

    errors,

    limitation:
      "Absence from the event ledger does not establish absence of an external event."
  };
}

/**
 * 21 — PROVENANCE REPORT
 */

export function generateProvenanceReport() {
  const inventory = getProvenanceInventory();

  const referenceValidation =
    validateProvenanceReferences();

  const ledgerValidation =
    validateEventLedgerCorrespondence();

  const lineageResults =
    inventory.atomicDocuments.map(record =>
      validateDocumentLineage(
        record.metadata.documentId
      )
    );

  const lineageFailures =
    lineageResults.filter(result => !result.valid);

  const warnings = [
    ...referenceValidation.warnings
  ];

  if (!ledgerValidation.valid) {
    warnings.push(
      "Event ledger correspondence could not be established."
    );
  }

  if (lineageFailures.length > 0) {
    warnings.push(
      `${lineageFailures.length} document lineage records failed validation.`
    );
  }

  const errors = [
    ...referenceValidation.errors
  ];

  const report = {
    id: createIdentifier("PROVENANCE-REPORT"),

    engine: PROVENANCE_ID,

    version: PROVENANCE_VERSION,

    status: errors.length > 0
      ? PROVENANCE_STATUS.INCOMPLETE
      : warnings.length > 0
        ? PROVENANCE_STATUS.UNVERIFIED
        : PROVENANCE_STATUS.VERIFIED_REFERENCE,

    inventoryCounts: {
      origins: inventory.origins.length,

      atomicDocuments:
        inventory.atomicDocuments.length,

      relationships:
        inventory.relationships.length,

      transformations:
        inventory.transformations.length,

      custodyEvents:
        inventory.custodyEvents.length,

      supersessions:
        inventory.supersessions.length
    },

    referenceValidation,

    ledgerValidation,

    lineageResults,

    lineageFailures,

    errors,

    warnings,

    limitations: [
      "The provenance registry is in-memory.",
      "No cryptographic digest or digital signature is generated.",
      "No external source authentication is performed.",
      "No independent timestamp authority is used.",
      "A registered relationship is a declared relationship, not proof of causation.",
      "A successful lineage check does not establish factual accuracy."
    ],

    timestamp: new Date().toISOString()
  };

  provenanceState.latestReport = report;

  provenanceState.reports.push(report);

  return cloneRecord(report);
}

/**
 * 22 — REPORT VALIDATION
 */

export function validateProvenanceReport(report) {
  const errors = [];

  if (!report || typeof report !== "object") {
    return {
      valid: false,

      errors: [
        "Report is missing or invalid."
      ]
    };
  }

  const required = [
    "id",
    "engine",
    "version",
    "status",
    "inventoryCounts",
    "referenceValidation",
    "timestamp"
  ];

  for (const field of required) {
    if (!(field in report)) {
      errors.push(
        `Required report field missing: ${field}`
      );
    }
  }

  if (
    report.status ===
    PROVENANCE_STATUS.VERIFIED_REFERENCE &&
    report.errors?.length > 0
  ) {
    errors.push(
      "Report status conflicts with recorded errors."
    );
  }

  return {
    valid: errors.length === 0,

    errors,

    timestamp: new Date().toISOString()
  };
}

/**
 * 23 — HISTORY AND SNAPSHOTS
 */

export function getProvenanceHistory() {
  return provenanceState.reports.map(
    cloneRecord
  );
}

export function getLatestProvenanceReport() {
  return provenanceState.latestReport
    ? cloneRecord(provenanceState.latestReport)
    : null;
}

export function getProvenanceSnapshot() {
  return {
    id: PROVENANCE_ID,

    version: PROVENANCE_VERSION,

    initialized: provenanceState.initialized,

    sequence: provenanceState.sequence,

    counts: {
      origins: registries.origins.size,

      atomicDocuments:
        registries.atomicDocuments.size,

      relationships:
        registries.relationships.size,

      transformations:
        registries.transformations.size,

      custodyEvents:
        registries.custodyEvents.size,

      supersessions:
        registries.supersessions.size
    },

    reportCount:
      provenanceState.reports.length,

    errorCount:
      provenanceState.errors.length,

    latestReportId:
      provenanceState.latestReport?.id || null
  };
}

/**
 * 24 — INITIALIZATION
 */

export function initializeProvenance() {
  if (provenanceState.initialized) {
    return {
      initialized: true,

      repeated: true,

      id: PROVENANCE_ID
    };
  }

  provenanceState.initialized = true;

  return {
    initialized: true,

    repeated: false,

    id: PROVENANCE_ID,

    version: PROVENANCE_VERSION,

    timestamp: new Date().toISOString()
  };
}

/**
 * 25 — RESET
 *
 * Clears this module's in-memory registries.
 * Does not delete state-engine documents,
 * event records, or external source material.
 */

export function resetProvenance({
  preserveReports = true
} = {}) {
  for (const registry of Object.values(registries)) {
    registry.clear();
  }

  provenanceState.initialized = false;

  provenanceState.latestReport = null;

  provenanceState.errors = [];

  if (!preserveReports) {
    provenanceState.reports = [];

    provenanceState.sequence = 0;
  }

  return getProvenanceSnapshot();
}

/**
 * 26 — PUBLIC API
 */

export const CMGProvenance = Object.freeze({
  id: PROVENANCE_ID,

  version: PROVENANCE_VERSION,

  initialize: initializeProvenance,

  registerOrigin,

  registerAtomicDocument,

  registerRelationship,

  registerTransformation,

  registerCustodyEvent,

  registerSupersession,

  resolveDocument: resolveApplicationDocument,

  getOrigin,

  getOrigins,

  getAtomicDocument,

  getAtomicDocuments,

  getRelationships,

  getParentDocuments,

  getChildDocuments,

  getTransformations,

  getCustodyEvents,

  getSupersessions,

  validateLineageAcyclic,

  validateReferences: validateProvenanceReferences,

  validateDocumentLineage,

  validateEventLedgerCorrespondence,

  reconstructLineage: reconstructProvenanceLineage,

  inventory: getProvenanceInventory,

  generateReport: generateProvenanceReport,

  validateReport: validateProvenanceReport,

  history: getProvenanceHistory,

  latest: getLatestProvenanceReport,

  snapshot: getProvenanceSnapshot,

  reset: resetProvenance
});

export default CMGProvenance;
