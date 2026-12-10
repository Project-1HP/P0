
/**
 * Community Modernization Grid
 * Event Bridge
 *
 * File: assets/js/event-bridge.js
 *
 * Purpose:
 *   - Connect source events to the central append-only ledger.
 *   - Ingest CRIO events through its subscription interface.
 *   - Synchronize the state engine's event history on demand.
 *   - Accept explicit diagnostic and provenance records.
 *   - Prevent duplicate ingestion within the current runtime.
 *   - Preserve failed writes for explicit retry.
 *   - Keep source records separate from ledger interpretations.
 *
 * Limitations:
 *   - In-memory deduplication only.
 *   - No durable queue or cryptographic event authentication.
 *   - No automatic polling.
 *   - Source event schemas are normalized defensively.
 */

import {
  appendEvent,
  LEDGER_EVENT_TYPES,
  LEDGER_EVIDENTIARY_CLASSES
} from "./ledger.js";

import {
  getEventLedger
} from "./state.js";

import CRIO from "./crio.js";

/* -------------------------------------------------------------------------- */
/* 00 — CONFIGURATION                                                         */
/* -------------------------------------------------------------------------- */

export const EVENT_BRIDGE_VERSION = "1.0.0";

export const EVENT_BRIDGE_ID = "CMG-EVENT-BRIDGE";

export const EVENT_BRIDGE_CONFIG = Object.freeze({
  automaticConnection: false,
  automaticStateSynchronization: false,
  retryFailedWritesAutomatically: false,

  maximumHistoryEntries: 500,
  maximumFailureEntries: 250,

  sourceNamespaces: Object.freeze({
    STATE: "CMG-STATE-ENGINE",
    CRIO: "CMG-CRIO",
    DIAGNOSTICS: "CMG-DIAGNOSTICS",
    PROVENANCE: "CMG-PROVENANCE",
    EXTERNAL: "CMG-EXTERNAL"
  }),

  identityPolicy: Object.freeze({
    preferSourceEventId: true,
    useStableSerializationFallback: true,
    markFallbackIdentityAsWeak: true
  })
});

/* -------------------------------------------------------------------------- */
/* 01 — EVENT CLASSIFICATION                                                  */
/* -------------------------------------------------------------------------- */

function firstAvailable(object, keys, fallback = null) {
  for (const key of keys) {
    if (
      object &&
      Object.prototype.hasOwnProperty.call(object, key) &&
      object[key] !== undefined &&
      object[key] !== null
    ) {
      return object[key];
    }
  }

  return fallback;
}

function resolveLedgerType(preferredKey = "CUSTOM") {
  const candidate = LEDGER_EVENT_TYPES?.[preferredKey];

  if (candidate !== undefined) {
    return candidate;
  }

  const fallback = LEDGER_EVENT_TYPES?.CUSTOM;

  if (fallback !== undefined) {
    return fallback;
  }

  const values = Object.values(LEDGER_EVENT_TYPES || {});

  if (values.length > 0) {
    return values[0];
  }

  throw new Error("No ledger event types are available.");
}

function resolveEvidentiaryClass(preferredKey = "SYSTEM_STATE") {
  const candidate = LEDGER_EVIDENTIARY_CLASSES?.[preferredKey];

  if (candidate !== undefined) {
    return candidate;
  }

  const fallback = LEDGER_EVIDENTIARY_CLASSES?.SYSTEM_STATE;

  if (fallback !== undefined) {
    return fallback;
  }

  const values = Object.values(LEDGER_EVIDENTIARY_CLASSES || {});

  if (values.length > 0) {
    return values[0];
  }

  throw new Error("No ledger evidentiary classes are available.");
}

export const BRIDGE_SOURCE_CLASSES = Object.freeze({
  STATE: resolveEvidentiaryClass("SYSTEM_STATE"),
  CRIO: resolveEvidentiaryClass("SYSTEM_STATE"),
  DIAGNOSTICS: resolveEvidentiaryClass("INTERPRETATION"),
  PROVENANCE: resolveEvidentiaryClass("SOURCE_REFERENCE"),
  EXTERNAL: resolveEvidentiaryClass("SYSTEM_STATE")
});

