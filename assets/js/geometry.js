
import { terminalOrder } from "./determinants.js";

/**
 * COMMUNITY MODERNIZATION GRID
 * CRIO — Continuous Radiant Integrity Oversight
 *
 * Geometry Engine
 * Version: 0.6.0
 *
 * Responsibilities:
 * - Honeycomb topology
 * - Deterministic traversal
 * - Terminal sequencing
 * - Shield geometry
 * - Cell containment
 * - Cell separation
 * - Connectivity verification
 * - Structural integrity validation
 *
 * Geometry validation does not establish
 * diagnostic or evidentiary truth.
 */

export const NODE_COUNT = 8;

export const GEOMETRY_CONFIG = Object.freeze({
  version: "0.6.0",

  nodeRadius: 1,

  hexRadius: 0.5,

  minimumDistance: 0.000001,

  minimumCellCenterDistance: 1.0,

  coordinatePrecision: 6,

  requireConnectedGraph: true,

  requireBidirectionalEdges: true
});

/**
 * 01 — CANONICAL NODE LAYOUT
 *
 * N0–N5: outer hexagonal ring.
 * N6: central node.
 * N7: additional lower extension node.
 *
 * N7 is separated from N0 and N6.
 */

export const NODE_LAYOUT = Object.freeze([
  { id: "N0", x: 0, y: -2 },
  { id: "N1", x: 1.732, y: -1 },
  { id: "N2", x: 1.732, y: 1 },
  { id: "N3", x: 0, y: 2 },
  { id: "N4", x: -1.732, y: 1 },
  { id: "N5", x: -1.732, y: -1 },
  { id: "N6", x: 0, y: 0 },
  { id: "N7", x: 0, y: -3.2 }
].map(node => Object.freeze(node)));

/**
 * 02 — EXPLICIT GRAPH TOPOLOGY
 *
 * Edges are undirected.
 * Every edge must reference registered nodes.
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

  ["N0", "N7"]
].map(edge => Object.freeze(edge)));

/**
 * 03 — TERMINAL MAPPING
 *
 * Existing A/E/I/O/U mappings are preserved.
 */

export const TERMINAL_MAP = Object.freeze({
  A: Object.freeze(["N0", "N1"]),
  E: Object.freeze(["N1", "N2"]),
  I: Object.freeze(["N2", "N3"]),
  O: Object.freeze(["N3", "N4"]),
  U: Object.freeze(["N4", "N5"])
});

/**
 * 04 — BASIC GEOMETRY UTILITIES
 */

function assertFiniteNumber(value, label) {
  if (!Number.isFinite(value)) {
    throw new TypeError(
      `${label} must be a finite number.`
    );
  }
}

function distance(a, b) {
  return Math.hypot(
    a.x - b.x,
    a.y - b.y
  );
}

function normalizePoint(point) {
  return {
    x: Number(
      point.x.toFixed(
        GEOMETRY_CONFIG.coordinatePrecision
      )
    ),

    y: Number(
      point.y.toFixed(
        GEOMETRY_CONFIG.coordinatePrecision
      )
    )
  };
}

function getNodeMap(nodes = NODE_LAYOUT) {
  return new Map(
    nodes.map(node => [node.id, node])
  );
}

/**
 * 05 — BUILD ADJACENCY MAP
 */

