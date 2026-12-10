
/**
 * Community Modernization Grid
 * Recovery Schema
 *
 * Responsibilities:
 * - Define the versioned recovery archive contract.
 * - Validate archive envelopes and engine snapshot entries.
 * - Assess schema-version compatibility.
 * - Register explicit, version-to-version migrations.
 * - Build migration plans without mutating source archives.
 * - Execute migrations only after explicit authorization.
 *
 * Important:
 * - Engine payloads remain opaque unless a stable contract is declared.
 * - Schema validity does not establish source authenticity.
 * - Migration execution is not a transactional restore operation.
 * - No archive-supplied code is executed.
 */

export const RECOVERY_SCHEMA_VERSION = "1.0.0";
export const RECOVERY_SCHEMA_ID = "CMG-RECOVERY-SCHEMA";

export const RECOVERY_SCHEMA_CONFIG = Object.freeze({
  id: RECOVERY_SCHEMA_ID,
  version: RECOVERY_SCHEMA_VERSION,
  strictUnknownFields: false,
  requireArchiveId: false,
  requireCreatedAt: false,
  requireEngineVersion: false,
  requireSchemaVersion: false,
  allowOpaqueEnginePayloads: true,
  maximumMigrationSteps: 32,
  maximumHistoryEntries: 100,
  maximumArchiveDepth: 64,
  maximumArchiveNodes: 100000
});

export const ARCHIVE_SCHEMA = Object.freeze({
  id: "CMG-RECOVERY-ARCHIVE",
  version: RECOVERY_SCHEMA_VERSION,
  required: Object.freeze([
    "content"
  ]),
  optional: Object.freeze([
    "id",
    "name",
    "version",
    "schemaVersion",
    "createdAt",
    "metadata",
    "content"
  ]),
  contentRequired: Object.freeze([
    "engines"
  ]),
  engineEntryRequired: Object.freeze([
    "captured",
    "data"
  ]),
  engineEntryOptional: Object.freeze([
    "engine",
    "engineVersion",
    "schemaVersion",
    "capturedAt",
    "metadata",
    "integrity"
  ])
});

/**
 * Engine snapshot contracts.
 *
 * These contracts deliberately do not prescribe undocumented internal
 * fields. The payload is validated as an object and remains opaque until
 * an engine publishes a stable snapshot schema.
 */
export const ENGINE_SNAPSHOT_SCHEMAS = Object.freeze({
  state: Object.freeze({
    engine: "state",
    schemaVersion: "1.0.0",
    payloadType: "object",
    opaque: true,
    requiredPayloadFields: Object.freeze([])
  }),

  crio: Object.freeze({
    engine: "crio",
    schemaVersion: "1.0.0",
    payloadType: "object",
    opaque: true,
    requiredPayloadFields: Object.freeze([])
  }),

  diagnostics: Object.freeze({
    engine: "diagnostics",
    schemaVersion: "1.0.0",
    payloadType: "object",
    opaque: true,
    requiredPayloadFields: Object.freeze([])
  }),

  provenance: Object.freeze({
    engine: "provenance",
    schemaVersion: "1.0.0",
    payloadType: "object",
    opaque: true,
    requiredPayloadFields: Object.freeze([])
  }),

  ledger: Object.freeze({
    engine: "ledger",
    schemaVersion: "1.0.0",
    payloadType: "object",
    opaque: true,
    requiredPayloadFields: Object.freeze([])
  }),

  eventBridge: Object.freeze({
    engine: "eventBridge",
    schemaVersion: "1.0.0",
    payloadType: "object",
    opaque: true,
    requiredPayloadFields: Object.freeze([])
  })
});

export const MIGRATION_POLICIES = Object.freeze({
  EXPLICIT_ONLY: "explicit-only",
  NO_AUTOMATIC_DOWNGRADE: "no-automatic-downgrade",
  PRESERVE_SOURCE: "preserve-source",
  REJECT_UNKNOWN_SOURCE: "reject-unknown-source",
  REQUIRE_VERSION_PATH: "require-version-path"
});

export const MIGRATION_STATUS = Object.freeze({
  PLANNED: "planned",
  READY: "ready",
  BLOCKED: "blocked",
  EXECUTING: "executing",
  COMPLETED: "completed",
  FAILED: "failed",
  SKIPPED: "skipped"
});

export const SCHEMA_STATUS = Object.freeze({
  VALID: "valid",
  INVALID: "invalid",
  WARNING: "warning",
  UNKNOWN: "unknown"
});

const migrationRegistry = new Map();
const schemaHistory = [];
const migrationHistory = [];

let schemaSequence = 0;
let migrationSequence = 0;

/* -------------------------------------------------------------------------- */
/* General utilities                                                           */
/* -------------------------------------------------------------------------- */

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function isPlainObject(value) {
  if (!isObject(value)) return false;

  const prototype = Object.getPrototypeOf(value);

  return (
    prototype === Object.prototype ||
    prototype === null
  );
}

function nowISO() {
  return new Date().toISOString();
}

function createId(prefix) {
  schemaSequence += 1;

  return [
    prefix,
    Date.now().toString(36),
    schemaSequence.toString(36)
  ].join("-");
}

function addHistory(collection, entry) {
  collection.push({
    ...entry,
    recordedAt: nowISO()
  });

  const maximum = RECOVERY_SCHEMA_CONFIG.maximumHistoryEntries;

  while (collection.length > maximum) {
    collection.shift();
  }
}