const EVENT_TYPE_MAP = Object.freeze({
  TERMINAL_ACTIVATED: "TERMINAL_ACTIVATED",
  PROPAGATION_STARTED: "PROPAGATION_STARTED",
  PROPAGATION_COMPLETED: "PROPAGATION_COMPLETED",
  PROPAGATION_STOPPED: "PROPAGATION_STOPPED",
  DISTURBANCE_DETECTED: "DISTURBANCE_DETECTED",
  DISTURBANCE_RESOLVED: "DISTURBANCE_RESOLVED",
  INTEGRITY_EVALUATED: "INTEGRITY_EVALUATED",
  DIAGNOSTIC_EVALUATED: "DIAGNOSTIC_EVALUATED",
  DOCUMENT_CREATED: "DOCUMENT_CREATED",
  DOCUMENT_UPDATED: "DOCUMENT_UPDATED",
  DOCUMENT_RECONSTRUCTED: "DOCUMENT_RECONSTRUCTED",
  PROVENANCE_REGISTERED: "PROVENANCE_REGISTERED",
  PROVENANCE_TRANSFORMED: "PROVENANCE_TRANSFORMED",
  CHECKPOINT_CREATED: "CHECKPOINT_CREATED"
});

function resolveEventType(sourceType) {
  const normalized = String(sourceType || "CUSTOM")
    .trim()
    .toUpperCase()
    .replace(/[\s.-]+/g, "_");

  const mappedKey = EVENT_TYPE_MAP[normalized];

  if (mappedKey && LEDGER_EVENT_TYPES?.[mappedKey] !== undefined) {
    return LEDGER_EVENT_TYPES[mappedKey];
  }

  return resolveLedgerType("CUSTOM");
}

/* -------------------------------------------------------------------------- */
/* 02 — SAFE NORMALIZATION                                                    */
/* -------------------------------------------------------------------------- */

function safeClone(value) {
  if (value === undefined) {
    return null;
  }

  try {
    if (typeof structuredClone === "function") {
      return structuredClone(value);
    }
  } catch {
    // Continue to JSON fallback.
  }

  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return {
      serializationUnavailable: true,
      valueType: typeof value
    };
  }
}

function stableSerialize(value, seen = new WeakSet()) {
  if (value === null || typeof value !== "object") {
    if (typeof value === "bigint") {
      return JSON.stringify(String(value));
    }

    if (typeof value === "function" || typeof value === "symbol") {
      return JSON.stringify(String(value));
    }

    return JSON.stringify(value);
  }

  if (seen.has(value)) {
    return JSON.stringify("[Circular]");
  }

  seen.add(value);

  let result;

  if (Array.isArray(value)) {
    result = `[${value.map(item => stableSerialize(item, seen)).join(",")}]`;
  } else {
    const keys = Object.keys(value).sort();

    result = `{${keys.map(key => {
      return `${JSON.stringify(key)}:${stableSerialize(value[key], seen)}`;
    }).join(",")}}`;
  }

  seen.delete(value);

  return result;
}

function hashString(input) {
  let hash = 2166136261;

  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(16).padStart(8, "0");
}

function normalizeTimestamp(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    const milliseconds = value < 100000000000
      ? value * 1000
      : value;

    const date = new Date(milliseconds);

    if (!Number.isNaN(date.getTime())) {
      return date.toISOString();
    }
  }

  if (typeof value === "string") {
    const date = new Date(value);

    if (!Number.isNaN(date.getTime())) {
      return date.toISOString();
    }
  }

  return null;
}

