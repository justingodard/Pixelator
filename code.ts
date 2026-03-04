// Pixelator: pixelate selected vectors by snapping path coordinates to a grid.
// Vector-only, no PNG. All logic runs in the plugin sandbox.

const GRID_SIZE = 8;

function snap(v: number, gridSize: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.round(v / gridSize) * gridSize;
}

/**
 * Snaps all coordinates in SVG path data to a grid.
 * Supports M, L, C, Q, Z (space-separated).
 */
function snapPathData(data: string, gridSize: number): string {
  const tokens = data.trim().split(/\s+/);
  const result: string[] = [];
  let i = 0;

  while (i < tokens.length) {
    const t = tokens[i];
    if (t === "M" || t === "L") {
      result.push(t);
      i++;
      if (i + 1 >= tokens.length) break;
      const x = parseFloat(tokens[i]);
      i++;
      const y = parseFloat(tokens[i]);
      i++;
      result.push(String(snap(x, gridSize)), String(snap(y, gridSize)));
    } else if (t === "C") {
      result.push(t);
      i++;
      if (i + 5 >= tokens.length) break;
      const x0 = parseFloat(tokens[i]);
      i++;
      const y0 = parseFloat(tokens[i]);
      i++;
      const x1 = parseFloat(tokens[i]);
      i++;
      const y1 = parseFloat(tokens[i]);
      i++;
      const x = parseFloat(tokens[i]);
      i++;
      const y = parseFloat(tokens[i]);
      i++;
      result.push(
        String(snap(x0, gridSize)),
        String(snap(y0, gridSize)),
        String(snap(x1, gridSize)),
        String(snap(y1, gridSize)),
        String(snap(x, gridSize)),
        String(snap(y, gridSize))
      );
    } else if (t === "Q") {
      result.push(t);
      i++;
      if (i + 3 >= tokens.length) break;
      const x0 = parseFloat(tokens[i]);
      i++;
      const y0 = parseFloat(tokens[i]);
      i++;
      const x = parseFloat(tokens[i]);
      i++;
      const y = parseFloat(tokens[i]);
      i++;
      result.push(
        String(snap(x0, gridSize)),
        String(snap(y0, gridSize)),
        String(snap(x, gridSize)),
        String(snap(y, gridSize))
      );
    } else if (t === "Z") {
      result.push(t);
      i++;
    } else {
      i++;
    }
  }
  return result.join(" ");
}

function isOnlyLines(data: string): boolean {
  return !/[CQ]/i.test(data);
}

/** Sample a cubic Bézier at t (0..1). P0=start, P1=(x0,y0), P2=(x1,y1), P3=end. */
function cubicAt(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  endX: number,
  endY: number,
  startX: number,
  startY: number,
  t: number
): { x: number; y: number } {
  const u = 1 - t;
  const u2 = u * u;
  const u3 = u2 * u;
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: u3 * startX + 3 * u2 * t * x0 + 3 * u * t2 * x1 + t3 * endX,
    y: u3 * startY + 3 * u2 * t * y0 + 3 * u * t2 * y1 + t3 * endY,
  };
}

/** Sample a quadratic Bézier at t (0..1). P0=start, P1=(x0,y0), P2=end. */
function quadraticAt(
  x0: number,
  y0: number,
  endX: number,
  endY: number,
  startX: number,
  startY: number,
  t: number
): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: u * u * startX + 2 * u * t * x0 + t * t * endX,
    y: u * u * startY + 2 * u * t * y0 + t * t * endY,
  };
}

const CURVE_SAMPLES = 16;

/**
 * Flatten path by converting C and Q curves into many L segments.
 * Produces M/L/Z only so subdivision can then apply stair-steps.
 */