export function buildAdjacency(
  nodes = NODE_LAYOUT,
  edges = EDGES
) {
  const adjacency = new Map();

  for (const node of nodes) {
    adjacency.set(
      node.id,
      new Set()
    );
  }

  for (const edge of edges) {
    if (!Array.isArray(edge) || edge.length !== 2) {
      throw new Error(
        "Malformed edge declaration."
      );
    }

    const [source, target] = edge;

    if (
      !adjacency.has(source) ||
      !adjacency.has(target)
    ) {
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
 * 06 — VALIDATE GRAPH TOPOLOGY
 */

export function validateTopology(
  nodes = NODE_LAYOUT,
  edges = EDGES
) {
  const errors = [];
  const identifiers = new Set();
  const edgeRegistry = new Set();

  for (const node of nodes) {
    if (!node.id || identifiers.has(node.id)) {
      errors.push(
        `Duplicate or missing node ID: ${node.id}`
      );
    }

    identifiers.add(node.id);

    try {
      assertFiniteNumber(
        node.x,
        `${node.id}.x`
      );

      assertFiniteNumber(
        node.y,
        `${node.id}.y`
      );
    } catch (error) {
      errors.push(error.message);
    }
  }

  for (const edge of edges) {
    if (!Array.isArray(edge) || edge.length !== 2) {
      errors.push(
        "Malformed edge declaration."
      );

      continue;
    }

    const [a, b] = edge;

    if (
      !identifiers.has(a) ||
      !identifiers.has(b)
    ) {
      errors.push(
        `Unknown edge endpoint: ${a}, ${b}`
      );

      continue;
    }

    if (a === b) {
      errors.push(
        `Self-referencing edge: ${a}`
      );

      continue;
    }

    const key = [a, b]
      .sort()
      .join(":");

    if (edgeRegistry.has(key)) {
      errors.push(
        `Duplicate edge: ${key}`
      );
    }

    edgeRegistry.add(key);
  }

  let adjacency = new Map();

  if (errors.length === 0) {
    adjacency = buildAdjacency(
      nodes,
      edges
    );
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
 * 07 — GENERATE HEXAGON VERTICES
 */

export function hexagonPoints(
  center,
  radius = GEOMETRY_CONFIG.hexRadius,
  rotation = -30
) {
  assertFiniteNumber(
    center.x,
    "center.x"
  );

  assertFiniteNumber(
    center.y,
    "center.y"
  );

  assertFiniteNumber(
    radius,
    "radius"
  );

  assertFiniteNumber(
    rotation,
    "rotation"
  );

  if (radius <= 0) {
    throw new RangeError(
      "Radius must be positive."
    );
  }

  return Array.from(
    { length: 6 },
    (_, index) => {
      const angle =
        (rotation + index * 60) *
        Math.PI / 180;

      return normalizePoint({
        x:
          center.x +
          radius * Math.cos(angle),

        y:
          center.y +
          radius * Math.sin(angle)
      });
    }
  );
}

/**
 * 08 — GET REGISTERED HEXAGON VERTICES
 */

export function getHexagonVertices(
  nodeId,
  nodes = NODE_LAYOUT,
  radius = GEOMETRY_CONFIG.hexRadius
) {
  const node = getNodeMap(nodes).get(nodeId);

  if (!node) {
    throw new Error(
      `Unknown geometry node: ${nodeId}`
    );
  }

  return hexagonPoints(
    node,
    radius
  );
}

/**
 * 09 — CREATE SHIELD POLYGON
 */

export function createShieldPolygon(
  nodes = NODE_LAYOUT,
  padding = 0.75
) {
  if (!nodes.length) {
    throw new Error(
      "Cannot construct an empty shield."
    );
  }

  assertFiniteNumber(
    padding,
    "padding"
  );

  if (padding < 0) {
    throw new RangeError(
      "Padding cannot be negative."
    );
  }

  const minX = Math.min(
    ...nodes.map(node => node.x)
  );

  const maxX = Math.max(
    ...nodes.map(node => node.x)
  );

  const minY = Math.min(
    ...nodes.map(node => node.y)
  );

  const maxY = Math.max(
    ...nodes.map(node => node.y)
  );

  const centerX =
    (minX + maxX) / 2;

  return [
    {
      x: centerX,
      y: minY - padding
    },

    {
      x: maxX + padding,
      y: minY + padding
    },

    {
      x: maxX + padding,
      y: maxY - padding
    },

    {
      x: centerX,
      y: maxY + padding
    },

    {
      x: minX - padding,
      y: maxY - padding
    },

    {
      x: minX - padding,
      y: minY + padding
    }
  ].map(normalizePoint);
}

/**
 * 10 — POINT-IN-POLYGON TEST
 *
 * Boundary points are included.
 */

export function pointInPolygon(
  point,
  polygon
) {
  if (
    !Array.isArray(polygon) ||
    polygon.length < 3
  ) {
    return false;
  }

  const epsilon =
    GEOMETRY_CONFIG.minimumDistance;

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

    if (onSegment) {
      return true;
    }

    const intersects =
      (a.y > point.y) !==
        (b.y > point.y) &&
      point.x <
        (
          (b.x - a.x) *
          (point.y - a.y)
        ) /
        (b.y - a.y) +
        a.x;

    if (intersects) {
      inside = !inside;
    }
  }

  return inside;
}

/**
 * 11 — VALIDATE CELL CONTAINMENT
 */

export function validateCellContainment(
  nodes = NODE_LAYOUT,
  polygon = createShieldPolygon(nodes)
) {
  const errors = [];
  const results = [];

  for (const node of nodes) {
    const vertices = hexagonPoints(node);

    const contained = vertices.every(
      vertex =>
        pointInPolygon(
          vertex,
          polygon
        )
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
 * 12 — VALIDATE CELL SEPARATION
 *
 * Uses circumradius-based minimum center distance.
 * This is a conservative non-overlap test:
 * cells must be separated by at least the sum
 * of their circumradii.
 */

export function validateCellSeparation(
  nodes = NODE_LAYOUT,
  minimumDistance =
    GEOMETRY_CONFIG.minimumCellCenterDistance
) {
  assertFiniteNumber(
    minimumDistance,
    "minimumDistance"
  );

  if (minimumDistance < 0) {
    throw new RangeError(
      "Minimum distance cannot be negative."
    );
  }

  const errors = [];
  const results = [];

  for (let i = 0; i < nodes.length; i++) {
    for (
      let j = i + 1;
      j < nodes.length;
      j++
    ) {
      const first = nodes[i];
      const second = nodes[j];

      const measuredDistance =
        distance(first, second);

      const separated =
        measuredDistance + GEOMETRY_CONFIG.minimumDistance >=
        minimumDistance;

      const result = {
        first: first.id,
        second: second.id,
        distance: Number(
          measuredDistance.toFixed(6)
        ),
        minimumDistance,
        separated
      };

      results.push(result);

      if (!separated) {
        errors.push(
          `Cell overlap risk: ${first.id} and ${second.id}.`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,

    minimumDistance,

    results,

    errors
  };
}

/**
 * 13 — VALIDATE GRAPH CONNECTIVITY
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
      errors: [
        "Graph contains no nodes."
      ]
    };
  }

  const topology = validateTopology(
    nodes,
    edges
  );

  if (!topology.valid) {
    return {
      valid: false,
      connected: false,
      visited: [],
      errors: topology.errors
    };
  }

  const adjacency = topology.adjacency;

  const visited = new Set();
  const queue = [nodes[0].id];

  while (queue.length) {
    const current = queue.shift();

    if (visited.has(current)) {
      continue;
    }

    visited.add(current);

    for (
      const neighbor of
      adjacency.get(current) || []
    ) {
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
 * 14 — DETERMINISTIC BREADTH-FIRST TRAVERSAL
 */

export function traverse(
  startNode,
  adjacency = buildAdjacency()
) {
  if (!adjacency.has(startNode)) {
    throw new Error(
      `Unknown traversal origin: ${startNode}`
    );
  }

  const visited = new Set([
    startNode
  ]);

  const queue = [
    startNode
  ];

  const sequence = [];

  while (queue.length) {
    const current = queue.shift();

    sequence.push(current);

    const neighbors = [
      ...(adjacency.get(current) || [])
    ].sort();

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
 * 15 — CREATE TERMINAL SEQUENCE
 */

export function createTerminalSequence(letter) {
  const terminal =
    String(letter).toUpperCase();

  const terminalNodes =
    TERMINAL_MAP[terminal];

  if (!terminalNodes) {
    throw new Error(
      `Unsupported terminal: ${terminal}`
    );
  }

  const topology =
    validateTopology();

  const connectivity =
    validateConnectivity();

  const separation =
    validateCellSeparation();

  if (
    !topology.valid ||
    !connectivity.valid ||
    !separation.valid
  ) {
    throw new Error(
      "Terminal execution blocked: geometry validation failed."
    );
  }

  const adjacency =
    topology.adjacency;

  const traversal =
    traverse(
      terminalNodes[0],
      adjacency
    );

  const terminalSequence = [
    ...terminalNodes,

    ...traversal.filter(
      node =>
        !terminalNodes.includes(node)
    )
  ];

  const uniqueSequence = [
    ...new Set(terminalSequence)
  ];

  return {
    terminal,

    terminalNodes: [
      ...terminalNodes
    ],

    sequenceId:
      `CRIO-${terminal}`,

    traversal:
      uniqueSequence,

    topologyValidated: true,

    connectivityValidated: true,

    separationValidated: true,

    nodeCount:
      uniqueSequence.length
  };
}

/**
 * 16 — FULL GEOMETRY VALIDATION
 */

export function validateGeometry() {
  const topology =
    validateTopology();

  const connectivity =
    validateConnectivity();

  const shield =
    createShieldPolygon();

  const containment =
    validateCellContainment(
      NODE_LAYOUT,
      shield
    );

  const separation =
    validateCellSeparation();

  const errors = [
    ...topology.errors,
    ...connectivity.errors,
    ...containment.errors,
    ...separation.errors
  ];

  return {
    valid: errors.length === 0,

    topology: {
      valid: topology.valid,
      nodeCount: topology.nodeCount,
      edgeCount: topology.edgeCount
    },

    containment,

    separation,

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
 * 17 — VALIDATE TERMINAL REGISTRY
 */

export function validateTerminalRegistry() {
  const errors = [];

  if (!Array.isArray(terminalOrder)) {
    return {
      valid: false,

      errors: [
        "terminalOrder must be an array."
      ]
    };
  }

  const registered =
    new Set(terminalOrder);

  for (
    const terminal of
    Object.keys(TERMINAL_MAP)
  ) {
    if (!registered.has(terminal)) {
      errors.push(
        `Terminal ${terminal} missing from determinants registry.`
      );
    }
  }

  for (const terminal of terminalOrder) {
    if (!TERMINAL_MAP[terminal]) {
      errors.push(
        `Registered terminal ${terminal} has no geometry mapping.`
      );
    }
  }

  return {
    valid: errors.length === 0,

    errors
  };
}

/**
 * 18 — COMPLETE STRUCTURAL ACCEPTANCE
 */

export function validateGeometryIntegrity() {
  const geometry =
    validateGeometry();

  const terminals =
    validateTerminalRegistry();

  const errors = [
    ...geometry.errors,
    ...terminals.errors
  ];

  return {
    valid: errors.length === 0,

    geometry,

    terminals,

    errors
  };
  }
