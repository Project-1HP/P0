
/**
 * COMMUNITY MODERNIZATION GRID
 * CRIO — Continuous Radiant Integrity Oversight
 *
 * Orchestration & Propagation Engine
 * Version: 0.5.0
 *
 * Responsibilities:
 * - Terminal activation
 * - Recurring honeycomb propagation
 * - Geometric sequence orchestration
 * - Dynamic control-dock assembly
 * - HI / ME / LO coordination
 * - Visual oversight signaling
 * - Disturbance persistence
 * - Diagnostic separation
 * - Temporal state management
 * - Runtime event propagation
 */

import {
  createTerminalSequence,
  validateGeometryIntegrity,
  NODE_LAYOUT,
  EDGES
} from "./geometry.js";

import {
  terminalOrder,
  TERMINAL_REGISTRY
} from "./determinants.js";

import {
  generateIntegrityReport,
  evaluateAllDomains,
  INTEGRITY_STATES
} from "./integrity.js";

import {
  getAllDocuments,
  getDiscrepancies,
  getFaults,
  getEventLedger
} from "./state.js";

export const CRIO_VERSION = "0.5.0";

export const CRIO_ENGINE_ID = "CMG-CRIO-ORCHESTRATOR-001";

/**
 * 00 — INITIALIZATION
 */

export const CRIO_CONFIG = Object.freeze({
  identifier: CRIO_ENGINE_ID,
  version: CRIO_VERSION,

  initializationRequired: true,

  propagation: {
    recurring: true,
    preserveSequence: true,
    deterministicTraversal: true,
    preserveUnresolvedDisturbances: true
  },

  visualization: {
    terminalGlow: true,
    honeycombPropagation: true,
    nexusRipple: true,
    controlDockAssembly: true,
    redForkDisturbance: true,
    perimeterEnvelope: true
  },

  diagnostic: {
    automaticVerification: false,
    visualActivityIsEvidence: false,
    preserveDiagnosticSeparation: true
  },

  timing: {
    transitionDuration: 420,
    propagationInterval: 90,
    rippleDuration: 900,
    dockAssemblyDuration: 600
  }
});

/**
 * 01 — VISUAL STATE REGISTRY
 */

export const CRIO_VISUAL_STATES = Object.freeze({
  IDLE: "idle",
  INITIALIZING: "initializing",
  PROPAGATING: "propagating",
  ASSEMBLING: "assembling",
  OVERSIGHT: "oversight",
  DEGRADED: "degraded",
  DISTURBED: "disturbed",
  SUSPENDED: "suspended"
});

/**
 * 02 — TEMPORAL COLOR REGISTRY
 *
 * These colors represent visual temporal states.
 * They are not diagnostic conclusions.
 */

export const TEMPORAL_COLORS = Object.freeze({
  GREEN: {
    id: "GREEN",
    hex: "#7FA58A",
    designation: "Continuity",
    meaning: "Qualified operational continuity"
  },

  CYAN: {
    id: "CYAN",
    hex: "#63BFC2",
    designation: "Transition",
    meaning: "Active temporal transition"
  },

  TEAL: {
    id: "TEAL",
    hex: "#398F91",
    designation: "Correspondence",
    meaning: "Cross-layer correspondence activity"
  },

  BLUE: {
    id: "BLUE",
    hex: "#557EA6",
    designation: "Calibration",
    meaning: "Calibration or measurement activity"
  },

  GOLD: {
    id: "GOLD",
    hex: "#A88A4C",
    designation: "Terminal utilization",
    meaning: "Terminal activation"
  },

  RED: {
    id: "RED",
    hex: "#B94A43",
    designation: "Disturbance",
    meaning: "Detected disturbance requiring attention"
  },

  IVORY: {
    id: "IVORY",
    hex: "#E7E3D8",
    designation: "Oversight surface",
    meaning: "Neutral structural presentation"
  },

  OBSIDIAN: {
    id: "OBSIDIAN",
    hex: "#090B0D",
    designation: "Perimeter",
    meaning: "Structural envelope"
  }
});