function createReport(scope, subject) {
  return {
    id: createId("SCHEMA"),
    schema: RECOVERY_SCHEMA_ID,
    schemaVersion: RECOVERY_SCHEMA_VERSION,
    scope,
    subject: subject ?? null,
    status: SCHEMA_STATUS.VALID,
    valid: true,
    errors: [],
    warnings: [],
    checks: [],
    createdAt: nowISO()
  };
}

function addError(report, code, message, details = {}) {
  report.errors.push({
    code,
    message,
    details
  });

  report.valid = false;
  report.status = SCHEMA_STATUS.INVALID;
}

function addWarning(report, code, message, details = {}) {
  report.warnings.push({
    code,
    message,
    details
  });

  if (report.valid && report.status !== SCHEMA_STATUS.INVALID) {
    report.status = SCHEMA_STATUS.WARNING;
  }
}

function addCheck(report, code, passed, details = {}) {
  report.checks.push({
    code,
    passed: Boolean(passed),
    details
  });

  if (!passed) {
    addError(
      report,
      code,
      `Schema check failed: ${code}`,
      details
    );
  }
}

function cloneValue(value) {
  if (typeof structuredClone === "function") {
    return structuredClone(value);
  }

  return JSON.parse(JSON.stringify(value));
}

function isValidDate(value) {
  return (
    typeof value === "string" &&
    Number.isFinite(Date.parse(value))
  );
}

function parseVersion(version) {
  if (typeof version !== "string") {
    return null;
  }

  const match = version.trim().match(
    /^v?(\d+)\.(\d+)\.(\d+)(?:[-+]([0-9A-Za-z.-]+))?$/
  );

  if (!match) {
    return null;
  }

  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    suffix: match[4] ?? null,
    original: version
  };
}

function compareVersions(left, right) {
  const a = parseVersion(left);
  const b = parseVersion(right);

  if (!a || !b) {
    return null;
  }

  if (a.major !== b.major) {
    return a.major > b.major ? 1 : -1;
  }

  if (a.minor !== b.minor) {
    return a.minor > b.minor ? 1 : -1;
  }

  if (a.patch !== b.patch) {
    return a.patch > b.patch ? 1 : -1;
  }

  if (a.suffix === b.suffix) {
    return 0;
  }

  if (a.suffix === null) return 1;
  if (b.suffix === null) return -1;

  return a.suffix.localeCompare(b.suffix);
}

function getOwnKeys(value) {
  return isObject(value) ? Object.keys(value) : [];
}

function checkUnknownFields(
  report,
  value,
  allowedFields,
  scope,
  strict = RECOVERY_SCHEMA_CONFIG.strictUnknownFields
) {
  const allowed = new Set(allowedFields);

  for (const field of getOwnKeys(value)) {
    if (allowed.has(field)) continue;

    const details = {
      scope,
      field
    };

    if (strict) {
      addError(
        report,
        "UNKNOWN_FIELD",
        `Unknown field "${field}" in ${scope}.`,
        details
      );
    } else {
      addWarning(
        report,
        "UNKNOWN_FIELD",
        `Unrecognized field "${field}" in ${scope}; preserved without interpretation.`,
        details
      );
    }
  }
}

function inspectJsonShape(value, options = {}) {
  const maximumDepth =
    options.maximumDepth ??
    RECOVERY_SCHEMA_CONFIG.maximumArchiveDepth;

  const maximumNodes =
    options.maximumNodes ??
    RECOVERY_SCHEMA_CONFIG.maximumArchiveNodes;

  const report = createReport("json-shape", "archive");
  const seen = new WeakSet();

  let nodes = 0;

  function visit(current, depth, path) {
    nodes += 1;

    if (nodes > maximumNodes) {
      addError(
        report,
        "NODE_LIMIT_EXCEEDED",
        "Archive exceeds the permitted node count.",
        { maximumNodes, path }
      );
      return;
    }

    if (depth > maximumDepth) {
      addError(
        report,
        "DEPTH_LIMIT_EXCEEDED",
        "Archive exceeds the permitted nesting depth.",
        { maximumDepth, path }
      );
      return;
    }

    if (
      current === null ||
      typeof current === "string" ||
      typeof current === "boolean"
    ) {
      return;
    }

    if (typeof current === "number") {
      if (!Number.isFinite(current)) {
        addError(
          report,
          "NON_FINITE_NUMBER",
          "Archive contains a non-finite number.",
          { path }
        );
      }
      return;
    }

    if (typeof current !== "object") {
      addError(
        report,
        "UNSUPPORTED_VALUE",
        "Archive contains a value that is not JSON-compatible.",
        {
          path,
          type: typeof current
        }
      );
      return;
    }

    if (seen.has(current)) {
      addError(
        report,
        "CYCLIC_REFERENCE",
        "Archive contains a cyclic object reference.",
        { path }
      );
      return;
    }

    seen.add(current);

    if (!Array.isArray(current) && !isPlainObject(current)) {
      addError(
        report,
        "NON_PLAIN_OBJECT",
        "Archive contains a non-plain object.",
        { path }
      );
      seen.delete(current);
      return;
    }

    for (const key of Object.keys(current)) {
      visit(
        current[key],
        depth + 1,
        `${path}.${key}`
      );
    }

    seen.delete(current);
  }

  visit(value, 0, "$");

  return report;
}

/* -------------------------------------------------------------------------- */
/* Version compatibility                                                       */
/* -------------------------------------------------------------------------- */

