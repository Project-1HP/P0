
/**
 * COMMUNITY MODERNIZATION GRID
 * CRIO — Continuous Radiant Integrity Oversight
 *
 * SVG Renderer
 * Version: 0.6.0
 *
 * Visual activity is not diagnostic evidence.
 */

import {
  NODE_LAYOUT,
  EDGES,
  TERMINAL_MAP,
  hexagonPoints,
  createShieldPolygon
} from "./geometry.js";

import {
  TEMPORAL_COLORS
} from "./crio.js";

export const RENDERER_VERSION = "0.6.0";

export const RENDERER_ID =
  "CMG-CRIO-SVG-RENDERER-001";

const SVG_NS = "http://www.w3.org/2000/svg";

export const RENDERER_CONFIG = Object.freeze({
  viewBox: {
    width: 1000,
    height: 800
  },

  center: {
    x: 500,
    y: 400
  },

  scale: 105,

  geometry: {
    cellRadius: 0.5,
    shieldPadding: 0.85
  },

  palette: {
    obsidian: "#090B0D",
    substrate: "#101417",
    ivory: "#E7E3D8",
    gold: "#A88A4C",
    red: "#B94A43",
    green: "#7FA58A",
    cyan: "#63BFC2",
    teal: "#398F91",
    blue: "#557EA6",
    grey: "#929B9B"
  }
});

/**
 * 01 — RENDERER STATE
 */

const rendererState = {
  mounted: false,
  container: null,
  svg: null,
  groups: {},
  crio: null,
  unsubscribe: null,
  lastSnapshot: null
};

/**
 * 02 — SVG UTILITIES
 */

function createSVGElement(name, attributes = {}) {
  const element = document.createElementNS(
    SVG_NS,
    name
  );

  for (const [key, value] of Object.entries(attributes)) {
    if (value !== undefined && value !== null) {
      element.setAttribute(key, String(value));
    }
  }

  return element;
}

function appendSVG(parent, name, attributes = {}) {
  const element = createSVGElement(name, attributes);
  parent.appendChild(element);
  return element;
}

function clearElement(element) {
  element.replaceChildren();
}

function toScreenCoordinates(point) {
  return {
    x:
      RENDERER_CONFIG.center.x +
      point.x * RENDERER_CONFIG.scale,

    y:
      RENDERER_CONFIG.center.y -
      point.y * RENDERER_CONFIG.scale
  };
}

export { toScreenCoordinates };

function polygonString(points) {
  return points.map(point => {
    const screen = toScreenCoordinates(point);
    return `${screen.x},${screen.y}`;
  }).join(" ");
}

function nodeMap() {
  return new Map(
    NODE_LAYOUT.map(node => [node.id, node])
  );
}

/**
 * 03 — SVG DEFINITIONS
 */

function createDefinitions(svg) {
  const defs = appendSVG(svg, "defs");

  const gradients = [
    {
      id: "cmg-gold-gradient",
      center: "#E5CA83",
      edge: "#A88A4C"
    },
    {
      id: "cmg-red-gradient",
      center: "#E37B6F",
      edge: "#B94A43"
    },
    {
      id: "cmg-cyan-gradient",
      center: "#9AE2DC",
      edge: "#63BFC2"
    }
  ];

  for (const gradient of gradients) {
    const radial = appendSVG(defs, "radialGradient", {
      id: gradient.id
    });

    appendSVG(radial, "stop", {
      offset: "0%",
      "stop-color": gradient.center,
      "stop-opacity": 0.9
    });

    appendSVG(radial, "stop", {
      offset: "100%",
      "stop-color": gradient.edge,
      "stop-opacity": 0
    });
  }

  const filter = appendSVG(defs, "filter", {
    id: "cmg-soft-glow",
    x: "-100%",
    y: "-100%",
    width: "300%",
    height: "300%"
  });

  appendSVG(filter, "feGaussianBlur", {
    stdDeviation: 5,
    result: "blur"
  });

  const merge = appendSVG(filter, "feMerge");

  appendSVG(merge, "feMergeNode", {
    in: "blur"
  });

  appendSVG(merge, "feMergeNode", {
    in: "SourceGraphic"
  });
}

/**
 * 04 — LAYER CONSTRUCTION
 */

function createGroups(svg) {
  const names = [
    "background",
    "perimeter",
    "substrate",
    "edges",
    "cells",
    "terminal",
    "ripples",
    "echoes",
    "disturbances",
    "control-dock",
    "oversight"
  ];

  const groups = {};

  for (const name of names) {
    groups[name] = appendSVG(svg, "g", {
      "data-layer": name
    });
  }

  return groups;
}

