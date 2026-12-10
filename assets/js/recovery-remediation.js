
/**
 * Community Modernization Grid
 * Recovery Remediation Registry
 *
 * File: assets/js/recovery-remediation.js
 *
 * Purpose:
 *   Track, prioritize, verify, and close recovery architecture
 *   findings identified by recovery-audit.js.
 *
 * Principles:
 *   - Findings remain distinct from remediation actions.
 *   - Implementation does not automatically mean resolution.
 *   - Closure requires verification evidence.
 *   - Failed verification reopens the finding.
 *   - No underlying engine is modified by this registry.
 */

export const RECOVERY_REMEDIATION_VERSION = "1.0.0";

export const RECOVERY_REMEDIATION_ID =
  "CMG-RECOVERY-REMEDIATION";

export const REMEDIATION_STATUS = Object.freeze({
  OPEN: "OPEN",
  TRIAGED: "TRIAGED",
  PLANNED: "PLANNED",
  IN_PROGRESS: "IN_PROGRESS",
  IMPLEMENTED: "IMPLEMENTED",
  VERIFYING: "VERIFYING",
  VERIFIED: "VERIFIED",
  CLOSED: "CLOSED",
  BLOCKED: "BLOCKED",
  REOPENED: "REOPENED",
  DEFERRED: "DEFERRED"
});

export const REMEDIATION_PRIORITY = Object.freeze({
  CRITICAL: "CRITICAL",
  HIGH: "HIGH",
  MODERATE: "MODERATE",
  LOW: "LOW"
});

export const REMEDIATION_CONFIG = Object.freeze({
  requireDescription: true,
  requireVerificationEvidence: true,
  requireClosureReference: true,
  allowClosureWithoutVerification: false,
  maximumHistory: 1000
});

const findings = new Map();
const actions = new Map();
const history = [];

let initialized = false;
let sequence = 0;

function clone(value) {
  if (typeof structuredClone === "function") {
    return structuredClone(value);
  }

  if (value === undefined) {
    return undefined;
  }

  return JSON.parse(JSON.stringify(value));
}

function timestamp() {
  return new Date().toISOString();
}

function createId(prefix = "REMEDIATION") {
  sequence += 1;

  return [
    prefix,
    Date.now().toString(36),
    sequence.toString(36)
  ].join("-");
}

function addHistory(record) {
  history.push({
    id: createId("REMEDIATION-HISTORY"),
    timestamp: timestamp(),
    ...clone(record)
  });

  while (history.length > REMEDIATION_CONFIG.maximumHistory) {
    history.shift();
  }
}

function validPriority(priority) {
  return Object.values(REMEDIATION_PRIORITY)
    .includes(priority);
}

function validStatus(status) {
  return Object.values(REMEDIATION_STATUS)
    .includes(status);
}

function getFinding(findingId) {
  return findings.get(findingId) || null;
}

/**
 * Register an audit finding.
 */
export function registerFinding(input = {}) {
  if (
    !input.id ||
    typeof input.id !== "string"
  ) {
    return {
      registered: false,
      errors: ["A stable finding ID is required."]
    };
  }

  if (
    !input.description ||
    typeof input.description !== "string"
  ) {
    return {
      registered: false,
      errors: ["A finding description is required."]
    };
  }

  if (findings.has(input.id)) {
    return {
      registered: false,
      errors: ["Finding ID already exists."]
    };
  }

  const finding = {
    id: input.id,
    title: input.title || input.id,
    description: input.description,
    area: input.area || "UNCLASSIFIED",
    priority: validPriority(input.priority)
      ? input.priority
      : REMEDIATION_PRIORITY.MODERATE,
    sourceAuditId: input.sourceAuditId || null,
    sourceReference: input.sourceReference || null,
    status: REMEDIATION_STATUS.OPEN,
    actionIds: [],
    verificationReferences: [],
    closureReference: null,
    registeredAt: timestamp(),
    updatedAt: timestamp(),
    closedAt: null
  };

  findings.set(finding.id, finding);

  addHistory({
    action: "FINDING_REGISTERED",
    findingId: finding.id,
    priority: finding.priority
  });

  return {
    registered: true,
    finding: clone(finding)
  };
}

/**
 * Import findings from a recovery audit report.
 *
 * Existing finding IDs are not overwritten.
 */