function flattenCurvesToLines(data: string): string {
  const tokens = data.trim().split(/\s+/);
  const result: string[] = [];
  let i = 0;
  let cx = 0;
  let cy = 0;
  let startX = 0;
  let startY = 0;

  while (i < tokens.length) {
    const t = tokens[i];
    if (t === "M" || t === "m") {
      i++;
      if (i + 1 >= tokens.length) break;
      let nx = parseFloat(tokens[i]);
      i++;
      let ny = parseFloat(tokens[i]);
      i++;
      if (t === "m") {
        cx = cx + nx;
        cy = cy + ny;
      } else {
        cx = nx;
        cy = ny;
      }
      startX = cx;
      startY = cy;
      result.push("M", String(cx), String(cy));
    } else if (t === "L" || t === "l") {
      i++;
      if (i + 1 >= tokens.length) break;
      let x = parseFloat(tokens[i]);
      i++;
      let y = parseFloat(tokens[i]);
      i++;
      if (t === "l") {
        x = cx + x;
        y = cy + y;
      }
      cx = x;
      cy = y;
      result.push("L", String(x), String(y));
    } else if (t === "C" || t === "c") {
      i++;
      if (i + 5 >= tokens.length) break;
      let x0 = parseFloat(tokens[i]);
      i++;
      let y0 = parseFloat(tokens[i]);
      i++;
      let x1 = parseFloat(tokens[i]);
      i++;
      let y1 = parseFloat(tokens[i]);
      i++;
      let x = parseFloat(tokens[i]);
      i++;
      let y = parseFloat(tokens[i]);
      i++;
      if (t === "c") {
        x0 = cx + x0;
        y0 = cy + y0;
        x1 = cx + x1;
        y1 = cy + y1;
        x = cx + x;
        y = cy + y;
      }
      for (let s = 1; s <= CURVE_SAMPLES; s++) {
        const pt = cubicAt(x0, y0, x1, y1, x, y, cx, cy, s / CURVE_SAMPLES);
        result.push("L", String(pt.x), String(pt.y));
      }
      cx = x;
      cy = y;
    } else if (t === "Q" || t === "q") {
      i++;
      if (i + 3 >= tokens.length) break;
      let x0 = parseFloat(tokens[i]);
      i++;
      let y0 = parseFloat(tokens[i]);
      i++;
      let x = parseFloat(tokens[i]);
      i++;
      let y = parseFloat(tokens[i]);
      i++;
      if (t === "q") {
        x0 = cx + x0;
        y0 = cy + y0;
        x = cx + x;
        y = cy + y;
      }
      for (let s = 1; s <= CURVE_SAMPLES; s++) {
        const pt = quadraticAt(x0, y0, x, y, cx, cy, s / CURVE_SAMPLES);
        result.push("L", String(pt.x), String(pt.y));
      }
      cx = x;
      cy = y;
    } else if (t === "Z" || t === "z") {
      result.push("Z");
      cx = startX;
      cy = startY;
      i++;
    } else {
      i++;
    }
  }
  return result.join(" ");
}

/**
 * Subdivides line segments into a grid-aligned staircase: only horizontal
 * and vertical 8px segments, so diagonals become visible "cutout" steps.
 */
function subdivideLineSegments(data: string, gridSize: number): string {
  const tokens = data.trim().split(/\s+/);
  const result: string[] = [];
  let i = 0;
  let prevX = 0;
  let prevY = 0;

  while (i < tokens.length) {
    const t = tokens[i];
    if (t === "M" || t === "m") {
      result.push("M");
      i++;
      if (i + 1 >= tokens.length) break;
      prevX = parseFloat(tokens[i]);
      i++;
      prevY = parseFloat(tokens[i]);
      i++;
      prevX = snap(prevX, gridSize);
      prevY = snap(prevY, gridSize);
      result.push(String(prevX), String(prevY));
    } else if (t === "L" || t === "l") {
      i++;
      if (i + 1 >= tokens.length) break;
      let endX = parseFloat(tokens[i]);
      i++;
      let endY = parseFloat(tokens[i]);
      i++;
      if (t === "l") {
        endX = prevX + endX;
        endY = prevY + endY;
      }
      endX = snap(endX, gridSize);
      endY = snap(endY, gridSize);
      const dx = endX - prevX;
      const dy = endY - prevY;
      const len = Math.sqrt(dx * dx + dy * dy);
      if (len < 1e-6) {
        result.push("L", String(endX), String(endY));
        prevX = endX;
        prevY = endY;
        continue;
      }
      // Build staircase: only horizontal and vertical segments.
      // Walk along the line, stepping by gridSize in x or y; insert corner so no diagonal.
      let cx = prevX;
      let cy = prevY;
      const stepX = dx >= 0 ? gridSize : -gridSize;
      const stepY = dy >= 0 ? gridSize : -gridSize;
      const steps = Math.max(
        1,
        Math.max(
          Math.abs(Math.round(dx / gridSize)),
          Math.abs(Math.round(dy / gridSize))
        )
      );
      for (let s = 1; s <= steps; s++) {
        const t0 = s / steps;
        const idealX = prevX + dx * t0;
        const idealY = prevY + dy * t0;
        const nextGridX = snap(idealX, gridSize);
        const nextGridY = snap(idealY, gridSize);
        if (nextGridX !== cx && nextGridY !== cy) {
          result.push("L", String(nextGridX), String(cy));
          result.push("L", String(nextGridX), String(nextGridY));
          cx = nextGridX;
          cy = nextGridY;
        } else if (nextGridX !== cx || nextGridY !== cy) {
          result.push("L", String(nextGridX), String(nextGridY));
          cx = nextGridX;
          cy = nextGridY;
        }
      }
      prevX = cx;
      prevY = cy;
    } else if (t === "Z" || t === "z") {
      result.push("Z");
      i++;
    } else {
      i++;
    }
  }
  return result.join(" ");
}

