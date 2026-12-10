
/**
 * COMMUNITY MODERNIZATION GRID
 * P0 — APPLICATION ENTRY POINT
 *
 * Version: 0.6.0
 *
 * Responsibilities:
 * - Application initialization and shutdown
 * - CRIO orchestration
 * - Renderer lifecycle
 * - Terminal activation and propagation controls
 * - Diagnostic presentation
 * - Runtime status synchronization
 * - Explicit administrative reset
 *
 * Important:
 * Visual activity is not diagnostic evidence.
 * Structural validation is not proof of factual truth.
 */

import CRIO from "./crio.js";

import {
  mountRenderer,
  unmountRenderer,
  validateRenderer
} from "./renderer.js";

export const CMG_VERSION = "0.6.0";

export const CMG_APPLICATION_ID =
  "CMG-P0-APPLICATION-001";

export const CMG_CONFIG = Object.freeze({
  renderer: {
    enabled: true,
    containerSelector: "[data-cmg-crio]"
  },

  controls: {
    selector: "[data-cmg-action]"
  },

  status: {
    selector: ".cmg-visual-status"
  },

  startup: {
    messageSelector: "#cmg-startup-message"
  },

  diagnostics: {
    panelSelector: "[data-cmg-diagnostic-panel]",
    statusSelector: "[data-cmg-diagnostic-status]",
    timestampSelector: "[data-cmg-diagnostic-timestamp]",
    summarySelector: "[data-cmg-diagnostic-summary]"
  },

  propagation: {
    automaticStart: false
  },

  lifecycle: {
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

  renderer: null,
  crioUnsubscribe: null,

  eventListeners: [],

  errors: [],
  warnings: [],

  lastDiagnostic: null,
  lastValidation: null
};

/**
 * 02 — RESULT FACTORY
 */

function createResult({
  valid,
  stage,
  message,
  details = null
}) {
  return {
    valid: Boolean(valid),
    stage,
    message,
    details,
    timestamp: new Date().toISOString()
  };
}

/**
 * 03 — DOM UTILITIES
 */

function getElement(selector) {
  if (typeof document === "undefined") {
    return null;
  }

  return document.querySelector(selector);
}

function setText(selector, value) {
  const element = getElement(selector);

  if (element) {
    element.textContent = String(value);
  }

  return element;
}

function setStatus(state, label) {
  const element = getElement(
    CMG_CONFIG.status.selector
  );

  if (!element) return;

  element.dataset.state = state;
  element.textContent = label;
}

function setStartupMessage(message) {
  setText(
    CMG_CONFIG.startup.messageSelector,
    message
  );
}

/**
 * 04 — ERROR AND WARNING REGISTRY
 */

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
    message: String(message),
    timestamp: new Date().toISOString()
  };

  applicationState.warnings.push(record);

  return record;
}

/**
 * 05 — EVENT LISTENER REGISTRY
 */

function registerDOMListener(
  element,
  eventName,
  handler
) {
  if (!element) {
    throw new Error(
      `Cannot register ${eventName}: DOM target unavailable.`
    );
  }

  element.addEventListener(eventName, handler);

  applicationState.eventListeners.push({
    element,
    eventName,
    handler
  });

  return handler;
}

function removeApplicationListeners() {
  for (const listener of applicationState.eventListeners) {
    listener.element.removeEventListener(
      listener.eventName,
      listener.handler
    );
  }

  applicationState.eventListeners = [];
}

/**
 * 06 — CRIO STATUS SYNCHRONIZATION
 *
 * CRIO snapshots are authoritative.
 * Event notifications trigger a fresh snapshot.
 */