function normalizeSourceEvent(event, namespace, options = {}) {
  if (!event || typeof event !== "object" || Array.isArray(event)) {
    throw new TypeError("An event must be a non-array object.");
  }

  const sourceType = String(
    firstAvailable(event, ["type", "eventType", "name"], "CUSTOM")
  );

  const sourceTimestamp = firstAvailable(
    event,
    ["timestamp", "createdAt", "occurredAt", "time"],
    null
  );

  const normalizedTimestamp = normalizeTimestamp(sourceTimestamp);
  const timestampMissing = normalizedTimestamp === null;

  const sourcePayload = firstAvailable(
    event,
    ["payload", "data", "details"],
    event
  );

  let transformedPayload = safeClone(sourcePayload);

  if (typeof options.transformEvent === "function") {
    transformedPayload = options.transformEvent({
      namespace,
      sourceType,
      sourceEvent: safeClone(event),
      payload: transformedPayload
    });
  }

  const sourceEventId = firstAvailable(
    event,
    ["id", "eventId", "recordId", "sequence"],
    null
  );

  const identityBasis = sourceEventId !== null
    ? "source-event-id"
    : "stable-serialization";

  const identityMaterial = sourceEventId !== null
    ? `${namespace}:${String(sourceEventId)}`
    : `${namespace}:${hashString(stableSerialize({
        sourceType,
        sourceTimestamp,
        sourcePayload
      }))}`;

  return {
    namespace,
    sourceEventId: sourceEventId === null
      ? null
      : String(sourceEventId),

    sourceType,
    ledgerType: resolveEventType(sourceType),

    timestamp: normalizedTimestamp || new Date().toISOString(),
    sourceTimestamp: sourceTimestamp ?? null,
    sourceTimestampMissing: timestampMissing,

    documentId: firstAvailable(
      event,
      ["documentId"],
      firstAvailable(sourcePayload, ["documentId"], null)
    ),

    sourceReference: String(
      firstAvailable(
        event,
        ["sourceReference", "source", "origin"],
        namespace
      )
    ),

    evidentiaryClass: options.evidentiaryClass ||
      BRIDGE_SOURCE_CLASSES[options.sourceClass || "EXTERNAL"],

    payload: transformedPayload,

    identity: identityMaterial,
    identityBasis,
    identityIsWeak: identityBasis !== "source-event-id"
  };
}

/* -------------------------------------------------------------------------- */
/* 03 — BRIDGE STATE                                                          */
/* -------------------------------------------------------------------------- */

const bridgeState = {
  connected: false,
  initialized: false,

  subscription: null,
  unsubscribe: null,

  ingestedIdentities: new Set(),
  sourceToLedgerMap: new Map(),

  history: [],
  failures: [],

  stateCursor: 0,

  counters: {
    received: 0,
    appended: 0,
    duplicates: 0,
    failed: 0,
    retried: 0,
    stateEventsScanned: 0
  },

  lastError: null,
  lastActivityAt: null
};

function addHistory(entry) {
  bridgeState.history.push({
    ...entry,
    recordedAt: new Date().toISOString()
  });

  const excess = bridgeState.history.length -
    EVENT_BRIDGE_CONFIG.maximumHistoryEntries;

  if (excess > 0) {
    bridgeState.history.splice(0, excess);
  }
}

function addFailure(failure) {
  bridgeState.failures.push({
    id: `BRIDGE-FAIL-${Date.now()}-${bridgeState.failures.length + 1}`,
    ...failure,
    failedAt: new Date().toISOString(),
    attempts: failure.attempts || 0
  });

  const excess = bridgeState.failures.length -
    EVENT_BRIDGE_CONFIG.maximumFailureEntries;

  if (excess > 0) {
    bridgeState.failures.splice(0, excess);
  }

  bridgeState.counters.failed += 1;
  bridgeState.lastError = failure.message || "Unknown bridge failure.";
}

function getMappedParentEventId(parentIdentity) {
  if (!parentIdentity) {
    return null;
  }

  return bridgeState.sourceToLedgerMap.get(parentIdentity) || null;
}

/* -------------------------------------------------------------------------- */
/* 04 — CENTRAL EVENT INGESTION                                               */
/* -------------------------------------------------------------------------- */

