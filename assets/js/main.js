
/**
 * COMMUNITY MODERNIZATION GRID
 * +1HP HUMANITARIAN PROJECT
 *
 * Application Orchestrator
 * Version: 0.5.0
 *
 * Responsibilities:
 * 00 — Application initialization
 * 01 — Dependency validation
 * 02 — Registry validation
 * 03 — Geometry validation
 * 04 — State engine validation
 * 05 — Integrity evaluation
 * 06 — CRIO initialization
 * 07 — Renderer mounting
 * 08 — Interface event wiring
 * 09 — Diagnostic presentation
 * 10 — Lifecycle management
 *
 * IMPORTANT:
 * Visual activity is not diagnostic evidence.
 * Structural validation is not factual verification.
 */

import {
  validateDeterminants,
  getDeterminantsSnapshot
} from "./determinants.js";

import {
  validateGeometryIntegrity
} from "./geometry.js";

import {
  validateStateEngine,
  getStateSnapshot
} from "./state.js";

import {
  evaluateAllDomains,
  generateIntegrityReport,
  validateAcceptance
} from "./integrity.js";

import {
  CRIO,
  initializeCRIO,
  startPropagation,
  stopPropagation,
  runDiagnosticEvaluation,
  getCRIOSnapshot,
  validateCRIO,
  resetCRIO
} from "./crio.js";

import {
  mountRenderer,
  unmountRenderer,
  validateRenderer
} from "./renderer.js";

export const CMG_VERSION = "0.5.0";

export const CMG_APPLICATION_ID =
  "CMG-GROUNDZERO-APPLICATION-001";

/**
 * 00 — APPLICATION CONFIGURATION
 */

export const CMG_CONFIG = Object.freeze({
  applicationName: "Community Modernization Grid",

  projectName: "+1HP Humanitarian Project",

  researchFramework: "GROUNDZERO",

  initializationMode: "controlled",

  renderer: {
    enabled: true,
    containerSelector: "[data-cmg-crio]"
  },

  diagnostics: {
    automaticEvaluation: false,
    displayUnverifiedAsUnverified: true
  },

  propagation: {
    automaticStart: false
  },

  lifecycle: {
    allowRepeatedInitialization: false,
    resetOnShutdown: false
  }
});

/**
 * 01 — APPLICATION STATE
 */

const applicationState = {
  initialized: false,
  initializing: false,
  shuttingDown: false,

  initializationTime: null,
  shutdownTime: null,

  dependencies: {},
  validationResults: {},

  eventListeners: [],

  lastIntegrityReport: null,
  lastDiagnostic: null,

  renderer: null,

  errors: [],
  warnings: []
};

/**
 * 02 — SAFE RESULT CONSTRUCTION
 */

function createResult({
  valid,
  stage,
  message,
  details = null
}) {
  return Object.freeze({
    valid,
    stage,
    message,
    details,
    timestamp: new Date().toISOString()
  });
}

function recordError(stage, error) {
  const record = {
    stage,
    message: error?.message || String(error),
    timestamp: new Date().toISOString()
  };

  applicationState.errors.push(record);

  return record;
}

function recordWarning(stage, message) {
  const record = {
    stage,
    message,
    timestamp: new Date().toISOString()
  };

  applicationState.warnings.push(record);

  return record;
}

/**
 * 03 — DEPENDENCY VALIDATION
 */

export function validateDependencies() {
  const checks = {
    determinants:
      typeof validateDeterminants === "function",

    geometry:
      typeof validateGeometryIntegrity === "function",

    state:
      typeof validateStateEngine === "function",

    integrity:
      typeof evaluateAllDomains === "function",

    crio:
      typeof initializeCRIO === "function",

    renderer:
      typeof mountRenderer === "function"
  };

  const missing = Object.entries(checks)
    .filter(([, available]) => !available)
    .map(([name]) => name);

  return createResult({
    valid: missing.length === 0,

    stage: "dependencies",

    message: missing.length
      ? "One or more required dependencies are unavailable."
      : "All required application dependencies are available.",

    details: {
      checks,
      missing
    }
  });
}

/**
 * 04 — REGISTRY VALIDATION
 */

export function validateRegistries() {
  const result = validateDeterminants();

  return createResult({
    valid: result.valid,

    stage: "registries",

    message: result.valid
      ? "Determinants and invariant registries passed validation."
      : "Registry validation identified discrepancies.",

    details: result
  });
}