function pixelatePathData(data: string, gridSize: number): string {
  const flattened = isOnlyLines(data) ? data : flattenCurvesToLines(data);
  const withSteps = isOnlyLines(flattened)
    ? subdivideLineSegments(flattened, gridSize)
    : flattened;
  return snapPathData(withSteps, gridSize);
}

function rectangleToPath(w: number, h: number): string {
  return `M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} Z`;
}

function polygonToPath(width: number, height: number, pointCount: number): string {
  const cx = width / 2;
  const cy = height / 2;
  const r = Math.min(width, height) / 2;
  const parts: string[] = [];
  for (let i = 0; i < pointCount; i++) {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / pointCount;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    parts.push(i === 0 ? `M ${x} ${y}` : `L ${x} ${y}`);
  }
  parts.push("Z");
  return parts.join(" ");
}

function starToPath(
  width: number,
  height: number,
  pointCount: number,
  innerRadius: number
): string {
  const cx = width / 2;
  const cy = height / 2;
  const rOut = Math.min(width, height) / 2;
  const rIn = rOut * innerRadius;
  const parts: string[] = [];
  for (let i = 0; i < pointCount * 2; i++) {
    const angle = -Math.PI / 2 + (Math.PI * i) / pointCount;
    const r = i % 2 === 0 ? rOut : rIn;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    parts.push(i === 0 ? `M ${x} ${y}` : `L ${x} ${y}`);
  }
  parts.push("Z");
  return parts.join(" ");
}

function lineToPath(width: number, _height: number): string {
  return `M 0 0 L ${width} 0`;
}

function ellipseToPath(
  width: number,
  height: number,
  arcData: { startingAngle: number; endingAngle: number; innerRadius: number }
): string {
  const cx = width / 2;
  const cy = height / 2;
  const rx = width / 2;
  const ry = height / 2;
  const { startingAngle, endingAngle, innerRadius } = arcData;
  const fullCircle = Math.abs(endingAngle - startingAngle) >= 2 * Math.PI - 1e-6;
  const isDonut = innerRadius > 1e-6;

  if (fullCircle && !isDonut) {
    const segments = 48;
    const parts: string[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = (2 * Math.PI * i) / segments;
      const x = cx + rx * Math.cos(t);
      const y = cy + ry * Math.sin(t);
      parts.push(i === 0 ? `M ${x} ${y}` : `L ${x} ${y}`);
    }
    parts.push("Z");
    return parts.join(" ");
  }

  const outerPoints: string[] = [];
  const innerPoints: string[] = [];
  const steps = Math.max(8, Math.ceil((Math.abs(endingAngle - startingAngle) / (2 * Math.PI)) * 48));
  if (!isDonut) {
    outerPoints.push(`M ${cx} ${cy}`);
  }
  for (let i = 0; i <= steps; i++) {
    const t = startingAngle + ((endingAngle - startingAngle) * i) / steps;
    const x = cx + rx * Math.cos(t);
    const y = cy + ry * Math.sin(t);
    outerPoints.push(outerPoints.length === 0 ? `M ${x} ${y}` : `L ${x} ${y}`);
  }
  if (isDonut) {
    const rInX = rx * innerRadius;
    const rInY = ry * innerRadius;
    for (let i = steps; i >= 0; i--) {
      const t = startingAngle + ((endingAngle - startingAngle) * i) / steps;
      const x = cx + rInX * Math.cos(t);
      const y = cy + rInY * Math.sin(t);
      innerPoints.push(`L ${x} ${y}`);
    }
    return outerPoints.join(" ") + " " + innerPoints.join(" ") + " Z";
  }
  return outerPoints.join(" ") + " Z";
}

type PixelatableNode =
  | VectorNode
  | RectangleNode
  | PolygonNode
  | StarNode
  | LineNode
  | EllipseNode;