/**
 * 05 — STATIC GEOMETRY
 */

function renderBackground(group) {
  clearElement(group);

  appendSVG(group, "rect", {
    x: 0,
    y: 0,
    width: 1000,
    height: 800,
    fill: RENDERER_CONFIG.palette.obsidian
  });

  appendSVG(group, "rect", {
    x: 20,
    y: 20,
    width: 960,
    height: 760,
    rx: 22,
    fill: "none",
    stroke: "#252B2E",
    "stroke-width": 1
  });
}

function renderPerimeter(group) {
  clearElement(group);

  const polygon = createShieldPolygon(
    NODE_LAYOUT,
    RENDERER_CONFIG.geometry.shieldPadding
  );

  const points = polygonString(polygon);

  appendSVG(group, "polygon", {
    points,
    fill: RENDERER_CONFIG.palette.substrate,
    "fill-opacity": 0.55,
    stroke: RENDERER_CONFIG.palette.grey,
    "stroke-width": 1.3,
    "stroke-opacity": 0.45,
    class: "cmg-perimeter-envelope"
  });

  appendSVG(group, "polygon", {
    points,
    fill: "none",
    stroke: RENDERER_CONFIG.palette.gold,
    "stroke-width": 0.7,
    "stroke-opacity": 0.2,
    class: "cmg-perimeter-inlay"
  });
}

function renderSubstrate(group) {
  clearElement(group);

  for (const node of NODE_LAYOUT) {
    appendSVG(group, "polygon", {
      points: polygonString(
        hexagonPoints(
          node,
          RENDERER_CONFIG.geometry.cellRadius
        )
      ),
      fill: RENDERER_CONFIG.palette.substrate,
      stroke: "#30393B",
      "stroke-width": 1.1,
      class: "cmg-substrate-cell"
    });
  }
}

function renderEdges(group) {
  clearElement(group);

  const nodes = nodeMap();

  for (const [source, target] of EDGES) {
    const a = nodes.get(source);
    const b = nodes.get(target);

    if (!a || !b) continue;

    const start = toScreenCoordinates(a);
    const end = toScreenCoordinates(b);

    appendSVG(group, "line", {
      x1: start.x,
      y1: start.y,
      x2: end.x,
      y2: end.y,
      stroke: "#526063",
      "stroke-width": 1.6,
      "stroke-opacity": 0.65,
      class: "cmg-structural-edge",
      "data-source": source,
      "data-target": target
    });
  }
}

function renderCells(group) {
  clearElement(group);

  for (const node of NODE_LAYOUT) {
    const cell = appendSVG(group, "g", {
      class: "cmg-cell",
      "data-node": node.id
    });

    appendSVG(cell, "polygon", {
      points: polygonString(
        hexagonPoints(node, 0.5)
      ),
      fill: "#131A1D",
      stroke: "#657275",
      "stroke-width": 1.8,
      class: "cmg-cell-surface"
    });

    appendSVG(cell, "polygon", {
      points: polygonString(
        hexagonPoints(node, 0.38)
      ),
      fill: "none",
      stroke: "#394447",
      "stroke-width": 0.8,
      class: "cmg-cell-inlay"
    });

    const center = toScreenCoordinates(node);

    appendSVG(cell, "circle", {
      cx: center.x,
      cy: center.y,
      r: 3,
      fill: RENDERER_CONFIG.palette.grey,
      class: "cmg-cell-core"
    });
  }
}

function renderBase() {
  const groups = rendererState.groups;

  renderBackground(groups.background);
  renderPerimeter(groups.perimeter);
  renderSubstrate(groups.substrate);
  renderEdges(groups.edges);
  renderCells(groups.cells);
}

/**
 * 06 — TERMINAL ILLUMINATION
 */

function renderTerminal(group, terminal) {
  clearElement(group);

  if (!terminal || !TERMINAL_MAP[terminal]) {
    return;
  }

  const nodes = nodeMap();

  for (const nodeId of TERMINAL_MAP[terminal]) {
    const node = nodes.get(nodeId);

    if (!node) continue;

    const point = toScreenCoordinates(node);

    appendSVG(group, "circle", {
      cx: point.x,
      cy: point.y,
      r: 38,
      fill: "url(#cmg-gold-gradient)",
      class: "cmg-terminal-aura"
    });

    appendSVG(group, "circle", {
      cx: point.x,
      cy: point.y,
      r: 8,
      fill: RENDERER_CONFIG.palette.gold,
      filter: "url(#cmg-soft-glow)",
      class: "cmg-terminal-core"
    });
  }
}

/**
 * 07 — PROPAGATION ECHOES
 */