export function compareSchemaCompatibility(
  sourceVersion,
  targetVersion = RECOVERY_SCHEMA_VERSION
) {
  const source = parseVersion(sourceVersion);
  const target = parseVersion(targetVersion);

  const result = {
    sourceVersion: sourceVersion ?? null,
    targetVersion,
    sourceParsed: Boolean(source),
    targetParsed: Boolean(target),
    comparable: Boolean(source && target),
    compatible: false,
    direction: "unknown",
    reason: null
  };

  if (!source || !target) {
    result.reason = "One or both schema versions are invalid.";
    return result;
  }

  const comparison = compareVersions(
    sourceVersion,
    targetVersion
  );

  if (comparison === 0) {
    result.compatible = true;
    result.direction = "same";
    result.reason = "Schema versions are identical.";
    return result;
  }

  if (source.major === target.major && comparison < 0) {
    result.compatible = true;
    result.direction = "upgrade";
    result.reason =
      "Same-major version difference; compatibility still requires schema validation.";
    return result;
  }

  if (source.major === target.major && comparison > 0) {
    result.direction = "downgrade";
    result.reason =
      "Source schema is newer than the requested target schema.";
    return result;
  }

  result.direction =
    comparison < 0 ? "major-upgrade" : "major-downgrade";

  result.reason =
    "Major schema versions differ; an explicit migration path is required.";

  return result;
}

/* -------------------------------------------------------------------------- */
/* Archive validation                                                          */
/* -------------------------------------------------------------------------- */

export function validateArchiveEnvelope(archive, options = {}) {
  const report = createReport(
    "archive-envelope",
    archive?.id ?? "unnamed-archive"
  );

  if (!isPlainObject(archive)) {
    addError(
      report,
      "ARCHIVE_NOT_OBJECT",
      "Recovery archive must be a plain object."
    );

    return report;
  }

  const allowedFields = [
    ...ARCHIVE_SCHEMA.required,
    ...ARCHIVE_SCHEMA.optional
  ];

  checkUnknownFields(
    report,
    archive,
    allowedFields,
    "archive",
    options.strictUnknownFields
  );

  if (
    options.requireArchiveId ??
    RECOVERY_SCHEMA_CONFIG.requireArchiveId
  ) {
    addCheck(
      report,
      "ARCHIVE_ID_REQUIRED",
      typeof archive.id === "string" && archive.id.length > 0,
      { field: "id" }
    );
  } else if (
    archive.id !== undefined &&
    typeof archive.id !== "string"
  ) {
    addError(
      report,
      "INVALID_ARCHIVE_ID",
      "Archive id must be a string when provided."
    );
  }

  if (
    archive.name !== undefined &&
    typeof archive.name !== "string"
  ) {
    addError(
      report,
      "INVALID_ARCHIVE_NAME",
      "Archive name must be a string when provided."
    );
  }

  if (archive.version !== undefined) {
    if (!parseVersion(archive.version)) {
      addError(
        report,
        "INVALID_ARCHIVE_VERSION",
        "Archive version must use semantic version notation.",
        { version: archive.version }
      );
    }
  }

  const schemaVersion =
    archive.schemaVersion ??
    archive.version ??
    null;

  if (
    options.requireSchemaVersion ??
    RECOVERY_SCHEMA_CONFIG.requireSchemaVersion
  ) {
    addCheck(
      report,
      "SCHEMA_VERSION_REQUIRED",
      typeof schemaVersion === "string" &&
        Boolean(parseVersion(schemaVersion)),
      { schemaVersion }
    );
  } else if (
    schemaVersion !== null &&
    !parseVersion(schemaVersion)
  ) {
    addError(
      report,
      "INVALID_SCHEMA_VERSION",
      "Archive schemaVersion is not valid semantic version notation.",
      { schemaVersion }
    );
  } else if (schemaVersion === null) {
    addWarning(
      report,
      "SCHEMA_VERSION_MISSING",
      "Archive does not declare a schema version."
    );
  }

  if (archive.createdAt !== undefined) {
    if (!isValidDate(archive.createdAt)) {
      addError(
        report,
        "INVALID_CREATED_AT",
        "Archive createdAt must be a valid date string."
      );
    }
  } else if (
    options.requireCreatedAt ??
    RECOVERY_SCHEMA_CONFIG.requireCreatedAt
  ) {
    addError(
      report,
      "CREATED_AT_REQUIRED",
      "Archive createdAt is required by the selected validation policy."
    );
  } else {
    addWarning(
      report,
      "CREATED_AT_MISSING",
      "Archive does not declare a creation timestamp."
    );
  }

  if (archive.metadata !== undefined && !isPlainObject(archive.metadata)) {
    addError(
      report,
      "INVALID_ARCHIVE_METADATA",
      "Archive metadata must be a plain object."
    );
  }

  if (!isPlainObject(archive.content)) {
    addError(
      report,
      "ARCHIVE_CONTENT_MISSING",
      "Archive content must be a plain object."
    );

    return report;
  }

  if (!isPlainObject(archive.content.engines)) {
    addError(
      report,
      "ENGINE_COLLECTION_MISSING",
      "Archive content.engines must be a plain object."
    );
  }

  return report;
}