/**
 * 03 — TERMINAL REGISTRY
 */

const TERMINAL_VISUALS = Object.freeze({
  A: {
    color: "GOLD",
    layer: "HI",
    phase: "initialization"
  },

  E: {
    color: "GOLD",
    layer: "ME",
    phase: "evaluation"
  },

  I: {
    color: "GOLD",
    layer: "ME",
    phase: "interpretation"
  },

  O: {
    color: "GOLD",
    layer: "LO",
    phase: "organization"
  },

  U: {
    color: "GOLD",
    layer: "LO",
    phase: "utilization"
  }
});

/**
 * 04 — RUNTIME REGISTRY
 */

let initialized = false;

let visualState = CRIO_VISUAL_STATES.IDLE;

let activeTerminal = null;

let activeSequence = null;

let propagationIndex = 0;

let propagationCycle = 0;

let propagationTimer = null;

let suspended = false;

let operationCounter = 0;

const subscribers = new Set();

const terminalHistory = [];

const disturbanceRegistry = new Map();

const activeNodes = new Set();

const nexusRipples = [];

const dockState = {
  assembled: false,
  assembling: false,
  sequence: [],
  completedAt: null
};

/**
 * 05 — EVENT SYSTEM
 */

function emit(type, payload = {}) {
  const event = Object.freeze({
    engine: CRIO_ENGINE_ID,
    type,
    timestamp: new Date().toISOString(),
    visualState,
    activeTerminal,
    cycle: propagationCycle,
    payload
  });

  for (const subscriber of subscribers) {
    try {
      subscriber(event);
    } catch (error) {
      console.error(
        "CRIO subscriber failure:",
        error
      );
    }
  }

  return event;
}

export function subscribe(callback) {
  if (typeof callback !== "function") {
    throw new TypeError(
      "CRIO subscriber must be a function."
    );
  }

  subscribers.add(callback);

  return () => subscribers.delete(callback);
}

/**
 * 06 — INITIALIZATION
 */

export function initializeCRIO() {
  if (initialized) {
    return getCRIOSnapshot();
  }

  visualState = CRIO_VISUAL_STATES.INITIALIZING;

  const geometry = validateGeometryIntegrity();

  if (!geometry.valid) {
    visualState = CRIO_VISUAL_STATES.DEGRADED;

    emit("INITIALIZATION_REJECTED", {
      errors: geometry.errors
    });

    return {
      initialized: false,
      errors: geometry.errors
    };
  }

  initialized = true;

  visualState = CRIO_VISUAL_STATES.IDLE;

  emit("CRIO_INITIALIZED", {
    version: CRIO_VERSION,
    terminalOrder: [...terminalOrder],
    nodeCount: NODE_LAYOUT.length,
    edgeCount: EDGES.length
  });

  return getCRIOSnapshot();
}

/**
 * 07 — TERMINAL VALIDATION
 */

export function validateCRIOOperation(terminal) {
  const normalized = String(terminal).toUpperCase();

  if (!initialized) {
    return {
      valid: false,
      reason: "CRIO has not been initialized."
    };
  }

  if (suspended) {
    return {
      valid: false,
      reason: "CRIO is suspended."
    };
  }

  if (!TERMINAL_REGISTRY[normalized]) {
    return {
      valid: false,
      reason: `Unknown terminal: ${normalized}`
    };
  }

  return {
    valid: true,
    terminal: normalized,
    definition: TERMINAL_REGISTRY[normalized],
    visual: TERMINAL_VISUALS[normalized]
  };
}

/**
 * 08 — TERMINAL ACTIVATION
 *
 * Every utilization receives an independent
 * operation identifier.
 */

