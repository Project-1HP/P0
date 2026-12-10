
/**
 * COMMUNITY MODERNIZATION GRID
 * CRIO — Continuous Radiant Integrity Oversight
 *
 * Determinants & Epistemic Classification Registry
 *
 * Version: 0.5.0
 *
 * Responsibilities:
 * - AEIOU terminal registration
 * - Nine-factor classification
 * - Epistemic qualification
 * - Evidence-state preservation
 * - Invariant registration
 * - Calibration requirements
 * - Deterministic classification
 */

export const REGISTRY_VERSION = "0.5.0";

export const REGISTRY_ID = "CMG-CRIO-DET-001";

/**
 * 00 — INITIALIZATION
 */

export const INITIALIZATION = Object.freeze({
  rootIdentifier: "CMG",
  subsystemIdentifier: "CRIO",
  registryIdentifier: REGISTRY_ID,
  schemaVersion: REGISTRY_VERSION,
  initializationRequired: true,
  invariantValidationRequired: true,
  metricValidationRequired: true,
  provenanceRequired: true
});

/**
 * AEIOU — Canonical terminal order.
 *
 * This export is consumed by geometry.js.
 */

export const terminalOrder = Object.freeze([
  "A",
  "E",
  "I",
  "O",
  "U"
]);

/**
 * Terminal functional definitions.
 */

export const TERMINAL_REGISTRY = Object.freeze({
  A: Object.freeze({
    identifier: "CRIO-TERM-A",
    designation: "Articulation",
    function: "Classification and qualification",
    axis: "HI",
    dimension: "Z",
    role: "Header"
  }),

  E: Object.freeze({
    identifier: "CRIO-TERM-E",
    designation: "Evaluation",
    function: "Measurement and calibration",
    axis: "ME",
    dimension: "Y",
    role: "Assessment"
  }),

  I: Object.freeze({
    identifier: "CRIO-TERM-I",
    designation: "Interpretation",
    function: "Semantic and relational interpretation",
    axis: "ME",
    dimension: "Y",
    role: "Interpretation"
  }),

  O: Object.freeze({
    identifier: "CRIO-TERM-O",
    designation: "Organization",
    function: "Aggregation and structural organization",
    axis: "LO",
    dimension: "X",
    role: "Body"
  }),

  U: Object.freeze({
    identifier: "CRIO-TERM-U",
    designation: "Utilization",
    function: "Operational application and continuity",
    axis: "LO",
    dimension: "X",
    role: "Execution"
  })
});

/**
 * 01–09 — EPISTEMIC CALIBRATION
 *
 * F classifications are numerical registry identifiers.
 * They do not indicate evidence quality by themselves.
 */

export const CLASSIFICATION_REGISTRY = Object.freeze([
  {
    id: "F01",
    number: 1,
    name: "Knowledge Classification",
    domain: "Epistemology",
    purpose: "Identify the nature and qualification of knowledge.",
    requirements: [
      "Identify knowledge category",
      "Preserve epistemic status",
      "Distinguish established knowledge from uncertainty"
    ]
  },

  {
    id: "F02",
    number: 2,
    name: "Management Science Disciplines",
    domain: "Management Science",
    purpose: "Identify operational and organizational disciplines.",
    requirements: [
      "Identify management domain",
      "Establish operational responsibility",
      "Define measurable objectives"
    ]
  },

  {
    id: "F03",
    number: 3,
    name: "Semantic Linguistics and Semiotics",
    domain: "Linguistics",
    purpose: "Preserve semantic, symbolic, and linguistic distinctions.",
    requirements: [
      "Identify terminology",
      "Preserve contextual meaning",
      "Distinguish symbol from referent"
    ]
  },

  {
    id: "F04",
    number: 4,
    name: "Documentary Provenance",
    domain: "Information Provenance",
    purpose: "Establish documentary origin and transformation history.",
    requirements: [
      "Identify source",
      "Record origin",
      "Preserve revision history",
      "Track transmission"
    ]
  },

  {
    id: "F05",
    number: 5,
    name: "Metrology",
    domain: "Measurement Science",
    purpose: "Establish measurement definitions and traceability.",
    requirements: [
      "Define measurement quantity",
      "Specify unit",
      "Identify measurement method",
      "Record uncertainty where applicable"
    ]
  },

  {
    id: "F06",
    number: 6,
    name: "Chronology and Chronometry",
    domain: "Temporal Measurement",
    purpose: "Preserve temporal order and measurement.",
    requirements: [
      "Record event time",
      "Identify time reference",
      "Preserve sequence",
      "Distinguish event time from recording time"
    ]
  },

  {
    id: "F07",
    number: 7,
    name: "Operational Independence",
    domain: "Systems Engineering",
    purpose: "Identify dependencies and independent operations.",
    requirements: [
      "Identify dependencies",
      "Define operational boundaries",
      "Preserve failure isolation",
      "Identify shared resources"
    ]
  },

  {
    id: "F08",
    number: 8,
    name: "Relational Systems Mathematics",
    domain: "Applied Mathematics",
    purpose: "Describe structural relationships and system behavior.",
    requirements: [
      "Define entities",
      "Identify relationships",
      "Validate mathematical constraints",
      "Preserve graph integrity"
    ]
  },

  {
    id: "F09",
    number: 9,
    name: "Continuity and Equilibrium",
    domain: "Systems Dynamics",
    purpose: "Evaluate continuity and alphanumeric momentum.",
    requirements: [
      "Identify state transitions",
      "Measure continuity",
      "Preserve historical states",
      "Evaluate equilibrium conditions"
    ]
  }
].map(item => Object.freeze({
  ...item,
  requirements: Object.freeze(item.requirements)
})));