/**
 * 05 — GEOMETRY VALIDATION
 */

export function validateApplicationGeometry() {
  const result = validateGeometryIntegrity();

  return createResult({
    valid: result.valid,

    stage: "geometry",

    message: result.valid
      ? "Geometry integrity checks passed."
      : "Geometry integrity checks failed.",

    details: result
  });
}

/**
 * 06 — STATE ENGINE VALIDATION
 */

export function validateApplicationState() {
  const result = validateStateEngine();

  return createResult({
    valid: result.valid,

    stage: "state",

    message: result.valid
      ? "State engine validation passed."
      : "State engine validation identified discrepancies.",

    details: result
  });
}

/**
 * 07 — PRE-INITIALIZATION ACCEPTANCE
 */

export function runPreflight() {
  const stages = [
    validateDependencies(),
    validateRegistries(),
    validateApplicationGeometry(),
    validateApplicationState()
  ];

  const failures = stages.filter(
    stage => !stage.valid
  );

  const result = {
    valid: failures.length === 0,

    stages,

    failures,

    timestamp: new Date().toISOString()
  };

  applicationState.validationResults.preflight =
    result;

  return result;
}

/**
 * 08 — INTEGRITY EVALUATION
 *
 * This evaluates the current available system state.
 * It does not independently establish source authenticity
 * or the truth of submitted information.
 */

export function evaluateApplicationIntegrity() {
  const evaluation = evaluateAllDomains();

  const report = generateIntegrityReport();

  const acceptance = validateAcceptance();

  const result = {
    evaluation,
    report,
    acceptance,

    timestamp: new Date().toISOString()
  };

  applicationState.lastIntegrityReport = result;

  return result;
}

/**
 * 09 — DOM HELPERS
 */

function getElement(selector) {
  if (typeof document === "undefined") {
    return null;
  }

  return document.querySelector(selector);
}

function setText(element, value) {
  if (!element) return;

  element.textContent =
    value === null || value === undefined
      ? ""
      : String(value);
}

function setStatus(element, status) {
  if (!element) return;

  element.dataset.status = status;

  element.textContent = status;
}

/**
 * 10 — DIAGNOSTIC PRESENTATION
 *
 * Diagnostics are only displayed after an explicit
 * diagnostic evaluation has completed.
 */

export function renderDiagnosticResult(result) {
  if (typeof document === "undefined") {
    return false;
  }

  const panel = getElement(
    "[data-cmg-diagnostic-panel]"
  );

  if (!panel) {
    return false;
  }

  const statusElement = panel.querySelector(
    "[data-cmg-diagnostic-status]"
  );

  const timestampElement = panel.querySelector(
    "[data-cmg-diagnostic-timestamp]"
  );

  const summaryElement = panel.querySelector(
    "[data-cmg-diagnostic-summary]"
  );

  if (!result) {
    setStatus(
      statusElement,
      "not-evaluated"
    );

    setText(
      summaryElement,
      "No diagnostic evaluation has been completed."
    );

    return true;
  }

  const status =
    result.status ||
    result.classification ||
    "unclassified";

  setStatus(statusElement, status);

  setText(
    timestampElement,
    result.timestamp || new Date().toISOString()
  );

  setText(
    summaryElement,
    result.summary ||
    result.message ||
    "Diagnostic evaluation completed."
  );

  return true;
}

/**
 * 11 — EVENT LISTENER REGISTRATION
 */

function registerDOMListener(
  element,
  eventName,
  handler
) {
  if (!element) return;

  element.addEventListener(eventName, handler);

  applicationState.eventListeners.push({
    element,
    eventName,
    handler
  });
}

/**
 * 12 — APPLICATION CONTROLS
 */

