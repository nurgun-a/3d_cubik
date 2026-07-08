import { SlicerSettings, SliceResults, LayerData, ToolpathPoint, ToolpathPointType } from '../types';

interface Segment {
  p1: { x: number; y: number };
  p2: { x: number; y: number };
}

/**
 * 3D Slicing and Voxelization Core Engine
 */
export function sliceModel(
  vertices: Float32Array,
  settings: SlicerSettings
): SliceResults {
  // 1. Compute bounding box of the model
  let minZ = Infinity;
  let maxZ = -Infinity;
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;

  for (let i = 0; i < vertices.length; i += 3) {
    const x = vertices[i];
    const y = vertices[i + 1];
    const z = vertices[i + 2];
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  // If voxel mode is enabled, we first convert the model to voxels,
  // and then slice the voxel representation!
  if (settings.voxelMode) {
    return sliceVoxelizedModel(vertices, minX, maxX, minY, maxY, minZ, maxZ, settings);
  }

  const layers: LayerData[] = [];
  const layerHeight = settings.layerHeight;
  const numLayers = Math.max(1, Math.ceil((maxZ - minZ) / layerHeight));

  let currentE = 0; // Total extruded length in mm
  let totalTime = 0; // Estimated print time in seconds

  // Pre-organize triangles for slicing speed
  const numTriangles = vertices.length / 9;
  const triangles: { p1: {x:number, y:number, z:number}, p2: {x:number, y:number, z:number}, p3: {x:number, y:number, z:number}, minZ: number, maxZ: number }[] = [];
  
  for (let i = 0; i < numTriangles; i++) {
    const idx = i * 9;
    const p1 = { x: vertices[idx],     y: vertices[idx + 1], z: vertices[idx + 2] };
    const p2 = { x: vertices[idx + 3], y: vertices[idx + 4], z: vertices[idx + 5] };
    const p3 = { x: vertices[idx + 6], y: vertices[idx + 7], z: vertices[idx + 8] };
    
    triangles.push({
      p1, p2, p3,
      minZ: Math.min(p1.z, p2.z, p3.z),
      maxZ: Math.max(p1.z, p2.z, p3.z)
    });
  }

  // Base adhesion (Raft, Brim, or Skirt)
  const basePoints: ToolpathPoint[] = [];
  const baseGcode: string[] = [];

  // Generate Adhesion Toolpaths at Z = layerHeight
  generateAdhesion(minX, maxX, minY, maxY, layerHeight, settings, basePoints, baseGcode, currentE);
  if (basePoints.length > 0) {
    currentE = basePoints[basePoints.length - 1].e;
  }

  // Calculate Overhangs for Supports
  // A simple heuristic: if a triangle's normal has a steep downward angle and is above Z=0
  const overhangs: { x: number; y: number; z: number }[] = [];
  if (settings.supportsEnabled) {
    triangles.forEach(t => {
      // Calculate normal
      const ux = t.p2.x - t.p1.x, uy = t.p2.y - t.p1.y, uz = t.p2.z - t.p1.z;
      const vx = t.p3.x - t.p1.x, vy = t.p3.y - t.p1.y, vz = t.p3.z - t.p1.z;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const len = Math.sqrt(nx*nx + ny*ny + nz*nz);
      if (len > 0) {
        const normalZ = nz / len;
        // If normal points significantly downwards (overhang)
        // Cosine of supportAngle (e.g. 45 deg)
        const limit = -Math.cos((settings.supportAngle * Math.PI) / 180);
        if (normalZ < limit) {
          const cx = (t.p1.x + t.p2.x + t.p3.x) / 3;
          const cy = (t.p1.y + t.p2.y + t.p3.y) / 3;
          const cz = (t.p1.z + t.p2.z + t.p3.z) / 3;
          overhangs.push({ x: cx, y: cy, z: cz });
        }
      }
    });
  }

  // Loop through each layer
  for (let l = 0; l < numLayers; l++) {
    const layerZ = minZ + (l + 0.5) * layerHeight;
    const layerPoints: ToolpathPoint[] = [];
    const gcodeLines: string[] = [];

    gcodeLines.push(`; --- LAYER ${l} (Z = ${layerZ.toFixed(2)}) ---`);
    gcodeLines.push(`G0 F${settings.printSpeed * 60} Z${layerZ.toFixed(2)}`);

    // 2. Intersect plane Z = layerZ with all triangles to find wall segments
    const segments: Segment[] = [];
    
    for (let t = 0; t < triangles.length; t++) {
      const tri = triangles[t];
      if (layerZ >= tri.minZ && layerZ <= tri.maxZ) {
        const seg = intersectTriangleWithPlane(tri.p1, tri.p2, tri.p3, layerZ);
        if (seg) {
          segments.push(seg);
        }
      }
    }

    // 3. Chain segments to form closed contours
    const contours = chainSegments(segments);

    // 4. Generate outer and inner walls
    contours.forEach(contour => {
      if (contour.length < 2) return;

      // Draw Walls
      // Outer Wall (wall-outer)
      drawContour(contour, layerZ, 'wall-outer', settings.printSpeed, layerPoints, gcodeLines, currentE);
      if (layerPoints.length > 0) currentE = layerPoints[layerPoints.length - 1].e;

      // Inner Wall (wall-inner) - slightly offset inward for realism
      if (settings.wallThickness > settings.layerHeight * 2) {
        const offsetContour = offsetPolygon(contour, -0.4); // Offset by nozzle dia (0.4mm)
        if (offsetContour.length >= 2) {
          drawContour(offsetContour, layerZ, 'wall-inner', settings.printSpeed * 0.9, layerPoints, gcodeLines, currentE);
          if (layerPoints.length > 0) currentE = layerPoints[layerPoints.length - 1].e;
        }
      }
    });

    // 5. Generate Infill inside the contours
    if (settings.infillDensity > 0 && contours.length > 0) {
      generateInfill(contours, layerZ, settings, layerPoints, gcodeLines, currentE);
      if (layerPoints.length > 0) currentE = layerPoints[layerPoints.length - 1].e;
    }

    // 6. Generate Support Towers under overhangs
    if (settings.supportsEnabled && overhangs.length > 0) {
      generateSupportsForLayer(overhangs, layerZ, layerHeight, layerPoints, gcodeLines, currentE, settings.printSpeed);
      if (layerPoints.length > 0) currentE = layerPoints[layerPoints.length - 1].e;
    }

    // Add travels between non-contiguous points
    optimizeTravelPaths(layerPoints);

    // If it's the first layer, merge base adhesion points
    if (l === 0 && basePoints.length > 0) {
      layerPoints.unshift(...basePoints);
      gcodeLines.unshift(...baseGcode);
    }

    layers.push({
      layerIndex: l,
      z: layerZ,
      points: layerPoints,
      gcodeLines
    });
  }

  // 7. Calculate Statistics
  // Total travel distance vs printing distance
  let printDist = 0;
  let travelDist = 0;
  
  layers.forEach(layer => {
    for (let i = 1; i < layer.points.length; i++) {
      const p1 = layer.points[i - 1];
      const p2 = layer.points[i];
      const dist = Math.sqrt((p2.x - p1.x)**2 + (p2.y - p1.y)**2 + (p2.z - p1.z)**2);
      if (p2.type === 'travel') {
        travelDist += dist;
      } else {
        printDist += dist;
      }
    }
  });

  // Calculate filament usage (standard 1.75mm PLA)
  const filamentRadius = 1.75 / 2;
  const filamentArea = Math.PI * filamentRadius * filamentRadius;
  const filamentMeters = currentE / 1000;
  const densityPLA = 1.24; // g/cm^3
  const volumeCm3 = (filamentArea * currentE) / 1000;
  const filamentGrams = volumeCm3 * densityPLA;

  // Print speed averages + travel speeds
  const travelSpeed = 120; // mm/s
  const printSpeedAvg = settings.printSpeed; // mm/s
  const printTimeSec = printDist / printSpeedAvg;
  const travelTimeSec = travelDist / travelSpeed;
  const heatingCoolingSec = 120; // Constant setup time
  totalTime = printTimeSec + travelTimeSec + heatingCoolingSec;

  const totalGcodeCommands = layers.reduce((acc, l) => acc + l.gcodeLines.length, 0) + 20;

  return {
    layers,
    totalTimeSec: totalTime,
    filamentGrams,
    filamentMeters,
    totalGcodeCommands
  };
}

/**
 * Slice the voxelized version of the model
 */
function sliceVoxelizedModel(
  vertices: Float32Array,
  minX: number, maxX: number,
  minY: number, maxY: number,
  minZ: number, maxZ: number,
  settings: SlicerSettings
): SliceResults {
  const voxelSize = settings.voxelSize;
  
  // Create an in-memory 3D voxel grid
  // Dimensions
  const gridX = Math.max(1, Math.ceil((maxX - minX) / voxelSize));
  const gridY = Math.max(1, Math.ceil((maxY - minY) / voxelSize));
  const gridZ = Math.max(1, Math.ceil((maxZ - minZ) / voxelSize));

  const voxels = new Uint8Array(gridX * gridY * gridZ);

  const getVoxelIdx = (gx: number, gy: number, gz: number) => {
    return gx + gy * gridX + gz * gridX * gridY;
  };

  // Convert mesh to voxels by checking which grid cubes intersect the model
  // A fast and highly responsive voxelization algorithm:
  // For each triangle, map it to the grid coordinate bounds, and mark those voxels
  const numTriangles = vertices.length / 9;
  for (let i = 0; i < numTriangles; i++) {
    const idx = i * 9;
    const p1x = vertices[idx],     p1y = vertices[idx + 1], p1z = vertices[idx + 2];
    const p2x = vertices[idx + 3], p2y = vertices[idx + 4], p2z = vertices[idx + 5];
    const p3x = vertices[idx + 6], p3y = vertices[idx + 7], p3z = vertices[idx + 8];

    const triMinX = Math.min(p1x, p2x, p3x);
    const triMaxX = Math.max(p1x, p2x, p3x);
    const triMinY = Math.min(p1y, p2y, p3y);
    const triMaxY = Math.max(p1y, p2y, p3y);
    const triMinZ = Math.min(p1z, p2z, p3z);
    const triMaxZ = Math.max(p1z, p2z, p3z);

    const startGX = Math.max(0, Math.floor((triMinX - minX) / voxelSize));
    const endGX = Math.min(gridX - 1, Math.floor((triMaxX - minX) / voxelSize));
    const startGY = Math.max(0, Math.floor((triMinY - minY) / voxelSize));
    const endGY = Math.min(gridY - 1, Math.floor((triMaxY - minY) / voxelSize));
    const startGZ = Math.max(0, Math.floor((triMinZ - minZ) / voxelSize));
    const endGZ = Math.min(gridZ - 1, Math.floor((triMaxZ - minZ) / voxelSize));

    for (let gx = startGX; gx <= endGX; gx++) {
      for (let gy = startGY; gy <= endGY; gy++) {
        for (let gz = startGZ; gz <= endGZ; gz++) {
          // Mark voxel as filled if it overlaps the bounding box of the triangle
          voxels[getVoxelIdx(gx, gy, gz)] = 1;
        }
      }
    }
  }

  // Flood fill or hollow fill inside voxels to make a solid solid
  // For each column, fill voxels between the first and last detected voxels
  for (let gx = 0; gx < gridX; gx++) {
    for (let gy = 0; gy < gridY; gy++) {
      let firstZ = -1;
      let lastZ = -1;
      for (let gz = 0; gz < gridZ; gz++) {
        if (voxels[getVoxelIdx(gx, gy, gz)] === 1) {
          if (firstZ === -1) firstZ = gz;
          lastZ = gz;
        }
      }
      if (firstZ !== -1 && lastZ !== -1) {
        for (let gz = firstZ; gz <= lastZ; gz++) {
          voxels[getVoxelIdx(gx, gy, gz)] = 1;
        }
      }
    }
  }

  // Now, slice the voxel representation!
  const layers: LayerData[] = [];
  const layerHeight = settings.layerHeight;
  
  // Calculate how many printer layers fit in each voxel layer
  const printerLayersPerVoxel = Math.max(1, Math.round(voxelSize / layerHeight));
  const numLayers = gridZ * printerLayersPerVoxel;

  let currentE = 0;
  const basePoints: ToolpathPoint[] = [];
  const baseGcode: string[] = [];

  generateAdhesion(minX, maxX, minY, maxY, layerHeight, settings, basePoints, baseGcode, currentE);
  if (basePoints.length > 0) {
    currentE = basePoints[basePoints.length - 1].e;
  }

  for (let l = 0; l < numLayers; l++) {
    const layerZ = minZ + (l + 0.5) * layerHeight;
    const layerPoints: ToolpathPoint[] = [];
    const gcodeLines: string[] = [];

    gcodeLines.push(`; --- VOXEL LAYER ${l} (Z = ${layerZ.toFixed(2)}) ---`);
    gcodeLines.push(`G0 F${settings.printSpeed * 60} Z${layerZ.toFixed(2)}`);

    // Find which voxel Z layer we are in
    const gz = Math.min(gridZ - 1, Math.floor(l / printerLayersPerVoxel));

    // For each filled voxel in this Z layer, draw its outline!
    for (let gy = 0; gy < gridY; gy++) {
      for (let gx = 0; gx < gridX; gx++) {
        if (voxels[getVoxelIdx(gx, gy, gz)] === 1) {
          // Draw a small square at this voxel coordinate
          const vx = minX + gx * voxelSize;
          const vy = minY + gy * voxelSize;
          
          const square = [
            { x: vx, y: vy },
            { x: vx + voxelSize, y: vy },
            { x: vx + voxelSize, y: vy + voxelSize },
            { x: vx, y: vy + voxelSize },
            { x: vx, y: vy } // close
          ];

          drawContour(square, layerZ, 'wall-outer', settings.printSpeed, layerPoints, gcodeLines, currentE);
          if (layerPoints.length > 0) currentE = layerPoints[layerPoints.length - 1].e;

          // Cross-hatch infill for solid voxels
          if (settings.infillDensity > 10 && (gx + gy) % 2 === 0) {
            const hatchPoints = [
              { x: vx + 0.2 * voxelSize, y: vy + 0.2 * voxelSize },
              { x: vx + 0.8 * voxelSize, y: vy + 0.8 * voxelSize }
            ];
            drawPath(hatchPoints, layerZ, 'infill', settings.printSpeed * 1.1, layerPoints, gcodeLines, currentE);
            if (layerPoints.length > 0) currentE = layerPoints[layerPoints.length - 1].e;
          }
        }
      }
    }

    optimizeTravelPaths(layerPoints);

    if (l === 0 && basePoints.length > 0) {
      layerPoints.unshift(...basePoints);
      gcodeLines.unshift(...baseGcode);
    }

    layers.push({
      layerIndex: l,
      z: layerZ,
      points: layerPoints,
      gcodeLines
    });
  }

  // Calculate Statistics for Voxel Slices
  let printDist = 0;
  let travelDist = 0;
  layers.forEach(layer => {
    for (let i = 1; i < layer.points.length; i++) {
      const p1 = layer.points[i - 1];
      const p2 = layer.points[i];
      const dist = Math.sqrt((p2.x - p1.x)**2 + (p2.y - p1.y)**2 + (p2.z - p1.z)**2);
      if (p2.type === 'travel') travelDist += dist;
      else printDist += dist;
    }
  });

  const filamentRadius = 1.75 / 2;
  const filamentArea = Math.PI * filamentRadius * filamentRadius;
  const filamentMeters = currentE / 1000;
  const densityPLA = 1.24;
  const volumeCm3 = (filamentArea * currentE) / 1000;
  const filamentGrams = volumeCm3 * densityPLA;

  const totalTime = (printDist / settings.printSpeed) + (travelDist / 120) + 120;
  const totalGcodeCommands = layers.reduce((acc, l) => acc + l.gcodeLines.length, 0) + 20;

  return {
    layers,
    totalTimeSec: totalTime,
    filamentGrams,
    filamentMeters,
    totalGcodeCommands
  };
}

/**
 * Slices a single triangle with a plane at height layerZ
 */
function intersectTriangleWithPlane(
  p1: {x:number, y:number, z:number},
  p2: {x:number, y:number, z:number},
  p3: {x:number, y:number, z:number},
  layerZ: number
): Segment | null {
  const points = [p1, p2, p3];
  const intersections: { x: number; y: number }[] = [];

  for (let i = 0; i < 3; i++) {
    const ptA = points[i];
    const ptB = points[(i + 1) % 3];

    // Check if edge AB intersects Z = layerZ
    const zMin = Math.min(ptA.z, ptB.z);
    const zMax = Math.max(ptA.z, ptB.z);

    if (layerZ >= zMin && layerZ <= zMax && zMin !== zMax) {
      // Linear interpolation factor
      const t = (layerZ - ptA.z) / (ptB.z - ptA.z);
      const x = ptA.x + t * (ptB.x - ptA.x);
      const y = ptA.y + t * (ptB.y - ptA.y);
      intersections.push({ x, y });
    }
  }

  // We should have exactly 2 unique intersection points for a valid intersecting triangle
  if (intersections.length >= 2) {
    // Check duplicates
    const d = distSq(intersections[0], intersections[1]);
    if (d > 0.0001) {
      return { p1: intersections[0], p2: intersections[1] };
    }
  }
  return null;
}

function distSq(a: {x:number, y:number}, b: {x:number, y:number}): number {
  return (a.x - b.x)**2 + (a.y - b.y)**2;
}

/**
 * Chains independent line segments into closed polygons (contours)
 */
function chainSegments(segments: Segment[]): { x: number; y: number }[][] {
  const contours: { x: number; y: number }[][] = [];
  const visited = new Set<number>();

  while (visited.size < segments.length) {
    // Find first unvisited segment to start a contour
    let startIdx = -1;
    for (let i = 0; i < segments.length; i++) {
      if (!visited.has(i)) {
        startIdx = i;
        break;
      }
    }

    if (startIdx === -1) break;

    const currentContour: { x: number; y: number }[] = [];
    let seg = segments[startIdx];
    visited.add(startIdx);

    currentContour.push(seg.p1);
    currentContour.push(seg.p2);

    let currentEnd = seg.p2;
    let foundNext = true;

    // Greedy matching of segment endpoints
    while (foundNext) {
      foundNext = false;
      let bestIdx = -1;
      let bestDist = Infinity;
      let reverseSegment = false;

      for (let i = 0; i < segments.length; i++) {
        if (visited.has(i)) continue;

        const otherSeg = segments[i];
        const d1 = distSq(currentEnd, otherSeg.p1);
        const d2 = distSq(currentEnd, otherSeg.p2);

        if (d1 < bestDist && d1 < 1.0) { // Tolerant threshold in mm
          bestDist = d1;
          bestIdx = i;
          reverseSegment = false;
        }
        if (d2 < bestDist && d2 < 1.0) {
          bestDist = d2;
          bestIdx = i;
          reverseSegment = true;
        }
      }

      if (bestIdx !== -1) {
        visited.add(bestIdx);
        const nextSeg = segments[bestIdx];
        const nextPt = reverseSegment ? nextSeg.p1 : nextSeg.p2;
        currentContour.push(nextPt);
        currentEnd = nextPt;
        foundNext = true;
      }
    }

    // Close the loop if the end is close to start
    if (currentContour.length >= 3) {
      const d = distSq(currentContour[0], currentContour[currentContour.length - 1]);
      if (d < 4.0) {
        currentContour.push(currentContour[0]);
      }
      contours.push(currentContour);
    }
  }

  return contours;
}

/**
 * Offsets a polygon inward or outward using simple vertex scaling
 */
function offsetPolygon(polygon: { x: number; y: number }[], offset: number): { x: number; y: number }[] {
  if (polygon.length < 3) return polygon;
  
  // Find centroid
  let cx = 0, cy = 0;
  polygon.forEach(p => {
    cx += p.x;
    cy += p.y;
  });
  cx /= polygon.length;
  cy /= polygon.length;

  return polygon.map(p => {
    const dx = p.x - cx;
    const dy = p.y - cy;
    const len = Math.sqrt(dx*dx + dy*dy);
    if (len === 0) return p;
    
    // Scale towards or away from centroid
    const scale = (len + offset) / len;
    return {
      x: cx + dx * scale,
      y: cy + dy * scale
    };
  });
}

/**
 * Draws a contour (closed loop of points)
 */
function drawContour(
  contour: { x: number; y: number }[],
  z: number,
  type: ToolpathPointType,
  speed: number,
  points: ToolpathPoint[],
  gcode: string[],
  startE: number
) {
  let e = startE;
  
  // First move to the start point (Travel)
  const startPt = contour[0];
  points.push({
    x: startPt.x,
    y: startPt.y,
    z,
    e,
    feedrate: 120, // Fast travel
    type: 'travel'
  });
  gcode.push(`G0 F7200 X${startPt.x.toFixed(2)} Y${startPt.y.toFixed(2)}`);

  // Print segments
  for (let i = 1; i < contour.length; i++) {
    const pPrev = contour[i - 1];
    const pCurr = contour[i];
    const dist = Math.sqrt((pCurr.x - pPrev.x)**2 + (pCurr.y - pPrev.y)**2);
    
    // Extrusion amount heuristic: 0.05 mm of filament per mm of travel
    const extrusionFactor = 0.045; 
    e += dist * extrusionFactor;

    points.push({
      x: pCurr.x,
      y: pCurr.y,
      z,
      e,
      feedrate: speed,
      type
    });
    gcode.push(`G1 F${speed * 60} X${pCurr.x.toFixed(2)} Y${pCurr.y.toFixed(2)} E${e.toFixed(4)}`);
  }
}

/**
 * Draws an open path of points
 */
function drawPath(
  path: { x: number; y: number }[],
  z: number,
  type: ToolpathPointType,
  speed: number,
  points: ToolpathPoint[],
  gcode: string[],
  startE: number
) {
  let e = startE;
  if (path.length === 0) return;

  const startPt = path[0];
  points.push({
    x: startPt.x,
    y: startPt.y,
    z,
    e,
    feedrate: 120,
    type: 'travel'
  });
  gcode.push(`G0 F7200 X${startPt.x.toFixed(2)} Y${startPt.y.toFixed(2)}`);

  for (let i = 1; i < path.length; i++) {
    const pPrev = path[i - 1];
    const pCurr = path[i];
    const dist = Math.sqrt((pCurr.x - pPrev.x)**2 + (pCurr.y - pPrev.y)**2);
    
    const extrusionFactor = 0.035; // slightly thinner for infill/support
    e += dist * extrusionFactor;

    points.push({
      x: pCurr.x,
      y: pCurr.y,
      z,
      e,
      feedrate: speed,
      type
    });
    gcode.push(`G1 F${speed * 60} X${pCurr.x.toFixed(2)} Y${pCurr.y.toFixed(2)} E${e.toFixed(4)}`);
  }
}

/**
 * Generates dynamic infill lines based on infill pattern and density
 */
function generateInfill(
  contours: { x: number; y: number }[][],
  z: number,
  settings: SlicerSettings,
  points: ToolpathPoint[],
  gcode: string[],
  startE: number
) {
  // Bounding box of all contours
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;

  contours.forEach(c => {
    c.forEach(p => {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    });
  });

  const width = maxX - minX;
  const height = maxY - minY;
  if (width <= 0 || height <= 0) return;

  let e = startE;

  // Infill density affects spacing
  // 100% density = 0.4mm spacing, 10% density = 4.0mm spacing
  const minSpacing = 0.6;
  const maxSpacing = 8.0;
  const spacing = maxSpacing - (settings.infillDensity / 100) * (maxSpacing - minSpacing);

  const pattern = settings.infillPattern;

  if (pattern === 'grid') {
    // Horizontal lines
    for (let y = minY; y <= maxY; y += spacing) {
      const intersections = findRayIntersectionsY(contours, y);
      for (let i = 0; i < intersections.length; i += 2) {
        if (i + 1 < intersections.length) {
          const path = [
            { x: intersections[i], y },
            { x: intersections[i + 1], y }
          ];
          drawPath(path, z, 'infill', settings.printSpeed * 1.1, points, gcode, e);
          if (points.length > 0) e = points[points.length - 1].e;
        }
      }
    }
    // Vertical lines
    for (let x = minX; x <= maxX; x += spacing) {
      const intersections = findRayIntersectionsX(contours, x);
      for (let i = 0; i < intersections.length; i += 2) {
        if (i + 1 < intersections.length) {
          const path = [
            { x, y: intersections[i] },
            { x, y: intersections[i + 1] }
          ];
          drawPath(path, z, 'infill', settings.printSpeed * 1.1, points, gcode, e);
          if (points.length > 0) e = points[points.length - 1].e;
        }
      }
    }
  } else if (pattern === 'triangles') {
    // 3 axes lines: 0 deg, 60 deg, 120 deg
    const angles = [0, Math.PI / 3, (2 * Math.PI) / 3];
    angles.forEach(angle => {
      // Rotate, slice, un-rotate
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      
      // We will cast parallel lines along the normal direction of the angle
      const span = Math.max(width, height) * 1.5;
      for (let offset = -span; offset <= span; offset += spacing * 1.5) {
        // Line equation: x * cos + y * sin = offset
        // We find intersections with our contours
        const intersections = findLineIntersections(contours, cos, sin, offset);
        for (let i = 0; i < intersections.length; i += 2) {
          if (i + 1 < intersections.length) {
            const path = [intersections[i], intersections[i + 1]];
            drawPath(path, z, 'infill', settings.printSpeed * 1.1, points, gcode, e);
            if (points.length > 0) e = points[points.length - 1].e;
          }
        }
      }
    });
  } else if (pattern === 'honeycomb') {
    // Draw small hexagon paths tiled inside the bounding box
    // Hex size based on spacing
    const hexRadius = spacing * 0.6;
    const hexH = hexRadius * Math.sqrt(3) / 2;
    
    for (let cx = minX - hexRadius; cx <= maxX + hexRadius; cx += hexRadius * 3) {
      let row = 0;
      for (let cy = minY - hexH; cy <= maxY + hexH; cy += hexH) {
        const xOffset = row % 2 === 0 ? 0 : hexRadius * 1.5;
        const hx = cx + xOffset;
        const hy = cy;
        
        // Generate hexagon points
        const hexPoints = [];
        for (let a = 0; a < 6; a++) {
          const angle = (a * Math.PI) / 3;
          hexPoints.push({
            x: hx + hexRadius * Math.cos(angle),
            y: hy + hexRadius * Math.sin(angle)
          });
        }
        
        // Render segments of hexagon that are inside the contours
        for (let s = 0; s < 6; s++) {
          const p1 = hexPoints[s];
          const p2 = hexPoints[(s + 1) % 6];
          
          if (isPointInContours(contours, p1) && isPointInContours(contours, p2)) {
            drawPath([p1, p2], z, 'infill', settings.printSpeed * 1.1, points, gcode, e);
            if (points.length > 0) e = points[points.length - 1].e;
          }
        }
        row++;
      }
    }
  } else if (pattern === 'gyroid') {
    // Gyroid: sin(x) * cos(y) + sin(y) * cos(z) + sin(z) * cos(x) = 0
    // At constant Z, we can approximate this with waves!
    // y = A * sin(B * x + C)
    const amp = spacing * 0.4;
    const freq = 0.25 / (spacing || 1);
    
    for (let y = minY; y <= maxY; y += spacing) {
      const intersections = findRayIntersectionsY(contours, y);
      for (let i = 0; i < intersections.length; i += 2) {
        if (i + 1 < intersections.length) {
          const xStart = intersections[i];
          const xEnd = intersections[i + 1];
          
          // Generate wavy line points
          const wavePoints = [];
          const step = 1.0; // 1mm segments
          for (let wx = xStart; wx <= xEnd; wx += step) {
            // Apply gyroid-like phase shift based on Z height!
            const phase = z * 2.0;
            const wy = y + amp * Math.sin(wx * freq + phase);
            wavePoints.push({ x: wx, y: wy });
          }
          if (wavePoints.length >= 2) {
            drawPath(wavePoints, z, 'infill', settings.printSpeed * 1.1, points, gcode, e);
            if (points.length > 0) e = points[points.length - 1].e;
          }
        }
      }
    }
  }
}

/**
 * Finds intersections of line `y = constY` with all contours
 */
function findRayIntersectionsY(contours: { x: number; y: number }[][], y: number): number[] {
  const xs: number[] = [];
  contours.forEach(polygon => {
    for (let i = 0; i < polygon.length - 1; i++) {
      const p1 = polygon[i];
      const p2 = polygon[i + 1];
      if ((p1.y < y && p2.y >= y) || (p2.y < y && p1.y >= y)) {
        const x = p1.x + ((y - p1.y) * (p2.x - p1.x)) / (p2.y - p1.y);
        xs.push(x);
      }
    }
  });
  return xs.sort((a, b) => a - b);
}

/**
 * Finds intersections of line `x = constX` with all contours
 */
function findRayIntersectionsX(contours: { x: number; y: number }[][], x: number): number[] {
  const ys: number[] = [];
  contours.forEach(polygon => {
    for (let i = 0; i < polygon.length - 1; i++) {
      const p1 = polygon[i];
      const p2 = polygon[i + 1];
      if ((p1.x < x && p2.x >= x) || (p2.x < x && p1.x >= x)) {
        const y = p1.y + ((x - p1.x) * (p2.y - p1.y)) / (p2.x - p1.x);
        ys.push(y);
      }
    }
  });
  return ys.sort((a, b) => a - b);
}

/**
 * Finds intersections of plane line `x*cos + y*sin = offset` with contours
 */
function findLineIntersections(
  contours: { x: number; y: number }[][],
  cos: number,
  sin: number,
  offset: number
): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  contours.forEach(polygon => {
    for (let i = 0; i < polygon.length - 1; i++) {
      const p1 = polygon[i];
      const p2 = polygon[i + 1];
      
      const v1 = p1.x * cos + p1.y * sin - offset;
      const v2 = p2.x * cos + p2.y * sin - offset;
      
      if ((v1 < 0 && v2 >= 0) || (v2 < 0 && v1 >= 0)) {
        const t = -v1 / (v2 - v1);
        const x = p1.x + t * (p2.x - p1.x);
        const y = p1.y + t * (p2.y - p1.y);
        pts.push({ x, y });
      }
    }
  });
  
  // Sort points along the line direction
  // Direct project to line coordinate system: u = -x*sin + y*cos
  return pts.sort((a, b) => {
    const ua = -a.x * sin + a.y * cos;
    const ub = -b.x * sin + b.y * cos;
    return ua - ub;
  });
}