export function importAuditFindings(report) {
  if (!report || !Array.isArray(report.knownLimitations)) {
    return {
      imported: 0,
      skipped: 0,
      errors: ["A valid recovery audit report is required."]
    };
  }

  let imported = 0;
  let skipped = 0;

  const results = report.knownLimitations.map(item => {
    const priorityMap = {
      CRITICAL: REMEDIATION_PRIORITY.CRITICAL,
      HIGH: REMEDIATION_PRIORITY.HIGH,
      MODERATE: REMEDIATION_PRIORITY.MODERATE,
      LOW: REMEDIATION_PRIORITY.LOW,
      INFORMATIONAL: REMEDIATION_PRIORITY.LOW
    };

    const result = registerFinding({
      id: item.id,
      title: item.area || item.id,
      description: item.finding,
      area: item.area,
      priority: priorityMap[item.severity] ||
        REMEDIATION_PRIORITY.MODERATE,
      sourceAuditId: report.id,
      sourceReference: item.id
    });

    if (result.registered) {
      imported += 1;
    } else {
      skipped += 1;
    }

    return result;
  });

  addHistory({
    action: "AUDIT_FINDINGS_IMPORTED",
    auditId: report.id,
    imported,
    skipped
  });

  return {
    imported,
    skipped,
    results
  };
}

/**
 * Register a corrective action against a finding.
 */
export function createRemediationAction(input = {}) {
  const finding = getFinding(input.findingId);

  if (!finding) {
    return {
      created: false,
      errors: ["FINDING_NOT_FOUND"]
    };
  }

  if (
    !input.description ||
    typeof input.description !== "string"
  ) {
    return {
      created: false,
      errors: ["Action description is required."]
    };
  }

  const action = {
    id: input.id || createId("REMEDIATION-ACTION"),
    findingId: finding.id,
    title: input.title || "Corrective action",
    description: input.description,
    implementationReference:
      input.implementationReference || null,
    assignedTo: input.assignedTo || null,
    status: REMEDIATION_STATUS.PLANNED,
    dependencies: Array.isArray(input.dependencies)
      ? [...input.dependencies]
      : [],
    verificationCriteria: Array.isArray(
      input.verificationCriteria
    )
      ? clone(input.verificationCriteria)
      : [],
    evidence: [],
    createdAt: timestamp(),
    updatedAt: timestamp(),
    verifiedAt: null
  };

  if (actions.has(action.id)) {
    return {
      created: false,
      errors: ["Action ID already exists."]
    };
  }

  actions.set(action.id, action);
  finding.actionIds.push(action.id);

  if (
    finding.status === REMEDIATION_STATUS.OPEN ||
    finding.status === REMEDIATION_STATUS.TRIAGED
  ) {
    finding.status = REMEDIATION_STATUS.PLANNED;
    finding.updatedAt = timestamp();
  }

  addHistory({
    action: "REMEDIATION_ACTION_CREATED",
    findingId: finding.id,
    actionId: action.id
  });

  return {
    created: true,
    action: clone(action)
  };
}

/**
 * Update an action's implementation status.
 */
export function updateRemediationAction(
  actionId,
  update = {}
) {
  const action = actions.get(actionId);

  if (!action) {
    return {
      updated: false,
      reason: "ACTION_NOT_FOUND"
    };
  }

  const permitted = new Set([
    REMEDIATION_STATUS.PLANNED,
    REMEDIATION_STATUS.IN_PROGRESS,
    REMEDIATION_STATUS.IMPLEMENTED,
    REMEDIATION_STATUS.BLOCKED,
    REMEDIATION_STATUS.DEFERRED,
    REMEDIATION_STATUS.REOPENED
  ]);

  if (
    update.status &&
    !permitted.has(update.status)
  ) {
    return {
      updated: false,
      reason: "INVALID_ACTION_STATUS"
    };
  }

  if (update.status) {
    action.status = update.status;
  }

  if (update.description) {
    action.description = update.description;
  }

  if (update.assignedTo !== undefined) {
    action.assignedTo = update.assignedTo;
  }

  if (update.implementationReference !== undefined) {
    action.implementationReference =
      update.implementationReference;
  }

  action.updatedAt = timestamp();

  const finding = getFinding(action.findingId);

  if (finding) {
    finding.updatedAt = timestamp();

    if (action.status === REMEDIATION_STATUS.BLOCKED) {
      finding.status = REMEDIATION_STATUS.BLOCKED;
    } else if (
      action.status === REMEDIATION_STATUS.IN_PROGRESS
    ) {
      finding.status = REMEDIATION_STATUS.IN_PROGRESS;
    } else if (
      action.status === REMEDIATION_STATUS.IMPLEMENTED
    ) {
      const allImplemented = finding.actionIds.every(id => {
        const item = actions.get(id);

        return item && [
          REMEDIATION_STATUS.IMPLEMENTED,
          REMEDIATION_STATUS.VERIFYING,
          REMEDIATION_STATUS.VERIFIED
        ].includes(item.status);
      });

      if (allImplemented) {
        finding.status = REMEDIATION_STATUS.IMPLEMENTED;
      }
    }
  }

  addHistory({
    action: "REMEDIATION_ACTION_UPDATED",
    actionId,
    status: action.status
  });

  return {
    updated: true,
    action: clone(action)
  };
}