/**
 * 10–19 — ARTICULACY IMPLEMENTATIONS
 */

export const ARTICULACY_REGISTRY = Object.freeze({
  range: "10-19",
  components: [
    "Semantic articulation",
    "Linguistic qualification",
    "Phonemic distinction",
    "Graphinic representation",
    "Documentary articulation",
    "Relational articulation",
    "Operational articulation",
    "Temporal articulation",
    "Structural articulation",
    "Interpretative articulation"
  ]
});

/**
 * 20–29 — METACOGNITION
 */

export const METACOGNITION_REGISTRY = Object.freeze({
  range: "20-29",
  components: [
    "Knowledge awareness",
    "Assumption identification",
    "Reasoning traceability",
    "Interpretation awareness",
    "Uncertainty recognition",
    "Contradiction recognition",
    "Bias examination",
    "Confidence calibration",
    "Revision awareness",
    "Reflective validation"
  ]
});

/**
 * 30–39 — PHONIME ARTICULACY PARSER VARIANCE
 */

export const PHONIME_REGISTRY = Object.freeze({
  range: "30-39",
  components: [
    "Phonemic segmentation",
    "Phonetic correspondence",
    "Sound differentiation",
    "Syllabic organization",
    "Pronunciation variance",
    "Transcription variance",
    "Parser correspondence",
    "Acoustic classification",
    "Linguistic reconstruction",
    "Phonemic validation"
  ]
});

/**
 * 40–49 — NEUROLINGUISTIC INTEGRITY CLASSIFICATIONS
 */

export const NEUROLINGUISTICS_REGISTRY = Object.freeze({
  range: "40-49",
  components: [
    "Language processing",
    "Semantic association",
    "Cognitive interpretation",
    "Contextual processing",
    "Language acquisition",
    "Cognitive representation",
    "Lexical retrieval",
    "Discourse processing",
    "Interpretative variance",
    "Neurolinguistic qualification"
  ]
});

/**
 * 50–59 — GRAPHINE ENCODER PARAMETERS
 */

export const GRAPHINE_REGISTRY = Object.freeze({
  range: "50-59",
  components: [
    "Graphine identification",
    "Character encoding",
    "Alphanumeric correspondence",
    "Symbolic representation",
    "Structural encoding",
    "Encoding validation",
    "Decoding validation",
    "Character normalization",
    "Representation integrity",
    "Encoder provenance"
  ]
});

/**
 * 60–69 — GRAFFITI INTERPRETATIONS
 */

export const GRAFFITI_REGISTRY = Object.freeze({
  range: "60-69",
  components: [
    "Visual inscription",
    "Mark identification",
    "Symbol recognition",
    "Spatial correspondence",
    "Stylistic distinction",
    "Contextual interpretation",
    "Authorship attribution",
    "Temporal attribution",
    "Documentary preservation",
    "Interpretation qualification"
  ]
});

/**
 * 70–79 — COLORIZATION CONTROL
 */

export const COLORIZATION_REGISTRY = Object.freeze({
  range: "70-79",
  components: [
    "Color identification",
    "Color-space definition",
    "Value differentiation",
    "Chromatic calibration",
    "Contrast qualification",
    "Visual hierarchy",
    "State colorization",
    "Color correspondence",
    "Rendering validation",
    "Color provenance"
  ]
});