export function validateEngineSnapshot(
  engineName,
  entry,
  options = {}
) {
  const report = createReport(
    "engine-snapshot",
    engineName
  );

  if (
    typeof engineName !== "string" ||
    engineName.trim().length === 0
  ) {
    addError(
      report,
      "INVALID_ENGINE_NAME",
      "Engine name must be a non-empty string."
    );

    return report;
  }

  if (!isPlainObject(entry)) {
    addError(
      report,
      "INVALID_ENGINE_ENTRY",
      "Engine snapshot entry must be a plain object."
    );

    return report;
  }

  const allowedFields = [
    ...ARCHIVE_SCHEMA.engineEntryRequired,
    ...ARCHIVE_SCHEMA.engineEntryOptional
  ];

  checkUnknownFields(
    report,
    entry,
    allowedFields,
    `engine:${engineName}`,
    options.strictUnknownFields
  );

  if (typeof entry.captured !== "boolean") {
    addError(
      report,
      "CAPTURED_FLAG_INVALID",
      "Engine entry must declare captured as a boolean."
    );
  }

  if (entry.captured === false) {
    addWarning(
      report,
      "ENGINE_NOT_CAPTURED",
      `Engine "${engineName}" is explicitly marked as not captured.`
    );
  }

  if (!Object.prototype.hasOwnProperty.call(entry, "data")) {
    addError(
      report,
      "ENGINE_DATA_MISSING",
      `Engine "${engineName}" has no data field.`
    );

    return report;
  }

  if (entry.captured === true && !isPlainObject(entry.data)) {
    addError(
      report,
      "ENGINE_DATA_NOT_OBJECT",
      `Captured engine "${engineName}" must contain an object payload.`
    );
  }

  const contract = ENGINE_SNAPSHOT_SCHEMAS[engineName];

  if (!contract) {
    addWarning(
      report,
      "ENGINE_SCHEMA_UNKNOWN",
      `No formal snapshot contract is registered for "${engineName}".`,
      { engineName }
    );

    if (
      !RECOVERY_SCHEMA_CONFIG.allowOpaqueEnginePayloads &&
      !options.allowOpaqueEnginePayloads
    ) {
      addError(
        report,
        "OPAQUE_ENGINE_REJECTED",
        `Opaque engine payloads are disabled for "${engineName}".`
      );
    }

    return report;
  }

  if (entry.engine !== undefined && entry.engine !== engineName) {
    addError(
      report,
      "ENGINE_NAME_MISMATCH",
      "Engine entry identifier does not match its collection key.",
      {
        collectionKey: engineName,
        entryEngine: entry.engine
      }
    );
  }

  if (
    entry.engineVersion !== undefined &&
    typeof entry.engineVersion !== "string"
  ) {
    addError(
      report,
      "INVALID_ENGINE_VERSION",
      `Engine "${engineName}" version must be a string.`
    );
  }

  if (
    entry.schemaVersion !== undefined &&
    !parseVersion(entry.schemaVersion)
  ) {
    addError(
      report,
      "INVALID_ENGINE_SCHEMA_VERSION",
      `Engine "${engineName}" schemaVersion is invalid.`,
      { schemaVersion: entry.schemaVersion }
    );
  }

  if (
    entry.capturedAt !== undefined &&
    !isValidDate(entry.capturedAt)
  ) {
    addError(
      report,
      "INVALID_CAPTURE_TIMESTAMP",
      `Engine "${engineName}" capturedAt must be a valid date string.`
    );
  }

  if (
    entry.metadata !== undefined &&
    !isPlainObject(entry.metadata)
  ) {
    addError(
      report,
      "INVALID_ENGINE_METADATA",
      `Engine "${engineName}" metadata must be a plain object.`
    );
  }

  if (
    entry.integrity !== undefined &&
    !isPlainObject(entry.integrity)
  ) {
    addError(
      report,
      "INVALID_ENGINE_INTEGRITY",
      `Engine "${engineName}" integrity metadata must be a plain object.`
    );
  }

  for (const field of contract.requiredPayloadFields) {
    if (
      !isObject(entry.data) ||
      !Object.prototype.hasOwnProperty.call(entry.data, field)
    ) {
      addError(
        report,
        "REQUIRED_PAYLOAD_FIELD_MISSING",
        `Engine "${engineName}" payload is missing "${field}".`,
        { field }
      );
    }
  }

  if (contract.opaque) {
    addWarning(
      report,
      "OPAQUE_PAYLOAD",
      `Engine "${engineName}" payload is structurally checked but not semantically interpreted.`
    );
  }

  return report;
}

export function validateRecoveryArchiveSchema(
  archive,
  options = {}
) {
  const report = createReport(
    "recovery-archive",
    archive?.id ?? "unnamed-archive"
  );

  const shapeReport = inspectJsonShape(archive, options);

  report.checks.push(...shapeReport.checks);
  report.errors.push(...shapeReport.errors);
  report.warnings.push(...shapeReport.warnings);

  const envelopeReport = validateArchiveEnvelope(
    archive,
    options
  );

  report.checks.push(...envelopeReport.checks);
  report.errors.push(...envelopeReport.errors);
  report.warnings.push(...envelopeReport.warnings);

  if (
    !isPlainObject(archive) ||
    !isPlainObject(archive.content) ||
    !isPlainObject(archive.content.engines)
  ) {
    report.valid = false;
    report.status = SCHEMA_STATUS.INVALID;
    return report;
  }

  const engines = archive.content.engines;
  const engineNames = Object.keys(engines);

  if (engineNames.length === 0) {
    addWarning(
      report,
      "EMPTY_ENGINE_COLLECTION",
      "Archive contains no engine snapshots."
    );
  }

  for (const engineName of engineNames) {
    const engineReport = validateEngineSnapshot(
      engineName,
      engines[engineName],
      options
    );

    report.checks.push(
      ...engineReport.checks.map(check => ({
        ...check,
        engine: engineName
      }))
    );

    report.errors.push(
      ...engineReport.errors.map(error => ({
        ...error,
        engine: engineName
      }))
    );

    report.warnings.push(
      ...engineReport.warnings.map(warning => ({
        ...warning,
        engine: engineName
      }))
    );
  }

  const sourceVersion =
    archive.schemaVersion ??
    archive.version ??
    null;

  if (sourceVersion) {
    const compatibility = compareSchemaCompatibility(
      sourceVersion,
      RECOVERY_SCHEMA_VERSION
    );

    report.compatibility = compatibility;

    if (!compatibility.compatible) {
      addWarning(
        report,
        "SCHEMA_MIGRATION_MAY_BE_REQUIRED",
        compatibility.reason,
        compatibility
      );
    }
  }

  report.valid = report.errors.length === 0;

  if (!report.valid) {
    report.status = SCHEMA_STATUS.INVALID;
  } else if (report.warnings.length > 0) {
    report.status = SCHEMA_STATUS.WARNING;
  } else {
    report.status = SCHEMA_STATUS.VALID;
  }

  addHistory(schemaHistory, {
    reportId: report.id,
    scope: report.scope,
    subject: report.subject,
    status: report.status,
    valid: report.valid,
    errorCount: report.errors.length,
    warningCount: report.warnings.length
  });

  return report;
}