function synchronizeStatus() {
  const snapshot = CRIO.snapshot();

  if (!snapshot.initialized) {
    setStatus(
      "idle",
      "Not initialized"
    );

    return snapshot;
  }

  const unresolved = Array.isArray(
    snapshot.disturbances
  )
    ? snapshot.disturbances.filter(
        item => item.status !== "resolved"
      )
    : [];

  if (unresolved.length > 0) {
    setStatus(
      "disturbed",
      "Unresolved disturbance"
    );

    return snapshot;
  }

  if (snapshot.suspended) {
    setStatus(
      "suspended",
      "Suspended"
    );

    return snapshot;
  }

  if (snapshot.propagation?.active) {
    setStatus(
      "propagating",
      "Propagating"
    );

    return snapshot;
  }

  switch (snapshot.visualState) {
    case "assembling":
      setStatus(
        "assembling",
        "Assembling"
      );
      break;

    case "oversight":
      setStatus(
        "oversight",
        "Oversight"
      );
      break;

    case "degraded":
      setStatus(
        "error",
        "Degraded"
      );
      break;

    default:
      setStatus(
        snapshot.activeTerminal
          ? "sequence-ready"
          : "initialized",
        snapshot.activeTerminal
          ? `Terminal ${snapshot.activeTerminal} ready`
          : "Initialized"
      );
  }

  return snapshot;
}

function subscribeToCRIO() {
  if (applicationState.crioUnsubscribe) {
    applicationState.crioUnsubscribe();
    applicationState.crioUnsubscribe = null;
  }

  applicationState.crioUnsubscribe =
    CRIO.subscribe(() => {
      if (!applicationState.initialized) return;

      synchronizeStatus();
    });

  synchronizeStatus();
}

/**
 * 07 — INITIALIZATION PREFLIGHT
 */

function runPreflight() {
  const checks = [];

  checks.push({
    id: "DOM-001",
    valid: typeof document !== "undefined",
    message: "Browser document availability"
  });

  checks.push({
    id: "CRIO-001",
    valid:
      typeof CRIO.initialize === "function" &&
      typeof CRIO.snapshot === "function" &&
      typeof CRIO.subscribe === "function",
    message: "CRIO public API availability"
  });

  checks.push({
    id: "CRIO-002",
    valid:
      typeof CRIO.activate === "function" &&
      typeof CRIO.start === "function" &&
      typeof CRIO.stop === "function",
    message: "CRIO terminal and propagation API"
  });

  checks.push({
    id: "CRIO-003",
    valid:
      typeof CRIO.diagnose === "function" &&
      typeof CRIO.reset === "function",
    message: "CRIO diagnostic and reset API"
  });

  if (CMG_CONFIG.renderer.enabled) {
    checks.push({
      id: "RENDERER-001",
      valid:
        typeof mountRenderer === "function" &&
        typeof unmountRenderer === "function" &&
        typeof validateRenderer === "function",
      message: "Renderer public API availability"
    });

    checks.push({
      id: "RENDERER-002",
      valid: Boolean(
        getElement(
          CMG_CONFIG.renderer.containerSelector
        )
      ),
      message: "Renderer container availability"
    });
  }

  const failures = checks.filter(
    check => !check.valid
  );

  return {
    valid: failures.length === 0,
    checks,
    failures,
    timestamp: new Date().toISOString()
  };
}

/**
 * 08 — RENDERER INITIALIZATION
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
    throw new Error(
      "CRIO renderer container was not found."
    );
  }

  const result = mountRenderer({
    container,
    crio: CRIO
  });

  if (!result?.mounted) {
    throw new Error(
      "CRIO renderer did not mount successfully."
    );
  }

  applicationState.renderer = result;

  return createResult({
    valid: true,
    stage: "renderer",
    message: "CRIO renderer mounted.",
    details: result
  });
}

/**
 * 09 — CRIO INITIALIZATION
 */

function initializeCRIOEngine() {
  const result = CRIO.initialize();

  if (result?.initialized !== true) {
    const errors = Array.isArray(result?.errors)
      ? result.errors.join("; ")
      : "CRIO did not confirm initialization.";

    throw new Error(errors);
  }

  return createResult({
    valid: true,
    stage: "crio",
    message: "CRIO initialization confirmed.",
    details: {
      engine: result.engine,
      version: result.version,
      visualState: result.visualState
    }
  });
}

/**
 * 10 — TERMINAL ACTIVATION
 */

export function activateTerminal(terminal) {
  if (!applicationState.initialized) {
    throw new Error(
      "CMG must be initialized before terminal activation."
    );
  }

  try {
    const operation = CRIO.activate(terminal);

    synchronizeStatus();

    setStartupMessage(
      `Terminal ${operation.terminal} activated. ` +
      "Propagation is awaiting explicit start."
    );

    return operation;

  } catch (error) {
    recordError("terminal-activation", error);
    synchronizeStatus();

    throw error;
  }
}