/**
 * Attach implementation or verification evidence.
 */
export function attachRemediationEvidence(
  actionId,
  evidence = {}
) {
  const action = actions.get(actionId);

  if (!action) {
    return {
      attached: false,
      reason: "ACTION_NOT_FOUND"
    };
  }

  if (
    !evidence.reference ||
    !evidence.description
  ) {
    return {
      attached: false,
      reason: "EVIDENCE_REFERENCE_AND_DESCRIPTION_REQUIRED"
    };
  }

  const record = {
    id: createId("REMEDIATION-EVIDENCE"),
    reference: evidence.reference,
    description: evidence.description,
    type: evidence.type || "IMPLEMENTATION",
    source: evidence.source || null,
    recordedAt: timestamp()
  };

  action.evidence.push(record);
  action.updatedAt = timestamp();

  const finding = getFinding(action.findingId);

  if (finding) {
    finding.updatedAt = timestamp();

    if (evidence.type === "VERIFICATION") {
      finding.verificationReferences.push(
        evidence.reference
      );
    }
  }

  addHistory({
    action: "REMEDIATION_EVIDENCE_ATTACHED",
    actionId,
    evidenceId: record.id,
    evidenceType: record.type
  });

  return {
    attached: true,
    evidence: clone(record)
  };
}

/**
 * Start formal verification.
 */
export function beginRemediationVerification(actionId) {
  const action = actions.get(actionId);

  if (!action) {
    return {
      started: false,
      reason: "ACTION_NOT_FOUND"
    };
  }

  if (action.status !== REMEDIATION_STATUS.IMPLEMENTED) {
    return {
      started: false,
      reason: "ACTION_NOT_IMPLEMENTED"
    };
  }

  action.status = REMEDIATION_STATUS.VERIFYING;
  action.updatedAt = timestamp();

  const finding = getFinding(action.findingId);

  if (finding) {
    finding.status = REMEDIATION_STATUS.VERIFYING;
    finding.updatedAt = timestamp();
  }

  addHistory({
    action: "REMEDIATION_VERIFICATION_STARTED",
    actionId
  });

  return {
    started: true,
    action: clone(action)
  };
}

/**
 * Record verification outcome.
 *
 * A passing verification requires explicit evidence.
 */
export function recordRemediationVerification(
  actionId,
  result = {}
) {
  const action = actions.get(actionId);

  if (!action) {
    return {
      recorded: false,
      reason: "ACTION_NOT_FOUND"
    };
  }

  if (action.status !== REMEDIATION_STATUS.VERIFYING) {
    return {
      recorded: false,
      reason: "ACTION_NOT_IN_VERIFYING_STATE"
    };
  }

  const passed = result.passed === true;

  if (
    passed &&
    REMEDIATION_CONFIG.requireVerificationEvidence &&
    (
      !result.reference ||
      !result.description
    )
  ) {
    return {
      recorded: false,
      reason: "VERIFICATION_EVIDENCE_REQUIRED"
    };
  }

  const verification = {
    id: createId("REMEDIATION-VERIFICATION"),
    passed,
    reference: result.reference || null,
    description: result.description || null,
    verifier: result.verifier || null,
    recordedAt: timestamp()
  };

  action.evidence.push({
    ...verification,
    type: "VERIFICATION"
  });

  action.status = passed
    ? REMEDIATION_STATUS.VERIFIED
    : REMEDIATION_STATUS.REOPENED;

  action.verifiedAt = passed ? timestamp() : null;
  action.updatedAt = timestamp();

  const finding = getFinding(action.findingId);

  if (finding) {
    if (result.reference) {
      finding.verificationReferences.push(result.reference);
    }

    finding.status = passed
      ? REMEDIATION_STATUS.VERIFIED
      : REMEDIATION_STATUS.REOPENED;

    finding.updatedAt = timestamp();
  }

  addHistory({
    action: "REMEDIATION_VERIFICATION_RECORDED",
    actionId,
    findingId: action.findingId,
    passed
  });

  return {
    recorded: true,
    verification: clone(verification),
    actionStatus: action.status
  };
}