export function ingestEvent(event, options = {}) {
  bridgeState.counters.received += 1;

  const namespace = options.namespace ||
    EVENT_BRIDGE_CONFIG.sourceNamespaces.EXTERNAL;

  let normalized;

  try {
    normalized = normalizeSourceEvent(event, namespace, options);
  } catch (error) {
    addFailure({
      namespace,
      stage: "normalization",
      message: error.message,
      sourceEvent: safeClone(event),
      retryable: false
    });

    return {
      accepted: false,
      reason: "normalization-failed",
      error: error.message
    };
  }

  if (bridgeState.ingestedIdentities.has(normalized.identity)) {
    bridgeState.counters.duplicates += 1;

    addHistory({
      action: "duplicate-rejected",
      namespace,
      sourceEventId: normalized.sourceEventId,
      identity: normalized.identity
    });

    return {
      accepted: false,
      duplicate: true,
      identity: normalized.identity
    };
  }

  const parentEventId = getMappedParentEventId(
    options.parentIdentity
  );

  const ledgerInput = {
    type: normalized.ledgerType,
    timestamp: normalized.timestamp,
    sourceReference: normalized.sourceReference,
    evidentiaryClass: normalized.evidentiaryClass,

    documentId: normalized.documentId || undefined,

    parentEventId: parentEventId || undefined,

    payload: {
      sourceNamespace: normalized.namespace,
      sourceEventId: normalized.sourceEventId,
      sourceType: normalized.sourceType,

      sourceTimestamp: normalized.sourceTimestamp,
      sourceTimestampMissing: normalized.sourceTimestampMissing,

      identityBasis: normalized.identityBasis,
      identityIsWeak: normalized.identityIsWeak,

      sourcePayload: normalized.payload
    }
  };

  try {
    const ledgerResult = appendEvent(ledgerInput);

    const ledgerEventId = firstAvailable(
      ledgerResult,
      ["id", "eventId", "ledgerEventId"],
      null
    );

    bridgeState.ingestedIdentities.add(normalized.identity);

    if (ledgerEventId !== null) {
      bridgeState.sourceToLedgerMap.set(
        normalized.identity,
        String(ledgerEventId)
      );
    }

    bridgeState.counters.appended += 1;
    bridgeState.lastActivityAt = new Date().toISOString();

    addHistory({
      action: "event-appended",
      namespace,
      sourceEventId: normalized.sourceEventId,
      sourceType: normalized.sourceType,
      ledgerEventId,
      identity: normalized.identity,
      identityBasis: normalized.identityBasis
    });

    return {
      accepted: true,
      duplicate: false,
      identity: normalized.identity,
      ledgerEventId,
      ledgerResult: safeClone(ledgerResult)
    };
  } catch (error) {
    addFailure({
      namespace,
      stage: "ledger-append",
      message: error.message,
      normalizedEvent: normalized,
      ledgerInput,
      retryable: true,
      attempts: 0
    });

    return {
      accepted: false,
      reason: "ledger-append-failed",
      identity: normalized.identity,
      error: error.message
    };
  }
}

/* -------------------------------------------------------------------------- */
/* 05 — SOURCE-SPECIFIC INGESTION                                              */
/* -------------------------------------------------------------------------- */

export function ingestCRIOEvent(event, options = {}) {
  return ingestEvent(event, {
    ...options,
    namespace: EVENT_BRIDGE_CONFIG.sourceNamespaces.CRIO,
    sourceClass: "CRIO"
  });
}

export function ingestDiagnosticRecord(record, options = {}) {
  return ingestEvent(record, {
    ...options,
    namespace: EVENT_BRIDGE_CONFIG.sourceNamespaces.DIAGNOSTICS,
    sourceClass: "DIAGNOSTICS"
  });
}

export function ingestProvenanceRecord(record, options = {}) {
  return ingestEvent(record, {
    ...options,
    namespace: EVENT_BRIDGE_CONFIG.sourceNamespaces.PROVENANCE,
    sourceClass: "PROVENANCE"
  });
}

export function ingestExternalEvent(event, options = {}) {
  return ingestEvent(event, {
    ...options,
    namespace: EVENT_BRIDGE_CONFIG.sourceNamespaces.EXTERNAL,
    sourceClass: "EXTERNAL"
  });
}

/* -------------------------------------------------------------------------- */
/* 06 — STATE LEDGER SYNCHRONIZATION                                           */
/* -------------------------------------------------------------------------- */

