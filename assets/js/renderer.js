
/**
 * COMMUNITY MODERNIZATION GRID
 * CRIO — Continuous Radiant Integrity Oversight
 *
 * SVG Geometry Renderer
 * Version: 0.5.0
 *
 * Responsibilities:
 * - Obsidian honeycomb substrate
 * - Physical geometric transitions
 * - Terminal illumination
 * - Red-fork disturbance geometry
 * - Nexus ripple rendering
 * - Honeycomb echo propagation
 * - Dynamic control-dock assembly
 * - Oversight surface
 * - Perimeter envelope
 * - Accessible visual representation
 *
 * Visual activity is never diagnostic evidence.
 */

import {
  NODE_LAYOUT,
  EDGES,
  hexagonPoints,
  createShieldPolygon
} from "./geometry.js";

import {
  TEMPORAL_COLORS,
  CRIO_VISUAL_STATES
} from "./crio.js";

export const RENDERER_VERSION = "0.5.0";

export const RENDERER_ID =
  "CMG-CRIO-SVG-RENDERER-001";

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * 00 — RENDERER CONFIGURATION
 */

export const RENDERER_CONFIG = Object.freeze({
  viewBox: {
    width: 1000,
    height: 800
  },

  scale: 105,

  center: {
    x: 500,
    y: 400
  },

  geometry: {
    cellRadius: 0.5,
    shieldPadding: 0.85,
    edgeWidth: 2,
    cellWidth: 1.8
  },

  animation: {
    enabled: true,
    duration: 420,
    rippleDuration: 900,
    dockDuration: 600,
    reducedMotionRespect: true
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
 * 01 — RENDERER REGISTRY
 */

const rendererState = {
  mounted: false,
  initialized: false,
  container: null,
  svg: null,
  groups: {},
  unsubscribe: null,
  activeTerminal: null,
  activeNodes: new Set(),
  disturbances: new Map(),
  ripples: new Map(),
  dockNodes: [],
  lastSnapshot: null
};

/**
 * 02 — SVG ELEMENT FACTORY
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

/**
 * 03 — COORDINATE TRANSFORMATION
 */

export function toScreenCoordinates(point) {
  const { width, height } = RENDERER_CONFIG.viewBox;

  const scale = RENDERER_CONFIG.scale;

  return {
    x: RENDERER_CONFIG.center.x + point.x * scale,

    y: RENDERER_CONFIG.center.y - point.y * scale
  };
}

function polygonString(points) {
  return points
    .map(point => {
      const screen = toScreenCoordinates(point);

      return `${screen.x},${screen.y}`;
    })
    .join(" ");
}

/**
 * 04 — COLOR RESOLUTION
 */

function resolveColor(name) {
  return (
    TEMPORAL_COLORS[name]?.hex ||
    RENDERER_CONFIG.palette.grey
  );
}

/**
 * 05 — SVG DEFINITION REGISTRY
 */

function createDefinitions(svg) {
  const defs = appendSVG(svg, "defs");

  const goldGradient = appendSVG(
    defs,
    "radialGradient",
    {
      id: "cmg-gold-gradient"
    }
  );

  appendSVG(goldGradient, "stop", {
    offset: "0%",
    "stop-color": "#E5CA83",
    "stop-opacity": 0.95
  });

  appendSVG(goldGradient, "stop", {
    offset: "55%",
    "stop-color": "#A88A4C",
    "stop-opacity": 0.55
  });

  appendSVG(goldGradient, "stop", {
    offset: "100%",
    "stop-color": "#A88A4C",
    "stop-opacity": 0
  });

  const redGradient = appendSVG(
    defs,
    "radialGradient",
    {
      id: "cmg-red-gradient"
    }
  );

  appendSVG(redGradient, "stop", {
    offset: "0%",
    "stop-color": "#E37B6F",
    "stop-opacity": 0.9
  });

  appendSVG(redGradient, "stop", {
    offset: "100%",
    "stop-color": "#B94A43",
    "stop-opacity": 0
  });

  const cyanGradient = appendSVG(
    defs,
    "radialGradient",
    {
      id: "cmg-cyan-gradient"
    }
  );

  appendSVG(cyanGradient, "stop", {
    offset: "0%",
    "stop-color": "#9AE2DC",
    "stop-opacity": 0.7
  });

  appendSVG(cyanGradient, "stop", {
    offset: "100%",
    "stop-color": "#63BFC2",
    "stop-opacity": 0
  });

  const filter = appendSVG(defs, "filter", {
    id: "cmg-soft-glow",
    x: "-100%",
    y: "-100%",
    width: "300%",
    height: "300%"
  });

  appendSVG(filter, "feGaussianBlur", {
    stdDeviation: "5",
    result: "blur"
  });

  const merge = appendSVG(filter, "feMerge");

  appendSVG(merge, "feMergeNode", {
    in: "blur"
  });

  appendSVG(merge, "feMergeNode", {
    in: "SourceGraphic"
  });

  const clip = appendSVG(defs, "clipPath", {
    id: "cmg-shield-clip"
  });

  return {
    defs,
    clip,
    goldGradient,
    redGradient,
    cyanGradient
  };
}

/**
 * 06 — SVG GROUP CONSTRUCTION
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
    "oversight",
    "labels"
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
 * 07 — BACKGROUND
 */

function renderBackground(group) {
  group.replaceChildren();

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
    "stroke-width": 1,
    opacity: 0.75
  });
}

/**
 * 08 — PERIMETER ENVELOPE
 */

function renderPerimeter(group) {
  group.replaceChildren();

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

/**
 * 09 — HONEYCOMB SUBSTRATE
 */

function renderSubstrate(group) {
  group.replaceChildren();

  for (const node of NODE_LAYOUT) {
    const vertices = hexagonPoints(
      node,
      RENDERER_CONFIG.geometry.cellRadius
    );

    appendSVG(group, "polygon", {
      points: polygonString(vertices),
      fill: RENDERER_CONFIG.palette.substrate,
      stroke: "#30393B",
      "stroke-width": 1.1,
      opacity: 0.8,
      class: "cmg-substrate-cell"
    });
  }
}

/**
 * 10 — STRUCTURAL EDGES
 */

function renderEdges(group) {
  group.replaceChildren();

  const nodeMap = new Map(
    NODE_LAYOUT.map(node => [node.id, node])
  );

  for (const [source, target] of EDGES) {
    const a = toScreenCoordinates(
      nodeMap.get(source)
    );

    const b = toScreenCoordinates(
      nodeMap.get(target)
    );

    appendSVG(group, "line", {
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      stroke: "#526063",
      "stroke-width": 1.6,
      "stroke-opacity": 0.65,
      class: "cmg-structural-edge",
      "data-source": source,
      "data-target": target
    });
  }
}

/**
 * 11 — CELL CONSTRUCTION
 */

function createCell(node) {
  const group = createSVGElement("g", {
    class: "cmg-cell",
    "data-node": node.id
  });

  const vertices = hexagonPoints(
    node,
    RENDERER_CONFIG.geometry.cellRadius
  );

  appendSVG(group, "polygon", {
    points: polygonString(vertices),
    fill: "#131A1D",
    stroke: "#657275",
    "stroke-width": 1.8,
    class: "cmg-cell-surface"
  });

  appendSVG(group, "polygon", {
    points: polygonString(
      hexagonPoints(node, 0.38)
    ),
    fill: "none",
    stroke: "#394447",
    "stroke-width": 0.8,
    class: "cmg-cell-inlay"
  });

  const center = toScreenCoordinates(node);

  appendSVG(group, "circle", {
    cx: center.x,
    cy: center.y,
    r: 3,
    fill: "#929B9B",
    class: "cmg-cell-core"
  });

  return group;
}

function renderCells(group) {
  group.replaceChildren();

  for (const node of NODE_LAYOUT) {
    group.appendChild(createCell(node));
  }
}

/**
 * 12 — TERMINAL ILLUMINATION
 */

function renderTerminal(group, terminal) {
  group.replaceChildren();

  if (!terminal) return;

  const terminalNodes = {
    A: ["N0", "N1"],
    E: ["N1", "N2"],
    I: ["N2", "N3"],
    O: ["N3", "N4"],
    U: ["N4", "N5"]
  };

  const nodes = terminalNodes[terminal] || [];

  const nodeMap = new Map(
    NODE_LAYOUT.map(node => [node.id, node])
  );

  for (const nodeId of nodes) {
    const point = toScreenCoordinates(
      nodeMap.get(nodeId)
    );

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
 * 13 — ACTIVE HONEYCOMB PROPAGATION
 */

function renderActiveNodes(group, activeNodes) {
  group.replaceChildren();

  const nodeMap = new Map(
    NODE_LAYOUT.map(node => [node.id, node])
  );

  for (const nodeId of activeNodes) {
    const node = nodeMap.get(nodeId);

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
      class: "cmg-active-echo"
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
 * 14 — NEXUS RIPPLE
 */

function renderRipples(group, ripples) {
  group.replaceChildren();

  for (const ripple of ripples) {
    const center = toScreenCoordinates(
      ripple.center
    );

    const age = Math.max(
      0,
      Date.now() - ripple.createdAt
    );

    const progress = Math.min(
      1,
      age / ripple.duration
    );

    const radius = 12 + progress * 105;

    const opacity =
      (1 - progress) * ripple.intensity;

    appendSVG(group, "circle", {
      cx: center.x,
      cy: center.y,
      r: radius,
      fill: "none",
      stroke: RENDERER_CONFIG.palette.cyan,
      "stroke-width": 1.4,
      "stroke-opacity": opacity,
      class: "cmg-nexus-ripple"
    });

    appendSVG(group, "circle", {
      cx: center.x,
      cy: center.y,
      r: radius * 0.68,
      fill: "none",
      stroke: RENDERER_CONFIG.palette.teal,
      "stroke-width": 0.8,
      "stroke-opacity": opacity * 0.55
    });
  }
}

/**
 * 15 — RED-FORK GEOMETRY
 *
 * Fork appearance is a visual disturbance marker.
 * Magnitude is shown only when supplied by
 * a measurement-backed disturbance record.
 */

function renderFork(group, disturbance) {
  const affected = disturbance.affectedNodes || [];

  const nodeMap = new Map(
    NODE_LAYOUT.map(node => [node.id, node])
  );

  const validNodes = affected
    .map(id => nodeMap.get(id))
    .filter(Boolean);

  const center = validNodes.length
    ? {
        x: validNodes.reduce((sum, node) => sum + node.x, 0) /
          validNodes.length,

        y: validNodes.reduce((sum, node) => sum + node.y, 0) /
          validNodes.length
      }
    : { x: 0, y: 0 };

  const point = toScreenCoordinates(center);

  const fork = createSVGElement("g", {
    class: "cmg-disturbance-fork",
    "data-disturbance": disturbance.id,
    transform: `translate(${point.x} ${point.y})`
  });

  const magnitude =
    disturbance.measuredMagnitude;

  const measured = magnitude !== null &&
    Number.isFinite(magnitude);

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

  if (measured) {
    const label = appendSVG(fork, "text", {
      x: 0,
      y: 57,
      fill: RENDERER_CONFIG.palette.ivory,
      "font-size": 11,
      "text-anchor": "middle",
      class: "cmg-measured-magnitude"
    });

    label.textContent = `M: ${magnitude}`;
  } else {
    const label = appendSVG(fork, "text", {
      x: 0,
      y: 57,
      fill: RENDERER_CONFIG.palette.red,
      "font-size": 10,
      "text-anchor": "middle"
    });

    label.textContent = "UNRESOLVED";
  }

  return fork;
}

/**
 * 16 — DISTURBANCE RENDERING
 */

function renderDisturbances(group, disturbances) {
  group.replaceChildren();

  for (const disturbance of disturbances) {
    if (disturbance.status === "resolved") {
      continue;
    }

    group.appendChild(
      renderFork(group, disturbance)
    );
  }
}

/**
 * 17 — CONTROL DOCK
 *
 * The dock uses the actual propagated nodes.
 * It does not introduce unrelated abstract geometry.
 */

function renderControlDock(group, dockNodes) {
  group.replaceChildren();

  if (!dockNodes.length) return;

  const nodeMap = new Map(
    NODE_LAYOUT.map(node => [node.id, node])
  );

  const validNodes = dockNodes
    .map(id => nodeMap.get(id))
    .filter(Boolean);

  const bounds = {
    minX: Math.min(...validNodes.map(n => n.x)),
    maxX: Math.max(...validNodes.map(n => n.x)),
    minY: Math.min(...validNodes.map(n => n.y)),
    maxY: Math.max(...validNodes.map(n => n.y))
  };

  const padding = 0.18;

  const dockPolygon = [
    { x: bounds.minX - padding, y: bounds.minY - padding },
    { x: bounds.maxX + padding, y: bounds.minY - padding },
    { x: bounds.maxX + padding, y: bounds.maxY + padding },
    { x: bounds.minX - padding, y: bounds.maxY + padding }
  ];

  appendSVG(group, "polygon", {
    points: polygonString(dockPolygon),
    fill: "#101719",
    "fill-opacity": 0.12,
    stroke: RENDERER_CONFIG.palette.ivory,
    "stroke-width": 1,
    "stroke-opacity": 0.45,
    class: "cmg-control-dock-envelope"
  });

  for (const nodeId of dockNodes) {
    const node = nodeMap.get(nodeId);

    if (!node) continue;

    appendSVG(group, "polygon", {
      points: polygonString(
        hexagonPoints(node, 0.46)
      ),
      fill: "none",
      stroke: RENDERER_CONFIG.palette.gold,
      "stroke-width": 1.3,
      "stroke-opacity": 0.65,
      class: "cmg-dock-cell"
    });
  }
}

/**
 * 18 — OVERSIGHT SURFACE
 */

function renderOversight(group, snapshot) {
  group.replaceChildren();

  const status = snapshot.visualState || "idle";

  const label = appendSVG(group, "text", {
    x: 500,
    y: 735,
    fill: RENDERER_CONFIG.palette.ivory,
    "font-size": 13,
    "letter-spacing": 2,
    "text-anchor": "middle",
    class: "cmg-oversight-label"
  });

  label.textContent =
    `CRIO / ${String(status).toUpperCase()}`;

  const terminal = snapshot.activeTerminal || "NONE";

  const terminalLabel = appendSVG(group, "text", {
    x: 500,
    y: 757,
    fill: RENDERER_CONFIG.palette.grey,
    "font-size": 10,
    "text-anchor": "middle"
  });

  terminalLabel.textContent =
    `TERMINAL ${terminal}`;
}

/**
 * 19 — ACCESSIBILITY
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
    "An interactive honeycomb geometry visualization showing terminal utilization, structural propagation, and unresolved disturbances.";
}

/**
 * 20 — BASE RENDER
 */

function renderBase() {
  const groups = rendererState.groups;

  renderBackground(groups.background);

  renderPerimeter(groups.perimeter);

  renderSubstrate(groups.substrate);

  renderEdges(groups.edges);

  renderCells(groups.cells);
}

/**
 * 21 — COMPLETE SNAPSHOT RENDER
 */

export function renderSnapshot(snapshot) {
  if (!rendererState.mounted) {
    throw new Error(
      "Renderer must be mounted before rendering."
    );
  }

  rendererState.lastSnapshot = snapshot;

  const groups = rendererState.groups;

  renderTerminal(
    groups.terminal,
    snapshot.activeTerminal
  );

  renderActiveNodes(
    groups.echoes,
    snapshot.propagation?.activeNodes || []
  );

  renderRipples(
    groups.ripples,
    snapshot.ripples || []
  );

  renderDisturbances(
    groups.disturbances,
    snapshot.disturbances || []
  );

  renderControlDock(
    groups["control-dock"],
    snapshot.controlDock?.nodes || []
  );

  renderOversight(
    groups.oversight,
    snapshot
  );

  rendererState.activeTerminal =
    snapshot.activeTerminal;

  rendererState.activeNodes = new Set(
    snapshot.propagation?.activeNodes || []
  );

  return snapshot;
}

/**
 * 22 — CRIO EVENT HANDLER
 */

function handleCRIOEvent(event) {
  const groups = rendererState.groups;

  switch (event.type) {
    case "TERMINAL_ACTIVATED":
      rendererState.activeTerminal =
        event.payload.operation.terminal;

      renderTerminal(
        groups.terminal,
        rendererState.activeTerminal
      );

      break;

    case "HONEYCOMB_NODE_ACTIVATED": {
      rendererState.activeNodes.add(
        event.payload.nodeId
      );

      renderActiveNodes(
        groups.echoes,
        rendererState.activeNodes
      );

      break;
    }

    case "NEXUS_RIPPLE_CREATED":
      renderRipples(
        groups.ripples,
        [...rendererState.ripples.values()]
      );

      break;

    case "DISTURBANCE_REGISTERED":
      rendererState.disturbances.set(
        event.payload.disturbance.id,
        event.payload.disturbance
      );

      renderDisturbances(
        groups.disturbances,
        [...rendererState.disturbances.values()]
      );

      break;

    case "DISTURBANCE_RESOLVED":
      rendererState.disturbances.set(
        event.payload.disturbance.id,
        event.payload.disturbance
      );

      renderDisturbances(
        groups.disturbances,
        [...rendererState.disturbances.values()]
      );

      break;

    case "CONTROL_DOCK_ASSEMBLED":
      renderControlDock(
        groups["control-dock"],
        event.payload.nodes
      );

      break;

    case "CRIO_RESET":
      rendererState.activeNodes.clear();
      rendererState.disturbances.clear();
      rendererState.ripples.clear();

      renderSnapshot({
        visualState: "idle",
        activeTerminal: null,
        propagation: {
          activeNodes: []
        },
        controlDock: {
          nodes: []
        },
        disturbances: [],
        ripples: []
      });

      break;

    default:
      break;
  }

  if (rendererState.lastSnapshot) {
    renderOversight(
      groups.oversight,
      {
        ...rendererState.lastSnapshot,
        visualState: event.visualState,
        activeTerminal: event.activeTerminal
      }
    );
  }
}

/**
 * 23 — MOUNT RENDERER
 *
 * Requires a valid DOM container and CRIO instance.
 */

export function mountRenderer({
  container,
  crio,
  className = "cmg-crio-renderer"
} = {}) {
  if (!container || typeof container.appendChild !== "function") {
    throw new TypeError(
      "A valid DOM contai
