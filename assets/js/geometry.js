
import { terminalOrder } from "./determinants.js";

/**
 * COMMUNITY MODERNIZATION GRID
 * CRIO — Continuous Radiant Integrity Oversight
 *
 * Geometry Engine
 * Version: 0.5.0
 *
 * Responsibilities:
 * - Honeycomb topology
 * - Deterministic traversal
 * - Terminal sequencing
 * - Shield geometry
 * - Cell containment
 * - Connectivity verification
 * - Structural integrity validation
 */

export const NODE_COUNT = 8;

export const GEOMETRY_CONFIG = Object.freeze({
  version: "0.5.0",
  nodeRadius: 1,
  hexRadius: 0.5,
  minimumDistance: 0.000001,
  coordinatePrecision: 6,
  requireConnectedGraph: true,
  requireBidirectionalEdges: true
});

/**
 * Canonical node layout.
 * Coordinates are normalized.
 */

export const NODE_LAYOUT = Object.freeze([
  { id: "N0", x: 0, y: -2 },
  { id: "N1", x: 1.732, y: -1 },
  { id: "N2", x: 1.732, y: 1 },
  { id: "N3", x: 0, y: 2 },
  { id: "N4", x: -1.732, y: 1 },
  { id: "N5", x: -1.732, y: -1 },
  { id: "N6", x: 0, y: 0 },
  { id: "N7", x: 0, y: -0.95 }
].map(node => Object.freeze(node)));

/**
 * Explicit graph topology.
 * Edges are undirected.
 */

export const EDGES = Object.freeze([
  ["N0", "N1"],
  ["N1", "N2"],
  ["N2", "N3"],
  ["N3", "N4"],
  ["N4", "N5"],
  ["N5", "N0"],
  ["N0", "N6"],
  ["N1", "N6"],
  ["N2", "N6"],
  ["N3", "N6"],
  ["N4", "N6"],
  ["N5", "N6"],
  ["N0", "N7"],
  ["N6", "N7"]
].map(edge => Object.freeze(edge)));

/**
 * Terminal mapping.
 */

export const TERMINAL_MAP = Object.freeze({
  A: Object.freeze(["N0", "N1"]),
  E: Object.freeze(["N1", "N2"]),
  I: Object.freeze(["N2", "N3"]),
  O: Object.freeze(["N3", "N4"]),
  U: Object.freeze(["N4", "N5"])
});

/**
 * Basic geometry utilities.
 */