/* -------------------------------------------------------------------------- */
/* Migration registration                                                      */
/* -------------------------------------------------------------------------- */

function migrationKey(engine, fromVersion, toVersion) {
  return `${engine}::${fromVersion}::${toVersion}`;
}

export function registerSchemaMigration(definition) {
  const errors = [];

  if (!isPlainObject(definition)) {
    return {
      registered: false,
      errors: ["Migration definition must be a plain object."]
    };
  }

  const {
    engine,
    fromVersion,
    toVersion,
    migrate,
    description = "",
    reversible = false
  } = definition;

  if (typeof engine !== "string" || !engine.trim()) {
    errors.push("A non-empty engine name is required.");
  }

  if (!parseVersion(fromVersion)) {
    errors.push("fromVersion must be valid semantic version notation.");
  }

  if (!parseVersion(toVersion)) {
    errors.push("toVersion must be valid semantic version notation.");
  }

  if (typeof migrate !== "function") {
    errors.push("migrate must be a function.");
  }

  if (
    parseVersion(fromVersion) &&
    parseVersion(toVersion) &&
    compareVersions(fromVersion, toVersion) === 0
  ) {
    errors.push("Migration source and target versions must differ.");
  }

  if (errors.length > 0) {
    return {
      registered: false,
      errors
    };
  }

  const key = migrationKey(
    engine,
    fromVersion,
    toVersion
  );

  if (migrationRegistry.has(key)) {
    return {
      registered: false,
      errors: ["A migration for this engine and version pair already exists."],
      key
    };
  }

  const record = Object.freeze({
    id: createId("MIGRATION"),
    engine,
    fromVersion,
    toVersion,
    description,
    reversible: Boolean(reversible),
    migrate,
    registeredAt: nowISO()
  });

  migrationRegistry.set(key, record);

  return {
    registered: true,
    key,
    migrationId: record.id,
    engine,
    fromVersion,
    toVersion
  };
}

export function unregisterSchemaMigration(
  engine,
  fromVersion,
  toVersion
) {
  const key = migrationKey(
    engine,
    fromVersion,
    toVersion
  );

  const removed = migrationRegistry.delete(key);

  return {
    removed,
    key
  };
}

export function listSchemaMigrations(engine = null) {
  return Array.from(migrationRegistry.values())
    .filter(record => !engine || record.engine === engine)
    .map(record => ({
      id: record.id,
      engine: record.engine,
      fromVersion: record.fromVersion,
      toVersion: record.toVersion,
      description: record.description,
      reversible: record.reversible,
      registeredAt: record.registeredAt
    }));
}

/* -------------------------------------------------------------------------- */
/* Migration path discovery                                                    */
/* -------------------------------------------------------------------------- */

function findMigrationPath(
  engine,
  fromVersion,
  toVersion,
  maximumSteps = RECOVERY_SCHEMA_CONFIG.maximumMigrationSteps
) {
  if (!parseVersion(fromVersion) || !parseVersion(toVersion)) {
    return null;
  }

  if (compareVersions(fromVersion, toVersion) === 0) {
    return [];
  }

  const queue = [{
    version: fromVersion,
    path: []
  }];

  const visited = new Set([fromVersion]);

  while (queue.length > 0) {
    const current = queue.shift();

    if (current.path.length >= maximumSteps) {
      continue;
    }

    const candidates = Array.from(migrationRegistry.values())
      .filter(record =>
        record.engine === engine &&
        record.fromVersion === current.version
      );

    for (const candidate of candidates) {
      if (visited.has(candidate.toVersion)) {
        continue;
      }

      const nextPath = [
        ...current.path,
        candidate
      ];

      if (candidate.toVersion === toVersion) {
        return nextPath;
      }

      visited.add(candidate.toVersion);

      queue.push({
        version: candidate.toVersion,
        path: nextPath
      });
    }
  }

  return null;
}