export function syncStateLedger(options = {}) {
  let sourceEvents;

  try {
    sourceEvents = getEventLedger();
  } catch (error) {
    addFailure({
      namespace: EVENT_BRIDGE_CONFIG.sourceNamespaces.STATE,
      stage: "state-ledger-read",
      message: error.message,
      retryable: true
    });

    return {
      success: false,
      reason: "state-ledger-read-failed",
      error: error.message
    };
  }

  if (!Array.isArray(sourceEvents)) {
    const message = "The state event ledger did not return an array.";

    addFailure({
      namespace: EVENT_BRIDGE_CONFIG.sourceNamespaces.STATE,
      stage: "state-ledger-validation",
      message,
      retryable: false
    });

    return {
      success: false,
      reason: "invalid-state-ledger-shape",
      error: message
    };
  }

  const startIndex = options.fromStart === true
    ? 0
    : bridgeState.stateCursor;

  const pendingEvents = sourceEvents.slice(startIndex);

  let appended = 0;
  let duplicates = 0;
  let failed = 0;

  for (const sourceEvent of pendingEvents) {
    const result = ingestEvent(sourceEvent, {
      namespace: EVENT_BRIDGE_CONFIG.sourceNamespaces.STATE,
      sourceClass: "STATE"
    });

    if (result.accepted) {
      appended += 1;
    } else if (result.duplicate) {
      duplicates += 1;
    } else {
      failed += 1;
    }
  }

  /*
   * Advance the cursor only over events that were successfully appended
   * or already recognized as duplicates. Failed events remain eligible
   * for a later synchronization attempt.
   */
  let nextCursor = startIndex;

  for (let index = 0; index < pendingEvents.length; index += 1) {
    const sourceEvent = pendingEvents[index];

    const sourceId = firstAvailable(
      sourceEvent,
      ["id", "eventId", "recordId", "sequence"],
      null
    );

    const identity = sourceId !== null
      ? `${EVENT_BRIDGE_CONFIG.sourceNamespaces.STATE}:${String(sourceId)}`
      : `${EVENT_BRIDGE_CONFIG.sourceNamespaces.STATE}:${hashString(
          stableSerialize({
            sourceType: firstAvailable(
              sourceEvent,
              ["type", "eventType", "name"],
              "CUSTOM"
            ),
            sourceTimestamp: firstAvailable(
              sourceEvent,
              ["timestamp", "createdAt", "occurredAt", "time"],
              null
            ),
            sourcePayload: firstAvailable(
              sourceEvent,
              ["payload", "data", "details"],
              sourceEvent
            )
          })
        )}`;

    if (!bridgeState.ingestedIdentities.has(identity)) {
      break;
    }

    nextCursor = startIndex + index + 1;
  }

  bridgeState.stateCursor = Math.max(
    bridgeState.stateCursor,
    nextCursor
  );

  bridgeState.counters.stateEventsScanned += pendingEvents.length;

  return {
    success: failed === 0,
    scanned: pendingEvents.length,
    appended,
    duplicates,
    failed,
    cursor: bridgeState.stateCursor,
    sourceCount: sourceEvents.length
  };
}

/* -------------------------------------------------------------------------- */
/* 07 — CRIO SUBSCRIPTION                                                     */
/* -------------------------------------------------------------------------- */

function handleCRIOEvent(event) {
  try {
    return ingestCRIOEvent(event);
  } catch (error) {
    addFailure({
      namespace: EVENT_BRIDGE_CONFIG.sourceNamespaces.CRIO,
      stage: "crio-callback",
      message: error.message,
      sourceEvent: safeClone(event),
      retryable: true
    });

    return {
      accepted: false,
      reason: "crio-callback-failed",
      error: error.message
    };
  }
}

export function connectEventBridge() {
  if (bridgeState.connected) {
    return {
      connected: true,
      alreadyConnected: true
    };
  }

  if (typeof CRIO?.subscribe !== "function") {
    const message = "CRIO.subscribe is not available.";

    addFailure({
      namespace: EVENT_BRIDGE_CONFIG.sourceNamespaces.CRIO,
      stage: "subscription",
      message,
      retryable: false
    });

    return {
      connected: false,
      reason: "crio-subscription-unavailable",
      error: message
    };
  }

  try {
    const subscription = CRIO.subscribe(handleCRIOEvent);

    if (typeof subscription === "function") {
      bridgeState.unsubscribe = subscription;
    } else if (
      subscription &&
      typeof subscription.unsubscribe === "function"
    ) {
      bridgeState.unsubscribe = () => subscription.unsubscribe();
    } else {
      bridgeState.subscription = subscription || null;
    }

    bridgeState.connected = true;
    bridgeState.initialized = true;
    bridgeState.lastActivityAt = new Date().toISOString();

    addHistory({
      action: "bridge-connected",
      namespace: EVENT_BRIDGE_CONFIG.sourceNamespaces.CRIO
    });

    return {
      connected: true,
      subscriptionAvailable: true
    };
  } catch (error) {
    addFailure({
      namespace: EVENT_BRIDGE_CONFIG.sourceNamespaces.CRIO,
      stage: "subscription",
      message: error.message,
      retryable: true
    });

    return {
      connected: false,
      reason: "subscription-failed",
      error: error.message
    };
  }
}