function assertFiniteNumber(value, label) {
  if (!Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number.`);
  }
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function normalizePoint(point) {
  return {
    x: Number(point.x.toFixed(
      GEOMETRY_CONFIG.coordinatePrecision
    )),
    y: Number(point.y.toFixed(
      GEOMETRY_CONFIG.coordinatePrecision
    ))
  };
}

function getNodeMap(nodes = NODE_LAYOUT) {
  return new Map(nodes.map(node => [node.id, node]));
}

/**
 * Build adjacency map.
 */

export function buildAdjacency(
  nodes = NODE_LAYOUT,
  edges = EDGES
) {
  const adjacency = new Map();

  for (const node of nodes) {
    adjacency.set(node.id, new Set());
  }

  for (const [source, target] of edges) {
    if (!adjacency.has(source) || !adjacency.has(target)) {
      throw new Error(
        `Invalid edge: ${source} -> ${target}`
      );
    }

    adjacency.get(source).add(target);
    adjacency.get(target).add(source);
  }

  return adjacency;
}

/**
 * Validate graph topology.
 */

export function validateTopology(
  nodes = NODE_LAYOUT,
  edges = EDGES
) {
  const errors = [];
  const identifiers = new Set();

  for (const node of nodes) {
    if (!node.id || identifiers.has(node.id)) {
      errors.push(`Duplicate or missing node ID: ${node.id}`);
    }

    identifiers.add(node.id);

    try {
      assertFiniteNumber(node.x, `${node.id}.x`);
      assertFiniteNumber(node.y, `${node.id}.y`);
    } catch (error) {
      errors.push(error.message);
    }
  }

  const edgeRegistry = new Set();

  for (const edge of edges) {
    if (!Array.isArray(edge) || edge.length !== 2) {
      errors.push("Malformed edge declaration.");
      continue;
    }

    const [a, b] = edge;

    if (!identifiers.has(a) || !identifiers.has(b)) {
      errors.push(`Unknown edge endpoint: ${a}, ${b}`);
      continue;
    }

    if (a === b) {
      errors.push(`Self-referencing edge: ${a}`);
      continue;
    }

    const key = [a, b].sort().join(":");

    if (edgeRegistry.has(key)) {
      errors.push(`Duplicate edge: ${key}`);
    }

    edgeRegistry.add(key);
  }

  let adjacency = new Map();

  if (errors.length === 0) {
    adjacency = buildAdjacency(nodes, edges);
  }

  return {
    valid: errors.length === 0,
    nodeCount: nodes.length,
    edgeCount: edges.length,
    adjacency,
    errors
  };
}

/**
 * Generate regular hexagon vertices.
 */

export function hexagonPoints(
  center,
  radius = GEOMETRY_CONFIG.hexRadius,
  rotation = -30
) {
  assertFiniteNumber(center.x, "center.x");
  assertFiniteNumber(center.y, "center.y");
  assertFiniteNumber(radius, "radius");
  assertFiniteNumber(rotation, "rotation");

  if (radius <= 0) {
    throw new RangeError("Radius must be positive.");
  }

  return Array.from({ length: 6 }, (_, index) => {
    const angle =
      (rotation + index * 60) * Math.PI / 180;

    return normalizePoint({
      x: center.x + radius * Math.cos(angle),
      y: center.y + radius * Math.sin(angle)
    });
  });
}

/**
 * Get hexagonal vertices for a registered node.
 */

export function getHexagonVertices(
  nodeId,
  nodes = NODE_LAYOUT,
  radius = GEOMETRY_CONFIG.hexRadius
) {
  const node = getNodeMap(nodes).get(nodeId);

  if (!node) {
    throw new Error(`Unknown geometry node: ${nodeId}`);
  }

  return hexagonPoints(node, radius);
}

/**
 * Construct an enclosing shield polygon.
 */

export function createShieldPolygon(
  nodes = NODE_LAYOUT,
  padding = 0.75
) {
  if (!nodes.length) {
    throw new Error("Cannot construct an empty shield.");
  }

  assertFiniteNumber(padding, "padding");

  if (padding < 0) {
    throw new RangeError("Padding cannot be negative.");
  }

  const minX = Math.min(...nodes.map(n => n.x));
  const maxX = Math.max(...nodes.map(n => n.x));
  const minY = Math.min(...nodes.map(n => n.y));
  const maxY = Math.max(...nodes.map(n => n.y));

  const centerX = (minX + maxX) / 2;

  return [
    { x: centerX, y: minY - padding },
    { x: maxX + padding, y: minY + padding },
    { x: maxX + padding, y: maxY - padding },
    { x: centerX, y: maxY + padding },
    { x: minX - padding, y: maxY - padding },
    { x: minX - padding, y: minY + padding }
  ].map(normalizePoint);
}

/**
 * Point-in-polygon test.
 * Includes boundary points.
 */

export function pointInPolygon(point, polygon) {
  if (!Array.isArray(polygon) || polygon.length < 3) {
    return false;
  }

  const epsilon = GEOMETRY_CONFIG.minimumDistance;

  let inside = false;

  for (
    let i = 0, j = polygon.length - 1;
    i < polygon.length;
    j = i++
  ) {
    const a = polygon[j];
    const b = polygon[i];

    const cross =
      (point.x - a.x) * (b.y - a.y) -
      (point.y - a.y) * (b.x - a.x);

    const onSegment =
      Math.abs(cross) <= epsilon &&
      point.x >= Math.min(a.x, b.x) - epsilon &&
      point.x <= Math.max(a.x, b.x) + epsilon &&
      point.y >= Math.min(a.y, b.y) - epsilon &&
      point.y <= Math.max(a.y, b.y) + epsilon;

    if (onSegment) return true;

    const intersects =
      (a.y > point.y) !== (b.y > point.y) &&
      point.x <
        ((b.x - a.x) * (point.y - a.y)) /
        (b.y - a.y) + a.x;

    if (intersects) inside = !inside;
  }

  return inside;
}

/**
 * Validate node containment within shield.
 */

export function validateCellContainment(
  nodes = NODE_LAYOUT,
  polygon = createShieldPolygon(nodes)
) {
  const errors = [];
  const results = [];

  for (const node of nodes) {
    const vertices = hexagonPoints(node);

    const contained = vertices.every(vertex =>
      pointInPolygon(vertex, polygon)
    );

    results.push({
      node: node.id,
      contained
    });

    if (!contained) {
      errors.push(
        `Cell ${node.id} exceeds shield boundary.`
      );
    }
  }

  return {
    valid: errors.length === 0,
    results,
    errors
  };
}

/**
 * Verify graph connectivity.
 */

export function validateConnectivity(
  nodes = NODE_LAYOUT,
  edges = EDGES
) {
  const errors = [];

  if (!nodes.length) {
    return {
      valid: false,
      connected: false,
      visited: [],
      errors: ["Graph contains no nodes."]
    };
  }

  const adjacency = buildAdjacency(nodes, edges);
  const visited = new Set();
  const queue = [nodes[0].id];

  while (queue.length) {
    const current = queue.shift();

    if (visited.has(current)) continue;

    visited.add(current);

    for (const neighbor of adjacency.get(current) || []) {
      if (!visited.has(neighbor)) {
        queue.push(neighbor);
      }
    }
  }

  const disconnected = nodes
    .filter(node => !visited.has(node.id))
    .map(node => node.id);

  if (disconnected.length) {
    errors.push(
      `Disconnected nodes: ${disconnected.join(", ")}`
    );
  }

  return {
    valid: errors.length === 0,
    connected: errors.length === 0,
    visited: [...visited],
    errors
  };
}

/**
 * Deterministic breadth-first traversal.
 */

export function traverse(
  startNode,
  adjacency = buildAdjacency()
) {
  if (!adjacency.has(startNode)) {
    throw new Error(`Unknown traversal origin: ${startNode}`);
  }

  const visited = new Set([startNode]);
  const queue = [startNode];
  const sequence = [];

  while (queue.length) {
    const current = queue.shift();

    sequence.push(current);

    const neighbors = [...(adjacency.get(current) || [])]
      .sort();

    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push(neighbor);
      }
    }
  }

  return sequence;
}

/**
 * Resolve a terminal into its geometric sequence.
 */

export function createTerminalSequence(letter) {
  const terminal = String(letter).toUpperCase();

  const terminalNodes = TERMINAL_MAP[terminal];

  if (!terminalNodes) {
    throw new Error(`Unsupported terminal: ${terminal}`);
  }

  const topology = validateTopology();
  const connectivity = validateConnectivity();

  if (!topology.valid || !connectivity.valid) {
    throw new Error(
      "Terminal execution blocked: invalid geometry topology."
    );
  }

  const adjacency = topology.adjacency;

  const traversal = traverse(
    terminalNodes[0],
    adjacency
  );

  const terminalSequence = [
    ...terminalNodes,
    ...traversal.filter(
      node => !terminalNodes.includes(node)
    )
  ];

  const uniqueSequence = [
    ...new Set(terminalSequence)
  ];

  return {
    terminal,
    terminalNodes: [...terminalNodes],
    sequenceId: `CRIO-${terminal}`,
    traversal: uniqueSequence,
    topologyValidated: true,
    connectivityValidated: true,
    nodeCount: uniqueSequence.length
  };
}

/**
 * Full geometry validation.
 */

export function validateGeometry() {
  const topology = validateTopology();
  const connectivity = validateConnectivity();

  const shield = createShieldPolygon();

  const containment = validateCellContainment(
    NODE_LAYOUT,
    shield
  );

  const errors = [
    ...topology.errors,
    ...connectivity.errors,
    ...containment.errors
  ];

  return {
    valid: errors.length === 0,
    topology: {
      valid: topology.valid,
      nodeCount: topology.nodeCount,
      edgeCount: topology.edgeCount
    },
    containment,
    connectivity,
    errors,
    geometry: {
      version: GEOMETRY_CONFIG.version,
      nodes: NODE_LAYOUT,
      edges: EDGES,
      shield
    }
  };
}

/**
 * Validate terminal registry compatibility.
 */

export function validateTerminalRegistry() {
  const errors = [];

  if (!Array.isArray(terminalOrder)) {
    return {
      valid: false,
      errors: ["terminalOrder must be an array."]
    };
  }

  const registered = new Set(terminalOrder);

  for (const terminal of Object.keys(TERMINAL_MAP)) {
    if (!registered.has(terminal)) {
      errors.push(
        `Terminal ${terminal} missing from determinants registry.`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Complete structural acceptance check.
 */

export function validateGeometryIntegrity() {
  const geometry = validateGeometry();
  const terminals = validateTerminalRegistry();

  return {
    valid: geometry.valid && terminals.valid,
    geometry,
    terminals,
    errors: [
      ...geometry.errors,
      ...terminals.errors
    ]
  };
  }
   