export function activateTerminal(terminal) {
  const validation = validateCRIOOperation(terminal);

  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  stopPropagation();

  const normalized = validation.terminal;

  const sequence = createTerminalSequence(normalized);

  operationCounter += 1;

  activeTerminal = normalized;

  activeSequence = sequence;

  propagationIndex = 0;

  propagationCycle = 0;

  activeNodes.clear();

  nexusRipples.length = 0;

  dockState.assembled = false;
  dockState.assembling = false;
  dockState.sequence = [];
  dockState.completedAt = null;

  visualState = CRIO_VISUAL_STATES.PROPAGATING;

  const operation = {
    operationId: `CRIO-OP-${String(operationCounter).padStart(8, "0")}`,

    terminal: normalized,

    designation:
      TERMINAL_REGISTRY[normalized].designation,

    sequenceId: sequence.sequenceId,

    sequence: [...sequence.traversal],

    startedAt: new Date().toISOString(),

    status: "active"
  };

  terminalHistory.push(operation);

  emit("TERMINAL_ACTIVATED", {
    operation,
    color: TEMPORAL_COLORS.GOLD
  });

  emit("PROPAGATION_STARTED", {
    sequenceId: sequence.sequenceId,
    sequence: sequence.traversal
  });

  return operation;
}

/**
 * 09 — HONEYCOMB PROPAGATION
 *
 * The renderer receives geometric state changes.
 * This module does not assume that visual rendering
 * constitutes diagnostic verification.
 */

export function propagateNext() {
  if (!activeSequence || suspended) {
    return null;
  }

  const sequence = activeSequence.traversal;

  if (propagationIndex >= sequence.length) {
    completePropagationCycle();
    return null;
  }

  const nodeId = sequence[propagationIndex];

  propagationIndex += 1;

  activeNodes.add(nodeId);

  const node = NODE_LAYOUT.find(
    item => item.id === nodeId
  );

  const event = emit("HONEYCOMB_NODE_ACTIVATED", {
    nodeId,
    node,
    index: propagationIndex - 1,
    total: sequence.length,
    completionRatio:
      propagationIndex / sequence.length,
    color: TEMPORAL_COLORS.CYAN
  });

  return event;
}

/**
 * 10 — RECURRING PROPAGATION
 */

function completePropagationCycle() {
  propagationCycle += 1;

  propagationIndex = 0;

  emit("PROPAGATION_CYCLE_COMPLETED", {
    cycle: propagationCycle,
    nodes: [...activeNodes]
  });

  assembleControlDock();
}

export function startPropagation({
  interval = CRIO_CONFIG.timing.propagationInterval,
  recurring = CRIO_CONFIG.propagation.recurring
} = {}) {
  if (!activeSequence) {
    throw new Error(
      "No active terminal sequence."
    );
  }

  if (suspended) {
    throw new Error("CRIO is suspended.");
  }

  stopPropagation();

  if (!Number.isFinite(interval) || interval < 16) {
    throw new RangeError(
      "Propagation interval must be at least 16ms."
    );
  }

  let running = true;

  function tick() {
    if (!running || suspended) return;

    const completed = propagationIndex >=
      activeSequence.traversal.length;

    if (completed && !recurring) {
      running = false;

      completePropagationCycle();

      stopPropagation();

      return;
    }

    if (completed) {
      completePropagationCycle();
    }

    propagateNext();

    propagationTimer = setTimeout(tick, interval);
  }

  propagationTimer = setTimeout(tick, interval);

  emit("PROPAGATION_RUNNING", {
    interval,
    recurring
  });

  return {
    stop: () => {
      running = false;
      stopPropagation();
    }
  };
}

export function stopPropagation() {
  if (propagationTimer !== null) {
    clearTimeout(propagationTimer);
    propagationTimer = null;
  }

  emit("PROPAGATION_STOPPED", {
    active: activeTerminal
  });
}

/**
 * 11 — NEXUS RIPPLE
 *
 * Ripple intensity describes visual propagation.
 * It does not represent measured disturbance magnitude.
 */