/**
 * Close a finding only after all corrective actions are verified.
 */
export function closeFinding(
  findingId,
  closure = {}
) {
  const finding = getFinding(findingId);

  if (!finding) {
    return {
      closed: false,
      reason: "FINDING_NOT_FOUND"
    };
  }

  if (
    finding.actionIds.length === 0 &&
    !REMEDIATION_CONFIG.allowClosureWithoutVerification
  ) {
    return {
      closed: false,
      reason: "NO_VERIFIED_REMEDIATION_ACTIONS"
    };
  }

  const linkedActions = finding.actionIds
    .map(id => actions.get(id))
    .filter(Boolean);

  const unverified = linkedActions.filter(action =>
    action.status !== REMEDIATION_STATUS.VERIFIED
  );

  if (unverified.length > 0) {
    return {
      closed: false,
      reason: "REMEDIATION_ACTIONS_NOT_ALL_VERIFIED",
      unverifiedActionIds: unverified.map(item => item.id)
    };
  }

  if (
    REMEDIATION_CONFIG.requireClosureReference &&
    (
      !closure.reference ||
      !closure.description
    )
  ) {
    return {
      closed: false,
      reason: "CLOSURE_REFERENCE_AND_DESCRIPTION_REQUIRED"
    };
  }

  finding.status = REMEDIATION_STATUS.CLOSED;
  finding.closureReference = closure.reference || null;
  finding.closureDescription = closure.description || null;
  finding.closedAt = timestamp();
  finding.updatedAt = timestamp();

  addHistory({
    action: "FINDING_CLOSED",
    findingId,
    closureReference: closure.reference
  });

  return {
    closed: true,
    finding: clone(finding)
  };
}

/**
 * Reopen a previously closed finding.
 */
export function reopenFinding(findingId, reason) {
  const finding = getFinding(findingId);

  if (!finding) {
    return {
      reopened: false,
      reason: "FINDING_NOT_FOUND"
    };
  }

  if (!reason || typeof reason !== "string") {
    return {
      reopened: false,
      reason: "REOPENING_JUSTIFICATION_REQUIRED"
    };
  }

  finding.status = REMEDIATION_STATUS.REOPENED;
  finding.closedAt = null;
  finding.closureReference = null;
  finding.closureDescription = null;
  finding.updatedAt = timestamp();

  addHistory({
    action: "FINDING_REOPENED",
    findingId,
    reason
  });

  return {
    reopened: true,
    finding: clone(finding)
  };
}

export function getFindingRecord(findingId) {
  const finding = getFinding(findingId);

  if (!finding) {
    return {
      found: false,
      findingId
    };
  }

  return {
    found: true,
    finding: clone(finding),
    actions: finding.actionIds
      .map(id => actions.get(id))
      .filter(Boolean)
      .map(item => clone(item))
  };
}

export function listFindings(filters = {}) {
  return [...findings.values()]
    .filter(finding => {
      if (
        filters.status &&
        finding.status !== filters.status
      ) {
        return false;
      }

      if (
        filters.priority &&
        finding.priority !== filters.priority
      ) {
        return false;
      }

      if (
        filters.area &&
        finding.area !== filters.area
      ) {
        return false;
      }

      return true;
    })
    .map(finding => clone(finding));
}

export function listRemediationActions(filters = {}) {
  return [...actions.values()]
    .filter(action => {
      if (
        filters.findingId &&
        action.findingId !== filters.findingId
      ) {
        return false;
      }

      if (
        filters.status &&
        action.status !== filters.status
      ) {
        return false;
      }

      return true;
    })
    .map(action => clone(action));
}