export function createMigrationPlan(
  archive,
  targetSchemaVersion = RECOVERY_SCHEMA_VERSION,
  options = {}
) {
  const plan = {
    id: createId("MIGRATION-PLAN"),
    sourceArchiveId: archive?.id ?? null,
    sourceSchemaVersion:
      archive?.schemaVersion ??
      archive?.version ??
      null,
    targetSchemaVersion,
    status: MIGRATION_STATUS.PLANNED,
    ready: false,
    steps: [],
    blocked: [],
    warnings: [],
    createdAt: nowISO()
  };

  if (!isPlainObject(archive)) {
    plan.status = MIGRATION_STATUS.BLOCKED;
    plan.blocked.push({
      code: "INVALID_ARCHIVE",
      message: "Cannot plan migration for a non-object archive."
    });

    return plan;
  }

  if (!parseVersion(targetSchemaVersion)) {
    plan.status = MIGRATION_STATUS.BLOCKED;
    plan.blocked.push({
      code: "INVALID_TARGET_VERSION",
      message: "Target schema version is invalid."
    });

    return plan;
  }

  const sourceVersion =
    archive.schemaVersion ??
    archive.version ??
    null;

  if (!parseVersion(sourceVersion)) {
    plan.status = MIGRATION_STATUS.BLOCKED;
    plan.blocked.push({
      code: "UNKNOWN_SOURCE_VERSION",
      message: "Archive must declare a valid source schema version before migration."
    });

    return plan;
  }

  if (!isPlainObject(archive.content?.engines)) {
    plan.status = MIGRATION_STATUS.BLOCKED;
    plan.blocked.push({
      code: "ENGINE_COLLECTION_MISSING",
      message: "Archive has no valid content.engines collection."
    });

    return plan;
  }

  const direction = compareVersions(
    sourceVersion,
    targetSchemaVersion
  );

  if (direction === null) {
    plan.status = MIGRATION_STATUS.BLOCKED;
    plan.blocked.push({
      code: "VERSIONS_NOT_COMPARABLE",
      message: "Source and target versions cannot be compared."
    });

    return plan;
  }

  if (
    direction > 0 &&
    options.allowDowngrade !== true
  ) {
    plan.status = MIGRATION_STATUS.BLOCKED;
    plan.blocked.push({
      code: "DOWNGRADE_REJECTED",
      message: "Downgrade requires explicit allowDowngrade authorization."
    });

    return plan;
  }

  const engineNames = Object.keys(archive.content.engines);

  for (const engineName of engineNames) {
    const entry = archive.content.engines[engineName];

    if (!isPlainObject(entry)) {
      plan.blocked.push({
        code: "INVALID_ENGINE_ENTRY",
        engine: engineName,
        message: "Engine entry must be a plain object."
      });
      continue;
    }

    if (entry.captured !== true) {
      plan.warnings.push({
        code: "ENGINE_NOT_CAPTURED",
        engine: engineName,
        message: "Engine is not marked as captured; no payload migration will be planned."
      });
      continue;
    }

    const engineVersion =
      entry.schemaVersion ??
      sourceVersion;

    if (!parseVersion(engineVersion)) {
      plan.blocked.push({
        code: "UNKNOWN_ENGINE_SCHEMA_VERSION",
        engine: engineName,
        message: "Engine snapshot does not declare a valid schema version."
      });
      continue;
    }

    if (engineVersion === targetSchemaVersion) {
      continue;
    }

    const path = findMigrationPath(
      engineName,
      engineVersion,
      targetSchemaVersion,
      options.maximumSteps
    );

    if (!path) {
      plan.blocked.push({
        code: "MIGRATION_PATH_NOT_FOUND",
        engine: engineName,
        fromVersion: engineVersion,
        toVersion: targetSchemaVersion,
        message: "No explicit migration path is registered for this engine."
      });
      continue;
    }

    for (const migration of path) {
      plan.steps.push({
        migrationId: migration.id,
        engine: migration.engine,
        fromVersion: migration.fromVersion,
        toVersion: migration.toVersion,
        description: migration.description
      });
    }
  }

  if (plan.blocked.length > 0) {
    plan.status = MIGRATION_STATUS.BLOCKED;
    plan.ready = false;
  } else {
    plan.status = MIGRATION_STATUS.READY;
    plan.ready = true;
  }

  return plan;
}

/* -------------------------------------------------------------------------- */
/* Migration execution                                                         */
/* -------------------------------------------------------------------------- */

function getMigrationById(migrationId) {
  return Array.from(migrationRegistry.values())
    .find(record => record.id === migrationId) ?? null;
}