function renderActiveNodes(group, activeNodes = []) {
  clearElement(group);

  const nodes = nodeMap();

  for (const nodeId of activeNodes) {
    const node = nodes.get(nodeId);

    if (!node) continue;

    const center = toScreenCoordinates(node);

    appendSVG(group, "polygon", {
      points: polygonString(
        hexagonPoints(node, 0.48)
      ),
      fill: "none",
      stroke: RENDERER_CONFIG.palette.cyan,
      "stroke-width": 2,
      "stroke-opacity": 0.7,
      class: "cmg-active-echo",
      "data-node": nodeId
    });

    appendSVG(group, "circle", {
      cx: center.x,
      cy: center.y,
      r: 15,
      fill: "url(#cmg-cyan-gradient)",
      class: "cmg-propagation-glow"
    });
  }
}

/**
 * 08 — NEXUS RIPPLES
 */

function renderRipples(group, ripples = []) {
  clearElement(group);

  const now = Date.now();

  for (const ripple of ripples) {
    if (!ripple?.center) continue;

    const duration = Number(ripple.duration);

    if (!Number.isFinite(duration) || duration <= 0) {
      continue;
    }

    const age = Math.max(
      0,
      now - Number(ripple.createdAt || now)
    );

    const progress = Math.min(1, age / duration);

    if (progress >= 1) continue;

    const point = toScreenCoordinates(ripple.center);

    const intensity = Math.max(
      0,
      Math.min(1, Number(ripple.intensity) || 0)
    );

    const radius = 12 + progress * 105;
    const opacity = (1 - progress) * intensity;

    appendSVG(group, "circle", {
      cx: point.x,
      cy: point.y,
      r: radius,
      fill: "none",
      stroke: RENDERER_CONFIG.palette.cyan,
      "stroke-width": 1.4,
      "stroke-opacity": opacity,
      class: "cmg-nexus-ripple",
      "data-ripple": ripple.id
    });

    appendSVG(group, "circle", {
      cx: point.x,
      cy: point.y,
      r: radius * 0.68,
      fill: "none",
      stroke: RENDERER_CONFIG.palette.teal,
      "stroke-width": 0.8,
      "stroke-opacity": opacity * 0.55
    });
  }
}

/**
 * 09 — DISTURBANCE MARKERS
 *
 * A visual marker does not establish a measured
 * magnitude or a verified cause.
 */

function renderFork(group, disturbance) {
  const nodes = nodeMap();

  const affected = (
    disturbance.affectedNodes || []
  )
    .map(id => nodes.get(id))
    .filter(Boolean);

  const center = affected.length
    ? {
        x: affected.reduce(
          (sum, node) => sum + node.x,
          0
        ) / affected.length,

        y: affected.reduce(
          (sum, node) => sum + node.y,
          0
        ) / affected.length
      }
    : { x: 0, y: 0 };

  const point = toScreenCoordinates(center);

  const fork = appendSVG(group, "g", {
    class: "cmg-disturbance-fork",
    "data-disturbance": disturbance.id,
    transform: `translate(${point.x} ${point.y})`
  });

  const magnitude = disturbance.measuredMagnitude;

  const measured =
    magnitude !== null &&
    Number.isFinite(magnitude) &&
    Boolean(disturbance.measurementReference);

  const spread = measured
    ? Math.min(45, 16 + magnitude * 3)
    : 20;

  appendSVG(fork, "circle", {
    cx: 0,
    cy: 0,
    r: 42,
    fill: "url(#cmg-red-gradient)",
    class: "cmg-disturbance-aura"
  });

  appendSVG(fork, "path", {
    d: `
      M ${-spread} -30
      L 0 -5
      L ${spread} -30
      M 0 -5
      L 0 34
    `,
    fill: "none",
    stroke: RENDERER_CONFIG.palette.red,
    "stroke-width": 3,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    filter: "url(#cmg-soft-glow)",
    class: "cmg-red-fork"
  });

  appendSVG(fork, "circle", {
    cx: 0,
    cy: -5,
    r: 4,
    fill: RENDERER_CONFIG.palette.ivory
  });

  const label = appendSVG(fork, "text", {
    x: 0,
    y: 57,
    fill: measured
      ? RENDERER_CONFIG.palette.ivory
      : RENDERER_CONFIG.palette.red,
    "font-size": 10,
    "text-anchor": "middle",
    class: measured
      ? "cmg-measured-magnitude"
      : "cmg-unresolved-label"
  });

  label.textContent = measured
    ? `M: ${magnitude}`
    : "UNRESOLVED";
}