export function createNexusRipple({
  originNode,
  intensity = 0.35,
  duration = CRIO_CONFIG.timing.rippleDuration
} = {}) {
  const node = NODE_LAYOUT.find(
    item => item.id === originNode
  );

  if (!node) {
    throw new Error(
      `Unknown Nexus origin: ${originNode}`
    );
  }

  if (
    !Number.isFinite(intensity) ||
    intensity < 0 ||
    intensity > 1
  ) {
    throw new RangeError(
      "Ripple intensity must be between 0 and 1."
    );
  }

  const ripple = {
    id: `NEXUS-${operationCounter}-${nexusRipples.length + 1}`,

    originNode,

    center: {
      x: node.x,
      y: node.y
    },

    intensity,

    duration,

    createdAt: Date.now(),

    visualOnly: true
  };

  nexusRipples.push(ripple);

  emit("NEXUS_RIPPLE_CREATED", {
    ripple
  });

  return ripple;
}

export function getActiveRipples() {
  const now = Date.now();

  return nexusRipples.filter(
    ripple => now - ripple.createdAt < ripple.duration
  );
}

/**
 * 12 — CONTROL DOCK ASSEMBLY
 *
 * The control dock is assembled from recurring
 * honeycomb propagation events.
 */

export function assembleControlDock() {
  if (dockState.assembling || dockState.assembled) {
    return dockState;
  }

  dockState.assembling = true;

  visualState = CRIO_VISUAL_STATES.ASSEMBLING;

  const orderedNodes = [...activeNodes];

  const dockSequence = [
    ...orderedNodes
  ];

  dockState.sequence = dockSequence;

  emit("CONTROL_DOCK_ASSEMBLY_STARTED", {
    nodes: dockSequence,
    duration: CRIO_CONFIG.timing.dockAssemblyDuration
  });

  dockState.assembling = false;

  dockState.assembled = true;

  dockState.completedAt = new Date().toISOString();

  visualState = CRIO_VISUAL_STATES.OVERSIGHT;

  emit("CONTROL_DOCK_ASSEMBLED", {
    nodes: [...dockState.sequence],
    assembled: true
  });

  return getDockSnapshot();
}

export function getDockSnapshot() {
  return {
    assembled: dockState.assembled,
    assembling: dockState.assembling,
    nodes: [...dockState.sequence],
    completedAt: dockState.completedAt
  };
}

/**
 * 13 — DISTURBANCE REGISTRY
 *
 * A disturbance remains visible until an explicit
 * resolution event is recorded.
 */

export function registerDisturbance({
  source,
  description,
  measuredMagnitude = null,
  measurementReference = null,
  severity = "unclassified",
  affectedNodes = []
} = {}) {
  if (!source || !description) {
    throw new Error(
      "Disturbance requires a source and description."
    );
  }

  if (
    measuredMagnitude !== null &&
    (
      !Number.isFinite(measuredMagnitude) ||
      measuredMagnitude < 0
    )
  ) {
    throw new RangeError(
      "Measured magnitude must be non-negative."
    );
  }

  if (
    measuredMagnitude !== null &&
    !measurementReference
  ) {
    throw new Error(
      "Measured magnitude requires a measurement reference."
    );
  }

  const id =
    `DIST-${Date.now()}-${disturbanceRegistry.size + 1}`;

  const disturbance = Object.freeze({
    id,

    source,

    description,

    measuredMagnitude,

    measurementReference,

    severity,

    affectedNodes: [...affectedNodes],

    status: "unresolved",

    createdAt: new Date().toISOString(),

    resolvedAt: null
  });

  disturbanceRegistry.set(id, disturbance);

  visualState = CRIO_VISUAL_STATES.DISTURBED;

  emit("DISTURBANCE_REGISTERED", {
    disturbance,
    visualSignal: TEMPORAL_COLORS.RED
  });

  return disturbance;
}

/**
 * 14 — DISTURBANCE RESOLUTION
 */