/**
 * 11 — PROPAGATION CONTROL
 */

export function startPropagation(options = {}) {
  if (!applicationState.initialized) {
    throw new Error(
      "CMG must be initialized before propagation."
    );
  }

  try {
    const result = CRIO.start(options);

    synchronizeStatus();

    setStartupMessage(
      "CRIO propagation started."
    );

    return result;

  } catch (error) {
    recordError("propagation-start", error);
    synchronizeStatus();

    throw error;
  }
}

export function stopPropagation() {
  CRIO.stop();

  if (applicationState.initialized) {
    synchronizeStatus();
  }

  return createResult({
    valid: true,
    stage: "propagation",
    message: "Propagation stop requested."
  });
}

/**
 * 12 — DIAGNOSTIC PRESENTATION
 */

function renderDiagnosticResult(result) {
  const statusElement = getElement(
    CMG_CONFIG.diagnostics.statusSelector
  );

  const timestampElement = getElement(
    CMG_CONFIG.diagnostics.timestampSelector
  );

  const summaryElement = getElement(
    CMG_CONFIG.diagnostics.summarySelector
  );

  if (!result) return;

  const status =
    result.status || "not-evaluated";

  if (statusElement) {
    statusElement.textContent = status;

    statusElement.dataset.status =
      result.accepted === true
        ? "qualified"
        : result.accepted === false
          ? "degraded"
          : "not-evaluated";
  }

  if (timestampElement) {
    timestampElement.textContent =
      result.evaluatedAt ||
      result.timestamp ||
      "Timestamp unavailable";
  }

  if (summaryElement) {
    const summary = result.summary;

    if (typeof summary === "string") {
      summaryElement.textContent = summary;
    } else if (summary && typeof summary === "object") {
      summaryElement.textContent = [
        `Domains: ${summary.domainCount ?? "n/a"}`,
        `Passed: ${summary.passed ?? "n/a"}`,
        `Failed: ${summary.failed ?? "n/a"}`,
        `Errors: ${summary.errorCount ?? "n/a"}`,
        `Warnings: ${summary.warningCount ?? "n/a"}`
      ].join(" · ");
    } else {
      summaryElement.textContent =
        result.conclusion ||
        "Diagnostic evaluation completed.";
    }
  }

  applicationState.lastDiagnostic = result;
}

/**
 * 13 — DIAGNOSTIC EXECUTION
 *
 * This evaluates the integrity engine.
 * It does not convert visual activity into evidence.
 */

export function executeDiagnosticEvaluation() {
  if (!applicationState.initialized) {
    throw new Error(
      "CMG must be initialized before diagnostics."
    );
  }

  try {
    const result = CRIO.diagnose();

    renderDiagnosticResult(result);

    return result;

  } catch (error) {
    recordError("diagnostic-evaluation", error);

    renderDiagnosticResult({
      status: "failed",
      accepted: false,
      summary:
        "Diagnostic execution failed. Inspect the application error record.",
      timestamp: new Date().toISOString()
    });

    throw error;
  }
}

/**
 * 14 — ADMINISTRATIVE RESET
 *
 * The CRIO engine requires its exact confirmation token.
 * The separate state-engine history is not erased.
 */

export function resetCMG() {
  if (!applicationState.initialized) {
    throw new Error(
      "CMG must be initialized before reset."
    );
  }

  try {
    stopPropagation();

    const snapshot = CRIO.reset({
      confirmation: CRIO.id
    });

    synchronizeStatus();

    setStartupMessage(
      "CRIO orchestration reset completed. " +
      "Separate state-engine records are preserved."
    );

    return snapshot;

  } catch (error) {
    recordError("administrative-reset", error);

    throw error;
  }
}

/**
 * 15 — CONTROL EVENT DELEGATION
 */