export async function executeMigrationPlan(
  archive,
  plan,
  options = {}
) {
  const result = {
    id: createId("MIGRATION-EXECUTION"),
    planId: plan?.id ?? null,
    status: MIGRATION_STATUS.FAILED,
    executed: false,
    sourceArchiveId: archive?.id ?? null,
    outputArchive: null,
    completedSteps: [],
    failedStep: null,
    errors: [],
    warnings: [],
    startedAt: nowISO(),
    completedAt: null
  };

  if (options.execute !== true) {
    result.errors.push({
      code: "EXECUTION_NOT_AUTHORIZED",
      message: "Migration requires options.execute === true."
    });

    addHistory(migrationHistory, result);
    return result;
  }

  if (!isPlainObject(archive) || !isPlainObject(plan)) {
    result.errors.push({
      code: "INVALID_INPUT",
      message: "Archive and migration plan must be plain objects."
    });

    addHistory(migrationHistory, result);
    return result;
  }

  if (
    plan.ready !== true ||
    plan.status !== MIGRATION_STATUS.READY
  ) {
    result.errors.push({
      code: "PLAN_NOT_READY",
      message: "Migration plan is not marked ready."
    });

    addHistory(migrationHistory, result);
    return result;
  }

  if (!Array.isArray(plan.steps)) {
    result.errors.push({
      code: "INVALID_PLAN_STEPS",
      message: "Migration plan steps must be an array."
    });

    addHistory(migrationHistory, result);
    return result;
  }

  let output;

  try {
    output = cloneValue(archive);
  } catch (error) {
    result.errors.push({
      code: "ARCHIVE_CLONE_FAILED",
      message: error.message
    });

    addHistory(migrationHistory, result);
    return result;
  }

  for (const step of plan.steps) {
    const migration = getMigrationById(step.migrationId);

    if (!migration) {
      result.failedStep = step;

      result.errors.push({
        code: "MIGRATION_NOT_REGISTERED",
        message: "Migration registration no longer exists.",
        migrationId: step.migrationId
      });

      break;
    }

    const entry = output.content?.engines?.[migration.engine];

    if (!isPlainObject(entry) || entry.captured !== true) {
      result.failedStep = step;

      result.errors.push({
        code: "MIGRATION_PAYLOAD_MISSING",
        message: "Migration payload is missing or not captured.",
        engine: migration.engine
      });

      break;
    }

    const currentVersion =
      entry.schemaVersion ??
      output.schemaVersion ??
      output.version;

    if (currentVersion !== migration.fromVersion) {
      result.failedStep = step;

      result.errors.push({
        code: "MIGRATION_VERSION_MISMATCH",
        message: "Payload version does not match migration source version.",
        engine: migration.engine,
        expected: migration.fromVersion,
        actual: currentVersion
      });

      break;
    }

    try {
      const migrated = await migration.migrate(
        cloneValue(entry.data),
        {
          engine: migration.engine,
          fromVersion: migration.fromVersion,
          toVersion: migration.toVersion,
          archiveId: output.id ?? null
        }
      );

      if (!isPlainObject(migrated)) {
        throw new TypeError(
          "Migration must return a plain object payload."
        );
      }

      entry.data = migrated;
      entry.schemaVersion = migration.toVersion;

      result.completedSteps.push({
        migrationId: migration.id,
        engine: migration.engine,
        fromVersion: migration.fromVersion,
        toVersion: migration.toVersion
      });
    } catch (error) {
      result.failedStep = step;

      result.errors.push({
        code: "MIGRATION_FUNCTION_FAILED",
        message: error?.message ?? "Migration function failed.",
        engine: migration.engine,
        migrationId: migration.id
      });

      break;
    }
  }

  if (result.errors.length > 0) {
    result.status = MIGRATION_STATUS.FAILED;
    result.executed = false;
    result.outputArchive = null;
  } else {
    output.schemaVersion = plan.targetSchemaVersion;
    output.version = plan.targetSchemaVersion;

    output.metadata = {
      ...(isPlainObject(output.metadata) ? output.metadata : {}),
      migration: {
        planId: plan.id,
        schema: RECOVERY_SCHEMA_ID,
        fromVersion: plan.sourceSchemaVersion,
        toVersion: plan.targetSchemaVersion,
        completedAt: nowISO(),
        migrationCount: result.completedSteps.length
      }
    };

    result.status = MIGRATION_STATUS.COMPLETED;
    result.executed = true;
    result.outputArchive = output;
  }

  result.completedAt = nowISO();

  addHistory(migrationHistory, {
    id: result.id,
    planId: result.planId,
    status: result.status,
    executed: result.executed,
    completedStepCount: result.completedSteps.length,
    errorCount: result.errors.length
  });

  return result;
}

/* -------------------------------------------------------------------------- */
/* Schema and migration validation                                             */
/* -------------------------------------------------------------------------- */

export function validateMigrationPlan(plan) {
  const report = createReport(
    "migration-plan",
    plan?.id ?? "unnamed-plan"
  );

  if (!isPlainObject(plan)) {
    addError(
      report,
      "PLAN_NOT_OBJECT",
      "Migration plan must be a plain object."
    );

    return report;
  }

  if (!parseVersion(plan.targetSchemaVersion)) {
    addError(
      report,
      "INVALID_TARGET_VERSION",
      "Migration plan target version is invalid."
    );
  }

  if (!Array.isArray(plan.steps)) {
    addError(
      report,
      "PLAN_STEPS_INVALID",
      "Migration plan steps must be an array."
    );

    return report;
  }

  if (plan.steps.length > RECOVERY_SCHEMA_CONFIG.maximumMigrationSteps) {
    addError(
      report,
      "PLAN_STEP_LIMIT_EXCEEDED",
      "Migration plan exceeds the maximum permitted number of steps."
    );
  }

  for (const [index, step] of plan.steps.entries()) {
    if (!isPlainObject(step)) {
      addError(
        report,
        "INVALID_MIGRATION_STEP",
        "Migration step must be a plain object.",
        { index }
      );
      continue;
    }

    const migration = getMigrationById(step.migrationId);

    if (!migration) {
      addError(
        report,
        "MIGRATION_NOT_REGISTERED",
        "Migration step refers to an unregistered migration.",
        {
          index,
          migrationId: step.migrationId
        }
      );

      continue;
    }

    if (
      migration.engine !== step.engine ||
      migration.fromVersion !== step.fromVersion ||
      migration.toVersion !== step.toVersion
    ) {
      addError(
        report,
        "MIGRATION_STEP_MISMATCH",
        "Migration step does not match its registered migration.",
        { index }
      );
    }
  }

  if (plan.status === MIGRATION_STATUS.READY && plan.ready !== true) {
    addError(
      report,
      "PLAN_STATUS_CONTRADICTION",
      "Plan status is ready but ready flag is false."
    );
  }

  report.valid = report.errors.length === 0;
  report.status = report.valid
    ? report.warnings.length
      ? SCHEMA_STATUS.WARNING
      : SCHEMA_STATUS.VALID
    : SCHEMA_STATUS.INVALID;

  return report;
}