export function resolveDisturbance(
  disturbanceId,
  justification,
  evidenceReference
) {
  const current = disturbanceRegistry.get(disturbanceId);

  if (!current) {
    throw new Error(
      `Unknown disturbance: ${disturbanceId}`
    );
  }

  if (current.status === "resolved") {
    throw new Error(
      "Disturbance is already resolved."
    );
  }

  if (!justification || !evidenceReference) {
    throw new Error(
      "Resolution requires justification and evidence reference."
    );
  }

  const updated = Object.freeze({
    ...current,

    status: "resolved",

    justification,

    evidenceReference,

    resolvedAt: new Date().toISOString()
  });

  disturbanceRegistry.set(disturbanceId, updated);

  emit("DISTURBANCE_RESOLVED", {
    disturbance: updated
  });

  updateVisualState();

  return updated;
}

export function getDisturbances({
  includeResolved = true
} = {}) {
  const all = [...disturbanceRegistry.values()];

  return includeResolved
    ? all
    : all.filter(
        item => item.status !== "resolved"
      );
}

/**
 * 15 — OVERSIGHT ACTIVITY
 *
 * Visual activity and diagnostic evidence
 * are maintained as separate data structures.
 */

export function recordOversightActivity({
  activity,
  layer,
  reference = null
} = {}) {
  if (!activity) {
    throw new Error(
      "Oversight activity requires a designation."
    );
  }

  if (layer && !["HI", "ME", "LO"].includes(layer)) {
    throw new Error(
      `Invalid oversight layer: ${layer}`
    );
  }

  const record = Object.freeze({
    id: `OVS-${Date.now()}-${operationCounter}`,

    activity,

    layer,

    reference,

    timestamp: new Date().toISOString(),

    activityType: "visual-operational",

    diagnosticEvidence: false
  });

  emit("OVERSIGHT_ACTIVITY_RECORDED", {
    record
  });

  return record;
}

/**
 * 16 — DIAGNOSTIC EVALUATION
 *
 * This operation invokes actual integrity checks.
 * It does not treat visual signals as evidence.
 */

export function runDiagnosticEvaluation() {
  const report = generateIntegrityReport();

  const evaluation = Object.freeze({
    id: `DIAG-${Date.now()}`,

    reportId: report.reportId,

    status: report.status,

    accepted: report.accepted,

    summary: report.summary,

    errors: [...report.errors],

    warnings: [...report.warnings],

    evaluatedAt: new Date().toISOString(),

    source: "integrity-engine"
  });

  emit("DIAGNOSTIC_EVALUATION_COMPLETED", {
    evaluation
  });

  return evaluation;
}

/**
 * 17 — HI / ME / LO COORDINATION
 */

export function getLayerSnapshot() {
  return {
    HI: {
      axis: "Z",
      role: "Helm",
      active: activeTerminal === "A" ||
        activeTerminal === "E"
    },

    ME: {
      axis: "Y",
      role: "Vessel",
      active: activeTerminal === "E" ||
        activeTerminal === "I"
    },

    LO: {
      axis: "X",
      role: "Anchor",
      active: activeTerminal === "O" ||
        activeTerminal === "U"
    }
  };
}

/**
 * 18 — TEMPORAL STATE
 */

function updateVisualState() {
  const unresolved = getDisturbances({
    includeResolved: false
  });

  const activeFaults = getFaults()
    .filter(fault => fault.status === "active");

  if (suspended) {
    visualState = CRIO_VISUAL_STATES.SUSPENDED;
  } else if (unresolved.length) {
    visualState = CRIO_VISUAL_STATES.DISTURBED;
  } else if (activeFaults.length) {
    visualState = CRIO_VISUAL_STATES.DEGRADED;
  } else if (dockState.assembled) {
    visualState = CRIO_VISUAL_STATES.OVERSIGHT;
  } else {
    visualState = CRIO_VISUAL_STATES.IDLE;
  }

  return visualState;
}

/**
 * 19 — SUSPEND AND RESUME
 */

export function suspendCRIO() {
  suspended = true;

  stopPropagation();

  visualState = CRIO_VISUAL_STATES.SUSPENDED;

  emit("CRIO_SUSPENDED");

  return getCRIOSnapshot();
}