/**
 * 80–89 — DEMOGRAPHIC PHASES
 */

export const DEMOGRAPHIC_REGISTRY = Object.freeze({
  range: "80-89",
  components: [
    "Population classification",
    "Demographic measurement",
    "Geographic distribution",
    "Temporal distribution",
    "Population relationships",
    "Representation integrity",
    "Sampling qualification",
    "Aggregation methodology",
    "Demographic uncertainty",
    "Demographic provenance"
  ]
});

/**
 * 90–99 — RELATIONSHIPS AND CATALOGUE CRITERIA
 */

export const RELATIONSHIP_REGISTRY = Object.freeze({
  range: "90-99",
  components: [
    "Entity identification",
    "Parent-child relationships",
    "Atomic object relationships",
    "Subunit relationships",
    "Discrete unit relationships",
    "Delta unit relationships",
    "Relational dependencies",
    "Catalogue classification",
    "Invariant correspondence",
    "Registry reconciliation"
  ]
});

/**
 * EPISTEMIC STATUS REGISTRY
 *
 * Classification and evidentiary qualification
 * remain separate operations.
 */

export const EPISTEMIC_STATES = Object.freeze({
  OBSERVATION: "observation",
  SOURCE_REPORTED: "source-reported",
  DOCUMENTED: "documented",
  MEASURED: "measured",
  CORROBORATED: "corroborated",
  VERIFIED: "verified",
  HYPOTHESIS: "hypothesis",
  INFERENCE: "inference",
  INTERPRETATION: "interpretation",
  UNRESOLVED: "unresolved",
  DISPUTED: "disputed",
  REJECTED: "rejected"
});

/**
 * State-transition constraints.
 *
 * No automatic promotion between states.
 */

export const EPISTEMIC_TRANSITIONS = Object.freeze({
  observation: Object.freeze([
    "documented",
    "hypothesis",
    "unresolved",
    "disputed"
  ]),

  "source-reported": Object.freeze([
    "documented",
    "unresolved",
    "disputed"
  ]),

  documented: Object.freeze([
    "corroborated",
    "interpretation",
    "unresolved",
    "disputed"
  ]),

  measured: Object.freeze([
    "corroborated",
    "interpretation",
    "unresolved",
    "disputed"
  ]),

  corroborated: Object.freeze([
    "verified",
    "interpretation",
    "disputed",
    "unresolved"
  ]),

  verified: Object.freeze([
    "disputed",
    "unresolved"
  ]),

  hypothesis: Object.freeze([
    "inference",
    "interpretation",
    "unresolved",
    "disputed"
  ]),

  inference: Object.freeze([
    "hypothesis",
    "interpretation",
    "unresolved",
    "disputed"
  ]),

  interpretation: Object.freeze([
    "hypothesis",
    "inference",
    "disputed",
    "unresolved"
  ]),

  unresolved: Object.freeze([
    "observation",
    "documented",
    "measured",
    "corroborated",
    "disputed"
  ]),

  disputed: Object.freeze([
    "unresolved",
    "documented",
    "corroborated"
  ]),

  rejected: Object.freeze([])
});

/**
 * INVARIANT REGISTRY
 *
 * These invariants constrain system behavior.
 */

export const INVARIANT_REGISTRY = Object.freeze([
  {
    id: "INV-001",
    name: "Source Preservation",
    rule: "Original source records must remain identifiable."
  },
  {
    id: "INV-002",
    name: "Evidence-State Preservation",
    rule: "Interpretation cannot silently replace evidentiary status."
  },
  {
    id: "INV-003",
    name: "Provenance Continuity",
    rule: "Transformations must retain origin references."
  },
  {
    id: "INV-004",
    name: "Temporal Traceability",
    rule: "Event time and recording time must remain distinguishable."
  },
  {
    id: "INV-005",
    name: "Metric Reproducibility",
    rule: "Measurements must retain definitions and units."
  },
  {
    id: "INV-006",
    name: "Relational Integrity",
    rule: "Entity relationships must preserve valid references."
  },
  {
    id: "INV-007",
    name: "Non-Destructive Transformation",
    rule: "Transformation must not silently destroy source information."
  },
  {
    id: "INV-008",
    name: "Uncertainty Visibility",
    rule: "Unresolved discrepancies must remain observable."
  },
  {
    id: "INV-009",
    name: "Operational Continuity",
    rule: "Failure of one component must not silently invalidate unrelated records."
  },
  {
    id: "INV-010",
    name: "Audit Reconstruction",
    rule: "Recorded operations must be reconstructable from retained records."
  }
].map(item => Object.freeze(item)));