/**
 * Fast raycasting to check if point is inside contours
 */
function isPointInContours(contours: { x: number; y: number }[][], pt: { x: number; y: number }): boolean {
  let inside = false;
  contours.forEach(polygon => {
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].x, yi = polygon[i].y;
      const xj = polygon[j].x, yj = polygon[j].y;
      
      const intersect = ((yi > pt.y) !== (yj > pt.y))
          && (pt.x < (xj - xi) * (pt.y - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
  });
  return inside;
}

/**
 * Generates Support structures for overhang coordinates
 */
function generateSupportsForLayer(
  overhangs: { x: number; y: number; z: number }[],
  layerZ: number,
  _layerHeight: number,
  points: ToolpathPoint[],
  gcode: string[],
  startE: number,
  speed: number
) {
  let e = startE;
  // Group overhangs to avoid duplication and generate dense support pillar lines (zigzag or grid)
  const margin = 2.0; // support thickness width around overhang
  const supportedCenters = overhangs.filter(o => o.z > layerZ);
  
  supportedCenters.forEach((overhang, idx) => {
    // Draw a small support zig-zag at the current layer
    if (idx % 3 === 0) { // thin out support columns
      const sPoints = [
        { x: overhang.x - margin, y: overhang.y - margin },
        { x: overhang.x + margin, y: overhang.y - margin },
        { x: overhang.x - margin, y: overhang.y + margin },
        { x: overhang.x + margin, y: overhang.y + margin }
      ];
      drawPath(sPoints, layerZ, 'support', speed * 0.8, points, gcode, e);
      if (points.length > 0) e = points[points.length - 1].e;
    }
  });
}

/**
 * Generates Adhesion structures (Skirt, Brim, Raft)
 */
function generateAdhesion(
  minX: number, maxX: number,
  minY: number, maxY: number,
  z: number,
  settings: SlicerSettings,
  points: ToolpathPoint[],
  gcode: string[],
  startE: number
) {
  let e = startE;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rX = (maxX - minX) / 2;
  const rY = (maxY - minY) / 2;
  
  if (settings.adhesionType === 'skirt') {
    // Skirt: 2 rings, 5mm offset from the model
    gcode.push('; --- ADHESION: SKIRT ---');
    const offset = 5.0;
    for (let ring = 0; ring < 2; ring++) {
      const ringOffset = offset + ring * 0.4;
      const skirtPath = generateEllipsePoints(cx, cy, rX + ringOffset, rY + ringOffset, 32);
      drawContour(skirtPath, z, 'skirt', settings.printSpeed * 0.7, points, gcode, e);
      if (points.length > 0) e = points[points.length - 1].e;
    }
  } else if (settings.adhesionType === 'brim') {
    // Brim: 8 nested rings touching the model base (0mm offset to 3.2mm offset)
    gcode.push('; --- ADHESION: BRIM ---');
    for (let ring = 0; ring < 8; ring++) {
      const ringOffset = ring * 0.4;
      const brimPath = generateEllipsePoints(cx, cy, rX + ringOffset + 0.4, rY + ringOffset + 0.4, 32);
      drawContour(brimPath, z, 'brim', settings.printSpeed * 0.5, points, gcode, e);
      if (points.length > 0) e = points[points.length - 1].e;
    }
  } else if (settings.adhesionType === 'raft') {
    // Raft: a solid grid/platform beneath the entire object bounding area
    gcode.push('; --- ADHESION: RAFT ---');
    const border = 3.0;
    const spacing = 1.0;
    for (let rx = minX - border; rx <= maxX + border; rx += spacing) {
      const path = [
        { x: rx, y: minY - border },
        { x: rx, y: maxY + border }
      ];
      drawPath(path, z, 'raft', settings.printSpeed * 0.5, points, gcode, e);
      if (points.length > 0) e = points[points.length - 1].e;
    }
  }
}

function generateEllipsePoints(cx: number, cy: number, rx: number, ry: number, count: number): { x: number; y: number }[] {
  const pts = [];
  for (let i = 0; i <= count; i++) {
    const angle = (i * 2 * Math.PI) / count;
    pts.push({
      x: cx + rx * Math.cos(angle),
      y: cy + ry * Math.sin(angle)
    });
  }
  return pts;
}

/**
 * Injects travel paths for optimization
 */
function optimizeTravelPaths(points: ToolpathPoint[]) {
  // If consecutive points have no extrusion change, set type to 'travel'
  // Also optimize by avoiding unnecessary duplicate movements
  for (let i = 1; i < points.length; i++) {
    const p1 = points[i - 1];
    const p2 = points[i];
    if (p1.e === p2.e && p2.type !== 'travel') {
      p2.type = 'travel';
    }
  }
}