function renderDisturbances(group, disturbances = []) {
  clearElement(group);

  for (const disturbance of disturbances) {
    if (!disturbance || disturbance.status === "resolved") {
      continue;
    }

    renderFork(group, disturbance);
  }
}

/**
 * 10 — CONTROL DOCK
 */

function renderControlDock(group, dockNodes = []) {
  clearElement(group);

  const nodes = nodeMap();

  const validNodes = [
    ...new Set(dockNodes)
  ]
    .map(id => nodes.get(id))
    .filter(Boolean);

  if (!validNodes.length) return;

  const bounds = {
    minX: Math.min(...validNodes.map(node => node.x)),
    maxX: Math.max(...validNodes.map(node => node.x)),
    minY: Math.min(...validNodes.map(node => node.y)),
    maxY: Math.max(...validNodes.map(node => node.y))
  };

  const padding = 0.18;

  const polygon = [
    { x: bounds.minX - padding, y: bounds.minY - padding },
    { x: bounds.maxX + padding, y: bounds.minY - padding },
    { x: bounds.maxX + padding, y: bounds.maxY + padding },
    { x: bounds.minX - padding, y: bounds.maxY + padding }
  ];

  appendSVG(group, "polygon", {
    points: polygonString(polygon),
    fill: "#101719",
    "fill-opacity": 0.12,
    stroke: RENDERER_CONFIG.palette.ivory,
    "stroke-width": 1,
    "stroke-opacity": 0.45,
    class: "cmg-control-dock-envelope"
  });

  for (const node of validNodes) {
    appendSVG(group, "polygon", {
      points: polygonString(
        hexagonPoints(node, 0.46)
      ),
      fill: "none",
      stroke: RENDERER_CONFIG.palette.gold,
      "stroke-width": 1.3,
      "stroke-opacity": 0.65,
      class: "cmg-dock-cell",
      "data-node": node.id
    });
  }
}

/**
 * 11 — OVERSIGHT SURFACE
 */

function renderOversight(group, snapshot) {
  clearElement(group);

  const status = String(
    snapshot.visualState || "idle"
  ).toUpperCase();

  const terminal = snapshot.activeTerminal || "NONE";

  const label = appendSVG(group, "text", {
    x: 500,
    y: 735,
    fill: RENDERER_CONFIG.palette.ivory,
    "font-size": 13,
    "letter-spacing": 2,
    "text-anchor": "middle",
    class: "cmg-oversight-label"
  });

  label.textContent = `CRIO / ${status}`;

  const terminalLabel = appendSVG(group, "text", {
    x: 500,
    y: 757,
    fill: RENDERER_CONFIG.palette.grey,
    "font-size": 10,
    "text-anchor": "middle"
  });

  terminalLabel.textContent = `TERMINAL ${terminal}`;
}

/**
 * 12 — SNAPSHOT NORMALIZATION
 */

function normalizeSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object") {
    throw new TypeError(
      "CRIO snapshot must be an object."
    );
  }

  return {
    ...snapshot,

    propagation: {
      activeNodes: Array.isArray(
        snapshot.propagation?.activeNodes
      )
        ? snapshot.propagation.activeNodes
        : []
    },

    controlDock: {
      nodes: Array.isArray(snapshot.controlDock?.nodes)
        ? snapshot.controlDock.nodes
        : []
    },

    disturbances: Array.isArray(snapshot.disturbances)
      ? snapshot.disturbances
      : [],

    ripples: Array.isArray(snapshot.ripples)
      ? snapshot.ripples
      : []
  };
}

/**
 * 13 — COMPLETE SNAPSHOT RENDER
 */

export function renderSnapshot(snapshot) {
  if (!rendererState.mounted) {
    throw new Error(
      "Renderer must be mounted before rendering."
    );
  }

  const normalized = normalizeSnapshot(snapshot);

  rendererState.lastSnapshot = normalized;

  const groups = rendererState.groups;

  renderTerminal(
    groups.terminal,
    normalized.activeTerminal
  );

  renderActiveNodes(
    groups.echoes,
    normalized.propagation.activeNodes
  );

  renderRipples(
    groups.ripples,
    normalized.ripples
  );

  renderDisturbances(
    groups.disturbances,
    normalized.disturbances
  );

  renderControlDock(
    groups["control-dock"],
    normalized.controlDock.nodes
  );

  renderOversight(
    groups.oversight,
    normalized
  );

  const transition = normalized.visualState || "idle";

  rendererState.svg.setAttribute(
    "data-transition",
    transition
  );

  rendererState.svg.setAttribute(
    "data-visual-state",
    transition
  );

  return normalized;
}