function handleControlClick(event) {
  const target = event.target?.closest?.(
    CMG_CONFIG.controls.selector
  );

  if (!target) return;

  const action = target.dataset.cmgAction;

  try {
    switch (action) {
      case "activate-terminal":
        activateTerminal(
          target.dataset.terminal
        );
        break;

      case "start-propagation":
        startPropagation();
        break;

      case "stop-propagation":
        stopPropagation();
        break;

      case "run-diagnostics":
        executeDiagnosticEvaluation();
        break;

      case "reset-crio":
        resetCMG();
        break;

      default:
        recordWarning(
          "controls",
          `Unrecognized action: ${action}`
        );
    }
  } catch (error) {
    recordError(
      `control-${action || "unknown"}`,
      error
    );

    setStartupMessage(
      error?.message || String(error)
    );

    synchronizeStatus();

    console.error(
      "[CMG] Control operation failed:",
      error
    );
  }
}

function registerControls() {
  registerDOMListener(
    document,
    "click",
    handleControlClick
  );
}

/**
 * 16 — APPLICATION LIFECYCLE EVENTS
 */

function registerApplicationEvents() {
  registerDOMListener(
    document,
    "visibilitychange",
    () => {
      if (document.hidden) {
        stopPropagation();

        setStartupMessage(
          "Propagation stopped because the document became hidden."
        );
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
        "CMG preflight validation failed: " +
        preflight.failures
          .map(item => item.message)
          .join("; ")
      );
    }

    const crioResult = initializeCRIOEngine();

    const rendererResult = initializeRenderer();

    registerControls();

    registerApplicationEvents();

    applicationState.initialized = true;
    applicationState.initializing = false;

    applicationState.initializationTime =
      new Date().toISOString();

    subscribeToCRIO();

    if (CMG_CONFIG.propagation.automaticStart) {
      startPropagation();
    }

    setStartupMessage(
      "CMG initialization completed. " +
      "Propagation remains under explicit control."
    );

    synchronizeStatus();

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

    if (applicationState.crioUnsubscribe) {
      applicationState.crioUnsubscribe();
      applicationState.crioUnsubscribe = null;
    }

    removeApplicationListeners();

    unmountRenderer();

    applicationState.renderer = null;
    applicationState.initialized = false;

    setStatus(
      "error",
      "Initialization blocked"
    );

    setStartupMessage(
      error?.message || String(error)
    );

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

      initialized:
        applicationState.initialized,

      initializing:
        applicationState.initializing,

      shuttingDown:
        applicationState.shuttingDown,

      initializationTime:
        applicationState.initializationTime,

      shutdownTime:
        applicationState.shutdownTime
    },

    crio: CRIO.snapshot(),

    renderer: validateRenderer(),

    diagnostic:
      applicationState.lastDiagnostic,

    validation:
      applicationState.lastValidation,

    errors: [
      ...applicationState.errors
    ],

    warnings: [
      ...applicationState.warnings
    ]
  };
}

/**
 * 19 — APPLICATION VALIDATION
 */

export function validateCMG() {
  const crio = CRIO.validate();

  const renderer = CMG_CONFIG.renderer.enabled
    ? validateRenderer()
    : {
        valid: true,
        mounted: false,
        message: "Renderer disabled."
      };

  const valid =
    applicationState.initialized &&
    crio.valid &&
    renderer.valid;

  const result = {
    valid,

    applicationId: CMG_APPLICATION_ID,

    version: CMG_VERSION,

    results: {
      application: {
        initialized:
          applicationState.initialized
      },

      crio,

      renderer
    },

    timestamp: new Date().toISOString()
  };

  applicationState.lastValidation = result;

  return result;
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

    if (applicationState.crioUnsubscribe) {
      applicationState.crioUnsubscribe();

      applicationState.crioUnsubscribe = null;
    }

    removeApplicationListeners();

    unmountRenderer();

    applicationState.renderer = null;

    if (reset) {
      CRIO.reset({
        confirmation: CRIO.id
      });
    }

    applicationState.initialized = false;
    applicationState.shuttingDown = false;

    applicationState.shutdownTime =
      new Date().toISOString();

    setStatus(
      "idle",
      "Shutdown"
    );

    setStartupMessage(
      "CMG application shutdown completed."
    );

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
    return new Promise((resolve, reject) => {
      document.addEventListener(
        "DOMContentLoaded",
        () => {
          try {
            resolve(initializeCMG());
          } catch (error) {
            reject(error);
          }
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

  shutdown: shutdownCM