export function resumeCRIO() {
  if (!initialized) {
    throw new Error(
      "Cannot resume an uninitialized engine."
    );
  }

  suspended = false;

  updateVisualState();

  emit("CRIO_RESUMED");

  return getCRIOSnapshot();
}

/**
 * 20 — TERMINAL HISTORY
 */

export function getTerminalHistory() {
  return terminalHistory.map(operation => ({
    ...operation,
    sequence: [...operation.sequence]
  }));
}

/**
 * 21 — FULL RUNTIME SNAPSHOT
 */

export function getCRIOSnapshot() {
  return {
    engine: CRIO_ENGINE_ID,

    version: CRIO_VERSION,

    initialized,

    suspended,

    visualState,

    activeTerminal,

    activeSequence: activeSequence
      ? {
          ...activeSequence,
          traversal: [...activeSequence.traversal]
        }
      : null,

    propagation: {
      index: propagationIndex,
      cycle: propagationCycle,
      active: propagationTimer !== null,
      activeNodes: [...activeNodes]
    },

    controlDock: getDockSnapshot(),

    layers: getLayerSnapshot(),

    temporalColors: TEMPORAL_COLORS,

    disturbances: getDisturbances(),

    ripples: getActiveRipples(),

    terminalHistory: getTerminalHistory()
  };
}

/**
 * 22 — RUNTIME VALIDATION
 */

export function validateCRIO() {
  const errors = [];
  const warnings = [];

  if (!initialized) {
    errors.push("CRIO initialization incomplete.");
  }

  if (
    activeTerminal &&
    !terminalOrder.includes(activeTerminal)
  ) {
    errors.push("Active terminal is not registered.");
  }

  for (const nodeId of activeNodes) {
    if (!NODE_LAYOUT.some(node => node.id === nodeId)) {
      errors.push(`Unknown active node: ${nodeId}`);
    }
  }

  const unresolved = getDisturbances({
    includeResolved: false
  });

  if (unresolved.length) {
    warnings.push(
      `${unresolved.length} unresolved disturbance(s) remain.`
    );
  }

  const faults = getFaults().filter(
    fault => fault.status === "active"
  );

  if (faults.length) {
    warnings.push(
      `${faults.length} active state-engine fault(s).`
    );
  }

  return {
    valid: errors.length === 0,

    engine: CRIO_ENGINE_ID,

    initialized,

    visualState,

    activeTerminal,

    unresolvedDisturbances: unresolved.length,

    activeFaults: faults.length,

    errors,

    warnings
  };
}

/**
 * 23 — ADMINISTRATIVE RESET
 *
 * Resetting visual orchestration does not erase
 * state-engine records or diagnostic history.
 */

export function resetCRIO({
  confirmation
} = {}) {
  if (confirmation !== CRIO_ENGINE_ID) {
    throw new Error(
      "Reset rejected: engine confirmation required."
    );
  }

  stopPropagation();

  activeTerminal = null;

  activeSequence = null;

  propagationIndex = 0;

  propagationCycle = 0;

  activeNodes.clear();

  nexusRipples.length = 0;

  dockState.assembled = false;
  dockState.assembling = false;
  dockState.sequence = [];
  dockState.completedAt = null;

  suspended = false;

  visualState = CRIO_VISUAL_STATES.IDLE;

  emit("CRIO_RESET");

  return getCRIOSnapshot();
}

/**
 * 24 — PUBLIC API
 */

export const CRIO = Object.freeze({
  id: CRIO_ENGINE_ID,

  version: CRIO_VERSION,

  initialize: initializeCRIO,

  activate: activateTerminal,

  propagate: propagateNext,

  start: startPropagation,

  stop: stopPropagation,

  ripple: createNexusRipple,

  assembleDock: assembleControlDock,

  registerDisturbance,

  resolveDisturbance,

  getDisturbances,

  recordOversightActivity,

  diagnose: runDiagnosticEvaluation,

  suspend: suspendCRIO,

  resume: resumeCRIO,

  subscribe,

  snapshot: getCRIOSnapshot,

  validate: validateCRIO,

  reset: resetCRIO
});

export default CRIO;
