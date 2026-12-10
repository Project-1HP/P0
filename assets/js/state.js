
import { evaluationStatuses } from "./determinants.js";

const DIMENSIONS = [
  "continuity",
  "temporal",
  "structural",
  "epistemic"
];

const TERMINALS = ["A", "E", "I", "O", "U"];

const LIFECYCLE = Object.freeze({
  IDENTIFIED: "IDENTIFIED",
  CALIBRATED: "CALIBRATED",
  PROPAGATING: "PROPAGATING",
  SEQUENCE_COMPLETED: "SEQUENCE_COMPLETED",
  EVALUATED: "EVALUATED",
  PROPAGATION_ELIGIBLE: "PROPAGATION_ELIGIBLE",
  RECONSTITUTED: "RECONSTITUTED"
});

function createId(prefix) {
  if (globalThis.crypto?.randomUUID) {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }

  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36).slice(2, 10)}`;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function emptyEvaluation() {
  return Object.fromEntries(
    DIMENSIONS.map(dimension => [
      dimension,
      {
        status: "NOT_EVALUATED",
        evidenceReference: ""
      }
    ])
  );
}

function requireState(state) {
  if (!state || typeof state !== "object") {
    throw new Error("A valid CRIO state is required.");
  }
}

function requireNotRunning(state) {
  if (state.running) {
    throw new Error("Operation blocked while a sequence is running.");
  }
}

function invalidateEligibility(state, reason) {
  state.eligible = false;

  if (
    state.lifecycle === LIFECYCLE.PROPAGATION_ELIGIBLE ||
    state.lifecycle === LIFECYCLE.RECONSTITUTED
  ) {
    state.lifecycle = LIFECYCLE.EVALUATED;
  }

  appendEvent(state, "ELIGIBILITY_INVALIDATED", { reason });
}

export function createCRIOState() {
  return {
    stateId: createId("STATE"),
    selected: "A",
    lifecycle: LIFECYCLE.IDENTIFIED,
    phase: "BASELINE",
    sequenceNumber: 0,
    sequence: null,
    evaluation: emptyEvaluation(),
    eligible: false,
    disturbances: [],
    events: [],
    geometryHistory: [],
    reconstruction: null,
    running: false
  };
}

export function appendEvent(state, type, details = {}) {
  requireState(state);

  if (typeof type !== "string" || !type.trim()) {
    throw new Error("Event type is required.");
  }

  const event = {
    eventId: createId("EVT"),
    eventType: type,
    timestamp: new Date().toISOString(),
    sourceState: state.stateId,
    terminal: state.selected,
    sequenceNumber: state.sequenceNumber,
    details: clone(details)
  };

  state.events.unshift(event);
  return event;
}

export function selectTerminal(state, letter) {
  requireState(state);
  requireNotRunning(state);

  if (!TERMINALS.includes(letter)) {
    throw new Error(`Unknown terminal: ${letter}`);
  }

  if (state.selected !== letter) {
    state.selected = letter;
    invalidateEligibility(
      state,
      "Terminal selection changed."
    );
  }

  appendEvent(state, "TERMINAL_SELECTED", {
    terminal: letter
  });

  return letter;
}

export function startSequence(state, sequence) {
  requireState(state);
  requireNotRunning(state);

  if (
    !sequence ||
    !Array.isArray(sequence.order) ||
    !Array.isArray(sequence.edges) ||
    sequence.order.length === 0
  ) {
    throw new Error("Invalid terminal sequence.");
  }

  if (state.lifecycle === LIFECYCLE.PROPAGATING) {
    throw new Error("A propagation is already active.");
  }

  // Authorization must be established before propagation.
  if (!state.eligible || !isPropagationEligible(state)) {
    throw new Error(
      "Propagation denied: all four evaluation dimensions must PASS with evidence references."
    );
  }

  state.running = true;
  state.sequenceNumber += 1;
  state.sequence = clone(sequence);
  state.phase = "TRANSITION";
  state.lifecycle = LIFECYCLE.PROPAGATING;

  // Preserve the evaluation record. Completion will require
  // a fresh evaluation of the resulting geometry.

  appendEvent(state, "SEQUENCE_STARTED", {
    sequence: sequence.order,
    permittedCount: sequence.permittedCount ?? null,
    authorization: clone(state.evaluation)
  });

  return state.sequence;
}

export function completeSequence(state) {
  requireState(state);

  if (!state.running || !state.sequence) {
    throw new Error("No active sequence can be completed.");
  }

  state.running = false;
  state.phase = "POST_TRANSITION";
  state.lifecycle = LIFECYCLE.SEQUENCE_COMPLETED;

  // A completed transition does not automatically qualify
  // the resulting state for another propagation.
  state.eligible = false;

  const snapshot = {
    snapshotId: createId("GEOM"),
    stateId: state.stateId,
    sequenceNumber: state.sequenceNumber,
    terminal: state.selected,
    geometry: clone(state.sequence),
    disturbanceReferences: getOpenDisturbances(state)
      .map(item => item.reference),
    timestamp: new Date().toISOString()
  };

  state.geometryHistory.push(snapshot);

  appendEvent(state, "SEQUENCE_COMPLETED", {
    snapshotId: snapshot.snapshotId
  });

  return snapshot;
}

export function recordDisturbance(state, details = {}) {
  requireState(state);
  requireNotRunning(state);

  if (!details || typeof details !== "object") {
    throw new Error("Disturbance details must be an object.");
  }

  const source = String(details.source ?? "").trim();

  if (!source) {
    throw new Error("Disturbance source is required.");
  }

  const affectedNodes = details.affectedNodes ??
    state.sequence?.order ?? [];

  const affectedEdges = details.affectedEdges ??
    state.sequence?.edges ?? [];

  if (
    !Array.isArray(affectedNodes) ||
    !affectedNodes.every(Number.isInteger)
  ) {
    throw new Error(
      "Affected nodes must be an array of integer identifiers."
    );
  }

  if (!Array.isArray(affectedEdges)) {
    throw new Error("Affected edges must be an array.");
  }

  const magnitude = details.magnitude ?? null;

  if (
    magnitude !== null &&
    (
      typeof magnitude !== "number" ||
      !Number.isFinite(magnitude) ||
      magnitude < 0
    )
  ) {
    throw new Error(
      "Magnitude must be a non-negative finite number or null."
    );
  }

  const magnitudeStatus = details.magnitudeStatus ??
    (magnitude === null ? "UNMEASURED" : "MEASURED");

  if (!["MEASURED", "UNMEASURED"].includes(magnitudeStatus)) {
    throw new Error("Invalid magnitude status.");
  }

  if (magnitudeStatus === "MEASURED" && magnitude === null) {
    throw new Error("Measured magnitude requires a numeric value.");
  }

  const record = {
    reference: createId("RF"),
    source,
    timestamp: new Date().toISOString(),
    affectedNodes: [...affectedNodes],
    affectedEdges: clone(affectedEdges),
    magnitude,
    magnitudeStatus,
    attribution: String(details.attribution ?? "UNASSIGNED"),
    status: "UNRESOLVED",
    resolutionReference: null
  };

  state.disturbances.unshift(record);

  invalidateEligibility(
    state,
    "A new disturbance was recorded."
  );

  appendEvent(state, "DISTURBANCE_RECORDED", {
    reference: record.reference,
    magnitudeStatus,
    attribution: record.attribution
  });

  return record;
}

export function getOpenDisturbances(state) {
  requireState(state);

  return state.disturbances.filter(
    item => item.status !== "RESOLVED"
  );
}

export function setEvaluation(
  state,
  dimension,
  status,
  evidenceReference = ""
) {
  requireState(state);
  requireNotRunning(state);

  if (!DIMENSIONS.includes(dimension)) {
    throw new Error(`Unknown evaluation dimension: ${dimension}`);
  }

  if (!evaluationStatuses.includes(status)) {
    throw new Error(`Invalid evaluation status: ${status}`);
  }

  if (typeof evidenceReference !== "string") {
    throw new Error("Evidence reference must be a string.");
  }

  const reference = evidenceReference.trim();

  state.evaluation[dimension] = {
    status,
    evidenceReference: reference
  };

  state.eligible = false;

  if (state.lifecycle === LIFECYCLE.PROPAGATION_ELIGIBLE) {
    state.lifecycle = LIFECYCLE.EVALUATED;
  }

  appendEvent(state, "EVALUATION_DIMENSION_UPDATED", {
    dimension,
    status,
    hasEvidenceReference: Boolean(reference)
  });

  return state.evaluation[dimension];
}

export function isPropagationEligible(state) {
  requireState(state);

  return DIMENSIONS.every(dimension => {
    const item = state.evaluation[dimension];

    return (
      item &&
      item.status === "PASS" &&
      typeof item.evidenceReference === "string" &&
      item.evidenceReference.trim().length > 0
    );
  });
}

export function evaluateState(state) {
  requireState(state);
  requireNotRunning(state);

  // Initial qualification is permitted. It does not require
  // a previous geometry snapshot or propagation.
  state.eligible = isPropagationEligible(state);

  state.lifecycle = state.eligible
    ? LIFECYCLE.PROPAGATION_ELIGIBLE
    : LIFECYCLE.EVALUATED;

  appendEvent(state, "EVALUATION_COMPLETED", {
    eligible: state.eligible,
    dimensions: clone(state.evaluation),
    unresolvedDisturbances: getOpenDisturbances(state).length
  });

  return state.eligible;
}

export function createReconstruction(state) {
  requireState(state);
  requireNotRunning(state);

  if (!state.eligible || !isPropagationEligible(state)) {
    throw new Error(
      "Reconstruction blocked: propagation eligibility not established."
    );
  }

  if (!state.geometryHistory.length) {
    throw new Error(
      "Reconstruction blocked: no completed geometry snapshot."
    );
  }

  const previous = state.geometryHistory[
    state.geometryHistory.length - 1
  ];

  const reconstruction = {
    stateId: createId("RECON"),
    parentStateId: state.stateId,
    parentSnapshotId: previous.snapshotId,
    createdAt: new Date().toISOString(),
    geometry: clone(previous.geometry),
    evaluation: clone(state.evaluation),
    disturbanceReferences: getOpenDisturbances(state)
      .map(item => item.reference),
    lifecycle: LIFECYCLE.RECONSTITUTED
  };

  state.reconstruction = reconstruction;
  state.lifecycle = LIFECYCLE.RECONSTITUTED;

  appendEvent(state, "RECONSTRUCTION_CREATED", {
    reconstructionId: reconstruction.stateId,
    parentStateId: reconstruction.parentStateId,
    parentSnapshotId: reconstruction.parentSnapshotId
  });

  return reconstruction;
}

export function resetSequence(state) {
  requireState(state);
  requireNotRunning(state);

  state.phase = "BASELINE";
  state.lifecycle = LIFECYCLE.IDENTIFIED;
  state.sequence = null;
  state.eligible = false;
  state.evaluation = emptyEvaluation();

  // Historical events, snapshots, disturbances, and
  // reconstruction records are retained in memory.

  appendEvent(state, "SEQUENCE_RESET", {
    note: "Runtime reset. Historical records retained in memory."
  });
}