export function disconnectEventBridge() {
  let unsubscribeError = null;

  try {
    if (typeof bridgeState.unsubscribe === "function") {
      bridgeState.unsubscribe();
    }
  } catch (error) {
    unsubscribeError = error.message;

    addFailure({
      namespace: EVENT_BRIDGE_CONFIG.sourceNamespaces.CRIO,
      stage: "unsubscription",
      message: error.message,
      retryable: false
    });
  }

  bridgeState.unsubscribe = null;
  bridgeState.subscription = null;
  bridgeState.connected = false;

  addHistory({
    action: "bridge-disconnected",
    namespace: EVENT_BRIDGE_CONFIG.sourceNamespaces.CRIO
  });

  return {
    connected: false,
    success: unsubscribeError === null,
    error: unsubscribeError
  };
}

/* -------------------------------------------------------------------------- */
/* 08 — FAILED EVENT RETRY                                                    */
/* -------------------------------------------------------------------------- */

export function retryFailedEvents(options = {}) {
  const includeNonRetryable = options.includeNonRetryable === true;

  const selectedFailures = bridgeState.failures.filter(failure => {
    return failure.retryable || includeNonRetryable;
  });

  let succeeded = 0;
  let failed = 0;

  for (const failure of selectedFailures) {
    if (!failure.normalizedEvent || !failure.ledgerInput) {
      failure.attempts += 1;
      failure.lastRetryError =
        "Failure does not contain a retryable ledger input.";

      failed += 1;
      continue;
    }

    try {
      const result = appendEvent(failure.ledgerInput);

      const ledgerEventId = firstAvailable(
        result,
        ["id", "eventId", "ledgerEventId"],
        null
      );

      bridgeState.ingestedIdentities.add(
        failure.normalizedEvent.identity
      );

      if (ledgerEventId !== null) {
        bridgeState.sourceToLedgerMap.set(
          failure.normalizedEvent.identity,
          String(ledgerEventId)
        );
      }

      failure.resolved = true;
      failure.resolvedAt = new Date().toISOString();
      failure.ledgerEventId = ledgerEventId;
      failure.attempts += 1;

      bridgeState.counters.retried += 1;
      bridgeState.counters.appended += 1;

      succeeded += 1;

      addHistory({
        action: "failed-event-retried",
        namespace: failure.namespace,
        ledgerEventId
      });
    } catch (error) {
      failure.attempts += 1;
      failure.lastRetryError = error.message;
      failed += 1;
    }
  }

  return {
    attempted: selectedFailures.length,
    succeeded,
    failed
  };
}

/* -------------------------------------------------------------------------- */
/* 09 — CORRESPONDENCE VALIDATION                                             */
/* -------------------------------------------------------------------------- */

export function validateEventBridge() {
  const errors = [];
  const warnings = [];

  const duplicateIdentities = new Set();
  const observedIdentities = new Set();

  for (const entry of bridgeState.history) {
    if (!entry.identity) {
      continue;
    }

    if (observedIdentities.has(entry.identity)) {
      duplicateIdentities.add(entry.identity);
    }

    observedIdentities.add(entry.identity);
  }

  if (duplicateIdentities.size > 0) {
    warnings.push({
      code: "BRIDGE-HISTORY-DUPLICATE-IDENTITY",
      message: "Duplicate identities appear in bridge history."
    });
  }

  const unresolvedFailures = bridgeState.failures.filter(
    failure => !failure.resolved
  );

  if (unresolvedFailures.length > 0) {
    warnings.push({
      code: "BRIDGE-UNRESOLVED-FAILURES",
      count: unresolvedFailures.length,
      message: "One or more event writes remain unresolved."
    });
  }

  if (bridgeState.connected && typeof bridgeState.unsubscribe !== "function") {
    warnings.push({
      code: "BRIDGE-UNSUBSCRIBE-UNAVAILABLE",
      message:
        "The CRIO subscription is active, but no unsubscribe function was returned."
    });
  }

  for (const [identity, ledgerEventId] of bridgeState.sourceToLedgerMap) {
    if (!identity || !ledgerEventId) {
      errors.push({
        code: "BRIDGE-INVALID-CORRESPONDENCE",
        message: "A source-to-ledger correspondence entry is incomplete."
      });
    }
  }

  return {
    valid: errors.length === 0,
    accepted: errors.length === 0 && warnings.length === 0,

    errors,
    warnings,

    metrics: {
      received: bridgeState.counters.received,
      appended: bridgeState.counters.appended,
      duplicates: bridgeState.counters.duplicates,
      failed: bridgeState.counters.failed,
      retried: bridgeState.counters.retried,

      identitiesTracked: bridgeState.ingestedIdentities.size,
      sourceMappings: bridgeState.sourceToLedgerMap.size,
      unresolvedFailures: unresolvedFailures.length
    },

    evaluatedAt: new Date().toISOString()
  };
}