/**
 * Produce a remediation status report.
 */
export function generateRemediationReport() {
  const findingRecords = [...findings.values()];
  const actionRecords = [...actions.values()];

  const findingSummary = {
    total: findingRecords.length,
    open: 0,
    inProgress: 0,
    verifying: 0,
    verified: 0,
    closed: 0,
    blocked: 0,
    deferred: 0,
    reopened: 0
  };

  const actionSummary = {
    total: actionRecords.length,
    planned: 0,
    inProgress: 0,
    implemented: 0,
    verifying: 0,
    verified: 0,
    blocked: 0,
    deferred: 0,
    reopened: 0
  };

  const findingStatusMap = {
    OPEN: "open",
    TRIAGED: "open",
    PLANNED: "open",
    IN_PROGRESS: "inProgress",
    IMPLEMENTED: "inProgress",
    VERIFYING: "verifying",
    VERIFIED: "verified",
    CLOSED: "closed",
    BLOCKED: "blocked",
    DEFERRED: "deferred",
    REOPENED: "reopened"
  };

  const actionStatusMap = {
    PLANNED: "planned",
    IN_PROGRESS: "inProgress",
    IMPLEMENTED: "implemented",
    VERIFYING: "verifying",
    VERIFIED: "verified",
    BLOCKED: "blocked",
    DEFERRED: "deferred",
    REOPENED: "reopened"
  };

  for (const finding of findingRecords) {
    const key = findingStatusMap[finding.status];

    if (key) {
      findingSummary[key] += 1;
    }
  }

  for (const action of actionRecords) {
    const key = actionStatusMap[action.status];

    if (key) {
      actionSummary[key] += 1;
    }
  }

  const unresolved = findingRecords.filter(finding =>
    finding.status !== REMEDIATION_STATUS.CLOSED
  );

  return {
    id: createId("REMEDIATION-REPORT"),
    version: RECOVERY_REMEDIATION_VERSION,
    generatedAt: timestamp(),
    findingSummary,
    actionSummary,
    unresolvedFindingIds: unresolved.map(item => item.id),
    unresolvedCriticalFindingIds: unresolved
      .filter(item =>
        item.priority === REMEDIATION_PRIORITY.CRITICAL
      )
      .map(item => item.id),
    closureRate: findingRecords.length === 0
      ? null
      : findingSummary.closed / findingRecords.length,
    readiness: unresolved.length === 0
      ? "NO_OPEN_FINDINGS"
      : "REMEDIATION_REQUIRED"
  };
}

export function getRemediationHistory(options = {}) {
  const limit = Number.isInteger(options.limit)
    ? Math.max(0, options.limit)
    : history.length;

  return clone(history.slice(-limit));
}

export function validateRemediationRegistry() {
  const errors = [];
  const warnings = [];

  for (const finding of findings.values()) {
    if (!validPriority(finding.priority)) {
      errors.push(
        `${finding.id}: invalid priority.`
      );
    }

    if (!validStatus(finding.status)) {
      errors.push(
        `${finding.id}: invalid status.`
      );
    }

    for (const actionId of finding.actionIds) {
      const action = actions.get(actionId);

      if (!action) {
        errors.push(
          `${finding.id}: missing action ${actionId}.`
        );
      }
    }

    if (
      finding.status === REMEDIATION_STATUS.CLOSED &&
      !finding.closureReference
    ) {
      errors.push(
        `${finding.id}: closed finding lacks closure reference.`
      );
    }
  }

  for (const action of actions.values()) {
    if (!findings.has(action.findingId)) {
      errors.push(
        `${action.id}: parent finding is missing.`
      );
    }

    if (
      action.status === REMEDIATION_STATUS.VERIFIED &&
      !action.evidence.some(item =>
        item.type === "VERIFICATION" &&
        item.reference
      )
    ) {
      errors.push(
        `${action.id}: verified action lacks verification evidence.`
      );
    }
  }

  if (findings.size === 0) {
    warnings.push("No remediation findings are registered.");
  }

  return {
    valid: errors.length === 0,
    status: errors.length
      ? "FAIL"
      : warnings.length
        ? "UNVERIFIED"
        : "PASS",
    errors,
    warnings,
    findingCount: findings.size,
    actionCount: actions.size,
    timestamp: timestamp()