function registerControls() {
  const activateButtons = document.querySelectorAll(
    '[data-cmg-action="activate-terminal"]'
  );

  for (const button of activateButtons) {
    registerDOMListener(
      button,
      "click",
      async () => {
        const terminal = button.dataset.terminal;

        if (!terminal) {
          recordWarning(
            "terminal-control",
            "Terminal control has no terminal identifier."
          );

          return;
        }

        try {
          await CRIO.activateTerminal(terminal);
        } catch (error) {
          recordError("terminal-control", error);
        }
      }
    );
  }

  const startButton = getElement(
    '[data-cmg-action="start-propagation"]'
  );

  registerDOMListener(
    startButton,
    "click",
    () => {
      try {
        startPropagation();
      } catch (error) {
        recordError("propagation-start", error);
      }
    }
  );

  const stopButton = getElement(
    '[data-cmg-action="stop-propagation"]'
  );

  registerDOMListener(
    stopButton,
    "click",
    () => {
      try {
        stopPropagation();
      } catch (error) {
        recordError("propagation-stop", error);
      }
    }
  );

  const diagnosticButton = getElement(
    '[data-cmg-action="run-diagnostics"]'
  );

  registerDOMListener(
    diagnosticButton,
    "click",
    () => {
      executeDiagnosticEvaluation();
    }
  );

  const resetButton = getElement(
    '[data-cmg-action="reset-crio"]'
  );

  registerDOMListener(
    resetButton,
    "click",
    () => {
      const confirmed =
        typeof window !== "undefined" &&
        window.confirm(
          "Reset the current CRIO visual and operational state?"
        );

      if (!confirmed) return;

      try {
        resetCRIO();

        applicationState.lastDiagnostic = null;

        renderDiagnosticResult(null);
      } catch (error) {
        recordError("crio-reset", error);
      }
    }
  );
}

/**
 * 13 — DIAGNOSTIC EXECUTION
 */

export function executeDiagnosticEvaluation() {
  try {
    const result = runDiagnosticEvaluation();

    applicationState.lastDiagnostic = result;

    renderDiagnosticResult(result);

    return result;
  } catch (error) {
    recordError("diagnostic-evaluation", error);

    renderDiagnosticResult({
      status: "failed",

      summary:
        "Diagnostic execution failed. Inspect the application error record.",

      timestamp: new Date().toISOString()
    });

    throw error;
  }
}

/**
 * 14 — APPLICATION EVENT WIRING
 */

function registerApplicationEvents() {
  if (typeof document === "undefined") {
    return;
  }

  registerDOMListener(
    document,
    "visibilitychange",
    () => {
      if (document.hidden) {
        stopPropagation();
      }
    }
  );

  registerDOMListener(
    window,
    "pagehide",
    () => {
      stopPropagation();
    }
  );
}

/**
 * 15 — RENDERER INITIALIZATION
 */

function initializeRenderer() {
  if (!CMG_CONFIG.renderer.enabled) {
    return createResult({
      valid: true,
      stage: "renderer",
      message: "Renderer disabled by configuration."
    });
  }

  const container = getElement(
    CMG_CONFIG.renderer.containerSelector
  );

  if (!container) {
    return createResult({
      valid: false,
      stage: "renderer",
      message: "Renderer container was not found.",
      details: {
        selector:
          CMG_CONFIG.renderer.containerSelector
      }
    });
  }

  const result = mountRenderer({
    container,
    crio: CRIO
  });

  applicationState.renderer = result;

  return createResult({
    valid: result.mounted,
    stage: "renderer",
    message: result.mounted
      ? "CRIO renderer mounted."
      : "CRIO renderer failed to mount.",
    details: result
  });
}

/**
 * 16 — CRIO INITIALIZATION
 */

function initializeCRIOEngine() {
  const result = initializeCRIO();

  return createResult({
    valid: result.valid !== false,
    stage: "crio",
    message: "CRIO initialization executed.",
    details: result
  });
}

/**
 * 17 — APPLICATION INITIALIZATION
 */

export function initializeCMG() {
  if (applicationState.initialized) {
    return createResult({
      valid: false,
      stage: "initialization",
      message: "Application is already initialized."
    });
  }

  if (applicationState.initializing) {
    return createResult({
      valid: false,
      stage: "initialization",
      message: "Application initialization is already in progress."
    });
  }

  applicationState.initializing = true;

  applicationState.errors = [];

  applicationState.warnings = [];

  try {
    const preflight = runPreflight();

    if (!preflight.valid) {
      throw new Error(
        "CMG preflight validation failed."
      );
    }

    const crioResult = initializeCRIOEngine();

    if (!crioResult.valid) {
      throw new Error(
        "CRIO initialization failed."
      );
    }

    const rendererResult = initializeRenderer();

    if (!rendererResult.valid) {
      recordWarning(
        "renderer",
        rendererResult.message
      );
    }

    registerControls();

    registerApplicationEvents();

    applicationState.initialized = true;

    applicationState.initializing = false;

    applicationState.initializationTime =
      new Date().toISOString();

    applicationState.validationResults.initialization = {
      preflight,
      crio: crioResult,
      renderer: rendererResult
    };

    if (CMG_CONFIG.propagation.automaticStart) {
      startPropagation();
    }

    return createResult({
      valid: true,
      stage: "initialization",
      message: "CMG application initialized.",
      details: {
        version: CMG_VERSION,
        applicationId: CMG_APPLICATION_ID,
        preflight,
        crio: crioResult,
        renderer: rendererResult
      }
    });

  } catch (error) {
    applicationState.initializing = false;

    recordError("initialization", error);

    unmountRenderer();

    throw error;
  }
}