/* -------------------------------------------------------------------------- */
/* 10 — SNAPSHOT AND HISTORY                                                  */
/* -------------------------------------------------------------------------- */

export function getEventBridgeHistory() {
  return safeClone(bridgeState.history);
}

export function getEventBridgeFailures(options = {}) {
  const entries = options.includeResolved
    ? bridgeState.failures
    : bridgeState.failures.filter(failure => !failure.resolved);

  return safeClone(entries);
}

export function getEventBridgeSnapshot() {
  return safeClone({
    version: EVENT_BRIDGE_VERSION,
    id: EVENT_BRIDGE_ID,

    connected: bridgeState.connected,
    initialized: bridgeState.initialized,

    stateCursor: bridgeState.stateCursor,

    counters: bridgeState.counters,

    trackedIdentities: bridgeState.ingestedIdentities.size,
    sourceMappings: bridgeState.sourceToLedgerMap.size,

    historyEntries: bridgeState.history.length,
    failureEntries: bridgeState.failures.length,

    lastError: bridgeState.lastError,
    lastActivityAt: bridgeState.lastActivityAt,

    correspondence: validateEventBridge()
  });
}

/* -------------------------------------------------------------------------- */
/* 11 — INITIALIZATION AND RESET                                              */
/* -------------------------------------------------------------------------- */

export function initializeEventBridge(options = {}) {
  if (bridgeState.initialized && options.force !== true) {
    return {
      initialized: true,
      alreadyInitialized: true,
      snapshot: getEventBridgeSnapshot()
    };
  }

  bridgeState.initialized = true;

  let connection = {
    connected: bridgeState.connected,
    skipped: true
  };

  if (options.connectCRIO === true) {
    connection = connectEventBridge();
  }

  let synchronization = {
    skipped: true
  };

  if (options.syncState === true) {
    synchronization = syncStateLedger();
  }

  return {
    initialized: true,
    connection,
    synchronization,
    snapshot: getEventBridgeSnapshot()
  };
}

export function resetEventBridge(options = {}) {
  if (options.disconnect !== false) {
    disconnectEventBridge();
  }

  bridgeState.ingestedIdentities.clear();
  bridgeState.sourceToLedgerMap.clear();

  bridgeState.history = [];
  bridgeState.failures = [];

  bridgeState.stateCursor = 0;

  bridgeState.counters = {
    received: 0,
    appended: 0,
    duplicates: 0,
    failed: 0,
    retried: 0,
    stateEventsScanned: 0
  };

  bridgeState.lastError = null;
  bridgeState.lastActivityAt = null;
  bridgeState.initialized = false;

  return {
    reset: true,
    ledgerPreserved: true,
    sourceLedgersPreserved: true
  };
}

/* -------------------------------------------------------------------------- */
/* 12 — PUBLIC API                                                            */
/* -------------------------------------------------------------------------- */

export const CMGEventBridge = Object.freeze({
  version: EVENT_BRIDGE_VERSION,
  id: EVENT_BRIDGE_ID,
  config: EVENT_BRIDGE_CONFIG,

  connect: connectEventBridge,
  disconnect: disconnectEventBridge,

  ingest: ingestEvent,
  ingestCRIOEvent,
  ingestDiagnosticRecord,
  ingestProvenanceRecord,
  ingestExternalEvent,

  syncStateLedger,
  retryFailedEvents,

  validate: validateEventBridge,

  getHistory: getEventBridgeHistory,
  getFailures: getEventBridgeFailures,
  snapshot: getEventBridgeSnapshot,

  initialize: initializeEventBridge,
  reset: resetEventBridge
});

export default CMGEventBridge;
