assets/js/main.js lt;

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