/**
 * 14 — EVENT SYNCHRONIZATION
 *
 * The event is a notification. The CRIO snapshot
 * remains the authoritative rendering input.
 */

function handleCRIOEvent(event) {
  if (!rendererState.mounted) return;

  if (!event || typeof event.type !== "string") {
    return;
  }

  try {
    const snapshot = rendererState.crio.snapshot();

    renderSnapshot(snapshot);
  } catch (error) {
    console.error(
      "CMG renderer synchronization failed:",
      error
    );
  }
}

/**
 * 15 — ACCESSIBILITY
 */

function configureAccessibility(svg) {
  svg.setAttribute("role", "img");

  svg.setAttribute(
    "aria-label",
    "Community Modernization Grid CRIO geometric oversight visualization."
  );

  svg.setAttribute("focusable", "false");

  appendSVG(svg, "title").textContent =
    "CMG Continuous Radiant Integrity Oversight";

  appendSVG(svg, "desc").textContent =
    "A geometric honeycomb visualization showing terminal activation, propagation, control dock assembly, and unresolved disturbances.";
}

/**
 * 16 — MOUNT
 */

export function mountRenderer({
  container,
  crio,
  className = "cmg-crio-renderer"
} = {}) {
  if (!container || typeof container.appendChild !== "function") {
    throw new TypeError(
      "A valid renderer container is required."
    );
  }

  if (
    !crio ||
    typeof crio.subscribe !== "function" ||
    typeof crio.snapshot !== "function"
  ) {
    throw new TypeError(
      "CRIO must expose subscribe() and snapshot()."
    );
  }

  if (rendererState.mounted) {
    unmountRenderer();
  }

  const svg = createSVGElement("svg", {
    xmlns: SVG_NS,
    viewBox: "0 0 1000 800",
    preserveAspectRatio: "xMidYMid meet",
    class: className,
    "data-renderer": RENDERER_ID
  });

  createDefinitions(svg);

  const groups = createGroups(svg);

  configureAccessibility(svg);

  rendererState.container = container;
  rendererState.svg = svg;
  rendererState.groups = groups;
  rendererState.crio = crio;

  container.appendChild(svg);

  rendererState.mounted = true;

  renderBase();

  const initialSnapshot = crio.snapshot();

  renderSnapshot(initialSnapshot);

  const unsubscribe = crio.subscribe(handleCRIOEvent);

  rendererState.unsubscribe =
    typeof unsubscribe === "function"
      ? unsubscribe
      : null;

  return {
    mounted: true,
    renderer: RENDERER_ID,
    version: RENDERER_VERSION,
    snapshotRendered: true
  };
}

/**
 * 17 — UNMOUNT
 */

export function unmountRenderer() {
  if (rendererState.unsubscribe) {
    rendererState.unsubscribe();
  }

  rendererState.unsubscribe = null;

  if (rendererState.svg?.parentNode) {
    rendererState.svg.parentNode.removeChild(
      rendererState.svg
    );
  }

  rendererState.mounted = false;
  rendererState.container = null;
  rendererState.svg = null;
  rendererState.groups = {};
  rendererState.crio = null;
  rendererState.lastSnapshot = null;

  return {
    mounted: false,
    renderer: RENDERER_ID
  };
}

/**
 * 18 — VALIDATION
 */

export function validateRenderer() {
  const errors = [];
  const warnings = [];

  if (!rendererState.mounted) {
    errors.push("Renderer is not mounted.");
  }

  if (!rendererState.container) {
    errors.push("Renderer container is unavailable.");
  }

  if (!rendererState.svg) {
    errors.push("SVG root is unavailable.");
  }

  if (!rendererState.crio) {
    errors.push("CRIO instance is unavailable.");
  }

  if (
    rendererState.mounted &&
    rendererState.svg &&
    !rendererState.svg.isConnected
  ) {
    warnings.push(
      "Renderer SVG is not connected to the document."
    );
  }

  if (
    rendererState.mounted &&
    !rendererState.unsubscribe
  ) {
    warnings.push(
      "CRIO subscription disposer was not returned."
    );
  }

  return {
    valid: errors.length === 0,
    renderer: RENDERER_ID,
    version: RENDERER_VERSION,
    mounted: rendererState.mounted,
    errors,
    warnings
  };
}

/**
 * 19 — PUBLIC RENDERER API
 */

export const CMGRenderer = Object.freeze({
  id: RENDERER_ID,
  version: RENDERER_VERSION,
  mount: mountRenderer,
  unmount: unmountRenderer,
  render: renderSnapshot,
  validate: validateRenderer,
  coordinates: toScreenCoordinates
});

export default CMGRenderer;