function getPathDataForShape(node: PixelatableNode): { windingRule: WindingRule; data: string }[] {
  if (node.type === "VECTOR") {
    return node.vectorPaths.map((p) => ({
      windingRule: p.windingRule === "NONE" ? "NONZERO" : p.windingRule,
      data: p.data,
    }));
  }
  if (node.type === "RECTANGLE") {
    return [{ windingRule: "NONZERO", data: rectangleToPath(node.width, node.height) }];
  }
  if (node.type === "POLYGON") {
    return [
      {
        windingRule: "NONZERO",
        data: polygonToPath(node.width, node.height, node.pointCount),
      },
    ];
  }
  if (node.type === "STAR") {
    return [
      {
        windingRule: "NONZERO",
        data: starToPath(
          node.width,
          node.height,
          node.pointCount,
          node.innerRadius
        ),
      },
    ];
  }
  if (node.type === "LINE") {
    return [{ windingRule: "NONZERO", data: lineToPath(node.width, node.height) }];
  }
  if (node.type === "ELLIPSE") {
    return [
      {
        windingRule: "NONZERO",
        data: ellipseToPath(node.width, node.height, node.arcData),
      },
    ];
  }
  return [];
}

function copyStyleFromShape(vec: VectorNode, node: PixelatableNode): void {
  vec.fills = node.fills;
  vec.strokes = node.strokes;
  const n = node as { strokeWeight?: number; strokeAlign?: string };
  if (typeof n.strokeWeight === "number") {
    vec.strokeWeight = n.strokeWeight;
  }
  if (
    n.strokeAlign === "CENTER" ||
    n.strokeAlign === "INSIDE" ||
    n.strokeAlign === "OUTSIDE"
  ) {
    vec.strokeAlign = n.strokeAlign;
  }
  vec.name = node.name;
  vec.x = node.x;
  vec.y = node.y;
}

function pixelateNode(node: PixelatableNode): VectorNode | null {
  const paths = getPathDataForShape(node);
  if (paths.length === 0) return null;

  const snappedPaths = paths.map((path) => ({
    windingRule: path.windingRule,
    data: pixelatePathData(path.data, GRID_SIZE),
  }));

  const parent = node.parent;
  if (!parent || !("insertChild" in parent)) return null;
  const index = parent.children.indexOf(node);

  const vec = figma.createVector();
  vec.vectorPaths = snappedPaths;
  copyStyleFromShape(vec, node);

  parent.insertChild(index, vec);
  node.remove();
  return vec;
}

function run() {
  try {
    let selection = figma.currentPage.selection.slice();
    if (selection.length === 0) {
      figma.notify("Select one or more vectors or shapes to pixelate");
      figma.closePlugin();
      return;
    }

    const pixelatableTypes = ["VECTOR", "RECTANGLE", "POLYGON", "STAR", "LINE", "ELLIPSE"];
    function collectPixelatable(nodes: readonly SceneNode[]): PixelatableNode[] {
      const out: PixelatableNode[] = [];
      for (const node of nodes) {
        if (pixelatableTypes.indexOf(node.type) !== -1) {
          out.push(node as PixelatableNode);
        }
        if ("children" in node && node.children) {
          out.push(...collectPixelatable(node.children));
        }
      }
      return out;
    }
    const collected = collectPixelatable(selection);
    const nodes = collected.filter(
      (n, i) => !n.removed && collected.findIndex((o) => o.id === n.id) === i
    );
    const unsupported = selection.filter(
      (n) => pixelatableTypes.indexOf(n.type) === -1 && !("children" in n && (n as ChildrenMixin).children?.length)
    );

  if (nodes.length === 0) {
    figma.notify(
      unsupported.length > 0
        ? "Select vectors or shapes (rectangle, polygon, star, line) to pixelate."
        : "Select one or more vectors or shapes to pixelate"
    );
    figma.closePlugin();
    return;
  }

  if (unsupported.length > 0) {
    figma.notify(
      `Pixelated ${nodes.length} shape(s); ${unsupported.length} unsupported node(s) skipped.`
    );
  }

  const replaced: VectorNode[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const created = pixelateNode(nodes[i]);
    if (created) replaced.push(created);
  }

  if (replaced.length > 0) {
    figma.currentPage.selection = replaced;
    figma.viewport.scrollAndZoomIntoView(replaced);
    if (unsupported.length === 0) {
      figma.notify("Pixelated");
    }
  }

  figma.closePlugin();
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    figma.notify("Pixelator error: " + message, { error: true });
    figma.closePlugin();
  }
}

run();