/**
 * 18 — APPLICATION SNAPSHOT
 */

export function getCMGSnapshot() {
  return {
    application: {
      id: CMG_APPLICATION_ID,
      version: CMG_VERSION,
      initialized: applicationState.initialized,
      initializing: applicationState.initializing,
      shuttingDown: applicationState.shuttingDown,
      initializationTime:
        applicationState.initializationTime,
      shutdownTime:
        applicationState.shutdownTime
    },

    determinants: getDeterminantsSnapshot(),

    state: getStateSnapshot(),

    crio: getCRIOSnapshot(),

    integrity: applicationState.lastIntegrityReport,

    diagnostic: applicationState.lastDiagnostic,

    validation: applicationState.validationResults,

    errors: [...applicationState.errors],

    warnings: [...applicationState.warnings]
  };
}

/**
 * 19 — APPLICATION VALIDATION
 */

export function validateCMG() {
  const preflight = runPreflight();

  const crio = validateCRIO();

  const renderer = validateRenderer();

  const results = {
    preflight,
    crio,
    renderer
  };

  const valid =
    preflight.valid &&
    crio.valid &&
    (
      !CMG_CONFIG.renderer.enabled ||
      renderer.valid
    );

  return {
    valid,
    applicationId: CMG_APPLICATION_ID,
    version: CMG_VERSION,
    results,
    timestamp: new Date().toISOString()
  };
}

/**
 * 20 — APPLICATION SHUTDOWN
 */

export function shutdownCMG({
  reset = CMG_CONFIG.lifecycle.resetOnShutdown
} = {}) {
  if (!applicationState.initialized) {
    return createResult({
      valid: false,
      stage: "shutdown",
      message: "Application is not initialized."
    });
  }

  applicationState.shuttingDown = true;

  try {
    stopPropagation();

    for (const listener of applicationState.eventListeners) {
      listener.element.removeEventListener(
        listener.eventName,
        listener.handler
      );
    }

    applicationState.eventListeners = [];

    unmountRenderer();

    if (reset) {
      resetCRIO();
    }

    applicationState.initialized = false;

    applicationState.shuttingDown = false;

    applicationState.shutdownTime =
      new Date().toISOString();

    return createResult({
      valid: true,
      stage: "shutdown",
      message: "CMG application shutdown completed."
    });

  } catch (error) {
    applicationState.shuttingDown = false;

    recordError("shutdown", error);

    throw error;
  }
}

/**
 * 21 — AUTOMATIC STARTUP
 *
 * Startup is deliberately controlled.
 * Importing this module does not initialize CRIO.
 */

export function startCMGWhenReady() {
  if (typeof document === "undefined") {
    return createResult({
      valid: false,
      stage: "startup",
      message: "Browser document is unavailable."
    });
  }

  if (document.readyState === "loading") {
    return new Promise(resolve => {
      document.addEventListener(
        "DOMContentLoaded",
        () => {
          resolve(initializeCMG());
        },
        { once: true }
      );
    });
  }

  return initializeCMG();
}

/**
 * 22 — PUBLIC APPLICATION API
 */

export const CMGApplication = Object.freeze({
  id: CMG_APPLICATION_ID,

  version: CMG_VERSION,

  initialize: initializeCMG,

  startWhenReady: startCMGWhenReady,

  shutdown: shutdownCMG,

  preflight: runPreflight,

  validate: validateCMG,

  evaluateIntegrity: evaluateApplicationIntegrity,

  runDiagnostics: executeDiagnosticEvaluation,

  renderDiagnostics: renderDiagnosticResult,

  snapshot: getCMGSnapshot
});

export default CMGApplication;