export function validateMigratedArchive(
  archive,
  targetSchemaVersion = RECOVERY_SCHEMA_VERSION
) {
  const report = validateRecoveryArchiveSchema(archive);

  if (archive?.schemaVersion !== targetSchemaVersion) {
    addError(
      report,
      "MIGRATED_SCHEMA_VERSION_MISMATCH",
      "Migrated archive does not declare the requested target schema version.",
      {
        expected: targetSchemaVersion,
        actual: archive?.schemaVersion ?? null
      }
    );
  }

  report.valid = report.errors.length === 0;
  report.status = report.valid
    ? report.warnings.length
      ? SCHEMA_STATUS.WARNING
      : SCHEMA_STATUS.VALID
    : SCHEMA_STATUS.INVALID;

  return report;
}

/* -------------------------------------------------------------------------- */
/* Inventory and snapshots                                                     */
/* -------------------------------------------------------------------------- */

export function getSchemaHistory() {
  return cloneValue(schemaHistory);
}

export function getMigrationHistory() {
  return cloneValue(migrationHistory);
}

export function getRecoverySchemaSnapshot() {
  return {
    id: RECOVERY_SCHEMA_ID,
    version: RECOVERY_SCHEMA_VERSION,
    config: { ...RECOVERY_SCHEMA_CONFIG },
    archiveSchema: {
      id: ARCHIVE_SCHEMA.id,
      version: ARCHIVE_SCHEMA.version,
      required: [...ARCHIVE_SCHEMA.required],
      optional: [...ARCHIVE_SCHEMA.optional],
      contentRequired: [...ARCHIVE_SCHEMA.contentRequired],
      engineEntryRequired: [...ARCHIVE_SCHEMA.engineEntryRequired],
      engineEntryOptional: [...ARCHIVE_SCHEMA.engineEntryOptional]
    },
    engineSchemas: Object.fromEntries(
      Object.entries(ENGINE_SNAPSHOT_SCHEMAS).map(
        ([key, contract]) => [
          key,
          {
            engine: contract.engine,
            schemaVersion: contract.schemaVersion,
            payloadType: contract.payloadType,
            opaque: contract.opaque,
            requiredPayloadFields: [
              ...contract.requiredPayloadFields
            ]
          }
        ]
      )
    ),
    migrationPolicies: { ...MIGRATION_POLICIES },
    registeredMigrations: listSchemaMigrations(),
    history: getSchemaHistory(),
    migrationHistory: getMigrationHistory()
  };
}

export function validateRecoverySchema() {
  const report = createReport(
    "schema-module",
    RECOVERY_SCHEMA_ID
  );

  addCheck(
    report,
    "SCHEMA_VERSION_VALID",
    Boolean(parseVersion(RECOVERY_SCHEMA_VERSION)),
    { version: RECOVERY_SCHEMA_VERSION }
  );

  addCheck(
    report,
    "ARCHIVE_SCHEMA_DEFINED",
    isPlainObject(ARCHIVE_SCHEMA),
    { id: ARCHIVE_SCHEMA.id }
  );

  addCheck(
    report,
    "ENGINE_SCHEMAS_DEFINED",
    isPlainObject(ENGINE_SNAPSHOT_SCHEMAS),
    {
      engines: Object.keys(ENGINE_SNAPSHOT_SCHEMAS)
    }
  );

  addCheck(
    report,
    "MIGRATION_REGISTRY_AVAILABLE",
    migrationRegistry instanceof Map
  );

  return report;
}

export function resetRecoverySchema(options = {}) {
  const clearMigrations = options.clearMigrations === true;
  const clearHistory = options.clearHistory !== false;

  if (clearMigrations) {
    migrationRegistry.clear();
  }

  if (clearHistory) {
    schemaHistory.length = 0;
    migrationHistory.length = 0;
  }

  return {
    reset: true,
    migrationsCleared: clearMigrations,
    historyCleared: clearHistory,
    remainingMigrationCount: migrationRegistry.size
  };
}

/* -------------------------------------------------------------------------- */
/* Default export                                                              */
/* -------------------------------------------------------------------------- */

const CMGRecoverySchema = Object.freeze({
  version: RECOVERY_SCHEMA_VERSION,
  id: RECOVERY_SCHEMA_ID,

  config: RECOVERY_SCHEMA_CONFIG,
  archiveSchema: ARCHIVE_SCHEMA,
  engineSchemas: ENGINE_SNAPSHOT_SCHEMAS,
  migrationPolicies: MIGRATION_POLICIES,
  migrationStatus: MIGRATION_STATUS,
  schemaStatus: SCHEMA_STATUS,

  compareSchemaCompatibility,
  validateArchiveEnvelope,
  validateEngineSnapshot,
  validateRecoveryArchiveSchema,

  registerSchemaMigration,
  unregisterSchemaMigration,
  listSchemaMigrations,

  createMigrationPlan,
  executeMigrationPlan,
  validateMigrationPlan,
  validateMigratedArchive,

  getSchemaHistory,
  getMigrationHistory,
  getSnapshot: getRecoverySchemaSnapshot,

  validate: validateRecoverySchema,
  reset: resetRecoverySchema
});

export default CMGRecoverySchema;