/**
 * METRIC DEFINITIONS
 */

export const METRIC_REGISTRY = Object.freeze({
  provenanceCompleteness: {
    id: "MET-001",
    unit: "ratio",
    definition: "Records with complete provenance divided by records evaluated."
  },

  connectivityIntegrity: {
    id: "MET-002",
    unit: "ratio",
    definition: "Validated required connections divided by total required connections."
  },

  temporalCompleteness: {
    id: "MET-003",
    unit: "ratio",
    definition: "Records with qualified temporal references divided by records evaluated."
  },

  discrepancyCount: {
    id: "MET-004",
    unit: "count",
    definition: "Number of unresolved identified discrepancies."
  },

  reconstructionCompleteness: {
    id: "MET-005",
    unit: "ratio",
    definition: "Reconstructable operations divided by operations evaluated."
  }
});

/**
 * Validate a terminal identifier.
 */

export function validateTerminal(terminal) {
  const normalized = String(terminal).toUpperCase();

  return {
    valid: terminalOrder.includes(normalized),
    terminal: normalized,
    definition: TERMINAL_REGISTRY[normalized] || null
  };
}

/**
 * Retrieve an epistemic classification.
 */

export function getClassification(id) {
  const normalized = String(id).toUpperCase();

  return (
    CLASSIFICATION_REGISTRY.find(
      item => item.id === normalized
    ) || null
  );
}

/**
 * Retrieve a registered invariant.
 */

export function getInvariant(id) {
  return (
    INVARIANT_REGISTRY.find(
      item => item.id === id
    ) || null
  );
}

/**
 * Validate a proposed epistemic transition.
 */

export function validateEpistemicTransition(
  currentState,
  proposedState
) {
  const current = String(currentState).toLowerCase();
  const proposed = String(proposedState).toLowerCase();

  const validStates = Object.values(EPISTEMIC_STATES);

  if (
    !validStates.includes(current) ||
    !validStates.includes(proposed)
  ) {
    return {
      valid: false,
      reason: "Unknown epistemic state."
    };
  }

  if (current === proposed) {
    return {
      valid: true,
      reason: "No state change."
    };
  }

  const permitted =
    EPISTEMIC_TRANSITIONS[current] || [];

  return {
    valid: permitted.includes(proposed),
    reason: permitted.includes(proposed)
      ? "Transition permitted; supporting evidence still required."
      : "Transition not permitted by the current registry.",
    currentState: current,
    proposedState: proposed
  };
}

/**
 * Validate registry completeness.
 */

export function validateDeterminants() {
  const errors = [];

  if (terminalOrder.length !== 5) {
    errors.push("AEIOU registry must contain five terminals.");
  }

  if (CLASSIFICATION_REGISTRY.length !== 9) {
    errors.push("F01-F09 classification registry incomplete.");
  }

  for (let index = 0; index < 9; index++) {
    const expected = `F${String(index + 1).padStart(2, "0")}`;

    if (CLASSIFICATION_REGISTRY[index]?.id !== expected) {
      errors.push(
        `Classification registry mismatch: ${expected}`
      );
    }
  }

  for (const terminal of terminalOrder) {
    if (!TERMINAL_REGISTRY[terminal]) {
      errors.push(
        `Missing terminal definition: ${terminal}`
      );
    }
  }

  if (INVARIANT_REGISTRY.length < 1) {
    errors.push("Invariant registry is empty.");
  }

  if (Object.keys(METRIC_REGISTRY).length < 1) {
    errors.push("Metric registry is empty.");
  }

  return {
    valid: errors.length === 0,
    registryId: REGISTRY_ID,
    version: REGISTRY_VERSION,
    terminalCount: terminalOrder.length,
    classificationCount: CLASSIFICATION_REGISTRY.length,
    invariantCount: INVARIANT_REGISTRY.length,
    metricCount: Object.keys(METRIC_REGISTRY).length,
    errors
  };
}

/**
 * Registry export.
 */

export function getDeterminantsSnapshot() {
  return {
    registryId: REGISTRY_ID,
    version: REGISTRY_VERSION,
    initialization: INITIALIZATION,
    terminalOrder,
    terminals: TERMINAL_REGISTRY,
    classifications: CLASSIFICATION_REGISTRY,
    invariants: INVARIANT_REGISTRY,
    metrics: METRIC_REGISTRY,
    epistemicStates: EPISTEMIC_STATES,
    validation: validateDeterminants()
  };
}
